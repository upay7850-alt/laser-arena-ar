/* ranks_v2.js - Laser Arena AR v3.9.5 (ADDED: Shared chevronSVG & getRankBadgeHTML Exports for Dynamic Lobby Rank Hexagon Badge; Wheel Coin Refresh, Scroll Preserve, 15 Cards & 8 Effects Preserved) */
(function () {
  let activeTab = 'RANK LADDER';
  let previewCard = 'STANDARD';
  let previewEffect = 'NONE';
  let onCloseCallback = null;

  const RARITY_COLORS = {
    COMMON: '#64748b',
    RARE: '#0284c7',
    EPIC: '#a855f7',
    LEGENDARY: '#eab308',
    MYTHIC: '#ef4444'
  };

  function t(key) {
    return window.LW && window.LW.i18n ? window.LW.i18n.t(key) : key;
  }

  function sfxUI(kind) {
    if (window.LW && window.LW.sfx) window.LW.sfx.playUI(kind);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getState() {
    return window.LW.state;
  }

  function getCoinBadge(size) {
    return '<span class="lw-c-coin ' + (size || '') + '">C</span>';
  }

  function getEquippedGunHTML() {
    const st = getState();
    if (window.LW && window.LW.weapons) {
      return window.LW.weapons.getWeaponSVG((st && st.equippedWeapon) || 'spark9');
    }
    return '';
  }

  const TAG_CARDS_LIST = [
    {
      id: 'STANDARD', name: 'STANDARD', rarity: 'COMMON', price: 0,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#102542"/><rect x="14" y="14" width="292" height="112" fill="none" stroke="#1e3a5f" stroke-width="2"/></svg>'
    },
    {
      id: 'SKYLINE', name: 'SKYLINE', rarity: 'RARE', price: 0,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#0b1d3a"/><rect x="18" y="55" width="30" height="85" fill="#1e3a5f"/><rect x="54" y="34" width="34" height="106" fill="#162d4c"/><rect x="94" y="64" width="26" height="76" fill="#1e3a5f"/><rect x="126" y="22" width="40" height="118" fill="#0f2342"/><rect x="172" y="48" width="30" height="92" fill="#1e3a5f"/><rect x="208" y="38" width="36" height="102" fill="#162d4c"/><rect x="250" y="58" width="52" height="82" fill="#0f2342"/><g fill="#fde047" opacity="0.8"><rect x="62" y="44" width="4" height="5"/><rect x="74" y="56" width="4" height="5"/><rect x="136" y="36" width="4" height="5"/><rect x="150" y="52" width="4" height="5"/><rect x="218" y="48" width="4" height="5"/><rect x="262" y="72" width="4" height="5"/></g></svg>'
    },
    {
      id: 'STATIC', name: 'STATIC', rarity: 'RARE', price: 300, storeVisible: true,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#111827"/><polyline points="175,0 154,48 182,56 146,120" fill="none" stroke="#e0e7ff" stroke-width="3"/><polyline points="175,0 154,48 182,56 146,120" fill="none" stroke="#818cf8" stroke-width="8" opacity="0.4"/><rect width="320" height="140" fill="none" stroke="#312e81" stroke-width="4"/></svg>'
    },
    {
      id: 'FIELD_DAY', name: 'FIELD DAY', rarity: 'RARE', price: 300, storeVisible: true,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#064e3b"/><polygon points="0,140 120,0 190,0 70,140" fill="#10b981" opacity="0.22"/><line x1="160" y1="0" x2="160" y2="140" stroke="#a7f3d0" stroke-width="2" opacity="0.55"/><circle cx="160" cy="70" r="28" fill="none" stroke="#a7f3d0" stroke-width="2" opacity="0.6"/></svg>'
    },
    {
      id: 'GRID', name: 'GRID', rarity: 'EPIC', price: 350, storeVisible: true,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#040b1a"/><g stroke="#38bdf8" stroke-opacity="0.48" stroke-width="1"><line x1="0" y1="78" x2="320" y2="78"/><line x1="0" y1="92" x2="320" y2="92"/><line x1="0" y1="108" x2="320" y2="108"/><line x1="0" y1="126" x2="320" y2="126"/><line x1="160" y1="68" x2="0" y2="140"/><line x1="160" y1="68" x2="80" y2="140"/><line x1="160" y1="68" x2="160" y2="140"/><line x1="160" y1="68" x2="240" y2="140"/><line x1="160" y1="68" x2="320" y2="140"/></g><line x1="160" y1="68" x2="0" y2="102" stroke="#38bdf8" stroke-width="3"/><line x1="160" y1="68" x2="320" y2="102" stroke="#f43f5e" stroke-width="3"/><circle cx="160" cy="68" r="9" fill="#ffffff"/></svg>'
    },
    {
      id: 'DRONE_SWARM', name: 'DRONE SWARM', rarity: 'EPIC', price: 400, storeVisible: true,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#022c22"/><polygon points="0,140 80,60 160,140" fill="#00e676" opacity="0.16"/><polygon points="160,140 240,55 320,140" fill="#00e676" opacity="0.16"/><g fill="#0f172a" stroke="#2dd4bf" stroke-width="1.5"><ellipse cx="160" cy="66" rx="22" ry="9"/><circle cx="160" cy="66" r="3" fill="#ef4444"/><ellipse cx="78" cy="48" rx="14" ry="6"/><ellipse cx="242" cy="48" rx="14" ry="6"/></g></svg>'
    },
    {
      id: 'AIRDROP', name: 'AIRDROP', rarity: 'EPIC', price: 450,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#0284c7"/><rect y="95" width="320" height="45" fill="#fde68a" opacity="0.45"/><polygon points="190,48 250,42 232,54 196,56" fill="#0f172a"/><circle cx="110" cy="70" r="8" fill="#0f172a" opacity="0.8"/><circle cx="136" cy="60" r="7" fill="#0f172a" opacity="0.75"/><circle cx="84" cy="82" r="6" fill="#0f172a" opacity="0.7"/><line x1="110" y1="70" x2="110" y2="86" stroke="#0f172a" stroke-width="1.5"/></svg>'
    },
    {
      id: 'ROYAL_GOLD', name: 'ROYAL GOLD', rarity: 'LEGENDARY', price: 550,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#451a03"/><polygon points="0,140 160,18 320,140" fill="#f59e0b" opacity="0.3"/><rect x="8" y="8" width="304" height="124" fill="none" stroke="#fde047" stroke-width="2.5"/><polygon points="135,76 142,50 160,64 178,50 185,76" fill="#facc15" opacity="0.65"/></svg>'
    },
    {
      id: 'EMERALD_PULSE', name: 'EMERALD PULSE', rarity: 'MYTHIC', price: 600,
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#022c22"/><polyline points="0,72 86,72 114,28 140,108 166,42 192,88 214,72 320,72" fill="none" stroke="#00e676" stroke-width="4" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'LOW_TIDE', name: 'LOW TIDE', rarity: 'RARE', price: 0, passLabel: 'LIGHT PASS T05 FREE',
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#1e3a8a"/><rect y="48" width="320" height="44" fill="#fb923c"/><circle cx="242" cy="48" r="20" fill="#fef08a"/><path d="M0,96 Q90,82 180,96 T320,90 L320,140 L0,140 Z" fill="#0f172a"/><path d="M0,114 Q120,98 320,118 L320,140 L0,140 Z" fill="#d97706"/></svg>'
    },
    {
      id: 'BOARDWALK', name: 'BOARDWALK', rarity: 'RARE', price: 0, passLabel: 'LIGHT PASS T15 FREE',
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#311042"/><circle cx="235" cy="52" r="22" fill="#fde68a"/><rect y="84" width="320" height="56" fill="#0f172a"/><line x1="0" y1="90" x2="320" y2="90" stroke="#e879f9" stroke-width="3"/><g stroke="#f472b6" stroke-width="2"><line x1="60" y1="70" x2="60" y2="140"/><line x1="140" y1="70" x2="140" y2="140"/><line x1="220" y1="70" x2="220" y2="140"/></g></svg>'
    },
    {
      id: 'TRAILHEAD', name: 'TRAILHEAD', rarity: 'EPIC', price: 0, passLabel: 'LIGHT PASS T03 GOLD',
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#0f2942"/><circle cx="70" cy="42" r="18" fill="#fde047"/><polygon points="0,140 110,44 215,140" fill="#15803d"/><polygon points="105,140 225,38 320,140" fill="#166534"/><rect x="260" y="76" width="6" height="44" fill="#d97706"/></svg>'
    },
    {
      id: 'SWITCHBACK', name: 'SWITCHBACK', rarity: 'EPIC', price: 0, passLabel: 'LIGHT PASS T08 GOLD',
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#7c2d12"/><circle cx="78" cy="46" r="18" fill="#fef08a"/><polygon points="0,140 130,52 240,140" fill="#9a3412"/><polygon points="120,140 245,42 320,140" fill="#451a03"/><path d="M180,140 Q240,115 210,96 T250,62" fill="none" stroke="#fde68a" stroke-width="5"/></svg>'
    },
    {
      id: 'CONTOUR', name: 'CONTOUR', rarity: 'LEGENDARY', price: 0, passLabel: 'LIGHT PASS T14 GOLD',
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#082f49"/><g fill="none" stroke="#fde047" stroke-width="1.6" opacity="0.72"><ellipse cx="160" cy="70" rx="120" ry="50"/><ellipse cx="160" cy="70" rx="90" ry="36"/><ellipse cx="160" cy="70" rx="60" ry="22"/><ellipse cx="160" cy="70" rx="30" ry="10"/></g></svg>'
    },
    {
      id: 'HORIZON', name: 'HORIZON', rarity: 'MYTHIC', price: 0, passLabel: 'LIGHT PASS T18 GOLD',
      art: '<svg viewBox="0 0 320 140" width="100%" height="100%" preserveAspectRatio="none"><rect width="320" height="140" fill="#09152e"/><circle cx="160" cy="78" r="38" fill="#f97316"/><rect y="78" width="320" height="62" fill="#040d1f"/><g stroke="#38bdf8" stroke-width="2" opacity="0.75"><line x1="0" y1="90" x2="320" y2="90"/><line x1="0" y1="106" x2="320" y2="106"/><line x1="0" y1="124" x2="320" y2="124"/></g></svg>'
    }
  ];

  const TAG_EFFECTS_LIST = [
    { id: 'NONE', name: 'NONE', rarity: 'COMMON', price: 0, barCol: '#f97316', fxOverlay: '' },
    {
      id: 'SHOCKWAVE', name: 'SHOCKWAVE', rarity: 'RARE', price: 300, storeVisible: true, barCol: '#38bdf8',
      fxOverlay: '<div style="position:absolute;right:18px;top:14px;bottom:14px;width:44px;border-right:4px solid #38bdf8;border-radius:50%;box-shadow:6px 0 16px #38bdf8;animation:lwWave 1.2s infinite;pointer-events:none;"></div>'
    },
    {
      id: 'SCANLINE', name: 'SCANLINE', rarity: 'RARE', price: 350, storeVisible: true, barCol: '#14b8a6',
      fxOverlay: '<div style="position:absolute;top:8px;bottom:8px;left:45%;width:3px;background:#2dd4bf;box-shadow:0 0 14px #2dd4bf;animation:lwScan 1.7s linear infinite;pointer-events:none;"></div>'
    },
    {
      id: 'SOLAR_FLARE', name: 'SOLAR FLARE', rarity: 'EPIC', price: 400, barCol: '#fb923c',
      fxOverlay: '<div style="position:absolute;inset:0;box-shadow:inset 0 0 32px rgba(249,115,22,0.72);animation:lwWave 1.2s infinite;pointer-events:none;"></div>'
    },
    {
      id: 'GOLDEN_AURA', name: 'GOLDEN AURA', rarity: 'LEGENDARY', price: 500, barCol: '#facc15',
      fxOverlay: '<div style="position:absolute;inset:0;border:2px solid #fde047;box-shadow:inset 0 0 28px rgba(250,204,21,0.58);animation:lwWave 1.3s infinite;pointer-events:none;"></div>'
    },
    {
      id: 'STATIC_BURST', name: 'STATIC BURST', rarity: 'MYTHIC', price: 600, storeVisible: true, barCol: '#f97316',
      fxOverlay: '<div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(226,232,240,0.16) 0px,rgba(226,232,240,0.16) 1px,transparent 1px,transparent 4px);animation:lwFlick 0.65s infinite;pointer-events:none;"></div><div style="position:absolute;top:38%;left:26%;right:14px;height:2px;background:#ffffff;box-shadow:0 0 10px #fff;pointer-events:none;"></div>'
    },
    {
      id: 'ANIME_SLASH', name: 'ANIME SLASH', rarity: 'MYTHIC', price: 650, barCol: '#f43f5e',
      fxOverlay: '<div style="position:absolute;top:24%;left:15%;width:78%;height:3px;background:#fb7185;transform:rotate(-16deg);box-shadow:0 0 14px #f43f5e;animation:lwFlick 0.85s infinite;pointer-events:none;"></div>'
    },
    {
      id: 'VOID_VORTEX', name: 'VOID VORTEX', rarity: 'MYTHIC', price: 700, barCol: '#a855f7',
      fxOverlay: '<div style="position:absolute;inset:0;box-shadow:inset 0 0 36px rgba(168,85,247,0.8);animation:lwWave 1.05s infinite;pointer-events:none;"></div>'
    }
  ];

  function injectCSS() {
    if (document.getElementById('lw-ranks-v2-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-ranks-v2-css';
    s.textContent = [
      '#lw-ranks-v2 { position:absolute; inset:0; z-index:38; display:flex; flex-direction:column; padding:12px 22px 14px; overflow:hidden; background:linear-gradient(135deg,#041028 0%,#0b2550 55%,#051226 100%); }',
      '.lwr2-top { display:flex; justify-content:space-between; align-items:center; flex-shrink:0; margin-bottom:8px; position:relative; z-index:2; }',
      '.lwr2-tabs { display:flex; gap:26px; border-bottom:1px solid rgba(148,163,184,0.22); margin-bottom:12px; flex-shrink:0; position:relative; z-index:2; }',
      '.lwr2-tab { background:none; border:none; color:#94a3b8; font-family:var(--lw-font-hud); font-size:12px; font-weight:800; letter-spacing:1px; padding:6px 2px 9px; cursor:pointer; position:relative; }',
      '.lwr2-tab.active { color:#ffffff; }',
      '.lwr2-tab.active::after { content:""; position:absolute; left:0; right:0; bottom:-1px; height:3px; background:#38bdf8; box-shadow:0 0 8px #38bdf8; }',
      '.lwr2-ladder { flex:1; background:rgba(12,28,56,0.84); border:1px solid rgba(148,163,184,0.24); display:flex; align-items:center; padding:12px 26px; clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%); }',
      '.lwr2-node { flex:0 0 185px; display:flex; flex-direction:column; align-items:center; position:relative; padding-top:14px; }',
      '.lwr2-node-bar { position:absolute; top:0; width:108px; height:3px; background:#f97316; }',
      '.lwr2-hex-outer { width:64px; height:70px; display:flex; align-items:center; justify-content:center; clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%); margin:10px 0 12px; }',
      '.lwr2-hex-inner { width:54px; height:60px; background:#091a36; display:flex; align-items:center; justify-content:center; clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%); }',
      '.lwr2-link { flex:0 0 42px; height:2px; background:rgba(148,163,184,0.35); margin-top:-26px; }',
      '.lwr2-split { flex:1; display:grid; grid-template-columns:1.25fr 1fr; gap:18px; min-height:0; position:relative; z-index:2; }',
      '.lwr2-prev-box { flex:1; background:rgba(12,28,56,0.88); border:1px solid rgba(148,163,184,0.24); padding:14px; display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden; clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%); }',
      '.lwr2-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; padding-right:4px; }',
      '.lwr2-tile { background:rgba(14,34,66,0.92); border:1.5px solid rgba(148,163,184,0.24); padding:6px; cursor:pointer; display:flex; flex-direction:column; gap:5px; }',
      '.lwr2-tile.sel { border-color:#38bdf8; box-shadow:0 0 12px rgba(56,189,248,0.32); }',
      '.lwr2-tile.eq { border-color:#00e676; }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function attachElastic(el, axis) {
    if (!el) return;
    let startP = 0;
    let pull = 0;
    let active = false;

    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startP = axis === 'x' ? e.touches[0].clientX : e.touches[0].clientY;
      pull = 0;
      active = false;
      el.style.transition = 'none';
    }, { passive: true });

    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const cur = axis === 'x' ? e.touches[0].clientX : e.touches[0].clientY;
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

    function snap() {
      if (!active && pull === 0) return;
      el.style.transition = 'transform 0.42s cubic-bezier(0.22,1.35,0.36,1)';
      el.style.transform = 'translate3d(0,0,0)';
      pull = 0;
      active = false;
    }
    el.addEventListener('touchend', snap, { passive: true });
    el.addEventListener('touchcancel', snap, { passive: true });
  }

  function chevronSVG(col, size) {
    const s = size || 24;
    const c = col || '#f97316';
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 11 12 6 18 11"/><polyline points="6 16 12 11 18 16"/><polyline points="6 21 12 16 18 21"/></svg>';
  }

  // Exact Rank Ladder Hexagon + 3-Chevron Badge (reused dynamically inside Lobby top-left rank button!)
  function getRankBadgeHTML(col, opts) {
    const o = opts || {};
    const c = col || '#f97316';
    const w = o.width || 32;
    const h = o.height || 36;
    const iw = Math.max(12, w - 6);
    const ih = Math.max(14, h - 6);
    const iconSize = o.iconSize || Math.round(Math.min(w, h) * 0.50);
    return (
      '<span style="width:' + w + 'px;height:' + h + 'px;display:inline-flex;align-items:center;justify-content:center;background:' + c + ';clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%);flex-shrink:0;">' +
      '<span style="width:' + iw + 'px;height:' + ih + 'px;background:#091a36;display:inline-flex;align-items:center;justify-content:center;clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%);">' +
      chevronSVG(c, iconSize) +
      '</span></span>'
    );
  }

  function buildBodyHTML() {
    const st = getState();
    const rInfo = window.LW.getRankInfo();
    const ladder = rInfo.ladder;

    if (activeTab === 'RANK LADDER') {
      let curIdx = 0;
      for (let i = 0; i < ladder.length; i++) {
        if (st.wins >= ladder[i].wins) curIdx = i;
      }
      const nodes = ladder.map(function (r, idx) {
        const isYou = idx === curIdx;
        const isNext = idx === curIdx + 1;
        const topLbl = isYou ? '<span style="color:#f97316;font-weight:900;font-size:12px;">YOU</span>' : (isNext ? '<span style="color:#38bdf8;font-weight:900;font-size:12px;">NEXT</span>' : '<span style="opacity:0;font-size:12px;">-</span>');
        const subLbl = isYou ? 'START' : (isNext ? (st.wins + ' / ' + r.wins + ' ' + t('wins')) : (r.wins + ' ' + t('wins')));
        const rew = r.reward > 0
          ? '<div style="margin-top:10px;display:flex;align-items:center;gap:6px;font-size:14px;font-weight:900;color:#fef08a;">' + getCoinBadge('sm') + '<span>+' + r.reward + '</span></div>'
          : '<div style="height:24px;"></div>';

        const nodeHTML =
          '<div class="lwr2-node">' +
          (isYou ? '<div class="lwr2-node-bar"></div>' : '') +
          topLbl +
          '<div class="lwr2-hex-outer" style="background:' + r.color + ';"><div class="lwr2-hex-inner">' + chevronSVG(r.color, 24) + '</div></div>' +
          '<div class="font-hud" style="font-size:15px;font-weight:900;">' + r.name + '</div>' +
          '<div style="font-size:12px;font-weight:800;color:' + (isNext ? '#38bdf8' : '#94a3b8') + ';">' + subLbl + '</div>' +
          rew + '</div>';

        return idx < ladder.length - 1 ? (nodeHTML + '<div class="lwr2-link"></div>') : nodeHTML;
      }).join('');

      return '<div class="lwr2-ladder lw-scroll-x" id="lwr2-hs">' + nodes + '</div>';
    }

    if (activeTab === 'TAG CARDS') {
      const card = TAG_CARDS_LIST.find(function (c) { return c.id === previewCard; }) || TAG_CARDS_LIST[0];
      const isUnl = st.unlockedCards.indexOf(card.id) !== -1;
      const isApp = st.equippedCard === card.id;
      const rc = RARITY_COLORS[card.rarity] || '#64748b';

      let actBtn = '';
      if (isApp) {
        actBtn = '<button class="lw-btn-dark" style="width:100%;opacity:0.65;cursor:default;" disabled>' + esc(t('applied')) + '</button>';
      } else if (isUnl) {
        actBtn = '<button class="lw-btn-green" id="lwr2-act-btn" style="width:100%;">' + esc(t('equip')) + '</button>';
      } else if (card.passLabel) {
        actBtn = '<button class="lw-btn-dark" id="lwr2-act-btn" style="width:100%;color:#facc15;border-color:rgba(250,204,21,0.4);">🔒 ' + esc(card.passLabel) + '</button>';
      } else {
        const canBuy = st.coins >= card.price;
        actBtn = '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwr2-act-btn" style="width:100%;display:flex;align-items:center;justify-content:center;gap:8px;">' + getCoinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + card.price + '</span></button>';
      }

      const tiles = TAG_CARDS_LIST.map(function (c) {
        const u = st.unlockedCards.indexOf(c.id) !== -1;
        const eq = st.equippedCard === c.id;
        const sel = previewCard === c.id;
        const cCol = RARITY_COLORS[c.rarity] || '#64748b';
        const rTag = eq
          ? '<span style="color:#00e676;font-weight:900;font-size:12px;">✓</span>'
          : (u ? '<span style="color:#38bdf8;font-size:10px;font-weight:800;">' + esc(t('owned')) + '</span>'
            : (c.passLabel ? '<span style="font-size:10px;color:#facc15;font-weight:800;">🔒 PASS</span>'
              : '<span style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:900;color:#fef08a;">' + c.price + ' ' + getCoinBadge('sm') + '</span>'));

        return (
          '<div class="lwr2-tile ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-card="' + c.id + '">' +
          '<div style="height:48px;width:100%;overflow:hidden;border:1px solid rgba(255,255,255,0.12);">' + c.art + '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;border-left:3px solid ' + cCol + ';padding-left:6px;gap:4px;">' +
          '<span style="font-size:11px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(c.name) + '</span>' +
          rTag + '</div></div>'
        );
      }).join('');

      return (
        '<div class="lwr2-split">' +
        '<div style="display:flex;flex-direction:column;justify-content:space-between;min-height:0;">' +
        '<div class="lwr2-prev-box">' +
        '<div style="position:relative;width:100%;height:100%;overflow:hidden;border:1px solid rgba(255,255,255,0.2);">' +
        card.art +
        '<div style="position:absolute;bottom:10px;left:0;right:0;text-align:center;font-family:var(--lw-font-hud);font-size:16px;font-weight:900;text-shadow:0 2px 8px #000;">' + esc(st.name.toUpperCase()) + '</div>' +
        '</div></div>' +
        '<div style="margin-top:8px;">' +
        '<div class="font-hud" style="font-size:18px;font-weight:900;">' + esc(card.name) + '</div>' +
        '<span style="display:inline-block;background:' + rc + ';color:#fff;font-size:10px;font-weight:900;padding:2px 9px;letter-spacing:1px;margin-top:3px;">' + esc(card.rarity) + '</span>' +
        '</div></div>' +
        '<div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;min-height:0;">' +
        '<div class="lw-scroll-y" id="lwr2-vs" style="flex:1;"><div class="lwr2-grid">' + tiles + '</div></div>' +
        actBtn + '</div></div>'
      );
    }

    const ef = TAG_EFFECTS_LIST.find(function (e) { return e.id === previewEffect; }) || TAG_EFFECTS_LIST[0];
    const efUnl = st.unlockedEffects.indexOf(ef.id) !== -1;
    const efApp = st.equippedEffect === ef.id;
    const efCol = RARITY_COLORS[ef.rarity] || '#64748b';
    const gunSVG = getEquippedGunHTML();

    let efBtn = '';
    if (efApp) {
      efBtn = '<button class="lw-btn-dark" style="width:100%;opacity:0.65;cursor:default;" disabled>' + esc(t('applied')) + '</button>';
    } else if (efUnl) {
      efBtn = '<button class="lw-btn-green" id="lwr2-act-btn" style="width:100%;">' + esc(t('equip')) + '</button>';
    } else {
      const canBuyEf = st.coins >= ef.price;
      efBtn = '<button class="' + (canBuyEf ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwr2-act-btn" style="width:100%;display:flex;align-items:center;justify-content:center;gap:8px;">' + getCoinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + ef.price + '</span></button>';
    }

    const efTiles = TAG_EFFECTS_LIST.map(function (item) {
      const u = st.unlockedEffects.indexOf(item.id) !== -1;
      const eq = st.equippedEffect === item.id;
      const sel = previewEffect === item.id;
      const rc = RARITY_COLORS[item.rarity] || '#64748b';
      const rightTag = eq
        ? '<span style="color:#00e676;font-weight:900;font-size:12px;">✓</span>'
        : (u ? '<span style="color:#38bdf8;font-size:10px;font-weight:800;">' + esc(t('owned')) + '</span>'
          : '<span style="display:flex;align-items:center;gap:4px;font-size:11px;font-weight:900;color:#fef08a;">' + item.price + ' ' + getCoinBadge('sm') + '</span>');

      return (
        '<div class="lwr2-tile ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-fx="' + item.id + '">' +
        '<div style="height:48px;width:100%;background:#0a1d3a;position:relative;overflow:hidden;display:flex;align-items:center;padding-left:6px;">' +
        '<div style="position:absolute;top:5px;left:6px;right:6px;height:2px;background:' + item.barCol + ';"></div>' +
        '<div style="width:68px;">' + gunSVG + '</div>' +
        item.fxOverlay + '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;border-left:3px solid ' + rc + ';padding-left:6px;gap:4px;">' +
        '<span style="font-size:11px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(item.name) + '</span>' +
        rightTag + '</div></div>'
      );
    }).join('');

    return (
      '<div class="lwr2-split">' +
      '<div style="display:flex;flex-direction:column;justify-content:space-between;min-height:0;">' +
      '<div class="lwr2-prev-box">' +
      '<div style="position:absolute;top:14px;left:18px;right:18px;height:4px;background:' + ef.barCol + ';"></div>' +
      '<div style="display:flex;align-items:center;gap:14px;width:100%;position:relative;z-index:2;padding:0 12px;">' +
      '<div style="width:52%;max-width:210px;">' + gunSVG + '</div>' +
      '<div style="flex:1;"><div style="font-size:11px;font-weight:800;color:#94a3b8;letter-spacing:1.2px;">' + esc(t('tagged_by')) + '</div>' +
      '<div class="font-hud" style="font-size:19px;font-weight:900;margin-top:3px;word-break:break-word;">' + esc(st.name.toUpperCase()) + '</div></div>' +
      '</div>' + ef.fxOverlay + '</div>' +
      '<div style="margin-top:8px;">' +
      '<div class="font-hud" style="font-size:18px;font-weight:900;">' + esc(ef.name) + '</div>' +
      '<span style="display:inline-block;background:' + efCol + ';color:#fff;font-size:10px;font-weight:900;padding:2px 9px;letter-spacing:1px;margin-top:3px;">' + esc(ef.rarity) + '</span>' +
      '</div></div>' +
      '<div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;min-height:0;">' +
      '<div class="lw-scroll-y" id="lwr2-vs" style="flex:1;"><div class="lwr2-grid">' + efTiles + '</div></div>' +
      efBtn + '</div></div>'
    );
  }

  function render(preserveScroll) {
    injectCSS();
    const shell = document.getElementById('app-shell') || document.body;
    let root = document.getElementById('lw-ranks-v2');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-ranks-v2';
      shell.appendChild(root);
    }

    const prevVS = preserveScroll ? document.getElementById('lwr2-vs') : null;
    const prevHS = preserveScroll ? document.getElementById('lwr2-hs') : null;
    const savedScrollY = prevVS ? prevVS.scrollTop : 0;
    const savedScrollX = prevHS ? prevHS.scrollLeft : 0;

    const st = getState();
    const tabs = [
      { id: 'RANK LADDER', lbl: t('rank_ladder') },
      { id: 'TAG CARDS', lbl: t('tag_cards') },
      { id: 'TAG EFFECTS', lbl: t('tag_effects') }
    ];

    root.innerHTML =
      '<div class="lw-city-bg" style="opacity:0.45;"></div>' +
      '<div class="lwr2-top">' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<button class="lw-back-btn" id="lwr2-back">&lt;</button>' +
      '<div class="font-hud" style="font-size:21px;font-weight:900;">RANKS</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      '<div class="lw-coin-pill" id="lwr2-coin-pill">' + getCoinBadge('') + '<span class="lw-coin-val">' + st.coins + '</span><span class="lw-coin-plus">+</span></div>' +
      '<div class="font-hud" style="font-size:13px;font-weight:800;color:#e2e8f0;">' + st.wins + ' ' + esc(t('wins')) + '</div>' +
      '</div></div>' +
      '<div class="lwr2-tabs">' +
      tabs.map(function (tb) {
        return '<button class="lwr2-tab ' + (activeTab === tb.id ? 'active' : '') + '" data-rtab="' + tb.id + '">' + esc(tb.lbl) + '</button>';
      }).join('') + '</div>' +
      '<div style="flex:1;display:flex;flex-direction:column;min-height:0;position:relative;z-index:2;">' + buildBodyHTML() + '</div>';

    document.getElementById('lwr2-back').onclick = close;
    document.getElementById('lwr2-coin-pill').onclick = function () {
      sfxUI('tab');
      if (window.LW && window.LW.wheel) {
        window.LW.wheel.open(function () {
          if (document.getElementById('lw-ranks-v2')) render(true);
        });
      }
    };

    const tabBtns = root.querySelectorAll('.lwr2-tab');
    for (let i = 0; i < tabBtns.length; i++) {
      tabBtns[i].onclick = function () {
        sfxUI('tab');
        activeTab = this.getAttribute('data-rtab');
        previewCard = st.equippedCard;
        previewEffect = st.equippedEffect;
        render(false);
      };
    }

    const cardEls = root.querySelectorAll('[data-card]');
    for (let i = 0; i < cardEls.length; i++) {
      cardEls[i].onclick = function () {
        sfxUI('tip');
        previewCard = this.getAttribute('data-card');
        render(true);
      };
    }

    const fxEls = root.querySelectorAll('[data-fx]');
    for (let i = 0; i < fxEls.length; i++) {
      fxEls[i].onclick = function () {
        sfxUI('tip');
        previewEffect = this.getAttribute('data-fx');
        render(true);
      };
    }

    const actBtn = document.getElementById('lwr2-act-btn');
    if (actBtn) {
      actBtn.onclick = function () {
        if (activeTab === 'TAG CARDS') {
          const item = TAG_CARDS_LIST.find(function (c) { return c.id === previewCard; });
          if (!item) return;
          if (st.unlockedCards.indexOf(item.id) !== -1) {
            sfxUI('claim');
            st.equippedCard = item.id;
            window.LW.save();
            render(true);
          } else if (item.passLabel) {
            sfxUI('locked');
            window.LW.ui.showAlert('Unlock this frame from ' + item.passLabel + '!', 'LIGHT PASS');
          } else if (window.LW.spendCoins(item.price)) {
            sfxUI('buy');
            st.unlockedCards.push(item.id);
            st.equippedCard = item.id;
            window.LW.save();
            render(true);
          } else {
            sfxUI('locked');
            window.LW.ui.showAlert(t('not_enough_c') + ' (' + item.price + ' C)');
          }
        } else if (activeTab === 'TAG EFFECTS') {
          const item = TAG_EFFECTS_LIST.find(function (e) { return e.id === previewEffect; });
          if (!item) return;
          if (st.unlockedEffects.indexOf(item.id) !== -1) {
            sfxUI('claim');
            st.equippedEffect = item.id;
            window.LW.save();
            render(true);
          } else if (window.LW.spendCoins(item.price)) {
            sfxUI('buy');
            st.unlockedEffects.push(item.id);
            st.equippedEffect = item.id;
            window.LW.save();
            render(true);
          } else {
            sfxUI('locked');
            window.LW.ui.showAlert(t('not_enough_c') + ' (' + item.price + ' C)');
          }
        }
      };
    }

    const hsEl = document.getElementById('lwr2-hs');
    const vsEl = document.getElementById('lwr2-vs');
    if (preserveScroll) {
      if (vsEl && savedScrollY > 0) vsEl.scrollTop = savedScrollY;
      if (hsEl && savedScrollX > 0) hsEl.scrollLeft = savedScrollX;
    }

    attachElastic(hsEl, 'x');
    attachElastic(vsEl, 'y');
  }

  function onCoinsChanged() {
    if (document.getElementById('lw-ranks-v2')) {
      render(true);
    }
  }

  function open(cb) {
    sfxUI('tab');
    onCloseCallback = typeof cb === 'function' ? cb : null;
    const st = getState();
    previewCard = st.equippedCard;
    previewEffect = st.equippedEffect;
    window.removeEventListener('lw:coins-updated', onCoinsChanged);
    window.addEventListener('lw:coins-updated', onCoinsChanged);
    render(false);
  }

  function close() {
    sfxUI('back');
    window.removeEventListener('lw:coins-updated', onCoinsChanged);
    const el = document.getElementById('lw-ranks-v2');
    if (el) el.remove();
    if (onCloseCallback) {
      const fn = onCloseCallback;
      onCloseCallback = null;
      fn();
    }
  }

  // Reusable "TAGGED BY" Battle Banner HTML for Multiplayer (isolates enemy gun from local player's skin/charm)
  function getTagBannerHTML(playerName, cardId, effectId, weaponId, opts) {
    const o = opts || {};
    const card = TAG_CARDS_LIST.find(function (c) { return c.id === cardId; }) || TAG_CARDS_LIST[0];
    const ef = TAG_EFFECTS_LIST.find(function (e) { return e.id === effectId; }) || TAG_EFFECTS_LIST[0];
    const gun = window.LW && window.LW.weapons
      ? window.LW.weapons.getWeaponSVG(weaponId || 'spark9', {
          finish: o.finish || 'FACTORY',
          charm: o.charm !== undefined ? o.charm : null
        })
      : '';
    return (
      '<div style="position:relative;width:300px;max-width:90%;height:112px;border:1.5px solid ' + ef.barCol + ';overflow:hidden;border-radius:2px;box-shadow:0 12px 30px rgba(0,0,0,0.75);">' +
      '<div style="position:absolute;inset:0;opacity:0.9;">' + card.art + '</div>' +
      '<div style="position:relative;z-index:2;display:flex;align-items:center;gap:10px;height:100%;padding:0 12px;background:rgba(4,12,28,0.45);">' +
      '<div style="width:118px;">' + gun + '</div>' +
      '<div><div style="font-size:10px;color:#cbd5e1;font-weight:800;letter-spacing:1px;">' + esc(t('tagged_by')) + '</div>' +
      '<div class="font-hud" style="font-size:16px;font-weight:900;color:#fff;text-shadow:0 2px 6px #000;">' + esc(String(playerName || 'ENEMY').toUpperCase()) + '</div></div>' +
      '</div>' + ef.fxOverlay + '</div>'
    );
  }

  window.LW = window.LW || {};
  window.LW.ranks = {
    TAG_CARDS_LIST: TAG_CARDS_LIST,
    TAG_EFFECTS_LIST: TAG_EFFECTS_LIST,
    chevronSVG: chevronSVG,
    getRankBadgeHTML: getRankBadgeHTML,
    open: open,
    close: close,
    getTagBannerHTML: getTagBannerHTML
  };
})();