const WEAPONS_DATA = [
  { id: 'viper', name: 'VIPER', category: 'PRIMARY', rarity: 'UNCOMMON', price: 0, unlocked: true, grip: 'pistol', dmg: 25, rpm: 306, mag: 17, reload: 1.78, aim: 0.15, zoom: 1.2, weight: '1.15 KG', skin: 'FACTORY' },
  { id: 'gepard', name: 'GEPARD', category: 'PRIMARY', rarity: 'UNCOMMON', price: 84, unlocked: false, grip: 'rifle', dmg: 13, rpm: 588, mag: 30, reload: 1.95, aim: 0.21, zoom: 1.25, weight: '3.40 KG', skin: 'FACTORY' },
  { id: 'rattler', name: 'RATTLER', category: 'PRIMARY', rarity: 'RARE', price: 100, unlocked: false, grip: 'rifle', dmg: 19, rpm: 403, mag: 21, reload: 1.99, aim: 0.22, zoom: 1.3, weight: '3.10 KG', skin: 'FACTORY' },
  { id: 'squall', name: 'SQUALL', category: 'PRIMARY', rarity: 'RARE', price: 250, unlocked: false, grip: 'shotgun', dmg: 56, rpm: 143, mag: 5, reload: 2.84, aim: 0.22, zoom: 1.15, weight: '3.90 KG', skin: 'FACTORY' },
  { id: 'kodiak', name: 'KODIAK', category: 'PRIMARY', rarity: 'RARE', price: 550, unlocked: false, grip: 'rifle', dmg: 17, rpm: 451, mag: 24, reload: 1.98, aim: 0.24, zoom: 1.35, weight: '3.50 KG', skin: 'FACTORY' },
  { id: 'locust', name: 'LOCUST', category: 'PRIMARY', rarity: 'RARE', price: 600, unlocked: false, grip: 'rifle', dmg: 10, rpm: 750, mag: 40, reload: 2.12, aim: 0.20, zoom: 1.2, weight: '2.60 KG', skin: 'FACTORY' },
  { id: 'osprey', name: 'OSPREY', category: 'PRIMARY', rarity: 'EPIC', price: 650, unlocked: false, grip: 'rifle', dmg: 15, rpm: 522, mag: 27, reload: 1.76, aim: 0.21, zoom: 1.4, weight: '3.30 KG', skin: 'FACTORY' },
  { id: 'bison', name: 'BISON', category: 'PRIMARY', rarity: 'EPIC', price: 900, lockedForever: true, grip: 'rifle', dmg: 24, rpm: 380, mag: 20, reload: 2.05, aim: 0.23, zoom: 1.35, weight: '3.70 KG', skin: 'CLASSIC WOOD' },
  { id: 'mammoth', name: 'MAMMOTH', category: 'PRIMARY', rarity: 'LEGENDARY', price: 1800, lockedForever: true, grip: 'rifle', dmg: 32, rpm: 420, mag: 30, reload: 2.10, aim: 0.24, zoom: 1.45, weight: '4.10 KG', skin: 'DESERT GOLD' },
  { id: 'havoc', name: 'HAVOC', category: 'PRIMARY', rarity: 'LEGENDARY', price: 2500, lockedForever: true, grip: 'rifle', dmg: 120, rpm: 35, mag: 1, reload: 3.20, aim: 0.35, zoom: 1.5, weight: '6.50 KG', skin: 'LAUNCHER' },
  { id: 'kestrel', name: 'KESTREL', category: 'PRIMARY', rarity: 'LEGENDARY', price: 3360, unlocked: false, grip: 'sniper', dmg: 93, rpm: 80, mag: 4, reload: 2.14, aim: 0.36, zoom: 2.6, weight: '5.40 KG', skin: 'HEAVY BOLT' },
  { id: 'caracal', name: 'CARACAL', category: 'PRIMARY', rarity: 'CLASSIFIED', price: 5000, lockedForever: true, lockLabel: 'ELITE TIER 50', grip: 'rifle', dmg: 22, rpm: 460, mag: 25, reload: 1.90, aim: 0.20, zoom: 1.4, weight: '3.60 KG', skin: 'CLASSIFIED' },
  { id: 'volt', name: 'VOLT PULSE', category: 'SECONDARY', rarity: 'RARE', price: 150, unlocked: true, grip: 'pistol', dmg: 30, rpm: 280, mag: 15, reload: 1.50, aim: 0.14, zoom: 1.2, weight: '1.30 KG', skin: 'NEON' },
  { id: 'flashbang', name: 'FLASHBANG', category: 'FIELD KIT', rarity: 'UNCOMMON', price: 0, unlocked: true, grip: 'pistol', dmg: 0, rpm: 0, mag: 2, reload: 12.0, aim: 0.1, weight: '0.40 KG', skin: 'TACTICAL' },
  { id: 'grenade', name: 'PLASMA NADE', category: 'FIELD KIT', rarity: 'RARE', price: 200, unlocked: true, grip: 'pistol', dmg: 65, rpm: 0, mag: 2, reload: 15.0, aim: 0.1, weight: '0.55 KG', skin: 'PLASMA' }
];

