'use strict';

// Quality levels with the limits shown in the Renson app (info pop-ups). Limits are device settings q_<sensor>_<n>.
const LEVELS = {"rh": ["too_low", "medium_low", "normal", "medium_high", "too_high"], "temp": ["too_low", "medium_low", "normal", "medium_high", "too_high"], "voc": ["low", "medium", "high"], "light": ["good", "medium", "high"], "sound": ["good", "medium", "too_high"], "comfort": ["bad", "medium", "good"]};
const DEFAULTS = {"waves": {"rh": [20, 30, 70, 80], "temp": [18, 20, 27, 28]}, "sense": {"rh": [20, 25, 60, 70], "temp": [18, 20, 27, 28], "voc": [1250, 2000], "light": [6500, 30000], "sound": [75, 85], "comfort": [60, 80]}};

function classify(key, value, limits) {
  let i = 0;
  while (i < limits.length && value >= limits[i]) i++;
  return LEVELS[key][i];
}

/** values: { rh, temp, voc, light, sound, comfort } (missing ones are skipped). */
async function applyQuality(device, driverId, values) {
  const defs = DEFAULTS[driverId] || {};
  for (const key of Object.keys(defs)) {
    const value = values[key];
    if (value === null || value === undefined || Number.isNaN(Number(value))) continue;
    const limits = defs[key].map((d, i) => {
      const v = Number(device.getSetting(`q_${key}_${i + 1}`));
      return Number.isFinite(v) ? v : d;
    });
    const level = classify(key, Number(value), limits);
    const cap = `renson_quality_${key}`;
    if (!device.hasCapability(cap)) await device.addCapability(cap).catch(device.error);
    const prev = device.getCapabilityValue(cap);
    if (prev === level) continue;
    await device.setCapabilityValue(cap, level).catch(device.error);
    if (prev !== null && prev !== undefined) {
      const sensor = device.homey.__(`quality.sensor_${key}`);
      const lvl = device.homey.__(`quality.level_${level}`);
      device.log(`${device.getName()} ${sensor}: ${lvl} (${value})`);
      await device.homey.flow.getDeviceTriggerCard(`${driverId}_quality_changed`)
        .trigger(device, { sensor, level: lvl }).catch(device.error);
    }
  }
}

module.exports = { applyQuality, classify, DEFAULTS, LEVELS };
