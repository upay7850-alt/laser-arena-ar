/* weapon3d.js - Laser Arena AR v3.8.2 (Exact Barrel Bore Hole Tracer with Zero Gap, Outlier-Safe Solaris Bounding Box & Multi-Tone PBR Finish) */
(function () {
  const THREE_CDN = 'https:' + '//cdn.jsdelivr.net/npm/three@0.128.0';
  const DRACO_DECODER_PATH = THREE_CDN + '/examples/js/libs/draco/gltf/';

  let enginePromise = null;
  const gltfCache = {};
  const gltfLoading = {};
  const thumbCache = {};
  const thumbQueue = [];
  let thumbWorkerActive = false;
  let thumbRenderer = null;
  let dracoLoaderInstance = null;

  let cibDisableDepth = 0;
  let cibHadOrig = false;
  let cibOrigFn = null;

  const MULTI_TONE_SKINS = {
    MASTERY: {
      slide: 0xdbeafe, slideStr: 0.58,
      barrel: 0x38bdf8, barrelStr: 0.72,
      trig: 0xf8fafc, trigStr: 0.78,
      glowCol: 0x0ea5e9, glowAmt: 0.14
    },
    CARBON_WEAVE: {
      slide: 0x475569, slideStr: 0.52,
      barrel: 0xef4444, barrelStr: 0.78,
      trig: 0xfacc15, trigStr: 0.72,
      glowCol: 0x7f1d1d, glowAmt: 0.08
    },
    ARCTIC_SHIFT: {
      slide: 0xe2e8f0, slideStr: 0.62,
      barrel: 0x38bdf8, barrelStr: 0.70,
      trig: 0x94a3b8, trigStr: 0.68,
      glowCol: 0x0284c7, glowAmt: 0.08
    },
    LAVA_CORE: {
      slide: 0x334155, slideStr: 0.48,
      barrel: 0xf97316, barrelStr: 0.80,
      trig: 0xfacc15, trigStr: 0.82,
      glowCol: 0xc2410c, glowAmt: 0.18
    },
    SURVEY: {
      slide: 0x65a30d, slideStr: 0.46,
      barrel: 0xeab308, barrelStr: 0.72,
      trig: 0xd9f99d, trigStr: 0.70,
      glowCol: 0x365314, glowAmt: 0.06
    },
    SCOUT_CAMO: {
      slide: 0x3f6212, slideStr: 0.48,
      barrel: 0xd97706, barrelStr: 0.68,
      trig: 0x84cc16, trigStr: 0.72,
      glowCol: 0x1a2e05, glowAmt: 0.05
    },
    RECON_MATTE: {
      slide: 0x64748b, slideStr: 0.45,
      barrel: 0x22d3ee, barrelStr: 0.76,
      trig: 0xf472b6, trigStr: 0.72,
      glowCol: 0x0891b2, glowAmt: 0.14
    },
    GLOWTIDE: {
      slide: 0x99f6e4, slideStr: 0.50,
      barrel: 0xf472b6, barrelStr: 0.78,
      trig: 0xfacc15, trigStr: 0.80,
      glowCol: 0x14b8a6, glowAmt: 0.16
    }
  };

  function acquireTextureLoaderGuard() {
    if (cibDisableDepth === 0) {
      cibHadOrig = 'createImageBitmap' in window;
      cibOrigFn = window.createImageBitmap;
      try { window.createImageBitmap = undefined; } catch (e) {}
    }
    cibDisableDepth++;
  }

  function releaseTextureLoaderGuard() {
    if (cibDisableDepth <= 0) return;
    cibDisableDepth--;
    if (cibDisableDepth === 0) {
      try {
        if (cibHadOrig) window.createImageBitmap = cibOrigFn;
        else delete window.createImageBitmap;
      } catch (e) {}
    }
  }

  function escText(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[data-lw-dyn="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') return resolve();
        if (existing.getAttribute('data-error') === '1') return reject(new Error('Script failed: ' + src));
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src; s.async = true; s.setAttribute('data-lw-dyn', src);
      s.onload = function () { s.setAttribute('data-loaded', '1'); resolve(); };
      s.onerror = function (err) { s.setAttribute('data-error', '1'); reject(err); };
      document.head.appendChild(s);
    });
  }

  function ensureEngine() {
    if (window.THREE && window.THREE.GLTFLoader && window.THREE.DRACOLoader && window.THREE.SkeletonUtils) {
      return Promise.resolve(true);
    }
    if (enginePromise) return enginePromise;

    enginePromise = (async function () {
      try {
        if (!window.THREE) await loadScriptOnce(THREE_CDN + '/build/three.min.js');
        if (window.THREE && !window.THREE.GLTFLoader) await loadScriptOnce(THREE_CDN + '/examples/js/loaders/GLTFLoader.js');
        if (window.THREE && !window.THREE.DRACOLoader) {
          try { await loadScriptOnce(THREE_CDN + '/examples/js/loaders/DRACOLoader.js'); } catch (drErr) {}
        }
        if (window.THREE && !window.THREE.SkeletonUtils) {
          try { await loadScriptOnce(THREE_CDN + '/examples/js/utils/SkeletonUtils.js'); } catch (skErr) {}
        }
        const ok = !!(window.THREE && window.THREE.GLTFLoader);
        if (!ok || !window.THREE.DRACOLoader || !window.THREE.SkeletonUtils) enginePromise = null;
        return ok;
      } catch (e) {
        enginePromise = null;
        return false;
      }
    })();
    return enginePromise;
  }

  function preloadEngine() { ensureEngine(); }

  function getGLTFLoader() {
    const THREE = window.THREE;
    const loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      try {
        if (!dracoLoaderInstance) {
          dracoLoaderInstance = new THREE.DRACOLoader();
          dracoLoaderInstance.setDecoderPath(DRACO_DECODER_PATH);
        }
        loader.setDRACOLoader(dracoLoaderInstance);
      } catch (e) {}
    }
    return loader;
  }

  function validateGLBBuffer(buf, url) {
    if (!buf || buf.byteLength < 12) throw new Error('Empty/corrupt GLB (' + (buf ? buf.byteLength : 0) + ' B)');
    const view = new DataView(buf);
    const head4 = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    if (head4 === 'glTF') {
      if (view.getUint32(4, true) !== 2) throw new Error('Unsupported GLB version');
      if (view.getUint32(8, true) > buf.byteLength) throw new Error('Truncated GLB');
      return;
    }
    let headStr = '';
    for (let i = 0; i < Math.min(24, buf.byteLength); i++) headStr += String.fromCharCode(view.getUint8(i));
    if (/^\s*<(!do|htm)/i.test(headStr)) throw new Error('HTML page returned (404)');
    if (/^\s*\{/.test(headStr)) return;
    throw new Error('Invalid GLB header: ' + url);
  }

  function formatParseError(err, url) {
    if (err && err.target && err.target.tagName === 'IMG') return 'Image texture decode error';
    const raw = (err && err.message) ? String(err.message) : '';
    if (!raw) return 'Texture/Model decode error: ' + url;
    if (/meshopt/i.test(raw)) return 'Meshopt GLB unsupported';
    if (/ktx2|basisu/i.test(raw)) return 'KTX2 texture unsupported';
    return raw;
  }

  function parseWithTextureLoader(buf, basePath, url) {
    return new Promise(function (resolve, reject) {
      const loader = getGLTFLoader();
      let settled = false;
      acquireTextureLoaderGuard();
      function finish(fn, val) {
        if (settled) return;
        settled = true;
        releaseTextureLoaderGuard();
        fn(val);
      }
      try {
        loader.parse(buf, basePath, function (gltf) { finish(resolve, gltf); }, function (err) { finish(reject, new Error(formatParseError(err, url))); });
      } catch (syncErr) { finish(reject, new Error(formatParseError(syncErr, url))); }
    });
  }

  function stripBrokenGLBImages(buf) {
    try {
      if (typeof TextDecoder === 'undefined' || typeof TextEncoder === 'undefined') return null;
      if (!buf || buf.byteLength < 20) return null;
      const view = new DataView(buf);
      if (view.getUint32(0, true) !== 0x46546C67 || view.getUint32(4, true) !== 2) return null;
      const jsonLen = view.getUint32(12, true);
      if (view.getUint32(16, true) !== 0x4E4F534A || 20 + jsonLen > buf.byteLength) return null;
      const json = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf, 20, jsonLen)));
      if (Array.isArray(json.materials)) {
        json.materials.forEach(function (m) {
          if (!m) return;
          if (m.pbrMetallicRoughness) {
            delete m.pbrMetallicRoughness.baseColorTexture;
            delete m.pbrMetallicRoughness.metallicRoughnessTexture;
            if (!m.pbrMetallicRoughness.baseColorFactor) m.pbrMetallicRoughness.baseColorFactor = [0.22, 0.25, 0.30, 1];
          } else {
            m.pbrMetallicRoughness = { baseColorFactor: [0.22, 0.25, 0.30, 1], metallicFactor: 0.45, roughnessFactor: 0.42 };
          }
          delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
        });
      }
      delete json.textures; delete json.images; delete json.samplers;
      const newJsonRaw = new TextEncoder().encode(JSON.stringify(json));
      const paddedJsonLen = (newJsonRaw.length + 3) & ~3;
      const binTail = new Uint8Array(buf, 20 + jsonLen);
      const totalLen = 12 + 8 + paddedJsonLen + binTail.length;
      const out = new Uint8Array(totalLen);
      const outView = new DataView(out.buffer);
      outView.setUint32(0, 0x46546C67, true); outView.setUint32(4, 2, true); outView.setUint32(8, totalLen, true);
      outView.setUint32(12, paddedJsonLen, true); outView.setUint32(16, 0x4E4F534A, true);
      out.set(newJsonRaw, 20);
      for (let i = newJsonRaw.length; i < paddedJsonLen; i++) out[20 + i] = 0x20;
      if (binTail.length > 0) out.set(binTail, 20 + paddedJsonLen);
      return out.buffer;
    } catch (e) { return null; }
  }

  function clearGLBCache(url) {
    if (url) { delete gltfCache[url]; delete gltfLoading[url]; }
    else {
      Object.keys(gltfCache).forEach(function (k) { delete gltfCache[k]; });
      Object.keys(gltfLoading).forEach(function (k) { delete gltfLoading[k]; });
    }
  }

  function loadGLBSingle(url) {
    if (gltfCache[url]) return Promise.resolve(gltfCache[url]);
    if (gltfLoading[url]) return gltfLoading[url];
    gltfLoading[url] = ensureEngine().then(async function (ok) {
      if (!ok) throw new Error('Three.js not loaded');
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status + ' (' + url + ')');
      const buf = await res.arrayBuffer();
      validateGLBBuffer(buf, url);
      const slashIdx = url.lastIndexOf('/');
      const basePath = slashIdx >= 0 ? url.substring(0, slashIdx + 1) : './';
      try {
        const gltf = await parseWithTextureLoader(buf, basePath, url);
        gltfCache[url] = gltf;
        return gltf;
      } catch (parseErr) {
        const msg = parseErr && parseErr.message ? String(parseErr.message) : '';
        if (!/meshopt|dracoloader missing/i.test(msg)) {
          const stripped = stripBrokenGLBImages(buf);
          if (stripped) {
            const gltfClean = await parseWithTextureLoader(stripped, basePath, url);
            gltfCache[url] = gltfClean;
            return gltfClean;
          }
        }
        throw parseErr;
      }
    }).catch(function (err) {
      delete gltfLoading[url];
      throw err;
    }).then(function (gltf) {
      delete gltfLoading[url];
      return gltf;
    });
    return gltfLoading[url];
  }

  async function loadGLB(url, fallbackUrl) {
    try { return await loadGLBSingle(url); }
    catch (e1) {
      if (fallbackUrl) {
        try { return await loadGLBSingle(fallbackUrl); } catch (e2) { throw e1; }
      }
      throw e1;
    }
  }

  function getWeaponGLBPath(weaponId) {
    const id = String(weaponId || 'spark9').toLowerCase();
    const mapped = (window.LW && window.LW.weapons && window.LW.weapons.MODEL_PATHS && window.LW.weapons.MODEL_PATHS[id]) || null;
    return { primary: mapped || ('models/' + id + '.glb'), fallback: null };
  }

  function createStudioEnvironment(renderer, scene, exposure) {
    const THREE = window.THREE;
    if (!renderer || !scene || !THREE.PMREMGenerator) return null;
    try {
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = exposure || 1.04;
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const ctx = c.getContext('2d');
      const sky = ctx.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#cbd5e1'); sky.addColorStop(0.35, '#64748b');
      sky.addColorStop(0.65, '#334155'); sky.addColorStop(1, '#0f172a');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(60, 24, 140, 32); ctx.fillRect(310, 28, 130, 30);
      ctx.fillStyle = '#7dd3fc'; ctx.fillRect(14, 108, 70, 24); ctx.fillRect(425, 108, 70, 24);
      const tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.encoding = THREE.sRGBEncoding;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(tex);
      scene.environment = rt.texture;
      tex.dispose(); pmrem.dispose();
      return rt;
    } catch (e) { return null; }
  }

  function addStudioLights(scene, intensityScale) {
    const THREE = window.THREE;
    const k = intensityScale || 1;
    const amb = new THREE.AmbientLight(0xffffff, 0.45 * k);
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.58 * k);
    const key = new THREE.DirectionalLight(0xffffff, 1.18 * k); key.position.set(5, 7, 6);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.54 * k); fill.position.set(-6, 3, 5);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65 * k); rim.position.set(0, 4, -6);
    scene.add(amb, hemi, key, fill, rim);
  }

  function brightenModel(root) {
    if (!root) return;
    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const cloned = mats.map(function (m) {
        const cm = m.clone();
        if (typeof cm.envMapIntensity === 'number') cm.envMapIntensity = 0.68;
        if (cm.map) {
          if (typeof cm.metalness === 'number') cm.metalness = Math.min(cm.metalness, 0.68);
          if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.28);
        } else {
          if (typeof cm.metalness === 'number') cm.metalness = Math.min(cm.metalness, 0.55);
          if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.32);
          if (cm.color) {
            const lum = cm.color.r * 0.299 + cm.color.g * 0.587 + cm.color.b * 0.114;
            if (lum < 0.06) cm.color.setHex(0x283240);
          }
        }
        cm.needsUpdate = true;
        return cm;
      });
      node.material = Array.isArray(node.material) ? cloned : cloned[0];
    });
  }

  function applyFinishToModel(root, finishId, optionalNormBox) {
    const THREE = window.THREE;
    if (!root || !THREE || !finishId || finishId === 'FACTORY') return null;
    const spec = MULTI_TONE_SKINS[finishId];
    if (!spec) return null;

    root.updateMatrixWorld(true);
    const invRootMat = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const box = (optionalNormBox && !optionalNormBox.isEmpty())
      ? optionalNormBox.clone()
      : new THREE.Box3().setFromObject(root);
    const minVec = box.min.clone();
    const maxVec = box.max.clone();

    const colSlide = new THREE.Color(spec.slide);
    const colBarrel = new THREE.Color(spec.barrel);
    const colTrig = new THREE.Color(spec.trig);
    const colGlow = new THREE.Color(spec.glowCol);

    let meshCounter = 0;

    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const myIdx = meshCounter++;
      const meshToWrap = new THREE.Matrix4().multiplyMatrices(invRootMat, node.matrixWorld);
      const mats = Array.isArray(node.material) ? node.material : [node.material];

      mats.forEach(function (m, mIdx) {
        if (!m || !m.isMeshStandardMaterial) return;
        const mName = String((m.name || '') + ' ' + (node.name || '')).toLowerCase();
        const isGripOrFrame = /grip|handle|stock|frame|lower|body/.test(mName);
        if (isGripOrFrame) {
          if (typeof m.roughness === 'number') m.roughness = Math.max(m.roughness, 0.45);
          m.needsUpdate = true;
          return;
        }

        if (typeof m.metalness === 'number') m.metalness = Math.max(m.metalness, 0.56);
        if (typeof m.roughness === 'number') m.roughness = Math.min(m.roughness, 0.34);

        const cacheKey = 'lw_mt_' + finishId + '_' + myIdx + '_' + mIdx;
        m.customProgramCacheKey = function () { return cacheKey; };
        m.onBeforeCompile = function (shader) {
          shader.uniforms.uLwToWrap = { value: meshToWrap };
          shader.uniforms.uLwMin = { value: minVec };
          shader.uniforms.uLwMax = { value: maxVec };
          shader.uniforms.uColSlide = { value: colSlide };
          shader.uniforms.uColBarrel = { value: colBarrel };
          shader.uniforms.uColTrig = { value: colTrig };
          shader.uniforms.uColGlow = { value: colGlow };
          shader.uniforms.uStrSlide = { value: spec.slideStr };
          shader.uniforms.uStrBarrel = { value: spec.barrelStr };
          shader.uniforms.uStrTrig = { value: spec.trigStr };
          shader.uniforms.uGlowAmt = { value: spec.glowAmt };

          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nuniform mat4 uLwToWrap;\nvarying vec3 vLwGunPos;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLwGunPos = (uLwToWrap * vec4(transformed, 1.0)).xyz;');

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\n' +
              'uniform vec3 uLwMin;\nuniform vec3 uLwMax;\n' +
              'uniform vec3 uColSlide;\nuniform vec3 uColBarrel;\nuniform vec3 uColTrig;\nuniform vec3 uColGlow;\n' +
              'uniform float uStrSlide;\nuniform float uStrBarrel;\nuniform float uStrTrig;\nuniform float uGlowAmt;\n' +
              'varying vec3 vLwGunPos;'
            )
            .replace(
              '#include <map_fragment>',
              '#include <map_fragment>\n' +
              'vec3 _lwN = clamp((vLwGunPos - uLwMin) / max(uLwMax - uLwMin, vec3(0.001)), 0.0, 1.0);\n' +
              'float _lwLum = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.06, 1.0);\n' +
              'float _lwShade = mix(0.60, 1.32, _lwLum);\n' +
              'float _lwBarrel = smoothstep(0.73, 0.84, _lwN.z) * smoothstep(0.42, 0.58, _lwN.y);\n' +
              'float _lwSlide  = smoothstep(0.61, 0.71, _lwN.y) * (1.0 - _lwBarrel * 0.75);\n' +
              'float _lwTrig   = (1.0 - smoothstep(0.0, 0.12, abs(_lwN.z - 0.54))) * (1.0 - smoothstep(0.0, 0.11, abs(_lwN.y - 0.44)));\n' +
              'diffuseColor.rgb = mix(diffuseColor.rgb, uColSlide  * _lwShade, _lwSlide  * uStrSlide);\n' +
              'diffuseColor.rgb = mix(diffuseColor.rgb, uColBarrel * _lwShade, _lwBarrel * uStrBarrel);\n' +
              'diffuseColor.rgb = mix(diffuseColor.rgb, uColTrig   * _lwShade, _lwTrig   * uStrTrig);'
            )
            .replace(
              '#include <emissivemap_fragment>',
              '#include <emissivemap_fragment>\n' +
              'float _lwEG = (smoothstep(0.78, 0.90, _lwN.z) * smoothstep(0.46, 0.62, _lwN.y)) + (_lwTrig * 0.65);\n' +
              'totalEmissiveRadiance += uColGlow * clamp(_lwEG, 0.0, 1.0) * uGlowAmt;'
            );
        };
        m.needsUpdate = true;
      });
    });

    return null;
  }

  // केवल वैध मेशेस से सटीक टाइट बाउंड्स निकालें (SOLARIS जैसे आउटलायर्स / भटके वर्टेक्स खत्म!)
  function computeStrictMeshBounds(rootObj) {
    const THREE = window.THREE;
    const box = new THREE.Box3();
    let meshFound = false;
    rootObj.traverse(function (node) {
      if (!node.isMesh || !node.geometry) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      const geomBox = node.geometry.boundingBox;
      if (!geomBox || geomBox.isEmpty()) return;
      const sz = geomBox.getSize(new THREE.Vector3());
      if (sz.length() < 0.001 || sz.length() > 500) return;
      const mBox = geomBox.clone().applyMatrix4(node.matrixWorld);
      if (meshFound) box.union(mBox);
      else { box.copy(mBox); meshFound = true; }
    });
    return meshFound ? box : new THREE.Box3().setFromObject(rootObj);
  }

  function analyzeAndStandardizeWeapon(rawScene, targetLength) {
    const THREE = window.THREE;
    const inner = rawScene.clone(true);
    brightenModel(inner);

    const gLen = new THREE.Group();
    gLen.add(inner);
    gLen.updateMatrixWorld(true);
    let box = computeStrictMeshBounds(gLen);
    let size = box.getSize(new THREE.Vector3());

    if (size.x >= size.y && size.x > size.z * 1.1) gLen.rotation.y = Math.PI / 2;
    else if (size.y > size.x && size.y > size.z * 1.1) gLen.rotation.x = Math.PI / 2;

    const gRoll = new THREE.Group();
    gRoll.add(gLen);
    gRoll.updateMatrixWorld(true);
    box = computeStrictMeshBounds(gRoll);
    size = box.getSize(new THREE.Vector3());

    if (size.x > size.y * 1.15) {
      gRoll.rotation.z = Math.PI / 2;
      gRoll.updateMatrixWorld(true);
    }

    const vTmp = new THREE.Vector3();
    box = computeStrictMeshBounds(gRoll);
    const midY = (box.min.y + box.max.y) * 0.5;
    let sumY = 0, cntY = 0;
    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 900));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        sumY += vTmp.y; cntY++;
      }
    });
    if (cntY > 0 && (sumY / cntY) < midY) {
      gRoll.rotation.z += Math.PI;
      gRoll.updateMatrixWorld(true);
    }

    const gFlip = new THREE.Group();
    gFlip.add(gRoll);
    gFlip.updateMatrixWorld(true);
    box = computeStrictMeshBounds(gFlip);
    size = box.getSize(new THREE.Vector3());
    const sliceDepth = Math.max(0.001, size.z) * 0.22;
    let minEndMinY = Infinity, minEndMaxY = -Infinity, minEndCnt = 0;
    let maxEndMinY = Infinity, maxEndMaxY = -Infinity, maxEndCnt = 0;

    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 900));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (vTmp.z <= box.min.z + sliceDepth) {
          if (vTmp.y < minEndMinY) minEndMinY = vTmp.y;
          if (vTmp.y > minEndMaxY) minEndMaxY = vTmp.y;
          minEndCnt++;
        }
        if (vTmp.z >= box.max.z - sliceDepth) {
          if (vTmp.y < maxEndMinY) maxEndMinY = vTmp.y;
          if (vTmp.y > maxEndMaxY) maxEndMaxY = vTmp.y;
          maxEndCnt++;
        }
      }
    });

    if (minEndCnt > 0 && maxEndCnt > 0 && (minEndMaxY - minEndMinY) < (maxEndMaxY - maxEndMinY) * 0.88) {
      gFlip.rotation.y = Math.PI;
      gFlip.updateMatrixWorld(true);
    }

    box = computeStrictMeshBounds(gFlip);
    const center = box.getCenter(new THREE.Vector3());
    size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = (targetLength || 2.15) / maxDim;

    gFlip.position.sub(center);
    const normWrap = new THREE.Group();
    normWrap.add(gFlip);
    normWrap.scale.setScalar(scale);
    normWrap.updateMatrixWorld(true);

    let normBox = computeStrictMeshBounds(normWrap);
    const normCenter = normBox.getCenter(new THREE.Vector3());
    normWrap.position.sub(normCenter);
    normWrap.updateMatrixWorld(true);
    normBox = computeStrictMeshBounds(normWrap);

    const normSize = normBox.getSize(new THREE.Vector3());
    const tipZThresh = normBox.max.z - normSize.z * 0.08;

    // आयरन साइट को छोड़कर ठीक बैरल के गोल छेद (Bore Hole) के वर्टेक्स का औसत निकालें
    let tipSumX = 0, tipSumY = 0, tipCnt = 0;
    const boreMinY = normBox.min.y + normSize.y * 0.36;
    const boreMaxY = normBox.max.y - normSize.y * 0.22; // आयरन साइट का ऊपरी हिस्सा फ़िल्टर!

    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 900));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (vTmp.z >= tipZThresh && vTmp.y >= boreMinY && vTmp.y <= boreMaxY) {
          tipSumX += vTmp.x; tipSumY += vTmp.y; tipCnt++;
        }
      }
    });

    const invS = 1 / scale;
    const muzzleX = (tipCnt > 0 ? (tipSumX / tipCnt) : 0) * invS;
    // यदि वर्टेक्स न मिलें तो बैरल बोर का सटीक केंद्र
    const muzzleY = (tipCnt > 0 ? (tipSumY / tipCnt) : (normBox.min.y + normSize.y * 0.52)) * invS;
    const muzzleZ = normBox.max.z * invS;

    const localNormBox = new THREE.Box3(
      normBox.min.clone().sub(normWrap.position).multiplyScalar(invS),
      normBox.max.clone().sub(normWrap.position).multiplyScalar(invS)
    );

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(muzzleX, muzzleY, muzzleZ);
    normWrap.add(muzzleAnchor);

    return {
      normWrap: normWrap,
      normBox: localNormBox,
      muzzleAnchor: muzzleAnchor,
      anchors: {
        muzzle: new THREE.Vector3(muzzleX, muzzleY, muzzleZ),
        charm: new THREE.Vector3((normSize.x * 0.54) * invS, (muzzleY - normSize.y * 0.14) * invS, (-normSize.z * 0.14) * invS),
        u: invS
      }
    };
  }

  function buildOptionalCharm(normWrap, anchors, charmId) {
    if (!charmId) return null;
    const THREE = window.THREE;
    const u = anchors.u;
    const charmColors = { DOG_TAG: 0x94a3b8, HEX_NUT: 0x64748b, DICE: 0xf8fafc, BULLET: 0xd97706, STAR: 0x38bdf8, BOLT: 0x22d3ee, PROP: 0x2dd4bf, CROWN: 0xfacc15 };
    const cc = charmColors[charmId] || 0x38bdf8;
    const charmPivot = new THREE.Group();
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008 * u, 0.008 * u, 0.08 * u, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.7 })
    );
    chain.userData._lwOwnGeo = true; chain.position.y = -0.04 * u; charmPivot.add(chain);
    const body = new THREE.Mesh(
      charmId === 'DICE' ? new THREE.BoxGeometry(0.075 * u, 0.075 * u, 0.075 * u) : new THREE.OctahedronGeometry(0.055 * u, 0),
      new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.5 })
    );
    body.userData._lwOwnGeo = true; body.position.y = -0.105 * u; charmPivot.add(body);
    charmPivot.position.copy(anchors.charm); normWrap.add(charmPivot);
    return charmPivot;
  }

  async function buildWeaponRig(weaponId, opts) {
    const o = opts || {};
    const ok = await ensureEngine();
    if (!ok) return null;
    const paths = getWeaponGLBPath(weaponId);
    const gltf = await loadGLB(paths.primary, paths.fallback);
    const std = analyzeAndStandardizeWeapon(gltf.scene, o.targetLength || 2.15);
    applyFinishToModel(std.normWrap, o.finish || 'FACTORY', std.normBox);
    const charmPivot = buildOptionalCharm(std.normWrap, std.anchors, o.charm);

    return {
      group: std.normWrap,
      anchors: std.anchors,
      muzzleAnchor: std.muzzleAnchor,
      charmPivot: charmPivot,
      dispose: function () {
        const disposedMats = new Set();
        std.normWrap.traverse(function (n) {
          if (!n.isMesh) return;
          if (n.userData && n.userData._lwOwnGeo && n.geometry && n.geometry.dispose) {
            try { n.geometry.dispose(); } catch (e) {}
          }
          if (n.material) {
            const ms = Array.isArray(n.material) ? n.material : [n.material];
            ms.forEach(function (m) {
              if (!m || disposedMats.has(m)) return;
              disposedMats.add(m);
              try { m.dispose(); } catch (e) {}
            });
          }
        });
      }
    };
  }

  function fitCameraToObject(camera, obj, padding) {
    const THREE = window.THREE;
    if (!camera || !obj || !THREE) return;
    obj.updateMatrixWorld(true);
    const box = computeStrictMeshBounds(obj);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const pad = padding || 1.16;
    const aspect = Math.max(0.35, camera.aspect || 1.5);
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const halfTanV = Math.max(0.05, Math.tan(vFov * 0.5));
    const halfTanH = Math.max(0.05, halfTanV * aspect);
    const distV = (Math.max(0.1, size.y) * 0.5) / halfTanV;
    const distH = (Math.max(0.1, size.x) * 0.5) / halfTanH;
    const dist = Math.max(distV, distH) * pad + Math.max(0.1, size.z) * 0.54;
    camera.near = 0.02;
    camera.far = Math.max(60, dist + Math.max(size.x, size.y, size.z) * 4);
    camera.updateProjectionMatrix();
    camera.position.set(center.x, center.y, center.z + Math.max(0.6, dist));
    camera.lookAt(center);
  }

  function mountViewer(containerEl, opts) {
    const o = opts || {};
    if (!containerEl) return null;
    if (containerEl._lwCleanup3D) { try { containerEl._lwCleanup3D(); } catch (e) {} }
    containerEl.innerHTML = '<div class="lw-3d-loader"><div class="lw-3d-spinner"></div><div class="lw-3d-loader-txt">LOADING 3D...</div></div>';

    let isAlive = true, renderer = null, envRT = null, scene = null, camera = null, pivot = null, activeRig = null, animId = null, resizeObs = null;
    let lastW = 0, lastH = 0, needsRefit = false;
    const activeBeams = [];
    let curWeaponId = o.weaponId || 'spark9', curFinish = o.finish || 'FACTORY', curParts = o.parts || {}, curCharm = o.charm || null, loadTicket = 0;

    function updateSize() {
      if (!renderer || !camera || !containerEl) return false;
      const w = Math.round(containerEl.clientWidth || 0), h = Math.round(containerEl.clientHeight || 0);
      if (w <= 4 || h <= 4) return false;
      if (w !== lastW || h !== lastH) {
        lastW = w; lastH = h;
        camera.aspect = w / h; camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        needsRefit = true;
      }
      return true;
    }

    function refitNow() {
      if (!isAlive || !camera || !pivot || !activeRig) return;
      updateSize();
      if (lastW > 4 && lastH > 4) { fitCameraToObject(camera, pivot, o.fillPadding || 1.16); needsRefit = false; }
    }

    async function loadCurrentWeapon() {
      const myTicket = ++loadTicket;
      const loaderEl = containerEl.querySelector('.lw-3d-loader');
      if (loaderEl) { loaderEl.innerHTML = '<div class="lw-3d-spinner"></div><div class="lw-3d-loader-txt">LOADING 3D...</div>'; loaderEl.style.display = 'flex'; }
      const ok = await ensureEngine();
      if (!ok || !isAlive || myTicket !== loadTicket) return;
      const THREE = window.THREE;
      if (!renderer) {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(36, 1.6, 0.02, 60);
        try {
          renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
        } catch (err) { return; }
        envRT = createStudioEnvironment(renderer, scene, 1.04);
        addStudioLights(scene, 1.0);
        pivot = new THREE.Group();
        pivot.rotation.y = o.initialYaw !== undefined ? o.initialYaw : -Math.PI / 2.25;
        pivot.rotation.x = o.initialPitch !== undefined ? o.initialPitch : 0.06;
        scene.add(pivot);
        renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;';
        containerEl.appendChild(renderer.domElement);

        let down = false, sx = 0, sy = 0, moved = false;
        renderer.domElement.addEventListener('pointerdown', function (e) { down = true; moved = false; sx = e.clientX; sy = e.clientY; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {} });
        renderer.domElement.addEventListener('pointermove', function (e) {
          if (!down || !pivot) return;
          const rot = window.innerHeight > window.innerWidth;
          const rDx = e.clientX - sx, rDy = e.clientY - sy;
          const dx = rot ? rDy : rDx, dy = rot ? -rDx : rDy;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
          pivot.rotation.y += dx * 0.014;
          pivot.rotation.x = Math.max(-0.65, Math.min(0.65, pivot.rotation.x + dy * 0.01));
          sx = e.clientX; sy = e.clientY;
        });
        function endDrag() { if (down && !moved && typeof o.onTap === 'function') o.onTap(); down = false; }
        renderer.domElement.addEventListener('pointerup', endDrag);
        renderer.domElement.addEventListener('pointercancel', endDrag);

        if (typeof ResizeObserver !== 'undefined') {
          resizeObs = new ResizeObserver(function () { lastW = 0; lastH = 0; updateSize(); if (activeRig) refitNow(); });
          resizeObs.observe(containerEl);
        }

        let lastT = performance.now();
        function loop(ts) {
          if (!isAlive) return;
          const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
          lastT = ts;
          if (activeRig && activeRig.charmPivot) activeRig.charmPivot.rotation.z = Math.sin(ts * 0.004) * 0.14;
          if (pivot) pivot.position.z += (0 - pivot.position.z) * Math.min(1, dt * 14);
          for (let i = activeBeams.length - 1; i >= 0; i--) {
            const b = activeBeams[i]; b.life -= dt; b.mesh.position.addScaledVector(b.dir, dt * 14);
            if (b.life <= 0) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); activeBeams.splice(i, 1); }
            else b.mesh.material.opacity = b.life / b.maxLife;
          }
          if (updateSize()) { if (needsRefit && activeRig) refitNow(); renderer.render(scene, camera); }
          animId = requestAnimationFrame(loop);
        }
        animId = requestAnimationFrame(loop);
      }

      try {
        const rig = await buildWeaponRig(curWeaponId, { finish: curFinish, parts: curParts, charm: curCharm, targetLength: 2.15 });
        if (!isAlive || myTicket !== loadTicket) { if (rig) rig.dispose(); return; }
        if (activeRig) { pivot.remove(activeRig.group); activeRig.dispose(); activeRig = null; }
        pivot.position.set(0, 0, 0);
        activeRig = rig; pivot.add(activeRig.group); needsRefit = true;
        requestAnimationFrame(function () {
          if (!isAlive || myTicket !== loadTicket || !activeRig) return;
          refitNow(); if (loaderEl) loaderEl.style.display = 'none';
          if (typeof o.onReady === 'function') o.onReady();
        });
        setTimeout(function () { if (isAlive && myTicket === loadTicket && activeRig) refitNow(); }, 70);
        setTimeout(function () { if (isAlive && myTicket === loadTicket && activeRig) refitNow(); }, 230);
      } catch (err) {
        if (loaderEl) {
          loaderEl.innerHTML = '<div class="lw-3d-loader-txt" style="color:#f87171;text-align:center;padding:0 12px;">MODEL LOAD FAILED<br><span style="font-size:9px;color:#cbd5e1;font-family:sans-serif;">' + escText(err && err.message ? String(err.message).slice(0, 120) : 'Check GLB') + '</span></div>';
        }
        if (typeof o.onError === 'function') o.onError(err);
      }
    }

    loadCurrentWeapon();

    const controller = {
      updateOptions: function (next) {
        if (!isAlive) return;
        if (next.weaponId !== undefined) curWeaponId = next.weaponId;
        if (next.finish !== undefined) curFinish = next.finish;
        if (next.parts !== undefined) curParts = next.parts;
        if (next.charm !== undefined) curCharm = next.charm;
        needsRefit = true;
        loadCurrentWeapon();
      },
      updateSize: updateSize,
      refit: refitNow,
      // 0-गैप: लेज़र ठीक बैरल के गोल छेद (Bore Center) से शुरू होगी, हवा से नहीं!
      fireTracer: function (colorHexStr) {
        if (!isAlive || !scene || !activeRig || !window.THREE) return;
        const THREE = window.THREE;
        const col = colorHexStr ? parseInt(String(colorHexStr).replace('#', ''), 16) : 0x38bdf8;
        pivot.position.z -= 0.08;

        const muzzlePos = new THREE.Vector3();
        activeRig.muzzleAnchor.getWorldPosition(muzzlePos);

        const fwdDir = new THREE.Vector3(0, 0, 1).applyQuaternion(pivot.getWorldQuaternion(new THREE.Quaternion())).normalize();

        const flash = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 8, 8),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 })
        );
        flash.position.copy(muzzlePos);
        scene.add(flash);
        activeBeams.push({ mesh: flash, dir: new THREE.Vector3(0, 0, 0), life: 0.1, maxLife: 0.1 });

        const boltGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8);
        boltGeo.rotateX(Math.PI / 2);
        const bolt = new THREE.Mesh(
          boltGeo,
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1 })
        );
        // ठीक छेद के मुँह पर 0-गैप से जोड़ें!
        bolt.position.copy(muzzlePos).addScaledVector(fwdDir, 0.41);
        bolt.lookAt(muzzlePos.clone().addScaledVector(fwdDir, 4));
        scene.add(bolt);
        activeBeams.push({ mesh: bolt, dir: fwdDir, life: 0.35, maxLife: 0.35 });
      },
      destroy: function () {
        isAlive = false;
        if (animId) cancelAnimationFrame(animId);
        if (resizeObs) { try { resizeObs.disconnect(); } catch (e) {} }
        if (activeRig) { if (pivot) pivot.remove(activeRig.group); activeRig.dispose(); activeRig = null; }
        activeBeams.forEach(function (b) { if (scene) scene.remove(b.mesh); if (b.mesh.geometry) b.mesh.geometry.dispose(); if (b.mesh.material) b.mesh.material.dispose(); });
        activeBeams.length = 0;
        if (envRT && envRT.dispose) { try { envRT.dispose(); } catch (e) {} }
        if (renderer) { try { renderer.dispose(); } catch (e) {} if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove(); renderer = null; }
      }
    };
    containerEl._lwCleanup3D = controller.destroy;
    return controller;
  }

  async function processThumbQueue() {
    if (thumbWorkerActive) return;
    thumbWorkerActive = true;
    const ok = await ensureEngine();
    if (!ok) { while (thumbQueue.length) thumbQueue.shift().resolve(null); thumbWorkerActive = false; return; }
    const THREE = window.THREE;
    if (!thumbRenderer) {
      try { thumbRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); thumbRenderer.setSize(280, 160); }
      catch (e) { while (thumbQueue.length) thumbQueue.shift().resolve(null); thumbWorkerActive = false; return; }
    }
    const scene = new THREE.Scene();
    const envRT = createStudioEnvironment(thumbRenderer, scene, 1.04);
    addStudioLights(scene, 1.0);
    const camera = new THREE.PerspectiveCamera(34, 280 / 160, 0.02, 40);

    while (thumbQueue.length > 0) {
      const task = thumbQueue.shift();
      if (thumbCache[task.cacheKey]) { task.resolve(thumbCache[task.cacheKey]); continue; }
      try {
        const rig = await buildWeaponRig(task.weaponId, { finish: task.finishId, targetLength: 2.1 });
        const piv = new THREE.Group(); piv.rotation.y = -Math.PI / 2.25; piv.rotation.x = 0.06; piv.add(rig.group); scene.add(piv);
        fitCameraToObject(camera, piv, 1.12); thumbRenderer.render(scene, camera);
        const dataUrl = thumbRenderer.domElement.toDataURL('image/png');
        thumbCache[task.cacheKey] = dataUrl; scene.remove(piv); rig.dispose(); task.resolve(dataUrl);
      } catch (err) { task.resolve(null); }
    }
    if (envRT && envRT.dispose) { try { envRT.dispose(); } catch (e) {} }
    if (thumbRenderer) { try { thumbRenderer.dispose(); } catch (e) {} thumbRenderer = null; }
    thumbWorkerActive = false;
  }

  function getThumbnail(weaponId, finishId) {
    const id = String(weaponId || 'spark9').toLowerCase();
    const fin = String(finishId || 'FACTORY').toUpperCase();
    const cacheKey = id + '__' + fin;
    if (thumbCache[cacheKey]) return Promise.resolve(thumbCache[cacheKey]);
    return new Promise(function (resolve) { thumbQueue.push({ weaponId: id, finishId: fin, cacheKey: cacheKey, resolve: resolve }); processThumbQueue(); });
  }

  window.LW = window.LW || {};
  window.LW.w3d = {
    preloadEngine: preloadEngine,
    ensureEngine: ensureEngine,
    loadGLB: loadGLB,
    clearGLBCache: clearGLBCache,
    getWeaponGLBPath: getWeaponGLBPath,
    createStudioEnvironment: createStudioEnvironment,
    addStudioLights: addStudioLights,
    brightenModel: brightenModel,
    applyFinishToModel: applyFinishToModel,
    buildWeaponRig: buildWeaponRig,
    fitCameraToObject: fitCameraToObject,
    mountViewer: mountViewer,
    getThumbnail: getThumbnail
  };
})();