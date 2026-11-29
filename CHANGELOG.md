# Changelog

## 2026.1129.2 — 2026-11-29
- Tabblad **Toestellen** op de instellingenpagina toont nu het kwaliteitsniveau naast elke waarde, als gekleurd label in de Renson-kleuren (blauw = goed, oranje = matig, rood = slecht).
- Sense-kaart toont nu ook VOC, licht en geluid.
- CO₂-niveau in het overzicht gebruikt dezelfde Renson-kleuren.

## 2026.1129.1 — 2026-11-29
- Kwaliteitsniveau per sensor met de grenzen uit de info-pop-ups van de Renson-app, per toestel instelbaar:
  - Waves: vocht (20/30/70/80 %) en temperatuur (18/20/27/28 °C), elk in 5 klassen.
  - Sense: vocht (20/25/60/70 %), temperatuur (18/20/27/28 °C), VOC (1250/2000), licht (6500/30000 lux), geluid (75/85 dB), comfortindex (60/80).
- Infoteksten van de Renson-app als tip (ⓘ) bij de grenswaarden, in alle 13 talen (nl/en/de/fr/ru officieel uit de app).
- Flow-kaarten: "Kwaliteit van een sensor veranderd" en "Kwaliteit van [sensor] is [niveau]".
- Sense: CO₂-niveau gebruikt nu de grenzen van de Renson-app (laag <900, gemiddeld 900–1300, hoog vanaf 1300 ppm, alarm vanaf 1300); "kritiek" (2000) blijft als extra Homey-trap. Bestaande toestellen met de oude standaardwaarden worden automatisch omgezet.
- Sense: VOC is nu de door het toestel berekende waarde (zoals in de Renson-app) in plaats van de ruwe sensorwaarde.

## 2026.1129.0 — 2026-11-29
- Instellingenpagina van de app opgedeeld in tabs, zoals bij de Noxon-app: **Toestellen** (nieuw statusoverzicht van alle Waves en Sense met online-status, kernwaarden en firmware), **Koppelingen**, **Instellingen** (logboek aan/uit) en **Logboek**.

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
