const WEAPONS_DATA = [
  { id: 'viper', name: 'VIPER', category: 'PRIMARY', rarity: 'UNCOMMON', price: 0, unlocked: true, dmg: 25, rpm: 306, mag: 17, reload: 1.78, aim: 0.15, zoom: 1.15, weight: '1.15 KG', color: '#00f0ff', skin: 'FACTORY' },
  { id: 'gepard', name: 'GEPARD', category: 'PRIMARY', rarity: 'UNCOMMON', price: 84, unlocked: false, dmg: 13, rpm: 588, mag: 30, reload: 1.95, aim: 0.21, zoom: 1.25, weight: '3.40 KG', color: '#22c55e', skin: 'FACTORY' },
  { id: 'rattler', name: 'RATTLER', category: 'PRIMARY', rarity: 'RARE', price: 100, unlocked: false, dmg: 19, rpm: 403, mag: 21, reload: 1.99, aim: 0.22, zoom: 1.3, weight: '3.10 KG', color: '#38bdf8', skin: 'FACTORY' },
  { id: 'squall', name: 'SQUALL', category: 'PRIMARY', rarity: 'RARE', price: 250, unlocked: false, dmg: 56, rpm: 143, mag: 5, reload: 2.84, aim: 0.22, zoom: 1.1, weight: '3.60 KG', color: '#f97316', skin: 'FACTORY' },
  { id: 'kodiak', name: 'KODIAK', category: 'PRIMARY', rarity: 'RARE', price: 550, unlocked: false, dmg: 17, rpm: 451, mag: 24, reload: 1.98, aim: 0.24, zoom: 1.35, weight: '3.50 KG', color: '#38bdf8', skin: 'FACTORY' },
  { id: 'locust', name: 'LOCUST', category: 'PRIMARY', rarity: 'RARE', price: 600, unlocked: false, dmg: 10, rpm: 750, mag: 40, reload: 2.12, aim: 0.20, zoom: 1.2, weight: '2.60 KG', color: '#a855f7', skin: 'FACTORY' },
  { id: 'caracal', name: 'CARACAL', category: 'PRIMARY', rarity: 'EPIC', price: 850, unlocked: false, dmg: 18, rpm: 448, mag: 23, reload: 1.95, aim: 0.21, zoom: 1.4, weight: '3.60 KG', color: '#facc15', skin: 'DESERT TAN' },
  { id: 'longbow', name: 'LONGBOW', category: 'PRIMARY', rarity: 'LEGENDARY', price: 1200, unlocked: false, dmg: 85, rpm: 65, mag: 6, reload: 2.60, aim: 0.35, zoom: 2.8, weight: '5.20 KG', color: '#ff3b30', skin: 'STRIKE' },
  { id: 'volt', name: 'VOLT PULSE', category: 'SECONDARY', rarity: 'RARE', price: 150, unlocked: true, dmg: 30, rpm: 280, mag: 15, reload: 1.50, aim: 0.14, zoom: 1.2, weight: '1.30 KG', color: '#a855f7', skin: 'FACTORY' },
  { id: 'flashbang', name: 'FLASHBANG', category: 'FIELD KIT', rarity: 'UNCOMMON', price: 0, unlocked: true, dmg: 0, rpm: 0, mag: 2, reload: 12.0, aim: 0.1, weight: '0.40 KG', color: '#ffffff', skin: 'TACTICAL' },
  { id: 'grenade', name: 'PLASMA NADE', category: 'FIELD KIT', rarity: 'RARE', price: 200, unlocked: true, dmg: 65, rpm: 0, mag: 2, reload: 15.0, aim: 0.1, weight: '0.55 KG', color: '#ff5e1a', skin: 'PLASMA' }
];

