/* combat_v2.js - Laser Arena AR v4.0.4 (Modularized w/ combat_gadgets.js & combat_fx.js: Real Armory SVG Gadget Slot, Slide Tray, Free Fire Arm->Fire Throw Arc/Fuse, HUD Customizer Slot & All AR Modes Preserved) */
(function () {
  let active = false;
  let matchTicket = 0;
  let mode = 'SOLO';
  let isTryMode = false;
  let tryReturnTarget = null;
  let tryOnExit = null;
  let isPaused = false;
  let isReloading = false;
  let isADS = false;
  let isHoldingFire = false;
  let isDead = false;
  let aiBotsFlag = false;

  let myId = 'me';
  let myTeam = 'ALPHA';
  let activeWeaponId = 'spark9';
  let wStats = null;
  let curAmmo = 17;
  let maxAmmo = 17;
  let hp = 500;
  let maxHP = 500;

  let wave = 1;
  let kills = 0;
  let matchCoinsEarned = 0;
  let matchTimeSec = 180;

  let scores = {};
  let seenKillEvents = {};
  let respawnTimer = null;
  let reloadTimer = null;
  let respawnLeft = 0;

  let baseYaw = null, basePitch = null, gyroYaw = 0, gyroPitch = 0;
  let aimOffYaw = 0, aimOffPitch = 0, aimYaw = 0, aimPitch = 0;
  let dragActive = false, dragSX = 0, dragSY = 0;
  let firePtrId = null, fireSX = 0, fireSY = 0, fireStartX = 0, fireStartY = 0;

  let recoilKickY = 0, recoilKickX = 0, recoilRot = 0, recoilScale = 0;
  let pumpDip = 0, reloadAlpha = 0, adsAlpha = 0, sparkTimer = 0, shakeTimer = null;
  let lastMotionTX = 0, lastMotionTY = 0, lastMotionRotDeg = 0, lastMotionScale = 1;

  let drones = [], remotePlayers = {}, lockedPerson = null;
  let aiModel = null, aiTimer = null;
  let rafId = null, fireInterval = null, clockInt = null, camStream = null;
  let lastFrameTs = 0, lastMotionReload = 0, muteDrawerOpen = false, netHandlerRef = null;
  let arRenderer = null, arEnvRT = null, arScene = null, arCamera = null;
  let gadCtrl = null;

  function FX() { return window.LW && window.LW.combatFX; }
  function G() { return window.LW && window.LW.combatGadgets; }
  function cxFrac() { return (FX() && FX().CROSSHAIR_X_FRAC) || 0.50; }
  function cyFrac() { return (FX() && FX().CROSSHAIR_Y_FRAC) || 0.46; }
  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sfxUI(k) { if (window.LW && window.LW.sfx) { if (window.LW.sfx.unlock) window.LW.sfx.unlock(); window.LW.sfx.playUI(k); } }
  function isVoiceMode() { return mode === 'FFA' || mode === 'TEAMS' || mode === 'ONLINE_AR'; }
  function isRespawnMode() { return mode === 'FFA' || mode === 'TEAMS'; }
  function needsRealCamera() { return mode === 'FFA' || mode === 'TEAMS' || mode === 'ONLINE_AR'; }
  function isCssRotated() { return window.innerHeight > window.innerWidth; }
  function toAppDelta(dx, dy) { return isCssRotated() ? { dx: dy, dy: -dx } : { dx: dx, dy: dy }; }
  function hasActiveRoom() { return !!(window.LW && window.LW.lobby && window.LW.lobby.getRoomInfo && window.LW.lobby.getRoomInfo().code); }
  function exitToRoomOrHome() { if (hasActiveRoom() && window.LW.lobby.returnToRoom) window.LW.lobby.returnToRoom(); else if (window.LW && window.LW.lobby) window.LW.lobby.open('HOME'); }

  function syncAim() {
    aimYaw = Math.max(-44, Math.min(44, gyroYaw + aimOffYaw));
    aimPitch = Math.max(-32, Math.min(32, gyroPitch + aimOffPitch));
  }

  function getHudLayout() {
    const def = {
      aim: { x: 8, y: 83, scale: 1 },
      reload: { x: 19.5, y: 84, scale: 1 },
      fire: { x: 92, y: 83, scale: 1 },
      gadget: { x: 89.5, y: 63, scale: 1 }
    };
    try {
      const raw = JSON.parse(localStorage.getItem('lw_hud_layout_v1') || 'null');
      if (!raw || typeof raw !== 'object') return def;
      return {
        aim: Object.assign({}, def.aim, raw.aim || {}),
        reload: Object.assign({}, def.reload, raw.reload || {}),
        fire: Object.assign({}, def.fire, raw.fire || {}),
        gadget: Object.assign({}, def.gadget, raw.gadget || {})
      };
    } catch (e) { return def; }
  }

  function injectCombatCSS() {
    if (!document.getElementById('lw-combat-v393-css')) {
      const s = document.createElement('style');
      s.id = 'lw-combat-v393-css';
      s.textContent = '.lw-hud-icon-btn.spinning svg{animation:lwSpin 0.65s linear infinite;}';
      document.head.appendChild(s);
    }
    if (G() && G().injectCSS) G().injectCSS();
  }

  function getLiveMuzzleScreenPos() {
    const hud = document.getElementById('lw-battle-hud');
    const hudW = hud ? (hud.clientWidth || window.innerWidth) : window.innerWidth;
    const hudH = hud ? (hud.clientHeight || window.innerHeight) : window.innerHeight;
    const W = window.LW && window.LW.weapons;
    const pct = (W && W.getFPSMuzzleScreenPct) ? W.getFPSMuzzleScreenPct(activeWeaponId, !!(wStats && wStats.suppressed)) : { xPct: 58.0, yPct: 51.0 };
    const px = (pct.xPct / 100) * hudW + lastMotionTX;
    const py = (pct.yPct / 100) * hudH + lastMotionTY;
    return { xPx: px, yPx: py, xPct: Math.max(0, Math.min(100, (px / Math.max(1, hudW)) * 100)), yPct: Math.max(0, Math.min(100, (py / Math.max(1, hudH)) * 100)) };
  }

  function ensureScoreEntry(id, name, team, extra) {
    if (!id) return null;
    if (!scores[id]) {
      scores[id] = { id: id, name: name || 'PLAYER', team: team || 'ALPHA', kills: 0, deaths: 0, weapon: (extra && extra.weapon) || 'spark9', finish: (extra && extra.finish) || 'FACTORY', cardId: (extra && extra.card) || 'STANDARD', effectId: (extra && extra.effect) || 'NONE' };
    } else {
      if (name) scores[id].name = name;
      if (team) scores[id].team = team;
      if (extra) {
        if (extra.weapon) scores[id].weapon = extra.weapon;
        if (extra.finish) scores[id].finish = extra.finish;
        if (extra.card) scores[id].cardId = extra.card;
        if (extra.effect) scores[id].effectId = extra.effect;
      }
    }
    return scores[id];
  }

  function initScoreboard() {
    scores = {}; seenKillEvents = {};
    const st = window.LW.state || {};
    ensureScoreEntry(myId, st.name || 'YOU', myTeam, { weapon: activeWeaponId, finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY', card: st.equippedCard || 'STANDARD', effect: st.equippedEffect || 'NONE' });
    if (window.LW.net && window.LW.net.peersInfo) {
      Object.keys(window.LW.net.peersInfo).forEach(function (pid) {
        const info = window.LW.net.peersInfo[pid] || {};
        ensureScoreEntry(pid, info.name || 'PLAYER', info.team || 'BRAVO', { weapon: info.weapon || 'spark9', finish: info.finish || 'FACTORY', card: info.card || 'STANDARD', effect: info.effect || 'NONE' });
      });
    }
  }

  function getTeamKillTotals() {
    let alpha = 0, bravo = 0;
    Object.keys(scores).forEach(function (k) { if (scores[k].team === 'BRAVO') bravo += scores[k].kills; else alpha += scores[k].kills; });
    return { alpha: alpha, bravo: bravo };
  }

  function buildScoreboardPayload(resultText) {
    const leftTeam = [], rightTeam = [];
    Object.keys(scores).forEach(function (k) {
      const s = scores[k];
      const item = { name: s.name, kills: s.kills, deaths: s.deaths, weapon: s.weapon || 'spark9', finish: s.finish || 'FACTORY', cardId: s.cardId || 'STANDARD', effectId: s.effectId || 'NONE', isMe: s.id === myId };
      if (mode === 'TEAMS') { if (s.team === 'BRAVO') rightTeam.push(item); else leftTeam.push(item); }
      else if (mode === 'FFA') { if (s.id === myId || leftTeam.length < rightTeam.length) leftTeam.push(item); else rightTeam.push(item); }
      else leftTeam.push(item);
    });
    const totals = getTeamKillTotals();
    return {
      title: mode === 'TEAMS' ? 'TEAMS 3v3 • SCOREBOARD' : (mode === 'FFA' ? 'FREE FOR ALL • RANKINGS' : 'SOLO DRONES • WAVE ' + wave),
      mode: mode === 'SOLO' || mode === 'TRY' ? 'SOLO' : 'TEAM', resultText: resultText || 'LIVE SCORE',
      leftLabel: mode === 'TEAMS' ? 'TEAM ALPHA' : (mode === 'FFA' ? 'PLAYERS A' : 'YOUR STATS'),
      rightLabel: mode === 'TEAMS' ? 'TEAM BRAVO' : 'PLAYERS B',
      scoreLeft: mode === 'TEAMS' ? totals.alpha : kills, scoreRight: mode === 'TEAMS' ? totals.bravo : undefined,
      leftTeam: leftTeam, rightTeam: rightTeam
    };
  }

  function openLiveMatchScoreboard() {
    if (window.LW.standings && window.LW.standings.showMatchScoreboard) { sfxUI('tip'); window.LW.standings.showMatchScoreboard(buildScoreboardPayload('LIVE RANKING'), { isEnd: false }); }
  }

  function onAssetReadyRefresh(ev) {
    if (!active || !ev || !ev.detail) return;
    const key = ev.detail.key, img = document.getElementById('lwb-fps-img');
    if (img && img.getAttribute('data-lw-asset') === key && window.LW.weapons) {
      if (ev.detail.status === 'ready') {
        img.src = window.LW.weapons.getAssetURL(key); img.style.display = ''; img.style.opacity = '1';
        const spark = document.getElementById('lwb-fps-spark');
        if (spark) { const m = getLiveMuzzleScreenPos(); spark.style.left = m.xPct.toFixed(2) + '%'; spark.style.top = m.yPct.toFixed(2) + '%'; }
      } else if (ev.detail.status === 'error') mountFPS2DWeapon(activeWeaponId);
    }
  }

  function mountFPS2DWeapon(weaponId) {
    const anchor = document.getElementById('lwb-fps-anchor'), motion = document.getElementById('lwb-fps-motion'), spark = document.getElementById('lwb-fps-spark');
    if (!anchor || !motion || !window.LW.weapons) return;
    const hand = window.LW.weapons.getFPSHandData(weaponId);
    anchor.className = 'lw-fps-anchor grip-' + hand.grip + ' gun-' + String(weaponId || '').toLowerCase();
    const imgStyle = 'opacity:' + (hand.isReady ? '1' : '0') + ';' + (hand.filterCSS && hand.filterCSS !== 'none' ? ('filter:' + hand.filterCSS + ' drop-shadow(0 12px 24px rgba(0,0,0,0.72));') : '');
    motion.innerHTML =
      '<img class="lw-fps-img" id="lwb-fps-img" data-lw-asset="' + esc(hand.key) + '" src="' + esc(hand.src) + '" alt="' + esc(weaponId) + '" style="' + imgStyle + (hand.isError ? 'display:none;' : '') + '" />' +
      '<div class="lw-fps-fallback" id="lwb-fps-fallback" data-lw-fallback="' + esc(hand.key) + '" style="display:' + (hand.isError ? 'flex' : 'none') + ';">' + hand.fallbackHTML + '</div>';
    if (spark) { const m = getLiveMuzzleScreenPos(); spark.style.left = m.xPct.toFixed(2) + '%'; spark.style.top = m.yPct.toFixed(2) + '%'; }
  }

  function triggerRecoilFX() {
    const grip = (wStats && wStats.grip) || 'pistol';
    if (grip === 'shotgun') {
      recoilKickY = 30; recoilKickX = 16; recoilRot = 6.0; recoilScale = 0.065; pumpDip = 1.0;
      const hud = document.getElementById('lw-battle-hud');
      if (hud && !(window.LW.state && window.LW.state.hideFlashes)) {
        hud.classList.remove('lw-shake'); void hud.offsetWidth; hud.classList.add('lw-shake');
        clearTimeout(shakeTimer); shakeTimer = setTimeout(function () { if (hud) hud.classList.remove('lw-shake'); }, 180);
      }
    } else if (grip === 'revolver') { recoilKickY = 20; recoilKickX = 0; recoilRot = 3.8; recoilScale = 0.04; }
    else if (grip === 'pistol') { recoilKickY = 12; recoilKickX = 0; recoilRot = 2.4; recoilScale = 0.025; }
    else { recoilKickY = Math.min(16, recoilKickY + 7); recoilKickX = Math.min(12, recoilKickX + 5); recoilRot = Math.min(3.5, recoilRot + 1.5); recoilScale = Math.min(0.032, recoilScale + 0.015); }
    if (wStats && !wStats.suppressed && !(window.LW.state && window.LW.state.hideFlashes)) sparkTimer = grip === 'shotgun' ? 0.065 : 0.04;
  }

  function updateFPSHandVisual(dt, ts) {
    const motion = document.getElementById('lwb-fps-motion'), spark = document.getElementById('lwb-fps-spark');
    if (!motion || !wStats) return;
    const damp = Math.min(1, dt * 11.5);
    recoilKickY += (0 - recoilKickY) * damp; recoilKickX += (0 - recoilKickX) * damp;
    recoilRot += (0 - recoilRot) * damp; recoilScale += (0 - recoilScale) * damp;
    pumpDip += (0 - pumpDip) * Math.min(1, dt * 6.5);
    reloadAlpha += ((isReloading ? 1.0 : 0.0) - reloadAlpha) * Math.min(1, dt * 10);
    adsAlpha += ((isADS ? 1.0 : 0.0) - adsAlpha) * Math.min(1, dt * 14);
    const breathScale = 1 - adsAlpha * 0.65;
    const bobX = Math.sin(ts * 0.0021) * 2.5 * breathScale, bobY = Math.cos(ts * 0.0042) * 2.0 * breathScale;
    const isSideGrip = wStats.grip === 'rifle' || wStats.grip === 'shotgun';
    const adsX = isSideGrip ? (-24 * adsAlpha) : 0, adsY = isSideGrip ? (-12 * adsAlpha) : (-10 * adsAlpha);
    const pumpY = (wStats.grip === 'shotgun' && pumpDip > 0.08) ? Math.sin(pumpDip * Math.PI) * 14 : 0;
    const gadDip = (gadCtrl && gadCtrl.isArmed()) ? 44 : 0;
    lastMotionTX = bobX + recoilKickX + adsX;
    lastMotionTY = bobY + recoilKickY + pumpY + adsY + reloadAlpha * 145 + gadDip;
    lastMotionRotDeg = recoilRot + reloadAlpha * (isSideGrip ? -18 : -22);
    lastMotionScale = 1 + recoilScale + adsAlpha * 0.08;
    motion.style.transform = 'translate3d(' + lastMotionTX.toFixed(1) + 'px,' + lastMotionTY.toFixed(1) + 'px,0) rotate(' + lastMotionRotDeg.toFixed(2) + 'deg) scale(' + lastMotionScale.toFixed(3) + ')';
    if (spark) {
      const m = getLiveMuzzleScreenPos(), trId = window.LW.getGunTracer ? window.LW.getGunTracer(activeWeaponId) : 'COBALT';
      const tr = window.LW.weapons ? window.LW.weapons.findTracer(trId) : { color: '#38bdf8' };
      const scCol = (tr && tr.color && tr.id !== 'NONE') ? tr.color : '#7dd3fc';
      const baseSpark = String(activeWeaponId || '').toLowerCase() === 'breaker' ? 30 : 22;
      spark.style.width = baseSpark + 'px'; spark.style.height = baseSpark + 'px';
      spark.style.left = m.xPct.toFixed(2) + '%'; spark.style.top = m.yPct.toFixed(2) + '%';
      spark.style.background = 'radial-gradient(circle, #ffffff 0%, ' + scCol + ' 45%, transparent 78%)';
      if (sparkTimer > 0) {
        sparkTimer -= dt; const p = Math.max(0, sparkTimer / 0.065);
        spark.style.opacity = String(Math.min(1, p * 1.35)); spark.style.transform = 'translate(-50%,-50%) scale(' + (0.6 + (1 - p) * 0.55).toFixed(2) + ')';
      } else spark.style.opacity = '0';
    }
  }

  async function initAR3DScene() {
    const myTicket = matchTicket, myMode = mode;
    const hud = document.getElementById('lw-battle-hud'), stageHost = document.getElementById('lwb-3d-host');
    if (!hud || !stageHost || !window.LW.w3d) return;
    const ok = await window.LW.w3d.ensureEngine();
    if (!ok || !active || myTicket !== matchTicket || !document.body.contains(stageHost)) return;
    const THREE = window.THREE, w = hud.clientWidth || window.innerWidth, h = hud.clientHeight || window.innerHeight;
    const myScene = new THREE.Scene(), myCamera = new THREE.PerspectiveCamera(56, w / h, 0.05, 120);
    myCamera.rotation.order = 'YXZ'; myScene.add(myCamera);
    let myRenderer = null;
    try { myRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); myRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8)); myRenderer.setSize(w, h); } catch (e) { return; }
    arScene = myScene; arCamera = myCamera; arRenderer = myRenderer;
    arRenderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    stageHost.appendChild(arRenderer.domElement);
    arEnvRT = window.LW.w3d.createStudioEnvironment(arRenderer, arScene, 0.98);
    window.LW.w3d.addStudioLights(arScene, 0.92);
    if ((myMode === 'SOLO' || myMode === 'TRY') && FX()) {
      await FX().preloadDroneGLB();
      if (!active || myTicket !== matchTicket || arScene !== myScene || !(mode === 'SOLO' || mode === 'TRY')) return;
      drones.forEach(function (d) { if (d.mesh && myScene) myScene.remove(d.mesh); d.mesh = FX().buildDrone3DMesh(d.isBoss, activeWeaponId); if (myScene) myScene.add(d.mesh); });
    }
  }

  function ensureHUD() {
    injectCombatCSS();
    const shell = document.getElementById('app-shell') || document.body;
    let hud = document.getElementById('lw-battle-hud');
    if (!hud) { hud = document.createElement('div'); hud.id = 'lw-battle-hud'; shell.appendChild(hud); }
    const st = window.LW.state, svgs = (FX() && FX().HUD_SVGS) || { aim: '⊕', reload: '↻', fire: '●' };
    const hasSecondGun = !isTryMode && st.equippedPrimary && st.equippedSecondary && st.equippedPrimary !== st.equippedSecondary;
    const hasGadget = !isTryMode && gadCtrl && gadCtrl.hasAny();
    const showVoice = isVoiceMode();
    const micAlreadyOn = !!(window.LW.net && (window.LW.net.micOn || (window.LW.net.isMicDesired && window.LW.net.isMicDesired())));
    const hl = getHudLayout();

    hud.innerHTML =
      '<div id="lwb-3d-host" style="position:absolute;inset:0;z-index:8;pointer-events:none;"></div>' +
      '<div class="lw-drone-layer" id="lwb-entities"></div>' +
      '<div class="lw-fps-layer" id="lwb-fps-layer"><div class="lw-fps-anchor grip-pistol" id="lwb-fps-anchor"><div class="lw-fps-motion" id="lwb-fps-motion"></div></div><div class="lw-fps-muzzle-spark" id="lwb-fps-spark"></div></div>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:8px;z-index:20;">' +
      '<button class="lw-hud-interactive" id="lwb-pause" style="width:38px;height:38px;border-radius:50%;background:rgba(10,20,40,0.62);border:2px solid #fff;color:#fff;font-weight:900;cursor:pointer;">||</button>' +
      '<div id="lwb-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">500</div>' +
      '<div class="lw-v-hp-track"><div class="lw-v-hp-fill" id="lwb-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;z-index:20;">' +
      '<button type="button" class="lw-hud-interactive" id="lwb-mode-badge" title="Scoreboard" style="background:rgba(6,16,36,0.85);border:1px solid rgba(56,189,248,0.4);border-left:3px solid #00e676;color:#fff;padding:4px 10px;font-family:var(--lw-font-hud);font-size:11px;font-weight:900;white-space:nowrap;cursor:pointer;">WAVE 1</button>' +
      '<div id="lwb-timer" class="font-hud" style="background:rgba(6,16,36,0.82);padding:4px 10px;font-size:11px;">05:00</div>' +
      (showVoice ? '<button class="lw-hud-interactive lw-btn-dark" id="lwb-mic" style="padding:4px 9px;font-size:11px;border-color:' + (micAlreadyOn ? '#00e676' : 'rgba(148,163,184,0.34)') + ';">' + (micAlreadyOn ? '🎙️' : '🔇') + '</button><button class="lw-hud-interactive lw-btn-dark" id="lwb-players-btn" style="padding:4px 9px;font-size:11px;">👥</button>' : '') +
      '</div>' +
      '<div style="position:absolute;top:12px;right:16px;display:flex;flex-direction:column;align-items:flex-end;gap:5px;z-index:20;">' +
      '<div id="lwb-ammo-txt" style="font-size:16px;font-weight:900;text-shadow:0 2px 6px #000;"><span id="lwb-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwb-ammo-max">17</span></span></div>' +
      '<div class="lw-ammo-ticks" id="lwb-ammo-ticks"></div></div>' +
      '<div class="lw-crosshair" id="lwb-crosshair"></div>' +
      '<div id="lwb-low-ammo" class="font-hud" style="position:absolute;top:60%;left:50%;transform:translate(-50%,-50%);font-size:13px;font-weight:900;color:#ffffff;text-shadow:0 2px 8px #000;display:none;z-index:18;">LOW AMMO</div>' +
      '<div id="lwb-banner" class="font-hud" style="position:absolute;top:54px;left:50%;transform:translateX(-50%);background:rgba(4,12,28,0.86);border:1px solid #38bdf8;padding:5px 16px;font-size:12px;display:none;z-index:22;white-space:nowrap;"></div>' +
      '<div id="lwb-aim-wrap" style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;"><button class="lw-hud-interactive lw-hud-icon-btn lg" id="lwb-aim" title="AIM">' + svgs.aim + '</button></div>' +
      '<div id="lwb-reload-wrap" style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;"><button class="lw-hud-interactive lw-hud-icon-btn" id="lwb-reload" title="RELOAD">' + svgs.reload + '</button></div>' +
      (hasSecondGun ? '<div style="position:absolute;bottom:24px;right:118px;z-index:20;"><button class="lw-hud-interactive lw-btn-blue" id="lwb-switch" style="padding:7px 10px;font-size:10px;">SWITCH</button></div>' : '') +
      (hasGadget ? '<div id="lwb-gadget-wrap" style="position:absolute;left:' + hl.gadget.x + '%;top:' + hl.gadget.y + '%;transform:translate(-50%,-50%) scale(' + hl.gadget.scale + ');z-index:21;">' + gadCtrl.buildSlotHTML(hl.gadget.x) + '</div>' : '') +
      '<div id="lwb-fire-wrap" style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;"><button class="lw-hud-interactive lw-hud-icon-btn lg" id="lwb-fire" title="FIRE">' + svgs.fire + '</button></div>' +
      '<div id="lwb-mute-drawer" class="lw-hud-interactive" style="position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(6,16,36,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:230px;display:none;z-index:30;"></div>' +
      '<div id="lwb-respawn-overlay" class="lw-respawn-overlay"><div class="font-hud" style="font-size:18px;color:#f87171;">TAGGED!</div><div id="lwb-respawn-by" style="font-size:13px;color:#e2e8f0;font-weight:800;margin-bottom:4px;"></div><div style="font-size:11px;color:#7dd3fc;font-weight:900;letter-spacing:1.2px;">RESPAWNING IN</div><div class="lw-respawn-num" id="lwb-respawn-num">3</div></div>' +
      '<div id="lwb-tagged-wrap" style="position:fixed;inset:0;z-index:36;display:none;align-items:center;justify-content:center;background:rgba(127,29,29,0.35);pointer-events:none;"></div>';

    hud.classList.add('active');
    mountFPS2DWeapon(activeWeaponId);
    bindHUDControls(hud);
    if (gadCtrl) gadCtrl.bind();
    initAR3DScene();
  }

  function bindHUDControls(hud) {
    document.getElementById('lwb-pause').onclick = function () { openPauseModal(); };
    document.getElementById('lwb-aim').onclick = toggleADS;
    document.getElementById('lwb-reload').onclick = startReload;
    document.getElementById('lwb-mode-badge').onclick = function () { muteDrawerOpen = false; renderMuteDrawer(); openLiveMatchScoreboard(); };

    const fireBtn = document.getElementById('lwb-fire');
    fireBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (window.LW && window.LW.sfx && window.LW.sfx.unlock) window.LW.sfx.unlock();
      if (gadCtrl && gadCtrl.isArmed()) { throwArmedGadget(); return; }
      firePtrId = e.pointerId; fireSX = fireStartX = e.clientX; fireSY = fireStartY = e.clientY;
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
      if (FX()) FX().ensureDroneBuzz(mode);
      startHoldingFire();
    });
    fireBtn.addEventListener('pointermove', function (e) {
      if (e.pointerId !== firePtrId || !isHoldingFire || isPaused || isDead) return;
      const d = toAppDelta(e.clientX - fireSX, e.clientY - fireSY);
      fireSX = e.clientX; fireSY = e.clientY;
      aimOffYaw = Math.max(-34, Math.min(34, aimOffYaw + d.dx * (isADS ? 0.10 : 0.16)));
      aimOffPitch = Math.max(-28, Math.min(28, aimOffPitch - d.dy * (isADS ? 0.09 : 0.14)));
      syncAim();
      const dBtn = toAppDelta(e.clientX - fireStartX, e.clientY - fireStartY);
      fireBtn.style.transform = 'translate3d(' + Math.max(-16, Math.min(16, dBtn.dx)).toFixed(1) + 'px,' + Math.max(-16, Math.min(16, dBtn.dy)).toFixed(1) + 'px,0) scale(0.92)';
    });
    function endFirePtr(e) {
      if (e && firePtrId !== null && e.pointerId !== firePtrId) return;
      firePtrId = null; fireBtn.style.transform = ''; stopHoldingFire();
    }
    fireBtn.addEventListener('pointerup', endFirePtr);
    fireBtn.addEventListener('pointercancel', endFirePtr);

    const swBtn = document.getElementById('lwb-switch');
    if (swBtn) swBtn.onclick = switchActiveGun;
    const micBtn = document.getElementById('lwb-mic');
    if (micBtn) micBtn.onclick = async function () { const on = await window.LW.net.toggleMic(); micBtn.textContent = on ? '🎙️' : '🔇'; micBtn.style.borderColor = on ? '#00e676' : 'rgba(148,163,184,0.34)'; };
    const pBtn = document.getElementById('lwb-players-btn');
    if (pBtn) pBtn.onclick = function () { sfxUI('tip'); muteDrawerOpen = !muteDrawerOpen; renderMuteDrawer(); };

    hud.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      if (gadCtrl) gadCtrl.closeTray();
      if (FX()) FX().ensureDroneBuzz(mode);
      dragActive = true; dragSX = e.clientX; dragSY = e.clientY;
    });
    hud.addEventListener('pointermove', function (e) {
      if (!dragActive || isPaused) return;
      const d = toAppDelta(e.clientX - dragSX, e.clientY - dragSY);
      aimOffYaw = Math.max(-34, Math.min(34, aimOffYaw + d.dx * 0.16));
      aimOffPitch = Math.max(-28, Math.min(28, aimOffPitch - d.dy * 0.14));
      syncAim(); dragSX = e.clientX; dragSY = e.clientY;
    });
    hud.addEventListener('pointerup', function () { dragActive = false; });
    hud.addEventListener('pointercancel', function () { dragActive = false; });
  }

  function renderMuteDrawer() {
    const box = document.getElementById('lwb-mute-drawer');
    if (!box) return;
    if (!muteDrawerOpen) { box.style.display = 'none'; return; }
    const net = window.LW.net, pids = Object.keys(net.peersInfo);
    box.innerHTML = pids.length === 0
      ? '<div style="font-size:12px;color:#94a3b8;font-weight:800;text-align:center;">No other players connected.</div>'
      : '<div style="font-size:11px;color:#38bdf8;font-weight:900;margin-bottom:6px;">VOICE CHAT (MUTE / UNMUTE)</div>' +
        pids.map(function (pid) {
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.1);"><span style="font-size:12px;font-weight:800;">' + esc(net.peersInfo[pid].name) + '</span><button class="lw-btn-dark" data-bmute="' + esc(pid) + '" style="padding:3px 9px;font-size:11px;">' + (net.mutedPeers[pid] ? '🔇 MUTED' : '🔊 ON') + '</button></div>';
        }).join('');
    box.querySelectorAll('[data-bmute]').forEach(function (b) { b.onclick = function () { net.togglePeerMute(this.getAttribute('data-bmute')); renderMuteDrawer(); }; });
    box.style.display = 'block';
  }

  function updateHUD() {
    const hpNum = document.getElementById('lwb-hp-num'), hpFill = document.getElementById('lwb-hp-fill');
    if (hpNum) hpNum.textContent = String(Math.max(0, Math.round(hp)));
    if (hpFill) { const pct = Math.max(0, Math.min(100, (hp / maxHP) * 100)); hpFill.style.height = pct + '%'; hpFill.style.background = pct < 30 ? '#ef4444' : '#ffffff'; }
    const low = curAmmo > 0 && curAmmo <= Math.max(3, Math.ceil(maxAmmo * 0.25));
    const curEl = document.getElementById('lwb-ammo-cur'), maxEl = document.getElementById('lwb-ammo-max'), ticks = document.getElementById('lwb-ammo-ticks'), lowEl = document.getElementById('lwb-low-ammo');
    if (curEl) { curEl.textContent = String(curAmmo); curEl.style.color = low ? '#facc15' : (curAmmo === 0 ? '#ef4444' : '#ffffff'); }
    if (maxEl) maxEl.textContent = String(maxAmmo);
    if (lowEl) { lowEl.style.display = (low || isReloading) && !isDead ? 'block' : 'none'; lowEl.textContent = isReloading ? t('reloading') : t('low_ammo'); }
    if (ticks) {
      const showCount = Math.min(24, maxAmmo), ratio = curAmmo / maxAmmo; let html = '';
      for (let i = 0; i < showCount; i++) html += '<div class="lw-ammo-tick ' + (i >= Math.ceil(ratio * showCount) ? 'empty' : (low ? 'low' : '')) + '"></div>';
      ticks.innerHTML = html;
    }
    const badge = document.getElementById('lwb-mode-badge');
    if (badge) {
      if (isTryMode) badge.textContent = 'TRY WEAPON';
      else if (mode === 'SOLO') badge.textContent = t('wave') + ' ' + wave + ' ▾';
      else if (mode === 'TEAMS') { const tot = getTeamKillTotals(); badge.innerHTML = '<span style="color:#38bdf8;">A ' + tot.alpha + '</span> - <span style="color:#fb7185;">' + tot.bravo + ' B</span> ▾'; }
      else if (mode === 'FFA') badge.textContent = 'KILLS: ' + kills + ' ▾';
      else badge.textContent = mode.replace('_', ' ');
    }
    const tm = document.getElementById('lwb-timer');
    if (tm) tm.textContent = String(Math.floor(Math.max(0, matchTimeSec) / 60)).padStart(2, '0') + ':' + String(Math.max(0, matchTimeSec) % 60).padStart(2, '0');
  }

  function flashBanner(msg, col, ms) {
    const el = document.getElementById('lwb-banner'); if (!el) return;
    el.textContent = msg; el.style.color = col || '#fff'; el.style.borderColor = col || '#38bdf8'; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, ms || 1200);
  }

  function switchActiveGun() {
    const st = window.LW.state, nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId) return;
    if (gadCtrl) gadCtrl.setArmed(false);
    clearTimeout(reloadTimer); reloadTimer = null; stopHoldingFire(); isReloading = false; reloadAlpha = 0;
    const rBtn = document.getElementById('lwb-reload'); if (rBtn) rBtn.classList.remove('spinning');
    activeWeaponId = nextId; wStats = window.LW.weapons.getWeaponStats(activeWeaponId); curAmmo = wStats.mag; maxAmmo = wStats.mag;
    ensureScoreEntry(myId, st.name, myTeam, { weapon: activeWeaponId, finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY' });
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    mountFPS2DWeapon(activeWeaponId);
    if (FX()) {
      const prof = FX().getDroneProfile(activeWeaponId);
      drones.forEach(function (d, idx) { d.targetDist = d.isBoss ? prof.bossDist : (prof.baseDist + (idx % 2) * prof.spreadDist); d.targetScale = d.isBoss ? prof.bossScale : prof.scale; });
    }
    updateHUD();
  }

  function toggleADS() {
    if (isDead) return;
    if (gadCtrl) gadCtrl.setArmed(false);
    isADS = !isADS; sfxUI('tip');
    const cam = document.getElementById('camera'), ch = document.getElementById('lwb-crosshair'), btn = document.getElementById('lwb-aim');
    if (cam && needsRealCamera()) cam.style.transform = isADS ? 'scale(' + Math.min(2.4, wStats.zoom) + ')' : 'scale(1)';
    if (ch) ch.classList.toggle('ads', isADS);
    if (btn) btn.style.borderColor = isADS ? '#00e676' : 'rgba(226,232,240,0.88)';
  }

  function throwArmedGadget() {
    if (!gadCtrl || isPaused || isDead) return;
    const used = gadCtrl.consumeSelected();
    if (!used) return;
    const myTicket = matchTicket, gId = String(used.id || '').toLowerCase();
    const hud = document.getElementById('lw-battle-hud');
    const W = hud ? (hud.clientWidth || window.innerWidth) : window.innerWidth;
    const H = hud ? (hud.clientHeight || window.innerHeight) : window.innerHeight;
    const targetX = W * cxFrac(), targetY = H * cyFrac();
    const fuseMs = gId === 'grenade' ? 1500 : (gId === 'smoke' ? 1100 : 1020);
    sfxUI('tip');
    flashBanner((G() ? G().getLabel(gId) : 'GADGET') + ' THROWN!', '#facc15', 850);

    function detonate(id, tx, ty) {
      if (!active || myTicket !== matchTicket) return;
      const fxEl = document.getElementById('screen-fx');
      if (id === 'flashbang') {
        const isBlack = !!(window.LW.state && window.LW.state.hideFlashes);
        if (window.LW.sfx) window.LW.sfx.playFlashbang(isBlack);
        if (fxEl) { fxEl.style.background = isBlack ? '#000' : '#fff'; fxEl.style.opacity = '0.88'; setTimeout(function () { if (fxEl) fxEl.style.opacity = '0'; }, 650); }
        if (window.LW.net) window.LW.net.broadcast({ type: 'flash', mode: mode, team: myTeam });
      } else if (id === 'smoke') {
        if (window.LW.sfx) window.LW.sfx.playSmoke();
        if (FX()) FX().showSmokeCloud(tx, ty, W, H, 3400);
        flashBanner('SMOKE DEPLOYED', '#7dd3fc', 1000);
      } else {
        if (window.LW.sfx) window.LW.sfx.playExplosion();
        if (FX()) FX().triggerExplosionFX(tx, ty);
        for (let i = drones.length - 1; i >= 0; i--) {
          const d = drones[i];
          if (Math.hypot((d.sx || tx) - tx, (d.sy || ty) - ty) <= 230 || !d.inFront) {
            d.hp -= 120;
            if (d.hp <= 0) {
              kills++; ensureScoreEntry(myId).kills = kills;
              if (!isTryMode) matchCoinsEarned += (d.isBoss ? 30 : 10);
              if (d.mesh && arScene) arScene.remove(d.mesh);
              drones.splice(i, 1);
            }
          }
        }
        flashBanner('GRENADE BLAST!', '#f97316', 1000);
        if (drones.length === 0 && (mode === 'SOLO' || mode === 'TRY')) {
          wave++; if (!isTryMode) matchCoinsEarned += 20;
          setTimeout(function () { if (active && myTicket === matchTicket) spawnDroneWave(); }, 850);
        }
        updateHUD();
      }
    }

    if (FX() && FX().launchARThrowFX) {
      FX().launchARThrowFX({ gadgetId: gId, startX: W * 0.62, startY: H * 0.74, targetX: targetX, targetY: targetY, fuseMs: fuseMs, isActive: function () { return active && myTicket === matchTicket; }, onDetonate: detonate });
    } else setTimeout(function () { detonate(gId, targetX, targetY); }, fuseMs);
  }

  function fireSingleShot() {
    if (!active || isPaused || isReloading || isDead) return;
    if (curAmmo <= 0) { startReload(); return; }
    const myTicket = matchTicket;
    curAmmo--; updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);
    triggerRecoilFX();
    if (curAmmo > 0 && curAmmo <= 3 && window.LW.sfx) window.LW.sfx.playLowAmmo();
    const hud = document.getElementById('lw-battle-hud'), W = hud ? hud.clientWidth : window.innerWidth, H = hud ? hud.clientHeight : window.innerHeight;
    const cx = W * cxFrac(), cy = H * cyFrac();
    if (FX()) FX().spawnScreenLaserBeam(cx, cy, getLiveMuzzleScreenPos(), activeWeaponId);

    if (mode === 'SOLO' || mode === 'TRY') {
      let hitAny = false;
      for (let i = drones.length - 1; i >= 0; i--) {
        const d = drones[i];
        if (!d.inFront || !d.screenBox) continue;
        if (FX() && FX().isPointInsideBox(cx, cy, d.screenBox)) {
          const isHeadshot = cy <= ((d.screenBox.y1 + d.screenBox.y2) * 0.5) - (d.screenBox.y2 - d.screenBox.y1) * 0.14;
          d.hp -= Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0)); d.hitFlash = 0.14; hitAny = true;
          if (isHeadshot) flashBanner('HEADSHOT! ⚡');
          if (d.hp <= 0) {
            if (FX()) FX().triggerExplosionFX(d.sx, d.sy);
            if (window.LW.sfx) window.LW.sfx.playDroneBlast();
            kills++; ensureScoreEntry(myId).kills = kills;
            if (!isTryMode) matchCoinsEarned += (d.isBoss ? 30 : 10);
            if (d.mesh && arScene) arScene.remove(d.mesh);
            drones.splice(i, 1);
            flashBanner(d.isBoss ? 'BOSS DESTROYED!' : (isTryMode ? 'DRONE DOWN!' : 'DRONE DOWN! +10 C'));
          } else if (window.LW.sfx) window.LW.sfx.playHit(false);
          break;
        }
      }
      if (hitAny && drones.length === 0) { wave++; if (!isTryMode) matchCoinsEarned += 20; flashBanner('WAVE ' + wave + ' INCOMING!'); setTimeout(function () { if (active && myTicket === matchTicket) spawnDroneWave(); }, 950); }
    } else if (lockedPerson) {
      const box = lockedPerson.screenBox, isHeadshot = box ? (cy <= box.y1 + (box.y2 - box.y1) * 0.25) : false;
      const finalDmg = Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0));
      if (isHeadshot) flashBanner('HEADSHOT! ⚡');
      if (window.LW.sfx) window.LW.sfx.playHit(false);
      flashBanner('TARGET HIT! -' + finalDmg);
      window.LW.net.broadcast({ type: 'hit', dmg: finalDmg, shooter: window.LW.state.name, shooterId: myId, card: window.LW.state.equippedCard, effect: window.LW.state.equippedEffect, weapon: activeWeaponId, finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY', team: myTeam, mode: mode });
    } else if ((mode === 'FFA' || mode === 'TEAMS') && aiBotsFlag) {
      Object.keys(remotePlayers).forEach(function (pid) {
        const rp = remotePlayers[pid];
        if (!rp || !rp.isBot || !rp.screenBox || (mode === 'TEAMS' && rp.team === myTeam)) return;
        if (FX() && FX().isPointInsideBox(cx, cy, rp.screenBox)) {
          rp.hp = Math.max(0, rp.hp - wStats.dmg); rp.hitFlash = 0.16;
          if (window.LW.sfx) window.LW.sfx.playHit(rp.hp === 0);
          if (rp.hp === 0) {
            kills++; ensureScoreEntry(myId, window.LW.state.name, myTeam).kills++; ensureScoreEntry(pid, rp.name, rp.team).deaths++; matchCoinsEarned += 15;
            if (FX()) FX().triggerExplosionFX((rp.screenBox.x1 + rp.screenBox.x2) * 0.5, (rp.screenBox.y1 + rp.screenBox.y2) * 0.5);
            flashBanner('TAGGED ' + rp.name + '!'); rp.hp = 500; updateHUD();
          }
        }
      });
    }
    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire || isDead) return;
    isHoldingFire = true; const btn = document.getElementById('lwb-fire'); if (btn) btn.classList.add('holding');
    fireSingleShot();
    if (wStats && wStats.autoFire) {
      clearInterval(fireInterval);
      fireInterval = setInterval(function () { if (isHoldingFire && !isPaused && !isReloading && !isDead) fireSingleShot(); }, Math.max(75, Math.round(60000 / wStats.rpm)));
    }
  }
  function stopHoldingFire() { isHoldingFire = false; clearInterval(fireInterval); fireInterval = null; const btn = document.getElementById('lwb-fire'); if (btn) btn.classList.remove('holding'); }

  function startReload() {
    if (isReloading || isDead || curAmmo === maxAmmo) return;
    if (gadCtrl) gadCtrl.setArmed(false);
    const myTicket = matchTicket; isReloading = true; stopHoldingFire();
    const rBtn = document.getElementById('lwb-reload'); if (rBtn) rBtn.classList.add('spinning');
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start'); updateHUD();
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(function () {
      reloadTimer = null; if (!active || myTicket !== matchTicket || isDead || !isReloading) return;
      curAmmo = maxAmmo; isReloading = false; const rb = document.getElementById('lwb-reload'); if (rb) rb.classList.remove('spinning');
      if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done'); updateHUD();
    }, (wStats ? wStats.reload : 1.8) * 1000);
  }

  function spawnDroneWave() {
    drones.forEach(function (d) { if (d.mesh && arScene) arScene.remove(d.mesh); }); drones = [];
    const prof = FX() ? FX().getDroneProfile(activeWeaponId) : { baseDist: 8, spreadDist: 1, bossDist: 9, scale: 1, bossScale: 1.4 };
    const isBossWave = wave % 3 === 0, count = isBossWave ? 1 : Math.min(4, 1 + Math.floor((wave + 1) / 2));
    for (let i = 0; i < count; i++) {
      const maxH = isBossWave ? (220 + wave * 40) : (60 + wave * 25), dist = isBossWave ? prof.bossDist : (prof.baseDist + (i % 2) * prof.spreadDist);
      const mesh = (window.THREE && FX()) ? FX().buildDrone3DMesh(isBossWave, activeWeaponId) : null;
      if (mesh && arScene) arScene.add(mesh);
      drones.push({ id: 'd' + Date.now() + i, yaw: (i - (count - 1) / 2) * 8 + (Math.random() - 0.5) * 4, pitch: (Math.random() - 0.5) * 6, dist: dist, targetDist: dist, targetScale: isBossWave ? prof.bossScale : prof.scale, vx: (Math.random() < 0.5 ? -1 : 1) * (isBossWave ? Math.min(3.8, 2.3 + wave * 0.2) : Math.min(4.8, 2.8 + wave * 0.25)), hp: maxH, maxHp: maxH, isBoss: isBossWave, bob: Math.random() * Math.PI * 2, shotCD: 2.0 + Math.random() * 1.4, hitFlash: 0, mesh: mesh, worldPos: window.THREE ? new window.THREE.Vector3() : null, sx: 0, sy: 0, inFront: true, screenBox: null });
    }
    updateHUD();
  }

  function startRespawnCountdown(attacker) {
    if (isDead || !active) return;
    isDead = true; isReloading = false; isADS = false; stopHoldingFire(); if (gadCtrl) gadCtrl.setArmed(false);
    clearTimeout(reloadTimer); reloadTimer = null; ensureScoreEntry(myId, window.LW.state.name, myTeam).deaths++;
    if (window.LW.net) window.LW.net.broadcast({ type: 'player_killed', eventId: myId + '-' + Date.now(), victimId: myId, victimName: window.LW.state.name, victimTeam: myTeam, killerId: attacker && attacker.id || null, killerName: attacker && attacker.name || 'RIVAL', killerTeam: attacker && attacker.team || (myTeam === 'ALPHA' ? 'BRAVO' : 'ALPHA') });
    if (attacker && attacker.id && attacker.isBot) ensureScoreEntry(attacker.id, attacker.name, attacker.team).kills++;
    respawnLeft = 3;
    const ov = document.getElementById('lwb-respawn-overlay'), numEl = document.getElementById('lwb-respawn-num'), byEl = document.getElementById('lwb-respawn-by');
    if (byEl) byEl.textContent = attacker && attacker.name ? ('BY ' + attacker.name) : ''; if (numEl) numEl.textContent = '3'; if (ov) ov.classList.add('active'); updateHUD();
    clearInterval(respawnTimer);
    respawnTimer = setInterval(function () {
      if (!active || isPaused) return; respawnLeft--;
      if (respawnLeft <= 0) { clearInterval(respawnTimer); respawnTimer = null; isDead = false; hp = maxHP; curAmmo = maxAmmo; isReloading = false; if (ov) ov.classList.remove('active'); flashBanner('RESPAWNED!'); updateHUD(); }
      else if (numEl) numEl.textContent = String(respawnLeft);
    }, 1000);
  }

  function applyDamageToMe(dmg, attacker) {
    if (isDead) return;
    const myTicket = matchTicket; hp = Math.max(0, hp - dmg);
    const fx = document.getElementById('screen-fx');
    if (fx && !(window.LW.state && window.LW.state.hideFlashes)) { fx.style.background = 'rgba(239,68,68,0.45)'; fx.style.opacity = '0.8'; setTimeout(function () { if (fx) fx.style.opacity = '0'; }, 140); }
    updateHUD();
    if (hp <= 0) {
      if (isTryMode) { hp = maxHP; flashBanner('SHIELD RESET! KEEP PRACTICING'); updateHUD(); return; }
      if (isRespawnMode()) startRespawnCountdown(attacker);
      else {
        if (attacker && window.LW.ranks) { const tw = document.getElementById('lwb-tagged-wrap'); if (tw) { tw.innerHTML = window.LW.ranks.getTagBannerHTML(attacker.name, attacker.card, attacker.effect, attacker.weapon); tw.style.display = 'flex'; } }
        setTimeout(function () { if (active && myTicket === matchTicket) finishMatch(false); }, 1200);
      }
    }
  }

  function updateARCameraOnly(dt, hudW, hudH) {
    if (!arRenderer || !arScene || !arCamera || !window.THREE) return;
    const aspect = (hudW || window.innerWidth) / Math.max(1, hudH || window.innerHeight);
    if (Math.abs(arCamera.aspect - aspect) > 0.01) { arCamera.aspect = aspect; arRenderer.setSize(hudW, hudH); }
    arCamera.fov += ((isADS ? Math.max(28, 56 / Math.min(2.2, wStats.zoom)) : 56) - arCamera.fov) * Math.min(1, dt * 14);
    arCamera.updateProjectionMatrix(); arCamera.rotation.y = window.THREE.MathUtils.degToRad(-aimYaw); arCamera.rotation.x = window.THREE.MathUtils.degToRad(aimPitch); arCamera.updateMatrixWorld(true); arRenderer.render(arScene, arCamera);
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000 || 0.016); lastFrameTs = ts;
    if (!isPaused) {
      updateFPSHandVisual(dt, ts);
      const layer = document.getElementById('lwb-entities'), hud = document.getElementById('lw-battle-hud');
      if (layer && hud) {
        const hudW = hud.clientWidth || window.innerWidth, hudH = hud.clientHeight || window.innerHeight;
        const cx = hudW * cxFrac(), cy = hudH * cyFrac(), ch = document.getElementById('lwb-crosshair');
        let anyLock = !!(lockedPerson && lockedPerson.screenBox && FX() && FX().isPointInsideBox(cx, cy, lockedPerson.screenBox));
        updateARCameraOnly(dt, hudW, hudH);
        if (mode === 'SOLO' || mode === 'TRY') {
          let html = ''; const THREE = window.THREE, proj = THREE ? new THREE.Vector3() : null;
          for (let i = 0; i < drones.length; i++) {
            const d = drones[i]; d.bob += dt * 2.4; d.yaw += d.vx * dt;
            if (d.yaw > 28) { d.yaw = 28; d.vx = -Math.abs(d.vx); } if (d.yaw < -28) { d.yaw = -28; d.vx = Math.abs(d.vx); }
            if (d.hitFlash > 0) d.hitFlash -= dt;
            if (typeof d.targetDist === 'number') d.dist += (d.targetDist - d.dist) * Math.min(1, dt * 3.2);
            if (d.mesh && typeof d.targetScale === 'number') d.mesh.scale.setScalar(d.mesh.scale.x + (d.targetScale - d.mesh.scale.x) * Math.min(1, dt * 3.2));
            if (THREE && d.worldPos) {
              const yr = THREE.MathUtils.degToRad(d.yaw), pr = THREE.MathUtils.degToRad(d.pitch);
              d.worldPos.set(Math.sin(yr) * Math.cos(pr) * d.dist, Math.sin(pr) * d.dist + Math.sin(d.bob) * 0.28, -Math.cos(yr) * Math.cos(pr) * d.dist);
              if (d.mesh) { d.mesh.position.copy(d.worldPos); d.mesh.lookAt(0, d.worldPos.y * 0.6, 0); d.mesh.rotation.z = Math.sin(d.bob * 0.7) * 0.06; }
              if (arCamera && proj) { arCamera.updateMatrixWorld(true); proj.copy(d.worldPos).project(arCamera); d.inFront = proj.z < 1.0; d.sx = (proj.x * 0.5 + 0.5) * hudW; d.sy = (-proj.y * 0.5 + 0.5) * hudH; }
            } else { d.inFront = true; d.sx = cx + (d.yaw - aimYaw) * 11; d.sy = cy - (d.pitch - aimPitch) * 10 + Math.sin(d.bob) * 8; }
            if (d.inFront && d.sx >= 24 && d.sx <= hudW - 24 && d.sy >= 42 && d.sy <= hudH - 42) {
              if (FX()) FX().computeDroneScreenBox(d, hudW, hudH, arCamera);
              if (FX() && FX().isPointInsideBox(cx, cy, d.screenBox)) anyLock = true;
              d.shotCD -= dt;
              if (d.shotCD <= 0) { d.shotCD = d.isBoss ? 1.85 : 2.6 + Math.random() * 1.4; if (window.LW.sfx) window.LW.sfx.playDroneShot(); if (FX()) FX().spawnDroneEnemyLaser(d.sx, d.sy, hudW, hudH); applyDamageToMe(d.isBoss ? 28 : 18, null); }
              const barOffset = d.isBoss ? 70 : (wStats.grip === 'shotgun' ? 62 : 46);
              html += '<div style="position:absolute;left:' + d.sx.toFixed(1) + 'px;top:' + (d.sy - barOffset).toFixed(1) + 'px;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none;"><div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:10px solid #ef4444;margin-bottom:3px;filter:drop-shadow(0 0 4px #ef4444);"></div><div class="lw-drone-hp-bg" style="width:' + (d.isBoss ? 92 : 68) + 'px;"><div class="lw-drone-hp-fill" style="width:' + Math.max(0, (d.hp / d.maxHp) * 100).toFixed(0) + '%;background:' + (d.isBoss ? '#f97316' : '#ef4444') + ';"></div></div></div>';
            } else {
              d.screenBox = null; const ang = Math.atan2(d.inFront ? (d.sy - cy) : -(d.sy - cy), d.inFront ? (d.sx - cx) : -(d.sx - cx));
              html += '<div style="position:absolute;left:' + Math.max(28, Math.min(hudW - 28, cx + Math.cos(ang) * hudW * 0.44)).toFixed(1) + 'px;top:' + Math.max(54, Math.min(hudH - 54, cy + Math.sin(ang) * hudH * 0.4)).toFixed(1) + 'px;transform:translate(-50%,-50%) rotate(' + (ang * 180 / Math.PI + 90).toFixed(0) + 'deg);width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-bottom:16px solid #ef4444;filter:drop-shadow(0 0 8px #ef4444);pointer-events:none;"></div>';
            }
          }
          layer.innerHTML = html;
          if (FX()) FX().updateDroneBuzz(ts, hudW, drones, isPaused, mode, active);
        } else if (aiBotsFlag && (mode === 'FFA' || mode === 'TEAMS')) {
          let html = '';
          Object.keys(remotePlayers).forEach(function (pid) {
            const rp = remotePlayers[pid]; if (!rp || !rp.isBot) return;
            rp.bobPhase += dt * 3.8; rp.yaw += rp.vx * dt; if (rp.yaw > 28 || rp.yaw < -28) rp.vx *= -1;
            if (mode !== 'TEAMS' || rp.team !== myTeam) { rp.botShotCD -= dt; if (rp.botShotCD <= 0 && !isDead) { rp.botShotCD = 2.6 + Math.random() * 1.1; if (window.LW.sfx) window.LW.sfx.playShot(rp.weapon || 'kronos', false); applyDamageToMe(22, { id: pid, isBot: true, name: rp.name, team: rp.team, card: 'GRID', effect: 'SCANLINE', weapon: rp.weapon }); } }
            if (rp.hitFlash > 0) rp.hitFlash -= dt;
            const rawX = cx + (rp.yaw - aimYaw) * 11, rawY = cy - (rp.pitch - aimPitch) * 10 + Math.sin(rp.bobPhase) * 6;
            if (rawX >= -20 && rawX <= hudW + 20 && rawY >= -20 && rawY <= hudH + 40) {
              rp.screenBox = { x1: rawX - 28, y1: rawY - 46, x2: rawX + 28, y2: rawY + 62 };
              if ((mode !== 'TEAMS' || rp.team !== myTeam) && FX() && FX().isPointInsideBox(cx, cy, rp.screenBox)) anyLock = true;
              const gunMini = window.LW.weapons ? window.LW.weapons.getWeaponSVG(rp.weapon || 'kronos', { finish: rp.finish || 'FACTORY' }) : '';
              html += '<div style="position:absolute;left:' + rawX.toFixed(1) + 'px;top:' + rawY.toFixed(1) + 'px;width:138px;transform:translate(-50%,-50%);' + (rp.hitFlash > 0 ? 'filter:brightness(2);' : '') + 'display:flex;flex-direction:column;align-items:center;"><div style="background:rgba(4,12,28,0.86);border:1px solid ' + (rp.team === 'BRAVO' ? '#f43f5e' : '#38bdf8') + ';padding:2px 8px;font-size:10px;font-weight:900;margin-bottom:2px;">' + esc(rp.name) + '</div><div class="lw-drone-hp-bg" style="width:82px;margin-bottom:4px;"><div class="lw-drone-hp-fill" style="width:' + Math.max(0, (rp.hp / 500) * 100).toFixed(0) + '%;background:' + (rp.team === 'BRAVO' ? '#fb7185' : '#00e676') + ';"></div></div>' + (FX() ? FX().getFighterAvatarSVG(rp.team === 'BRAVO' ? '#fb7185' : '#38bdf8', gunMini) : '') + '</div>';
            } else rp.screenBox = null;
          });
          layer.innerHTML = html;
        } else layer.innerHTML = '';
        if (ch) ch.classList.toggle('locked', anyLock);
      }
    }
    rafId = requestAnimationFrame(gameLoop);
  }

  function onOrientation(e) {
    if (!active || isPaused || typeof e.alpha !== 'number') return;
    const sa = (screen.orientation && screen.orientation.angle != null) ? screen.orientation.angle : (window.orientation || 0);
    const cy = e.alpha, cp = sa === 90 ? ((e.gamma != null && Math.abs(e.gamma) < 85) ? e.gamma : 0) : ((sa === 270 || sa === -90) ? ((e.gamma != null && Math.abs(e.gamma) < 85) ? -e.gamma : 0) : (e.beta != null ? (e.beta - 90) : 0));
    if (baseYaw === null || basePitch === null) { baseYaw = cy; basePitch = cp; }
    let dY = cy - baseYaw; if (dY > 180) dY -= 360; if (dY < -180) dY += 360;
    gyroYaw += (Math.max(-36, Math.min(36, -dY * 1.15)) - gyroYaw) * 0.28; gyroPitch += (Math.max(-24, Math.min(24, (cp - basePitch) * 1.05)) - gyroPitch) * 0.28; syncAim();
  }

  function onMotion(e) {
    if (!active || isPaused || isDead || !window.LW.state.flickReload) return;
    const acc = e.accelerationIncludingGravity;
    if (acc && (Math.abs(acc.y) > 22 || Math.abs(acc.x) > 24)) { const now = Date.now(); if (now - lastMotionReload > 900) { lastMotionReload = now; startReload(); } }
  }

  async function initCamera() {
    const cam = document.getElementById('camera'); if (!cam) return;
    if (!needsRealCamera()) { cam.srcObject = null; cam.classList.remove('active'); return; }
    window.LW._inPermissionPrompt = true;
    try { if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); cam.srcObject = camStream; cam.classList.add('active'); } } catch (e) { cam.classList.remove('active'); }
    finally { setTimeout(function () { window.LW._inPermissionPrompt = false; }, 350); }
  }

  async function initPersonAI() {
    if ((mode !== 'FFA' && mode !== 'TEAMS') || typeof window.cocoSsd === 'undefined') return;
    try {
      if (!aiModel) aiModel = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      clearInterval(aiTimer);
      aiTimer = setInterval(async function () {
        const cam = document.getElementById('camera'), hud = document.getElementById('lw-battle-hud');
        if (!active || isPaused || !aiModel || !cam || !hud || cam.readyState !== 4 || !FX()) return;
        const hudW = hud.clientWidth || window.innerWidth, hudH = hud.clientHeight || window.innerHeight, cx = hudW * cxFrac(), cy = hudH * cyFrac();
        const preds = await aiModel.detect(cam); let found = null;
        for (let i = 0; i < preds.length; i++) {
          if (preds[i].class !== 'person' || preds[i].score < 0.5) continue;
          const sBox = FX().mapVideoBBoxToScreen(preds[i].bbox, cam, hudW, hudH);
          if (sBox && FX().isPointInsideBox(cx, cy, sBox)) { found = Object.assign({}, preds[i], { screenBox: sBox }); break; }
        }
        lockedPerson = found;
      }, 180);
    } catch (e) {}
  }

  function bindNetData() {
    if (netHandlerRef || !window.LW.net) return;
    netHandlerRef = function (pid, data) {
      if (!active || !data) return;
      if (data.type === 'hit') {
        if (mode === 'TEAMS' && data.team === myTeam) return;
        ensureScoreEntry(data.shooterId || pid, data.shooter, data.team, { weapon: data.weapon, finish: data.finish, card: data.card, effect: data.effect });
        if (data.mode === 'FFA' || data.team !== myTeam) applyDamageToMe(data.dmg || 20, { id: data.shooterId || pid, name: data.shooter, team: data.team, card: data.card, effect: data.effect, weapon: data.weapon });
      } else if (data.type === 'player_killed') {
        if (data.eventId && seenKillEvents[data.eventId]) return; if (data.eventId) seenKillEvents[data.eventId] = true;
        if (data.killerId) { const ks = ensureScoreEntry(data.killerId, data.killerName, data.killerTeam); ks.kills++; if (data.killerId === myId) { kills = ks.kills; matchCoinsEarned += 15; flashBanner('TAGGED ' + (data.victimName || 'ENEMY') + '!'); } }
        if (data.victimId) ensureScoreEntry(data.victimId, data.victimName, data.victimTeam).deaths++; updateHUD();
      } else if (data.type === 'flash') {
        const fx = document.getElementById('screen-fx'), isBlack = !!(window.LW.state && window.LW.state.hideFlashes);
        if (window.LW.sfx) window.LW.sfx.playFlashbang(isBlack);
        if (fx) { fx.style.background = isBlack ? '#000' : '#fff'; fx.style.opacity = '0.9'; setTimeout(function () { fx.style.opacity = '0'; }, 750); }
      }
    };
    if (window.LW.net.addDataListener) window.LW.net.addDataListener(netHandlerRef); else window.LW.net.onDataListeners.push(netHandlerRef);
  }

  function openPauseModal() {
    isPaused = true; stopHoldingFire(); sfxUI('back');
    const st = window.LW.state, inRoom = hasActiveRoom();
    const exitLabel = isTryMode ? ((tryReturnTarget && tryReturnTarget.screen === 'STORE') ? 'BACK TO STORE' : ((tryReturnTarget && tryReturnTarget.screen === 'ARMORY') ? 'BACK TO ARMORY' : 'EXIT TRY')) : (inRoom ? 'RETURN TO ROOM' : t('bank_exit'));
    const old = document.getElementById('lw-pause-modal'); if (old) old.remove();
    const wrap = document.createElement('div'); wrap.id = 'lw-pause-modal'; wrap.className = 'lw-modal-overlay'; wrap.style.zIndex = '60';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:600px;display:grid;grid-template-columns:1fr 1fr;gap:20px;"><div style="display:flex;flex-direction:column;justify-content:space-between;"><div><div style="font-size:11px;color:#38bdf8;font-weight:900;letter-spacing:1px;">' + esc(mode.replace('_', ' ')) + '</div><div class="font-hud" style="font-size:30px;font-weight:900;">' + esc(t('paused')) + '</div><div style="font-size:12px;color:#cbd5e1;font-weight:700;margin-top:4px;">' + (isTryMode ? 'PRACTICE MODE' : (mode === 'SOLO' ? ('NEXT BONUS • WAVE ' + (wave + 1)) : '5 MIN • 3s RESPAWN')) + '</div></div><div style="display:flex;flex-direction:column;gap:8px;margin-top:18px;"><button class="lw-btn-green" id="lwp-resume" style="width:100%;padding:12px;">▶ ' + esc(t('resume')) + '</button><button class="lw-btn-dark" id="lwp-exit" style="width:100%;color:#f87171;">' + esc(exitLabel) + '</button></div></div><div style="display:flex;flex-direction:column;gap:10px;justify-content:center;"><button class="lw-btn-dark" id="lwp-rec" style="text-align:left;padding:10px 14px;">T &nbsp; ' + esc(t('recenter_grip')) + '</button><button class="lw-btn-dark" id="lwp-rst" style="text-align:left;padding:10px 14px;">🎯 &nbsp; ' + esc(t('reset_tracking')) + '</button><div style="display:flex;justify-content:space-between;align-items:center;padding:6px 4px;border-top:1px solid rgba(255,255,255,0.14);"><span style="font-size:13px;font-weight:900;">' + esc(t('sound')) + '</span><div class="lw-toggle ' + (st.sound ? 'on' : '') + '" id="lwp-snd"><div class="lw-toggle-knob"></div></div></div><div style="display:flex;justify-content:space-between;align-items:center;padding:6px 4px;"><span style="font-size:13px;font-weight:900;">' + esc(t('flick_reload')) + '</span><div class="lw-toggle ' + (st.flickReload ? 'on' : '') + '" id="lwp-flk"><div class="lw-toggle-knob"></div></div></div></div></div>';
    document.body.appendChild(wrap);
    document.getElementById('lwp-resume').onclick = function () { sfxUI('continue'); wrap.remove(); isPaused = false; if (window.LW.sfx && window.LW.sfx.unlock) window.LW.sfx.unlock(); if (FX()) FX().ensureDroneBuzz(mode); };
    document.getElementById('lwp-exit').onclick = function () { sfxUI('back'); wrap.remove(); finishMatch(false, true); };
    document.getElementById('lwp-rec').onclick = function () { sfxUI('tip'); recoilKickY = 0; recoilKickX = 0; recoilRot = 0; wrap.remove(); isPaused = false; };
    document.getElementById('lwp-rst').onclick = function () { sfxUI('tip'); baseYaw = null; basePitch = null; gyroYaw = 0; gyroPitch = 0; aimOffYaw = 0; aimOffPitch = 0; syncAim(); wrap.remove(); isPaused = false; };
    document.getElementById('lwp-snd').onclick = function () { st.sound = !st.sound; this.classList.toggle('on', st.sound); window.LW.save(); if (st.sound) { sfxUI('toggle_on'); if (FX()) FX().ensureDroneBuzz(mode); } else if (FX()) FX().stopDroneBuzz(); };
    document.getElementById('lwp-flk').onclick = function () { st.flickReload = !st.flickReload; this.classList.toggle('on', st.flickReload); window.LW.save(); sfxUI(st.flickReload ? 'toggle_on' : 'toggle_off'); };
  }

  function cleanup() {
    matchTicket++; active = false; isPaused = false; isHoldingFire = false; isDead = false;
    tryReturnTarget = null; tryOnExit = null; firePtrId = null; muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    clearInterval(fireInterval); clearInterval(clockInt); clearInterval(aiTimer); clearInterval(respawnTimer);
    clearTimeout(shakeTimer); clearTimeout(reloadTimer); respawnTimer = null; reloadTimer = null;
    if (FX()) { FX().stopDroneBuzz(); FX().clearThrowFX(); }
    if (gadCtrl) { gadCtrl.setArmed(false); gadCtrl.closeTray(); }
    window.removeEventListener('deviceorientation', onOrientation); window.removeEventListener('devicemotion', onMotion); window.removeEventListener('lw:asset-ready', onAssetReadyRefresh);
    if (netHandlerRef && window.LW.net) {
      if (window.LW.net.removeDataListener) window.LW.net.removeDataListener(netHandlerRef);
      else if (Array.isArray(window.LW.net.onDataListeners)) { const idx = window.LW.net.onDataListeners.indexOf(netHandlerRef); if (idx !== -1) window.LW.net.onDataListeners.splice(idx, 1); }
      netHandlerRef = null;
    }
    if (window.LW.standings && window.LW.standings.closeMatchScoreboard) window.LW.standings.closeMatchScoreboard();
    drones.forEach(function (d) { if (d.mesh && arScene) arScene.remove(d.mesh); }); drones = [];
    if (arEnvRT && arEnvRT.dispose) { try { arEnvRT.dispose(); } catch (e) {} arEnvRT = null; }
    if (arRenderer) { try { arRenderer.dispose(); } catch (e) {} if (arRenderer.domElement && arRenderer.domElement.parentNode) arRenderer.domElement.remove(); arRenderer = null; }
    arScene = null; arCamera = null;
    if (camStream) { camStream.getTracks().forEach(function (tr) { tr.stop(); }); camStream = null; }
    const cam = document.getElementById('camera'); if (cam) { cam.srcObject = null; cam.classList.remove('active'); cam.style.transform = 'scale(1)'; }
    const hud = document.getElementById('lw-battle-hud'); if (hud) { hud.classList.remove('active', 'lw-shake'); hud.innerHTML = ''; }
    const pm = document.getElementById('lw-pause-modal'); if (pm) pm.remove();
  }

  function finishMatch(won, bankedExit) {
    if (!active) return;
    const prevMode = mode, wasTry = isTryMode, prevBots = aiBotsFlag, fWave = wave, fKills = kills, fCoins = matchCoinsEarned;
    const savedTryReturn = tryReturnTarget ? Object.assign({}, tryReturnTarget) : null, savedTryOnExit = tryOnExit, tryWeaponId = activeWeaponId, inRoom = hasActiveRoom();
    const snapScores = Object.keys(scores).map(function (k) { return Object.assign({}, scores[k]); }).sort(function (a, b) { return b.kills - a.kills || a.deaths - b.deaths; });
    const teamTotals = getTeamKillTotals(), myRank = Math.max(1, snapScores.findIndex(function (x) { return x.id === myId; }) + 1);
    const endPayload = buildScoreboardPayload(won ? 'VICTORY' : (bankedExit ? 'MATCH SAVED' : 'DEFEAT'));
    cleanup();
    if (wasTry) {
      if (typeof savedTryOnExit === 'function') { try { savedTryOnExit(tryWeaponId); return; } catch (e) {} }
      if (savedTryReturn && savedTryReturn.screen === 'ARMORY' && window.LW.lobby) { if (window.LW.armory && window.LW.armory.prepareOpen) window.LW.armory.prepareOpen(savedTryReturn.weaponId || tryWeaponId, savedTryReturn.cat); window.LW.lobby.open('ARMORY'); return; }
      if (savedTryReturn && savedTryReturn.screen === 'STORE' && window.LW.lobby) { if (window.LW.store && window.LW.store.prepareOpen) window.LW.store.prepareOpen(savedTryReturn.tab, savedTryReturn.weaponId || tryWeaponId); window.LW.lobby.open('STORE'); return; }
      if (window.LW.lobby) window.LW.lobby.open('HOME'); return;
    }
    let didWin = !!won, subtitle = '';
    if (prevMode === 'FFA' && !bankedExit) { didWin = myRank === 1; subtitle = 'RANK #' + myRank + ' OF ' + snapScores.length; }
    else if (prevMode === 'TEAMS' && !bankedExit) { didWin = myTeam === 'ALPHA' ? (teamTotals.alpha >= teamTotals.bravo) : (teamTotals.bravo > teamTotals.alpha); subtitle = 'ALPHA ' + teamTotals.alpha + ' - ' + teamTotals.bravo + ' BRAVO'; }
    endPayload.resultText = didWin ? 'VICTORY' : (bankedExit ? 'MATCH SAVED' : 'DEFEAT');
    let totalBonus = fCoins + (didWin ? 45 : (bankedExit && fKills > 0 ? 15 : 0));
    if (totalBonus > 0) window.LW.addCoins(totalBonus);
    const res = window.LW.recordMatchResult({ won: didWin || (bankedExit && fWave >= 2), kills: fKills, wave: fWave, waveCleared: Math.max(0, fWave - 1) });
    sfxUI(didWin || bankedExit ? 'wheel_win' : 'back');
    function openResultSummary() {
      const wrap = document.createElement('div'); wrap.id = 'lw-result-modal'; wrap.className = 'lw-modal-overlay'; wrap.style.zIndex = '98500';
      wrap.innerHTML = '<div class="lw-modal-box" style="max-width:460px;text-align:center;"><div class="font-hud" style="font-size:30px;font-weight:900;color:' + (didWin || bankedExit ? '#00e676' : '#f87171') + ';margin-bottom:4px;">' + esc(didWin ? t('victory') : (bankedExit ? 'MATCH SAVED' : t('defeat'))) + '</div>' + (subtitle ? '<div style="font-size:12px;color:#7dd3fc;font-weight:900;margin-bottom:8px;">' + esc(subtitle) + '</div>' : '') + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;"><div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">TAGS</div><div class="font-hud" style="font-size:20px;">' + fKills + '</div></div><div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:20px;color:#facc15;">+' + totalBonus + '</div></div><div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:20px;color:#38bdf8;">+' + res.xpAdded + '</div></div></div><div style="display:flex;gap:10px;justify-content:center;margin-top:14px;"><button class="lw-btn-dark" id="lwr-home" style="flex:1;">' + esc(inRoom ? 'BACK TO ROOM' : t('home')) + '</button><button class="lw-btn-green" id="lwr-again" style="flex:1;">' + esc(t('play_again')) + '</button></div></div>';
      document.body.appendChild(wrap);
      document.getElementById('lwr-home').onclick = function () { sfxUI('back'); wrap.remove(); exitToRoomOrHome(); };
      document.getElementById('lwr-again').onclick = function () { sfxUI('play'); wrap.remove(); start(prevMode, { aiBots: prevBots, matchMinutes: 5, keepRoom: true }); };
    }
    if (window.LW.standings && window.LW.standings.showMatchScoreboard && (prevMode === 'FFA' || prevMode === 'TEAMS')) window.LW.standings.showMatchScoreboard(endPayload, { isEnd: true, buttonLabel: t('done') || 'CONTINUE', onContinue: openResultSummary });
    else openResultSummary();
  }

  function start(matchMode, opts) {
    const o = opts || {}; cleanup();
    const lobby = document.getElementById('lw-lobby-v2'); if (lobby) lobby.classList.remove('active');
    active = true; isTryMode = matchMode === 'TRY'; mode = isTryMode ? 'TRY' : (matchMode || 'SOLO');
    tryReturnTarget = isTryMode && o.returnTo ? Object.assign({}, o.returnTo) : null;
    tryOnExit = isTryMode && typeof o.onExit === 'function' ? o.onExit : null;
    isPaused = false; isReloading = false; isADS = false; isDead = false; aiBotsFlag = !!o.aiBots;
    myTeam = (window.LW.lobby && window.LW.lobby.getRoomInfo().team) || 'ALPHA';
    myId = (window.LW.net && window.LW.net.peer && window.LW.net.peer.id) || (window.LW.state && window.LW.state.id) || 'me';
    wave = 1; kills = 0; matchCoinsEarned = 0; hp = 500; maxHP = 500;
    matchTimeSec = isRespawnMode() ? ((Number(o.matchMinutes) || 5) * 60) : 180;
    baseYaw = null; basePitch = null; gyroYaw = 0; gyroPitch = 0; aimOffYaw = 0; aimOffPitch = 0; aimYaw = 0; aimPitch = 0;
    recoilKickY = 0; recoilKickX = 0; recoilRot = 0; recoilScale = 0; pumpDip = 0; reloadAlpha = 0; adsAlpha = 0; sparkTimer = 0;
    lastMotionTX = 0; lastMotionTY = 0; lastMotionRotDeg = 0; lastMotionScale = 1; lockedPerson = null; remotePlayers = {};
    activeWeaponId = o.weaponId || (window.LW.getEquippedWeapon ? window.LW.getEquippedWeapon() : window.LW.state.equippedWeapon) || 'spark9';
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId); curAmmo = wStats.mag; maxAmmo = wStats.mag;

    if (G() && G().createController) {
      if (!gadCtrl) gadCtrl = G().createController({ prefix: 'lwb', fireBtnId: 'lwb-fire', crosshairId: 'lwb-crosshair', onBanner: flashBanner, onArmChange: function (arm) { if (arm) { stopHoldingFire(); if (isADS) toggleADS(); } }, canInteract: function () { return active && !isPaused && !isDead; } });
      gadCtrl.reset(2);
    }

    initScoreboard();
    if (aiBotsFlag && (mode === 'FFA' || mode === 'TEAMS')) {
      const peers = (window.LW.net && window.LW.net.peersInfo) ? Object.keys(window.LW.net.peersInfo) : [];
      if (mode === 'FFA') {
        for (let i = 0; i < Math.max(0, 4 - (1 + peers.length)); i++) {
          const bid = 'bot_ffa_' + (i + 1), bName = 'BOT_' + (i + 1), bWep = i % 2 === 0 ? 'kronos' : 'blitz5';
          remotePlayers[bid] = { isBot: true, name: bName, weapon: bWep, finish: 'FACTORY', team: 'BRAVO', yaw: (i - 1) * 12, pitch: 0, vx: (i % 2 === 0 ? 5.5 : -5.5), hp: 500, bobPhase: i, botShotCD: 2.8 + i * 0.6, hitFlash: 0, screenBox: null };
          ensureScoreEntry(bid, bName, 'BRAVO', { weapon: bWep, card: 'GRID', effect: 'SCANLINE' });
        }
      } else {
        let aCnt = myTeam === 'ALPHA' ? 1 : 0, bCnt = myTeam === 'BRAVO' ? 1 : 0;
        peers.forEach(function (pid) { if (window.LW.net.peersInfo[pid] && window.LW.net.peersInfo[pid].team === 'BRAVO') bCnt++; else aCnt++; });
        let bIdx = 1;
        while (bCnt < 3) { const bid = 'bot_b_' + (bIdx++), bName = 'BRAVO_BOT' + (bIdx - 1); remotePlayers[bid] = { isBot: true, name: bName, weapon: 'kronos', finish: 'FACTORY', team: 'BRAVO', yaw: (bIdx - 2) * 14, pitch: 0, vx: 6.0 * (bIdx % 2 === 0 ? 1 : -1), hp: 500, bobPhase: bIdx, botShotCD: 2.7 + bIdx * 0.4, hitFlash: 0, screenBox: null }; ensureScoreEntry(bid, bName, 'BRAVO', { weapon: 'kronos', card: 'STATIC', effect: 'SHOCKWAVE' }); bCnt++; }
        while (aCnt < 3) { ensureScoreEntry('bot_a_' + (bIdx++), 'ALLY_BOT' + (bIdx - 1), 'ALPHA', { weapon: 'blitz5', card: 'FIELD_DAY' }); aCnt++; }
      }
    }

    if (window.LW.ui && window.LW.ui.forceLandscapeLock) window.LW.ui.forceLandscapeLock();
    ensureHUD(); updateHUD(); initCamera(); bindNetData(); initPersonAI();
    if (isVoiceMode() && window.LW.net && window.LW.net.keepVoiceAlive) window.LW.net.keepVoiceAlive();
    if (mode === 'SOLO' || mode === 'TRY') { if (FX()) FX().preloadDroneGLB(); spawnDroneWave(); if (FX()) FX().ensureDroneBuzz(mode); }
    window.addEventListener('deviceorientation', onOrientation); window.addEventListener('devicemotion', onMotion); window.addEventListener('lw:asset-ready', onAssetReadyRefresh);
    clockInt = setInterval(function () { if (!active || isPaused || isTryMode) return; matchTimeSec--; updateHUD(); if (matchTimeSec <= 0) finishMatch(mode === 'SOLO', false); }, 1000);
    lastFrameTs = performance.now(); rafId = requestAnimationFrame(gameLoop);
  }

  window.LW = window.LW || {};
  window.LW.combat = { start: start, stop: cleanup, preloadDroneGLB: function () { return FX() ? FX().preloadDroneGLB() : Promise.resolve(null); } };
})();