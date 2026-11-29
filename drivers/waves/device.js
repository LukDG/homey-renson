'use strict';
const Homey = require('homey');
const RensonApi = require('../../lib/RensonApi');
const { readInstall, applyInstall } = require('../../lib/Install');
const { applyQuality } = require('../../lib/Quality');

class WavesDevice extends Homey.Device {
  async onInit() {
    const { ip, useHttps } = this.getSettings();
    this.api = new RensonApi(ip, { useHttps: !!useHttps });

    // register boost action capability (custom boost button)
    // migrate: boost moved from custom 'renson_boost' to standard 'onoff' (Google Home)
    if (this.hasCapability('renson_boost')) await this.removeCapability('renson_boost').catch(this.error);
    if (!this.hasCapability('onoff')) await this.addCapability('onoff').catch(this.error);
    await this.setCapabilityOptions('onoff', { title: { en: 'Boost', nl: 'Boost' } }).catch(this.error);

    if (!this.hasCapability('renson_profile')) await this.addCapability('renson_profile').catch(this.error);
    this.registerCapabilityListener('renson_profile', async (value) => {
      await this.api.setProfile(RensonApi.profileToNumber(value));
      this.log(`${this.getName()} profiel -> ${value}`);
    });

    if (this.hasCapability('onoff')) {
      this.registerCapabilityListener('onoff', async (value) => {
        const level = this.getSetting('boost_level') || 100;
        const timeout = this.getSetting('boost_timeout') || 1800;
        await this.api.setBoost({ enable: !!value, level, timeout });
        this.log(`${this.getName()} boost ${value ? 'aan' : 'uit'} (level ${level}, ${timeout}s)`);
        return true;
      });
    }

    if (!this.hasCapability('button.restart')) await this.addCapability('button.restart').catch(this.error);
    this.registerCapabilityListener('button.restart', () => this.restartDevice());
    this.log(`init ${this.getName()} @ ${ip}`);
    if (this.getSetting('poll_interval') === 30) await this.setSettings({ poll_interval: 10 }).catch(this.error); // old default -> 10 s
    const interval = (this.getSetting('poll_interval') || 10) * 1000;
    this._poll = this.homey.setInterval(() => this._refresh().catch((e) => this._fail(e)), interval);
    this._refresh().catch((e) => this._fail(e));
  }

  /** Skip a poll while the previous one is still running (slow or unreachable device). */
  async _refresh() {
    if (this._refreshing) return;
    this._refreshing = true;
    try {
      await this._poll_once();
    } finally {
      this._refreshing = false;
    }
  }

  async _poll_once() {
    const [sensorsRaw, actuators, room] = await Promise.all([
      this.api.getSensors(),
      this.api.getActuators(),
      this.api.getDecisionRoom(),
    ]);
    if (!this.getAvailable()) await this.setAvailable();
    this._lastRoom = room;
    if (!this._lastSync || Date.now() - this._lastSync > 60000) {
      this._lastSync = Date.now();
      this._syncVentilationSettings(room).catch((e) => this.error(`instellingen lezen mislukt: ${e.message}`));
    }

    const s = RensonApi.parseSensors(sensorsRaw);
    if (s.temp && 'temperature' in s.temp) await this._set('measure_temperature', s.temp.temperature);
    if (s.rh && 'humidity' in s.rh) await this._set('measure_humidity', s.rh.humidity);
    if (s.avoc && 'raw' in s.avoc) await this._set('measure_voc_raw', s.avoc.raw);
    await applyQuality(this, 'waves', {
      rh: s.rh ? s.rh.humidity : null,
      temp: s.temp ? s.temp.temperature : null,
    }).catch((e) => this.error(`kwaliteit mislukt: ${e.message}`));

    // actuator 0 = fan controller
    const fan = actuators && actuators['0'] && actuators['0'].parameter;
    if (fan) {
      if (fan.flow_rate) await this._set('measure_flow_rate', fan.flow_rate.value);
      if (fan.rpm) await this._set('measure_rpm', fan.rpm.value);
    }
    if (!this._lastInstall || Date.now() - this._lastInstall > 600000) {
      this._lastInstall = Date.now();
      readInstall(this.api, { info_nominal: room && room.nominal ? `${room.nominal} m³/h` : '', info_motor: fan && fan.motor_type ? String(fan.motor_type.value) : '' }, this.homey.i18n.getLanguage()).then((info) => applyInstall(this, info))
        .catch((e) => this.error(`installatiegegevens lezen mislukt: ${e.message}`));
    }

    if (room && room.boost) {
      const on = !!room.boost.enable;
      await this._set('onoff', on);
    }
    if (room && typeof room.profile === 'number') {
      const prof = RensonApi.numberToProfile(room.profile);
      if (prof && this.getCapabilityValue('renson_profile') !== prof) {
        const first = this.getCapabilityValue('renson_profile') === null;
        await this._set('renson_profile', prof);
        if (!first) {
          await this.homey.flow.getDeviceTriggerCard('waves_profile_changed')
            .trigger(this, { profile: prof }).catch(this.error);
        }
      }
    }
  }

