'use strict';
const http = require('http');
const https = require('https');

/** Minimal local client for a Renson Waves/Sense device (/v1 API, no auth). */
// Profile numbers as used in /v1/decision/room "profile" (index into /v1/decision/profile)
const PROFILES = ['eco', 'health', 'intense'];
const PROFILE_BASE = 0; // confirmed: 0 = eco, 1 = health, 2 = intense

class RensonApi {
  constructor(ip, { useHttps = false, timeout = 7000 } = {}) {
    this.ip = ip;
    this.useHttps = useHttps;
    this.timeout = timeout;
    // ESP32 web server: few sockets, closes idle ones -> no keep-alive, one request at a time
    this._agent = new https.Agent({ rejectUnauthorized: false, keepAlive: false, maxSockets: 1 });
    this._httpAgent = new http.Agent({ keepAlive: false, maxSockets: 1 });
    this._queue = Promise.resolve();
  }

  _send(method, path, body, form) {
    const mod = this.useHttps ? https : http;
    const data = form || (body ? JSON.stringify(body) : null);
    const opts = {
      host: this.ip,
      port: this.useHttps ? 443 : 80,
      path,
      method,
      timeout: this.timeout,
      headers: { Accept: 'application/json', Connection: 'close' },
    };
    opts.agent = this.useHttps ? this._agent : this._httpAgent;
    if (data) {
      opts.headers['Content-Type'] = form ? 'application/x-www-form-urlencoded' : 'application/json';
      opts.headers['Content-Length'] = Buffer.byteLength(data);
    }
    return new Promise((resolve, reject) => {
      const req = mod.request(opts, (res) => {
        let buf = '';
        res.on('data', (d) => { buf += d; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            if (!buf) return resolve(null);
            try { resolve(JSON.parse(buf)); } catch (e) { resolve(buf); }
          } else {
            reject(new Error(`HTTP ${res.statusCode} on ${path}`));
          }
        });
      });
      req.on('timeout', () => { req.destroy(); reject(new Error(`timeout on ${path}`)); });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  /** Queued (one at a time per device) with one retry on a dropped connection. */
  _request(method, path, body, form) {
    const run = async () => {
      try {
        return await this._send(method, path, body, form);
      } catch (err) {
        if (method === 'POST' || !/socket hang up|ECONNRESET|EPIPE/i.test(err.message)) throw err;
        await new Promise((r) => setTimeout(r, 300));
        return this._send(method, path, body, form);
      }
    };
    const p = this._queue.then(run, run);
    this._queue = p.catch(() => {});
    return p;
  }

  get(path) { return this._request('GET', path); }
  put(path, body) { return this._request('PUT', path, body); }

  // ---- reads ----
  getGlobal() { return this.get('/v1/constellation/global'); }
  getConstellation() { return this.get('/v1/constellation'); }
  getSensors() { return this.get('/v1/constellation/sensor'); }
  getActuators() { return this.get('/v1/constellation/actuator'); }
  getDecisionRoom() { return this.get('/v1/decision/room'); }
  getProfiles() { return this.get('/v1/decision/profile'); }
  getDeviceState() { return this.get('/v1/device/state'); }
  getSilent() { return this.get('/v1/decision/silent'); }
  getBreeze() { return this.get('/v1/decision/breeze'); }

  // confirmed PUT bodies (2026-11-26): full silent object, {enable,temp_threshold}, {minimum}
  /**
   * Restart the device, exactly like the "Restart device" button on its own page (/v1/index).
   * Confirmed 2026-11-26: settings are kept. Never use /v1/global/reset/* or /v1/wifi/reset.
   */
  restart() { return this._request('POST', '/v1/index', null, 'restart=true'); }

  setSilent(obj) { return this.put('/v1/decision/silent', obj); }
  setBreeze(obj) { return this.put('/v1/decision/breeze', obj); }
  setMinimum(value) { return this.put('/v1/decision/room', { minimum: value }); }

  // ---- writes (Waves) ----
  /** Boost: {enable, level(%), timeout(s)}. Confirmed PUT /v1/decision/room/boost. */
  setBoost({ enable = true, level = 100, timeout = 1800 } = {}) {
    return this.put('/v1/decision/room/boost', { enable, level, timeout });
  }

  /** Ventilation profile number (see PROFILES). Confirmed PUT /v1/decision/room {profile}. */
  setProfile(number) {
    return this.put('/v1/decision/room', { profile: number });
  }

  /**
   * Scan the local /24 subnet (derived from Homey's own IP) for a device whose
   * serial matches, and return its IP — used to recover after a DHCP IP change.
   */
  static async discoverBySerial(localAddress, serial, { useHttps = false, timeout = 1200, concurrency = 40 } = {}) {
    const ipOnly = String(localAddress || '').split(':')[0];
    const m = ipOnly.match(/^(\d+\.\d+\.\d+)\.\d+$/);
    if (!m || !serial) return null;
    const base = m[1];
    const targets = [];
    for (let i = 1; i <= 254; i++) targets.push(`${base}.${i}`);
    let idx = 0; let found = null;
    const worker = async () => {
      while (idx < targets.length && !found) {
        const ip = targets[idx++];
        try {
          const g = await new RensonApi(ip, { useHttps, timeout }).getGlobal();
          if (g && g.serial && g.serial.value === serial) { found = ip; return; }
        } catch (e) { /* host not a Renson device */ }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    return found;
  }

  /** Flatten /v1/constellation/sensor into {type: {paramKey: value, _unit}} map. */
  static parseSensors(sensorJson) {
    const out = {};
    if (!sensorJson || typeof sensorJson !== 'object') return out;
    for (const key of Object.keys(sensorJson)) {
      const s = sensorJson[key];
      if (!s || !s.parameter) continue;
      const type = s.type;
      const params = {};
      for (const pk of Object.keys(s.parameter)) {
        const p = s.parameter[pk];
        if (p && typeof p === 'object' && 'value' in p) params[pk] = p.value;
      }
      out[type] = params;
    }
    return out;
  }
}

RensonApi.PROFILES = PROFILES;
RensonApi.profileToNumber = (id) => PROFILES.indexOf(id) + PROFILE_BASE;
RensonApi.numberToProfile = (n) => PROFILES[n - PROFILE_BASE];

module.exports = RensonApi;
