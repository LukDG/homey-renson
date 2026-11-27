'use strict';

function findDevice(homey, id) {
  const devices = homey.drivers.getDriver('waves').getDevices();
  if (!devices.length) throw new Error(homey.__('widget.no_waves'));
  if (!id) return devices[0];
  const device = devices.find((d) => String(d.getData().id) === String(id));
  if (!device) throw new Error(homey.__('widget.not_found'));
  return device;
}

module.exports = {
  async getState({ homey, query }) {
    const d = findDevice(homey, query.id);
    const v = (c) => (d.hasCapability(c) ? d.getCapabilityValue(c) : null);
    const room = d._lastRoom || {};
    return {
      name: d.getName(),
      available: d.getAvailable(),
      boost: !!v('onoff'),
      boostRemaining: room.boost ? room.boost.remaining : 0,
      profile: v('renson_profile'),
      flow: v('measure_flow_rate'),
      rpm: v('measure_rpm'),
      temperature: v('measure_temperature'),
      humidity: v('measure_humidity'),
    };
  },

  async action({ homey, body }) {
    const { id, action, value } = body || {};
    const d = findDevice(homey, id);
    if (action === 'boost') await d.triggerCapabilityListener('onoff', !!value);
    else if (action === 'profile') await d.triggerCapabilityListener('renson_profile', String(value));
    else throw new Error('Unknown action');
    d._refresh().catch(() => {});
    return { ok: true };
  },
};
