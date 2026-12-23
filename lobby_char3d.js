/* lobby_char3d.js - Laser Arena AR v3.7 (Mixamo Y-Bot 1.85m/y=0 Normalizer, Without-Skin Emote Retargeter, Height Shader & Bone Accessories) */
(function () {
  const CHAR_GLB_PATH = 'models/lobby_char.glb';
  const TARGET_HEIGHT = 1.85;
  const DEFAULT_SKIN_HEX = '#d8b499';

  const emoteClipCache = {};
  const emoteLoading = {};
  let charGltfPromise = null;

  const PATTERN_MAP = {
    solid: 0,
    stripe: 1,
    camo: 2,
    tropical: 3,
    grid: 4,
    sunset: 5
  };

  function getTHREE() {
    return window.THREE || null;
  }

  function hexToThreeColor(hex, fallback) {
    const THREE = getTHREE();
    try {
      return new THREE.Color(hex || fallback || '#334155');
    } catch (e) {
      return new THREE.Color(fallback || '#334155');
    }
  }

  function normBoneName(raw) {
    return String(raw || '')
      .replace(/^.*\|/, '')
      .replace(/^mixamorig[:_]?/i, '')
      .replace(/[^a-z0-9]/gi, '')
      .toLowerCase();
  }

  function ensureW3D() {
    if (window.LW && window.LW.w3d && typeof window.LW.w3d.ensureEngine === 'function') {
      return window.LW.w3d.ensureEngine();
    }
    return Promise.resolve(!!(window.THREE && window.THREE.GLTFLoader));
  }

  function loadCharacterGLTF() {
    if (charGltfPromise) return charGltfPromise;
    charGltfPromise = ensureW3D().then(function (ok) {
      if (!ok || !window.LW || !window.LW.w3d) throw new Error('Engine missing');
      return window.LW.w3d.loadGLB(CHAR_GLB_PATH);
    }).catch(function (err) {
      charGltfPromise = null;
      throw err;
    });
    return charGltfPromise;
  }

  function preload() {
    loadCharacterGLTF().catch(function () {});
  }

  function resolveEmotePath(emoteIdOrPath) {
    const s = String(emoteIdOrPath || '');
    if (!s) return '';
    if (/\.glb(\?|$)/i.test(s)) return s;
    if (window.LW && window.LW.vault && typeof window.LW.vault.findItem === 'function') {
      const it = window.LW.vault.findItem('EMOTE', s);
      if (it && it.glb) return it.glb;
    }
    return '';
  }

  function loadRawEmoteClip(emoteIdOrPath) {
    const url = resolveEmotePath(emoteIdOrPath);
    if (!url) return Promise.resolve(null);
    if (emoteClipCache[url]) return Promise.resolve(emoteClipCache[url]);
    if (emoteLoading[url]) return emoteLoading[url];

    emoteLoading[url] = ensureW3D().then(function (ok) {
      if (!ok || !window.LW || !window.LW.w3d) return null;
      return window.LW.w3d.loadGLB(url);
    }).then(function (gltf) {
      const clip = (gltf && Array.isArray(gltf.animations) && gltf.animations.length > 0)
        ? gltf.animations[0]
        : null;
      if (clip) emoteClipCache[url] = clip;
      delete emoteLoading[url];
      return clip;
    }).catch(function () {
      delete emoteLoading[url];
      return null;
    });

    return emoteLoading[url];
  }

  // Mixamo "Without Skin" emote clip को मौजूदा पुतले की हड्डियों के exact नाम पर रीटारगेट करें
  function retargetClipToBones(rawClip, boneMap, allowHipYBounce) {
    const THREE = getTHREE();
    if (!rawClip || !THREE) return null;

    const newTracks = [];
    for (let i = 0; i < rawClip.tracks.length; i++) {
      const tr = rawClip.tracks[i];
      const dotIdx = tr.name.lastIndexOf('.');
      if (dotIdx <= 0) continue;
      const srcBoneName = tr.name.substring(0, dotIdx);
      const prop = tr.name.substring(dotIdx + 1);
      const normKey = normBoneName(srcBoneName);
      const targetBone = boneMap[normKey];
      if (!targetBone) continue;

      if (prop === 'quaternion') {
        const cloned = tr.clone();
        cloned.name = targetBone.name + '.quaternion';
        newTracks.push(cloned);
      } else if (prop === 'position' && allowHipYBounce && normKey === 'hips') {
        // केवल बहुत हल्का relative Y bounce सुरक्षित रखें ताकि पैरों का y=0 कभी न टूटे
        const vals = tr.values;
        if (vals && vals.length >= 3) {
          const baseX = targetBone.position.x;
          const baseY = targetBone.position.y;
          const baseZ = targetBone.position.z;
          const srcY0 = vals[1];
          const span = Math.max(0.01, Math.abs(srcY0));
          const maxSafe = Math.max(0.04, Math.abs(baseY) * 0.14);
          const out = new Float32Array(vals.length);
          for (let j = 0; j < vals.length; j += 3) {
            const dy = (vals[j + 1] - srcY0) * (Math.abs(baseY) / span);
            out[j] = baseX;
            out[j + 1] = baseY + Math.max(-maxSafe, Math.min(maxSafe, dy));
            out[j + 2] = baseZ;
          }
          newTracks.push(new THREE.VectorKeyframeTrack(targetBone.name + '.position', tr.times.slice(), out));
        }
      }
    }

    if (!newTracks.length) return null;
    return new THREE.AnimationClip(rawClip.name || 'emote', rawClip.duration, newTracks);
  }

  function createHeightOutfitMaterial(bounds, visual, isSkinned) {
    const THREE = getTHREE();
    const v = visual || {};
    const uniforms = {
      uLwMinY: { value: bounds.minY },
      uLwMaxY: { value: bounds.maxY },
      uLwHalfW: { value: Math.max(0.1, bounds.halfW) },
      uShirtCol: { value: hexToThreeColor(v.shirtColor, '#475569') },
      uShirtAcc: { value: hexToThreeColor(v.shirtAccent, '#94a3b8') },
      uPantCol: { value: hexToThreeColor(v.pantColor, '#1f2937') },
      uPantAcc: { value: hexToThreeColor(v.pantAccent, '#4b5563') },
      uBeltCol: { value: hexToThreeColor(v.beltColor, '#111827') },
      uShoeCol: { value: hexToThreeColor(v.shoeColor, '#0f172a') },
      uSkinCol: { value: hexToThreeColor(DEFAULT_SKIN_HEX, '#d8b499') },
      uShirtPat: { value: PATTERN_MAP[v.shirtPattern] || 0 },
      uPantPat: { value: PATTERN_MAP[v.pantPattern] || 0 }
    };

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.64,
      metalness: 0.08,
      skinning: !!isSkinned
    });

    mat.userData._lwUniforms = uniforms;
    mat.customProgramCacheKey = function () { return isSkinned ? 'lw-outfit-skin-v1' : 'lw-outfit-stat-v1'; };

    mat.onBeforeCompile = function (shader) {
      Object.keys(uniforms).forEach(function (k) {
        shader.uniforms[k] = uniforms[k];
      });

      shader.vertexShader =
        'varying vec3 vLwLocalPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n  vLwLocalPos = position;'
        );

      const fragHeader =
        'varying vec3 vLwLocalPos;\n' +
        'uniform float uLwMinY;\n' +
        'uniform float uLwMaxY;\n' +
        'uniform float uLwHalfW;\n' +
        'uniform vec3 uShirtCol;\n' +
        'uniform vec3 uShirtAcc;\n' +
        'uniform vec3 uPantCol;\n' +
        'uniform vec3 uPantAcc;\n' +
        'uniform vec3 uBeltCol;\n' +
        'uniform vec3 uShoeCol;\n' +
        'uniform vec3 uSkinCol;\n' +
        'uniform float uShirtPat;\n' +
        'uniform float uPantPat;\n' +
        'vec3 lwApplyPattern(vec3 baseC, vec3 accC, float pat, vec3 lp, float h) {\n' +
        '  if (pat < 0.5) return baseC;\n' +
        '  if (pat < 1.5) {\n' +
        '    float s = step(0.62, fract(h * 11.0));\n' +
        '    return mix(baseC, accC, s * 0.65);\n' +
        '  }\n' +
        '  if (pat < 2.5) {\n' +
        '    float c1 = sin(lp.x * 16.0 / uLwHalfW + h * 18.0) * sin(lp.z * 14.0 / uLwHalfW + h * 14.0);\n' +
        '    return mix(baseC, accC, step(0.18, c1) * 0.58);\n' +
        '  }\n' +
        '  if (pat < 3.5) {\n' +
        '    float w = sin(h * 26.0 + lp.x * 9.0 / uLwHalfW);\n' +
        '    return mix(baseC, accC, smoothstep(0.25, 0.72, w) * 0.6);\n' +
        '  }\n' +
        '  if (pat < 4.5) {\n' +
        '    float gx = step(0.84, fract((lp.x / uLwHalfW) * 6.0));\n' +
        '    float gy = step(0.84, fract(h * 16.0));\n' +
        '    return mix(baseC, accC, max(gx, gy) * 0.42);\n' +
        '  }\n' +
        '  float g = smoothstep(0.45, 0.85, h);\n' +
        '  return mix(baseC, accC, g * 0.72);\n' +
        '}\n';

      const fragColorBlock =
        '#include <color_fragment>\n' +
        '  float lwH = clamp((vLwLocalPos.y - uLwMinY) / max(0.001, uLwMaxY - uLwMinY), 0.0, 1.0);\n' +
        '  vec3 lwShoe = uShoeCol;\n' +
        '  vec3 lwPant = lwApplyPattern(uPantCol, uPantAcc, uPantPat, vLwLocalPos, lwH);\n' +
        '  vec3 lwShirt = lwApplyPattern(uShirtCol, uShirtAcc, uShirtPat, vLwLocalPos, lwH);\n' +
        '  vec3 lwCol = lwShoe;\n' +
        '  lwCol = mix(lwCol, lwPant, smoothstep(0.095, 0.115, lwH));\n' +
        '  lwCol = mix(lwCol, uBeltCol, smoothstep(0.485, 0.495, lwH) * (1.0 - smoothstep(0.53, 0.545, lwH)));\n' +
        '  lwCol = mix(lwCol, lwShirt, smoothstep(0.535, 0.555, lwH));\n' +
        '  lwCol = mix(lwCol, uSkinCol, smoothstep(0.805, 0.825, lwH));\n' +
        '  float armDist = abs(vLwLocalPos.x) / max(0.001, uLwHalfW);\n' +
        '  if (lwH > 0.53 && lwH < 0.74 && armDist > 0.72) lwCol = mix(lwCol, uSkinCol, 0.78);\n' +
        '  diffuseColor.rgb = lwCol;\n';

      shader.fragmentShader = fragHeader + shader.fragmentShader.replace('#include <color_fragment>', fragColorBlock);
    };

    return mat;
  }

  function updateUniformsFromVisual(materials, visual) {
    if (!visual) return;
    materials.forEach(function (m) {
      const u = m && m.userData && m.userData._lwUniforms;
      if (!u) return;
      u.uShirtCol.value.copy(hexToThreeColor(visual.shirtColor, '#475569'));
      u.uShirtAcc.value.copy(hexToThreeColor(visual.shirtAccent, '#94a3b8'));
      u.uPantCol.value.copy(hexToThreeColor(visual.pantColor, '#1f2937'));
      u.uPantAcc.value.copy(hexToThreeColor(visual.pantAccent, '#4b5563'));
      u.uBeltCol.value.copy(hexToThreeColor(visual.beltColor, '#111827'));
      u.uShoeCol.value.copy(hexToThreeColor(visual.shoeColor, '#0f172a'));
      u.uShirtPat.value = PATTERN_MAP[visual.shirtPattern] || 0;
      u.uPantPat.value = PATTERN_MAP[visual.pantPattern] || 0;
    });
  }

  function attachWithNormalizedScale(parentBone, group, localOffsetMeters) {
    const THREE = getTHREE();
    if (!parentBone || !group) return;
    parentBone.updateMatrixWorld(true);
    const ws = new THREE.Vector3(1, 1, 1);
    parentBone.getWorldScale(ws);
    const sx = Math.max(0.0001, Math.abs(ws.x));
    const sy = Math.max(0.0001, Math.abs(ws.y));
    const sz = Math.max(0.0001, Math.abs(ws.z));

    group.scale.set(1 / sx, 1 / sy, 1 / sz);
    if (localOffsetMeters) {
      group.position.set(
        localOffsetMeters.x / sx,
        localOffsetMeters.y / sy,
        localOffsetMeters.z / sz
      );
    }
    parentBone.add(group);
  }

  function disposeGroup(group) {
    if (!group) return;
    if (group.parent) group.parent.remove(group);
    group.traverse(function (n) {
      if (!n.isMesh) return;
      if (n.geometry && n.geometry.dispose) { try { n.geometry.dispose(); } catch (e) {} }
      if (n.material && n.material.dispose) { try { n.material.dispose(); } catch (e) {} }
    });
  }

  function buildHairGroup(hair) {
    const THREE = getTHREE();
    if (!hair || !hair.style) return null;
    const g = new THREE.Group();
    const col = hexToThreeColor(hair.color, '#27201b');
    const hi = hexToThreeColor(hair.highlight, '#64748b');
    const mMain = new THREE.MeshStandardMaterial({ color: col, roughness: 0.72, metalness: 0.08 });
    const mHi = new THREE.MeshStandardMaterial({ color: hi, roughness: 0.48, metalness: 0.16 });

    if (hair.style === 'hat') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.10, 14), mMain);
      crown.position.set(0, 0.165, 0);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.195, 0.018, 16), mHi);
      brim.position.set(0, 0.115, 0.01);
      g.add(crown, brim);
    } else if (hair.style === 'helmet') {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mMain);
      shell.position.set(0, 0.115, 0);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.03), mHi);
      rail.position.set(0, 0.165, 0.125);
      g.add(shell, rail);
    } else if (hair.style === 'hood') {
      const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), mMain);
      wrap.position.set(0, 0.115, -0.01);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.018, 8, 16), mHi);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.155, 0);
      g.add(wrap, band);
    } else if (hair.style === 'spike') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), mMain);
      cap.position.set(0, 0.12, -0.005);
      g.add(cap);
      for (let i = -1; i <= 1; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.105, 6), i === 0 ? mHi : mMain);
        sp.position.set(i * 0.055, 0.225, 0.025);
        sp.rotation.x = 0.28;
        sp.rotation.z = -i * 0.22;
        g.add(sp);
      }
    } else if (hair.style === 'wave') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.126, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mMain);
      cap.position.set(0, 0.12, -0.01);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.13), mHi);
      crest.position.set(0.02, 0.195, 0.04);
      crest.rotation.z = -0.18;
      g.add(cap, crest);
    } else {
      // crop (default)
      const crop = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), mMain);
      crop.position.set(0, 0.12, -0.006);
      g.add(crop);
    }
    return g;
  }

  function buildMaskGroup(mask) {
    const THREE = getTHREE();
    if (!mask || !mask.style || mask.style === 'none') return null;
    const g = new THREE.Group();
    const col = hexToThreeColor(mask.color, '#1e293b');
    const acc = hexToThreeColor(mask.accent, '#38bdf8');
    const mMain = new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.35 });
    const mAcc = new THREE.MeshStandardMaterial({
      color: acc,
      emissive: mask.glow ? acc : new THREE.Color(0x000000),
      emissiveIntensity: mask.glow ? 0.55 : 0,
      roughness: 0.25,
      metalness: 0.45
    });

    if (mask.style === 'shades' || mask.style === 'visor' || mask.style === 'goggles') {
      const barW = mask.style === 'visor' ? 0.175 : 0.165;
      const barH = mask.style === 'shades' ? 0.046 : 0.056;
      const lens = new THREE.Mesh(new THREE.BoxGeometry(barW, barH, 0.036), mAcc);
      lens.position.set(0, 0.105, 0.108);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(barW + 0.018, barH + 0.014, 0.022), mMain);
      frame.position.set(0, 0.105, 0.098);
      g.add(frame, lens);
    } else if (mask.style === 'bandana') {
      const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.094, 0.095, 12), mMain);
      cloth.position.set(0, 0.035, 0.022);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.103, 0.01, 6, 14), mAcc);
      trim.rotation.x = Math.PI / 2;
      trim.position.set(0, 0.068, 0.022);
      g.add(cloth, trim);
    } else {
      // half respirator
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.088, 0.085), mMain);
      face.position.set(0, 0.04, 0.08);
      const filtL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10), mAcc);
      filtL.rotation.x = Math.PI / 2;
      filtL.position.set(-0.048, 0.03, 0.125);
      const filtR = filtL.clone();
      filtR.position.x = 0.048;
      g.add(face, filtL, filtR);
    }
    return g;
  }

  function buildVestGroup(visual) {
    const THREE = getTHREE();
    if (!visual || !visual.hasVest) return null;
    const g = new THREE.Group();
    const col = hexToThreeColor(visual.shirtAccent, '#334155');
    const plateCol = hexToThreeColor(visual.shirtColor, '#1e293b').multiplyScalar(0.72);
    const mPlate = new THREE.MeshStandardMaterial({ color: plateCol, roughness: 0.65, metalness: 0.25 });
    const mTrim = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.22 });

    const front = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.06), mPlate);
    front.position.set(0, 0.06, 0.115);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.29, 0.055), mPlate);
    back.position.set(0, 0.06, -0.105);
    const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), mTrim);
    pouchL.position.set(-0.075, -0.02, 0.155);
    const pouchR = pouchL.clone();
    pouchR.position.x = 0.075;
    g.add(front, back, pouchL, pouchR);
    return g;
  }

  function buildBeltGroup(visual) {
    const THREE = getTHREE();
    const g = new THREE.Group();
    const mBelt = new THREE.MeshStandardMaterial({ color: hexToThreeColor(visual.beltColor, '#111827'), roughness: 0.55, metalness: 0.25 });
    const mBuckle = new THREE.MeshStandardMaterial({ color: hexToThreeColor(visual.shirtAccent, '#d97706'), roughness: 0.32, metalness: 0.65 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.055, 16), mBelt);
    band.position.set(0, 0.02, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.03), mBuckle);
    buckle.position.set(0, 0.02, 0.165);
    g.add(band, buckle);
    return g;
  }

  function buildFallbackActor(loadout) {
    const THREE = getTHREE();
    const root = new THREE.Group();
    const visual = (loadout && loadout.visual) || {};
    const mSkin = new THREE.MeshStandardMaterial({ color: DEFAULT_SKIN_HEX, roughness: 0.65 });
    const mShirt = new THREE.MeshStandardMaterial({ color: hexToThreeColor(visual.shirtColor, '#475569'), roughness: 0.62 });
    const mPant = new THREE.MeshStandardMaterial({ color: hexToThreeColor(visual.pantColor, '#1f2937'), roughness: 0.65 });
    const mShoe = new THREE.MeshStandardMaterial({ color: hexToThreeColor(visual.shoeColor, '#0f172a'), roughness: 0.72 });

    const headBone = new THREE.Group(); headBone.position.set(0, 1.56, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), mSkin);
    headBone.add(head);

    const torsoBone = new THREE.Group(); torsoBone.position.set(0, 1.18, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.22), mShirt);
    torsoBone.add(torso);

    const hipBone = new THREE.Group(); hipBone.position.set(0, 0.92, 0);
    const legGeo = new THREE.BoxGeometry(0.14, 0.78, 0.15);
    const legL = new THREE.Mesh(legGeo, mPant); legL.position.set(-0.10, -0.45, 0);
    const legR = new THREE.Mesh(legGeo, mPant); legR.position.set(0.10, -0.45, 0);
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.24), mShoe); shoeL.position.set(-0.10, -0.87, 0.04);
    const shoeR = shoeL.clone(); shoeR.position.x = 0.10;
    hipBone.add(legL, legR, shoeL, shoeR);

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.11), mShirt); armL.position.set(-0.25, 1.14, 0);
    const armR = armL.clone(); armR.position.x = 0.25;

    root.add(hipBone, torsoBone, headBone, armL, armR);

    let hairG = null, maskG = null, vestG = null, beltG = null;
    function applyLoadout(nextLoadout) {
      const nv = (nextLoadout && nextLoadout.visual) || {};
      mShirt.color.copy(hexToThreeColor(nv.shirtColor, '#475569'));
      mPant.color.copy(hexToThreeColor(nv.pantColor, '#1f2937'));
      mShoe.color.copy(hexToThreeColor(nv.shoeColor, '#0f172a'));
      disposeGroup(hairG); disposeGroup(maskG); disposeGroup(vestG); disposeGroup(beltG);
      hairG = buildHairGroup(nv.hair); if (hairG) headBone.add(hairG);
      maskG = buildMaskGroup(nv.mask); if (maskG) headBone.add(maskG);
      vestG = buildVestGroup(nv); if (vestG) torsoBone.add(vestG);
      beltG = buildBeltGroup(nv); if (beltG) hipBone.add(beltG);
    }
    applyLoadout(loadout);

    return {
      root: root,
      isFallback: true,
      update: function (dt, t) {
        torsoBone.position.y = 1.18 + Math.sin(t * 2.2) * 0.012;
        headBone.position.y = 1.56 + Math.sin(t * 2.2) * 0.012;
      },
      applyLoadout: applyLoadout,
      playEmote: function () {},
      dispose: function () {
        disposeGroup(hairG); disposeGroup(maskG); disposeGroup(vestG); disposeGroup(beltG);
        disposeGroup(root);
      }
    };
  }

  async function createCharacterActor(loadout) {
    const THREE = getTHREE();
    let gltf = null;
    try {
      gltf = await loadCharacterGLTF();
    } catch (e) {
      return buildFallbackActor(loadout);
    }

    const cloneFn = (THREE.SkeletonUtils && typeof THREE.SkeletonUtils.clone === 'function')
      ? THREE.SkeletonUtils.clone
      : function (s) { return s.clone(true); };

    const inner = cloneFn(gltf.scene);
    inner.updateMatrixWorld(true);

    // 1. पहले पैरों को y=0 व लंबाई को ~1.85m पर normalize करें (unitScaleFactor + y=26.193 फ़िक्स)
    const rawBox = new THREE.Box3().setFromObject(inner);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const scaleFactor = rawSize.y > 0.0001 ? (TARGET_HEIGHT / rawSize.y) : 1;

    const root = new THREE.Group();
    inner.scale.setScalar(scaleFactor);
    root.add(inner);
    root.updateMatrixWorld(true);

    const normBox = new THREE.Box3().setFromObject(root);
    const normCenter = normBox.getCenter(new THREE.Vector3());
    inner.position.x -= normCenter.x;
    inner.position.z -= normCenter.z;
    inner.position.y -= normBox.min.y;
    root.updateMatrixWorld(true);

    // 2. Bind-pose local Y सीमा निकालें ताकि Height Shader बिल्कुल सही कपड़े बनाए
    let minY = Infinity, maxY = -Infinity, maxAbsX = 0;
    const meshes = [];
    inner.traverse(function (n) {
      if (!n.isMesh || !n.geometry || !n.geometry.attributes || !n.geometry.attributes.position) return;
      meshes.push(n);
      const pos = n.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 1200));
      for (let i = 0; i < pos.count; i += step) {
        const py = pos.getY(i);
        const ax = Math.abs(pos.getX(i));
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (ax > maxAbsX) maxAbsX = ax;
      }
    });
    if (!isFinite(minY) || maxY <= minY) { minY = 0; maxY = 1.85; maxAbsX = 0.5; }
    const bounds = { minY: minY, maxY: maxY, halfW: maxAbsX || 0.5 };

    const outfitMats = [];
    const curVisual = (loadout && loadout.visual) || {};
    meshes.forEach(function (mesh) {
      const m = createHeightOutfitMaterial(bounds, curVisual, !!mesh.isSkinnedMesh);
      outfitMats.push(m);
      mesh.material = m;
      mesh.frustumCulled = false;
    });

    // 3. Skeleton हड्डियों का नक्शा बनाएँ (Emotes व Accessories के लिए)
    const boneMap = {};
    inner.traverse(function (n) {
      if (n.isBone || n.type === 'Bone' || /mixamorig/i.test(n.name || '')) {
        const k = normBoneName(n.name);
        if (k && !boneMap[k]) boneMap[k] = n;
      }
    });
    const headBone = boneMap.head || boneMap.neck || null;
    const spineBone = boneMap.spine2 || boneMap.spine1 || boneMap.spine || null;
    const hipsBone = boneMap.hips || null;

    // 4. Breathing Idle एनिमेशन मिक्सर
    const mixer = new THREE.AnimationMixer(inner);
    let idleAction = null;
    let curEmoteAction = null;
    let emoteEndTimer = null;

    if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
      idleAction = mixer.clipAction(gltf.animations[0]);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
      idleAction.play();
    }

    let hairG = null, maskG = null, vestG = null, beltG = null;
    function applyLoadout(nextLoadout) {
      const nv = (nextLoadout && nextLoadout.visual) || {};
      updateUniformsFromVisual(outfitMats, nv);

      disposeGroup(hairG); hairG = null;
      disposeGroup(maskG); maskG = null;
      disposeGroup(vestG); vestG = null;
      disposeGroup(beltG); beltG = null;

      if (headBone) {
        hairG = buildHairGroup(nv.hair);
        if (hairG) attachWithNormalizedScale(headBone, hairG, { x: 0, y: 0, z: 0 });
        maskG = buildMaskGroup(nv.mask);
        if (maskG) attachWithNormalizedScale(headBone, maskG, { x: 0, y: 0, z: 0 });
      }
      if (spineBone) {
        vestG = buildVestGroup(nv);
        if (vestG) attachWithNormalizedScale(spineBone, vestG, { x: 0, y: 0, z: 0 });
      }
      if (hipsBone) {
        beltG = buildBeltGroup(nv);
        if (beltG) attachWithNormalizedScale(hipsBone, beltG, { x: 0, y: 0, z: 0 });
      }
    }
    applyLoadout(loadout);

    let disposed = false;
    function playEmote(emoteIdOrPath) {
      if (disposed) return;
      loadRawEmoteClip(emoteIdOrPath).then(function (rawClip) {
        if (disposed || !rawClip) return;
        const retargeted = retargetClipToBones(rawClip, boneMap, true);
        if (!retargeted) return;

        clearTimeout(emoteEndTimer);
        const nextAction = mixer.clipAction(retargeted);
        nextAction.reset();
        nextAction.setLoop(THREE.LoopOnce, 1);
        nextAction.clampWhenFinished = true;
        nextAction.fadeIn(0.18).play();

        if (curEmoteAction && curEmoteAction !== nextAction) {
          curEmoteAction.fadeOut(0.15);
        } else if (idleAction) {
          idleAction.fadeOut(0.18);
        }
        curEmoteAction = nextAction;

        const durMs = Math.max(800, Math.round((retargeted.duration || 2.2) * 1000));
        emoteEndTimer = setTimeout(function () {
          if (disposed) return;
          if (curEmoteAction === nextAction) {
            nextAction.fadeOut(0.24);
            curEmoteAction = null;
            if (idleAction) idleAction.reset().fadeIn(0.24).play();
          }
        }, durMs);
      });
    }

    return {
      root: root,
      isFallback: false,
      update: function (dt) {
        if (!disposed) mixer.update(dt);
      },
      applyLoadout: applyLoadout,
      playEmote: playEmote,
      dispose: function () {
        disposed = true;
        clearTimeout(emoteEndTimer);
        try { mixer.stopAllAction(); } catch (e) {}
        disposeGroup(hairG);
        disposeGroup(maskG);
        disposeGroup(vestG);
        disposeGroup(beltG);
        outfitMats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      }
    };
  }

  function setupSceneLighting(scene) {
    const THREE = getTHREE();
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.95));
    const key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(2.5, 4.2, 3.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-2.8, 3.2, -3.5);
    scene.add(rim);
  }

  function createPedestal(radius, colorHex) {
    const THREE = getTHREE();
    const g = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.06, 0.04, 28),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 })
    );
    disc.position.y = -0.02;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.96, 0.015, 8, 36),
      new THREE.MeshBasicMaterial({ color: colorHex || 0x38bdf8, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.004;
    g.add(disc, ring);
    return g;
  }

  // Vault और Profile टैब के लिए एकल घूमने वाला 3D पुतला
  function mountPreview(containerEl, opts) {
    const o = opts || {};
    if (!containerEl) return null;
    if (containerEl._lwChar3DCleanup) {
      try { containerEl._lwChar3DCleanup(); } catch (e) {}
    }

    let alive = true;
    let renderer = null;
    let scene = null;
    let camera = null;
    let pivot = null;
    let actor = null;
    let animId = null;
    let resizeObs = null;
    let pendingLoadout = o.loadout || (window.LW && window.LW.vault ? window.LW.vault.getLoadout() : {});
    let pendingEmote = o.autoEmote || null;

    function updateSize() {
      if (!renderer || !camera || !containerEl) return false;
      const w = containerEl.clientWidth;
      const h = containerEl.clientHeight;
      if (w <= 2 || h <= 2) return false;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      return true;
    }

    ensureW3D().then(async function (ok) {
      if (!alive || !ok) return;
      const THREE = getTHREE();
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
      camera.position.set(0, 1.05, 3.85);
      camera.lookAt(0, 0.92, 0);

      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      } catch (e) {
        return;
      }

      setupSceneLighting(scene);
      pivot = new THREE.Group();
      pivot.add(createPedestal(0.58, 0x38bdf8));
      scene.add(pivot);

      const canvas = renderer.domElement;
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;';
      containerEl.innerHTML = '';
      containerEl.appendChild(canvas);

      if (o.rotatable !== false) {
        let down = false, sx = 0;
        canvas.addEventListener('pointerdown', function (e) {
          down = true; sx = e.clientX;
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });
        canvas.addEventListener('pointermove', function (e) {
          if (!down || !pivot) return;
          const dx = e.clientX - sx;
          pivot.rotation.y += dx * 0.015;
          sx = e.clientX;
        });
        function endDrag() { down = false; }
        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);
      }

      if (typeof ResizeObserver !== 'undefined') {
        resizeObs = new ResizeObserver(function () { updateSize(); });
        resizeObs.observe(containerEl);
      }

      actor = await createCharacterActor(pendingLoadout);
      if (!alive) {
        if (actor) actor.dispose();
        return;
      }
      pivot.add(actor.root);
      if (pendingEmote) {
        actor.playEmote(pendingEmote);
        pendingEmote = null;
      }

      let lastT = performance.now();
      function loop(ts) {
        if (!alive) return;
        const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
        lastT = ts;
        if (actor) actor.update(dt, ts * 0.001);
        if (updateSize()) renderer.render(scene, camera);
        animId = requestAnimationFrame(loop);
      }
      animId = requestAnimationFrame(loop);
    });

    const ctrl = {
      updateLoadout: function (nextLoadout) {
        pendingLoadout = nextLoadout;
        if (actor) actor.applyLoadout(nextLoadout);
      },
      playEmote: function (emoteId) {
        if (actor) actor.playEmote(emoteId);
        else pendingEmote = emoteId;
      },
      destroy: function () {
        alive = false;
        if (animId) cancelAnimationFrame(animId);
        if (resizeObs) { try { resizeObs.disconnect(); } catch (e) {} }
        if (actor) {
          if (pivot && actor.root) pivot.remove(actor.root);
          actor.dispose();
          actor = null;
        }
        if (renderer) {
          try { renderer.dispose(); } catch (e) {}
          if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove();
          renderer = null;
        }
      }
    };
    containerEl._lwChar3DCleanup = ctrl.destroy;
    return ctrl;
  }

  // होम लॉबी में 1–4 खिलाड़ी साइड-बाई-साइड (एक ही WebGL कॉन्टैक्स्ट, लाइव ड्रेस व इमोट सिंक!)
  function mountSquad(containerEl, opts) {
    const o = opts || {};
    if (!containerEl) return null;
    if (containerEl._lwChar3DCleanup) {
      try { containerEl._lwChar3DCleanup(); } catch (e) {}
    }

    let alive = true;
    let renderer = null;
    let scene = null;
    let camera = null;
    let animId = null;
    let resizeObs = null;
    const slots = {}; // id -> { group, actor, badgeEl }
    let members = Array.isArray(o.members) ? o.members.slice(0, 4) : [];
    const labelLayer = document.createElement('div');
    labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';

    const FORMATION = {
      1: [{ x: 0, z: 0 }],
      2: [{ x: -0.68, z: 0 }, { x: 0.68, z: -0.18 }],
      3: [{ x: 0, z: 0.12 }, { x: -1.05, z: -0.35 }, { x: 1.05, z: -0.35 }],
      4: [{ x: -0.52, z: 0.15 }, { x: 0.52, z: 0.15 }, { x: -1.42, z: -0.45 }, { x: 1.42, z: -0.45 }]
    };

    function updateCameraForCount(cnt) {
      if (!camera) return;
      const zMap = { 1: 3.7, 2: 4.5, 3: 5.2, 4: 5.9 };
      camera.position.set(0, 1.15, zMap[cnt] || 4.5);
      camera.lookAt(0, 0.92, 0);
    }

    function updateSize() {
      if (!renderer || !camera || !containerEl) return false;
      const w = containerEl.clientWidth;
      const h = containerEl.clientHeight;
      if (w <= 2 || h <= 2) return false;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      return true;
    }

    function projectBadges() {
      if (!camera || !containerEl) return;
      const THREE = getTHREE();
      const w = containerEl.clientWidth;
      const h = containerEl.clientHeight;
      if (w <= 2 || h <= 2) return;
      const v = new THREE.Vector3();

      Object.keys(slots).forEach(function (id) {
        const s = slots[id];
        if (!s || !s.badgeEl || !s.group) return;
        v.set(s.group.position.x, 0.04, s.group.position.z);
        v.project(camera);
        const px = (v.x * 0.5 + 0.5) * w;
        const py = (-v.y * 0.5 + 0.5) * h + 10;
        s.badgeEl.style.left = Math.round(px) + 'px';
        s.badgeEl.style.top = Math.round(py) + 'px';
      });
    }

    async function syncSquadMembers(nextMembers) {
      members = Array.isArray(nextMembers) ? nextMembers.slice(0, 4) : [];
      if (!scene || !alive) return;

      const wanted = {};
      members.forEach(function (m) { wanted[String(m.id)] = m; });

      // बाहर गए खिलाड़ियों को साफ़ करें
      Object.keys(slots).forEach(function (id) {
        if (!wanted[id]) {
          const old = slots[id];
          if (old.actor) old.actor.dispose();
          if (old.group && old.group.parent) old.group.parent.remove(old.group);
          if (old.badgeEl && old.badgeEl.parentNode) old.badgeEl.remove();
          delete slots[id];
        }
      });

      const posList = FORMATION[members.length] || FORMATION[1];
      updateCameraForCount(members.length || 1);

      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const id = String(m.id);
        const pos = posList[i] || { x: 0, z: 0 };

        if (!slots[id]) {
          const THREE = getTHREE();
          const grp = new THREE.Group();
          grp.position.set(pos.x, 0, pos.z);
          grp.add(createPedestal(0.46, m.color ? parseInt(String(m.color).replace('#', ''), 16) : 0x38bdf8));
          scene.add(grp);

          const badge = document.createElement('div');
          badge.className = 'lw-squad-3d-name';
          badge.style.cssText = 'position:absolute;transform:translateX(-50%);padding:2px 8px;border-radius:999px;background:rgba(4,13,31,0.76);border:1px solid ' + (m.color || '#38bdf8') + ';color:#f8fafc;font:800 10px/1.3 sans-serif;white-space:nowrap;text-shadow:0 1px 2px #000;';
          badge.textContent = (m.isHost ? '👑 ' : '') + (m.name || 'PLAYER');
          labelLayer.appendChild(badge);

          slots[id] = { group: grp, actor: null, badgeEl: badge };

          const created = await createCharacterActor(m.loadout);
          if (!alive || !slots[id]) {
            if (created) created.dispose();
            return;
          }
          slots[id].actor = created;
          slots[id].group.add(created.root);
        } else {
          slots[id].group.position.set(pos.x, 0, pos.z);
          slots[id].badgeEl.textContent = (m.isHost ? '👑 ' : '') + (m.name || 'PLAYER');
          if (slots[id].actor && m.loadout) slots[id].actor.applyLoadout(m.loadout);
        }
      }
    }

    ensureW3D().then(function (ok) {
      if (!alive || !ok) return;
      const THREE = getTHREE();
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, 1.5, 0.05, 45);
      updateCameraForCount(members.length || 1);

      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      } catch (e) {
        return;
      }

      setupSceneLighting(scene);
      const canvas = renderer.domElement;
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      containerEl.innerHTML = '';
      containerEl.appendChild(canvas);
      containerEl.appendChild(labelLayer);

      if (typeof ResizeObserver !== 'undefined') {
        resizeObs = new ResizeObserver(function () { updateSize(); });
        resizeObs.observe(containerEl);
      }

      syncSquadMembers(members);

      let lastT = performance.now();
      function loop(ts) {
        if (!alive) return;
        const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
        lastT = ts;
        const t = ts * 0.001;
        Object.keys(slots).forEach(function (id) {
          if (slots[id].actor) slots[id].actor.update(dt, t);
        });
        if (updateSize()) {
          renderer.render(scene, camera);
          projectBadges();
        }
        animId = requestAnimationFrame(loop);
      }
      animId = requestAnimationFrame(loop);
    });

    const ctrl = {
      setSquad: function (nextMembers) {
        syncSquadMembers(nextMembers);
      },
      updateMemberLoadout: function (id, loadout) {
        const s = slots[String(id)];
        if (s && s.actor) s.actor.applyLoadout(loadout);
      },
      playEmoteFor: function (id, emoteId) {
        const s = slots[String(id)];
        if (s && s.actor) s.actor.playEmote(emoteId);
      },
      destroy: function () {
        alive = false;
        if (animId) cancelAnimationFrame(animId);
        if (resizeObs) { try { resizeObs.disconnect(); } catch (e) {} }
        Object.keys(slots).forEach(function (id) {
          const s = slots[id];
          if (s.actor) s.actor.dispose();
          if (s.group && s.group.parent) s.group.parent.remove(s.group);
          if (s.badgeEl && s.badgeEl.parentNode) s.badgeEl.remove();
          delete slots[id];
        });
        if (renderer) {
          try { renderer.dispose(); } catch (e) {}
          if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove();
          renderer = null;
        }
        if (labelLayer.parentNode) labelLayer.remove();
      }
    };
    containerEl._lwChar3DCleanup = ctrl.destroy;
    return ctrl;
  }

  window.LW = window.LW || {};
  window.LW.char3d = {
    preload: preload,
    loadEmoteClip: loadRawEmoteClip,
    mountPreview: mountPreview,
    mountSquad: mountSquad
  };
})();