/* arena3d_core.js - Laser Arena AR Clash 3D Core (3D Scene, Container/Crate/Concrete Map, Soldier GLB, Animations, Pose & Weapon Rigs) */
(function () {
  const ARENA_W = 44; // -22 .. +22
  const ARENA_D = 34; // -17 .. +17
  const PLAYER_RADIUS = 0.62;
  const DEFAULT_CAM = { dist: 2.25, height: 1.62, shoulder: 0.58, pitchBias: 0.04 };

  const CHAT_SLOT_COLORS = ['#38bdf8', '#4ade80', '#fb7185', '#facc15'];

  const DRESS_PALETTES = {
    ALPHA: [
      { id: 'ALPHA_ORIG', tint: null, mix: 0, ring: 0x38bdf8, css: '#38bdf8' },
      { id: 'ALPHA_OLIVE', tint: 0x84cc16, mix: 0.44, ring: 0x22c55e, css: '#4ade80' },
      { id: 'ALPHA_COBALT', tint: 0x60a5fa, mix: 0.46, ring: 0x3b82f6, css: '#93c5fd' }
    ],
    BRAVO: [
      { id: 'BRAVO_DESERT', tint: 0xd6b47c, mix: 0.50, ring: 0xf59e0b, css: '#fcd34d' },
      { id: 'BRAVO_CRIMSON', tint: 0xf43f5e, mix: 0.48, ring: 0xf43f5e, css: '#fb7185' },
      { id: 'BRAVO_AMBER', tint: 0xfbbf24, mix: 0.48, ring: 0xeab308, css: '#fde047' }
    ]
  };

  // Tactical covers: shipping containers & supply crates (grounded industrial look)
  const OBSTACLES = [
    { x: 0, z: 0, w: 5.8, d: 1.4, h: 1.8, kind: 'container_slate' },
    { x: -8.6, z: -1.4, w: 3.6, d: 2.6, h: 2.45, kind: 'container_rust' },
    { x: 8.6, z: 1.4, w: 3.6, d: 2.6, h: 2.45, kind: 'container_blue' },
    { x: -4.4, z: 8.0, w: 4.2, d: 1.1, h: 1.2, kind: 'crate' },
    { x: 4.4, z: -8.0, w: 4.2, d: 1.1, h: 1.2, kind: 'crate' },
    { x: -14.2, z: 6.8, w: 2.5, d: 2.5, h: 2.9, kind: 'container_slate' },
    { x: 14.2, z: -6.8, w: 2.5, d: 2.5, h: 2.9, kind: 'container_rust' }
  ];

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

  function getPaletteForUnit(team, slotIdx) {
    const list = DRESS_PALETTES[team === 'BRAVO' ? 'BRAVO' : 'ALPHA'];
    return list[Math.max(0, slotIdx) % list.length];
  }

  function createConcreteFloorTexture(texList) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b2432';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 1600; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 4, 4);
    }

    ctx.strokeStyle = 'rgba(10, 15, 24, 0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4, 4, 504, 504);

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.repeat.set(9, 7);
    if (texList) texList.push(tex);
    return tex;
  }

  function createContainerTexture(baseHex, darkHex, accentHex, texList) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = darkHex;
      ctx.fillRect(x, 12, 10, 232);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 10, 12, 4, 232);
    }

    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 256, 16);
    ctx.fillRect(0, 240, 256, 16);
    ctx.fillRect(0, 0, 14, 256);
    ctx.fillRect(242, 0, 14, 256);

    ctx.fillStyle = accentHex;
    ctx.fillRect(18, 22, 56, 8);

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    if (texList) texList.push(tex);
    return tex;
  }

  function createCrateTexture(texList) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c4b37';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#3b2f21';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);

    ctx.lineWidth = 5;
    for (let y = 56; y < 220; y += 48) {
      ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(244, y); ctx.stroke();
    }
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(16, 240); ctx.lineTo(240, 16); ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(24, 24, 10, 10);
    ctx.fillRect(222, 24, 10, 10);
    ctx.fillRect(24, 222, 10, 10);
    ctx.fillRect(222, 222, 10, 10);

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    if (texList) texList.push(tex);
    return tex;
  }

  function createWallTexture(texList) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 195, 256, 61);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.fillStyle = '#eab308';
    for (let x = 0; x < 256; x += 36) {
      ctx.fillRect(x, 190, 18, 6);
    }
    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    if (texList) texList.push(tex);
    return tex;
  }

  function createNameSprite(name, colorHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 68;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 68);
    ctx.fillStyle = 'rgba(8,14,26,0.82)';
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
    const sp = new window.THREE.Sprite(mat);
    sp.scale.set(1.72, 0.45, 1);
    sp.position.set(0, 2.28, 0);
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
      head:      pick(function (n) { return /\bhead\b/.test(n) && !/(end|top)/.test(n); }, true),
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

    ['rUpperArm', 'rForeArm', 'rHand', 'lUpperArm', 'lForeArm', 'lHand', 'rThigh', 'rCalf', 'lThigh', 'lCalf', 'spine', 'head'].forEach(function (k) {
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

  function applyAimPitchToUpperBody(rig, soldierRoot, bodyGrp, aimPitch) {
    if (!rig || !rig.spine || !rig.spine.parent) return;
    ensureMathScratch();
    const clamped = Math.max(-0.72, Math.min(0.82, aimPitch || 0));
    if (Math.abs(clamped) < 0.015) return;

    try {
      soldierRoot.updateMatrixWorld(true);
      bodyGrp.getWorldQuaternion(_tmpQ1);
      _tmpV1.set(1, 0, 0).applyQuaternion(_tmpQ1).normalize();
      _tmpQ2.setFromAxisAngle(_tmpV1, -clamped * 0.72);

      rig.spine.getWorldQuaternion(_tmpQ3);
      _tmpQ3.premultiply(_tmpQ2);

      rig.spine.parent.getWorldQuaternion(_tmpQ1).invert();
      rig.spine.quaternion.copy(_tmpQ1).multiply(_tmpQ3);
      rig.spine.updateWorldMatrix(true, true);
    } catch (e) {}
  }

  function nudgeLeftHandTowardPistol(rig) {
    if (!rig || !rig.lForeArm || !rig.lHand || !rig.rHand || !rig.lForeArm.parent) return;
    try {
      ensureMathScratch();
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

  function applyWorldSpaceCombatPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, recoilKick, breathTime, isPistol, aimPitch) {
    if (!rig) return;
    ensureMathScratch();

    Object.keys(rig.restQuats).forEach(function (k) {
      if (rig[k]) rig[k].quaternion.copy(rig.restQuats[k]);
    });
    soldierRoot.updateMatrixWorld(true);
    bodyGrp.getWorldQuaternion(_tmpQ1);
    const rootQ = _tmpQ1.clone();

    const breath = Math.sin(breathTime * 0.003) * 0.025;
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

    if (aimPitch) applyAimPitchToUpperBody(rig, soldierRoot, bodyGrp, aimPitch);
    soldierRoot.updateMatrixWorld(true);
  }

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

  function clipHasLegSwing(clip) {
    if (!clip || !clip.tracks) return false;
    let legSwingMax = 0;
    for (let i = 0; i < clip.tracks.length; i++) {
      const tr = clip.tracks[i];
      const nm = String(tr && tr.name || '').toLowerCase();
      if (!/(thigh|upleg|leg|calf|shin|knee)/.test(nm)) continue;
      const vals = tr.values;
      const stride = typeof tr.getValueSize === 'function' ? tr.getValueSize() : 4;
      if (!vals || vals.length < stride * 2) continue;
      for (let j = stride; j < vals.length; j += stride) {
        for (let k = 0; k < stride; k++) {
          const d = Math.abs(vals[j + k] - vals[k]);
          if (d > legSwingMax) legSwingMax = d;
        }
      }
    }
    return legSwingMax > 0.16;
  }

  function pickIdleAndWalkClips(animations) {
    if (!Array.isArray(animations) || animations.length === 0) return { idle: null, walk: null };
    const valid = animations.filter(isRealMotionClip);
    if (valid.length === 0) return { idle: null, walk: null };

    let walk = valid.find(function (c) { return /walk|run|jog|sprint|move|strafe/i.test(c.name || ''); }) || null;
    let idle = valid.find(function (c) { return c !== walk && /idle|aim|stand|breath|rifle|ready|combat/i.test(c.name || ''); }) || null;

    if (!walk && idle && clipHasLegSwing(idle)) {
      walk = idle;
      idle = null;
    } else if (!idle && !walk && valid[0]) {
      if (clipHasLegSwing(valid[0])) walk = valid[0];
      else idle = valid[0];
    }
    return { idle: idle, walk: walk };
  }

  function attachWeaponRigToUnit(unit, weaponId, isMe, isActiveFn) {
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
      if ((isActiveFn && !isActiveFn()) || !rig || ticket !== unit._wTicket || !unit.model) {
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

  function createSoldierModel(opts, loadPromises, scene, isActiveFn) {
    const THREE = window.THREE;
    const palette = opts.palette || DRESS_PALETTES.ALPHA[0];

    const root = new THREE.Group();
    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);

    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.52, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    root.add(sh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.50, 0.57, 24),
      new THREE.MeshBasicMaterial({ color: palette.ring, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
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
      new THREE.CylinderGeometry(0.56, 0.56, 1.95, 10),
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

    if (window.LW && window.LW.w3d) {
      const p = window.LW.w3d.loadGLB('./soldier_alpha.glb').then(function (gltf) {
        if ((isActiveFn && !isActiveFn()) || !scene) return;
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
        if (clips.idle || clips.walk) {
          const mixer = new THREE.AnimationMixer(cloned);
          modelObj.mixer = mixer;
          if (clips.idle) {
            modelObj.idleAction = mixer.clipAction(clips.idle);
            modelObj.idleAction.play();
          }
          if (clips.walk) {
            modelObj.walkAction = mixer.clipAction(clips.walk);
            modelObj.walkAction.play();
            modelObj.walkAction.setEffectiveWeight(clips.idle ? 0 : 1);
          }
          modelObj.curAnimState = 'idle';
          modelObj.useProceduralPose = !clips.idle;
        } else {
          modelObj.useProceduralPose = true;
          applyWorldSpaceCombatPose(rig, root, bodyGrp, 0, false, false, 0, 0, false, 0);
        }
      }).catch(function () {});

      if (Array.isArray(loadPromises)) loadPromises.push(p);
    }

    return modelObj;
  }

  function buildArenaScene(rootEl) {
    const THREE = window.THREE;
    ensureMathScratch();
    const createdTextures = [];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1522);
    scene.fog = new THREE.FogExp2(0x0d1522, 0.0155);

    const w = rootEl.clientWidth || window.innerWidth;
    const h = rootEl.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(60, w / h, 0.15, 160);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(w, h);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;';
    rootEl.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85));
    const sun = new THREE.DirectionalLight(0xfff7ed, 1.05);
    sun.position.set(16, 28, 14);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.45);
    fill.position.set(-18, 12, -16);
    scene.add(fill);

    const floorTex = createConcreteFloorTexture(createdTextures);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W + 4, ARENA_D + 4),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92, metalness: 0.06 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const midLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.25 })
    );
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.012;
    scene.add(midLine);

    const wallTex = createWallTexture(createdTextures);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.86, metalness: 0.14 });
    const texSlate = createContainerTexture('#2d3a4b', '#1e293b', '#94a3b8', createdTextures);
    const texRust = createContainerTexture('#7c3a23', '#4a2012', '#f59e0b', createdTextures);
    const texBlue = createContainerTexture('#1e4976', '#102c4a', '#38bdf8', createdTextures);
    const texCrate = createCrateTexture(createdTextures);

    const matMap = {
      container_slate: new THREE.MeshStandardMaterial({ map: texSlate, roughness: 0.72, metalness: 0.28 }),
      container_rust: new THREE.MeshStandardMaterial({ map: texRust, roughness: 0.74, metalness: 0.24 }),
      container_blue: new THREE.MeshStandardMaterial({ map: texBlue, roughness: 0.72, metalness: 0.28 }),
      crate: new THREE.MeshStandardMaterial({ map: texCrate, roughness: 0.88, metalness: 0.05 })
    };

    const coverMeshes = [floor];

    const bounds = [
      { x: 0, z: -ARENA_D / 2 - 0.5, w: ARENA_W + 2, d: 1, h: 4.4 },
      { x: 0, z: ARENA_D / 2 + 0.5, w: ARENA_W + 2, d: 1, h: 4.4 },
      { x: -ARENA_W / 2 - 0.5, z: 0, w: 1, d: ARENA_D + 2, h: 4.4 },
      { x: ARENA_W / 2 + 0.5, z: 0, w: 1, d: ARENA_D + 2, h: 4.4 }
    ];
    bounds.forEach(function (b) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      mesh.position.set(b.x, b.h / 2, b.z);
      scene.add(mesh);
      coverMeshes.push(mesh);
    });

    OBSTACLES.forEach(function (o) {
      const mat = matMap[o.kind] || matMap.container_slate;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      mesh.position.set(o.x, o.h / 2, o.z);
      scene.add(mesh);
      coverMeshes.push(mesh);
    });

    const bldgMat = new THREE.MeshBasicMaterial({ color: 0x080f1c });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 38 + (i % 3) * 8;
      const bh = 16 + (i % 5) * 6;
      const bw = 5 + (i % 4) * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgMat);
      b.position.set(Math.cos(ang) * dist, bh / 2 - 2, Math.sin(ang) * dist);
      scene.add(b);
    }

    return {
      scene: scene,
      camera: camera,
      renderer: renderer,
      coverMeshes: coverMeshes,
      createdTextures: createdTextures
    };
  }

  function resolveCollisions(x, z, r) {
    const rad = r || PLAYER_RADIUS;
    let nx = Math.max(-ARENA_W / 2 + rad, Math.min(ARENA_W / 2 - rad, x));
    let nz = Math.max(-ARENA_D / 2 + rad, Math.min(ARENA_D / 2 - rad, z));
    for (let i = 0; i < OBSTACLES.length; i++) {
      const o = OBSTACLES[i];
      const hw = o.w / 2 + rad;
      const hd = o.d / 2 + rad;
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

  function disposeUnitModel(u, scene) {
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

  function disposeArenaScene(ctx) {
    if (!ctx) return;
    if (ctx.scene) {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      ctx.scene.traverse(function (n) {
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
    if (Array.isArray(ctx.createdTextures)) {
      ctx.createdTextures.forEach(function (tx) { try { tx.dispose(); } catch (e) {} });
    }
    if (ctx.renderer) {
      try { ctx.renderer.dispose(); } catch (e) {}
    }
  }

  window.LW = window.LW || {};
  window.LW.arenaCore = {
    ARENA_W: ARENA_W,
    ARENA_D: ARENA_D,
    PLAYER_RADIUS: PLAYER_RADIUS,
    DEFAULT_CAM: DEFAULT_CAM,
    CHAT_SLOT_COLORS: CHAT_SLOT_COLORS,
    getPaletteForUnit: getPaletteForUnit,
    getSpawnPos: getSpawnPos,
    resolveCollisions: resolveCollisions,
    updateNameSpriteHP: updateNameSpriteHP,
    applyAimPitchToUpperBody: applyAimPitchToUpperBody,
    nudgeLeftHandTowardPistol: nudgeLeftHandTowardPistol,
    applyWorldSpaceCombatPose: applyWorldSpaceCombatPose,
    attachWeaponRigToUnit: attachWeaponRigToUnit,
    createSoldierModel: createSoldierModel,
    disposeUnitModel: disposeUnitModel,
    buildArenaScene: buildArenaScene,
    disposeArenaScene: disposeArenaScene
  };
})();