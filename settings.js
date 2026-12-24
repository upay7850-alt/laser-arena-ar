/* settings.js - Laser Arena AR v4.0.4 (8-Control HUD Customizer incl. GADGET Button w/ Real SVG, Real Cloud Delete Account for Play Store, V4.0.4 Header, Gyro/Touch Sensitivity, TPP Camera & Sketchfab Credits Preserved) */
(function () {
  const S_KEY = 'lw_pro_settings_v1';
  const HUD_KEY = 'lw_hud_layout_v1';

  const DEFAULT_HUD = {
    aim:       { x: 7.5,  y: 83, scale: 1 },
    reload:    { x: 18.5, y: 84, scale: 1 },
    fire:      { x: 92,   y: 82, scale: 1 },
    gadget:    { x: 89.5, y: 63, scale: 1 },
    sprint:    { x: 12,   y: 44, scale: 1 },
    crouch:    { x: 79,   y: 87, scale: 1 },
    switchBtn: { x: 79,   y: 72, scale: 1 },
    joy:       { x: 11,   y: 62, scale: 1 }
  };

  const HUD_KEYS = ['aim', 'reload', 'fire', 'gadget', 'sprint', 'crouch', 'switchBtn', 'joy'];
  const HUD_LABELS = {
    aim: 'AIM', reload: 'RELOAD', fire: 'FIRE', gadget: 'GADGET',
    sprint: 'SPRINT', crouch: 'CROUCH', switchBtn: 'SWITCH', joy: 'JOYSTICK'
  };

  const DEFAULT_ARENA_CAM = { dist: 2.25, height: 1.62, shoulder: 0.58, pitchBias: 0.04 };

  const MODEL_CREDITS = [
    { item: 'SPARK-9 (Pistol)', title: 'Pistol', author: 'h1ggs', lic: 'CC Attribution' },
    { item: 'MAGNO-8 (Revolver)', title: 'Revolver Navy Colt S. 1851', author: 'Johan Pindeville', lic: 'CC Attribution' },
    { item: 'BLITZ-5 (SMG)', title: 'MP5', author: 'STALKER', lic: 'CC Attribution' },
    { item: 'KRONOS (AR)', title: 'M4A1-Carbine', author: 'The Unknown...', lic: 'CC Attribution' },
    { item: 'VOLTEX (SMG)', title: 'KRISS VECTOR', author: 'carolineblueeyes', lic: 'CC Attribution' },
    { item: 'BREAKER (Shotgun)', title: 'Fabarm SDASS Pro Forces', author: 'Javier Clemente García', lic: 'CC Attribution' },
    { item: 'SWARM-40 (SMG)', title: 'SMG_90', author: 'TORI106', lic: 'CC Attribution' },
    { item: 'SOLARIS (Archived Asset)', title: 'Scar - Fortnite Gun', author: 'Skyrush', lic: 'CC Attribution' },
    { item: 'DRONE (AR Solo)', title: 'UAV Drone Shop Props', author: 'KojfDiscord', lic: 'CC Attribution' },
    { item: 'ALPHA OPERATIVE (3D)', title: 'Stellar Operative Set Skin', author: 'Kenny Vertex', lic: 'CC Attribution' },
    { item: 'CYBER SHADOW (3D)', title: '2B Fanart 3D Model', author: 'spaceparmesan', lic: 'CC Attribution' }
  ];

  const FALLBACK_LANGS = [
    { code: 'hi', label: 'हिंदी' }, { code: 'en', label: 'English' }, { code: 'es', label: 'Español' },
    { code: 'pt', label: 'Português (Brasil)' }, { code: 'tr', label: 'Türkçe' }, { code: 'th', label: 'ไทย' },
    { code: 'id', label: 'Bahasa Indonesia' }, { code: 'ar', label: 'العربية' }, { code: 'ja', label: '日本語' },
    { code: 'ru', label: 'Русский' }, { code: 'de', label: 'Deutsch' }, { code: 'fr', label: 'Français' },
    { code: 'it', label: 'Italiano' }, { code: 'zh-CN', label: '简体中文' }, { code: 'zh-TW', label: '繁體中文' }
  ];

  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }
  function getLangList() {
    if (window.LW && window.LW.i18n && Array.isArray(window.LW.i18n.LANGUAGES)) return window.LW.i18n.LANGUAGES;
    if (typeof LANGUAGES !== 'undefined' && Array.isArray(LANGUAGES) && LANGUAGES.length > 0) return LANGUAGES;
    return FALLBACK_LANGS;
  }
  function getSavedLangCode() {
    if (window.LW && window.LW.state && window.LW.state.lang) return window.LW.state.lang;
    try { return localStorage.getItem('lwar2_lang') || 'hi'; } catch (e) { return 'hi'; }
  }
  function getLangLabelByCode(code) {
    const found = getLangList().find(function (l) { return l.code === code; });
    return found ? found.label : 'हिंदी';
  }
  function escHtml(str) {
    return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function getInitialUsername() {
    if (window.LW && window.LW.state && window.LW.state.name) return window.LW.state.name;
    try { return localStorage.getItem('lw_username') || 'Guest6484'; } catch (e) { return 'Guest6484'; }
  }
  function cloneDefaultHud() { return JSON.parse(JSON.stringify(DEFAULT_HUD)); }
  function loadHudLayout() {
    try {
      const raw = JSON.parse(localStorage.getItem(HUD_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return cloneDefaultHud();
      const out = {};
      HUD_KEYS.forEach(function (k) { out[k] = Object.assign({}, DEFAULT_HUD[k], raw[k] || {}); });
      return out;
    } catch (e) { return cloneDefaultHud(); }
  }
  function loadArenaCam() {
    if (window.LW && window.LW.state && window.LW.state.arenaCam) {
      return Object.assign({}, DEFAULT_ARENA_CAM, window.LW.state.arenaCam);
    }
    return Object.assign({}, DEFAULT_ARENA_CAM);
  }
  function getGadgetPreviewIcon() {
    const eqId = (window.LW && window.LW.state && window.LW.state.equippedFieldKit) || 'grenade';
    if (window.LW && window.LW.weapons && typeof window.LW.weapons.getGadgetSVG === 'function') {
      return '<div style="width:30px;height:36px;display:flex;align-items:center;justify-content:center;">' +
        window.LW.weapons.getGadgetSVG(eqId).replace('max-height:110px;', 'max-height:100%;height:100%;') + '</div>';
    }
    return '<span style="font-size:22px;">💣</span>';
  }

  const defaultState = {
    username: getInitialUsername(),
    haptics: true,
    hideFlashes: false,
    langCode: getSavedLangCode(),
    language: getLangLabelByCode(getSavedLangCode()),
    sound: true,
    flickReload: true,
    invertY: false,
    gyroEnabled: false,
    gyroSens: 1.0,
    gyroInvertY: false,
    touchSens: 1.0,
    notifications: false,
    bugReports: true
  };

  let savedLocal = {};
  try { savedLocal = JSON.parse(localStorage.getItem(S_KEY) || '{}'); } catch (e) {}
  let st = Object.assign({}, defaultState, savedLocal);

  function syncFromMasterState() {
    if (window.LW && window.LW.state) {
      const m = window.LW.state;
      if (m.name) st.username = m.name;
      if (typeof m.sound === 'boolean') st.sound = m.sound;
      if (typeof m.haptics === 'boolean') st.haptics = m.haptics;
      if (typeof m.hideFlashes === 'boolean') st.hideFlashes = m.hideFlashes;
      if (typeof m.flickReload === 'boolean') st.flickReload = m.flickReload;
      if (typeof m.invertY === 'boolean') st.invertY = m.invertY;
      if (typeof m.gyroEnabled === 'boolean') st.gyroEnabled = m.gyroEnabled;
      if (isFinite(Number(m.gyroSens)) && Number(m.gyroSens) > 0) st.gyroSens = clampNum(m.gyroSens, 0.2, 3.0, 1.0);
      if (typeof m.gyroInvertY === 'boolean') st.gyroInvertY = m.gyroInvertY;
      if (isFinite(Number(m.touchSens)) && Number(m.touchSens) > 0) st.touchSens = clampNum(m.touchSens, 0.3, 2.5, 1.0);
      if (typeof m.notifications === 'boolean') st.notifications = m.notifications;
      if (typeof m.bugReports === 'boolean') st.bugReports = m.bugReports;
    }
    st.gyroSens = clampNum(st.gyroSens, 0.2, 3.0, 1.0);
    st.touchSens = clampNum(st.touchSens, 0.3, 2.5, 1.0);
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
    if (st.haptics && navigator.vibrate) { try { navigator.vibrate(14); } catch (e) {} }
  }

  function saveState() {
    st.gyroSens = clampNum(st.gyroSens, 0.2, 3.0, 1.0);
    st.touchSens = clampNum(st.touchSens, 0.3, 2.5, 1.0);
    try {
      localStorage.setItem(S_KEY, JSON.stringify(st));
      localStorage.setItem('lw_username', st.username);
    } catch (e) {}

    if (window.LW && window.LW.state) {
      const m = window.LW.state;
      m.name = st.username; m.haptics = !!st.haptics; m.hideFlashes = !!st.hideFlashes;
      m.sound = !!st.sound; m.flickReload = !!st.flickReload; m.invertY = !!st.invertY;
      m.gyroEnabled = !!st.gyroEnabled; m.gyroSens = st.gyroSens; m.gyroInvertY = !!st.gyroInvertY;
      m.touchSens = st.touchSens; m.notifications = !!st.notifications; m.bugReports = !!st.bugReports;
      if (typeof window.LW.save === 'function') window.LW.save();
    }
    const chkSound = document.getElementById('chk-pause-sound'); if (chkSound) chkSound.checked = st.sound;
    const chkFlick = document.getElementById('chk-pause-flick'); if (chkFlick) chkFlick.checked = st.flickReload;
  }

  function showNotice(msg, title) {
    if (window.LW && window.LW.ui && typeof window.LW.ui.showAlert === 'function') window.LW.ui.showAlert(msg, title || 'SETTINGS');
    else alert(msg);
  }

  async function requestGyroAccess() {
    try {
      if (window.LW && window.LW.arena3d && typeof window.LW.arena3d.requestGyroPermission === 'function') return await window.LW.arena3d.requestGyroPermission();
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') return (await DeviceOrientationEvent.requestPermission()) === 'granted';
      return typeof DeviceOrientationEvent !== 'undefined';
    } catch (e) { return false; }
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
      '.lws-card-col { background: rgba(23,46,80,0.82); border: 1px solid rgba(148,163,184,0.25); padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%); }',
      '.lws-slider-row { display: grid; grid-template-columns: 1fr 56px; gap: 10px; align-items: center; }',
      '.lws-slider-row input[type="range"] { width: 100%; accent-color: #00e676; cursor: pointer; }',
      '.lws-slider-val { font-family: "Orbitron", sans-serif; font-size: 12px; font-weight: 800; color: #00e676; text-align: right; }',
      '.lws-card-title { font-size: 16px; font-weight: 800; letter-spacing: 0.8px; color: #ffffff; }',
      '.lws-card-sub { font-size: 13px; font-weight: 600; color: #cbd5e1; }',
      '.lws-username-val { font-size: 23px; font-weight: 800; font-style: italic; color: #fff; margin-top: 2px; }',
      '.lws-btn-green { background: #009e49; border: 1px solid #00e676; color: #fff; font-family: "Rajdhani", sans-serif; font-size: 14px; font-weight: 800; font-style: italic; letter-spacing: 1px; padding: 10px 20px; cursor: pointer; min-width: 155px; text-align: center; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%); }',
      '.lws-btn-dark { background: rgba(28,54,92,0.92); border: 1px solid rgba(148,163,184,0.35); color: #f8fafc; font-family: "Rajdhani", sans-serif; font-size: 14px; font-weight: 800; letter-spacing: 1px; padding: 10px 20px; cursor: pointer; min-width: 155px; text-align: center; clip-path: polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%); }',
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
      '.lws-hud-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 14px; background: rgba(6,16,36,0.92); border-bottom: 1.5px solid rgba(56,189,248,0.4); z-index: 10; flex-shrink: 0; flex-wrap: wrap; }',
      '.lws-hud-stage { position: relative; flex: 1; overflow: hidden; background: repeating-linear-gradient(0deg, rgba(56,189,248,0.06) 0 1px, transparent 1px 36px), repeating-linear-gradient(90deg, rgba(56,189,248,0.06) 0 1px, transparent 1px 36px); }',
      '.lws-hud-drag { position: absolute; cursor: grab; touch-action: none; display: flex; align-items: center; justify-content: center; }',
      '.lws-hud-drag.sel { outline: 2px dashed #00e676; outline-offset: 6px; filter: drop-shadow(0 0 10px rgba(0,230,118,0.55)); }'
    ].join('\n');
    const style = document.createElement('style'); style.id = 'lw-pro-settings-css'; style.textContent = css; document.head.appendChild(style);
  }

  function attachFullElastic(scrollEl, targetEl) {
    if (!scrollEl || !targetEl) return;
    let startY = 0, pullY = 0, isPulling = false;
    scrollEl.addEventListener('touchstart', function (e) { if (e.touches.length !== 1 || (e.target && e.target.tagName === 'INPUT')) return; startY = e.touches[0].clientY; pullY = 0; isPulling = false; targetEl.style.transition = 'none'; }, { passive: true });
    scrollEl.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1 || (e.target && e.target.tagName === 'INPUT')) return;
      const deltaY = e.touches[0].clientY - startY, atTop = scrollEl.scrollTop <= 0, atBottom = Math.ceil(scrollEl.scrollTop + scrollEl.clientHeight) >= scrollEl.scrollHeight;
      if (scrollEl.scrollHeight <= scrollEl.clientHeight || (atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
        isPulling = true; const sign = deltaY < 0 ? -1 : 1, absD = Math.abs(deltaY); pullY = sign * (absD * 0.42) / (1 + absD * 0.0025); targetEl.style.transform = 'translate3d(0, ' + pullY + 'px, 0)';
      } else if (isPulling) { pullY = 0; targetEl.style.transform = 'translate3d(0, 0, 0)'; isPulling = false; }
    }, { passive: true });
    function snapBack() { if (!isPulling && pullY === 0) return; targetEl.style.transition = 'transform 0.48s cubic-bezier(0.22, 1.35, 0.36, 1)'; targetEl.style.transform = 'translate3d(0, 0, 0)'; pullY = 0; isPulling = false; }
    scrollEl.addEventListener('touchend', snapBack, { passive: true }); scrollEl.addEventListener('touchcancel', snapBack, { passive: true });
  }

  const ICONS = {
    ACCOUNT: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 20c1.5-4 12.5-4 14 0"/></svg>',
    SAFETY: '<svg viewBox="0 0 24 24"><path d="M12 3L2 20h20L12 3zm0 6v5m0 3h.01"/></svg>',
    GAME: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.15H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    ALERTS: '<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    PRIVACY: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    HELP: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4h.01"/></svg>'
  };

  function toggleHtml(key) { return '<div class="lws-toggle ' + (st[key] ? 'on' : '') + '" onclick="window._lwsToggle(\'' + key + '\')"><div class="lws-toggle-knob"></div></div>'; }
  function closeModalById(id) { const m = document.getElementById(id); if (m) m.remove(); }
  function keepLandscapeFullscreen() { if (window.LW && window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') window.LW.ui.forceLandscapeLock(); }

  function openHudCustomizer() {
    closeModalById('lws-hud-editor');
    let draft = loadHudLayout(), selKey = 'fire';
    const iconRound = 'width:48px;height:48px;border-radius:50%;background:rgba(12,20,36,0.72);border:2px solid rgba(255,255,255,0.82);display:flex;align-items:center;justify-content:center;color:#fff;';
    const circleBtn = 'width:76px;height:76px;border-radius:50%;background:rgba(12,22,42,0.58);border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;';

    const wrap = document.createElement('div');
    wrap.id = 'lws-hud-editor';
    wrap.innerHTML = [
      '<div class="lws-hud-bar">',
      '<div style="display:flex;align-items:center;gap:8px;"><span id="lwh-sel-lbl" style="font-family:Orbitron,sans-serif;font-size:13px;font-weight:900;color:#00e676;">FIRE</span>',
      '<button class="lws-btn-dark" id="lwh-p-thumb" style="min-width:auto;padding:4px 8px;font-size:10px;">DEFAULT</button>',
      '<button class="lws-btn-dark" id="lwh-p-claw3" style="min-width:auto;padding:4px 8px;font-size:10px;">3-CLAW</button>',
      '<button class="lws-btn-dark" id="lwh-p-claw4" style="min-width:auto;padding:4px 8px;font-size:10px;">4-CLAW</button></div>',
      '<div style="display:flex;align-items:center;gap:8px;flex:1;max-width:230px;"><span style="font-size:12px;font-weight:900;color:#38bdf8;">SIZE</span><input id="lwh-size" type="range" min="65" max="170" value="100" style="flex:1;accent-color:#00e676;cursor:pointer;" /><span id="lwh-size-val" style="font-size:12px;font-weight:900;min-width:38px;">100%</span></div>',
      '<div style="display:flex;gap:6px;"><button class="lws-btn-dark" id="lwh-reset" style="min-width:auto;padding:6px 10px;font-size:11px;">RESET</button><button class="lws-btn-dark" id="lwh-cancel" style="min-width:auto;padding:6px 10px;font-size:11px;">CANCEL</button><button class="lws-btn-green" id="lwh-save" style="min-width:auto;padding:6px 14px;font-size:11px;">SAVE</button></div></div>',
      '<div class="lws-hud-stage" id="lwh-stage">',
      '<div style="position:absolute;top:44%;left:51%;transform:translate(-50%,-50%);width:18px;height:18px;border:1.5px dashed rgba(255,255,255,0.45);border-radius:50%;pointer-events:none;"></div>',
      '<div style="position:absolute;top:6px;left:50%;transform:translateX(-50%);font-size:10.5px;color:#7dd3fc;font-weight:800;pointer-events:none;white-space:nowrap;">DRAG ANY ICON, GADGET OR JOYSTICK • RESIZE WITH SLIDER</div>',
      '<div class="lws-hud-drag" id="lwh-btn-joy"><div style="width:118px;height:118px;border-radius:50%;background:rgba(10,18,32,0.55);border:2px solid rgba(255,255,255,0.55);position:relative;"><div style="position:absolute;top:50%;left:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:rgba(255,255,255,0.48);border:2px solid #fff;"></div></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-sprint"><div style="' + iconRound + '"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="14" cy="4.5" r="2"/><path d="M10 9l3-1 3 3-3 3 3 6"/><path d="M10 9l-3 3"/><path d="M11 14l-4 5"/><path d="M4 10h3M3 14h3"/></svg></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-crouch"><div style="' + iconRound + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="5.5" r="2"/><path d="M9 10h6l2 4-4 2v4"/><path d="M9 10l-2 5 4 2"/></svg></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-switchBtn"><div style="' + iconRound + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 3l4 4-4 4"/><path d="M20 7H8"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h12"/></svg></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-gadget"><div style="position:relative;width:54px;height:54px;border-radius:50%;background:rgba(12,26,52,0.82);border:2px solid #38bdf8;display:flex;align-items:center;justify-content:center;"><span style="position:absolute;left:-15px;top:50%;transform:translateY(-50%);font-size:10px;font-weight:900;color:#7dd3fc;">◀</span>' + getGadgetPreviewIcon() + '<span style="position:absolute;right:-2px;bottom:-2px;min-width:17px;height:17px;border-radius:999px;background:#041028;border:1.5px solid #38bdf8;font-size:9px;font-weight:900;color:#fff;display:flex;align-items:center;justify-content:center;">2</span></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-aim"><div style="' + circleBtn + '"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-reload"><div style="' + iconRound + 'width:52px;height:52px;"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg></div></div>',
      '<div class="lws-hud-drag" id="lwh-btn-fire"><div style="' + circleBtn + 'background:rgba(0,168,79,0.28);border-color:#00e676;"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M8 20v-7l2-5V3h4v5l2 5v7H8zm2-9h4v7h-4v-7z"/></svg></div></div></div>'
    ].join('');
    document.body.appendChild(wrap);

    const stage = document.getElementById('lwh-stage'), slider = document.getElementById('lwh-size'), sizeLbl = document.getElementById('lwh-size-val'), selLbl = document.getElementById('lwh-sel-lbl');
    function applyVisuals() {
      HUD_KEYS.forEach(function (k) {
        const el = document.getElementById('lwh-btn-' + k); if (!el) return;
        const cfg = draft[k]; el.style.left = cfg.x.toFixed(1) + '%'; el.style.top = cfg.y.toFixed(1) + '%';
        el.style.transform = 'translate(-50%, -50%) scale(' + cfg.scale.toFixed(2) + ')'; el.classList.toggle('sel', selKey === k);
      });
      const pct = Math.round(draft[selKey].scale * 100); slider.value = String(pct); sizeLbl.textContent = pct + '%'; selLbl.textContent = HUD_LABELS[selKey] || selKey.toUpperCase();
    }
    let draggingKey = null;
    HUD_KEYS.forEach(function (k) {
      const el = document.getElementById('lwh-btn-' + k); if (!el) return;
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); selKey = k; draggingKey = k; playMenuTap('tip'); applyVisuals(); });
    });
    stage.addEventListener('pointermove', function (e) {
      if (!draggingKey) return; const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return;
      const rot = window.innerHeight > window.innerWidth;
      const xp = rot ? (((e.clientY - r.top) / r.height) * 100) : (((e.clientX - r.left) / r.width) * 100);
      const yp = rot ? (((r.right - e.clientX) / r.width) * 100) : (((e.clientY - r.top) / r.height) * 100);
      draft[draggingKey].x = clampNum(xp, 5, 95, draft[draggingKey].x); draft[draggingKey].y = clampNum(yp, 10, 92, draft[draggingKey].y); applyVisuals();
    });
    function stopDrag() { draggingKey = null; }
    window.addEventListener('pointerup', stopDrag); window.addEventListener('pointercancel', stopDrag);
    slider.oninput = function () { draft[selKey].scale = Number(this.value) / 100; applyVisuals(); };
    document.getElementById('lwh-p-thumb').onclick = function () { playMenuTap('tip'); draft = cloneDefaultHud(); applyVisuals(); };
    document.getElementById('lwh-p-claw3').onclick = function () { playMenuTap('tip'); draft = Object.assign(cloneDefaultHud(), { fire: { x: 14, y: 24, scale: 1.15 }, aim: { x: 88, y: 74, scale: 1.0 }, reload: { x: 76, y: 86, scale: 1.0 }, gadget: { x: 88, y: 52, scale: 1.0 }, joy: { x: 13, y: 72, scale: 1.0 }, sprint: { x: 13, y: 48, scale: 1.0 } }); applyVisuals(); };
    document.getElementById('lwh-p-claw4').onclick = function () { playMenuTap('tip'); draft = Object.assign(cloneDefaultHud(), { fire: { x: 14, y: 24, scale: 1.18 }, aim: { x: 86, y: 24, scale: 1.12 }, reload: { x: 86, y: 84, scale: 1.0 }, gadget: { x: 88, y: 58, scale: 1.0 }, joy: { x: 13, y: 72, scale: 1.0 }, sprint: { x: 13, y: 48, scale: 1.0 } }); applyVisuals(); };
    document.getElementById('lwh-reset').onclick = function () { playMenuTap('toggle_off'); draft = cloneDefaultHud(); applyVisuals(); };
    document.getElementById('lwh-cancel').onclick = function () { playMenuTap('btn'); window.removeEventListener('pointerup', stopDrag); window.removeEventListener('pointercancel', stopDrag); wrap.remove(); };
    document.getElementById('lwh-save').onclick = function () {
      playMenuTap('toggle_on'); try { localStorage.setItem(HUD_KEY, JSON.stringify(draft)); } catch (e) {}
      if (window.LW && window.LW.state) { window.LW.state.hudLayout = draft; if (typeof window.LW.save === 'function') window.LW.save(); }
      window.removeEventListener('pointerup', stopDrag); window.removeEventListener('pointercancel', stopDrag); wrap.remove();
    };
    applyVisuals();
  }

  function openArenaCamCustomizer() {
    closeModalById('lws-cam-modal');
    let draft = loadArenaCam();
    const modal = document.createElement('div');
    modal.id = 'lws-cam-modal'; modal.className = 'lws-modal-bg'; modal.style.zIndex = '100005';
    modal.innerHTML = [
      '<div class="lws-modal-box" style="max-width:600px;width:96%;max-height:92dvh;overflow-y:auto;">',
      '<div class="lws-modal-head"><span class="lws-modal-title">CLASH 3D CAMERA (TPP)</span><button class="lws-modal-x" id="lwcam-x">✕</button></div>',
      '<div style="display:grid;grid-template-columns:170px 1fr;gap:16px;align-items:center;margin-bottom:14px;">',
      '<div id="lwcam-prev" style="height:175px;background:radial-gradient(circle,#1e3a6d 0%,#061329 100%);border:1px solid rgba(56,189,248,0.4);position:relative;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;">',
      '<div id="lwcam-prev-lbl" style="position:absolute;top:6px;left:6px;right:6px;text-align:center;font-size:10px;font-weight:900;color:#00e676;"></div>',
      '<svg id="lwcam-svg" viewBox="0 0 120 180" style="width:120px;height:165px;transition:transform 0.14s ease-out;"><circle cx="60" cy="42" r="16" fill="#38bdf8" stroke="#fff" stroke-width="2"/><path d="M36,64 L84,64 L78,122 L42,122 Z" fill="#0284c7" stroke="#fff" stroke-width="2"/><rect x="44" y="122" width="12" height="44" fill="#1e293b"/><rect x="64" y="122" width="12" height="44" fill="#1e293b"/></svg></div>',
      '<div style="display:flex;flex-direction:column;gap:10px;">',
      '<div><div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:2px;"><span>DISTANCE</span><span id="lwcam-d-val" style="color:#38bdf8;"></span></div><input id="lwcam-d" type="range" min="135" max="420" value="225" style="width:100%;accent-color:#00e676;" /></div>',
      '<div><div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:2px;"><span>HEIGHT</span><span id="lwcam-h-val" style="color:#38bdf8;"></span></div><input id="lwcam-h" type="range" min="135" max="220" value="162" style="width:100%;accent-color:#00e676;" /></div>',
      '<div><div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:2px;"><span>SHOULDER SIDE</span><span id="lwcam-s-val" style="color:#38bdf8;"></span></div><input id="lwcam-s" type="range" min="25" max="100" value="58" style="width:100%;accent-color:#00e676;" /></div>',
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:2px;"><button class="lws-btn-dark" id="lwcam-p-back" style="min-width:auto;flex:1;padding:6px 8px;font-size:11px;">CLOSE BACK</button><button class="lws-btn-dark" id="lwcam-p-tac" style="min-width:auto;flex:1;padding:6px 8px;font-size:11px;">TACTICAL</button><button class="lws-btn-dark" id="lwcam-p-wide" style="min-width:auto;flex:1;padding:6px 8px;font-size:11px;">WIDE</button></div></div></div>',
      '<div style="display:flex;gap:10px;justify-content:flex-end;"><button class="lws-btn-dark" id="lwcam-cancel" style="min-width:110px;padding:9px 14px;">CANCEL</button><button class="lws-btn-green" id="lwcam-save" style="min-width:130px;padding:9px 18px;">SAVE CAMERA</button></div></div>'
    ].join('');
    document.body.appendChild(modal);
    const dIn = document.getElementById('lwcam-d'), hIn = document.getElementById('lwcam-h'), sIn = document.getElementById('lwcam-s');
    const dLbl = document.getElementById('lwcam-d-val'), hLbl = document.getElementById('lwcam-h-val'), sLbl = document.getElementById('lwcam-s-val');
    const prevSvg = document.getElementById('lwcam-svg'), prevLbl = document.getElementById('lwcam-prev-lbl');
    function syncUI() {
      dIn.value = String(Math.round(draft.dist * 100)); hIn.value = String(Math.round(draft.height * 100)); sIn.value = String(Math.round(draft.shoulder * 100));
      dLbl.textContent = draft.dist.toFixed(2) + ' M'; hLbl.textContent = draft.height.toFixed(2) + ' M'; sLbl.textContent = draft.shoulder.toFixed(2) + ' M';
      prevSvg.style.transform = 'translate(' + (-(draft.shoulder - 0.5) * 28).toFixed(1) + 'px,' + ((draft.height - 1.60) * 42).toFixed(1) + 'px) scale(' + clampNum(2.25 / draft.dist, 0.65, 2.15, 1).toFixed(2) + ')';
      prevLbl.textContent = draft.dist <= 1.85 ? 'CLOSE BACK' : (draft.dist >= 3.1 ? 'FULL BODY WIDE' : 'TACTICAL DEFAULT');
    }
    dIn.oninput = function () { draft.dist = Number(this.value) / 100; syncUI(); };
    hIn.oninput = function () { draft.height = Number(this.value) / 100; syncUI(); };
    sIn.oninput = function () { draft.shoulder = Number(this.value) / 100; syncUI(); };
    document.getElementById('lwcam-p-back').onclick = function () { playMenuTap('tip'); draft = { dist: 1.55, height: 1.56, shoulder: 0.54, pitchBias: 0.04 }; syncUI(); };
    document.getElementById('lwcam-p-tac').onclick = function () { playMenuTap('tip'); draft = Object.assign({}, DEFAULT_ARENA_CAM); syncUI(); };
    document.getElementById('lwcam-p-wide').onclick = function () { playMenuTap('tip'); draft = { dist: 3.45, height: 1.85, shoulder: 0.72, pitchBias: 0.04 }; syncUI(); };
    function close() { playMenuTap('btn'); closeModalById('lws-cam-modal'); }
    document.getElementById('lwcam-x').onclick = close; document.getElementById('lwcam-cancel').onclick = close;
    document.getElementById('lwcam-save').onclick = function () { playMenuTap('toggle_on'); if (window.LW && window.LW.state) { window.LW.state.arenaCam = Object.assign({}, draft); if (typeof window.LW.save === 'function') window.LW.save(); } closeModalById('lws-cam-modal'); };
    syncUI();
  }

  function openEditNameModal() {
    closeModalById('lws-edit-name-modal');
    const modal = document.createElement('div'); modal.id = 'lws-edit-name-modal'; modal.className = 'lws-modal-bg';
    modal.innerHTML = '<div class="lws-modal-box" style="max-width:420px;"><div class="lws-modal-head"><span class="lws-modal-title">EDIT USERNAME</span><button class="lws-modal-x" id="lws-name-x">✕</button></div><div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:8px;">Enter your callsign (max 16 characters):</div><input type="text" id="lws-name-inp" class="lws-name-input" data-no-fs="1" maxlength="16" autocomplete="off" spellcheck="false" /><div style="display:flex;gap:10px;justify-content:flex-end;"><button class="lws-btn-dark" style="min-width:110px;padding:8px 14px;" id="lws-name-cancel">CANCEL</button><button class="lws-btn-green" style="min-width:120px;padding:8px 16px;" id="lws-name-save">SAVE</button></div></div>';
    document.body.appendChild(modal);
    const inp = document.getElementById('lws-name-inp'); inp.value = st.username; setTimeout(function () { inp.focus(); inp.select(); }, 50);
    function commit() { playMenuTap('toggle_on'); const val = inp.value.trim().slice(0, 16); if (val) { st.username = val; saveState(); } closeModalById('lws-edit-name-modal'); setTimeout(keepLandscapeFullscreen, 120); renderFullSettings(); }
    function cancel() { playMenuTap('btn'); closeModalById('lws-edit-name-modal'); setTimeout(keepLandscapeFullscreen, 120); }
    document.getElementById('lws-name-x').onclick = cancel; document.getElementById('lws-name-cancel').onclick = cancel; document.getElementById('lws-name-save').onclick = commit;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') commit(); });
  }

  function openLanguageModal() {
    closeModalById('lws-lang-modal');
    const langs = getLangList(), curCode = getSavedLangCode();
    const grid = langs.map(function (l) { return '<button class="lws-lang-btn ' + (l.code === curCode ? 'active' : '') + '" onclick="window._lwsPickLang(\'' + l.code + '\')">' + escHtml(l.label) + '</button>'; }).join('');
    const modal = document.createElement('div'); modal.id = 'lws-lang-modal'; modal.className = 'lws-modal-bg';
    modal.innerHTML = '<div class="lws-modal-box" style="max-width:600px;"><div class="lws-modal-head"><span class="lws-modal-title">LANGUAGE (' + langs.length + ')</span><button class="lws-modal-x" id="lws-lang-x">✕</button></div><div class="lws-lang-grid">' + grid + '</div></div>';
    document.body.appendChild(modal);
    document.getElementById('lws-lang-x').onclick = function () { playMenuTap('btn'); closeModalById('lws-lang-modal'); };
  }

  function openDeleteConfirmModal() {
    closeModalById('lws-del-modal');
    const isGoogle = isCloudGoogleSignedIn();
    const modal = document.createElement('div'); modal.id = 'lws-del-modal'; modal.className = 'lws-modal-bg';
    modal.innerHTML = '<div class="lws-modal-box" style="max-width:440px;border-color:#ef4444;"><div class="lws-modal-head"><span class="lws-modal-title" style="color:#f87171;">DELETE ACCOUNT</span><button class="lws-modal-x" id="lws-del-x">✕</button></div><div style="font-size:14.5px;font-weight:700;color:#e2e8f0;margin-bottom:16px;line-height:1.45;">' + (isGoogle ? 'यह आपका Google क्लाउड प्रोफ़ाइल, कॉइन्स, स्किन्स, फ्रेंड लिस्ट, लीडरबोर्ड स्कोर और इस फ़ोन का सारा डेटा हमेशा के लिए डिलीट कर देगा। क्या आप पक्का हैं?' : 'Reset all local account data, coins, weapons, and progress?') + '</div><div style="display:flex;gap:10px;justify-content:flex-end;"><button class="lws-btn-dark" style="min-width:110px;padding:8px 14px;" id="lws-del-no">CANCEL</button><button class="lws-btn-dark" style="min-width:130px;padding:8px 16px;background:#dc2626;border-color:#f87171;color:#fff;" id="lws-del-yes">DELETE</button></div></div>';
    document.body.appendChild(modal);
    const btnNo = document.getElementById('lws-del-no'), btnYes = document.getElementById('lws-del-yes'), btnX = document.getElementById('lws-del-x');
    function close() { playMenuTap('btn'); closeModalById('lws-del-modal'); }
    btnX.onclick = close; btnNo.onclick = close;
    btnYes.onclick = async function () {
      playMenuTap('toggle_off');
      if (isGoogle) {
        const B = window.LW && window.LW.backend;
        if (B && typeof B.deleteMyAccount === 'function') {
          btnYes.disabled = true; btnNo.disabled = true; btnX.disabled = true; btnYes.textContent = 'DELETING...';
          const res = await B.deleteMyAccount();
          if (res && res.ok) {
            if (window.LW && typeof window.LW.resetAllData === 'function') window.LW.resetAllData();
            else { try { localStorage.clear(); } catch (e) {} location.reload(); }
            return;
          }
          btnYes.disabled = false; btnNo.disabled = false; btnX.disabled = false; btnYes.textContent = 'DELETE';
          showNotice('क्लाउड डेटा अभी डिलीट नहीं हो सका (' + ((res && res.reason) || 'NETWORK') + ')। कृपया इंटरनेट जाँचकर दोबारा प्रयास करें।', 'DELETE ACCOUNT');
          return;
        }
        showNotice('Cloud Account Deletion उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें।', 'DELETE ACCOUNT');
        return;
      }
      if (window.LW && typeof window.LW.resetAllData === 'function') window.LW.resetAllData();
      else { try { localStorage.clear(); } catch (e) {} location.reload(); }
    };
  }

  function renderCreditsHTML() {
    return MODEL_CREDITS.map(function (c) {
      return '<div style="background:rgba(12,28,54,0.72);border:1px solid rgba(148,163,184,0.22);padding:8px 12px;display:flex;justify-content:space-between;align-items:center;"><div><div style="font-size:13px;font-weight:800;color:#38bdf8;">' + escHtml(c.item) + '</div><div style="font-size:11px;color:#cbd5e1;">"' + escHtml(c.title) + '" by <b style="color:#fff;">' + escHtml(c.author) + '</b></div></div><span style="font-size:10px;font-weight:900;color:#00e676;background:rgba(0,230,118,0.14);padding:2px 8px;">' + escHtml(c.lic) + '</span></div>';
    }).join('');
  }

  function isCloudGoogleSignedIn() {
    const B = window.LW && window.LW.backend;
    if (B && typeof B.isSignedIn === 'function' && B.isSignedIn()) return true;
    return !!(window.LW && window.LW.state && window.LW.state.authProvider === 'google');
  }

  function renderPanel() {
    const isGoogle = isCloudGoogleSignedIn();
    const userEmail = window.LW && window.LW.state && window.LW.state.email;

    if (activeSubTab === 'ACCOUNT') {
      return [
        '<div class="lws-card"><div><div class="lws-sec-lbl">USERNAME</div><div class="lws-username-val">' + escHtml(st.username) + '</div></div><button class="lws-btn-green" onclick="window._lwsEditName()">EDIT USERNAME</button></div>',
        '<div class="lws-sec-lbl">SESSION</div>',
        '<div class="lws-card"><div style="color:' + (isGoogle ? '#00e676' : '#f87171') + '; font-size:16px; font-weight:800; letter-spacing:1px;">' + (isGoogle ? ('GOOGLE: ' + escHtml(userEmail || 'LINKED')) : 'GUEST PROFILE (LOCAL ONLY)') + '</div>' +
          (isGoogle ? '<button class="lws-btn-dark" id="lws-signout-btn" style="border-color:#f87171;color:#fca5a5;" onclick="window._lwsSignOut()">SIGN OUT</button>' : '<button class="lws-btn-dark" id="lws-signout-btn" onclick="window._lwsSignOut()">RESET GUEST</button>') +
        '</div>',
        '<div style="font-size:14px; font-weight:700; color:#e2e8f0; margin-top:2px; flex-shrink:0;">' + (isGoogle ? 'Your progress, coins, skins and friends are synced with Google Cloud.' : 'Link Google to save your progress to cloud across phones.') + '</div>',
        '<div class="lws-btn-row">' +
          (isGoogle ? '<button class="lws-btn-green" style="opacity:0.9;" onclick="window._lwsLinkGoogle()">GOOGLE LINKED ✓</button>' : '<button class="lws-btn-green" id="lws-link-google-btn" onclick="window._lwsLinkGoogle()">LINK GOOGLE</button>') +
          '<button class="lws-btn-dark" onclick="window._lwsBtnTap();window._lwsNotice(\'Apple ID linking coming soon!\')">LINK APPLE</button>' +
        '</div>',
        '<div class="lws-sec-lbl">PURCHASES</div>',
        '<div class="lws-card" style="min-height:46px;"><span class="lws-card-sub">Play Store &amp; Supabase purchase sync ready.</span></div>'
      ].join('');
    }
    if (activeSubTab === 'SAFETY') {
      return [
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;"><div class="lws-sec-lbl" style="font-size:15px; color:#fff;">SAFETY RULES</div><button class="lws-btn-dark" onclick="window._lwsBtnTap();">VIEW</button></div>',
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
        '<div class="lws-sec-lbl">CONTROLS &amp; CAMERA</div>',
        '<div class="lws-card"><div><div class="lws-card-title">CUSTOMIZE BUTTONS (CLAW)</div><div class="lws-card-sub">Move &amp; resize FIRE, AIM, RELOAD, GADGET, SPRINT, CROUCH, SWITCH &amp; JOYSTICK.</div></div><button class="lws-btn-green" onclick="window._lwsOpenHud()">CUSTOMIZE</button></div>',
        '<div class="lws-card"><div><div class="lws-card-title">CLASH 3D CAMERA (TPP)</div><div class="lws-card-sub">Adjust camera distance, height &amp; shoulder.</div></div><button class="lws-btn-green" onclick="window._lwsOpenCam()">ADJUST CAMERA</button></div>',
        '<div class="lws-card"><div><div class="lws-card-title">INVERT Y-AXIS (CLASH 3D)</div><div class="lws-card-sub">Reverse vertical up/down aiming direction.</div></div>' + toggleHtml('invertY') + '</div>',
        '<div class="lws-card"><div><div class="lws-card-title">FLICK TO RELOAD</div><div class="lws-card-sub">Snap the phone down to reload.</div></div>' + toggleHtml('flickReload') + '</div>',
        '<div class="lws-sec-lbl">GYROSCOPE &amp; SENSITIVITY (CLASH 3D)</div>',
        '<div class="lws-card"><div><div class="lws-card-title">GYROSCOPE AIM</div><div class="lws-card-sub">Tilt phone to fine-aim in Clash 3D (requires HTTPS sensor permission on iOS).</div></div><div class="lws-toggle ' + (st.gyroEnabled ? 'on' : '') + '" onclick="window._lwsToggleGyro()"><div class="lws-toggle-knob"></div></div></div>',
        '<div class="lws-card-col"><div class="lws-card-title">GYROSCOPE SENSITIVITY</div><div class="lws-slider-row"><input id="lws-gyro-sens" type="range" min="20" max="300" step="5" value="' + Math.round(st.gyroSens * 100) + '" /><span class="lws-slider-val" id="lws-gyro-sens-val">' + st.gyroSens.toFixed(2) + 'x</span></div></div>',
        '<div class="lws-card"><div><div class="lws-card-title">GYRO INVERT Y-AXIS</div><div class="lws-card-sub">Reverse vertical tilt direction for gyroscope.</div></div>' + toggleHtml('gyroInvertY') + '</div>',
        '<div class="lws-card-col"><div class="lws-card-title">TOUCH / CAMERA SENSITIVITY</div><div class="lws-slider-row"><input id="lws-touch-sens" type="range" min="30" max="250" step="5" value="' + Math.round(st.touchSens * 100) + '" /><span class="lws-slider-val" id="lws-touch-sens-val">' + st.touchSens.toFixed(2) + 'x</span></div></div>',
        '<div class="lws-btn-row"><button class="lws-btn-dark" onclick="window._lwsRecalGyro()">RECALIBRATE GYRO</button><button class="lws-btn-dark" onclick="window._lwsResetSens()">RESET SENSITIVITY (1.00x)</button></div>'
      ].join('');
    }
    if (activeSubTab === 'ALERTS') return ['<div class="lws-sec-lbl">DELIVERY</div>', '<div class="lws-card"><div class="lws-card-title">NOTIFICATIONS</div>' + toggleHtml('notifications') + '</div>'].join('');
    if (activeSubTab === 'PRIVACY') {
      return [
        '<div class="lws-sec-lbl">DIAGNOSTICS</div>',
        '<div class="lws-card"><div><div class="lws-card-title">BUG REPORTS</div><div class="lws-card-sub">Gameplay, device and sensor data to fix bugs. Never camera images.</div></div>' + toggleHtml('bugReports') + '</div>',
        '<div style="flex-shrink:0;"><button class="lws-btn-dark" style="min-width:240px;" onclick="window._lwsBtnTap();window._lwsNotice(\'Local bug report data cleared.\')">DELETE BUG REPORT DATA</button></div>',
        '<div class="lws-sec-lbl">POLICY &amp; ADS</div>',
        '<div class="lws-btn-row"><button class="lws-btn-dark" style="min-width:210px;" onclick="window._lwsBtnTap();window.open(\'privacy.html\',\'_blank\')">PRIVACY POLICY</button><button class="lws-btn-dark" style="min-width:210px;" onclick="window._lwsBtnTap();window._lwsNotice(\'Personalized ads are currently disabled.\')">AD PRIVACY OPTIONS</button></div>',
        '<div class="lws-sec-lbl">ACCOUNT DATA</div>',
        '<div style="flex-shrink:0;"><button class="lws-btn-dark" style="min-width:210px; color:#f87171; border-color:#ef4444;" onclick="window._lwsDeleteAccount()">DELETE ACCOUNT</button></div>'
      ].join('');
    }
    return [
      '<div class="lws-sec-lbl">CONTACT US</div>',
      '<div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;"><div style="font-size:17px; font-weight:800;">contact@laserarenaar.com</div><button class="lws-btn-dark" onclick="window._lwsBtnTap();if(navigator.clipboard)navigator.clipboard.writeText(\'contact@laserarenaar.com\').catch(function(){});window._lwsNotice(\'Email copied!\');">COPY EMAIL</button></div>',
      '<div class="lws-sec-lbl">3D MODEL ATTRIBUTIONS (SKETCHFAB CC-BY)</div>',
      '<div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;padding-right:4px;">' + renderCreditsHTML() + '</div>',
      '<div class="lws-sec-lbl">ABOUT</div>',
      '<div class="lws-btn-row"><button class="lws-btn-green" style="min-width:215px;" onclick="window._lwsBtnTap();window._lwsNotice(\'Thanks for rating Laser Arena AR!\')">RATE LASER ARENA AR</button><button class="lws-btn-dark" style="min-width:215px;" onclick="window._lwsBtnTap();window._lwsNotice(\'Terms of Service: Fair play & safety first.\')">TERMS OF SERVICE</button></div>'
    ].join('');
  }

  function bindSensitivitySliders() {
    const gs = document.getElementById('lws-gyro-sens'), gv = document.getElementById('lws-gyro-sens-val');
    if (gs) { gs.oninput = function () { st.gyroSens = clampNum(Number(this.value) / 100, 0.2, 3.0, 1.0); if (gv) gv.textContent = st.gyroSens.toFixed(2) + 'x'; }; gs.onchange = function () { saveState(); playMenuTap('tip'); }; }
    const ts = document.getElementById('lws-touch-sens'), tv = document.getElementById('lws-touch-sens-val');
    if (ts) { ts.oninput = function () { st.touchSens = clampNum(Number(this.value) / 100, 0.3, 2.5, 1.0); if (tv) tv.textContent = st.touchSens.toFixed(2) + 'x'; }; ts.onchange = function () { saveState(); playMenuTap('tip'); }; }
  }

  function renderFullSettings() {
    injectSettingsCSS();
    let root = document.getElementById('lw-settings-root');
    if (!root) { root = document.createElement('div'); root.id = 'lw-settings-root'; document.body.appendChild(root); }
    const tabs = ['ACCOUNT', 'SAFETY', 'GAME', 'ALERTS', 'PRIVACY', 'HELP'];
    const sidebarHtml = tabs.map(function (t) { return '<button class="lws-nav-btn ' + (activeSubTab === t ? 'active' : '') + '" onclick="window._lwsTab(\'' + t + '\')">' + ICONS[t] + '<span>' + t + '</span></button>'; }).join('');
    root.innerHTML = ['<div class="lws-topbar"><div class="lws-title-grp"><button class="lws-back" onclick="window._lwsClose()">&lt;</button><div class="lws-heading">SETTINGS</div></div><div class="lws-ver">V4.0.4 • LASER ARENA AR • SEASON 1</div></div>', '<div class="lws-main" id="lws-elastic-display"><div class="lws-sidebar" id="lws-sidebar-panel">' + sidebarHtml + '</div><div class="lws-content" id="lws-scroll-panel">' + renderPanel() + '</div></div>'].join('');
    bindSensitivitySliders();
    const mainDisplay = document.getElementById('lws-elastic-display'), sidebar = document.getElementById('lws-sidebar-panel'), panel = document.getElementById('lws-scroll-panel');
    if (panel) panel.scrollTop = 0; attachFullElastic(panel, mainDisplay); attachFullElastic(sidebar, mainDisplay);
  }

  function openSettings() { syncFromMasterState(); playMenuTap('btn'); activeSubTab = 'ACCOUNT'; renderFullSettings(); }
  function closeSettings() {
    playMenuTap('btn'); ['lws-edit-name-modal', 'lws-lang-modal', 'lws-del-modal', 'lws-hud-editor', 'lws-cam-modal'].forEach(closeModalById);
    const root = document.getElementById('lw-settings-root'); if (root) root.remove();
    if (window.LW && window.LW.lobby && typeof window.LW.lobby.open === 'function') window.LW.lobby.open('HOME');
    else if (typeof window._origSwitchLobbyTab === 'function') window._origSwitchLobbyTab('HOME');
  }

  window._lwsBtnTap = function () { playMenuTap('btn'); };
  window._lwsNotice = function (msg) { showNotice(msg, 'SETTINGS'); };
  window._lwsTab = function (t) { playMenuTap('tab'); activeSubTab = t; renderFullSettings(); };
  window._lwsToggle = function (k) { st[k] = !st[k]; saveState(); playMenuTap(st[k] ? 'toggle_on' : 'toggle_off'); renderFullSettings(); };
  window._lwsToggleGyro = async function () {
    if (!st.gyroEnabled) {
      const ok = await requestGyroAccess();
      if (!ok) { playMenuTap('toggle_off'); showNotice('इस डिवाइस या ब्राउज़र में जायरोस्कोप सेंसर/अनुमति उपलब्ध नहीं है। टच ऐम सामान्य रूप से चलता रहेगा।', 'GYROSCOPE'); return; }
      st.gyroEnabled = true; if (window.LW && window.LW.arena3d && window.LW.arena3d.recalibrateGyro) window.LW.arena3d.recalibrateGyro();
    } else st.gyroEnabled = false;
    saveState(); playMenuTap(st.gyroEnabled ? 'toggle_on' : 'toggle_off'); renderFullSettings();
  };
  window._lwsRecalGyro = function () { playMenuTap('tip'); if (window.LW && window.LW.arena3d && window.LW.arena3d.recalibrateGyro) window.LW.arena3d.recalibrateGyro(); showNotice('जायरोस्कोप रीकैलिब्रेट हो गया। मैच में फोन को आरामदायक एंगल पर पकड़ें।', 'GYROSCOPE'); };
  window._lwsResetSens = function () { st.gyroSens = 1.0; st.touchSens = 1.0; st.gyroInvertY = false; saveState(); playMenuTap('toggle_on'); renderFullSettings(); };
  window._lwsOpenHud = function () { playMenuTap('btn'); openHudCustomizer(); };
  window._lwsOpenCam = function () { playMenuTap('btn'); openArenaCamCustomizer(); };
  window._lwsEditName = function () { playMenuTap('btn'); openEditNameModal(); };
  window._lwsChangeLang = function () { playMenuTap('btn'); openLanguageModal(); };
  window._lwsDeleteAccount = function () { playMenuTap('btn'); openDeleteConfirmModal(); };
  window._lwsSignOut = async function () {
    playMenuTap('toggle_off'); const btn = document.getElementById('lws-signout-btn'); if (btn) { btn.disabled = true; btn.textContent = 'SIGNING OUT...'; }
    if (window.LW && window.LW.backend && typeof window.LW.backend.signOut === 'function') { await window.LW.backend.signOut({ reload: true }); return; }
    if (window.LW && typeof window.LW.resetAccountToGuest === 'function') { window.LW.resetAccountToGuest({ reload: true }); return; }
    location.reload();
  };
  window._lwsLinkGoogle = async function () {
    playMenuTap('btn');
    if (isCloudGoogleSignedIn()) { const email = (window.LW && window.LW.state && window.LW.state.email) || ''; showNotice('आपका Google अकाउंट पहले से जुड़ा है' + (email ? (': ' + email) : '।'), 'GOOGLE LINKED'); return; }
    const B = window.LW && window.LW.backend;
    if (B && typeof B.signInWithGoogle === 'function' && (!B.isConfigured || B.isConfigured())) {
      const btn = document.getElementById('lws-link-google-btn'); if (btn) { btn.disabled = true; btn.textContent = 'CONNECTING...'; }
      try { const res = await B.signInWithGoogle(); if (res && res.ok) return; } catch (e) {}
      if (btn) { btn.disabled = false; btn.textContent = 'LINK GOOGLE'; }
      showNotice('Google से कनेक्ट नहीं हो सका। कृपया इंटरनेट जांचकर दोबारा प्रयास करें।', 'GOOGLE LINK'); return;
    }
    showNotice('Google Account Linking is unavailable offline.', 'GOOGLE LINK');
  };
  window._lwsPickLang = function (code) {
    st.langCode = code; st.language = getLangLabelByCode(code);
    if (window.LW && window.LW.i18n && typeof window.LW.i18n.setLanguage === 'function') window.LW.i18n.setLanguage(code);
    else if (typeof window.setLanguage === 'function') window.setLanguage(code);
    else { try { localStorage.setItem('lwar2_lang', code); } catch (e) {} }
    saveState(); playMenuTap('toggle_on'); closeModalById('lws-lang-modal'); renderFullSettings();
  };
  window._lwsClose = closeSettings;

  window.LW = window.LW || {};
  window.LW.settings = {
    open: openSettings,
    close: closeSettings,
    openHudCustomizer: openHudCustomizer,
    openArenaCamCustomizer: openArenaCamCustomizer,
    isInvertY: function () { syncFromMasterState(); return !!st.invertY; },
    isGyroEnabled: function () { syncFromMasterState(); return !!st.gyroEnabled; },
    getGyroSens: function () { syncFromMasterState(); return st.gyroSens; },
    getTouchSens: function () { syncFromMasterState(); return st.touchSens; },
    isGyroInvertY: function () { syncFromMasterState(); return !!st.gyroInvertY; }
  };
})();