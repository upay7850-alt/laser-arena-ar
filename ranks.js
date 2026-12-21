/* ranks.js - Complete 5-Tier Rank Ladder, 8 Tag Cards & 8 Tag Effects */
(function () {
  const RK_KEY = 'lw_ranks_module_v3';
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

  function injectRanksCSS() {
    if (document.getElementById('lw-ranks-css')) return;
    const css = [
      '@keyframes lwrkWave { 0%,100% { opacity:0.65; transform:scale(0.98); } 50% { opacity:1; transform:scale(1.03); } }',
      '@keyframes lwrkScan { 0% { left:25%; } 50% { left:88%; } 100% { left:25%; } }',
      '@keyframes lwrkFlick { 0%,100% { opacity:0.95; } 50% { opacity:0.55; } }',
      '#lw-ranks-root { position:fixed; inset:0; z-index:9998; background:linear-gradient(135deg,#071630 0%,#0d2b56 50%,#061329 100%); font-family:"Rajdhani",sans-serif; color:#ffffff; display:flex; flex-direction:column; padding:12px 22px 16px; user-select:none; overflow:hidden; }',
      '#lw-ranks-root::before { content:""; position:absolute; inset:0; pointer-events:none; background:repeating-linear-gradient(115deg,rgba(56,189,248,0.04) 0px,rgba(56,189,248,0.04) 2px,transparent 2px,transparent 10px); }',
      '.lwrk-top { display:flex; justify-content:space-between; align-items:center; position:relative; z-index:2; margin-bottom:10px; flex-shrink:0; }',
      '.lwrk-left { display:flex; align-items:center; gap:14px; }',
      '.lwrk-back { background:rgba(24,46,82,0.85); border:1px solid rgba(148,163,184,0.35); color:#fff; font-size:16px; font-weight:800; padding:6px 14px; cursor:pointer; clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%); }',
      '.lwrk-title { font-size:20px; font-weight:900; letter-spacing:2px; color:#f8fafc; }',
      '.lwrk-wins { font-size:15px; font-weight:800; letter-spacing:1.2px; color:#e2e8f0; }',
      '.lwrk-tabs { display:flex; gap:26px; border-bottom:1px solid rgba(148,163,184,0.2); position:relative; z-index:2; margin-bottom:14px; flex-shrink:0; }',
      '.lwrk-tab { background:none; border:none; color:#94a3b8; font-family:"Rajdhani",sans-serif; font-size:14px; font-weight:800; letter-spacing:1.3px; padding:6px 2px 10px; cursor:pointer; position:relative; }',
      '.lwrk-tab.active { color:#ffffff; }',
      '.lwrk-tab.active::after { content:""; position:absolute; left:0; right:0; bottom:-1px; height:3px; background:#38bdf8; }',
      '.lwrk-body { flex:1; position:relative; z-index:2; min-height:0; display:flex; flex-direction:column; }',
      '.lwrk-ladder-box { flex:1; background:rgba(15,35,66,0.82); border:1px solid rgba(148,163,184,0.22); overflow-x:auto; display:flex; align-items:center; padding:12px 24px; will-change:transform; }',
      '.lwrk-ladder-box::-webkit-scrollbar { height:0px; }',
      '.lwrk-node { flex:0 0 185px; display:flex; flex-direction:column; align-items:center; position:relative; padding-top:12px; }',
      '.lwrk-you-bar { position:absolute; top:0; width:110px; height:3px; background:#f97316; }',
      '.lwrk-hex-ring { width:62px; height:68px; display:flex; align-items:center; justify-content:center; clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%); margin:10px 0 12px; }',
      '.lwrk-hex-inner { width:52px; height:58px; background:#0d2342; display:flex; flex-direction:column; align-items:center; justify-content:center; clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%); }',
      '.lwrk-line { flex:0 0 46px; height:2px; background:rgba(148,163,184,0.35); margin-top:-26px; }',
      '.lwrk-split { flex:1; display:grid; grid-template-columns:1.25fr 1fr; gap:20px; min-height:0; }',
      '.lwrk-prev-side { display:flex; flex-direction:column; justify-content:space-between; min-height:0; }',
      '.lwrk-prev-frame { flex:1; background:rgba(15,35,66,0.85); border:1px solid rgba(148,163,184,0.22); padding:14px; display:flex; flex-direction:column; justify-content:center; position:relative; overflow:hidden; }',
      '.lwrk-right-side { display:flex; flex-direction:column; justify-content:space-between; gap:10px; min-height:0; }',
      '.lwrk-grid-scroll { flex:1; overflow-y:auto; padding-right:6px; will-change:transform; }',
      '.lwrk-grid-scroll::-webkit-scrollbar { width:4px; }',
      '.lwrk-grid-scroll::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.45); }',
      '.lwrk-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }',
      '.lwrk-tile { background:rgba(16,38,72,0.9); border:1.5px solid rgba(148,163,184,0.25); padding:6px; cursor:pointer; display:flex; flex-direction:column; gap:5px; }',
      '.lwrk-tile.selected { border:2px solid #38bdf8; box-shadow:0 0 12px rgba(56,189,248,0.3); }',
      '.lwrk-tile.equipped { border:2px solid #00e676; }',
      '.lwrk-buy-btn { width:100%; padding:11px; font-family:"Rajdhani",sans-serif; font-size:15px; font-weight:900; font-style:italic; letter-spacing:1.2px; cursor:pointer; text-align:center; border:1px solid #00e676; background:#009e49; color:#ffffff; }',
      '.lwrk-buy-btn.applied { background:rgba(24,48,84,0.9); border-color:rgba(148,163,184,0.3); color:#94a3b8; cursor:default; }',
      '.lwrk-buy-btn.locked { background:rgba(51,65,85,0.85); border-color:#64748b; color:#94a3b8; }'
    ].join('\n');
    const s = document.createElement('style');
    s.id = 'lw-ranks-css';
    s.textContent = css;
    document.head.appendChild(s);
  }
  function attachElastic(el, axis) {
    if (!el) return;
    let startP = 0;
    let pull = 0;
    let active = false;

    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startP = axis === 'x' ? e.touches.clientX : e.touches.clientY;
      pull = 0;
      active = false;
      el.style.transition = 'none';
    }, { passive: true });

    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const cur = axis === 'x' ? e.touches.clientX : e.touches.clientY;
      const d = cur - startP;
      const atStart = axis === 'x' ? el.scrollLeft <= 0 : el.scrollTop <= 0;
      const atEnd = axis === 'x'
        ? Math.ceil(el.scrollLeft + el.clientWidth) >= el.scrollWidth
        : Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight;

      if ((atStart && d > 0) || (atEnd && d < 0)) {
        active = true;
        const sign = d < 0 ? -1 : 1;
        const absD = Math.abs(d);
        pull = sign * (absD * 0.4) / (1 + absD * 0.0025);
        el.style.transform = axis === 'x' ? 'translate3d(' + pull + 'px,0,0)' : 'translate3d(0,' + pull + 'px,0)';
      } else if (active) {
        pull = 0;
        el.style.transform = 'translate3d(0,0,0)';
        active = false;
      }
    }, { passive: true });

    function end() {
      if (!active && pull === 0) return;
      el.style.transition = 'transform 0.45s cubic-bezier(0.22, 1.35, 0.36, 1)';
      el.style.transform = 'translate3d(0,0,0)';
      pull = 0;
      active = false;
    }

    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
  }

  function chevronSvg(col) {
    return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="' + col + '" stroke-width="2.5"><polyline points="6 11 12 6 18 11"/><polyline points="6 16 12 11 18 16"/><polyline points="6 21 12 16 18 21"/></svg>';
  }

  function buildBody() {
    const wins = getWins();
    const uname = getUserName();
    const coins = getCoins();

    if (rk.activeTab === 'RANK LADDER') {
      let curIdx = 0;
      for (let i = 0; i < LADDER_5.length; i++) {
        if (wins >= LADDER_5[i].wins) curIdx = i;
      }

      const nodesHtml = LADDER_5.map(function (r, idx) {
        const isYou = idx === curIdx;
        const isNext = idx === curIdx + 1;
        const topTag = isYou ? '<span style="color:#f97316;font-weight:900;font-size:12px;">YOU</span>' : (isNext ? '<span style="color:#38bdf8;font-weight:900;font-size:12px;">NEXT</span>' : '<span style="opacity:0;font-size:12px;">-</span>');
        const subTxt = isYou ? 'START' : (isNext ? (wins + ' / ' + r.wins + ' WINS') : (r.wins + ' WINS'));
        const rewardBadge = r.reward === 'START'
          ? '<div style="height:22px;"></div>'
          : '<div style="margin-top:12px;display:flex;align-items:center;gap:5px;font-size:13px;font-weight:800;"><span style="background:#2563eb;color:#fff;width:16px;height:16px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:10px;">L</span><span>' + r.reward.replace('L ', '') + '</span></div>';

        const node = [
          '<div class="lwrk-node">',
          isYou ? '<div class="lwrk-you-bar"></div>' : '',
          topTag,
          '<div class="lwrk-hex-ring" style="background:' + r.color + ';"><div class="lwrk-hex-inner">' + chevronSvg(r.color) + '</div></div>',
          '<div style="font-size:16px;font-weight:900;letter-spacing:1px;">' + r.name + '</div>',
          '<div style="font-size:11px;font-weight:800;color:' + (isNext ? '#38bdf8' : '#94a3b8') + ';">' + subTxt + '</div>',
          rewardBadge,
          '</div>'
        ].join('');

        return idx < LADDER_5.length - 1 ? (node + '<div class="lwrk-line"></div>') : node;
      }).join('');

      return '<div class="lwrk-ladder-box" id="lwrk-h-scroll">' + nodesHtml + '</div>';
    }
    if (rk.activeTab === 'TAG CARDS') {
      const card = TAG_CARDS_LIST.find(function (c) { return c.id === rk.previewCard; }) || TAG_CARDS_LIST[0];
      const unlocked = rk.unlockedCards.indexOf(card.id) !== -1;
      const applied = rk.equippedCard === card.id;
      const rCol = RARITY_COLORS[card.rarity] || '#64748b';

      let btnHtml = '';
      if (applied) {
        btnHtml = '<button class="lwrk-buy-btn applied">APPLIED</button>';
      } else if (unlocked) {
        btnHtml = '<button class="lwrk-buy-btn" onclick="window._lwrkEquipCard(\'' + card.id + '\')">EQUIP</button>';
      } else {
        const ok = coins >= card.price;
        btnHtml = '<button class="lwrk-buy-btn ' + (ok ? '' : 'locked') + '" onclick="window._lwrkBuyCard(\'' + card.id + '\')"><span style="background:#2563eb;color:#fff;padding:1px 6px;border-radius:50%;font-size:11px;margin-right:6px;">L</span>BUY ' + card.price + '</button>';
      }

      const tiles = TAG_CARDS_LIST.map(function (c) {
        const u = rk.unlockedCards.indexOf(c.id) !== -1;
        const eq = rk.equippedCard === c.id;
        const sel = rk.previewCard === c.id;
        const rc = RARITY_COLORS[c.rarity] || '#64748b';
        const rightTag = eq ? '<span style="color:#38bdf8;font-weight:900;">✓</span>' : (u ? '<span style="color:#00e676;font-size:10px;">OWNED</span>' : '<span style="font-size:11px;font-weight:800;">' + c.price + ' <span style="background:#2563eb;padding:0 4px;border-radius:50%;font-size:9px;">L</span></span>');
        return [
          '<div class="lwrk-tile ' + (sel ? 'selected' : '') + ' ' + (eq ? 'equipped' : '') + '" onclick="window._lwrkSelectCard(\'' + c.id + '\')">',
          '<div style="height:44px;width:100%;overflow:hidden;position:relative;">' + c.art + '</div>',
          '<div style="display:flex;justify-content:space-between;align-items:center;border-left:3px solid ' + rc + ';padding-left:6px;">',
          '<span style="font-size:12px;font-weight:800;">' + c.name + '</span>',
          rightTag,
          '</div></div>'
        ].join('');
      }).join('');

      return [
        '<div class="lwrk-split">',
        '<div class="lwrk-prev-side">',
        '<div class="lwrk-prev-frame">',
        '<div style="position:relative;width:100%;height:100%;overflow:hidden;border:1px solid rgba(255,255,255,0.18);">' + card.art + '<div style="position:absolute;bottom:8px;left:0;right:0;text-align:center;font-size:14px;font-weight:900;letter-spacing:1.2px;text-shadow:0 2px 6px #000;">' + uname + '</div></div>',
        '</div>',
        '<div style="margin-top:8px;"><div style="font-size:17px;font-weight:900;letter-spacing:1px;">' + card.name + '</div><span style="display:inline-block;background:' + rCol + ';color:#fff;font-size:10px;font-weight:900;padding:2px 8px;letter-spacing:1px;">' + card.rarity + '</span></div>',
        '</div>',
        '<div class="lwrk-right-side">',
        '<div class="lwrk-grid-scroll" id="lwrk-v-scroll"><div class="lwrk-grid">' + tiles + '</div></div>',
        btnHtml,
        '</div></div>'
      ].join('');
    }

    const ef = TAG_EFFECTS_LIST.find(function (e) { return e.id === rk.previewEffect; }) || TAG_EFFECTS_LIST[0];
    const efUnl = rk.unlockedEffects.indexOf(ef.id) !== -1;
    const efApp = rk.equippedEffect === ef.id;
    const efRCol = RARITY_COLORS[ef.rarity] || '#64748b';

    let efBtn = '';
    if (efApp) {
      efBtn = '<button class="lwrk-buy-btn applied">APPLIED</button>';
    } else if (efUnl) {
      efBtn = '<button class="lwrk-buy-btn" onclick="window._lwrkEquipEffect(\'' + ef.id + '\')">EQUIP</button>';
    } else {
      const okEf = coins >= ef.price;
      efBtn = '<button class="lwrk-buy-btn ' + (okEf ? '' : 'locked') + '" onclick="window._lwrkBuyEffect(\'' + ef.id + '\')"><span style="background:#2563eb;color:#fff;padding:1px 6px;border-radius:50%;font-size:11px;margin-right:6px;">L</span>BUY ' + ef.price + '</button>';
    }

    const efTiles = TAG_EFFECTS_LIST.map(function (item) {
      const u = rk.unlockedEffects.indexOf(item.id) !== -1;
      const eq = rk.equippedEffect === item.id;
      const sel = rk.previewEffect === item.id;
      const rc = RARITY_COLORS[item.rarity] || '#64748b';
      const rightTag = eq ? '<span style="color:#38bdf8;font-weight:900;">✓</span>' : (u ? '<span style="color:#00e676;font-size:10px;">OWNED</span>' : '<span style="font-size:11px;font-weight:800;">' + item.price + ' <span style="background:#2563eb;padding:0 4px;border-radius:50%;font-size:9px;">L</span></span>');
      return [
        '<div class="lwrk-tile ' + (sel ? 'selected' : '') + ' ' + (eq ? 'equipped' : '') + '" onclick="window._lwrkSelectEffect(\'' + item.id + '\')">',
        '<div style="height:44px;width:100%;background:#0c1e3a;position:relative;overflow:hidden;display:flex;align-items:center;padding-left:8px;">',
        '<div style="position:absolute;top:5px;left:6px;right:6px;height:2px;background:' + item.barCol + ';"></div>',
        getEquippedGunSvg(54, 34),
        item.fxOverlay,
        '</div>',
        '<div style="display:flex;justify-content:space-between;align-items:center;border-left:3px solid ' + rc + ';padding-left:6px;">',
        '<span style="font-size:12px;font-weight:800;">' + item.name + '</span>',
        rightTag,
        '</div></div>'
      ].join('');
    }).join('');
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

  function renderRanksScreen() {
    injectRanksCSS();
    let root = document.getElementById('lw-ranks-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-ranks-root';
      document.body.appendChild(root);
    }

    const tabs = ['RANK LADDER', 'TAG CARDS', 'TAG EFFECTS'];
    root.innerHTML = [
      '<div class="lwrk-top">',
      '<div class="lwrk-left"><button class="lwrk-back" onclick="window._lwrkClose()">&lt;</button><div class="lwrk-title">RANKS</div></div>',
      '<div class="lwrk-wins">' + getWins() + ' WINS</div>',
      '</div>',
      '<div class="lwrk-tabs">' + tabs.map(function (t) {
        return '<button class="lwrk-tab ' + (rk.activeTab === t ? 'active' : '') + '" onclick="window._lwrkTab(\'' + t + '\')">' + t + '</button>';
      }).join('') + '</div>',
      '<div class="lwrk-body">' + buildBody() + '</div>'
    ].join('');

    const hSc = document.getElementById('lwrk-h-scroll');
    const vSc = document.getElementById('lwrk-v-scroll');
    if (hSc) attachElastic(hSc, 'x');
    if (vSc) attachElastic(vSc, 'y');
  }

  window._lwrkTab = function (t) {
    rk.activeTab = t;
    rk.previewCard = rk.equippedCard;
    rk.previewEffect = rk.equippedEffect;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkSelectCard = function (id) {
    rk.previewCard = id;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkEquipCard = function (id) {
    if (rk.unlockedCards.indexOf(id) === -1) return;
    rk.equippedCard = id;
    rk.previewCard = id;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkBuyCard = function (id) {
    const item = TAG_CARDS_LIST.find(function (c) { return c.id === id; });
    if (!item) return;
    if (getCoins() < item.price) {
      alert('Not enough L coins! Need L ' + item.price + '.');
      return;
    }
    setCoins(getCoins() - item.price);
    if (rk.unlockedCards.indexOf(id) === -1) rk.unlockedCards.push(id);
    rk.equippedCard = id;
    rk.previewCard = id;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkSelectEffect = function (id) {
    rk.previewEffect = id;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkEquipEffect = function (id) {
    if (rk.unlockedEffects.indexOf(id) === -1) return;
    rk.equippedEffect = id;
    rk.previewEffect = id;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkBuyEffect = function (id) {
    const item = TAG_EFFECTS_LIST.find(function (e) { return e.id === id; });
    if (!item) return;
    if (getCoins() < item.price) {
      alert('Not enough L coins! Need L ' + item.price + '.');
      return;
    }
    setCoins(getCoins() - item.price);
    if (rk.unlockedEffects.indexOf(id) === -1) rk.unlockedEffects.push(id);
    rk.equippedEffect = id;
    rk.previewEffect = id;
    saveRK();
    renderRanksScreen();
  };

  window._lwrkClose = function () {
    const r = document.getElementById('lw-ranks-root');
    if (r) r.remove();
    if (typeof window._origRanksLobbyTab === 'function') window._origRanksLobbyTab('HOME');
  };

  function hookRanksBadge() {
    const hex = document.getElementById('hud-rank-hex');
    if (hex && !hex.dataset.lwCoolHex) {
      hex.dataset.lwCoolHex = '1';
      hex.style.background = 'linear-gradient(135deg, #0284c7, #1e40af)';
      hex.style.border = '1.5px solid #38bdf8';
      hex.style.color = '#ffffff';
    }
    if (typeof window.switchLobbyTab === 'function' && !window._lwrkHooked) {
      window._lwrkHooked = true;
      window._origRanksLobbyTab = window.switchLobbyTab;
      window.switchLobbyTab = function (tab) {
        if (tab === 'RANKS') {
          rk.previewCard = rk.equippedCard;
          rk.previewEffect = rk.equippedEffect;
          renderRanksScreen();
          return;
        }
        const r = document.getElementById('lw-ranks-root');
        if (r) r.remove();
        window._origRanksLobbyTab(tab);
      };
    }
  }

  hookRanksBadge();
  setInterval(hookRanksBadge, 500);
      const rkPatch = document.createElement('style');
  rkPatch.textContent = [
    '@keyframes rkLineShine { 0%,100% { filter:brightness(1); } 50% { filter:brightness(1.4); } }',
    '#lw-ranks-root .lwrk-node { position:relative !important; z-index:2 !important; }',
    '#lw-ranks-root .lwrk-hex-ring { position:relative !important; z-index:3 !important; }',
    '#lw-ranks-root .lwrk-line { left:50% !important; width:100% !important; height:3px !important; background:rgba(148,163,184,0.32) !important; margin:0 !important; z-index:1 !important; overflow:hidden !important; }',
    '#lw-ranks-root .lwrk-line-prog { height:100%; background:#38bdf8; box-shadow:0 0 10px #38bdf8; animation:rkLineShine 1.8s infinite; transition:width 0.5s ease; }',
    '#lw-ranks-root .lwrk-prev-frame { border:2px solid #38bdf8 !important; box-shadow:0 0 20px rgba(56,189,248,0.35), inset 0 0 16px rgba(15,23,42,0.85) !important; animation:rkLineShine 2.2s infinite !important; }'
  ].join('\n');
  document.head.appendChild(rkPatch);

  setInterval(function () {
    const root = document.getElementById('lw-ranks-root');
    if (!root) return;
    const wins = parseInt(localStorage.getItem('lw_wins') || '0', 10) || 0;
    const reqs =;
    const lines = root.querySelectorAll('.lwrk-line');
    lines.forEach(function (ln, idx) {
      const startW = reqs[idx] || 0;
      const endW = reqs[idx + 1] || 50;
      const pct = wins >= endW ? 100 : (wins > startW ? Math.round(((wins - startW) / (endW - startW)) * 100) : 0);
      let bar = ln.querySelector('.lwrk-line-prog');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'lwrk-line-prog';
        ln.appendChild(bar);
      }
      bar.style.width = pct + '%';
    });
  }, 300);
})();
  
