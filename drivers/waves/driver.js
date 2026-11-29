'use strict';
const Homey = require('homey');
const RensonApi = require('../../lib/RensonApi');

class WavesDriver extends Homey.Driver {
  async onInit() {
    this.homey.flow.getConditionCard('waves_quality_is').registerRunListener(async (args) => (
      args.device.getCapabilityValue(`renson_quality_${args.sensor}`) === args.level
    ));
    this.homey.flow.getActionCard('waves_restart').registerRunListener(async (args) => args.device.restartDevice());
    this._boostAction = this.homey.flow.getActionCard('waves_set_boost');
    this._boostAction.registerRunListener(async (args) => {
      await args.device.api.setBoost({
        enable: true,
        level: args.level || 100,
        timeout: (args.minutes || 30) * 60,
      });
      this.log(`flow start boost ${args.device.getName()} (level ${args.level}, ${args.minutes} min)`);
    });
    this.homey.flow.getConditionCard('waves_profile_is').registerRunListener(async (args) => (
      args.device.getCapabilityValue('renson_profile') === args.profile
    ));
    const setProfile = this.homey.flow.getActionCard('waves_set_profile');
    setProfile.registerRunListener(async (args) => {
      await args.device.triggerCapabilityListener('renson_profile', args.profile.id);
    });
    // autocomplete: current profile of the chosen device on top, marked as current
    setProfile.registerArgumentAutocompleteListener('profile', async (query, args) => {
      const nl = this.homey.i18n.getLanguage() === 'nl';
      const names = { eco: 'Eco', health: 'Health', intense: nl ? 'Intens' : 'Intense' };
      const current = args.device ? args.device.getCapabilityValue('renson_profile') : null;
      const items = Object.keys(names).map((id) => ({
        id,
        name: names[id],
        description: id === current ? (nl ? 'Huidig profiel' : 'Current profile') : undefined,
      }));
      items.sort((a, b) => (b.id === current) - (a.id === current));
      const q = String(query || '').toLowerCase();
      return items.filter((i) => i.name.toLowerCase().includes(q));
    });
    this._stopAction = this.homey.flow.getActionCard('waves_stop_boost');
    this._stopAction.registerRunListener(async (args) => {
      await args.device.api.setBoost({ enable: false, level: 100, timeout: 1800 });
      this.log(`flow stop boost ${args.device.getName()}`);
    });
  }

  onPair(session) {
    let found = null;
    session.setHandler('check_ip', async ({ ip, useHttps }) => {
      const api = new RensonApi(ip, { useHttps: !!useHttps });
      const g = await api.getGlobal(); // throws if unreachable
      const type = g && g.device_type && g.device_type.value;
      if (type !== 'WAVES') throw new Error(this.homey.__('error.wrong_type', { ip, expected: 'Waves', type: type || this.homey.__('error.unknown') }));
      this.log(`pair Waves gevonden op ${ip}: ${g.device_name && g.device_name.value}`);
      found = {
        name: (g.device_name && g.device_name.value) || 'Renson Waves',
        data: { id: (g.serial && g.serial.value) || ip },
        settings: { ip, useHttps: !!useHttps, poll_interval: 10, boost_level: 100, boost_timeout: 1800 },
      };
      return { name: found.name, serial: g.serial && g.serial.value };
    });
    session.setHandler('list_devices', async () => (found ? [found] : []));
  }
}
module.exports = WavesDriver;
