'use strict';
const Homey = require('homey');
const RensonApi = require('../../lib/RensonApi');
const { readInstall, applyInstall } = require('../../lib/Install');
const { applyQuality } = require('../../lib/Quality');

class SenseDevice extends Homey.Device {
  async onInit() {
    const { ip, useHttps } = this.getSettings();
    this.api = new RensonApi(ip, { useHttps: !!useHttps });
    if (this.hasCapability('measure_voc_raw')) await this.removeCapability('measure_voc_raw').catch(this.error);
    // CO2 limits: old EN 16798 defaults -> limits from the Renson app (900 / 1300), plus Homey's extra 'critical'
    if (this.getSetting('co2_medium') === 950 && this.getSetting('co2_high') === 1200 && this.getSetting('co2_critical') === 1750) {
      await this.setSettings({ co2_medium: 900, co2_high: 1300, co2_critical: 2000 }).catch(this.error);
    }
    for (const cap of ['level_co2', 'alarm_co2', 'measure_voc']) {
      if (!this.hasCapability(cap)) await this.addCapability(cap).catch(this.error);
    }
    if (!this.hasCapability('button.restart')) await this.addCapability('button.restart').catch(this.error);
    this.registerCapabilityListener('button.restart', () => this.restartDevice());
    this.log(`init ${this.getName()} @ ${ip}`);
    if (this.getSetting('poll_interval') === 60) await this.setSettings({ poll_interval: 10 }).catch(this.error); // old default -> 10 s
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
    const [sensorsRaw, actuators] = await Promise.all([
      this.api.getSensors(),
      this.api.getActuators(),
    ]);
    if (!this.getAvailable()) await this.setAvailable();
    if (!this._lastInstall || Date.now() - this._lastInstall > 600000) {
      this._lastInstall = Date.now();
      readInstall(this.api, {}, this.homey.i18n.getLanguage()).then((info) => applyInstall(this, info))
        .catch((e) => this.error(`installatiegegevens lezen mislukt: ${e.message}`));
    }

    const s = RensonApi.parseSensors(sensorsRaw);
    if (s.co2 && 'concentration' in s.co2) await this._set('measure_co2', Math.round(s.co2.concentration));
      await this._applyCo2Level(s.co2.concentration);
    if (s.temp && 'temperature' in s.temp) await this._set('measure_temperature', s.temp.temperature);
    if (s.rh && 'humidity' in s.rh) await this._set('measure_humidity', s.rh.humidity);
    const voc = s.avoc && 'voc_calc_embedded' in s.avoc ? s.avoc.voc_calc_embedded : null;
    if (voc !== null) await this._set('measure_voc', Math.round(voc));
    if (s.light && 'lux' in s.light && s.light.lux >= 0) await this._set('measure_luminance', Math.round(s.light.lux));
    if (s.sound && 'average_level' in s.sound) await this._set('measure_noise', s.sound.average_level);

    // comfort actuator (type "comfort", usually index 0)
    let comfort;
    if (actuators) {
      for (const k of Object.keys(actuators)) {
        const a = actuators[k];
        if (a && a.type === 'comfort' && a.parameter && a.parameter.renson_comfort) {
          comfort = a.parameter.renson_comfort.value;
        }
      }
    }
    if (comfort !== undefined) await this._set('measure_comfort', comfort);
    await applyQuality(this, 'sense', {
      rh: s.rh ? s.rh.humidity : null,
      temp: s.temp ? s.temp.temperature : null,
      voc,
      light: s.light && s.light.lux >= 0 ? s.light.lux : null,
      sound: s.sound ? s.sound.average_level : null,
      comfort: comfort === undefined ? null : comfort,
    }).catch((e) => this.error(`kwaliteit mislukt: ${e.message}`));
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

  /** CO2 level with the Renson app limits (low <900, medium <1300, high, extra critical). Thresholds in settings. */
  async _applyCo2Level(ppm) {
    const medium = this.getSetting('co2_medium') || 900;
    const high = this.getSetting('co2_high') || 1300;
    const critical = this.getSetting('co2_critical') || 2000;
    let level = 'low';
    if (ppm >= critical) level = 'critical';
    else if (ppm >= high) level = 'high';
    else if (ppm >= medium) level = 'medium';
    if (this.getCapabilityValue('level_co2') !== level) this.log(`${this.getName()} CO2 ${Math.round(ppm)} ppm -> ${level}`);
    await this._set('level_co2', level);
    await this._set('alarm_co2', ppm >= high);
    await this._autoBoost(ppm >= high).catch((e) => this.error(`auto-boost mislukt: ${e.message}`));
  }

  /** Optional link (app settings page): keep the linked Waves boosting while the CO2 alarm is on. */
  async _autoBoost(alarm) {
    const link = (this.homey.settings.get('links') || {})[this.getData().id];
    if (!link || !link.waves || link.enabled === false) { this._autoStarted = false; return; }
    const waves = this.homey.drivers.getDriver('waves').getDevices().find((d) => d.getData().id === link.waves);
    if (!waves) return;
    if (alarm) {
      const now = Date.now();
      if (!waves.getCapabilityValue('onoff') && (!this._lastAuto || now - this._lastAuto > 60000)) {
        this._lastAuto = now;
        this._autoStarted = true;
        await waves.triggerCapabilityListener('onoff', true);
        this.log(`auto-boost ${waves.getName()} gestart (CO2-alarm ${this.getName()})`);
      }
    } else if (this._autoStarted) {
      this._autoStarted = false;
      if (waves.getCapabilityValue('onoff')) {
        await waves.triggerCapabilityListener('onoff', false);
        this.log(`auto-boost ${waves.getName()} gestopt (CO2 ${this.getName()} weer onder de grens)`);
      }
    }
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
module.exports = SenseDevice;
