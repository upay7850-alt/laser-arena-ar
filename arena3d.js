/* arena3d.js - Laser Arena AR Clash 3D v3.8.2 (Low-Ready Waist Idle, Sprint Fire-Lock, Emote Hide Gun, Long-Press Live Camera Adjust & Preserved Walk/Fire Pose) */
(function () {
  const WIN_ROUNDS = 3; // Best of 5
  const ROUND_SECONDS = 90;

  const PLAYER_SPEED = 3.9;
  const SPRINT_SPEED = 5.4;
  const CROUCH_SPEED = 2.4;
  const BOT_SPEED = 2.25;

  const RETICLE_LEFT_PCT = 51;
  const RETICLE_TOP_PCT = 44;
  const RETICLE_NDC_X = (RETICLE_LEFT_PCT / 100) * 2 - 1;
  const RETICLE_NDC_Y = -((RETICLE_TOP_PCT / 100) * 2 - 1);

  let active = false;
  let paused = false;
  let roundEnding = false;
  let useAiBots = false;
  let hasOpposingTeam = false;
  let rootEl = null;
  let arenaCtx = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let coverMeshes = [];
  let rafId = null;
  let clockInt = null;
  let fireInterval = null;
  let roundResetTimer = null;
  let reloadTimer = null;
  let longPressTimer = null;
  let camAdjustOpen = false;
  let lastTs = 0;
  let lastSyncTs = 0;
  let netHandlerRef = null;
  let muteDrawerOpen = false;
  let emoteWheelOpen = false;

  let tracerBolts = [];
  let impactSparks = [];
  let damagePopups = [];
  let units = {};
  let myId = 'me';
  let myTeam = 'ALPHA';
  let isHost = true;

  let alphaWins = 0;
  let bravoWins = 0;
  let roundNum = 1;
  let roundTime = ROUND_SECONDS;
  let matchKills = 0;
  let matchDamage = 0;
  let matchCoins = 0;

  let activeWeaponId = 'spark9';
  let wStats = null;
  let curAmmo = 17;
  let maxAmmo = 17;
  let isReloading = false;
  let isADS = false;
  let isCrouching = false;
  let isSprinting = false;
  let isHoldingFire = false;
  let reticleSpread = 0;

  let yaw = 0;
  let pitch = -0.04;
  let recoilPitch = 0;
  let camCfg = null;

  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  let joyX = 0;
  let joyY = 0;
  let lookPointerId = null;
  let lookSX = 0;
  let lookSY = 0;
  let lookStartX = 0;
  let lookStartY = 0;
  let firePtrId = null;
  let fireSX = 0;
  let fireSY = 0;
  let fireStartX = 0;
  let fireStartY = 0;

  let aimRaycaster = null;
  let _v1 = null;
  let _v2 = null;

  function core() { return window.LW && window.LW.arenaCore; }
  function isActiveFn() { return active; }
  function ensureScratch() {
    if (!_v1 && window.THREE) {
      _v1 = new window.THREE.Vector3();
      _v2 = new window.THREE.Vector3();
      aimRaycaster = new window.THREE.Raycaster();
    }
  }

  function isInvertY() {
    if (window.LW && window.LW.settings && typeof window.LW.settings.isInvertY === 'function') {
      return !!window.LW.settings.isInvertY();
    }
    return !!(window.LW && window.LW.state && window.LW.state.invertY);
  }

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
  }
  function isCssRotated() { return window.innerHeight > window.innerWidth; }
  function toAppDelta(dx, dy) { return isCssRotated() ? { dx: dy, dy: -dx } : { dx: dx, dy: dy }; }

  function loadCamConfig() {
    const def = core().DEFAULT_CAM;
    if (window.LW && window.LW.state && window.LW.state.arenaCam) {
      const c = Object.assign({}, def, window.LW.state.arenaCam);
      c.dist = Math.max(1.35, Math.min(4.2, Number(c.dist) || def.dist));
      c.height = Math.max(1.35, Math.min(2.2, Number(c.height) || def.height));
      c.shoulder = Math.max(0.25, Math.min(1.0, Number(c.shoulder) || def.shoulder));
      return c;
    }
    return Object.assign({}, def);
  }

  function saveCamConfig() {
    if (window.LW && window.LW.state) {
      window.LW.state.arenaCam = Object.assign({}, camCfg);
      if (typeof window.LW.save === 'function') window.LW.save();
    }
  }

  function closeLiveCamBar() {
    camAdjustOpen = false;
    const old = document.getElementById('lwa3-cam-bar');
    if (old) old.remove();
  }

  // स्क्रीन के बीच लॉन्ग-प्रेस (~0.55s) पर लाइव कैमरा एडजस्ट पट्टी
  function openLiveCamBar() {
    if (!active || camAdjustOpen || !rootEl) return;
    closeLiveCamBar();
    camAdjustOpen = true;
    sfxUI('tip');
    showBanner('LIVE CAMERA ADJUST', '#38bdf8', 1100);

    const bar = document.createElement('div');
    bar.id = 'lwa3-cam-bar';
    bar.style.cssText = 'pointer-events:auto;position:absolute;bottom:14px;left:50%;transform:translateX(-50%);width:min(420px,82vw);background:rgba(6,16,36,0.92);border:1.5px solid #38bdf8;border-radius:10px;padding:10px 14px;z-index:42;display:flex;flex-direction:column;gap:7px;box-shadow:0 12px 30px rgba(0,0,0,0.72);';
    bar.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '  <span class="font-hud" style="font-size:11px;color:#38bdf8;font-weight:900;">📷 LIVE CAMERA</span>' +
      '  <div style="display:flex;gap:6px;">' +
      '    <button type="button" class="lw-btn-dark" id="lwa3-cb-rst" style="padding:3px 9px;font-size:10px;">RESET</button>' +
      '    <button type="button" class="lw-btn-green" id="lwa3-cb-ok" style="padding:3px 11px;font-size:10px;">SAVE</button>' +
      '  </div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:52px 1fr 42px;gap:6px;align-items:center;font-size:10px;font-weight:900;">' +
      '  <span style="color:#cbd5e1;">DIST</span><input id="lwa3-cb-d" type="range" min="135" max="420" value="' + Math.round(camCfg.dist * 100) + '" style="accent-color:#00e676;" /><span id="lwa3-cb-dv" style="color:#7dd3fc;text-align:right;">' + camCfg.dist.toFixed(2) + '</span>' +
      '  <span style="color:#cbd5e1;">HEIGHT</span><input id="lwa3-cb-h" type="range" min="135" max="220" value="' + Math.round(camCfg.height * 100) + '" style="accent-color:#00e676;" /><span id="lwa3-cb-hv" style="color:#7dd3fc;text-align:right;">' + camCfg.height.toFixed(2) + '</span>' +
      '  <span style="color:#cbd5e1;">SIDE</span><input id="lwa3-cb-s" type="range" min="25" max="100" value="' + Math.round(camCfg.shoulder * 100) + '" style="accent-color:#00e676;" /><span id="lwa3-cb-sv" style="color:#7dd3fc;text-align:right;">' + camCfg.shoulder.toFixed(2) + '</span>' +
      '</div>';
    rootEl.appendChild(bar);

    const dIn = document.getElementById('lwa3-cb-d'), hIn = document.getElementById('lwa3-cb-h'), sIn = document.getElementById('lwa3-cb-s');
    const dv = document.getElementById('lwa3-cb-dv'), hv = document.getElementById('lwa3-cb-hv'), sv = document.getElementById('lwa3-cb-sv');
    dIn.oninput = function () { camCfg.dist = Number(this.value) / 100; dv.textContent = camCfg.dist.toFixed(2); };
    hIn.oninput = function () { camCfg.height = Number(this.value) / 100; hv.textContent = camCfg.height.toFixed(2); };
    sIn.oninput = function () { camCfg.shoulder = Number(this.value) / 100; sv.textContent = camCfg.shoulder.toFixed(2); };

    document.getElementById('lwa3-cb-rst').onclick = function () {
      sfxUI('tip');
      camCfg = Object.assign({}, core().DEFAULT_CAM);
      dIn.value = String(Math.round(camCfg.dist * 100)); dv.textContent = camCfg.dist.toFixed(2);
      hIn.value = String(Math.round(camCfg.height * 100)); hv.textContent = camCfg.height.toFixed(2);
      sIn.value = String(Math.round(camCfg.shoulder * 100)); sv.textContent = camCfg.shoulder.toFixed(2);
    };
    document.getElementById('lwa3-cb-ok').onclick = function () {
      sfxUI('claim');
      saveCamConfig();
      closeLiveCamBar();
      showBanner('CAMERA SAVED', '#00e676', 900);
    };
  }

  function getHudLayout() {
    const def = {
      aim:       { x: 7.5,  y: 83, scale: 1 },
      reload:    { x: 18.5, y: 84, scale: 1 },
      fire:      { x: 92,   y: 82, scale: 1 },
      sprint:    { x: 12,   y: 44, scale: 1 },
      crouch:    { x: 79,   y: 87, scale: 1 },
      switchBtn: { x: 79,   y: 72, scale: 1 },
      joy:       { x: 11,   y: 62, scale: 1 }
    };
    try {
      const raw = JSON.parse(localStorage.getItem('lw_hud_layout_v1') || 'null');
      if (!raw || typeof raw !== 'object') return def;
      const out = {};
      Object.keys(def).forEach(function (k) { out[k] = Object.assign({}, def[k], raw[k] || {}); });
      return out;
    } catch (e) { return def; }
  }

  function hasActiveRoom() {
    return !!(window.LW && window.LW.lobby && typeof window.LW.lobby.getRoomInfo === 'function' && window.LW.lobby.getRoomInfo().code);
  }

  function exitToRoomOrHome() {
    if (hasActiveRoom() && typeof window.LW.lobby.returnToRoom === 'function') window.LW.lobby.returnToRoom();
    else if (window.LW && window.LW.lobby) window.LW.lobby.open('HOME');
  }

  function buildScorePayload(resultText) {
    const leftTeam = [], rightTeam = [];
    Object.values(units).forEach(function (u) {
      const entry = {
        name: u.name, kills: u.isMe ? matchKills : (u.kills || 0), damage: u.isMe ? matchDamage : (u.dmgDealt || 0),
        weapon: u.weapon || 'spark9', finish: u.finish || 'FACTORY', cardId: u.cardId || 'STANDARD', effectId: u.effectId || 'NONE', isMe: !!u.isMe
      };
      if (u.team === 'BRAVO') rightTeam.push(entry); else leftTeam.push(entry);
    });
    return {
      title: 'CLASH 3D (BO5) • ROUND ' + roundNum, mode: 'TEAM', resultText: resultText || 'LIVE SCORE',
      leftLabel: 'TEAM ALPHA', rightLabel: 'TEAM BRAVO', scoreLeft: alphaWins, scoreRight: bravoWins,
      leftTeam: leftTeam, rightTeam: rightTeam
    };
  }

  function openLiveScoreboard() {
    if (!window.LW.standings || typeof window.LW.standings.showMatchScoreboard !== 'function') return;
    sfxUI('tip');
    window.LW.standings.showMatchScoreboard(buildScorePayload('LIVE SCOREBOARD'), { isEnd: false });
  }

  async function spawnAllUnits() {
    const C = core();
    Object.keys(units).forEach(function (id) { C.disposeUnitModel(units[id], scene); });
    units = {};

    const st = window.LW.state;
    const peers = (window.LW.net && window.LW.net.peersInfo) ? Object.keys(window.LW.net.peersInfo) : [];
    const alphaList = [], bravoList = [];

    const meProfile = {
      id: myId, name: st.name || 'YOU', team: myTeam, weapon: activeWeaponId,
      finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY',
      cardId: st.equippedCard || 'STANDARD', effectId: st.equippedEffect || 'NONE', isMe: true, isBot: false
    };
    if (myTeam === 'ALPHA') alphaList.push(meProfile); else bravoList.push(meProfile);

    peers.forEach(function (pid) {
      const info = window.LW.net.peersInfo[pid] || {}, tm = info.team === 'BRAVO' ? 'BRAVO' : 'ALPHA';
      const entry = {
        id: pid, name: info.name || 'PLAYER', team: tm, weapon: info.weapon || 'kronos', finish: info.finish || 'FACTORY',
        cardId: info.card || 'STANDARD', effectId: info.effect || 'NONE', isMe: false, isBot: false
      };
      if (tm === 'ALPHA' && alphaList.length < 2) alphaList.push(entry);
      else if (bravoList.length < 2) bravoList.push(entry);
    });

    if (useAiBots) {
      let botIdx = 1;
      while (alphaList.length < 2) alphaList.push({ id: 'bot_a' + (botIdx++), name: 'ALLY_BOT', team: 'ALPHA', weapon: 'kronos', finish: 'FACTORY', cardId: 'FIELD_DAY', effectId: 'NONE', isMe: false, isBot: true });
      while (bravoList.length < 2) bravoList.push({ id: 'bot_b' + (botIdx++), name: bravoList.length === 0 ? 'SPARK_BOT' : 'SHADOW_BOT', team: 'BRAVO', weapon: botIdx % 2 === 0 ? 'kronos' : 'blitz5', finish: 'FACTORY', cardId: 'STATIC', effectId: 'SHOCKWAVE', isMe: false, isBot: true });
    }

    hasOpposingTeam = (alphaList.length > 0 && bravoList.length > 0);
    const loadPromises = [];
    alphaList.concat(bravoList).forEach(function (cfg, globalIdx) {
      const slot = cfg.team === 'ALPHA' ? alphaList.indexOf(cfg) : bravoList.indexOf(cfg);
      const sp = C.getSpawnPos(cfg.team, slot);
      const model = C.createSoldierModel(Object.assign({}, cfg, { palette: C.getPaletteForUnit(cfg.team, slot) }), loadPromises, scene, isActiveFn);
      model.root.position.set(sp.x, 0, sp.z); model.root.rotation.y = sp.yaw; scene.add(model.root);

      const unitObj = {
        id: cfg.id, name: cfg.name, team: cfg.team, weapon: cfg.weapon, finish: cfg.finish, cardId: cfg.cardId, effectId: cfg.effectId,
        isMe: cfg.isMe, isBot: cfg.isBot, isPistol: cfg.weapon === 'spark9' || cfg.weapon === 'magno8',
        slot: slot, x: sp.x, z: sp.z, yaw: sp.yaw, pitch: -0.04, targetX: sp.x, targetZ: sp.z, targetYaw: sp.yaw, targetPitch: -0.04,
        hp: 200, maxHp: 200, dmgDealt: 0, kills: 0, alive: true, crouch: false, moving: false, sprinting: false, firing: false,
        walkPhase: Math.random() * 6, flashTimer: 0, recoilKick: 0, aimPointWorld: null,
        botCD: 1.1 + Math.random() * 0.9, botStrafe: (globalIdx % 2 === 0 ? 1 : -1), botDirTimer: 1.6 + Math.random() * 1.5, model: model
      };
      units[cfg.id] = unitObj;
      loadPromises.push(C.attachWeaponRigToUnit(unitObj, cfg.weapon, cfg.isMe, isActiveFn));
    });

    await Promise.race([Promise.allSettled(loadPromises), new Promise(function (res) { setTimeout(res, 2800); })]);
    const me = units[myId];
    if (me) { yaw = me.yaw; pitch = -0.04; recoilPitch = 0; }
  }

  function resetRound() {
    const C = core();
    clearTimeout(roundResetTimer); roundResetTimer = null;
    clearTimeout(reloadTimer); reloadTimer = null;
    roundEnding = false; roundTime = ROUND_SECONDS; isReloading = false; curAmmo = maxAmmo;
    isCrouching = false; isSprinting = false; isHoldingFire = false; syncSprintBtnUI();
    if (window.LW.net && typeof window.LW.net.keepVoiceAlive === 'function') window.LW.net.keepVoiceAlive();

    const aList = Object.values(units).filter(function (u) { return u.team === 'ALPHA'; });
    const bList = Object.values(units).filter(function (u) { return u.team === 'BRAVO'; });

    Object.values(units).forEach(function (u) {
      const sp = C.getSpawnPos(u.team, Math.max(0, u.team === 'ALPHA' ? aList.indexOf(u) : bList.indexOf(u)));
      u.x = sp.x; u.z = sp.z; u.yaw = sp.yaw; u.pitch = -0.04;
      u.targetX = sp.x; u.targetZ = sp.z; u.targetYaw = sp.yaw; u.targetPitch = -0.04;
      u.hp = u.maxHp; u.alive = true; u.crouch = false; u.moving = false; u.sprinting = false; u.firing = false;
      u.recoilKick = 0; u.aimPointWorld = null;
      u.model.root.visible = true; u.model.gunMount.visible = true;
      u.model.emoteUntil = 0; u.model.procEmote = null;
      u.model.bodyGrp.rotation.x = 0; u.model.bodyGrp.position.y = 0;
      u.model.hitbox.scale.y = 1; u.model.hitbox.position.y = 0.98;
      u.model.root.position.set(u.x, 0, u.z); u.model.root.rotation.y = u.yaw;
      if (u.model.labelSprite) C.updateNameSpriteHP(u.model.labelSprite, 1);
    });

    const me = units[myId]; if (me) { yaw = me.yaw; pitch = -0.04; recoilPitch = 0; }
    showBanner('ROUND ' + roundNum + ' • FIGHT!', '#00e676', 1400);
    updateHUD();
  }

  function spawnTracerBolt(startPos, endPos, colorHex) {
    if (window.LW && window.LW.state && window.LW.state.hideFlashes) return;
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(endPos, startPos), len = dir.length();
    if (len < 0.15) return;
    const segLen = Math.min(len, 18.0);
    const geo = new THREE.CylinderGeometry(0.02, 0.02, segLen, 6); geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 }));
    mesh.position.copy(startPos).addScaledVector(dir.normalize(), Math.min(segLen * 0.5, len * 0.5));
    mesh.lookAt(endPos); scene.add(mesh); tracerBolts.push({ mesh: mesh, life: 0.11, maxLife: 0.11 });
  }

  function spawnImpactSpark(pos, colorHex) {
    const THREE = window.THREE;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 }));
    m.position.copy(pos); scene.add(m); impactSparks.push({ mesh: m, life: 0.15, maxLife: 0.15 });
  }

  function spawnDamageNumber(worldPos, dmg, isHeadshot) {
    if (!rootEl || !camera || !worldPos) return;
    const proj = worldPos.clone().project(camera); if (proj.z >= 1.0) return;
    const el = document.createElement('div');
    el.className = 'lwa3-dmg-num ' + (isHeadshot ? 'head' : 'body');
    el.textContent = (isHeadshot ? '⚡-' : '-') + dmg;
    el.style.left = (((proj.x * 0.5 + 0.5) * (rootEl.clientWidth || window.innerWidth))).toFixed(1) + 'px';
    el.style.top = (((-proj.y * 0.5 + 0.5) * (rootEl.clientHeight || window.innerHeight)) - 18).toFixed(1) + 'px';
    rootEl.appendChild(el); damagePopups.push({ el: el, life: 0.72, driftX: (Math.random() - 0.5) * 18 });
  }

  function getGunMuzzleWorldPos(unit) {
    const v = new window.THREE.Vector3();
    if (unit && unit.model && unit.model.weaponRig && unit.model.weaponRig.muzzleAnchor) { unit.model.weaponRig.muzzleAnchor.getWorldPosition(v); return v; }
    if (unit && unit.model && unit.model.gunMount) { unit.model.gunMount.getWorldPosition(v); return v; }
    return new window.THREE.Vector3(unit.x, 1.3, unit.z);
  }

  function getTracerColorHex(weaponId) {
    if (window.LW && window.LW.getGunTracer && window.LW.weapons) {
      const tr = window.LW.weapons.findTracer(window.LW.getGunTracer(weaponId));
      if (tr && tr.color) return parseInt(tr.color.replace('#', ''), 16);
    }
    return 0xfde047;
  }

  function checkLineOfSight(aPos, bPos) {
    const THREE = window.THREE, dir = new THREE.Vector3().subVectors(bPos, aPos), dist = dir.length();
    if (dist < 0.1) return true;
    return new THREE.Raycaster(aPos, dir.normalize(), 0.2, dist - 0.35).intersectObjects(coverMeshes, false).length === 0;
  }

  function triggerRoundEnd(winner, remoteTriggered) {
    if (roundEnding || !active) return;
    roundEnding = true; stopHoldingFire();
    if (!remoteTriggered) {
      if (winner === 'ALPHA') alphaWins++; else bravoWins++;
      if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_round_end', winner: winner, alphaWins: alphaWins, bravoWins: bravoWins, roundNum: roundNum });
    }
    const iWonRound = winner === myTeam;
    if (iWonRound) matchCoins += 25;
    sfxUI(iWonRound ? 'claim' : 'locked');
    showBanner((iWonRound ? 'ROUND ' + roundNum + ' WON!' : 'ROUND ' + roundNum + ' LOST!') + ' (' + alphaWins + ' - ' + bravoWins + ')', iWonRound ? '#00e676' : '#f87171', 1900);
    updateHUD();
    clearTimeout(roundResetTimer);
    roundResetTimer = setTimeout(function () {
      roundResetTimer = null; if (!active) return;
      if (alphaWins >= WIN_ROUNDS || bravoWins >= WIN_ROUNDS) finishMatch(alphaWins >= WIN_ROUNDS ? myTeam === 'ALPHA' : myTeam === 'BRAVO');
      else { roundNum++; resetRound(); }
    }, 2000);
  }

  function checkRoundEnd() {
    if (roundEnding || !hasOpposingTeam) return;
    const alphaAlive = Object.values(units).some(function (u) { return u.team === 'ALPHA' && u.alive; });
    const bravoAlive = Object.values(units).some(function (u) { return u.team === 'BRAVO' && u.alive; });
    if (alphaAlive && bravoAlive) return;
    triggerRoundEnd(alphaAlive ? 'ALPHA' : 'BRAVO', false);
  }

  function applyDamage(targetId, dmg, attackerUnit, isHeadshot) {
    const target = units[targetId]; if (!target || !target.alive || roundEnding) return;
    const actualDmg = Math.min(target.hp, dmg);
    target.hp = Math.max(0, target.hp - dmg);
    if (target.model.labelSprite) core().updateNameSpriteHP(target.model.labelSprite, target.hp / target.maxHp);
    if (attackerUnit) { attackerUnit.dmgDealt = (attackerUnit.dmgDealt || 0) + actualDmg; if (attackerUnit.isMe) matchDamage += actualDmg; }
    if (target.isMe) {
      const fx = document.getElementById('lwa3-dmg-fx');
      if (fx && !(window.LW.state && window.LW.state.hideFlashes)) { fx.style.opacity = '0.7'; setTimeout(function () { if (fx) fx.style.opacity = '0'; }, 130); }
    }
    if (target.hp <= 0) {
      target.alive = false; target.model.bodyGrp.rotation.x = Math.PI / 2; target.model.bodyGrp.position.y = 0.22;
      if (target.model.labelSprite) core().updateNameSpriteHP(target.model.labelSprite, 0);
      if (target.isMe && window.LW.net) window.LW.net.broadcast({ type: 'a3d_dead', id: myId });
      if (attackerUnit) {
        attackerUnit.kills = (attackerUnit.kills || 0) + 1;
        if (attackerUnit.isMe) { matchKills++; matchCoins += 20; if (window.LW.sfx) window.LW.sfx.playHit(true); showBanner((isHeadshot ? 'HEADSHOT! ' : '') + 'ELIMINATED ' + target.name + '!', '#00e676', 950); }
      }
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
    // इमोट या स्प्रिंट में फायर नहीं; स्प्रिंट होने पर पहले अपने-आप स्प्रिंट बंद कर फायरिंग पोज़ में आए!
    if (me.model && me.model.emoteUntil && performance.now() < me.model.emoteUntil) return;
    if (isSprinting) { isSprinting = false; me.sprinting = false; syncSprintBtnUI(); return; }
    if (curAmmo <= 0) { startReload(); return; }

    curAmmo--; reticleSpread = Math.min(10, reticleSpread + 4.5); updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);
    recoilPitch = Math.min(0.08, recoilPitch + wStats.climb * 0.02);
    me.recoilKick = 0.28; me.flashTimer = 0.06;

    const THREE = window.THREE, rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(RETICLE_NDC_X, RETICLE_NDC_Y), camera);
    const enemyHitboxes = []; Object.values(units).forEach(function (u) { if (u.alive && u.team !== myTeam) enemyHitboxes.push(u.model.hitbox); });
    const wallHits = rc.intersectObjects(coverMeshes, false), enemyHits = rc.intersectObjects(enemyHitboxes, false);
    let maxWallDist = 999, endPoint = rc.ray.origin.clone().addScaledVector(rc.ray.direction, 80);
    if (wallHits.length > 0 && wallHits[0].distance > 0.35) { maxWallDist = wallHits[0].distance; endPoint = wallHits[0].point.clone(); }
    let hitEnemy = null;
    if (enemyHits.length > 0 && enemyHits[0].distance < maxWallDist && enemyHits[0].distance > 0.45) { hitEnemy = enemyHits[0]; endPoint = hitEnemy.point.clone(); }

    me.aimPointWorld = endPoint.clone();
    me.model.gunMount.visible = true;
    me.model.gunMount.lookAt(endPoint);
    me.model.root.updateMatrixWorld(true);

    const muzzlePos = getGunMuzzleWorldPos(me);
    const muzzleDir = new THREE.Vector3().subVectors(endPoint, muzzlePos), muzzleDist = muzzleDir.length();
    if (muzzleDist > 0.22) {
      const mWall = new THREE.Raycaster(muzzlePos, muzzleDir.normalize(), 0.06, muzzleDist - 0.08).intersectObjects(coverMeshes, false);
      if (mWall.length > 0 && mWall[0].distance < muzzleDist - 0.14) { endPoint = mWall[0].point.clone(); hitEnemy = null; }
    }
    if (me.model.muzzleFlash && !wStats.suppressed && !(window.LW.state && window.LW.state.hideFlashes)) {
      me.model.muzzleFlash.position.copy(me.model.gunMount.worldToLocal(muzzlePos.clone()));
      me.model.muzzleFlash.visible = true;
    }
    const trHex = getTracerColorHex(activeWeaponId);
    spawnTracerBolt(muzzlePos, endPoint, trHex);
    if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_shot', sx: muzzlePos.x, sy: muzzlePos.y, sz: muzzlePos.z, ex: endPoint.x, ey: endPoint.y, ez: endPoint.z, color: trHex, weapon: activeWeaponId });

    if (hitEnemy) {
      const uid = hitEnemy.object.userData.unitId, targetUnit = units[uid];
      const localHitY = targetUnit ? hitEnemy.point.y - targetUnit.model.root.position.y : hitEnemy.point.y;
      const isHead = localHitY >= (targetUnit && targetUnit.crouch ? 1.02 : 1.48);
      const dmg = Math.round(wStats.dmg * (isHead ? 1.5 : 1.0));
      spawnImpactSpark(hitEnemy.point, isHead ? 0xfacc15 : 0xef4444);
      spawnDamageNumber(hitEnemy.point, dmg, isHead);
      flashCrosshairHit(isHead);
      if (isHead) showBanner('HEADSHOT! ⚡', '#facc15', 750);
      if (window.LW.sfx && targetUnit && targetUnit.hp - dmg > 0) window.LW.sfx.playHit(false);
      applyDamage(uid, dmg, me, isHead);
      if (window.LW.net && targetUnit && !targetUnit.isBot) window.LW.net.broadcast({ type: 'a3d_hit', target: uid, dmg: dmg, shooter: myId, head: isHead });
    } else if (wallHits.length > 0 && endPoint.distanceTo(wallHits[0].point) < 0.6) spawnImpactSpark(endPoint, 0xe2e8f0);

    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire) return;
    // स्प्रिंट में फायर दबाते ही पहले स्प्रिंट बंद कर फायरिंग पोज़िशन में लाएँ
    if (isSprinting) { isSprinting = false; syncSprintBtnUI(); if (units[myId]) units[myId].sprinting = false; }
    if (units[myId] && units[myId].model && units[myId].model.emoteUntil && performance.now() < units[myId].model.emoteUntil) return;
    isHoldingFire = true;
    const btn = document.getElementById('lwa3-fire'); if (btn) btn.classList.add('holding');
    firePlayerShot();
    if (wStats && wStats.autoFire) {
      const delay = Math.max(85, Math.round(60000 / wStats.rpm));
      clearInterval(fireInterval);
      fireInterval = setInterval(function () { if (isHoldingFire && !paused && !isReloading && !isSprinting) firePlayerShot(); }, delay);
    }
  }

  function stopHoldingFire() {
    isHoldingFire = false; clearInterval(fireInterval); fireInterval = null;
    const btn = document.getElementById('lwa3-fire'); if (btn) btn.classList.remove('holding');
  }

  function startReload() {
    if (isReloading || curAmmo === maxAmmo || !active) return;
    isReloading = true; stopHoldingFire();
    const rBtn = document.getElementById('lwa3-reload'); if (rBtn) rBtn.classList.add('spinning');
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start');
    updateHUD(); clearTimeout(reloadTimer);
    reloadTimer = setTimeout(function () {
      reloadTimer = null; if (!active || !isReloading) return;
      curAmmo = maxAmmo; isReloading = false;
      const rb = document.getElementById('lwa3-reload'); if (rb) rb.classList.remove('spinning');
      if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done'); updateHUD();
    }, (wStats ? wStats.reload : 1.7) * 1000);
  }

  function switchActiveGun() {
    const st = window.LW.state;
    const nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId) return;
    clearTimeout(reloadTimer); reloadTimer = null; stopHoldingFire(); isReloading = false;
    const rb = document.getElementById('lwa3-reload'); if (rb) rb.classList.remove('spinning');
    activeWeaponId = nextId; wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag; maxAmmo = wStats.mag;
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    if (units[myId]) {
      units[myId].weapon = activeWeaponId;
      units[myId].finish = window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY';
      core().attachWeaponRigToUnit(units[myId], activeWeaponId, true, isActiveFn);
    }
    if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_weapon', id: myId, weapon: activeWeaponId });
    updateHUD();
  }

  function syncSprintBtnUI() { const btn = document.getElementById('lwa3-sprint'); if (btn) btn.classList.toggle('active', isSprinting); }

  function applySoftAimAssist(dt) {
    const me = units[myId]; if (!isHoldingFire || paused || roundEnding || !me || !me.alive || !window.THREE) return;
    const THREE = window.THREE, eyeMe = new THREE.Vector3(me.x, me.crouch ? 1.25 : 1.6, me.z);
    let bestDelta = 0.22, chosenDelta = 0;
    Object.values(units).forEach(function (u) {
      if (!u.alive || u.team === myTeam) return;
      const dist = Math.hypot(u.x - me.x, u.z - me.z); if (dist > 30 || dist < 1.2) return;
      let dYaw = Math.atan2(-(u.x - me.x), -(u.z - me.z)) - yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2; while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      if (Math.abs(dYaw) < bestDelta && checkLineOfSight(eyeMe, new THREE.Vector3(u.x, 1.3, u.z))) { bestDelta = Math.abs(dYaw); chosenDelta = dYaw; }
    });
    if (chosenDelta !== 0) yaw += chosenDelta * Math.min(1, dt * 4.2);
  }

  function updateBots(dt) {
    if (!useAiBots || (!isHost && window.LW.net && Object.keys(window.LW.net.peersInfo || {}).length > 0)) return;
    const THREE = window.THREE, C = core(), allUnits = Object.values(units);
    allUnits.forEach(function (bot) {
      if (!bot.isBot || !bot.alive || roundEnding) return;
      let nearest = null, bestDist = 999;
      allUnits.forEach(function (u) { if (!u.alive || u.team === bot.team) return; const d = Math.hypot(u.x - bot.x, u.z - bot.z); if (d < bestDist) { bestDist = d; nearest = u; } });
      if (!nearest) return;
      const targetYaw = Math.atan2(-(nearest.x - bot.x), -(nearest.z - bot.z));
      bot.yaw = targetYaw; bot.pitch = -0.02;
      const eyeA = new THREE.Vector3(bot.x, 1.35, bot.z), eyeB = new THREE.Vector3(nearest.x, 1.25, nearest.z);
      const canSee = checkLineOfSight(eyeA, eyeB);
      bot.botDirTimer -= dt; if (bot.botDirTimer <= 0) { bot.botDirTimer = 1.3 + Math.random() * 1.5; bot.botStrafe = Math.random() < 0.5 ? -1 : 1; }
      const fwdX = -Math.sin(targetYaw), fwdZ = -Math.cos(targetYaw), rgtX = Math.cos(targetYaw), rgtZ = -Math.sin(targetYaw);
      let mvX = rgtX * bot.botStrafe * 0.68, mvZ = rgtZ * bot.botStrafe * 0.68;
      if (bestDist > 12 || !canSee) { mvX += fwdX * 0.85; mvZ += fwdZ * 0.85; } else if (bestDist < 5.5) { mvX -= fwdX * 0.45; mvZ -= fwdZ * 0.45; }
      const len = Math.hypot(mvX, mvZ) || 1;
      const res = C.resolveCollisions(bot.x + (mvX / len) * BOT_SPEED * dt, bot.z + (mvZ / len) * BOT_SPEED * dt, C.PLAYER_RADIUS);
      bot.moving = Math.hypot(res.x - bot.x, res.z - bot.z) > 0.008; bot.sprinting = false; bot.x = res.x; bot.z = res.z; bot.aimPointWorld = eyeB.clone();
      if (canSee) {
        bot.botCD -= dt;
        if (bot.botCD <= 0) {
          bot.botCD = 1.0 + Math.random() * 0.85; bot.flashTimer = 0.06; bot.recoilKick = 0.22; bot.firing = true;
          const mPos = getGunMuzzleWorldPos(bot);
          if (bot.model.muzzleFlash && !(window.LW.state && window.LW.state.hideFlashes)) { bot.model.muzzleFlash.position.copy(bot.model.gunMount.worldToLocal(mPos.clone())); bot.model.muzzleFlash.visible = true; }
          spawnTracerBolt(mPos, new THREE.Vector3(nearest.x + (Math.random() - 0.5) * 0.8, 1.2 + (Math.random() - 0.5) * 0.4, nearest.z + (Math.random() - 0.5) * 0.8), bot.team === 'BRAVO' ? 0xfb7185 : 0x38bdf8);
          if (Math.random() < 0.50) applyDamage(nearest.id, 14, bot, false);
          if (window.LW.sfx && bestDist < 22) window.LW.sfx.playShot(bot.weapon || 'kronos', false);
        }
      } else bot.firing = false;
    });
  }

  function getAnimAction(model, state) {
    if (state === 'sprint' && model.sprintAction) return model.sprintAction;
    if (state === 'walk' && model.walkAction) return model.walkAction;
    if (state === 'idle' && model.idleAction) return model.idleAction;
    return model.walkAction || model.idleAction || null;
  }

  function updateUnitVisuals(dt, ts) {
    ensureScratch();
    const THREE = window.THREE, C = core();

    Object.values(units).forEach(function (u) {
      if (!u.model) return;
      if (!u.isMe && !u.isBot) {
        const lerpF = Math.min(1, dt * 12);
        u.x += (u.targetX - u.x) * lerpF; u.z += (u.targetZ - u.z) * lerpF;
        let dY = u.targetYaw - u.yaw; while (dY > Math.PI) dY -= Math.PI * 2; while (dY < -Math.PI) dY += Math.PI * 2;
        u.yaw += dY * lerpF; u.pitch += ((u.targetPitch || -0.04) - u.pitch) * lerpF;
      }

      u.model.root.position.set(u.x, 0, u.z);
      u.model.root.rotation.y = u.yaw;
      if (u.flashTimer > 0) { u.flashTimer -= dt; if (u.flashTimer <= 0 && u.model.muzzleFlash) u.model.muzzleFlash.visible = false; }
      u.recoilKick = Math.max(0, (u.recoilKick || 0) - dt * 1.6);

      if (!u.alive) return;

      const unitSprint = !!(u.moving && (u.isMe ? isSprinting : u.sprinting));
      const unitCombat = !!(u.isMe ? (isHoldingFire || isADS || u.recoilKick > 0.04) : (u.firing || u.recoilKick > 0.04));
      if (u.moving) u.walkPhase += dt * (unitSprint ? 12.0 : 9.2);

      const playingEmote = !!(u.model.emoteUntil && performance.now() < u.model.emoteUntil);

      // 1) EMOTE STATE: हाथ से गन पूरी तरह गायब!
      if (playingEmote) {
        if (u.model.gunMount) u.model.gunMount.visible = false;
        if (u.model.procEmote && u.model.rig && C.applyProceduralUnitEmote) {
          C.applyProceduralUnitEmote(u.model.procEmote.kind, (performance.now() - u.model.procEmote.startMs) * 0.001, u.model.rig, u.model.root, u.model.bodyGrp);
        } else if (u.model.mixer) u.model.mixer.update(dt);
        return;
      }

      // इमोट खत्म होते ही गन वापस दिखाएँ!
      if (u.model.gunMount && !u.model.gunMount.visible) u.model.gunMount.visible = true;

      const strideBob = u.moving ? Math.abs(Math.sin(u.walkPhase)) * 0.036 : 0;
      const targetY = (u.crouch ? -0.34 : 0) + strideBob;
      u.model.bodyGrp.position.y += (targetY - u.model.bodyGrp.position.y) * Math.min(1, dt * 14);
      u.model.bodyGrp.rotation.x = u.recoilKick * 0.14;
      u.model.hitbox.scale.y = u.crouch ? 0.72 : 1; u.model.hitbox.position.y = u.crouch ? 0.7 : 0.98;
      const unitPitch = u.isMe ? pitch : (u.pitch || -0.04);

      if (!u.model.hasModelLoaded) {
        if (u.moving) { const sw = Math.sin(u.walkPhase) * 0.52; u.model.lLeg.rotation.x = sw; u.model.rLeg.rotation.x = -sw; }
        else { u.model.lLeg.rotation.x *= 0.82; u.model.rLeg.rotation.x *= 0.82; }
      }

      // 2) STANDING CALM (रूम स्टार्ट / जॉयस्टिक व फायर नहीं): गन कमर से नीचे, ZERO T-Pose!
      if (!u.moving && !unitCombat) {
        if (u.model.rig && C.applyLowReadyPose) {
          C.applyLowReadyPose(u.model.rig, u.model.root, u.model.bodyGrp, u.crouch, ts || 0, u.isPistol);
        }
      }
      // 3) SPRINTING (हरा बटन ON): दौड़ते हुए गन कमर से नीचे दोनों हाथों में सही पकड़ी रहे
      else if (unitSprint && !unitCombat) {
        if (u.model.mixer && (u.model.sprintAction || u.model.walkAction)) {
          const mvAct = u.model.sprintAction || u.model.walkAction;
          mvAct.setEffectiveWeight(1); mvAct.setEffectiveTimeScale(1.16);
          u.model.mixer.update(dt);
          if (u.model.rig && C.applyLowReadyArmsToRig) C.applyLowReadyArmsToRig(u.model.rig, u.model.root, u.model.bodyGrp, ts || 0, u.isPistol);
        } else if (u.model.rig && C.applyLowReadyPose) {
          C.applyLowReadyPose(u.model.rig, u.model.root, u.model.bodyGrp, u.crouch, ts || 0, u.isPistol);
        }
      }
      // 4) WALKING / FIRING / ADS: आपका लाइव परफेक्ट पोज़ (कोई छेड़छाड़ नहीं!)
      else if (u.model.mixer && (u.model.walkAction || u.model.idleAction)) {
        const wantState = u.moving ? (u.model.walkAction ? 'walk' : 'idle') : 'idle';
        if (u.model.walkAction && u.model.idleAction) {
          if (wantState !== u.model.curAnimState) {
            const prevAct = getAnimAction(u.model, u.model.curAnimState);
            const nextAct = getAnimAction(u.model, wantState);
            u.model.curAnimState = wantState;
            if (nextAct && nextAct !== prevAct) { nextAct.reset().setEffectiveWeight(1).play(); if (prevAct) prevAct.crossFadeTo(nextAct, 0.16, false); }
          }
          u.model.mixer.update(dt);
        } else if (u.moving && u.model.walkAction) {
          u.model.walkAction.setEffectiveWeight(1); u.model.walkAction.setEffectiveTimeScale(0.92);
          u.model.mixer.update(dt);
        } else if (u.model.rig) {
          C.applyWorldSpaceCombatPose(u.model.rig, u.model.root, u.model.bodyGrp, 0, false, u.crouch, u.recoilKick, ts || 0, u.isPistol, unitPitch);
        }
        if (u.model.rig) {
          C.applyAimPitchToUpperBody(u.model.rig, u.model.root, u.model.bodyGrp, unitPitch);
          if (u.isPistol) C.nudgeLeftHandTowardPistol(u.model.rig);
        }
      } else if (u.model.rig) {
        C.applyWorldSpaceCombatPose(u.model.rig, u.model.root, u.model.bodyGrp, u.walkPhase, u.moving, u.crouch, u.recoilKick, ts || 0, u.isPistol, unitPitch);
      }

      // Gun Mount पोज़िशन और दिशा
      u.model.root.updateMatrixWorld(true);
      if (u.model.rig && u.model.rig.rHand) {
        u.model.rig.rHand.getWorldPosition(_v1);
        if (!u.isPistol && u.model.rig.lHand) { u.model.rig.lHand.getWorldPosition(_v2); _v1.lerp(_v2, 0.34); }
        u.model.bodyGrp.worldToLocal(_v1);
        _v1.z -= (u.isPistol ? 0.05 : 0.04); _v1.y += 0.015;
        u.model.gunMount.position.copy(_v1);
      } else u.model.gunMount.position.set(0.18, (!u.moving && !unitCombat) || (unitSprint && !unitCombat) ? 1.04 : 1.24, -0.32);

      const isLowReady = (!u.moving && !unitCombat) || (unitSprint && !unitCombat);
      if (isLowReady) {
        const fwdX = -Math.sin(u.yaw), fwdZ = -Math.cos(u.yaw);
        _v2.set(u.x + fwdX * 6, 0.72, u.z + fwdZ * 6);
        u.model.gunMount.lookAt(_v2);
      } else if (u.isMe && camera) {
        const rcAim = new THREE.Raycaster();
        rcAim.setFromCamera(new THREE.Vector2(RETICLE_NDC_X, RETICLE_NDC_Y), camera);
        u.model.gunMount.lookAt(rcAim.ray.origin.clone().addScaledVector(rcAim.ray.direction, 32));
      } else if (u.aimPointWorld) u.model.gunMount.lookAt(u.aimPointWorld);
      else {
        const pCos = Math.cos(unitPitch), fwdX = -Math.sin(u.yaw) * pCos, fwdZ = -Math.cos(u.yaw) * pCos;
        _v2.set(u.x + fwdX * 20, 1.35 + Math.sin(unitPitch) * 20, u.z + fwdZ * 20);
        u.model.gunMount.lookAt(_v2);
      }

      if (u.model.weaponRig && u.model.weaponRig.group) u.model.weaponRig.group.position.z = -u.recoilKick * 0.24;
    });
  }

  function updateTPPCamera(dt) {
    const me = units[myId]; if (!me || !camera) return;
    const THREE = window.THREE;
    recoilPitch += (0 - recoilPitch) * Math.min(1, dt * 12);
    const effPitch = Math.max(-0.82, Math.min(0.86, pitch + recoilPitch));
    camera.fov += ((isADS ? 40 : 60) - camera.fov) * Math.min(1, dt * 14);
    camera.updateProjectionMatrix();

    const dist = isADS ? Math.max(1.1, camCfg.dist * 0.68) : camCfg.dist;
    const shoulder = isADS ? camCfg.shoulder * 0.88 : camCfg.shoulder;
    const headY = me.crouch ? camCfg.height - 0.34 : camCfg.height;
    const pCos = Math.cos(effPitch);
    const aimDir = new THREE.Vector3(-Math.sin(yaw) * pCos, Math.sin(effPitch), -Math.cos(yaw) * pCos).normalize();
    const pivot = new THREE.Vector3(me.x + Math.cos(yaw) * shoulder, headY, me.z - Math.sin(yaw) * shoulder);
    const backDir = aimDir.clone().negate();
    const hits = new THREE.Raycaster(pivot, backDir, 0.2, dist).intersectObjects(coverMeshes, false);
    const finalDist = hits.length > 0 ? Math.max(0.75, hits[0].distance - 0.26) : dist;
    camera.position.copy(pivot).addScaledVector(backDir, finalDist);
    if (camera.position.y < 0.36) camera.position.y = 0.36;
    camera.lookAt(pivot.clone().addScaledVector(aimDir, 40));
  }

  function updateFX(dt) {
    for (let i = tracerBolts.length - 1; i >= 0; i--) { const b = tracerBolts[i]; b.life -= dt; if (b.life <= 0) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); tracerBolts.splice(i, 1); } else b.mesh.material.opacity = b.life / b.maxLife; }
    for (let i = impactSparks.length - 1; i >= 0; i--) { const s = impactSparks[i]; s.life -= dt; if (s.life <= 0) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); impactSparks.splice(i, 1); } else { const sc = 1 + (1 - s.life / s.maxLife) * 1.3; s.mesh.scale.set(sc, sc, sc); s.mesh.material.opacity = s.life / s.maxLife; } }
    for (let i = damagePopups.length - 1; i >= 0; i--) { const dp = damagePopups[i]; dp.life -= dt; if (dp.life <= 0) { if (dp.el && dp.el.parentNode) dp.el.remove(); damagePopups.splice(i, 1); } else { const p = 1 - dp.life / 0.72; dp.el.style.transform = 'translate(-50%,-50%) translate(' + (dp.driftX * p).toFixed(1) + 'px,' + (-p * 36).toFixed(1) + 'px)'; dp.el.style.opacity = String(Math.min(1, dp.life * 2.2)); } }
  }

  function updateCrosshairOnly(dt) {
    ensureScratch();
    const ch = document.getElementById('lwa3-ch'); if (!ch) return;
    reticleSpread = Math.max(0, reticleSpread - dt * 28);
    const me = units[myId];
    ch.style.setProperty('--ch-gap', Math.max(3, Math.round(6 + reticleSpread + ((me && me.moving) ? (isSprinting ? 5 : 2.5) : 0) + (isADS ? -4 : 0))) + 'px');
    ch.style.left = RETICLE_LEFT_PCT + '%'; ch.style.top = RETICLE_TOP_PCT + '%';
    if (!camera || !window.THREE || !me || !me.alive) { ch.classList.remove('locked'); return; }
    aimRaycaster.setFromCamera(new window.THREE.Vector2(RETICLE_NDC_X, RETICLE_NDC_Y), camera);
    const enemyBoxes = []; Object.values(units).forEach(function (u) { if (u.alive && u.team !== myTeam) enemyBoxes.push(u.model.hitbox); });
    const eHits = aimRaycaster.intersectObjects(enemyBoxes, false), wHits = aimRaycaster.intersectObjects(coverMeshes, false);
    ch.classList.toggle('locked', eHits.length > 0 && eHits[0].distance < (wHits.length > 0 ? wHits[0].distance : 999) && eHits[0].distance > 0.45);
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts;
    const C = core();
    if (!paused) {
      const me = units[myId];
      if (me && me.alive && !roundEnding) {
        const mag = Math.hypot(joyX, joyY), fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw), rgtX = Math.cos(yaw), rgtZ = -Math.sin(yaw);
        if (mag > 0.08) {
          const spd = me.crouch ? CROUCH_SPEED : (isSprinting && joyY < -0.5 ? SPRINT_SPEED : PLAYER_SPEED);
          const res = C.resolveCollisions(me.x + (rgtX * joyX + fwdX * (-joyY)) * spd * dt, me.z + (rgtZ * joyX + fwdZ * (-joyY)) * spd * dt, C.PLAYER_RADIUS);
          me.x = res.x; me.z = res.z; me.moving = true; me.sprinting = !!(isSprinting && joyY < -0.5 && !me.crouch);
        } else if (isSprinting && !isCrouching && !isADS) {
          const res = C.resolveCollisions(me.x + fwdX * SPRINT_SPEED * dt, me.z + fwdZ * SPRINT_SPEED * dt, C.PLAYER_RADIUS);
          me.moving = Math.hypot(res.x - me.x, res.z - me.z) > 0.005; me.sprinting = me.moving; me.x = res.x; me.z = res.z;
        } else { me.moving = false; me.sprinting = false; }
        applySoftAimAssist(dt); me.yaw = yaw; me.pitch = pitch; me.crouch = isCrouching; me.firing = isHoldingFire;
      }
      if (ts - lastSyncTs > 85 && window.LW.net && me) {
        lastSyncTs = ts;
        window.LW.net.broadcast({ type: 'a3d_pos', id: myId, x: me.x, z: me.z, yaw: me.yaw, pitch: me.pitch, crouch: me.crouch, moving: me.moving, sprinting: me.sprinting, firing: isHoldingFire, hp: me.hp, alive: me.alive, dmgDealt: me.dmgDealt || 0, kills: me.kills || 0 });
      }
      updateBots(dt); updateUnitVisuals(dt, ts); updateTPPCamera(dt); updateCrosshairOnly(dt); updateFX(dt);
      renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(gameLoop);
  }

  function showBanner(msg, color, ms) {
    const el = document.getElementById('lwa3-banner'); if (!el) return;
    el.textContent = msg; el.style.color = color || '#ffffff'; el.style.borderColor = color || '#38bdf8'; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, ms || 1200);
  }

  function updateHUD() {
    const me = units[myId], hpNum = document.getElementById('lwa3-hp-num'), hpFill = document.getElementById('lwa3-hp-fill');
    if (me && hpNum && hpFill) { hpNum.textContent = String(Math.round(me.hp)); const pct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100)); hpFill.style.height = pct + '%'; hpFill.style.background = pct < 30 ? '#ef4444' : '#ffffff'; }
    const sa = document.getElementById('lwa3-score-a'), sb = document.getElementById('lwa3-score-b'), rnd = document.getElementById('lwa3-round');
    if (sa) sa.textContent = String(alphaWins); if (sb) sb.textContent = String(bravoWins); if (rnd) rnd.textContent = 'R' + roundNum;
    const ac = document.getElementById('lwa3-ammo-cur'), am = document.getElementById('lwa3-ammo-max'), wn = document.getElementById('lwa3-wname');
    if (ac) ac.textContent = isReloading ? '..' : String(curAmmo); if (am) am.textContent = String(maxAmmo); if (wn && wStats) wn.textContent = wStats.name;
  }

  const SVG_ICONS = {
    aim: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    reload: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
    fire: '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M12 2L14.5 9.5H20L15.5 13.5L17.5 21L12 16.5L6.5 21L8.5 13.5L4 9.5H9.5L12 2Z" opacity="0.25"/><path d="M8 20v-7l2-5V3h4v5l2 5v7H8zm2-9h4v7h-4v-7z"/></svg>',
    sprint: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="4.5" r="2"/><path d="M10 9l3-1 3 3-3 3 3 6"/><path d="M10 9l-3 3"/><path d="M11 14l-4 5"/><path d="M4 10h3M3 14h3"/></svg>',
    crouch: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5.5" r="2"/><path d="M9 10h6l2 4-4 2v4"/><path d="M9 10l-2 5 4 2"/></svg>',
    switchGun: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l4 4-4 4"/><path d="M20 7H8"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h12"/></svg>'
  };

  function injectCSS() {
    if (document.getElementById('lw-arena3d-css')) return;
    const s = document.createElement('style'); s.id = 'lw-arena3d-css';
    s.textContent = [
      '#lw-arena3d-root { position:absolute; inset:0; z-index:28; overflow:hidden; background:#9bc4ec; touch-action:none; }',
      '#lwa3-hud, #lwa3-hud button { touch-action:none; }',
      '.lwa3-ch { --ch-gap:6px; position:absolute; top:' + RETICLE_TOP_PCT + '%; left:' + RETICLE_LEFT_PCT + '%; transform:translate(-50%,-50%); width:0; height:0; z-index:15; pointer-events:none; }',
      '.lwa3-ch-dot { position:absolute; left:-1.5px; top:-1.5px; width:3px; height:3px; border-radius:50%; background:#ffffff; box-shadow:0 0 4px #000; }',
      '.lwa3-ch-t { position:absolute; left:-1px; bottom:var(--ch-gap); width:2px; height:6px; background:#ffffff; box-shadow:0 0 3px #000; }',
      '.lwa3-ch-b { position:absolute; left:-1px; top:var(--ch-gap); width:2px; height:6px; background:#ffffff; box-shadow:0 0 3px #000; }',
      '.lwa3-ch-l { position:absolute; top:-1px; right:var(--ch-gap); width:6px; height:2px; background:#ffffff; box-shadow:0 0 3px #000; }',
      '.lwa3-ch-r { position:absolute; top:-1px; left:var(--ch-gap); width:6px; height:2px; background:#ffffff; box-shadow:0 0 3px #000; }',
      '.lwa3-ch.locked .lwa3-ch-dot, .lwa3-ch.locked span { background:#ef4444; }',
      '.lwa3-ch.hit span { background:#facc15; }',
      '.lwa3-hitmark { position:absolute; top:' + RETICLE_TOP_PCT + '%; left:' + RETICLE_LEFT_PCT + '%; transform:translate(-50%,-50%) scale(0.7); width:22px; height:22px; opacity:0; pointer-events:none; z-index:16; transition:opacity 0.07s, transform 0.07s; }',
      '.lwa3-hitmark.show { opacity:1; transform:translate(-50%,-50%) scale(1.1); }',
      '.lwa3-hitmark::before, .lwa3-hitmark::after { content:""; position:absolute; left:50%; top:50%; width:18px; height:2.2px; background:#ffffff; box-shadow:0 0 5px #000; }',
      '.lwa3-hitmark.head::before, .lwa3-hitmark.head::after { background:#ef4444; height:2.8px; }',
      '.lwa3-hitmark::before { transform:translate(-50%,-50%) rotate(45deg); }',
      '.lwa3-hitmark::after { transform:translate(-50%,-50%) rotate(-45deg); }',
      '.lwa3-icon-btn { pointer-events:auto; width:48px; height:48px; border-radius:50%; background:rgba(12,20,36,0.58); backdrop-filter:blur(4px); border:2px solid rgba(255,255,255,0.72); color:#ffffff; display:flex; align-items:center; justify-content:center; cursor:pointer; touch-action:none; }',
      '.lwa3-icon-btn.active { border-color:#00e676; background:rgba(0,168,79,0.42); color:#00e676; }',
      '.lwa3-icon-btn.spinning svg { animation:lwSpin 0.65s linear infinite; }',
      '#lwa3-joy-zone { pointer-events:auto; width:118px; height:118px; border-radius:50%; background:rgba(10,18,32,0.44); border:2px solid rgba(255,255,255,0.42); touch-action:none; position:relative; }',
      '#lwa3-joy-knob { position:absolute; top:50%; left:50%; width:48px; height:48px; margin:-24px 0 0 -24px; border-radius:50%; background:rgba(255,255,255,0.48); border:2px solid #fff; pointer-events:none; }',
      '.lwa3-dmg-num { position:absolute; z-index:22; pointer-events:none; font-family:Orbitron,sans-serif; font-weight:900; text-shadow:0 2px 6px rgba(0,0,0,0.9); transform:translate(-50%,-50%); white-space:nowrap; }',
      '.lwa3-dmg-num.body { font-size:15px; color:#f8fafc; } .lwa3-dmg-num.head { font-size:19px; color:#facc15; text-shadow:0 0 8px rgba(239,68,68,0.95), 0 2px 6px #000; }',
      '.lwa3-emote-ring { pointer-events:auto; position:absolute; right:74px; top:54px; width:124px; height:124px; border-radius:50%; background:radial-gradient(circle,rgba(12,24,48,0.94),rgba(20,34,62,0.88)); border:2px solid rgba(250,204,21,0.68); box-shadow:0 10px 26px rgba(0,0,0,0.68); display:none; align-items:center; justify-content:center; z-index:34; }',
      '.lwa3-emote-ring.open { display:flex; }',
      '.lwa3-em-slot { position:absolute; width:40px; height:40px; border-radius:50%; border:1.5px solid #38bdf8; background:rgba(8,20,42,0.95); font-size:18px; color:#fff; display:flex; align-items:center; justify-content:center; cursor:pointer; }',
      '.lwa3-em-slot.locked { opacity:0.4; border-color:#64748b; } .lwa3-em-slot.s0 { top:5px; left:50%; transform:translateX(-50%); } .lwa3-em-slot.s1 { right:5px; top:50%; transform:translateY(-50%); } .lwa3-em-slot.s2 { bottom:5px; left:50%; transform:translateX(-50%); } .lwa3-em-slot.s3 { left:5px; top:50%; transform:translateY(-50%); }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function buildEmoteRingHTML() {
    const emotes = (window.LW.vault && typeof window.LW.vault.getEquippedEmotes === 'function')
      ? window.LW.vault.getEquippedEmotes() : [{ id: 'EMOTE_1', icon: '👋', unlocked: true }, { id: 'EMOTE_2', icon: '🔥', unlocked: false }, { id: 'EMOTE_3', icon: '🏆', unlocked: false }];
    const slots = [];
    for (let i = 0; i < 4; i++) {
      const em = emotes[i];
      if (!em) slots.push('<div class="lwa3-em-slot s' + i + ' locked" style="font-size:11px;">+</div>');
      else slots.push('<button type="button" class="lwa3-em-slot s' + i + (em.unlocked ? '' : ' locked') + '" data-a3em="' + esc(em.id) + '" data-a3em-u="' + (em.unlocked ? '1' : '0') + '">' + (em.icon || '🕺') + '</button>');
    }
    return '<div id="lwa3-emote-ring" class="lwa3-emote-ring">' + slots.join('') + '<button type="button" id="lwa3-em-x" class="lw-btn-danger" style="width:26px;height:26px;border-radius:50%;padding:0;font-size:10px;">✕</button></div>';
  }

  function buildHUD() {
    const st = window.LW.state, hl = getHudLayout();
    const hasSecondGun = st.equippedPrimary && st.equippedSecondary && st.equippedPrimary !== st.equippedSecondary;
    const micAlreadyOn = !!(window.LW.net && (window.LW.net.micOn || (window.LW.net.isMicDesired && window.LW.net.isMicDesired())));
    const hud = document.createElement('div'); hud.id = 'lwa3-hud'; hud.style.cssText = 'position:absolute;inset:0;z-index:10;pointer-events:none;';
    hud.innerHTML =
      '<div id="lwa3-dmg-fx" style="position:absolute;inset:0;background:radial-gradient(circle,transparent 35%,rgba(239,68,68,0.65) 100%);opacity:0;pointer-events:none;transition:opacity 0.1s;z-index:12;"></div>' +
      '<div id="lwa3-look-zone" style="position:absolute;inset:0;z-index:8;pointer-events:auto;touch-action:none;"></div>' +
      '<div class="lwa3-ch" id="lwa3-ch"><div class="lwa3-ch-dot"></div><span class="lwa3-ch-t"></span><span class="lwa3-ch-b"></span><span class="lwa3-ch-l"></span><span class="lwa3-ch-r"></span></div>' +
      '<div class="lwa3-hitmark" id="lwa3-hitmark"></div>' +
      '<div id="lwa3-banner" class="font-hud" style="position:absolute;top:56px;left:50%;transform:translateX(-50%);background:rgba(10,16,28,0.9);border:1.5px solid #00e676;padding:6px 18px;font-size:14px;display:none;z-index:24;"></div>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:6px;z-index:20;"><button id="lwa3-pause" style="pointer-events:auto;width:36px;height:36px;border-radius:50%;background:rgba(10,20,40,0.68);border:2px solid #fff;color:#fff;font-weight:900;">||</button><div id="lwa3-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">200</div><div class="lw-v-hp-track" style="height:100px;"><div class="lw-v-hp-fill" id="lwa3-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:rgba(10,16,28,0.86);border:1px solid rgba(148,163,184,0.35);padding:4px 12px;z-index:20;">' +
      '<button type="button" id="lwa3-score-tap" title="Scoreboard" style="pointer-events:auto;display:flex;align-items:center;gap:6px;background:none;border:none;color:#fff;cursor:pointer;padding:0 4px;"><span class="font-hud" id="lwa3-score-a" style="color:#38bdf8;font-size:15px;">0</span><span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span><span class="font-hud" id="lwa3-round" style="font-size:11px;color:#facc15;">R1</span><span id="lwa3-timer" class="font-hud" style="font-size:11px;margin:0 4px;">01:30</span><span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span><span class="font-hud" id="lwa3-score-b" style="color:#f43f5e;font-size:15px;">0</span></button>' +
      '<button id="lwa3-mic" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;margin-left:4px;border-color:' + (micAlreadyOn ? '#00e676' : 'rgba(148,163,184,0.34)') + ';">' + (micAlreadyOn ? '🎙️' : '🔇') + '</button>' +
      '<button id="lwa3-players" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;">👥</button>' +
      '<button id="lwa3-cam-preset" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;" title="Camera View">📷</button></div>' +
      '<div style="position:absolute;top:12px;right:16px;display:flex;align-items:center;gap:8px;z-index:20;"><button type="button" id="lwa3-emote-btn" class="lwa3-icon-btn" style="width:36px;height:36px;font-size:17px;border-color:#facc15;" title="Emote">😊</button><div style="text-align:right;text-shadow:0 2px 6px #000;"><div id="lwa3-wname" class="font-hud" style="font-size:11px;color:#38bdf8;">SPARK-9</div><div class="font-hud" style="font-size:17px;"><span id="lwa3-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwa3-ammo-max">17</span></span></div></div></div>' +
      buildEmoteRingHTML() +
      '<div style="position:absolute;left:' + hl.joy.x + '%;top:' + hl.joy.y + '%;transform:translate(-50%,-50%) scale(' + hl.joy.scale + ');z-index:20;"><div id="lwa3-joy-zone"><div id="lwa3-joy-knob"></div></div></div>' +
      '<div style="position:absolute;left:' + hl.sprint.x + '%;top:' + hl.sprint.y + '%;transform:translate(-50%,-50%) scale(' + hl.sprint.scale + ');z-index:20;"><button id="lwa3-sprint" class="lwa3-icon-btn" title="Auto Sprint">' + SVG_ICONS.sprint + '</button></div>' +
      '<div style="position:absolute;left:' + hl.crouch.x + '%;top:' + hl.crouch.y + '%;transform:translate(-50%,-50%) scale(' + hl.crouch.scale + ');z-index:20;"><button id="lwa3-crouch" class="lwa3-icon-btn" title="Crouch">' + SVG_ICONS.crouch + '</button></div>' +
      (hasSecondGun ? '<div style="position:absolute;left:' + hl.switchBtn.x + '%;top:' + hl.switchBtn.y + '%;transform:translate(-50%,-50%) scale(' + hl.switchBtn.scale + ');z-index:20;"><button id="lwa3-switch" class="lwa3-icon-btn" title="Switch Gun">' + SVG_ICONS.switchGun + '</button></div>' : '') +
      '<div style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;"><button id="lwa3-aim" class="lw-circle-btn" style="pointer-events:auto;" title="Aim">' + SVG_ICONS.aim + '</button></div>' +
      '<div style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;"><button id="lwa3-reload" class="lwa3-icon-btn" style="width:52px;height:52px;" title="Reload">' + SVG_ICONS.reload + '</button></div>' +
      '<div style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;"><button id="lwa3-fire" class="lw-circle-btn" style="pointer-events:auto;" title="Fire">' + SVG_ICONS.fire + '</button></div>' +
      '<div id="lwa3-mute-drawer" style="pointer-events:auto;position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(10,16,28,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:220px;display:none;z-index:30;"></div>';
    rootEl.appendChild(hud);
    bindControls();
  }

  function applyVerticalDrag(dy, sens) {
    const inv = isInvertY() ? -1 : 1;
    pitch = Math.max(-0.82, Math.min(0.86, pitch - dy * sens * inv));
  }

  function bindControls() {
    const joyZone = document.getElementById('lwa3-joy-zone'), joyKnob = document.getElementById('lwa3-joy-knob'), lookZone = document.getElementById('lwa3-look-zone');

    joyZone.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation(); joyPointerId = e.pointerId;
      const r = joyZone.getBoundingClientRect(); joyCenterX = r.left + r.width / 2; joyCenterY = r.top + r.height / 2;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
    });
    joyZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== joyPointerId) return;
      const maxR = 40, dRaw = toAppDelta(e.clientX - joyCenterX, e.clientY - joyCenterY);
      const cl = Math.min(maxR, Math.hypot(dRaw.dx, dRaw.dy)), ang = Math.atan2(dRaw.dy, dRaw.dx);
      const ox = Math.cos(ang) * cl, oy = Math.sin(ang) * cl;
      joyKnob.style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px)';
      joyX = ox / maxR; joyY = oy / maxR;
      if (joyY > 0.2 && isSprinting) { isSprinting = false; syncSprintBtnUI(); }
    });
    function endJoy(e) { if (e.pointerId !== joyPointerId) return; joyPointerId = null; joyX = 0; joyY = 0; joyKnob.style.transform = 'translate(0px,0px)'; }
    joyZone.addEventListener('pointerup', endJoy); joyZone.addEventListener('pointercancel', endJoy);

    // Look Zone + Center Long-Press (~550ms) Live Camera Adjust!
    lookZone.addEventListener('pointerdown', function (e) {
      if (lookPointerId !== null) return;
      lookPointerId = e.pointerId; lookSX = e.clientX; lookSY = e.clientY; lookStartX = e.clientX; lookStartY = e.clientY;
      clearTimeout(longPressTimer);
      const rect = lookZone.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const fy = (e.clientY - rect.top) / Math.max(1, rect.height);
      if (fx > 0.28 && fx < 0.72 && fy > 0.20 && fy < 0.80 && !paused) {
        longPressTimer = setTimeout(function () { longPressTimer = null; openLiveCamBar(); }, 550);
      }
    });
    lookZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== lookPointerId || paused) return;
      if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 10) { clearTimeout(longPressTimer); longPressTimer = null; }
      const d = toAppDelta(e.clientX - lookSX, e.clientY - lookSY); lookSX = e.clientX; lookSY = e.clientY;
      yaw -= d.dx * (isADS ? 0.0038 : 0.0062); applyVerticalDrag(d.dy, isADS ? 0.0032 : 0.0052);
    });
    function endLook(e) { if (e.pointerId === lookPointerId) { lookPointerId = null; clearTimeout(longPressTimer); longPressTimer = null; } }
    lookZone.addEventListener('pointerup', endLook); lookZone.addEventListener('pointercancel', endLook);

    const fireBtn = document.getElementById('lwa3-fire');
    fireBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation(); firePtrId = e.pointerId; fireSX = e.clientX; fireSY = e.clientY; fireStartX = e.clientX; fireStartY = e.clientY;
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
      if (window.LW && window.LW.sfx && typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      startHoldingFire();
    });
    fireBtn.addEventListener('pointermove', function (e) {
      if (e.pointerId !== firePtrId || !isHoldingFire || paused) return;
      const d = toAppDelta(e.clientX - fireSX, e.clientY - fireSY); fireSX = e.clientX; fireSY = e.clientY;
      yaw -= d.dx * (isADS ? 0.0036 : 0.0060); applyVerticalDrag(d.dy, isADS ? 0.0030 : 0.0050);
      const dBtn = toAppDelta(e.clientX - fireStartX, e.clientY - fireStartY);
      fireBtn.style.transform = 'translate3d(' + Math.max(-16, Math.min(16, dBtn.dx)).toFixed(1) + 'px,' + Math.max(-16, Math.min(16, dBtn.dy)).toFixed(1) + 'px,0) scale(0.92)';
    });
    function endFirePtr(e) { if (e && firePtrId !== null && e.pointerId !== firePtrId) return; firePtrId = null; fireBtn.style.transform = ''; stopHoldingFire(); }
    fireBtn.addEventListener('pointerup', endFirePtr); fireBtn.addEventListener('pointercancel', endFirePtr);

    document.getElementById('lwa3-score-tap').onclick = function (e) { e.stopPropagation(); muteDrawerOpen = false; renderMuteDrawer(); openLiveScoreboard(); };

    const emRing = document.getElementById('lwa3-emote-ring');
    document.getElementById('lwa3-emote-btn').onclick = function (e) { e.stopPropagation(); sfxUI('tip'); emoteWheelOpen = !emoteWheelOpen; if (emRing) emRing.classList.toggle('open', emoteWheelOpen); };
    const emX = document.getElementById('lwa3-em-x');
    if (emX) emX.onclick = function (e) { e.stopPropagation(); sfxUI('close'); emoteWheelOpen = false; if (emRing) emRing.classList.remove('open'); };
    if (emRing) {
      emRing.querySelectorAll('[data-a3em]').forEach(function (btn) {
        btn.onclick = function (e) {
          e.stopPropagation();
          const emId = this.getAttribute('data-a3em'), unl = this.getAttribute('data-a3em-u') === '1';
          if (!unl) { sfxUI('locked'); showBanner('VAULT से इमोट अनलॉक करें!', '#facc15', 1000); return; }
          sfxUI('claim'); emoteWheelOpen = false; emRing.classList.remove('open'); stopHoldingFire();
          if (units[myId] && core().playUnitEmote) core().playUnitEmote(units[myId], emId, isActiveFn);
          if (window.LW.net) window.LW.net.broadcast({ type: 'emote', id: myId, emoteId: emId });
        };
      });
    }

    document.getElementById('lwa3-sprint').onclick = function (e) {
      e.stopPropagation(); if (isCrouching) isCrouching = false;
      const cBtn = document.getElementById('lwa3-crouch'); if (cBtn) cBtn.classList.remove('active');
      isSprinting = !isSprinting; if (isSprinting) stopHoldingFire(); sfxUI('tip'); syncSprintBtnUI();
    };
    document.getElementById('lwa3-aim').onclick = function (e) { e.stopPropagation(); isADS = !isADS; sfxUI('tip'); this.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)'; };
    document.getElementById('lwa3-reload').onclick = function (e) { e.stopPropagation(); startReload(); };
    document.getElementById('lwa3-crouch').onclick = function (e) { e.stopPropagation(); isCrouching = !isCrouching; if (isCrouching) { isSprinting = false; syncSprintBtnUI(); } sfxUI('tip'); this.classList.toggle('active', isCrouching); };
    const swBtn = document.getElementById('lwa3-switch'); if (swBtn) swBtn.onclick = function (e) { e.stopPropagation(); switchActiveGun(); };

    document.getElementById('lwa3-cam-preset').onclick = function (e) {
      e.stopPropagation();
      if (camAdjustOpen) closeLiveCamBar(); else openLiveCamBar();
    };
    document.getElementById('lwa3-mic').onclick = async function (e) {
      e.stopPropagation(); if (!window.LW.net) return;
      const on = await window.LW.net.toggleMic(); this.textContent = on ? '🎙️' : '🔇'; this.style.borderColor = on ? '#00e676' : 'rgba(148,163,184,0.34)';
    };
    document.getElementById('lwa3-players').onclick = function (e) { e.stopPropagation(); sfxUI('tip'); muteDrawerOpen = !muteDrawerOpen; renderMuteDrawer(); };
    document.getElementById('lwa3-pause').onclick = function (e) { e.stopPropagation(); openPause(); };
  }

  function renderMuteDrawer() {
    const box = document.getElementById('lwa3-mute-drawer'); if (!box) return;
    if (!muteDrawerOpen || !window.LW.net) { box.style.display = 'none'; return; }
    const net = window.LW.net, pids = Object.keys(net.peersInfo);
    if (pids.length === 0) box.innerHTML = '<div style="font-size:12px;color:#94a3b8;font-weight:800;text-align:center;">No other players connected.</div>';
    else {
      box.innerHTML = '<div style="font-size:11px;color:#38bdf8;font-weight:900;margin-bottom:6px;">VOICE CHAT</div>' + pids.map(function (pid) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;"><span style="font-size:12px;font-weight:800;">' + esc(net.peersInfo[pid].name) + '</span><button class="lw-btn-dark" data-a3m="' + esc(pid) + '" style="padding:3px 9px;font-size:11px;">' + (net.mutedPeers[pid] ? '🔇' : '🔊') + '</button></div>';
      }).join('');
      box.querySelectorAll('[data-a3m]').forEach(function (b) { b.onclick = function () { net.togglePeerMute(this.getAttribute('data-a3m')); renderMuteDrawer(); }; });
    }
    box.style.display = 'block';
  }

  function openPause() {
    paused = true; stopHoldingFire(); closeLiveCamBar(); sfxUI('back');
    const old = document.getElementById('lwa3-pause-modal'); if (old) old.remove();
    const st = window.LW.state, inRoom = hasActiveRoom();
    const m = document.createElement('div'); m.id = 'lwa3-pause-modal'; m.className = 'lw-modal-overlay'; m.style.zIndex = '65';
    m.innerHTML =
      '<div class="lw-modal-box" style="max-width:430px;text-align:center;"><div class="font-hud" style="font-size:25px;margin-bottom:10px;">CLASH 3D • PAUSED</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;margin-bottom:12px;border-top:1px solid rgba(255,255,255,0.14);border-bottom:1px solid rgba(255,255,255,0.14);"><span style="font-size:14px;font-weight:900;">' + esc(t('sound')) + '</span><div class="lw-toggle ' + (st.sound ? 'on' : '') + '" id="lwa3-snd"><div class="lw-toggle-knob"></div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;"><button class="lw-btn-green" id="lwa3-res" style="width:100%;">▶ ' + esc(t('resume')) + '</button><button class="lw-btn-blue" id="lwa3-cam-rst" style="width:100%;">📷 RESET CAMERA DEFAULT</button><button class="lw-btn-dark" id="lwa3-ext" style="width:100%;color:#f87171;">' + (inRoom ? 'RETURN TO ROOM' : 'EXIT TO LOBBY') + '</button></div></div>';
    document.body.appendChild(m);
    document.getElementById('lwa3-snd').onclick = function () { st.sound = !st.sound; this.classList.toggle('on', st.sound); window.LW.save(); sfxUI(st.sound ? 'toggle_on' : 'toggle_off'); };
    document.getElementById('lwa3-cam-rst').onclick = function () { sfxUI('tip'); camCfg = Object.assign({}, core().DEFAULT_CAM); saveCamConfig(); m.remove(); paused = false; showBanner('CAMERA RESET', '#38bdf8', 900); };
    document.getElementById('lwa3-res').onclick = function () { sfxUI('continue'); m.remove(); paused = false; };
    document.getElementById('lwa3-ext').onclick = function () { sfxUI('back'); m.remove(); stop(); exitToRoomOrHome(); };
  }

  function bindNet() {
    if (netHandlerRef || !window.LW.net) return;
    netHandlerRef = function (pid, data) {
      if (!active || !data) return;
      if (data.type === 'a3d_pos' && units[pid]) {
        units[pid].targetX = data.x; units[pid].targetZ = data.z; units[pid].targetYaw = data.yaw;
        if (typeof data.pitch === 'number') units[pid].targetPitch = data.pitch;
        units[pid].crouch = !!data.crouch; units[pid].moving = !!data.moving; units[pid].sprinting = !!data.sprinting; units[pid].firing = !!data.firing;
        if (typeof data.dmgDealt === 'number') units[pid].dmgDealt = data.dmgDealt;
        if (typeof data.kills === 'number') units[pid].kills = data.kills;
        if (typeof data.hp === 'number') { units[pid].hp = data.hp; if (units[pid].model.labelSprite) core().updateNameSpriteHP(units[pid].model.labelSprite, data.hp / units[pid].maxHp); }
      } else if (data.type === 'a3d_shot' && window.THREE) {
        if (units[pid]) { units[pid].aimPointWorld = new window.THREE.Vector3(data.ex, data.ey, data.ez); units[pid].recoilKick = 0.24; }
        spawnTracerBolt(new window.THREE.Vector3(data.sx, data.sy, data.sz), new window.THREE.Vector3(data.ex, data.ey, data.ez), data.color || 0xfb7185);
        if (window.LW.sfx) window.LW.sfx.playShot(data.weapon || 'kronos', false);
      } else if (data.type === 'a3d_hit' && data.target === myId) applyDamage(myId, data.dmg || 16, units[pid] || null, !!data.head);
      else if (data.type === 'a3d_dead' && units[data.id]) {
        const victim = units[data.id]; if (victim.alive) { victim.hp = 0; victim.alive = false; victim.model.bodyGrp.rotation.x = Math.PI / 2; victim.model.bodyGrp.position.y = 0.22; if (victim.model.labelSprite) core().updateNameSpriteHP(victim.model.labelSprite, 0); checkRoundEnd(); }
      } else if (data.type === 'a3d_weapon' && units[data.id]) { units[data.id].weapon = data.weapon; core().attachWeaponRigToUnit(units[data.id], data.weapon, false, isActiveFn); }
      else if (data.type === 'emote' && data.emoteId) { const u = units[data.id || pid]; if (u && core().playUnitEmote) core().playUnitEmote(u, data.emoteId, isActiveFn); }
      else if (data.type === 'a3d_round_end' && !roundEnding) { alphaWins = Number(data.alphaWins) || alphaWins; bravoWins = Number(data.bravoWins) || bravoWins; roundNum = Number(data.roundNum) || roundNum; triggerRoundEnd(data.winner || 'ALPHA', true); }
    };
    if (typeof window.LW.net.addDataListener === 'function') window.LW.net.addDataListener(netHandlerRef); else window.LW.net.onDataListeners.push(netHandlerRef);
  }

  function finishMatch(won) {
    const fKills = matchKills, fDmg = matchDamage, fCoins = matchCoins + (won ? 50 : 15), prevBots = useAiBots, prevHost = isHost, inRoom = hasActiveRoom();
    const endPayload = buildScorePayload(won ? 'VICTORY' : 'DEFEAT');
    stop(); window.LW.addCoins(fCoins); const res = window.LW.recordMatchResult({ won: won, kills: fKills }); sfxUI(won ? 'wheel_win' : 'back');
    function openRewardSummary() {
      const wrap = document.createElement('div'); wrap.className = 'lw-modal-overlay'; wrap.style.zIndex = '98500';
      wrap.innerHTML = '<div class="lw-modal-box" style="max-width:440px;text-align:center;"><div class="font-hud" style="font-size:28px;font-weight:900;color:' + (won ? '#00e676' : '#f87171') + ';margin-bottom:4px;">' + (won ? 'VICTORY!' : 'DEFEAT') + '</div><div style="font-size:13px;color:#cbd5e1;font-weight:800;margin-bottom:12px;">CLASH 3D (BO5) • ' + alphaWins + ' - ' + bravoWins + '</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:14px;"><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">DAMAGE</div><div class="font-hud" style="font-size:17px;color:#fb7185;">' + fDmg + '</div></div><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">KILLS</div><div class="font-hud" style="font-size:17px;">' + fKills + '</div></div><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:17px;color:#facc15;">+' + fCoins + '</div></div><div style="background:rgba(4,13,31,0.75);padding:8px 4px;"><div style="font-size:9px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:17px;color:#38bdf8;">+' + res.xpAdded + '</div></div></div><div style="display:flex;gap:10px;"><button class="lw-btn-dark" id="lwa3-home" style="flex:1;">' + (inRoom ? 'BACK TO ROOM' : 'EXIT') + '</button><button class="lw-btn-green" id="lwa3-again" style="flex:1;">' + esc(t('play_again')) + '</button></div></div>';
      document.body.appendChild(wrap);
      document.getElementById('lwa3-home').onclick = function () { sfxUI('back'); wrap.remove(); exitToRoomOrHome(); };
      document.getElementById('lwa3-again').onclick = function () { sfxUI('play'); wrap.remove(); start({ isHost: prevHost, aiBots: prevBots, keepRoom: true }); };
    }
    if (window.LW.standings && typeof window.LW.standings.showMatchScoreboard === 'function') window.LW.standings.showMatchScoreboard(endPayload, { isEnd: true, buttonLabel: t('done') || 'CONTINUE', onContinue: openRewardSummary });
    else openRewardSummary();
  }

  function onResize() { if (!active || !renderer || !camera || !rootEl) return; const w = rootEl.clientWidth || window.innerWidth, h = rootEl.clientHeight || window.innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }

  function stop() {
    active = false; paused = false; roundEnding = false; isHoldingFire = false; isSprinting = false; emoteWheelOpen = false;
    closeLiveCamBar(); clearTimeout(longPressTimer); longPressTimer = null;
    clearTimeout(roundResetTimer); roundResetTimer = null; clearTimeout(reloadTimer); reloadTimer = null;
    firePtrId = null; joyPointerId = null; lookPointerId = null; muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; } clearInterval(fireInterval); clearInterval(clockInt); window.removeEventListener('resize', onResize);
    if (netHandlerRef && window.LW.net) {
      if (typeof window.LW.net.removeDataListener === 'function') window.LW.net.removeDataListener(netHandlerRef);
      else if (Array.isArray(window.LW.net.onDataListeners)) { const idx = window.LW.net.onDataListeners.indexOf(netHandlerRef); if (idx !== -1) window.LW.net.onDataListeners.splice(idx, 1); }
      netHandlerRef = null;
    }
    if (window.LW.standings && typeof window.LW.standings.closeMatchScoreboard === 'function') window.LW.standings.closeMatchScoreboard();
    const C = core(); if (C) { Object.values(units).forEach(function (u) { C.disposeUnitModel(u, scene); }); C.disposeArenaScene(arenaCtx); }
    units = {}; arenaCtx = null; scene = null; camera = null; renderer = null; coverMeshes = [];
    tracerBolts.forEach(function (b) { if (b.mesh.geometry) b.mesh.geometry.dispose(); if (b.mesh.material) b.mesh.material.dispose(); }); tracerBolts = [];
    impactSparks.forEach(function (s) { if (s.mesh.geometry) s.mesh.geometry.dispose(); if (s.mesh.material) s.mesh.material.dispose(); }); impactSparks = [];
    damagePopups.forEach(function (dp) { if (dp.el && dp.el.parentNode) dp.el.remove(); }); damagePopups = [];
    const pm = document.getElementById('lwa3-pause-modal'); if (pm) pm.remove();
    if (rootEl) { rootEl.remove(); rootEl = null; }
  }

  async function start(opts) {
    const o = opts || {}; stop();
    if (!core()) { if (window.LW.ui) window.LW.ui.showAlert('arena3d_core.js missing!', 'CLASH 3D'); return; }
    injectCSS(); camCfg = loadCamConfig();
    const lobby = document.getElementById('lw-lobby-v2'); if (lobby) lobby.classList.remove('active');
    const shell = document.getElementById('app-shell') || document.body;
    rootEl = document.createElement('div'); rootEl.id = 'lw-arena3d-root';
    rootEl.innerHTML = '<div id="lwa3-loading" style="position:absolute;inset:0;z-index:50;background:rgba(13,28,54,0.92);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#38bdf8;font-family:Orbitron,sans-serif;font-weight:900;"><div class="lw-3d-spinner"></div><div>LOADING 3D ARENA...</div><div style="font-size:12px;color:#94a3b8;">CLASH 3D • BEST OF 5</div></div>';
    shell.appendChild(rootEl);

    let ok = false; try { ok = window.LW && window.LW.w3d ? await window.LW.w3d.ensureEngine() : false; } catch (e) { ok = false; }
    if (!ok) { rootEl.remove(); rootEl = null; if (window.LW.ui) window.LW.ui.showAlert('3D Engine load failed!', 'CLASH 3D'); exitToRoomOrHome(); return; }
    if (core().preloadAnims) core().preloadAnims();

    active = true; isHost = o.isHost !== false; useAiBots = !!o.aiBots;
    myTeam = (window.LW.lobby && window.LW.lobby.getRoomInfo().team) || 'ALPHA';
    myId = (window.LW.net && window.LW.net.peer && window.LW.net.peer.id) || (window.LW.state && window.LW.state.id) || 'me';
    activeWeaponId = window.LW.state.equippedWeapon || 'spark9'; wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    maxAmmo = wStats.mag; curAmmo = wStats.mag; isReloading = false; isADS = false; isCrouching = false; isSprinting = false;
    alphaWins = 0; bravoWins = 0; roundNum = 1; roundTime = ROUND_SECONDS; matchKills = 0; matchDamage = 0; matchCoins = 0; roundEnding = false;

    arenaCtx = core().buildArenaScene(rootEl); scene = arenaCtx.scene; camera = arenaCtx.camera; renderer = arenaCtx.renderer; coverMeshes = arenaCtx.coverMeshes;
    await spawnAllUnits(); if (!active) return;
    const ld = document.getElementById('lwa3-loading'); if (ld) ld.remove();
    buildHUD(); bindNet(); updateHUD();
    if (window.LW.net && typeof window.LW.net.keepVoiceAlive === 'function') window.LW.net.keepVoiceAlive();
    showBanner(hasOpposingTeam ? 'CLASH 3D • HOLD CENTER FOR CAMERA' : 'PRACTICE VIEW • HOLD CENTER FOR CAMERA', '#00e676', 2000);
    window.addEventListener('resize', onResize);
    if (window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') window.LW.ui.forceLandscapeLock();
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
  window.LW.arena3d = { start: start, stop: stop };
})();