const GUNSMITH_PARTS = {
  OPTIC: [
    { id: 'irons', name: 'IRONS', price: 0, zoomAdd: 0, aimAdd: 0 },
    { id: 'pinpoint', name: 'PINPOINT', price: 15, zoomAdd: 0.25, aimAdd: -0.02 },
    { id: 'greenlight', name: 'GREENLIGHT', price: 25, zoomAdd: 0.35, aimAdd: -0.02 },
    { id: 'wideview', name: 'WIDEVIEW', price: 30, zoomAdd: 0.6, aimAdd: 0.01 },
    { id: 'sentry', name: 'SENTRY 4X', price: 45, zoomAdd: 1.5, aimAdd: 0.03 },
    { id: 'sniper6x', name: '6X SCOPE', price: 65, zoomAdd: 2.6, aimAdd: 0.05 }
  ],
  MUZZLE: [
    { id: 'std_muzzle', name: 'STANDARD', price: 0, dmgAdd: 0 },
    { id: 'suppressor', name: 'SUPPRESSOR', price: 30, dmgAdd: 2 },
    { id: 'comp', name: 'COMPENSATOR', price: 40, dmgAdd: 4 }
  ],
  BARREL: [
    { id: 'std_barrel', name: 'FACTORY', price: 0, dmgAdd: 0 },
    { id: 'heavy_barrel', name: 'HEAVY BARREL', price: 50, dmgAdd: 6 }
  ],
  UNDERBARREL: [
    { id: 'no_grip', name: 'NONE', price: 0, aimAdd: 0 },
    { id: 'foregrip', name: 'FOREGRIP', price: 25, aimAdd: -0.03 }
  ],
  TACTICAL: [
    { id: 'no_tac', name: 'NONE', price: 0, aimAdd: 0 },
    { id: 'laser_sight', name: 'LASER SIGHT', price: 35, aimAdd: -0.04 }
  ],
  MAGAZINE: [
    { id: 'std_mag', name: 'STANDARD', price: 0, magAdd: 0 },
    { id: 'ext_mag', name: 'EXTENDED MAG', price: 40, magAdd: 10 }
  ],
  STOCK: [
    { id: 'std_stock', name: 'FACTORY', price: 0, aimAdd: 0 },
    { id: 'tac_stock', name: 'TACTICAL STOCK', price: 30, aimAdd: -0.02 }
  ],
  ACTION: [
    { id: 'std_action', name: 'STANDARD', price: 0, rpmAdd: 0 },
    { id: 'rapid_bolt', name: 'RAPID BOLT', price: 55, rpmAdd: 60 }
  ]
};
function getWeaponSVG(weaponId, equippedParts) {
  const parts = equippedParts || {};
  const hasScope = parts.OPTIC && parts.OPTIC !== 'irons';
  const isLongScope = parts.OPTIC === 'sniper6x' || parts.OPTIC === 'sentry';
  const hasSupp = parts.MUZZLE && parts.MUZZLE !== 'std_muzzle';
  const hasGrip = parts.UNDERBARREL && parts.UNDERBARREL !== 'no_grip';
  const hasExt = parts.MAGAZINE && parts.MAGAZINE !== 'std_mag';

  const defs = '<defs><linearGradient id="gunMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#475569"/><stop offset="45%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090d16"/></linearGradient><linearGradient id="tanBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d6bc94"/><stop offset="55%" stop-color="#a88b63"/><stop offset="100%" stop-color="#6b563a"/></linearGradient></defs>';

  const scopeSVG = hasScope
    ? (isLongScope
        ? '<rect x="132" y="42" width="90" height="15" rx="4" fill="url(#gunMetal)" stroke="#94a3b8" stroke-width="1.5"/><circle cx="132" cy="49" r="9" fill="#020617" stroke="#38bdf8" stroke-width="2"/><circle cx="222" cy="49" r="10" fill="#020617" stroke="#38bdf8" stroke-width="2"/><rect x="155" y="57" width="8" height="6" fill="#0f172a"/><rect x="195" y="57" width="8" height="6" fill="#0f172a"/>'
        : '<rect x="156" y="46" width="38" height="13" rx="3" fill="url(#gunMetal)" stroke="#64748b" stroke-width="1.5"/><circle cx="175" cy="52" r="3" fill="#22c55e"/>')
    : '';

  const suppSVG = hasSupp ? '<rect x="304" y="64" width="46" height="13" rx="3" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>' : '';
  const gripSVG = hasGrip ? '<polygon points="222,86 236,86 230,114 217,114" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>' : '';

  if (weaponId === 'viper' || weaponId === 'volt') {
    const barrelAccent = weaponId === 'volt' ? '#a855f7' : '#d97706';
    return '<svg viewBox="0 0 360 175" class="weapon-svg">' + defs +
      '<polygon points="118,58 242,58 248,79 114,79" fill="url(#gunMetal)" stroke="#64748b" stroke-width="1.5"/>' +
      '<rect x="165" y="59" width="36" height="8" rx="1" fill="' + barrelAccent + '"/>' +
      '<line x1="126" y1="63" x2="126" y2="75" stroke="#94a3b8" stroke-width="2"/><line x1="133" y1="63" x2="133" y2="75" stroke="#94a3b8" stroke-width="2"/><line x1="216" y1="63" x2="216" y2="75" stroke="#94a3b8" stroke-width="2"/><line x1="223" y1="63" x2="223" y2="75" stroke="#94a3b8" stroke-width="2"/>' +
      '<polygon points="122,79 235,79 228,91 126,91" fill="#0f172a" stroke="#334155" stroke-width="1"/>' +
      '<polygon points="124,89 156,89 144,152 108,152" fill="#111827" stroke="#374151" stroke-width="2"/>' +
      '<rect x="122" y="102" width="22" height="38" rx="2" fill="#1f2937"/>' +
      scopeSVG + suppSVG + '</svg>';
  }

  if (weaponId === 'squall') {
    return '<svg viewBox="0 0 360 175" class="weapon-svg">' + defs +
      '<polygon points="36,84 114,71 114,93 36,115" fill="#111827" stroke="#374151" stroke-width="2"/>' +
      '<rect x="114" y="67" width="194" height="9" rx="2" fill="url(#gunMetal)" stroke="#64748b" stroke-width="1"/>' +
      '<rect x="114" y="79" width="182" height="7" rx="2" fill="#334155"/>' +
      '<rect x="182" y="77" width="74" height="13" rx="3" fill="#090d16" stroke="#475569" stroke-width="1.5"/>' +
      scopeSVG + suppSVG + '</svg>';
  }

  const isTan = weaponId === 'caracal' || weaponId === 'mammoth';
  const fillUrl = isTan ? 'url(#tanBody)' : 'url(#gunMetal)';
  const magH = hasExt ? 58 : 42;

  return '<svg viewBox="0 0 360 175" class="weapon-svg">' + defs +
    '<polygon points="38,66 108,62 108,88 38,106" fill="' + fillUrl + '" stroke="#475569" stroke-width="1.5"/>' +
    '<rect x="108" y="60" width="152" height="25" rx="3" fill="' + fillUrl + '" stroke="#64748b" stroke-width="1.5"/>' +
    '<line x1="115" y1="60" x2="255" y2="60" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="5,3"/>' +
    '<rect x="260" y="66" width="46" height="8" fill="#1e293b"/>' +
    '<polygon points="122,85 144,85 134,136 112,136" fill="#0f172a" stroke="#374151" stroke-width="1.5"/>' +
    '<polygon points="170,85 198,85 205,' + (85 + magH) + ' 176,' + (85 + magH) + '" fill="' + (isTan ? '#b89b72' : '#1f2937') + '" stroke="#475569" stroke-width="1.5"/>' +
    scopeSVG + suppSVG + gripSVG + '</svg>';
}
function getFirstPersonWeaponHTML(weaponId, equippedParts) {
  const w = WEAPONS_DATA.find(function(x) { return x.id === weaponId; }) || WEAPONS_DATA[0];
  const parts = equippedParts || {};
  const hasScope = parts.OPTIC && parts.OPTIC !== 'irons';
  const isTan = weaponId === 'caracal' || weaponId === 'mammoth';
  const bodyCol = isTan ? '#c2a378' : '#1e293b';

  const leftSupportHand = w.grip === 'pistol'
    ? '<ellipse cx="118" cy="155" rx="26" ry="34" transform="rotate(-18 118 155)" fill="#1f2937" stroke="#475569" stroke-width="2"/>'
    : '<ellipse cx="95" cy="128" rx="24" ry="32" transform="rotate(25 95 128)" fill="#1f2937" stroke="#475569" stroke-width="2"/>';

  const sightTop = hasScope
    ? '<circle cx="150" cy="56" r="18" fill="rgba(15,23,42,0.85)" stroke="#38bdf8" stroke-width="3"/><circle cx="150" cy="56" r="2" fill="#00e676"/>'
    : '<rect x="144" y="62" width="12" height="10" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>';

  return '<svg viewBox="0 0 300 200" style="width:100%;height:auto;display:block;filter:drop-shadow(0 12px 20px rgba(0,0,0,0.8));">' +
    sightTop +
    '<polygon points="134,72 166,72 178,145 122,145" fill="' + bodyCol + '" stroke="#64748b" stroke-width="2"/>' +
    '<rect x="142" y="74" width="16" height="58" rx="2" fill="#334155"/>' +
    '<line x1="150" y1="74" x2="150" y2="132" stroke="' + (w.grip === 'pistol' ? '#f59e0b' : '#38bdf8') + '" stroke-width="2"/>' +
    leftSupportHand +
    '<ellipse cx="168" cy="162" rx="28" ry="38" transform="rotate(-12 168 162)" fill="#111827" stroke="#374151" stroke-width="2.5"/>' +
    '<rect x="154" y="140" width="24" height="12" rx="4" fill="#334155"/>' +
    '</svg>';
}

function playAttachmentClickSFX() {
  if (!playerState || !playerState.sound) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.07);
    g.gain.setValueAtTime(0.35, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.07);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.07);
  } catch (e) {}
}
