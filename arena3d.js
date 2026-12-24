/* arena3d.js - Laser Arena AR Clash 3D v4.0.4 (Shared combat_gadgets.js SVG Slot/Slide Tray, Real 3D Throw Arc + Bounce + Fuse Timer for Grenade/Flashbang/Smoke, P2P Sync & HUD Customizer Slot; BO5/7/11, PRISM_PULSE, 360° Free-Look & Gyro Preserved) */
(function () {
  const ROUND_SECONDS = 90;
  const PLAYER_SPEED = 3.9, SPRINT_SPEED = 5.4, CROUCH_SPEED = 2.4, BOT_SPEED = 2.25;
  const RETICLE_LEFT_PCT = 51, RETICLE_TOP_PCT = 44;
  const RETICLE_NDC_X = (RETICLE_LEFT_PCT / 100) * 2 - 1;
  const RETICLE_NDC_Y = -((RETICLE_TOP_PCT / 100) * 2 - 1);

  let active = false, paused = false, roundEnding = false, useAiBots = false, hasOpposingTeam = false;
  let rootEl = null, arenaCtx = null, renderer = null, scene = null, camera = null, coverMeshes = [];
  let rafId = null, clockInt = null, fireInterval = null, roundResetTimer = null, reloadTimer = null, longPressTimer = null;
  let camAdjustOpen = false, lastTs = 0, lastSyncTs = 0, netHandlerRef = null, muteDrawerOpen = false, emoteWheelOpen = false;
  let tracerBolts = [], impactSparks = [], damagePopups = [], thrownGadgets = [], smokeClouds = [], units = {};
  let myId = 'me', myTeam = 'ALPHA', isHost = true;
  let totalRounds = 5, winRounds = 3;
  let alphaWins = 0, bravoWins = 0, roundNum = 1, roundTime = ROUND_SECONDS, matchKills = 0, matchDamage = 0, matchCoins = 0;
  let activeWeaponId = 'spark9', wStats = null, curAmmo = 17, maxAmmo = 17;
  let isReloading = false, isADS = false, isCrouching = false, isSprinting = false, isHoldingFire = false, reticleSpread = 0;
  let yaw = 0, pitch = -0.04, recoilPitch = 0, camCfg = null, gadCtrl = null;
  let joyPointerId = null, joyCenterX = 0, joyCenterY = 0, joyX = 0, joyY = 0;
  let lookPointerId = null, lookSX = 0, lookSY = 0, lookStartX = 0, lookStartY = 0;
  let firePtrId = null, fireSX = 0, fireSY = 0, fireStartX = 0, fireStartY = 0;
  let aimRaycaster = null, _v1 = null, _v2 = null;
  let freeLookActive = false, freeLookYaw = 0, freeLookPitch = 0.14;
  let eyePtrId = null, eyeSX = 0, eyeSY = 0, eyeStartX = 0, eyeStartY = 0, eyeMoved = false;
  let gyroBound = false, gyroPrevA = null, gyroPrevB = null, gyroPrevG = null, gyroSmoothYaw = 0, gyroSmoothPitch = 0;

  function normalizeTotalRounds(val) { const n = Number(val); return (n === 7 || n === 11) ? n : 5; }
  function core() { return window.LW && window.LW.arenaCore; }
  function G() { return window.LW && window.LW.combatGadgets; }
  function isActiveFn() { return active; }
  function ensureScratch() { if (!_v1 && window.THREE) { _v1 = new window.THREE.Vector3(); _v2 = new window.THREE.Vector3(); aimRaycaster = new window.THREE.Raycaster(); } }
  function stObj() { return (window.LW && window.LW.state) || {}; }
  function isInvertY() { return (window.LW.settings && window.LW.settings.isInvertY) ? !!window.LW.settings.isInvertY() : !!stObj().invertY; }
  function getTouchSens() { const v = Number(stObj().touchSens); return isFinite(v) && v > 0 ? Math.max(0.3, Math.min(2.5, v)) : 1.0; }
  function getGyroCfg() { const s = stObj(); return { on: !!s.gyroEnabled, sens: (isFinite(Number(s.gyroSens)) && Number(s.gyroSens) > 0) ? Math.max(0.2, Math.min(3.0, Number(s.gyroSens))) : 1.0, invY: !!s.gyroInvertY }; }
  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sfxUI(k) { if (window.LW && window.LW.sfx) { if (window.LW.sfx.unlock) window.LW.sfx.unlock(); window.LW.sfx.playUI(k); } }
  function isCssRotated() { return window.innerHeight > window.innerWidth; }
  function toAppDelta(dx, dy) { return isCssRotated() ? { dx: dy, dy: -dx } : { dx: dx, dy: dy }; }

  function syncFreeLookUI() {
    const btn = document.getElementById('lwa3-eye'); if (btn) btn.classList.toggle('active', freeLookActive);
    const ch = document.getElementById('lwa3-ch'); if (ch) ch.style.opacity = freeLookActive ? '0' : '1';
  }
  function enterFreeLook(silent) {
    if (freeLookActive) return; freeLookActive = true; freeLookYaw = 0; freeLookPitch = 0.14;
    if (gadCtrl) gadCtrl.setArmed(false); stopHoldingFire(); clearTimeout(longPressTimer); longPressTimer = null;
    recalibrateGyro(); syncFreeLookUI(); if (!silent) showBanner('360° FREE-LOOK ON • SWIPE OR DRAG 👁️', '#38bdf8', 1200);
  }
  function exitFreeLook(silent) {
    if (!freeLookActive) return; freeLookActive = false; freeLookYaw = 0; freeLookPitch = 0.14;
    recalibrateGyro(); syncFreeLookUI(); if (!silent) showBanner('CAMERA RESET', '#00e676', 700);
  }
  function applyFreeLookDelta(dx, dy) {
    const sens = getTouchSens(); freeLookYaw -= dx * 0.0085 * sens;
    freeLookPitch = Math.max(-0.55, Math.min(1.15, freeLookPitch + dy * 0.0068 * sens));
  }

  function recalibrateGyro() { gyroPrevA = null; gyroPrevB = null; gyroPrevG = null; gyroSmoothYaw = 0; gyroSmoothPitch = 0; }
  async function requestGyroPermission() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') return (await DeviceOrientationEvent.requestPermission()) === 'granted';
      return typeof DeviceOrientationEvent !== 'undefined';
    } catch (e) { return false; }
  }
  function onDeviceOrientation(e) {
    if (!active || paused || freeLookActive || !e) return;
    const g = getGyroCfg(); if (!g.on) { recalibrateGyro(); return; }
    const a = typeof e.alpha === 'number' ? e.alpha : null, b = typeof e.beta === 'number' ? e.beta : null, gm = typeof e.gamma === 'number' ? e.gamma : null;
    if (a === null || b === null || gm === null) return;
    if (gyroPrevA === null) { gyroPrevA = a; gyroPrevB = b; gyroPrevG = gm; return; }
    let dA = ((a - gyroPrevA + 540) % 360) - 180, dB = b - gyroPrevB, dG = gm - gyroPrevG;
    gyroPrevA = a; gyroPrevB = b; gyroPrevG = gm;
    if (Math.abs(dA) > 16 || Math.abs(dB) > 16 || Math.abs(dG) > 16) return;
    const ang = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 90);
    let rawP = ang === 90 ? dG : ((ang === -90 || ang === 270) ? -dG : dB);
    if (Math.abs(dA) < 0.06) dA = 0; if (Math.abs(rawP) < 0.06) rawP = 0;
    const mult = (isADS ? 0.0085 : 0.0135) * g.sens, inv = (g.invY ? -1 : 1) * (isInvertY() ? -1 : 1);
    gyroSmoothYaw = gyroSmoothYaw * 0.55 + (dA * mult) * 0.45; gyroSmoothPitch = gyroSmoothPitch * 0.55 + (rawP * mult * inv) * 0.45;
    yaw += gyroSmoothYaw; pitch = Math.max(-0.82, Math.min(0.86, pitch + gyroSmoothPitch));
  }
  function bindGyro() { if (gyroBound || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return; window.addEventListener('deviceorientation', onDeviceOrientation, true); gyroBound = true; }
  function unbindGyro() { if (!gyroBound) return; window.removeEventListener('deviceorientation', onDeviceOrientation, true); gyroBound = false; recalibrateGyro(); }

  function loadCamConfig() {
    const def = core().DEFAULT_CAM;
    if (stObj().arenaCam) {
      const c = Object.assign({}, def, stObj().arenaCam);
      c.dist = Math.max(1.35, Math.min(4.2, Number(c.dist) || def.dist)); c.height = Math.max(1.35, Math.min(2.2, Number(c.height) || def.height)); c.shoulder = Math.max(0.25, Math.min(1.0, Number(c.shoulder) || def.shoulder));
      return c;
    }
    return Object.assign({}, def);
  }
  function saveCamConfig() { if (window.LW && window.LW.state) { window.LW.state.arenaCam = Object.assign({}, camCfg); if (window.LW.save) window.LW.save(); } }
  function closeLiveCamBar() { camAdjustOpen = false; const old = document.getElementById('lwa3-cam-bar'); if (old) old.remove(); }
  function openLiveCamBar() {
    if (!active || camAdjustOpen || !rootEl) return;
    closeLiveCamBar(); camAdjustOpen = true; sfxUI('tip'); showBanner('LIVE CAMERA ADJUST', '#38bdf8', 1100);
    const bar = document.createElement('div'); bar.id = 'lwa3-cam-bar';
    bar.style.cssText = 'pointer-events:auto;position:absolute;bottom:14px;left:50%;transform:translateX(-50%);width:min(420px,82vw);background:rgba(6,16,36,0.92);border:1.5px solid #38bdf8;border-radius:10px;padding:10px 14px;z-index:42;display:flex;flex-direction:column;gap:7px;box-shadow:0 12px 30px rgba(0,0,0,0.72);';
    bar.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;"><span class="font-hud" style="font-size:11px;color:#38bdf8;font-weight:900;">📷 LIVE CAMERA</span><div style="display:flex;gap:6px;"><button type="button" class="lw-btn-dark" id="lwa3-cb-rst" style="padding:3px 9px;font-size:10px;">RESET</button><button type="button" class="lw-btn-green" id="lwa3-cb-ok" style="padding:3px 11px;font-size:10px;">SAVE</button></div></div>' +
      '<div style="display:grid;grid-template-columns:52px 1fr 42px;gap:6px;align-items:center;font-size:10px;font-weight:900;">' +
      '<span style="color:#cbd5e1;">DIST</span><input id="lwa3-cb-d" type="range" min="135" max="420" value="' + Math.round(camCfg.dist * 100) + '" style="accent-color:#00e676;" /><span id="lwa3-cb-dv" style="color:#7dd3fc;text-align:right;">' + camCfg.dist.toFixed(2) + '</span>' +
      '<span style="color:#cbd5e1;">HEIGHT</span><input id="lwa3-cb-h" type="range" min="135" max="220" value="' + Math.round(camCfg.height * 100) + '" style="accent-color:#00e676;" /><span id="lwa3-cb-hv" style="color:#7dd3fc;text-align:right;">' + camCfg.height.toFixed(2) + '</span>' +
      '<span style="color:#cbd5e1;">SIDE</span><input id="lwa3-cb-s" type="range" min="25" max="100" value="' + Math.round(camCfg.shoulder * 100) + '" style="accent-color:#00e676;" /><span id="lwa3-cb-sv" style="color:#7dd3fc;text-align:right;">' + camCfg.shoulder.toFixed(2) + '</span></div>';
    rootEl.appendChild(bar);
    const dI = document.getElementById('lwa3-cb-d'), hI = document.getElementById('lwa3-cb-h'), sI = document.getElementById('lwa3-cb-s');
    const dv = document.getElementById('lwa3-cb-dv'), hv = document.getElementById('lwa3-cb-hv'), sv = document.getElementById('lwa3-cb-sv');
    dI.oninput = function () { camCfg.dist = Number(this.value) / 100; dv.textContent = camCfg.dist.toFixed(2); };
    hI.oninput = function () { camCfg.height = Number(this.value) / 100; hv.textContent = camCfg.height.toFixed(2); };
    sI.oninput = function () { camCfg.shoulder = Number(this.value) / 100; sv.textContent = camCfg.shoulder.toFixed(2); };
    document.getElementById('lwa3-cb-rst').onclick = function () { sfxUI('tip'); camCfg = Object.assign({}, core().DEFAULT_CAM); dI.value = String(Math.round(camCfg.dist * 100)); dv.textContent = camCfg.dist.toFixed(2); hI.value = String(Math.round(camCfg.height * 100)); hv.textContent = camCfg.height.toFixed(2); sI.value = String(Math.round(camCfg.shoulder * 100)); sv.textContent = camCfg.shoulder.toFixed(2); };
    document.getElementById('lwa3-cb-ok').onclick = function () { sfxUI('claim'); saveCamConfig(); closeLiveCamBar(); showBanner('CAMERA SAVED', '#00e676', 900); };
  }

  function getHudLayout() {
    const def = { aim: { x: 7.5, y: 83, scale: 1 }, reload: { x: 18.5, y: 84, scale: 1 }, fire: { x: 92, y: 82, scale: 1 }, gadget: { x: 89.5, y: 63, scale: 1 }, sprint: { x: 12, y: 44, scale: 1 }, crouch: { x: 79, y: 87, scale: 1 }, switchBtn: { x: 79, y: 72, scale: 1 }, joy: { x: 11, y: 62, scale: 1 } };
    try { const raw = JSON.parse(localStorage.getItem('lw_hud_layout_v1') || 'null'); if (!raw) return def; const out = {}; Object.keys(def).forEach(function (k) { out[k] = Object.assign({}, def[k], raw[k] || {}); }); return out; } catch (e) { return def; }
  }
  function hasActiveRoom() { return !!(window.LW && window.LW.lobby && window.LW.lobby.getRoomInfo && window.LW.lobby.getRoomInfo().code); }
  function exitToRoomOrHome() { if (hasActiveRoom() && window.LW.lobby.returnToRoom) window.LW.lobby.returnToRoom(); else if (window.LW && window.LW.lobby) window.LW.lobby.open('HOME'); }

  function buildScorePayload(resultText) {
    const left = [], right = [];
    Object.values(units).forEach(function (u) {
      const e = { name: u.name, kills: u.isMe ? matchKills : (u.kills || 0), damage: u.isMe ? matchDamage : (u.dmgDealt || 0), weapon: u.weapon || 'spark9', finish: u.finish || 'FACTORY', cardId: u.cardId || 'STANDARD', effectId: u.effectId || 'NONE', isMe: !!u.isMe };
      if (u.team === 'BRAVO') right.push(e); else left.push(e);
    });
    return { title: 'CLASH 3D (BO' + totalRounds + ') • ROUND ' + roundNum, mode: 'TEAM', resultText: resultText || 'LIVE SCORE', leftLabel: 'TEAM ALPHA', rightLabel: 'TEAM BRAVO', scoreLeft: alphaWins, scoreRight: bravoWins, leftTeam: left, rightTeam: right };
  }
  function openLiveScoreboard() { if (window.LW.standings && window.LW.standings.showMatchScoreboard) { sfxUI('tip'); window.LW.standings.showMatchScoreboard(buildScorePayload('LIVE SCOREBOARD'), { isEnd: false }); } }

  function clearThrownGadgets() {
    thrownGadgets.forEach(function (g) { if (scene && g.mesh) scene.remove(g.mesh); if (g.mesh) { g.mesh.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) n.material.dispose(); }); } });
    thrownGadgets = [];
    smokeClouds.forEach(function (sm) { if (scene && sm.group) scene.remove(sm.group); if (sm.group) { sm.group.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) n.material.dispose(); }); } });
    smokeClouds = [];
  }

  function spawnThrownGadget3D(gType, startPos, vel, fuseSec, ownerId, ownerTeam) {
    if (!scene || !window.THREE) return;
    const T = window.THREE, gt = String(gType || 'grenade').toLowerCase();
    const grp = new T.Group();
    const col = gt === 'flashbang' ? 0xe2e8f0 : (gt === 'smoke' ? 0x64748b : 0x65a30d);
    const bandCol = gt === 'flashbang' ? 0xfacc15 : (gt === 'smoke' ? 0x38bdf8 : 0xfacc15);
    const bodyGeo = gt === 'grenade' ? new T.SphereGeometry(0.11, 10, 10) : new T.CylinderGeometry(0.085, 0.085, 0.22, 10);
    const bodyMat = new T.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.4, emissive: 0x000000, emissiveIntensity: 0 });
    grp.add(new T.Mesh(bodyGeo, bodyMat));
    const bandMat = new T.MeshBasicMaterial({ color: bandCol });
    grp.add(new T.Mesh(new T.TorusGeometry(gt === 'grenade' ? 0.112 : 0.088, 0.016, 6, 12), bandMat));
    grp.position.set(startPos.x, startPos.y, startPos.z);
    scene.add(grp);
    thrownGadgets.push({ gType: gt, mesh: grp, bodyMat: bodyMat, bandCol: bandCol, vx: vel.x, vy: vel.y, vz: vel.z, fuse: Math.max(0.55, Number(fuseSec) || 1.4), ownerId: ownerId, ownerTeam: ownerTeam, spinX: 6 + Math.random() * 5, spinZ: 4 + Math.random() * 4 });
  }

  function spawnSmokeCloud3D(pos) {
    if (!scene || !window.THREE) return;
    const T = window.THREE, grp = new T.Group();
    const offs = [[0, 1.0, 0, 1.45], [-1.1, 0.85, 0.5, 1.15], [1.15, 0.9, -0.45, 1.15], [0.25, 1.45, 1.05, 1.08], [-0.45, 1.35, -1.05, 1.1]];
    const mats = [];
    offs.forEach(function (o) {
      const m = new T.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.01, depthWrite: false });
      const s = new T.Mesh(new T.SphereGeometry(o[3], 10, 8), m);
      s.position.set(o[0], o[1], o[2]); grp.add(s); mats.push(m);
    });
    grp.position.set(pos.x, 0, pos.z); grp.scale.setScalar(0.2); scene.add(grp);
    smokeClouds.push({ group: grp, mats: mats, age: 0, life: 7.5 });
  }

  function spawnBlastRing3D(pos) {
    if (!scene || !window.THREE || stObj().hideFlashes) return;
    const T = window.THREE;
    const m = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), new T.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 }));
    m.position.set(pos.x, Math.max(0.35, pos.y), pos.z); scene.add(m);
    impactSparks.push({ mesh: m, life: 0.34, maxLife: 0.34, blastScale: 7.5 });
  }

  function detonateGadget3D(tg) {
    const pos = tg.mesh.position.clone();
    scene.remove(tg.mesh); tg.mesh.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) n.material.dispose(); });
    const me = units[myId];
    const distMe = me ? Math.hypot(me.x - pos.x, me.z - pos.z) : 99;
    if (tg.gType === 'flashbang') {
      const isBlack = !!stObj().hideFlashes;
      if (window.LW.sfx && distMe < 24) window.LW.sfx.playFlashbang(isBlack);
      spawnImpactSpark(pos, 0xffffff);
      if (me && me.alive && (tg.ownerId !== myId ? distMe < 11.5 : distMe < 3.6)) {
        const fx = document.getElementById('screen-fx');
        if (fx) { fx.style.background = isBlack ? '#000' : '#fff'; fx.style.opacity = tg.ownerId !== myId ? '0.92' : '0.45'; setTimeout(function () { if (fx) fx.style.opacity = '0'; }, tg.ownerId !== myId ? 720 : 280); }
      }
      if (tg.ownerId === myId) showBanner('FLASHBANG DETONATED!', '#facc15', 850);
    } else if (tg.gType === 'smoke') {
      if (window.LW.sfx && distMe < 26) window.LW.sfx.playSmoke();
      spawnSmokeCloud3D(pos);
      if (tg.ownerId === myId) showBanner('SMOKE DEPLOYED', '#7dd3fc', 950);
    } else {
      if (window.LW.sfx && distMe < 32) window.LW.sfx.playExplosion();
      spawnBlastRing3D(pos);
      if (tg.ownerId === myId) {
        let hitCount = 0;
        Object.values(units).forEach(function (u) {
          if (!u.alive || u.team === tg.ownerTeam) return;
          const d = Math.hypot(u.x - pos.x, u.z - pos.z);
          if (d <= 5.8) {
            const dmg = Math.round(120 * Math.max(0.3, 1 - d / 6.8));
            hitCount++; spawnDamageNumber(new window.THREE.Vector3(u.x, 1.5, u.z), dmg, false);
            applyDamage(u.id, dmg, me || null, false);
            if (window.LW.net && !u.isBot) window.LW.net.broadcast({ type: 'a3d_hit', target: u.id, dmg: dmg, shooter: myId, head: false });
          }
        });
        showBanner(hitCount > 0 ? ('GRENADE HIT x' + hitCount + '!') : 'GRENADE BLAST!', '#f97316', 950);
      }
    }
  }

  function updateThrownGadgets(dt) {
    const C = core();
    for (let i = thrownGadgets.length - 1; i >= 0; i--) {
      const tg = thrownGadgets[i]; tg.fuse -= dt; tg.vy -= 14.5 * dt;
      let nx = tg.mesh.position.x + tg.vx * dt, ny = tg.mesh.position.y + tg.vy * dt, nz = tg.mesh.position.z + tg.vz * dt;
      if (ny < 0.14) { ny = 0.14; tg.vy = Math.abs(tg.vy) > 0.8 ? -tg.vy * 0.42 : 0; tg.vx *= 0.62; tg.vz *= 0.62; }
      const colRes = C.resolveCollisions(nx, nz, 0.16);
      if (Math.abs(colRes.x - nx) > 0.01) tg.vx *= -0.42;
      if (Math.abs(colRes.z - nz) > 0.01) tg.vz *= -0.42;
      tg.mesh.position.set(colRes.x, ny, colRes.z);
      if (ny > 0.16 || Math.hypot(tg.vx, tg.vz) > 0.25) { tg.mesh.rotation.x += tg.spinX * dt; tg.mesh.rotation.z += tg.spinZ * dt; }
      if (tg.fuse < 0.65 && tg.bodyMat) { const blink = Math.sin(tg.fuse * 32) > 0; tg.bodyMat.emissive.setHex(tg.gType === 'grenade' ? 0xef4444 : tg.bandCol); tg.bodyMat.emissiveIntensity = blink ? 0.95 : 0.08; }
      if (tg.fuse <= 0) { thrownGadgets.splice(i, 1); detonateGadget3D(tg); }
    }
    for (let j = smokeClouds.length - 1; j >= 0; j--) {
      const sm = smokeClouds[j]; sm.age += dt;
      const grow = Math.min(1, sm.age / 0.55); sm.group.scale.setScalar(0.25 + grow * 0.95);
      const fade = sm.age > sm.life - 1.2 ? Math.max(0, (sm.life - sm.age) / 1.2) : Math.min(1, sm.age / 0.45);
      sm.mats.forEach(function (m) { m.opacity = fade * 0.72; });
      if (sm.age >= sm.life) { scene.remove(sm.group); sm.group.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) n.material.dispose(); }); smokeClouds.splice(j, 1); }
    }
  }

  function throwArmedGadget() {
    const me = units[myId];
    if (!gadCtrl || !me || !me.alive || paused || roundEnding) return;
    const used = gadCtrl.consumeSelected(); if (!used) return;
    const gId = String(used.id || 'grenade').toLowerCase();
    const startPos = { x: me.x + Math.cos(yaw) * 0.24 - Math.sin(yaw) * 0.36, y: me.crouch ? 1.1 : 1.38, z: me.z - Math.sin(yaw) * 0.24 - Math.cos(yaw) * 0.36 };
    const throwP = Math.max(-0.25, Math.min(0.9, pitch + 0.24)), spd = 12.6, pc = Math.cos(throwP);
    const vel = { x: -Math.sin(yaw) * pc * spd, y: Math.sin(throwP) * spd + 1.8, z: -Math.cos(yaw) * pc * spd };
    const fuseSec = gId === 'grenade' ? 1.55 : (gId === 'smoke' ? 1.15 : 1.05);
    sfxUI('tip'); spawnThrownGadget3D(gId, startPos, vel, fuseSec, myId, myTeam);
    if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_gadget', id: myId, team: myTeam, gType: gId, sx: startPos.x, sy: startPos.y, sz: startPos.z, vx: vel.x, vy: vel.y, vz: vel.z, fuse: fuseSec });
    showBanner((G() ? G().getLabel(gId) : 'GADGET') + ' THROWN!', '#facc15', 800);
  }

  async function spawnAllUnits() {
    const C = core(); Object.keys(units).forEach(function (id) { C.disposeUnitModel(units[id], scene); }); units = {};
    const st = stObj(), peers = (window.LW.net && window.LW.net.peersInfo) ? Object.keys(window.LW.net.peersInfo) : [];
    const alpha = [], bravo = [];
    const meProf = { id: myId, name: st.name || 'YOU', team: myTeam, weapon: activeWeaponId, finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY', cardId: st.equippedCard || 'STANDARD', effectId: st.equippedEffect || 'NONE', isMe: true, isBot: false };
    if (myTeam === 'ALPHA') alpha.push(meProf); else bravo.push(meProf);
    peers.forEach(function (pid) {
      const info = window.LW.net.peersInfo[pid] || {}, tm = info.team === 'BRAVO' ? 'BRAVO' : 'ALPHA';
      const entry = { id: pid, name: info.name || 'PLAYER', team: tm, weapon: info.weapon || 'kronos', finish: info.finish || 'FACTORY', cardId: info.card || 'STANDARD', effectId: info.effect || 'NONE', isMe: false, isBot: false };
      if (tm === 'ALPHA' && alpha.length < 2) alpha.push(entry); else if (bravo.length < 2) bravo.push(entry);
    });
    if (useAiBots) {
      let bi = 1;
      while (alpha.length < 2) alpha.push({ id: 'bot_a' + (bi++), name: 'ALLY_BOT', team: 'ALPHA', weapon: 'kronos', finish: 'FACTORY', cardId: 'FIELD_DAY', effectId: 'NONE', isMe: false, isBot: true });
      while (bravo.length < 2) bravo.push({ id: 'bot_b' + (bi++), name: bravo.length === 0 ? 'SPARK_BOT' : 'SHADOW_BOT', team: 'BRAVO', weapon: bi % 2 === 0 ? 'kronos' : 'blitz5', finish: 'FACTORY', cardId: 'STATIC', effectId: 'SHOCKWAVE', isMe: false, isBot: true });
    }
    hasOpposingTeam = (alpha.length > 0 && bravo.length > 0);
    const loadPromises = [];
    alpha.concat(bravo).forEach(function (cfg, gi) {
      const slot = cfg.team === 'ALPHA' ? alpha.indexOf(cfg) : bravo.indexOf(cfg), sp = C.getSpawnPos(cfg.team, slot);
      const model = C.createSoldierModel(Object.assign({}, cfg, { palette: C.getPaletteForUnit(cfg.team, slot) }), loadPromises, scene, isActiveFn);
      model.root.position.set(sp.x, 0, sp.z); model.root.rotation.y = sp.yaw; scene.add(model.root);
      const prof = C.getWeaponRigProfile ? C.getWeaponRigProfile(cfg.weapon) : { cls: (cfg.weapon === 'spark9' || cfg.weapon === 'magno8') ? 'pistol' : 'rifle' };
      const u = { id: cfg.id, name: cfg.name, team: cfg.team, weapon: cfg.weapon, finish: cfg.finish, cardId: cfg.cardId, effectId: cfg.effectId, isMe: cfg.isMe, isBot: cfg.isBot, isPistol: prof.cls === 'pistol', slot: slot, x: sp.x, z: sp.z, yaw: sp.yaw, pitch: -0.04, targetX: sp.x, targetZ: sp.z, targetYaw: sp.yaw, targetPitch: -0.04, hp: 200, maxHp: 200, dmgDealt: 0, kills: 0, alive: true, crouch: false, moving: false, sprinting: false, firing: false, walkPhase: Math.random() * 6, flashTimer: 0, recoilKick: 0, aimHoldUntil: 0, aimPointWorld: null, botCD: 1.1 + Math.random() * 0.9, botStrafe: (gi % 2 === 0 ? 1 : -1), botDirTimer: 1.6 + Math.random() * 1.5, model: model };
      units[cfg.id] = u; loadPromises.push(C.attachWeaponRigToUnit(u, cfg.weapon, cfg.isMe, isActiveFn));
    });
    await Promise.race([Promise.allSettled(loadPromises), new Promise(function (r) { setTimeout(r, 2800); })]);
    const me = units[myId]; if (me) { yaw = me.yaw; pitch = -0.04; recoilPitch = 0; recalibrateGyro(); }
  }

  function resetRound() {
    const C = core(); clearTimeout(roundResetTimer); roundResetTimer = null; clearTimeout(reloadTimer); reloadTimer = null;
    clearThrownGadgets(); roundEnding = false; roundTime = ROUND_SECONDS; isReloading = false; curAmmo = maxAmmo;
    isCrouching = false; isSprinting = false; isHoldingFire = false; exitFreeLook(true); syncSprintBtnUI(); recalibrateGyro();
    if (gadCtrl) gadCtrl.reset(2);
    if (window.LW.net && window.LW.net.keepVoiceAlive) window.LW.net.keepVoiceAlive();
    const aL = Object.values(units).filter(function (u) { return u.team === 'ALPHA'; }), bL = Object.values(units).filter(function (u) { return u.team === 'BRAVO'; });
    Object.values(units).forEach(function (u) {
      const sp = C.getSpawnPos(u.team, Math.max(0, u.team === 'ALPHA' ? aL.indexOf(u) : bL.indexOf(u)));
      u.x = sp.x; u.z = sp.z; u.yaw = sp.yaw; u.pitch = -0.04; u.targetX = sp.x; u.targetZ = sp.z; u.targetYaw = sp.yaw; u.targetPitch = -0.04;
      u.hp = u.maxHp; u.alive = true; u.crouch = false; u.moving = false; u.sprinting = false; u.firing = false; u.recoilKick = 0; u.aimHoldUntil = 0; u.aimPointWorld = null;
      u.model.root.visible = true; u.model.gunMount.visible = true; u.model.emoteUntil = 0; u.model.procEmote = null; u.model.crouchOffsetY = 0;
      u.model.bodyGrp.rotation.x = 0; u.model.bodyGrp.position.y = 0; u.model.hitbox.scale.y = 1; u.model.hitbox.position.y = 0.98;
      u.model.root.position.set(u.x, 0, u.z); u.model.root.rotation.y = u.yaw;
      if (u.model.labelSprite) C.updateNameSpriteHP(u.model.labelSprite, 1);
      if (u.model.rig) C.applyLowReadyPose(u.model.rig, u.model.root, u.model.bodyGrp, false, performance.now(), u.isPistol, u.model, u.pitch);
    });
    const me = units[myId]; if (me) { yaw = me.yaw; pitch = -0.04; recoilPitch = 0; }
    showBanner('ROUND ' + roundNum + ' / ' + totalRounds + ' • FIGHT!', '#00e676', 1400); updateHUD();
  }

  function spawnTracerBolt(startPos, endPos, colorHex, altColorHex) {
    if (stObj().hideFlashes) return;
    const T = window.THREE, dir = new T.Vector3().subVectors(endPos, startPos), len = dir.length(); if (len < 0.15) return;
    const segLen = Math.min(len, 4.2); dir.normalize();
    const geo = new T.CylinderGeometry(0.026, 0.020, segLen, 6); geo.rotateX(Math.PI / 2);
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.96 }));
    mesh.position.copy(startPos).addScaledVector(dir, segLen * 0.5); mesh.lookAt(endPos); scene.add(mesh);
    tracerBolts.push({ mesh: mesh, start: startPos.clone(), dir: dir, len: len, segLen: segLen, life: 0.14, maxLife: 0.14 });
    if (altColorHex && altColorHex !== colorHex && len > 0.35) {
      const sl2 = Math.min(len, 2.8), g2 = new T.CylinderGeometry(0.018, 0.014, sl2, 6); g2.rotateX(Math.PI / 2);
      const m2 = new T.Mesh(g2, new T.MeshBasicMaterial({ color: altColorHex, transparent: true, opacity: 0.98 }));
      m2.position.copy(startPos).addScaledVector(dir, Math.min(len, sl2 * 0.5 + 0.38)); m2.lookAt(endPos); scene.add(m2);
      tracerBolts.push({ mesh: m2, start: startPos.clone(), dir: dir.clone(), len: len, segLen: sl2, life: 0.15, maxLife: 0.15 });
    }
  }
  function spawnImpactSpark(pos, col) {
    const T = window.THREE, m = new T.Mesh(new T.SphereGeometry(0.12, 6, 6), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 }));
    m.position.copy(pos); scene.add(m); impactSparks.push({ mesh: m, life: 0.15, maxLife: 0.15, blastScale: 1.3 });
  }
  function spawnDamageNumber(wp, dmg, isH) {
    if (!rootEl || !camera || !wp) return; const p = wp.clone().project(camera); if (p.z >= 1.0) return;
    const el = document.createElement('div'); el.className = 'lwa3-dmg-num ' + (isH ? 'head' : 'body'); el.textContent = (isH ? '⚡-' : '-') + dmg;
    el.style.left = ((p.x * 0.5 + 0.5) * (rootEl.clientWidth || window.innerWidth)).toFixed(1) + 'px';
    el.style.top = ((-p.y * 0.5 + 0.5) * (rootEl.clientHeight || window.innerHeight) - 18).toFixed(1) + 'px';
    rootEl.appendChild(el); damagePopups.push({ el: el, life: 0.72, driftX: (Math.random() - 0.5) * 18 });
  }
  function getGunMuzzleWorldPos(unit) {
    const v = new window.THREE.Vector3();
    if (unit && unit.model && unit.model.weaponRig && unit.model.weaponRig.muzzleAnchor) { unit.model.weaponRig.muzzleAnchor.getWorldPosition(v); return v; }
    if (unit && unit.model && unit.model.muzzleFlash) { unit.model.muzzleFlash.getWorldPosition(v); return v; }
    if (unit && unit.model && unit.model.gunMount) { unit.model.gunMount.getWorldPosition(v); return v; }
    return new window.THREE.Vector3(unit.x, 1.3, unit.z);
  }
  function getTracerPair(wId) {
    if (window.LW.getGunTracer && window.LW.weapons && window.LW.weapons.findTracer) {
      const tr = window.LW.weapons.findTracer(window.LW.getGunTracer(wId));
      if (tr && tr.color) { const c1 = parseInt(String(tr.color).replace('#', ''), 16) || 0x38bdf8; return { primary: c1, alt: tr.colorAlt ? (parseInt(String(tr.colorAlt).replace('#', ''), 16) || c1) : c1 }; }
    }
    return { primary: 0x38bdf8, alt: 0x38bdf8 };
  }
  function checkLineOfSight(aPos, bPos) {
    const T = window.THREE, dir = new T.Vector3().subVectors(bPos, aPos), dist = dir.length(); if (dist < 0.1) return true;
    return new T.Raycaster(aPos, dir.normalize(), 0.2, dist - 0.35).intersectObjects(coverMeshes, false).length === 0;
  }
  function triggerRoundEnd(winner, remote) {
    if (roundEnding || !active) return; roundEnding = true; stopHoldingFire(); if (gadCtrl) gadCtrl.setArmed(false);
    if (!remote) {
      if (winner === 'ALPHA') alphaWins++; else bravoWins++;
      if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_round_end', winner: winner, alphaWins: alphaWins, bravoWins: bravoWins, roundNum: roundNum, totalRounds: totalRounds, winRounds: winRounds });
    }
    const wonR = winner === myTeam; if (wonR) matchCoins += 25; sfxUI(wonR ? 'claim' : 'locked');
    showBanner((wonR ? 'ROUND ' + roundNum + ' WON!' : 'ROUND ' + roundNum + ' LOST!') + ' (' + alphaWins + ' - ' + bravoWins + ')', wonR ? '#00e676' : '#f87171', 1900);
    updateHUD(); clearTimeout(roundResetTimer);
    roundResetTimer = setTimeout(function () {
      roundResetTimer = null; if (!active) return;
      if (alphaWins >= winRounds || bravoWins >= winRounds) finishMatch(alphaWins >= winRounds ? myTeam === 'ALPHA' : myTeam === 'BRAVO');
      else { roundNum++; resetRound(); }
    }, 2000);
  }
  function checkRoundEnd() {
    if (roundEnding || !hasOpposingTeam) return;
    const aA = Object.values(units).some(function (u) { return u.team === 'ALPHA' && u.alive; });
    const bA = Object.values(units).some(function (u) { return u.team === 'BRAVO' && u.alive; });
    if (aA && bA) return; triggerRoundEnd(aA ? 'ALPHA' : 'BRAVO', false);
  }
  function applyDamage(targetId, dmg, attacker, isHead) {
    const tg = units[targetId]; if (!tg || !tg.alive || roundEnding) return;
    const act = Math.min(tg.hp, dmg); tg.hp = Math.max(0, tg.hp - dmg);
    if (tg.model.labelSprite) core().updateNameSpriteHP(tg.model.labelSprite, tg.hp / tg.maxHp);
    if (attacker) { attacker.dmgDealt = (attacker.dmgDealt || 0) + act; if (attacker.isMe) matchDamage += act; }
    if (tg.isMe && !stObj().hideFlashes) { const fx = document.getElementById('lwa3-dmg-fx'); if (fx) { fx.style.opacity = '0.7'; setTimeout(function () { if (fx) fx.style.opacity = '0'; }, 130); } }
    if (tg.hp <= 0) {
      tg.alive = false; tg.model.bodyGrp.rotation.x = Math.PI / 2; tg.model.bodyGrp.position.y = 0.22;
      if (tg.model.labelSprite) core().updateNameSpriteHP(tg.model.labelSprite, 0);
      if (tg.isMe && window.LW.net) window.LW.net.broadcast({ type: 'a3d_dead', id: myId });
      if (attacker) { attacker.kills = (attacker.kills || 0) + 1; if (attacker.isMe) { matchKills++; matchCoins += 20; if (window.LW.sfx) window.LW.sfx.playHit(true); showBanner((isHead ? 'HEADSHOT! ' : '') + 'ELIMINATED ' + tg.name + '!', '#00e676', 950); } }
      checkRoundEnd();
    }
    updateHUD();
  }
  function flashCrosshairHit(isHead) {
    const ch = document.getElementById('lwa3-ch'), hm = document.getElementById('lwa3-hitmark');
    if (ch) { ch.classList.add('hit'); clearTimeout(ch._ht); ch._ht = setTimeout(function () { if (ch) ch.classList.remove('hit'); }, 120); }
    if (hm) { hm.classList.toggle('head', !!isHead); hm.classList.add('show'); clearTimeout(hm._t); hm._t = setTimeout(function () { if (hm) hm.classList.remove('show'); }, 140); }
  }

  function firePlayerShot() {
    const me = units[myId];
    if (!active || paused || roundEnding || !me || !me.alive || isReloading) return;
    if (me.model && me.model.emoteUntil && performance.now() < me.model.emoteUntil) return;
    if (freeLookActive) exitFreeLook(true);
    if (isSprinting) { isSprinting = false; me.sprinting = false; syncSprintBtnUI(); return; }
    if (curAmmo <= 0) { startReload(); return; }
    const now = performance.now(); curAmmo--; reticleSpread = Math.min(10, reticleSpread + 4.5); updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);
    recoilPitch = Math.min(0.08, recoilPitch + wStats.climb * 0.02);
    me.firing = true; me.recoilKick = 0.28; me.flashTimer = 0.06; me.aimHoldUntil = now + 950;
    const T = window.THREE, rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(RETICLE_NDC_X, RETICLE_NDC_Y), camera);
    const eBoxes = []; Object.values(units).forEach(function (u) { if (u.alive && u.team !== myTeam) eBoxes.push(u.model.hitbox); });
    const wHits = rc.intersectObjects(coverMeshes, false), eHits = rc.intersectObjects(eBoxes, false);
    let maxW = 999, endP = rc.ray.origin.clone().addScaledVector(rc.ray.direction, 80);
    if (wHits.length > 0 && wHits[0].distance > 0.35) { maxW = wHits[0].distance; endP = wHits[0].point.clone(); }
    let hitE = null; if (eHits.length > 0 && eHits[0].distance < maxW && eHits[0].distance > 0.45) { hitE = eHits[0]; endP = hitE.point.clone(); }
    me.aimPointWorld = endP.clone();
    const C = core();
    if (me.model && me.model.gunMount) me.model.gunMount.visible = true;
    if (me.model && me.model.hasModelLoaded && me.model.rig && C && C.applyWorldSpaceCombatPose) {
      me.model.root.position.set(me.x, 0, me.z); me.model.root.rotation.y = yaw;
      C.applyWorldSpaceCombatPose(me.model.rig, me.model.root, me.model.bodyGrp, me.walkPhase, me.moving, me.crouch, me.recoilKick, now, me.isPistol, pitch, me.model);
    }
    me.model.root.updateMatrixWorld(true); const mzPos = getGunMuzzleWorldPos(me);
    const mzDir = new T.Vector3().subVectors(endP, mzPos), mzDist = mzDir.length();
    if (mzDist > 0.22) { const mw = new T.Raycaster(mzPos, mzDir.normalize(), 0.06, mzDist - 0.08).intersectObjects(coverMeshes, false); if (mw.length > 0 && mw[0].distance < mzDist - 0.14) { endP = mw[0].point.clone(); hitE = null; } }
    if (me.model.muzzleFlash && !wStats.suppressed && !stObj().hideFlashes) { me.model.muzzleFlash.position.copy(me.model.gunMount.worldToLocal(mzPos.clone())); me.model.muzzleFlash.visible = true; }
    const trPair = getTracerPair(activeWeaponId);
    spawnTracerBolt(mzPos, endP, trPair.primary, trPair.alt);
    if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_shot', sx: mzPos.x, sy: mzPos.y, sz: mzPos.z, ex: endP.x, ey: endP.y, ez: endP.z, color: trPair.primary, colorAlt: trPair.alt, weapon: activeWeaponId });
    if (hitE) {
      const uid = hitE.object.userData.unitId, tg = units[uid], ly = tg ? hitE.point.y - tg.model.root.position.y : hitE.point.y;
      const isH = ly >= (tg && tg.crouch ? 1.12 : 1.48), dmg = Math.round(wStats.dmg * (isH ? 1.5 : 1.0));
      spawnImpactSpark(hitE.point, isH ? 0xfacc15 : 0xef4444); spawnDamageNumber(hitE.point, dmg, isH); flashCrosshairHit(isH);
      if (isH) showBanner('HEADSHOT! ⚡', '#facc15', 750); if (window.LW.sfx && tg && tg.hp - dmg > 0) window.LW.sfx.playHit(false);
      applyDamage(uid, dmg, me, isH); if (window.LW.net && tg && !tg.isBot) window.LW.net.broadcast({ type: 'a3d_hit', target: uid, dmg: dmg, shooter: myId, head: isH });
    } else if (wHits.length > 0 && endP.distanceTo(wHits[0].point) < 0.6) spawnImpactSpark(endP, 0xe2e8f0);
    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire) return;
    if (freeLookActive) exitFreeLook(true);
    if (isSprinting) { isSprinting = false; syncSprintBtnUI(); if (units[myId]) units[myId].sprinting = false; }
    if (units[myId] && units[myId].model && units[myId].model.emoteUntil && performance.now() < units[myId].model.emoteUntil) return;
    isHoldingFire = true; const b = document.getElementById('lwa3-fire'); if (b) b.classList.add('holding');
    firePlayerShot();
    if (wStats && wStats.autoFire) { clearInterval(fireInterval); fireInterval = setInterval(function () { if (isHoldingFire && !paused && !isReloading && !isSprinting) firePlayerShot(); }, Math.max(85, Math.round(60000 / wStats.rpm))); }
  }
  function stopHoldingFire() { isHoldingFire = false; clearInterval(fireInterval); fireInterval = null; const b = document.getElementById('lwa3-fire'); if (b) b.classList.remove('holding'); }
  function startReload() {
    if (isReloading || curAmmo === maxAmmo || !active) return;
    if (gadCtrl) gadCtrl.setArmed(false);
    isReloading = true; stopHoldingFire(); const rb = document.getElementById('lwa3-reload'); if (rb) rb.classList.add('spinning');
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start'); updateHUD(); clearTimeout(reloadTimer);
    reloadTimer = setTimeout(function () { reloadTimer = null; if (!active || !isReloading) return; curAmmo = maxAmmo; isReloading = false; const r2 = document.getElementById('lwa3-reload'); if (r2) r2.classList.remove('spinning'); if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done'); updateHUD(); }, (wStats ? wStats.reload : 1.7) * 1000);
  }
  function switchActiveGun() {
    const st = stObj(), nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId || nextId === activeWeaponId) return;
    if (gadCtrl) gadCtrl.setArmed(false);
    clearTimeout(reloadTimer); reloadTimer = null; stopHoldingFire(); isReloading = false;
    const rb = document.getElementById('lwa3-reload'); if (rb) rb.classList.remove('spinning');
    activeWeaponId = nextId; wStats = window.LW.weapons.getWeaponStats(activeWeaponId); curAmmo = wStats.mag; maxAmmo = wStats.mag;
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    const nextFin = window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY';
    if (units[myId]) { units[myId].weapon = activeWeaponId; units[myId].finish = nextFin; core().attachWeaponRigToUnit(units[myId], activeWeaponId, true, isActiveFn); }
    if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_weapon', id: myId, weapon: activeWeaponId, finish: nextFin }); updateHUD();
  }
  function syncSprintBtnUI() { const btn = document.getElementById('lwa3-sprint'); if (btn) btn.classList.toggle('active', isSprinting); }

  function applySoftAimAssist(dt) {
    const me = units[myId]; if (!isHoldingFire || paused || roundEnding || freeLookActive || !me || !me.alive || !window.THREE) return;
    const T = window.THREE, eyeMe = new T.Vector3(me.x, me.crouch ? 1.28 : 1.6, me.z); let best = 0.22, pick = 0;
    Object.values(units).forEach(function (u) {
      if (!u.alive || u.team === myTeam) return; const d = Math.hypot(u.x - me.x, u.z - me.z); if (d > 30 || d < 1.2) return;
      let dY = Math.atan2(-(u.x - me.x), -(u.z - me.z)) - yaw; while (dY > Math.PI) dY -= Math.PI * 2; while (dY < -Math.PI) dY += Math.PI * 2;
      if (Math.abs(dY) < best && checkLineOfSight(eyeMe, new T.Vector3(u.x, 1.3, u.z))) { best = Math.abs(dY); pick = dY; }
    });
    if (pick !== 0) yaw += pick * Math.min(1, dt * 4.2);
  }
  function updateBots(dt) {
    if (!useAiBots || (!isHost && window.LW.net && Object.keys(window.LW.net.peersInfo || {}).length > 0)) return;
    const T = window.THREE, C = core(), all = Object.values(units), now = performance.now();
    all.forEach(function (bot) {
      if (!bot.isBot || !bot.alive || roundEnding) return;
      let near = null, bd = 999; all.forEach(function (u) { if (!u.alive || u.team === bot.team) return; const d = Math.hypot(u.x - bot.x, u.z - bot.z); if (d < bd) { bd = d; near = u; } });
      if (!near) return;
      const tYaw = Math.atan2(-(near.x - bot.x), -(near.z - bot.z)); bot.yaw = tYaw; bot.pitch = -0.02;
      const canSee = checkLineOfSight(new T.Vector3(bot.x, 1.35, bot.z), new T.Vector3(near.x, 1.25, near.z));
      bot.botDirTimer -= dt; if (bot.botDirTimer <= 0) { bot.botDirTimer = 1.3 + Math.random() * 1.5; bot.botStrafe = Math.random() < 0.5 ? -1 : 1; }
      const fX = -Math.sin(tYaw), fZ = -Math.cos(tYaw), rX = Math.cos(tYaw), rZ = -Math.sin(tYaw);
      let mX = rX * bot.botStrafe * 0.68, mZ = rZ * bot.botStrafe * 0.68;
      if (bd > 12 || !canSee) { mX += fX * 0.85; mZ += fZ * 0.85; } else if (bd < 5.5) { mX -= fX * 0.45; mZ -= fZ * 0.45; }
      const len = Math.hypot(mX, mZ) || 1, res = C.resolveCollisions(bot.x + (mX / len) * BOT_SPEED * dt, bot.z + (mZ / len) * BOT_SPEED * dt, C.PLAYER_RADIUS);
      bot.moving = Math.hypot(res.x - bot.x, res.z - bot.z) > 0.008; bot.sprinting = false; bot.x = res.x; bot.z = res.z; bot.aimPointWorld = new T.Vector3(near.x, 1.25, near.z);
      if (canSee) {
        bot.botCD -= dt;
        if (bot.botCD <= 0) {
          bot.botCD = 1.0 + Math.random() * 0.85; bot.flashTimer = 0.06; bot.recoilKick = 0.22; bot.firing = true; bot.aimHoldUntil = now + 900;
          if (bot.model && bot.model.hasModelLoaded && bot.model.rig && C.applyWorldSpaceCombatPose) { bot.model.root.position.set(bot.x, 0, bot.z); bot.model.root.rotation.y = bot.yaw; C.applyWorldSpaceCombatPose(bot.model.rig, bot.model.root, bot.model.bodyGrp, bot.walkPhase, bot.moving, bot.crouch, bot.recoilKick, now, bot.isPistol, bot.pitch, bot.model); }
          bot.model.root.updateMatrixWorld(true); const mPos = getGunMuzzleWorldPos(bot);
          if (bot.model.muzzleFlash && !stObj().hideFlashes) { bot.model.muzzleFlash.position.copy(bot.model.gunMount.worldToLocal(mPos.clone())); bot.model.muzzleFlash.visible = true; }
          spawnTracerBolt(mPos, new T.Vector3(near.x + (Math.random() - 0.5) * 0.8, 1.2 + (Math.random() - 0.5) * 0.4, near.z + (Math.random() - 0.5) * 0.8), bot.team === 'BRAVO' ? 0xfb7185 : 0x38bdf8);
          if (Math.random() < 0.50) applyDamage(near.id, 14, bot, false); if (window.LW.sfx && bd < 22) window.LW.sfx.playShot(bot.weapon || 'kronos', false);
        }
      } else bot.firing = false;
    });
  }

  function updateUnitVisuals(dt, ts) {
    ensureScratch(); const C = core(), nowMs = performance.now();
    Object.values(units).forEach(function (u) {
      if (!u.model) return;
      if (!u.isMe && !u.isBot) {
        const lf = Math.min(1, dt * 12); u.x += (u.targetX - u.x) * lf; u.z += (u.targetZ - u.z) * lf;
        let dY = u.targetYaw - u.yaw; while (dY > Math.PI) dY -= Math.PI * 2; while (dY < -Math.PI) dY += Math.PI * 2;
        u.yaw += dY * lf; u.pitch += ((u.targetPitch || -0.04) - u.pitch) * lf;
      }
      u.model.root.position.set(u.x, 0, u.z); u.model.root.rotation.y = u.yaw;
      if (u.flashTimer > 0) { u.flashTimer -= dt; if (u.flashTimer <= 0 && u.model.muzzleFlash) u.model.muzzleFlash.visible = false; }
      u.recoilKick = Math.max(0, (u.recoilKick || 0) - dt * 1.6);
      if (!u.alive) return;
      const unitSprint = !!(u.moving && (u.isMe ? isSprinting : u.sprinting));
      const unitCombat = !!(u.isMe ? (isHoldingFire || isADS || u.recoilKick > 0.04 || nowMs < (u.aimHoldUntil || 0)) : (u.firing || u.recoilKick > 0.04 || nowMs < (u.aimHoldUntil || 0)));
      if (u.moving) u.walkPhase += dt * (unitSprint ? 12.0 : 9.2);
      if (u.model.emoteUntil && nowMs < u.model.emoteUntil) {
        if (u.model.gunMount) u.model.gunMount.visible = false;
        if (u.model.procEmote && u.model.rig && C.applyProceduralUnitEmote) C.applyProceduralUnitEmote(u.model.procEmote.kind, (nowMs - u.model.procEmote.startMs) * 0.001, u.model.rig, u.model.root, u.model.bodyGrp);
        else if (u.model.mixer) u.model.mixer.update(dt);
        return;
      }
      if (u.model.gunMount && !u.model.gunMount.visible) u.model.gunMount.visible = true;
      const bob = u.moving ? Math.abs(Math.sin(u.walkPhase)) * 0.032 : 0;
      u.model.bodyGrp.rotation.x = u.recoilKick * 0.08; u.model.hitbox.scale.y = u.crouch ? 0.78 : 1; u.model.hitbox.position.y = u.crouch ? 0.76 : 0.98;
      const uPitch = u.isMe ? pitch : (u.pitch || -0.04);
      if (!u.model.hasModelLoaded) {
        u.model.bodyGrp.position.y += (((u.crouch ? -0.34 : 0) + bob) - u.model.bodyGrp.position.y) * Math.min(1, dt * 14);
        if (u.moving) { const sw = Math.sin(u.walkPhase) * (unitSprint ? 0.65 : 0.48); u.model.lLeg.rotation.x = sw; u.model.rLeg.rotation.x = -sw; }
        else { u.model.lLeg.rotation.x *= 0.82; u.model.rLeg.rotation.x *= 0.82; }
        u.model.gunMount.position.set(0.18, (!u.moving && !unitCombat) ? 1.04 : 1.24, -0.32); return;
      }
      if (!u.moving && !unitCombat) { if (u.model.rig && C.applyLowReadyPose) C.applyLowReadyPose(u.model.rig, u.model.root, u.model.bodyGrp, u.crouch, ts || 0, u.isPistol, u.model, uPitch); }
      else if (unitSprint && !unitCombat) { if (u.model.rig && C.applySprintPose) C.applySprintPose(u.model.rig, u.model.root, u.model.bodyGrp, u.walkPhase, true, u.crouch, u.isPistol, u.model); }
      else { if (u.model.rig && C.applyWorldSpaceCombatPose) C.applyWorldSpaceCombatPose(u.model.rig, u.model.root, u.model.bodyGrp, u.walkPhase, u.moving, u.crouch, u.recoilKick, ts || 0, u.isPistol, uPitch, u.model); }
      const cOff = (typeof u.model.crouchOffsetY === 'number') ? u.model.crouchOffsetY : -0.20, targetBodyY = (u.crouch ? cOff : 0) + bob;
      if ((!u.crouch && u.model.bodyGrp.position.y < -0.02) || (u.crouch && u.model.bodyGrp.position.y < targetBodyY)) u.model.bodyGrp.position.y = targetBodyY;
      else u.model.bodyGrp.position.y += (targetBodyY - u.model.bodyGrp.position.y) * Math.min(1, dt * 16);
    });
  }

  function updateTPPCamera(dt) {
    const me = units[myId]; if (!me || !camera) return; const T = window.THREE;
    const cOff = (me.model && typeof me.model.crouchOffsetY === 'number') ? me.model.crouchOffsetY : -0.22;
    if (freeLookActive) {
      const oY = yaw + freeLookYaw, oP = Math.max(-0.55, Math.min(1.15, freeLookPitch)), oD = Math.max(2.35, camCfg.dist * 1.05), tY = me.crouch ? 0.96 : 1.18;
      const piv = new T.Vector3(me.x, tY, me.z), cp = Math.cos(oP), offDir = new T.Vector3(Math.sin(oY) * cp, Math.sin(oP), Math.cos(oY) * cp).normalize();
      const hits = new T.Raycaster(piv, offDir, 0.2, oD).intersectObjects(coverMeshes, false);
      camera.fov += (56 - camera.fov) * Math.min(1, dt * 10); camera.updateProjectionMatrix();
      camera.position.copy(piv).addScaledVector(offDir, hits.length > 0 ? Math.max(0.85, hits[0].distance - 0.24) : oD);
      if (camera.position.y < 0.34) camera.position.y = 0.34; camera.lookAt(piv.x, tY + 0.08, piv.z); return;
    }
    recoilPitch += (0 - recoilPitch) * Math.min(1, dt * 12);
    const effP = Math.max(-0.82, Math.min(0.86, pitch + recoilPitch));
    camera.fov += ((isADS ? 40 : 60) - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix();
    const dist = isADS ? Math.max(1.1, camCfg.dist * 0.68) : camCfg.dist, sh = isADS ? camCfg.shoulder * 0.88 : camCfg.shoulder;
    const hY = me.crouch ? (camCfg.height + cOff) : camCfg.height, pC = Math.cos(effP);
    const aimD = new T.Vector3(-Math.sin(yaw) * pC, Math.sin(effP), -Math.cos(yaw) * pC).normalize();
    const piv = new T.Vector3(me.x + Math.cos(yaw) * sh, hY, me.z - Math.sin(yaw) * sh), bD = aimD.clone().negate();
    const hits = new T.Raycaster(piv, bD, 0.2, dist).intersectObjects(coverMeshes, false);
    camera.position.copy(piv).addScaledVector(bD, hits.length > 0 ? Math.max(0.75, hits[0].distance - 0.26) : dist);
    if (camera.position.y < 0.36) camera.position.y = 0.36; camera.lookAt(piv.clone().addScaledVector(aimD, 40));
  }

  function updateFX(dt) {
    for (let i = tracerBolts.length - 1; i >= 0; i--) {
      const b = tracerBolts[i]; b.life -= dt;
      if (b.life <= 0) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); tracerBolts.splice(i, 1); }
      else { const p = 1 - b.life / b.maxLife; b.mesh.position.copy(b.start).addScaledVector(b.dir, Math.min(b.len, b.segLen * 0.5 + p * b.len * 0.72)); b.mesh.material.opacity = b.life / b.maxLife; }
    }
    for (let i = impactSparks.length - 1; i >= 0; i--) {
      const s = impactSparks[i]; s.life -= dt;
      if (s.life <= 0) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); impactSparks.splice(i, 1); }
      else { s.mesh.scale.setScalar(1 + (1 - s.life / s.maxLife) * (s.blastScale || 1.3)); s.mesh.material.opacity = s.life / s.maxLife; }
    }
    for (let i = damagePopups.length - 1; i >= 0; i--) {
      const dp = damagePopups[i]; dp.life -= dt;
      if (dp.life <= 0) { if (dp.el && dp.el.parentNode) dp.el.remove(); damagePopups.splice(i, 1); }
      else { const p = 1 - dp.life / 0.72; dp.el.style.transform = 'translate(-50%,-50%) translate(' + (dp.driftX * p).toFixed(1) + 'px,' + (-p * 36).toFixed(1) + 'px)'; dp.el.style.opacity = String(Math.min(1, dp.life * 2.2)); }
    }
  }
  function updateCrosshairOnly(dt) {
    ensureScratch(); const ch = document.getElementById('lwa3-ch'); if (!ch) return;
    if (freeLookActive) { ch.style.opacity = '0'; return; }
    ch.style.opacity = '1'; reticleSpread = Math.max(0, reticleSpread - dt * 28); const me = units[myId];
    ch.style.setProperty('--ch-gap', Math.max(3, Math.round(6 + reticleSpread + ((me && me.moving) ? (isSprinting ? 5 : 2.5) : 0) + (isADS ? -4 : 0))) + 'px');
    ch.style.left = RETICLE_LEFT_PCT + '%'; ch.style.top = RETICLE_TOP_PCT + '%';
    if (!camera || !window.THREE || !me || !me.alive) { ch.classList.remove('locked'); return; }
    aimRaycaster.setFromCamera(new window.THREE.Vector2(RETICLE_NDC_X, RETICLE_NDC_Y), camera);
    const eB = []; Object.values(units).forEach(function (u) { if (u.alive && u.team !== myTeam) eB.push(u.model.hitbox); });
    const eH = aimRaycaster.intersectObjects(eB, false), wH = aimRaycaster.intersectObjects(coverMeshes, false);
    ch.classList.toggle('locked', eH.length > 0 && eH[0].distance < (wH.length > 0 ? wH[0].distance : 999) && eH[0].distance > 0.45);
  }
  function gameLoop(ts) {
    if (!active) return; const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts; const C = core();
    if (!paused) {
      const me = units[myId];
      if (me && me.alive && !roundEnding) {
        const mag = Math.hypot(joyX, joyY), fX = -Math.sin(yaw), fZ = -Math.cos(yaw), rX = Math.cos(yaw), rZ = -Math.sin(yaw);
        if (mag > 0.08) { const spd = me.crouch ? CROUCH_SPEED : (isSprinting && joyY < -0.5 ? SPRINT_SPEED : PLAYER_SPEED); const res = C.resolveCollisions(me.x + (rX * joyX + fX * (-joyY)) * spd * dt, me.z + (rZ * joyX + fZ * (-joyY)) * spd * dt, C.PLAYER_RADIUS); me.x = res.x; me.z = res.z; me.moving = true; me.sprinting = !!(isSprinting && joyY < -0.5 && !me.crouch); }
        else if (isSprinting && !isCrouching && !isADS) { const res = C.resolveCollisions(me.x + fX * SPRINT_SPEED * dt, me.z + fZ * SPRINT_SPEED * dt, C.PLAYER_RADIUS); me.moving = Math.hypot(res.x - me.x, res.z - me.z) > 0.005; me.sprinting = me.moving; me.x = res.x; me.z = res.z; }
        else { me.moving = false; me.sprinting = false; }
        applySoftAimAssist(dt); me.yaw = yaw; me.pitch = pitch; me.crouch = isCrouching; me.firing = isHoldingFire;
      }
      if (ts - lastSyncTs > 85 && window.LW.net && me) { lastSyncTs = ts; window.LW.net.broadcast({ type: 'a3d_pos', id: myId, x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch, crouch: me.crouch, moving: me.moving, sprinting: me.sprinting, firing: isHoldingFire, hp: me.hp, alive: me.alive, dmgDealt: me.dmgDealt || 0, kills: me.kills || 0 }); }
      updateBots(dt); updateThrownGadgets(dt); updateUnitVisuals(dt, ts); updateTPPCamera(dt); updateCrosshairOnly(dt); updateFX(dt); renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(gameLoop);
  }

  function showBanner(msg, col, ms) { const el = document.getElementById('lwa3-banner'); if (!el) return; el.textContent = msg; el.style.color = col || '#fff'; el.style.borderColor = col || '#38bdf8'; el.style.display = 'block'; clearTimeout(el._t); el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, ms || 1200); }
  function updateHUD() {
    const me = units[myId], hn = document.getElementById('lwa3-hp-num'), hf = document.getElementById('lwa3-hp-fill');
    if (me && hn && hf) { hn.textContent = String(Math.round(me.hp)); const p = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100)); hf.style.height = p + '%'; hf.style.background = p < 30 ? '#ef4444' : '#fff'; }
    const sa = document.getElementById('lwa3-score-a'), sb = document.getElementById('lwa3-score-b'), rn = document.getElementById('lwa3-round');
    if (sa) sa.textContent = String(alphaWins); if (sb) sb.textContent = String(bravoWins); if (rn) rn.textContent = 'R' + roundNum + '/' + totalRounds;
    const ac = document.getElementById('lwa3-ammo-cur'), am = document.getElementById('lwa3-ammo-max'), wn = document.getElementById('lwa3-wname');
    if (ac) ac.textContent = isReloading ? '..' : String(curAmmo); if (am) am.textContent = String(maxAmmo); if (wn && wStats) wn.textContent = wStats.name;
  }

  const SVG_ICONS = {
    eye: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 12s3.8-6.5 10.5-6.5S22.5 12 22.5 12s-3.8 6.5-10.5 6.5S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>',
    aim: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    reload: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
    fire: '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M12 2L14.5 9.5H20L15.5 13.5L17.5 21L12 16.5L6.5 21L8.5 13.5L4 9.5H9.5L12 2Z" opacity="0.25"/><path d="M8 20v-7l2-5V3h4v5l2 5v7H8zm2-9h4v7h-4v-7z"/></svg>',
    sprint: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="4.5" r="2"/><path d="M10 9l3-1 3 3-3 3 3 6"/><path d="M10 9l-3 3"/><path d="M11 14l-4 5"/><path d="M4 10h3M3 14h3"/></svg>',
    crouch: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5.5" r="2"/><path d="M9 10h6l2 4-4 2v4"/><path d="M9 10l-2 5 4 2"/></svg>',
    switchGun: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l4 4-4 4"/><path d="M20 7H8"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h12"/></svg>'
  };

  function injectCSS() {
    if (G() && G().injectCSS) G().injectCSS();
    if (document.getElementById('lw-arena3d-css')) return;
    const s = document.createElement('style'); s.id = 'lw-arena3d-css';
    s.textContent = '#lw-arena3d-root{position:absolute;inset:0;z-index:28;overflow:hidden;background:#9bc4ec;touch-action:none;}#lwa3-hud,#lwa3-hud button{touch-action:none;}.lwa3-ch{--ch-gap:6px;position:absolute;top:' + RETICLE_TOP_PCT + '%;left:' + RETICLE_LEFT_PCT + '%;transform:translate(-50%,-50%);width:0;height:0;z-index:15;pointer-events:none;transition:opacity 0.12s;}.lwa3-ch-dot{position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;border-radius:50%;background:#fff;box-shadow:0 0 4px #000;}.lwa3-ch-t{position:absolute;left:-1px;bottom:var(--ch-gap);width:2px;height:6px;background:#fff;box-shadow:0 0 3px #000;}.lwa3-ch-b{position:absolute;left:-1px;top:var(--ch-gap);width:2px;height:6px;background:#fff;box-shadow:0 0 3px #000;}.lwa3-ch-l{position:absolute;top:-1px;right:var(--ch-gap);width:6px;height:2px;background:#fff;box-shadow:0 0 3px #000;}.lwa3-ch-r{position:absolute;top:-1px;left:var(--ch-gap);width:6px;height:2px;background:#fff;box-shadow:0 0 3px #000;}.lwa3-ch.locked .lwa3-ch-dot,.lwa3-ch.locked span{background:#ef4444;}.lwa3-ch.hit span{background:#facc15;}.lwa3-hitmark{position:absolute;top:' + RETICLE_TOP_PCT + '%;left:' + RETICLE_LEFT_PCT + '%;transform:translate(-50%,-50%) scale(0.7);width:22px;height:22px;opacity:0;pointer-events:none;z-index:16;transition:opacity 0.07s,transform 0.07s;}.lwa3-hitmark.show{opacity:1;transform:translate(-50%,-50%) scale(1.1);}.lwa3-hitmark::before,.lwa3-hitmark::after{content:"";position:absolute;left:50%;top:50%;width:18px;height:2.2px;background:#fff;box-shadow:0 0 5px #000;}.lwa3-hitmark.head::before,.lwa3-hitmark.head::after{background:#ef4444;height:2.8px;}.lwa3-hitmark::before{transform:translate(-50%,-50%) rotate(45deg);}.lwa3-hitmark::after{transform:translate(-50%,-50%) rotate(-45deg);}.lwa3-icon-btn{pointer-events:auto;width:48px;height:48px;border-radius:50%;background:rgba(12,20,36,0.58);backdrop-filter:blur(4px);border:2px solid rgba(255,255,255,0.72);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:none;}.lwa3-icon-btn.active{border-color:#00e676;background:rgba(0,168,79,0.42);color:#00e676;}.lwa3-icon-btn.spinning svg{animation:lwSpin 0.65s linear infinite;}#lwa3-eye.active{border-color:#38bdf8;background:rgba(14,165,233,0.46);color:#e0f2fe;box-shadow:0 0 12px rgba(56,189,248,0.65);}#lwa3-joy-zone{pointer-events:auto;width:118px;height:118px;border-radius:50%;background:rgba(10,18,32,0.44);border:2px solid rgba(255,255,255,0.42);touch-action:none;position:relative;}#lwa3-joy-knob{position:absolute;top:50%;left:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:rgba(255,255,255,0.48);border:2px solid #fff;pointer-events:none;}.lwa3-dmg-num{position:absolute;z-index:22;pointer-events:none;font-family:Orbitron,sans-serif;font-weight:900;text-shadow:0 2px 6px rgba(0,0,0,0.9);transform:translate(-50%,-50%);white-space:nowrap;}.lwa3-dmg-num.body{font-size:15px;color:#f8fafc;}.lwa3-dmg-num.head{font-size:19px;color:#facc15;text-shadow:0 0 8px rgba(239,68,68,0.95),0 2px 6px #000;}.lwa3-emote-ring{pointer-events:auto;position:absolute;right:74px;top:54px;min-width:124px;min-height:124px;border-radius:50%;background:radial-gradient(circle,rgba(12,24,48,0.94),rgba(20,34,62,0.88));border:2px solid rgba(250,204,21,0.68);box-shadow:0 10px 26px rgba(0,0,0,0.68);display:none;align-items:center;justify-content:center;z-index:34;}.lwa3-emote-ring.open{display:flex;}.lwa3-em-slot{position:absolute;width:40px;height:40px;border-radius:50%;border:1.5px solid #38bdf8;background:rgba(8,20,42,0.95);font-size:18px;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;}.lwa3-em-slot.s0{top:5px;left:50%;transform:translateX(-50%);}.lwa3-em-slot.s1{right:5px;top:50%;transform:translateY(-50%);}.lwa3-em-slot.s2{bottom:5px;left:50%;transform:translateX(-50%);}.lwa3-em-slot.s3{left:5px;top:50%;transform:translateY(-50%);}';
    document.head.appendChild(s);
  }
  function buildEmoteRingHTML() {
    const activeEms = (window.LW.vault && window.LW.vault.getEquippedEmotes) ? window.LW.vault.getEquippedEmotes().filter(function (em) { return em && em.unlocked !== false; }) : [];
    if (!activeEms.length) return '<div id="lwa3-emote-ring" class="lwa3-emote-ring" style="border-radius:10px;min-width:168px;min-height:76px;padding:10px 12px;flex-direction:column;gap:6px;text-align:center;"><div style="font-size:10px;color:#cbd5e1;font-weight:800;">कोई इमोट लगा नहीं है — Vault से लगाएँ</div><button type="button" id="lwa3-em-x" class="lw-btn-danger" style="padding:2px 10px;font-size:10px;">बंद करें</button></div>';
    return '<div id="lwa3-emote-ring" class="lwa3-emote-ring">' + activeEms.slice(0, 4).map(function (em, i) { return '<button type="button" class="lwa3-em-slot s' + i + '" data-a3em="' + esc(em.id) + '">' + (em.icon || '🕺') + '</button>'; }).join('') + '<button type="button" id="lwa3-em-x" class="lw-btn-danger" style="width:26px;height:26px;border-radius:50%;padding:0;font-size:10px;">✕</button></div>';
  }
  function buildHUD() {
    const st = stObj(), hl = getHudLayout();
    const hasSecond = st.equippedPrimary && st.equippedSecondary && st.equippedPrimary !== st.equippedSecondary;
    const hasGadget = gadCtrl && gadCtrl.hasAny();
    const micOn = !!(window.LW.net && (window.LW.net.micOn || (window.LW.net.isMicDesired && window.LW.net.isMicDesired())));
    const hud = document.createElement('div'); hud.id = 'lwa3-hud'; hud.style.cssText = 'position:absolute;inset:0;z-index:10;pointer-events:none;';
    hud.innerHTML =
      '<div id="lwa3-dmg-fx" style="position:absolute;inset:0;background:radial-gradient(circle,transparent 35%,rgba(239,68,68,0.65) 100%);opacity:0;pointer-events:none;transition:opacity 0.1s;z-index:12;"></div>' +
      '<div id="lwa3-look-zone" style="position:absolute;inset:0;z-index:8;pointer-events:auto;touch-action:none;"></div>' +
      '<div class="lwa3-ch" id="lwa3-ch"><div class="lwa3-ch-dot"></div><span class="lwa3-ch-t"></span><span class="lwa3-ch-b"></span><span class="lwa3-ch-l"></span><span class="lwa3-ch-r"></span></div><div class="lwa3-hitmark" id="lwa3-hitmark"></div>' +
      '<div id="lwa3-banner" class="font-hud" style="position:absolute;top:56px;left:50%;transform:translateX(-50%);background:rgba(10,16,28,0.9);border:1.5px solid #00e676;padding:6px 18px;font-size:14px;display:none;z-index:24;white-space:nowrap;"></div>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:6px;z-index:20;"><button id="lwa3-pause" style="pointer-events:auto;width:36px;height:36px;border-radius:50%;background:rgba(10,20,40,0.68);border:2px solid #fff;color:#fff;font-weight:900;">||</button><div id="lwa3-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">200</div><div class="lw-v-hp-track" style="height:100px;"><div class="lw-v-hp-fill" id="lwa3-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:rgba(10,16,28,0.86);border:1px solid rgba(148,163,184,0.35);padding:4px 12px;z-index:20;">' +
      '<button type="button" id="lwa3-score-tap" style="pointer-events:auto;display:flex;align-items:center;gap:6px;background:none;border:none;color:#fff;cursor:pointer;padding:0 4px;"><span class="font-hud" id="lwa3-score-a" style="color:#38bdf8;font-size:15px;">0</span><span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span><span class="font-hud" id="lwa3-round" style="font-size:11px;color:#facc15;">R1/' + totalRounds + '</span><span id="lwa3-timer" class="font-hud" style="font-size:11px;margin:0 4px;">01:30</span><span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span><span class="font-hud" id="lwa3-score-b" style="color:#f43f5e;font-size:15px;">0</span></button>' +
      '<button id="lwa3-mic" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;border-color:' + (micOn ? '#00e676' : 'rgba(148,163,184,0.34)') + ';">' + (micOn ? '🎙️' : '🔇') + '</button><button id="lwa3-players" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;">👥</button><button id="lwa3-cam-preset" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;">📷</button></div>' +
      '<div style="position:absolute;top:12px;right:16px;display:flex;align-items:center;gap:7px;z-index:20;"><button type="button" id="lwa3-eye" class="lwa3-icon-btn" title="360 Free Look" style="width:36px;height:36px;border-color:rgba(56,189,248,0.85);">' + SVG_ICONS.eye + '</button><button type="button" id="lwa3-emote-btn" class="lwa3-icon-btn" style="width:36px;height:36px;font-size:17px;border-color:#facc15;">😊</button><div style="text-align:right;text-shadow:0 2px 6px #000;"><div id="lwa3-wname" class="font-hud" style="font-size:11px;color:#38bdf8;">SPARK-9</div><div class="font-hud" style="font-size:17px;"><span id="lwa3-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwa3-ammo-max">17</span></span></div></div></div>' +
      buildEmoteRingHTML() +
      '<div style="position:absolute;left:' + hl.joy.x + '%;top:' + hl.joy.y + '%;transform:translate(-50%,-50%) scale(' + hl.joy.scale + ');z-index:20;"><div id="lwa3-joy-zone"><div id="lwa3-joy-knob"></div></div></div>' +
      '<div style="position:absolute;left:' + hl.sprint.x + '%;top:' + hl.sprint.y + '%;transform:translate(-50%,-50%) scale(' + hl.sprint.scale + ');z-index:20;"><button id="lwa3-sprint" class="lwa3-icon-btn">' + SVG_ICONS.sprint + '</button></div>' +
      '<div style="position:absolute;left:' + hl.crouch.x + '%;top:' + hl.crouch.y + '%;transform:translate(-50%,-50%) scale(' + hl.crouch.scale + ');z-index:20;"><button id="lwa3-crouch" class="lwa3-icon-btn">' + SVG_ICONS.crouch + '</button></div>' +
      (hasSecond ? '<div style="position:absolute;left:' + hl.switchBtn.x + '%;top:' + hl.switchBtn.y + '%;transform:translate(-50%,-50%) scale(' + hl.switchBtn.scale + ');z-index:20;"><button id="lwa3-switch" class="lwa3-icon-btn">' + SVG_ICONS.switchGun + '</button></div>' : '') +
      (hasGadget ? '<div id="lwa3-gadget-wrap" style="position:absolute;left:' + hl.gadget.x + '%;top:' + hl.gadget.y + '%;transform:translate(-50%,-50%) scale(' + hl.gadget.scale + ');z-index:21;">' + gadCtrl.buildSlotHTML(hl.gadget.x) + '</div>' : '') +
      '<div style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;"><button id="lwa3-aim" class="lw-circle-btn" style="pointer-events:auto;">' + SVG_ICONS.aim + '</button></div>' +
      '<div style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;"><button id="lwa3-reload" class="lwa3-icon-btn" style="width:52px;height:52px;">' + SVG_ICONS.reload + '</button></div>' +
      '<div style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;"><button id="lwa3-fire" class="lw-circle-btn" style="pointer-events:auto;">' + SVG_ICONS.fire + '</button></div>' +
      '<div id="lwa3-mute-drawer" style="pointer-events:auto;position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(10,16,28,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:220px;display:none;z-index:30;"></div>';
    rootEl.appendChild(hud); bindControls(); if (gadCtrl) gadCtrl.bind();
  }
  function applyVerticalDrag(dy, sens) { pitch = Math.max(-0.82, Math.min(0.86, pitch - dy * sens * getTouchSens() * (isInvertY() ? -1 : 1))); }
  function bindControls() {
    const jz = document.getElementById('lwa3-joy-zone'), jk = document.getElementById('lwa3-joy-knob'), lz = document.getElementById('lwa3-look-zone'), eyeBtn = document.getElementById('lwa3-eye');
    if (eyeBtn) {
      eyeBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); eyePtrId = e.pointerId; eyeSX = eyeStartX = e.clientX; eyeSY = eyeStartY = e.clientY; eyeMoved = false; try { eyeBtn.setPointerCapture(e.pointerId); } catch (err) {} });
      eyeBtn.addEventListener('pointermove', function (e) { if (e.pointerId !== eyePtrId || paused) return; if (!eyeMoved && Math.hypot(e.clientX - eyeStartX, e.clientY - eyeStartY) > 6) { eyeMoved = true; if (!freeLookActive) enterFreeLook(true); } if (eyeMoved && freeLookActive) { const d = toAppDelta(e.clientX - eyeSX, e.clientY - eyeSY); eyeSX = e.clientX; eyeSY = e.clientY; applyFreeLookDelta(d.dx, d.dy); } });
      function endEye(e) { if (e.pointerId !== eyePtrId) return; eyePtrId = null; if (!eyeMoved) { sfxUI('tip'); if (freeLookActive) exitFreeLook(false); else enterFreeLook(false); } }
      eyeBtn.addEventListener('pointerup', endEye); eyeBtn.addEventListener('pointercancel', endEye);
    }
    jz.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); if (freeLookActive) exitFreeLook(true); joyPointerId = e.pointerId; const r = jz.getBoundingClientRect(); joyCenterX = r.left + r.width / 2; joyCenterY = r.top + r.height / 2; try { jz.setPointerCapture(e.pointerId); } catch (err) {} });
    jz.addEventListener('pointermove', function (e) { if (e.pointerId !== joyPointerId) return; const maxR = 40, d = toAppDelta(e.clientX - joyCenterX, e.clientY - joyCenterY), cl = Math.min(maxR, Math.hypot(d.dx, d.dy)), ang = Math.atan2(d.dy, d.dx), ox = Math.cos(ang) * cl, oy = Math.sin(ang) * cl; jk.style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px)'; joyX = ox / maxR; joyY = oy / maxR; if (joyY > 0.2 && isSprinting) { isSprinting = false; syncSprintBtnUI(); } });
    function endJoy(e) { if (e.pointerId !== joyPointerId) return; joyPointerId = null; joyX = 0; joyY = 0; jk.style.transform = 'translate(0px,0px)'; }
    jz.addEventListener('pointerup', endJoy); jz.addEventListener('pointercancel', endJoy);

    lz.addEventListener('pointerdown', function (e) {
      if (gadCtrl) gadCtrl.closeTray();
      if (lookPointerId !== null) return; lookPointerId = e.pointerId; lookSX = lookStartX = e.clientX; lookSY = lookStartY = e.clientY; clearTimeout(longPressTimer);
      if (!freeLookActive && !paused) { const r = lz.getBoundingClientRect(), fx = (e.clientX - r.left) / Math.max(1, r.width), fy = (e.clientY - r.top) / Math.max(1, r.height); if (fx > 0.28 && fx < 0.72 && fy > 0.20 && fy < 0.80) longPressTimer = setTimeout(function () { longPressTimer = null; openLiveCamBar(); }, 550); }
    });
    lz.addEventListener('pointermove', function (e) {
      if (e.pointerId !== lookPointerId || paused) return; if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 10) { clearTimeout(longPressTimer); longPressTimer = null; }
      const d = toAppDelta(e.clientX - lookSX, e.clientY - lookSY); lookSX = e.clientX; lookSY = e.clientY;
      if (freeLookActive) applyFreeLookDelta(d.dx, d.dy); else { yaw -= d.dx * (isADS ? 0.0038 : 0.0062) * getTouchSens(); applyVerticalDrag(d.dy, isADS ? 0.0032 : 0.0052); }
    });
    function endLook(e) { if (e.pointerId === lookPointerId) { lookPointerId = null; clearTimeout(longPressTimer); longPressTimer = null; } }
    lz.addEventListener('pointerup', endLook); lz.addEventListener('pointercancel', endLook);

    const fb = document.getElementById('lwa3-fire');
    fb.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation(); if (window.LW && window.LW.sfx && window.LW.sfx.unlock) window.LW.sfx.unlock();
      if (freeLookActive) exitFreeLook(true);
      if (gadCtrl && gadCtrl.isArmed()) { throwArmedGadget(); return; }
      firePtrId = e.pointerId; fireSX = fireStartX = e.clientX; fireSY = fireStartY = e.clientY;
      try { fb.setPointerCapture(e.pointerId); } catch (err) {}
      startHoldingFire();
    });
    fb.addEventListener('pointermove', function (e) { if (e.pointerId !== firePtrId || !isHoldingFire || paused) return; const d = toAppDelta(e.clientX - fireSX, e.clientY - fireSY); fireSX = e.clientX; fireSY = e.clientY; yaw -= d.dx * (isADS ? 0.0036 : 0.0060) * getTouchSens(); applyVerticalDrag(d.dy, isADS ? 0.0030 : 0.0050); const db = toAppDelta(e.clientX - fireStartX, e.clientY - fireStartY); fb.style.transform = 'translate3d(' + Math.max(-16, Math.min(16, db.dx)).toFixed(1) + 'px,' + Math.max(-16, Math.min(16, db.dy)).toFixed(1) + 'px,0) scale(0.92)'; });
    function endFire(e) { if (e && firePtrId !== null && e.pointerId !== firePtrId) return; firePtrId = null; fb.style.transform = ''; stopHoldingFire(); }
    fb.addEventListener('pointerup', endFire); fb.addEventListener('pointercancel', endFire);

    document.getElementById('lwa3-score-tap').onclick = function (e) { e.stopPropagation(); muteDrawerOpen = false; renderMuteDrawer(); openLiveScoreboard(); };
    const emRing = document.getElementById('lwa3-emote-ring');
    document.getElementById('lwa3-emote-btn').onclick = function (e) { e.stopPropagation(); if (gadCtrl) gadCtrl.setArmed(false); sfxUI('tip'); emoteWheelOpen = !emoteWheelOpen; if (emRing) emRing.classList.toggle('open', emoteWheelOpen); };
    const emX = document.getElementById('lwa3-em-x'); if (emX) emX.onclick = function (e) { e.stopPropagation(); sfxUI('close'); emoteWheelOpen = false; if (emRing) emRing.classList.remove('open'); };
    if (emRing) emRing.querySelectorAll('[data-a3em]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); const id = this.getAttribute('data-a3em'); sfxUI('claim'); emoteWheelOpen = false; emRing.classList.remove('open'); stopHoldingFire(); if (units[myId]) units[myId].aimHoldUntil = 0; if (units[myId] && core().playUnitEmote) core().playUnitEmote(units[myId], id, isActiveFn); if (window.LW.net) window.LW.net.broadcast({ type: 'emote', id: myId, emoteId: id }); }; });
    document.getElementById('lwa3-sprint').onclick = function (e) { e.stopPropagation(); if (freeLookActive) exitFreeLook(true); if (isCrouching) isCrouching = false; const cb = document.getElementById('lwa3-crouch'); if (cb) cb.classList.remove('active'); isSprinting = !isSprinting; if (isSprinting) { if (gadCtrl) gadCtrl.setArmed(false); stopHoldingFire(); if (units[myId]) units[myId].aimHoldUntil = 0; } sfxUI('tip'); syncSprintBtnUI(); };
    document.getElementById('lwa3-aim').onclick = function (e) { e.stopPropagation(); if (freeLookActive) exitFreeLook(true); if (gadCtrl) gadCtrl.setArmed(false); isADS = !isADS; if (isADS && isSprinting) { isSprinting = false; syncSprintBtnUI(); if (units[myId]) units[myId].sprinting = false; } sfxUI('tip'); this.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)'; };
    document.getElementById('lwa3-reload').onclick = function (e) { e.stopPropagation(); startReload(); };
    document.getElementById('lwa3-crouch').onclick = function (e) { e.stopPropagation(); if (freeLookActive) exitFreeLook(true); isCrouching = !isCrouching; if (isCrouching) { isSprinting = false; syncSprintBtnUI(); } sfxUI('tip'); this.classList.toggle('active', isCrouching); };
    const sw = document.getElementById('lwa3-switch'); if (sw) sw.onclick = function (e) { e.stopPropagation(); switchActiveGun(); };
    document.getElementById('lwa3-cam-preset').onclick = function (e) { e.stopPropagation(); if (camAdjustOpen) closeLiveCamBar(); else openLiveCamBar(); };
    document.getElementById('lwa3-mic').onclick = async function (e) { e.stopPropagation(); if (!window.LW.net) return; const on = await window.LW.net.toggleMic(); this.textContent = on ? '🎙️' : '🔇'; this.style.borderColor = on ? '#00e676' : 'rgba(148,163,184,0.34)'; };
    document.getElementById('lwa3-players').onclick = function (e) { e.stopPropagation(); sfxUI('tip'); muteDrawerOpen = !muteDrawerOpen; renderMuteDrawer(); };
    document.getElementById('lwa3-pause').onclick = function (e) { e.stopPropagation(); openPause(); };
  }
  function renderMuteDrawer() {
    const box = document.getElementById('lwa3-mute-drawer'); if (!box) return;
    if (!muteDrawerOpen || !window.LW.net) { box.style.display = 'none'; return; }
    const net = window.LW.net, pids = Object.keys(net.peersInfo || {});
    box.innerHTML = !pids.length ? '<div style="font-size:12px;color:#94a3b8;font-weight:800;text-align:center;">No other players connected.</div>' : '<div style="font-size:11px;color:#38bdf8;font-weight:900;margin-bottom:6px;">VOICE CHAT</div>' + pids.map(function (pid) { return '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;"><span style="font-size:12px;font-weight:800;">' + esc(net.peersInfo[pid].name) + '</span><button class="lw-btn-dark" data-a3m="' + esc(pid) + '" style="padding:3px 9px;font-size:11px;">' + (net.mutedPeers[pid] ? '🔇' : '🔊') + '</button></div>'; }).join('');
    box.querySelectorAll('[data-a3m]').forEach(function (b) { b.onclick = function () { net.togglePeerMute(this.getAttribute('data-a3m')); renderMuteDrawer(); }; }); box.style.display = 'block';
  }
  function openPause() {
    paused = true; stopHoldingFire(); closeLiveCamBar(); sfxUI('back');
    const old = document.getElementById('lwa3-pause-modal'); if (old) old.remove();
    const st = stObj(), inRoom = hasActiveRoom(), m = document.createElement('div'); m.id = 'lwa3-pause-modal'; m.className = 'lw-modal-overlay'; m.style.zIndex = '65';
    m.innerHTML = '<div class="lw-modal-box" style="max-width:430px;text-align:center;"><div class="font-hud" style="font-size:24px;margin-bottom:10px;">CLASH 3D (BO' + totalRounds + ') • PAUSED</div><div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-top:1px solid rgba(255,255,255,0.14);"><span style="font-size:13px;font-weight:900;">' + esc(t('sound')) + '</span><div class="lw-toggle ' + (st.sound ? 'on' : '') + '" id="lwa3-snd"><div class="lw-toggle-knob"></div></div></div><div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;margin-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.14);"><span style="font-size:13px;font-weight:900;">GYROSCOPE</span><div class="lw-toggle ' + (st.gyroEnabled ? 'on' : '') + '" id="lwa3-gyr"><div class="lw-toggle-knob"></div></div></div><div style="display:flex;flex-direction:column;gap:8px;"><button class="lw-btn-green" id="lwa3-res" style="width:100%;">▶ ' + esc(t('resume')) + '</button><button class="lw-btn-blue" id="lwa3-cam-rst" style="width:100%;">📷 RESET CAMERA & GYRO</button><button class="lw-btn-dark" id="lwa3-ext" style="width:100%;color:#f87171;">' + (inRoom ? 'RETURN TO ROOM' : 'EXIT TO LOBBY') + '</button></div></div>';
    document.body.appendChild(m);
    document.getElementById('lwa3-snd').onclick = function () { st.sound = !st.sound; this.classList.toggle('on', st.sound); if (window.LW.save) window.LW.save(); sfxUI(st.sound ? 'toggle_on' : 'toggle_off'); };
    document.getElementById('lwa3-gyr').onclick = async function () { if (!st.gyroEnabled) { const ok = await requestGyroPermission(); if (!ok) { showBanner('GYRO SENSOR UNAVAILABLE', '#f87171', 1200); return; } st.gyroEnabled = true; recalibrateGyro(); } else st.gyroEnabled = false; this.classList.toggle('on', !!st.gyroEnabled); if (window.LW.save) window.LW.save(); sfxUI(st.gyroEnabled ? 'toggle_on' : 'toggle_off'); };
    document.getElementById('lwa3-cam-rst').onclick = function () { sfxUI('tip'); camCfg = Object.assign({}, core().DEFAULT_CAM); saveCamConfig(); exitFreeLook(true); recalibrateGyro(); m.remove(); paused = false; showBanner('CAMERA & GYRO RESET', '#38bdf8', 900); };
    document.getElementById('lwa3-res').onclick = function () { sfxUI('continue'); recalibrateGyro(); m.remove(); paused = false; };
    document.getElementById('lwa3-ext').onclick = function () { sfxUI('back'); m.remove(); stop(); exitToRoomOrHome(); };
  }
  function bindNet() {
    if (netHandlerRef || !window.LW.net) return;
    netHandlerRef = function (pid, data) {
      if (!active || !data) return;
      if (data.type === 'a3d_pos' && units[pid]) {
        const u = units[pid]; u.targetX = data.x; u.targetZ = data.z; u.targetYaw = data.yaw; if (typeof data.pitch === 'number') u.targetPitch = data.pitch;
        u.crouch = !!data.crouch; u.moving = !!data.moving; u.sprinting = !!data.sprinting; u.firing = !!data.firing;
        if (data.firing) u.aimHoldUntil = performance.now() + 500;
        if (typeof data.dmgDealt === 'number') u.dmgDealt = data.dmgDealt; if (typeof data.kills === 'number') u.kills = data.kills;
        if (typeof data.hp === 'number') { u.hp = data.hp; if (u.model.labelSprite) core().updateNameSpriteHP(u.model.labelSprite, data.hp / u.maxHp); }
      } else if (data.type === 'a3d_shot' && window.THREE) {
        if (units[pid]) { units[pid].aimPointWorld = new window.THREE.Vector3(data.ex, data.ey, data.ez); units[pid].recoilKick = 0.24; units[pid].aimHoldUntil = performance.now() + 700; }
        spawnTracerBolt(new window.THREE.Vector3(data.sx, data.sy, data.sz), new window.THREE.Vector3(data.ex, data.ey, data.ez), data.color || 0xfb7185, data.colorAlt || null); if (window.LW.sfx) window.LW.sfx.playShot(data.weapon || 'kronos', false);
      } else if (data.type === 'a3d_gadget') {
        spawnThrownGadget3D(data.gType || 'grenade', { x: data.sx, y: data.sy, z: data.sz }, { x: data.vx, y: data.vy, z: data.vz }, data.fuse || 1.4, data.id || pid, data.team || 'BRAVO');
      } else if (data.type === 'a3d_hit' && data.target === myId) applyDamage(myId, data.dmg || 16, units[pid] || null, !!data.head);
      else if (data.type === 'a3d_dead' && units[data.id]) { const v = units[data.id]; if (v.alive) { v.hp = 0; v.alive = false; v.model.bodyGrp.rotation.x = Math.PI / 2; v.model.bodyGrp.position.y = 0.22; if (v.model.labelSprite) core().updateNameSpriteHP(v.model.labelSprite, 0); checkRoundEnd(); } }
      else if (data.type === 'a3d_weapon' && units[data.id]) { units[data.id].weapon = data.weapon; if (data.finish) units[data.id].finish = data.finish; core().attachWeaponRigToUnit(units[data.id], data.weapon, false, isActiveFn); }
      else if (data.type === 'emote' && data.emoteId) { const u = units[data.id || pid]; if (u) { u.aimHoldUntil = 0; if (core().playUnitEmote) core().playUnitEmote(u, data.emoteId, isActiveFn); } }
      else if (data.type === 'a3d_round_end' && !roundEnding) {
        if (data.totalRounds) { totalRounds = normalizeTotalRounds(data.totalRounds); winRounds = Math.ceil(totalRounds / 2); }
        alphaWins = Number(data.alphaWins) || alphaWins; bravoWins = Number(data.bravoWins) || bravoWins; roundNum = Number(data.roundNum) || roundNum;
        triggerRoundEnd(data.winner || 'ALPHA', true);
      }
    };
    if (window.LW.net.addDataListener) window.LW.net.addDataListener(netHandlerRef); else if (Array.isArray(window.LW.net.onDataListeners)) window.LW.net.onDataListeners.push(netHandlerRef);
  }
  function finishMatch(won) {
    const fK = matchKills, fD = matchDamage, fC = matchCoins + (won ? 50 : 15), pB = useAiBots, pH = isHost, fTR = totalRounds, inR = hasActiveRoom(), endP = buildScorePayload(won ? 'VICTORY' : 'DEFEAT');
    stop(); window.LW.addCoins(fC); const res = window.LW.recordMatchResult({ won: won, kills: fK }); sfxUI(won ? 'wheel_win' : 'back');
    function openSum() {
      const w = document.createElement('div'); w.className = 'lw-modal-overlay'; w.style.zIndex = '98500';
      w.innerHTML = '<div class="lw-modal-box" style="max-width:440px;text-align:center;"><div class="font-hud" style="font-size:28px;font-weight:900;color:' + (won ? '#00e676' : '#f87171') + ';margin-bottom:4px;">' + (won ? 'VICTORY!' : 'DEFEAT') + '</div><div style="font-size:13px;color:#cbd5e1;font-weight:800;margin-bottom:12px;">CLASH 3D (BO' + fTR + ') • ' + alphaWins + ' - ' + bravoWins + '</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:14px;"><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">DAMAGE</div><div class="font-hud" style="font-size:17px;color:#fb7185;">' + fD + '</div></div><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">KILLS</div><div class="font-hud" style="font-size:17px;">' + fK + '</div></div><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:17px;color:#facc15;">+' + fC + '</div></div><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:17px;color:#38bdf8;">+' + res.xpAdded + '</div></div></div><div style="display:flex;gap:10px;"><button class="lw-btn-dark" id="lwa3-home" style="flex:1;">' + (inR ? 'BACK TO ROOM' : 'EXIT') + '</button><button class="lw-btn-green" id="lwa3-again" style="flex:1;">' + esc(t('play_again')) + '</button></div></div>';
      document.body.appendChild(w);
      document.getElementById('lwa3-home').onclick = function () { sfxUI('back'); w.remove(); exitToRoomOrHome(); };
      document.getElementById('lwa3-again').onclick = function () { sfxUI('play'); w.remove(); start({ isHost: pH, aiBots: pB, keepRoom: true, totalRounds: fTR }); };
    }
    if (window.LW.standings && window.LW.standings.showMatchScoreboard) window.LW.standings.showMatchScoreboard(endP, { isEnd: true, buttonLabel: t('done') || 'CONTINUE', onContinue: openSum }); else openSum();
  }
  function onResize() { if (!active || !renderer || !camera || !rootEl) return; const w = rootEl.clientWidth || window.innerWidth, h = rootEl.clientHeight || window.innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
  function stop() {
    active = false; paused = false; roundEnding = false; isHoldingFire = false; isSprinting = false; emoteWheelOpen = false;
    freeLookActive = false; freeLookYaw = 0; freeLookPitch = 0.14; eyePtrId = null;
    closeLiveCamBar(); unbindGyro(); clearTimeout(longPressTimer); longPressTimer = null; clearTimeout(roundResetTimer); roundResetTimer = null; clearTimeout(reloadTimer); reloadTimer = null;
    firePtrId = null; joyPointerId = null; lookPointerId = null; muteDrawerOpen = false;
    if (gadCtrl) { gadCtrl.setArmed(false); gadCtrl.closeTray(); }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; } clearInterval(fireInterval); clearInterval(clockInt); window.removeEventListener('resize', onResize);
    if (netHandlerRef && window.LW.net) { if (window.LW.net.removeDataListener) window.LW.net.removeDataListener(netHandlerRef); else if (Array.isArray(window.LW.net.onDataListeners)) { const i = window.LW.net.onDataListeners.indexOf(netHandlerRef); if (i !== -1) window.LW.net.onDataListeners.splice(i, 1); } netHandlerRef = null; }
    if (window.LW.standings && window.LW.standings.closeMatchScoreboard) window.LW.standings.closeMatchScoreboard();
    clearThrownGadgets();
    const C = core(); if (C) { Object.values(units).forEach(function (u) { C.disposeUnitModel(u, scene); }); C.disposeArenaScene(arenaCtx); }
    units = {}; arenaCtx = null; scene = null; camera = null; renderer = null; coverMeshes = [];
    tracerBolts.forEach(function (b) { if (b.mesh.geometry) b.mesh.geometry.dispose(); if (b.mesh.material) b.mesh.material.dispose(); }); tracerBolts = [];
    impactSparks.forEach(function (s) { if (s.mesh.geometry) s.mesh.geometry.dispose(); if (s.mesh.material) s.mesh.material.dispose(); }); impactSparks = [];
    damagePopups.forEach(function (dp) { if (dp.el && dp.el.parentNode) dp.el.remove(); }); damagePopups = [];
    const pm = document.getElementById('lwa3-pause-modal'); if (pm) pm.remove(); if (rootEl) { rootEl.remove(); rootEl = null; }
  }
  async function start(opts) {
    const o = opts || {}; stop();
    if (!core()) { if (window.LW.ui) window.LW.ui.showAlert('arena3d_core.js missing!', 'CLASH 3D'); return; }
    totalRounds = normalizeTotalRounds(o.totalRounds); winRounds = Math.ceil(totalRounds / 2);
    injectCSS(); camCfg = loadCamConfig();
    const lobby = document.getElementById('lw-lobby-v2'); if (lobby) lobby.classList.remove('active');
    const shell = document.getElementById('app-shell') || document.body;
    rootEl = document.createElement('div'); rootEl.id = 'lw-arena3d-root';
    rootEl.innerHTML = '<div id="lwa3-loading" style="position:absolute;inset:0;z-index:50;background:rgba(13,28,54,0.92);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#38bdf8;font-family:Orbitron,sans-serif;font-weight:900;"><div class="lw-3d-spinner"></div><div>LOADING 3D ARENA...</div><div style="font-size:12px;color:#94a3b8;">CLASH 3D • BEST OF ' + totalRounds + '</div></div>';
    shell.appendChild(rootEl);
    let ok = false; try { ok = window.LW.w3d ? await window.LW.w3d.ensureEngine() : false; } catch (e) { ok = false; }
    if (!ok) { rootEl.remove(); rootEl = null; if (window.LW.ui) window.LW.ui.showAlert('3D Engine load failed!', 'CLASH 3D'); exitToRoomOrHome(); return; }
    if (core().preloadAnims) core().preloadAnims();
    active = true; isHost = o.isHost !== false; useAiBots = !!o.aiBots;
    myTeam = (window.LW.lobby && window.LW.lobby.getRoomInfo().team) || 'ALPHA';
    myId = (window.LW.net && window.LW.net.peer && window.LW.net.peer.id) || stObj().id || 'me';
    activeWeaponId = (window.LW.getEquippedWeapon ? window.LW.getEquippedWeapon() : null) || stObj().equippedWeapon || stObj().equippedPrimary || stObj().equippedSecondary || 'spark9';
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    maxAmmo = wStats.mag; curAmmo = wStats.mag; isReloading = false; isADS = false; isCrouching = false; isSprinting = false;
    alphaWins = 0; bravoWins = 0; roundNum = 1; roundTime = ROUND_SECONDS; matchKills = 0; matchDamage = 0; matchCoins = 0; roundEnding = false;
    if (G() && G().createController) {
      if (!gadCtrl) gadCtrl = G().createController({ prefix: 'lwa3', fireBtnId: 'lwa3-fire', crosshairId: 'lwa3-ch', onBanner: showBanner, onArmChange: function (arm) { if (arm) { stopHoldingFire(); if (isADS) { isADS = false; const ab = document.getElementById('lwa3-aim'); if (ab) ab.style.borderColor = 'rgba(255,255,255,0.88)'; } if (isSprinting) { isSprinting = false; syncSprintBtnUI(); } } }, canInteract: function () { return active && !paused && !roundEnding && !!(units[myId] && units[myId].alive); } });
      gadCtrl.reset(2);
    }
    arenaCtx = core().buildArenaScene(rootEl); scene = arenaCtx.scene; camera = arenaCtx.camera; renderer = arenaCtx.renderer; coverMeshes = arenaCtx.coverMeshes;
    await spawnAllUnits(); if (!active) return;
    const ld = document.getElementById('lwa3-loading'); if (ld) ld.remove();
    buildHUD(); bindNet(); bindGyro(); recalibrateGyro(); updateHUD();
    if (window.LW.net && window.LW.net.keepVoiceAlive) window.LW.net.keepVoiceAlive();
    showBanner(hasOpposingTeam ? ('CLASH 3D (BO' + totalRounds + ') • FIRST TO ' + winRounds) : 'PRACTICE VIEW • TAP 👁️ FOR 360° VIEW', '#00e676', 2000);
    window.addEventListener('resize', onResize);
    if (window.LW.ui && window.LW.ui.forceLandscapeLock) window.LW.ui.forceLandscapeLock();
    clockInt = setInterval(function () {
      if (!active || paused || roundEnding || !hasOpposingTeam) return;
      roundTime--; const tm = document.getElementById('lwa3-timer');
      if (tm) tm.textContent = String(Math.floor(roundTime / 60)).padStart(2, '0') + ':' + String(roundTime % 60).padStart(2, '0');
      if (roundTime <= 0) {
        const aHp = Object.values(units).filter(function (u) { return u.team === 'ALPHA' && u.alive; }).reduce(function (a, u) { return a + u.hp; }, 0);
        const bHp = Object.values(units).filter(function (u) { return u.team === 'BRAVO' && u.alive; }).reduce(function (a, u) { return a + u.hp; }, 0);
        triggerRoundEnd(aHp >= bHp ? 'ALPHA' : 'BRAVO', false);
      }
    }, 1000);
    lastTs = performance.now(); rafId = requestAnimationFrame(gameLoop);
  }
  window.LW = window.LW || {};
  window.LW.arena3d = { start: start, stop: stop, recalibrateGyro: recalibrateGyro, requestGyroPermission: requestGyroPermission };
})();