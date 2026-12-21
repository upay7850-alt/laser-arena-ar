/* settings.js - Exact Light Wars AR Pro Settings Module (Full Elastic Display) */
(function () {
  const S_KEY = 'lw_pro_settings_v1';
  const defaultState = {
    username: localStorage.getItem('lw_username') || 'Guest6484',
    haptics: true,
    hideFlashes: false,
    language: 'हिंदी',
    sound: true,
    flickReload: true,
    notifications: false,
    bugReports: true
  };

  let st = Object.assign({}, defaultState, JSON.parse(localStorage.getItem(S_KEY) || '{}'));
  let activeSubTab = 'ACCOUNT';

  function saveState() {
    localStorage.setItem(S_KEY, JSON.stringify(st));
    localStorage.setItem('lw_username', st.username);
    if (typeof window.toggleSoundSetting === 'function') window.toggleSoundSetting(st.sound);
    if (typeof window.toggleFlickSetting === 'function') window.toggleFlickSetting(st.flickReload);
  }

  function injectSettingsCSS() {
    if (document.getElementById('lw-pro-settings-css')) return;
    const css = [
      '#lw-settings-root { position: fixed; inset: 0; z-index: 9999; background: linear-gradient(135deg, rgba(8,22,48,0.95) 0%, rgba(13,36,78,0.92) 50%, rgba(7,19,42,0.96) 100%); font-family: "Rajdhani", sans-serif; color: #ffffff; display: flex; flex-direction: column; padding: 12px 20px 14px; user-select: none; overflow: hidden; overscroll-behavior: none; }',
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
      '.lws-toggle.on .lws-toggle-knob { left: 30px; }'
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
  function renderPanel() {
    if (activeSubTab === 'ACCOUNT') {
      return [
        '<div class="lws-card"><div><div class="lws-sec-lbl">USERNAME</div><div class="lws-username-val">' + st.username + '</div></div><button class="lws-btn-green" onclick="window._lwsEditName()">EDIT USERNAME</button></div>',
        '<div class="lws-sec-lbl">SESSION</div>',
        '<div class="lws-card"><div style="color:#f87171; font-size:16px; font-weight:800; letter-spacing:1px;">GUEST PROFILE</div><button class="lws-btn-dark" onclick="alert(\'Signed out of Guest session.\')">SIGN OUT</button></div>',
        '<div style="font-size:14px; font-weight:700; color:#e2e8f0; margin-top:2px; flex-shrink:0;">Link Google or Apple to keep your progress.</div>',
        '<div class="lws-btn-row"><button class="lws-btn-green" onclick="alert(\'Google Account Linking coming soon!\')">LINK GOOGLE</button><button class="lws-btn-dark" onclick="alert(\'Apple ID Linking coming soon!\')">LINK APPLE</button></div>',
        '<div class="lws-sec-lbl">PURCHASES</div>',
        '<div class="lws-card" style="min-height:46px;"><span class="lws-card-sub">No active purchases found.</span></div>'
      ].join('');
    }
    if (activeSubTab === 'SAFETY') {
      return [
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;"><div class="lws-sec-lbl" style="font-size:15px; color:#fff;">SAFETY RULES</div><button class="lws-btn-dark" onclick="alert(\'Play only in open, safe spaces. Stay aware of your surroundings.\')">VIEW</button></div>',
        '<div class="lws-card"><div><div class="lws-card-title">HAPTICS</div><div class="lws-card-sub">Vibration in game and menus.</div></div>' + toggleHtml('haptics') + '</div>',
        '<div class="lws-card"><div><div class="lws-card-title">HIDE FLASHES</div><div class="lws-card-sub">Black flashbangs. No muzzle or blast flashes.</div></div>' + toggleHtml('hideFlashes') + '</div>'
      ].join('');
    }
    if (activeSubTab === 'GAME') {
      return [
        '<div class="lws-sec-lbl">LANGUAGE</div>',
        '<div style="display:flex; justify-content:space-between; align-items:center; padding:4px 0; flex-shrink:0;"><div style="font-size:18px; font-weight:800;">' + st.language + '</div><button class="lws-btn-dark" onclick="window._lwsChangeLang()">CHANGE</button></div>',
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
        '<div style="flex-shrink:0;"><button class="lws-btn-dark" style="min-width:240px;" onclick="alert(\'Local bug report data cleared.\')">DELETE BUG REPORT DATA</button></div>',
        '<div class="lws-sec-lbl">POLICY &amp; ADS</div>',
        '<div class="lws-btn-row"><button class="lws-btn-dark" style="min-width:210px;" onclick="window.open(\'privacy.html\',\'_blank\')">PRIVACY POLICY</button><button class="lws-btn-dark" style="min-width:210px;" onclick="alert(\'Personalized ads are currently disabled.\')">AD PRIVACY OPTIONS</button></div>',
        '<div class="lws-sec-lbl">ACCOUNT DATA</div>',
        '<div style="flex-shrink:0;"><button class="lws-btn-dark" style="min-width:210px; color:#f87171;" onclick="if(confirm(\'Reset local account data?\')){localStorage.clear();location.reload();}">DELETE ACCOUNT</button></div>'
      ].join('');
    }
    if (activeSubTab === 'HELP') {
      return [
        '<div class="lws-sec-lbl">CONTACT US</div>',
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;"><div style="font-size:17px; font-weight:800;">contact@lightwarsar.com</div><button class="lws-btn-dark" onclick="navigator.clipboard && navigator.clipboard.writeText(\'contact@lightwarsar.com\'); alert(\'Email copied!\');">COPY EMAIL</button></div>',
        '<div class="lws-sec-lbl">ABOUT</div>',
        '<div class="lws-btn-row"><button class="lws-btn-green" style="min-width:215px;" onclick="alert(\'Thanks for rating Light Wars AR!\')">RATE LIGHT WARS</button><button class="lws-btn-dark" style="min-width:215px;" onclick="alert(\'Terms of Service: Fair play & safety first.\')">TERMS OF SERVICE</button></div>',
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; flex-shrink:0;"><div style="font-size:14px; font-weight:700; color:#e2e8f0;">Map data © OpenStreetMap contributors</div><button class="lws-btn-dark" onclick="window.open(\'https://openstreetmap.org\')">VIEW</button></div>'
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

  window._lwsTab = function (t) { activeSubTab = t; renderFullSettings(); };
  window._lwsToggle = function (k) { st[k] = !st[k]; if (k === 'haptics' && st[k] && navigator.vibrate) navigator.vibrate(40); saveState(); renderFullSettings(); };
  window._lwsEditName = function () {
    const n = prompt('Enter new username:', st.username);
    if (n && n.trim()) { st.username = n.trim().slice(0, 16); saveState(); renderFullSettings(); }
  };
  window._lwsChangeLang = function () {
    st.language = st.language === 'हिंदी' ? 'ENGLISH' : 'हिंदी';
    saveState(); renderFullSettings();
  };
  window._lwsClose = function () {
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
