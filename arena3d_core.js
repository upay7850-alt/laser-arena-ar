/* arena3d_core.js - Laser Arena AR Clash 3D v3.9.6 (FIXED: Removed Redundant m.clone() Wipe on Weapon Materials so Real 3D PBR Skins Show in Clash 3D, Added Studio PMREM Environment w/ Safe Dispose, Proportional Equipped Charm & Remote Player Finish Sync; All v3.9.5 Poses & Crouch Ground-Snap Preserved) */
(function () {
  const ARENA_W = 44, ARENA_D = 34, PLAYER_RADIUS = 0.62;
  const DEFAULT_CAM = { dist: 2.25, height: 1.62, shoulder: 0.58, pitchBias: 0.04 };
  const CHAT_SLOT_COLORS = ['#facc15', '#38bdf8', '#4ade80', '#fb7185'];

  const DRESS_PALETTES = {
    ALPHA: [
      { id: 'ALPHA_ORIG', tint: null, mix: 0, ring: 0x38bdf8, css: '#38bdf8' },
      { id: 'ALPHA_OLIVE', tint: 0x22c55e, mix: 0.36, ring: 0x22c55e, css: '#4ade80' },
      { id: 'ALPHA_COBALT', tint: 0x3b82f6, mix: 0.40, ring: 0x3b82f6, css: '#93c5fd' }
    ],
    BRAVO: [
      { id: 'BRAVO_CRIMSON', tint: 0xf43f5e, mix: 0.46, ring: 0xf43f5e, css: '#fb7185' },
      { id: 'BRAVO_DESERT', tint: 0xd6b47c, mix: 0.46, ring: 0xf59e0b, css: '#fcd34d' },
      { id: 'BRAVO_AMBER', tint: 0xf97316, mix: 0.44, ring: 0xeab308, css: '#fde047' }
    ]
  };

  // Verified per-gun rig profiles inside gunMount (-Z = forward, +Y = up, +X = right)
  const DEFAULT_RIG_PROFILES = {
    spark9:  { cls: 'pistol', len: 0.28, yawFlip: 0,       gripShift: [0.00, 0.055, -0.075], sprintGripShift: [0.00, 0.022, -0.032], foregrip: [-0.015, -0.036,  0.010], aimForegrip: [-0.022, -0.014,  0.055], idleRot: [-1.32, 0.06,  0.00], sprintRot: [ 0.84, 0.14, -0.04], aimRot: [0.00, 0.00, 0.00] },
    magno8:  { cls: 'pistol', len: 0.34, yawFlip: 0,       gripShift: [0.00, 0.055, -0.110], sprintGripShift: [0.00, 0.024, -0.050], foregrip: [-0.015, -0.036,  0.012], aimForegrip: [-0.022, -0.014,  0.058], idleRot: [-1.30, 0.06,  0.00], sprintRot: [ 0.82, 0.14, -0.04], aimRot: [0.00, 0.00, 0.00] },
    blitz5:  { cls: 'rifle',  len: 0.56, yawFlip: 0,       gripShift: [0.00, 0.042, -0.055], sprintGripShift: null,                    foregrip: [ 0.000, -0.024, -0.190], aimForegrip: [-0.014, -0.002, -0.095], idleRot: [-0.44, 0.90, -0.06], sprintRot: [-0.20, 0.92, -0.06], aimRot: [0.00, 0.02, 0.00] },
    kronos:  { cls: 'rifle',  len: 0.64, yawFlip: 0,       gripShift: [0.00, 0.045, -0.045], sprintGripShift: null,                    foregrip: [ 0.000, -0.022, -0.200], aimForegrip: [-0.014,  0.002, -0.105], idleRot: [-0.44, 0.90, -0.06], sprintRot: [-0.20, 0.92, -0.06], aimRot: [0.00, 0.02, 0.00] },
    voltex:  { cls: 'rifle',  len: 0.50, yawFlip: 0,       gripShift: [0.00, 0.050, -0.045], sprintGripShift: null,                    foregrip: [ 0.000, -0.048, -0.155], aimForegrip: [-0.014, -0.018, -0.070], idleRot: [-0.44, 0.90, -0.06], sprintRot: [-0.20, 0.92, -0.06], aimRot: [0.00, 0.02, 0.00] },
    breaker: { cls: 'rifle',  len: 0.68, yawFlip: 0,       gripShift: [0.00, 0.040, -0.075], sprintGripShift: null,                    foregrip: [ 0.000, -0.026, -0.215], aimForegrip: [-0.016,  0.000, -0.115], idleRot: [-0.44, 0.90, -0.06], sprintRot: [-0.20, 0.92, -0.06], aimRot: [0.00, 0.02, 0.00] },
    swarm40: { cls: 'rifle',  len: 0.48, yawFlip: Math.PI, gripShift: [0.00, 0.042, -0.015], sprintGripShift: null,                    foregrip: [ 0.000, -0.032, -0.130], aimForegrip: [-0.014, -0.008, -0.058], idleRot: [-0.44, 0.90, -0.06], sprintRot: [-0.20, 0.92, -0.06], aimRot: [0.00, 0.02, 0.00] }
  };

  function getWeaponRigProfile(wId) {
    const id = String(wId || 'spark9').toLowerCase();
    const base = DEFAULT_RIG_PROFILES[id] || DEFAULT_RIG_PROFILES.kronos;
    const ext = (window.LW && window.LW.weapons && window.LW.weapons.WEAPON_RIG_PROFILES) ? window.LW.weapons.WEAPON_RIG_PROFILES[id] : null;
    if (!ext) return base;
    const rawFg = Array.isArray(ext.foregripLocal || ext.foregrip) ? (ext.foregripLocal || ext.foregrip) : base.foregrip;
    const fgClamped = base.cls === 'pistol' ? rawFg : [rawFg[0], rawFg[1], Math.max(-0.225, Math.min(-0.08, rawFg[2]))];
    return {
      cls: ext.class || ext.cls || base.cls,
      len: ext.targetLength || ext.len || base.len,
      yawFlip: (typeof ext.yawFlip === 'number') ? ext.yawFlip : base.yawFlip,
      gripShift: Array.isArray(ext.gripShift) ? ext.gripShift : base.gripShift,
      sprintGripShift: base.sprintGripShift,
      foregrip: fgClamped,
      aimForegrip: base.aimForegrip,
      idleRot: base.idleRot,
      sprintRot: base.sprintRot,
      aimRot: base.aimRot
    };
  }

  const BONE_ALIAS_RULES = [
    ['hips', /^(hips|pelvis|root|hip)$/i], ['spine', /^(spine|spine01|torso)$/i], ['spine1', /^(spine1|spine02|abdomen)$/i],
    ['spine2', /^(spine2|spine03|chest|upperchest)$/i], ['neck', /^(neck|neck01)$/i], ['head', /^(head|headtop)$/i],
    ['leftshoulder', /^(leftshoulder|lshoulder|lclavicle|claviclel|shoulderl)$/i], ['leftarm', /^(leftarm|leftupperarm|lupperarm|upperarml|arml|larm)$/i],
    ['leftforearm', /^(leftforearm|leftlowerarm|llowerarm|forearml|lowerarml|lforearm)$/i], ['lefthand', /^(lefthand|lhand|handl)$/i],
    ['rightshoulder', /^(rightshoulder|rshoulder|rclavicle|clavicler|shoulderr)$/i], ['rightarm', /^(rightarm|rightupperarm|rupperarm|upperarmr|armr|rarm)$/i],
    ['rightforearm', /^(rightforearm|rightlowerarm|rlowerarm|forearmr|lowerarmr|rforearm)$/i], ['righthand', /^(righthand|rhand|handr)$/i],
    ['leftupleg', /^(leftupleg|leftthigh|lthigh|thighl|uplegl|lupleg)$/i], ['leftleg', /^(leftleg|leftcalf|leftshin|lcalf|calfl|legl|lleg)$/i],
    ['leftfoot', /^(leftfoot|lfoot|footl)$/i], ['rightupleg', /^(rightupleg|rightthigh|rthigh|thighr|uplegr|rupleg)$/i],
    ['rightleg', /^(rightleg|rightcalf|rightshin|rcalf|calfr|legr|rleg)$/i], ['rightfoot', /^(rightfoot|rfoot|footr)$/i]
  ];

  const OBSTACLES = [
    { x: 0, z: 0, w: 5.8, d: 1.4, h: 1.8, kind: 'container_slate', code: 'LA-00' },
    { x: -8.6, z: -1.4, w: 3.6, d: 2.6, h: 2.45, kind: 'container_rust', code: 'B-07' },
    { x: 8.6, z: 1.4, w: 3.6, d: 2.6, h: 2.45, kind: 'container_blue', code: 'A-01' },
    { x: -4.4, z: 8.0, w: 4.2, d: 1.1, h: 1.2, kind: 'crate', code: '' },
    { x: 4.4, z: -8.0, w: 4.2, d: 1.1, h: 1.2, kind: 'crate', code: '' },
    { x: -14.2, z: 6.8, w: 2.5, d: 2.5, h: 2.9, kind: 'container_slate', code: 'A-09' },
    { x: 14.2, z: -6.8, w: 2.5, d: 2.5, h: 2.9, kind: 'container_rust', code: 'B-12' }
  ];

  let _v1, _v2, _v3, _v4, _v5, _v6, _q1, _q2, _q3, _q4, _q5;
  let _ikS, _ikE, _ikH, _ikT, _ikD, _ikP, _ikElb, _ikDir, _ikTmp;
  let _rigLoggedOnce = false;

  function scratch() {
    if (_v1 || !window.THREE) return;
    const T = window.THREE;
    _v1 = new T.Vector3(); _v2 = new T.Vector3(); _v3 = new T.Vector3();
    _v4 = new T.Vector3(); _v5 = new T.Vector3(); _v6 = new T.Vector3();
    _q1 = new T.Quaternion(); _q2 = new T.Quaternion(); _q3 = new T.Quaternion();
    _q4 = new T.Quaternion(); _q5 = new T.Quaternion();
    _ikS = new T.Vector3(); _ikE = new T.Vector3(); _ikH = new T.Vector3();
    _ikT = new T.Vector3(); _ikD = new T.Vector3(); _ikP = new T.Vector3();
    _ikElb = new T.Vector3(); _ikDir = new T.Vector3(); _ikTmp = new T.Vector3();
  }

  function getPaletteForUnit(team, idx) {
    const list = DRESS_PALETTES[team === 'BRAVO' ? 'BRAVO' : 'ALPHA'];
    return list[Math.max(0, idx) % list.length];
  }

  function normBoneKey(raw) {
    const c = String(raw || '').replace(/^.*\|/, '').replace(/^.*:/, '').replace(/valvebiped[_]?/gi, '')
      .replace(/mixamorig\d*[:_]?/gi, '').replace(/bip0*\d+[_]?/gi, '').replace(/j_bip_/gi, '')
      .replace(/def[-_]/gi, '').replace(/_?\d+$/g, '').replace(/[^a-z]/gi, '').toLowerCase();
    for (let i = 0; i < BONE_ALIAS_RULES.length; i++) if (BONE_ALIAS_RULES[i][1].test(c)) return BONE_ALIAS_RULES[i][0];
    return c;
  }

  function stripRootMotionFromClip(clip, allowY) {
    const T = window.THREE; if (!clip || !T || !Array.isArray(clip.tracks)) return clip;
    const tracks = [];
    for (let i = 0; i < clip.tracks.length; i++) {
      const tr = clip.tracks[i], dot = tr.name.lastIndexOf('.');
      const bn = dot > 0 ? tr.name.substring(0, dot) : tr.name, pr = dot > 0 ? tr.name.substring(dot + 1) : '';
      if (pr === 'position' && (normBoneKey(bn) === 'hips' || /hips|pelvis|root|bip01$/i.test(bn))) {
        const vals = tr.values;
        if (vals && vals.length >= 3) {
          const bx = vals[0], by = vals[1], bz = vals[2], out = new Float32Array(vals.length), md = allowY ? 0.08 : 0;
          for (let j = 0; j < vals.length; j += 3) { out[j] = bx; out[j + 1] = allowY ? (by + Math.max(-md, Math.min(md, vals[j + 1] - by))) : by; out[j + 2] = bz; }
          tracks.push(new T.VectorKeyframeTrack(tr.name, tr.times.slice(), out));
        }
      } else tracks.push(tr.clone());
    }
    return new T.AnimationClip(clip.name || 'locked', clip.duration, tracks);
  }

  function preloadAnims() {}

  function retargetClipToRig(raw, boneMap, lockPos) {
    const T = window.THREE; if (!raw || !T || !boneMap) return null;
    const tracks = []; let m = 0;
    for (let i = 0; i < raw.tracks.length; i++) {
      const tr = raw.tracks[i], dot = tr.name.lastIndexOf('.'); if (dot <= 0) continue;
      const bk = normBoneKey(tr.name.substring(0, dot)), pr = tr.name.substring(dot + 1), tg = boneMap[bk];
      if (!tg) continue;
      if (pr === 'quaternion') { const cl = tr.clone(); cl.name = tg.name + '.quaternion'; tracks.push(cl); m++; }
      else if (pr === 'position' && bk === 'hips' && !lockPos && tr.values.length >= 3) {
        const vals = tr.values, bx = tg.position.x, by = tg.position.y, bz = tg.position.z, sy0 = vals[1];
        const sc = Math.abs(by) / Math.max(0.01, Math.abs(sy0)), md = Math.max(0.03, Math.abs(by) * 0.08), out = new Float32Array(vals.length);
        for (let j = 0; j < vals.length; j += 3) { out[j] = bx; out[j + 1] = by + Math.max(-md, Math.min(md, (vals[j + 1] - sy0) * sc)); out[j + 2] = bz; }
        tracks.push(new T.VectorKeyframeTrack(tg.name + '.position', tr.times.slice(), out));
      }
    }
    return (m >= 3 && tracks.length) ? new T.AnimationClip(raw.name || 'retarget', raw.duration, tracks) : null;
  }

  function measureMinFootLocalY(rig, bodyGrp) {
    if (!rig || !bodyGrp) return null;
    scratch();
    bodyGrp.updateMatrixWorld(true);
    let minY = Infinity;
    [rig.lFoot, rig.rFoot].forEach(function (fb) {
      if (!fb) return;
      fb.getWorldPosition(_v1);
      bodyGrp.worldToLocal(_v1);
      if (_v1.y < minY) minY = _v1.y;
    });
    return Number.isFinite(minY) ? minY : null;
  }

  function computeCrouchFloorOffsetY(modelObj) {
    if (!modelObj || !modelObj.rig || !modelObj.bodyGrp) return -0.20;
    if (typeof modelObj.baseFootLocalY !== 'number') return -0.20;
    const curFootY = measureMinFootLocalY(modelObj.rig, modelObj.bodyGrp);
    if (curFootY === null) return -0.20;
    const rawOffset = (modelObj.baseFootLocalY - curFootY) + 0.025;
    return Math.max(-0.34, Math.min(0.0, rawOffset));
  }

  function mkTex(w, h, fn, list, rx, ry) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const tx = new window.THREE.CanvasTexture(c); tx.encoding = window.THREE.sRGBEncoding;
    if (rx || ry) { tx.wrapS = window.THREE.RepeatWrapping; tx.wrapT = window.THREE.RepeatWrapping; tx.repeat.set(rx || 1, ry || 1); }
    if (list) list.push(tx); return tx;
  }
  function createNameSprite(name, col) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 68; const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(8,14,26,0.84)'; ctx.fillRect(18, 6, 220, 32);
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(18, 6, 220, 32);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'PLAYER').slice(0, 12).toUpperCase(), 128, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(38, 44, 180, 14); ctx.fillStyle = col; ctx.fillRect(40, 46, 176, 10);
    const tex = new window.THREE.CanvasTexture(c);
    const sp = new window.THREE.Sprite(new window.THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(1.72, 0.45, 1); sp.position.set(0, 2.28, 0);
    sp.userData = { ctx: ctx, tex: tex, color: col, lastHp: 100 }; return sp;
  }
  function updateNameSpriteHP(sp, ratio) {
    if (!sp || !sp.userData) return;
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 100))); if (sp.userData.lastHp === pct) return;
    sp.userData.lastHp = pct; const u = sp.userData, ctx = u.ctx;
    ctx.clearRect(0, 42, 256, 26); ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(38, 44, 180, 14);
    ctx.fillStyle = pct < 30 ? '#ef4444' : u.color; ctx.fillRect(40, 46, Math.round(1.76 * pct), 10); u.tex.needsUpdate = true;
  }
  function applyCombatDressTint(root, palette) {
    if (!root || !window.THREE) return;
    const tint = (palette && palette.tint !== null) ? new window.THREE.Color(palette.tint) : null, mix = (palette && palette.mix) || 0;
    root.traverse(function (n) {
      if (!n.isMesh || !n.material) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const next = mats.map(function (m) {
        const cm = m.clone(); cm.userData = cm.userData || {}; cm.userData._lwClonedMat = true;
        if (typeof cm.metalness === 'number') cm.metalness = Math.min(cm.metalness, 0.35);
        if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.44);
        if (cm.emissive && !cm.emissiveMap) { cm.emissive.setHex(0); cm.emissiveIntensity = 0; }
        const mn = String((m.name || '') + ' ' + (n.name || '')).toLowerCase();
        if (tint && mix > 0 && !/skin|face|head|eye|lip|mouth|teeth|brow|hair|lash/.test(mn) && cm.color) {
          cm.color.lerp(tint, mix);
          if (cm.emissive && !cm.emissiveMap) { cm.emissive.copy(tint).multiplyScalar(0.08); cm.emissiveIntensity = 0.22; }
        }
        cm.needsUpdate = true; return cm;
      });
      n.material = Array.isArray(n.material) ? next : next[0];
    });
  }
  function createFallbackSoldierMesh(palette) {
    const T = window.THREE, grp = new T.Group();
    const am = new T.MeshStandardMaterial({ color: palette && palette.tint !== null ? palette.tint : 0x1e293b, roughness: 0.55 });
    const sm = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const lLeg = new T.Group(); lLeg.position.set(-0.17, 0.84, 0); const lm = new T.Mesh(new T.BoxGeometry(0.24, 0.82, 0.26), sm); lm.position.y = -0.39; lLeg.add(lm); grp.add(lLeg);
    const rLeg = new T.Group(); rLeg.position.set(0.17, 0.84, 0); const rm = new T.Mesh(new T.BoxGeometry(0.24, 0.82, 0.26), sm); rm.position.y = -0.39; rLeg.add(rm); grp.add(rLeg);
    const t = new T.Mesh(new T.BoxGeometry(0.58, 0.7, 0.34), am); t.position.y = 1.2; grp.add(t);
    const h = new T.Mesh(new T.BoxGeometry(0.38, 0.38, 0.4), am); h.position.set(0, 1.74, 0); grp.add(h);
    return { body: grp, lLeg: lLeg, rLeg: rLeg };
  }

  function buildBoneMap(root) {
    const map = {};
    root.traverse(function (n) {
      if (n.isBone || n.type === 'Bone' || /mixamorig|bip01|valve|arm|leg|spine|hips|head|shoulder|clavicle/i.test(n.name || '')) {
        const k = normBoneKey(n.name);
        if (k && (!map[k] || (n.isBone && !map[k].isBone))) map[k] = n;
      }
    });
    return map;
  }

  function findRigNodes(clonedRoot, bodyGrp, existingBoneMap) {
    scratch();
    const bm = existingBoneMap || buildBoneMap(clonedRoot);
    const cands = [];
    clonedRoot.traverse(function (o) {
      if (o !== clonedRoot && (o.isBone || (o.type === 'Object3D' && o.name) || (o.type === 'Group' && o.name))) cands.push(o);
    });
    function cl(s) {
      return String(s || '').toLowerCase()
        .replace(/mixamorig\d*[:_]?/g, '').replace(/bip0\d[_ ]?/g, '').replace(/def[-_]/g, '').replace(/j_bip_/g, '');
    }
    function isS(n, sd) {
      return sd === 'R'
        ? /(right|_r\b|\.r\b|\br_|^r(?=[a-z]*(arm|hand|leg|thigh|calf|shin|knee|foot|wrist|elbow|clav|shoulder))|r_upper|r_lower|r_fore)/.test(n)
        : /(left|_l\b|\.l\b|\bl_|^l(?=[a-z]*(arm|hand|leg|thigh|calf|shin|knee|foot|wrist|elbow|clav|shoulder))|l_upper|l_lower|l_fore)/.test(n);
    }
    function pk(fn) {
      let b = null;
      for (let i = 0; i < cands.length; i++) {
        const o = cands[i];
        if (fn(cl(o.name))) { if (o.isBone) return o; if (!b) b = o; }
      }
      return b;
    }

    const rig = {
      rShoulder: bm.rightshoulder || pk(function (n) { return isS(n, 'R') && /(shoulder|clavicle)/.test(n) && !/(arm|hand|end)/.test(n); }),
      lShoulder: bm.leftshoulder  || pk(function (n) { return isS(n, 'L') && /(shoulder|clavicle)/.test(n) && !/(arm|hand|end)/.test(n); }),
      rUpperArm: bm.rightarm      || pk(function (n) { return isS(n, 'R') && /(upper.?arm|upperarm|up.?arm|right.?arm|\barm\b|\barm[_.]?r$|r_arm|bicep|humerus)/.test(n) && !/(fore|lower|hand|wrist|twist|shoulder|clav)/.test(n); }),
      rForeArm:  bm.rightforearm  || pk(function (n) { return isS(n, 'R') && /(fore.?arm|lower.?arm|elbow)/.test(n) && !/(hand|wrist|twist|end)/.test(n); }),
      rHand:     bm.righthand     || pk(function (n) { return isS(n, 'R') && /(hand|wrist)/.test(n) && !/(finger|thumb|index|middle|ring|pinky|palm|end)/.test(n); }),
      lUpperArm: bm.leftarm       || pk(function (n) { return isS(n, 'L') && /(upper.?arm|upperarm|up.?arm|left.?arm|\barm\b|\barm[_.]?l$|l_arm|bicep|humerus)/.test(n) && !/(fore|lower|hand|wrist|twist|shoulder|clav)/.test(n); }),
      lForeArm:  bm.leftforearm   || pk(function (n) { return isS(n, 'L') && /(fore.?arm|lower.?arm|elbow)/.test(n) && !/(hand|wrist|twist|end)/.test(n); }),
      lHand:     bm.lefthand      || pk(function (n) { return isS(n, 'L') && /(hand|wrist)/.test(n) && !/(finger|thumb|index|middle|ring|pinky|palm|end)/.test(n); }),
      rThigh:    bm.rightupleg    || pk(function (n) { return isS(n, 'R') && /(up.?leg|upper.?leg|thigh)/.test(n) && !/(calf|shin|lower|knee|foot|twist|end)/.test(n); }),
      rCalf:     bm.rightleg      || pk(function (n) { return isS(n, 'R') && /(lower.?leg|calf|shin|knee|right.?leg|\bleg\b)/.test(n) && !/(up|upper|thigh|foot|toe|twist|end)/.test(n); }),
      rFoot:     bm.rightfoot     || pk(function (n) { return isS(n, 'R') && /(foot|ankle)/.test(n) && !/(toe|end)/.test(n); }),
      lThigh:    bm.leftupleg     || pk(function (n) { return isS(n, 'L') && /(up.?leg|upper.?leg|thigh)/.test(n) && !/(calf|shin|lower|knee|foot|twist|end)/.test(n); }),
      lCalf:     bm.leftleg       || pk(function (n) { return isS(n, 'L') && /(lower.?leg|calf|shin|knee|left.?leg|\bleg\b)/.test(n) && !/(up|upper|thigh|foot|toe|twist|end)/.test(n); }),
      lFoot:     bm.leftfoot      || pk(function (n) { return isS(n, 'L') && /(foot|ankle)/.test(n) && !/(toe|end)/.test(n); }),
      spine:     bm.spine2 || bm.spine1 || bm.spine || pk(function (n) { return /(spine[12]?|chest|upper.?body|torso)/.test(n) && !/(neck|head|end)/.test(n); }),
      head:      bm.head || pk(function (n) { return /\bhead\b/.test(n) && !/(end|top)/.test(n); }),
      restQuats: {}
    };

    function bestChild(nd) {
      if (!nd || !nd.children) return null;
      for (let i = 0; i < nd.children.length; i++) {
        const ch = nd.children[i];
        if (ch.isBone && !/(end|top|twist|finger|thumb|toe)/i.test(ch.name || '')) return ch;
      }
      for (let i = 0; i < nd.children.length; i++) if (nd.children[i].isBone) return nd.children[i];
      return nd.children[0] || null;
    }
    if (rig.rUpperArm && !rig.rForeArm) rig.rForeArm = bestChild(rig.rUpperArm);
    if (rig.rForeArm && !rig.rHand) rig.rHand = bestChild(rig.rForeArm);
    if (rig.lUpperArm && !rig.lForeArm) rig.lForeArm = bestChild(rig.lUpperArm);
    if (rig.lForeArm && !rig.lHand) rig.lHand = bestChild(rig.lForeArm);
    if (rig.rThigh && !rig.rCalf) rig.rCalf = bestChild(rig.rThigh);
    if (rig.rCalf && !rig.rFoot) rig.rFoot = bestChild(rig.rCalf);
    if (rig.lThigh && !rig.lCalf) rig.lCalf = bestChild(rig.lThigh);
    if (rig.lCalf && !rig.lFoot) rig.lFoot = bestChild(rig.lCalf);

    bodyGrp.updateMatrixWorld(true);
    if (rig.rUpperArm && rig.lUpperArm) {
      rig.rUpperArm.getWorldPosition(_v1); rig.lUpperArm.getWorldPosition(_v2);
      bodyGrp.worldToLocal(_v1); bodyGrp.worldToLocal(_v2);
      if (_v1.x < _v2.x) {
        let t = rig.rShoulder; rig.rShoulder = rig.lShoulder; rig.lShoulder = t;
        t = rig.rUpperArm; rig.rUpperArm = rig.lUpperArm; rig.lUpperArm = t;
        t = rig.rForeArm; rig.rForeArm = rig.lForeArm; rig.lForeArm = t;
        t = rig.rHand; rig.rHand = rig.lHand; rig.lHand = t;
      }
    }
    if (rig.rThigh && rig.lThigh) {
      rig.rThigh.getWorldPosition(_v1); rig.lThigh.getWorldPosition(_v2);
      bodyGrp.worldToLocal(_v1); bodyGrp.worldToLocal(_v2);
      if (_v1.x < _v2.x) {
        let t = rig.rThigh; rig.rThigh = rig.lThigh; rig.lThigh = t;
        t = rig.rCalf; rig.rCalf = rig.lCalf; rig.lCalf = t;
        t = rig.rFoot; rig.rFoot = rig.lFoot; rig.lFoot = t;
      }
    }

    ['rShoulder', 'lShoulder', 'rUpperArm', 'rForeArm', 'rHand', 'lUpperArm', 'lForeArm', 'lHand', 'rThigh', 'rCalf', 'rFoot', 'lThigh', 'lCalf', 'lFoot', 'spine', 'head'].forEach(function (k) {
      if (rig[k]) rig.restQuats[k] = rig[k].quaternion.clone();
    });
    rig.hasArms = !!(rig.rUpperArm && rig.rForeArm);
    rig.hasLegs = !!(rig.rThigh && rig.rCalf && rig.lThigh && rig.lCalf);

    if (!_rigLoggedOnce) {
      _rigLoggedOnce = true;
      try {
        console.info('[Clash3D Rig v3.9.6]', {
          rUpperArm: rig.rUpperArm && rig.rUpperArm.name, rForeArm: rig.rForeArm && rig.rForeArm.name, rHand: rig.rHand && rig.rHand.name,
          lUpperArm: rig.lUpperArm && rig.lUpperArm.name, lForeArm: rig.lForeArm && rig.lForeArm.name, lHand: rig.lHand && rig.lHand.name,
          spine: rig.spine && rig.spine.name, head: rig.head && rig.head.name
        });
      } catch (e) {}
    }
    return rig;
  }

  function aimBoneWorldDir(bone, childBone, targetWorldDir) {
    if (!bone || !childBone || !bone.parent) return;
    bone.parent.updateWorldMatrix(true, false); bone.updateWorldMatrix(true, false); childBone.updateWorldMatrix(true, false);
    bone.getWorldPosition(_v1); childBone.getWorldPosition(_v2);
    _v3.subVectors(_v2, _v1); if (_v3.lengthSq() < 1e-6) return;
    _v3.normalize(); _v4.copy(targetWorldDir).normalize();
    _q1.setFromUnitVectors(_v3, _v4);
    bone.getWorldQuaternion(_q2); _q2.premultiply(_q1);
    bone.parent.getWorldQuaternion(_q3).invert();
    bone.quaternion.copy(_q3).multiply(_q2); bone.updateWorldMatrix(true, true);
  }

  function aimBoneLocal(bone, childBone, refQ, dx, dy, dz) {
    _v5.set(dx, dy, dz).normalize().applyQuaternion(refQ);
    aimBoneWorldDir(bone, childBone, _v5);
  }

  function solveTwoBoneArmIK(upperBone, foreBone, handBone, targetWorldPos, refQ, poleLocal) {
    if (!upperBone || !foreBone || !handBone || !upperBone.parent || !targetWorldPos) return;
    scratch();
    _ikT.copy(targetWorldPos);
    upperBone.parent.updateWorldMatrix(true, false);
    upperBone.updateWorldMatrix(true, false);
    foreBone.updateWorldMatrix(true, false);
    handBone.updateWorldMatrix(true, false);

    upperBone.getWorldPosition(_ikS);
    foreBone.getWorldPosition(_ikE);
    handBone.getWorldPosition(_ikH);

    const l1 = Math.max(0.05, _ikS.distanceTo(_ikE));
    const l2 = Math.max(0.05, _ikE.distanceTo(_ikH));

    _ikD.subVectors(_ikT, _ikS);
    const rawD = _ikD.length();
    if (rawD < 1e-4) return;
    const minD = Math.max(0.06, Math.abs(l1 - l2) + 0.02);
    const maxD = (l1 + l2) * 0.985;
    const d = Math.max(minD, Math.min(maxD, rawD));
    _ikD.divideScalar(rawD);

    const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    const px = poleLocal ? poleLocal[0] : -0.72;
    const py = poleLocal ? poleLocal[1] : -0.58;
    const pz = poleLocal ? poleLocal[2] : 0.34;
    _ikP.set(px, py, pz).applyQuaternion(refQ);
    _ikP.addScaledVector(_ikD, -_ikP.dot(_ikD));
    if (_ikP.lengthSq() < 1e-5) {
      _ikP.set(-0.55, -0.85, 0.20).applyQuaternion(refQ);
      _ikP.addScaledVector(_ikD, -_ikP.dot(_ikD));
    }
    if (_ikP.lengthSq() < 1e-5) _ikP.set(0, -1, 0);
    _ikP.normalize();

    _ikElb.set(
      _ikS.x + _ikD.x * (l1 * cosA) + _ikP.x * (l1 * sinA),
      _ikS.y + _ikD.y * (l1 * cosA) + _ikP.y * (l1 * sinA),
      _ikS.z + _ikD.z * (l1 * cosA) + _ikP.z * (l1 * sinA)
    );

    _ikDir.subVectors(_ikElb, _ikS);
    aimBoneWorldDir(upperBone, foreBone, _ikDir);

    foreBone.updateWorldMatrix(true, false);
    foreBone.getWorldPosition(_ikE);
    _ikDir.subVectors(_ikT, _ikE);
    aimBoneWorldDir(foreBone, handBone, _ikDir);
  }

  function applyUpperBodyOrientation(rig, soldierRoot, bodyGrp, rootQ, spinePitch, spineYawBlade, headPitch, headYawCounter) {
    if (!rig || !rig.spine || !rig.spine.parent) return;
    scratch();
    try {
      soldierRoot.updateMatrixWorld(true);
      _v5.set(1, 0, 0).applyQuaternion(rootQ).normalize();
      _v6.set(0, 1, 0).applyQuaternion(rootQ).normalize();

      if (Math.abs(spinePitch) > 0.005 || Math.abs(spineYawBlade) > 0.005) {
        _q4.setFromAxisAngle(_v6, spineYawBlade || 0);
        _q5.setFromAxisAngle(_v5, spinePitch || 0);
        rig.spine.getWorldQuaternion(_q3);
        _q3.premultiply(_q4).premultiply(_q5);
        rig.spine.parent.getWorldQuaternion(_q2).invert();
        rig.spine.quaternion.copy(_q2).multiply(_q3);
        rig.spine.updateWorldMatrix(true, true);
      }

      if (rig.head && rig.head.parent && (Math.abs(headPitch) > 0.005 || Math.abs(headYawCounter) > 0.005)) {
        _q4.setFromAxisAngle(_v6, headYawCounter || 0);
        _q5.setFromAxisAngle(_v5, headPitch || 0);
        rig.head.getWorldQuaternion(_q3);
        _q3.premultiply(_q4).premultiply(_q5);
        rig.head.parent.getWorldQuaternion(_q2).invert();
        rig.head.quaternion.copy(_q2).multiply(_q3);
        rig.head.updateWorldMatrix(true, true);
      }
    } catch (e) {}
  }

  function applyAimPitchToUpperBody(rig, soldierRoot, bodyGrp, aimPitch) {
    if (!rig || !soldierRoot || !bodyGrp) return;
    scratch(); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const c = Math.max(-0.46, Math.min(0.46, aimPitch || 0));
    applyUpperBodyOrientation(rig, soldierRoot, bodyGrp, _q1.clone(), c * 0.45, 0, c * 0.35, 0);
  }

  function resetRest(rig) {
    Object.keys(rig.restQuats).forEach(function (k) {
      if (rig[k]) rig[k].quaternion.copy(rig.restQuats[k]);
    });
  }

  function syncUnitGunAndLeftHand(modelObj, mode, weaponId, gunPitch, walkPhase, ikRefQ) {
    if (!modelObj || !modelObj.rig || !modelObj.gunMount || !modelObj.bodyGrp) return;
    const rig = modelObj.rig, bodyGrp = modelObj.bodyGrp, gm = modelObj.gunMount;
    if (!rig.rHand || !gm.visible) return;
    scratch();
    const prof = getWeaponRigProfile(weaponId || modelObj.weaponId || 'spark9');
    const isPistol = prof.cls === 'pistol';
    bodyGrp.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone();
    const poleQ = ikRefQ || rootQ;

    const palmPush = (isPistol && mode === 'sprint') ? 0.024 : ((isPistol && mode === 'aim') ? 0.036 : 0.055);
    rig.rHand.getWorldPosition(_v1);
    if (rig.rForeArm) {
      rig.rForeArm.getWorldPosition(_v2); _v3.subVectors(_v1, _v2);
      if (_v3.lengthSq() > 1e-6) _v1.addScaledVector(_v3.normalize(), palmPush);
    }
    bodyGrp.worldToLocal(_v1);
    gm.position.copy(_v1);
    gm.rotation.order = 'YXZ';
    const rot = mode === 'sprint' ? prof.sprintRot : (mode === 'idle' ? prof.idleRot : prof.aimRot);
    const pitchAdd = (mode === 'aim') ? (gunPitch || 0) : (mode === 'sprint' && isPistol ? Math.sin(walkPhase || 0) * 0.025 : 0);
    gm.rotation.set(rot[0] + pitchAdd, rot[1], rot[2]);
    if (modelObj.weaponRig && modelObj.weaponRig.group) {
      const shift = (isPistol && mode === 'sprint' && prof.sprintGripShift) ? prof.sprintGripShift : prof.gripShift;
      modelObj.weaponRig.group.position.set(shift[0], shift[1], shift[2]);
    }
    bodyGrp.updateMatrixWorld(true);

    if (rig.lUpperArm && rig.lForeArm && rig.lHand) {
      if (isPistol && mode === 'aim') {
        const fg = prof.aimForegrip || prof.foregrip;
        _ikTmp.set(fg[0], fg[1], fg[2]);
        gm.localToWorld(_ikTmp);
        solveTwoBoneArmIK(rig.lUpperArm, rig.lForeArm, rig.lHand, _ikTmp, poleQ, [-0.66, -0.66, 0.34]);
      } else if (!isPistol) {
        const fg = (mode === 'aim' && prof.aimForegrip) ? prof.aimForegrip : prof.foregrip;
        _ikTmp.set(fg[0], fg[1], fg[2]);
        gm.localToWorld(_ikTmp);
        const pole = mode === 'sprint' ? [-0.66, -0.62, 0.42] : (mode === 'idle' ? [-0.62, -0.70, 0.35] : [-0.76, -0.54, 0.34]);
        solveTwoBoneArmIK(rig.lUpperArm, rig.lForeArm, rig.lHand, _ikTmp, poleQ, pole);
      }
    }
    bodyGrp.updateMatrixWorld(true);
  }

  function nudgeLeftHandTowardPistol(rig) {
    if (!rig || !rig.lUpperArm || !rig.lForeArm || !rig.lHand || !rig.rHand) return;
    scratch(); rig.rHand.getWorldPosition(_ikTmp); _ikTmp.y -= 0.042;
    _q1.identity();
    solveTwoBoneArmIK(rig.lUpperArm, rig.lForeArm, rig.lHand, _ikTmp, _q1, [-0.66, -0.66, 0.34]);
  }

  function poseLegs(rig, rootQ, walkPhase, moving, crouching, sprint) {
    if (!rig.hasLegs) return;
    const sw = moving ? Math.sin(walkPhase || 0) : 0, amp = sprint ? 0.66 : 0.42;
    if (crouching) {
      aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.08, -0.56, -0.82); if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0, -0.82, 0.56);
      aimBoneLocal(rig.rThigh, rig.rCalf, rootQ,  0.08, -0.76, -0.64); if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0, -0.55, 0.84);
    } else if (moving) {
      aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.06, -0.88, -amp * sw); if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0, -0.92, Math.max(0.06, -sw) * (sprint ? 0.82 : 0.58));
      aimBoneLocal(rig.rThigh, rig.rCalf, rootQ,  0.06, -0.88,  amp * sw); if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0, -0.92, Math.max(0.06,  sw) * (sprint ? 0.82 : 0.58));
    } else {
      aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.07, -0.98, -0.05); if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0, -0.98, 0.08);
      aimBoneLocal(rig.rThigh, rig.rCalf, rootQ,  0.07, -0.98,  0.05); if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0, -0.98, 0.08);
    }
  }

  function applyLowReadyArmsToRig(rig, soldierRoot, bodyGrp, breathTime, isPistol) {
    if (!rig) return; scratch(); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone(), br = Math.sin((breathTime || 0) * 0.0028) * 0.010;
    if (isPistol) {
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ,  0.14, -0.98 + br, -0.06);
      if (rig.rForeArm  && rig.rHand)    aimBoneLocal(rig.rForeArm,  rig.rHand,    rootQ,  0.04, -0.96,      -0.24);
      if (rig.lUpperArm && rig.lForeArm) aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.16, -0.98 + br, -0.04);
      if (rig.lForeArm  && rig.lHand)    aimBoneLocal(rig.lForeArm,  rig.lHand,    rootQ, -0.06, -0.97,      -0.22);
    } else {
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ,  0.28, -0.96 + br,  0.04);
      if (rig.rForeArm  && rig.rHand)    aimBoneLocal(rig.rForeArm,  rig.rHand,    rootQ, -0.68,  0.02,      -0.73);
    }
    soldierRoot.updateMatrixWorld(true);
  }

  function applyLowReadyPose(rig, soldierRoot, bodyGrp, crouching, breathTime, isPistol, modelObj, aimPitch) {
    if (!rig) return; scratch(); resetRest(rig); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone();
    const crouchLean = crouching ? -0.10 : 0;
    const calmLook = Math.max(-0.24, Math.min(0.22, (aimPitch || 0) * 0.30));
    poseLegs(rig, rootQ, 0, false, crouching, false);
    if (crouching || Math.abs(calmLook) > 0.01) {
      applyUpperBodyOrientation(rig, soldierRoot, bodyGrp, rootQ, crouchLean + calmLook * 0.65, 0, calmLook * 0.90 - crouchLean * 0.45, 0);
    }
    applyLowReadyArmsToRig(rig, soldierRoot, bodyGrp, breathTime, isPistol);
    soldierRoot.updateMatrixWorld(true);
    if (modelObj) {
      modelObj.crouchOffsetY = crouching ? computeCrouchFloorOffsetY(modelObj) : 0;
      syncUnitGunAndLeftHand(modelObj, 'idle', modelObj.weaponId, 0, 0, rootQ);
    }
  }

  function applySprintPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, isPistol, modelObj) {
    if (!rig) return; scratch(); resetRest(rig); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone();
    const lBob = Math.sin(walkPhase || 0) * 0.035;
    poseLegs(rig, rootQ, walkPhase, moving, crouching, true);
    applyUpperBodyOrientation(rig, soldierRoot, bodyGrp, rootQ, -0.14, 0, 0.10, 0);
    if (isPistol) {
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ,  0.24, -0.78, -0.58);
      if (rig.rForeArm  && rig.rHand)    aimBoneLocal(rig.rForeArm,  rig.rHand,    rootQ, -0.22,  0.76, -0.61);
      if (rig.lUpperArm && rig.lForeArm) aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.22, -0.80, -0.56);
      if (rig.lForeArm  && rig.lHand)    aimBoneLocal(rig.lForeArm,  rig.lHand,    rootQ,  0.28,  0.22 + lBob, -0.93);
    } else {
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ,  0.26, -0.96, -0.04);
      if (rig.rForeArm  && rig.rHand)    aimBoneLocal(rig.rForeArm,  rig.rHand,    rootQ, -0.64,  0.36, -0.68);
    }
    soldierRoot.updateMatrixWorld(true);
    if (modelObj) {
      modelObj.crouchOffsetY = crouching ? computeCrouchFloorOffsetY(modelObj) : 0;
      syncUnitGunAndLeftHand(modelObj, 'sprint', modelObj.weaponId, 0, walkPhase, rootQ);
    }
  }

  function applyWorldSpaceCombatPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, recoilKick, breathTime, isPistol, aimPitch, modelObj) {
    if (!rig) return; scratch(); resetRest(rig); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone(), br = Math.sin((breathTime || 0) * 0.003) * 0.010, rc = Math.min(0.30, recoilKick || 0);
    const rawP = (aimPitch || 0);

    const gunPitch = Math.max(-0.56, Math.min(0.58, rawP + rc * 0.12));
    const armPitch = Math.max(-0.42, Math.min(0.52, rawP + rc * 0.10));
    const crouchLean = crouching ? -0.10 : 0;
    const spinePitch = crouchLean + Math.max(-0.28, Math.min(0.26, rawP * 0.46));
    const headPitch = Math.max(-0.28, Math.min(0.28, rawP * 0.36)) - crouchLean * 0.55;
    const spineBlade = isPistol ? -0.06 : -0.24;

    poseLegs(rig, rootQ, walkPhase, moving, crouching, false);
    applyUpperBodyOrientation(rig, soldierRoot, bodyGrp, rootQ, spinePitch, spineBlade, headPitch, -spineBlade);

    _v5.set(1, 0, 0).applyQuaternion(rootQ).normalize();
    _q4.setFromAxisAngle(_v5, armPitch);
    _q5.copy(_q4).multiply(rootQ);
    const armQ = _q5;

    if (isPistol) {
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, armQ,  0.10, -0.48 + br, -0.87);
      if (rig.rForeArm  && rig.rHand)    aimBoneLocal(rig.rForeArm,  rig.rHand,    armQ, -0.64,  0.28 + br, -0.72);
    } else {
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, armQ,  0.26, -0.78 + br, -0.57);
      if (rig.rForeArm  && rig.rHand)    aimBoneLocal(rig.rForeArm,  rig.rHand,    armQ, -0.74,  0.36 + br, -0.57);
    }

    soldierRoot.updateMatrixWorld(true);
    if (modelObj) {
      modelObj.crouchOffsetY = crouching ? computeCrouchFloorOffsetY(modelObj) : 0;
      syncUnitGunAndLeftHand(modelObj, 'aim', modelObj.weaponId, gunPitch, walkPhase, armQ);
    } else if (isPistol) nudgeLeftHandTowardPistol(rig);
  }

  function applyProceduralUnitEmote(kind, elapsedSec, rig, soldierRoot, bodyGrp) {
    if (!rig) return; scratch(); resetRest(rig); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone(), s = Math.sin(elapsedSec * 7.5), b = Math.abs(Math.sin(elapsedSec * 5.2));
    if (kind === 'WAVE') {
      aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.20, -0.96, -0.08);
      aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.68, 0.68, -0.26);
      if (rig.rForeArm && rig.rHand) aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, 0.22 + s * 0.42, 0.90, -0.22);
      bodyGrp.position.y = b * 0.02;
    } else if (kind === 'TAUNT') {
      aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.56, -0.18 + s * 0.45, -0.72);
      aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.56, -0.18 - s * 0.45, -0.72);
      bodyGrp.position.y = b * 0.045;
    } else {
      aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.54, 0.82, -0.14);
      aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.54, 0.82, -0.14);
      bodyGrp.position.y = b * 0.06;
    }
    soldierRoot.updateMatrixWorld(true);
  }

  function playUnitEmote(unit, emoteId, isActiveFn) {
    if (!unit || !unit.model || !unit.model.clonedRoot || !window.THREE) return;
    const T = window.THREE, s = String(emoteId || '').toUpperCase();
    const kind = s.indexOf('2') !== -1 ? 'TAUNT' : (s.indexOf('3') !== -1 ? 'VICTORY' : 'WAVE');
    function done() {
      if (!unit || !unit.model) return;
      unit.model.emoteUntil = 0; unit.model.procEmote = null;
      if (unit.model.emoteAction) { try { unit.model.emoteAction.fadeOut(0.16); } catch (e) {} unit.model.emoteAction = null; }
      if (unit.model.gunMount) unit.model.gunMount.visible = true;
      unit.model.bodyGrp.position.y = 0;
      if (unit.model.rig) applyLowReadyPose(unit.model.rig, unit.model.root, unit.model.bodyGrp, false, performance.now(), !!unit.isPistol, unit.model, unit.pitch || 0);
    }
    if (unit.model.gunMount) unit.model.gunMount.visible = false;
    clearTimeout(unit.model._emTimer);
    if (window.LW && window.LW.char3d && window.LW.char3d.loadEmoteClip) {
      window.LW.char3d.loadEmoteClip(emoteId).then(function (raw) {
        if ((isActiveFn && !isActiveFn()) || !unit.model || !unit.model.clonedRoot) return;
        const clip = raw ? retargetClipToRig(raw, unit.model.boneMap || buildBoneMap(unit.model.clonedRoot), true) : null;
        if (clip) {
          if (!unit.model.mixer) unit.model.mixer = new T.AnimationMixer(unit.model.clonedRoot);
          const act = unit.model.mixer.clipAction(clip); act.reset(); act.setLoop(T.LoopOnce, 1); act.clampWhenFinished = false; act.fadeIn(0.14).play();
          unit.model.emoteAction = act; const ms = Math.max(1200, Math.round((clip.duration || 2.2) * 1000));
          unit.model.emoteUntil = performance.now() + ms; unit.model.procEmote = null; unit.model._emTimer = setTimeout(done, ms);
        } else { const now = performance.now(); unit.model.procEmote = { kind: kind, startMs: now }; unit.model.emoteUntil = now + 2200; unit.model._emTimer = setTimeout(done, 2200); }
      }).catch(function () { const now = performance.now(); unit.model.procEmote = { kind: kind, startMs: now }; unit.model.emoteUntil = now + 2200; unit.model._emTimer = setTimeout(done, 2200); });
    } else { const now = performance.now(); unit.model.procEmote = { kind: kind, startMs: now }; unit.model.emoteUntil = now + 2200; unit.model._emTimer = setTimeout(done, 2200); }
  }

  // ===== WEAPON ATTACH (Preserves Real 3D PBR Skins + Equipped Charm + Remote Finish!) =====
  function attachWeaponRigToUnit(unit, weaponId, isMe, isActiveFn) {
    if (!unit || !window.LW || !window.LW.w3d) return Promise.resolve();
    const wId = String(weaponId || 'spark9').toLowerCase(), prof = getWeaponRigProfile(wId);
    const isPistol = prof.cls === 'pistol';
    unit.isPistol = isPistol; unit.weaponId = wId;
    if (unit.model) unit.model.weaponId = wId;
    const finish = (isMe && window.LW.getGunFinish) ? window.LW.getGunFinish(wId) : (unit.finish || 'FACTORY');
    const charm = (isMe && window.LW.getGunCharm) ? window.LW.getGunCharm(wId) : null;
    unit.finish = finish;
    const ticket = (unit._wTicket = (unit._wTicket || 0) + 1);
    return window.LW.w3d.buildWeaponRig(wId, { finish: finish, parts: {}, charm: charm, targetLength: prof.len }).then(function (rig) {
      if ((isActiveFn && !isActiveFn()) || !rig || ticket !== unit._wTicket || !unit.model) { if (rig) rig.dispose(); return; }
      rig.group.rotation.set(0, 0, 0); rig.group.updateMatrixWorld(true);
      if (rig.muzzleAnchor || rig.muzzle) {
        const mz = rig.muzzleAnchor || rig.muzzle;
        scratch(); mz.getWorldPosition(_v1); rig.group.worldToLocal(_v1);
        if (_v1.z > 0.03) rig.group.rotation.y = Math.PI;
      } else if (prof.yawFlip) {
        rig.group.rotation.y = prof.yawFlip;
      }
      // Proportionally scale charm built at targetLength=2.15 down to Clash 3D gun length
      if (rig.charmPivot) {
        rig.charmPivot.scale.setScalar(Math.max(0.14, Math.min(0.42, prof.len / 2.15)));
      }
      // NOTE: Do NOT call applyCombatDressTint(rig.group, null) here — m.clone() destroys onBeforeCompile PBR skins!
      if (unit.model.weaponRig) { unit.model.gunMount.remove(unit.model.weaponRig.group); unit.model.weaponRig.dispose(); }
      unit.model.weaponRig = rig; unit.model.gunMount.add(rig.group);
      if (unit.model.muzzleFlash) unit.model.muzzleFlash.position.set(0, prof.gripShift[1] + 0.02, -prof.len * 0.56);
      if (unit.model.rig) applyLowReadyPose(unit.model.rig, unit.model.root, unit.model.bodyGrp, false, performance.now(), isPistol, unit.model, unit.pitch || 0);
    }).catch(function () {});
  }

  function createSoldierModel(opts, loadPromises, scene, isActiveFn) {
    const T = window.THREE, pal = opts.palette || DRESS_PALETTES.ALPHA[0];
    const root = new T.Group(), bodyGrp = new T.Group(); root.add(bodyGrp);
    const sh = new T.Mesh(new T.CircleGeometry(0.56, 18), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.42, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; root.add(sh);
    const ring = new T.Mesh(new T.RingGeometry(0.50, 0.57, 24), new T.MeshBasicMaterial({ color: pal.ring, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.025; root.add(ring);
    const fb = createFallbackSoldierMesh(pal); bodyGrp.add(fb.body);
    const gunMount = new T.Group(); gunMount.position.set(0.18, 1.06, -0.32); bodyGrp.add(gunMount);
    const flash = new T.Mesh(new T.SphereGeometry(0.065, 8, 8), new T.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 })); flash.visible = false; gunMount.add(flash);
    const hb = new T.Mesh(new T.CylinderGeometry(0.56, 0.56, 1.95, 10), new T.MeshBasicMaterial({ visible: false })); hb.position.y = 0.98; hb.userData = { unitId: opts.id }; root.add(hb);
    const sp = !opts.isMe ? createNameSprite(opts.name, pal.css) : null; if (sp) root.add(sp);
    const mObj = {
      root: root, bodyGrp: bodyGrp, gunMount: gunMount, weaponRig: null, weaponId: String(opts.weapon || 'spark9').toLowerCase(),
      rig: null, clonedRoot: null, boneMap: null, mixer: null, idleAction: null, walkAction: null, sprintAction: null,
      emoteAction: null, procEmote: null, emoteUntil: 0, _emTimer: null, curAnimState: 'idle',
      baseFootLocalY: null, crouchOffsetY: 0,
      hasModelLoaded: false, useProceduralPose: true, lLeg: fb.lLeg, rLeg: fb.rLeg, muzzleFlash: flash, hitbox: hb, labelSprite: sp
    };
    if (window.LW && window.LW.w3d) {
      const p = window.LW.w3d.loadGLB('models/soldier_alpha.glb', 'models/soldier_bravo.glb').then(function (gltf) {
        if ((isActiveFn && !isActiveFn()) || !scene) return;
        const cloned = (T.SkeletonUtils && T.SkeletonUtils.clone) ? T.SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
        cloned.userData._lwIsGLB = true; applyCombatDressTint(cloned, pal);
        const wrap = new T.Group(); wrap.add(cloned); cloned.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(cloned), sz = box.getSize(new T.Vector3()), ct = box.getCenter(new T.Vector3());
        cloned.position.set(-ct.x, -box.min.y, -ct.z); wrap.scale.setScalar(1.88 / (Math.max(sz.x, sz.y, sz.z) || 1)); wrap.rotation.y = Math.PI;
        fb.body.visible = false; bodyGrp.add(wrap); mObj.hasModelLoaded = true; mObj.clonedRoot = cloned;
        const bMap = buildBoneMap(cloned); mObj.boneMap = bMap;
        const rig = findRigNodes(cloned, bodyGrp, bMap); mObj.rig = rig;
        mObj.mixer = new T.AnimationMixer(cloned);
        applyLowReadyPose(rig, root, bodyGrp, false, 0, getWeaponRigProfile(mObj.weaponId).cls === 'pistol', mObj, 0);
        mObj.baseFootLocalY = measureMinFootLocalY(rig, bodyGrp);
        mObj.crouchOffsetY = 0;
      }).catch(function () {});
      if (Array.isArray(loadPromises)) loadPromises.push(p);
    }
    return mObj;
  }

  function buildArenaScene(rootEl) {
    const T = window.THREE; scratch();
    const txL = [], scene = new T.Scene(); scene.background = new T.Color(0x9bc4ec); scene.fog = new T.FogExp2(0xc8dff2, 0.0072);
    const w = rootEl.clientWidth || window.innerWidth, h = rootEl.clientHeight || window.innerHeight;
    const camera = new T.PerspectiveCamera(60, w / h, 0.1, 200);
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8)); renderer.setSize(w, h);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;'; rootEl.appendChild(renderer.domElement);

    // Attach PMREM Studio Environment so metallic PBR skins (GUNMETAL_GOLD, CARBON_WEAVE) gleam crisply!
    let envRT = null;
    if (window.LW && window.LW.w3d && typeof window.LW.w3d.createStudioEnvironment === 'function') {
      envRT = window.LW.w3d.createStudioEnvironment(renderer, scene, 1.04);
    }

    const sky = new T.Mesh(new T.SphereGeometry(145, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uT: { value: new T.Color(0x1d4ed8) }, uM: { value: new T.Color(0x60a5fa) }, uH: { value: new T.Color(0xffe5c2) }, uS: { value: new T.Vector3(0.48, 0.36, -0.80).normalize() } }, vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying vec3 vD;uniform vec3 uT,uM,uH,uS;void main(){float h=clamp(vD.y,0.,1.);vec3 c=mix(uH,uM,smoothstep(0.,.28,h));c=mix(c,uT,smoothstep(.28,.92,h));float s=max(0.,dot(normalize(vD),uS));c+=vec3(1.,.92,.72)*pow(s,24.)*.45+vec3(1.,.98,.9)*pow(s,220.)*.85;gl_FragColor=vec4(c,1.);}' }));
    scene.add(sky); scene.add(new T.HemisphereLight(0xeef6ff, 0x6b7280, 0.96));
    const sun = new T.DirectionalLight(0xfff4e0, 1.28); sun.position.set(22, 32, -26); scene.add(sun);
    const fill = new T.DirectionalLight(0x93c5fd, 0.48); fill.position.set(-20, 14, 18); scene.add(fill);
    const floorTex = mkTex(512, 512, function (c) { c.fillStyle = '#6c7785'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2400; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(30,41,59,0.08)'; c.fillRect((i * 97) % 512, (i * 151) % 512, 2, 2); } c.strokeStyle = 'rgba(30,41,59,0.42)'; c.lineWidth = 3; for (let i = 0; i <= 512; i += 128) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); } }, txL, 9, 7);
    const floor = new T.Mesh(new T.PlaneGeometry(ARENA_W + 1.4, ARENA_D + 1.4), new T.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2; floor.userData.isFloor = true; scene.add(floor);
    const addFlat = function (g, col, op, z) { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.011, z || 0); scene.add(m); };
    addFlat(new T.PlaneGeometry(ARENA_W, 0.22), 0xfacc15, 0.55, 0); addFlat(new T.RingGeometry(4.6, 4.9, 36), 0xf8fafc, 0.35, 0);
    addFlat(new T.PlaneGeometry(12, 5.2), 0x0ea5e9, 0.16, 12.6); addFlat(new T.PlaneGeometry(12, 5.2), 0xf43f5e, 0.16, -12.6);
    const cover = [floor];
    const curbTex = mkTex(256, 64, function (c) { c.fillStyle = '#475569'; c.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 64) { c.fillStyle = '#eab308'; c.fillRect(x, 0, 32, 14); c.fillStyle = '#0f172a'; c.fillRect(x + 32, 0, 32, 14); } }, txL, 10, 1);
    const cMat = new T.MeshStandardMaterial({ map: curbTex, roughness: 0.85 }), rMat = new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.72 });
    [[0, -ARENA_D / 2 - 0.35, ARENA_W + 0.7, 0], [0, ARENA_D / 2 + 0.35, ARENA_W + 0.7, 0], [-ARENA_W / 2 - 0.35, 0, ARENA_D + 0.7, Math.PI / 2], [ARENA_W / 2 + 0.35, 0, ARENA_D + 0.7, Math.PI / 2]].forEach(function (s) {
      const g = new T.Group(); g.position.set(s[0], 0, s[1]); g.rotation.y = s[3];
      const cb = new T.Mesh(new T.BoxGeometry(s[2], 0.72, 0.55), cMat); cb.position.y = 0.36; g.add(cb); cover.push(cb);
      const t1 = new T.Mesh(new T.BoxGeometry(s[2], 0.06, 0.06), rMat); t1.position.y = 1.28; g.add(t1);
      const t2 = new T.Mesh(new T.BoxGeometry(s[2], 0.06, 0.06), rMat); t2.position.y = 0.98; g.add(t2);
      const cnt = Math.max(4, Math.floor(s[2] / 4)); for (let i = 0; i <= cnt; i++) { const p = new T.Mesh(new T.BoxGeometry(0.11, 1.32, 0.11), rMat); p.position.set(-s[2] / 2 + (i / cnt) * s[2], 0.66, 0); g.add(p); }
      scene.add(g);
    });
    const outG = new T.Mesh(new T.CircleGeometry(140, 32), new T.MeshStandardMaterial({ color: 0x5c6b57, roughness: 0.96 })); outG.rotation.x = -Math.PI / 2; outG.position.y = -0.18; scene.add(outG);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, d = 76 + (i % 3) * 14, h = 18 + (i % 5) * 7; const m = new T.Mesh(new T.ConeGeometry(16 + (i % 4) * 5, h, 7), new T.MeshStandardMaterial({ color: i % 2 ? 0x7389a0 : 0x5a6e82, roughness: 0.95 })); m.position.set(Math.cos(a) * d, h / 2 - 1.2, Math.sin(a) * d); scene.add(m); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2 + 0.12, d = 48 + (i % 4) * 9, h = 10 + (i % 6) * 5; const b = new T.Mesh(new T.BoxGeometry(5, h, 5), new T.MeshStandardMaterial({ color: i % 2 ? 0x62738a : 0x7b8da3, roughness: 0.75 })); b.position.set(Math.cos(a) * d, h / 2 - 0.5, Math.sin(a) * d); scene.add(b); }
    const ctTex = mkTex(256, 256, function (c) { c.fillStyle = '#8b6d49'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#4e3922'; c.lineWidth = 14; c.strokeRect(7, 7, 242, 242); c.beginPath(); c.moveTo(16, 240); c.lineTo(240, 16); c.stroke(); }, txL);
    const cntTex = function (b, d, a, txt) { return mkTex(256, 256, function (c) { c.fillStyle = b; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 22) { c.fillStyle = d; c.fillRect(x, 14, 9, 228); } c.fillStyle = a; c.fillRect(18, 22, 68, 9); c.fillRect(18, 224, 220, 6); if (txt) { c.fillStyle = 'rgba(255,255,255,0.88)'; c.font = 'bold 28px sans-serif'; c.fillText(txt, 26, 62); } }, txL); };
    OBSTACLES.forEach(function (o) {
      const mat = o.kind === 'crate' ? new T.MeshStandardMaterial({ map: ctTex, roughness: 0.86 })
        : o.kind === 'container_rust' ? new T.MeshStandardMaterial({ map: cntTex('#9a4424', '#5c2613', '#f59e0b', o.code), roughness: 0.72, metalness: 0.25 })
        : o.kind === 'container_blue' ? new T.MeshStandardMaterial({ map: cntTex('#1e5285', '#103252', '#38bdf8', o.code), roughness: 0.70, metalness: 0.28 })
        : new T.MeshStandardMaterial({ map: cntTex('#3b4c5e', '#222d38', '#e2e8f0', o.code), roughness: 0.72, metalness: 0.25 });
      const mesh = new T.Mesh(new T.BoxGeometry(o.w, o.h, o.d), mat); mesh.position.set(o.x, o.h / 2, o.z); scene.add(mesh); cover.push(mesh);
    });
    return { scene: scene, camera: camera, renderer: renderer, envRT: envRT, floorMesh: floor, coverMeshes: cover, createdTextures: txL };
  }

  function resolveCollisions(x, z, r) {
    const rad = r || PLAYER_RADIUS; let nx = Math.max(-ARENA_W / 2 + rad, Math.min(ARENA_W / 2 - rad, x)), nz = Math.max(-ARENA_D / 2 + rad, Math.min(ARENA_D / 2 - rad, z));
    for (let i = 0; i < OBSTACLES.length; i++) {
      const o = OBSTACLES[i], hw = o.w / 2 + rad, hd = o.d / 2 + rad, dx = nx - o.x, dz = nz - o.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) { const px = hw - Math.abs(dx), pz = hd - Math.abs(dz); if (px < pz) nx += dx < 0 ? -px : px; else nz += dz < 0 ? -pz : pz; }
    }
    return { x: nx, z: nz };
  }
  function getSpawnPos(team, idx) { return { x: idx === 0 ? -3.6 : (idx === 1 ? 3.6 : 0), z: team === 'ALPHA' ? 12.6 : -12.6, yaw: team === 'ALPHA' ? 0 : Math.PI }; }
  function disposeUnitModel(u, scene) {
    if (!u || !u.model) return; clearTimeout(u.model._emTimer);
    if (u.model.mixer) { try { u.model.mixer.stopAllAction(); if (u.model.clonedRoot) u.model.mixer.uncacheRoot(u.model.clonedRoot); } catch (e) {} u.model.mixer = null; }
    if (u.model.weaponRig) { try { u.model.weaponRig.dispose(); } catch (e) {} u.model.weaponRig = null; }
    if (u.model.labelSprite && u.model.labelSprite.userData) { try { u.model.labelSprite.userData.tex.dispose(); u.model.labelSprite.material.dispose(); } catch (e) {} }
    if (u.model.root) { u.model.root.traverse(function (n) { if (!n.isMesh) return; (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) { if (m && m.userData && m.userData._lwClonedMat) try { m.dispose(); } catch (e) {} }); }); if (scene) scene.remove(u.model.root); }
  }
  function disposeArenaScene(ctx) {
    if (!ctx) return;
    if (ctx.scene) {
      const dg = new Set(), dm = new Set();
      ctx.scene.traverse(function (n) {
        if (!n.isMesh) return; let cur = n; while (cur) { if (cur.userData && cur.userData._lwIsGLB) return; cur = cur.parent; }
        if (n.geometry && !dg.has(n.geometry)) { dg.add(n.geometry); try { n.geometry.dispose(); } catch (e) {} }
        if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) { if (m && !dm.has(m)) { dm.add(m); try { m.dispose(); } catch (e) {} } });
      });
    }
    if (ctx.envRT && ctx.envRT.dispose) { try { ctx.envRT.dispose(); } catch (e) {} }
    if (Array.isArray(ctx.createdTextures)) ctx.createdTextures.forEach(function (tx) { try { tx.dispose(); } catch (e) {} });
    if (ctx.renderer) { try { ctx.renderer.dispose(); } catch (e) {} }
  }

  window.LW = window.LW || {};
  window.LW.arenaCore = {
    ARENA_W: ARENA_W, ARENA_D: ARENA_D, PLAYER_RADIUS: PLAYER_RADIUS, DEFAULT_CAM: DEFAULT_CAM, CHAT_SLOT_COLORS: CHAT_SLOT_COLORS,
    DEFAULT_RIG_PROFILES: DEFAULT_RIG_PROFILES, getWeaponRigProfile: getWeaponRigProfile,
    getPaletteForUnit: getPaletteForUnit, getSpawnPos: getSpawnPos, resolveCollisions: resolveCollisions,
    computeCrouchFloorOffsetY: computeCrouchFloorOffsetY,
    updateNameSpriteHP: updateNameSpriteHP, applyAimPitchToUpperBody: applyAimPitchToUpperBody,
    nudgeLeftHandTowardPistol: nudgeLeftHandTowardPistol, solveTwoBoneArmIK: solveTwoBoneArmIK,
    applyLowReadyPose: applyLowReadyPose, applyLowReadyArmsToRig: applyLowReadyArmsToRig,
    applySprintPose: applySprintPose, applyWorldSpaceCombatPose: applyWorldSpaceCombatPose,
    syncUnitGunAndLeftHand: syncUnitGunAndLeftHand, applyProceduralUnitEmote: applyProceduralUnitEmote,
    attachWeaponRigToUnit: attachWeaponRigToUnit, createSoldierModel: createSoldierModel, playUnitEmote: playUnitEmote,
    stripRootMotionFromClip: stripRootMotionFromClip, preloadAnims: preloadAnims,
    disposeUnitModel: disposeUnitModel, buildArenaScene: buildArenaScene, disposeArenaScene: disposeArenaScene
  };
})();