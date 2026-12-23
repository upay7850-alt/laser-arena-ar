/* arena3d_core.js - Laser Arena AR Clash 3D v3.9.0 (7-Gun Rig Profiles, 2-Bone Left-Hand IK, Hand-Snapped Gun, SWARM-40 Forward Lock, 4 Reference Poses) */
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

  // प्रति-गन अलग रिग प्रोफ़ाइल (-Z = आगे, +Y = ऊपर, +X = दायाँ)
  const DEFAULT_RIG_PROFILES = {
    spark9:   { cls: 'pistol', len: 0.28, yawFlip: 0,       gripShift: [0.00, 0.032, -0.075], foregrip: [0.00, -0.045, -0.02], idleRot: [-1.14, 0.08, 0.0],  sprintRot: [0.68, 0.22, 0.0],  aimRot: [0.00, 0.00, 0.0] },
    magno8:   { cls: 'pistol', len: 0.34, yawFlip: 0,       gripShift: [0.00, 0.036, -0.105], foregrip: [0.00, -0.048, -0.02], idleRot: [-1.12, 0.08, 0.0],  sprintRot: [0.64, 0.20, 0.0],  aimRot: [0.00, 0.00, 0.0] },
    blitz5:   { cls: 'rifle',  len: 0.56, yawFlip: 0,       gripShift: [0.00, 0.040, -0.055], foregrip: [0.00, -0.022, -0.22], idleRot: [-0.48, 0.52, -0.06], sprintRot: [-0.22, 0.60, -0.04], aimRot: [0.00, 0.02, 0.0] },
    kronos:   { cls: 'rifle',  len: 0.64, yawFlip: 0,       gripShift: [0.00, 0.045, -0.045], foregrip: [0.00, -0.020, -0.24], idleRot: [-0.46, 0.50, -0.06], sprintRot: [-0.20, 0.58, -0.04], aimRot: [0.00, 0.02, 0.0] },
    voltex:   { cls: 'rifle',  len: 0.50, yawFlip: 0,       gripShift: [0.00, 0.042, -0.040], foregrip: [0.00, -0.052, -0.17], idleRot: [-0.46, 0.54, -0.06], sprintRot: [-0.20, 0.62, -0.04], aimRot: [0.00, 0.02, 0.0] },
    breaker:  { cls: 'rifle',  len: 0.68, yawFlip: 0,       gripShift: [0.00, 0.036, -0.085], foregrip: [0.00, -0.026, -0.27], idleRot: [-0.44, 0.48, -0.05], sprintRot: [-0.18, 0.56, -0.03], aimRot: [0.00, 0.02, 0.0] },
    swarm40:  { cls: 'rifle',  len: 0.48, yawFlip: Math.PI, gripShift: [0.00, 0.035, -0.045], foregrip: [0.00, -0.036, -0.16], idleRot: [-0.45, 0.52, -0.06], sprintRot: [-0.20, 0.60, -0.04], aimRot: [0.00, 0.02, 0.0] }
  };

  function getWeaponRigProfile(wId) {
    const id = String(wId || 'spark9').toLowerCase();
    const base = DEFAULT_RIG_PROFILES[id] || DEFAULT_RIG_PROFILES.kronos;
    const ext = (window.LW && window.LW.weapons && window.LW.weapons.WEAPON_RIG_PROFILES) ? window.LW.weapons.WEAPON_RIG_PROFILES[id] : null;
    if (!ext) return base;
    return {
      cls: ext.class || ext.cls || base.cls,
      len: ext.targetLength || ext.len || base.len,
      yawFlip: (typeof ext.yawFlip === 'number') ? ext.yawFlip : base.yawFlip,
      gripShift: Array.isArray(ext.gripShift) ? ext.gripShift : base.gripShift,
      foregrip: Array.isArray(ext.foregripLocal || ext.foregrip) ? (ext.foregripLocal || ext.foregrip) : base.foregrip,
      idleRot: Array.isArray(ext.idleRot) ? ext.idleRot : base.idleRot,
      sprintRot: Array.isArray(ext.sprintRot) ? ext.sprintRot : base.sprintRot,
      aimRot: Array.isArray(ext.aimRot) ? ext.aimRot : base.aimRot
    };
  }

  const OPTIONAL_ANIM_PATHS = { idle: 'models/anim_idle.glb', walk: 'models/anim_run.glb', sprint: 'models/anim_sprint.glb' };
  const optionalClipCache = {}, optionalClipPromises = {};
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

  let _v1, _v2, _v3, _v4, _v5, _v6, _q1, _q2, _q3;
  function scratch() {
    if (_v1 || !window.THREE) return;
    const T = window.THREE;
    _v1 = new T.Vector3(); _v2 = new T.Vector3(); _v3 = new T.Vector3();
    _v4 = new T.Vector3(); _v5 = new T.Vector3(); _v6 = new T.Vector3();
    _q1 = new T.Quaternion(); _q2 = new T.Quaternion(); _q3 = new T.Quaternion();
  }
  function getPaletteForUnit(team, idx) {
    const list = DRESS_PALETTES[team === 'BRAVO' ? 'BRAVO' : 'ALPHA'];
    return list[Math.max(0, idx) % list.length];
  }
  function normBoneKey(raw) {
    const c = String(raw || '').replace(/^.*\|/, '').replace(/^.*:/, '').replace(/valvebiped[_]?/gi, '')
      .replace(/mixamorig\d*[:_]?/gi, '').replace(/bip0*\d+[_]?/gi, '').replace(/j_bip_/gi, '')
      .replace(/def[-_]?/gi, '').replace(/_?\d+$/g, '').replace(/[^a-z]/gi, '').toLowerCase();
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
  function loadOptionalAnimClip(kind) {
    const p = OPTIONAL_ANIM_PATHS[kind]; if (!p) return Promise.resolve(null);
    if (optionalClipCache[kind] !== undefined) return Promise.resolve(optionalClipCache[kind]);
    if (optionalClipPromises[kind]) return optionalClipPromises[kind];
    if (!window.LW || !window.LW.w3d || !window.LW.w3d.loadGLB) return Promise.resolve(null);
    optionalClipPromises[kind] = window.LW.w3d.loadGLB(p).then(function (g) {
      const c = (g && Array.isArray(g.animations) && g.animations[0]) || null;
      optionalClipCache[kind] = c; delete optionalClipPromises[kind]; return c;
    }).catch(function () { optionalClipCache[kind] = null; delete optionalClipPromises[kind]; return null; });
    return optionalClipPromises[kind];
  }
  function preloadAnims() { loadOptionalAnimClip('idle'); loadOptionalAnimClip('walk'); loadOptionalAnimClip('sprint'); }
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

  // ===== ARENA TEXTURES & WORLD =====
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

  // ===== RIG FINDER & 2-BONE IK =====
  function findRigNodes(clonedRoot, bodyGrp) {
    scratch();
    const cands = [];
    clonedRoot.traverse(function (o) { if (o !== clonedRoot && (o.isBone || (o.type === 'Object3D' && o.name) || (o.type === 'Group' && o.name))) cands.push(o); });
    function cl(s) { return String(s || '').toLowerCase().replace(/mixamorig\d*[:_]?/g, '').replace(/bip0\d[_ ]?/g, '').replace(/def[-_]/g, '').replace(/j_bip_/g, ''); }
    function isS(n, sd) { return sd === 'R' ? /(right|_r\b|\.r\b|\br_|^r(?=[a-z]*(arm|hand|leg|thigh|calf|shin|knee|foot|wrist|elbow|clav|shoulder))|r_upper|r_lower|r_fore)/.test(n) : /(left|_l\b|\.l\b|\bl_|^l(?=[a-z]*(arm|hand|leg|thigh|calf|shin|knee|foot|wrist|elbow|clav|shoulder))|l_upper|l_lower|l_fore)/.test(n); }
    function pk(fn) { let b = null; for (let i = 0; i < cands.length; i++) { const o = cands[i]; if (fn(cl(o.name))) { if (o.isBone) return o; if (!b) b = o; } } return b; }
    const rig = {
      rUpperArm: pk(function (n) { return isS(n, 'R') && /(upper.?arm|upperarm|up.?arm|^arm\b|\barm[_.]?r$|r_arm|bicep|humerus)/.test(n) && !/(fore|lower|hand|wrist|twist)/.test(n); }),
      rForeArm:  pk(function (n) { return isS(n, 'R') && /(fore.?arm|lower.?arm|elbow)/.test(n) && !/(hand|wrist|twist)/.test(n); }),
      rHand:     pk(function (n) { return isS(n, 'R') && /(hand|wrist)/.test(n) && !/(finger|thumb|index|middle|ring|pinky|palm|end)/.test(n); }),
      lUpperArm: pk(function (n) { return isS(n, 'L') && /(upper.?arm|upperarm|up.?arm|^arm\b|\barm[_.]?l$|l_arm|bicep|humerus)/.test(n) && !/(fore|lower|hand|wrist|twist)/.test(n); }),
      lForeArm:  pk(function (n) { return isS(n, 'L') && /(fore.?arm|lower.?arm|elbow)/.test(n) && !/(hand|wrist|twist)/.test(n); }),
      lHand:     pk(function (n) { return isS(n, 'L') && /(hand|wrist)/.test(n) && !/(finger|thumb|index|middle|ring|pinky|palm|end)/.test(n); }),
      rThigh:    pk(function (n) { return isS(n, 'R') && /(up.?leg|upper.?leg|thigh|hip)/.test(n) && !/(calf|shin|lower|knee|foot|twist)/.test(n); }),
      rCalf:     pk(function (n) { return isS(n, 'R') && /(lower.?leg|calf|shin|knee|\bleg\b)/.test(n) && !/(up|upper|thigh|foot|toe|twist)/.test(n); }),
      rFoot:     pk(function (n) { return isS(n, 'R') && /(foot|ankle)/.test(n) && !/(toe|end)/.test(n); }),
      lThigh:    pk(function (n) { return isS(n, 'L') && /(up.?leg|upper.?leg|thigh|hip)/.test(n) && !/(calf|shin|lower|knee|foot|twist)/.test(n); }),
      lCalf:     pk(function (n) { return isS(n, 'L') && /(lower.?leg|calf|shin|knee|\bleg\b)/.test(n) && !/(up|upper|thigh|foot|toe|twist)/.test(n); }),
      lFoot:     pk(function (n) { return isS(n, 'L') && /(foot|ankle)/.test(n) && !/(toe|end)/.test(n); }),
      spine:     pk(function (n) { return /(spine[12]?|chest|upper.?body|torso)/.test(n) && !/(neck|head|end)/.test(n); }),
      head:      pk(function (n) { return /\bhead\b/.test(n) && !/(end|top)/.test(n); }),
      restQuats: {}
    };
    function child(nd) { if (!nd || !nd.children) return null; for (let i = 0; i < nd.children.length; i++) if (nd.children[i].isBone) return nd.children[i]; return nd.children[0] || null; }
    if (rig.rUpperArm && !rig.rForeArm) rig.rForeArm = child(rig.rUpperArm);
    if (rig.rForeArm && !rig.rHand) rig.rHand = child(rig.rForeArm);
    if (rig.lUpperArm && !rig.lForeArm) rig.lForeArm = child(rig.lUpperArm);
    if (rig.lForeArm && !rig.lHand) rig.lHand = child(rig.lForeArm);
    if (rig.rThigh && !rig.rCalf) rig.rCalf = child(rig.rThigh);
    if (rig.rCalf && !rig.rFoot) rig.rFoot = child(rig.rCalf);
    if (rig.lThigh && !rig.lCalf) rig.lCalf = child(rig.lThigh);
    if (rig.lCalf && !rig.lFoot) rig.lFoot = child(rig.lCalf);
    bodyGrp.updateMatrixWorld(true);
    if (rig.rUpperArm && rig.lUpperArm) {
      rig.rUpperArm.getWorldPosition(_v1); rig.lUpperArm.getWorldPosition(_v2);
      bodyGrp.worldToLocal(_v1); bodyGrp.worldToLocal(_v2);
      if (_v1.x < _v2.x) { let t = rig.rUpperArm; rig.rUpperArm = rig.lUpperArm; rig.lUpperArm = t; t = rig.rForeArm; rig.rForeArm = rig.lForeArm; rig.lForeArm = t; t = rig.rHand; rig.rHand = rig.lHand; rig.lHand = t; }
    }
    if (rig.rThigh && rig.lThigh) {
      rig.rThigh.getWorldPosition(_v1); rig.lThigh.getWorldPosition(_v2);
      bodyGrp.worldToLocal(_v1); bodyGrp.worldToLocal(_v2);
      if (_v1.x < _v2.x) { let t = rig.rThigh; rig.rThigh = rig.lThigh; rig.lThigh = t; t = rig.rCalf; rig.rCalf = rig.lCalf; rig.lCalf = t; t = rig.rFoot; rig.rFoot = rig.lFoot; rig.lFoot = t; }
    }
    ['rUpperArm', 'rForeArm', 'rHand', 'lUpperArm', 'lForeArm', 'lHand', 'rThigh', 'rCalf', 'lThigh', 'lCalf', 'spine', 'head'].forEach(function (k) { if (rig[k]) rig.restQuats[k] = rig[k].quaternion.clone(); });
    rig.hasArms = !!(rig.rUpperArm && rig.rForeArm); rig.hasLegs = !!(rig.rThigh && rig.rCalf && rig.lThigh && rig.lCalf);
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
  function aimBoneLocal(bone, childBone, rootQ, dx, dy, dz) {
    _v5.set(dx, dy, dz).normalize().applyQuaternion(rootQ);
    aimBoneWorldDir(bone, childBone, _v5);
  }
  function solveTwoBoneArmIK(upperBone, foreBone, handBone, targetWorldPos, rootQ, poleLocal) {
    if (!upperBone || !foreBone || !handBone || !upperBone.parent) return;
    scratch();
    upperBone.parent.updateWorldMatrix(true, false); upperBone.updateWorldMatrix(true, false);
    foreBone.updateWorldMatrix(true, false); handBone.updateWorldMatrix(true, false);
    upperBone.getWorldPosition(_v1); foreBone.getWorldPosition(_v2); handBone.getWorldPosition(_v3);
    const l1 = Math.max(0.05, _v1.distanceTo(_v2)), l2 = Math.max(0.05, _v2.distanceTo(_v3));
    _v4.subVectors(targetWorldPos, _v1);
    const rawD = _v4.length(); if (rawD < 1e-4) return;
    const d = Math.max(0.08, Math.min((l1 + l2) * 0.985, rawD));
    _v4.divideScalar(rawD); // dir to target
    const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const px = poleLocal ? poleLocal[0] : -0.42, py = poleLocal ? poleLocal[1] : -0.88, pz = poleLocal ? poleLocal[2] : 0.22;
    _v6.set(px, py, pz).applyQuaternion(rootQ);
    _v6.addScaledVector(_v4, -_v6.dot(_v4));
    if (_v6.lengthSq() < 1e-5) _v6.set(0, -1, 0).applyQuaternion(rootQ);
    _v6.normalize();
    const elbowX = _v1.x + _v4.x * (l1 * cosA) + _v6.x * (l1 * sinA);
    const elbowY = _v1.y + _v4.y * (l1 * cosA) + _v6.y * (l1 * sinA);
    const elbowZ = _v1.z + _v4.z * (l1 * cosA) + _v6.z * (l1 * sinA);
    _v5.set(elbowX - _v1.x, elbowY - _v1.y, elbowZ - _v1.z);
    aimBoneWorldDir(upperBone, foreBone, _v5);
    foreBone.getWorldPosition(_v2);
    _v5.subVectors(targetWorldPos, _v2);
    aimBoneWorldDir(foreBone, handBone, _v5);
  }
  function applyAimPitchToUpperBody(rig, soldierRoot, bodyGrp, aimPitch) {
    if (!rig || !rig.spine || !rig.spine.parent) return;
    scratch(); const c = Math.max(-0.56, Math.min(0.56, aimPitch || 0)); if (Math.abs(c) < 0.012) return;
    try {
      soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
      _v1.set(1, 0, 0).applyQuaternion(_q1).normalize();
      _q2.setFromAxisAngle(_v1, c * 0.55); rig.spine.getWorldQuaternion(_q3); _q3.premultiply(_q2);
      rig.spine.parent.getWorldQuaternion(_q1).invert(); rig.spine.quaternion.copy(_q1).multiply(_q3); rig.spine.updateWorldMatrix(true, true);
      if (rig.head && rig.head.parent) {
        _q2.setFromAxisAngle(_v1, c * 0.35); rig.head.getWorldQuaternion(_q3); _q3.premultiply(_q2);
        rig.head.parent.getWorldQuaternion(_q1).invert(); rig.head.quaternion.copy(_q1).multiply(_q3); rig.head.updateWorldMatrix(true, true);
      }
    } catch (e) {}
  }

  // ===== GUN SNAP + LEFT-HAND IK LOCK =====
  function syncUnitGunAndLeftHand(modelObj, mode, weaponId, aimPitch, walkPhase) {
    if (!modelObj || !modelObj.rig || !modelObj.gunMount || !modelObj.bodyGrp) return;
    const rig = modelObj.rig, bodyGrp = modelObj.bodyGrp, gm = modelObj.gunMount;
    if (!rig.rHand || !gm.visible) return;
    scratch();
    const prof = getWeaponRigProfile(weaponId || modelObj.weaponId || 'spark9');
    const isPistol = prof.cls === 'pistol';
    bodyGrp.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone();

    // 1. गन को सीधे दाएँ हाथ की हथेली (rHand + palm offset) पर स्नैप करें
    rig.rHand.getWorldPosition(_v1);
    if (rig.rForeArm) {
      rig.rForeArm.getWorldPosition(_v2); _v3.subVectors(_v1, _v2);
      if (_v3.lengthSq() > 1e-6) _v1.addScaledVector(_v3.normalize(), 0.055);
    }
    bodyGrp.worldToLocal(_v1);
    gm.position.copy(_v1);
    gm.rotation.order = 'YXZ';
    const rot = mode === 'sprint' ? prof.sprintRot : (mode === 'idle' ? prof.idleRot : prof.aimRot);
    const pitchAdd = (mode === 'aim') ? (aimPitch || 0) : (mode === 'sprint' && isPistol ? Math.sin(walkPhase || 0) * 0.05 : 0);
    gm.rotation.set(rot[0] + pitchAdd, rot[1], rot[2]);
    if (modelObj.weaponRig && modelObj.weaponRig.group) {
      modelObj.weaponRig.group.position.set(prof.gripShift[0], prof.gripShift[1], prof.gripShift[2]);
    }
    bodyGrp.updateMatrixWorld(true);

    // 2. बायाँ हाथ: Pistol Idle/Sprint में मुक्त, बाकी सब में 2-Bone IK से ठीक ग्रिप/हैंडगार्ड पर लॉक!
    if (rig.lUpperArm && rig.lForeArm && rig.lHand) {
      if (isPistol && mode === 'aim') {
        _v4.set(prof.foregrip[0] - 0.015, prof.foregrip[1], prof.foregrip[2]);
        gm.localToWorld(_v4);
        solveTwoBoneArmIK(rig.lUpperArm, rig.lForeArm, rig.lHand, _v4, rootQ, [-0.55, -0.78, 0.25]);
      } else if (!isPistol) {
        _v4.set(prof.foregrip[0], prof.foregrip[1], prof.foregrip[2]);
        gm.localToWorld(_v4);
        solveTwoBoneArmIK(rig.lUpperArm, rig.lForeArm, rig.lHand, _v4, rootQ, [-0.46, -0.88, 0.16]);
      }
    }
    bodyGrp.updateMatrixWorld(true);
  }
  function nudgeLeftHandTowardPistol(rig) {
    if (!rig || !rig.lUpperArm || !rig.lForeArm || !rig.lHand || !rig.rHand) return;
    scratch(); rig.rHand.getWorldPosition(_v4); _v4.y -= 0.045;
    _q1.identity();
    solveTwoBoneArmIK(rig.lUpperArm, rig.lForeArm, rig.lHand, _v4, _q1, [-0.55, -0.78, 0.25]);
  }
  function resetRest(rig) {
    Object.keys(rig.restQuats).forEach(function (k) { if (rig[k]) rig[k].quaternion.copy(rig.restQuats[k]); });
  }
  function poseLegs(rig, rootQ, walkPhase, moving, crouching, sprint) {
    if (!rig.hasLegs) return;
    const sw = moving ? Math.sin(walkPhase || 0) : 0, amp = sprint ? 0.68 : 0.44;
    if (crouching) {
      aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.08, -0.56, -0.82); if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0, -0.82, 0.56);
      aimBoneLocal(rig.rThigh, rig.rCalf, rootQ, 0.08, -0.76, -0.64); if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0, -0.55, 0.84);
    } else if (moving) {
      aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.06, -0.88, -amp * sw); if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0, -0.92, Math.max(0.05, -sw) * (sprint ? 0.82 : 0.60));
      aimBoneLocal(rig.rThigh, rig.rCalf, rootQ, 0.06, -0.88, amp * sw); if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0, -0.92, Math.max(0.05, sw) * (sprint ? 0.82 : 0.60));
    } else {
      aimBoneLocal(rig.lThigh, rig.lCalf, rootQ, -0.08, -0.98, -0.06); if (rig.lFoot) aimBoneLocal(rig.lCalf, rig.lFoot, rootQ, 0, -0.98, 0.10);
      aimBoneLocal(rig.rThigh, rig.rCalf, rootQ, 0.08, -0.98, 0.06); if (rig.rFoot) aimBoneLocal(rig.rCalf, rig.rFoot, rootQ, 0, -0.98, 0.10);
    }
  }

  // ===== 4 REFERENCE POSES (IMAGES 1, 2, 3, 4) =====
  function applyLowReadyArmsToRig(rig, soldierRoot, bodyGrp, breathTime, isPistol) {
    if (!rig) return; scratch(); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone(), br = Math.sin((breathTime || 0) * 0.0028) * 0.015;
    if (isPistol) {
      // Image 2: Pistol / Revolver शांत — दायाँ हाथ जांघ के बगल सीधा नीचे, बायाँ हाथ साइड में रिलैक्स
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.14, -0.96 + br, -0.16);
      if (rig.rForeArm && rig.rHand) aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, 0.04, -0.92, -0.34);
      if (rig.lUpperArm && rig.lForeArm) aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.16, -0.97 + br, -0.06);
      if (rig.lForeArm && rig.lHand) aimBoneLocal(rig.lForeArm, rig.lHand, rootQ, 0.04, -0.94, -0.22);
    } else {
      // Image 4: Rifle / SMG / Shotgun शांत — कमर के आगे तिरछा Low-Ready
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.16, -0.82 + br, -0.52);
      if (rig.rForeArm && rig.rHand) aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, -0.28, -0.20, -0.94);
    }
    soldierRoot.updateMatrixWorld(true);
  }
  function applyLowReadyPose(rig, soldierRoot, bodyGrp, crouching, breathTime, isPistol, modelObj) {
    if (!rig) return; scratch(); resetRest(rig); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone();
    applyLowReadyArmsToRig(rig, soldierRoot, bodyGrp, breathTime, isPistol);
    poseLegs(rig, rootQ, 0, false, crouching, false);
    soldierRoot.updateMatrixWorld(true);
    if (modelObj) syncUnitGunAndLeftHand(modelObj, 'idle', modelObj.weaponId, 0, 0);
  }
  function applySprintPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, isPistol, modelObj) {
    if (!rig) return; scratch(); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone(), sw = moving ? Math.sin(walkPhase || 0) : 0;
    if (isPistol) {
      // Image 1: Pistol Sprint — दायाँ हाथ ऊपर छाती/कंधे के पास, बायाँ मुक्त झूले
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.18, -0.56, -0.80);
      if (rig.rForeArm && rig.rHand) aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, -0.14, 0.72, -0.66);
      if (rig.lUpperArm && rig.lForeArm) aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, -0.24, -0.76, -0.20 - sw * 0.65);
      if (rig.lForeArm && rig.lHand) aimBoneLocal(rig.lForeArm, rig.lHand, rootQ, 0.18, -0.08 + Math.max(0, sw) * 0.35, -0.82);
    } else {
      // Image 3: Rifle Sprint — दोनों हाथ छाती पर गन को दबाकर पकड़ें
      if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.20, -0.66, -0.72);
      if (rig.rForeArm && rig.rHand) aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, -0.34, 0.24, -0.90);
    }
    if (modelObj && modelObj.useProceduralPose !== false && !modelObj.walkAction) poseLegs(rig, rootQ, walkPhase, moving, crouching, true);
    soldierRoot.updateMatrixWorld(true);
    if (modelObj) syncUnitGunAndLeftHand(modelObj, 'sprint', modelObj.weaponId, 0, walkPhase);
  }
  function applyWorldSpaceCombatPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, recoilKick, breathTime, isPistol, aimPitch, modelObj) {
    if (!rig) return; scratch(); resetRest(rig); soldierRoot.updateMatrixWorld(true); bodyGrp.getWorldQuaternion(_q1);
    const rootQ = _q1.clone(), br = Math.sin((breathTime || 0) * 0.003) * 0.018, rc = recoilKick || 0;
    if (rig.rUpperArm && rig.rForeArm) aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, isPistol ? 0.14 : 0.18, -0.44 + br + rc * 0.22, -0.88);
    if (rig.rForeArm && rig.rHand) aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, isPistol ? -0.16 : -0.22, 0.08 + rc * 0.30, -0.96);
    poseLegs(rig, rootQ, walkPhase, moving, crouching, false);
    if (aimPitch) applyAimPitchToUpperBody(rig, soldierRoot, bodyGrp, aimPitch);
    soldierRoot.updateMatrixWorld(true);
    if (modelObj) syncUnitGunAndLeftHand(modelObj, 'aim', modelObj.weaponId, aimPitch, walkPhase);
    else if (isPistol) nudgeLeftHandTowardPistol(rig);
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

  // ===== CLIPS & EMOTE =====
  function isRealMotionClip(c) {
    if (!c || c.duration < 0.25 || !c.tracks || c.tracks.length < 2) return false;
    if (/t[-_ ]?pose|bind|rest|a[-_ ]?pose/.test(String(c.name || '').toLowerCase())) return false;
    for (let i = 0; i < c.tracks.length; i++) {
      const tr = c.tracks[i], v = tr && tr.values, st = tr.getValueSize ? tr.getValueSize() : 4;
      if (!v || v.length < st * 2) continue;
      for (let j = st; j < v.length; j += st) for (let k = 0; k < st; k++) if (Math.abs(v[j + k] - v[k]) > 0.008) return true;
    }
    return false;
  }
  function clipHasLegSwing(c) {
    if (!c || !c.tracks) return false;
    for (let i = 0; i < c.tracks.length; i++) {
      const tr = c.tracks[i]; if (!/(thigh|upleg|leg|calf|shin|knee)/.test(String(tr.name || '').toLowerCase())) continue;
      const v = tr.values, st = tr.getValueSize ? tr.getValueSize() : 4;
      for (let j = st; j < v.length; j += st) for (let k = 0; k < st; k++) if (Math.abs(v[j + k] - v[k]) > 0.16) return true;
    }
    return false;
  }
  function pickIdleAndWalkClips(anims) {
    if (!Array.isArray(anims) || !anims.length) return { idle: null, walk: null };
    const v = anims.filter(isRealMotionClip); if (!v.length) return { idle: null, walk: null };
    let walk = v.find(function (c) { return /walk|run|jog|sprint|move|strafe/i.test(c.name || ''); }) || null;
    let idle = v.find(function (c) { return c !== walk && /idle|aim|stand|breath|rifle|ready|combat/i.test(c.name || ''); }) || null;
    if (!walk && idle && clipHasLegSwing(idle)) { walk = idle; idle = null; }
    else if (!idle && !walk) { if (clipHasLegSwing(v[0])) walk = v[0]; else idle = v[0]; }
    return { idle: idle, walk: walk };
  }
  function buildBoneMap(root) {
    const map = {};
    root.traverse(function (n) { if (n.isBone || n.type === 'Bone' || /mixamorig|bip01|valve|arm|leg|spine|hips|head/i.test(n.name || '')) { const k = normBoneKey(n.name); if (k && !map[k]) map[k] = n; } });
    return map;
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
      if (unit.model.rig) applyLowReadyPose(unit.model.rig, unit.model.root, unit.model.bodyGrp, false, performance.now(), !!unit.isPistol, unit.model);
    }
    if (unit.model.gunMount) unit.model.gunMount.visible = false;
    clearTimeout(unit.model._emTimer);
    if (window.LW && window.LW.char3d && window.LW.char3d.loadEmoteClip) {
      window.LW.char3d.loadEmoteClip(emoteId).then(function (raw) {
        if ((isActiveFn && !isActiveFn()) || !unit.model || !unit.model.clonedRoot) return;
        const clip = raw ? retargetClipToRig(raw, buildBoneMap(unit.model.clonedRoot), true) : null;
        if (clip) {
          if (!unit.model.mixer) unit.model.mixer = new T.AnimationMixer(unit.model.clonedRoot);
          const act = unit.model.mixer.clipAction(clip); act.reset(); act.setLoop(T.LoopOnce, 1); act.clampWhenFinished = false; act.fadeIn(0.14).play();
          unit.model.emoteAction = act; const ms = Math.max(1200, Math.round((clip.duration || 2.2) * 1000));
          unit.model.emoteUntil = performance.now() + ms; unit.model.procEmote = null; unit.model._emTimer = setTimeout(done, ms);
        } else { const now = performance.now(); unit.model.procEmote = { kind: kind, startMs: now }; unit.model.emoteUntil = now + 2200; unit.model._emTimer = setTimeout(done, 2200); }
      }).catch(function () { const now = performance.now(); unit.model.procEmote = { kind: kind, startMs: now }; unit.model.emoteUntil = now + 2200; unit.model._emTimer = setTimeout(done, 2200); });
    } else { const now = performance.now(); unit.model.procEmote = { kind: kind, startMs: now }; unit.model.emoteUntil = now + 2200; unit.model._emTimer = setTimeout(done, 2200); }
  }

  // ===== WEAPON ATTACH (SWARM-40 AUTO-FLIP + DOUBLE-FLIP PROOF!) =====
  function attachWeaponRigToUnit(unit, weaponId, isMe, isActiveFn) {
    if (!unit || !window.LW || !window.LW.w3d) return Promise.resolve();
    const wId = String(weaponId || 'spark9').toLowerCase(), prof = getWeaponRigProfile(wId);
    const isPistol = prof.cls === 'pistol';
    unit.isPistol = isPistol; unit.weaponId = wId;
    if (unit.model) unit.model.weaponId = wId;
    const finish = (isMe && window.LW.getGunFinish) ? window.LW.getGunFinish(wId) : 'FACTORY';
    const ticket = (unit._wTicket = (unit._wTicket || 0) + 1);
    return window.LW.w3d.buildWeaponRig(wId, { finish: finish, parts: {}, charm: null, targetLength: prof.len }).then(function (rig) {
      if ((isActiveFn && !isActiveFn()) || !rig || ticket !== unit._wTicket || !unit.model) { if (rig) rig.dispose(); return; }
      // डबल-फ्लिप प्रूफ़ मज़ल चेक: अगर बैरल +Z की तरफ है तो 180° पलटकर हमेशा आगे (-Z) लॉक करें
      rig.group.rotation.set(0, 0, 0); rig.group.updateMatrixWorld(true);
      if (rig.muzzleAnchor || rig.muzzle) {
        const mz = rig.muzzleAnchor || rig.muzzle;
        scratch(); mz.getWorldPosition(_v1); rig.group.worldToLocal(_v1);
        if (_v1.z > 0.03) rig.group.rotation.y = Math.PI;
      } else if (prof.yawFlip) {
        rig.group.rotation.y = prof.yawFlip;
      }
      applyCombatDressTint(rig.group, null);
      if (unit.model.weaponRig) { unit.model.gunMount.remove(unit.model.weaponRig.group); unit.model.weaponRig.dispose(); }
      unit.model.weaponRig = rig; unit.model.gunMount.add(rig.group);
      if (unit.model.muzzleFlash) unit.model.muzzleFlash.position.set(0, prof.gripShift[1] + 0.02, -prof.len * 0.56);
      if (unit.model.rig) applyLowReadyPose(unit.model.rig, unit.model.root, unit.model.bodyGrp, false, performance.now(), isPistol, unit.model);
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
        const rig = findRigNodes(cloned, bodyGrp); mObj.rig = rig; mObj.boneMap = buildBoneMap(cloned);
        const mixer = new T.AnimationMixer(cloned); mObj.mixer = mixer;
        const clips = pickIdleAndWalkClips(gltf.animations);
        if (clips.walk) { mObj.walkAction = mixer.clipAction(stripRootMotionFromClip(clips.walk, true)); mObj.walkAction.setLoop(T.LoopRepeat, Infinity); mObj.walkAction.play(); mObj.walkAction.setEffectiveWeight(0); }
        applyLowReadyPose(rig, root, bodyGrp, false, 0, getWeaponRigProfile(mObj.weaponId).cls === 'pistol', mObj);
        ['idle', 'walk', 'sprint'].forEach(function (k) {
          loadOptionalAnimClip(k).then(function (raw) {
            if (!raw || (isActiveFn && !isActiveFn()) || !mObj.clonedRoot || !mObj.mixer) return;
            const ret = retargetClipToRig(raw, mObj.boneMap, false); if (!ret) return;
            const act = mObj.mixer.clipAction(ret); act.setLoop(T.LoopRepeat, Infinity); act.play();
            if (k === 'idle') { if (mObj.idleAction) mObj.idleAction.stop(); mObj.idleAction = act; act.setEffectiveWeight(mObj.curAnimState === 'idle' ? 1 : 0); mObj.useProceduralPose = false; }
            else if (k === 'walk') { if (mObj.walkAction) mObj.walkAction.stop(); mObj.walkAction = act; act.setEffectiveWeight(mObj.curAnimState === 'walk' ? 1 : 0); }
            else { if (mObj.sprintAction) mObj.sprintAction.stop(); mObj.sprintAction = act; act.setEffectiveWeight(mObj.curAnimState === 'sprint' ? 1 : 0); }
          }).catch(function () {});
        });
      }).catch(function () {});
      if (Array.isArray(loadPromises)) loadPromises.push(p);
    }
    return mObj;
  }

  // ===== SCENE BUILDER =====
  function buildArenaScene(rootEl) {
    const T = window.THREE; scratch();
    const txL = [], scene = new T.Scene(); scene.background = new T.Color(0x9bc4ec); scene.fog = new T.FogExp2(0xc8dff2, 0.0072);
    const w = rootEl.clientWidth || window.innerWidth, h = rootEl.clientHeight || window.innerHeight;
    const camera = new T.PerspectiveCamera(60, w / h, 0.1, 200);
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8)); renderer.setSize(w, h);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;'; rootEl.appendChild(renderer.domElement);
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
    return { scene: scene, camera: camera, renderer: renderer, floorMesh: floor, coverMeshes: cover, createdTextures: txL };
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
    if (Array.isArray(ctx.createdTextures)) ctx.createdTextures.forEach(function (tx) { try { tx.dispose(); } catch (e) {} });
    if (ctx.renderer) { try { ctx.renderer.dispose(); } catch (e) {} }
  }

  window.LW = window.LW || {};
  window.LW.arenaCore = {
    ARENA_W: ARENA_W, ARENA_D: ARENA_D, PLAYER_RADIUS: PLAYER_RADIUS, DEFAULT_CAM: DEFAULT_CAM, CHAT_SLOT_COLORS: CHAT_SLOT_COLORS,
    DEFAULT_RIG_PROFILES: DEFAULT_RIG_PROFILES, getWeaponRigProfile: getWeaponRigProfile,
    getPaletteForUnit: getPaletteForUnit, getSpawnPos: getSpawnPos, resolveCollisions: resolveCollisions,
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