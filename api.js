'use strict';

// Web API used by the app settings page (settings/index.html)

function list(homey, driverId) {
  return homey.drivers.getDriver(driverId).getDevices().map((d) => ({ id: d.getData().id, name: d.getName() }));
}

function status(homey) {
  const v = (d, c) => (d.hasCapability(c) ? d.getCapabilityValue(c) : null);
  const out = [];
  for (const d of homey.drivers.getDriver('waves').getDevices()) {
    out.push({
      type: 'waves', name: d.getName(), ip: d.getSetting('ip'), available: d.getAvailable(),
      firmware: d.getSetting('info_firmware'), boost: !!v(d, 'onoff'), profile: v(d, 'renson_profile'),
      flow: v(d, 'measure_flow_rate'), rpm: v(d, 'measure_rpm'),
      temperature: v(d, 'measure_temperature'), humidity: v(d, 'measure_humidity'),
      quality: { temp: v(d, 'renson_quality_temp'), rh: v(d, 'renson_quality_rh') },
    });
  }
  for (const d of homey.drivers.getDriver('sense').getDevices()) {
    out.push({
      type: 'sense', name: d.getName(), ip: d.getSetting('ip'), available: d.getAvailable(),
      firmware: d.getSetting('info_firmware'), co2: v(d, 'measure_co2'), level: v(d, 'level_co2'),
      comfort: v(d, 'measure_comfort'), temperature: v(d, 'measure_temperature'), humidity: v(d, 'measure_humidity'),
      voc: v(d, 'measure_voc'), luminance: v(d, 'measure_luminance'), noise: v(d, 'measure_noise'),
      quality: {
        temp: v(d, 'renson_quality_temp'), rh: v(d, 'renson_quality_rh'), voc: v(d, 'renson_quality_voc'),
        light: v(d, 'renson_quality_light'), sound: v(d, 'renson_quality_sound'), comfort: v(d, 'renson_quality_comfort'),
      },
    });
  }
  return out;
}

module.exports = {
  async getStatus({ homey }) {
    return status(homey);
  },

  async getLinks({ homey }) {
    return {
      sense: list(homey, 'sense'),
      waves: list(homey, 'waves'),
      links: homey.settings.get('links') || {},
    };
  },

  async setLinks({ homey, body }) {
    const clean = {};
    for (const [senseId, l] of Object.entries(body || {})) {
      if (l && l.waves) clean[senseId] = { waves: String(l.waves), enabled: l.enabled !== false };
    }
    homey.settings.set('links', clean);
    homey.app.log(`Koppelingen opgeslagen: ${JSON.stringify(clean)}`);
    return clean;
  },

  async getLog({ homey }) {
    const logger = homey.app.logger;
    return {
      text: await logger.read(),
      size: logger.size,
      maxSize: logger.maxSize,
      enabled: logger.enabled,
    };
  },

  async clearLog({ homey }) {
    await homey.app.logger.clear();
    homey.app.log('Log gewist vanaf de instellingenpagina');
    return { ok: true };
  },
};