  /** On connection loss, find the device again on the LAN by serial and update its IP. */
  async _rediscover() {
    if (this._rediscovering) return null;
    const now = Date.now();
    if (this._lastScan && now - this._lastScan < 60000) return null; // at most once per minute
    this._rediscovering = true;
    this._lastScan = now;
    try {
      const serial = this.getData().id;
      const useHttps = !!this.getSetting('useHttps');
      const local = await this.homey.cloud.getLocalAddress();
      this.log(`zoek ${this.getName()} (serial ${serial}) op het netwerk ...`);
      const ip = await RensonApi.discoverBySerial(local, serial, { useHttps });
      if (ip && ip !== this.getSetting('ip')) {
        const old = this.getSetting('ip');
        await this.setSettings({ ip });
        this.api = new RensonApi(ip, { useHttps });
        this.log(`IP gewijzigd van ${old} naar ${ip}`);
      }
      return ip;
    } finally {
      this._rediscovering = false;
    }
  }

  async _fail(err) {
    if (this._restartingUntil && Date.now() < this._restartingUntil) return; // rebooting, expected
    this.error(`${this.getName()} poll mislukt: ${err.message}`);
    try {
      const ip = await this._rediscover();
      if (ip) { await this._refresh(); return; }
    } catch (e) { this.error(`herontdekken mislukt: ${e.message}`); }
    this.setUnavailable(err.message).catch(this.error);
  }

  /** Read silent/breeze/minimum from the Waves and mirror them in the device settings. */
  async _syncVentilationSettings(room) {
    const [silent, breeze] = await Promise.all([this.api.getSilent(), this.api.getBreeze()]);
    this._silent = silent;
    const s = {};
    if (silent) {
      s.silent_enable = !!silent.enable;
      if (typeof silent.reduction === 'number') s.silent_reduction = silent.reduction;
      const day = silent.monday || [];
      const on = day.find((x) => x.silent === true);
      const off = day.find((x) => x.silent === false);
      if (on) s.silent_start = String(on.time).slice(0, 5);
      if (off) s.silent_stop = String(off.time).slice(0, 5);
    }
    if (breeze) {
      s.breeze_enable = !!breeze.enable;
      if (typeof breeze.temp_threshold === 'number') s.breeze_temp = breeze.temp_threshold;
    }
    if (room && room.nominal) s.minimum_pct = Math.round((room.minimum / room.nominal) * 1000) / 10;
    const changed = Object.keys(s).filter((k) => this.getSetting(k) !== s[k]);
    if (changed.length) await this.setSettings(Object.fromEntries(changed.map((k) => [k, s[k]])));
  }

  _hhmm(v, labelKey) {
    const m = String(v || '').trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
    if (!m) throw new Error(this.homey.__('error.hhmm', { label: this.homey.__(labelKey) }));
    return `${m[1].padStart(2, '0')}:${m[2]}:00`;
  }

  /** Restart via the device's own Restart button; polling errors are ignored while it reboots. */
  async restartDevice() {
    this._restartingUntil = Date.now() + 90000;
    await this.api.restart();
    this.log(`${this.getName()} wordt herstart`);
  }

  async _set(cap, val) {
    if (!this.hasCapability(cap) || val === undefined || val === null) return;
    if (this.getCapabilityValue(cap) !== val) await this.setCapabilityValue(cap, val).catch(this.error);
  }

  async onSettings({ newSettings, changedKeys }) {
    const has = (...k) => k.some((x) => changedKeys.includes(x));
    if (has('silent_enable', 'silent_start', 'silent_stop', 'silent_reduction')) {
      const start = this._hhmm(newSettings.silent_start, 'error.silent_from');
      const stop = this._hhmm(newSettings.silent_stop, 'error.silent_until');
      const cur = this._silent || (await this.api.getSilent()) || {};
      const day = [{ time: start, silent: true }, { time: stop, silent: false }].sort((x, y) => x.time.localeCompare(y.time));
      const body = { ...cur, enable: !!newSettings.silent_enable, reduction: Number(newSettings.silent_reduction) };
      for (const d of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']) body[d] = day;
      await this.api.setSilent(body);
      this._silent = body;
      this.log(`${this.getName()} extra stil ${body.enable ? 'aan' : 'uit'} ${start.slice(0, 5)}-${stop.slice(0, 5)}, reductie ${body.reduction}`);
    }
    if (has('breeze_enable', 'breeze_temp')) {
      await this.api.setBreeze({ enable: !!newSettings.breeze_enable, temp_threshold: Number(newSettings.breeze_temp) });
      this.log(`${this.getName()} breeze ${newSettings.breeze_enable ? 'aan' : 'uit'} vanaf ${newSettings.breeze_temp} °C`);
    }
    if (has('minimum_pct')) {
      const room = this._lastRoom || (await this.api.getDecisionRoom());
      if (!room || !room.nominal) throw new Error(this.homey.__('error.nominal_unknown'));
      const minimum = Math.round((Number(newSettings.minimum_pct) / 100) * room.nominal * 10) / 10;
      await this.api.setMinimum(minimum);
      this.log(`${this.getName()} minimum ${newSettings.minimum_pct}% = ${minimum} m3/h`);
    }
    if (changedKeys.includes('ip') || changedKeys.includes('useHttps')) {
      this.api = new RensonApi(newSettings.ip, { useHttps: !!newSettings.useHttps });
    }
    if (changedKeys.includes('poll_interval')) {
      if (this._poll) this.homey.clearInterval(this._poll);
      this._poll = this.homey.setInterval(() => this._refresh().catch((e) => this._fail(e)), (newSettings.poll_interval || 10) * 1000);
    }
  }

  async onDeleted() {
    if (this._poll) this.homey.clearInterval(this._poll);
  }
}
module.exports = WavesDevice;
