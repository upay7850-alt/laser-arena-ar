/* combat_v2.js - Laser Arena AR v3.7 (Live Rect Muzzle Sync, models/drone.glb, 8-Gun IDs, Safe Reload Timer & 2-Sided Scoreboard Popup) */
(function () {
  let active = false;
  let mode = 'SOLO';
  let isTryMode = false;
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
  let gadgetCharges = 2;
  let matchTimeSec = 180;

  let scores = {};
  let seenKillEvents = {};
  let respawnTimer = null;
  let reloadTimer = null;
  let respawnLeft = 0;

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

  let recoilKickY = 0;
  let recoilKickX = 0;
  let recoilRot = 0;
  let recoilScale = 0;
  let pumpDip = 0;
  let reloadAlpha = 0;
  let adsAlpha = 0;
  let sparkTimer = 0;
  let shakeTimer = null;

  // लाइव ट्रांस्फ़ॉर्म (CSS रोटेटेड पोर्ट्रेट फ़ॉलबैक में सटीक मज़ल निकालने हेतु)
  let lastMotionTX = 0;
  let lastMotionTY = 0;
  let lastMotionRotDeg = 0;
  let lastMotionScale = 1;

  let drones = [];
  let remotePlayers = {};
  let lockedPerson = null;
  let aiModel = null;
  let aiTimer = null;

  let rafId = null;
  let fireInterval = null;
  let clockInt = null;
  let camStream = null;
  let lastFrameTs = 0;
  let lastMotionReload = 0;
  let muteDrawerOpen = false;
  let netBound = false;

  let arRenderer = null;
  let arEnvRT = null;
  let arScene = null;
  let arCamera = null;
  let droneTemplate = null;
  const arLaserBolts = [];

  let buzzCtx = null;
  let buzzOsc = null;
  let buzzGain = null;
  let buzzFilter = null;
  let lastBuzzCheckTs = 0;

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
  }
  function isVoiceMode() { return mode === 'FFA' || mode === 'TEAMS' || mode === 'ONLINE_AR'; }
  function isRespawnMode() { return mode === 'FFA' || mode === 'TEAMS'; }
  function needsRealCamera() { return mode === 'FFA' || mode === 'TEAMS' || mode === 'ONLINE_AR'; }
  function isCssRotated() { return window.innerHeight > window.innerWidth; }
  function toAppDelta(dx, dy) { return isCssRotated() ? { dx: dy, dy: -dx } : { dx: dx, dy: dy }; }

  function syncAim() {
    aimYaw = Math.max(-52, Math.min(52, gyroYaw + aimOffYaw));
    aimPitch = Math.max(-42, Math.min(42, gyroPitch + aimOffPitch));
  }

  function getHudLayout() {
    const def = { aim: { x: 8, y: 83, scale: 1 }, reload: { x: 20, y: 84, scale: 1 }, fire: { x: 92, y: 83, scale: 1 } };
    try {
      const raw = JSON.parse(localStorage.getItem('lw_hud_layout_v1') || 'null');
      if (!raw || typeof raw !== 'object') return def;
      return {
        aim: Object.assign({}, def.aim, raw.aim || {}),
        reload: Object.assign({}, def.reload, raw.reload || {}),
        fire: Object.assign({}, def.fire, raw.fire || {})
      };
    } catch (e) { return def; }
  }

  // असली img.getBoundingClientRect() + per-gun fpsMuzzle + लाइव रिकॉइल/बॉबिंग/ADS सिंक
  function getLiveMuzzleScreenPos() {
    const hud = document.getElementById('lw-battle-hud');
    const hudW = hud ? (hud.clientWidth || window.innerWidth) : window.innerWidth;
    const hudH = hud ? (hud.clientHeight || window.innerHeight) : window.innerHeight;
    const W = window.LW && window.LW.weapons;
    const norm = (W && typeof W.getFPSMuzzleNorm === 'function')
      ? W.getFPSMuzzleNorm(activeWeaponId, !!(wStats && wStats.suppressed))
      : { x: 0.14, y: 0.12 };

    const img = document.getElementById('lwb-fps-img');
    if (img && img.style.display !== 'none') {
      if (!isCssRotated() && hud) {
        const hudRect = hud.getBoundingClientRect();
        const r = img.getBoundingClientRect();
        if (r.width > 12 && r.height > 12) {
          const px = (r.left - hudRect.left) + r.width * norm.x;
          const py = (r.top - hudRect.top) + r.height * norm.y;
          return {
            xPx: px,
            yPx: py,
            xPct: Math.max(0, Math.min(100, (px / Math.max(1, hudW)) * 100)),
            yPct: Math.max(0, Math.min(100, (py / Math.max(1, hudH)) * 100))
          };
        }
      } else {
        // CSS-rotated पोर्ट्रेट के लिए स्थानीय offset + लाइव transform से सटीक गणना
        const anchor = document.getElementById('lwb-fps-anchor');
        if (anchor && img.offsetWidth > 12 && img.offsetHeight > 12) {
          const ax = anchor.offsetLeft;
          const ay = anchor.offsetTop;
          const aw = anchor.offsetWidth;
          const ah = anchor.offsetHeight;
          const ox = ax + aw * 0.5;
          const oy = ay + ah;
          const basePx = ax + img.offsetLeft + img.offsetWidth * norm.x;
          const basePy = ay + img.offsetTop + img.offsetHeight * norm.y;
          const rx = (basePx - ox) * lastMotionScale;
          const ry = (basePy - oy) * lastMotionScale;
          const rad = (lastMotionRotDeg * Math.PI) / 180;
          const cosR = Math.cos(rad), sinR = Math.sin(rad);
          const px = ox + (rx * cosR - ry * sinR) + lastMotionTX;
          const py = oy + (rx * sinR + ry * cosR) + lastMotionTY;
          return {
            xPx: px,
            yPx: py,
            xPct: Math.max(0, Math.min(100, (px / Math.max(1, hudW)) * 100)),
            yPct: Math.max(0, Math.min(100, (py / Math.max(1, hudH)) * 100))
          };
        }
      }
    }

    // SVG फ़ॉलबैक या शुरुआती फ़्रेम के लिए सेफ अनुमान
    const grip = (wStats && wStats.grip) || 'pistol';
    let x = 50, y = 45;
    if (grip === 'revolver') { x = 50; y = 43.5; }
    else if (grip === 'shotgun') { x = 59.5; y = 52; }
    else if (grip === 'rifle') { x = 60.5; y = 53; }
    if (adsAlpha > 0.05) {
      x += (50 - x) * 0.35 * adsAlpha;
      y += (49 - y) * 0.25 * adsAlpha;
    }
    return { xPx: (x / 100) * hudW, yPx: (y / 100) * hudH, xPct: x, yPct: y };
  }

  function getDroneProfile(weaponId) {
    const w = window.LW && window.LW.weapons ? window.LW.weapons.findWeapon(weaponId) : { grip: 'pistol' };
    if (w.grip === 'shotgun') {
      return { baseDist: 5.2, spreadDist: 1.0, bossDist: 5.8, scale: 1.24, bossScale: 1.56, hitR: 88, bossHitR: 102 };
    }
    if (w.grip === 'pistol' || w.grip === 'revolver') {
      return { baseDist: 7.6, spreadDist: 1.2, bossDist: 8.6, scale: 1.04, bossScale: 1.44, hitR: 72, bossHitR: 90 };
    }
    return { baseDist: 11.2, spreadDist: 1.6, bossDist: 12.6, scale: 0.90, bossScale: 1.34, hitR: 62, bossHitR: 82 };
  }

  function ensureDroneBuzz() {
    if (!(mode === 'SOLO' || mode === 'TRY')) return;
    if (!window.LW || !window.LW.state || !window.LW.state.sound) return;
    if (!window.LW.sfx || typeof window.LW.sfx.getContext !== 'function') return;
    try {
      const sharedCtx = window.LW.sfx.getContext();
      if (!sharedCtx || sharedCtx.state === 'closed') return;
      if (buzzCtx && buzzCtx !== sharedCtx) stopDroneBuzz();
      if (buzzOsc) return;

      buzzCtx = sharedCtx;
      const dest = (typeof window.LW.sfx.getMasterGain === 'function' && window.LW.sfx.getMasterGain()) || buzzCtx.destination;

      buzzOsc = buzzCtx.createOscillator();
      buzzOsc.type = 'sawtooth';
      buzzOsc.frequency.value = 92;

      buzzFilter = buzzCtx.createBiquadFilter();
      buzzFilter.type = 'bandpass';
      buzzFilter.frequency.value = 210;
      buzzFilter.Q.value = 3.2;

      buzzGain = buzzCtx.createGain();
      buzzGain.gain.value = 0.0001;

      buzzOsc.connect(buzzFilter);
      buzzFilter.connect(buzzGain);
      buzzGain.connect(dest);
      buzzOsc.start();
    } catch (e) { stopDroneBuzz(); }
  }

  function updateDroneBuzz(ts) {
    if (!active || !(mode === 'SOLO' || mode === 'TRY')) {
      if (buzzOsc) stopDroneBuzz();
      return;
    }
    const soundOn = !!(window.LW && window.LW.state && window.LW.state.sound);
    if (!soundOn || isPaused || drones.length === 0) {
      if (buzzGain && buzzCtx && buzzCtx.state === 'running') {
        try { buzzGain.gain.setTargetAtTime(0.0001, buzzCtx.currentTime, 0.08); } catch (e) {}
      }
      return;
    }
    if ((ts - lastBuzzCheckTs) > 1000 && window.LW.sfx && typeof window.LW.sfx.getContext === 'function') {
      lastBuzzCheckTs = ts;
      const shared = window.LW.sfx.getContext();
      if (!buzzOsc || (shared && buzzCtx && shared !== buzzCtx) || (buzzCtx && buzzCtx.state === 'closed')) {
        stopDroneBuzz();
        ensureDroneBuzz();
      }
    }
    if (!buzzGain || !buzzOsc || !buzzCtx || buzzCtx.state !== 'running') return;

    let nearest = 20;
    for (let i = 0; i < drones.length; i++) {
      if (drones[i].dist < nearest) nearest = drones[i].dist;
    }
    const proximity = Math.max(0.18, Math.min(1, 1 - (nearest - 4.5) / 11));
    const vol = 0.012 + proximity * 0.03;
    const freq = 82 + proximity * 36 + (drones.some(function (d) { return d.isBoss; }) ? -18 : 0);
    try {
      buzzGain.gain.setTargetAtTime(vol, buzzCtx.currentTime, 0.12);
      buzzOsc.frequency.setTargetAtTime(freq, buzzCtx.currentTime, 0.12);
    } catch (e) {}
  }

  function stopDroneBuzz() {
    try { if (buzzOsc) buzzOsc.stop(); } catch (e) {}
    try { if (buzzOsc) buzzOsc.disconnect(); } catch (e) {}
    try { if (buzzFilter) buzzFilter.disconnect(); } catch (e) {}
    try { if (buzzGain) buzzGain.disconnect(); } catch (e) {}
    buzzCtx = null; buzzOsc = null; buzzGain = null; buzzFilter = null;
  }

  function ensureScoreEntry(id, name, team, extra) {
    if (!id) return null;
    if (!scores[id]) {
      scores[id] = {
        id: id,
        name: name || 'PLAYER',
        team: team || 'ALPHA',
        kills: 0,
        deaths: 0,
        weapon: (extra && extra.weapon) || 'spark9',
        finish: (extra && extra.finish) || 'FACTORY',
        cardId: (extra && extra.card) || 'STANDARD',
        effectId: (extra && extra.effect) || 'NONE'
      };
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
    scores = {};
    seenKillEvents = {};
    const st = window.LW.state || {};
    ensureScoreEntry(myId, st.name || 'YOU', myTeam, {
      weapon: activeWeaponId,
      finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY',
      card: st.equippedCard || 'STANDARD',
      effect: st.equippedEffect || 'NONE'
    });
    if (window.LW.net && window.LW.net.peersInfo) {
      Object.keys(window.LW.net.peersInfo).forEach(function (pid) {
        const info = window.LW.net.peersInfo[pid] || {};
        ensureScoreEntry(pid, info.name || 'PLAYER', info.team || 'BRAVO', {
          weapon: info.weapon || 'spark9',
          finish: info.finish || 'FACTORY',
          card: info.card || 'STANDARD',
          effect: info.effect || 'NONE'
        });
      });
    }
  }

  function getTeamKillTotals() {
    let alpha = 0, bravo = 0;
    Object.keys(scores).forEach(function (k) {
      const s = scores[k];
      if (s.team === 'BRAVO') bravo += s.kills;
      else alpha += s.kills;
    });
    return { alpha: alpha, bravo: bravo };
  }

  function buildScoreboardPayload(resultText) {
    const leftTeam = [];
    const rightTeam = [];
    Object.keys(scores).forEach(function (k) {
      const s = scores[k];
      const item = {
        name: s.name,
        kills: s.kills,
        deaths: s.deaths,
        weapon: s.weapon || 'spark9',
        finish: s.finish || 'FACTORY',
        cardId: s.cardId || 'STANDARD',
        effectId: s.effectId || 'NONE',
        isMe: s.id === myId
      };
      if (mode === 'TEAMS') {
        if (s.team === 'BRAVO') rightTeam.push(item);
        else leftTeam.push(item);
      } else if (mode === 'FFA') {
        if (s.id === myId || leftTeam.length < rightTeam.length) leftTeam.push(item);
        else rightTeam.push(item);
      } else {
        leftTeam.push(item);
      }
    });

    const totals = getTeamKillTotals();
    return {
      title: mode === 'TEAMS' ? 'TEAMS 3v3 • SCOREBOARD' : (mode === 'FFA' ? 'FREE FOR ALL • RANKINGS' : 'SOLO DRONES • WAVE ' + wave),
      mode: mode === 'SOLO' || mode === 'TRY' ? 'SOLO' : 'TEAM',
      resultText: resultText || 'LIVE SCORE',
      leftLabel: mode === 'TEAMS' ? 'TEAM ALPHA' : (mode === 'FFA' ? 'PLAYERS A' : 'YOUR STATS'),
      rightLabel: mode === 'TEAMS' ? 'TEAM BRAVO' : 'PLAYERS B',
      scoreLeft: mode === 'TEAMS' ? totals.alpha : kills,
      scoreRight: mode === 'TEAMS' ? totals.bravo : undefined,
      leftTeam: leftTeam,
      rightTeam: rightTeam
    };
  }

  function openLiveMatchScoreboard() {
    if (!window.LW.standings || typeof window.LW.standings.showMatchScoreboard !== 'function') return;
    sfxUI('tip');
    window.LW.standings.showMatchScoreboard(buildScoreboardPayload('LIVE RANKING'), { isEnd: false });
  }

  function getFighterAvatarSVG(teamColor, gunHTML) {
    const col = teamColor || '#38bdf8';
    return (
      '<svg viewBox="0 0 180 280" style="width:100%;height:auto;display:block;filter:drop-shadow(0 16px 22px rgba(0,0,0,0.72));">' +
      '<ellipse cx="90" cy="264" rx="50" ry="11" fill="rgba(0,0,0,0.55)" stroke="' + col + '" stroke-width="2" stroke-dasharray="10,6" opacity="0.8"/>' +
      '<path d="M62,162 L84,162 L78,246 L50,246 Z" fill="#1e293b" stroke="#475569" stroke-width="2"/>' +
      '<path d="M96,162 L118,162 L130,246 L102,246 Z" fill="#1e293b" stroke="#475569" stroke-width="2"/>' +
      '<path d="M46,80 L134,80 L124,154 L56,154 Z" fill="#0f172a" stroke="#64748b" stroke-width="2"/>' +
      '<circle cx="90" cy="96" r="5" fill="' + col + '"/>' +
      '<path d="M62,44 C62,18 118,18 118,44 L116,66 Q90,78 64,66 Z" fill="#1e293b" stroke="#94a3b8" stroke-width="2.2"/>' +
      '<path d="M68,38 Q90,32 112,38 L110,54 Q90,60 70,54 Z" fill="' + col + '" stroke="#e0f2fe" stroke-width="1.4"/>' +
      '<g transform="translate(52,110) scale(0.32)">' + (gunHTML || '') + '</g></svg>'
    );
  }

  function createFallback3DDroneMesh(isBoss) {
    const THREE = window.THREE;
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x7c2d12 : 0x334155, roughness: 0.38, metalness: 0.65 });
    const coreMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xfacc15 : 0xef4444 });
    const ringMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xf97316 : 0x2dd4bf });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), hullMat);
    body.scale.set(1.2, 0.72, 1.0); g.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), coreMat);
    eye.position.set(0, 0, 0.36); g.add(eye);
    [-0.75, 0.75].forEach(function (rx) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.12), hullMat);
      arm.position.set(rx * 0.6, 0.06, 0); g.add(arm);
      const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 20), ringMat);
      rotor.rotation.x = Math.PI / 2; rotor.position.set(rx, 0.08, 0); g.add(rotor);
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
              if (m.emissive) { m.emissive.setHex(0xea580c); m.emissiveIntensity = 0.38; }
            });
          }
        });
      }
      wrap.add(clone);
    } else {
      wrap.add(createFallback3DDroneMesh(isBoss));
    }
    const prof = getDroneProfile(activeWeaponId);
    wrap.scale.setScalar(isBoss ? prof.bossScale : prof.scale);
    return wrap;
  }

  function onAssetReadyRefresh(ev) {
    if (!active || !ev || !ev.detail) return;
    const key = ev.detail.key;
    const img = document.getElementById('lwb-fps-img');
    if (img && img.getAttribute('data-lw-asset') === key && window.LW && window.LW.weapons) {
      if (ev.detail.status === 'ready') {
        img.src = window.LW.weapons.getAssetURL(key);
        img.style.display = '';
        img.style.opacity = '1';
      } else if (ev.detail.status === 'error') {
        mountFPS2DWeapon(activeWeaponId);
      }
    }
  }

  function mountFPS2DWeapon(weaponId) {
    const anchor = document.getElementById('lwb-fps-anchor');
    const motion = document.getElementById('lwb-fps-motion');
    const spark = document.getElementById('lwb-fps-spark');
    if (!anchor || !motion || !window.LW || !window.LW.weapons) return;

    const hand = window.LW.weapons.getFPSHandData(weaponId);
    anchor.className = 'lw-fps-anchor grip-' + hand.grip + ' gun-' + String(weaponId || '').toLowerCase();

    const imgOpacity = hand.isReady ? '1' : '0';
    const imgStyle = 'opacity:' + imgOpacity + ';' + (hand.filterCSS && hand.filterCSS !== 'none' ? ('filter:' + hand.filterCSS + ' drop-shadow(0 12px 24px rgba(0,0,0,0.72));') : '');

    motion.innerHTML =
      '<img class="lw-fps-img" id="lwb-fps-img" data-lw-asset="' + esc(hand.key) + '" src="' + esc(hand.src) + '" alt="' + esc(weaponId) + '" style="' + imgStyle + (hand.isError ? 'display:none;' : '') + '" />' +
      '<div class="lw-fps-fallback" id="lwb-fps-fallback" data-lw-fallback="' + esc(hand.key) + '" style="display:' + (hand.isError ? 'flex' : 'none') + ';">' + hand.fallbackHTML + '</div>';

    if (spark) {
      const m = getLiveMuzzleScreenPos();
      spark.style.left = m.xPct.toFixed(2) + '%';
      spark.style.top = m.yPct.toFixed(2) + '%';
    }
  }

  function triggerRecoilFX() {
    const grip = (wStats && wStats.grip) || 'pistol';
    if (grip === 'shotgun') {
      recoilKickY = 34; recoilKickX = 18; recoilRot = 6.8; recoilScale = 0.075; pumpDip = 1.0;
      const hud = document.getElementById('lw-battle-hud');
      if (hud && !(window.LW.state && window.LW.state.hideFlashes)) {
        hud.classList.remove('lw-shake'); void hud.offsetWidth; hud.classList.add('lw-shake');
        clearTimeout(shakeTimer);
        shakeTimer = setTimeout(function () { if (hud) hud.classList.remove('lw-shake'); }, 180);
      }
    } else if (grip === 'revolver') {
      recoilKickY = 24; recoilKickX = 0; recoilRot = 4.6; recoilScale = 0.05;
    } else if (grip === 'pistol') {
      recoilKickY = 15; recoilKickX = 0; recoilRot = 2.8; recoilScale = 0.03;
    } else {
      recoilKickY = Math.min(22, recoilKickY + 10);
      recoilKickX = Math.min(16, recoilKickX + 8);
      recoilRot = Math.min(4.5, recoilRot + 2.1);
      recoilScale = Math.min(0.045, recoilScale + 0.02);
    }

    if (wStats && !wStats.suppressed && !(window.LW.state && window.LW.state.hideFlashes)) {
      sparkTimer = grip === 'shotgun' ? 0.07 : 0.042;
    }
  }

  function updateFPSHandVisual(dt, ts) {
    const motion = document.getElementById('lwb-fps-motion');
    const spark = document.getElementById('lwb-fps-spark');
    if (!motion || !wStats) return;

    const damp = Math.min(1, dt * 11.5);
    recoilKickY += (0 - recoilKickY) * damp;
    recoilKickX += (0 - recoilKickX) * damp;
    recoilRot += (0 - recoilRot) * damp;
    recoilScale += (0 - recoilScale) * damp;
    pumpDip += (0 - pumpDip) * Math.min(1, dt * 6.5);

    reloadAlpha += ((isReloading ? 1.0 : 0.0) - reloadAlpha) * Math.min(1, dt * 10);
    adsAlpha += ((isADS ? 1.0 : 0.0) - adsAlpha) * Math.min(1, dt * 14);

    const breathScale = 1 - adsAlpha * 0.65;
    const bobX = Math.sin(ts * 0.0021) * 3.0 * breathScale;
    const bobY = Math.cos(ts * 0.0042) * 2.5 * breathScale;

    const isSideGrip = wStats.grip === 'rifle' || wStats.grip === 'shotgun';
    const adsX = isSideGrip ? (-34 * adsAlpha) : 0;
    const adsY = isSideGrip ? (-16 * adsAlpha) : (-14 * adsAlpha);
    const pumpY = (wStats.grip === 'shotgun' && pumpDip > 0.08) ? Math.sin(pumpDip * Math.PI) * 16 : 0;
    const reloadY = reloadAlpha * 145;
    const reloadRot = reloadAlpha * (isSideGrip ? -18 : -22);

    lastMotionTX = bobX + recoilKickX + adsX;
    lastMotionTY = bobY + recoilKickY + pumpY + adsY + reloadY;
    lastMotionRotDeg = recoilRot + reloadRot;
    lastMotionScale = 1 + recoilScale + adsAlpha * 0.08;

    motion.style.transform =
      'translate3d(' + lastMotionTX.toFixed(1) + 'px,' + lastMotionTY.toFixed(1) + 'px,0) rotate(' + lastMotionRotDeg.toFixed(2) + 'deg) scale(' + lastMotionScale.toFixed(3) + ')';

    if (spark) {
      const m = getLiveMuzzleScreenPos();
      spark.style.left = m.xPct.toFixed(2) + '%';
      spark.style.top = m.yPct.toFixed(2) + '%';
      if (sparkTimer > 0) {
        sparkTimer -= dt;
        const p = Math.max(0, sparkTimer / 0.07);
        spark.style.opacity = String(Math.min(1, p * 1.35));
        spark.style.transform = 'translate(-50%,-50%) scale(' + (0.6 + (1 - p) * 0.65).toFixed(2) + ')';
      } else {
        spark.style.opacity = '0';
      }
    }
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
    } catch (e) { return; }

    arRenderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    stageHost.appendChild(arRenderer.domElement);

    arEnvRT = window.LW.w3d.createStudioEnvironment(arRenderer, arScene, 0.98);
    window.LW.w3d.addStudioLights(arScene, 0.92);

    if (mode === 'SOLO' || mode === 'TRY') {
      try {
        const gltf = await window.LW.w3d.loadGLB('models/drone.glb');
        if (!active) return;
        const raw = gltf.scene.clone(true);
        const wrap = new THREE.Group();
        wrap.add(raw);
        raw.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(raw);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        raw.position.sub(center);
        wrap.scale.setScalar(1.72 / maxDim);
        droneTemplate = wrap;

        drones.forEach(function (d) {
          if (d.mesh && arScene) arScene.remove(d.mesh);
          d.mesh = buildDrone3DMesh(d.isBoss);
          if (arScene) arScene.add(d.mesh);
        });
      } catch (e) {}
    }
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
    const micAlreadyOn = !!(window.LW.net && window.LW.net.micOn);
    const hl = getHudLayout();

    hud.innerHTML =
      '<div id="lwb-3d-host" style="position:absolute;inset:0;z-index:8;pointer-events:none;"></div>' +
      '<div class="lw-drone-layer" id="lwb-entities"></div>' +
      '<div class="lw-fps-layer" id="lwb-fps-layer">' +
      '<div class="lw-fps-anchor grip-pistol" id="lwb-fps-anchor"><div class="lw-fps-motion" id="lwb-fps-motion"></div></div>' +
      '<div class="lw-fps-muzzle-spark" id="lwb-fps-spark"></div>' +
      '</div>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:8px;z-index:20;">' +
      '<button class="lw-hud-interactive" id="lwb-pause" style="width:38px;height:38px;border-radius:50%;background:rgba(10,20,40,0.62);border:2px solid #fff;color:#fff;font-weight:900;cursor:pointer;">||</button>' +
      '<div id="lwb-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">500</div>' +
      '<div class="lw-v-hp-track"><div class="lw-v-hp-fill" id="lwb-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;z-index:20;">' +
      '<button type="button" class="lw-hud-interactive" id="lwb-mode-badge" title="Scoreboard" style="background:rgba(6,16,36,0.85);border:1px solid rgba(56,189,248,0.4);border-left:3px solid #00e676;color:#fff;padding:4px 10px;font-family:var(--lw-font-hud);font-size:11px;font-weight:900;white-space:nowrap;cursor:pointer;">WAVE 1</button>' +
      '<div id="lwb-timer" class="font-hud" style="background:rgba(6,16,36,0.82);padding:4px 10px;font-size:11px;">05:00</div>' +
      (showVoice
        ? '<button class="lw-hud-interactive lw-btn-dark" id="lwb-mic" style="padding:4px 9px;font-size:11px;border-color:' + (micAlreadyOn ? '#00e676' : 'rgba(148,163,184,0.34)') + ';">' + (micAlreadyOn ? '🎙️' : '🔇') + '</button>' +
          '<button class="lw-hud-interactive lw-btn-dark" id="lwb-players-btn" style="padding:4px 9px;font-size:11px;">👥</button>'
        : '') +
      '</div>' +
      '<div style="position:absolute;top:12px;right:16px;display:flex;flex-direction:column;align-items:flex-end;gap:5px;z-index:20;">' +
      '<div id="lwb-ammo-txt" style="font-size:16px;font-weight:900;text-shadow:0 2px 6px #000;"><span id="lwb-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwb-ammo-max">17</span></span></div>' +
      '<div class="lw-ammo-ticks" id="lwb-ammo-ticks"></div></div>' +
      '<div class="lw-crosshair" id="lwb-crosshair"></div>' +
      '<div id="lwb-low-ammo" class="font-hud" style="position:absolute;top:60%;left:50%;transform:translate(-50%,-50%);font-size:13px;font-weight:900;color:#ffffff;text-shadow:0 2px 8px #000;display:none;z-index:18;">LOW AMMO</div>' +
      '<div id="lwb-banner" class="font-hud" style="position:absolute;top:54px;left:50%;transform:translateX(-50%);background:rgba(4,12,28,0.86);border:1px solid #38bdf8;padding:5px 16px;font-size:12px;display:none;z-index:22;white-space:nowrap;"></div>' +
      '<div id="lwb-aim-wrap" style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;">' +
      '<button class="lw-hud-interactive lw-circle-btn" id="lwb-aim">' + esc(t('aim')) + '</button></div>' +
      '<div id="lwb-reload-wrap" style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;">' +
      '<button class="lw-hud-interactive lw-btn-dark" id="lwb-reload" style="padding:8px 13px;font-size:11px;white-space:nowrap;">' + esc(t('reload')) + '</button></div>' +
      '<div style="position:absolute;bottom:24px;right:118px;display:flex;flex-direction:column;gap:6px;z-index:20;">' +
      (hasSecondGun ? '<button class="lw-hud-interactive lw-btn-blue" id="lwb-switch" style="padding:7px 10px;font-size:10px;">SWITCH</button>' : '') +
      (hasGadget ? '<button class="lw-hud-interactive lw-btn-dark" id="lwb-gadget" style="padding:7px 10px;font-size:10px;">' + esc(st.equippedFieldKit.toUpperCase()) + ' (<span id="lwb-gcnt">' + gadgetCharges + '</span>)</button>' : '') +
      '</div>' +
      '<div id="lwb-fire-wrap" style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;">' +
      '<button class="lw-hud-interactive lw-circle-btn" id="lwb-fire">' + esc(t('fire')) + '</button></div>' +
      '<div id="lwb-mute-drawer" class="lw-hud-interactive" style="position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(6,16,36,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:230px;display:none;z-index:30;"></div>' +
      '<div id="lwb-respawn-overlay" class="lw-respawn-overlay">' +
      '<div class="font-hud" style="font-size:18px;color:#f87171;">TAGGED!</div>' +
      '<div id="lwb-respawn-by" style="font-size:13px;color:#e2e8f0;font-weight:800;margin-bottom:4px;"></div>' +
      '<div style="font-size:11px;color:#7dd3fc;font-weight:900;letter-spacing:1.2px;">RESPAWNING IN</div>' +
      '<div class="lw-respawn-num" id="lwb-respawn-num">3</div></div>' +
      '<div id="lwb-tagged-wrap" style="position:fixed;inset:0;z-index:36;display:none;align-items:center;justify-content:center;background:rgba(127,29,29,0.35);pointer-events:none;"></div>';

    hud.classList.add('active');
    mountFPS2DWeapon(activeWeaponId);
    bindHUDControls(hud);
    initAR3DScene();
  }

  function bindHUDControls(hud) {
    document.getElementById('lwb-pause').onclick = function () { openPauseModal(); };
    document.getElementById('lwb-aim').onclick = toggleADS;
    document.getElementById('lwb-reload').onclick = startReload;
    document.getElementById('lwb-mode-badge').onclick = function () {
      muteDrawerOpen = false;
      renderMuteDrawer();
      openLiveMatchScoreboard();
    };

    const fireBtn = document.getElementById('lwb-fire');
    fireBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      firePtrId = e.pointerId; fireSX = e.clientX; fireSY = e.clientY;
      fireStartX = e.clientX; fireStartY = e.clientY;
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
      if (window.LW && window.LW.sfx && typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      ensureDroneBuzz();
      startHoldingFire();
    });
    fireBtn.addEventListener('pointermove', function (e) {
      if (e.pointerId !== firePtrId || !isHoldingFire || isPaused || isDead) return;
      const d = toAppDelta(e.clientX - fireSX, e.clientY - fireSY);
      fireSX = e.clientX; fireSY = e.clientY;
      aimOffYaw = Math.max(-42, Math.min(42, aimOffYaw + d.dx * (isADS ? 0.11 : 0.18)));
      aimOffPitch = Math.max(-36, Math.min(36, aimOffPitch - d.dy * (isADS ? 0.1 : 0.16)));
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

    hud.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      ensureDroneBuzz();
      dragActive = true; dragSX = e.clientX; dragSY = e.clientY;
    });
    hud.addEventListener('pointermove', function (e) {
      if (!dragActive || isPaused) return;
      const d = toAppDelta(e.clientX - dragSX, e.clientY - dragSY);
      aimOffYaw = Math.max(-42, Math.min(42, aimOffYaw + d.dx * 0.18));
      aimOffPitch = Math.max(-36, Math.min(36, aimOffPitch - d.dy * 0.15));
      syncAim();
      dragSX = e.clientX; dragSY = e.clientY;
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
        b.onclick = function () { net.togglePeerMute(this.getAttribute('data-bmute')); renderMuteDrawer(); };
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
      hpFill.style.height = pct + '%'; hpFill.style.background = pct < 30 ? '#ef4444' : '#ffffff';
    }
    const low = curAmmo > 0 && curAmmo <= Math.max(3, Math.ceil(maxAmmo * 0.25));
    const curEl = document.getElementById('lwb-ammo-cur');
    const maxEl = document.getElementById('lwb-ammo-max');
    const ticks = document.getElementById('lwb-ammo-ticks');
    const lowEl = document.getElementById('lwb-low-ammo');
    if (curEl) { curEl.textContent = String(curAmmo); curEl.style.color = low ? '#facc15' : (curAmmo === 0 ? '#ef4444' : '#ffffff'); }
    if (maxEl) maxEl.textContent = String(maxAmmo);
    if (lowEl) { lowEl.style.display = (low || isReloading) && !isDead ? 'block' : 'none'; lowEl.textContent = isReloading ? t('reloading') : t('low_ammo'); }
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
      if (isTryMode) badge.textContent = 'TRY WEAPON';
      else if (mode === 'SOLO') badge.textContent = t('wave') + ' ' + wave + ' ▾';
      else if (mode === 'TEAMS') {
        const tot = getTeamKillTotals();
        badge.innerHTML = '<span style="color:#38bdf8;">A ' + tot.alpha + '</span> - <span style="color:#fb7185;">' + tot.bravo + ' B</span> ▾';
      } else if (mode === 'FFA') badge.textContent = 'KILLS: ' + kills + ' ▾';
      else badge.textContent = mode.replace('_', ' ');
    }

    const tm = document.getElementById('lwb-timer');
    if (tm) {
      const m = String(Math.floor(Math.max(0, matchTimeSec) / 60)).padStart(2, '0');
      const s = String(Math.max(0, matchTimeSec) % 60).padStart(2, '0');
      tm.textContent = m + ':' + s;
    }
  }

  function flashBanner(msg) {
    const el = document.getElementById('lwb-banner');
    if (!el) return;
    el.textContent = msg; el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, 1200);
  }

  function switchActiveGun() {
    const st = window.LW.state;
    const nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId) return;
    clearTimeout(reloadTimer); reloadTimer = null;
    stopHoldingFire(); isReloading = false; reloadAlpha = 0;
    activeWeaponId = nextId;
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag; maxAmmo = wStats.mag;
    ensureScoreEntry(myId, st.name, myTeam, {
      weapon: activeWeaponId,
      finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY'
    });
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    mountFPS2DWeapon(activeWeaponId);

    const prof = getDroneProfile(activeWeaponId);
    drones.forEach(function (d, idx) {
      d.targetDist = d.isBoss ? prof.bossDist : (prof.baseDist + (idx % 2) * prof.spreadDist);
      d.targetScale = d.isBoss ? prof.bossScale : prof.scale;
    });
    updateHUD();
  }

  function toggleADS() {
    if (isDead) return;
    isADS = !isADS; sfxUI('tip');
    const cam = document.getElementById('camera');
    const ch = document.getElementById('lwb-crosshair');
    const btn = document.getElementById('lwb-aim');
    if (cam && needsRealCamera()) cam.style.transform = isADS ? 'scale(' + Math.min(2.4, wStats.zoom) + ')' : 'scale(1)';
    if (ch) ch.classList.toggle('ads', isADS);
    if (btn) btn.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)';
  }

  // असली लाइव बैरल पिक्सेल से ठीक क्रॉसहेयर के केंद्र तक 3D लेज़र बीम
  function spawnAR3DLaserBeam(targetWorldPoint) {
    if (window.LW.state.hideFlashes || !arScene || !arCamera || !window.THREE) return;
    const THREE = window.THREE;
    const trId = window.LW.getGunTracer(activeWeaponId);
    const tr = window.LW.weapons.findTracer(trId);
    const colHex = parseInt(String(tr.color || '#fde68a').replace('#', ''), 16);

    arCamera.updateMatrixWorld(true);
    const m = getLiveMuzzleScreenPos();
    const ndcX = (m.xPct / 100) * 2 - 1;
    const ndcY = -(m.yPct / 100) * 2 + 1;

    const unproj = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(arCamera);
    const rayDir = unproj.sub(arCamera.position).normalize();
    const muzzlePos = arCamera.position.clone().addScaledVector(rayDir, 0.85);

    const endPos = targetWorldPoint
      ? targetWorldPoint.clone()
      : new THREE.Vector3(0, 0, -24).applyMatrix4(arCamera.matrixWorld);
    const dir = endPos.clone().sub(muzzlePos);
    const len = dir.length();
    if (len < 0.1) return;

    const beamLen = Math.min(len, 11.0);
    const boltGeo = new THREE.CylinderGeometry(0.013, 0.013, beamLen, 8);
    boltGeo.rotateX(Math.PI / 2);
    const bolt = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.96 }));
    bolt.position.copy(muzzlePos).addScaledVector(dir.normalize(), beamLen * 0.5);
    bolt.lookAt(endPos);
    arScene.add(bolt);
    arLaserBolts.push({ mesh: bolt, life: 0.09, maxLife: 0.09 });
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
    if (!active || isPaused || isReloading || isDead) return;
    if (curAmmo <= 0) { startReload(); return; }

    curAmmo--; updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);
    triggerRecoilFX();
    if (curAmmo > 0 && curAmmo <= 3 && window.LW.sfx) window.LW.sfx.playLowAmmo();

    const hud = document.getElementById('lw-battle-hud');
    const W = hud ? hud.clientWidth : window.innerWidth;
    const H = hud ? hud.clientHeight : window.innerHeight;
    const cx = W / 2, cy = H / 2;
    let hitPointWorld = null;

    if (mode === 'SOLO' || mode === 'TRY') {
      const prof = getDroneProfile(activeWeaponId);
      let hitAny = false;
      for (let i = drones.length - 1; i >= 0; i--) {
        const d = drones[i];
        if (!d.inFront) continue;
        const baseR = d.isBoss ? prof.bossHitR : prof.hitR;
        const hitRadius = isADS ? baseR + 12 : baseR;
        if (Math.hypot(d.sx - cx, d.sy - cy) <= hitRadius) {
          const isHeadshot = d.sy <= (cy - 8);
          const finalDmg = Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0));
          hitPointWorld = d.worldPos ? d.worldPos.clone() : null;
          d.hp -= finalDmg; d.hitFlash = 0.14; hitAny = true;
          if (isHeadshot) flashBanner('HEADSHOT! ⚡');
          if (d.hp <= 0) {
            triggerExplosionFX(d.sx, d.sy);
            if (window.LW.sfx) window.LW.sfx.playDroneBlast();
            kills++;
            ensureScoreEntry(myId).kills = kills;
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
    } else if (lockedPerson) {
      const isHeadshot = lockedPerson.bbox && (lockedPerson.bbox[1] + (lockedPerson.bbox[3] * 0.22) >= cy);
      const finalDmg = Math.round(wStats.dmg * (isHeadshot ? 1.5 : 1.0));
      if (isHeadshot) flashBanner('HEADSHOT! ⚡');
      if (window.LW.sfx) window.LW.sfx.playHit(false);
      flashBanner('TARGET HIT! -' + finalDmg);
      window.LW.net.broadcast({
        type: 'hit', dmg: finalDmg, shooter: window.LW.state.name, shooterId: myId,
        card: window.LW.state.equippedCard, effect: window.LW.state.equippedEffect,
        weapon: activeWeaponId, finish: window.LW.getGunFinish ? window.LW.getGunFinish(activeWeaponId) : 'FACTORY',
        team: myTeam, mode: mode
      });
    } else if (mode === 'FFA' || mode === 'TEAMS') {
      if (aiBotsFlag) {
        Object.keys(remotePlayers).forEach(function (pid) {
          const rp = remotePlayers[pid];
          if (!rp || !rp.isBot) return;
          if (mode === 'TEAMS' && rp.team === myTeam) return;
          const sx = cx + (rp.yaw - aimYaw) * 11;
          const sy = cy - (rp.pitch - aimPitch) * 10;
          if (Math.hypot(sx - cx, sy - cy) <= (isADS ? 72 : 58)) {
            rp.hp = Math.max(0, rp.hp - wStats.dmg); rp.hitFlash = 0.16;
            if (window.LW.sfx) window.LW.sfx.playHit(rp.hp === 0);
            if (rp.hp === 0) {
              kills++;
              ensureScoreEntry(myId, window.LW.state.name, myTeam).kills++;
              ensureScoreEntry(pid, rp.name, rp.team).deaths++;
              matchCoinsEarned += 15;
              triggerExplosionFX(sx, sy);
              flashBanner('TAGGED ' + rp.name + '!');
              rp.hp = 500;
              updateHUD();
            }
          }
        });
      }
    }

    spawnAR3DLaserBeam(hitPointWorld);
    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire || isDead) return;
    isHoldingFire = true;
    const btn = document.getElementById('lwb-fire');
    if (btn) btn.classList.add('holding');
    fireSingleShot();
    if (wStats && wStats.autoFire) {
      const delay = Math.max(75, Math.round(60000 / wStats.rpm));
      clearInterval(fireInterval);
      fireInterval = setInterval(function () {
        if (isHoldingFire && !isPaused && !isReloading && !isDead) fireSingleShot();
      }, delay);
    }
  }

  function stopHoldingFire() {
    isHoldingFire = false; clearInterval(fireInterval); fireInterval = null;
    const btn = document.getElementById('lwb-fire');
    if (btn) btn.classList.remove('holding');
  }

  function startReload() {
    if (isReloading || isDead || curAmmo === maxAmmo) return;
    isReloading = true; stopHoldingFire();
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start');
    updateHUD();
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(function () {
      reloadTimer = null;
      if (!active || isDead || !isReloading) return;
      curAmmo = maxAmmo; isReloading = false;
      if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done');
      updateHUD();
    }, (wStats ? wStats.reload : 1.8) * 1000);
  }

  function useGadget() {
    if (gadgetCharges <= 0 || isPaused || isDead) return;
    gadgetCharges--;
    const gEl = document.getElementById('lwb-gcnt');
    if (gEl) gEl.textContent = String(gadgetCharges);
    const gType = window.LW.state.equippedFieldKit || 'flashbang';
    const fx = document.getElementById('screen-fx');
    if (gType === 'flashbang') {
      const isBlack = !!window.LW.state.hideFlashes;
      if (window.LW.sfx) window.LW.sfx.playFlashbang(isBlack);
      if (fx) { fx.style.background = isBlack ? '#000000' : '#ffffff'; fx.style.opacity = '0.88'; setTimeout(function () { fx.style.opacity = '0'; }, 650); }
      window.LW.net.broadcast({ type: 'flash', mode: mode, team: myTeam });
    } else if (gType === 'smoke') {
      if (window.LW.sfx) window.LW.sfx.playSmoke();
      if (fx) { fx.style.background = 'rgba(148,163,184,0.85)'; fx.style.opacity = '0.72'; setTimeout(function () { fx.style.opacity = '0'; }, 1800); }
    } else {
      if (window.LW.sfx) window.LW.sfx.playExplosion();
      for (let i = drones.length - 1; i >= 0; i--) {
        drones[i].hp -= 120;
        if (drones[i].hp <= 0) { if (drones[i].mesh && arScene) arScene.remove(drones[i].mesh); drones.splice(i, 1); }
      }
      flashBanner('GRENADE BLAST!');
      if (drones.length === 0 && (mode === 'SOLO' || mode === 'TRY')) { wave++; setTimeout(function () { if (active) spawnDroneWave(); }, 800); }
    }
  }

  function spawnDroneWave() {
    drones.forEach(function (d) { if (d.mesh && arScene) arScene.remove(d.mesh); });
    drones = [];
    const prof = getDroneProfile(activeWeaponId);
    const isBossWave = wave % 3 === 0;
    const count = isBossWave ? 1 : Math.min(4, 1 + Math.floor((wave + 1) / 2));
    for (let i = 0; i < count; i++) {
      const maxH = isBossWave ? (220 + wave * 40) : (60 + wave * 25);
      const startYaw = (i - (count - 1) / 2) * 10 + (Math.random() - 0.5) * 6;
      const startPitch = (Math.random() - 0.5) * 8;
      const dist = isBossWave ? prof.bossDist : (prof.baseDist + (i % 2) * prof.spreadDist);
      const mesh = window.THREE ? buildDrone3DMesh(isBossWave) : null;
      if (mesh && arScene) arScene.add(mesh);
      drones.push({
        id: 'd' + Date.now() + i, yaw: startYaw, pitch: startPitch,
        dist: dist, targetDist: dist,
        targetScale: isBossWave ? prof.bossScale : prof.scale,
        vx: (Math.random() < 0.5 ? -1 : 1) * (5 + wave * 1.15), hp: maxH, maxHp: maxH, isBoss: isBossWave,
        bob: Math.random() * Math.PI * 2, shotCD: 2.5 + Math.random() * 1.6, hitFlash: 0, mesh: mesh,
        worldPos: window.THREE ? new window.THREE.Vector3() : null, sx: 0, sy: 0, inFront: true
      });
    }
    updateHUD();
  }

  function startRespawnCountdown(attacker) {
    if (isDead || !active) return;
    isDead = true; isReloading = false; isADS = false; stopHoldingFire();
    clearTimeout(reloadTimer); reloadTimer = null;
    ensureScoreEntry(myId, window.LW.state.name, myTeam).deaths++;

    const evtId = myId + '-' + Date.now();
    if (window.LW.net) {
      window.LW.net.broadcast({
        type: 'player_killed', eventId: evtId,
        victimId: myId, victimName: window.LW.state.name, victimTeam: myTeam,
        killerId: attacker && attacker.id ? attacker.id : null,
        killerName: attacker && attacker.name ? attacker.name : 'RIVAL',
        killerTeam: attacker && attacker.team ? attacker.team : (myTeam === 'ALPHA' ? 'BRAVO' : 'ALPHA')
      });
    }
    if (attacker && attacker.id && attacker.isBot) ensureScoreEntry(attacker.id, attacker.name, attacker.team).kills++;

    respawnLeft = 3;
    const ov = document.getElementById('lwb-respawn-overlay');
    const numEl = document.getElementById('lwb-respawn-num');
    const byEl = document.getElementById('lwb-respawn-by');
    if (byEl) byEl.textContent = attacker && attacker.name ? ('BY ' + attacker.name) : '';
    if (numEl) numEl.textContent = String(respawnLeft);
    if (ov) ov.classList.add('active');
    updateHUD();

    clearInterval(respawnTimer);
    respawnTimer = setInterval(function () {
      if (!active || isPaused) return;
      respawnLeft--;
      if (respawnLeft <= 0) {
        clearInterval(respawnTimer); respawnTimer = null;
        isDead = false; hp = maxHP; curAmmo = maxAmmo; isReloading = false;
        if (ov) ov.classList.remove('active');
        flashBanner('RESPAWNED!'); updateHUD();
      } else if (numEl) { numEl.textContent = String(respawnLeft); }
    }, 1000);
  }

  function applyDamageToMe(dmg, attacker) {
    if (isTryMode || isDead) return;
    hp = Math.max(0, hp - dmg);
    const fx = document.getElementById('screen-fx');
    if (fx && !window.LW.state.hideFlashes) { fx.style.background = 'rgba(239,68,68,0.45)'; fx.style.opacity = '0.85'; setTimeout(function () { fx.style.opacity = '0'; }, 140); }
    updateHUD();
    if (hp <= 0) {
      if (isRespawnMode()) startRespawnCountdown(attacker);
      else {
        if (attacker && window.LW.ranks) {
          const tw = document.getElementById('lwb-tagged-wrap');
          if (tw) { tw.innerHTML = window.LW.ranks.getTagBannerHTML(attacker.name, attacker.card, attacker.effect, attacker.weapon); tw.style.display = 'flex'; }
        }
        setTimeout(function () { finishMatch(false); }, 1200);
      }
    }
  }

  function updateARCameraAndBolts(dt, hudW, hudH) {
    if (!arRenderer || !arScene || !arCamera || !window.THREE) return;
    const aspect = (hudW || window.innerWidth) / Math.max(1, hudH || window.innerHeight);
    if (Math.abs(arCamera.aspect - aspect) > 0.01) { arCamera.aspect = aspect; arRenderer.setSize(hudW, hudH); }

    const targetFov = isADS ? Math.max(28, 56 / Math.min(2.2, wStats.zoom)) : 56;
    arCamera.fov += (targetFov - arCamera.fov) * Math.min(1, dt * 14);
    arCamera.updateProjectionMatrix();
    arCamera.rotation.y = window.THREE.MathUtils.degToRad(-aimYaw);
    arCamera.rotation.x = window.THREE.MathUtils.degToRad(aimPitch);

    for (let i = arLaserBolts.length - 1; i >= 0; i--) {
      const b = arLaserBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        arScene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); arLaserBolts.splice(i, 1);
      } else { b.mesh.material.opacity = b.life / b.maxLife; }
    }

    arCamera.updateMatrixWorld(true);
    arRenderer.render(arScene, arCamera);
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000 || 0.016);
    lastFrameTs = ts;

    if (!isPaused) {
      updateFPSHandVisual(dt, ts);
      updateDroneBuzz(ts);

      const layer = document.getElementById('lwb-entities');
      const hud = document.getElementById('lw-battle-hud');
      if (layer && hud) {
        const hudW = hud.clientWidth || window.innerWidth;
        const hudH = hud.clientHeight || window.innerHeight;
        const cx = hudW / 2, cy = hudH / 2;
        const ch = document.getElementById('lwb-crosshair');
        let anyLock = lockedPerson ? true : false;

        if (isHoldingFire && !isDead && (mode === 'SOLO' || mode === 'TRY')) {
          let bestD = null, bestDist = 135;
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
        }

        if (mode === 'SOLO' || mode === 'TRY') {
          let overlayHTML = '';
          const THREE = window.THREE;
          const proj = THREE ? new THREE.Vector3() : null;
          const prof = getDroneProfile(activeWeaponId);

          for (let i = 0; i < drones.length; i++) {
            const d = drones[i];
            d.bob += dt * 3.1; d.yaw += d.vx * dt;
            if (d.yaw > 38) { d.yaw = 38; d.vx = -Math.abs(d.vx); }
            if (d.yaw < -38) { d.yaw = -38; d.vx = Math.abs(d.vx); }
            if (d.hitFlash > 0) d.hitFlash -= dt;

            if (typeof d.targetDist === 'number') d.dist += (d.targetDist - d.dist) * Math.min(1, dt * 3.2);
            if (d.mesh && typeof d.targetScale === 'number') {
              const cs = d.mesh.scale.x + (d.targetScale - d.mesh.scale.x) * Math.min(1, dt * 3.2);
              d.mesh.scale.setScalar(cs);
            }

            if (THREE && d.worldPos) {
              const yRad = THREE.MathUtils.degToRad(d.yaw);
              const pRad = THREE.MathUtils.degToRad(d.pitch);
              d.worldPos.set(Math.sin(yRad) * Math.cos(pRad) * d.dist, Math.sin(pRad) * d.dist + Math.sin(d.bob) * 0.35, -Math.cos(yRad) * Math.cos(pRad) * d.dist);
              if (d.mesh) { d.mesh.position.copy(d.worldPos); d.mesh.lookAt(0, d.worldPos.y * 0.6, 0); d.mesh.rotation.z = Math.sin(d.bob * 0.7) * 0.08; }
              if (arCamera && proj) {
                arCamera.updateMatrixWorld(true); proj.copy(d.worldPos).project(arCamera);
                d.inFront = proj.z < 1.0; d.sx = (proj.x * 0.5 + 0.5) * hudW; d.sy = (-proj.y * 0.5 + 0.5) * hudH;
              }
            } else {
              d.inFront = true; d.sx = cx + (d.yaw - aimYaw) * 11; d.sy = cy - (d.pitch - aimPitch) * 10 + Math.sin(d.bob) * 10;
            }

            const isVisible = d.inFront && d.sx >= 24 && d.sx <= (hudW - 24) && d.sy >= 42 && d.sy <= (hudH - 42);
            if (isVisible) {
              const rCheck = isADS ? (d.isBoss ? prof.bossHitR + 12 : prof.hitR + 12) : (d.isBoss ? prof.bossHitR : prof.hitR);
              if (Math.hypot(d.sx - cx, d.sy - cy) <= rCheck) anyLock = true;
              d.shotCD -= dt;
              if (d.shotCD <= 0) { d.shotCD = d.isBoss ? 1.8 : 2.6 + Math.random() * 1.4; if (window.LW.sfx) window.LW.sfx.playDroneShot(); applyDamageToMe(d.isBoss ? 28 : 16, null); }
              const hpPct = Math.max(0, (d.hp / d.maxHp) * 100).toFixed(0);
              const barOffset = d.isBoss ? 70 : (wStats.grip === 'shotgun' ? 62 : 46);
              overlayHTML +=
                '<div style="position:absolute;left:' + d.sx.toFixed(1) + 'px;top:' + (d.sy - barOffset).toFixed(1) + 'px;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none;">' +
                '<div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:10px solid #ef4444;margin-bottom:3px;filter:drop-shadow(0 0 4px #ef4444);"></div>' +
                '<div class="lw-drone-hp-bg" style="width:' + (d.isBoss ? 92 : 68) + 'px;"><div class="lw-drone-hp-fill" style="width:' + hpPct + '%;background:' + (d.isBoss ? '#f97316' : '#ef4444') + ';"></div></div></div>';
            } else {
              const dx = d.inFront ? (d.sx - cx) : -(d.sx - cx);
              const dy = d.inFront ? (d.sy - cy) : -(d.sy - cy);
              const ang = Math.atan2(dy, dx);
              const edgeX = Math.max(28, Math.min(hudW - 28, cx + Math.cos(ang) * (hudW * 0.44)));
              const edgeY = Math.max(54, Math.min(hudH - 54, cy + Math.sin(ang) * (hudH * 0.4)));
              overlayHTML += '<div style="position:absolute;left:' + edgeX.toFixed(1) + 'px;top:' + edgeY.toFixed(1) + 'px;transform:translate(-50%,-50%) rotate(' + (ang * 180 / Math.PI + 90).toFixed(0) + 'deg);width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-bottom:16px solid #ef4444;filter:drop-shadow(0 0 8px #ef4444);pointer-events:none;"></div>';
            }
          }
          layer.innerHTML = overlayHTML;
        } else if (aiBotsFlag && (mode === 'FFA' || mode === 'TEAMS')) {
          let html = '';
          Object.keys(remotePlayers).forEach(function (pid) {
            const rp = remotePlayers[pid];
            if (!rp || !rp.isBot) return;
            rp.bobPhase += dt * 3.8; rp.yaw += rp.vx * dt;
            if (rp.yaw > 32 || rp.yaw < -32) rp.vx *= -1;
            if (mode !== 'TEAMS' || rp.team !== myTeam) {
              rp.botShotCD -= dt;
              if (rp.botShotCD <= 0 && !isDead) {
                rp.botShotCD = 2.6 + Math.random() * 1.1;
                if (window.LW.sfx) window.LW.sfx.playShot(rp.weapon || 'kronos', false);
                applyDamageToMe(22, { id: pid, isBot: true, name: rp.name, team: rp.team, card: 'GRID', effect: 'SCANLINE', weapon: rp.weapon });
              }
            }
            if (rp.hitFlash > 0) rp.hitFlash -= dt;
            const rawX = cx + (rp.yaw - aimYaw) * 11;
            const rawY = cy - (rp.pitch - aimPitch) * 10 + Math.sin(rp.bobPhase) * 6;
            if (rawX >= -20 && rawX <= (hudW + 20) && rawY >= -20 && rawY <= (hudH + 40)) {
              if ((mode !== 'TEAMS' || rp.team !== myTeam) && Math.hypot(rawX - cx, rawY - cy) <= (isADS ? 72 : 58)) anyLock = true;
              const gunMini = window.LW.weapons ? window.LW.weapons.getWeaponSVG(rp.weapon || 'kronos', { finish: rp.finish || 'FACTORY' }) : '';
              html += '<div style="position:absolute;left:' + rawX.toFixed(1) + 'px;top:' + rawY.toFixed(1) + 'px;width:138px;transform:translate(-50%,-50%);' + (rp.hitFlash > 0 ? 'filter:brightness(2);' : '') + 'display:flex;flex-direction:column;align-items:center;">' +
                '<div style="background:rgba(4,12,28,0.86);border:1px solid ' + (rp.team === 'BRAVO' ? '#f43f5e' : '#38bdf8') + ';padding:2px 8px;font-size:10px;font-weight:900;margin-bottom:2px;">' + esc(rp.name) + '</div>' +
                '<div class="lw-drone-hp-bg" style="width:82px;margin-bottom:4px;"><div class="lw-drone-hp-fill" style="width:' + Math.max(0, (rp.hp / 500) * 100).toFixed(0) + '%;background:' + (rp.team === 'BRAVO' ? '#fb7185' : '#00e676') + ';"></div></div>' +
                getFighterAvatarSVG(rp.team === 'BRAVO' ? '#fb7185' : '#38bdf8', gunMini) + '</div>';
            }
          });
          layer.innerHTML = html;
        } else {
          layer.innerHTML = '';
        }

        if (ch) ch.classList.toggle('locked', anyLock);
        updateARCameraAndBolts(dt, hudW, hudH);
      }
    }
    rafId = requestAnimationFrame(gameLoop);
  }

  function onOrientation(e) {
    if (!active || isPaused || typeof e.alpha !== 'number') return;
    const screenAngle = (screen.orientation && screen.orientation.angle != null) ? screen.orientation.angle : (window.orientation || 0);
    let currentYaw = e.alpha, currentPitch = 0;
    if (screenAngle === 90) currentPitch = (e.gamma != null && Math.abs(e.gamma) < 85) ? e.gamma : 0;
    else if (screenAngle === 270 || screenAngle === -90) currentPitch = (e.gamma != null && Math.abs(e.gamma) < 85) ? -e.gamma : 0;
    else currentPitch = e.beta != null ? (e.beta - 90) : 0;
    if (baseYaw === null || basePitch === null) { baseYaw = currentYaw; basePitch = currentPitch; }
    let dY = currentYaw - baseYaw;
    if (dY > 180) dY -= 360;
    if (dY < -180) dY += 360;
    gyroYaw = Math.max(-44, Math.min(44, -dY * 2.35));
    gyroPitch = Math.max(-30, Math.min(30, (currentPitch - basePitch) * 1.9));
    syncAim();
  }

  function onMotion(e) {
    if (!active || isPaused || isDead || !window.LW.state.flickReload) return;
    const acc = e.accelerationIncludingGravity;
    if (acc && (Math.abs(acc.y) > 22 || Math.abs(acc.x) > 24)) {
      const now = Date.now();
      if (now - lastMotionReload > 900) { lastMotionReload = now; startReload(); }
    }
  }

  async function initCamera() {
    const cam = document.getElementById('camera');
    if (!cam) return;
    if (!needsRealCamera()) { cam.srcObject = null; cam.classList.remove('active'); return; }
    window.LW._inPermissionPrompt = true;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        cam.srcObject = camStream; cam.classList.add('active');
      }
    } catch (e) { cam.classList.remove('active'); }
    finally { setTimeout(function () { window.LW._inPermissionPrompt = false; }, 350); }
  }

  async function initPersonAI() {
    if ((mode !== 'FFA' && mode !== 'TEAMS') || typeof window.cocoSsd === 'undefined') return;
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
      if (!active || !data) return;
      if (data.type === 'hit') {
        if (mode === 'TEAMS' && data.team === myTeam) return;
        ensureScoreEntry(data.shooterId || pid, data.shooter, data.team, {
          weapon: data.weapon, finish: data.finish, card: data.card, effect: data.effect
        });
        if (data.mode === 'FFA' || data.team !== myTeam) {
          applyDamageToMe(data.dmg || 20, { id: data.shooterId || pid, name: data.shooter, team: data.team, card: data.card, effect: data.effect, weapon: data.weapon });
        }
      } else if (data.type === 'player_killed') {
        if (data.eventId && seenKillEvents[data.eventId]) return;
        if (data.eventId) seenKillEvents[data.eventId] = true;
        if (data.killerId) {
          const ks = ensureScoreEntry(data.killerId, data.killerName, data.killerTeam);
          ks.kills++;
          if (data.killerId === myId) { kills = ks.kills; matchCoinsEarned += 15; flashBanner('TAGGED ' + (data.victimName || 'ENEMY') + '!'); }
        }
        if (data.victimId) ensureScoreEntry(data.victimId, data.victimName, data.victimTeam).deaths++;
        updateHUD();
      } else if (data.type === 'flash') {
        const fx = document.getElementById('screen-fx');
        const isBlack = !!window.LW.state.hideFlashes;
        if (window.LW.sfx) window.LW.sfx.playFlashbang(isBlack);
        if (fx) { fx.style.background = isBlack ? '#000' : '#fff'; fx.style.opacity = '0.9'; setTimeout(function () { fx.style.opacity = '0'; }, 750); }
      }
    });
  }

  function openPauseModal() {
    isPaused = true; stopHoldingFire(); sfxUI('back');
    const st = window.LW.state;
    const old = document.getElementById('lw-pause-modal');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.id = 'lw-pause-modal'; wrap.className = 'lw-modal-overlay'; wrap.style.zIndex = '60';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:600px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">' +
      '<div style="display:flex;flex-direction:column;justify-content:space-between;">' +
      '<div><div style="font-size:11px;color:#38bdf8;font-weight:900;letter-spacing:1px;">' + esc(mode.replace('_', ' ')) + '</div>' +
      '<div class="font-hud" style="font-size:30px;font-weight:900;">' + esc(t('paused')) + '</div>' +
      '<div style="font-size:12px;color:#cbd5e1;font-weight:700;margin-top:4px;">' + (isTryMode ? 'PRACTICE MODE' : (mode === 'SOLO' ? ('NEXT BONUS • WAVE ' + (wave + 1)) : '5 MIN • 3s RESPAWN')) + '</div></div>' +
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
      '<div class="lw-toggle ' + (st.flickReload ? 'on' : '') + '" id="lwp-flk"><div class="lw-toggle-knob"></div></div></div></div></div>';
    document.body.appendChild(wrap);
    document.getElementById('lwp-resume').onclick = function () { sfxUI('continue'); wrap.remove(); isPaused = false; if (window.LW.sfx && window.LW.sfx.unlock) window.LW.sfx.unlock(); ensureDroneBuzz(); };
    document.getElementById('lwp-exit').onclick = function () { sfxUI('back'); wrap.remove(); finishMatch(false, true); };
    document.getElementById('lwp-rec').onclick = function () { sfxUI('tip'); recoilKickY = 0; recoilKickX = 0; recoilRot = 0; wrap.remove(); isPaused = false; };
    document.getElementById('lwp-rst').onclick = function () { sfxUI('tip'); baseYaw = null; basePitch = null; gyroYaw = 0; gyroPitch = 0; aimOffYaw = 0; aimOffPitch = 0; syncAim(); wrap.remove(); isPaused = false; };
    document.getElementById('lwp-snd').onclick = function () { st.sound = !st.sound; this.classList.toggle('on', st.sound); window.LW.save(); if (st.sound) { sfxUI('toggle_on'); ensureDroneBuzz(); } else { stopDroneBuzz(); } };
    document.getElementById('lwp-flk').onclick = function () { st.flickReload = !st.flickReload; this.classList.toggle('on', st.flickReload); window.LW.save(); sfxUI(st.flickReload ? 'toggle_on' : 'toggle_off'); };
  }

  function cleanup() {
    active = false; isPaused = false; isHoldingFire = false; isDead = false;
    firePtrId = null; muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    clearInterval(fireInterval); clearInterval(clockInt); clearInterval(aiTimer); clearInterval(respawnTimer);
    clearTimeout(shakeTimer); clearTimeout(reloadTimer); respawnTimer = null; reloadTimer = null;
    stopDroneBuzz();
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('devicemotion', onMotion);
    window.removeEventListener('lw:asset-ready', onAssetReadyRefresh);
    if (window.LW.standings && typeof window.LW.standings.closeMatchScoreboard === 'function') {
      window.LW.standings.closeMatchScoreboard();
    }
    arLaserBolts.forEach(function (b) { if (arScene) arScene.remove(b.mesh); if (b.mesh.geometry) b.mesh.geometry.dispose(); if (b.mesh.material) b.mesh.material.dispose(); });
    arLaserBolts.length = 0;
    drones.forEach(function (d) { if (d.mesh && arScene) arScene.remove(d.mesh); });
    drones = [];
    if (arEnvRT && arEnvRT.dispose) { try { arEnvRT.dispose(); } catch (e) {} arEnvRT = null; }
    if (arRenderer) { try { arRenderer.dispose(); } catch (e) {} if (arRenderer.domElement && arRenderer.domElement.parentNode) arRenderer.domElement.remove(); arRenderer = null; }
    arScene = null; arCamera = null;
    if (camStream) { camStream.getTracks().forEach(function (tr) { tr.stop(); }); camStream = null; }
    const cam = document.getElementById('camera');
    if (cam) { cam.srcObject = null; cam.classList.remove('active'); cam.style.transform = 'scale(1)'; }
    const hud = document.getElementById('lw-battle-hud');
    if (hud) { hud.classList.remove('active'); hud.classList.remove('lw-shake'); hud.innerHTML = ''; }
    const pm = document.getElementById('lw-pause-modal');
    if (pm) pm.remove();
  }

  function finishMatch(won, bankedExit) {
    if (!active) return;
    const prevMode = mode, wasTry = isTryMode, prevBots = aiBotsFlag, fWave = wave, fKills = kills, fCoins = matchCoinsEarned;
    const snapScores = Object.keys(scores).map(function (k) { return Object.assign({}, scores[k]); });
    snapScores.sort(function (a, b) { return b.kills - a.kills || a.deaths - b.deaths; });
    const teamTotals = getTeamKillTotals();
    const myRank = Math.max(1, snapScores.findIndex(function (x) { return x.id === myId; }) + 1);
    const endPayload = buildScoreboardPayload(won ? 'VICTORY' : (bankedExit ? 'MATCH SAVED' : 'DEFEAT'));

    cleanup();
    if (wasTry) { if (window.LW.lobby) window.LW.lobby.open('HOME'); return; }

    let didWin = !!won, subtitle = '';
    if (prevMode === 'FFA' && !bankedExit) { didWin = myRank === 1; subtitle = 'RANK #' + myRank + ' OF ' + snapScores.length; }
    else if (prevMode === 'TEAMS' && !bankedExit) { didWin = myTeam === 'ALPHA' ? (teamTotals.alpha >= teamTotals.bravo) : (teamTotals.bravo > teamTotals.alpha); subtitle = 'ALPHA ' + teamTotals.alpha + ' - ' + teamTotals.bravo + ' BRAVO'; }
    endPayload.resultText = didWin ? 'VICTORY' : (bankedExit ? 'MATCH SAVED' : 'DEFEAT');

    let totalBonus = fCoins;
    if (didWin) totalBonus += 45; else if (bankedExit && fKills > 0) totalBonus += 15;
    if (totalBonus > 0) window.LW.addCoins(totalBonus);
    const res = window.LW.recordMatchResult({ won: didWin || (bankedExit && fWave >= 2), kills: fKills, wave: fWave, waveCleared: Math.max(0, fWave - 1) });
    sfxUI(didWin || bankedExit ? 'wheel_win' : 'back');

    function openResultSummary() {
      const wrap = document.createElement('div');
      wrap.id = 'lw-result-modal'; wrap.className = 'lw-modal-overlay'; wrap.style.zIndex = '98500';
      wrap.innerHTML =
        '<div class="lw-modal-box" style="max-width:460px;text-align:center;">' +
        '<div class="font-hud" style="font-size:30px;font-weight:900;color:' + (didWin || bankedExit ? '#00e676' : '#f87171') + ';margin-bottom:4px;">' + esc(didWin ? t('victory') : (bankedExit ? 'MATCH SAVED' : t('defeat'))) + '</div>' +
        (subtitle ? '<div style="font-size:12px;color:#7dd3fc;font-weight:900;margin-bottom:8px;">' + esc(subtitle) + '</div>' : '') +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;">' +
        '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">TAGS</div><div class="font-hud" style="font-size:20px;">' + fKills + '</div></div>' +
        '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:20px;color:#facc15;">+' + totalBonus + '</div></div>' +
        '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:20px;color:#38bdf8;">+' + res.xpAdded + '</div></div></div>' +
        '<div style="display:flex;gap:10px;justify-content:center;margin-top:14px;">' +
        '<button class="lw-btn-dark" id="lwr-home" style="flex:1;">' + esc(t('home')) + '</button>' +
        '<button class="lw-btn-green" id="lwr-again" style="flex:1;">' + esc(t('play_again')) + '</button></div></div>';
      document.body.appendChild(wrap);
      document.getElementById('lwr-home').onclick = function () { sfxUI('back'); wrap.remove(); if (window.LW.lobby) window.LW.lobby.open('HOME'); };
      document.getElementById('lwr-again').onclick = function () { sfxUI('play'); wrap.remove(); start(prevMode, { aiBots: prevBots, matchMinutes: 5 }); };
    }

    // मैच समाप्त होने पर सभी को 2-साइड टीम स्कोरबोर्ड दिखाएँ, फिर रिज़ल्ट समरी पर भेजें
    if (window.LW.standings && typeof window.LW.standings.showMatchScoreboard === 'function' && (prevMode === 'FFA' || prevMode === 'TEAMS')) {
      window.LW.standings.showMatchScoreboard(endPayload, { isEnd: true, buttonLabel: t('done') || 'CONTINUE', onContinue: openResultSummary });
    } else {
      openResultSummary();
    }
  }

  function start(matchMode, opts) {
    const o = opts || {};
    cleanup();
    const lobby = document.getElementById('lw-lobby-v2');
    if (lobby) lobby.classList.remove('active');
    active = true; isTryMode = matchMode === 'TRY'; mode = isTryMode ? 'TRY' : (matchMode || 'SOLO');
    isPaused = false; isReloading = false; isADS = false; isDead = false; aiBotsFlag = !!o.aiBots;

    const rInfo = window.LW.lobby ? window.LW.lobby.getRoomInfo() : { team: 'ALPHA' };
    myTeam = rInfo.team || 'ALPHA';
    myId = (window.LW.net && window.LW.net.peer && window.LW.net.peer.id) || (window.LW.state && window.LW.state.id) || 'me';

    wave = 1; kills = 0; matchCoinsEarned = 0; hp = 500; maxHP = 500; gadgetCharges = 2;
    matchTimeSec = isRespawnMode() ? ((Number(o.matchMinutes) || 5) * 60) : 180;

    baseYaw = null; basePitch = null; gyroYaw = 0; gyroPitch = 0; aimOffYaw = 0; aimOffPitch = 0; aimYaw = 0; aimPitch = 0;
    recoilKickY = 0; recoilKickX = 0; recoilRot = 0; recoilScale = 0; pumpDip = 0; reloadAlpha = 0; adsAlpha = 0; sparkTimer = 0;
    lastMotionTX = 0; lastMotionTY = 0; lastMotionRotDeg = 0; lastMotionScale = 1;
    lockedPerson = null; remotePlayers = {}; lastBuzzCheckTs = 0;

    activeWeaponId = o.weaponId || window.LW.state.equippedWeapon || 'spark9';
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag; maxAmmo = wStats.mag;

    initScoreboard();

    if (aiBotsFlag && (mode === 'FFA' || mode === 'TEAMS')) {
      const peers = window.LW.net && window.LW.net.peersInfo ? Object.keys(window.LW.net.peersInfo) : [];
      if (mode === 'FFA') {
        const needed = Math.max(0, 4 - (1 + peers.length));
        for (let i = 0; i < needed; i++) {
          const bid = 'bot_ffa_' + (i + 1), bName = 'BOT_' + (i + 1), bWep = i % 2 === 0 ? 'kronos' : 'blitz5';
          remotePlayers[bid] = { isBot: true, name: bName, weapon: bWep, finish: 'FACTORY', team: 'BRAVO', yaw: (i - 1) * 14, pitch: 0, vx: (i % 2 === 0 ? 10 : -10), hp: 500, bobPhase: i, botShotCD: 2.8 + i * 0.6, hitFlash: 0 };
          ensureScoreEntry(bid, bName, 'BRAVO', { weapon: bWep, card: 'GRID', effect: 'SCANLINE' });
        }
      } else {
        let aCnt = myTeam === 'ALPHA' ? 1 : 0, bCnt = myTeam === 'BRAVO' ? 1 : 0;
        peers.forEach(function (pid) { if (window.LW.net.peersInfo[pid] && window.LW.net.peersInfo[pid].team === 'BRAVO') bCnt++; else aCnt++; });
        let bIdx = 1;
        while (bCnt < 3) {
          const bid = 'bot_b_' + (bIdx++), bName = 'BRAVO_BOT' + (bIdx - 1);
          remotePlayers[bid] = { isBot: true, name: bName, weapon: 'kronos', finish: 'FACTORY', team: 'BRAVO', yaw: (bIdx - 2) * 16, pitch: 0, vx: 11 * (bIdx % 2 === 0 ? 1 : -1), hp: 500, bobPhase: bIdx, botShotCD: 2.7 + bIdx * 0.4, hitFlash: 0 };
          ensureScoreEntry(bid, bName, 'BRAVO', { weapon: 'kronos', card: 'STATIC', effect: 'SHOCKWAVE' }); bCnt++;
        }
        while (aCnt < 3) { ensureScoreEntry('bot_a_' + (bIdx++), 'ALLY_BOT' + (bIdx - 1), 'ALPHA', { weapon: 'blitz5', card: 'FIELD_DAY' }); aCnt++; }
      }
    }

    if (window.LW && window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') window.LW.ui.forceLandscapeLock();
    ensureHUD(); updateHUD(); initCamera(); bindNetData(); initPersonAI();

    if (mode === 'SOLO' || mode === 'TRY') spawnDroneWave();

    window.addEventListener('deviceorientation', onOrientation);
    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('lw:asset-ready', onAssetReadyRefresh);
    clockInt = setInterval(function () {
      if (!active || isPaused || isTryMode) return;
      matchTimeSec--; updateHUD();
      if (matchTimeSec <= 0) finishMatch(mode === 'SOLO', false);
    }, 1000);
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  window.LW = window.LW || {};
  window.LW.combat = { start: start, stop: cleanup };
})();