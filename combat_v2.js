/* combat_v2.js - True Landscape 3D Gyroscope, Drag-on-FIRE Aim, Soft Aim-Assist, 3D Drone GLB & Headshot Damage System */
(function () {
  let active = false;
  let mode = 'SOLO';
  let isTryMode = false;
  let isPaused = false;
  let isReloading = false;
  let isADS = false;
  let isHoldingFire = false;

  let activeWeaponId = 'viper';
  let wStats = null;
  let curAmmo = 17;
  let maxAmmo = 17;
  let hp = 500;
  let maxHP = 500;

  let wave = 1;
  let kills = 0;
  let matchCoinsEarned = 0;
  let gadgetCharges = 2;
  let matchTimeSec = 180;

  let baseYaw = null;
  let basePitch = null;
  let gyroYaw = 0;
  let gyroPitch = 0;
  let aimOffYaw = 0;
  let aimOffPitch = 0;
  let aimYaw = 0;
  let aimPitch = 0;

  let dragActive = false;
  let dragSX = 0;
  let dragSY = 0;

  let firePtrId = null;
  let fireSX = 0;
  let fireSY = 0;
  let fireStartX = 0;
  let fireStartY = 0;

  let recoilY = 0;
  let drones = [];
  let remotePlayers = {};
  let myPosX = 0;
  let myDodgingDir = 0;
  let lockedPerson = false;
  let aiModel = null;
  let aiTimer = null;

  let rafId = null;
  let fireInterval = null;
  let clockInt = null;
  let camStream = null;
  let lastFrameTs = 0;
  let lastMotionReload = 0;
  let lastPosSendTs = 0;
  let muteDrawerOpen = false;
  let netBound = false;

  // Cached Three.js objects for 3D Drone instances
  let droneThreeCache = null;

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sfxUI(k) { if (window.LW && window.LW.sfx) window.LW.sfx.playUI(k); }
  function isVoiceMode() { return mode === 'FFA' || mode === 'TEAMS' || mode === 'ONLINE_AR'; }

  function syncAim() {
    aimYaw = gyroYaw + aimOffYaw;
    aimPitch = Math.max(-55, Math.min(55, gyroPitch + aimOffPitch));
  }

  function getHudLayout() {
    const def = {
      aim: { x: 8, y: 83, scale: 1 },
      reload: { x: 20, y: 84, scale: 1 },
      fire: { x: 92, y: 83, scale: 1 }
    };
    try {
      const raw = JSON.parse(localStorage.getItem('lw_hud_layout_v1') || 'null');
      if (!raw || typeof raw !== 'object') return def;
      return {
        aim: Object.assign({}, def.aim, raw.aim || {}),
        reload: Object.assign({}, def.reload, raw.reload || {}),
        fire: Object.assign({}, def.fire, raw.fire || {})
      };
    } catch (e) {
      return def;
    }
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[data-lw-dyn="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') return resolve();
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.setAttribute('data-lw-dyn', src);
      s.onload = function () { s.setAttribute('data-loaded', '1'); resolve(); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function ensureThreeLoaded() {
    const p = 'https:' + '//';
    const threeUrl = p + 'cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
    const gltfUrl = p + 'cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js';
    if (!window.THREE) await loadScriptOnce(threeUrl);
    if (window.THREE && !window.THREE.GLTFLoader) {
      await loadScriptOnce(gltfUrl).catch(function () {});
    }
    return !!(window.THREE && window.THREE.GLTFLoader);
  }

  function getFighterAvatarSVG(teamColor, gunHTML) {
    const col = teamColor || '#38bdf8';
    return (
      '<svg viewBox="0 0 180 280" style="width:100%;height:auto;display:block;filter:drop-shadow(0 16px 22px rgba(0,0,0,0.72));">' +
      '<defs>' +
      '<linearGradient id="lwAvArmor" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#475569"/><stop offset="48%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090d16"/></linearGradient>' +
      '<linearGradient id="lwAvVest" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>' +
      '<linearGradient id="lwAvVisor" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="35%" stop-color="' + col + '"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>' +
      '</defs>' +
      '<ellipse cx="90" cy="264" rx="50" ry="11" fill="rgba(0,0,0,0.55)" stroke="' + col + '" stroke-width="2" stroke-dasharray="10,6" opacity="0.8"/>' +
      '<g class="lw-av-legs">' +
      '<path d="M62,162 L84,162 L78,246 L50,246 Z" fill="url(#lwAvArmor)" stroke="#475569" stroke-width="2"/>' +
      '<rect x="54" y="198" width="24" height="14" rx="4" fill="#334155" stroke="' + col + '" stroke-width="1.3"/>' +
      '<polygon points="46,244 80,244 80,260 40,260" fill="#090d16" stroke="#64748b" stroke-width="1.5"/>' +
      '<path d="M96,162 L118,162 L130,246 L102,246 Z" fill="url(#lwAvArmor)" stroke="#475569" stroke-width="2"/>' +
      '<rect x="102" y="198" width="24" height="14" rx="4" fill="#334155" stroke="' + col + '" stroke-width="1.3"/>' +
      '<polygon points="100,244 134,244 140,260 100,260" fill="#090d16" stroke="#64748b" stroke-width="1.5"/>' +
      '</g>' +
      '<rect x="54" y="150" width="72" height="16" rx="3" fill="#090d16" stroke="#64748b" stroke-width="1.6"/>' +
      '<rect x="60" y="152" width="14" height="12" rx="1" fill="#334155"/>' +
      '<rect x="106" y="152" width="14" height="12" rx="1" fill="#334155"/>' +
      '<rect x="83" y="153" width="14" height="10" rx="1" fill="' + col + '"/>' +
      '<path d="M46,80 L134,80 L124,154 L56,154 Z" fill="url(#lwAvVest)" stroke="#64748b" stroke-width="2"/>' +
      '<polygon points="64,88 116,88 112,136 68,136" fill="#0f172a" stroke="' + col + '" stroke-width="1.8"/>' +
      '<line x1="72" y1="106" x2="108" y2="106" stroke="#334155" stroke-width="3"/>' +
      '<line x1="72" y1="120" x2="108" y2="120" stroke="#334155" stroke-width="3"/>' +
      '<circle cx="90" cy="96" r="5" fill="' + col + '" style="filter:drop-shadow(0 0 6px ' + col + ');"/>' +
      '<path d="M24,84 Q42,68 56,82 L50,118 L24,114 Z" fill="url(#lwAvArmor)" stroke="#94a3b8" stroke-width="1.8"/>' +
      '<path d="M156,84 Q138,68 124,82 L130,118 L156,114 Z" fill="url(#lwAvArmor)" stroke="#94a3b8" stroke-width="1.8"/>' +
      '<path d="M28,112 L48,116 L54,148 L36,150 Z" fill="#18181b" stroke="#475569" stroke-width="1.5"/>' +
      '<path d="M152,112 L132,116 L124,146 L142,148 Z" fill="#18181b" stroke="#475569" stroke-width="1.5"/>' +
      '<rect x="78" y="64" width="24" height="18" fill="#0f172a"/>' +
      '<path d="M62,44 C62,18 118,18 118,44 L116,66 Q90,78 64,66 Z" fill="url(#lwAvArmor)" stroke="#94a3b8" stroke-width="2.2"/>' +
      '<path d="M68,38 Q90,32 112,38 L110,54 Q90,60 70,54 Z" fill="url(#lwAvVisor)" stroke="#e0f2fe" stroke-width="1.4"/>' +
      '<rect x="64" y="22" width="52" height="6" rx="3" fill="#0f172a" stroke="' + col + '" stroke-width="1.2"/>' +
      '<rect x="54" y="38" width="8" height="20" rx="2" fill="#334155"/>' +
      '<rect x="118" y="38" width="8" height="20" rx="2" fill="#334155"/>' +
      '<g transform="translate(52,110) scale(0.32)">' + (gunHTML || '') + '</g>' +
      '</svg>'
    );
  }

  function getMiniDroneSVG(isBoss) {
    const col = isBoss ? '#f97316' : '#ef4444';
    const ring = isBoss ? '#facc15' : '#2dd4bf';
    return (
      '<svg viewBox="0 0 180 110" width="112" height="70" style="filter:drop-shadow(0 8px 14px rgba(0,0,0,0.6));">' +
      '<polygon points="40,52 90,56 90,64 36,60" fill="#334155"/>' +
      '<polygon points="140,52 90,56 90,64 144,60" fill="#334155"/>' +
      '<ellipse cx="32" cy="54" rx="28" ry="11" fill="rgba(15,23,42,0.7)" stroke="#334155" stroke-width="4"/>' +
      '<ellipse cx="32" cy="54" rx="22" ry="7" fill="none" stroke="' + ring + '" stroke-width="2"/>' +
      '<ellipse cx="148" cy="54" rx="28" ry="11" fill="rgba(15,23,42,0.7)" stroke="#334155" stroke-width="4"/>' +
      '<ellipse cx="148" cy="54" rx="22" ry="7" fill="none" stroke="' + ring + '" stroke-width="2"/>' +
      '<ellipse cx="90" cy="56" rx="34" ry="20" fill="#475569" stroke="#94a3b8" stroke-width="2"/>' +
      '<circle cx="90" cy="58" r="14" fill="#090d16" stroke="' + ring + '" stroke-width="3"/>' +
      '<circle cx="90" cy="58" r="6" fill="' + col + '"/>' +
      '<rect x="86" y="74" width="8" height="12" rx="2" fill="#334155"/></svg>'
    );
  }

  function ensureHUD() {
    const shell = document.getElementById('app-shell') || document.body;
    let hud = document.getElementById('lw-battle-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'lw-battle-hud';
      shell.appendChild(hud);
    }

    const st = window.LW.state;
    const hasSecondGun = !isTryMode && st.equippedPrimary && st.equippedSecondary && st.equippedPrimary !== st.equippedSecondary;
    const hasGadget = !!st.equippedFieldKit && !isTryMode;
    const showVoice = isVoiceMode();
    const hl = getHudLayout();

    hud.innerHTML =
      '<div class="lw-drone-layer" id="lwb-entities"></div>' +
      '<svg id="lwb-fx-svg" style="position:absolute;inset:0;width:100%;height:100%;z-index:11;pointer-events:none;"></svg>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:8px;z-index:20;">' +
      '<button class="lw-hud-interactive" id="lwb-pause" style="width:38px;height:38px;border-radius:50%;background:rgba(10,20,40,0.62);border:2px solid #fff;color:#fff;font-weight:900;cursor:pointer;">||</button>' +
      '<div id="lwb-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">500</div>' +
      '<div class="lw-v-hp-track"><div class="lw-v-hp-fill" id="lwb-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;z-index:20;">' +
      '<div id="lwb-mode-badge" style="background:rgba(6,16,36,0.78);border-left:3px solid #00e676;padding:4px 12px;font-family:var(--lw-font-hud);font-size:11px;font-weight:900;">WAVE 1</div>' +
      '<div id="lwb-timer" class="font-hud" style="background:rgba(6,16,36,0.78);padding:4px 10px;font-size:11px;">03:00</div>' +
      (showVoice
        ? '<button class="lw-hud-interactive lw-btn-dark" id="lwb-mic" style="padding:4px 10px;font-size:11px;">🔇</button>' +
          '<button class="lw-hud-interactive lw-btn-dark" id="lwb-players-btn" style="padding:4px 10px;font-size:11px;">👥</button>'
        : '') +
      '</div>' +
      '<div style="position:absolute;top:12px;right:16px;display:flex;flex-direction:column;align-items:flex-end;gap:5px;z-index:20;">' +
      '<div id="lwb-ammo-txt" style="font-size:16px;font-weight:900;text-shadow:0 2px 6px #000;"><span id="lwb-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwb-ammo-max">17</span></span></div>' +
      '<div class="lw-ammo-ticks" id="lwb-ammo-ticks"></div></div>' +
      '<div class="lw-crosshair" id="lwb-crosshair"></div>' +
      '<div id="lwb-low-ammo" class="font-hud" style="position:absolute;top:60%;left:42%;transform:translate(-50%,-50%);font-size:13px;font-weight:900;color:#ffffff;text-shadow:0 2px 8px #000;display:none;z-index:18;">LOW AMMO</div>' +
      '<div id="lwb-banner" class="font-hud" style="position:absolute;top:54px;left:50%;transform:translateX(-50%);background:rgba(4,12,28,0.86);border:1px solid #38bdf8;padding:5px 16px;font-size:12px;display:none;z-index:22;"></div>' +
      '<div class="lw-fp-gun" id="lwb-fp-gun"></div>' +
      '<div id="lwb-aim-wrap" style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;">' +
      '<button class="lw-hud-interactive lw-circle-btn" id="lwb-aim">' + esc(t('aim')) + '</button></div>' +
      '<div id="lwb-reload-wrap" style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;">' +
      '<button class="lw-hud-interactive lw-btn-dark" id="lwb-reload" style="padding:8px 13px;font-size:11px;white-space:nowrap;">' + esc(t('reload')) + '</button></div>' +
      (mode === 'ONLINE_AR'
        ? '<div style="position:absolute;bottom:108px;left:16px;display:flex;gap:6px;z-index:20;"><button class="lw-hud-interactive lw-btn-blue" id="lwb-dodge-l" style="padding:6px 12px;font-size:12px;">◀</button><button class="lw-hud-interactive lw-btn-blue" id="lwb-dodge-r" style="padding:6px 12px;font-size:12px;">▶</button></div>'
        : '') +
      '<div style="position:absolute;bottom:24px;right:118px;display:flex;flex-direction:column;gap:6px;z-index:20;">' +
      (hasSecondGun ? '<button class="lw-hud-interactive lw-btn-blue" id="lwb-switch" style="padding:7px 10px;font-size:10px;">SWITCH</button>' : '') +
      (hasGadget ? '<button class="lw-hud-interactive lw-btn-dark" id="lwb-gadget" style="padding:7px 10px;font-size:10px;">' + esc(st.equippedFieldKit.toUpperCase()) + ' (<span id="lwb-gcnt">' + gadgetCharges + '</span>)</button>' : '') +
      '</div>' +
      '<div id="lwb-fire-wrap" style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;">' +
      '<button class="lw-hud-interactive lw-circle-btn" id="lwb-fire">' + esc(t('fire')) + '</button></div>' +
      '<div id="lwb-mute-drawer" class="lw-hud-interactive" style="position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(6,16,36,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:230px;display:none;z-index:30;"></div>' +
      '<div id="lwb-tagged-wrap" style="position:fixed;inset:0;z-index:36;display:none;align-items:center;justify-content:center;background:rgba(127,29,29,0.35);pointer-events:none;"></div>';

    hud.classList.add('active');
    bindHUDControls(hud);
  }

  function bindHUDControls(hud) {
    document.getElementById('lwb-pause').onclick = function () { openPauseModal(); };
    document.getElementById('lwb-aim').onclick = toggleADS;
    document.getElementById('lwb-reload').onclick = startReload;

    const fireBtn = document.getElementById('lwb-fire');
    fireBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      firePtrId = e.pointerId;
      fireSX = e.clientX;
      fireSY = e.clientY;
      fireStartX = e.clientX;
      fireStartY = e.clientY;
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
      if (window.LW && window.LW.sfx && typeof window.LW.sfx.unlock === 'function') {
        window.LW.sfx.unlock();
      }
      startHoldingFire();
    });
    fireBtn.addEventListener('pointermove', function (e) {
      if (e.pointerId !== firePtrId || !isHoldingFire || isPaused) return;
      const dx = e.clientX - fireSX;
      const dy = e.clientY - fireSY;
      fireSX = e.clientX;
      fireSY = e.clientY;
      aimOffYaw += dx * (isADS ? 0.11 : 0.18);
      aimOffPitch = Math.max(-55, Math.min(55, aimOffPitch - dy * (isADS ? 0.1 : 0.16)));
      syncAim();

      const ox = Math.max(-16, Math.min(16, e.clientX - fireStartX));
      const oy = Math.max(-16, Math.min(16, e.clientY - fireStartY));
      fireBtn.style.transform = 'translate3d(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px,0) scale(0.92)';
    });
    function endFirePtr(e) {
      if (e && firePtrId !== null && e.pointerId !== firePtrId) return;
      firePtrId = null;
      fireBtn.style.transform = '';
      stopHoldingFire();
    }
    fireBtn.addEventListener('pointerup', endFirePtr);
    fireBtn.addEventListener('pointercancel', endFirePtr);

    const swBtn = document.getElementById('lwb-switch');
    if (swBtn) swBtn.onclick = switchActiveGun;
    const gadBtn = document.getElementById('lwb-gadget');
    if (gadBtn) gadBtn.onclick = useGadget;

    const micBtn = document.getElementById('lwb-mic');
    if (micBtn) {
      micBtn.onclick = async function () {
        const on = await window.LW.net.toggleMic();
        micBtn.textContent = on ? '🎙️' : '🔇';
        micBtn.style.borderColor = on ? '#00e676' : 'rgba(148,163,184,0.34)';
      };
    }

    const pBtn = document.getElementById('lwb-players-btn');
    if (pBtn) {
      pBtn.onclick = function () {
        sfxUI('tip');
        muteDrawerOpen = !muteDrawerOpen;
        renderMuteDrawer();
      };
    }

    const dl = document.getElementById('lwb-dodge-l');
    const dr = document.getElementById('lwb-dodge-r');
    if (dl) {
      dl.addEventListener('pointerdown', function () { myDodgingDir = -1; });
      dl.addEventListener('pointerup', function () { myDodgingDir = 0; });
      dl.addEventListener('pointercancel', function () { myDodgingDir = 0; });
    }
    if (dr) {
      dr.addEventListener('pointerdown', function () { myDodgingDir = 1; });
      dr.addEventListener('pointerup', function () { myDodgingDir = 0; });
      dr.addEventListener('pointercancel', function () { myDodgingDir = 0; });
    }

    hud.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      dragActive = true;
      dragSX = e.clientX;
      dragSY = e.clientY;
    });
    hud.addEventListener('pointermove', function (e) {
      if (!dragActive || isPaused) return;
      aimOffYaw += (e.clientX - dragSX) * 0.18;
      aimOffPitch = Math.max(-55, Math.min(55, aimOffPitch - (e.clientY - dragSY) * 0.15));
      syncAim();
      dragSX = e.clientX;
      dragSY = e.clientY;
    });
    hud.addEventListener('pointerup', function () { dragActive = false; });
    hud.addEventListener('pointercancel', function () { dragActive = false; });
  }

  function renderMuteDrawer() {
    const box = document.getElementById('lwb-mute-drawer');
    if (!box) return;
    if (!muteDrawerOpen) { box.style.display = 'none'; return; }
    const net = window.LW.net;
    const pids = Object.keys(net.peersInfo);
    if (pids.length === 0) {
      box.innerHTML = '<div style="font-size:12px;color:#94a3b8;font-weight:800;text-align:center;">No other players connected.</div>';
    } else {
      box.innerHTML = '<div style="font-size:11px;color:#38bdf8;font-weight:900;margin-bottom:6px;">VOICE CHAT (MUTE / UNMUTE)</div>' +
        pids.map(function (pid) {
          const info = net.peersInfo[pid];
          const muted = !!net.mutedPeers[pid];
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.1);">' +
            '<span style="font-size:12px;font-weight:800;">' + esc(info.name) + '</span>' +
            '<button class="lw-btn-dark" data-bmute="' + esc(pid) + '" style="padding:3px 9px;font-size:11px;">' + (muted ? '🔇 MUTED' : '🔊 ON') + '</button></div>';
        }).join('');
      box.querySelectorAll('[data-bmute]').forEach(function (b) {
        b.onclick = function () {
          net.togglePeerMute(this.getAttribute('data-bmute'));
          renderMuteDrawer();
        };
      });
    }
    box.style.display = 'block';
  }

  function updateHUD() {
    const hpNum = document.getElementById('lwb-hp-num');
    const hpFill = document.getElementById('lwb-hp-fill');
    if (hpNum) hpNum.textContent = String(Math.max(0, Math.round(hp)));
    if (hpFill) {
      const pct = Math.max(0, Math.min(100, (hp / maxHP) * 100));
      hpFill.style.height = pct + '%';
      hpFill.style.background = pct < 30 ? '#ef4444' : '#ffffff';
    }

    const low = curAmmo > 0 && curAmmo <= Math.max(3, Math.ceil(maxAmmo * 0.25));
    const curEl = document.getElementById('lwb-ammo-cur');
    const maxEl = document.getElementById('lwb-ammo-max');
    const ticks = document.getElementById('lwb-ammo-ticks');
    const lowEl = document.getElementById('lwb-low-ammo');
    if (curEl) {
      curEl.textContent = String(curAmmo);
      curEl.style.color = low ? '#facc15' : (curAmmo === 0 ? '#ef4444' : '#ffffff');
    }
    if (maxEl) maxEl.textContent = String(maxAmmo);
    if (lowEl) lowEl.style.display = (low || isReloading) ? 'block' : 'none';
    if (lowEl) lowEl.textContent = isReloading ? t('reloading') : t('low_ammo');

    if (ticks) {
      const showCount = Math.min(24, maxAmmo);
      const ratio = curAmmo / maxAmmo;
      let html = '';
      for (let i = 0; i < showCount; i++) {
        const filled = i < Math.ceil(ratio * showCount);
        html += '<div class="lw-ammo-tick ' + (!filled ? 'empty' : (low ? 'low' : '')) + '"></div>';
      }
      ticks.innerHTML = html;
    }

    const badge = document.getElementById('lwb-mode-badge');
    if (badge) {
      badge.textContent = (isTryMode ? 'TRY IN AR' : (mode === 'SOLO' ? (t('wave') + ' ' + wave) : mode.replace('_', ' ')));
    }
  }

  function flashBanner(msg) {
    const el = document.getElementById('lwb-banner');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    setTimeout(function () { if (el) el.style.display = 'none'; }, 1200);
  }

  function renderWeaponInHand() {
    const gunEl = document.getElementById('lwb-fp-gun');
    if (!gunEl || !window.LW.weapons) return;
    gunEl.innerHTML = window.LW.weapons.getFirstPersonHTML(activeWeaponId);
  }

  function switchActiveGun() {
    const st = window.LW.state;
    const nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId) return;
    stopHoldingFire();
    isReloading = false;
    activeWeaponId = nextId;
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag;
    maxAmmo = wStats.mag;
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    renderWeaponInHand();
    updateHUD();
  }

  function toggleADS() {
    isADS = !isADS;
    sfxUI('tip');
    const cam = document.getElementById('camera');
    const ch = document.getElementById('lwb-crosshair');
    const btn = document.getElementById('lwb-aim');
    if (cam) cam.style.transform = isADS ? 'scale(' + Math.min(2.6, wStats.zoom) + ')' : 'scale(1)';
    if (ch) ch.classList.toggle('ads', isADS);
    if (btn) btn.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)';
  }

  function drawLaserBeam() {
    if (window.LW.state.hideFlashes) return;
    const svg = document.getElementById('lwb-fx-svg');
    if (!svg) return;
    const trId = window.LW.getGunTracer(activeWeaponId);
    const tr = window.LW.weapons.findTracer(trId);
    const w = svg.clientWidth || window.innerWidth;
    const h = svg.clientHeight || window.innerHeight;
    const startX = wStats.grip === 'pistol' || wStats.grip === 'revolver' ? w * 0.5 : w * 0.58;
    const startY = h * 0.72;
    const endX = w * 0.5;
    const endY = h * 0.5;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', String(startX));
    line.setAttribute('y1', String(startY));
    line.setAttribute('x2', String(endX));
    line.setAttribute('y2', String(endY));
    line.setAttribute('stroke', tr.color);
    line.setAttribute('stroke-width', '5');
    line.setAttribute('stroke-linecap', 'round');
    line.style.filter = 'drop-shadow(0 0 10px ' + tr.glow + ')';
    svg.appendChild(line);

    const flash = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    flash.setAttribute('cx', String(startX));
    flash.setAttribute('cy', String(startY));
    flash.setAttribute('r', '14');
    flash.setAttribute('fill', '#ffffff');
    svg.appendChild(flash);

    setTimeout(function () {
      line.remove();
      flash.remove();
    }, 75);
  }

  function triggerExplosionFX(px, py) {
    const layer = document.getElementById('lwb-entities');
    if (!layer) return;
    const ring = document.createElement('div');
    ring.style.cssText = 'position:absolute;left:' + px + 'px;top:' + py + 'px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#facc15 35%,#f97316 65%,transparent 75%);pointer-events:none;animation:lwExplode 0.35s ease-out forwards;';
    layer.appendChild(ring);
    setTimeout(function () { ring.remove(); }, 360);
  }

  function fireSingleShot() {
    if (!active || isPaused || isReloading) return;
    if (curAmmo <= 0) {
      startReload();
      return;
    }

    curAmmo--;
    updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);
    drawLaserBeam();

    recoilY = Math.min(28, recoilY + (wStats.climb * 22));

    if (curAmmo > 0 && curAmmo <= 3 && window.LW.sfx) window.LW.sfx.playLowAmmo();

    const W = window.innerWidth;
    const H = window.innerHeight;
    const shell = document.getElementById('lw-battle-hud');
    const cx = shell ? shell.clientWidth / 2 : W / 2;
    const cy = shell ? shell.clientHeight / 2 : H / 2;

    if (mode === 'SOLO' || mode === 'TRY') {
      let hitAny = false;
      for (let i = drones.length - 1; i >= 0; i--) {
        const d = drones[i];
        const sx = cx + (d.yaw - aimYaw) * 11;
        const sy = cy - (d.pitch - aimPitch) * 10;
        const hitRadius = isADS ? 76 : (d.isBoss ? 84 : 62);
        if (Math.hypot(sx - cx, sy - cy) <= hitRadius) {
          // Check Headshot on Drone (hitting upper/center core)
          const isHeadshot = sy <= (cy - 12);
          const finalDmg = Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0));

          d.hp -= finalDmg;
          d.hitFlash = 0.14;
          hitAny = true;

          if (isHeadshot) flashBanner('HEADSHOT! ⚡');

          if (d.hp <= 0) {
            triggerExplosionFX(sx, sy);
            if (window.LW.sfx) window.LW.sfx.playDroneBlast();
            kills++;
            if (!isTryMode) matchCoinsEarned += (d.isBoss ? 30 : 10);
            drones.splice(i, 1);
            flashBanner(d.isBoss ? 'BOSS DESTROYED!' : 'DRONE DOWN! +10 C');
          } else {
            if (window.LW.sfx) window.LW.sfx.playHit(false);
          }
          break;
        }
      }
      if (hitAny && drones.length === 0) {
        wave++;
        if (!isTryMode) matchCoinsEarned += 20;
        flashBanner('WAVE ' + wave + ' INCOMING!');
        setTimeout(function () { if (active) spawnDroneWave(); }, 950);
      }
    } else if (mode === 'ONLINE_AR') {
      Object.keys(remotePlayers).forEach(function (pid) {
        const rp = remotePlayers[pid];
        const sx = cx + (rp.yaw - aimYaw) * 11;
        const sy = cy - (rp.pitch - aimPitch) * 10;
        if (Math.hypot(sx - cx, sy - cy) <= (isADS ? 72 : 58)) {
          rp.hp = Math.max(0, rp.hp - wStats.dmg);
          rp.hitFlash = 0.16;
          if (window.LW.sfx) window.LW.sfx.playHit(rp.hp === 0);
          window.LW.net.broadcast({
            type: 'hit', target: pid, dmg: wStats.dmg,
            shooter: window.LW.state.name,
            card: window.LW.state.equippedCard,
            effect: window.LW.state.equippedEffect,
            weapon: activeWeaponId,
            team: window.LW.lobby.getRoomInfo().team,
            mode: mode
          });
          if (rp.hp === 0) {
            kills++;
            matchCoinsEarned += 25;
            triggerExplosionFX(sx, sy);
            flashBanner('TAGGED ' + rp.name + '!');
            rp.hp = 500;
          }
        }
      });
    } else {
      if (lockedPerson) {
        // Headshot detection on coco-ssd person bounding box (top 22% is head)
        const isHeadshot = lockedPerson.bbox && (lockedPerson.bbox[1] + (lockedPerson.bbox[3] * 0.22) >= cy);
        const finalDmg = Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0));
        if (isHeadshot) flashBanner('HEADSHOT! ⚡');
        if (window.LW.sfx) window.LW.sfx.playHit(false);
        flashBanner('TARGET HIT! -' + finalDmg);

        window.LW.net.broadcast({
          type: 'hit', dmg: finalDmg,
          shooter: window.LW.state.name,
          card: window.LW.state.equippedCard,
          effect: window.LW.state.equippedEffect,
          weapon: activeWeaponId,
          team: window.LW.lobby.getRoomInfo().team,
          mode: mode
        });
      }
    }

    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire) return;
    isHoldingFire = true;
    const btn = document.getElementById('lwb-fire');
    if (btn) btn.classList.add('holding');
    fireSingleShot();
    if (wStats && wStats.autoFire) {
      const delay = Math.max(75, Math.round(60000 / wStats.rpm));
      clearInterval(fireInterval);
      fireInterval = setInterval(function () {
        if (isHoldingFire && !isPaused && !isReloading) fireSingleShot();
      }, delay);
    }
  }

  function stopHoldingFire() {
    isHoldingFire = false;
    clearInterval(fireInterval);
    fireInterval = null;
    const btn = document.getElementById('lwb-fire');
    if (btn) btn.classList.remove('holding');
  }

  function startReload() {
    if (isReloading || curAmmo === maxAmmo) return;
    isReloading = true;
    stopHoldingFire();
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start');
    updateHUD();
    setTimeout(function () {
      if (!active) return;
      curAmmo = maxAmmo;
      isReloading = false;
      if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done');
      updateHUD();
    }, (wStats ? wStats.reload : 1.8) * 1000);
  }

  function useGadget() {
    if (gadgetCharges <= 0 || isPaused) return;
    gadgetCharges--;
    const gEl = document.getElementById('lwb-gcnt');
    if (gEl) gEl.textContent = String(gadgetCharges);
    const gType = window.LW.state.equippedFieldKit || 'flashbang';
    const fx = document.getElementById('screen-fx');
    if (gType === 'flashbang') {
      const isBlack = !!window.LW.state.hideFlashes;
      if (window.LW.sfx) window.LW.sfx.playFlashbang(isBlack);
      if (fx) {
        fx.style.background = isBlack ? '#000000' : '#ffffff';
        fx.style.opacity = '0.88';
        setTimeout(function () { fx.style.opacity = '0'; }, 650);
      }
      window.LW.net.broadcast({ type: 'flash', mode: mode, team: window.LW.lobby.getRoomInfo().team });
    } else if (gType === 'smoke') {
      if (window.LW.sfx) window.LW.sfx.playSmoke();
      if (fx) {
        fx.style.background = 'rgba(148,163,184,0.85)';
        fx.style.opacity = '0.72';
        setTimeout(function () { fx.style.opacity = '0'; }, 1800);
      }
    } else {
      if (window.LW.sfx) window.LW.sfx.playExplosion();
      drones.forEach(function (d) { d.hp -= 120; });
      drones = drones.filter(function (d) { return d.hp > 0; });
      flashBanner('GRENADE BLAST!');
      if (drones.length === 0 && (mode === 'SOLO' || mode === 'TRY')) {
        wave++;
        setTimeout(function () { if (active) spawnDroneWave(); }, 800);
      }
    }
  }

  // =========================================================
  // 3D DRONE MAPPINGS FOR SOLO MODE
  // =========================================================
  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[data-lw-dyn="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') return resolve();
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.setAttribute('data-lw-dyn', src);
      s.onload = function () { s.setAttribute('data-loaded', '1'); resolve(); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function ensureThreeLoaded() {
    const p = 'https:' + '//';
    const threeUrl = p + 'cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
    const gltfUrl = p + 'cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js';
    if (!window.THREE) await loadScriptOnce(threeUrl);
    if (window.THREE && !window.THREE.GLTFLoader) {
      await loadScriptOnce(gltfUrl).catch(function () {});
    }
    return !!(window.THREE && window.THREE.GLTFLoader);
  }

  function initSolo3dDroneScene(containerEl) {
    if (!containerEl || droneThreeCache) return;
    ensureThreeLoaded().then(function (ok) {
      if (!ok || !document.body.contains(containerEl)) return;
      const THREE = window.THREE;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
      camera.position.set(0, 0, 3.8);

      scene.add(new THREE.AmbientLight(0xffffff, 0.9));
      const dl = new THREE.DirectionalLight(0xffffff, 1.2);
      dl.position.set(4, 6, 5);
      scene.add(dl);

      const pivot = new THREE.Group();
      scene.add(pivot);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(112, 70);
      renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;';

      const loader = new THREE.GLTFLoader();
      loader.load('./drone.glb', function (gltf) {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        model.position.sub(center);
        model.scale.setScalar(2.0 / maxDim);
        pivot.add(model);
        containerEl.replaceChildren(renderer.domElement);

        function animLoop() {
          if (!document.body.contains(containerEl)) return;
          pivot.rotation.y += 0.025;
          renderer.render(scene, camera);
          requestAnimationFrame(animLoop);
        }
        animLoop();
        droneThreeCache = true;
      }, undefined, function () {
        // Fallback to SVG handled natively by getMiniDroneSVG
      });
    });
  }

  function spawnDroneWave() {
    drones = [];
    const isBossWave = wave % 3 === 0;
    const count = isBossWave ? 1 : Math.min(4, 1 + Math.floor((wave + 1) / 2));
    for (let i = 0; i < count; i++) {
      const maxH = isBossWave ? (220 + wave * 40) : (60 + wave * 25);
      drones.push({
        id: 'd' + Date.now() + i,
        yaw: (Math.random() - 0.5) * 54,
        pitch: (Math.random() - 0.5) * 20,
        vx: (Math.random() < 0.5 ? -1 : 1) * (6 + wave * 1.4),
        hp: maxH,
        maxHp: maxH,
        isBoss: isBossWave,
        bob: Math.random() * Math.PI * 2,
        shotCD: 2.4 + Math.random() * 1.6,
        hitFlash: 0
      });
    }
    updateHUD();
  }

  function applyDamageToMe(dmg, attacker) {
    if (isTryMode) return;
    hp = Math.max(0, hp - dmg);
    const fx = document.getElementById('screen-fx');
    if (fx && !window.LW.state.hideFlashes) {
      fx.style.background = 'rgba(239,68,68,0.45)';
      fx.style.opacity = '0.85';
      setTimeout(function () { fx.style.opacity = '0'; }, 140);
    }
    updateHUD();
    if (hp <= 0) {
      if (attacker && window.LW.ranks) {
        const tw = document.getElementById('lwb-tagged-wrap');
        if (tw) {
          tw.innerHTML = window.LW.ranks.getTagBannerHTML(attacker.name, attacker.card, attacker.effect, attacker.weapon);
          tw.style.display = 'flex';
        }
      }
      setTimeout(function () { finishMatch(false); }, 1200);
    }
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000 || 0.016);
    lastFrameTs = ts;

    if (!isPaused) {
      recoilY = Math.max(0, recoilY - dt * 110);
      const gunEl = document.getElementById('lwb-fp-gun');
      if (gunEl) gunEl.style.transform = 'translateX(-50%) translateY(' + recoilY.toFixed(1) + 'px) rotate(' + (-recoilY * 0.16).toFixed(1) + 'deg)';

      if (mode === 'ONLINE_AR' && myDodgingDir !== 0) {
        myPosX = Math.max(-42, Math.min(42, myPosX + myDodgingDir * dt * 48));
      }
      if (mode === 'ONLINE_AR' && ts - lastPosSendTs > 120) {
        lastPosSendTs = ts;
        window.LW.net.broadcast({ type: 'pos', yaw: myPosX, pitch: 0 });
      }

      const layer = document.getElementById('lwb-entities');
      const hud = document.getElementById('lw-battle-hud');
      if (layer && hud) {
        const cx = hud.clientWidth / 2;
        const cy = hud.clientHeight / 2;
        const ch = document.getElementById('lwb-crosshair');
        let anyLock = lockedPerson;

        // Soft Auto Aim-Assist while holding FIRE
        if (isHoldingFire && (mode === 'SOLO' || mode === 'TRY')) {
          let bestD = null;
          let bestDist = 145;
          for (let i = 0; i < drones.length; i++) {
            const d = drones[i];
            const rx = cx + (d.yaw - aimYaw) * 11;
            const ry = cy - (d.pitch - aimPitch) * 10 + Math.sin(d.bob) * 10;
            const dist = Math.hypot(rx - cx, ry - cy);
            if (dist < bestDist) { bestDist = dist; bestD = d; }
          }
          if (bestD) {
            const pull = Math.min(1, dt * 4.5);
            aimOffYaw += (bestD.yaw - aimYaw) * pull;
            aimOffPitch = Math.max(-55, Math.min(55, aimOffPitch + (bestD.pitch - aimPitch) * pull));
            syncAim();
          }
        } else if (isHoldingFire && mode === 'ONLINE_AR') {
          let bestR = null;
          let bestDist = 140;
          Object.keys(remotePlayers).forEach(function (pid) {
            const rp = remotePlayers[pid];
            const rx = cx + (rp.yaw - aimYaw) * 11;
            const ry = cy - (rp.pitch - aimPitch) * 10 + Math.sin(rp.bobPhase) * 6;
            const dist = Math.hypot(rx - cx, ry - cy);
            if (dist < bestDist) { bestDist = dist; bestR = rp; }
          });
          if (bestR) {
            const pull = Math.min(1, dt * 4.2);
            aimOffYaw += (bestR.yaw - aimYaw) * pull;
            aimOffPitch = Math.max(-55, Math.min(55, aimOffPitch + (bestR.pitch - aimPitch) * pull));
            syncAim();
          }
        }

        if (mode === 'SOLO' || mode === 'TRY') {
          let html = '';
          for (let i = 0; i < drones.length; i++) {
            const d = drones[i];
            d.bob += dt * 3.1;
            d.yaw += d.vx * dt;
            if (d.yaw > 46 || d.yaw < -46) d.vx *= -1;
            if (d.hitFlash > 0) d.hitFlash -= dt;

            const rawX = cx + (d.yaw - aimYaw) * 11;
            const rawY = cy - (d.pitch - aimPitch) * 10 + Math.sin(d.bob) * 10;

            const isVisible = rawX >= 20 && rawX <= (hud.clientWidth - 20) && rawY >= 40 && rawY <= (hud.clientHeight - 40);

            if (isVisible) {
              const dist = Math.hypot(rawX - cx, rawY - cy);
              if (dist <= (isADS ? 76 : (d.isBoss ? 84 : 62))) anyLock = true;

              d.shotCD -= dt;
              if (d.shotCD <= 0) {
                d.shotCD = d.isBoss ? 1.8 : 2.6 + Math.random() * 1.4;
                if (window.LW.sfx) window.LW.sfx.playDroneShot();
                applyDamageToMe(d.isBoss ? 28 : 16, null);
              }

              const dId = 'lw-3d-drone-' + d.id;
              html +=
                '<div class="lw-drone-unit" style="left:' + rawX.toFixed(1) + 'px;top:' + rawY.toFixed(1) + 'px;' +
                (d.hitFlash > 0 ? 'filter:brightness(2.2);' : '') + (d.isBoss ? 'transform:translate(-50%,-50%) scale(1.38);' : '') + '">' +
                '<div class="lw-drone-arrow"></div>' +
                '<div id="' + dId + '" style="width:112px;height:70px;">' + getMiniDroneSVG(d.isBoss) + '</div>' +
                '<div class="lw-drone-hp-bg"><div class="lw-drone-hp-fill" style="width:' + Math.max(0, (d.hp / d.maxHp) * 100).toFixed(0) + '%;"></div></div></div>';

              setTimeout(function () {
                const el = document.getElementById(dId);
                if (el && !el.dataset.mounted3d) {
                  el.dataset.mounted3d = '1';
                  initSolo3dDroneScene(el);
                }
              }, 10);
            } else {
              const edgeX = Math.max(26, Math.min(hud.clientWidth - 26, rawX));
              const edgeY = Math.max(54, Math.min(hud.clientHeight - 54, rawY));
              const angleDeg = (Math.atan2(rawY - cy, rawX - cx) * 180 / Math.PI + 90).toFixed(0);

              html +=
                '<div style="position:absolute;left:' + edgeX + 'px;top:' + edgeY + 'px;transform:translate(-50%,-50%) rotate(' + angleDeg + 'deg);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:14px solid #ef4444;filter:drop-shadow(0 0 6px #ef4444);pointer-events:none;"></div>';
            }
          }
          layer.innerHTML = html;
        } else if (mode === 'ONLINE_AR') {
          let html = '';
          Object.keys(remotePlayers).forEach(function (pid) {
            const rp = remotePlayers[pid];
            rp.bobPhase += dt * 3.8;
            if (rp.isBot) {
              rp.yaw += rp.vx * dt;
              if (rp.yaw > 32 || rp.yaw < -32) rp.vx *= -1;
              rp.botShotCD -= dt;
              if (rp.botShotCD <= 0) {
                rp.botShotCD = 2.4;
                if (window.LW.sfx) window.LW.sfx.playShot(rp.weapon || 'rattler', false);
                applyDamageToMe(20, { name: rp.name, card: 'GRID', effect: 'SCANLINE', weapon: rp.weapon });
              }
            }
            if (rp.hitFlash > 0) rp.hitFlash -= dt;

            const rawX = cx + (rp.yaw - aimYaw) * 11;
            const rawY = cy - (rp.pitch - aimPitch) * 10 + Math.sin(rp.bobPhase) * 6;

            const isVisible = rawX >= -20 && rawX <= (hud.clientWidth + 20) && rawY >= -20 && rawY <= (hud.clientHeight + 40);

            if (isVisible) {
              if (Math.hypot(rawX - cx, rawY - cy) <= (isADS ? 72 : 58)) anyLock = true;
              const gunMini = window.LW.weapons ? window.LW.weapons.getWeaponSVG(rp.weapon || 'rattler', { finish: rp.finish || 'FACTORY' }) : '';

              html +=
                '<div style="position:absolute;left:' + rawX.toFixed(1) + 'px;top:' + rawY.toFixed(1) + 'px;width:142px;transform:translate(-50%,-50%);' +
                (rp.hitFlash > 0 ? 'filter:brightness(2);' : '') + 'display:flex;flex-direction:column;align-items:center;">' +
                '<div style="background:rgba(4,12,28,0.86);border:1px solid #38bdf8;padding:2px 8px;font-size:10px;font-weight:900;margin-bottom:2px;">' + esc(rp.name) + '</div>' +
                '<div class="lw-drone-hp-bg" style="width:82px;margin-bottom:4px;"><div class="lw-drone-hp-fill" style="width:' + Math.max(0, (rp.hp / 500) * 100).toFixed(0) + '%;background:#00e676;"></div></div>' +
                getFighterAvatarSVG(rp.team === 'BRAVO' ? '#fb7185' : '#38bdf8', gunMini) +
                '</div>';
            } else {
              const edgeX = Math.max(26, Math.min(hud.clientWidth - 26, rawX));
              const edgeY = Math.max(54, Math.min(hud.clientHeight - 54, rawY));
              const angleDeg = (Math.atan2(rawY - cy, rawX - cx) * 180 / Math.PI + 90).toFixed(0);

              html +=
                '<div style="position:absolute;left:' + edgeX + 'px;top:' + edgeY + 'px;transform:translate(-50%,-50%) rotate(' + angleDeg + 'deg);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:14px solid #38bdf8;filter:drop-shadow(0 0 6px #38bdf8);pointer-events:none;"></div>';
            }
          });
          layer.innerHTML = html;
        }
        if (ch) ch.classList.toggle('locked', anyLock);
      }
    }

    rafId = requestAnimationFrame(gameLoop);
  }

  function onOrientation(e) {
    if (!active || isPaused) return;
    if (typeof e.alpha !== 'number') return;

    const screenAngle = (screen.orientation && screen.orientation.angle) != null
      ? screen.orientation.angle
      : (window.orientation || 0);

    let currentYaw = 0;
    let currentPitch = 0;

    if (screenAngle === 90) {
      currentPitch = e.gamma != null ? e.gamma : 0;
      currentYaw = e.alpha;
    } else if (screenAngle === 270 || screenAngle === -90) {
      currentPitch = e.gamma != null ? -e.gamma : 0;
      currentYaw = e.alpha;
    } else {
      currentPitch = e.beta != null ? (e.beta - 90) : 0;
      currentYaw = e.alpha;
    }

    if (baseYaw === null || basePitch === null) {
      baseYaw = currentYaw;
      basePitch = currentPitch;
    }

    let dY = currentYaw - baseYaw;
    if (dY > 180) dY -= 360;
    if (dY < -180) dY += 360;

    const dP = currentPitch - basePitch;

    gyroYaw = -dY * 0.95;
    gyroPitch = Math.max(-55, Math.min(55, dP * 0.9));
    syncAim();
  }

  function onMotion(e) {
    if (!active || isPaused || !window.LW.state.flickReload) return;
    const acc = e.accelerationIncludingGravity;
    if (acc && (Math.abs(acc.y) > 22 || Math.abs(acc.x) > 24)) {
      const now = Date.now();
      if (now - lastMotionReload > 900) {
        lastMotionReload = now;
        startReload();
      }
    }
  }

  async function initCamera() {
    const cam = document.getElementById('camera');
    if (!cam) return;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        cam.srcObject = camStream;
        cam.classList.add('active');
        if (window.LW && window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') {
          window.LW.ui.forceLandscapeLock();
        }
      }
    } catch (e) {
      cam.classList.remove('active');
    }
  }

  async function initPersonAI() {
    if (mode !== 'FFA' && mode !== 'TEAMS') return;
    if (typeof window.cocoSsd === 'undefined') return;
    try {
      if (!aiModel) aiModel = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      clearInterval(aiTimer);
      aiTimer = setInterval(async function () {
        const cam = document.getElementById('camera');
        if (!active || isPaused || !aiModel || !cam || cam.readyState !== 4) return;
        const preds = await aiModel.detect(cam);
        lockedPerson = preds.find(function (x) { return x.class === 'person' && x.score > 0.5; }) || null;
      }, 240);
    } catch (e) {}
  }

  function bindNetData() {
    if (netBound || !window.LW.net) return;
    netBound = true;
    window.LW.net.onDataListeners.push(function (pid, data) {
      if (!active) return;
      if (data.type === 'hit') {
        const myTeam = window.LW.lobby.getRoomInfo().team;
        if (data.mode === 'FFA' || data.mode === 'ONLINE_AR' || data.team !== myTeam) {
          applyDamageToMe(data.dmg || 20, { name: data.shooter, card: data.card, effect: data.effect, weapon: data.weapon });
        }
      } else if (data.type === 'flash') {
        const fx = document.getElementById('screen-fx');
        const isBlack = !!window.LW.state.hideFlashes;
        if (window.LW.sfx) window.LW.sfx.playFlashbang(isBlack);
        if (fx) {
          fx.style.background = isBlack ? '#000' : '#fff';
          fx.style.opacity = '0.9';
          setTimeout(function () { fx.style.opacity = '0'; }, 750);
        }
      } else if (data.type === 'pos' && mode === 'ONLINE_AR') {
        if (!remotePlayers[pid]) {
          const info = window.LW.net.peersInfo[pid] || { name: 'RIVAL', weapon: 'rattler', team: 'BRAVO' };
          remotePlayers[pid] = { yaw: 0, pitch: 0, hp: 500, name: info.name, weapon: info.weapon, finish: info.finish, team: info.team, bobPhase: 0, hitFlash: 0 };
        }
        remotePlayers[pid].yaw = data.yaw || 0;
        remotePlayers[pid].pitch = data.pitch || 0;
      }
    });
  }

  function openPauseModal() {
    isPaused = true;
    stopHoldingFire();
    sfxUI('back');
    const st = window.LW.state;
    const old = document.getElementById('lw-pause-modal');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-pause-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '60';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:600px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">' +
      '<div style="display:flex;flex-direction:column;justify-content:space-between;">' +
      '<div><div style="font-size:11px;color:#38bdf8;font-weight:900;letter-spacing:1px;">' + esc(mode.replace('_', ' ')) + '</div>' +
      '<div class="font-hud" style="font-size:30px;font-weight:900;">' + esc(t('paused')) + '</div>' +
      '<div style="font-size:12px;color:#cbd5e1;font-weight:700;margin-top:4px;">' + (isTryMode ? 'PRACTICE MODE' : ('NEXT BONUS • WAVE ' + (wave + 1))) + '</div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:18px;">' +
      '<button class="lw-btn-green" id="lwp-resume" style="width:100%;padding:12px;">▶ ' + esc(t('resume')) + '</button>' +
      '<button class="lw-btn-dark" id="lwp-exit" style="width:100%;color:#f87171;">' + esc(t('bank_exit')) + '</button></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;justify-content:center;">' +
      '<button class="lw-btn-dark" id="lwp-rec" style="text-align:left;padding:10px 14px;">T &nbsp; ' + esc(t('recenter_grip')) + '</button>' +
      '<button class="lw-btn-dark" id="lwp-rst" style="text-align:left;padding:10px 14px;">🎯 &nbsp; ' + esc(t('reset_tracking')) + '</button>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 4px;border-top:1px solid rgba(255,255,255,0.14);">' +
      '<span style="font-size:13px;font-weight:900;">' + esc(t('sound')) + '</span>' +
      '<div class="lw-toggle ' + (st.sound ? 'on' : '') + '" id="lwp-snd"><div class="lw-toggle-knob"></div></div></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 4px;">' +
      '<span style="font-size:13px;font-weight:900;">' + esc(t('flick_reload')) + '</span>' +
      '<div class="lw-toggle ' + (st.flickReload ? 'on' : '') + '" id="lwp-flk"><div class="lw-toggle-knob"></div></div></div>' +
      '</div></div>';

    document.body.appendChild(wrap);

    document.getElementById('lwp-resume').onclick = function () { sfxUI('continue'); wrap.remove(); isPaused = false; };
    document.getElementById('lwp-exit').onclick = function () { sfxUI('back'); wrap.remove(); finishMatch(false, true); };
    document.getElementById('lwp-rec').onclick = function () { sfxUI('tip'); recoilY = 0; wrap.remove(); isPaused = false; };
    document.getElementById('lwp-rst').onclick = function () {
      sfxUI('tip');
      baseYaw = null; basePitch = null;
      gyroYaw = 0; gyroPitch = 0;
      aimOffYaw = 0; aimOffPitch = 0;
      syncAim();
      wrap.remove(); isPaused = false;
    };
    document.getElementById('lwp-snd').onclick = function () {
      st.sound = !st.sound;
      this.classList.toggle('on', st.sound);
      window.LW.save();
      sfxUI(st.sound ? 'toggle_on' : 'toggle_off');
    };
    document.getElementById('lwp-flk').onclick = function () {
      st.flickReload = !st.flickReload;
      this.classList.toggle('on', st.flickReload);
      window.LW.save();
      sfxUI(st.flickReload ? 'toggle_on' : 'toggle_off');
    };
  }

  function cleanup() {
    active = false;
    isPaused = false;
    isHoldingFire = false;
    firePtrId = null;
    droneThreeCache = null;
    muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    clearInterval(fireInterval);
    clearInterval(clockInt);
    clearInterval(aiTimer);
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('devicemotion', onMotion);
    if (camStream) {
      camStream.getTracks().forEach(function (tr) { tr.stop(); });
      camStream = null;
    }
    const cam = document.getElementById('camera');
    if (cam) { cam.srcObject = null; cam.classList.remove('active'); cam.style.transform = 'scale(1)'; }
    const hud = document.getElementById('lw-battle-hud');
    if (hud) hud.classList.remove('active');
    const pm = document.getElementById('lw-pause-modal');
    if (pm) pm.remove();
  }

  function finishMatch(won, bankedExit) {
    if (!active) return;
    const prevMode = mode;
    const wasTry = isTryMode;
    const fWave = wave;
    const fKills = kills;
    const fCoins = matchCoinsEarned;
    cleanup();

    if (wasTry) {
      if (window.LW.lobby) window.LW.lobby.open('HOME');
      return;
    }

    let xpAdded = 0;
    let totalBonus = fCoins;
    if (won) totalBonus += 45;
    else if (bankedExit && fKills > 0) totalBonus += 15;

    if (totalBonus > 0) window.LW.addCoins(totalBonus);
    const res = window.LW.recordMatchResult({
      won: won || (bankedExit && fWave >= 2),
      kills: fKills,
      wave: fWave,
      waveCleared: Math.max(0, fWave - 1)
    });
    xpAdded = res.xpAdded;

    sfxUI(won || bankedExit ? 'wheel_win' : 'back');

    const wrap = document.createElement('div');
    wrap.id = 'lw-result-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '98500';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:460px;text-align:center;">' +
      '<div class="font-hud" style="font-size:32px;font-weight:900;color:' + (won || bankedExit ? '#00e676' : '#f87171') + ';margin-bottom:8px;">' + esc(won ? t('victory') : (bankedExit ? 'MATCH SAVED' : t('defeat'))) + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0;">' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">TAGS</div><div class="font-hud" style="font-size:20px;">' + fKills + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:20px;color:#facc15;">+' + totalBonus + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:20px;color:#38bdf8;">+' + xpAdded + '</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;">' +
      '<button class="lw-btn-dark" id="lwr-home" style="flex:1;">' + esc(t('home')) + '</button>' +
      '<button class="lw-btn-green" id="lwr-again" style="flex:1;">' + esc(t('play_again')) + '</button>' +
      '</div></div>';
    document.body.appendChild(wrap);

    document.getElementById('lwr-home').onclick = function () {
      sfxUI('back');
      wrap.remove();
      if (window.LW.lobby) window.LW.lobby.open('HOME');
    };
    document.getElementById('lwr-again').onclick = function () {
      sfxUI('play');
      wrap.remove();
      start(prevMode);
    };
  }

  function start(matchMode, opts) {
    const o = opts || {};
    cleanup();
    const lobby = document.getElementById('lw-lobby-v2');
    if (lobby) lobby.classList.remove('active');

    active = true;
    isTryMode = matchMode === 'TRY';
    mode = isTryMode ? 'TRY' : (matchMode || 'SOLO');
    isPaused = false;
    isReloading = false;
    isADS = false;
    wave = 1;
    kills = 0;
    matchCoinsEarned = 0;
    hp = 500;
    maxHP = 500;
    gadgetCharges = 2;
    matchTimeSec = 180;
    baseYaw = null;
    basePitch = null;
    gyroYaw = 0;
    gyroPitch = 0;
    aimOffYaw = 0;
    aimOffPitch = 0;
    aimYaw = 0;
    aimPitch = 0;
    recoilY = 0;
    myPosX = 0;
    lockedPerson = null;
    remotePlayers = {};

    activeWeaponId = o.weaponId || window.LW.state.equippedWeapon || 'viper';
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag;
    maxAmmo = wStats.mag;

    if (window.LW && window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') {
      window.LW.ui.forceLandscapeLock();
    }

    ensureHUD();
    renderWeaponInHand();
    updateHUD();
    initCamera();
    bindNetData();
    initPersonAI();

    if (mode === 'SOLO' || mode === 'TRY') {
      spawnDroneWave();
    } else if (mode === 'ONLINE_AR') {
      const peers = Object.keys(window.LW.net.peersInfo);
      if (peers.length === 0) {
        remotePlayers.bot1 = {
          isBot: true, name: 'AR_RIVAL_BOT', weapon: 'rattler', finish: 'CARBON_WEAVE',
          team: 'BRAVO', yaw: 0, pitch: 0, vx: 12, hp: 500, bobPhase: 0, botShotCD: 2.4, hitFlash: 0
        };
      } else {
        peers.forEach(function (pid) {
          const info = window.LW.net.peersInfo[pid];
          remotePlayers[pid] = {
            isBot: false, name: info.name, weapon: info.weapon, finish: info.finish,
            team: info.team, yaw: 0, pitch: 0, hp: 500, bobPhase: 0, hitFlash: 0
          };
        });
      }
    }

    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('devicemotion', onMotion);

    clockInt = setInterval(function () {
      if (!active || isPaused || isTryMode) return;
      matchTimeSec--;
      const m = String(Math.floor(matchTimeSec / 60)).padStart(2, '0');
      const s = String(matchTimeSec % 60).padStart(2, '0');
      const tm = document.getElementById('lwb-timer');
      if (tm) tm.textContent = m + ':' + s;
      if (matchTimeSec <= 0) finishMatch(true, false);
    }, 1000);

    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  window.LW = window.LW || {};
  window.LW.combat = {
    start: start,
    stop: cleanup
  };
})();