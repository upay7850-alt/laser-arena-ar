/* onboarding_v2.js - Laser Arena AR v4.0.0 (Live Supabase Google OAuth Splash Sync, Async Google Sign-In, Logout Landing Screen & Camera-Only Permission Flow) */
(function () {
  function t(key, vars) {
    if (window.LW && window.LW.i18n && typeof window.LW.i18n.t === 'function') {
      return window.LW.i18n.t(key, vars);
    }
    return key;
  }

  function sfxUI(kind) {
    if (window.LW && window.LW.sfx && typeof window.LW.sfx.playUI === 'function') {
      window.LW.sfx.playUI(kind);
    }
  }

  function getLangs() {
    if (window.LW && window.LW.i18n && Array.isArray(window.LW.i18n.LANGUAGES)) {
      return window.LW.i18n.LANGUAGES;
    }
    return [{ code: 'hi', label: 'हिंदी', sub: 'HINDI', dir: 'ltr' }, { code: 'en', label: 'English', sub: 'ENGLISH', dir: 'ltr' }];
  }

  function getCurLang() {
    if (window.LW && window.LW.i18n) return window.LW.i18n.getLang();
    try { return localStorage.getItem('lwar2_lang') || 'hi'; } catch (e) { return 'hi'; }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function forceLandscapeLock() {
    if (window.LW && window.LW._inPermissionPrompt) return;
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      }
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(function () {});
      }
    } catch (err) {}
  }

  const ICONS = {
    pin: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.8L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    hand: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8a6 6 0 0 0 6 6h2a6 6 0 0 0 6-6v-3a2 2 0 0 0-2-2z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    cam: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    user: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.8-4 14.2-4 16 0"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    target: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="2" fill="#38bdf8"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
  };

  function getShakaHandSVG() {
    return (
      '<svg viewBox="0 0 360 320" style="width:108%;max-width:390px;height:auto;filter:drop-shadow(0 16px 24px rgba(0,0,0,0.48));transform:translateX(-8px);">' +
      '<defs>' +
      '<linearGradient id="lwGloveBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#52525b"/><stop offset="48%" stop-color="#27272a"/><stop offset="100%" stop-color="#09090b"/></linearGradient>' +
      '<linearGradient id="lwArmorPlate" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#d6c29e"/><stop offset="50%" stop-color="#9e8765"/><stop offset="100%" stop-color="#574834"/></linearGradient>' +
      '<linearGradient id="lwCuff" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e2e8f0"/><stop offset="55%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#475569"/></linearGradient>' +
      '</defs>' +
      '<polygon points="-10,235 92,166 138,248 28,325" fill="url(#lwCuff)" stroke="#1e293b" stroke-width="3"/>' +
      '<polygon points="10,256 64,218 82,248 28,286" fill="url(#lwArmorPlate)" stroke="#334155" stroke-width="2"/>' +
      '<line x1="78" y1="176" x2="124" y2="256" stroke="#0f172a" stroke-width="5"/>' +
      '<path d="M90,168 L142,118 C154,106 164,84 166,64 C168,42 178,28 190,32 C202,36 202,58 194,84 C190,98 192,112 204,116 L246,102 C264,96 276,108 272,126 L268,148 L322,158 C340,162 346,174 342,184 C338,196 322,200 296,198 L244,196 L220,218 C196,238 158,246 132,244 Z" fill="url(#lwGloveBody)" stroke="#09090b" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M214,114 C236,110 250,122 246,142 C242,156 226,162 208,158" fill="#18181b" stroke="#3f3f46" stroke-width="2.5"/>' +
      '<path d="M222,140 C248,136 262,148 258,166 C254,180 236,184 214,180" fill="#18181b" stroke="#3f3f46" stroke-width="2.5"/>' +
      '<path d="M216,164 C242,162 256,174 252,190 C248,200 230,204 208,198" fill="#18181b" stroke="#3f3f46" stroke-width="2.5"/>' +
      '<polygon points="156,166 196,138 228,152 214,194 176,204" fill="url(#lwArmorPlate)" stroke="#27272a" stroke-width="2.5"/>' +
      '<polygon points="164,168 194,148 218,158 208,186 178,194" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>' +
      '</svg>'
    );
  }

  function getDroneSVG(size) {
    const w = size || 280;
    return (
      '<svg viewBox="0 0 280 175" width="' + w + '" style="max-width:100%;height:auto;filter:drop-shadow(0 16px 26px rgba(0,0,0,0.65));">' +
      '<defs>' +
      '<linearGradient id="lwDrMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#94a3b8"/><stop offset="45%" stop-color="#475569"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>' +
      '<radialGradient id="lwDrEye" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff"/><stop offset="35%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></radialGradient>' +
      '</defs>' +
      '<polygon points="75,78 140,88 140,98 70,90" fill="#334155"/>' +
      '<polygon points="205,78 140,88 140,98 210,90" fill="#334155"/>' +
      '<polygon points="105,58 140,78 134,88 98,66" fill="#1e293b"/>' +
      '<polygon points="175,58 140,78 146,88 182,66" fill="#1e293b"/>' +
      '<ellipse cx="92" cy="54" rx="40" ry="15" fill="rgba(15,23,42,0.55)" stroke="#334155" stroke-width="5"/>' +
      '<ellipse cx="92" cy="54" rx="34" ry="11" fill="none" stroke="#2dd4bf" stroke-width="2" opacity="0.85"/>' +
      '<ellipse cx="188" cy="54" rx="40" ry="15" fill="rgba(15,23,42,0.55)" stroke="#334155" stroke-width="5"/>' +
      '<ellipse cx="188" cy="54" rx="34" ry="11" fill="none" stroke="#2dd4bf" stroke-width="2" opacity="0.85"/>' +
      '<ellipse cx="140" cy="88" rx="52" ry="30" fill="url(#lwDrMetal)" stroke="#1e293b" stroke-width="2.5"/>' +
      '<circle cx="140" cy="96" r="22" fill="#0f172a" stroke="#64748b" stroke-width="3"/>' +
      '<circle cx="140" cy="96" r="15" fill="none" stroke="#2dd4bf" stroke-width="4"/>' +
      '<circle cx="140" cy="96" r="8" fill="url(#lwDrEye)"/>' +
      '<ellipse cx="52" cy="82" rx="42" ry="16" fill="rgba(15,23,42,0.62)" stroke="#334155" stroke-width="6"/>' +
      '<ellipse cx="52" cy="82" rx="35" ry="11" fill="none" stroke="#5eead4" stroke-width="2.5"/>' +
      '<ellipse cx="228" cy="82" rx="42" ry="16" fill="rgba(15,23,42,0.62)" stroke="#334155" stroke-width="6"/>' +
      '<ellipse cx="228" cy="82" rx="35" ry="11" fill="none" stroke="#5eead4" stroke-width="2.5"/>' +
      '</svg>'
    );
  }

  function showAlert(msg, title) {
    const old = document.getElementById('lw-ui-alert');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-ui-alert';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '99999';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:440px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:15px;font-weight:900;">' + esc(title || t('notice')) + '</span>' +
      '<button class="lw-btn-danger" id="lw-al-x" style="padding:3px 10px;font-size:13px;">✕</button>' +
      '</div>' +
      '<div style="font-size:16px;font-weight:700;line-height:1.45;color:#f1f5f9;margin-bottom:18px;">' + esc(msg) + '</div>' +
      '<div style="display:flex;justify-content:flex-end;">' +
      '<button class="lw-btn-green" id="lw-al-ok" style="padding:8px 24px;">' + esc(t('ok')) + '</button>' +
      '</div></div>';
    document.body.appendChild(wrap);

    function close() {
      sfxUI('close');
      wrap.remove();
      forceLandscapeLock();
    }
    document.getElementById('lw-al-x').onclick = close;
    document.getElementById('lw-al-ok').onclick = close;
  }

  function showViewer(url, title) {
    if (!url) return;
    const old = document.getElementById('lw-ui-viewer');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-ui-viewer';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(4,13,31,0.97);display:flex;flex-direction:column;padding:12px 18px;';
    wrap.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:15px;font-weight:900;">' + esc(title || 'PRIVACY POLICY') + '</span>' +
      '<button class="lw-btn-danger" id="lw-vw-x" style="padding:5px 14px;">' + esc(t('close')) + ' ✕</button>' +
      '</div>' +
      '<iframe src="' + esc(url) + '" style="flex:1;width:100%;border:1px solid #38bdf8;background:#041028;"></iframe>';
    document.body.appendChild(wrap);
    document.getElementById('lw-vw-x').onclick = function () {
      sfxUI('close');
      wrap.remove();
      forceLandscapeLock();
    };
  }

  function showSafeDetailModal(idx) {
    sfxUI('card');
    const old = document.getElementById('lw-safe-detail');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-safe-detail';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '100005';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:580px;min-height:240px;display:flex;flex-direction:column;justify-content:space-between;">' +
      '<div>' +
      '<div style="font-size:22px;font-weight:900;color:#ffffff;margin-bottom:12px;letter-spacing:0.4px;">' + esc(t('safe_' + idx)) + '</div>' +
      '<div style="font-size:16px;font-weight:600;line-height:1.55;color:#e2e8f0;">' + esc(t('safe_' + idx + '_desc')) + '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:24px;">' +
      '<button class="lw-btn-dark" id="lw-sd-close" style="min-width:130px;padding:10px 22px;">' + esc(t('close')) + '</button>' +
      '</div></div>';
    document.body.appendChild(wrap);

    function close() {
      sfxUI('close');
      wrap.remove();
      forceLandscapeLock();
    }
    document.getElementById('lw-sd-close').onclick = close;
    wrap.onclick = function (e) { if (e.target === wrap) close(); };
  }

  function openLanguagePicker(onSelect) {
    const old = document.getElementById('lw-lang-modal');
    if (old) old.remove();
    const cur = getCurLang();
    const langs = getLangs();

    const cards = langs.map(function (l) {
      const sel = l.code === cur;
      return (
        '<div class="lw-lang-card ' + (sel ? 'selected' : '') + '" data-lcode="' + esc(l.code) + '">' +
        '<div class="lw-lang-native">' + esc(l.label) + '</div>' +
        '<div class="lw-lang-sub">' + esc(l.sub || l.code.toUpperCase()) + '</div>' +
        '</div>'
      );
    }).join('');

    const wrap = document.createElement('div');
    wrap.id = 'lw-lang-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '100008';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:720px;width:95%;max-height:88dvh;display:flex;flex-direction:column;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="font-size:18px;font-weight:900;color:#ffffff;">' + esc(t('lang_title')) + ' (' + langs.length + ')</span>' +
      '<button class="lw-btn-danger" id="lw-lm-x" style="padding:4px 12px;">✕</button>' +
      '</div>' +
      '<div class="lw-lang-grid" style="max-height:62dvh;">' + cards + '</div>' +
      '</div>';
    document.body.appendChild(wrap);

    document.getElementById('lw-lm-x').onclick = function () { sfxUI('close'); wrap.remove(); forceLandscapeLock(); };
    const items = wrap.querySelectorAll('.lw-lang-card');
    for (let i = 0; i < items.length; i++) {
      items[i].onclick = function () {
        const code = this.getAttribute('data-lcode');
        sfxUI('tip');
        if (window.LW && window.LW.i18n) window.LW.i18n.setLanguage(code);
        wrap.remove();
        forceLandscapeLock();
        if (typeof onSelect === 'function') onSelect(code);
      };
    }
  }

  function openPlaySafeModal() {
    sfxUI('forward');
    const old = document.getElementById('lw-safe-full-modal');
    if (old) old.remove();

    const safeIcons = ['pin', 'warn', 'hand', 'cam', 'user', 'info', 'target', 'bolt'];
    const cards = safeIcons.map(function (ic, i) {
      const idx = i + 1;
      return (
        '<div class="lw-safe-card" data-sidx="' + idx + '">' +
        '<div>' + ICONS[ic] + '</div>' +
        '<div class="lw-safe-card-title">' + esc(t('safe_' + idx)) + '</div>' +
        '</div>'
      );
    }).join('');

    const wrap = document.createElement('div');
    wrap.id = 'lw-safe-full-modal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:100002;display:flex;flex-direction:column;justify-content:space-between;padding:14px 24px 16px;background:linear-gradient(135deg,#040e24 0%,#0b224a 55%,#061329 100%);';
    wrap.innerHTML =
      '<div class="lw-city-bg"></div>' +
      '<div style="position:relative;z-index:2;display:flex;flex-direction:column;justify-content:space-between;flex:1;min-height:0;">' +
      '<div class="lw-step-bar"><div class="lw-step-seg done"></div><div class="lw-step-seg done"></div><div class="lw-step-seg done"></div><div class="lw-step-seg done"></div></div>' +
      '<div class="font-hud" style="font-size:24px;font-weight:900;margin-bottom:6px;">' + esc(t('play_safe')) + '</div>' +
      '<div class="lw-safe-grid">' + cards + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">' +
      '<span style="font-size:13px;color:#cbd5e1;font-weight:700;">' + esc(t('tap_card_more')) + '</span>' +
      '<button class="lw-btn-green" id="lw-sfm-ok" style="min-width:170px;">' + esc(t('got_it')) + '</button>' +
      '</div></div>';
    document.body.appendChild(wrap);

    const cardEls = wrap.querySelectorAll('.lw-safe-card');
    for (let i = 0; i < cardEls.length; i++) {
      cardEls[i].onclick = function () {
        showSafeDetailModal(Number(this.getAttribute('data-sidx')));
      };
    }
    document.getElementById('lw-sfm-ok').onclick = function () {
      sfxUI('close');
      wrap.remove();
      forceLandscapeLock();
    };
  }

  let rootEl = null;
  let camGranted = false;
  let agreedTerms = false;

  function ensureRoot() {
    const shell = document.getElementById('app-shell') || document.body;
    if (!rootEl || !document.body.contains(rootEl)) {
      rootEl = document.createElement('div');
      rootEl.id = 'lw-onboarding-root';
      rootEl.style.cssText = 'position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;';
      shell.appendChild(rootEl);
    }
    return rootEl;
  }

  function destroyRoot() {
    if (rootEl) {
      rootEl.remove();
      rootEl = null;
    }
  }

  function stepBarHTML(doneCount) {
    let html = '<div class="lw-step-bar">';
    for (let i = 1; i <= 4; i++) {
      html += '<div class="lw-step-seg ' + (i <= doneCount ? 'done' : '') + '"></div>';
    }
    html += '</div>';
    return html;
  }

  function renderSplash() {
    const B = window.LW && window.LW.backend;
    const returningOAuth = !!(B && typeof B.isOAuthReturning === 'function' && B.isOAuthReturning());
    const statusLabel = returningOAuth ? 'SYNCING GOOGLE ACCOUNT...' : 'LOADING ARENA...';

    const el = ensureRoot();
    el.innerHTML =
      '<div class="lw-screen active lw-splash-screen" style="z-index:35;">' +
      '<div class="lw-splash-vignette"></div>' +
      '<div class="lw-splash-footer">' +
      '<div class="font-hud" style="font-size:12px;font-weight:900;color:#7dd3fc;letter-spacing:2px;text-shadow:0 2px 8px #000;">' + statusLabel + '</div>' +
      '<div class="lw-splash-bar"><div class="lw-splash-fill" id="lw-sp-fill"></div></div>' +
      '</div></div>';

    if (window.LW && window.LW.w3d && typeof window.LW.w3d.preloadEngine === 'function') {
      window.LW.w3d.preloadEngine();
    }

    setTimeout(function () {
      const bar = document.getElementById('lw-sp-fill');
      if (bar) bar.style.width = '100%';
    }, 60);

    const minDelay = new Promise(function (resolve) {
      setTimeout(resolve, returningOAuth ? 750 : 1350);
    });

    const backendWait = (B && typeof B.whenReady === 'function')
      ? Promise.race([
          B.whenReady().catch(function () { return false; }),
          new Promise(function (resolve) { setTimeout(resolve, 6500); })
        ])
      : Promise.resolve(false);

    Promise.all([minDelay, backendWait]).then(function () {
      const st = window.LW && window.LW.state;
      const signedIn = !!(B && typeof B.isSignedIn === 'function' && B.isSignedIn());

      if (signedIn || (st && st.onboarded)) {
        finishToLobby();
      } else if (returningOAuth) {
        renderLoginScreen();
      } else {
        renderLanguageScreen();
      }
    });
  }

  function renderLanguageScreen() {
    const el = ensureRoot();
    const langs = getLangs();
    const cur = getCurLang();

    const tiles = langs.map(function (l) {
      const sel = l.code === cur;
      return (
        '<div class="lw-lang-card ' + (sel ? 'selected' : '') + '" data-lcode="' + esc(l.code) + '">' +
        '<div class="lw-lang-native">' + esc(l.label) + '</div>' +
        '<div class="lw-lang-sub">' + esc(l.sub || l.code.toUpperCase()) + '</div>' +
        '</div>'
      );
    }).join('');

    el.innerHTML =
      '<div class="lw-screen active">' +
      '<div class="font-hud" style="font-size:24px;font-weight:900;margin-bottom:6px;">' + esc(t('lang_title')) + '</div>' +
      '<div style="flex:1;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
      '<div class="lw-lang-grid" style="flex:1;">' + tiles + '</div>' +
      '<div style="display:flex;justify-content:flex-end;flex-shrink:0;">' +
      '<button class="lw-btn-green" id="lw-ob-lang-next" style="min-width:190px;padding:12px 28px;">' + esc(t('continue')) + '</button>' +
      '</div></div></div>';

    const cards = el.querySelectorAll('.lw-lang-card');
    for (let i = 0; i < cards.length; i++) {
      cards[i].onclick = function () {
        const code = this.getAttribute('data-lcode');
        sfxUI('tip');
        if (window.LW && window.LW.i18n) window.LW.i18n.setLanguage(code);
        renderLanguageScreen();
      };
    }

    document.getElementById('lw-ob-lang-next').onclick = function () {
      sfxUI('continue');
      renderBeforePlay();
    };
  }

  function renderBeforePlay() {
    const el = ensureRoot();
    const age = (window.LW && window.LW.state && window.LW.state.ageGroup) || null;
    const ready = !!(age && agreedTerms);

    el.innerHTML =
      '<div class="lw-screen active">' +
      stepBarHTML(1) +
      '<div class="lw-two-col">' +
      '<div>' +
      '<div class="font-hud" style="font-size:32px;font-weight:900;margin-bottom:14px;">' + esc(t('before_play')) + '</div>' +
      '<div class="lw-warn-row">' + ICONS.warn + '<span>' + esc(t('warn_1')) + '</span></div>' +
      '<div class="lw-warn-row">' + ICONS.heart + '<span>' + esc(t('warn_2')) + '</span></div>' +
      '<div class="lw-warn-row">' + ICONS.hand + '<span>' + esc(t('warn_3')) + '</span></div>' +
      '</div>' +
      '<div style="background:rgba(10,26,56,0.72);padding:18px 20px;border:1px solid rgba(148,163,184,0.22);clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%);">' +
      '<div class="font-hud" style="font-size:15px;font-weight:800;color:#e2e8f0;">' + esc(t('your_age')) + '</div>' +
      '<div class="lw-age-row">' +
      '<div class="lw-age-btn ' + (age === 'u18' ? 'selected' : '') + '" id="lw-age-u18">' + esc(t('under_18')) + '</div>' +
      '<div class="lw-age-btn ' + (age === '18p' ? 'selected' : '') + '" id="lw-age-18p">' + esc(t('over_18')) + '</div>' +
      '</div>' +
      '<label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:12px;">' +
      '<input type="checkbox" id="lw-chk-terms" ' + (agreedTerms ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:#00e676;" />' +
      '<span>' + esc(t('agree_terms')) + '</span>' +
      '</label>' +
      '<div style="display:flex;gap:18px;font-size:12px;font-weight:900;color:#38bdf8;margin-bottom:16px;letter-spacing:0.8px;">' +
      '<span id="lw-lnk-terms" style="cursor:pointer;">' + esc(t('terms')) + ' &gt;</span>' +
      '<span id="lw-lnk-priv" style="cursor:pointer;">' + esc(t('privacy')) + ' &gt;</span>' +
      '</div>' +
      '<button class="lw-btn-green" id="lw-bp-go" style="width:100%;padding:12px;" ' + (ready ? '' : 'disabled') + '>' + esc(t('lets_go')) + '</button>' +
      '</div></div></div>';

    function updateReady() {
      const a = window.LW && window.LW.state && window.LW.state.ageGroup;
      document.getElementById('lw-bp-go').disabled = !(a && agreedTerms);
    }

    document.getElementById('lw-age-u18').onclick = function () {
      sfxUI('tip');
      if (window.LW && window.LW.state) window.LW.state.ageGroup = 'u18';
      this.classList.add('selected');
      document.getElementById('lw-age-18p').classList.remove('selected');
      updateReady();
    };
    document.getElementById('lw-age-18p').onclick = function () {
      sfxUI('tip');
      if (window.LW && window.LW.state) window.LW.state.ageGroup = '18p';
      this.classList.add('selected');
      document.getElementById('lw-age-u18').classList.remove('selected');
      updateReady();
    };
    document.getElementById('lw-chk-terms').onchange = function () {
      sfxUI(this.checked ? 'toggle_on' : 'toggle_off');
      agreedTerms = this.checked;
      updateReady();
    };
    document.getElementById('lw-lnk-terms').onclick = function () {
      sfxUI('card');
      showAlert('Laser Arena AR Safety Terms: Play safely in open spaces. Never trespass or aim at non-players. Stop if unwell.', 'TERMS OF SERVICE');
    };
    document.getElementById('lw-lnk-priv').onclick = function () {
      sfxUI('card');
      showViewer('privacy.html', 'PRIVACY POLICY');
    };
    document.getElementById('lw-bp-go').onclick = function () {
      if (this.disabled) return;
      sfxUI('continue');
      if (window.LW && typeof window.LW.save === 'function') window.LW.save();
      renderPlaySafe();
    };
  }

  function renderPlaySafe() {
    const el = ensureRoot();
    const safeIcons = ['pin', 'warn', 'hand', 'cam', 'user', 'info', 'target', 'bolt'];
    const cards = safeIcons.map(function (ic, i) {
      const idx = i + 1;
      return (
        '<div class="lw-safe-card" data-sidx="' + idx + '">' +
        '<div>' + ICONS[ic] + '</div>' +
        '<div class="lw-safe-card-title">' + esc(t('safe_' + idx)) + '</div>' +
        '</div>'
      );
    }).join('');

    el.innerHTML =
      '<div class="lw-screen active">' +
      stepBarHTML(2) +
      '<div class="font-hud" style="font-size:24px;font-weight:900;margin-bottom:4px;">' + esc(t('play_safe')) + '</div>' +
      '<div class="lw-safe-grid">' + cards + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span style="font-size:13px;color:#cbd5e1;font-weight:700;">' + esc(t('tap_card_more')) + '</span>' +
      '<button class="lw-btn-green" id="lw-safe-next" style="min-width:190px;padding:12px;">' + esc(t('got_it')) + '</button>' +
      '</div></div>';

    const els = el.querySelectorAll('.lw-safe-card');
    for (let i = 0; i < els.length; i++) {
      els[i].onclick = function () {
        showSafeDetailModal(Number(this.getAttribute('data-sidx')));
      };
    }

    document.getElementById('lw-safe-next').onclick = function () {
      sfxUI('continue');
      renderLoginScreen();
    };
  }

  function renderLoginScreen() {
    const el = ensureRoot();
    el.innerHTML =
      '<div class="lw-screen active lw-split-login">' +
      '<div class="lw-shaka-left">' + getShakaHandSVG() + '</div>' +
      '<div class="lw-login-right">' +
      '<div class="font-hud" style="font-size:32px;font-weight:900;letter-spacing:1.5px;text-align:center;">LASER ARENA <span style="color:#00e676;">AR</span></div>' +
      '<button class="lw-google-btn" id="lw-btn-google">' +
      '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.4H12v4.6h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>' +
      '<span id="lw-google-lbl">' + esc(t('continue_google')) + '</span>' +
      '</button>' +
      '<div id="lw-btn-guest" style="color:#f1f5f9;font-size:15px;font-weight:800;cursor:pointer;padding:6px 14px;text-decoration:underline;">' + esc(t('play_guest')) + '</div>' +
      '</div></div>';

    const gBtn = document.getElementById('lw-btn-google');
    const gLbl = document.getElementById('lw-google-lbl');
    gBtn.onclick = async function () {
      const B = window.LW && window.LW.backend;
      if (!B || (typeof B.isConfigured === 'function' && !B.isConfigured())) {
        sfxUI('locked');
        showAlert(t('google_soon'), 'GOOGLE LOGIN');
        return;
      }
      sfxUI('continue');
      gBtn.disabled = true;
      gBtn.style.opacity = '0.75';
      if (gLbl) gLbl.textContent = 'CONNECTING GOOGLE...';
      try {
        const res = await B.signInWithGoogle();
        if (res && res.ok) return;
      } catch (e) {}
      gBtn.disabled = false;
      gBtn.style.opacity = '1';
      if (gLbl) gLbl.textContent = t('continue_google');
      sfxUI('locked');
      showAlert('Google लॉगिन शुरू नहीं हो सका। कृपया इंटरनेट जांचकर दोबारा प्रयास करें।', 'GOOGLE LOGIN');
    };

    document.getElementById('lw-btn-guest').onclick = function () {
      sfxUI('continue');
      checkExistingPermissions().then(function () {
        if (camGranted) {
          if (window.LW && window.LW.state) {
            window.LW.state.onboarded = true;
            if (typeof window.LW.save === 'function') window.LW.save();
          }
          finishToLobby();
        } else {
          renderGameAccess();
        }
      });
    };
  }

  async function checkExistingPermissions() {
    try {
      if (!navigator.permissions || !navigator.permissions.query) return;
      const cRes = await navigator.permissions.query({ name: 'camera' }).catch(function () { return null; });
      if (cRes && cRes.state === 'granted') camGranted = true;
    } catch (e) {}
  }

  function renderGameAccess() {
    const el = ensureRoot();
    el.innerHTML =
      '<div class="lw-screen active">' +
      stepBarHTML(3) +
      '<div class="lw-two-col" style="grid-template-columns:0.8fr 1.2fr;">' +
      '<div class="font-hud" style="font-size:32px;font-weight:900;line-height:1.1;">' + esc(t('game_access')) + '</div>' +
      '<div class="lw-access-grid" style="grid-template-columns:1fr;max-width:440px;width:100%;">' +
      '<div class="lw-access-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' + ICONS.cam +
      '<span id="lw-cam-st" style="font-size:12px;font-weight:900;color:' + (camGranted ? '#00e676' : '#94a3b8') + ';">' + (camGranted ? 'ON' : 'OFF') + '</span></div>' +
      '<div><div class="font-hud" style="font-size:16px;font-weight:900;">' + esc(t('camera')) + '</div>' +
      '<div style="font-size:12px;color:#cbd5e1;margin-top:4px;font-weight:600;">' + esc(t('cam_desc')) + '</div></div>' +
      '<button class="lw-btn-dark" id="lw-en-cam" data-no-fs="1" style="width:100%;font-size:11px;">' + esc(camGranted ? 'CAMERA ON ✓' : t('enable_cam')) + '</button>' +
      '</div>' +
      '</div></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
      '<button class="lw-btn-green" id="lw-acc-next" data-no-fs="1" style="min-width:210px;padding:12px;">' + esc(camGranted ? t('continue') : t('enable_cam')) + '</button>' +
      '</div></div>';

    async function askCamera(skipRerender) {
      sfxUI('tip');
      window.LW._inPermissionPrompt = true;
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
          stream.getTracks().forEach(function (tr) { tr.stop(); });
          camGranted = true;
          sfxUI('toggle_on');
        }
      } catch (e) {
        sfxUI('locked');
      } finally {
        setTimeout(function () { window.LW._inPermissionPrompt = false; }, 350);
      }
      if (!skipRerender) renderGameAccess();
    }

    document.getElementById('lw-en-cam').onclick = function () { askCamera(false); };
    document.getElementById('lw-acc-next').onclick = function () {
      if (!camGranted) {
        askCamera(true).then(function () {
          setTimeout(function () {
            renderShareData();
          }, 260);
        });
      } else {
        sfxUI('continue');
        renderShareData();
      }
    };
  }

  function renderShareData() {
    forceLandscapeLock();
    const el = ensureRoot();
    const shareOn = window.LW && window.LW.state ? window.LW.state.shareGameData !== false : true;

    el.innerHTML =
      '<div class="lw-screen active">' +
      stepBarHTML(4) +
      '<div class="lw-two-col">' +
      '<div>' +
      '<div style="font-size:12px;color:#38bdf8;font-weight:900;letter-spacing:1.2px;">' + esc(t('optional')) + '</div>' +
      '<div class="font-hud" style="font-size:30px;font-weight:900;margin:4px 0 10px;line-height:1.1;">' + esc(t('share_data_title')) + '</div>' +
      '<div style="font-size:14px;color:#cbd5e1;font-weight:600;line-height:1.45;margin-bottom:10px;">' + esc(t('share_data_desc')) + '</div>' +
      '<div style="font-size:13px;color:#00e676;font-weight:800;margin-bottom:20px;">✓ ' + esc(t('never_cam')) + '</div>' +
      '<button class="lw-btn-green" id="lw-data-go" style="min-width:210px;padding:12px;">' + esc(t('lets_go')) + '</button>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;">' +
      '<div style="animation:lwFloat 3.4s ease-in-out infinite;position:relative;top:0;transform:none;">' + getDroneSVG(265) + '</div>' +
      '<div style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;background:rgba(12,28,56,0.82);border:1px solid rgba(148,163,184,0.24);padding:10px 14px;clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%);">' +
      '<div style="display:flex;align-items:center;gap:10px;">' + ICONS.target +
      '<div><div style="font-size:12px;font-weight:900;">' + esc(t('improve_hit')) + '</div>' +
      '<div id="lw-whats-shared" style="font-size:11px;color:#38bdf8;font-weight:800;cursor:pointer;">' + esc(t('whats_shared')) + ' &gt;</div></div></div>' +
      '<div class="lw-toggle ' + (shareOn ? 'on' : '') + '" id="lw-share-tog"><div class="lw-toggle-knob"></div></div>' +
      '</div></div></div></div>';

    document.getElementById('lw-share-tog').onclick = function () {
      const next = !this.classList.contains('on');
      this.classList.toggle('on', next);
      sfxUI(next ? 'toggle_on' : 'toggle_off');
      if (window.LW && window.LW.state) {
        window.LW.state.shareGameData = next;
        window.LW.save();
      }
    };
    document.getElementById('lw-whats-shared').onclick = function () {
      sfxUI('card');
      showAlert('Only anonymous motion timing and hit registration metrics are shared. Never camera video, photos, or faces.', t('whats_shared'));
    };
    document.getElementById('lw-data-go').onclick = function () {
      sfxUI('play');
      if (window.LW && window.LW.state) {
        window.LW.state.onboarded = true;
        window.LW.save();
      }
      forceLandscapeLock();
      finishToLobby();
    };
  }

  function finishToLobby() {
    destroyRoot();
    forceLandscapeLock();
    if (window.LW && window.LW.lobby && typeof window.LW.lobby.open === 'function') {
      window.LW.lobby.open('HOME');
    } else if (typeof window.enterMainLobby === 'function') {
      window.enterMainLobby();
    }
  }

  const origOpen = window.open;
  window.alert = function (msg) { showAlert(msg); };
  window.open = function (url, target) {
    if (!url) return null;
    if (String(url).indexOf('http') === 0) {
      return typeof origOpen === 'function' ? origOpen.call(window, url, target || '_blank') : null;
    }
    showViewer(url, 'DOCUMENT VIEWER');
    return null;
  };

  document.addEventListener('click', function (e) {
    const btn = e.target.closest('#lw-settings-root button');
    if (!btn) return;
    if (btn.textContent && btn.textContent.trim().toUpperCase() === 'VIEW') {
      const prev = btn.previousElementSibling;
      if (prev && prev.textContent && prev.textContent.toUpperCase().indexOf('SAFETY RULES') !== -1) {
        e.preventDefault();
        e.stopPropagation();
        openPlaySafeModal();
      }
    }
  }, true);

  window.LW = window.LW || {};
  window.LW.ui = {
    showAlert: showAlert,
    showConfirm: function (msg, title, onYes, yesLabel) {
      const old = document.getElementById('lw-ui-confirm');
      if (old) old.remove();
      const wrap = document.createElement('div');
      wrap.id = 'lw-ui-confirm';
      wrap.className = 'lw-modal-overlay';
      wrap.style.zIndex = '99999';
      wrap.innerHTML =
        '<div class="lw-modal-box" style="max-width:440px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
        '<span class="font-hud" style="color:#facc15;font-size:15px;font-weight:900;">' + esc(title || t('notice')) + '</span>' +
        '<button class="lw-btn-danger" id="lw-cf-x" style="padding:3px 10px;font-size:13px;">✕</button></div>' +
        '<div style="font-size:16px;font-weight:700;line-height:1.45;color:#f1f5f9;margin-bottom:18px;">' + esc(msg) + '</div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
        '<button class="lw-btn-dark" id="lw-cf-no" style="padding:8px 18px;">' + esc(t('cancel')) + '</button>' +
        '<button class="lw-btn-green" id="lw-cf-yes" style="padding:8px 22px;">' + esc(yesLabel || t('ok')) + '</button></div></div>';
      document.body.appendChild(wrap);
      document.getElementById('lw-cf-x').onclick = function () { sfxUI('close'); wrap.remove(); forceLandscapeLock(); };
      document.getElementById('lw-cf-no').onclick = function () { sfxUI('close'); wrap.remove(); forceLandscapeLock(); };
      document.getElementById('lw-cf-yes').onclick = function () {
        sfxUI('continue');
        wrap.remove();
        forceLandscapeLock();
        if (typeof onYes === 'function') onYes();
      };
    },
    showViewer: showViewer,
    forceLandscapeLock: forceLandscapeLock
  };
  window.LW.onboarding = {
    start: renderSplash,
    openLanguageScreen: renderLanguageScreen,
    openLoginScreen: renderLoginScreen,
    openLanguagePicker: openLanguagePicker,
    openPlaySafeModal: openPlaySafeModal,
    getShakaHandSVG: getShakaHandSVG,
    getDroneSVG: getDroneSVG,
    icons: ICONS
  };
})();