const GUNSMITH_PARTS = {
  OPTIC: [
    { id: 'irons', name: 'IRONS', price: 0, zoomAdd: 0, aimAdd: 0 },
    { id: 'pinpoint', name: 'PINPOINT 1X', price: 15, zoomAdd: 0.2, aimAdd: -0.02 },
    { id: 'greenlight', name: 'GREENLIGHT', price: 25, zoomAdd: 0.3, aimAdd: -0.02 },
    { id: 'wideview', name: '2X WIDEVIEW', price: 30, zoomAdd: 0.8, aimAdd: 0.01 },
    { id: 'sentry4x', name: '4X SENTRY', price: 45, zoomAdd: 1.6, aimAdd: 0.03 },
    { id: 'sniper6x', name: '6X SNIPER', price: 65, zoomAdd: 2.5, aimAdd: 0.05 }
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
  const is6x = parts.OPTIC === 'sniper6x' || parts.OPTIC === 'sentry4x';
  const hasSuppressor = parts.MUZZLE && parts.MUZZLE !== 'std_muzzle';
  const hasGrip = parts.UNDERBARREL && parts.UNDERBARREL !== 'no_grip';
  const hasExtMag = parts.MAGAZINE && parts.MAGAZINE !== 'std_mag';

  const scopeSVG = hasScope
    ? (is6x
        ? '<rect x="135" y="42" width="85" height="16" rx="4" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/><circle cx="135" cy="50" r="10" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><circle cx="220" cy="50" r="11" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>'
        : '<rect x="155" y="46" width="38" height="14" rx="3" fill="#1e293b" stroke="#22c55e" stroke-width="2"/><circle cx="174" cy="53" r="4" fill="#ef4444"/>')
    : '';

  const muzzleSVG = hasSuppressor
    ? '<rect x="295" y="64" width="48" height="14" rx="3" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>'
    : '';

  const gripSVG = hasGrip
    ? '<polygon points="215,86 228,86 222,116 209,116" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>'
    : '';

  const magHeight = hasExtMag ? 56 : 40;

  if (weaponId === 'viper' || weaponId === 'volt') {
    const accent = weaponId === 'volt' ? '#a855f7' : '#ff5e1a';
    return `<svg viewBox="0 0 360 160" class="weapon-svg">
      <polygon points="115,62 235,62 242,84 110,84" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
      <polygon points="120,84 225,84 215,96 125,96" fill="#1e293b"/>
      <polygon points="122,92 152,92 142,145 110,145" fill="#0f172a" stroke="#475569" stroke-width="2"/>
      <line x1="130" y1="72" x2="225" y2="72" stroke="${accent}" stroke-width="3"/>
      ${scopeSVG}${muzzleSVG}
    </svg>`;
  }

  if (weaponId === 'squall') {
    return `<svg viewBox="0 0 360 160" class="weapon-svg">
      <polygon points="45,82 115,72 115,94 45,112" fill="#1e293b" stroke="#475569" stroke-width="2"/>
      <rect x="115" y="68" width="185" height="10" rx="2" fill="#64748b"/>
      <rect x="115" y="81" width="170" height="8" rx="2" fill="#334155"/>
      <rect x="185" y="79" width="65" height="13" rx="3" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
      ${scopeSVG}${muzzleSVG}
    </svg>`;
  }

  const bodyColor = weaponId === 'caracal' ? '#c2a378' : (weaponId === 'gepard' ? '#475569' : '#263244');
  const trimColor = weaponId === 'longbow' ? '#ff3b30' : (weaponId === 'locust' ? '#a855f7' : '#38bdf8');

  return `<svg viewBox="0 0 360 160" class="weapon-svg">
    <polygon points="45,68 110,64 110,88 45,104" fill="${bodyColor}" stroke="#64748b" stroke-width="1.5"/>
    <rect x="110" y="60" width="145" height="26" rx="3" fill="${bodyColor}" stroke="#94a3b8" stroke-width="1.5"/>
    <rect x="255" y="66" width="42" height="10" fill="#1e293b"/>
    <polygon points="122,86 144,86 135,134 112,134" fill="#0f172a" stroke="#475569" stroke-width="1.5"/>
    <polygon points="168,86 194,86 202,${86 + magHeight} 175,${86 + magHeight}" fill="#1e293b" stroke="${trimColor}" stroke-width="1.5"/>
    <line x1="120" y1="73" x2="245" y2="73" stroke="${trimColor}" stroke-width="2.5"/>
    ${scopeSVG}${muzzleSVG}${gripSVG}
  </svg>`;
}
