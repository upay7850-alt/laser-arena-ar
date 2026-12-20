const RANKS_LADDER = [
  { id: 'recruit', name: 'RECRUIT', winsReq: 0, reward: 0, color: '#ff5e1a' },
  { id: 'scout', name: 'SCOUT', winsReq: 5, reward: 100, color: '#38bdf8' },
  { id: 'vanguard', name: 'VANGUARD', winsReq: 15, reward: 200, color: '#d946ef' },
  { id: 'ace', name: 'ACE', winsReq: 30, reward: 300, color: '#22c55e' },
  { id: 'phantom', name: 'PHANTOM', winsReq: 50, reward: 500, color: '#facc15' },
  { id: 'master', name: 'LIGHT MASTER', winsReq: 100, reward: 1000, color: '#ef4444' }
];

const TAG_CARDS_DATA = [
  { id: 'standard', name: 'STANDARD', rarity: 'COMMON', price: 0, animClass: 'frame-standard' },
  { id: 'grid', name: 'GRID', rarity: 'EPIC', price: 150, animClass: 'frame-grid' },
  { id: 'skyline', name: 'SKYLINE', rarity: 'RARE', price: 150, animClass: 'frame-skyline' },
  { id: 'static', name: 'STATIC', rarity: 'EPIC', price: 150, animClass: 'frame-static' }
];

const TAG_EFFECTS_DATA = [
  { id: 'none', name: 'NONE', sub: 'STANDARD ISSUE', price: 0, animClass: 'fx-none' },
  { id: 'shockwave', name: 'SHOCKWAVE', sub: 'SONIC PULSE', price: 350, animClass: 'fx-shockwave' },
  { id: 'scanline', name: 'SCANLINE', sub: 'CYBER BEAM', price: 350, animClass: 'fx-scanline' },
  { id: 'static_burst', name: 'STATIC BURST', sub: 'ARC GLITCH', price: 350, animClass: 'fx-glitch' }
];

const STORE_PACKS = [
  { id: 'free_daily', title: 'DAILY SUPPLY', tag: 'FREE', priceText: 'CLAIM FREE', coins: 50, weaponId: null, isFree: true },
  { id: 'founders', title: "FOUNDER'S KIT", tag: '6D 23H', priceText: '₹550.00', coins: 28, weaponId: 'kodiak', isFree: false },
  { id: 'deluxe', title: 'DELUXE', tag: '6D 23H', priceText: '₹1,650.00', coins: 28, weaponId: 'caracal', isFree: false },
  { id: 'squall_pack', title: 'SQUALL PACK', tag: 'LIMITED', priceText: 'L 250', coins: 0, weaponId: 'squall', isFree: false },
  { id: 'volt_pack', title: 'VOLT PACK', tag: 'LIMITED', priceText: 'L 150', coins: 0, weaponId: 'volt', isFree: false },
  { id: 'longbow_pack', title: 'LONGBOW PACK', tag: 'ELITE', priceText: 'L 1200', coins: 0, weaponId: 'longbow', isFree: false }
];

const LEADERBOARD_DATA = [
  { name: 'HIYO', weapon: 'VIPER', flag: '🇮🇳', soloWave: 'W200', squadWave: 'W185' },
  { name: 'KSZENX', weapon: 'KODIAK', flag: '🇺🇸', soloWave: 'W165', squadWave: 'W172' },
  { name: 'MATEEN.01', weapon: 'RATTLER', flag: '🇦🇪', soloWave: 'W165', squadWave: 'W160' },
  { name: 'VIPER_IND', weapon: 'GEPARD', flag: '🇮🇳', soloWave: 'W142', squadWave: 'W150' },
  { name: 'SHADOW_X', weapon: 'LOCUST', flag: '🇯🇵', soloWave: 'W128', squadWave: 'W134' },
  { name: 'NOVA_AR', weapon: 'CARACAL', flag: '🇬🇧', soloWave: 'W115', squadWave: 'W120' }
];

function getRankByWins(wins) {
  let current = RANKS_LADDER[0];
  let next = RANKS_LADDER[1];
  for (let i = 0; i < RANKS_LADDER.length; i++) {
    if (wins >= RANKS_LADDER[i].winsReq) {
      current = RANKS_LADDER[i];
      next = RANKS_LADDER[i + 1] || null;
    }
  }
  return { current, next };
}
