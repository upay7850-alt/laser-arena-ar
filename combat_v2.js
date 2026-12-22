/* combat_v2.js - Laser Arena AR Combat (Real 3D drone.glb, +-40deg Responsive Gyro, 3D FPS Weapon & Crosshair-Locked Barrel/Laser) */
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

  let recoilKick = 0;
  let fireAlignAlpha = 0;

  let drones = [];
  let remotePlayers = {};
  let myPosX = 0;
  let myDodgingDir = 0;
  let lockedPerson = null;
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

  // Unified Transparent 3D AR Scene
  let arRenderer = null;
  let arEnvRT = null;
  let arScene = null;
  let arCamera = null;
  let fpsHolder = null;
  let fpsRig = null;
  let fpsTicket = 0;
  let droneTemplate = null;
  const arLaserBolts = [];

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
  }
  function isVoiceMode() { return mode === 'FFA' || mode === 'TEAMS' || mode === 'ONLINE_AR'; }

  function isCssRotated() {
    return window.innerHeight > window.innerWidth;
  }

  function toAppDelta(dx, dy) {
    return isCssRotated() ? { dx: dy, dy: -dx } : { dx: dx, dy: dy };
  }

  function syncAim() {
    aimYaw = Math.max(-52, Math.min(52, gyroYaw + aimOffYaw));
    aimPitch = Math.max(-42, Math.min(42, gyroPitch + aimOffPitch));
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
      '<path d="M62,162 L84,162 L78,246 L50,246 Z" fill="url(#lwAvArmor)" stroke="#475569" stroke-width="2"/>' +
      '<path d="M96,162 L118,162 L130,246 L102,246 Z" fill="url(#lwAvArmor)" stroke="#475569" stroke-width="2"/>' +
      '<path d="M46,80 L134,80 L124,154 L56,154 Z" fill="url(#lwAvVest)" stroke="#64748b" stroke-width="2"/>' +
      '<circle cx="90" cy="96" r="5" fill="' + col + '"/>' +
      '<path d="M62,44 C62,18 118,18 118,44 L116,66 Q90,78 64,66 Z" fill="url(#lwAvArmor)" stroke="#94a3b8" stroke-width="2.2"/>' +
      '<path d="M68,38 Q90,32 112,38 L110,54 Q90,60 70,54 Z" fill="url(#lwAvVisor)" stroke="#e0f2fe" stroke-width="1.4"/>' +
      '<g transform="translate(52,110) scale(0.32)">' + (gunHTML || '') + '</g>' +
      '</svg>'
    );
  }

  function createFallback3DDroneMesh(isBoss) {
    const THREE = window.THREE;
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x7c2d12 : 0x334155, roughness: 0.35, metalness: 0.65 });
    const coreMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xfacc15 : 0xef4444 });
    const ringMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xf97316 : 0x2dd4bf });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), hullMat);
    body.scale.set(1.2, 0.72, 1.0);
    g.add(body);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), coreMat);
    eye.position.set(0, 0, 0.36);
    g.add(eye);

    [-0.75, 0.75].forEach(function (rx) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.12), hullMat);
      arm.position.set(rx * 0.6, 0.06, 0);
      g.add(arm);

      const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 20), ringMat);
      rotor.rotation.x = Math.PI / 2;
      rotor.position.set(rx, 0.08, 0);
      g.add(rotor);
    });
    return g;
  }

  function buildDrone3DMesh(isBoss) {
    const THREE = window.THREE;
    const wrap = new THREE.Group();

    if (droneTemplate) {
      const clone = droneTemplate.clone(true);
      if (window.LW && window.LW.w3d) window.LW.w3d.brightenModel(clone);
      if (isBoss) {
        clone.traverse(function (n) {
          if (n.isMesh && n.material) {
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            mats.forEach(function (m) {
              if (m.emissive) { m.emissive.setHex(0xea580c); m.emissiveIntensity = 0.4; }
            });
          }
        });
      }
      wrap.add(clone);
    } else {
      wrap.add(createFallback3DDroneMesh(isBoss));
    }

    const scaleBoost = isBoss ? 1.45 : 1.0;
    wrap.scale.setScalar(scaleBoost);
    return wrap;
  }

  async function initAR3DScene() {
    const hud = document.getElementById('lw-battle-hud');
    const stageHost = document.getElementById('lwb-3d-host');
    if (!hud || !stageHost || !window.LW || !window.LW.w3d) return;

    const ok = await window.LW.w3d.ensureEngine();
    if (!ok || !active || !document.body.contains(stageHost)) return;

    const THREE = window.THREE;
    const w = hud.clientWidth || window.innerWidth;
    const h = hud.clientHeight || window.innerHeight;

    arScene = new THREE.Scene();
    arCamera = new THREE.PerspectiveCamera(56, w / h, 0.05, 120);
    arCamera.rotation.order = 'YXZ';
    arScene.add(arCamera);

    try {
      arRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
      arRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      arRenderer.setSize(w, h);
    } catch (e) {
      return;
    }

    arRenderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    stageHost.appendChild(arRenderer.domElement);

    arEnvRT = window.LW.w3d.createStudioEnvironment(arRenderer, arScene);
    window.LW.w3d.addStudioLights(arScene, 1.15);

    fpsHolder = new THREE.Group();
    fpsHolder.position.set(0.18, -0.22, -0.58);
    arCamera.add(fpsHolder);

    loadFPS3DWeapon(activeWeaponId);

    // Load real 3D drone.glb
    try {
      const gltf = await window.LW.w3d.loadGLB('./drone.glb');
      if (!active) return;
      const raw = gltf.scene.clone(true);
      const wrap = new THREE.Group();
      wrap.add(raw);
      raw.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(raw);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const s = 1.65 / maxDim;
      raw.position.sub(center);
      wrap.scale.setScalar(s);
      droneTemplate = wrap;

      // Upgrade any already-spawned drones with the real 3D drone.glb mesh
      drones.forEach(function (d) {
        if (d.mesh && arScene) {
          arScene.remove(d.mesh);
        }
        d.mesh = buildDrone3DMesh(d.isBoss);
        if (arScene) arScene.add(d.mesh);
      });
    } catch (e) {
      // Fallback 3D drone mesh already active
    }
  }

  function loadFPS3DWeapon(weaponId) {
    if (!fpsHolder || !window.LW || !window.LW.w3d) return;
    const myTicket = ++fpsTicket;
    const st = window.LW.state;
    const isPistol = weaponId === 'viper' || weaponId === 'onyx';

    window.LW.w3d.buildWeaponRig(weaponId, {
      finish: window.LW.getGunFinish ? window.LW.getGunFinish(weaponId) : 'FACTORY',
      parts: (st && st.attachments && st.attachments[weaponId]) || {},
      charm: window.LW.getGunCharm ? window.LW.getGunCharm(weaponId) : null,
      targetLength: isPistol ? 0.34 : 0.56
    }).then(function (rig) {
      if (!active || !rig || myTicket !== fpsTicket || !fpsHolder) {
        if (rig) rig.dispose();
        return;
      }
      if (fpsRig) {
        fpsHolder.remove(fpsRig.group);
        fpsRig.dispose();
      }
      fpsRig = rig;
      fpsHolder.add(rig.group);
    }).catch(function () {});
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
      '<div id="lwb-3d-host" style="position:absolute;inset:0;z-index:8;pointer-events:none;"></div>' +
      '<div class="lw-drone-layer" id="lwb-entities" style="z-index:10;"></div>' +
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
    initAR3DScene();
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
      const d = toAppDelta(e.clientX - fireSX, e.clientY - fireSY);
      fireSX = e.clientX;
      fireSY = e.clientY;
      aimOffYaw = Math.max(-42, Math.min(42, aimOffYaw + d.dx * (isADS ? 0.11 : 0.18)));
      aimOffPitch = Math.max(-36, Math.min(36, aimOffPitch - d.dy * (isADS ? 0.1 : 0.16)));
      syncAim();

      const dBtn = toAppDelta(e.clientX - fireStartX, e.clientY - fireStartY);
      const ox = Math.max(-16, Math.min(16, dBtn.dx));
      const oy = Math.max(-16, Math.min(16, dBtn.dy));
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
      const d = toAppDelta(e.clientX - dragSX, e.clientY - dragSY);
      aimOffYaw = Math.max(-42, Math.min(42, aimOffYaw + d.dx * 0.18));
      aimOffPitch = Math.max(-36, Math.min(36, aimOffPitch - d.dy * 0.15));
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
    clearTimeout(el._t);
    el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, 1200);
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
    loadFPS3DWeapon(activeWeaponId);
    updateHUD();
  }

  function toggleADS() {
    isADS = !isADS;
    sfxUI('tip');
    const cam = document.getElementById('camera');
    const ch = document.getElementById('lwb-crosshair');
    const btn = document.getElementById('lwb-aim');
    if (cam) cam.style.transform = isADS ? 'scale(' + Math.min(2.4, wStats.zoom) + ')' : 'scale(1)';
    if (ch) ch.classList.toggle('ads', isADS);
    if (btn) btn.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)';
  }

  // Fires a straight 3D laser beam from the aligned 3D barrel/silencer tip straight into center crosshair!
  function spawnAR3DLaserBeam(targetWorldPoint) {
    if (window.LW.state.hideFlashes || !arScene || !arCamera || !window.THREE) return;
    const THREE = window.THREE;
    const trId = window.LW.getGunTracer(activeWeaponId);
    const tr = window.LW.weapons.findTracer(trId);
    const colHex = parseInt(String(tr.color || '#fde68a').replace('#', ''), 16);

    arScene.updateMatrixWorld(true);
    const muzzlePos = new THREE.Vector3();
    if (fpsRig && fpsRig.muzzleAnchor) {
      fpsRig.muzzleAnchor.getWorldPosition(muzzlePos);
    } else {
      muzzlePos.set(0.05, -0.1, -0.5).applyMatrix4(arCamera.matrixWorld);
    }

    const endPos = targetWorldPoint
      ? targetWorldPoint.clone()
      : new THREE.Vector3(0, 0, -18).applyMatrix4(arCamera.matrixWorld);

    const dir = endPos.clone().sub(muzzlePos);
    const len = dir.length();
    if (len < 0.1) return;

    const boltGeo = new THREE.CylinderGeometry(0.018, 0.018, Math.min(len, 8.0), 8);
    boltGeo.rotateX(Math.PI / 2);
    const bolt = new THREE.Mesh(
      boltGeo,
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.96 })
    );
    bolt.position.copy(muzzlePos).addScaledVector(dir.normalize(), Math.min(len * 0.5, 4.0));
    bolt.lookAt(endPos);
    arScene.add(bolt);
    arLaserBolts.push({ mesh: bolt, life: 0.11, maxLife: 0.11 });

    if (!wStats.suppressed) {
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
      );
      flash.position.copy(muzzlePos);
      arScene.add(flash);
      arLaserBolts.push({ mesh: flash, life: 0.07, maxLife: 0.07 });
    }
  }

  function triggerExplosionFX(px, py) {
    const layer = document.getElementById('lwb-entities');
    if (!layer) return;
    const ring = document.createElement('div');
    ring.style.cssText = 'position:absolute;left:' + px + 'px;top:' + py + 'px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#facc15 35%,#f97316 65%,transparent 75%);pointer-events:none;animation:lwExplode 0.35s ease-out forwards;';
    layer.appendChild(ring);
    setTimeout(function () { ring.remove(); }, 360);
  }

  function alignGunToCrosshairImmediate() {
    if (!fpsHolder || !arCamera || !window.THREE) return;
    const THREE = window.THREE;
    fireAlignAlpha = 1.0;
    fpsHolder.position.set(isADS ? 0.0 : 0.05, isADS ? -0.10 : -0.12, -0.50);
    const targetLocal = new THREE.Vector3(0, 0, -18);
    const m = new THREE.Matrix4().lookAt(targetLocal, fpsHolder.position, new THREE.Vector3(0, 1, 0));
    fpsHolder.quaternion.setFromRotationMatrix(m);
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

    // Lift & straighten 3D gun barrel right into the center crosshair BEFORE spawning laser!
    alignGunToCrosshairImmediate();
    recoilKick = Math.min(0.11, recoilKick + (wStats.climb * 0.05));

    if (curAmmo > 0 && curAmmo <= 3 && window.LW.sfx) window.LW.sfx.playLowAmmo();

    const hud = document.getElementById('lw-battle-hud');
    const W = hud ? hud.clientWidth : window.innerWidth;
    const H = hud ? hud.clientHeight : window.innerHeight;
    const cx = W / 2;
    const cy = H / 2;

    let hitPointWorld = null;

    if (mode === 'SOLO' || mode === 'TRY') {
      let hitAny = false;
      for (let i = drones.length - 1; i >= 0; i--) {
        const d = drones[i];
        if (!d.inFront) continue;
        const hitRadius = isADS ? 78 : (d.isBoss ? 86 : 66);

        if (Math.hypot(d.sx - cx, d.sy - cy) <= hitRadius) {
          const isHeadshot = d.sy <= (cy - 8);
          const finalDmg = Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0));
          hitPointWorld = d.worldPos ? d.worldPos.clone() : null;

          d.hp -= finalDmg;
          d.hitFlash = 0.14;
          hitAny = true;

          if (isHeadshot) flashBanner('HEADSHOT! ⚡');

          if (d.hp <= 0) {
            triggerExplosionFX(d.sx, d.sy);
            if (window.LW.sfx) window.LW.sfx.playDroneBlast();
            kills++;
            if (!isTryMode) matchCoinsEarned += (d.isBoss ? 30 : 10);
            if (d.mesh && arScene) arScene.remove(d.mesh);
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

    spawnAR3DLaserBeam(hitPointWorld);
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
      for (let i = drones.length - 1; i >= 0; i--) {
        drones[i].hp -= 120;
        if (drones[i].hp <= 0) {
          if (drones[i].mesh && arScene) arScene.remove(drones[i].mesh);
          drones.splice(i, 1);
        }
      }
      flashBanner('GRENADE BLAST!');
      if (drones.length === 0 && (mode === 'SOLO' || mode === 'TRY')) {
        wave++;
        setTimeout(function () { if (active) spawnDroneWave(); }, 800);
      }
    }
  }

  function spawnDroneWave() {
    drones.forEach(function (d) {
      if (d.mesh && arScene) arScene.remove(d.mesh);
    });
    drones = [];

    const isBossWave = wave % 3 === 0;
    const count = isBossWave ? 1 : Math.min(4, 1 + Math.floor((wave + 1) / 2));

    for (let i = 0; i < count; i++) {
      const maxH = isBossWave ? (220 + wave * 40) : (60 + wave * 25);
      // Spawn cleanly in front (+-16 deg) so drone is IMMEDIATELY visible!
      const startYaw = (i - (count - 1) / 2) * 10 + (Math.random() - 0.5) * 6;
      const startPitch = (Math.random() - 0.5) * 10;
      const mesh = window.THREE ? buildDrone3DMesh(isBossWave) : null;
      if (mesh && arScene) arScene.add(mesh);

      drones.push({
        id: 'd' + Date.now() + i,
        yaw: startYaw,
        pitch: startPitch,
        dist: isBossWave ? 10.5 : 8.5 + (i % 2) * 1.2,
        vx: (Math.random() < 0.5 ? -1 : 1) * (5 + wave * 1.15),
        hp: maxH,
        maxHp: maxH,
        isBoss: isBossWave,
        bob: Math.random() * Math.PI * 2,
        shotCD: 2.5 + Math.random() * 1.6,
        hitFlash: 0,
        mesh: mesh,
        worldPos: window.THREE ? new window.THREE.Vector3() : null,
        sx: 0,
        sy: 0,
        inFront: true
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

  function updateARCameraAndGun(dt, hudW, hudH) {
    if (!arRenderer || !arScene || !arCamera || !window.THREE) return;
    const THREE = window.THREE;

    const aspect = (hudW || window.innerWidth) / Math.max(1, hudH || window.innerHeight);
    if (Math.abs(arCamera.aspect - aspect) > 0.01) {
      arCamera.aspect = aspect;
      arRenderer.setSize(hudW, hudH);
    }

    const targetFov = isADS ? Math.max(28, 56 / Math.min(2.2, wStats.zoom)) : 56;
    arCamera.fov += (targetFov - arCamera.fov) * Math.min(1, dt * 14);
    arCamera.updateProjectionMatrix();

    // Rotate AR camera to match gyro/drag aim
    arCamera.rotation.y = THREE.MathUtils.degToRad(-aimYaw);
    arCamera.rotation.x = THREE.MathUtils.degToRad(aimPitch);

    // Smoothly align 3D gun barrel toward exact center crosshair when firing or ADS!
    const targetAlign = (isHoldingFire || isADS) ? 1.0 : 0.0;
    const lerpSpd = targetAlign > fireAlignAlpha ? 24 : 7;
    fireAlignAlpha += (targetAlign - fireAlignAlpha) * Math.min(1, dt * lerpSpd);

    recoilKick = Math.max(0, recoilKick - dt * 0.45);

    if (fpsHolder) {
      const hipX = 0.20, hipY = -0.22, hipZ = -0.58;
      const aimX = isADS ? 0.0 : 0.05;
      const aimY = isADS ? -0.10 : -0.12;
      const aimZ = -0.50 + recoilKick;

      fpsHolder.position.set(
        hipX + (aimX - hipX) * fireAlignAlpha,
        hipY + (aimY - hipY) * fireAlignAlpha,
        hipZ + (aimZ - hipZ) * fireAlignAlpha
      );

      const targetLocal = new THREE.Vector3(0, 0, -18);
      const m = new THREE.Matrix4().lookAt(targetLocal, fpsHolder.position, new THREE.Vector3(0, 1, 0));
      fpsHolder.quaternion.setFromRotationMatrix(m);
    }

    for (let i = arLaserBolts.length - 1; i >= 0; i--) {
      const b = arLaserBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        arScene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        arLaserBolts.splice(i, 1);
      } else {
        b.mesh.material.opacity = b.life / b.maxLife;
      }
    }

    arCamera.updateMatrixWorld(true);
    arRenderer.render(arScene, arCamera);
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000 || 0.016);
    lastFrameTs = ts;

    if (!isPaused) {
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
        const hudW = hud.clientWidth || window.innerWidth;
        const hudH = hud.clientHeight || window.innerHeight;
        const cx = hudW / 2;
        const cy = hudH / 2;
        const ch = document.getElementById('lwb-crosshair');
        let anyLock = lockedPerson ? true : false;

        // Soft aim assist while firing
        if (isHoldingFire && (mode === 'SOLO' || mode === 'TRY')) {
          let bestD = null;
          let bestDist = 135;
          for (let i = 0; i < drones.length; i++) {
            const d = drones[i];
            if (!d.inFront) continue;
            const dist = Math.hypot(d.sx - cx, d.sy - cy);
            if (dist < bestDist) { bestDist = dist; bestD = d; }
          }
          if (bestD) {
            const pull = Math.min(1, dt * 4.5);
            aimOffYaw += (bestD.yaw - aimYaw) * pull;
            aimOffPitch = Math.max(-36, Math.min(36, aimOffPitch + (bestD.pitch - aimPitch) * pull));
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
            aimOffPitch = Math.max(-36, Math.min(36, aimOffPitch + (bestR.pitch - aimPitch) * pull));
            syncAim();
          }
        }

        // Update 3D Drones FIRST inside arScene, then draw lightweight 2D HP bars / Red Edge Arrows!
        if (mode === 'SOLO' || mode === 'TRY') {
          let overlayHTML = '';
          const THREE = window.THREE;
          const proj = THREE ? new THREE.Vector3() : null;

          for (let i = 0; i < drones.length; i++) {
            const d = drones[i];
            d.bob += dt * 3.1;
            d.yaw += d.vx * dt;
            // Lock patrol inside +-38 deg front arc (no 360 spinning!)
            if (d.yaw > 38) { d.yaw = 38; d.vx = -Math.abs(d.vx); }
            if (d.yaw < -38) { d.yaw = -38; d.vx = Math.abs(d.vx); }
            if (d.hitFlash > 0) d.hitFlash -= dt;

            if (THREE && d.worldPos) {
              const yRad = THREE.MathUtils.degToRad(d.yaw);
              const pRad = THREE.MathUtils.degToRad(d.pitch);
              const bobY = Math.sin(d.bob) * 0.35;
              d.worldPos.set(
                Math.sin(yRad) * Math.cos(pRad) * d.dist,
                Math.sin(pRad) * d.dist + bobY,
                -Math.cos(yRad) * Math.cos(pRad) * d.dist
              );

              if (d.mesh) {
                d.mesh.position.copy(d.worldPos);
                d.mesh.lookAt(0, d.worldPos.y * 0.6, 0);
                d.mesh.rotation.z = Math.sin(d.bob * 0.7) * 0.08;
              }

              if (arCamera && proj) {
                arCamera.updateMatrixWorld(true);
                proj.copy(d.worldPos).project(arCamera);
                d.inFront = proj.z < 1.0;
                d.sx = (proj.x * 0.5 + 0.5) * hudW;
                d.sy = (-proj.y * 0.5 + 0.5) * hudH;
              }
            } else {
              d.inFront = true;
              d.sx = cx + (d.yaw - aimYaw) * 11;
              d.sy = cy - (d.pitch - aimPitch) * 10 + Math.sin(d.bob) * 10;
            }

            const isVisible = d.inFront && d.sx >= 24 && d.sx <= (hudW - 24) && d.sy >= 42 && d.sy <= (hudH - 42);
            if (isVisible) {
              if (Math.hypot(d.sx - cx, d.sy - cy) <= (isADS ? 78 : (d.isBoss ? 86 : 66))) anyLock = true;

              d.shotCD -= dt;
              if (d.shotCD <= 0) {
                d.shotCD = d.isBoss ? 1.8 : 2.6 + Math.random() * 1.4;
                if (window.LW.sfx) window.LW.sfx.playDroneShot();
                applyDamageToMe(d.isBoss ? 28 : 16, null);
              }

              const hpPct = Math.max(0, (d.hp / d.maxHp) * 100).toFixed(0);
              const barOffset = d.isBoss ? 68 : 48;
              overlayHTML +=
                '<div style="position:absolute;left:' + d.sx.toFixed(1) + 'px;top:' + (d.sy - barOffset).toFixed(1) + 'px;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none;">' +
                '<div class="lw-drone-arrow" style="margin-bottom:4px;"></div>' +
                '<div class="lw-drone-hp-bg" style="width:' + (d.isBoss ? 92 : 68) + 'px;"><div class="lw-drone-hp-fill" style="width:' + hpPct + '%;background:' + (d.isBoss ? '#f97316' : '#ef4444') + ';"></div></div></div>';
            } else {
              // Red directional arrow when drone is outside view
              const dx = d.inFront ? (d.sx - cx) : -(d.sx - cx);
              const dy = d.inFront ? (d.sy - cy) : -(d.sy - cy);
              const ang = Math.atan2(dy, dx);
              const edgeX = Math.max(28, Math.min(hudW - 28, cx + Math.cos(ang) * (hudW * 0.44)));
              const edgeY = Math.max(54, Math.min(hudH - 54, cy + Math.sin(ang) * (hudH * 0.4)));
              const angleDeg = (ang * 180 / Math.PI + 90).toFixed(0);

              overlayHTML +=
                '<div style="position:absolute;left:' + edgeX.toFixed(1) + 'px;top:' + edgeY.toFixed(1) + 'px;transform:translate(-50%,-50%) rotate(' + angleDeg + 'deg);width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-bottom:16px solid #ef4444;filter:drop-shadow(0 0 8px #ef4444);pointer-events:none;"></div>';
            }
          }
          layer.innerHTML = overlayHTML;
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
            const isVisible = rawX >= -20 && rawX <= (hudW + 20) && rawY >= -20 && rawY <= (hudH + 40);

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
              const edgeX = Math.max(26, Math.min(hudW - 26, rawX));
              const edgeY = Math.max(54, Math.min(hudH - 54, rawY));
              const angleDeg = (Math.atan2(rawY - cy, rawX - cx) * 180 / Math.PI + 90).toFixed(0);
              html +=
                '<div style="position:absolute;left:' + edgeX + 'px;top:' + edgeY + 'px;transform:translate(-50%,-50%) rotate(' + angleDeg + 'deg);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:14px solid #38bdf8;filter:drop-shadow(0 0 6px #38bdf8);pointer-events:none;"></div>';
            }
          });
          layer.innerHTML = html;
        }

        if (ch) ch.classList.toggle('locked', anyLock);
        updateARCameraAndGun(dt, hudW, hudH);
      }
    }

    rafId = requestAnimationFrame(gameLoop);
  }

  // Responsive +-45 deg Gyroscope (10-15cm phone turn reaches full patrol arc without 360 spinning!)
  function onOrientation(e) {
    if (!active || isPaused) return;
    if (typeof e.alpha !== 'number') return;

    const screenAngle = (screen.orientation && screen.orientation.angle != null)
      ? screen.orientation.angle
      : (window.orientation || 0);

    let currentYaw = e.alpha;
    let currentPitch = 0;

    if (screenAngle === 90) {
      currentPitch = (e.gamma != null && Math.abs(e.gamma) < 85) ? e.gamma : 0;
    } else if (screenAngle === 270 || screenAngle === -90) {
      currentPitch = (e.gamma != null && Math.abs(e.gamma) < 85) ? -e.gamma : 0;
    } else {
      currentPitch = e.beta != null ? (e.beta - 90) : 0;
    }

    if (baseYaw === null || basePitch === null) {
      baseYaw = currentYaw;
      basePitch = currentPitch;
    }

    let dY = currentYaw - baseYaw;
    if (dY > 180) dY -= 360;
    if (dY < -180) dY += 360;

    const dP = currentPitch - basePitch;

    // 2.35x gain + front arc clamp (+-44 deg yaw, +-30 deg pitch) -> 10-15cm movement sweeps entire target zone!
    gyroYaw = Math.max(-44, Math.min(44, -dY * 2.35));
    gyroPitch = Math.max(-30, Math.min(30, dP * 1.9));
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
    window.LW._inPermissionPrompt = true;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        cam.srcObject = camStream;
        cam.classList.add('active');
      }
    } catch (e) {
      cam.classList.remove('active');
    } finally {
      setTimeout(function () { window.LW._inPermissionPrompt = false; }, 350);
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
    document.getElementById('lwp-rec').onclick = function () { sfxUI('tip'); recoilKick = 0; wrap.remove(); isPaused = false; };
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
    muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    clearInterval(fireInterval);
    clearInterval(clockInt);
    clearInterval(aiTimer);
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('devicemotion', onMotion);

    if (fpsRig) {
      try { fpsRig.dispose(); } catch (e) {}
      fpsRig = null;
    }
    arLaserBolts.forEach(function (b) {
      if (arScene) arScene.remove(b.mesh);
      if (b.mesh.geometry) b.mesh.geometry.dispose();
      if (b.mesh.material) b.mesh.material.dispose();
    });
    arLaserBolts.length = 0;
    drones.forEach(function (d) {
      if (d.mesh && arScene) arScene.remove(d.mesh);
    });
    drones = [];
    if (arEnvRT && arEnvRT.dispose) { try { arEnvRT.dispose(); } catch (e) {} arEnvRT = null; }
    if (arRenderer) {
      try { arRenderer.dispose(); } catch (e) {}
      if (arRenderer.domElement && arRenderer.domElement.parentNode) arRenderer.domElement.remove();
      arRenderer = null;
    }
    arScene = null;
    arCamera = null;
    fpsHolder = null;

    if (camStream) {
      camStream.getTracks().forEach(function (tr) { tr.stop(); });
      camStream = null;
    }
    const cam = document.getElementById('camera');
    if (cam) { cam.srcObject = null; cam.classList.remove('active'); cam.style.transform = 'scale(1)'; }
    const hud = document.getElementById('lw-battle-hud');
    if (hud) { hud.classList.remove('active'); hud.innerHTML = ''; }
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
    recoilKick = 0;
    fireAlignAlpha = 0;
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