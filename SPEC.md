# be.lukdg.renson — Homey-app voor Renson Waves & Sense (lokaal)

Status: spec v0.1 — 2026-11-26. Volledig lokale app (geen cloud, geen login),
gebaseerd op de /v1-API van de toestellen zelf. Zie api-findings.md voor ruwe data.

## Doel
De bestaande officiële Renson®-app voor Homey ondersteunt alleen Healthbox 3.0 en
Endura Delta. Deze app voegt de **Waves** (ventilatie) en de **Sense** (luchtkwaliteit)
toe, lokaal op het LAN.

## Architectuur
- Homey SDK v3 (zoals be.lukdg.noxon / be.lukdg.onearz)
- App-ID: be.lukdg.renson ; compatibility >=5.0.0 ; platform local
- Geen externe libs nodig: ingebouwde fetch/https naar http(s)://<ip>/v1/...
- Zelf-ondertekend Renson-cert → https met rejectUnauthorized:false, of gewoon http
- Polling-interval instelbaar per device (default 30 s voor Waves, 60 s voor Sense)
- Pairing: handmatig IP invoeren + verificatie via GET /v1/constellation/global
  (optioneel later: mDNS/SSDP-scan; nu niet nodig, IP's zijn bekend)

## Driver 1 — "waves" (ventilatie-unit)
Eén device per Waves. Identificatie via serial uit /v1/constellation/global.
Poll: /v1/constellation/sensor, /v1/constellation/actuator, /v1/decision/room, /v1/decision/profile

Capabilities (lezen):
- measure_temperature        ← sensor temp (deg C)
- measure_humidity           ← sensor rh (pct)
- measure_co2? nee (Waves heeft geen co2; wel avoc ruw) → custom measure_voc_raw (ppm)
- custom measure_flow_rate   ← actuator flow_rate (M3/h)
- custom measure_rpm         ← actuator rpm
- custom alarm/measure: huidige profiel (eco/health/intense) → custom enum sensor

Capabilities (bedienen):
- custom picker "ventilation_profile" (eco / health / intense) → set via /v1/decision/room of /v1/decision/profile
- onoff of custom "boost" knop → POST|PUT /v1/decision/room/boost {enable, level, timeout}
  (methode + body bevestigd door boost-test; default level 100, timeout 1800)

Flow-kaarten:
- trigger: debiet veranderd, vochtigheid boven X, profiel veranderd
- condition: boost actief?, profiel is …
- action: start boost (level, duur), stop boost, kies profiel, silent aan/uit

## Driver 2 — "sense" (luchtkwaliteitssensor)
Eén device per Sense. Poll: /v1/constellation/sensor, /v1/constellation/actuator (comfort), /v1/decision/comfort_index

Capabilities (lezen, allemaal sensoren):
- measure_co2                ← sensor co2 concentration (ppm)
- measure_temperature        ← sensor temp (deg C)
- measure_humidity           ← sensor rh (pct)
- measure_luminance          ← sensor light lux (als >=0)
- measure_noise (custom dB)  ← sensor sound average_level (dB)
- measure_voc_raw (custom)   ← sensor avoc
- custom measure_comfort     ← actuator renson_comfort (0-100)
Geen bediening (Sense heeft geen eigen actuator; stuurt Waves via RF/decision).

Flow-kaarten:
- trigger: CO2 boven/onder drempel, comfort-index gezakt onder X
- condition: CO2 boven X, comfort onder X
- (action: geen — read-only device)

## Versienummering & changelog
Zelfde schema als de andere apps; CHANGELOG.md bijhouden vanaf 0.1.0.

## Nog te bevestigen
- boost-test (methode PUT vs POST, exacte respons)
- profiel-wijzig-endpoint exact (room vs profile) — leezen eerst, schrijven testen
- sensor-indexen Sense: welke index = voc/dust/rh/temp (uit volledige sensor-JSON)
