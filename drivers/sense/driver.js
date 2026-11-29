'use strict';
const Homey = require('homey');
const RensonApi = require('../../lib/RensonApi');

class SenseDriver extends Homey.Driver {
  async onInit() {
    this.homey.flow.getConditionCard('sense_quality_is').registerRunListener(async (args) => (
      args.device.getCapabilityValue(`renson_quality_${args.sensor}`) === args.level
    ));
    this.homey.flow.getActionCard('sense_restart').registerRunListener(async (args) => args.device.restartDevice());
  }

  onPair(session) {
    let found = null;
    session.setHandler('check_ip', async ({ ip, useHttps }) => {
      const api = new RensonApi(ip, { useHttps: !!useHttps });
      const g = await api.getGlobal();
      const type = g && g.device_type && g.device_type.value;
      if (type !== 'SENSE') throw new Error(this.homey.__('error.wrong_type', { ip, expected: 'Sense', type: type || this.homey.__('error.unknown') }));
      this.log(`pair Sense gevonden op ${ip}: ${g.device_name && g.device_name.value}`);
      found = {
        name: (g.device_name && g.device_name.value) || 'Renson Sense',
        data: { id: (g.serial && g.serial.value) || ip },
        settings: { ip, useHttps: !!useHttps, poll_interval: 10 },
      };
      return { name: found.name, serial: g.serial && g.serial.value };
    });
    session.setHandler('list_devices', async () => (found ? [found] : []));
  }
}
module.exports = SenseDriver;
