/* arena3d_core.js - Laser Arena AR Clash 3D v3.8 (Root-Motion X/Z Lock, Uniform soldier_alpha Rig + Team Tints, anim_idle/run/sprint Auto-Detect, Clamped Aim Pitch & No T-Pose) */
(function () {
  const ARENA_W = 44; // -22 .. +22
  const ARENA_D = 34; // -17 .. +17
  const PLAYER_RADIUS = 0.62;
  const DEFAULT_CAM = { dist: 2.25, height: 1.62, shoulder: 0.58, pitchBias: 0.04 };

  const CHAT_SLOT_COLORS = ['#38bdf8', '#4ade80', '#fb7185', '#facc15'];

  // सभी खिलाड़ी/बॉट एक ही रिग (soldier_alpha.glb) + अलग कॉम्बैट कलर टिंट से साफ़ पहचान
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

  // वैकल्पिक Mixamo Without-Skin एनिमेशन फाइलें (बाद में models/ में डालते ही ऑटो-डिटेक्ट होंगी)
  const OPTIONAL_ANIM_PATHS = {
    idle: 'models/anim_idle.glb',
    walk: 'models/anim_run.glb',
    sprint: 'models/anim_sprint.glb'
  };
  const optionalClipCache = {};
  const optionalClipPromises = {};

  const BONE_ALIAS_RULES = [
    ['hips', /^(mixamorig)?(hips|pelvis|root|hip|bip01pelvis|bip01)$/i],
    ['spine', /^(mixamorig)?(spine|spine01|torso|bip01spine)$/i],
    ['spine1', /^(mixamorig)?(spine1|spine02|abdomen|bip01spine1)$/i],
    ['spine2', /^(mixamorig)?(spine2|spine03|chest|upperchest|bip01spine2)$/i],
    ['neck', /^(mixamorig)?(neck|neck01|bip01neck)$/i],
    ['head', /^(mixamorig)?(head|headtop|bip01head)$/i],
    ['leftshoulder', /^(mixamorig)?(leftshoulder|lshoulder|lclavicle|claviclel|bip01lclavicle)$/i],
    ['leftarm', /^(mixamorig)?(leftarm|leftupperarm|lupperarm|upperarml|arml|bip01lupperarm)$/i],
    ['leftforearm', /^(mixamorig)?(leftforearm|leftlowerarm|llowerarm|forearml|lowerarml|bip01lforearm)$/i],
    ['lefthand', /^(mixamorig)?(lefthand|lhand|handl|bip01lhand)$/i],
    ['rightshoulder', /^(mixamorig)?(rightshoulder|rshoulder|rclavicle|clavicler|bip01rclavicle)$/i],
    ['rightarm', /^(mixamorig)?(rightarm|rightupperarm|rupperarm|upperarmr|armr|bip01rupperarm)$/i],
    ['rightforearm', /^(mixamorig)?(rightforearm|rightlowerarm|rlowerarm|forearmr|lowerarmr|bip01rforearm)$/i],
    ['righthand', /^(mixamorig)?(righthand|rhand|handr|bip01rhand)$/i],
    ['leftupleg', /^(mixamorig)?(leftupleg|leftthigh|lthigh|thighl|uplegl|bip01lthigh)$/i],
    ['leftleg', /^(mixamorig)?(leftleg|leftcalf|leftshin|lcalf|calfl|legl|bip01lcalf)$/i],
    ['leftfoot', /^(mixamorig)?(leftfoot|lfoot|footl|bip01lfoot)$/i],
    ['rightupleg', /^(mixamorig)?(rightupleg|rightthigh|rthigh|thighr|uplegr|bip01rthigh)$/i],
    ['rightleg', /^(mixamorig)?(rightleg|rightcalf|rightshin|rcalf|calfr|legr|bip01rcalf)$/i],
    ['rightfoot', /^(mixamorig)?(rightfoot|rfoot|footr|bip01rfoot)$/i]
  ];

  // टैक्टिकल कवर: शिपिंग कंटेनर व सप्लाई क्रेट
  const OBSTACLES = [
    { x: 0, z: 0, w: 5.8, d: 1.4, h: 1.8, kind: 'container_slate', code: 'LA-00' },
    { x: -8.6, z: -1.4, w: 3.6, d: 2.6, h: 2.45, kind: 'container_rust', code: 'B-07' },
    { x: 8.6, z: 1.4, w: 3.6, d: 2.6, h: 2.45, kind: 'container_blue', code: 'A-01' },
    { x: -4.4, z: 8.0, w: 4.2, d: 1.1, h: 1.2, kind: 'crate', code: '' },
    { x: 4.4, z: -8.0, w: 4.2, d: 1.1, h: 1.2, kind: 'crate', code: '' },
    { x: -14.2, z: 6.8, w: 2.5, d: 2.5, h: 2.9, kind: 'container_slate', code: 'A-09' },
    { x: 14.2, z: -6.8, w: 2.5, d: 2.5, h: 2.9, kind: 'container_rust', code: 'B-12' }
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

  function normBoneKey(raw) {
    const cleaned = String(raw || '')
      .replace(/^.*\|/, '')
      .replace(/^.*:/, '')
      .replace(/^mixamorig[:_]?/i, '')
      .replace(/[^a-z0-9]/gi, '')
      .toLowerCase();
    for (let i = 0; i < BONE_ALIAS_RULES.length; i++) {
      if (BONE_ALIAS_RULES[i][1].test(cleaned)) return BONE_ALIAS_RULES[i][0];
    }
    return cleaned;
  }

  // किसी भी क्लिप से Hips/Pelvis/Root का X/Z (root motion) हटाकर इन-प्लेस लॉक करें — गोला कभी पीछे नहीं छूटेगा!
  function stripRootMotionFromClip(clip, allowYBounce) {
    const THREE = window.THREE;
    if (!clip || !THREE || !Array.isArray(clip.tracks)) return clip;
    const tracks = [];
    for (let i = 0; i < clip.tracks.length; i++) {
      const tr = clip.tracks[i];
      const dot = tr.name.lastIndexOf('.');
      const boneName = dot > 0 ? tr.name.substring(0, dot) : tr.name;
      const prop = dot > 0 ? tr.name.substring(dot + 1) : '';
      const bk = normBoneKey(boneName);

      if (prop === 'position' && (bk === 'hips' || /hips|pelvis|root|bip01$/i.test(boneName))) {
        const vals = tr.values;
        if (vals && vals.length >= 3) {
          const baseX = vals[0];
          const baseY = vals[1];
          const baseZ = vals[2];
          const out = new Float32Array(vals.length);
          const maxDy = allowYBounce ? 0.08 : 0;
          for (let j = 0; j < vals.length; j += 3) {
            out[j] = baseX;
            out[j + 1] = allowYBounce ? (baseY + Math.max(-maxDy, Math.min(maxDy, vals[j + 1] - baseY))) : baseY;
            out[j + 2] = baseZ;
          }
          tracks.push(new THREE.VectorKeyframeTrack(tr.name, tr.times.slice(), out));
        }
      } else {
        tracks.push(tr.clone());
      }
    }
    return new THREE.AnimationClip(clip.name || 'locked_clip', clip.duration, tracks);
  }

  function loadOptionalAnimClip(kind) {
    const path = OPTIONAL_ANIM_PATHS[kind];
    if (!path) return Promise.resolve(null);
    if (optionalClipCache[kind] !== undefined) return Promise.resolve(optionalClipCache[kind]);
    if (optionalClipPromises[kind]) return optionalClipPromises[kind];

    if (!window.LW || !window.LW.w3d || typeof window.LW.w3d.loadGLB !== 'function') {
      return Promise.resolve(null);
    }

    optionalClipPromises[kind] = window.LW.w3d.loadGLB(path).then(function (gltf) {
      const clip = (gltf && Array.isArray(gltf.animations) && gltf.animations.length > 0) ? gltf.animations[0] : null;
      optionalClipCache[kind] = clip || null;
      delete optionalClipPromises[kind];
      return clip || null;
    }).catch(function () {
      optionalClipCache[kind] = null;
      delete optionalClipPromises[kind];
      return null;
    });

    return optionalClipPromises[kind];
  }

  function preloadAnims() {
    loadOptionalAnimClip('idle');
    loadOptionalAnimClip('walk');
    loadOptionalAnimClip('sprint');
  }

  function retargetClipToRig(rawClip, boneMap, lockAllPos) {
    const THREE = window.THREE;
    if (!rawClip || !THREE || !boneMap) return null;
    const tracks = [];
    let matchedRot = 0;

    for (let i = 0; i < rawClip.tracks.length; i++) {
      const tr = rawClip.tracks[i];
      const dot = tr.name.lastIndexOf('.');
      if (dot <= 0) continue;
      const srcBone = tr.name.substring(0, dot);
      const prop = tr.name.substring(dot + 1);
      const bk = normBoneKey(srcBone);
      const target = boneMap[bk];
      if (!target) continue;

      if (prop === 'quaternion') {
        const cl = tr.clone();
        cl.name = target.name + '.quaternion';
        tracks.push(cl);
        matchedRot++;
      } else if (prop === 'position' && bk === 'hips' && !lockAllPos) {
        // X/Z हमेशा लॉक (In Place) ताकि पैर नीले गोले से बाहर कभी न जाएँ
        const vals = tr.values;
        if (vals && vals.length >= 3) {
          const baseX = target.position.x;
          const baseY = target.position.y;
          const baseZ = target.position.z;
          const srcY0 = vals[1];
          const span = Math.max(0.01, Math.abs(srcY0));
          const maxDy = Math.max(0.03, Math.abs(baseY) * 0.08);
          const out = new Float32Array(vals.length);
          for (let j = 0; j < vals.length; j += 3) {
            const dy = (vals[j + 1] - srcY0) * (Math.abs(baseY) / span);
            out[j] = baseX;
            out[j + 1] = baseY + Math.max(-maxDy, Math.min(maxDy, dy));
            out[j + 2] = baseZ;
          }
          tracks.push(new THREE.VectorKeyframeTrack(target.name + '.position', tr.times.slice(), out));
        }
      }
    }

    if (matchedRot < 3 || !tracks.length) return null;
    return new THREE.AnimationClip(rawClip.name || 'retargeted', rawClip.duration, tracks);
  }

  function createConcreteFloorTexture(texList) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c7785';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 3200; i++) {
      const x = (i * 97 + (i % 7) * 19) % 512;
      const y = (i * 151 + (i % 5) * 23) % 512;
      const s = 1 + (i % 4);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.065)' : (i % 3 === 1 ? 'rgba(30,41,59,0.085)' : 'rgba(148,163,184,0.05)');
      ctx.fillRect(x, y, s, s);
    }

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 512; i += 128) ctx.strokeRect(i + 4, 4, 120, 120);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(64, 148); ctx.lineTo(92, 166); ctx.lineTo(106, 188); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(312, 340); ctx.lineTo(352, 355); ctx.lineTo(380, 388); ctx.stroke();

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.repeat.set(9, 7);
    if (texList) texList.push(tex);
    return tex;
  }

  function createContainerTexture(baseHex, darkHex, accentHex, codeTxt, texList) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 22) {
      ctx.fillStyle = darkHex;
      ctx.fillRect(x, 14, 9, 228);
      ctx.fillStyle = 'rgba(255,255,255,0.11)';
      ctx.fillRect(x + 9, 14, 4, 228);
    }

    const grime = ctx.createLinearGradient(0, 0, 0, 256);
    grime.addColorStop(0, 'rgba(0,0,0,0.22)');
    grime.addColorStop(0.18, 'rgba(0,0,0,0)');
    grime.addColorStop(0.78, 'rgba(0,0,0,0)');
    grime.addColorStop(1, 'rgba(15,23,42,0.42)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, 256, 16);
    ctx.fillRect(0, 240, 256, 16);
    ctx.fillRect(0, 0, 14, 256);
    ctx.fillRect(242, 0, 14, 256);

    ctx.fillStyle = accentHex;
    ctx.fillRect(18, 22, 68, 9);
    ctx.fillRect(18, 224, 220, 6);
    if (codeTxt) {
      ctx.fillStyle = 'rgba(255,255,255,0.86)';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(codeTxt, 26, 62);
    }

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    if (texList) texList.push(tex);
    return tex;
  }

  function createCrateTexture(texList) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b6d49';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(40,25,10,0.07)';
      ctx.fillRect(0, y, 256, 3);
    }

    ctx.strokeStyle = '#4e3922';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 242);

    ctx.lineWidth = 5;
    for (let y = 58; y < 220; y += 46) {
      ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(242, y); ctx.stroke();
    }
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(16, 240); ctx.lineTo(240, 16); ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.fillRect(16, 16, 18, 18); ctx.fillRect(222, 16, 18, 18);
    ctx.fillRect(16, 222, 18, 18); ctx.fillRect(222, 222, 18, 18);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(22, 22, 6, 6); ctx.fillRect(228, 22, 6, 6);
    ctx.fillRect(22, 228, 6, 6); ctx.fillRect(228, 228, 6, 6);

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    if (texList) texList.push(tex);
    return tex;
  }

  function createCurbTexture(texList) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#eab308';
    for (let x = 0; x < 256; x += 64) {
      ctx.fillRect(x, 0, 32, 14);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 32, 0, 32, 14);
      ctx.fillStyle = '#eab308';
    }
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 48, 256, 16);

    const tex = new window.THREE.CanvasTexture(c);
    tex.encoding = window.THREE.sRGBEncoding;
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.repeat.set(10, 1);
    if (texList) texList.push(tex);
    return tex;
  }

  function createSkyDome() {
    const THREE = window.THREE;
    const geo = new THREE.SphereGeometry(145, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x1d4ed8) },
        uMid: { value: new THREE.Color(0x60a5fa) },
        uHoriz: { value: new THREE.Color(0xffe5c2) },
        uSunDir: { value: new THREE.Vector3(0.48, 0.36, -0.80).normalize() }
      },
      vertexShader:
        'varying vec3 vWorldDir;\n' +
        'void main() { vWorldDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'varying vec3 vWorldDir;\n' +
        'uniform vec3 uTop;\nuniform vec3 uMid;\nuniform vec3 uHoriz;\nuniform vec3 uSunDir;\n' +
        'void main() {\n' +
        '  float h = clamp(vWorldDir.y, 0.0, 1.0);\n' +
        '  vec3 col = mix(uHoriz, uMid, smoothstep(0.0, 0.28, h));\n' +
        '  col = mix(col, uTop, smoothstep(0.28, 0.92, h));\n' +
        '  float sunAmt = max(0.0, dot(normalize(vWorldDir), uSunDir));\n' +
        '  col += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 24.0) * 0.45;\n' +
        '  col += vec3(1.0, 0.98, 0.90) * pow(sunAmt, 220.0) * 0.85;\n' +
        '  gl_FragColor = vec4(col, 1.0);\n' +
        '}'
    });
    return new THREE.Mesh(geo, mat);
  }

  function createNameSprite(name, colorHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 68;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 68);
    ctx.fillStyle = 'rgba(8,14,26,0.84)';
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
            cm.emissive.copy(tintColor).multiplyScalar(0.08);
            cm.emissiveIntensity = 0.22;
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

  // v3.8: सुरक्षित क्लैम्प्ड (+X right-hand rule: +pitch = ऊपर -Z->+Y, -pitch = नीचे -Z->-Y)
  function applyAimPitchToUpperBody(rig, soldierRoot, bodyGrp, aimPitch) {
    if (!rig || !rig.spine || !rig.spine.parent) return;
    ensureMathScratch();
    const clamped = Math.max(-0.56, Math.min(0.56, aimPitch || 0));
    if (Math.abs(clamped) < 0.012) return;

    try {
      soldierRoot.updateMatrixWorld(true);
      bodyGrp.getWorldQuaternion(_tmpQ1);
      _tmpV1.set(1, 0, 0).applyQuaternion(_tmpQ1).normalize();
      _tmpQ2.setFromAxisAngle(_tmpV1, clamped * 0.55);

      rig.spine.getWorldQuaternion(_tmpQ3);
      _tmpQ3.premultiply(_tmpQ2);

      rig.spine.parent.getWorldQuaternion(_tmpQ1).invert();
      rig.spine.quaternion.copy(_tmpQ1).multiply(_tmpQ3);
      rig.spine.updateWorldMatrix(true, true);

      if (rig.head && rig.head.parent) {
        _tmpQ2.setFromAxisAngle(_tmpV1, clamped * 0.35);
        rig.head.getWorldQuaternion(_tmpQ3);
        _tmpQ3.premultiply(_tmpQ2);
        rig.head.parent.getWorldQuaternion(_tmpQ1).invert();
        rig.head.quaternion.copy(_tmpQ1).multiply(_tmpQ3);
        rig.head.updateWorldMatrix(true, true);
      }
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
      _tmpQ2.slerp(targetQ, 0.56);
      rig.lForeArm.parent.getWorldQuaternion(_tmpQ3).invert();
      rig.lForeArm.quaternion.copy(_tmpQ3).multiply(_tmpQ2);
      rig.lForeArm.updateWorldMatrix(true, true);
    } catch (e) {}
  }

  // सामान्य कॉम्बैट गन पकड़ने का पोज़ — कभी चौड़े हाथ (T-Pose) नहीं दिखेंगे!
  function applyWorldSpaceCombatPose(rig, soldierRoot, bodyGrp, walkPhase, moving, crouching, recoilKick, breathTime, isPistol, aimPitch) {
    if (!rig) return;
    ensureMathScratch();

    Object.keys(rig.restQuats).forEach(function (k) {
      if (rig[k]) rig[k].quaternion.copy(rig.restQuats[k]);
    });
    soldierRoot.updateMatrixWorld(true);
    bodyGrp.getWorldQuaternion(_tmpQ1);
    const rootQ = _tmpQ1.clone();

    const breath = Math.sin(breathTime * 0.003) * 0.022;
    const stride = moving ? Math.sin(walkPhase) : 0;
    const recoil = recoilKick || 0;

    if (rig.rUpperArm && rig.rForeArm) {
      aimBoneLocal(rig.rUpperArm, rig.rForeArm, rootQ, 0.22, -0.58 + breath + recoil * 0.35, -0.78);
    }
    if (rig.rForeArm && rig.rHand) {
      aimBoneLocal(rig.rForeArm, rig.rHand, rootQ, isPistol ? -0.18 : -0.22, 0.14 + recoil * 0.45, -0.96);
    }
    if (rig.lUpperArm && rig.lForeArm) {
      aimBoneLocal(rig.lUpperArm, rig.lForeArm, rootQ, isPistol ? 0.50 : 0.46, -0.58 + breath + recoil * 0.22, isPistol ? -0.62 : -0.68);
    }
    if (rig.lForeArm && rig.lHand) {
      aimBoneLocal(rig.lForeArm, rig.lHand, rootQ, isPistol ? 0.68 : 0.58, 0.16 + recoil * 0.38, isPistol ? -0.70 : -0.78);
    }

    if (rig.hasLegs) {
      const lSw = moving ? stride : 0.10;
      const rSw = moving ? -stride : -0.08;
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

    if (!walk && idle && clipHasLegSwing(idle)) { walk = idle; idle = null; }
    else if (!idle && !walk && valid[0]) {
      if (clipHasLegSwing(valid[0])) walk = valid[0];
      else idle = valid[0];
    }
    return { idle: idle, walk: walk };
  }

  function buildBoneMap(root) {
    const map = {};
    root.traverse(function (n) {
      if (n.isBone || n.type === 'Bone' || /mixamorig|bip01|arm|leg|spine|hips|head/i.test(n.name || '')) {
        const k = normBoneKey(n.name);
        if (k && !map[k]) map[k] = n;
      }
    });
    return map;
  }

  function playUnitEmote(unit, emoteId, isActiveFn) {
    if (!unit || !unit.model || !unit.model.clonedRoot || !window.THREE) return;
    if (!window.LW || !window.LW.char3d || typeof window.LW.char3d.loadEmoteClip !== 'function') return;
    const THREE = window.THREE;

    window.LW.char3d.loadEmoteClip(emoteId).then(function (rawClip) {
      if (!rawClip || (isActiveFn && !isActiveFn()) || !unit.model || !unit.model.clonedRoot) return;
      if (!unit.model.mixer) unit.model.mixer = new THREE.AnimationMixer(unit.model.clonedRoot);

      const boneMap = buildBoneMap(unit.model.clonedRoot);
      const clip = retargetClipToRig(rawClip, boneMap, true);
      if (!clip) return;

      const act = unit.model.mixer.clipAction(clip);
      act.reset();
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = false;
      act.fadeIn(0.14).play();

      unit.model.emoteUntil = performance.now() + Math.max(900, Math.round((clip.duration || 2.2) * 1000));
      unit.model.emoteAction = act;
      clearTimeout(unit.model._emTimer);
      unit.model._emTimer = setTimeout(function () {
        if (unit.model && unit.model.emoteAction === act) {
          act.fadeOut(0.2);
          unit.model.emoteAction = null;
          unit.model.emoteUntil = 0;
        }
      }, Math.max(900, Math.round((clip.duration || 2.2) * 1000)));
    });
  }

  function attachWeaponRigToUnit(unit, weaponId, isMe, isActiveFn) {
    if (!unit || !window.LW || !window.LW.w3d) return Promise.resolve();
    const wId = String(weaponId || 'spark9').toLowerCase();
    const isPistol = wId === 'spark9' || wId === 'magno8';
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
    // दोनों टीमों के लिए एक ही असली SWAT फौजी (soldier_alpha.glb) + टीम टिंट
    const soldierPath = 'models/soldier_alpha.glb';

    const root = new THREE.Group();
    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);

    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    root.add(sh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.50, 0.57, 24),
      new THREE.MeshBasicMaterial({ color: palette.ring, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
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
      boneMap: null,
      mixer: null,
      idleAction: null,
      walkAction: null,
      sprintAction: null,
      emoteAction: null,
      emoteUntil: 0,
      _emTimer: null,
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
      const p = window.LW.w3d.loadGLB(soldierPath, 'models/soldier_bravo.glb').then(function (gltf) {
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
        const boneMap = buildBoneMap(cloned);
        modelObj.boneMap = boneMap;

        const mixer = new THREE.AnimationMixer(cloned);
        modelObj.mixer = mixer;

        const clips = pickIdleAndWalkClips(gltf.animations);
        if (clips.idle) {
          const lockedIdle = stripRootMotionFromClip(clips.idle, false);
          modelObj.idleAction = mixer.clipAction(lockedIdle);
          modelObj.idleAction.setLoop(THREE.LoopRepeat, Infinity);
          modelObj.idleAction.play();
          modelObj.useProceduralPose = false;
        } else {
          // T-Pose से बचाव: जब तक anim_idle.glb न मिले तब तक नॉर्मल गन पकड़ने का कॉम्बैट पोज़ रखें
          modelObj.useProceduralPose = true;
          applyWorldSpaceCombatPose(rig, root, bodyGrp, 0, false, false, 0, 0, false, 0);
        }

        if (clips.walk) {
          const lockedWalk = stripRootMotionFromClip(clips.walk, true);
          modelObj.walkAction = mixer.clipAction(lockedWalk);
          modelObj.walkAction.setLoop(THREE.LoopRepeat, Infinity);
          modelObj.walkAction.play();
          modelObj.walkAction.setEffectiveWeight(0);
        }

        // वैकल्पिक anim_idle / anim_run / anim_sprint मौजूद होने पर ऑटो-अटैच करें
        ['idle', 'walk', 'sprint'].forEach(function (k) {
          loadOptionalAnimClip(k).then(function (rawClip) {
            if (!rawClip || (isActiveFn && !isActiveFn()) || !modelObj.clonedRoot || !modelObj.mixer) return;
            const ret = retargetClipToRig(rawClip, boneMap, false);
            if (!ret) return;
            const act = modelObj.mixer.clipAction(ret);
            act.setLoop(THREE.LoopRepeat, Infinity);
            act.play();
            if (k === 'idle') {
              if (modelObj.idleAction) modelObj.idleAction.stop();
              modelObj.idleAction = act;
              modelObj.idleAction.setEffectiveWeight(modelObj.curAnimState === 'idle' ? 1 : 0);
              modelObj.useProceduralPose = false;
            } else if (k === 'walk') {
              if (modelObj.walkAction) modelObj.walkAction.stop();
              modelObj.walkAction = act;
              modelObj.walkAction.setEffectiveWeight(modelObj.curAnimState === 'walk' ? 1 : 0);
            } else if (k === 'sprint') {
              if (modelObj.sprintAction) modelObj.sprintAction.stop();
              modelObj.sprintAction = act;
              modelObj.sprintAction.setEffectiveWeight(modelObj.curAnimState === 'sprint' ? 1 : 0);
            }
          }).catch(function () {});
        });
      }).catch(function () {});

      if (Array.isArray(loadPromises)) loadPromises.push(p);
    }

    return modelObj;
  }

  function addOpenPerimeterRailing(scene, curbMat, railMat, coverMeshes) {
    const THREE = window.THREE;
    const sides = [
      { x: 0, z: -ARENA_D / 2 - 0.35, len: ARENA_W + 0.7, rotY: 0 },
      { x: 0, z: ARENA_D / 2 + 0.35, len: ARENA_W + 0.7, rotY: 0 },
      { x: -ARENA_W / 2 - 0.35, z: 0, len: ARENA_D + 0.7, rotY: Math.PI / 2 },
      { x: ARENA_W / 2 + 0.35, z: 0, len: ARENA_D + 0.7, rotY: Math.PI / 2 }
    ];

    const postGeo = new THREE.BoxGeometry(0.11, 1.32, 0.11);
    const barGeo = new THREE.BoxGeometry(1, 0.06, 0.06);

    sides.forEach(function (s) {
      const grp = new THREE.Group();
      grp.position.set(s.x, 0, s.z);
      grp.rotation.y = s.rotY;

      const curb = new THREE.Mesh(new THREE.BoxGeometry(s.len, 0.72, 0.55), curbMat);
      curb.position.y = 0.36;
      grp.add(curb);
      coverMeshes.push(curb);

      const topRail = new THREE.Mesh(barGeo, railMat);
      topRail.scale.x = s.len;
      topRail.position.y = 1.28;
      grp.add(topRail);

      const midRail = new THREE.Mesh(barGeo, railMat);
      midRail.scale.x = s.len;
      midRail.position.y = 0.98;
      grp.add(midRail);

      const postCount = Math.max(4, Math.floor(s.len / 4));
      for (let i = 0; i <= postCount; i++) {
        const px = -s.len / 2 + (i / postCount) * s.len;
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(px, 0.66, 0);
        grp.add(post);
      }
      scene.add(grp);
    });

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff7d6 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      const tower = new THREE.Group();
      tower.position.set(c[0] * (ARENA_W / 2 + 0.3), 0, c[1] * (ARENA_D / 2 + 0.3));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 6.2, 8), poleMat);
      pole.position.y = 3.1;
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.55), lampMat);
      head.position.set(0, 6.25, 0);
      head.lookAt(0, 0, 0);
      tower.add(pole, head);
      scene.add(tower);
    });
  }

  function addOuterWorld(scene) {
    const THREE = window.THREE;
    const outerGround = new THREE.Mesh(
      new THREE.CircleGeometry(140, 32),
      new THREE.MeshStandardMaterial({ color: 0x5c6b57, roughness: 0.96, metalness: 0.02 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.18;
    scene.add(outerGround);

    const mtnMatA = new THREE.MeshStandardMaterial({ color: 0x5a6e82, roughness: 0.95 });
    const mtnMatB = new THREE.MeshStandardMaterial({ color: 0x7389a0, roughness: 0.95 });
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const dist = 76 + (i % 3) * 14;
      const h = 18 + (i % 5) * 7;
      const r = 16 + (i % 4) * 5;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), i % 2 === 0 ? mtnMatA : mtnMatB);
      peak.position.set(Math.cos(ang) * dist, h / 2 - 1.2, Math.sin(ang) * dist);
      peak.rotation.y = i * 0.7;
      scene.add(peak);
    }

    const cityMatA = new THREE.MeshStandardMaterial({ color: 0x7b8da3, roughness: 0.75, metalness: 0.18 });
    const cityMatB = new THREE.MeshStandardMaterial({ color: 0x62738a, roughness: 0.72, metalness: 0.22 });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + 0.13;
      const dist = 48 + (i % 4) * 9;
      const bh = 10 + (i % 6) * 5.5;
      const bw = 4.2 + (i % 3) * 2.2;
      const bd = 4.2 + ((i + 1) % 3) * 2.0;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), i % 2 === 0 ? cityMatA : cityMatB);
      b.position.set(Math.cos(ang) * dist, bh / 2 - 0.5, Math.sin(ang) * dist);
      scene.add(b);
    }
  }

  function buildArenaScene(rootEl) {
    const THREE = window.THREE;
    ensureMathScratch();
    const createdTextures = [];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9bc4ec);
    scene.fog = new THREE.FogExp2(0xc8dff2, 0.0072);

    const w = rootEl.clientWidth || window.innerWidth;
    const h = rootEl.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 200);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(w, h);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;';
    rootEl.appendChild(renderer.domElement);

    scene.add(createSkyDome());
    scene.add(new THREE.HemisphereLight(0xeef6ff, 0x6b7280, 0.96));
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.28);
    sun.position.set(22, 32, -26);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.48);
    fill.position.set(-20, 14, 18);
    scene.add(fill);

    const floorTex = createConcreteFloorTexture(createdTextures);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W + 1.4, ARENA_D + 1.4),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.userData.isFloor = true;
    scene.add(floor);

    const midLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55 })
    );
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.012;
    scene.add(midLine);

    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 4.9, 36),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.012;
    scene.add(centerRing);

    const spawnA = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.16 }));
    spawnA.rotation.x = -Math.PI / 2; spawnA.position.set(0, 0.01, 12.6); scene.add(spawnA);
    const spawnB = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.16 }));
    spawnB.rotation.x = -Math.PI / 2; spawnB.position.set(0, 0.01, -12.6); scene.add(spawnB);

    const curbMat = new THREE.MeshStandardMaterial({ map: createCurbTexture(createdTextures), roughness: 0.85, metalness: 0.1 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.72 });
    const texCrate = createCrateTexture(createdTextures);

    const coverMeshes = [floor];
    addOpenPerimeterRailing(scene, curbMat, railMat, coverMeshes);
    addOuterWorld(scene);

    OBSTACLES.forEach(function (o) {
      let mat;
      if (o.kind === 'crate') {
        mat = new THREE.MeshStandardMaterial({ map: texCrate, roughness: 0.86, metalness: 0.06 });
      } else if (o.kind === 'container_rust') {
        mat = new THREE.MeshStandardMaterial({ map: createContainerTexture('#9a4424', '#5c2613', '#f59e0b', o.code, createdTextures), roughness: 0.72, metalness: 0.28 });
      } else if (o.kind === 'container_blue') {
        mat = new THREE.MeshStandardMaterial({ map: createContainerTexture('#1e5285', '#103252', '#38bdf8', o.code, createdTextures), roughness: 0.70, metalness: 0.30 });
      } else {
        mat = new THREE.MeshStandardMaterial({ map: createContainerTexture('#3b4c5e', '#222d38', '#e2e8f0', o.code, createdTextures), roughness: 0.72, metalness: 0.28 });
      }
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      mesh.position.set(o.x, o.h / 2, o.z);
      scene.add(mesh);
      coverMeshes.push(mesh);
    });

    return {
      scene: scene,
      camera: camera,
      renderer: renderer,
      floorMesh: floor,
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
    clearTimeout(u.model._emTimer);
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
    playUnitEmote: playUnitEmote,
    stripRootMotionFromClip: stripRootMotionFromClip,
    preloadAnims: preloadAnims,
    disposeUnitModel: disposeUnitModel,
    buildArenaScene: buildArenaScene,
    disposeArenaScene: disposeArenaScene
  };
})();