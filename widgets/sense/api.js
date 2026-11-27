'use strict';

function findDevice(homey, id) {
  const devices = homey.drivers.getDriver('sense').getDevices();
  if (!devices.length) throw new Error(homey.__('widget.no_sense'));
  if (!id) return devices[0];
  const device = devices.find((d) => String(d.getData().id) === String(id));
  if (!device) throw new Error(homey.__('widget.not_found'));
  return device;
}

module.exports = {
  async getState({ homey, query }) {
    const d = findDevice(homey, query.id);
    const v = (c) => (d.hasCapability(c) ? d.getCapabilityValue(c) : null);
    return {
      name: d.getName(),
      available: d.getAvailable(),
      co2: v('measure_co2'),
      level: v('level_co2'),
      alarm: !!v('alarm_co2'),
      comfort: v('measure_comfort'),
      temperature: v('measure_temperature'),
      humidity: v('measure_humidity'),
      noise: v('measure_noise'),
      luminance: v('measure_luminance'),
      voc: v('measure_voc_raw'),
      limits: {
        medium: d.getSetting('co2_medium') || 950,
        high: d.getSetting('co2_high') || 1200,
        critical: d.getSetting('co2_critical') || 1750,
      },
    };
  },
};
