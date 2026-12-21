/* shaka_pass.js - Season 1 Shaka Pass (20 Tiers + Laser Tracers + Gun Skins + Elastic) */
(function () {
  const SP_KEY = 'lw_shaka_battlepass_v1';
  const ELITE_PRICE = 500;

  const defaultPass = {
    xp: 0,
    isElite: false,
    claimedFree: [],
    claimedElite: []
  };

  let bp = Object.assign({}, defaultPass, JSON.parse(localStorage.getItem(SP_KEY) || '{}'));

  function saveBP() {
    localStorage.setItem(SP_KEY, JSON.stringify(bp));
  }

  function getCoins() {
    const stored = localStorage.getItem('lw_coins');
    if (stored !== null && !isNaN(parseInt(stored, 10))) return parseInt(stored, 10);
    const hud = document.getElementById('hud-coins');
    if (hud && !isNaN(parseInt(hud.textContent, 10))) return parseInt(hud.textContent, 10);
    return 350;
  }

  function setCoins(val) {
    const safe = Math.max(0, parseInt(val, 10) || 0);
    localStorage.setItem('lw_coins', String(safe));
    const hud = document.getElementById('hud-coins');
    if (hud) hud.textContent = String(safe);
    const spHud = document.getElementById('lwsp-coins-val');
    if (spHud) spHud.textContent = String(safe);
  }

  window.addGameCoins = function (amt) {
    setCoins(getCoins() + (parseInt(amt, 10) || 0));
  };

  // XP सिस्टम: जीत = +500 XP, मैच = +250 XP, किल = +50 XP
  window.addShakaXP = function (amount) {
    const mult = parseInt(localStorage.getItem('lw_2x_xp_games') || '0', 10) > 0 ? 2 : 1;
    bp.xp = Math.min(20000, bp.xp + (amount * mult));
    saveBP();
  };

  const SVG_ICONS = {
    SHAKA: '<svg viewBox="0 0 24 24" width="22" height="22" fill="#ffffff"><path d="M18.5 7.5c-.8 0-1.5.7-1.5 1.5v2h-1V9c0-.8-.7-1.5-1.5-1.5S13 8.2 13 9v2h-1V9.5c0-.8-.7-1.5-1.5-1.5S9 8.7 9 9.5V12H7.5L5.8 9.2c-.4-.7-1.3-.9-2-.5-.7.4-.9 1.3-.5 2l2.9 4.8c.9 1.5 2.5 2.5 4.3 2.5h4.5c2.8 0 5-2.2 5-5V9c0-.8-.7-1.5-1.5-1.5z"/></svg>',
    DROP: '<svg viewBox="0 0 64 44" width="58" height="40"><polygon points="8,10 56,10 60,18 4,18" fill="#475569"/><rect x="6" y="18" width="52" height="20" rx="2" fill="#334155" stroke="#64748b" stroke-width="1.5"/><rect x="14" y="24" width="12" height="3" fill="#38bdf8"/><rect x="38" y="24" width="12" height="3" fill="#38bdf8"/></svg>',
    COINS: '<svg viewBox="0 0 64 48" width="54" height="42"><ellipse cx="32" cy="36" rx="18" ry="6" fill="#1d4ed8"/><ellipse cx="32" cy="31" rx="18" ry="6" fill="#2563eb"/><ellipse cx="32" cy="26" rx="18" ry="6" fill="#3b82f6"/><ellipse cx="32" cy="20" rx="18" ry="7" fill="#60a5fa" stroke="#93c5fd" stroke-width="1.5"/><text x="32" y="23" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="900">L</text></svg>',
    XP2X: '<svg viewBox="0 0 64 48" width="52" height="40"><polygon points="32,8 50,22 44,28 32,18 20,28 14,22" fill="#00c853"/><polygon points="32,22 50,36 44,42 32,32 20,42 14,36" fill="#00e676"/></svg>',
    LASER_BLUE: '<svg viewBox="0 0 76 40" width="66" height="34"><rect x="6" y="18" width="64" height="4" rx="2" fill="#38bdf8"/><rect x="12" y="19" width="52" height="2" fill="#ffffff"/></svg>',
    LASER_GREEN: '<svg viewBox="0 0 76 40" width="66" height="34"><rect x="6" y="18" width="64" height="4" rx="2" fill="#00e676"/><rect x="12" y="19" width="52" height="2" fill="#ffffff"/></svg>',
    LASER_RED: '<svg viewBox="0 0 76 40" width="66" height="34"><rect x="6" y="18" width="64" height="4" rx="2" fill="#ef4444"/><rect x="12" y="19" width="52" height="2" fill="#ffffff"/></svg>',
    GUN: '<svg viewBox="0 0 80 40" width="68" height="34"><rect x="14" y="14" width="46" height="8" rx="1" fill="#65a30d"/><rect x="56" y="15" width="14" height="4" fill="#334155"/><polygon points="22,22 30,22 27,34 19,34" fill="#3f6212"/><rect x="34" y="22" width="7" height="10" fill="#1e293b"/></svg>',
    GUN_GOLD: '<svg viewBox="0 0 80 40" width="68" height="34"><rect x="14" y="14" width="46" height="8" rx="1" fill="#eab308"/><rect x="56" y="15" width="14" height="4" fill="#1e293b"/><polygon points="22,22 30,22 27,34 19,34" fill="#a16207"/><rect x="34" y="22" width="7" height="10" fill="#0f172a"/></svg>',
    CARD_SUNSET: '<svg viewBox="0 0 80 42" width="68" height="36"><rect width="80" height="42" fill="#1e3a8a"/><rect y="20" width="80" height="10" fill="#f97316"/><circle cx="56" cy="20" r="6" fill="#fef08a"/><rect y="30" width="80" height="12" fill="#0f172a"/></svg>',
    CARD_HILLS: '<svg viewBox="0 0 80 42" width="68" height="36"><rect width="80" height="42" fill="#0f2942"/><circle cx="22" cy="14" r="5" fill="#fde047"/><polygon points="0,42 30,18 60,42" fill="#15803d"/><polygon points="25,42 58,15 80,42" fill="#166534"/></svg>'
  };
  const PASS_TIERS = [
    { tier: 1, free: { name: 'OPEN DROP', type: 'DROP', val: 50, icon: 'DROP' }, elite: { name: 'SURVEY SKIN', type: 'SKIN', val: 'SURVEY', icon: 'GUN' } },
    { tier: 2, free: { name: '25 L', type: 'COINS', val: 25, icon: 'COINS' }, elite: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' } },
    { tier: 3, free: { name: 'SUPPLY DROP', type: 'DROP', val: 60, icon: 'DROP' }, elite: { name: 'TRAILHEAD', type: 'CARD', val: 'TRAILHEAD', icon: 'CARD_HILLS' } },
    { tier: 4, free: { name: '2X XP • 3 GAMES', type: 'XP2X', val: 3, icon: 'XP2X' }, elite: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' } },
    { tier: 5, free: { name: 'LOW TIDE', type: 'CARD', val: 'LOW TIDE', icon: 'CARD_SUNSET' }, elite: { name: 'COBALT LASER', type: 'TRACER', val: 'COBALT', icon: 'LASER_BLUE' } },
    { tier: 6, free: { name: '25 L', type: 'COINS', val: 25, icon: 'COINS' }, elite: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' } },
    { tier: 7, free: { name: 'SUPPLY DROP', type: 'DROP', val: 75, icon: 'DROP' }, elite: { name: 'SCOUT SKIN', type: 'SKIN', val: 'SCOUT', icon: 'GUN' } },
    { tier: 8, free: { name: '2X XP • 3 GAMES', type: 'XP2X', val: 3, icon: 'XP2X' }, elite: { name: 'SWITCHBACK', type: 'CARD', val: 'SWITCHBACK', icon: 'CARD_SUNSET' } },
    { tier: 9, free: { name: '25 L', type: 'COINS', val: 25, icon: 'COINS' }, elite: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' } },
    { tier: 10, free: { name: 'EMERALD LASER', type: 'TRACER', val: 'TEAL', icon: 'LASER_GREEN' }, elite: { name: 'RECON SKIN', type: 'SKIN', val: 'RECON', icon: 'GUN' } },
    { tier: 11, free: { name: 'SUPPLY DROP', type: 'DROP', val: 80, icon: 'DROP' }, elite: { name: 'BOARDWALK', type: 'CARD', val: 'BOARDWALK', icon: 'CARD_HILLS' } },
    { tier: 12, free: { name: '25 L', type: 'COINS', val: 25, icon: 'COINS' }, elite: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' } },
    { tier: 13, free: { name: '2X XP • 3 GAMES', type: 'XP2X', val: 3, icon: 'XP2X' }, elite: { name: '100 L', type: 'COINS', val: 100, icon: 'COINS' } },
    { tier: 14, free: { name: 'SUPPLY DROP', type: 'DROP', val: 90, icon: 'DROP' }, elite: { name: 'CONTOUR', type: 'CARD', val: 'CONTOUR', icon: 'CARD_HILLS' } },
    { tier: 15, free: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' }, elite: { name: 'CRIMSON LASER', type: 'TRACER', val: 'SIGNAL', icon: 'LASER_RED' } },
    { tier: 16, free: { name: '25 L', type: 'COINS', val: 25, icon: 'COINS' }, elite: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' } },
    { tier: 17, free: { name: 'SUPPLY DROP', type: 'DROP', val: 100, icon: 'DROP' }, elite: { name: '2X XP • 5 GAMES', type: 'XP2X', val: 5, icon: 'XP2X' } },
    { tier: 18, free: { name: 'HORIZON', type: 'CARD', val: 'HORIZON', icon: 'CARD_SUNSET' }, elite: { name: '100 L', type: 'COINS', val: 100, icon: 'COINS' } },
    { tier: 19, free: { name: '50 L', type: 'COINS', val: 50, icon: 'COINS' }, elite: { name: '150 L', type: 'COINS', val: 150, icon: 'COINS' } },
    { tier: 20, free: { name: 'MEGA DROP', type: 'DROP', val: 150, icon: 'DROP' }, elite: { name: 'VIPER GOLD', type: 'SKIN', val: 'VIPER_GOLD', icon: 'GUN_GOLD' } }
  ];

  function injectPassCSS() {
    if (document.getElementById('lw-bp-css')) return;
    const css = [
      '#lw-bp-root { position: fixed; inset: 0; z-index: 9998; background: linear-gradient(135deg, #071630 0%, #0d2b56 50%, #061329 100%); font-family: "Rajdhani", sans-serif; color: #ffffff; display: flex; flex-direction: column; padding: 10px 18px 14px; user-select: none; overflow: hidden; }',
      '#lw-bp-root::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(115deg, rgba(56,189,248,0.04) 0px, rgba(56,189,248,0.04) 2px, transparent 2px, transparent 10px); }',
      '.lwbp-top { display: flex; justify-content: space-between; align-items: center; position: relative; z-index: 2; margin-bottom: 10px; flex-shrink: 0; }',
      '.lwbp-top-left { display: flex; align-items: center; gap: 14px; }',
      '.lwbp-back { background: rgba(24,46,82,0.85); border: 1px solid rgba(148,163,184,0.35); color: #fff; font-size: 16px; font-weight: 800; padding: 6px 14px; cursor: pointer; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%); }',
      '.lwbp-season { font-size: 11px; font-weight: 800; color: #facc15; letter-spacing: 1px; line-height: 1; }',
      '.lwbp-title { font-size: 22px; font-weight: 900; font-style: italic; letter-spacing: 1.5px; color: #ffffff; line-height: 1.05; }',
      '.lwbp-tier-box { flex: 1; max-width: 260px; margin: 0 16px; }',
      '.lwbp-tier-lbl { font-size: 13px; font-weight: 800; letter-spacing: 1px; margin-bottom: 4px; }',
      '.lwbp-prog-bg { width: 100%; height: 5px; background: rgba(255,255,255,0.18); }',
      '.lwbp-prog-fill { height: 100%; background: #00c853; transition: width 0.25s; }',
      '.lwbp-top-right { display: flex; align-items: center; gap: 14px; }',
      '.lwbp-xp-txt { font-size: 14px; font-weight: 800; letter-spacing: 0.8px; color: #e2e8f0; }',
      '.lwbp-claim-all { background: #009e49; border: 1px solid #00e676; color: #fff; font-size: 14px; font-weight: 900; font-style: italic; letter-spacing: 1px; padding: 8px 20px; cursor: pointer; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%); }',
      '.lwbp-claim-all.disabled { background: rgba(28,54,92,0.7); border-color: rgba(148,163,184,0.3); color: #94a3b8; }',
      '.lwbp-main { flex: 1; display: grid; grid-template-columns: 96px 1fr; gap: 12px; position: relative; z-index: 2; min-height: 0; }',
      '.lwbp-side { display: flex; flex-direction: column; justify-content: space-between; align-items: center; padding: 8px 0; }',
      '.lwbp-hex-free { width: 46px; height: 52px; background: #0284c7; border: 2px solid #7dd3fc; display: flex; align-items: center; justify-content: center; clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%); }',
      '.lwbp-hex-elite { width: 46px; height: 52px; background: #eab308; border: 2px solid #fef08a; display: flex; align-items: center; justify-content: center; clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%); }',
      '.lwbp-nav-arrows { display: flex; gap: 14px; font-size: 18px; font-weight: 900; color: #cbd5e1; cursor: pointer; }',
      '.lwbp-elite-btn { background: #009e49; border: 1px solid #00e676; color: #fff; font-size: 11px; font-weight: 900; font-style: italic; padding: 6px 8px; width: 100%; text-align: center; cursor: pointer; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%); }',
      '.lwbp-scroll { overflow-x: auto; display: flex; flex-direction: column; justify-content: space-between; padding-bottom: 4px; will-change: transform; }',
      '.lwbp-scroll::-webkit-scrollbar { height: 0px; }',
      '.lwbp-row { display: flex; gap: 10px; }',
      '.lwbp-card { flex: 0 0 116px; height: 112px; padding: 8px 6px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; position: relative; border: 1px solid rgba(148,163,184,0.28); cursor: pointer; }',
      '.lwbp-card.free { background: linear-gradient(180deg, rgba(16,58,82,0.88) 0%, rgba(12,38,62,0.95) 100%); }',
      '.lwbp-card.elite { background: linear-gradient(180deg, rgba(52,32,96,0.88) 0%, rgba(32,20,66,0.95) 100%); }',
      '.lwbp-card.ready { border: 2px solid #00e676; }',
      '.lwbp-lock { position: absolute; top: 5px; right: 6px; font-size: 10px; color: #7dd3fc; opacity: 0.85; }',
      '.lwbp-card-lbl { font-size: 11px; font-weight: 800; letter-spacing: 0.5px; text-align: center; color: #f8fafc; }',
      '.lwbp-num-row { display: flex; gap: 10px; margin: 4px 0; }',
      '.lwbp-num { flex: 0 0 116px; background: rgba(20,42,76,0.85); border-bottom: 2px solid rgba(148,163,184,0.3); text-align: center; font-size: 12px; font-weight: 800; font-style: italic; padding: 2px 0; color: #cbd5e1; }',
      '.lwbp-num.active { background: #009e49; border-bottom-color: #00e676; color: #ffffff; }'
    ].join('\n');
    const s = document.createElement('style');
    s.id = 'lw-bp-css';
    s.textContent = css;
    document.head.appendChild(s);
  }
  function attachHorizontalElastic(scrollEl) {
    if (!scrollEl) return;
    let startX = 0;
    let pull = 0;
    let pulling = false;

    scrollEl.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startX = e.touches.clientX;
      pull = 0;
      pulling = false;
      scrollEl.style.transition = 'none';
    }, { passive: true });

    scrollEl.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const dx = e.touches.clientX - startX;
      const atStart = scrollEl.scrollLeft <= 0;
      const atEnd = Math.ceil(scrollEl.scrollLeft + scrollEl.clientWidth) >= scrollEl.scrollWidth;
      if ((atStart && dx > 0) || (atEnd && dx < 0)) {
        pulling = true;
        const sign = dx < 0 ? -1 : 1;
        const absD = Math.abs(dx);
        pull = sign * (absD * 0.4) / (1 + absD * 0.0025);
        scrollEl.style.transform = 'translate3d(' + pull + 'px,0,0)';
      } else if (pulling) {
        pull = 0;
        scrollEl.style.transform = 'translate3d(0,0,0)';
        pulling = false;
      }
    }, { passive: true });

    function release() {
      if (!pulling && pull === 0) return;
      scrollEl.style.transition = 'transform 0.45s cubic-bezier(0.22, 1.35, 0.36, 1)';
      scrollEl.style.transform = 'translate3d(0,0,0)';
      pull = 0;
      pulling = false;
    }

    scrollEl.addEventListener('touchend', release, { passive: true });
    scrollEl.addEventListener('touchcancel', release, { passive: true });
  }

  function pushToStorageList(key, val) {
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    if (arr.indexOf(val) === -1) arr.push(val);
    localStorage.setItem(key, JSON.stringify(arr));
  }

  // रिवॉर्ड क्लेम करते ही कॉइन्स, स्किन्स, और लेज़र लाइट्स अपने आप सेव हो जाएंगे
  function grantReward(item) {
    if (item.type === 'COINS' || item.type === 'DROP') {
      window.addGameCoins(item.val);
    } else if (item.type === 'XP2X') {
      const cur = parseInt(localStorage.getItem('lw_2x_xp_games') || '0', 10);
      localStorage.setItem('lw_2x_xp_games', String(cur + item.val));
    } else if (item.type === 'SKIN') {
      pushToStorageList('lw_unlocked_finishes', item.val);
    } else if (item.type === 'TRACER') {
      pushToStorageList('lw_unlocked_tracers', item.val);
    } else if (item.type === 'CARD') {
      pushToStorageList('lw_unlocked_cards', item.val);
    }
  }

  function hasUnclaimedRewards() {
    const unlockedTier = Math.min(20, Math.floor(bp.xp / 1000) + 1);
    for (let i = 0; i < unlockedTier; i++) {
      const t = PASS_TIERS[i].tier;
      if (bp.claimedFree.indexOf(t) === -1) return true;
      if (bp.isElite && bp.claimedElite.indexOf(t) === -1) return true;
    }
    return false;
  }

  function openEliteConfirmModal() {
    if (bp.isElite) return;
    const coins = getCoins();
    if (coins < ELITE_PRICE) {
      alert('Not enough L coins! You need L ' + ELITE_PRICE + ' to unlock ELITE PASS.');
      return;
    }
    let modal = document.getElementById('lwbp-elite-modal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'lwbp-elite-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(4,12,28,0.86);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Rajdhani,sans-serif;';
    modal.innerHTML = [
      '<div style="background:linear-gradient(135deg,#0d244e,#07132a);border:1.5px solid #eab308;max-width:400px;width:100%;padding:18px 22px;color:#fff;">',
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">',
      '<span style="color:#facc15;font-weight:900;font-size:15px;letter-spacing:1.2px;">UNLOCK ELITE PASS</span>',
      '<button id="lwbp-el-x" style="background:#ef4444;border:none;color:#fff;font-weight:800;padding:4px 10px;cursor:pointer;">✕</button>',
      '</div>',
      '<div style="font-size:16px;font-weight:700;margin-bottom:16px;line-height:1.4;">Spend <span style="color:#38bdf8;font-weight:900;">L ' + ELITE_PRICE + '</span> to unlock all 20 <span style="color:#facc15;font-weight:900;">ELITE TRACK</span> rewards?</div>',
      '<div style="display:flex;gap:10px;justify-content:flex-end;">',
      '<button id="lwbp-el-no" style="background:rgba(28,54,92,0.92);border:1px solid rgba(148,163,184,0.35);color:#fff;font-weight:800;padding:8px 18px;cursor:pointer;">CANCEL</button>',
      '<button id="lwbp-el-yes" style="background:#009e49;border:1px solid #00e676;color:#fff;font-weight:800;padding:8px 20px;cursor:pointer;">CONFIRM (L ' + ELITE_PRICE + ')</button>',
      '</div></div>'
    ].join('');
    document.body.appendChild(modal);

    document.getElementById('lwbp-el-x').onclick = function () { modal.remove(); };
    document.getElementById('lwbp-el-no').onclick = function () { modal.remove(); };
    document.getElementById('lwbp-el-yes').onclick = function () {
      if (getCoins() < ELITE_PRICE) { modal.remove(); return; }
      setCoins(getCoins() - ELITE_PRICE);
      bp.isElite = true;
      saveBP();
      modal.remove();
      renderBattlePass();
    };
  }
  function renderBattlePass() {
    injectPassCSS();
    let root = document.getElementById('lw-bp-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-bp-root';
      document.body.appendChild(root);
    }

    const curTier = Math.min(20, Math.floor(bp.xp / 1000) + 1);
    const tierXP = bp.xp % 1000;
    const pct = curTier >= 20 && bp.xp >= 20000 ? 100 : Math.round((tierXP / 1000) * 100);
    const anyReady = hasUnclaimedRewards();

    const freeCardsHtml = PASS_TIERS.map(function (row) {
      const unlocked = row.tier <= curTier;
      const claimed = bp.claimedFree.indexOf(row.tier) !== -1;
      const ready = unlocked && !claimed;
      const statusBadge = claimed ? '<span style="color:#00e676;font-size:10px;font-weight:900;">✓ CLAIMED</span>' : (unlocked ? '' : '<span class="lwbp-lock">🔒</span>');
      return [
        '<div class="lwbp-card free ' + (ready ? 'ready' : '') + '" onclick="window._lwbpClaimSingle(\'free\',' + row.tier + ')">',
        statusBadge,
        '<div style="margin-top:8px;">' + SVG_ICONS[row.free.icon] + '</div>',
        '<div class="lwbp-card-lbl" style="color:' + (ready ? '#00e676' : '#f8fafc') + ';">' + row.free.name + '</div>',
        '</div>'
      ].join('');
    }).join('');

    const numsHtml = PASS_TIERS.map(function (row) {
      const numStr = row.tier < 10 ? ('0' + row.tier) : String(row.tier);
      return '<div class="lwbp-num ' + (row.tier === curTier ? 'active' : '') + '">' + numStr + '</div>';
    }).join('');

    const eliteCardsHtml = PASS_TIERS.map(function (row) {
      const unlocked = bp.isElite && row.tier <= curTier;
      const claimed = bp.claimedElite.indexOf(row.tier) !== -1;
      const ready = unlocked && !claimed;
      const statusBadge = claimed ? '<span style="color:#00e676;font-size:10px;font-weight:900;">✓ CLAIMED</span>' : (unlocked ? '' : '<span class="lwbp-lock">🔒</span>');
      return [
        '<div class="lwbp-card elite ' + (ready ? 'ready' : '') + '" onclick="window._lwbpClaimSingle(\'elite\',' + row.tier + ')">',
                          statusBadge,
        '<div style="margin-top:8px;">' + SVG_ICONS[row.elite.icon] + '</div>',
        '<div class="lwbp-card-lbl" style="color:' + (ready ? '#00e676' : '#f8fafc') + ';">' + row.elite.name + '</div>',
        '</div>'
      ].join('');
    }).join('');

    root.innerHTML = [
      '<div class="lwbp-top">',
      '<div class="lwbp-top-left">',
      '<button class="lwbp-back" onclick="window._lwbpClose()">&lt;</button>',
      '<div><div class="lwbp-season">SEASON 1</div><div class="lwbp-title">SHAKA PASS</div></div>',
      '</div>',
      '<div class="lwbp-tier-box">',
      '<div class="lwbp-tier-lbl">TIER ' + curTier + '</div>',
      '<div class="lwbp-prog-bg"><div class="lwbp-prog-fill" style="width:' + pct + '%;"></div></div>',
      '</div>',
      '<div class="lwbp-top-right">',
      '<div class="lwbp-xp-txt">' + tierXP + ' / 1,000 XP</div>',
      '<button class="lwbp-claim-all ' + (anyReady ? '' : 'disabled') + '" onclick="window._lwbpClaimAll()">CLAIM ALL</button>',
      '</div>',
      '</div>',
      '<div class="lwbp-main">',
      '<div class="lwbp-side">',
      '<div style="display:flex;flex-direction:column;align-items:center;gap:4px;"><div class="lwbp-hex-free">' + SVG_ICONS.SHAKA + '</div><div style="font-size:13px;font-weight:800;font-style:italic;color:#7dd3fc;">FREE</div></div>',
      '<div class="lwbp-nav-arrows"><span onclick="window._lwbpStep(-1)">&lt;</span><span onclick="window._lwbpStep(1)">&gt;</span></div>',
      '<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;"><div class="lwbp-hex-elite">' + SVG_ICONS.SHAKA + '</div><button class="lwbp-elite-btn" onclick="window._lwbpGetElite()">' + (bp.isElite ? 'ELITE ACTIVE' : 'GET ELITE &gt;') + '</button></div>',
      '</div>',
      '<div class="lwbp-scroll" id="lwbp-track-scroll">',
      '<div class="lwbp-row">' + freeCardsHtml + '</div>',
      '<div class="lwbp-num-row">' + numsHtml + '</div>',
      '<div class="lwbp-row">' + eliteCardsHtml + '</div>',
      '</div>',
      '</div>'
    ].join('');

    attachHorizontalElastic(document.getElementById('lwbp-track-scroll'));
  }

  window._lwbpStep = function (dir) {
    const sc = document.getElementById('lwbp-track-scroll');
    if (sc) sc.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  window._lwbpGetElite = function () {
    if (!bp.isElite) openEliteConfirmModal();
  };

  window._lwbpClaimSingle = function (track, tierNum) {
    const curTier = Math.min(20, Math.floor(bp.xp / 1000) + 1);
    const row = PASS_TIERS.find(function (r) { return r.tier === tierNum; });
    if (!row) return;

    if (track === 'free') {
      if (tierNum > curTier) { alert('Reach Tier ' + tierNum + ' (' + ((tierNum - 1) * 1000) + ' XP) to unlock!'); return; }
      if (bp.claimedFree.indexOf(tierNum) !== -1) return;
      bp.claimedFree.push(tierNum);
      grantReward(row.free);
      saveBP();
      renderBattlePass();
    } else {
      if (!bp.isElite) { openEliteConfirmModal(); return; }
      if (tierNum > curTier) { alert('Reach Tier ' + tierNum + ' to unlock!'); return; }
      if (bp.claimedElite.indexOf(tierNum) !== -1) return;
      bp.claimedElite.push(tierNum);
      grantReward(row.elite);
      saveBP();
      renderBattlePass();
    }
  };

  window._lwbpClaimAll = function () {
    const curTier = Math.min(20, Math.floor(bp.xp / 1000) + 1);
    let count = 0;
    for (let i = 0; i < curTier; i++) {
      const row = PASS_TIERS[i];
      if (bp.claimedFree.indexOf(row.tier) === -1) {
        bp.claimedFree.push(row.tier);
        grantReward(row.free);
        count++;
      }
      if (bp.isElite && bp.claimedElite.indexOf(row.tier) === -1) {
        bp.claimedElite.push(row.tier);
        grantReward(row.elite);
        count++;
      }
    }
    if (count > 0) {
      saveBP();
      renderBattlePass();
      alert('Claimed ' + count + ' reward(s)!');
    }
  };

  window._lwbpClose = function () {
    const r = document.getElementById('lw-bp-root');
    if (r) r.remove();
  };

  window.openShakaPass = renderBattlePass;

  document.addEventListener('click', function (e) {
    const el = e.target;
    if (!el || el.closest('#lw-bp-root')) return;
    const passBox = el.closest('[data-shaka-pass], .shaka-pass-card, .pass-box');
    if (passBox || (el.textContent && el.textContent.toUpperCase().indexOf('SHAKA PASS') !== -1 && el.closest('#scr-lobby'))) {
      e.stopPropagation();
      renderBattlePass();
    }
  }, true);

  function upgradeLobbyShakaIcon() {
    const lobby = document.getElementById('scr-lobby');
    if (!lobby) return;
    const allEls = lobby.querySelectorAll('div, button');
    for (let i = 0; i < allEls.length; i++) {
      const el = allEls[i];
      if (el.children.length <= 4 && el.textContent && el.textContent.toUpperCase().indexOf('SHAKA PASS') !== -1 && el.offsetWidth < 320 && el.offsetHeight < 250) {
        if (el.dataset.lw3dLarge) return;
        el.dataset.lw3dLarge = '1';
        el.style.cssText = 'position:absolute !important;right:26px !important;top:46% !important;transform:translateY(-50%) perspective(500px) rotateY(-8deg) !important;left:auto !important;bottom:auto !important;z-index:25 !important;width:145px !important;background:transparent !important;border:none !important;box-shadow:none !important;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;padding:2px;';
        const tierTxt = 'TIER ' + Math.min(20, Math.floor(bp.xp / 1000) + 1);
        const hasClaim = hasUnclaimedRewards();
        el.innerHTML = [
          hasClaim ? '<div style="position:absolute;top:2px;right:8px;background:#ff5722;color:#fff;font-weight:900;font-size:13px;width:22px;height:22px;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;">!</div>' : '',
          '<svg viewBox="0 0 120 110" width="116" height="108" style="filter:drop-shadow(0 10px 18px rgba(0,0,0,0.75));">',
          '<polygon points="60,6 108,32 96,86 60,104 24,86 12,32" fill="#1e1b4b" stroke="#facc15" stroke-width="3.5"/>',
          '<polygon points="22,12 44,34 20,52" fill="#6366f1" stroke="#c7d2fe" stroke-width="2.2"/>',
          '<polygon points="98,12 76,34 100,52" fill="#6366f1" stroke="#c7d2fe" stroke-width="2.2"/>',
          '<polygon points="60,26 92,48 78,86 60,96 42,86 28,48" fill="#4f46e5"/>',
          '<polygon points="60,44 82,58 72,86 60,94 48,86 38,58" fill="#e0e7ff"/>',
          '<polygon points="36,50 54,56 46,64" fill="#a3e635"/>',
          '<polygon points="84,50 66,56 74,64" fill="#a3e635"/>',
          '<polygon points="54,74 66,74 60,82" fill="#0f172a"/>',
          '</svg>',
          '<div style="font-family:Rajdhani,sans-serif;font-size:19px;font-weight:900;font-style:italic;letter-spacing:1.4px;color:#ffffff;text-shadow:0 2px 8px rgba(0,0,0,0.95);margin-top:-4px;">SHAKA PASS</div>',
          '<div style="font-family:Rajdhani,sans-serif;font-size:13px;font-weight:800;letter-spacing:1.2px;color:#7dd3fc;">' + tierTxt + '</div>'
        ].join('');
        el.removeAttribute('onclick');
        el.onclick = function (e) {
          e.stopPropagation();
          renderBattlePass();
        };
        break;
      }
    }
  }

  setInterval(upgradeLobbyShakaIcon, 500);
})();
