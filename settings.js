/* settings.js - Exact Light Wars AR Pro Settings Module (Elastic + In-Game Modals + 15-Lang Picker + Haptic Click SFX) */
(function () {
  const S_KEY = 'lw_pro_settings_v1';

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

  let activeSubTab = 'ACCOUNT';
  let uiAudioCtx = null;

  function getAudioCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!uiAudioCtx) uiAudioCtx = new AC();
      if (uiAudioCtx.state === 'suspended') uiAudioCtx.resume().catch(function () {});
      return uiAudioCtx;
    } catch (e) {
      return null;
    }
  }

  function playMenuTap(kind) {
    if (st.haptics && navigator.vibrate) {
      try {
        navigator.vibrate(kind === 'toggle_on' || kind === 'toggle_off' ? 20 : 14);
      } catch (e) {}
    }

    if (!st.sound) return;

    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // हल्का हैप्टिक जैसा थम्प (Low tactile thock)
      const thumpOsc = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thumpOsc.type = 'sine';
      if (kind === 'toggle_on') {
        thumpOsc.frequency.setValueAtTime(210, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(85, now + 0.035);
      } else if (kind === 'toggle_off') {
        thumpOsc.frequency.setValueAtTime(150, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(55, now + 0.035);
      } else {
        thumpOsc.frequency.setValueAtTime(190, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(68, now + 0.032);
      }
      thumpGain.gain.setValueAtTime(0.24, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      thumpOsc.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      thumpOsc.start(now);
      thumpOsc.stop(now + 0.04);

      // हल्का क्रिस्प टैप क्लिक (Crisp UI tick)
      const tickOsc = ctx.createOscillator();
      const tickGain = ctx.createGain();
      tickOsc.type = 'triangle';
      if (kind === 'toggle_on') {
        tickOsc.frequency.setValueAtTime(950, now);
        tickOsc.frequency.exponentialRampToValueAtTime(1350, now + 0.025);
      } else if (kind === 'toggle_off') {
        tickOsc.frequency.setValueAtTime(820, now);
        tickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
      } else if (kind === 'tab') {
        tickOsc.frequency.setValueAtTime(1150, now);
        tickOsc.frequency.exponentialRampToValueAtTime(480, now + 0.02);
      } else {
        tickOsc.frequency.setValueAtTime(1000, now);
        tickOsc.frequency.exponentialRampToValueAtTime(360, now + 0.02);
      }
      tickGain.gain.setValueAtTime(0.11, now);
      tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
      tickOsc.connect(tickGain);
      tickGain.connect(ctx.destination);
      tickOsc.start(now);
      tickOsc.stop(now + 0.03);
    } catch (e) {}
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
      '.lws-lang-btn.active { background: rgba(0,168,79,0.28); border-color: #00e676; color: #ffffff; box-shadow: inset 3px 0 0 #00e676; }'
    ].join('\n');
    const style = document.createElement('style');
    style.id = 'lw-pro-settings-css';
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* Full Display Rubber-Band Elastic Effect */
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
    GAME: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.15H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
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
          playMenuTap('btn');
          activeSubTab = 'ACCOUNT';
          st.username = getInitialUsername();
          st.langCode = getSavedLangCode();
          st.language = getLangLabelByCode(st.langCode);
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