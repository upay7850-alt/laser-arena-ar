/* arena3d.js - Laser Arena AR Clash 3D v3.4 (Single soldier_alpha.glb + 6 Combat Dresses, Fixed Quaternion Clip Check, Idle/Walk Crossfade, AI Bots Toggle, Camera Cycle Fix & Clean Dispose) */
(function () {
  const ARENA_W = 44; // -22 .. +22
  const ARENA_D = 34; // -17 .. +17
  const WIN_ROUNDS = 3; // Best of 5
  const ROUND_SECONDS = 90;
  const PLAYER_SPEED = 6.6;
  const CROUCH_SPEED = 4.0;
  const BOT_SPEED = 3.8;
  const PLAYER_RADIUS = 0.62;

  // 1 Original uploaded dress + 5 distinct military combat uniform palettes (total 6 players)
  const DRESS_PALETTES = {
    ALPHA: [
      { id: 'ALPHA_ORIG', tint: null, mix: 0, ring: 0x38bdf8, css: '#38bdf8' },      // Uploaded original dress
      { id: 'ALPHA_OLIVE', tint: 0x84cc16, mix: 0.44, ring: 0x22c55e, css: '#4ade80' }, // Woodland Olive
      { id: 'ALPHA_COBALT', tint: 0x60a5fa, mix: 0.46, ring: 0x3b82f6, css: '#93c5fd' } // Navy Cobalt
    ],
    BRAVO: [
      { id: 'BRAVO_DESERT', tint: 0xd6b47c, mix: 0.50, ring: 0xf59e0b, css: '#fcd34d' }, // Desert Khaki Tan
      { id: 'BRAVO_CRIMSON', tint: 0xf43f5e, mix: 0.48, ring: 0xf43f5e, css: '#fb7185' }, // Crimson Red Ops
      { id: 'BRAVO_AMBER', tint: 0xfbbf24, mix: 0.48, ring: 0xeab308, css: '#fde047' }   // Urban Amber Gold
    ]
  };

  const OBSTACLES = [
    { x: 0, z: 0, w: 5.8, d: 1.25, h: 1.75, color: 0x334155, stripe: 0x38bdf8 },
    { x: -8.6, z: -1.4, w: 3.4, d: 2.8, h: 2.35, color: 0x475569, stripe: 0xf97316 },
    { x: 8.6, z: 1.4, w: 3.4, d: 2.8, h: 2.35, color: 0x475569, stripe: 0x2dd4bf },
    { x: -4.4, z: 8.0, w: 4.4, d: 0.95, h: 1.15, color: 0x1e293b, stripe: 0x00e676 },
    { x: 4.4, z: -8.0, w: 4.4, d: 0.95, h: 1.15, color: 0x1e293b, stripe: 0xf43f5e },
    { x: -14.2, z: 6.8, w: 2.3, d: 2.3, h: 3.1, color: 0x334155, stripe: 0x38bdf8 },
    { x: 14.2, z: -6.8, w: 2.3, d: 2.3, h: 3.1, color: 0x334155, stripe: 0xf43f5e }
  ];

  let active = false;
  let paused = false;
  let roundEnding = false;
  let useAiBots = false;
  let hasOpposingTeam = false;
  let rootEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let rafId = null;
  let clockInt = null;
  let fireInterval = null;
  let roundResetTimer = null;
  let lastTs = 0;
  let lastSyncTs = 0;
  let netBound = false;
  let muteDrawerOpen = false;

  let coverMeshes = [];
  let tracerBolts = [];
  let impactSparks = [];
  let arenaFloorTex = null;
  let units = {};
  let myId = 'me';
  let myTeam = 'ALPHA';
  let isHost = true;

  let alphaWins = 0;
  let bravoWins = 0;
  let roundNum = 1;
  let roundTime = ROUND_SECONDS;
  let matchKills = 0;
  let matchCoins = 0;

  let activeWeaponId = 'viper';
  let wStats = null;
  let curAmmo = 17;
  let maxAmmo = 17;
  let isReloading = false;
  let isADS = false;
  let isCrouching = false;
  let isHoldingFire = false;

  let yaw = 0;
  let pitch = 0.04;
  let recoilPitch = 0;

  // Custom Camera State
  let camCfg = { dist: 2.65, height: 1.72, shoulder: 0.68, pitchBias: 0.04 };
  let camAdjustMode = false;
  let camHoldTimer = null;
  let activePointers = {};
  let pinchStartDist = 0;
  let pinchStartCamDist = 2.65;

  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  let joyX = 0;
  let joyY = 0;
  let lookPointerId = null;
  let lookSX = 0;
  let lookSY = 0;
  let lookOriginX = 0;
  let lookOriginY = 0;
  let firePtrId = null;
  let fireSX = 0;
  let fireSY = 0;
  let fireStartX = 0;
  let fireStartY = 0;

  let _tmpV1, _tmpV2, _tmpV3, _tmpV4, _tmpQ1, _tmpQ2, _tmpQ3;

  function ensureMathScratch() {
    if (_tmpV1 || !window.THREE) return;
    const THREE = window.THREE;
    _tmpV1 = new THREE.Vector3();
    _tmpV2 = new THREE.Vector3();
    _tmpV3 = new THREE.Vector3();
    _tmpV4 = new THREE.Vector3();
    _tmpQ1 = new THREE.Quaternion();
    _tmpQ2 = new THREE.Quaternion();
    _tmpQ3 = new THREE.Quaternion();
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
    const def = { dist: 2.65, height: 1.72, shoulder: 0.68, pitchBias: 0.04 };
    if (window.LW && window.LW.state && window.LW.state.arenaCam) {
      return Object.assign({}, def, window.LW.state.arenaCam);
    }
    return def;
  }

  function saveCamConfig() {
    if (window.LW && window.LW.state) {
      window.LW.state.arenaCam = Object.assign({}, camCfg);
      if (typeof window.LW.save === 'function') window.LW.save();
    }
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

  function getPaletteForUnit(team, slotIdx) {
    const list = DRESS_PALETTES[team === 'BRAVO' ? 'BRAVO' : 'ALPHA'];
    return list[Math.max(0, slotIdx) % list.length];
  }

  function createFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f1f38';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56,189,248,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(512, i * 128); ctx.stroke();
    }
    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.repeat.set(11, 8.5);
    return tex;
  }

  function createNameSprite(name, colorHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 68;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 68);
    ctx.fillStyle = 'rgba(4,12,28,0.82)';
    ctx.fillRect(18, 6, 220, 32);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 6, 220, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'PLAYER').slice(0, 12).toUpperCase(), 128, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(38, 44, 180, 14);
    ctx.fillStyle = colorHex;
    ctx.fillRect(40, 46, 176, 10);

    const tex = new window.THREE.CanvasTexture(c);
    const mat = new window.THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.75, 0.46, 1);
    sp.position.set(0, 2.34, 0);
    sp.userData = { canvas: c, ctx: ctx, tex: tex, name: name, color: colorHex, lastHp: 100 };
    return sp;
  }

  function updateNameSpriteHP(sprite, hpRatio) {
    if (!sprite || !sprite.userData) return;
    const pct = Math.max(0, Math.min(100, Math.round(hpRatio * 100)));
    if (sprite.userData.lastHp === pct) return;
    sprite.userData.lastHp = pct;
    const u = sprite.userData;
    const ctx = u.ctx;
    ctx.clearRect(0, 42, 256, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(38, 44, 180, 14);
    ctx.fillStyle = pct < 30 ? '#ef4444' : u.color;
    ctx.fillRect(40, 46, Math.round(1.76 * pct), 10);
    u.tex.needsUpdate = true;
  }

  // Safely tints combat dress materials while skipping face/skin/eyes/hair so soldiers stay realistic
  function applyCombatDressTint(root, palette) {
    if (!root || !window.THREE) return;
    const THREE = window.THREE;
    const tintColor = (palette && palette.tint !== null) ? new THREE.Color(palette.tint) : null;
    const mixAmt = (palette && palette.mix) ? palette.mix : 0;

    root.traverse(function (n) {
      if (!n.isMesh || !n.material) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const next = mats.map(function (m) {
        const cm = m.clone();
        cm.userData = cm.userData || {};
        cm.userData._lwClonedMat = true;
        if (typeof cm.metalness === 'number') cm.metalness = Math.min(cm.metalness, 0.35);
        if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.44);
        if (cm.emissive && !cm.emissiveMap) {
          cm.emissive.setHex(0x000000);
          cm.emissiveIntensity = 0;
        }
        const mName = String((m.name || '') + ' ' + (n.name || '')).toLowerCase();
        const isSkinOrFace = /skin|face|head|eye|lip|mouth|teeth|brow|hair|lash/.test(mName);
        if (tintColor && mixAmt > 0 && !isSkinOrFace && cm.color) {
          cm.color.lerp(tintColor, mixAmt);
          if (cm.emissive && !cm.emissiveMap) {
            cm.emissive.copy(tintColor).multiplyScalar(0.10);
            cm.emissiveIntensity = 0.25;
          }
        }
        cm.needsUpdate = true;
        return cm;
      });
      n.material = Array.isArray(n.material) ? next : next[0];
    });
  }

  function createFallbackSoldierMesh(palette) {
    const THREE = window.THREE;
    const grp = new THREE.Group();
    const armorCol = palette && palette.tint !== null ? palette.tint : 0x1e293b;
    const armorMat = new THREE.MeshStandardMaterial({ color: armorCol, roughness: 0.55 });
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

    const lLeg = new THREE.Group();
    lLeg.position.set(-0.17, 0.84, 0);
    const lM = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.26), suitMat);
    lM.position.y = -0.39; lLeg.add(lM); grp.add(lLeg);

    const rLeg = new THREE.Group();
    rLeg.position.set(0.17, 0.84, 0);
    const rM = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.26), suitMat);
    rM.position.y = -0.39; rLeg.add(rM); grp.add(rLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.7, 0.34), armorMat);
    torso.position.y = 1.2; grp.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.4), armorMat);
    head.position.set(0, 1.74, 0); grp.add(head);

    const rArm = new THREE.Group();
    rArm.position.set(0.34, 1.44, 0);
    const rArmM = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.52, 0.17), armorMat);
    rArmM.position.set(0, -0.14, -0.2); rArmM.rotation.x = 1.15; rArm.add(rArmM); grp.add(rArm);

    const lArm = new THREE.Group();
    lArm.position.set(-0.34, 1.44, 0);
    const lArmM = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.52, 0.17), armorMat);
    lArmM.position.set(0.16, -0.16, -0.24); lArmM.rotation.set(1.1, 0, -0.48); lArm.add(lArmM); grp.add(lArm);

    return { body: grp, lLeg: lLeg, rLeg: rLeg };
  }

  function findRigNodes(clonedRoot, bodyGrp) {
    ensureMathScratch();
    const candidates = [];
    clonedRoot.traverse(function (obj) {
      if (obj === clonedRoot) return;
      if (obj.isBone || (obj.type === 'Object3D' && obj.name) || (obj.type === 'Group' && obj.name)) {
        candidates.push(obj);
      }
    });

    function cleanName(str) {
      return String(str || '').toLowerCase().replace(/mixamorig[:_]?/g, '').replace(/bip0\d[_ ]?/g, '').replace(/def[-_]/g, '').replace(/j_bip_/g, '');
    }

    function isSide(n, side) {
      if (side === 'R') {
        return /(right|_r\b|\.r\b|\br_|^r(?=[a-z]*(arm|hand|leg|thigh|calf|shin|knee|foot|wrist|elbow|clav|shoulder))|r_upper|r_lower|r_fore)/.test(n);
      }
      return /(left|_l\b|\.l\b|\bl_|^l(?=[a-z]*(arm|hand|leg|thigh|calf|shin|knee|foot|wrist|elbow|clav|shoulder))|l_upper|l_lower|l_fore)/.test(n);
    }

    function pick(matchFn, preferBone) {
      let best = null;
      for (let i = 0; i < candidates.length; i++) {
        const o = candidates[i];
        const cn = cleanName(o.name);
        if (matchFn(cn, o)) {
          if (preferBone && o.isBone) return o;
          if (!best || (o.isBone && !best.isBone)) best = o;
        }
      }
      return best;
    }

    const rig = {
      rUpperArm: pick(function (n) { return isSide(n, 'R') && /(upper.?arm|upperarm|up.?arm|^arm\b|\barm[_.]?r$|r_arm|bicep|humerus)/.test(n) && !/(fore|lower|hand|wrist|twist)/.test(n); }, true),
      rForeArm:  pick(function (n) { return isSide(n, 'R') && /(fore.?arm|lower.?arm|elbow)/.test(n) && !/(hand|wrist|twist)/.test(n); }, true),
      rHand:     pick(function (n) { return isSide(n, 'R') && /(hand|wrist)/.test(n) && !/(finger|thumb|index|middle|ring|pinky|palm|end)/.test(n); }, true),
      lUpperArm: pick(function (n) { return isSide(n, 'L') && /(upper.?arm|upperarm|up.?arm|^arm\b|\barm[_.]?l$|l_arm|bicep|humerus)/.test(n) && !/(fore|lower|hand|wrist|twist)/.test(n); }, true),
      lForeArm:  pick(function (n) { return isSide(n, 'L') && /(fore.?arm|lower.?arm|elbow)/.test(n) && !/(hand|wrist|twist)/.test(n); }, true),
      lHand:     pick(function (n) { return isSide(n, 'L') && /(hand|wrist)/.test(n) && !/(finger|thumb|index|middle|ring|pinky|palm|end)/.test(n); }, true),
      rThigh:    pick(function (n) { return isSide(n, 'R') && /(up.?leg|upper.?leg|thigh|hip)/.test(n) && !/(calf|shin|lower|knee|foot|twist)/.test(n); }, true),
      rCalf:     pick(function (n) { return isSide(n, 'R') && /(lower.?leg|calf|shin|knee|\bleg\b)/.test(n) && !/(up|upper|thigh|foot|toe|twist)/.test(n); }, true),
      rFoot:     pick(function (n) { return isSide(n, 'R') && /(foot|ankle)/.test(n) && !/(toe|end)/.test(n); }, true),
      lThigh:    pick(function (n) { return isSide(n, 'L') && /(up.?leg|upper.?leg|thigh|hip)/.test(n) && !/(calf|shin|lower|knee|foot|twist)/.test(n); }, true),
      lCalf:     pick(function (n) { return isSide(n, 'L') && /(lower.?leg|calf|shin|knee|\bleg\b)/.test(n) && !/(up|upper|thigh|foot|toe|twist)/.test(n); }, true),
      lFoot:     pick(function (n) { return isSide(n, 'L') && /(foot|ankle)/.test(n) && !/(toe|end)/.test(n); }, true),
      spine:     pick(function (n) { return /(spine[12]?|chest|upper.?body|torso)/.test(n) && !/(neck|head|end)/.test(n); }, true),
      restQuats: {}
    };

    function firstJointChild(node) {
      if (!node || !node.children) return null;
      for (let i = 0; i < node.children.length; i++) {
        if (node.children[i].isBone) return node.children[i];
      }
      return node.children[0] || null;
    }

    if (rig.rUpperArm && !rig.rForeArm) rig.rForeArm = firstJointChild(rig.rUpperArm);
    if (rig.rForeArm && !rig.rHand) rig.rHand = firstJointChild(rig.rForeArm);
    if (rig.lUpperArm && !rig.lForeArm) rig.lForeArm = firstJointChild(rig.lUpperArm);
    if (rig.lForeArm && !rig.lHand) rig.lHand = firstJointChild(rig.lForeArm);
    if (rig.rThigh && !rig.rCalf) rig.rCalf = firstJointChild(rig.rThigh);
    if (rig.rCalf && !rig.rFoot) rig.rFoot = firstJointChild(rig.rCalf);
    if (rig.lThigh && !rig.lCalf) rig.lCalf = firstJointChild(rig.lThigh);
    if (rig.lCalf && !rig.lFoot) rig.lFoot = firstJointChild(rig.lCalf);

    bodyGrp.updateMatrixWorld(true);
    if (rig.rUpperArm && rig.lUpperArm) {
      rig.rUpperArm.getWorldPosition(_tmpV1);
      rig.lUpperArm.getWorldPosition(_tmpV2);
      bodyGrp.worldToLocal(_tmpV1);
      bodyGrp.worldToLocal(_tmpV2);
      if (_tmpV1.x < _tmpV2.x) {
        const tmpU = rig.rUpperArm; rig.rUpperArm = rig.lUpperArm; rig.lUpperArm = tmpU;
        const tmpF = rig.rForeArm; rig.rForeArm = rig.lForeArm; rig.lForeArm = tmpF;
        const tmpH = rig.rHand; rig.rHand = rig.lHand; rig.lHand = tmpH;
      }
    }
    if (rig.rThigh && rig.lThigh) {
      rig.rThigh.getWorldPosition(_tmpV1);
      rig.lThigh.getWorldPosition(_tmpV2);
      bodyGrp.worldToLocal(_tmpV1);
      bodyGrp.worldToLocal(_tmpV2);
      if (_tmpV1.x < _tmpV2.x) {
        const tT = rig.rThigh; rig.rThigh = rig.lThigh; rig.lThigh = tT;
        const tC = rig.rCalf; rig.rCalf = rig.lCalf; rig.lCalf = tC;
        const tF = rig.rFoot; rig.rFoot = rig.lFoot; rig.lFoot = tF;
      }
    }

    ['rUpperArm', 'rForeArm', 'rHand', 'lUpperArm', 'lForeArm', 'lHand', 'rThigh', 'rCalf', 'lThigh', 'lCalf', 'spine'].forEach(function (k) {
      if (rig[k]) rig.restQuats[k] = rig[k].quaternion.clone();
    });

    rig.hasArms = !!(rig.rUpperArm && rig.rForeArm);
    rig.hasLegs = !!(rig.rThigh && rig.rCalf && rig.lThigh && rig.lCalf);
    return rig;
  }

  function aimBoneLocal(bone, childBone, soldierWorldQuat, desiredLocalDirX, desiredLocalDirY, desiredLocalDirZ) {
    if (!bone || !childBone || !bone.parent) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(true, false);
    childBone.updateWorldMatrix(true, false);

    bone.getWorldPosition(_tmpV1);
    childBone.getWorldPosition(_tmpV2);
    _tmpV3.subVectors(_tmpV2, _tmpV1);
    if (_tmpV3.lengthSq() < 1e-6) return;
    _tmpV3.normalize();

    _tmpV4.set(desiredLocalDirX, desiredLocalDirY, desiredLocalDirZ).normalize().applyQuaternion(soldierWorldQuat);

    _tmpQ1.setFromUnitVectors(_tmpV3, _tmpV4);
    bone.getWorldQuaternion(_tmpQ2);
    _tmpQ2.premultiply(_tmpQ1);

    bone.parent.getWorldQuaternion(_tmpQ3).invert();
    bone.quaternion.copy(_tmpQ3).multiply(_tmpQ2);
    bone.updateWorldMatrix(true, true);
  }

  // Gentle post-mixer nudge so left support hand closes in nicely when holding a pistol/revolver
  function nudgeLeftHandTowardPistol(rig) {
    if (!rig || !rig.lForeArm || !rig.lHand || !rig.rHand || !rig.lForeArm.parent) return;
    try {
      rig.lForeArm.parent.updateWorldMatrix(true, false);
      rig.lForeArm.updateWorldMatrix(true, false);
      rig.lHand.updateWorldMatrix(true, false);
      rig.rHand.updateWorldMatrix(true, false);

      rig.lForeArm.getWorldPosition(_tmpV1);
      rig.lHand.getWorldPosition(_tmpV2);
      _tmpV3.subVectors(_tmpV2, _tmpV1);
      if (_tmpV3.lengthSq() < 1e-6) return;
      _tmpV3.normalize();

      rig.rHand.getWorldPosition(_tmpV4);
      _tmpV4.y -= 0.04;
      _tmpV4.sub(_tmpV1);
      if (_tmpV4.lengthSq() < 1e-6) return;
      _tmpV4.normalize();

      _tmpQ1.setFromUnitVectors(_tmpV3, _tmpV4);
      rig.lForeArm.getWorldQuaternion(_tmpQ2);
      const targetQ = _tmpQ2.clone().premultiply(_tmpQ1);
      _tmpQ2.slerp(targetQ, 0.72);
      rig.lForeArm.parent.getWorldQuaternion(_tmpQ3).invert();
      rig.lForeArm.quaternion.copy(_tmpQ3).multiply(_tmpQ2);
      rig.lForeArm.updateWorldMatrix(true, true);
    } catch (e) {}
  }

  function applyWorldSpaceCombatPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, recoilKick, breathTime, isPistol) {
    if (!rig) return;
    ensureMathScratch();

    Object.keys(rig.restQuats).forEach(function (k) {
      if (rig[k]) rig[k].quaternion.copy(rig.restQuats[k]);
    });
    soldierRoot.updateMatrixWorld(true);
    bodyGrp.getWorldQuaternion(_tmpQ1);
    const rootQ = _tmpQ1.clone();

    const breath = Math.sin(breathTime * 0.0032) * 0.03;
    const stride = moving ? Math.sin(walkPhase) : 0;
    const recoil = recoilKick || 0;

    if (rig.rUpperArm && rig.rForeArm) {
      aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.20, -0.56 + breath + recoil * 0.35, -0.80);
    }
    if (rig.rForeArm && rig.rHand) {
      aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, isPistol ? -0.18 : -0.22, 0.14 + recoil * 0.5, -0.96);
    }
    if (rig.lUpperArm && rig.lForeArm) {
      aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, isPistol ? 0.56 : 0.50, -0.56 + breath + recoil * 0.22, isPistol ? -0.60 : -0.66);
    }
    if (rig.lForeArm && rig.lHand) {
      aimBoneLocal(rig.lForeArm, rig.lHand, rootQ, isPistol ? 0.72 : 0.62, 0.16 + recoil * 0.42, isPistol ? -0.68 : -0.76);
    }

    if (rig.hasLegs) {
      const lSw = moving ? stride : 0.12;
      const rSw = moving ? -stride : -0.10;
      if (crouching) {
        aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.08, -0.56, -0.82);
        if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0.0, -0.82, 0.56);
        aimBoneLocal(rig.rThigh, rig.rCalf, rootQ, 0.08, -0.76, -0.64);
        if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0.0, -0.55, 0.84);
      } else {
        aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.06, -0.90, -0.44 * lSw);
        if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0.0, -0.92, moving ? Math.max(0.05, -lSw) * 0.62 : 0.10);
        aimBoneLocal(rig.rThigh, rig.rCalf, rootQ, 0.06, -0.90, -0.44 * rSw);
        if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0.0, -0.92, moving ? Math.max(0.05, -rSw) * 0.62 : 0.12);
      }
    }

    soldierRoot.updateMatrixWorld(true);
  }

  // Fixed quaternion stride (4 values per keyframe for QuaternionKeyframeTrack, 3 for Vector)
  function isRealMotionClip(clip) {
    if (!clip || clip.duration < 0.25 || !clip.tracks || clip.tracks.length < 2) return false;
    const nm = String(clip.name || '').toLowerCase();
    if (/t[-_ ]?pose|bind|rest|a[-_ ]?pose/.test(nm)) return false;

    let movingTracks = 0;
    for (let i = 0; i < clip.tracks.length; i++) {
      const tr = clip.tracks[i];
      const vals = tr && tr.values;
      const stride = (tr && typeof tr.getValueSize === 'function')
        ? tr.getValueSize()
        : (/quaternion/i.test(String(tr && tr.name || '')) ? 4 : 3);
      if (!vals || vals.length < stride * 2) continue;

      let maxDiff = 0;
      for (let j = stride; j < vals.length; j += stride) {
        for (let k = 0; k < stride; k++) {
          const d = Math.abs(vals[j + k] - vals[k]);
          if (d > maxDiff) maxDiff = d;
        }
      }
      if (maxDiff > 0.008) movingTracks++;
    }
    return movingTracks >= 1;
  }

  function pickIdleAndWalkClips(animations) {
    if (!Array.isArray(animations) || animations.length === 0) return { idle: null, walk: null };
    const valid = animations.filter(isRealMotionClip);
    if (valid.length === 0) return { idle: null, walk: null };

    const idle = valid.find(function (c) { return /idle|aim|stand|breath|rifle|ready|combat/i.test(c.name || ''); }) || valid[0];
    const walk = valid.find(function (c) { return c !== idle && /walk|run|jog|sprint|move|strafe/i.test(c.name || ''); }) || null;
    return { idle: idle, walk: walk };
  }

  function attachWeaponRigToUnit(unit, weaponId, isMe) {
    if (!unit || !window.LW || !window.LW.w3d) return Promise.resolve();
    const wId = weaponId || 'viper';
    const isPistol = wId === 'viper' || wId === 'onyx';
    const targetLen = isPistol ? 0.30 : 0.56;
    unit.isPistol = isPistol;

    const finish = isMe && window.LW.getGunFinish ? window.LW.getGunFinish(wId) : 'FACTORY';
    const ticket = (unit._wTicket = (unit._wTicket || 0) + 1);

    return window.LW.w3d.buildWeaponRig(wId, {
      finish: finish,
      parts: {},
      charm: null,
      targetLength: targetLen
    }).then(function (rig) {
      if (!active || !rig || ticket !== unit._wTicket || !unit.model) {
        if (rig) rig.dispose();
        return;
      }
      applyCombatDressTint(rig.group, null);
      if (unit.model.weaponRig) {
        unit.model.gunMount.remove(unit.model.weaponRig.group);
        unit.model.weaponRig.dispose();
      }
      unit.model.weaponRig = rig;
      unit.model.gunMount.add(rig.group);
    }).catch(function () {});
  }

  function createSoldierModel(opts, loadPromises) {
    const THREE = window.THREE;
    const palette = opts.palette || DRESS_PALETTES.ALPHA[0];

    const root = new THREE.Group();
    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);

    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.54, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    root.add(sh);

    // Distinct colored floor ring so players can instantly tell all 6 combat dresses / teams apart
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.50, 0.60, 24),
      new THREE.MeshBasicMaterial({ color: palette.ring, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    const fallbackParts = createFallbackSoldierMesh(palette);
    bodyGrp.add(fallbackParts.body);

    const gunMount = new THREE.Group();
    gunMount.position.set(0.18, 1.24, -0.34);
    bodyGrp.add(gunMount);

    const muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 })
    );
    muzzleFlash.visible = false;
    gunMount.add(muzzleFlash);

    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.54, 1.95, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 0.98;
    hitbox.userData = { unitId: opts.id };
    root.add(hitbox);

    let labelSprite = null;
    if (!opts.isMe) {
      labelSprite = createNameSprite(opts.name, palette.css);
      root.add(labelSprite);
    }

    const modelObj = {
      root: root,
      bodyGrp: bodyGrp,
      gunMount: gunMount,
      weaponRig: null,
      rig: null,
      clonedRoot: null,
      mixer: null,
      idleAction: null,
      walkAction: null,
      curAnimState: 'idle',
      hasModelLoaded: false,
      useProceduralPose: false,
      lLeg: fallbackParts.lLeg,
      rLeg: fallbackParts.rLeg,
      muzzleFlash: muzzleFlash,
      hitbox: hitbox,
      labelSprite: labelSprite
    };

    // Always use single optimized ./soldier_alpha.glb for ALL 6 players (halves download & load time!)
    if (window.LW && window.LW.w3d) {
      const p = window.LW.w3d.loadGLB('./soldier_alpha.glb').then(function (gltf) {
        if (!active || !scene) return;
        const cloned = (THREE.SkeletonUtils && typeof THREE.SkeletonUtils.clone === 'function')
          ? THREE.SkeletonUtils.clone(gltf.scene)
          : gltf.scene.clone(true);

        cloned.userData._lwIsGLB = true;
        applyCombatDressTint(cloned, palette);

        const wrap = new THREE.Group();
        wrap.add(cloned);
        cloned.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(cloned);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.88 / maxDim;

        cloned.position.set(-center.x, -box.min.y, -center.z);
        wrap.scale.setScalar(scale);
        wrap.rotation.y = Math.PI;

        fallbackParts.body.visible = false;
        bodyGrp.add(wrap);
        modelObj.hasModelLoaded = true;
        modelObj.clonedRoot = cloned;

        const rig = findRigNodes(cloned, bodyGrp);
        modelObj.rig = rig;

        const clips = pickIdleAndWalkClips(gltf.animations);
        if (clips.idle) {
          const mixer = new THREE.AnimationMixer(cloned);
          modelObj.mixer = mixer;
          modelObj.idleAction = mixer.clipAction(clips.idle);
          modelObj.idleAction.play();
          if (clips.walk) {
            modelObj.walkAction = mixer.clipAction(clips.walk);
            modelObj.walkAction.play();
            modelObj.walkAction.setEffectiveWeight(0);
          }
          modelObj.curAnimState = 'idle';
          modelObj.useProceduralPose = false;
        } else {
          modelObj.useProceduralPose = true;
          applyWorldSpaceCombatPose(rig, root, bodyGrp, 0, false, false, 0, 0, false);
        }
      }).catch(function () {});

      if (Array.isArray(loadPromises)) loadPromises.push(p);
    }

    return modelObj;
  }

  function buildArenaScene() {
    const THREE = window.THREE;
    ensureMathScratch();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06142e);
    scene.fog = new THREE.FogExp2(0x06142e, 0.0175);

    const w = rootEl.clientWidth || window.innerWidth;
    const h = rootEl.clientHeight || window.innerHeight;
    camera = new THREE.PerspectiveCamera(62, w / h, 0.15, 160);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(w, h);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;';
    rootEl.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x88b8ff, 0x0f172a, 0.72));
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.95);
    sun.position.set(16, 26, 14);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.52);
    rim.position.set(-18, 12, -16);
    scene.add(rim);

    arenaFloorTex = createFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W + 4, ARENA_D + 4),
      new THREE.MeshStandardMaterial({ map: arenaFloorTex, roughness: 0.9, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const midLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.015;
    scene.add(midLine);

    coverMeshes = [];
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x13223b, roughness: 0.82, metalness: 0.16 });

    const bounds = [
      { x: 0, z: -ARENA_D / 2 - 0.5, w: ARENA_W + 2, d: 1, h: 4.4, stripe: 0xf43f5e },
      { x: 0, z: ARENA_D / 2 + 0.5, w: ARENA_W + 2, d: 1, h: 4.4, stripe: 0x38bdf8 },
      { x: -ARENA_W / 2 - 0.5, z: 0, w: 1, d: ARENA_D + 2, h: 4.4, stripe: 0x38bdf8 },
      { x: ARENA_W / 2 + 0.5, z: 0, w: 1, d: ARENA_D + 2, h: 4.4, stripe: 0xf43f5e }
    ];
    bounds.forEach(function (b) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      mesh.position.set(b.x, b.h / 2, b.z);
      scene.add(mesh);
      coverMeshes.push(mesh);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(b.w > b.d ? b.w : 1.06, 0.14, b.d > b.w ? b.d : 1.06),
        new THREE.MeshBasicMaterial({ color: b.stripe })
      );
      trim.position.set(b.x, b.h - 0.25, b.z);
      scene.add(trim);
    });

    OBSTACLES.forEach(function (o) {
      const mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.78, metalness: 0.18 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      mesh.position.set(o.x, o.h / 2, o.z);
      scene.add(mesh);
      coverMeshes.push(mesh);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(o.w + 0.08, 0.12, o.d + 0.08),
        new THREE.MeshBasicMaterial({ color: o.stripe })
      );
      cap.position.set(o.x, o.h - 0.06, o.z);
      scene.add(cap);
    });

    const bldgMat = new THREE.MeshBasicMaterial({ color: 0x050e20 });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 36 + (i % 3) * 8;
      const bh = 14 + (i % 5) * 6;
      const bw = 5 + (i % 4) * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgMat);
      b.position.set(Math.cos(ang) * dist, bh / 2 - 2, Math.sin(ang) * dist);
      scene.add(b);
    }
  }

  function resolveCollisions(x, z, r) {
    let nx = Math.max(-ARENA_W / 2 + r, Math.min(ARENA_W / 2 - r, x));
    let nz = Math.max(-ARENA_D / 2 + r, Math.min(ARENA_D / 2 - r, z));
    for (let i = 0; i < OBSTACLES.length; i++) {
      const o = OBSTACLES[i];
      const hw = o.w / 2 + r;
      const hd = o.d / 2 + r;
      const dx = nx - o.x;
      const dz = nz - o.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const px = hw - Math.abs(dx);
        const pz = hd - Math.abs(dz);
        if (px < pz) nx += dx < 0 ? -px : px;
        else nz += dz < 0 ? -pz : pz;
      }
    }
    return { x: nx, z: nz };
  }

  function getSpawnPos(team, slotIdx) {
    const zBase = team === 'ALPHA' ? 12.6 : -12.6;
    const xBase = slotIdx === 0 ? -3.6 : (slotIdx === 1 ? 3.6 : 0);
    return { x: xBase, z: zBase, yaw: team === 'ALPHA' ? 0 : Math.PI };
  }

  function disposeUnitModel(u) {
    if (!u || !u.model) return;
    if (u.model.mixer) {
      try {
        u.model.mixer.stopAllAction();
        if (u.model.clonedRoot) u.model.mixer.uncacheRoot(u.model.clonedRoot);
      } catch (e) {}
      u.model.mixer = null;
    }
    if (u.model.weaponRig) {
      try { u.model.weaponRig.dispose(); } catch (e) {}
      u.model.weaponRig = null;
    }
    if (u.model.labelSprite && u.model.labelSprite.userData) {
      try { u.model.labelSprite.userData.tex.dispose(); } catch (e) {}
      try { u.model.labelSprite.material.dispose(); } catch (e) {}
    }
    if (u.model.root) {
      u.model.root.traverse(function (n) {
        if (!n.isMesh) return;
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        mats.forEach(function (m) {
          if (m && m.userData && m.userData._lwClonedMat) {
            try { m.dispose(); } catch (e) {}
          }
        });
      });
      if (scene) scene.remove(u.model.root);
    }
  }

  async function spawnAllUnits() {
    Object.keys(units).forEach(function (id) { disposeUnitModel(units[id]); });
    units = {};

    const st = window.LW.state;
    const peers = (window.LW.net && window.LW.net.peersInfo) ? Object.keys(window.LW.net.peersInfo) : [];
    const alphaList = [];
    const bravoList = [];

    const meProfile = { id: myId, name: st.name || 'YOU', team: myTeam, weapon: activeWeaponId, isMe: true, isBot: false };
    if (myTeam === 'ALPHA') alphaList.push(meProfile);
    else bravoList.push(meProfile);

    peers.forEach(function (pid) {
      const info = window.LW.net.peersInfo[pid] || {};
      const tm = info.team === 'BRAVO' ? 'BRAVO' : 'ALPHA';
      const entry = { id: pid, name: info.name || 'PLAYER', team: tm, weapon: info.weapon || 'rattler', isMe: false, isBot: false };
      if (tm === 'ALPHA' && alphaList.length < 2) alphaList.push(entry);
      else if (bravoList.length < 2) bravoList.push(entry);
    });

    // ONLY auto-fill empty slots with AI Bots when Host explicitly toggled AI BOTS: ON!
    if (useAiBots) {
      let botIdx = 1;
      while (alphaList.length < 2) {
        alphaList.push({ id: 'bot_a' + (botIdx++), name: 'ALLY_BOT', team: 'ALPHA', weapon: 'rattler', isMe: false, isBot: true });
      }
      while (bravoList.length < 2) {
        const bn = bravoList.length === 0 ? 'VIPER_BOT' : 'SHADOW_BOT';
        bravoList.push({ id: 'bot_b' + (botIdx++), name: bn, team: 'BRAVO', weapon: botIdx % 2 === 0 ? 'rattler' : 'gepard', isMe: false, isBot: true });
      }
    }

    hasOpposingTeam = (alphaList.length > 0 && bravoList.length > 0);

    const loadPromises = [];
    alphaList.concat(bravoList).forEach(function (cfg, globalIdx) {
      const slot = cfg.team === 'ALPHA' ? alphaList.indexOf(cfg) : bravoList.indexOf(cfg);
      const sp = getSpawnPos(cfg.team, slot);
      const palette = getPaletteForUnit(cfg.team, slot);
      const model = createSoldierModel(Object.assign({}, cfg, { palette: palette }), loadPromises);
      model.root.position.set(sp.x, 0, sp.z);
      model.root.rotation.y = sp.yaw;
      scene.add(model.root);

      const unitObj = {
        id: cfg.id, name: cfg.name, team: cfg.team, weapon: cfg.weapon,
        isMe: cfg.isMe, isBot: cfg.isBot,
        isPistol: cfg.weapon === 'viper' || cfg.weapon === 'onyx',
        slot: slot, x: sp.x, z: sp.z, yaw: sp.yaw,
        hp: 200, maxHp: 200, alive: true, crouch: false,
        walkPhase: Math.random() * 6, moving: false,
        flashTimer: 0, recoilKick: 0, aimPointWorld: null,
        botCD: 1.0 + Math.random() * 0.9,
        botStrafe: (globalIdx % 2 === 0 ? 1 : -1),
        botDirTimer: 1.4 + Math.random() * 1.5,
        model: model
      };
      units[cfg.id] = unitObj;
      loadPromises.push(attachWeaponRigToUnit(unitObj, cfg.weapon, cfg.isMe));
    });

    await Promise.race([
      Promise.allSettled(loadPromises),
      new Promise(function (res) { setTimeout(res, 2800); })
    ]);

    const me = units[myId];
    if (me) {
      yaw = me.yaw;
      pitch = 0.04;
      recoilPitch = 0;
    }
  }

  function resetRound() {
    clearTimeout(roundResetTimer);
    roundResetTimer = null;
    roundEnding = false;
    roundTime = ROUND_SECONDS;
    isReloading = false;
    curAmmo = maxAmmo;
    isCrouching = false;

    const aList = Object.values(units).filter(function (u) { return u.team === 'ALPHA'; });
    const bList = Object.values(units).filter(function (u) { return u.team === 'BRAVO'; });

    Object.values(units).forEach(function (u) {
      const slot = u.team === 'ALPHA' ? aList.indexOf(u) : bList.indexOf(u);
      const sp = getSpawnPos(u.team, Math.max(0, slot));
      u.x = sp.x; u.z = sp.z; u.yaw = sp.yaw;
      u.hp = u.maxHp; u.alive = true; u.crouch = false; u.recoilKick = 0; u.aimPointWorld = null;
      u.model.root.visible = true;
      u.model.bodyGrp.rotation.x = 0;
      u.model.bodyGrp.position.y = 0;
      u.model.hitbox.scale.y = 1;
      u.model.hitbox.position.y = 0.98;
      u.model.root.position.set(u.x, 0, u.z);
      u.model.root.rotation.y = u.yaw;
      if (u.model.labelSprite) updateNameSpriteHP(u.model.labelSprite, 1);
    });

    const me = units[myId];
    if (me) { yaw = me.yaw; pitch = 0.04; }
    showBanner('ROUND ' + roundNum + ' • FIGHT!', '#00e676', 1400);
    updateHUD();
  }

  function spawnTracerBolt(startPos, endPos, colorHex) {
    if (window.LW && window.LW.state && window.LW.state.hideFlashes) return;
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    const len = dir.length();
    if (len < 0.2) return;
    const geo = new THREE.CylinderGeometry(0.025, 0.025, Math.min(len, 5.5), 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startPos).addScaledVector(dir.normalize(), Math.min(2.75, len * 0.5));
    mesh.lookAt(endPos);
    scene.add(mesh);
    tracerBolts.push({ mesh: mesh, life: 0.13, maxLife: 0.13 });
  }

  function spawnImpactSpark(pos, colorHex) {
    const THREE = window.THREE;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 6, 6),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
    );
    m.position.copy(pos);
    scene.add(m);
    impactSparks.push({ mesh: m, life: 0.16, maxLife: 0.16 });
  }

  function getGunMuzzleWorldPos(unit) {
    const THREE = window.THREE;
    const v = new THREE.Vector3();
    if (unit && unit.model && unit.model.weaponRig && unit.model.weaponRig.muzzleAnchor) {
      unit.model.weaponRig.muzzleAnchor.getWorldPosition(v);
      return v;
    }
    if (unit && unit.model && unit.model.gunMount) {
      unit.model.gunMount.getWorldPosition(v);
      return v;
    }
    return new THREE.Vector3(unit.x, 1.3, unit.z);
  }

  function getTracerColorHex(weaponId) {
    if (window.LW && window.LW.getGunTracer && window.LW.weapons) {
      const tr = window.LW.weapons.findTracer(window.LW.getGunTracer(weaponId));
      if (tr && tr.color) return parseInt(tr.color.replace('#', ''), 16);
    }
    return 0xfde047;
  }

  function checkLineOfSight(aPos, bPos) {
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(bPos, aPos);
    const dist = dir.length();
    if (dist < 0.1) return true;
    const rc = new THREE.Raycaster(aPos, dir.normalize(), 0.2, dist - 0.35);
    return rc.intersectObjects(coverMeshes, false).length === 0;
  }

  function triggerRoundEnd(winner, remoteTriggered) {
    if (roundEnding || !active) return;
    roundEnding = true;
    stopHoldingFire();
    if (!remoteTriggered) {
      if (winner === 'ALPHA') alphaWins++;
      else bravoWins++;
      if (window.LW.net) {
        window.LW.net.broadcast({
          type: 'a3d_round_end',
          winner: winner,
          alphaWins: alphaWins,
          bravoWins: bravoWins,
          roundNum: roundNum
        });
      }
    }

    const iWonRound = winner === myTeam;
    if (iWonRound) matchCoins += 25;
    sfxUI(iWonRound ? 'claim' : 'locked');
    showBanner((iWonRound ? 'ROUND WON!' : 'ROUND LOST!') + ' (' + alphaWins + ' - ' + bravoWins + ')', iWonRound ? '#00e676' : '#f87171', 2100);
    updateHUD();

    clearTimeout(roundResetTimer);
    roundResetTimer = setTimeout(function () {
      roundResetTimer = null;
      if (!active) return;
      if (alphaWins >= WIN_ROUNDS || bravoWins >= WIN_ROUNDS) {
        finishMatch(alphaWins >= WIN_ROUNDS ? myTeam === 'ALPHA' : myTeam === 'BRAVO');
      } else {
        roundNum++;
        resetRound();
      }
    }, 2200);
  }

  function checkRoundEnd() {
    if (roundEnding || !hasOpposingTeam) return;
    const alphaAlive = Object.values(units).some(function (u) { return u.team === 'ALPHA' && u.alive; });
    const bravoAlive = Object.values(units).some(function (u) { return u.team === 'BRAVO' && u.alive; });
    if (alphaAlive && bravoAlive) return;
    triggerRoundEnd(alphaAlive ? 'ALPHA' : 'BRAVO', false);
  }

  function applyDamage(targetId, dmg, attackerUnit, isHeadshot) {
    const target = units[targetId];
    if (!target || !target.alive || roundEnding) return;
    target.hp = Math.max(0, target.hp - dmg);
    if (target.model.labelSprite) updateNameSpriteHP(target.model.labelSprite, target.hp / target.maxHp);

    if (target.isMe) {
      const fx = document.getElementById('lwa3-dmg-fx');
      if (fx && !(window.LW.state && window.LW.state.hideFlashes)) {
        fx.style.opacity = '0.7';
        setTimeout(function () { if (fx) fx.style.opacity = '0'; }, 130);
      }
    }

    if (target.hp <= 0) {
      target.alive = false;
      target.model.bodyGrp.rotation.x = Math.PI / 2;
      target.model.bodyGrp.position.y = 0.22;
      if (target.model.labelSprite) updateNameSpriteHP(target.model.labelSprite, 0);
      if (target.isMe && window.LW.net) {
        window.LW.net.broadcast({ type: 'a3d_dead', id: myId });
      }
      if (attackerUnit && attackerUnit.isMe) {
        matchKills++;
        matchCoins += 20;
        if (window.LW.sfx) window.LW.sfx.playHit(true);
        showBanner((isHeadshot ? 'HEADSHOT! ' : '') + 'ELIMINATED ' + target.name + '!', '#00e676', 950);
      }
      checkRoundEnd();
    }
    updateHUD();
  }

  function firePlayerShot() {
    const me = units[myId];
    if (!active || paused || roundEnding || !me || !me.alive || isReloading) return;
    if (curAmmo <= 0) { startReload(); return; }

    curAmmo--; updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);

    recoilPitch = Math.max(-0.08, recoilPitch - wStats.climb * 0.022);
    me.recoilKick = 0.28;
    me.flashTimer = 0.06;

    const THREE = window.THREE;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(0, 0), camera);

    const enemyHitboxes = [];
    Object.values(units).forEach(function (u) {
      if (u.alive && u.team !== myTeam) enemyHitboxes.push(u.model.hitbox);
    });

    const wallHits = rc.intersectObjects(coverMeshes, false);
    const enemyHits = rc.intersectObjects(enemyHitboxes, false);

    let maxWallDist = 999;
    let endPoint = rc.ray.origin.clone().addScaledVector(rc.ray.direction, 60);
    if (wallHits.length > 0) {
      maxWallDist = wallHits[0].distance;
      endPoint = wallHits[0].point.clone();
    }

    let hitEnemy = null;
    if (enemyHits.length > 0 && enemyHits[0].distance < maxWallDist && enemyHits[0].distance > 0.6) {
      hitEnemy = enemyHits[0];
      endPoint = hitEnemy.point.clone();
    }

    me.aimPointWorld = endPoint.clone();
    me.model.gunMount.lookAt(endPoint);
    me.model.root.updateMatrixWorld(true);

    const muzzlePos = getGunMuzzleWorldPos(me);
    if (me.model.muzzleFlash && !wStats.suppressed && !(window.LW.state && window.LW.state.hideFlashes)) {
      me.model.muzzleFlash.position.copy(me.model.gunMount.worldToLocal(muzzlePos.clone()));
      me.model.muzzleFlash.visible = true;
    }

    const trHex = getTracerColorHex(activeWeaponId);
    spawnTracerBolt(muzzlePos, endPoint, trHex);

    if (window.LW.net) {
      window.LW.net.broadcast({
        type: 'a3d_shot',
        sx: muzzlePos.x, sy: muzzlePos.y, sz: muzzlePos.z,
        ex: endPoint.x, ey: endPoint.y, ez: endPoint.z,
        color: trHex, weapon: activeWeaponId
      });
    }

    if (hitEnemy) {
      const uid = hitEnemy.object.userData.unitId;
      const targetUnit = units[uid];
      const localHitY = targetUnit ? hitEnemy.point.y - targetUnit.model.root.position.y : hitEnemy.point.y;
      const isHead = localHitY >= (targetUnit && targetUnit.crouch ? 1.02 : 1.48);
      const dmg = Math.round(wStats.dmg * (isHead ? 1.5 : 1.0));

      spawnImpactSpark(hitEnemy.point, isHead ? 0xfacc15 : 0xef4444);
      const ch = document.getElementById('lwa3-ch');
      if (ch) { ch.classList.add('hit'); setTimeout(function () { if (ch) ch.classList.remove('hit'); }, 110); }
      if (isHead) showBanner('HEADSHOT! ⚡', '#facc15', 750);
      if (window.LW.sfx && targetUnit && targetUnit.hp - dmg > 0) window.LW.sfx.playHit(false);

      applyDamage(uid, dmg, me, isHead);
      if (window.LW.net && targetUnit && !targetUnit.isBot) {
        window.LW.net.broadcast({ type: 'a3d_hit', target: uid, dmg: dmg, shooter: myId });
      }
    } else if (wallHits.length > 0) {
      spawnImpactSpark(wallHits[0].point, 0x38bdf8);
    }

    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire) return;
    isHoldingFire = true;
    const btn = document.getElementById('lwa3-fire');
    if (btn) btn.classList.add('holding');
    firePlayerShot();
    if (wStats && wStats.autoFire) {
      const delay = Math.max(80, Math.round(60000 / wStats.rpm));
      clearInterval(fireInterval);
      fireInterval = setInterval(function () {
        if (isHoldingFire && !paused && !isReloading) firePlayerShot();
      }, delay);
    }
  }

  function stopHoldingFire() {
    isHoldingFire = false; clearInterval(fireInterval); fireInterval = null;
    const btn = document.getElementById('lwa3-fire');
    if (btn) btn.classList.remove('holding');
  }

  function startReload() {
    if (isReloading || curAmmo === maxAmmo || !active) return;
    isReloading = true; stopHoldingFire();
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start');
    updateHUD();
    setTimeout(function () {
      if (!active) return;
      curAmmo = maxAmmo; isReloading = false;
      if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done');
      updateHUD();
    }, (wStats ? wStats.reload : 1.7) * 1000);
  }

  function switchActiveGun() {
    const st = window.LW.state;
    const nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId) return;
    stopHoldingFire(); isReloading = false;
    activeWeaponId = nextId;
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag; maxAmmo = wStats.mag;
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    if (units[myId]) {
      units[myId].weapon = activeWeaponId;
      attachWeaponRigToUnit(units[myId], activeWeaponId, true);
    }
    if (window.LW.net) window.LW.net.broadcast({ type: 'a3d_weapon', id: myId, weapon: activeWeaponId });
    updateHUD();
  }

  function applySoftAimAssist(dt) {
    const me = units[myId];
    if (!isHoldingFire || paused || roundEnding || !me || !me.alive || !window.THREE) return;
    const THREE = window.THREE;
    const eyeMe = new THREE.Vector3(me.x, me.crouch ? 1.25 : 1.6, me.z);
    let bestDelta = 0.28, chosenDelta = 0;

    Object.values(units).forEach(function (u) {
      if (!u.alive || u.team === myTeam) return;
      const dist = Math.hypot(u.x - me.x, u.z - me.z);
      if (dist > 30 || dist < 1.2) return;
      const targetYaw = Math.atan2(-(u.x - me.x), -(u.z - me.z));
      let dYaw = targetYaw - yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      if (Math.abs(dYaw) < bestDelta && checkLineOfSight(eyeMe, new THREE.Vector3(u.x, 1.3, u.z))) {
        bestDelta = Math.abs(dYaw); chosenDelta = dYaw;
      }
    });

    if (chosenDelta !== 0) yaw += chosenDelta * Math.min(1, dt * 5.2);
  }

  function updateBots(dt) {
    if (!useAiBots) return;
    if (!isHost && window.LW.net && Object.keys(window.LW.net.peersInfo || {}).length > 0) return;
    const THREE = window.THREE;
    const allUnits = Object.values(units);

    allUnits.forEach(function (bot) {
      if (!bot.isBot || !bot.alive || roundEnding) return;

      let nearest = null, bestDist = 999;
      allUnits.forEach(function (u) {
        if (!u.alive || u.team === bot.team) return;
        const d = Math.hypot(u.x - bot.x, u.z - bot.z);
        if (d < bestDist) { bestDist = d; nearest = u; }
      });
      if (!nearest) return;

      const dx = nearest.x - bot.x, dz = nearest.z - bot.z;
      const targetYaw = Math.atan2(-dx, -dz);
      bot.yaw = targetYaw;

      const eyeA = new THREE.Vector3(bot.x, 1.35, bot.z);
      const eyeB = new THREE.Vector3(nearest.x, 1.25, nearest.z);
      const canSee = checkLineOfSight(eyeA, eyeB);

      bot.botDirTimer -= dt;
      if (bot.botDirTimer <= 0) {
        bot.botDirTimer = 1.1 + Math.random() * 1.4;
        bot.botStrafe = Math.random() < 0.5 ? -1 : 1;
      }

      const fwdX = -Math.sin(targetYaw), fwdZ = -Math.cos(targetYaw);
      const rgtX = Math.cos(targetYaw), rgtZ = -Math.sin(targetYaw);

      let mvX = rgtX * bot.botStrafe * 0.72;
      let mvZ = rgtZ * bot.botStrafe * 0.72;
      if (bestDist > 11 || !canSee) { mvX += fwdX * 0.85; mvZ += fwdZ * 0.85; }
      else if (bestDist < 5.5) { mvX -= fwdX * 0.5; mvZ -= fwdZ * 0.5; }

      const len = Math.hypot(mvX, mvZ) || 1;
      const res = resolveCollisions(bot.x + (mvX / len) * BOT_SPEED * dt, bot.z + (mvZ / len) * BOT_SPEED * dt, PLAYER_RADIUS);
      bot.moving = Math.hypot(res.x - bot.x, res.z - bot.z) > 0.01;
      bot.x = res.x; bot.z = res.z; bot.aimPointWorld = eyeB.clone();

      if (canSee) {
        bot.botCD -= dt;
        if (bot.botCD <= 0) {
          bot.botCD = 0.85 + Math.random() * 0.75;
          bot.flashTimer = 0.06; bot.recoilKick = 0.22;
          const mPos = getGunMuzzleWorldPos(bot);
          if (bot.model.muzzleFlash && !(window.LW.state && window.LW.state.hideFlashes)) {
            bot.model.muzzleFlash.position.copy(bot.model.gunMount.worldToLocal(mPos.clone()));
            bot.model.muzzleFlash.visible = true;
          }
          const tPos = new THREE.Vector3(nearest.x + (Math.random() - 0.5) * 0.8, 1.2 + (Math.random() - 0.5) * 0.4, nearest.z + (Math.random() - 0.5) * 0.8);
          spawnTracerBolt(mPos, tPos, bot.team === 'BRAVO' ? 0xfb7185 : 0x38bdf8);
          if (Math.random() < 0.54) applyDamage(nearest.id, 14, bot, false);
          if (window.LW.sfx && bestDist < 22) window.LW.sfx.playShot(bot.weapon || 'rattler', false);
        }
      }
    });
  }

  function updateUnitVisuals(dt, ts) {
    ensureMathScratch();

    Object.values(units).forEach(function (u) {
      if (!u.model) return;
      u.model.root.position.set(u.x, 0, u.z);
      u.model.root.rotation.y = u.yaw;

      if (u.flashTimer > 0) {
        u.flashTimer -= dt;
        if (u.flashTimer <= 0 && u.model.muzzleFlash) u.model.muzzleFlash.visible = false;
      }
      u.recoilKick = Math.max(0, (u.recoilKick || 0) - dt * 1.6);

      if (u.alive) {
        if (u.moving) u.walkPhase += dt * 11.5;

        const strideBob = u.moving ? Math.abs(Math.sin(u.walkPhase)) * 0.045 : 0;
        const targetY = (u.crouch ? -0.34 : 0) + strideBob;
        u.model.bodyGrp.position.y += (targetY - u.model.bodyGrp.position.y) * Math.min(1, dt * 14);
        u.model.bodyGrp.rotation.x = u.recoilKick * 0.14;
        u.model.hitbox.scale.y = u.crouch ? 0.72 : 1;
        u.model.hitbox.position.y = u.crouch ? 0.7 : 0.98;

        if (!u.model.hasModelLoaded) {
          if (u.moving) {
            const sw = Math.sin(u.walkPhase) * 0.58;
            u.model.lLeg.rotation.x = sw; u.model.rLeg.rotation.x = -sw;
          } else {
            u.model.lLeg.rotation.x *= 0.82; u.model.rLeg.rotation.x *= 0.82;
          }
        }

        if (u.model.useProceduralPose && u.model.rig) {
          applyWorldSpaceCombatPose(u.model.rig, u.model.root, u.model.bodyGrp, u.walkPhase, u.moving, u.crouch, u.recoilKick, ts || 0, u.isPistol);
        }

        if (u.model.mixer) {
          if (u.model.walkAction && u.model.idleAction) {
            const want = u.moving ? 'walk' : 'idle';
            if (want !== u.model.curAnimState) {
              u.model.curAnimState = want;
              if (want === 'walk') {
                u.model.walkAction.setEffectiveWeight(1);
                u.model.idleAction.crossFadeTo(u.model.walkAction, 0.18, false);
              } else {
                u.model.idleAction.setEffectiveWeight(1);
                u.model.walkAction.crossFadeTo(u.model.idleAction, 0.18, false);
              }
            }
          } else if (u.model.idleAction) {
            // Single-clip GLB: subtle pace lift when moving
            u.model.idleAction.setEffectiveTimeScale(u.moving ? 1.25 : 0.85);
          }
          u.model.mixer.update(dt);
          // For pistols/revolvers on a rifle-aiming animation, pull left support hand slightly closer to right palm
          if (u.isPistol && u.model.rig) {
            nudgeLeftHandTowardPistol(u.model.rig);
          }
        }

        u.model.root.updateMatrixWorld(true);
        if (u.model.rig && u.model.rig.rHand) {
          u.model.rig.rHand.getWorldPosition(_tmpV1);
          if (!u.isPistol && u.model.rig.lHand) {
            // Anchor rifle/SMG/shotgun nicely between right trigger hand & left support hand
            u.model.rig.lHand.getWorldPosition(_tmpV2);
            _tmpV1.lerp(_tmpV2, 0.34);
          }
          u.model.bodyGrp.worldToLocal(_tmpV1);
          _tmpV1.z -= (u.isPistol ? 0.06 : 0.04);
          _tmpV1.y += 0.02;
          u.model.gunMount.position.copy(_tmpV1);
        } else {
          u.model.gunMount.position.set(0.18, 1.24, -0.34);
        }

        if (u.isMe && camera) {
          const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
          _tmpV2.set(u.x + fwdX * 28, (u.crouch ? 1.2 : 1.56) - Math.sin(pitch) * 18, u.z + fwdZ * 28);
          u.model.gunMount.lookAt(_tmpV2);
        } else if (u.aimPointWorld) {
          u.model.gunMount.lookAt(u.aimPointWorld);
        } else {
          const fwdX = -Math.sin(u.yaw), fwdZ = -Math.cos(u.yaw);
          _tmpV2.set(u.x + fwdX * 20, 1.35, u.z + fwdZ * 20);
          u.model.gunMount.lookAt(_tmpV2);
        }

        if (u.model.weaponRig && u.model.weaponRig.group) {
          u.model.weaponRig.group.position.z = -u.recoilKick * 0.24;
        }
      }
    });
  }

  function updateTPPCamera(dt) {
    const me = units[myId];
    if (!me || !camera) return;
    const THREE = window.THREE;

    recoilPitch += (0 - recoilPitch) * Math.min(1, dt * 12);
    const effPitch = Math.max(-0.44, Math.min(0.46, pitch + recoilPitch + camCfg.pitchBias));

    const targetFov = isADS ? 42 : 62;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
    camera.updateProjectionMatrix();

    const dist = isADS ? Math.max(1.15, camCfg.dist * 0.68) : camCfg.dist;
    const shoulder = isADS ? camCfg.shoulder * 0.88 : camCfg.shoulder;
    const headY = (me.crouch ? camCfg.height - 0.36 : camCfg.height);

    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rgtX = Math.cos(yaw), rgtZ = -Math.sin(yaw);

    const anchor = new THREE.Vector3(me.x + rgtX * shoulder, headY, me.z + rgtZ * shoulder);
    const backDir = new THREE.Vector3(
      -fwdX * Math.cos(effPitch) + rgtX * 0.04,
      Math.sin(effPitch) * 0.85 + 0.08,
      -fwdZ * Math.cos(effPitch) + rgtZ * 0.04
    ).normalize();

    const rc = new THREE.Raycaster(anchor, backDir, 0.2, dist);
    const hits = rc.intersectObjects(coverMeshes, false);
    const finalDist = hits.length > 0 ? Math.max(0.8, hits[0].distance - 0.28) : dist;

    camera.position.copy(anchor).addScaledVector(backDir, finalDist);
    const lookTarget = new THREE.Vector3(anchor.x + fwdX * 26, headY - Math.sin(effPitch - camCfg.pitchBias) * 16, anchor.z + fwdZ * 26);
    camera.lookAt(lookTarget);
  }

  function updateFX(dt) {
    for (let i = tracerBolts.length - 1; i >= 0; i--) {
      const b = tracerBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); tracerBolts.splice(i, 1);
      } else { b.mesh.material.opacity = b.life / b.maxLife; }
    }
    for (let i = impactSparks.length - 1; i >= 0; i--) {
      const s = impactSparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); impactSparks.splice(i, 1);
      } else {
        const sc = 1 + (1 - s.life / s.maxLife) * 1.4;
        s.mesh.scale.set(sc, sc, sc); s.mesh.material.opacity = s.life / s.maxLife;
      }
    }
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;

    if (!paused) {
      const me = units[myId];
      if (me && me.alive && !roundEnding) {
        const mag = Math.hypot(joyX, joyY);
        if (mag > 0.08) {
          const spd = me.crouch ? CROUCH_SPEED : PLAYER_SPEED;
          const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
          const rgtX = Math.cos(yaw), rgtZ = -Math.sin(yaw);
          const mx = rgtX * joyX + fwdX * (-joyY);
          const mz = rgtZ * joyX + fwdZ * (-joyY);
          const res = resolveCollisions(me.x + mx * spd * dt, me.z + mz * spd * dt, PLAYER_RADIUS);
          me.x = res.x; me.z = res.z; me.moving = true;
        } else {
          me.moving = false;
        }
        applySoftAimAssist(dt);
        me.yaw = yaw; me.crouch = isCrouching;
      }

      if (ts - lastSyncTs > 95 && window.LW.net && me) {
        lastSyncTs = ts;
        window.LW.net.broadcast({
          type: 'a3d_pos',
          id: myId, x: me.x, z: me.z, yaw: me.yaw, crouch: me.crouch, moving: me.moving, hp: me.hp, alive: me.alive
        });
      }

      updateBots(dt);
      updateUnitVisuals(dt, ts);
      updateTPPCamera(dt);
      updateFX(dt);
      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(gameLoop);
  }

  function showBanner(msg, color, ms) {
    const el = document.getElementById('lwa3-banner');
    if (!el) return;
    el.textContent = msg; el.style.color = color || '#ffffff'; el.style.borderColor = color || '#38bdf8'; el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, ms || 1200);
  }

  function setCamAdjustBadge(on) {
    const el = document.getElementById('lwa3-cam-badge');
    if (el) el.style.display = on ? 'block' : 'none';
  }

  function updateHUD() {
    const me = units[myId];
    const hpNum = document.getElementById('lwa3-hp-num');
    const hpFill = document.getElementById('lwa3-hp-fill');
    if (me && hpNum && hpFill) {
      hpNum.textContent = String(Math.round(me.hp));
      const pct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100));
      hpFill.style.height = pct + '%'; hpFill.style.background = pct < 30 ? '#ef4444' : '#ffffff';
    }
    const sa = document.getElementById('lwa3-score-a');
    const sb = document.getElementById('lwa3-score-b');
    const rnd = document.getElementById('lwa3-round');
    if (sa) sa.textContent = String(alphaWins);
    if (sb) sb.textContent = String(bravoWins);
    if (rnd) rnd.textContent = 'R' + roundNum;

    const ac = document.getElementById('lwa3-ammo-cur');
    const am = document.getElementById('lwa3-ammo-max');
    const wn = document.getElementById('lwa3-wname');
    if (ac) ac.textContent = isReloading ? '..' : String(curAmmo);
    if (am) am.textContent = String(maxAmmo);
    if (wn && wStats) wn.textContent = wStats.name;
  }

  function injectCSS() {
    if (document.getElementById('lw-arena3d-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-arena3d-css';
    s.textContent = [
      '#lw-arena3d-root { position:absolute; inset:0; z-index:28; overflow:hidden; background:#041028; touch-action:none; }',
      '.lwa3-ch { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:26px; height:26px; border:1.5px solid rgba(255,255,255,0.85); border-radius:50%; z-index:15; pointer-events:none; transition:transform 0.08s, border-color 0.08s; }',
      '.lwa3-ch::after { content:""; position:absolute; top:50%; left:50%; width:4px; height:4px; border-radius:50%; background:#00e676; transform:translate(-50%,-50%); }',
      '.lwa3-ch.hit { border-color:#ef4444; transform:translate(-50%,-50%) scale(1.35); }',
      '#lwa3-joy-zone { position:absolute; left:18px; bottom:24px; width:126px; height:126px; border-radius:50%; background:rgba(8,22,48,0.42); border:2px solid rgba(56,189,248,0.45); z-index:19; touch-action:none; }',
      '#lwa3-joy-knob { position:absolute; top:50%; left:50%; width:52px; height:52px; margin:-26px 0 0 -26px; border-radius:50%; background:rgba(56,189,248,0.55); border:2px solid #fff; pointer-events:none; }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function buildHUD() {
    const st = window.LW.state;
    const hl = getHudLayout();
    const hasSecondGun = st.equippedPrimary && st.equippedSecondary && st.equippedPrimary !== st.equippedSecondary;

    const hud = document.createElement('div');
    hud.id = 'lwa3-hud';
    hud.style.cssText = 'position:absolute;inset:0;z-index:10;pointer-events:none;';
    hud.innerHTML =
      '<div id="lwa3-dmg-fx" style="position:absolute;inset:0;background:radial-gradient(circle,transparent 35%,rgba(239,68,68,0.65) 100%);opacity:0;pointer-events:none;transition:opacity 0.1s;z-index:12;"></div>' +
      '<div id="lwa3-look-zone" style="position:absolute;inset:0;z-index:8;pointer-events:auto;touch-action:none;"></div>' +
      '<div class="lwa3-ch" id="lwa3-ch"></div>' +
      '<div id="lwa3-cam-badge" class="font-hud" style="position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(4,16,40,0.92);border:1.5px solid #00e676;color:#00e676;padding:6px 14px;font-size:11px;display:none;z-index:26;text-align:center;">📷 CAMERA ADJUST • DRAG UP/DOWN = HEIGHT • LEFT/RIGHT = ZOOM</div>' +
      '<div id="lwa3-banner" class="font-hud" style="position:absolute;top:58px;left:50%;transform:translateX(-50%);background:rgba(4,12,28,0.9);border:1.5px solid #00e676;padding:6px 18px;font-size:14px;display:none;z-index:24;"></div>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:6px;z-index:20;">' +
      '<button id="lwa3-pause" style="pointer-events:auto;width:36px;height:36px;border-radius:50%;background:rgba(10,20,40,0.68);border:2px solid #fff;color:#fff;font-weight:900;">||</button>' +
      '<div id="lwa3-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">200</div>' +
      '<div class="lw-v-hp-track" style="height:100px;"><div class="lw-v-hp-fill" id="lwa3-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:rgba(6,16,36,0.84);border:1px solid rgba(148,163,184,0.35);padding:4px 12px;z-index:20;">' +
      '<span class="font-hud" id="lwa3-score-a" style="color:#38bdf8;font-size:15px;">0</span>' +
      '<span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span>' +
      '<span class="font-hud" id="lwa3-round" style="font-size:11px;color:#facc15;">R1</span>' +
      '<span id="lwa3-timer" class="font-hud" style="font-size:11px;margin:0 4px;">01:30</span>' +
      '<span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span>' +
      '<span class="font-hud" id="lwa3-score-b" style="color:#f43f5e;font-size:15px;">0</span>' +
      '<button id="lwa3-mic" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;margin-left:6px;">🔇</button>' +
      '<button id="lwa3-players" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;">👥</button>' +
      '<button id="lwa3-cam-preset" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;" title="Camera View">📷</button>' +
      '</div>' +
      '<div style="position:absolute;top:12px;right:16px;text-align:right;z-index:20;text-shadow:0 2px 6px #000;">' +
      '<div id="lwa3-wname" class="font-hud" style="font-size:11px;color:#38bdf8;">VIPER</div>' +
      '<div class="font-hud" style="font-size:17px;"><span id="lwa3-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwa3-ammo-max">17</span></span></div></div>' +
      '<div id="lwa3-joy-zone" style="pointer-events:auto;"><div id="lwa3-joy-knob"></div></div>' +
      '<button id="lwa3-crouch" class="lw-btn-dark" style="pointer-events:auto;position:absolute;bottom:22px;right:118px;padding:7px 11px;font-size:10px;z-index:20;">CROUCH</button>' +
      (hasSecondGun ? '<button id="lwa3-switch" class="lw-btn-blue" style="pointer-events:auto;position:absolute;bottom:62px;right:118px;padding:7px 10px;font-size:10px;z-index:20;">SWITCH</button>' : '') +
      '<div style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;">' +
      '<button id="lwa3-aim" class="lw-circle-btn" style="pointer-events:auto;">' + esc(t('aim')) + '</button></div>' +
      '<div style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;">' +
      '<button id="lwa3-reload" class="lw-btn-dark" style="pointer-events:auto;padding:8px 13px;font-size:11px;white-space:nowrap;">' + esc(t('reload')) + '</button></div>' +
      '<div style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;">' +
      '<button id="lwa3-fire" class="lw-circle-btn" style="pointer-events:auto;">' + esc(t('fire')) + '</button></div>' +
      '<div id="lwa3-mute-drawer" style="pointer-events:auto;position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(6,16,36,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:220px;display:none;z-index:30;"></div>';

    rootEl.appendChild(hud);
    bindControls();
  }

  function bindControls() {
    const joyZone = document.getElementById('lwa3-joy-zone');
    const joyKnob = document.getElementById('lwa3-joy-knob');
    const lookZone = document.getElementById('lwa3-look-zone');

    const hl = getHudLayout();
    if (hl.aim.x < 24 && hl.aim.y > 68) joyZone.style.bottom = '112px';

    joyZone.addEventListener('pointerdown', function (e) {
      e.preventDefault(); joyPointerId = e.pointerId;
      const r = joyZone.getBoundingClientRect();
      joyCenterX = r.left + r.width / 2; joyCenterY = r.top + r.height / 2;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
    });
    joyZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== joyPointerId) return;
      const maxR = 42;
      const dRaw = toAppDelta(e.clientX - joyCenterX, e.clientY - joyCenterY);
      const d = Math.hypot(dRaw.dx, dRaw.dy);
      const cl = Math.min(maxR, d);
      const ang = Math.atan2(dRaw.dy, dRaw.dx);
      const ox = Math.cos(ang) * cl, oy = Math.sin(ang) * cl;
      joyKnob.style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px)';
      joyX = ox / maxR; joyY = oy / maxR;
    });
    function endJoy(e) {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null; joyX = 0; joyY = 0;
      joyKnob.style.transform = 'translate(0px,0px)';
    }
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);

    lookZone.addEventListener('pointerdown', function (e) {
      activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      const pids = Object.keys(activePointers);
      if (pids.length === 2) {
        clearTimeout(camHoldTimer); camAdjustMode = false; setCamAdjustBadge(false);
        const p1 = activePointers[pids[0]], p2 = activePointers[pids[1]];
        pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        pinchStartCamDist = camCfg.dist;
        return;
      }
      if (lookPointerId !== null) return;
      lookPointerId = e.pointerId; lookSX = e.clientX; lookSY = e.clientY;
      lookOriginX = e.clientX; lookOriginY = e.clientY;
      clearTimeout(camHoldTimer);
      camHoldTimer = setTimeout(function () {
        if (lookPointerId === e.pointerId && !paused) {
          camAdjustMode = true; setCamAdjustBadge(true);
          if (window.LW && window.LW.sfx && typeof window.LW.sfx.vibrate === 'function') window.LW.sfx.vibrate(22);
        }
      }, 420);
    });

    lookZone.addEventListener('pointermove', function (e) {
      if (activePointers[e.pointerId]) { activePointers[e.pointerId].x = e.clientX; activePointers[e.pointerId].y = e.clientY; }
      const pids = Object.keys(activePointers);
      if (pids.length === 2 && pinchStartDist > 10) {
        const p1 = activePointers[pids[0]], p2 = activePointers[pids[1]];
        const curD = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        camCfg.dist = Math.max(1.3, Math.min(4.6, pinchStartCamDist + (pinchStartDist - curD) * 0.014));
        return;
      }
      if (e.pointerId !== lookPointerId || paused) return;
      if (!camAdjustMode && Math.hypot(e.clientX - lookOriginX, e.clientY - lookOriginY) > 10) clearTimeout(camHoldTimer);
      const d = toAppDelta(e.clientX - lookSX, e.clientY - lookSY);
      lookSX = e.clientX; lookSY = e.clientY;
      if (camAdjustMode) {
        camCfg.dist = Math.max(1.3, Math.min(4.6, camCfg.dist + d.dx * 0.012));
        camCfg.height = Math.max(1.28, Math.min(2.3, camCfg.height - d.dy * 0.0045));
      } else {
        yaw -= d.dx * (isADS ? 0.004 : 0.0065);
        pitch = Math.max(-0.42, Math.min(0.42, pitch + d.dy * (isADS ? 0.003 : 0.0048)));
      }
    });

    function endLook(e) {
      delete activePointers[e.pointerId];
      if (Object.keys(activePointers).length < 2 && pinchStartDist > 0) { pinchStartDist = 0; saveCamConfig(); }
      if (e.pointerId !== lookPointerId) return;
      clearTimeout(camHoldTimer);
      if (camAdjustMode) { camAdjustMode = false; setCamAdjustBadge(false); saveCamConfig(); showBanner('CAMERA SAVED!', '#00e676', 800); }
      lookPointerId = null;
    }
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);

    const fireBtn = document.getElementById('lwa3-fire');
    fireBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      firePtrId = e.pointerId; fireSX = e.clientX; fireSY = e.clientY;
      fireStartX = e.clientX; fireStartY = e.clientY;
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
      if (window.LW && window.LW.sfx && typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      startHoldingFire();
    });
    fireBtn.addEventListener('pointermove', function (e) {
      if (e.pointerId !== firePtrId || !isHoldingFire || paused) return;
      const d = toAppDelta(e.clientX - fireSX, e.clientY - fireSY);
      fireSX = e.clientX; fireSY = e.clientY;
      yaw -= d.dx * (isADS ? 0.0038 : 0.0065);
      pitch = Math.max(-0.42, Math.min(0.42, pitch + d.dy * (isADS ? 0.0032 : 0.0052)));
      const dBtn = toAppDelta(e.clientX - fireStartX, e.clientY - fireStartY);
      fireBtn.style.transform = 'translate3d(' + Math.max(-16, Math.min(16, dBtn.dx)).toFixed(1) + 'px,' + Math.max(-16, Math.min(16, dBtn.dy)).toFixed(1) + 'px,0) scale(0.92)';
    });
    function endFirePtr(e) {
      if (e && firePtrId !== null && e.pointerId !== firePtrId) return;
      firePtrId = null; fireBtn.style.transform = ''; stopHoldingFire();
    }
    fireBtn.addEventListener('pointerup', endFirePtr);
    fireBtn.addEventListener('pointercancel', endFirePtr);

    document.getElementById('lwa3-aim').onclick = function () { isADS = !isADS; sfxUI('tip'); this.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)'; };
    document.getElementById('lwa3-reload').onclick = startReload;
    document.getElementById('lwa3-crouch').onclick = function () { isCrouching = !isCrouching; sfxUI('tip'); this.style.borderColor = isCrouching ? '#00e676' : 'rgba(148,163,184,0.34)'; };
    const swBtn = document.getElementById('lwa3-switch');
    if (swBtn) swBtn.onclick = switchActiveGun;

    // Fixed Camera Preset Cycle: CLOSE (1.55) -> TACTICAL (2.65) -> WIDE (3.75) -> CLOSE
    document.getElementById('lwa3-cam-preset').onclick = function () {
      sfxUI('tip');
      if (camCfg.dist < 2.0) {
        camCfg = { dist: 2.65, height: 1.72, shoulder: 0.68, pitchBias: 0.04 };
        showBanner('CAM: TACTICAL VIEW', '#38bdf8', 900);
      } else if (camCfg.dist < 3.2) {
        camCfg = { dist: 3.75, height: 1.94, shoulder: 0.78, pitchBias: 0.04 };
        showBanner('CAM: WIDE VIEW', '#38bdf8', 900);
      } else {
        camCfg = { dist: 1.55, height: 1.66, shoulder: 0.62, pitchBias: 0.04 };
        showBanner('CAM: CLOSE BACK VIEW', '#38bdf8', 900);
      }
      saveCamConfig();
    };

    document.getElementById('lwa3-mic').onclick = async function () {
      if (!window.LW.net) return;
      const on = await window.LW.net.toggleMic();
      this.textContent = on ? '🎙️' : '🔇';
      this.style.borderColor = on ? '#00e676' : 'rgba(148,163,184,0.34)';
    };
    document.getElementById('lwa3-players').onclick = function () { sfxUI('tip'); muteDrawerOpen = !muteDrawerOpen; renderMuteDrawer(); };
    document.getElementById('lwa3-pause').onclick = openPause;
  }

  function renderMuteDrawer() {
    const box = document.getElementById('lwa3-mute-drawer');
    if (!box) return;
    if (!muteDrawerOpen || !window.LW.net) { box.style.display = 'none'; return; }
    const net = window.LW.net;
    const pids = Object.keys(net.peersInfo);
    if (pids.length === 0) {
      box.innerHTML = '<div style="font-size:12px;color:#94a3b8;font-weight:800;text-align:center;">' + (useAiBots ? 'Playing with AI Squad Bots.' : 'No other players connected.') + '</div>';
    } else {
      box.innerHTML = '<div style="font-size:11px;color:#38bdf8;font-weight:900;margin-bottom:6px;">VOICE CHAT</div>' +
        pids.map(function (pid) {
          const info = net.peersInfo[pid];
          const muted = !!net.mutedPeers[pid];
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;">' +
            '<span style="font-size:12px;font-weight:800;">' + esc(info.name) + '</span>' +
            '<button class="lw-btn-dark" data-a3m="' + esc(pid) + '" style="padding:3px 9px;font-size:11px;">' + (muted ? '🔇' : '🔊') + '</button></div>';
        }).join('');
      box.querySelectorAll('[data-a3m]').forEach(function (b) {
        b.onclick = function () { net.togglePeerMute(this.getAttribute('data-a3m')); renderMuteDrawer(); };
      });
    }
    box.style.display = 'block';
  }

  function openPause() {
    paused = true; stopHoldingFire(); sfxUI('back');
    const old = document.getElementById('lwa3-pause-modal');
    if (old) old.remove();
    const st = window.LW.state;
    const m = document.createElement('div');
    m.id = 'lwa3-pause-modal'; m.className = 'lw-modal-overlay'; m.style.zIndex = '65';
    m.innerHTML =
      '<div class="lw-modal-box" style="max-width:430px;text-align:center;">' +
      '<div class="font-hud" style="font-size:25px;margin-bottom:10px;">CLASH 3D • PAUSED</div>' +
      '<div style="font-size:12px;color:#7dd3fc;font-weight:700;margin-bottom:10px;">TIP: Press &amp; hold screen center to customize camera height/zoom!</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;margin-bottom:12px;border-top:1px solid rgba(255,255,255,0.14);border-bottom:1px solid rgba(255,255,255,0.14);">' +
      '<span style="font-size:14px;font-weight:900;">' + esc(t('sound')) + '</span>' +
      '<div class="lw-toggle ' + (st.sound ? 'on' : '') + '" id="lwa3-snd"><div class="lw-toggle-knob"></div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;">' +
      '<button class="lw-btn-green" id="lwa3-res" style="width:100%;">▶ ' + esc(t('resume')) + '</button>' +
      '<button class="lw-btn-blue" id="lwa3-cam-rst" style="width:100%;">📷 RESET CAMERA DEFAULT</button>' +
      '<button class="lw-btn-dark" id="lwa3-ext" style="width:100%;color:#f87171;">EXIT TO LOBBY</button></div></div>';
    document.body.appendChild(m);
    document.getElementById('lwa3-snd').onclick = function () { st.sound = !st.sound; this.classList.toggle('on', st.sound); window.LW.save(); sfxUI(st.sound ? 'toggle_on' : 'toggle_off'); };
    document.getElementById('lwa3-cam-rst').onclick = function () { sfxUI('tip'); camCfg = { dist: 2.65, height: 1.72, shoulder: 0.68, pitchBias: 0.04 }; saveCamConfig(); m.remove(); paused = false; showBanner('CAMERA RESET', '#38bdf8', 900); };
    document.getElementById('lwa3-res').onclick = function () { sfxUI('continue'); m.remove(); paused = false; };
    document.getElementById('lwa3-ext').onclick = function () { sfxUI('back'); m.remove(); stop(); if (window.LW.lobby) window.LW.lobby.open('HOME'); };
  }

  function bindNet() {
    if (netBound || !window.LW.net) return;
    netBound = true;
    window.LW.net.onDataListeners.push(function (pid, data) {
      if (!active || !data) return;
      if (data.type === 'a3d_pos' && units[pid]) {
        units[pid].x = data.x; units[pid].z = data.z; units[pid].yaw = data.yaw;
        units[pid].crouch = !!data.crouch; units[pid].moving = !!data.moving;
        if (typeof data.hp === 'number') {
          units[pid].hp = data.hp;
          if (units[pid].model.labelSprite) updateNameSpriteHP(units[pid].model.labelSprite, data.hp / units[pid].maxHp);
        }
      } else if (data.type === 'a3d_shot' && window.THREE) {
        const THREE = window.THREE;
        if (units[pid]) {
          units[pid].aimPointWorld = new THREE.Vector3(data.ex, data.ey, data.ez);
          units[pid].recoilKick = 0.24;
        }
        spawnTracerBolt(new THREE.Vector3(data.sx, data.sy, data.sz), new THREE.Vector3(data.ex, data.ey, data.ez), data.color || 0xfb7185);
        if (window.LW.sfx) window.LW.sfx.playShot(data.weapon || 'rattler', false);
      } else if (data.type === 'a3d_hit' && data.target === myId) {
        applyDamage(myId, data.dmg || 16, units[pid] || null, false);
      } else if (data.type === 'a3d_dead' && units[data.id]) {
        const victim = units[data.id];
        if (victim.alive) {
          victim.hp = 0; victim.alive = false;
          victim.model.bodyGrp.rotation.x = Math.PI / 2;
          victim.model.bodyGrp.position.y = 0.22;
          if (victim.model.labelSprite) updateNameSpriteHP(victim.model.labelSprite, 0);
          checkRoundEnd();
        }
      } else if (data.type === 'a3d_weapon' && units[data.id]) {
        units[data.id].weapon = data.weapon;
        attachWeaponRigToUnit(units[data.id], data.weapon, false);
      } else if (data.type === 'a3d_round_end' && !roundEnding) {
        alphaWins = Number(data.alphaWins) || alphaWins;
        bravoWins = Number(data.bravoWins) || bravoWins;
        roundNum = Number(data.roundNum) || roundNum;
        triggerRoundEnd(data.winner || 'ALPHA', true);
      }
    });
  }

  function finishMatch(won) {
    const fKills = matchKills;
    const fCoins = matchCoins + (won ? 50 : 15);
    const prevBots = useAiBots;
    const prevHost = isHost;
    stop();

    window.LW.addCoins(fCoins);
    const res = window.LW.recordMatchResult({ won: won, kills: fKills });
    sfxUI(won ? 'wheel_win' : 'back');

    const wrap = document.createElement('div');
    wrap.className = 'lw-modal-overlay'; wrap.style.zIndex = '98500';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:450px;text-align:center;">' +
      '<div class="font-hud" style="font-size:30px;font-weight:900;color:' + (won ? '#00e676' : '#f87171') + ';margin-bottom:8px;">' + (won ? 'VICTORY!' : 'DEFEAT') + '</div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:800;margin-bottom:12px;">CLASH 3D • ' + alphaWins + ' - ' + bravoWins + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">KILLS</div><div class="font-hud" style="font-size:20px;">' + fKills + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:20px;color:#facc15;">+' + fCoins + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:20px;color:#38bdf8;">+' + res.xpAdded + '</div></div></div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwa3-home" style="flex:1;">' + esc(t('home')) + '</button>' +
      '<button class="lw-btn-green" id="lwa3-again" style="flex:1;">' + esc(t('play_again')) + '</button></div></div>';
    document.body.appendChild(wrap);

    document.getElementById('lwa3-home').onclick = function () { sfxUI('back'); wrap.remove(); if (window.LW.lobby) window.LW.lobby.open('HOME'); };
    document.getElementById('lwa3-again').onclick = function () { sfxUI('play'); wrap.remove(); start({ isHost: prevHost, aiBots: prevBots }); };
  }

  function onResize() {
    if (!active || !renderer || !camera || !rootEl) return;
    const w = rootEl.clientWidth || window.innerWidth;
    const h = rootEl.clientHeight || window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  }

  function stop() {
    active = false; paused = false; roundEnding = false; isHoldingFire = false; camAdjustMode = false;
    clearTimeout(camHoldTimer); clearTimeout(roundResetTimer); roundResetTimer = null;
    activePointers = {}; firePtrId = null; joyPointerId = null; lookPointerId = null; muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    clearInterval(fireInterval); clearInterval(clockInt);
    window.removeEventListener('resize', onResize);

    Object.values(units).forEach(disposeUnitModel);
    units = {};

    tracerBolts.forEach(function (b) {
      if (b.mesh.geometry) b.mesh.geometry.dispose();
      if (b.mesh.material) b.mesh.material.dispose();
    });
    tracerBolts = [];
    impactSparks.forEach(function (s) {
      if (s.mesh.geometry) s.mesh.geometry.dispose();
      if (s.mesh.material) s.mesh.material.dispose();
    });
    impactSparks = [];

    if (scene) {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      scene.traverse(function (n) {
        if (!n.isMesh) return;
        let cur = n;
        while (cur) { if (cur.userData && cur.userData._lwIsGLB) return; cur = cur.parent; }
        if (n.geometry && !disposedGeos.has(n.geometry)) { disposedGeos.add(n.geometry); try { n.geometry.dispose(); } catch (e) {} }
        if (n.material) {
          const ms = Array.isArray(n.material) ? n.material : [n.material];
          ms.forEach(function (m) { if (m && !disposedMats.has(m)) { disposedMats.add(m); try { m.dispose(); } catch (e) {} } });
        }
      });
    }
    if (arenaFloorTex) { try { arenaFloorTex.dispose(); } catch (e) {} arenaFloorTex = null; }
    if (renderer) { try { renderer.dispose(); } catch (e) {} renderer = null; }
    scene = null; camera = null; coverMeshes = [];
    const pm = document.getElementById('lwa3-pause-modal');
    if (pm) pm.remove();
    if (rootEl) { rootEl.remove(); rootEl = null; }
  }

  async function start(opts) {
    const o = opts || {};
    stop();
    injectCSS();
    camCfg = loadCamConfig();

    const lobby = document.getElementById('lw-lobby-v2');
    if (lobby) lobby.classList.remove('active');

    const shell = document.getElementById('app-shell') || document.body;
    rootEl = document.createElement('div');
    rootEl.id = 'lw-arena3d-root';
    rootEl.innerHTML =
      '<div id="lwa3-loading" style="position:absolute;inset:0;z-index:50;background:rgba(4,16,40,0.96);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#38bdf8;font-family:Orbitron,sans-serif;font-weight:900;">' +
      '<div class="lw-3d-spinner"></div><div>LOADING 3D ARENA...</div><div style="font-size:12px;color:#94a3b8;">CLASH SQUAD 2v2 • BEST OF 5</div></div>';
    shell.appendChild(rootEl);

    let ok = false;
    try { ok = window.LW && window.LW.w3d ? await window.LW.w3d.ensureEngine() : false; } catch (e) { ok = false; }
    if (!ok) {
      rootEl.remove(); rootEl = null;
      if (window.LW.ui) window.LW.ui.showAlert('3D Engine load failed! Check internet connection.', 'CLASH 3D');
      if (window.LW.lobby) window.LW.lobby.open('HOME');
      return;
    }

    active = true;
    isHost = o.isHost !== false;
    useAiBots = !!o.aiBots;
    myTeam = (window.LW.lobby && window.LW.lobby.getRoomInfo().team) || 'ALPHA';
    myId = (window.LW.net && window.LW.net.peer && window.LW.net.peer.id) || (window.LW.state && window.LW.state.id) || 'me';
    activeWeaponId = window.LW.state.equippedWeapon || 'viper';
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    maxAmmo = wStats.mag; curAmmo = wStats.mag;
    isReloading = false; isADS = false; isCrouching = false;

    alphaWins = 0; bravoWins = 0; roundNum = 1; roundTime = ROUND_SECONDS;
    matchKills = 0; matchCoins = 0; roundEnding = false;

    buildArenaScene();
    await spawnAllUnits();
    if (!active) return;

    const ld = document.getElementById('lwa3-loading');
    if (ld) ld.remove();

    buildHUD(); bindNet(); updateHUD();
    showBanner(hasOpposingTeam ? 'CLASH 3D • BEST OF 5 ROUNDS!' : 'PRACTICE VIEW • NO ENEMY TEAM', '#00e676', 1800);

    window.addEventListener('resize', onResize);
    if (window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') window.LW.ui.forceLandscapeLock();

    clockInt = setInterval(function () {
      if (!active || paused || roundEnding || !hasOpposingTeam) return;
      roundTime--;
      const tm = document.getElementById('lwa3-timer');
      if (tm) {
        const m = String(Math.floor(roundTime / 60)).padStart(2, '0');
        const s = String(roundTime % 60).padStart(2, '0');
        tm.textContent = m + ':' + s;
      }
      if (roundTime <= 0) {
        const aHp = Object.values(units).filter(function (u) { return u.team === 'ALPHA' && u.alive; }).reduce(function (acc, u) { return acc + u.hp; }, 0);
        const bHp = Object.values(units).filter(function (u) { return u.team === 'BRAVO' && u.alive; }).reduce(function (acc, u) { return acc + u.hp; }, 0);
        triggerRoundEnd(aHp >= bHp ? 'ALPHA' : 'BRAVO', false);
      }
    }, 1000);

    lastTs = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  window.LW = window.LW || {};
  window.LW.arena3d = {
    start: start,
    stop: stop
  };
})();