/* light_pass.js - Laser Arena AR v3.9.6 (FIXED: Clicking Locked/Gold Skin Cards Opens Exact Clicked Item 3D Preview Instead of Hijacking to PRISM_PULSE Frame, Added 7-Gun Preview Switcher & Direct GET GOLD Action Inside Preview; 5-Click Crate & T25 PRISM_PULSE Preserved) */
(function () {
  const MAX_TIERS = 30;
  const GOLD_PRICE = 1200;
  const VAULT_TYPES = { SHIRT: 1, PANT: 1, DRESS: 1, MASK: 1, HAIR: 1, EMOTE: 1 };
  let onCloseCallback = null;

  function t(k) {
    return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k;
  }

  function sfxUI(k, extra) {
    if (window.LW && window.LW.sfx && typeof window.LW.sfx.playUI === 'function') {
      window.LW.sfx.playUI(k, extra);
    }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getState() {
    return window.LW.state;
  }

  function getCurrentTier() {
    const st = getState();
    const xp = (st && st.pass && Number(st.pass.xp)) || 0;
    const fromXp = Math.min(MAX_TIERS, 1 + Math.floor(Math.max(0, xp) / 1000));
    const fromCore = (window.LW && typeof window.LW.getPassTier === 'function') ? window.LW.getPassTier() : 1;
    return Math.min(MAX_TIERS, Math.max(fromCore, fromXp));
  }

  function coinBadge(sz) {
    return '<span class="lw-c-coin ' + (sz || '') + '">C</span>';
  }

  const PASS_TIERS = [
    { tier: 1,  free: { name: 'OPEN DROP',       type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: 'CARBON WEAVE',    type: 'SKIN',   val: 'CARBON_WEAVE',      icon: 'SKIN' } },
    { tier: 2,  free: { name: '25 C',            type: 'COINS',  val: 25,                  icon: 'COINS' },      gold: { name: '50 C',            type: 'COINS',  val: 50,                  icon: 'COINS' } },
    { tier: 3,  free: { name: '2X XP • 3G',      type: 'XP2X',   val: 3,                   icon: 'XP2X' },       gold: { name: 'TRAILHEAD',       type: 'CARD',   val: 'TRAILHEAD',         icon: 'CARD' } },
    { tier: 4,  free: { name: '35 C',            type: 'COINS',  val: 35,                  icon: 'COINS' },      gold: { name: '50 C',            type: 'COINS',  val: 50,                  icon: 'COINS' } },
    { tier: 5,  free: { name: 'LOW TIDE',        type: 'CARD',   val: 'LOW_TIDE',          icon: 'CARD' },       gold: { name: 'COBALT LASER',    type: 'TRACER', val: 'COBALT',            icon: 'LASER' } },
    { tier: 6,  free: { name: '25 C',            type: 'COINS',  val: 25,                  icon: 'COINS' },      gold: { name: '50 C',            type: 'COINS',  val: 50,                  icon: 'COINS' } },
    { tier: 7,  free: { name: 'SUPPLY DROP',     type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: 'TACTICAL CAMO',   type: 'SKIN',   val: 'TACTICAL_SPLINTER', icon: 'SKIN' } },
    { tier: 8,  free: { name: '2X XP • 3G',      type: 'XP2X',   val: 3,                   icon: 'XP2X' },       gold: { name: 'SWITCHBACK',      type: 'CARD',   val: 'SWITCHBACK',        icon: 'CARD' } },
    { tier: 9,  free: { name: '25 C',            type: 'COINS',  val: 25,                  icon: 'COINS' },      gold: { name: '50 C',            type: 'COINS',  val: 50,                  icon: 'COINS' } },
    { tier: 10, free: { name: 'EMERALD',         type: 'TRACER', val: 'EMERALD',           icon: 'LASER' },      gold: { name: '75 C',            type: 'COINS',  val: 75,                  icon: 'COINS' } },
    { tier: 11, free: { name: 'SUPPLY DROP',     type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: 'GUNMETAL GOLD',   type: 'SKIN',   val: 'GUNMETAL_GOLD',     icon: 'SKIN' } },
    { tier: 12, free: { name: '30 C',            type: 'COINS',  val: 30,                  icon: 'COINS' },      gold: { name: '60 C',            type: 'COINS',  val: 60,                  icon: 'COINS' } },
    { tier: 13, free: { name: '2X XP • 3G',      type: 'XP2X',   val: 3,                   icon: 'XP2X' },       gold: { name: '2X XP • 5G',      type: 'XP2X',   val: 5,                   icon: 'XP2X' } },
    { tier: 14, free: { name: 'SUPPLY DROP',     type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: 'CONTOUR',         type: 'CARD',   val: 'CONTOUR',           icon: 'CARD' } },
    { tier: 15, free: { name: 'BOARDWALK',       type: 'CARD',   val: 'BOARDWALK',         icon: 'CARD' },       gold: { name: 'CRIMSON',         type: 'TRACER', val: 'CRIMSON',           icon: 'LASER' } },
    { tier: 16, free: { name: '30 C',            type: 'COINS',  val: 30,                  icon: 'COINS' },      gold: { name: 'GOLD DROP',       type: 'CRATE',  val: 'GOLD',              icon: 'CRATE_GOLD' } },
    { tier: 17, free: { name: 'SUPPLY DROP',     type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: 'GOLD DROP',       type: 'CRATE',  val: 'GOLD',              icon: 'CRATE_GOLD' } },
    { tier: 18, free: { name: '35 C',            type: 'COINS',  val: 35,                  icon: 'COINS' },      gold: { name: 'HORIZON',         type: 'CARD',   val: 'HORIZON',           icon: 'CARD' } },
    { tier: 19, free: { name: '2X XP • 3G',      type: 'XP2X',   val: 3,                   icon: 'XP2X' },       gold: { name: '75 C',            type: 'COINS',  val: 75,                  icon: 'COINS' } },
    { tier: 20, free: { name: 'SEAFOAM',         type: 'TRACER', val: 'SEAFOAM',           icon: 'LASER' },      gold: { name: 'ROYAL GOLD',      type: 'CARD',   val: 'ROYAL_GOLD',        icon: 'CARD' } },
    { tier: 21, free: { name: 'SUPPLY DROP',     type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: '75 C',            type: 'COINS',  val: 75,                  icon: 'COINS' } },
    { tier: 22, free: { name: '40 C',            type: 'COINS',  val: 40,                  icon: 'COINS' },      gold: { name: '2X XP • 5G',      type: 'XP2X',   val: 5,                   icon: 'XP2X' } },
    { tier: 23, free: { name: '2X XP • 3G',      type: 'XP2X',   val: 3,                   icon: 'XP2X' },       gold: { name: '100 C',           type: 'COINS',  val: 100,                 icon: 'COINS' } },
    { tier: 24, free: { name: '40 C',            type: 'COINS',  val: 40,                  icon: 'COINS' },      gold: { name: 'OBSIDIAN EMBER',  type: 'SKIN',   val: 'OBSIDIAN_EMBER',    icon: 'SKIN' } },
    { tier: 25, free: { name: 'MEGA DROP',       type: 'CRATE',  val: 'MEGA',              icon: 'CRATE_GOLD' }, gold: { name: 'PRISM PULSE',     type: 'TRACER', val: 'PRISM_PULSE',       icon: 'LASER', bonusCoins: 200 } },
    { tier: 26, free: { name: '45 C',            type: 'COINS',  val: 45,                  icon: 'COINS' },      gold: { name: 'SUNSET LASER',    type: 'TRACER', val: 'SUNSET',            icon: 'LASER' } },
    { tier: 27, free: { name: '2X XP • 4G',      type: 'XP2X',   val: 4,                   icon: 'XP2X' },       gold: { name: 'GOLD DROP',       type: 'CRATE',  val: 'GOLD',              icon: 'CRATE_GOLD' } },
    { tier: 28, free: { name: 'SUPPLY DROP',     type: 'CRATE',  val: 'SUPPLY',            icon: 'CRATE' },      gold: { name: 'MEGA DROP',       type: 'CRATE',  val: 'MEGA',              icon: 'CRATE_GOLD' } },
    { tier: 29, free: { name: '50 C',            type: 'COINS',  val: 50,                  icon: 'COINS' },      gold: { name: '100 C',           type: 'COINS',  val: 100,                 icon: 'COINS' } },
    { tier: 30, free: { name: 'MEGA DROP',       type: 'CRATE',  val: 'MEGA',              icon: 'CRATE_GOLD' }, gold: { name: '150 C',           type: 'COINS',  val: 150,                 icon: 'COINS' } }
  ];

  const ICONS = {
    HAND: '<svg viewBox="0 0 24 24" width="22" height="22" fill="#041028"><path d="M18.5 7.5c-.8 0-1.5.7-1.5 1.5v2h-1V9c0-.8-.7-1.5-1.5-1.5S13 8.2 13 9v2h-1V9.5c0-.8-.7-1.5-1.5-1.5S9 8.7 9 9.5V12H7.5L5.8 9.2c-.4-.7-1.3-.9-2-.5-.7.4-.9 1.3-.5 2l2.9 4.8c.9 1.5 2.5 2.5 4.3 2.5h4.5c2.8 0 5-2.2 5-5V9c0-.8-.7-1.5-1.5-1.5z"/></svg>',
    CRATE: '<svg viewBox="0 0 76 54" width="66" height="46"><polygon points="10,12 66,12 72,22 4,22" fill="#64748b"/><rect x="6" y="22" width="64" height="26" rx="2" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/><rect x="14" y="30" width="16" height="3" fill="#38bdf8"/><rect x="46" y="30" width="16" height="3" fill="#38bdf8"/><rect x="33" y="24" width="10" height="8" rx="1" fill="#e2e8f0"/></svg>',
    CRATE_GOLD: '<svg viewBox="0 0 76 54" width="66" height="46"><polygon points="10,12 66,12 72,22 4,22" fill="#facc15"/><rect x="6" y="22" width="64" height="26" rx="2" fill="#78350f" stroke="#fde047" stroke-width="1.8"/><rect x="14" y="30" width="16" height="3" fill="#fef08a"/><rect x="46" y="30" width="16" height="3" fill="#fef08a"/><rect x="33" y="24" width="10" height="8" rx="1" fill="#fffbeb"/></svg>',
    COINS: '<svg viewBox="0 0 64 50" width="56" height="44"><ellipse cx="32" cy="39" rx="18" ry="6" fill="#92400e"/><ellipse cx="32" cy="33" rx="18" ry="6" fill="#d97706"/><ellipse cx="32" cy="27" rx="18" ry="6" fill="#f59e0b"/><ellipse cx="32" cy="20" rx="18" ry="7" fill="#facc15" stroke="#fef08a" stroke-width="1.5"/><text x="32" y="24" text-anchor="middle" fill="#451a03" font-size="12" font-weight="900">C</text></svg>',
    XP2X: '<svg viewBox="0 0 64 48" width="54" height="40"><polygon points="32,6 52,22 45,28 32,17 19,28 12,22" fill="#00a84f"/><polygon points="32,20 52,36 45,42 32,31 19,42 12,36" fill="#00e676"/></svg>'
  };

  function getItemArt(item, big) {
    const wStyle = big
      ? 'width:260px;max-width:94%;height:130px;display:flex;align-items:center;justify-content:center;'
      : 'width:94px;height:48px;display:flex;align-items:center;justify-content:center;';

    if (item.type === 'TRACER' && window.LW && window.LW.weapons && typeof window.LW.weapons.getTracerPreviewSVG === 'function') {
      const boxStyle = big
        ? 'width:320px;max-width:94%;padding:18px 14px;background:rgba(4,16,38,0.88);border:1px solid rgba(56,189,248,0.45);box-shadow:0 0 28px rgba(34,211,238,0.28);'
        : 'width:98px;padding:4px 4px;background:rgba(4,16,38,0.75);border:1px solid rgba(56,189,248,0.24);border-radius:3px;';
      return '<div style="' + boxStyle + '">' + window.LW.weapons.getTracerPreviewSVG(item.val, { height: big ? 64 : 34 }) + '</div>';
    }
    if (item.type === 'SKIN' && window.LW && window.LW.weapons) {
      const fb = window.LW.weapons.getWeaponSkinPreviewSVG('kronos', item.val);
      return '<div class="lwp-3d-thumb" data-w3d-id="kronos" data-w3d-fin="' + esc(item.val) + '" style="' + wStyle + '">' + fb + '</div>';
    }
    if (item.type === 'WEAPON' && window.LW && window.LW.weapons) {
      const fb = window.LW.weapons.getWeaponSkinPreviewSVG(item.val, 'FACTORY');
      return '<div class="lwp-3d-thumb" data-w3d-id="' + esc(item.val) + '" data-w3d-fin="FACTORY" style="' + wStyle + '">' + fb + '</div>';
    }
    if (VAULT_TYPES[item.type] && window.LW && window.LW.vault) {
      const art = window.LW.vault.getItemArtHTML(item.type, item.val);
      return '<div style="display:flex;align-items:center;justify-content:center;' + (big ? 'transform:scale(2.1);margin:28px 0;' : '') + '">' + art + '</div>';
    }
    if (item.type === 'CARD' && window.LW && window.LW.ranks) {
      const c = window.LW.ranks.TAG_CARDS_LIST.find(function (x) { return x.id === item.val; });
      if (c) {
        return '<div style="' + (big ? 'width:290px;height:126px;' : 'width:86px;height:40px;') + 'overflow:hidden;border:1px solid rgba(255,255,255,0.28);box-shadow:0 8px 20px rgba(0,0,0,0.5);">' + c.art + '</div>';
      }
    }
    const raw = ICONS[item.icon] || ICONS.COINS;
    if (big) return '<div style="transform:scale(2.1);transform-origin:center;margin:28px 0;">' + raw + '</div>';
    return raw;
  }

  function hydrate3DThumbnails(scopeEl) {
    if (!scopeEl || !window.LW || !window.LW.w3d || typeof window.LW.w3d.getThumbnail !== 'function') return;
    const boxes = scopeEl.querySelectorAll('.lwp-3d-thumb[data-w3d-id]');
    boxes.forEach(function (box) {
      const wid = box.getAttribute('data-w3d-id');
      const fin = box.getAttribute('data-w3d-fin') || 'FACTORY';
      window.LW.w3d.getThumbnail(wid, fin).then(function (dataUrl) {
        if (!dataUrl || !document.body.contains(box)) return;
        box.innerHTML = '<img src="' + dataUrl + '" alt="' + esc(wid) + '" style="max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.55));" />';
      });
    });
  }

  function grantItemSafe(item) {
    if (VAULT_TYPES[item.type] && window.LW && window.LW.vault) {
      if (window.LW.vault.isUnlocked(item.type, item.val)) {
        const st = getState();
        st.coins = Number(st.coins || 0) + 100;
        window.LW.save();
        return { duplicate: true, bonusCoins: 100 };
      }
      window.LW.vault.unlockItem(item.type, item.val);
      return { duplicate: false, bonusCoins: 0 };
    }
    const res = window.LW.grantReward(item) || { ok: true, bonusCoins: 0 };
    if (item.bonusCoins && Number(item.bonusCoins) > 0) {
      const st = getState();
      st.coins = Number(st.coins || 0) + Number(item.bonusCoins);
      window.LW.save();
      return Object.assign({}, res, { bonusCoins: (res.bonusCoins || 0) + Number(item.bonusCoins) });
    }
    return res;
  }

  function scheduleViewerRefit(viewer) {
    if (!viewer) return;
    function run() {
      if (typeof viewer.updateSize === 'function') viewer.updateSize();
      if (typeof viewer.refit === 'function') viewer.refit();
    }
    requestAnimationFrame(run);
    setTimeout(run, 80);
    setTimeout(run, 220);
  }

  function injectCSS() {
    if (document.getElementById('lw-light-pass-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-light-pass-css';
    s.textContent = [
      '#lw-pass-root { position:absolute; inset:0; z-index:48; display:flex; flex-direction:column; padding:10px 18px 14px; overflow:hidden; background:radial-gradient(circle at 24% 38%, rgba(45,212,191,0.34) 0%, rgba(14,116,144,0.18) 20%, rgba(4,16,40,0) 52%), linear-gradient(145deg, #061d3e 0%, #041229 52%, #020817 100%); background-color:#020817; }',
      '.lwp-top { display:flex; justify-content:space-between; align-items:center; flex-shrink:0; margin-bottom:10px; position:relative; z-index:2; gap:12px; }',
      '.lwp-prog-bg { width:100%; height:5px; background:rgba(255,255,255,0.18); overflow:hidden; }',
      '.lwp-prog-fill { height:100%; background:#00e676; box-shadow:0 0 8px #00e676; transition:width 0.3s; }',
      '.lwp-main { flex:1; display:grid; grid-template-columns:96px 1fr; gap:12px; min-height:0; position:relative; z-index:2; }',
      '.lwp-side { display:flex; flex-direction:column; justify-content:space-between; align-items:center; padding:8px 0; }',
      '.lwp-hex-free { width:46px; height:52px; background:#38bdf8; display:flex; align-items:center; justify-content:center; clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%); }',
      '.lwp-hex-gold { width:46px; height:52px; background:linear-gradient(180deg,#fef08a,#eab308,#b45309); display:flex; align-items:center; justify-content:center; clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%); box-shadow:0 0 14px rgba(250,204,21,0.5); }',
      '.lwp-scroll { display:flex; flex-direction:column; justify-content:space-between; padding-bottom:4px; }',
      '.lwp-row { display:flex; gap:10px; }',
      '.lwp-card { flex:0 0 118px; height:112px; padding:8px 6px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; position:relative; border:1px solid rgba(148,163,184,0.28); cursor:pointer; }',
      '.lwp-card.free { background:linear-gradient(180deg, #10425e 0%, #0a243a 100%); }',
      '.lwp-card.gold { background:linear-gradient(180deg, #402a0c 0%, #241608 100%); border-color:rgba(250,204,21,0.34); }',
      '.lwp-card.prism { background:linear-gradient(180deg, #0d3a4f 0%, #2e1065 100%); border-color:#22d3ee; box-shadow:0 0 14px rgba(34,211,238,0.28); }',
      '.lwp-card.ready { border:2px solid #00e676; box-shadow:0 0 12px rgba(0,230,118,0.35); }',
      '.lwp-num { flex:0 0 118px; background:rgba(20,42,76,0.95); border-bottom:2px solid rgba(148,163,184,0.32); text-align:center; font-family:var(--lw-font-hud); font-size:12px; font-weight:900; padding:2px 0; color:#cbd5e1; }',
      '.lwp-num.active { background:#009e49; border-bottom-color:#00e676; color:#ffffff; }',
      '.lwp-moon-bg { position:fixed; inset:0; z-index:96000; display:flex; flex-direction:column; align-items:center; justify-content:center; background:radial-gradient(circle at 28% 42%, #2dd4bf 0%, #0e7490 16%, #0b2248 38%, #020817 72%); background-color:#020817; padding:20px; isolation:isolate; }',
      '.lwp-3d-stage { width:100%; max-width:440px; height:230px; min-height:190px; position:relative; overflow:hidden; display:flex; align-items:center; justify-content:center; }',
      '.lwp-gtabs { display:flex; gap:5px; overflow-x:auto; max-width:440px; width:100%; padding:4px 0 2px; -webkit-overflow-scrolling:touch; justify-content:flex-start; }',
      '.lwp-gtab { flex:0 0 auto; background:rgba(15,34,68,0.88); border:1px solid rgba(56,189,248,0.34); color:#cbd5e1; font-family:var(--lw-font-hud); font-size:9px; font-weight:900; padding:4px 8px; cursor:pointer; }',
      '.lwp-gtab.active { background:#0284c7; border-color:#00e676; color:#fff; box-shadow:0 0 8px rgba(0,230,118,0.28); }',
      '.lwp-laser-showcase { width:100%; max-width:440px; height:200px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; background:radial-gradient(circle at 50% 50%, rgba(34,211,238,0.20) 0%, rgba(192,132,252,0.14) 48%, rgba(4,16,38,0.92) 85%); border:1.5px solid rgba(34,211,238,0.55); box-shadow:0 0 36px rgba(34,211,238,0.22), inset 0 0 30px rgba(244,114,182,0.12); padding:18px; }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function attachElasticX(el) {
    if (!el) return;
    let startX = 0, pull = 0, active = false;
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX; pull = 0; active = false; el.style.transition = 'none';
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const atS = el.scrollLeft <= 0;
      const atE = Math.ceil(el.scrollLeft + el.clientWidth) >= el.scrollWidth;
      if ((atS && dx > 0) || (atE && dx < 0)) {
        active = true;
        const sign = dx < 0 ? -1 : 1, ad = Math.abs(dx);
        pull = sign * (ad * 0.4) / (1 + ad * 0.0025);
        el.style.transform = 'translate3d(' + pull + 'px,0,0)';
      } else if (active) {
        pull = 0; el.style.transform = 'translate3d(0,0,0)'; active = false;
      }
    }, { passive: true });
    function end() {
      if (!active && pull === 0) return;
      el.style.transition = 'transform 0.42s cubic-bezier(0.22,1.35,0.36,1)';
      el.style.transform = 'translate3d(0,0,0)';
      pull = 0; active = false;
    }
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
  }

  function hasUnclaimed() {
    if (!window.LW || !window.LW.state) return false;
    const st = getState();
    const tier = getCurrentTier();
    for (let i = 0; i < tier; i++) {
      const num = PASS_TIERS[i].tier;
      if (st.pass.claimedFree.indexOf(num) === -1) return true;
      if (st.pass.isGold && st.pass.claimedGold.indexOf(num) === -1) return true;
    }
    return false;
  }

  function rollCrateReward(crateTier) {
    const r = Math.random();
    if (crateTier === 'MEGA' || crateTier === 'GOLD') {
      if (r < 0.28) {
        const pool = [
          { type: 'SKIN', val: 'OBSIDIAN_EMBER', label: 'OBSIDIAN EMBER SKIN', rarity: 'LEGENDARY' },
          { type: 'SKIN', val: 'GUNMETAL_GOLD', label: 'GUNMETAL GOLD SKIN', rarity: 'EPIC' },
          { type: 'CARD', val: 'ROYAL_GOLD', label: 'ROYAL GOLD FRAME', rarity: 'LEGENDARY' },
          { type: 'CARD', val: 'DRONE_SWARM', label: 'DRONE SWARM FRAME', rarity: 'EPIC' }
        ];
        return pool[Math.floor(Math.random() * pool.length)];
      }
      const cAmt = 45 + Math.floor(Math.random() * 36);
      return { type: 'COINS', val: cAmt, label: cAmt + ' C TOKENS', rarity: 'EPIC' };
    }
    if (r < 0.14) {
      const rares = [
        { type: 'SKIN', val: 'TACTICAL_SPLINTER', label: 'TACTICAL CAMO SKIN', rarity: 'RARE' },
        { type: 'CARD', val: 'STATIC', label: 'STATIC FRAME', rarity: 'RARE' },
        { type: 'CARD', val: 'FIELD_DAY', label: 'FIELD DAY FRAME', rarity: 'RARE' }
      ];
      return rares[Math.floor(Math.random() * rares.length)];
    }
    if (r < 0.26) return { type: 'PASS_XP', val: 150, label: '+150 PASS XP', rarity: 'UNCOMMON' };
    const cVal = 25 + Math.floor(Math.random() * 6);
    return { type: 'COINS', val: cVal, label: cVal + ' C TOKENS', rarity: 'COMMON' };
  }

  function openCrateScreen(crateTier, tierLabel, onDone) {
    injectCSS();
    const old = document.getElementById('lw-crate-modal');
    if (old) old.remove();

    let charges = 0;
    const maxCharges = 5;
    const reward = rollCrateReward(crateTier);
    const rarities = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];
    const rarityColors = { COMMON: '#94a3b8', UNCOMMON: '#22c55e', RARE: '#38bdf8', EPIC: '#a855f7', LEGENDARY: '#facc15' };
    const rIdx = Math.max(0, rarities.indexOf(reward.rarity));

    const wrap = document.createElement('div');
    wrap.id = 'lw-crate-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:98000;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:16px 24px;background:repeating-conic-gradient(from 0deg at 50% 58%, #334155 0deg 12deg, #475569 12deg 24deg);';

    function drawCrate(opened) {
      const col = rarityColors[reward.rarity] || '#38bdf8';
      const curRank = opened ? reward.rarity : rarities[Math.min(4, Math.max(0, charges === 0 ? 0 : Math.min(charges - 1, rIdx)))];
      const curCol = rarityColors[curRank] || '#94a3b8';

      const diamonds = [0, 1, 2, 3, 4].map(function (i) {
        const lit = opened ? (i <= rIdx) : (i < charges);
        return '<div style="width:14px;height:14px;transform:rotate(45deg);border:2px solid ' + (lit ? '#fff' : 'rgba(255,255,255,0.35)') + ';background:' + (lit ? curCol : 'transparent') + ';box-shadow:' + (lit ? '0 0 12px ' + curCol : 'none') + ';transition:all 0.16s ease;"></div>';
      }).join('');

      const grantRes = opened ? grantItemSafe(reward) : null;
      const dupMsg = grantRes && grantRes.duplicate ? '<div style="font-size:12px;color:#fde047;font-weight:800;margin-top:4px;">Already owned! +' + grantRes.bonusCoins + ' C bonus</div>' : '';

      const centerContent = opened
        ? '<div style="display:flex;flex-direction:column;align-items:center;gap:10px;">' +
          '<div style="font-size:13px;font-weight:900;background:' + col + ';color:#041028;padding:3px 12px;letter-spacing:1.2px;">' + esc(reward.rarity) + '</div>' +
          '<div style="filter:drop-shadow(0 0 28px ' + col + ');animation:lwModalIn 0.25s ease-out;">' + getItemArt({ type: reward.type, val: reward.val, icon: reward.type === 'COINS' ? 'COINS' : 'XP2X' }, true) + '</div>' +
          '<div class="font-hud" style="font-size:28px;font-weight:900;color:#fff;text-shadow:0 3px 14px #000;">' + esc(reward.label) + '</div>' +
          dupMsg +
          '<div style="opacity:0.7;margin-top:4px;">' + ICONS[crateTier === 'SUPPLY' ? 'CRATE' : 'CRATE_GOLD'] + '</div>' +
          '</div>'
        : '<div id="lw-crate-tap" style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">' +
          '<div style="transform:scale(' + (1.55 + charges * 0.12) + ');margin:36px 0;filter:drop-shadow(0 0 ' + (14 + charges * 12) + 'px ' + curCol + ');transition:0.14s;">' +
          ICONS[crateTier === 'SUPPLY' ? 'CRATE' : 'CRATE_GOLD'] + '</div>' +
          '<div style="background:rgba(255,255,255,0.9);color:#0f172a;font-family:var(--lw-font-hud);font-size:12px;font-weight:900;padding:6px 18px;letter-spacing:1px;margin-top:8px;">' + esc(t('tap_to_charge')) + ' (' + charges + '/' + maxCharges + ')</div>' +
          '</div>';

      if (opened) wrap.style.background = 'radial-gradient(circle at 50% 45%, #0e4a63 0%, #040d1f 70%)';

      wrap.innerHTML =
        '<div style="width:100%;display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:10px;"><span class="font-hud" style="font-size:14px;font-weight:800;color:#e2e8f0;">' + esc(tierLabel || crateTier) + '</span></div>' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
        (opened ? '' : '<button class="lw-btn-dark" id="lw-cr-skip" style="padding:6px 16px;">' + esc(t('skip')) + '</button>') +
        '<div class="lw-coin-pill">' + coinBadge('') + '<span class="lw-coin-val">' + getState().coins + '</span></div></div></div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:12px;">' +
        '<div class="font-hud" style="font-size:28px;font-weight:900;color:' + curCol + ';text-shadow:0 3px 10px rgba(0,0,0,0.6);">' + esc(curRank) + '</div>' +
        '<div style="display:flex;gap:12px;">' + diamonds + '</div>' +
        centerContent +
        '</div>' +
        '<div style="width:100%;display:flex;justify-content:flex-end;min-height:42px;">' +
        (opened ? '<button class="lw-btn-green" id="lw-cr-done" style="min-width:170px;">' + esc(t('done')) + '</button>' : '') +
        '</div>';

      if (opened) hydrate3DThumbnails(wrap);

      if (!opened) {
        const tapEl = document.getElementById('lw-crate-tap');
        const skipEl = document.getElementById('lw-cr-skip');
        if (tapEl) {
          tapEl.onclick = function () {
            charges++;
            if (charges < maxCharges) {
              sfxUI('crate_charge', { step: charges, max: maxCharges });
              drawCrate(false);
            } else {
              sfxUI('crate_open');
              drawCrate(true);
            }
          };
        }
        if (skipEl) {
          skipEl.onclick = function () {
            sfxUI('crate_open');
            drawCrate(true);
          };
        }
      } else {
        document.getElementById('lw-cr-done').onclick = function () {
          sfxUI('continue');
          wrap.remove();
          if (typeof onDone === 'function') onDone(reward);
        };
      }
    }

    document.body.appendChild(wrap);
    drawCrate(false);
  }

  function openRewardPreview(track, row) {
    sfxUI('card');
    const item = track === 'free' ? row.free : row.gold;
    const st = getState();
    const xpNeed = Math.max(0, (row.tier - 1) * 1000 - st.pass.xp);
    const old = document.getElementById('lw-pass-prev');
    if (old) old.remove();

    const isSkin = item.type === 'SKIN';
    const is3DGun = (item.type === 'WEAPON' || isSkin);
    const isVaultItem = !!VAULT_TYPES[item.type];
    const needGold = track === 'gold' && !st.pass.isGold;
    const W = window.LW && window.LW.weapons;
    const allGuns = (isSkin && W && Array.isArray(W.WEAPONS_DATA)) ? W.WEAPONS_DATA : [];
    let curSkinGunId = (window.LW && window.LW.getEquippedWeapon && window.LW.getEquippedWeapon()) || 'kronos';
    if (isSkin && allGuns.length && !allGuns.some(function (g) { return g.id === curSkinGunId; })) {
      curSkinGunId = allGuns[0].id;
    }
    let liveCtrl = null;

    const gunStripHTML = (isSkin && allGuns.length)
      ? '<div class="lwp-gtabs" id="lwpp-gtabs">' + allGuns.map(function (gw) {
          return '<button type="button" class="lwp-gtab' + (gw.id === curSkinGunId ? ' active' : '') + '" data-pgun="' + esc(gw.id) + '">' + esc(gw.name) + '</button>';
        }).join('') + '</div>'
      : '';

    const descText = isSkin
      ? ('Unlocks for ALL 7 guns in LOOKS → FINISHES! ' + (xpNeed > 0 ? ('(' + xpNeed.toLocaleString() + ' XP to go)') : (needGold ? '(Gold Pass required)' : '(Unlocked)')))
      : (item.type === 'TRACER'
        ? 'Animated shining laser tracer usable on ALL 7 guns in LOOKS → TRACERS!'
        : (xpNeed > 0 ? (xpNeed.toLocaleString() + ' XP TO GO') : (needGold ? 'UNLOCK LIGHT PASS GOLD TO CLAIM' : 'UNLOCKED')));

    const wrap = document.createElement('div');
    wrap.id = 'lw-pass-prev';
    wrap.className = 'lwp-moon-bg';
    wrap.innerHTML =
      '<button class="lw-btn-dark" id="lwpp-x" style="position:absolute;top:16px;right:20px;padding:6px 14px;z-index:5;">✕</button>' +
      '<div style="display:flex;align-items:center;gap:28px;max-width:800px;width:100%;justify-content:center;">' +
      '<div style="flex:1.2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-width:0;">' +
      ((is3DGun || isVaultItem)
        ? '<div id="lwpp-3d-box" class="lwp-3d-stage">' + (isSkin && W ? W.getWeaponSkinPreviewSVG(curSkinGunId, item.val) : getItemArt(item, true)) + '</div>'
        : getItemArt(item, true)) +
      gunStripHTML +
      '</div>' +
      '<div style="flex:0.8;display:flex;flex-direction:column;gap:11px;">' +
      '<div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:900;color:' + (track === 'gold' ? '#facc15' : '#38bdf8') + ';">' +
      '<span>' + (track === 'gold' ? 'GOLD' : 'FREE') + ' / TIER ' + (row.tier < 10 ? '0' + row.tier : row.tier) + (isVaultItem ? ' • VAULT' : '') + '</span></div>' +
      '<div class="font-hud" style="font-size:28px;font-weight:900;line-height:1.1;">' + esc(item.name) + (item.bonusCoins ? (' <span style="font-size:15px;color:#facc15;">+' + item.bonusCoins + ' C</span>') : '') + '</div>' +
      '<div style="font-size:12.5px;font-weight:800;color:#cbd5e1;line-height:1.4;">' + esc(descText) + '</div>' +
      ((is3DGun || isVaultItem) ? '<div style="font-size:10px;font-weight:800;color:#38bdf8;">SWIPE TO ROTATE 3D PREVIEW</div>' : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">' +
      (needGold ? '<button class="lw-btn-green" id="lwpp-gold" style="padding:10px 14px;font-size:11px;display:flex;align-items:center;gap:6px;">' + coinBadge('sm') + '<span>GET GOLD (' + GOLD_PRICE + ')</span></button>' : '') +
      '<button class="' + (needGold ? 'lw-btn-dark' : 'lw-btn-green') + '" id="lwpp-done" style="min-width:120px;padding:10px 16px;font-size:11px;">' + esc(t('done')) + '</button>' +
      '</div></div></div>';
    document.body.appendChild(wrap);

    const stageBox = document.getElementById('lwpp-3d-box');
    if (stageBox && is3DGun && window.LW && window.LW.w3d && typeof window.LW.w3d.mountViewer === 'function') {
      liveCtrl = window.LW.w3d.mountViewer(stageBox, {
        weaponId: item.type === 'WEAPON' ? item.val : curSkinGunId,
        finish: item.type === 'WEAPON' ? 'FACTORY' : item.val,
        fillPadding: 1.22
      });
      scheduleViewerRefit(liveCtrl);
    } else if (stageBox && isVaultItem && window.LW && window.LW.char3d && typeof window.LW.char3d.mountPreview === 'function') {
      const ov = {};
      if (item.type === 'DRESS') ov.DRESS = item.val;
      else if (item.type === 'SHIRT' || item.type === 'PANT') { ov.DRESS = ''; ov[item.type] = item.val; }
      else ov[item.type] = item.val;
      liveCtrl = window.LW.char3d.mountPreview(stageBox, { loadout: window.LW.vault ? window.LW.vault.getLoadout(ov) : {}, rotatable: true });
    }

    if (isSkin) {
      wrap.querySelectorAll('[data-pgun]').forEach(function (gb) {
        gb.onclick = function () {
          const ng = this.getAttribute('data-pgun');
          if (!ng || ng === curSkinGunId) return;
          sfxUI('tip');
          curSkinGunId = ng;
          wrap.querySelectorAll('[data-pgun]').forEach(function (x) {
            x.classList.toggle('active', x.getAttribute('data-pgun') === curSkinGunId);
          });
          if (liveCtrl && typeof liveCtrl.updateOptions === 'function') {
            liveCtrl.updateOptions({ weaponId: curSkinGunId, finish: item.val });
          }
        };
      });
    }

    function closePrev() {
      sfxUI('close');
      if (liveCtrl && typeof liveCtrl.destroy === 'function') { try { liveCtrl.destroy(); } catch (e) {} }
      wrap.remove();
    }
    document.getElementById('lwpp-x').onclick = closePrev;
    document.getElementById('lwpp-done').onclick = closePrev;
    const gBtn = document.getElementById('lwpp-gold');
    if (gBtn) {
      gBtn.onclick = function () {
        if (liveCtrl && typeof liveCtrl.destroy === 'function') { try { liveCtrl.destroy(); } catch (e) {} }
        wrap.remove();
        openGoldShowcase();
      };
    }
  }

  function openGoldShowcase() {
    sfxUI('forward');
    const st = getState();
    let showIdx = 1; // Opens right on TIER 25 PRISM PULSE Animated Laser!
    let goldViewer = null;
    const old = document.getElementById('lw-gold-modal');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-gold-modal';
    wrap.className = 'lwp-moon-bg';
    wrap.innerHTML =
      '<button class="lw-btn-dark" id="lwgm-x" style="position:absolute;top:16px;right:20px;padding:6px 14px;z-index:5;">✕</button>' +
      '<div style="display:grid;grid-template-columns:1.25fr 0.85fr;gap:28px;max-width:820px;width:100%;align-items:center;">' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:14px;width:100%;">' +
      '<div id="lwgm-stage" style="width:100%;max-width:440px;height:240px;display:flex;align-items:center;justify-content:center;position:relative;"></div>' +
      '<div style="display:flex;gap:24px;border-bottom:1px solid rgba(255,255,255,0.2);padding-bottom:6px;">' +
      '<div id="lwgm-t0" style="cursor:pointer;text-align:center;padding-bottom:4px;">' +
      '<div style="font-size:10px;font-weight:800;">TIER 24</div><div class="font-hud" style="font-size:15px;font-weight:900;">OBSIDIAN EMBER</div></div>' +
      '<div id="lwgm-t1" style="cursor:pointer;text-align:center;padding-bottom:4px;">' +
      '<div style="font-size:10px;font-weight:800;">TIER 25</div><div class="font-hud" style="font-size:15px;font-weight:900;">PRISM PULSE</div></div>' +
      '</div></div>' +
      '<div style="display:flex;flex-direction:column;gap:14px;">' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      '<div class="lwp-hex-gold" style="width:54px;height:60px;">' + ICONS.HAND + '</div>' +
      '<div><div style="font-size:12px;color:#facc15;font-weight:900;letter-spacing:1.2px;">LIGHT PASS • ' + MAX_TIERS + ' TIERS</div>' +
      '<div class="font-hud" style="font-size:32px;font-weight:900;">GOLD</div></div></div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;line-height:1.45;">Unlock all 30 GOLD rewards: 4 Premium PBR Weapon Skins, Rare Frames, Laser Tracers, Gold &amp; Mega Drops + Exclusive Tier 25 <b>PRISM PULSE</b> Animated Laser Tracer for ALL 7 Guns (+200 C)!</div>' +
      '<button class="' + (st.coins >= GOLD_PRICE ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwgm-buy" style="width:100%;padding:14px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      coinBadge('sm') + '<span>' + GOLD_PRICE + ' • YOU HAVE ' + st.coins + '</span></button>' +
      '</div></div>';

    document.body.appendChild(wrap);

    const stageEl = document.getElementById('lwgm-stage');
    const t0 = document.getElementById('lwgm-t0');
    const t1 = document.getElementById('lwgm-t1');

    function destroyGoldViewer() {
      if (goldViewer && typeof goldViewer.destroy === 'function') {
        try { goldViewer.destroy(); } catch (e) {}
      }
      goldViewer = null;
    }

    function syncShowcaseTabs() {
      t0.style.color = showIdx === 0 ? '#f97316' : '#94a3b8';
      t0.style.borderBottom = showIdx === 0 ? '3px solid #f97316' : 'none';
      t1.style.color = showIdx === 1 ? '#22d3ee' : '#94a3b8';
      t1.style.borderBottom = showIdx === 1 ? '3px solid #22d3ee' : 'none';

      destroyGoldViewer();

      if (showIdx === 1) {
        const W = window.LW && window.LW.weapons;
        const beamHTML = (W && typeof W.getTracerPreviewSVG === 'function')
          ? W.getTracerPreviewSVG('PRISM_PULSE', { height: 78 })
          : '<div style="width:100%;height:6px;background:linear-gradient(90deg,#22d3ee,#f472b6,#fff);"></div>';
        stageEl.innerHTML =
          '<div class="lwp-laser-showcase">' +
          '<div style="font-size:10px;font-weight:900;letter-spacing:1.4px;color:#facc15;">★ MYTHIC EXCLUSIVE • +200 C BONUS</div>' +
          beamHTML +
          '<div style="font-size:11px;font-weight:800;color:#e0f2fe;text-align:center;">Equip on ALL 7 Guns in LOOKS → TRACERS</div>' +
          '</div>';
      } else {
        stageEl.innerHTML = '<div id="lwgm-3d-inner" class="lwp-3d-stage" style="width:100%;height:240px;"></div>';
        const inner = document.getElementById('lwgm-3d-inner');
        if (inner && window.LW && window.LW.w3d && typeof window.LW.w3d.mountViewer === 'function') {
          goldViewer = window.LW.w3d.mountViewer(inner, {
            weaponId: 'kronos',
            finish: 'OBSIDIAN_EMBER',
            fillPadding: 1.22,
            onError: function () {
              if (inner && window.LW.weapons) {
                inner.innerHTML = window.LW.weapons.getWeaponSkinPreviewSVG('kronos', 'OBSIDIAN_EMBER');
              }
            }
          });
          scheduleViewerRefit(goldViewer);
        }
      }
    }

    function closeGold() {
      sfxUI('close');
      destroyGoldViewer();
      wrap.remove();
    }

    document.getElementById('lwgm-x').onclick = closeGold;
    t0.onclick = function () { sfxUI('tip'); showIdx = 0; syncShowcaseTabs(); };
    t1.onclick = function () { sfxUI('tip'); showIdx = 1; syncShowcaseTabs(); };
    document.getElementById('lwgm-buy').onclick = function () {
      if (window.LW.spendCoins(GOLD_PRICE)) {
        sfxUI('wheel_win');
        st.pass.isGold = true;
        window.LW.save();
        closeGold();
        render(true);
        window.LW.ui.showAlert('LIGHT PASS GOLD unlocked! All 30 GOLD tier rewards are now available.', 'GOLD ACTIVE');
      } else {
        sfxUI('locked');
        window.LW.ui.showAlert(t('not_enough_c') + ' Need ' + GOLD_PRICE + ' C.');
      }
    };

    syncShowcaseTabs();
  }

  function claimSingle(track, tierNum) {
    const st = getState();
    const curTier = getCurrentTier();
    const row = PASS_TIERS.find(function (r) { return r.tier === tierNum; });
    if (!row) return;

    // Always show exact clicked item's 3D preview instead of hijacking to PRISM_PULSE frame!
    if (track === 'gold' && !st.pass.isGold) {
      openRewardPreview(track, row);
      return;
    }
    if (tierNum > curTier) {
      openRewardPreview(track, row);
      return;
    }

    const claimedList = track === 'free' ? st.pass.claimedFree : st.pass.claimedGold;
    if (claimedList.indexOf(tierNum) !== -1) return;

    const item = track === 'free' ? row.free : row.gold;
    claimedList.push(tierNum);
    window.LW.save();

    if (item.type === 'CRATE') {
      openCrateScreen(item.val, (track === 'gold' ? 'GOLD' : 'FREE') + ' / TIER ' + (tierNum < 10 ? '0' + tierNum : tierNum), function () {
        render(true);
      });
    } else {
      sfxUI('claim');
      const res = grantItemSafe(item);
      const extra = res && res.bonusCoins ? (' (+' + res.bonusCoins + ' C bonus)') : '';
      window.LW.ui.showAlert('Claimed: ' + item.name + extra, 'LIGHT PASS');
      render(true);
    }
  }

  function claimAll() {
    const st = getState();
    const curTier = getCurrentTier();
    let count = 0;
    let firstCrate = null;

    for (let i = 0; i < curTier; i++) {
      const row = PASS_TIERS[i];
      if (st.pass.claimedFree.indexOf(row.tier) === -1) {
        st.pass.claimedFree.push(row.tier);
        if (row.free.type === 'CRATE') {
          if (!firstCrate) firstCrate = { val: row.free.val, lbl: 'FREE / TIER ' + row.tier };
          else grantItemSafe(rollCrateReward(row.free.val));
        } else {
          grantItemSafe(row.free);
        }
        count++;
      }
      if (st.pass.isGold && st.pass.claimedGold.indexOf(row.tier) === -1) {
        st.pass.claimedGold.push(row.tier);
        if (row.gold.type === 'CRATE') {
          if (!firstCrate) firstCrate = { val: row.gold.val, lbl: 'GOLD / TIER ' + row.tier };
          else grantItemSafe(rollCrateReward(row.gold.val));
        } else {
          grantItemSafe(row.gold);
        }
        count++;
      }
    }

    if (count > 0) {
      window.LW.save();
      if (firstCrate) {
        openCrateScreen(firstCrate.val, firstCrate.lbl, function () { render(true); });
      } else {
        sfxUI('wheel_win');
        render(true);
        window.LW.ui.showAlert('Claimed ' + count + ' reward(s)!', 'LIGHT PASS');
      }
    } else {
      sfxUI('locked');
    }
  }

  function render(preserveScroll) {
    injectCSS();
    const shell = document.getElementById('app-shell') || document.body;
    const prevSc = preserveScroll ? document.getElementById('lwp-sc') : null;
    const savedScrollX = prevSc ? prevSc.scrollLeft : 0;

    let root = document.getElementById('lw-pass-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-pass-root';
      shell.appendChild(root);
    }

    const st = getState();
    const curTier = getCurrentTier();
    const tierXP = st.pass.xp % 1000;
    const pct = curTier >= MAX_TIERS && st.pass.xp >= (MAX_TIERS - 1) * 1000 ? 100 : Math.round((tierXP / 1000) * 100);
    const anyReady = hasUnclaimed();

    const freeCards = PASS_TIERS.map(function (row) {
      const unl = row.tier <= curTier;
      const clm = st.pass.claimedFree.indexOf(row.tier) !== -1;
      const rdy = unl && !clm;
      const badge = clm
        ? '<span style="position:absolute;top:4px;right:5px;color:#00e676;font-size:10px;font-weight:900;">✓</span>'
        : (unl ? '' : '<span style="position:absolute;top:4px;right:5px;font-size:10px;opacity:0.8;">🔒</span>');
      return (
        '<div class="lwp-card free ' + (rdy ? 'ready ' : '') + '" data-track="free" data-tier="' + row.tier + '">' +
        badge + '<div style="margin-top:6px;">' + getItemArt(row.free, false) + '</div>' +
        '<div style="font-size:10px;font-weight:900;text-align:center;color:' + (rdy ? '#00e676' : '#f8fafc') + ';">' + esc(row.free.name) + '</div></div>'
      );
    }).join('');

    const nums = PASS_TIERS.map(function (row) {
      const s = row.tier < 10 ? ('0' + row.tier) : String(row.tier);
      return '<div class="lwp-num ' + (row.tier === curTier ? 'active' : '') + '">' + s + '</div>';
    }).join('');

    const goldCards = PASS_TIERS.map(function (row) {
      const unl = st.pass.isGold && row.tier <= curTier;
      const clm = st.pass.claimedGold.indexOf(row.tier) !== -1;
      const rdy = unl && !clm;
      const isPrism = row.gold.val === 'PRISM_PULSE';
      const badge = clm
        ? '<span style="position:absolute;top:4px;right:5px;color:#00e676;font-size:10px;font-weight:900;">✓</span>'
        : (unl ? '' : '<span style="position:absolute;top:4px;right:5px;font-size:10px;opacity:0.85;">🔒</span>');
      return (
        '<div class="lwp-card ' + (isPrism ? 'prism ' : 'gold ') + (rdy ? 'ready ' : '') + '" data-track="gold" data-tier="' + row.tier + '">' +
        badge + '<div style="margin-top:6px;">' + getItemArt(row.gold, false) + '</div>' +
        '<div style="font-size:10px;font-weight:900;text-align:center;color:' + (rdy ? '#00e676' : (isPrism ? '#67e8f9' : '#fef08a')) + ';">' + esc(row.gold.name) + '</div></div>'
      );
    }).join('');

    root.innerHTML =
      '<div class="lwp-top">' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<button class="lw-back-btn" id="lwp-back">&lt;</button>' +
      '<div><div style="font-size:10px;font-weight:900;color:#facc15;letter-spacing:1.2px;">SEASON 1 • ' + MAX_TIERS + ' TIERS</div>' +
      '<div class="font-hud" style="font-size:21px;font-weight:900;line-height:1;">LIGHT PASS</div></div></div>' +
      '<div style="flex:1;max-width:250px;">' +
      '<div style="font-size:12px;font-weight:900;letter-spacing:1px;margin-bottom:4px;">TIER ' + curTier + ' / ' + MAX_TIERS + '</div>' +
      '<div class="lwp-prog-bg"><div class="lwp-prog-fill" style="width:' + pct + '%;"></div></div></div>' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<span style="font-size:12px;font-weight:800;color:#cbd5e1;">' + tierXP + ' / 1,000 XP</span>' +
      '<div class="lw-coin-pill" id="lwp-coin-pill">' + coinBadge('') + '<span class="lw-coin-val">' + st.coins + '</span></div>' +
      '<button class="' + (anyReady ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwp-claim-all" style="padding:8px 16px;font-size:12px;">' + esc(t('claim_all')) + '</button>' +
      '</div></div>' +
      '<div class="lwp-main">' +
      '<div class="lwp-side">' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:4px;"><div class="lwp-hex-free">' + ICONS.HAND + '</div><div class="font-hud" style="font-size:12px;color:#7dd3fc;">FREE</div></div>' +
      '<div style="display:flex;gap:14px;font-size:18px;font-weight:900;color:#cbd5e1;"><span id="lwp-prev" style="cursor:pointer;padding:2px 6px;">&lt;</span><span id="lwp-next" style="cursor:pointer;padding:2px 6px;">&gt;</span></div>' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:5px;width:100%;"><div class="lwp-hex-gold">' + ICONS.HAND + '</div>' +
      '<button class="lw-btn-green" id="lwp-get-gold" style="width:100%;padding:6px 4px;font-size:10px;">' + esc(st.pass.isGold ? t('gold_active') : t('get_gold') + ' >') + '</button></div></div>' +
      '<div class="lw-scroll-x lwp-scroll" id="lwp-sc">' +
      '<div class="lwp-row">' + freeCards + '</div>' +
      '<div class="lwp-row" style="margin:4px 0;">' + nums + '</div>' +
      '<div class="lwp-row">' + goldCards + '</div>' +
      '</div></div>';

    document.getElementById('lwp-back').onclick = close;
    document.getElementById('lwp-claim-all').onclick = claimAll;
    document.getElementById('lwp-get-gold').onclick = function () {
      if (!st.pass.isGold) openGoldShowcase();
    };
    document.getElementById('lwp-coin-pill').onclick = function () {
      sfxUI('tab');
      if (window.LW && window.LW.wheel) window.LW.wheel.open();
    };

    const sc = document.getElementById('lwp-sc');
    if (preserveScroll && sc && savedScrollX > 0) sc.scrollLeft = savedScrollX;
    document.getElementById('lwp-prev').onclick = function () { sfxUI('tip'); sc.scrollBy({ left: -360, behavior: 'smooth' }); };
    document.getElementById('lwp-next').onclick = function () { sfxUI('tip'); sc.scrollBy({ left: 360, behavior: 'smooth' }); };
    attachElasticX(sc);

    const cardNodes = root.querySelectorAll('.lwp-card');
    for (let i = 0; i < cardNodes.length; i++) {
      cardNodes[i].onclick = function () {
        claimSingle(this.getAttribute('data-track'), Number(this.getAttribute('data-tier')));
      };
    }
    hydrate3DThumbnails(root);
  }

  function getBadgeSVG() {
    return (
      '<svg viewBox="0 0 120 110" width="108" height="100" style="filter:drop-shadow(0 10px 18px rgba(0,0,0,0.75));">' +
      '<polygon points="60,4 110,30 98,86 60,106 22,86 10,30" fill="#1e1b4b" stroke="#facc15" stroke-width="4"/>' +
      '<polygon points="20,10 44,34 18,52" fill="#6366f1" stroke="#e0e7ff" stroke-width="2.2"/>' +
      '<polygon points="100,10 76,34 102,52" fill="#6366f1" stroke="#e0e7ff" stroke-width="2.2"/>' +
      '<polygon points="60,26 94,48 80,86 60,96 40,86 26,48" fill="#4f46e5"/>' +
      '<polygon points="60,44 82,58 72,84 60,92 48,84 38,58" fill="#e0e7ff"/>' +
      '<polygon points="36,50 54,56 46,64" fill="#a3e635"/>' +
      '<polygon points="84,50 66,56 74,64" fill="#a3e635"/>' +
      '<polygon points="54,74 66,74 60,82" fill="#0f172a"/></svg>'
    );
  }

  function open(cb) {
    sfxUI('tab');
    onCloseCallback = typeof cb === 'function' ? cb : null;
    render(false);
  }

  function close() {
    sfxUI('back');
    const r = document.getElementById('lw-pass-root');
    if (r) r.remove();
    if (onCloseCallback) {
      const fn = onCloseCallback;
      onCloseCallback = null;
      fn();
    }
  }

  window.LW = window.LW || {};
  window.LW.pass = {
    PASS_TIERS: PASS_TIERS,
    MAX_TIERS: MAX_TIERS,
    GOLD_PRICE: GOLD_PRICE,
    open: open,
    close: close,
    hasUnclaimed: hasUnclaimed,
    openCrateScreen: openCrateScreen,
    getBadgeSVG: getBadgeSVG,
    getMiniCrateSVG: function () { return ICONS.CRATE; }
  };
})();