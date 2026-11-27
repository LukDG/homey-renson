'use strict';

// Installation details from /v1/constellation/global (+ uptime / state), shown as read-only labels in the device settings.
const ROOMS = {
  BathRoom: 'Badkamer', BathRoomWithoutToilet: 'Badkamer zonder toilet', BedRoom: 'Slaapkamer', ClosedKitchen: 'Gesloten keuken',
  Kitchen: 'Keuken', LaundryRoom: 'Wasplaats', LivingRoom: 'Woonkamer', Office: 'Kantoor', Shower: 'Douche',
  Storage: 'Berging', Study: 'Studeerkamer', Toilet: 'Toilet',
};

function val(g, key) {
  const v = g && g[key] && g[key].value;
  return v === undefined || v === null ? '' : String(v);
}

function duration(sec, nl) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  const d = Math.floor(sec / 86400); const h = Math.floor((sec % 86400) / 3600); const m = Math.floor((sec % 3600) / 60);
  const hu = nl ? 'u' : 'h';
  return d ? `${d} d ${h} ${hu}` : `${h} ${hu} ${m} min`;
}

async function readInstall(api, extra = {}, lang = 'en') {
  const nl = lang === 'nl';
  const [g, up, st] = await Promise.all([
    api.getGlobal(),
    api.get('/v1/global/uptime').catch(() => null),
    api.getDeviceState().catch(() => null),
  ]);
  const room = val(g, 'room_type') || val(g, 'icon');
  const roomName = nl ? (ROOMS[room] || room) : room.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/Room/g, 'room').replace(/^./, (c) => c.toUpperCase());
  const info = {
    info_product: [val(g, 'product_name'), val(g, 'subtype') !== 'DEFAULT' ? val(g, 'subtype') : ''].filter(Boolean).join(' '),
    info_serial: val(g, 'serial'),
    info_warranty: val(g, 'warranty'),
    info_sales_ref: val(g, 'sales_reference'),
    info_firmware: val(g, 'firmware_version'),
    info_pcb: [val(g, 'pcb_version') && `${nl ? 'versie' : 'version'} ${val(g, 'pcb_version')}`, val(g, 'pcb_g_number'), val(g, 'pcb_serial')].filter(Boolean).join(' · '),
    info_room: roomName,
    info_address: [val(g, 'street'), [val(g, 'postal_code'), val(g, 'city')].filter(Boolean).join(' '), val(g, 'country')].filter(Boolean).join(', '),
    info_uptime: up && up.uptime !== undefined ? duration(up.uptime, nl) : '',
    info_state: st && st.device_state ? st.device_state : '',
    ...extra,
  };
  if (val(g, 'building_type')) info.info_building = nl && val(g, 'building_type') === 'Residential' ? 'Residentieel' : val(g, 'building_type');
  return info;
}

/** Update only changed labels (setSettings does not trigger onSettings). */
async function applyInstall(device, info) {
  const changed = Object.keys(info).filter((k) => device.getSetting(k) !== info[k]);
  if (changed.length) await device.setSettings(Object.fromEntries(changed.map((k) => [k, info[k]])));
}

function settingsGroup(extraChildren = []) {
  const L = (id, en, nl) => ({ id, type: 'label', value: '', label: { en, nl } });
  return {
    type: 'group', id: 'installation', label: { en: 'Installation details', nl: 'Installatiegegevens' },
    children: [
      L('info_product', 'Product', 'Product'),
      L('info_serial', 'Serial number', 'Serienummer'),
      L('info_warranty', 'Warranty number', 'Garantienummer'),
      L('info_sales_ref', 'Sales reference', 'Verkoopreferentie'),
      L('info_firmware', 'Firmware', 'Firmware'),
      L('info_pcb', 'Circuit board', 'Printplaat'),
      L('info_room', 'Room type', 'Ruimtetype'),
      ...extraChildren,
      L('info_address', 'Address', 'Adres'),
      L('info_uptime', 'Uptime', 'Uptime'),
      L('info_state', 'Device state', 'Toestelstatus'),
    ],
  };
}

module.exports = { readInstall, applyInstall, settingsGroup };
