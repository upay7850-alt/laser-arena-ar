/* combat_fx.js - Laser Arena AR v4.0.4 (AR Laser Beams, 3D Drone GLB, Spatial Buzz, Throw Arc/Fuse FX, Smoke Screen & HUD SVGs) */
(function () {
  const CROSSHAIR_X_FRAC = 0.50;
  const CROSSHAIR_Y_FRAC = 0.46;

  let droneTemplate = null;
  let droneLoadPromise = null;

  let buzzCtx = null;
  let buzzOsc = null;
  let buzzGain = null;
  let buzzFilter = null;
  let buzzPanner = null;
  let lastBuzzCheckTs = 0;

  let activeThrowTimers = [];
  let activeThrowRAFs = [];
  let smokeCloudEl = null;

  const HUD_SVGS = {
    aim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    reload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L14.5 9.5H20L15.5 13.5L17.5 21L12 16.5L6.5 21L8.5 13.5L4 9.5H9.5L12 2Z" opacity="0.24"/><path d="M8 20v-7l2-5V3h4v5l2 5v7H8zm2-9h4v7h-4v-7z"/></svg>'
  };

  function spawnScreenLaserBeam(endXPx, endYPx, startPos, activeWeaponId, customColor) {
    if (window.LW && window.LW.state && window.LW.state.hideFlashes) return;
    const hud = document.getElementById('lw-battle-hud');
    if (!hud || !startPos) return;

    const isEnemy = !!customColor;
    const isShotgun = !isEnemy && String(activeWeaponId || '').toLowerCase() === 'breaker';
    let beamCol = customColor;
    let beamColAlt = null;

    if (!beamCol) {
      const trId = window.LW.getGunTracer ? window.LW.getGunTracer(activeWeaponId) : 'COBALT';
      const tr = window.LW.weapons ? window.LW.weapons.findTracer(trId) : { color: '#38bdf8' };
      beamCol = (tr && tr.color && tr.id !== 'NONE') ? tr.color : '#38bdf8';
      beamColAlt = (tr && tr.colorAlt && tr.id !== 'NONE') ? tr.colorAlt : null;
    }

    const beamH = isEnemy ? 3 : (isShotgun ? 7 : 4);
    const impSize = isEnemy ? 12 : (isShotgun ? 20 : 14);
    const dx = endXPx - startPos.xPx;
    const dy = endYPx - startPos.yPx;
    const len = Math.max(14, Math.hypot(dx, dy));
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;

    const beam = document.createElement('div');
    beam.className = 'lw-laser-beam';
    beam.style.setProperty('--lw-beam-color', beamCol);
    beam.style.left = startPos.xPx.toFixed(1) + 'px';
    beam.style.top = (startPos.yPx - beamH * 0.5).toFixed(1) + 'px';
    beam.style.width = len.toFixed(1) + 'px';
    beam.style.height = beamH + 'px';
    if (beamColAlt) {
      beam.style.background = 'linear-gradient(90deg, #ffffff 0%, ' + beamCol + ' 26%, ' + beamColAlt + ' 68%, #ffffff 100%)';
    }
    if (isShotgun) {
      beam.style.boxShadow = '0 0 10px ' + beamCol + ', 0 0 22px ' + beamCol;
    }
    beam.style.transform = 'rotate(' + deg.toFixed(2) + 'deg)';
    hud.appendChild(beam);

    const imp = document.createElement('div');
    imp.className = 'lw-laser-impact';
    imp.style.setProperty('--lw-beam-color', beamColAlt || beamCol);
    imp.style.width = impSize + 'px';
    imp.style.height = impSize + 'px';
    imp.style.left = endXPx.toFixed(1) + 'px';
    imp.style.top = endYPx.toFixed(1) + 'px';
    hud.appendChild(imp);

    setTimeout(function () {
      if (beam.parentNode) beam.remove();
      if (imp.parentNode) imp.remove();
    }, isShotgun ? 180 : 160);
  }

  function spawnDroneEnemyLaser(sx, sy, hudW, hudH) {
    spawnScreenLaserBeam(hudW * 0.5, hudH * 0.72, { xPx: sx, yPx: sy }, null, '#ef4444');
  }

  function triggerExplosionFX(px, py) {
    const layer = document.getElementById('lwb-entities');
    if (!layer) return;
    const ring = document.createElement('div');
    ring.style.cssText =
      'position:absolute;left:' + px + 'px;top:' + py +
      'px;width:96px;height:96px;border-radius:50%;' +
      'background:radial-gradient(circle,#fff 0%,#facc15 35%,#f97316 65%,transparent 75%);' +
      'pointer-events:none;animation:lwExplode 0.36s ease-out forwards;';
    layer.appendChild(ring);
    setTimeout(function () { if (ring.parentNode) ring.remove(); }, 380);
  }

  function trackTimeout(fn, ms) {
    const id = setTimeout(function () {
      const idx = activeThrowTimers.indexOf(id);
      if (idx !== -1) activeThrowTimers.splice(idx, 1);
      fn();
    }, ms);
    activeThrowTimers.push(id);
    return id;
  }

  function showSmokeCloud(px, py, hudW, hudH, durationMs) {
    const hud = document.getElementById('lw-battle-hud');
    if (!hud) return;
    if (smokeCloudEl && smokeCloudEl.parentNode) smokeCloudEl.remove();
    const el = document.createElement('div');
    el.className = 'lw-smoke-cloud';
    const sx = Math.max(15, Math.min(85, (px / Math.max(1, hudW)) * 100)).toFixed(1) + '%';
    const sy = Math.max(20, Math.min(80, (py / Math.max(1, hudH)) * 100)).toFixed(1) + '%';
    el.style.setProperty('--sx', sx);
    el.style.setProperty('--sy', sy);
    hud.appendChild(el);
    smokeCloudEl = el;
    requestAnimationFrame(function () {
      if (smokeCloudEl === el) el.classList.add('active');
    });
    trackTimeout(function () {
      if (smokeCloudEl === el) {
        el.classList.remove('active');
        trackTimeout(function () {
          if (el.parentNode) el.remove();
          if (smokeCloudEl === el) smokeCloudEl = null;
        }, 480);
      }
    }, Math.max(1800, Number(durationMs) || 3200));
  }

  function clearThrowFX() {
    while (activeThrowTimers.length) clearTimeout(activeThrowTimers.pop());
    while (activeThrowRAFs.length) cancelAnimationFrame(activeThrowRAFs.pop());
    if (smokeCloudEl && smokeCloudEl.parentNode) {
      smokeCloudEl.remove();
      smokeCloudEl = null;
    }
    document.querySelectorAll('.lw-thrown-gad').forEach(function (el) { el.remove(); });
  }

  function launchARThrowFX(opts) {
    const o = opts || {};
    const hud = document.getElementById('lw-battle-hud');
    if (!hud) {
      if (typeof o.onDetonate === 'function') o.onDetonate(o.gadgetId, o.targetX, o.targetY);
      return;
    }

    const svgHTML = (window.LW.combatGadgets && window.LW.combatGadgets.getSVG)
      ? window.LW.combatGadgets.getSVG(o.gadgetId)
      : '💣';

    const el = document.createElement('div');
    el.className = 'lw-thrown-gad';
    el.innerHTML = svgHTML;
    el.style.left = o.startX.toFixed(1) + 'px';
    el.style.top = o.startY.toFixed(1) + 'px';
    hud.appendChild(el);

    const isGren = String(o.gadgetId || '').toLowerCase() === 'grenade';
    const flightMs = isGren ? 560 : 480;
    const totalFuseMs = Math.max(flightMs + 280, Number(o.fuseMs) || (isGren ? 1500 : 1050));
    const arcHeight = Math.min(135, Math.max(72, Math.abs(o.startY - o.targetY) * 0.55));
    const startTs = performance.now();

    function step(now) {
      if (typeof o.isActive === 'function' && !o.isActive()) {
        if (el.parentNode) el.remove();
        return;
      }
      const p = Math.min(1, (now - startTs) / flightMs);
      const ease = 1 - Math.pow(1 - p, 1.35);
      const x = o.startX + (o.targetX - o.startX) * ease;
      const y = o.startY + (o.targetY - o.startY) * ease - Math.sin(p * Math.PI) * arcHeight;
      const rot = p * 540;
      const sc = 1.05 - p * 0.34;
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = y.toFixed(1) + 'px';
      el.style.transform = 'translate(-50%,-50%) rotate(' + rot.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';

      if (p < 1) {
        const raf = requestAnimationFrame(step);
        activeThrowRAFs.push(raf);
      } else {
        el.classList.add('fusing');
        trackTimeout(function () {
          if (el.parentNode) el.remove();
          if (typeof o.isActive === 'function' && !o.isActive()) return;
          if (typeof o.onDetonate === 'function') o.onDetonate(o.gadgetId, o.targetX, o.targetY);
        }, Math.max(220, totalFuseMs - flightMs));
      }
    }

    const raf = requestAnimationFrame(step);
    activeThrowRAFs.push(raf);
  }

  function getDroneProfile(weaponId) {
    const w = window.LW && window.LW.weapons ? window.LW.weapons.findWeapon(weaponId) : { grip: 'pistol' };
    if (w.grip === 'shotgun') return { baseDist: 5.4, spreadDist: 1.0, bossDist: 6.0, scale: 1.24, bossScale: 1.56 };
    if (w.grip === 'pistol' || w.grip === 'revolver') return { baseDist: 7.8, spreadDist: 1.2, bossDist: 8.8, scale: 1.04, bossScale: 1.44 };
    return { baseDist: 11.0, spreadDist: 1.5, bossDist: 12.2, scale: 0.92, bossScale: 1.34 };
  }

  function computeDroneScreenBox(d, hudW, hudH, arCamera) {
    const THREE = window.THREE;
    if (d.mesh && arCamera && THREE) {
      d.mesh.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(d.mesh);
      if (!box.isEmpty()) {
        const min = box.min, max = box.max;
        const corners = [
          new THREE.Vector3(min.x, min.y, min.z), new THREE.Vector3(min.x, min.y, max.z),
          new THREE.Vector3(min.x, max.y, min.z), new THREE.Vector3(min.x, max.y, max.z),
          new THREE.Vector3(max.x, min.y, min.z), new THREE.Vector3(max.x, min.y, max.z),
          new THREE.Vector3(max.x, max.y, min.z), new THREE.Vector3(max.x, max.y, max.z)
        ];
        let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, anyVis = false;
        for (let i = 0; i < corners.length; i++) {
          corners[i].project(arCamera);
          if (corners[i].z < 1.0) {
            anyVis = true;
            const px = (corners[i].x * 0.5 + 0.5) * hudW;
            const py = (-corners[i].y * 0.5 + 0.5) * hudH;
            if (px < x1) x1 = px; if (px > x2) x2 = px;
            if (py < y1) y1 = py; if (py > y2) y2 = py;
          }
        }
        if (anyVis && x2 > x1 && y2 > y1) {
          const padX = (x2 - x1) * 0.08, padY = (y2 - y1) * 0.08;
          d.screenBox = { x1: x1 + padX, y1: y1 + padY, x2: x2 - padX, y2: y2 - padY };
          return;
        }
      }
    }
    const hw = d.isBoss ? 38 : 28, hh = d.isBoss ? 22 : 16;
    d.screenBox = { x1: d.sx - hw, y1: d.sy - hh, x2: d.sx + hw, y2: d.sy + hh };
  }

  function isPointInsideBox(px, py, box) {
    return !!(box && px >= box.x1 && px <= box.x2 && py >= box.y1 && py <= box.y2);
  }

  function mapVideoBBoxToScreen(bbox, cam, hudW, hudH) {
    if (!bbox || !cam || !cam.videoWidth || !cam.videoHeight) return null;
    const vw = cam.videoWidth, vh = cam.videoHeight;
    const vRatio = vw / vh, sRatio = hudW / Math.max(1, hudH);
    let drawW = hudW, drawH = hudH, offX = 0, offY = 0;
    if (sRatio > vRatio) { drawW = hudW; drawH = hudW / vRatio; offY = (hudH - drawH) * 0.5; }
    else { drawH = hudH; drawW = hudH * vRatio; offX = (hudW - drawW) * 0.5; }
    const sx = drawW / vw, sy = drawH / vh;
    return { x1: offX + bbox[0] * sx, y1: offY + bbox[1] * sy, x2: offX + (bbox[0] + bbox[2]) * sx, y2: offY + (bbox[1] + bbox[3]) * sy };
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

  function preloadDroneGLB() {
    if (droneTemplate) return Promise.resolve(droneTemplate);
    if (droneLoadPromise) return droneLoadPromise;
    if (!window.LW || !window.LW.w3d) return Promise.resolve(null);

    droneLoadPromise = window.LW.w3d.loadGLB('models/drone.glb').then(function (gltf) {
      if (!gltf || !gltf.scene || !window.THREE) {
        droneLoadPromise = null;
        return null;
      }
      const THREE = window.THREE;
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
      droneLoadPromise = null;
      return wrap;
    }).catch(function () {
      droneLoadPromise = null;
      return null;
    });
    return droneLoadPromise;
  }

  function buildDrone3DMesh(isBoss, weaponId) {
    const THREE = window.THREE;
    const wrap = new THREE.Group();
    if (droneTemplate) {
      const clone = droneTemplate.clone(true);
      if (window.LW && window.LW.w3d) window.LW.w3d.brightenModel(clone);
      if (isBoss) {
        clone.traverse(function (n) {
          if (n.isMesh && n.material) {
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            const bossMats = mats.map(function (m) {
              const cm = m.clone();
              if (cm.emissive) { cm.emissive.setHex(0xea580c); cm.emissiveIntensity = 0.38; }
              return cm;
            });
            n.material = Array.isArray(n.material) ? bossMats : bossMats[0];
          }
        });
      }
      wrap.add(clone);
    }
    const prof = getDroneProfile(weaponId);
    wrap.scale.setScalar(isBoss ? prof.bossScale : prof.scale);
    return wrap;
  }

  function stopDroneBuzz() {
    try { if (buzzOsc) buzzOsc.stop(); } catch (e) {}
    try { if (buzzOsc) buzzOsc.disconnect(); } catch (e) {}
    try { if (buzzFilter) buzzFilter.disconnect(); } catch (e) {}
    try { if (buzzGain) buzzGain.disconnect(); } catch (e) {}
    try { if (buzzPanner) buzzPanner.disconnect(); } catch (e) {}
    buzzCtx = null; buzzOsc = null; buzzGain = null; buzzFilter = null; buzzPanner = null;
    lastBuzzCheckTs = 0;
  }

  function ensureDroneBuzz(mode) {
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
      buzzOsc.frequency.value = 104;

      buzzFilter = buzzCtx.createBiquadFilter();
      buzzFilter.type = 'bandpass';
      buzzFilter.frequency.value = 240;
      buzzFilter.Q.value = 3.0;

      buzzGain = buzzCtx.createGain();
      buzzGain.gain.value = 0.0001;

      buzzOsc.connect(buzzFilter);
      buzzFilter.connect(buzzGain);

      if (typeof buzzCtx.createStereoPanner === 'function') {
        buzzPanner = buzzCtx.createStereoPanner();
        buzzPanner.pan.value = 0;
        buzzGain.connect(buzzPanner);
        buzzPanner.connect(dest);
      } else {
        buzzPanner = null;
        buzzGain.connect(dest);
      }
      buzzOsc.start();
    } catch (e) { stopDroneBuzz(); }
  }

  function updateDroneBuzz(ts, hudW, drones, isPaused, mode, isActive) {
    if (!isActive || !(mode === 'SOLO' || mode === 'TRY')) {
      if (buzzOsc) stopDroneBuzz();
      return;
    }
    const soundOn = !!(window.LW && window.LW.state && window.LW.state.sound);
    if (!soundOn || isPaused || !drones || drones.length === 0) {
      if (buzzGain && buzzCtx && buzzCtx.state === 'running') {
        try { buzzGain.gain.setTargetAtTime(0.0001, buzzCtx.currentTime, 0.1); } catch (e) {}
      }
      return;
    }
    if ((ts - lastBuzzCheckTs) > 1000 && window.LW.sfx && typeof window.LW.sfx.getContext === 'function') {
      lastBuzzCheckTs = ts;
      const shared = window.LW.sfx.getContext();
      if (!buzzOsc || (shared && buzzCtx && shared !== buzzCtx) || (buzzCtx && buzzCtx.state === 'closed')) {
        stopDroneBuzz();
        ensureDroneBuzz(mode);
      }
    }
    if (!buzzGain || !buzzOsc || !buzzCtx || buzzCtx.state !== 'running') return;

    const w = hudW || window.innerWidth || 800;
    const cx = w * CROSSHAIR_X_FRAC;
    let bestScore = 0, panVal = 0, hasBoss = false;

    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      if (d.isBoss) hasBoss = true;
      const distFactor = Math.max(0.15, Math.min(1.0, 1 - (d.dist - 5.0) / 11.5));
      const sideRatio = Math.min(1.0, Math.abs(d.sx - cx) / Math.max(120, w * 0.62));
      const centerFactor = d.inFront ? (1.0 - sideRatio * 0.72) : 0.18;
      const score = distFactor * centerFactor;
      if (score > bestScore) {
        bestScore = score;
        panVal = d.inFront ? Math.max(-0.85, Math.min(0.85, (d.sx - cx) / Math.max(120, w * 0.5))) : 0;
      }
    }

    const targetVol = 0.008 + bestScore * 0.07;
    const targetFreq = (hasBoss ? 86 : 102) + bestScore * 34;

    try {
      buzzGain.gain.setTargetAtTime(targetVol, buzzCtx.currentTime, 0.14);
      buzzOsc.frequency.setTargetAtTime(targetFreq, buzzCtx.currentTime, 0.14);
      if (buzzPanner) buzzPanner.pan.setTargetAtTime(panVal, buzzCtx.currentTime, 0.12);
    } catch (e) {}
  }

  window.LW = window.LW || {};
  window.LW.combatFX = {
    CROSSHAIR_X_FRAC: CROSSHAIR_X_FRAC,
    CROSSHAIR_Y_FRAC: CROSSHAIR_Y_FRAC,
    HUD_SVGS: HUD_SVGS,
    spawnScreenLaserBeam: spawnScreenLaserBeam,
    spawnDroneEnemyLaser: spawnDroneEnemyLaser,
    triggerExplosionFX: triggerExplosionFX,
    showSmokeCloud: showSmokeCloud,
    clearThrowFX: clearThrowFX,
    launchARThrowFX: launchARThrowFX,
    getDroneProfile: getDroneProfile,
    computeDroneScreenBox: computeDroneScreenBox,
    isPointInsideBox: isPointInsideBox,
    mapVideoBBoxToScreen: mapVideoBBoxToScreen,
    getFighterAvatarSVG: getFighterAvatarSVG,
    preloadDroneGLB: preloadDroneGLB,
    buildDrone3DMesh: buildDrone3DMesh,
    ensureDroneBuzz: ensureDroneBuzz,
    updateDroneBuzz: updateDroneBuzz,
    stopDroneBuzz: stopDroneBuzz
  };
})();