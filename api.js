'use strict';

// Web API used by the app settings page (settings/index.html)

function list(homey, driverId) {
  return homey.drivers.getDriver(driverId).getDevices().map((d) => ({ id: d.getData().id, name: d.getName() }));
}

module.exports = {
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
