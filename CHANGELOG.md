# Changelog

## 2026.1127.0 — 2026-11-27
- Boostniveau van de Waves instelbaar tot 200% (toestelinstelling en Flow-kaart); was 120%.

## 2026.1126.7 — 2026-11-26
- Vertaald naar alle 13 Homey-talen (en, nl, de, fr, it, sv, no, es, da, ru, pl, ko, ar), ook het pairingscherm en de foutmeldingen.
- "socket hang up" opgelost: één verzoek tegelijk per toestel, geen keep-alive, één nieuwe poging bij een verbroken verbinding (niet bij herstart), en geen opstapelende polls.

## 2026.1126.6 — 2026-11-26
- Toestel herstarten (Waves en Sense) als onderhoudsactie en als Flow-kaart, via de eigen herstartknop van het toestel; instellingen blijven behouden. Geen fabrieksreset.

## 2026.1126.5 — 2026-11-26
- Installatiegegevens in de toestelinstellingen (Waves en Sense): product, serienummer, garantienummer, verkoopreferentie, firmware, printplaat, ruimtetype, adres, uptime en toestelstatus; bij de Waves ook nominaal debiet en motor, bij de Sense het gebouwtype.

## 2026.1126.4 — 2026-11-26
- Waves: extra stil (aan/uit, start- en stoptijd, reductieniveau), minimaal ventilatieniveau en breeze in de toestelinstellingen; waarden worden uit het toestel gelezen en lokaal teruggeschreven.

## 2026.1126.3 — 2026-11-26
- Dashboardwidget Waves: debiet, temperatuur, vocht, toerental, profielkeuze en boostknop met resterende tijd.
- Dashboardwidget Sense: CO2-meter in de kleur van het niveau, comfortindex en overige metingen.

## 2026.1126.2 — 2026-11-26
- Sense: CO2-niveau (Laag/Gemiddeld/Hoog/Kritiek, EN 16798) en CO2-alarm, grenzen instelbaar.
- Optionele koppeling Sense → Waves op de instellingenpagina: boost zolang het CO2-alarm aan staat.
- Compatibiliteit >=12.3.0 (gelijk met de andere apps).

## 2026.1126.1 — 2026-11-26
- Nieuwe getekende store-afbeeldingen (app-tafereel, Waves, Sense) en eigen icoon per meting.
- Ventilatieprofiel (eco/health/intense) instelbaar, met Flow-trigger, -voorwaarde en -actie.
- Boost via standaard aan/uit (tegeltje + Google Home).
- CO2 en licht zonder decimalen; VOC zonder misleidende ppm; comfortindex in /100.
- Alle metingen in Insights; polling standaard 10 s.

## 2026.1126.0 — 2026-11-26
- Eerste versie. Volledig lokaal via de /v1-API van de toestellen (geen cloud, geen login).
- Driver **waves**: boost (PUT /v1/decision/room/boost), debiet, toerental, temperatuur, vocht, VOC. Flow-acties start/stop boost.
- Driver **sense**: CO2, temperatuur, vocht, VOC, licht, geluid, Renson-comfortindex.
- Pairing via handmatig IP-adres, geverifieerd op /v1/constellation/global.
- Lijniconen voor Waves en Sense; automatische IP-herontdekking op serienummer bij verlies van verbinding.
