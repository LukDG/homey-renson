# Renson Waves & Sense for Homey

Homey app (`be.lukdg.renson`) for the **Renson Waves** decentralised ventilation unit and the **Renson Sense** air-quality sensor.
Everything runs **locally** on your network, straight to the device's own `/v1` API. No Renson cloud and no account needed.

## Features

**Renson Waves**
- Air flow (m³/h), fan speed, temperature, humidity and VOC
- Boost (on/off, level up to 200 %, duration), also as Google Home on/off
- Ventilation profile: Eco / Health / Intense
- Device settings: extra silent (times, reduction), minimum ventilation level, breeze (night cooling)
- Flow cards: start/stop boost, set profile, profile changed, profile is…, restart device

**Renson Sense**
- CO₂, temperature, humidity, VOC, light, noise and the Renson comfort index
- CO₂ level (limits from the Renson app: 900 / 1300 ppm) and CO₂ alarm
- Quality level per sensor (humidity, temperature, VOC, light, noise, comfort) with the Renson app limits, adjustable per device, with the Renson info texts as tips
- Optional link to a Waves in the same room: boost while the CO₂ alarm is on

**General**
- Dashboard widgets for Waves and Sense
- All values in Insights
- Automatic IP rediscovery by serial number after a DHCP change
- Installation details (product, serial, firmware, …) in the device settings
- In-memory log on the app settings page
- 13 languages

## Adding a device

Homey → Add device → Renson Waves & Sense → choose Waves or Sense → enter the device's local IP address (see your router).

## Development

```
homey app run --remote
homey app validate --level publish
homey app install
```

Requires Homey ≥ 12.3.0. See `CHANGELOG.md` for the version history (versioning: `YEAR.MMDD.patch`).

## Disclaimer

This is an unofficial community app, not made or supported by Renson. Renson, Waves and Sense are trademarks of Renson.
