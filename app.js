'use strict';

const Homey = require('homey');
const Logger = require('./lib/Logger');

class RensonApp extends Homey.App {

  async onInit() {
    // keep a copy of everything the app logs (app, drivers and devices), in memory only
    this.logger = new Logger(this.homey);
    this.logger.capture();

    for (const [widgetId, driverId] of [['waves', 'waves'], ['sense', 'sense']]) {
      this.homey.dashboards.getWidget(widgetId).registerSettingAutocompleteListener('device', async (query) => {
        const q = String(query || '').toLowerCase();
        return this.homey.drivers.getDriver(driverId).getDevices()
          .filter((d) => d.getName().toLowerCase().includes(q))
          .map((d) => ({ name: d.getName(), description: d.getSetting('ip'), id: String(d.getData().id) }));
      });
    }

    this.log('Renson (Waves & Sense) app gestart');
  }

}

module.exports = RensonApp;
