/* lobby_char3d.js - Laser Arena AR v3.8.2 (Fixed Arms At Sides via Actual Side-Sign, 360° Squad Swipe Rotation & Calm Breathing Idle/Emotes) */
(function () {
  const CHAR_GLB_PATH = 'models/soldier_alpha.glb';
  const FALLBACK_CHAR_PATHS = ['models/soldier_bravo.glb', 'models/lobby_char.glb'];
  const OPTIONAL_IDLE_ANIM_PATH = 'models/anim_idle.glb';
  const TARGET_HEIGHT = 1.85;

  const animClipCache = {};
  const animLoading = {};
  let charGltfPromise = null;
  let loadedCharPath = CHAR_GLB_PATH;
  let optionalIdleTried = false;

  const BONE_ALIAS_RULES = [
    ['hips', /^(hips|pelvis|root|hip)$/i],
    ['spine', /^(spine|spine01|torso)$/i],
    ['spine1', /^(spine1|spine02|abdomen)$/i],
    ['spine2', /^(spine2|spine03|chest|upperchest)$/i],
    ['neck', /^(neck|neck01)$/i],
    ['head', /^(head|headtop)$/i],
    ['leftshoulder', /^(leftshoulder|lshoulder|lclavicle|claviclel|shoulderl)$/i],
    ['leftarm', /^(leftarm|leftupperarm|lupperarm|upperarml|arml|larm)$/i],
    ['leftforearm', /^(leftforearm|leftlowerarm|llowerarm|forearml|lowerarml|lforearm)$/i],
    ['lefthand', /^(lefthand|lhand|handl)$/i],
    ['rightshoulder', /^(rightshoulder|rshoulder|rclavicle|clavicler|shoulderr)$/i],
    ['rightarm', /^(rightarm|rightupperarm|rupperarm|upperarmr|armr|rarm)$/i],
    ['rightforearm', /^(rightforearm|rightlowerarm|rlowerarm|forearmr|lowerarmr|rforearm)$/i],
    ['righthand', /^(righthand|rhand|handr)$/i],
    ['leftupleg', /^(leftupleg|leftthigh|lthigh|thighl|uplegl|lupleg)$/i],
    ['leftleg', /^(leftleg|leftcalf|leftshin|lcalf|calfl|legl|lleg)$/i],
    ['leftfoot', /^(leftfoot|lfoot|footl)$/i],
    ['rightupleg', /^(rightupleg|rightthigh|rthigh|thighr|uplegr|rupleg)$/i],
    ['rightleg', /^(rightleg|rightcalf|rightshin|rcalf|calfr|legr|rleg)$/i],
    ['rightfoot', /^(rightfoot|rfoot|footr)$/i]
  ];

  function getTHREE() { return window.THREE || null; }

  function parseColorInt(val, fallback) {
    const s = String(val || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return parseInt(s.slice(1), 16);
    if (/^#[0-9a-f]{3}$/i.test(s)) return parseInt(s[1] + s[1] + s[2] + s[2] + s[3] + s[3], 16);
    return fallback || 0x38bdf8;
  }

  function normBoneName(raw) {
    const cleaned = String(raw || '')
      .replace(/^.*\|/, '')
      .replace(/^.*:/, '')
      .replace(/valvebiped[_]?/gi, '')
      .replace(/mixamorig\d*[:_]?/gi, '')
      .replace(/bip0*\d+[_]?/gi, '')
      .replace(/j_bip_/gi, '')
      .replace(/def[-_]?/gi, '')
      .replace(/_?\d+$/g, '')
      .replace(/[^a-z]/gi, '')
      .toLowerCase();
    for (let i = 0; i < BONE_ALIAS_RULES.length; i++) {
      if (BONE_ALIAS_RULES[i][1].test(cleaned)) return BONE_ALIAS_RULES[i][0];
    }
    return cleaned;
  }

  function ensureW3D() {
    if (window.LW && window.LW.w3d && typeof window.LW.w3d.ensureEngine === 'function') return window.LW.w3d.ensureEngine();
    return Promise.resolve(!!(window.THREE && window.THREE.GLTFLoader));
  }

  function tryLoadPath(path) {
    return ensureW3D().then(function (ok) {
      if (!ok || !window.LW || !window.LW.w3d) throw new Error('Engine missing');
      return window.LW.w3d.loadGLB(path);
    });
  }

  function loadCharacterGLTF() {
    if (charGltfPromise) return charGltfPromise;
    const queue = [CHAR_GLB_PATH].concat(FALLBACK_CHAR_PATHS);
    charGltfPromise = (async function () {
      let lastErr = null;
      for (let i = 0; i < queue.length; i++) {
        try {
          const gltf = await tryLoadPath(queue[i]);
          if (gltf && gltf.scene) { loadedCharPath = queue[i]; return gltf; }
        } catch (e) { lastErr = e; }
      }
      charGltfPromise = null;
      throw lastErr || new Error('No soldier GLB loaded');
    })();
    return charGltfPromise;
  }

  function preload() {
    loadCharacterGLTF().catch(function () {});
    if (!optionalIdleTried) {
      optionalIdleTried = true;
      loadRawAnimClip(OPTIONAL_IDLE_ANIM_PATH).catch(function () {});
    }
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

  function classifyEmoteKind(emoteIdOrPath) {
    const s = String(emoteIdOrPath || '').toUpperCase();
    if (s.indexOf('2') !== -1 || s.indexOf('TAUNT') !== -1) return 'TAUNT';
    if (s.indexOf('3') !== -1 || s.indexOf('VICTORY') !== -1) return 'VICTORY';
    return 'WAVE';
  }

  function loadRawAnimClip(urlOrId) {
    const url = resolveEmotePath(urlOrId);
    if (!url) return Promise.resolve(null);
    if (animClipCache[url] !== undefined) return Promise.resolve(animClipCache[url]);
    if (animLoading[url]) return animLoading[url];
    animLoading[url] = ensureW3D().then(function (ok) {
      if (!ok || !window.LW || !window.LW.w3d) return null;
      return window.LW.w3d.loadGLB(url);
    }).then(function (gltf) {
      const clip = (gltf && Array.isArray(gltf.animations) && gltf.animations.length > 0) ? gltf.animations[0] : null;
      animClipCache[url] = clip || null;
      delete animLoading[url];
      return clip || null;
    }).catch(function () {
      animClipCache[url] = null;
      delete animLoading[url];
      return null;
    });
    return animLoading[url];
  }

  function retargetClipToBones(rawClip, boneMap, allowHipYBounce) {
    const THREE = getTHREE();
    if (!rawClip || !THREE) return null;
    const newTracks = [];
    let matchedRotTracks = 0;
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
        matchedRotTracks++;
      } else if (prop === 'position' && normKey === 'hips') {
        const vals = tr.values;
        if (vals && vals.length >= 3) {
          const baseX = targetBone.position.x, baseY = targetBone.position.y, baseZ = targetBone.position.z;
          const srcY0 = vals[1], span = Math.max(0.01, Math.abs(srcY0));
          const maxSafe = allowHipYBounce ? Math.max(0.03, Math.abs(baseY) * 0.1) : 0;
          const out = new Float32Array(vals.length);
          for (let j = 0; j < vals.length; j += 3) {
            const dy = allowHipYBounce ? ((vals[j + 1] - srcY0) * (Math.abs(baseY) / span)) : 0;
            out[j] = baseX;
            out[j + 1] = baseY + Math.max(-maxSafe, Math.min(maxSafe, dy));
            out[j + 2] = baseZ;
          }
          newTracks.push(new THREE.VectorKeyframeTrack(targetBone.name + '.position', tr.times.slice(), out));
        }
      }
    }
    if (matchedRotTracks < 3 || !newTracks.length) return null;
    return new THREE.AnimationClip(rawClip.name || 'anim', rawClip.duration, newTracks);
  }

  // root-लोकल स्पेस में दिशा घुमाएँ — इसलिए फौजी को 360° घुमाने पर भी हाथ कभी उल्टे नहीं मुड़ते!
  function aimLimbRootDir(upperBone, lowerBone, rootObj, dirInRoot) {
    const THREE = getTHREE();
    if (!THREE || !upperBone || !lowerBone || !rootObj) return false;
    rootObj.updateMatrixWorld(true);
    upperBone.updateMatrixWorld(true);
    lowerBone.updateMatrixWorld(true);

    const pUpper = new THREE.Vector3(), pLower = new THREE.Vector3();
    upperBone.getWorldPosition(pUpper);
    lowerBone.getWorldPosition(pLower);
    const curDir = pLower.sub(pUpper);
    if (curDir.lengthSq() < 0.0001) return false;
    curDir.normalize();

    const rootWorldQ = new THREE.Quaternion();
    rootObj.getWorldQuaternion(rootWorldQ);
    const tgtWorld = dirInRoot.clone().normalize().applyQuaternion(rootWorldQ);

    const deltaWorld = new THREE.Quaternion().setFromUnitVectors(curDir, tgtWorld);
    const upperWorldQ = new THREE.Quaternion();
    upperBone.getWorldQuaternion(upperWorldQ);
    const newWorldQ = deltaWorld.multiply(upperWorldQ);
    if (upperBone.parent) {
      const parentWorldQ = new THREE.Quaternion();
      upperBone.parent.getWorldQuaternion(parentWorldQ);
      upperBone.quaternion.copy(parentWorldQ.invert().multiply(newWorldQ));
    } else {
      upperBone.quaternion.copy(newWorldQ);
    }
    upperBone.updateMatrixWorld(true);
    return true;
  }

  // कंधे की असली स्थिति से +1/-1 निकालें ताकि हाथ कभी पीठ के पीछे क्रॉस न हों!
  function getArmSideSigns(boneMap, rootObj) {
    const THREE = getTHREE();
    const out = { left: 1, right: -1 };
    if (!THREE || !rootObj) return out;
    rootObj.updateMatrixWorld(true);
    if (boneMap.leftarm && boneMap.rightarm) {
      const pL = new THREE.Vector3(), pR = new THREE.Vector3();
      boneMap.leftarm.getWorldPosition(pL);
      boneMap.rightarm.getWorldPosition(pR);
      rootObj.worldToLocal(pL);
      rootObj.worldToLocal(pR);
      if (Math.abs(pL.x - pR.x) > 0.01) {
        out.left = pL.x >= pR.x ? 1 : -1;
        out.right = -out.left;
      }
    }
    return out;
  }

  function applyStandingRelaxPose(boneMap, restQuats, rootObj) {
    const THREE = getTHREE();
    if (!THREE || !boneMap || !rootObj) return;
    if (restQuats) {
      Object.keys(restQuats).forEach(function (k) {
        if (boneMap[k]) boneMap[k].quaternion.copy(restQuats[k]);
      });
    }
    const sides = getArmSideSigns(boneMap, rootObj);
    // दोनों हाथ जांघों के ठीक बगल हल्के बाहर की ओर लटकेंगे — कभी पीठ के पीछे नहीं जाएँगे!
    aimLimbRootDir(boneMap.leftarm, boneMap.leftforearm, rootObj, new THREE.Vector3(sides.left * 0.24, -0.96, 0.08));
    aimLimbRootDir(boneMap.rightarm, boneMap.rightforearm, rootObj, new THREE.Vector3(sides.right * 0.24, -0.96, 0.08));
    if (boneMap.leftforearm && boneMap.lefthand) {
      aimLimbRootDir(boneMap.leftforearm, boneMap.lefthand, rootObj, new THREE.Vector3(sides.left * 0.14, -0.97, 0.18));
    }
    if (boneMap.rightforearm && boneMap.righthand) {
      aimLimbRootDir(boneMap.rightforearm, boneMap.righthand, rootObj, new THREE.Vector3(sides.right * 0.14, -0.97, 0.18));
    }
  }

  function applyProceduralEmoteFrame(kind, elapsedSec, boneMap, restQuats, inner, rootObj, baseInnerY) {
    const THREE = getTHREE();
    if (!THREE || !boneMap || !rootObj) return;
    Object.keys(restQuats).forEach(function (k) { if (boneMap[k]) boneMap[k].quaternion.copy(restQuats[k]); });
    const sides = getArmSideSigns(boneMap, rootObj);
    const s = Math.sin(elapsedSec * 7.5);
    const bounce = Math.abs(Math.sin(elapsedSec * 5.2));

    if (kind === 'WAVE') {
      aimLimbRootDir(boneMap.leftarm, boneMap.leftforearm, rootObj, new THREE.Vector3(sides.left * 0.24, -0.96, 0.08));
      aimLimbRootDir(boneMap.rightarm, boneMap.rightforearm, rootObj, new THREE.Vector3(sides.right * 0.72, 0.65, 0.24));
      if (boneMap.rightforearm && boneMap.righthand) {
        aimLimbRootDir(boneMap.rightforearm, boneMap.righthand, rootObj, new THREE.Vector3(sides.right * (0.28 + s * 0.36), 0.90, 0.22));
      }
      inner.position.y = baseInnerY + Math.sin(elapsedSec * 3.8) * 0.015;
    } else if (kind === 'TAUNT') {
      aimLimbRootDir(boneMap.leftarm, boneMap.leftforearm, rootObj, new THREE.Vector3(sides.left * 0.56, -0.15 + s * 0.44, 0.72));
      aimLimbRootDir(boneMap.rightarm, boneMap.rightforearm, rootObj, new THREE.Vector3(sides.right * 0.56, -0.15 - s * 0.44, 0.72));
      if (boneMap.leftforearm && boneMap.lefthand) aimLimbRootDir(boneMap.leftforearm, boneMap.lefthand, rootObj, new THREE.Vector3(sides.left * 0.22, 0.86, 0.44));
      if (boneMap.rightforearm && boneMap.righthand) aimLimbRootDir(boneMap.rightforearm, boneMap.righthand, rootObj, new THREE.Vector3(sides.right * 0.22, 0.86, 0.44));
      inner.position.y = baseInnerY + bounce * 0.045;
    } else {
      aimLimbRootDir(boneMap.leftarm, boneMap.leftforearm, rootObj, new THREE.Vector3(sides.left * (0.54 + Math.sin(elapsedSec * 4.5) * 0.08), 0.82, 0.14));
      aimLimbRootDir(boneMap.rightarm, boneMap.rightforearm, rootObj, new THREE.Vector3(sides.right * (0.54 + Math.sin(elapsedSec * 4.5) * 0.08), 0.82, 0.14));
      if (boneMap.leftforearm && boneMap.lefthand) aimLimbRootDir(boneMap.leftforearm, boneMap.lefthand, rootObj, new THREE.Vector3(sides.left * 0.36, 0.90, 0.18));
      if (boneMap.rightforearm && boneMap.righthand) aimLimbRootDir(boneMap.rightforearm, boneMap.righthand, rootObj, new THREE.Vector3(sides.right * 0.36, 0.90, 0.18));
      inner.position.y = baseInnerY + bounce * 0.06;
    }
  }

  function cloneAndPreserveMaterials(inner, tintHex) {
    const THREE = getTHREE();
    const clonedMats = [], baseColors = [];
    inner.traverse(function (n) {
      if (!n.isMesh) return;
      n.frustumCulled = false;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const nextMats = mats.map(function (m) {
        if (!m || typeof m.clone !== 'function') return m;
        const c = m.clone();
        if (c.color) baseColors.push({ mat: c, base: c.color.clone() });
        clonedMats.push(c); return c;
      });
      n.material = Array.isArray(n.material) ? nextMats : nextMats[0];
    });
    function applyTint(hex) {
      if (!THREE) return;
      if (!hex) { baseColors.forEach(function (e) { e.mat.color.copy(e.base); }); return; }
      let tint = null; try { tint = new THREE.Color(hex); } catch (e) { return; }
      baseColors.forEach(function (e) { e.mat.color.copy(e.base).lerp(tint, 0.24); });
    }
    if (tintHex) applyTint(tintHex);
    return { clonedMats: clonedMats, applyTint: applyTint };
  }

  function disposeGroup(group) {
    if (!group) return;
    if (group.parent) group.parent.remove(group);
    group.traverse(function (n) {
      if (!n.isMesh) return;
      if (n.geometry && n.geometry.dispose) { try { n.geometry.dispose(); } catch (e) {} }
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      mats.forEach(function (m) { if (m && m.dispose) { try { m.dispose(); } catch (e) {} } });
    });
  }

  function buildFallbackActor(tintHex) {
    const THREE = getTHREE();
    const root = new THREE.Group(), body = new THREE.Group();
    const mArmor = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.25 });
    const mSuit = new THREE.MeshStandardMaterial({ color: tintHex ? parseColorInt(tintHex, 0x2a6f97) : 0x2a6f97, roughness: 0.68 });
    const mSkin = new THREE.MeshStandardMaterial({ color: 0xd8b499, roughness: 0.7 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), mSkin); head.position.set(0, 1.62, 0);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mSuit); helm.position.set(0, 1.64, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.22), mSuit); torso.position.set(0, 1.24, 0);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.34, 0.25), mArmor); vest.position.set(0, 1.25, 0);
    const legGeo = new THREE.BoxGeometry(0.14, 0.84, 0.15);
    const legL = new THREE.Mesh(legGeo, mSuit); legL.position.set(-0.1, 0.44, 0);
    const legR = legL.clone(); legR.position.x = 0.1;
    const armGeo = new THREE.BoxGeometry(0.11, 0.54, 0.11);
    const armL = new THREE.Mesh(armGeo, mSuit); armL.position.set(-0.27, 1.18, 0); armL.rotation.z = -0.14;
    const armR = new THREE.Mesh(armGeo, mSuit); armR.position.set(0.27, 1.18, 0); armR.rotation.z = 0.14;
    body.add(head, helm, torso, vest, legL, legR, armL, armR); root.add(body);
    return {
      root: root, isFallback: true,
      update: function (dt, t) { body.position.y = Math.sin(t * 2.0) * 0.01; },
      applyLoadout: function () {}, setTint: function (hex) { if (hex) try { mSuit.color.set(hex); } catch (e) {} },
      playEmote: function () {}, dispose: function () { disposeGroup(root); }
    };
  }

  async function createCharacterActor(loadout, opts) {
    const THREE = getTHREE();
    const o = opts || {};
    let gltf = null;
    try { gltf = await loadCharacterGLTF(); } catch (e) { return buildFallbackActor(o.tintColor || null); }

    const cloneFn = (THREE.SkeletonUtils && typeof THREE.SkeletonUtils.clone === 'function') ? THREE.SkeletonUtils.clone : function (s) { return s.clone(true); };
    const inner = cloneFn(gltf.scene);
    inner.updateMatrixWorld(true);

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

    const matCtrl = cloneAndPreserveMaterials(inner, o.tintColor || null);

    const boneMap = {}, restQuats = {};
    inner.traverse(function (n) {
      if (n.isBone || n.type === 'Bone' || /mixamorig|bip01|valve|arm|leg|spine|hips|head|hand/i.test(n.name || '')) {
        const k = normBoneName(n.name);
        if (k && !boneMap[k]) { boneMap[k] = n; restQuats[k] = n.quaternion.clone(); }
      }
    });

    // दोनों हाथ दोनों साइड में सीधे रिलैक्स करें
    applyStandingRelaxPose(boneMap, restQuats, root);

    const mixer = new THREE.AnimationMixer(inner);
    let idleAction = null, curEmoteAction = null, procEmote = null, emoteEndTimer = null, disposed = false;
    const baseInnerY = inner.position.y;
    const baseSpine = boneMap.spine1 || boneMap.spine || null;
    const baseSpineRotX = baseSpine ? baseSpine.rotation.x : 0;

    loadRawAnimClip(OPTIONAL_IDLE_ANIM_PATH).then(function (rawIdle) {
      if (disposed || !rawIdle || curEmoteAction || procEmote) return;
      const ret = retargetClipToBones(rawIdle, boneMap, false);
      if (!ret) return;
      const act = mixer.clipAction(ret);
      act.setLoop(THREE.LoopRepeat, Infinity);
      act.reset().fadeIn(0.2).play();
      idleAction = act;
    }).catch(function () {});

    function returnToStanding() {
      if (disposed) return;
      procEmote = null;
      if (curEmoteAction) { curEmoteAction.fadeOut(0.2); curEmoteAction = null; }
      inner.position.y = baseInnerY;
      if (idleAction) idleAction.reset().fadeIn(0.2).play();
      else applyStandingRelaxPose(boneMap, restQuats, root);
    }

    function playEmote(emoteIdOrPath) {
      if (disposed) return;
      const kind = classifyEmoteKind(emoteIdOrPath);
      clearTimeout(emoteEndTimer);
      loadRawAnimClip(emoteIdOrPath).then(function (rawClip) {
        if (disposed) return;
        const retargeted = rawClip ? retargetClipToBones(rawClip, boneMap, true) : null;
        if (retargeted) {
          procEmote = null;
          const nextAct = mixer.clipAction(retargeted);
          nextAct.reset(); nextAct.setLoop(THREE.LoopOnce, 1); nextAct.clampWhenFinished = false; nextAct.fadeIn(0.16).play();
          if (curEmoteAction && curEmoteAction !== nextAct) curEmoteAction.fadeOut(0.12);
          else if (idleAction) idleAction.fadeOut(0.14);
          curEmoteAction = nextAct;
          emoteEndTimer = setTimeout(returnToStanding, Math.max(1200, Math.round((retargeted.duration || 2.3) * 1000)));
        } else {
          if (curEmoteAction) { curEmoteAction.fadeOut(0.1); curEmoteAction = null; }
          if (idleAction) idleAction.fadeOut(0.1);
          procEmote = { kind: kind, startMs: performance.now() };
          emoteEndTimer = setTimeout(returnToStanding, 2400);
        }
      }).catch(function () {
        if (disposed) return;
        procEmote = { kind: kind, startMs: performance.now() };
        emoteEndTimer = setTimeout(returnToStanding, 2400);
      });
    }

    return {
      root: root, isFallback: false, modelPath: loadedCharPath,
      update: function (dt, t) {
        if (disposed) return;
        if (procEmote) {
          applyProceduralEmoteFrame(procEmote.kind, Math.max(0, (performance.now() - procEmote.startMs) * 0.001), boneMap, restQuats, inner, root, baseInnerY);
          return;
        }
        if (curEmoteAction || idleAction) mixer.update(dt);
        else {
          const b = Math.sin((t || 0) * 2.0);
          inner.position.y = baseInnerY + b * 0.007;
          if (baseSpine) baseSpine.rotation.x = baseSpineRotX + b * 0.012;
        }
      },
      applyLoadout: function (nextLoadout) { if (nextLoadout && nextLoadout.tintColor) matCtrl.applyTint(nextLoadout.tintColor); },
      setTint: function (hex) { matCtrl.applyTint(hex || null); },
      playEmote: playEmote,
      dispose: function () {
        disposed = true; clearTimeout(emoteEndTimer);
        try { mixer.stopAllAction(); } catch (e) {}
        matCtrl.clonedMats.forEach(function (m) { if (m && m.dispose) { try { m.dispose(); } catch (e) {} } });
      }
    };
  }

  function setupSceneLighting(scene) {
    const THREE = getTHREE();
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.08));
    const key = new THREE.DirectionalLight(0xffffff, 1.25); key.position.set(2.5, 4.2, 3.8); scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.72); rim.position.set(-2.8, 3.2, -3.5); scene.add(rim);
  }

  function createPedestal(radius, colorHex) {
    const THREE = getTHREE();
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, 0.04, 28), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 }));
    disc.position.y = -0.02;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.015, 8, 36), new THREE.MeshBasicMaterial({ color: colorHex || 0x38bdf8, transparent: true, opacity: 0.85 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.004;
    g.add(disc, ring); return g;
  }

  function mountPreview(containerEl, opts) {
    const o = opts || {}; if (!containerEl) return null;
    if (containerEl._lwChar3DCleanup) { try { containerEl._lwChar3DCleanup(); } catch (e) {} }
    let alive = true, renderer = null, scene = null, camera = null, pivot = null, actor = null, animId = null, resizeObs = null, lastW = 0, lastH = 0;
    let pendingLoadout = o.loadout || (window.LW && window.LW.vault ? window.LW.vault.getLoadout() : {}), pendingEmote = o.autoEmote || null;

    function updateSize() {
      if (!renderer || !camera || !containerEl) return false;
      const w = Math.round(containerEl.clientWidth || 0), h = Math.round(containerEl.clientHeight || 0);
      if (w <= 2 || h <= 2) return false;
      if (w !== lastW || h !== lastH) { lastW = w; lastH = h; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
      return true;
    }

    ensureW3D().then(async function (ok) {
      if (!alive || !ok) return;
      const THREE = getTHREE();
      scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
      camera.position.set(0, 1.05, 3.85); camera.lookAt(0, 0.92, 0);
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      } catch (e) { return; }
      setupSceneLighting(scene); pivot = new THREE.Group(); pivot.add(createPedestal(0.58, 0x38bdf8)); scene.add(pivot);
      const canvas = renderer.domElement;
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;';
      containerEl.innerHTML = ''; containerEl.appendChild(canvas);

      if (o.rotatable !== false) {
        let down = false, sx = 0;
        canvas.addEventListener('pointerdown', function (e) { down = true; sx = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} });
        canvas.addEventListener('pointermove', function (e) { if (!down || !pivot) return; pivot.rotation.y += (e.clientX - sx) * 0.015; sx = e.clientX; });
        function endDrag() { down = false; }
        canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
      }
      if (typeof ResizeObserver !== 'undefined') { resizeObs = new ResizeObserver(function () { lastW = 0; lastH = 0; updateSize(); }); resizeObs.observe(containerEl); }

      actor = await createCharacterActor(pendingLoadout, { tintColor: o.tintColor || null });
      if (!alive) { if (actor) actor.dispose(); return; }
      pivot.add(actor.root);
      if (pendingEmote) { const em = pendingEmote; pendingEmote = null; setTimeout(function () { if (alive && actor) actor.playEmote(em); }, 120); }

      let lastT = performance.now();
      function loop(ts) {
        if (!alive) return;
        const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;
        if (actor) actor.update(dt, ts * 0.001);
        if (updateSize()) renderer.render(scene, camera);
        animId = requestAnimationFrame(loop);
      }
      animId = requestAnimationFrame(loop);
    });

    const ctrl = {
      updateLoadout: function (n) { pendingLoadout = n; if (actor) actor.applyLoadout(n); },
      setTint: function (hex) { if (actor && actor.setTint) actor.setTint(hex); },
      playEmote: function (id) { if (actor) actor.playEmote(id); else pendingEmote = id; },
      destroy: function () {
        alive = false; if (animId) cancelAnimationFrame(animId);
        if (resizeObs) { try { resizeObs.disconnect(); } catch (e) {} }
        if (actor) { if (pivot && actor.root) pivot.remove(actor.root); actor.dispose(); actor = null; }
        if (renderer) { try { renderer.dispose(); } catch (e) {} if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove(); renderer = null; }
      }
    };
    containerEl._lwChar3DCleanup = ctrl.destroy;
    return ctrl;
  }

  // होम लॉबी: 1–4 असली फौजी साइड-बाई-साइड + 360° स्वाइप रोटेशन (आप और सभी टीममेट्स साथ घूमते हैं!)
  function mountSquad(containerEl, opts) {
    const o = opts || {}; if (!containerEl) return null;
    if (containerEl._lwChar3DCleanup) { try { containerEl._lwChar3DCleanup(); } catch (e) {} }

    let alive = true, renderer = null, scene = null, camera = null, animId = null, resizeObs = null, lastW = 0, lastH = 0;
    const slots = {};
    let members = Array.isArray(o.members) ? o.members.slice(0, 4) : [];
    const labelLayer = document.createElement('div');
    labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';

    const FORMATION = {
      1: [{ x: 0, z: 0 }],
      2: [{ x: -0.68, z: 0 }, { x: 0.68, z: -0.18 }],
      3: [{ x: 0, z: 0.12 }, { x: -1.05, z: -0.35 }, { x: 1.05, z: -0.35 }],
      4: [{ x: -0.52, z: 0.15 }, { x: 0.52, z: 0.15 }, { x: -1.42, z: -0.45 }, { x: 1.42, z: -0.45 }]
    };

    function rotateAllBy(dx) {
      const delta = dx * 0.014;
      Object.keys(slots).forEach(function (id) {
        if (slots[id] && slots[id].group) slots[id].group.rotation.y += delta;
      });
    }

    function updateCameraForCount(cnt) {
      if (!camera) return;
      camera.position.set(0, 1.15, { 1: 3.7, 2: 4.5, 3: 5.2, 4: 5.9 }[cnt] || 4.5);
      camera.lookAt(0, 0.92, 0);
    }

    function updateSize() {
      if (!renderer || !camera || !containerEl) return false;
      const w = Math.round(containerEl.clientWidth || 0), h = Math.round(containerEl.clientHeight || 0);
      if (w <= 2 || h <= 2) return false;
      if (w !== lastW || h !== lastH) { lastW = w; lastH = h; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
      return true;
    }

    function projectBadges() {
      if (!camera || !containerEl) return;
      const THREE = getTHREE(), w = containerEl.clientWidth, h = containerEl.clientHeight;
      if (w <= 2 || h <= 2) return;
      const v = new THREE.Vector3();
      Object.keys(slots).forEach(function (id) {
        const s = slots[id]; if (!s || !s.badgeEl || !s.group) return;
        v.set(s.group.position.x, 0.04, s.group.position.z); v.project(camera);
        s.badgeEl.style.left = Math.round((v.x * 0.5 + 0.5) * w) + 'px';
        s.badgeEl.style.top = Math.round((-v.y * 0.5 + 0.5) * h + 10) + 'px';
      });
    }

    async function syncSquadMembers(nextMembers) {
      members = Array.isArray(nextMembers) ? nextMembers.slice(0, 4) : [];
      if (!scene || !alive) return;
      const wanted = {}; members.forEach(function (m) { wanted[String(m.id)] = m; });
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
        const m = members[i], id = String(m.id), pos = posList[i] || { x: 0, z: 0 };
        const ringHex = parseColorInt(m.color, 0x38bdf8);
        const tintColor = members.length > 1 ? (m.tintColor || m.color || null) : (m.tintColor || null);
        if (!slots[id]) {
          const THREE = getTHREE(), grp = new THREE.Group();
          grp.position.set(pos.x, 0, pos.z); grp.add(createPedestal(0.46, ringHex)); scene.add(grp);
          const badge = document.createElement('div');
          badge.className = 'lw-squad-3d-name';
          badge.style.cssText = 'position:absolute;transform:translateX(-50%);padding:2px 8px;border-radius:999px;background:rgba(4,13,31,0.78);border:1px solid ' + (m.color || '#38bdf8') + ';color:#f8fafc;font:800 10px/1.3 sans-serif;white-space:nowrap;text-shadow:0 1px 2px #000;';
          badge.textContent = (m.isHost ? '👑 ' : '') + (m.name || 'PLAYER');
          labelLayer.appendChild(badge);
          slots[id] = { group: grp, actor: null, badgeEl: badge };
          const created = await createCharacterActor(m.loadout, { tintColor: tintColor });
          if (!alive || !slots[id]) { if (created) created.dispose(); return; }
          slots[id].actor = created; slots[id].group.add(created.root);
        } else {
          slots[id].group.position.set(pos.x, 0, pos.z);
          slots[id].badgeEl.textContent = (m.isHost ? '👑 ' : '') + (m.name || 'PLAYER');
          if (slots[id].actor && slots[id].actor.setTint) slots[id].actor.setTint(tintColor);
        }
      }
    }

    ensureW3D().then(function (ok) {
      if (!alive || !ok) return;
      const THREE = getTHREE();
      scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1.5, 0.05, 45);
      updateCameraForCount(members.length || 1);
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
      } catch (e) { return; }

      setupSceneLighting(scene);
      // लॉबी में अपने व टीममेट के कैरेक्टर को 360° घुमाने के लिए pointerEvents चालू
      containerEl.style.pointerEvents = 'auto';
      const canvas = renderer.domElement;
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:auto;touch-action:none;cursor:grab;';
      containerEl.innerHTML = ''; containerEl.appendChild(canvas); containerEl.appendChild(labelLayer);

      let dragging = false, sx = 0;
      canvas.addEventListener('pointerdown', function (e) { dragging = true; sx = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} });
      canvas.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        const rot = window.innerHeight > window.innerWidth;
        const cur = rot ? e.clientY : e.clientX;
        const dx = rot ? (cur - sx) : (e.clientX - sx);
        rotateAllBy(dx);
        sx = e.clientX;
      });
      function stopDrag() { dragging = false; }
      canvas.addEventListener('pointerup', stopDrag); canvas.addEventListener('pointercancel', stopDrag);

      if (typeof ResizeObserver !== 'undefined') { resizeObs = new ResizeObserver(function () { lastW = 0; lastH = 0; updateSize(); }); resizeObs.observe(containerEl); }
      syncSquadMembers(members);

      let lastT = performance.now();
      function loop(ts) {
        if (!alive) return;
        const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;
        const t = ts * 0.001;
        Object.keys(slots).forEach(function (id) { if (slots[id].actor) slots[id].actor.update(dt, t); });
        if (updateSize()) { renderer.render(scene, camera); projectBadges(); }
        animId = requestAnimationFrame(loop);
      }
      animId = requestAnimationFrame(loop);
    });

    const ctrl = {
      setSquad: function (nextMembers) { syncSquadMembers(nextMembers); },
      rotateBy: rotateAllBy,
      updateMemberLoadout: function (id, loadout) { const s = slots[String(id)]; if (s && s.actor) s.actor.applyLoadout(loadout); },
      playEmoteFor: function (id, emoteId) { const s = slots[String(id)]; if (s && s.actor) s.actor.playEmote(emoteId); },
      destroy: function () {
        alive = false; if (animId) cancelAnimationFrame(animId);
        if (resizeObs) { try { resizeObs.disconnect(); } catch (e) {} }
        Object.keys(slots).forEach(function (id) {
          const s = slots[id]; if (s.actor) s.actor.dispose();
          if (s.group && s.group.parent) s.group.parent.remove(s.group);
          if (s.badgeEl && s.badgeEl.parentNode) s.badgeEl.remove();
          delete slots[id];
        });
        if (renderer) { try { renderer.dispose(); } catch (e) {} if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove(); renderer = null; }
        if (labelLayer.parentNode) labelLayer.remove();
      }
    };
    containerEl._lwChar3DCleanup = ctrl.destroy;
    return ctrl;
  }

  window.LW = window.LW || {};
  window.LW.char3d = {
    preload: preload,
    loadEmoteClip: loadRawAnimClip,
    loadAnimClip: loadRawAnimClip,
    getPrimaryModelPath: function () { return loadedCharPath; },
    mountPreview: mountPreview,
    mountSquad: mountSquad
  };
})();