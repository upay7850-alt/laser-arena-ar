/* settings.js - Light Wars AR Pro Settings + Complete 12 Model Credits (HELP) + Unified SFX Sync + HUD Button Customizer */
(function () {
  const S_KEY = 'lw_pro_settings_v1';
  const HUD_KEY = 'lw_hud_layout_v1';

  const DEFAULT_HUD = {
    aim: { x: 8, y: 83, scale: 1 },
    reload: { x: 20, y: 84, scale: 1 },
    fire: { x: 92, y: 83, scale: 1 }
  };

  const MODEL_CREDITS = [
    { item: 'VIPER (Pistol)', title: 'Pistol', author: 'h1ggs', lic: 'CC Attribution' },
    { item: 'ONYX (Revolver)', title: 'Revolver Navy Colt S. 1851', author: 'Johan Pindeville', lic: 'CC Attribution' },
    { item: 'GEPARD (SMG)', title: 'MP5', author: 'STALKER', lic: 'CC Attribution' },
    { item: 'RATTLER (AR)', title: 'M4A1-Carbine', author: 'The Unknown...', lic: 'CC Attribution' },
    { item: 'HORNET (SMG)', title: 'KRISS VECTOR', author: 'carolineblueeyes', lic: 'CC Attribution' },
    { item: 'SQUALL (Shotgun)', title: 'Fabarm SDASS Pro Forces', author: 'Javier Clemente García', lic: 'CC Attribution' },
    { item: 'LOCUST (SMG)', title: 'SMG_90', author: 'TORI106', lic: 'CC Attribution' },
    { item: 'KODIAK (Heavy AR)', title: 'AK47 HiGen3D', author: 'turpalalimukaev', lic: 'CC Attribution' },
    { item: 'CARACAL (Light Pass AR)', title: 'Scar - Fortnite Gun', author: 'Skyrush', lic: 'CC Attribution' },
    { item: 'DRONE (AR Solo)', title: 'UAV Drone Shop Props', author: 'KojfDiscord', lic: 'CC Attribution' },
    { item: 'ALPHA OPERATIVE (3D)', title: 'Stellar Operative Set Skin', author: 'Kenny Vertex', lic: 'CC Attribution' },
    { item: 'CYBER SHADOW (3D)', title: '2B Fanart 3D Model', author: 'spaceparmesan', lic: 'CC Attribution' }
  ];

  const FALLBACK_LANGS = [
    { code: 'hi', label: 'हिंदी' },
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Español' },
    { code: 'pt', label: 'Português (Brasil)' },
    { code: 'tr', label: 'Türkçe' },
    { code: 'th', label: 'ไทย' },
    { code: 'id', label: 'Bahasa Indonesia' },
    { code: 'ar', label: 'العربية' },
    { code: 'ja', label: '日本語' },
    { code: 'ru', label: 'Русский' },
    { code: 'de', label: 'Deutsch' },
    { code: 'fr', label: 'Français' },
    { code: 'it', label: 'Italiano' },
    { code: 'zh-CN', label: '简体中文' },
    { code: 'zh-TW', label: '繁體中文' }
  ];

  function getLangList() {
    if (typeof LANGUAGES !== 'undefined' && Array.isArray(LANGUAGES) && LANGUAGES.length > 0) {
      return LANGUAGES;
    }
    return FALLBACK_LANGS;
  }

  function getSavedLangCode() {
    return localStorage.getItem('lwar2_lang') || (typeof currentLang !== 'undefined' ? currentLang : 'hi');
  }

  function getLangLabelByCode(code) {
    const found = getLangList().find(function (l) { return l.code === code; });
    return found ? found.label : 'हिंदी';
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getInitialUsername() {
    if (typeof playerState !== 'undefined' && playerState && playerState.name) {
      return playerState.name;
    }
    return localStorage.getItem('lw_username') || 'Guest6484';
  }

  function loadHudLayout() {
    try {
      const raw = JSON.parse(localStorage.getItem(HUD_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return JSON.parse(JSON.stringify(DEFAULT_HUD));
      return {
        aim: Object.assign({}, DEFAULT_HUD.aim, raw.aim || {}),
        reload: Object.assign({}, DEFAULT_HUD.reload, raw.reload || {}),
        fire: Object.assign({}, DEFAULT_HUD.fire, raw.fire || {})
      };
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_HUD));
    }
  }

  const defaultState = {
    username: getInitialUsername(),
    haptics: true,
    hideFlashes: false,
    langCode: getSavedLangCode(),
    language: getLangLabelByCode(getSavedLangCode()),
    sound: true,
    flickReload: true,
    notifications: false,
    bugReports: true
  };

  let st = Object.assign({}, defaultState, JSON.parse(localStorage.getItem(S_KEY) || '{}'));
  st.langCode = getSavedLangCode();
  st.language = getLangLabelByCode(st.langCode);

  function syncFromMasterState() {
    if (window.LW && window.LW.state) {
      const m = window.LW.state;
      if (m.name) st.username = m.name;
      if (typeof m.sound === 'boolean') st.sound = m.sound;
      if (typeof m.haptics === 'boolean') st.haptics = m.haptics;
      if (typeof m.hideFlashes === 'boolean') st.hideFlashes = m.hideFlashes;
      if (typeof m.flickReload === 'boolean') st.flickReload = m.flickReload;
      if (typeof m.notifications === 'boolean') st.notifications = m.notifications;
      if (typeof m.bugReports === 'boolean') st.bugReports = m.bugReports;
    }
    st.langCode = getSavedLangCode();
    st.language = getLangLabelByCode(st.langCode);
  }
  syncFromMasterState();

  let activeSubTab = 'ACCOUNT';

  function playMenuTap(kind) {
    if (window.LW && window.LW.sfx && typeof window.LW.sfx.playUI === 'function') {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(kind === 'btn' ? 'tip' : kind);
      return;
    }
    if (st.haptics && navigator.vibrate) {
      try { navigator.vibrate(14); } catch (e) {}
    }
  }

  function saveState() {
    localStorage.setItem(S_KEY, JSON.stringify(st));
    localStorage.setItem('lw_username', st.username);

    if (typeof playerState !== 'undefined' && playerState) {
      playerState.name = st.username;
      playerState.haptics = st.haptics;
      playerState.hideFlashes = st.hideFlashes;
      playerState.sound = st.sound;
      playerState.flickReload = st.flickReload;
      playerState.notifications = st.notifications;
      playerState.bugReports = st.bugReports;
      if (typeof window.saveState === 'function') {
        window.saveState();
      } else {
        localStorage.setItem('lwar2_state', JSON.stringify(playerState));
      }
    }

    if (typeof window.toggleSoundSetting === 'function') window.toggleSoundSetting(st.sound);
    if (typeof window.toggleFlickSetting === 'function') window.toggleFlickSetting(st.flickReload);

    const chkSound = document.getElementById('chk-pause-sound');
    if (chkSound) chkSound.checked = st.sound;
    const chkFlick = document.getElementById('chk-pause-flick');
    if (chkFlick) chkFlick.checked = st.flickReload;
  }

  function injectSettingsCSS() {
    if (document.getElementById('lw-pro-settings-css')) return;
    const css = [
      '#lw-settings-root { position: fixed; inset: 0; z-index: 9999; background: linear-gradient(135deg, rgba(8,22,48,0.97) 0%, rgba(13,36,78,0.96) 50%, rgba(7,19,42,0.98) 100%); font-family: "Rajdhani", sans-serif; color: #ffffff; display: flex; flex-direction: column; padding: 12px 20px 14px; user-select: none; overflow: hidden; overscroll-behavior: none; }',
      '#lw-settings-root::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(115deg, rgba(56,189,248,0.06) 0px, rgba(56,189,248,0.06) 2px, transparent 2px, transparent 10px); }',
      '.lws-topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; position: relative; z-index: 2; flex-shrink: 0; }',
      '.lws-title-grp { display: flex; align-items: center; gap: 16px; }',
      '.lws-back { background: rgba(24,46,82,0.85); border: 1px solid rgba(148,163,184,0.35); color: #fff; font-size: 16px; font-weight: 800; padding: 6px 14px; cursor: pointer; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%); }',
      '.lws-heading { font-size: 20px; font-weight: 800; letter-spacing: 2px; color: #f8fafc; }',
      '.lws-ver { font-size: 13px; font-weight: 700; letter-spacing: 1px; color: #cbd5e1; }',
      '.lws-main { display: grid; grid-template-columns: 205px 1fr; gap: 18px; flex: 1; min-height: 0; position: relative; z-index: 2; will-change: transform; }',
      '.lws-sidebar { display: flex; flex-direction: column; gap: 7px; overflow-y: auto; overscroll-behavior: contain; padding-bottom: 16px; will-change: transform; }',
      '.lws-sidebar::-webkit-scrollbar { width: 0px; }',
      '.lws-nav-btn { display: flex; align-items: center; gap: 12px; flex-shrink: 0; background: rgba(25,49,84,0.78); border: 1px solid rgba(148,163,184,0.22); color: #cbd5e1; padding: 10px 15px; font-size: 15px; font-weight: 800; letter-spacing: 1.2px; cursor: pointer; text-align: left; position: relative; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%); }',
      '.lws-nav-btn svg { width: 18px; height: 18px; stroke: #38bdf8; fill: none; stroke-width: 2; flex-shrink: 0; }',
      '.lws-nav-btn.active { background: linear-gradient(90deg, rgba(35,74,126,0.95), rgba(26,56,98,0.9)); border: 1.5px solid #38bdf8; color: #ffffff; box-shadow: inset 4px 0 0 #00e676, 0 0 14px rgba(56,189,248,0.25); }',
      '.lws-content { overflow-y: auto; overscroll-behavior: contain; padding-right: 6px; padding-bottom: 28px; display: flex; flex-direction: column; gap: 12px; will-change: transform; }',
      '.lws-content::-webkit-scrollbar { width: 4px; }',
      '.lws-content::-webkit-scrollbar-thumb { background: rgba(56,189,248,0.45); }',
      '.lws-sec-lbl { font-size: 13px; font-weight: 800; letter-spacing: 1.3px; color: #38bdf8; text-transform: uppercase; margin-top: 2px; flex-shrink: 0; }',
      '.lws-card { background: rgba(23,46,80,0.82); border: 1px solid rgba(148,163,184,0.25); padding: 13px 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-shrink: 0; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%); }',
      '.lws-card-title { font-size: 16px; font-weight: 800; letter-spacing: 0.8px; color: #ffffff; }',
      '.lws-card-sub { font-size: 13px; font-weight: 600; color: #cbd5e1; }',
      '.lws-username-val { font-size: 23px; font-weight: 800; font-style: italic; color: #fff; margin-top: 2px; }',
      '.lws-btn-green { background: #009e49; border: 1px solid #00e676; color: #fff; font-family: "Rajdhani", sans-serif; font-size: 14px; font-weight: 800; font-style: italic; letter-spacing: 1px; padding: 10px 20px; cursor: pointer; min-width: 165px; text-align: center; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%); }',
      '.lws-btn-dark { background: rgba(28,54,92,0.92); border: 1px solid rgba(148,163,184,0.35); color: #f8fafc; font-family: "Rajdhani", sans-serif; font-size: 14px; font-weight: 800; letter-spacing: 1px; padding: 10px 20px; cursor: pointer; min-width: 165px; text-align: center; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%); }',
      '.lws-btn-row { display: flex; gap: 12px; flex-wrap: wrap; flex-shrink: 0; }',
      '.lws-toggle { width: 56px; height: 28px; background: rgba(148,163,184,0.35); position: relative; cursor: pointer; transition: 0.2s; flex-shrink: 0; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%); }',
      '.lws-toggle.on { background: #009e49; }',
      '.lws-toggle-knob { width: 23px; height: 22px; background: #ffffff; position: absolute; top: 3px; left: 3px; transition: 0.2s; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%); }',
      '.lws-toggle.on .lws-toggle-knob { left: 30px; }',
      '.lws-modal-bg { position: fixed; inset: 0; z-index: 100001; background: rgba(4,12,28,0.88); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 18px; font-family: "Rajdhani", sans-serif; }',
      '.lws-modal-box { background: linear-gradient(135deg, #0d244e, #07132a); border: 1.5px solid #38bdf8; width: 100%; max-width: 560px; padding: 18px 22px; color: #fff; box-shadow: 0 0 28px rgba(56,189,248,0.28); clip-path: polygon(0 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%); }',
      '.lws-modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }',
      '.lws-modal-title { font-family: "Orbitron", sans-serif; font-style: italic; font-size: 16px; font-weight: 800; color: #38bdf8; letter-spacing: 1.2px; }',
      '.lws-modal-x { background: #ef4444; border: none; color: #fff; font-weight: 900; padding: 4px 10px; cursor: pointer; }',
      '.lws-name-input { width: 100%; background: rgba(6,16,36,0.92); border: 1.5px solid #38bdf8; color: #ffffff; font-family: "Rajdhani", sans-serif; font-size: 20px; font-weight: 800; padding: 10px 14px; outline: none; margin-bottom: 14px; user-select: text; -webkit-user-select: text; }',
      '.lws-name-input:focus { border-color: #00e676; box-shadow: 0 0 12px rgba(0,230,118,0.3); }',
      '.lws-lang-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; max-height: 56vh; overflow-y: auto; padding-right: 4px; }',
      '.lws-lang-grid::-webkit-scrollbar { width: 4px; }',
      '.lws-lang-grid::-webkit-scrollbar-thumb { background: rgba(56,189,248,0.5); }',
      '.lws-lang-btn { background: rgba(16,33,62,0.88); border: 1.5px solid rgba(255,255,255,0.16); color: #e2e8f0; font-family: "Rajdhani", sans-serif; font-size: 14px; font-weight: 800; padding: 10px 8px; cursor: pointer; text-align: center; clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%); }',
      '.lws-lang-btn.active { background: rgba(0,168,79,0.28); border-color: #00e676; color: #ffffff; box-shadow: inset 3px 0 0 #00e676; }',
      '#lws-hud-editor { position: fixed; inset: 0; z-index: 100005; background: radial-gradient(circle at 50% 50%, #0d244e 0%, #040d1f 100%); display: flex; flex-direction: column; overflow: hidden; user-select: none; touch-action: none; }',
      '.lws-hud-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 14px; background: rgba(6,16,36,0.92); border-bottom: 1.5px solid rgba(56,189,248,0.4); z-index: 10; flex-shrink: 0; }',
      '.lws-hud-stage { position: relative; flex: 1; overflow: hidden; background: repeating-linear-gradient(0deg, rgba(56,189,248,0.06) 0 1px, transparent 1px 36px), repeating-linear-gradient(90deg, rgba(56,189,248,0.06) 0 1px, transparent 1px 36px); }',
      '.lws-hud-drag { position: absolute; cursor: grab; touch-action: none; display: flex; align-items: center; justify-content: center; }',
      '.lws-hud-drag.sel { outline: 2px dashed #00e676; outline-offset: 6px; filter: drop-shadow(0 0 10px rgba(0,230,118,0.55)); }'
    ].join('\n');
    const style = document.createElement('style');
    style.id = 'lw-pro-settings-css';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function attachFullElastic(scrollEl, targetEl) {
    if (!scrollEl || !targetEl) return;
    let startY = 0;
    let pullY = 0;
    let isPulling = false;

    scrollEl.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      pullY = 0;
      isPulling = false;
      targetEl.style.transition = 'none';
    }, { passive: true });

    scrollEl.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const currentY = e.touches[0].clientY;
      const deltaY = currentY - startY;

      const atTop = scrollEl.scrollTop <= 0;
      const atBottom = Math.ceil(scrollEl.scrollTop + scrollEl.clientHeight) >= scrollEl.scrollHeight;
      const noScrollNeeded = scrollEl.scrollHeight <= scrollEl.clientHeight;

      if (noScrollNeeded || (atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
        isPulling = true;
        const sign = deltaY < 0 ? -1 : 1;
        const absDelta = Math.abs(deltaY);
        pullY = sign * (absDelta * 0.42) / (1 + absDelta * 0.0025);
        targetEl.style.transform = 'translate3d(0, ' + pullY + 'px, 0)';
      } else if (isPulling) {
        pullY = 0;
        targetEl.style.transform = 'translate3d(0, 0, 0)';
        isPulling = false;
      }
    }, { passive: true });

    function snapBack() {
      if (!isPulling && pullY === 0) return;
      targetEl.style.transition = 'transform 0.48s cubic-bezier(0.22, 1.35, 0.36, 1)';
      targetEl.style.transform = 'translate3d(0, 0, 0)';
      pullY = 0;
      isPulling = false;
    }

    scrollEl.addEventListener('touchend', snapBack, { passive: true });
    scrollEl.addEventListener('touchcancel', snapBack, { passive: true });
  }

  const ICONS = {
    ACCOUNT: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 20c1.5-4 12.5-4 14 0"/></svg>',
    SAFETY: '<svg viewBox="0 0 24 24"><path d="M12 3L2 20h20L12 3zm0 6v5m0 3h.01"/></svg>',
    GAME: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06-.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.15H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    ALERTS: '<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    PRIVACY: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    HELP: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4h.01"/></svg>'
  };

  function toggleHtml(key) {
    return '<div class="lws-toggle ' + (st[key] ? 'on' : '') + '" onclick="window._lwsToggle(\'' + key + '\')"><div class="lws-toggle-knob"></div></div>';
  }

  function closeModalById(id) {
    const m = document.getElementById(id);
    if (m) m.remove();
  }

  function keepLandscapeFullscreen() {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(function () {});
      else if (el.webkitRequestFullscreen && !document.fullscreenElement) el.webkitRequestFullscreen();
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
    } catch (e) {}
  }

  function openHudCustomizer() {
    closeModalById('lws-hud-editor');
    let draft = loadHudLayout();
    let selKey = 'fire';

    const wrap = document.createElement('div');
    wrap.id = 'lws-hud-editor';
    wrap.innerHTML = [
      '<div class="lws-hud-bar">',
      '<div style="display:flex;align-items:center;gap:10px;">',
      '<span id="lwh-sel-lbl" style="font-family:Orbitron,sans-serif;font-size:13px;font-weight:900;color:#00e676;">FIRE</span>',
      '<span style="font-size:12px;color:#cbd5e1;font-weight:700;">DRAG TO MOVE</span>',
      '</div>',
      '<div style="display:flex;align-items:center;gap:8px;flex:1;max-width:260px;">',
      '<span style="font-size:12px;font-weight:900;color:#38bdf8;">SIZE</span>',
      '<input id="lwh-size" type="range" min="65" max="165" value="100" style="flex:1;accent-color:#00e676;cursor:pointer;" />',
      '<span id="lwh-size-val" style="font-size:12px;font-weight:900;min-width:38px;">100%</span>',
      '</div>',
      '<div style="display:flex;gap:8px;">',
      '<button class="lws-btn-dark" id="lwh-reset" style="min-width:auto;padding:6px 12px;font-size:12px;">RESET</button>',
      '<button class="lws-btn-dark" id="lwh-cancel" style="min-width:auto;padding:6px 12px;font-size:12px;">CANCEL</button>',
      '<button class="lws-btn-green" id="lwh-save" style="min-width:auto;padding:6px 16px;font-size:12px;">SAVE</button>',
      '</div>',
      '</div>',
      '<div class="lws-hud-stage" id="lwh-stage">',
      '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:44px;height:44px;border:1.5px dashed rgba(255,255,255,0.45);border-radius:50%;pointer-events:none;"></div>',
      '<div class="lws-hud-drag" id="lwh-btn-aim" data-hbtn="aim"><div style="width:78px;height:78px;border-radius:50%;background:rgba(12,22,42,0.55);border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;font-family:Orbitron,sans-serif;font-style:italic;font-size:12px;font-weight:800;">AIM</div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-reload" data-hbtn="reload"><div style="background:rgba(20,40,72,0.92);border:1.5px solid rgba(148,163,184,0.65);padding:9px 14px;font-weight:800;font-size:12px;letter-spacing:1px;clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%);">RELOAD</div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-fire" data-hbtn="fire"><div style="width:78px;height:78px;border-radius:50%;background:rgba(0,168,79,0.28);border:2.5px solid #00e676;display:flex;align-items:center;justify-content:center;font-family:Orbitron,sans-serif;font-style:italic;font-size:12px;font-weight:800;">FIRE</div></div>',
      '</div>'
    ].join('');

    document.body.appendChild(wrap);

    const stage = document.getElementById('lwh-stage');
    const slider = document.getElementById('lwh-size');
    const sizeLbl = document.getElementById('lwh-size-val');
    const selLbl = document.getElementById('lwh-sel-lbl');

    function applyVisuals() {
      ['aim', 'reload', 'fire'].forEach(function (k) {
        const el = document.getElementById('lwh-btn-' + k);
        if (!el) return;
        const cfg = draft[k];
        el.style.left = cfg.x.toFixed(1) + '%';
        el.style.top = cfg.y.toFixed(1) + '%';
        el.style.transform = 'translate(-50%, -50%) scale(' + cfg.scale.toFixed(2) + ')';
        el.classList.toggle('sel', selKey === k);
      });
      const pct = Math.round(draft[selKey].scale * 100);
      slider.value = String(pct);
      sizeLbl.textContent = pct + '%';
      selLbl.textContent = selKey.toUpperCase();
    }

    let draggingKey = null;
    ['aim', 'reload', 'fire'].forEach(function (k) {
      const el = document.getElementById('lwh-btn-' + k);
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        selKey = k;
        draggingKey = k;
        playMenuTap('tip');
        applyVisuals();
      });
    });

    stage.addEventListener('pointermove', function (e) {
      if (!draggingKey) return;
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const xp = ((e.clientX - r.left) / r.width) * 100;
      const yp = ((e.clientY - r.top) / r.height) * 100;
      draft[draggingKey].x = Math.max(6, Math.min(94, xp));
      draft[draggingKey].y = Math.max(12, Math.min(92, yp));
      applyVisuals();
    });

    function stopDrag() { draggingKey = null; }
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);

    slider.oninput = function () {
      draft[selKey].scale = Number(this.value) / 100;
      applyVisuals();
    };

    document.getElementById('lwh-reset').onclick = function () {
      playMenuTap('toggle_off');
      draft = JSON.parse(JSON.stringify(DEFAULT_HUD));
      applyVisuals();
    };

    document.getElementById('lwh-cancel').onclick = function () {
      playMenuTap('btn');
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      wrap.remove();
    };

    document.getElementById('lwh-save').onclick = function () {
      playMenuTap('toggle_on');
      localStorage.setItem(HUD_KEY, JSON.stringify(draft));
      if (window.LW && window.LW.state) {
        window.LW.state.hudLayout = draft;
        if (typeof window.LW.save === 'function') window.LW.save();
      }
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      wrap.remove();
    };

    applyVisuals();
  }

  function openEditNameModal() {
    closeModalById('lws-edit-name-modal');
    const modal = document.createElement('div');
    modal.id = 'lws-edit-name-modal';
    modal.className = 'lws-modal-bg';
    modal.innerHTML = [
      '<div class="lws-modal-box" style="max-width:420px;">',
      '<div class="lws-modal-head"><span class="lws-modal-title">EDIT USERNAME</span><button class="lws-modal-x" id="lws-name-x">✕</button></div>',
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:8px;">Enter your callsign (max 16 characters):</div>',
      '<input type="text" id="lws-name-inp" class="lws-name-input" maxlength="16" autocomplete="off" spellcheck="false" />',
      '<div style="display:flex;gap:10px;justify-content:flex-end;">',
      '<button class="lws-btn-dark" style="min-width:110px;padding:8px 14px;" id="lws-name-cancel">CANCEL</button>',
      '<button class="lws-btn-green" style="min-width:120px;padding:8px 16px;" id="lws-name-save">SAVE</button>',
      '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);

    const inp = document.getElementById('lws-name-inp');
    inp.value = st.username;
    setTimeout(function () { inp.focus(); inp.select(); }, 50);

    function commitName() {
      playMenuTap('toggle_on');
      const val = inp.value.trim().slice(0, 16);
      if (val) {
        st.username = val;
        saveState();
      }
      closeModalById('lws-edit-name-modal');
      setTimeout(keepLandscapeFullscreen, 120);
      renderFullSettings();
    }

    function cancelName() {
      playMenuTap('btn');
      closeModalById('lws-edit-name-modal');
      setTimeout(keepLandscapeFullscreen, 120);
    }

    document.getElementById('lws-name-x').onclick = cancelName;
    document.getElementById('lws-name-cancel').onclick = cancelName;
    document.getElementById('lws-name-save').onclick = commitName;
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') commitName();
    });
  }

  function openLanguageModal() {
    closeModalById('lws-lang-modal');
    const langs = getLangList();
    const curCode = getSavedLangCode();
    const gridHtml = langs.map(function (l) {
      const isAct = l.code === curCode;
      return '<button class="lws-lang-btn ' + (isAct ? 'active' : '') + '" onclick="window._lwsPickLang(\'' + l.code + '\')">' + escHtml(l.label) + '</button>';
    }).join('');

    const modal = document.createElement('div');
    modal.id = 'lws-lang-modal';
    modal.className = 'lws-modal-bg';
    modal.innerHTML = [
      '<div class="lws-modal-box" style="max-width:600px;">',
      '<div class="lws-modal-head"><span class="lws-modal-title">LANGUAGE (' + langs.length + ')</span><button class="lws-modal-x" id="lws-lang-x">✕</button></div>',
      '<div class="lws-lang-grid">' + gridHtml + '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);

    document.getElementById('lws-lang-x').onclick = function () {
      playMenuTap('btn');
      closeModalById('lws-lang-modal');
    };
  }

  function openDeleteConfirmModal() {
    closeModalById('lws-del-modal');
    const modal = document.createElement('div');
    modal.id = 'lws-del-modal';
    modal.className = 'lws-modal-bg';
    modal.innerHTML = [
      '<div class="lws-modal-box" style="max-width:410px;border-color:#ef4444;">',
      '<div class="lws-modal-head"><span class="lws-modal-title" style="color:#f87171;">DELETE ACCOUNT</span><button class="lws-modal-x" id="lws-del-x">✕</button></div>',
      '<div style="font-size:15px;font-weight:700;color:#e2e8f0;margin-bottom:16px;line-height:1.4;">Reset all local account data, coins, weapons, and progress?</div>',
      '<div style="display:flex;gap:10px;justify-content:flex-end;">',
      '<button class="lws-btn-dark" style="min-width:110px;padding:8px 14px;" id="lws-del-no">CANCEL</button>',
      '<button class="lws-btn-dark" style="min-width:120px;padding:8px 16px;background:#dc2626;border-color:#f87171;color:#fff;" id="lws-del-yes">DELETE</button>',
      '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);

    document.getElementById('lws-del-x').onclick = function () { playMenuTap('btn'); closeModalById('lws-del-modal'); };
    document.getElementById('lws-del-no').onclick = function () { playMenuTap('btn'); closeModalById('lws-del-modal'); };
    document.getElementById('lws-del-yes').onclick = function () {
      playMenuTap('toggle_off');
      localStorage.clear();
      location.reload();
    };
  }

  function renderCreditsHTML() {
    return MODEL_CREDITS.map(function (c) {
      return (
        '<div style="background:rgba(12,28,54,0.72);border:1px solid rgba(148,163,184,0.22);padding:8px 12px;display:flex;justify-content:space-between;align-items:center;">' +
        '<div><div style="font-size:13px;font-weight:800;color:#38bdf8;">' + escHtml(c.item) + '</div>' +
        '<div style="font-size:11px;color:#cbd5e1;">"' + escHtml(c.title) + '" by <b style="color:#fff;">' + escHtml(c.author) + '</b></div></div>' +
        '<span style="font-size:10px;font-weight:900;color:#00e676;background:rgba(0,230,118,0.14);padding:2px 8px;">' + escHtml(c.lic) + '</span></div>'
      );
    }).join('');
  }

  function renderPanel() {
    if (activeSubTab === 'ACCOUNT') {
      return [
        '<div class="lws-card"><div><div class="lws-sec-lbl">USERNAME</div><div class="lws-username-val">' + escHtml(st.username) + '</div></div><button class="lws-btn-green" onclick="window._lwsEditName()">EDIT USERNAME</button></div>',
        '<div class="lws-sec-lbl">SESSION</div>',
        '<div class="lws-card"><div style="color:#f87171; font-size:16px; font-weight:800; letter-spacing:1px;">GUEST PROFILE</div><button class="lws-btn-dark" onclick="window._lwsBtnTap();alert(\'Signed out of Guest session.\')">SIGN OUT</button></div>',
        '<div style="font-size:14px; font-weight:700; color:#e2e8f0; margin-top:2px; flex-shrink:0;">Link Google or Apple to keep your progress.</div>',
        '<div class="lws-btn-row"><button class="lws-btn-green" onclick="window._lwsBtnTap();alert(\'Google Account Linking coming soon!\')">LINK GOOGLE</button><button class="lws-btn-dark" onclick="window._lwsBtnTap();alert(\'Apple ID Linking coming soon!\')">LINK APPLE</button></div>',
        '<div class="lws-sec-lbl">PURCHASES</div>',
        '<div class="lws-card" style="min-height:46px;"><span class="lws-card-sub">No active purchases found.</span></div>'
      ].join('');
    }
    if (activeSubTab === 'SAFETY') {
      return [
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;"><div class="lws-sec-lbl" style="font-size:15px; color:#fff;">SAFETY RULES</div><button class="lws-btn-dark" onclick="window._lwsBtnTap();alert(\'Play only in open, safe spaces. Stay aware of your surroundings.\')">VIEW</button></div>',
        '<div class="lws-card"><div><div class="lws-card-title">HAPTICS</div><div class="lws-card-sub">Vibration in game and menus.</div></div>' + toggleHtml('haptics') + '</div>',
        '<div class="lws-card"><div><div class="lws-card-title">HIDE FLASHES</div><div class="lws-card-sub">Black flashbangs. No muzzle or blast flashes.</div></div>' + toggleHtml('hideFlashes') + '</div>'
      ].join('');
    }
    if (activeSubTab === 'GAME') {
      return [
        '<div class="lws-sec-lbl">LANGUAGE</div>',
        '<div style="display:flex; justify-content:space-between; align-items:center; padding:4px 0; flex-shrink:0;"><div style="font-size:18px; font-weight:800;">' + escHtml(st.language) + '</div><button class="lws-btn-dark" onclick="window._lwsChangeLang()">CHANGE</button></div>',
        '<div class="lws-sec-lbl">AUDIO</div>',
        '<div class="lws-card"><div><div class="lws-card-title">SOUND</div><div class="lws-card-sub">Game and menu sound.</div></div>' + toggleHtml('sound') + '</div>',
        '<div class="lws-sec-lbl">CONTROLS</div>',
        '<div class="lws-card"><div><div class="lws-card-title">CUSTOMIZE BUTTONS</div><div class="lws-card-sub">Move &amp; resize FIRE, RELOAD and AIM buttons.</div></div><button class="lws-btn-green" onclick="window._lwsOpenHud()">CUSTOMIZE</button></div>',
        '<div class="lws-card"><div><div class="lws-card-title">FLICK TO RELOAD</div><div class="lws-card-sub">Snap the phone down to reload.</div></div>' + toggleHtml('flickReload') + '</div>'
      ].join('');
    }
    if (activeSubTab === 'ALERTS') {
      return [
        '<div class="lws-sec-lbl">DELIVERY</div>',
        '<div class="lws-card"><div class="lws-card-title">NOTIFICATIONS</div>' + toggleHtml('notifications') + '</div>'
      ].join('');
    }
    if (activeSubTab === 'PRIVACY') {
      return [
        '<div class="lws-sec-lbl">DIAGNOSTICS</div>',
        '<div class="lws-card"><div><div class="lws-card-title">BUG REPORTS</div><div class="lws-card-sub">Gameplay, device and sensor data to fix bugs and improve the game. Never camera images.</div></div>' + toggleHtml('bugReports') + '</div>',
        '<div style="flex-shrink:0;"><button class="lws-btn-dark" style="min-width:240px;" onclick="window._lwsBtnTap();alert(\'Local bug report data cleared.\')">DELETE BUG REPORT DATA</button></div>',
        '<div class="lws-sec-lbl">POLICY &amp; ADS</div>',
        '<div class="lws-btn-row"><button class="lws-btn-dark" style="min-width:210px;" onclick="window._lwsBtnTap();window.open(\'privacy.html\',\'_blank\')">PRIVACY POLICY</button><button class="lws-btn-dark" style="min-width:210px;" onclick="window._lwsBtnTap();alert(\'Personalized ads are currently disabled.\')">AD PRIVACY OPTIONS</button></div>',
        '<div class="lws-sec-lbl">ACCOUNT DATA</div>',
        '<div style="flex-shrink:0;"><button class="lws-btn-dark" style="min-width:210px; color:#f87171;" onclick="window._lwsDeleteAccount()">DELETE ACCOUNT</button></div>'
      ].join('');
    }
    if (activeSubTab === 'HELP') {
      return [
        '<div class="lws-sec-lbl">CONTACT US</div>',
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;"><div style="font-size:17px; font-weight:800;">contact@lightwarsar.com</div><button class="lws-btn-dark" onclick="window._lwsBtnTap();navigator.clipboard && navigator.clipboard.writeText(\'contact@lightwarsar.com\'); alert(\'Email copied!\');">COPY EMAIL</button></div>',
        '<div class="lws-sec-lbl">3D MODEL ATTRIBUTIONS (SKETCHFAB CC-BY)</div>',
        '<div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;padding-right:4px;">' + renderCreditsHTML() + '</div>',
        '<div class="lws-sec-lbl">ABOUT</div>',
        '<div class="lws-btn-row"><button class="lws-btn-green" style="min-width:215px;" onclick="window._lwsBtnTap();alert(\'Thanks for rating Light Wars AR!\')">RATE LIGHT WARS</button><button class="lws-btn-dark" style="min-width:215px;" onclick="window._lwsBtnTap();alert(\'Terms of Service: Fair play & safety first.\')">TERMS OF SERVICE</button></div>',
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; flex-shrink:0;"><div style="font-size:14px; font-weight:700; color:#e2e8f0;">Map data © OpenStreetMap contributors</div><button class="lws-btn-dark" onclick="window._lwsBtnTap();window.open(\'https://openstreetmap.org\')">VIEW</button></div>'
      ].join('');
    }
  }

  function renderFullSettings() {
    injectSettingsCSS();
    let root = document.getElementById('lw-settings-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-settings-root';
      document.body.appendChild(root);
    }
    const tabs = ['ACCOUNT', 'SAFETY', 'GAME', 'ALERTS', 'PRIVACY', 'HELP'];
    const sidebarHtml = tabs.map(function (t) {
      return '<button class="lws-nav-btn ' + (activeSubTab === t ? 'active' : '') + '" onclick="window._lwsTab(\'' + t + '\')">' + ICONS[t] + '<span>' + t + '</span></button>';
    }).join('');

    root.innerHTML = [
      '<div class="lws-topbar"><div class="lws-title-grp"><button class="lws-back" onclick="window._lwsClose()">&lt;</button><div class="lws-heading">SETTINGS</div></div><div class="lws-ver">V8.0.4 (70) • SEASON 1</div></div>',
      '<div class="lws-main" id="lws-elastic-display">',
      '<div class="lws-sidebar" id="lws-sidebar-panel">' + sidebarHtml + '</div>',
      '<div class="lws-content" id="lws-scroll-panel">' + renderPanel() + '</div>',
      '</div>'
    ].join('');

    const mainDisplay = document.getElementById('lws-elastic-display');
    const sidebar = document.getElementById('lws-sidebar-panel');
    const panel = document.getElementById('lws-scroll-panel');

    if (panel) panel.scrollTop = 0;

    attachFullElastic(panel, mainDisplay);
    attachFullElastic(sidebar, mainDisplay);
  }

  window._lwsBtnTap = function () {
    playMenuTap('btn');
  };

  window._lwsTab = function (t) {
    playMenuTap('tab');
    activeSubTab = t;
    renderFullSettings();
  };

  window._lwsToggle = function (k) {
    st[k] = !st[k];
    saveState();
    playMenuTap(st[k] ? 'toggle_on' : 'toggle_off');
    renderFullSettings();
  };

  window._lwsOpenHud = function () {
    playMenuTap('btn');
    openHudCustomizer();
  };

  window._lwsEditName = function () {
    playMenuTap('btn');
    openEditNameModal();
  };

  window._lwsChangeLang = function () {
    playMenuTap('btn');
    openLanguageModal();
  };

  window._lwsDeleteAccount = function () {
    playMenuTap('btn');
    openDeleteConfirmModal();
  };

  window._lwsPickLang = function (code) {
    st.langCode = code;
    st.language = getLangLabelByCode(code);
    if (typeof window.setLanguage === 'function') {
      window.setLanguage(code);
    } else {
      localStorage.setItem('lwar2_lang', code);
    }
    if (typeof window.initOnboarding === 'function') {
      const lg = document.getElementById('lang-grid');
      if (lg) {
        lg.innerHTML = getLangList().map(function (l) {
          return '<div class="lang-item ' + (l.code === code ? 'selected' : '') + '" onclick="pickLang(\'' + l.code + '\')">' + l.label + '</div>';
        }).join('');
      }
    }
    saveState();
    playMenuTap('toggle_on');
    closeModalById('lws-lang-modal');
    renderFullSettings();
  };

  window._lwsClose = function () {
    playMenuTap('btn');
    closeModalById('lws-edit-name-modal');
    closeModalById('lws-lang-modal');
    closeModalById('lws-del-modal');
    closeModalById('lws-hud-editor');
    const root = document.getElementById('lw-settings-root');
    if (root) root.remove();
    if (typeof window._origSwitchLobbyTab === 'function') window._origSwitchLobbyTab('HOME');
  };

  function hookLobby() {
    if (typeof window.switchLobbyTab === 'function' && !window._lwsHooked) {
      window._lwsHooked = true;
      window._origSwitchLobbyTab = window.switchLobbyTab;
      window.switchLobbyTab = function (tab) {
        if (tab === 'SETTINGS') {
          syncFromMasterState();
          playMenuTap('btn');
          activeSubTab = 'ACCOUNT';
          renderFullSettings();
          return;
        }
        const root = document.getElementById('lw-settings-root');
        if (root) root.remove();
        window._origSwitchLobbyTab(tab);
      };
    }
  }

  hookLobby();
  window.addEventListener('load', hookLobby);
})();