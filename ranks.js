/* ranks.js - Exact Ranks, 5-Tier Ladder, 8 Tag Cards & 8 Tag Effects (Elastic + Coin Lock) */
(function () {
  const RK_KEY = 'lw_ranks_module_v1';
  const defaultRK = {
    activeTab: 'RANK LADDER',
    equippedCard: 'STANDARD',
    previewCard: 'STANDARD',
    unlockedCards: ['STANDARD'],
    equippedEffect: 'NONE',
    previewEffect: 'NONE',
    unlockedEffects: ['NONE']
  };

  let rk = Object.assign({}, defaultRK, JSON.parse(localStorage.getItem(RK_KEY) || '{}'));

  function saveRK() {
    localStorage.setItem(RK_KEY, JSON.stringify(rk));
  }

  function getCoins() {
    const stored = localStorage.getItem('lw_coins');
    if (stored !== null && !isNaN(parseInt(stored, 10))) return parseInt(stored, 10);
    const hud = document.getElementById('hud-coins');
    if (hud && !isNaN(parseInt(hud.textContent, 10))) return parseInt(hud.textContent, 10);
    return 0;
  }

  function setCoins(val) {
    const safe = Math.max(0, parseInt(val, 10) || 0);
    localStorage.setItem('lw_coins', String(safe));
    const hud = document.getElementById('hud-coins');
    if (hud) hud.textContent = String(safe);
  }

  function getWins() {
    return parseInt(localStorage.getItem('lw_wins') || '0', 10) || 0;
  }

  function getUserName() {
    return (localStorage.getItem('lw_username') || 'GUEST6484').toUpperCase();
  }

  function getEquippedGunSvg(w, h) {
    return '<svg viewBox="0 0 180 110" width="' + w + '" height="' + h + '">' +
      '<polygon points="48,54 72,54 64,98 38,98" fill="#1e293b" stroke="#475569" stroke-width="2"/>' +
      '<polygon points="52,58 67,58 60,92 44,92" fill="#0f172a"/>' +
      '<rect x="44" y="24" width="112" height="22" rx="2" fill="#334155" stroke="#64748b" stroke-width="1.5"/>' +
      '<rect x="78" y="22" width="32" height="7" rx="1" fill="#f59e0b"/>' +
      '<polygon points="34,28 44,26 44,36 32,38" fill="#f59e0b"/>' +
      '<rect x="128" y="26" width="24" height="14" fill="#94a3b8"/>' +
      '<rect x="52" y="46" width="96" height="8" fill="#1e293b"/>' +
      '<path d="M74,54 Q88,54 88,66 L70,66" fill="none" stroke="#64748b" stroke-width="3"/>' +
      '<path d="M78,55 Q82,60 77,64" fill="none" stroke="#cbd5e1" stroke-width="2.5"/>' +
      '</svg>';
  }

  const RARITY_COLORS = {
    COMMON: '#64748b',
    RARE: '#0284c7',
    EPIC: '#a855f7',
    LEGENDARY: '#eab308',
    MYTHIC: '#ef4444'
  };

  const LADDER_5 = [
    { id: 'RECRUIT', name: 'RECRUIT', wins: 0, reward: 'START', color: '#f97316' },
    { id: 'SCOUT', name: 'SCOUT', wins: 5, reward: 'L +100', color: '#06b6d4' },
    { id: 'VANGUARD', name: 'VANGUARD', wins: 15, reward: 'L +200', color: '#c084fc' },
    { id: 'ACE', name: 'ACE', wins: 30, reward: 'L +300', color: '#10b981' },
    { id: 'PHANTOM', name: 'PHANTOM', wins: 50, reward: 'L +500', color: '#facc15' }
  ];

  // 1 फ्री + 3 सस्ते (50, 100, 150) + 4 महंगे (300, 400, 500, 600)
  const TAG_CARDS_LIST = [
    {
      id: 'STANDARD', name: 'STANDARD', rarity: 'COMMON', price: 0,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#102542"/><rect x="16" y="16" width="288" height="108" fill="none" stroke="#1e3a5f" stroke-width="2"/></svg>'
    },
    {
      id: 'SKYLINE', name: 'SKYLINE', rarity: 'RARE', price: 50,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#0b1d3a"/><rect x="20" y="55" width="28" height="85" fill="#1e3a5f"/><rect x="54" y="35" width="34" height="105" fill="#162d4c"/><rect x="94" y="65" width="24" height="75" fill="#1e3a5f"/><rect x="124" y="25" width="38" height="115" fill="#0f2342"/><rect x="168" y="48" width="30" height="92" fill="#1e3a5f"/><rect x="204" y="38" width="36" height="102" fill="#162d4c"/><rect x="246" y="60" width="54" height="80" fill="#0f2342"/><g fill="#fde047" opacity="0.75"><rect x="60" y="44" width="4" height="4"/><rect x="72" y="54" width="4" height="4"/><rect x="134" y="38" width="4" height="4"/><rect x="146" y="52" width="4" height="4"/><rect x="214" y="48" width="4" height="4"/></g></svg>'
    },
    {
      id: 'STATIC', name: 'STATIC', rarity: 'RARE', price: 100,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#111827"/><polyline points="175,0 155,48 182,56 148,118" fill="none" stroke="#e0e7ff" stroke-width="3"/><polyline points="175,0 155,48 182,56 148,118" fill="none" stroke="#818cf8" stroke-width="7" opacity="0.4"/></svg>'
    },
    {
      id: 'GRID', name: 'GRID', rarity: 'EPIC', price: 150,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><defs><linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#040b1a"/><stop offset="55%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#09152e"/></linearGradient></defs><rect width="320" height="140" fill="url(#gSky)"/><g stroke="#38bdf8" stroke-opacity="0.4" stroke-width="1"><line x1="0" y1="78" x2="320" y2="78"/><line x1="0" y1="90" x2="320" y2="90"/><line x1="0" y1="106" x2="320" y2="106"/><line x1="0" y1="125" x2="320" y2="125"/><line x1="160" y1="70" x2="0" y2="140"/><line x1="160" y1="70" x2="80" y2="140"/><line x1="160" y1="70" x2="160" y2="140"/><line x1="160" y1="70" x2="240" y2="140"/><line x1="160" y1="70" x2="320" y2="140"/></g><line x1="160" y1="70" x2="0" y2="102" stroke="#38bdf8" stroke-width="3"/><line x1="160" y1="70" x2="320" y2="102" stroke="#f43f5e" stroke-width="3"/><circle cx="160" cy="70" r="8" fill="#ffffff"/></svg>'
    },
    {
      id: 'CYBER_ANIME', name: 'CYBER ANIME', rarity: 'EPIC', price: 300,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><defs><linearGradient id="gAni" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#3b0764"/><stop offset="50%" stop-color="#be185d"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs><rect width="320" height="140" fill="url(#gAni)"/><polygon points="0,0 130,0 70,140 0,140" fill="#f472b6" opacity="0.25"/><circle cx="240" cy="65" r="36" fill="none" stroke="#fbcfe8" stroke-width="2" opacity="0.6"/></svg>'
    },
    {
      id: 'ROYAL_GOLD', name: 'ROYAL GOLD', rarity: 'LEGENDARY', price: 400,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><defs><linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#451a03"/><stop offset="50%" stop-color="#b45309"/><stop offset="100%" stop-color="#78350f"/></linearGradient></defs><rect width="320" height="140" fill="url(#gGold)"/><polygon points="0,140 160,20 320,140" fill="#f59e0b" opacity="0.22"/><rect x="8" y="8" width="304" height="124" fill="none" stroke="#fde047" stroke-width="2"/></svg>'
    },
    {
      id: 'DRAGON_FLAME', name: 'DRAGON FLAME', rarity: 'LEGENDARY', price: 500,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#1c0a0a"/><ellipse cx="160" cy="135" rx="170" ry="65" fill="#dc2626" opacity="0.55"/><ellipse cx="160" cy="140" rx="120" ry="42" fill="#f97316" opacity="0.65"/></svg>'
    },
    {
      id: 'EMERALD_PULSE', name: 'EMERALD PULSE', rarity: 'MYTHIC', price: 600,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#022c22"/><polyline points="0,70 90,70 115,35 140,105 165,45 190,85 210,70 320,70" fill="none" stroke="#00e676" stroke-width="3"/></svg>'
    }
  ];
  const TAG_EFFECTS_LIST = [
    { id: 'NONE', name: 'NONE', rarity: 'COMMON', price: 0, barCol: '#f97316', fxOverlay: '' },
    {
      id: 'SHOCKWAVE', name: 'SHOCKWAVE', rarity: 'RARE', price: 75, barCol: '#38bdf8',
      fxOverlay: '<div style="position:absolute;right:18px;top:14px;bottom:14px;width:36px;border-right:4px solid #38bdf8;border-radius:50%;box-shadow:6px 0 16px #38bdf8;animation:lwrkWave 1.3s infinite;"></div>'
    },
    {
      id: 'SCANLINE', name: 'SCANLINE', rarity: 'RARE', price: 120, barCol: '#14b8a6',
      fxOverlay: '<div style="position:absolute;top:10px;bottom:10px;left:45%;width:3px;background:#2dd4bf;box-shadow:0 0 14px #2dd4bf;animation:lwrkScan 1.8s linear infinite;"></div>'
    },
    {
      id: 'SOLAR_FLARE', name: 'SOLAR FLARE', rarity: 'EPIC', price: 180, barCol: '#fb923c',
      fxOverlay: '<div style="position:absolute;inset:0;box-shadow:inset 0 0 28px rgba(249,115,22,0.65);animation:lwrkWave 1.2s infinite;"></div>'
    },
    {
      id: 'STATIC_BURST', name: 'STATIC BURST', rarity: 'MYTHIC', price: 350, barCol: '#f97316',
      fxOverlay: '<div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(148,163,184,0.14) 0px,rgba(148,163,184,0.14) 1px,transparent 1px,transparent 4px);animation:lwrkFlick 0.7s infinite;"></div><div style="position:absolute;top:36%;left:32%;right:14px;height:2px;background:#e2e8f0;box-shadow:0 0 8px #fff;"></div>'
    },
    {
      id: 'GOLDEN_AURA', name: 'GOLDEN AURA', rarity: 'LEGENDARY', price: 450, barCol: '#facc15',
      fxOverlay: '<div style="position:absolute;inset:0;border:2px solid #fde047;box-shadow:inset 0 0 24px rgba(250,204,21,0.55);animation:lwrkWave 1.4s infinite;"></div>'
    },
    {
      id: 'ANIME_SLASH', name: 'ANIME SLASH', rarity: 'MYTHIC', price: 500, barCol: '#f43f5e',
      fxOverlay: '<div style="position:absolute;top:15%;left:20%;width:70%;height:3px;background:#fb7185;transform:rotate(-16deg);box-shadow:0 0 12px #f43f5e;animation:lwrkFlick 0.9s infinite;"></div>'
    },
    {
      id: 'VOID_VORTEX', name: 'VOID VORTEX', rarity: 'MYTHIC', price: 600, barCol: '#a855f7',
      fxOverlay: '<div style="position:absolute;inset:0;box-shadow:inset 0 0 32px rgba(168,85,247,0.75);animation:lwrkWave 1.1s infinite;"></div>'
    }
  ];
    return [
      '<div class="lwrk-split">',
      '<div class="lwrk-prev-side">',
      '<div class="lwrk-prev-frame">',
      '<div style="position:absolute;top:14px;left:16px;right:16px;height:4px;background:' + ef.barCol + ';"></div>',
      '<div style="display:flex;align-items:center;gap:14px;position:relative;z-index:2;">',
      getEquippedGunSvg(150, 96),
      '<div><div style="font-size:11px;font-weight:800;color:#cbd5e1;letter-spacing:1px;">TAGGED BY</div><div style="font-size:18px;font-weight:900;letter-spacing:1px;margin-top:2px;">' + uname + '</div></div>',
      '</div>',
      ef.fxOverlay,
      '</div>',
      '<div style="margin-top:8px;"><div style="font-size:17px;font-weight:900;letter-spacing:1px;">' + ef.name + '</div><span style="display:inline-block;background:' + efRCol + ';color:#fff;font-size:10px;font-weight:900;padding:2px 8px;letter-spacing:1px;">' + ef.rarity + '</span></div>',
      '</div>',
      '<div class="lwrk-right-side">',
      '<div class="lwrk-grid-scroll" id="lwrk-v-scroll"><div class="lwrk-grid">' + efTiles + '</div></div>',
      efBtn,
      '</div></div>'
    ].join('');
  }
