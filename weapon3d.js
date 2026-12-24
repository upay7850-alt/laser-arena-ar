/* weapon3d.js - Laser Arena AR v3.9.5 (FIXED: Exact THREE.Raycaster Underside Surface Lock for SPARK-9 & VOLTEX Charms Only — Zero Floating/Disappearing/Gap; Other 5 Charms, fitCameraToBox & All PBR Skins Preserved) */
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
  const pbrTexCache = {};

  let cibDisableDepth = 0;
  let cibHadOrig = false;
  let cibOrigFn = null;

  const CHARM_ALIAS = {
    BULLET: 'SHELL',
    BOLT: 'VOLT_BOLT',
    PROP: 'DRONE_PROP'
  };

  // Verified orientation lock: keeps bullpup P90 (swarm40.glb) muzzle on +Z
  const FORCE_FLIP_IDS = {
    swarm40: true
  };

  // Tight tip-slice & bore Y-band ONLY for the 3 verified guns in LOOKS -> TRACERS
  const MUZZLE_BORE_OVERRIDES = {
    spark9: { tipDepth: 0.045, minYFrac: 0.74, maxYFrac: 0.90, fallbackYFrac: 0.82 },
    magno8: { tipDepth: 0.040, minYFrac: 0.78, maxYFrac: 0.94, fallbackYFrac: 0.85 },
    voltex: { tipDepth: 0.035, minYFrac: 0.58, maxYFrac: 0.84, fallbackYFrac: 0.70 }
  };

  // Under-body mount stations (ONLY spark9 & voltex updated to exact raycast in v3.9.5; other 5 untouched!)
  const CHARM_UNDER_MOUNTS = {
    spark9:  { zFrac: 0.84, xHalfFrac: 0.42, embed: 0.014, useRaycast: true, fallbackYFrac: 0.57 },
    magno8:  { zFrac: 0.62, xHalfFrac: 0.42, embed: 0.012, fallbackYFrac: 0.62 },
    blitz5:  { zFrac: 0.78, xHalfFrac: 0.42, embed: 0.014, fallbackYFrac: 0.54 },
    kronos:  { zFrac: 0.70, xHalfFrac: 0.42, embed: 0.014, fallbackYFrac: 0.54 },
    voltex:  { zFrac: 0.80, xHalfFrac: 0.38, embed: 0.018, useRaycast: true, fallbackYFrac: 0.48 },
    breaker: { zFrac: 0.82, xHalfFrac: 0.42, embed: 0.012, fallbackYFrac: 0.56 },
    swarm40: { zFrac: 0.76, xHalfFrac: 0.42, embed: 0.014, fallbackYFrac: 0.22 }
  };

  // 5 Crisp PBR Finish Definitions
  const PBR_SKIN_SPECS = {
    CARBON_WEAVE: {
      metalness: 0.78,
      roughness: 0.28,
      gripRoughness: 0.62,
      blendMain: 0.78,
      accentCol: 0xdbeafe,
      accentStrength: 0.34,
      glowCol: 0x000000,
      glowStrength: 0.0,
      scale: 6.5
    },
    GUNMETAL_GOLD: {
      metalness: 0.84,
      roughness: 0.25,
      gripRoughness: 0.58,
      blendMain: 0.74,
      accentCol: 0xdca542,
      accentStrength: 0.82,
      glowCol: 0x3b2606,
      glowStrength: 0.05,
      scale: 3.4
    },
    TACTICAL_SPLINTER: {
      metalness: 0.42,
      roughness: 0.44,
      gripRoughness: 0.68,
      blendMain: 0.84,
      accentCol: 0x38bdf8,
      accentStrength: 0.28,
      glowCol: 0x000000,
      glowStrength: 0.0,
      scale: 2.2
    },
    OBSIDIAN_EMBER: {
      metalness: 0.72,
      roughness: 0.30,
      gripRoughness: 0.60,
      blendMain: 0.84,
      accentCol: 0xf97316,
      accentStrength: 0.42,
      glowCol: 0xef4444,
      glowStrength: 0.62,
      scale: 2.6
    }
  };

  function normalizeCharmId(cId) {
    if (!cId) return null;
    const key = String(cId).toUpperCase().trim();
    return CHARM_ALIAS[key] || key;
  }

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
      s.src = src;
      s.async = true;
      s.setAttribute('data-lw-dyn', src);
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
      const res = await fetch(url, { cache: 'default' });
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

  /* ---- Cached Procedural 256px PBR CanvasTextures ---- */
  function getSkinPatternTexture(finishId) {
    const THREE = window.THREE;
    if (!THREE) return null;
    if (pbrTexCache[finishId]) return pbrTexCache[finishId];

    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    if (finishId === 'CARBON_WEAVE') {
      ctx.fillStyle = '#0f131a';
      ctx.fillRect(0, 0, size, size);
      const cell = 16;
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          const checker = ((x / cell) + (y / cell)) % 2 === 0;
          const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
          if (checker) {
            g.addColorStop(0, '#121822');
            g.addColorStop(0.45, '#3b4658');
            g.addColorStop(1, '#18202c');
          } else {
            g.addColorStop(0, '#2a3342');
            g.addColorStop(0.55, '#0f141d');
            g.addColorStop(1, '#394354');
          }
          ctx.fillStyle = g;
          ctx.fillRect(x, y, cell - 1, cell - 1);
          ctx.fillStyle = 'rgba(226,232,240,0.08)';
          ctx.fillRect(x, y, checker ? cell - 2 : 3, checker ? 2 : cell - 2);
        }
      }
    } else if (finishId === 'GUNMETAL_GOLD') {
      ctx.fillStyle = '#475263';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 2) {
        const lum = 58 + ((y * 17) % 34);
        ctx.fillStyle = 'rgb(' + lum + ',' + (lum + 6) + ',' + (lum + 14) + ')';
        ctx.fillRect(0, y, size, 1.5);
      }
      ctx.fillStyle = 'rgba(220,165,66,0.22)';
      ctx.fillRect(0, 48, size, 10);
      ctx.fillRect(0, 178, size, 6);
      ctx.fillStyle = 'rgba(254,240,138,0.18)';
      ctx.fillRect(0, 48, size, 2);
    } else if (finishId === 'TACTICAL_SPLINTER') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, size, size);
      const polys = [
        { col: '#cbd5e1', pts: [[0,0],[112,0],[64,92],[0,64]] },
        { col: '#334155', pts: [[112,0],[256,0],[190,104],[92,68]] },
        { col: '#38bdf8', pts: [[190,104],[256,48],[256,162],[148,144]] },
        { col: '#0f172a', pts: [[0,64],[92,68],[132,168],[22,190]] },
        { col: '#94a3b8', pts: [[92,68],[190,104],[148,144],[118,210]] },
        { col: '#e2e8f0', pts: [[132,168],[256,162],[256,256],[168,256]] },
        { col: '#38bdf8', pts: [[0,170],[72,182],[44,256],[0,256]] },
        { col: '#475569', pts: [[72,182],[132,168],[168,256],[44,256]] }
      ];
      polys.forEach(function (pl) {
        ctx.fillStyle = pl.col;
        ctx.beginPath();
        pl.pts.forEach(function (pt, idx) {
          if (idx === 0) ctx.moveTo(pt[0], pt[1]);
          else ctx.lineTo(pt[0], pt[1]);
        });
        ctx.closePath();
        ctx.fill();
      });
      ctx.strokeStyle = 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 1;
      for (let i = 0; i < size; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      }
    } else if (finishId === 'OBSIDIAN_EMBER') {
      ctx.fillStyle = '#121319';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 3) {
        const v = 16 + ((y * 23) % 16);
        ctx.fillStyle = 'rgb(' + v + ',' + (v + 1) + ',' + (v + 5) + ')';
        ctx.fillRect(0, y, size, 2);
      }
      const cracks = [
        [[0,38],[56,74],[118,52],[174,108],[256,82]],
        [[40,256],[82,190],[146,214],[206,158],[256,184]],
        [[118,0],[136,48],[174,108],[156,162],[146,214]],
        [[0,148],[52,134],[94,162],[82,190]]
      ];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      cracks.forEach(function (ln) {
        ctx.strokeStyle = 'rgba(220,38,38,0.55)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ln.forEach(function (pt, idx) { if (idx === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
        ctx.stroke();

        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    pbrTexCache[finishId] = tex;
    return tex;
  }

  function createStudioEnvironment(renderer, scene, exposure) {
    const THREE = window.THREE;
    if (!renderer || !scene || !THREE.PMREMGenerator) return null;
    try {
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = exposure || 1.08;
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const ctx = c.getContext('2d');
      const sky = ctx.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#e2e8f0'); sky.addColorStop(0.32, '#94a3b8');
      sky.addColorStop(0.62, '#334155'); sky.addColorStop(1, '#090f1d');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(48, 22, 160, 28); ctx.fillRect(298, 26, 150, 26);
      ctx.fillStyle = '#7dd3fc'; ctx.fillRect(10, 108, 72, 24); ctx.fillRect(426, 108, 72, 24);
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
    const amb = new THREE.AmbientLight(0xffffff, 0.42 * k);
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.62 * k);
    const key = new THREE.DirectionalLight(0xffffff, 1.25 * k); key.position.set(5, 7, 6);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.56 * k); fill.position.set(-6, 3, 5);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.72 * k); rim.position.set(0, 4, -6);
    scene.add(amb, hemi, key, fill, rim);
  }

  function brightenModel(root) {
    if (!root) return;
    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const cloned = mats.map(function (m) {
        const cm = m.clone();
        if (typeof cm.envMapIntensity === 'number') cm.envMapIntensity = 0.85;
        if (cm.map) {
          if (typeof cm.metalness === 'number') cm.metalness = Math.min(cm.metalness, 0.72);
          if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.26);
        } else {
          if (typeof cm.metalness === 'number') cm.metalness = Math.min(cm.metalness, 0.58);
          if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.30);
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
    const fId = String(finishId).toUpperCase().trim();
    const spec = PBR_SKIN_SPECS[fId];
    if (!spec) return null;

    const patTex = getSkinPatternTexture(fId);
    if (!patTex) return null;

    root.updateMatrixWorld(true);
    const invRootMat = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const box = (optionalNormBox && !optionalNormBox.isEmpty())
      ? optionalNormBox.clone()
      : computeStrictMeshBounds(root);
    const minVec = box.min.clone();
    const maxVec = box.max.clone();
    const accentColor = new THREE.Color(spec.accentCol);
    const glowColor = new THREE.Color(spec.glowCol);

    root.traverse(function (node) {
      if (!node.isMesh || !node.material || (node.userData && node.userData._lwIgnoreBounds)) return;
      const meshToWrap = new THREE.Matrix4().multiplyMatrices(invRootMat, node.matrixWorld);
      const mats = Array.isArray(node.material) ? node.material : [node.material];

      mats.forEach(function (m) {
        if (!m || !m.isMeshStandardMaterial) return;
        const mName = String((m.name || '') + ' ' + (node.name || '')).toLowerCase();
        const isGripOrPolymer = /grip|handle|rubber|pad|polymer/.test(mName);
        if (isGripOrPolymer) {
          m.roughness = Math.max(m.roughness || 0.5, spec.gripRoughness);
          m.metalness = Math.min(m.metalness || 0.2, 0.22);
          m.needsUpdate = true;
          return;
        }

        m.metalness = Math.max(m.metalness || 0.3, spec.metalness);
        m.roughness = Math.min(m.roughness || 0.5, spec.roughness);
        m.envMapIntensity = 1.05;

        m.customProgramCacheKey = function () { return 'lw_pbr_v394_' + fId; };
        m.onBeforeCompile = function (shader) {
          shader.uniforms.uLwToWrap = { value: meshToWrap };
          shader.uniforms.uLwMin = { value: minVec };
          shader.uniforms.uLwMax = { value: maxVec };
          shader.uniforms.uLwTex = { value: patTex };
          shader.uniforms.uLwScale = { value: spec.scale };
          shader.uniforms.uLwBlend = { value: spec.blendMain };
          shader.uniforms.uLwAccent = { value: accentColor };
          shader.uniforms.uLwAccStr = { value: spec.accentStrength };
          shader.uniforms.uLwGlow = { value: glowColor };
          shader.uniforms.uLwGlowStr = { value: spec.glowStrength };

          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nuniform mat4 uLwToWrap;\nvarying vec3 vLwGunPos;\nvarying vec3 vLwGunNorm;'
            )
            .replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nvLwGunPos = (uLwToWrap * vec4(transformed, 1.0)).xyz;\nvLwGunNorm = normalize(mat3(uLwToWrap) * normal);'
            );

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\n' +
              'uniform vec3 uLwMin;\nuniform vec3 uLwMax;\n' +
              'uniform sampler2D uLwTex;\nuniform float uLwScale;\nuniform float uLwBlend;\n' +
              'uniform vec3 uLwAccent;\nuniform float uLwAccStr;\n' +
              'uniform vec3 uLwGlow;\nuniform float uLwGlowStr;\n' +
              'varying vec3 vLwGunPos;\nvarying vec3 vLwGunNorm;\n' +
              'vec3 lwSampleTriplanar(sampler2D tx, vec3 p, vec3 n, float sc) {\n' +
              '  vec3 w = abs(n);\n' +
              '  w = w * w * w;\n' +
              '  w /= max(w.x + w.y + w.z, 0.0001);\n' +
              '  return texture2D(tx, p.zy * sc).rgb * w.x + texture2D(tx, p.xz * sc).rgb * w.y + texture2D(tx, p.xy * sc).rgb * w.z;\n' +
              '}'
            )
            .replace(
              '#include <map_fragment>',
              '#include <map_fragment>\n' +
              'vec3 _lwN = clamp((vLwGunPos - uLwMin) / max(uLwMax - uLwMin, vec3(0.001)), 0.0, 1.0);\n' +
              'float _lwOrigLum = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.08, 1.0);\n' +
              'vec3 _lwTexCol = lwSampleTriplanar(uLwTex, vLwGunPos, vLwGunNorm, uLwScale);\n' +
              'float _lwDetailShade = mix(0.58, 1.28, _lwOrigLum);\n' +
              'float _lwUpperMask = smoothstep(0.26, 0.50, _lwN.y);\n' +
              'float _lwTopRail = smoothstep(0.76, 0.88, _lwN.y) * smoothstep(0.18, 0.88, _lwN.z);\n' +
              'vec3 _lwFinal = mix(diffuseColor.rgb, _lwTexCol * _lwDetailShade, uLwBlend * mix(0.32, 1.0, _lwUpperMask));\n' +
              'float _lwAccentMask = clamp(_lwTopRail + smoothstep(0.84, 0.94, _lwN.z) * smoothstep(0.42, 0.62, _lwN.y), 0.0, 1.0);\n' +
              'diffuseColor.rgb = mix(_lwFinal, uLwAccent * _lwDetailShade, _lwAccentMask * uLwAccStr * 0.82);'
            )
            .replace(
              '#include <emissivemap_fragment>',
              '#include <emissivemap_fragment>\n' +
              'if (uLwGlowStr > 0.001) {\n' +
              '  vec3 _lwEC = lwSampleTriplanar(uLwTex, vLwGunPos, vLwGunNorm, uLwScale);\n' +
              '  float _lwHot = smoothstep(0.42, 0.82, _lwEC.r - _lwEC.b * 0.6);\n' +
              '  totalEmissiveRadiance += uLwGlow * _lwHot * uLwGlowStr;\n' +
              '}'
            );
        };
        m.needsUpdate = true;
      });
    });

    return null;
  }

  function hasIgnoreFlag(node) {
    let cur = node;
    while (cur) {
      if (cur.userData && cur.userData._lwIgnoreBounds) return true;
      cur = cur.parent;
    }
    return false;
  }

  function computeStrictMeshBounds(rootObj) {
    const THREE = window.THREE;
    const entries = [];
    rootObj.updateMatrixWorld(true);
    rootObj.traverse(function (node) {
      if (!node.isMesh || !node.geometry || hasIgnoreFlag(node)) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      const geomBox = node.geometry.boundingBox;
      if (!geomBox || geomBox.isEmpty()) return;
      const mBox = geomBox.clone().applyMatrix4(node.matrixWorld);
      if (!Number.isFinite(mBox.min.x) || !Number.isFinite(mBox.max.x) ||
          !Number.isFinite(mBox.min.y) || !Number.isFinite(mBox.max.y) ||
          !Number.isFinite(mBox.min.z) || !Number.isFinite(mBox.max.z)) return;
      const diag = mBox.getSize(new THREE.Vector3()).length();
      if (diag < 0.0001) return;
      entries.push({ box: mBox, diag: diag });
    });

    if (entries.length === 0) return new THREE.Box3().setFromObject(rootObj);

    let maxValidDiag = Infinity;
    if (entries.length >= 3) {
      const sorted = entries.map(function (e) { return e.diag; }).sort(function (a, b) { return a - b; });
      const median = sorted[Math.floor(sorted.length * 0.5)] || 1;
      maxValidDiag = Math.max(median * 12, 10);
    }

    const box = new THREE.Box3();
    let any = false;
    entries.forEach(function (e) {
      if (e.diag > maxValidDiag && entries.length >= 3) return;
      if (any) box.union(e.box);
      else { box.copy(e.box); any = true; }
    });
    if (!any) {
      entries.forEach(function (e, i) {
        if (i === 0) box.copy(e.box);
        else box.union(e.box);
      });
    }
    return box;
  }

  // Exact triangle-face upward raycast for flat low-poly or sloped rails (spark9 & voltex ONLY!)
  function raycastUnderBodySurfaceY(inner, normBox, normSize, targetZ) {
    const THREE = window.THREE;
    if (!THREE || !inner) return null;
    const meshes = [];
    const savedSides = [];
    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || hasIgnoreFlag(node)) return;
      meshes.push(node);
      const mats = Array.isArray(node.material) ? node.material : (node.material ? [node.material] : []);
      mats.forEach(function (m) {
        if (m) {
          savedSides.push({ mat: m, side: m.side });
          m.side = THREE.DoubleSide;
        }
      });
    });
    if (!meshes.length) return null;

    const up = new THREE.Vector3(0, 1, 0);
    const origin = new THREE.Vector3();
    const rc = new THREE.Raycaster();
    rc.near = 0.001;
    rc.far = normSize.y + 1.0;

    const yMinValid = normBox.min.y - 0.01;
    const yMaxValid = normBox.max.y - normSize.y * 0.05;
    const xOffsets = [0, -normSize.x * 0.03, normSize.x * 0.03];
    let bestY = Infinity;

    for (let i = 0; i < xOffsets.length; i++) {
      origin.set(xOffsets[i], normBox.min.y - 0.5, targetZ);
      rc.set(origin, up);
      const hits = rc.intersectObjects(meshes, false);
      for (let h = 0; h < hits.length; h++) {
        const hy = hits[h].point.y;
        if (hy >= yMinValid && hy <= yMaxValid && hy < bestY) {
          bestY = hy;
          break;
        }
      }
    }

    for (let s = 0; s < savedSides.length; s++) {
      savedSides[s].mat.side = savedSides[s].side;
    }

    return Number.isFinite(bestY) ? { y: bestY, z: targetZ } : null;
  }

  // Finds exact underside mesh surface Y near centerline
  function findUnderBodySurfaceY(inner, normBox, normSize, mountCfg) {
    const THREE = window.THREE;
    const targetZ = normBox.min.z + normSize.z * mountCfg.zFrac;

    if (mountCfg.useRaycast) {
      const rayHit = raycastUnderBodySurfaceY(inner, normBox, normSize, targetZ);
      if (rayHit && Number.isFinite(rayHit.y)) return rayHit;
    }

    const vTmp = new THREE.Vector3();
    const halfX = Math.max(0.02, normSize.x * (mountCfg.xHalfFrac || 0.42));
    const slices = [normSize.z * 0.045, normSize.z * 0.085, normSize.z * 0.13];

    for (let s = 0; s < slices.length; s++) {
      const halfZ = slices[s];
      let minY = Infinity;
      let count = 0;

      inner.traverse(function (node) {
        if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
        if (hasIgnoreFlag(node)) return;
        const pos = node.geometry.attributes.position;
        const step = Math.max(1, Math.floor(pos.count / 2400));
        for (let i = 0; i < pos.count; i += step) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
          if (Math.abs(vTmp.z - targetZ) <= halfZ && Math.abs(vTmp.x) <= halfX) {
            if (vTmp.y < minY) minY = vTmp.y;
            count++;
          }
        }
      });

      if (count > 0 && Number.isFinite(minY)) {
        return { y: minY, z: targetZ };
      }
    }

    return { y: normBox.min.y + normSize.y * mountCfg.fallbackYFrac, z: targetZ };
  }

  function analyzeAndStandardizeWeapon(rawScene, targetLength, weaponId) {
    const THREE = window.THREE;
    const idLow = String(weaponId || '').toLowerCase().trim();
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

    if (FORCE_FLIP_IDS[idLow]) {
      gFlip.rotation.y += Math.PI;
      gFlip.updateMatrixWorld(true);
    }

    box = computeStrictMeshBounds(gFlip);
    const center = box.getCenter(new THREE.Vector3());
    size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = (targetLength || 2.15) / maxDim;

    gFlip.position.sub(center);
    const gunContent = new THREE.Group();
    gunContent.add(gFlip);
    gunContent.scale.setScalar(scale);

    const normWrap = new THREE.Group();
    normWrap.add(gunContent);
    normWrap.updateMatrixWorld(true);

    let normBox = computeStrictMeshBounds(normWrap);
    const normCenter = normBox.getCenter(new THREE.Vector3());
    gunContent.position.sub(normCenter);
    normWrap.updateMatrixWorld(true);
    normBox = computeStrictMeshBounds(normWrap);

    const normSize = normBox.getSize(new THREE.Vector3());
    const boreSpec = MUZZLE_BORE_OVERRIDES[idLow] || null;
    const tipDepth = boreSpec ? boreSpec.tipDepth : 0.08;
    const minYFrac = boreSpec ? boreSpec.minYFrac : 0.36;
    const maxYFrac = boreSpec ? boreSpec.maxYFrac : 0.78;
    const fallbackYFrac = boreSpec ? boreSpec.fallbackYFrac : 0.56;

    const tipZThresh = normBox.max.z - normSize.z * tipDepth;
    const boreMinY = normBox.min.y + normSize.y * minYFrac;
    const boreMaxY = normBox.min.y + normSize.y * maxYFrac;

    let tipSumX = 0, tipSumY = 0, tipCnt = 0;
    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / (boreSpec ? 2600 : 900)));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (vTmp.z >= tipZThresh && vTmp.y >= boreMinY && vTmp.y <= boreMaxY) {
          tipSumX += vTmp.x; tipSumY += vTmp.y; tipCnt++;
        }
      }
    });

    let muzzleX = tipCnt > 0 ? (tipSumX / tipCnt) : 0;
    let muzzleY = tipCnt > 0 ? (tipSumY / tipCnt) : (normBox.min.y + normSize.y * fallbackYFrac);
    if (boreSpec && tipCnt === 0) {
      const wideMinZ = normBox.max.z - normSize.z * 0.08;
      let wSX = 0, wSY = 0, wCnt = 0;
      inner.traverse(function (node) {
        if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
        const pos = node.geometry.attributes.position;
        const step = Math.max(1, Math.floor(pos.count / 1600));
        for (let i = 0; i < pos.count; i += step) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
          if (vTmp.z >= wideMinZ && vTmp.y >= boreMinY && vTmp.y <= boreMaxY) {
            wSX += vTmp.x; wSY += vTmp.y; wCnt++;
          }
        }
      });
      if (wCnt > 0) {
        muzzleX = wSX / wCnt;
        muzzleY = wSY / wCnt;
      }
    }
    const muzzleZ = normBox.max.z;

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(muzzleX, muzzleY, muzzleZ);
    muzzleAnchor.userData._lwIgnoreBounds = true;
    normWrap.add(muzzleAnchor);

    const mountCfg = CHARM_UNDER_MOUNTS[idLow] || { zFrac: 0.72, xHalfFrac: 0.42, embed: 0.014, fallbackYFrac: 0.50 };
    const surfaceHit = findUnderBodySurfaceY(inner, normBox, normSize, mountCfg);
    const charmX = 0;
    const charmY = surfaceHit.y + (mountCfg.embed !== undefined ? mountCfg.embed : 0.014);
    const charmZ = surfaceHit.z;

    return {
      normWrap: normWrap,
      normBox: normBox.clone(),
      muzzleAnchor: muzzleAnchor,
      anchors: {
        muzzle: new THREE.Vector3(muzzleX, muzzleY, muzzleZ),
        charm: new THREE.Vector3(charmX, charmY, charmZ),
        u: 1.0
      }
    };
  }

  function createDiceMaterial() {
    const THREE = window.THREE;
    const faces = [1, 6, 2, 5, 3, 4];
    const pipMap = {
      1: [[0.5, 0.5]],
      2: [[0.28, 0.28], [0.72, 0.72]],
      3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
      4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
      5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
      6: [[0.28, 0.22], [0.72, 0.22], [0.28, 0.5], [0.72, 0.5], [0.28, 0.78], [0.72, 0.78]]
    };
    return faces.map(function (num) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 60, 60);
      ctx.fillStyle = num === 1 ? '#dc2626' : '#0f172a';
      pipMap[num].forEach(function (p) {
        ctx.beginPath();
        ctx.arc(p[0] * 64, p[1] * 64, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
      const tx = new THREE.CanvasTexture(c);
      tx.encoding = THREE.sRGBEncoding;
      return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.22, metalness: 0.12 });
    });
  }

  function buildCharmMesh(rawCharmId, scaleFactor) {
    const THREE = window.THREE;
    const id = normalizeCharmId(rawCharmId);
    if (!id || !THREE) return null;
    const k = scaleFactor || 1.0;

    const pivot = new THREE.Group();
    pivot.userData._lwIgnoreBounds = true;

    const metalChain = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024 * k, 0.006 * k, 8, 16), metalChain);
    ring.userData._lwOwnGeo = true;
    pivot.add(ring);

    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.005 * k, 0.005 * k, 0.052 * k, 6), metalChain);
    drop.userData._lwOwnGeo = true;
    drop.position.y = -0.032 * k;
    pivot.add(drop);

    const holder = new THREE.Group();
    holder.position.y = -0.102 * k;
    pivot.add(holder);

    function markOwn(mesh) {
      mesh.userData._lwOwnGeo = true;
      mesh.userData._lwIgnoreBounds = true;
      return mesh;
    }

    if (id === 'DOG_TAG') {
      const s = new THREE.Shape();
      const w = 0.042 * k, h = 0.068 * k, r = 0.015 * k;
      s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r);
      s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
      s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r);
      s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
      const hole = new THREE.Path(); hole.absarc(0, h - 0.018 * k, 0.009 * k, 0, Math.PI * 2, true); s.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.010 * k, bevelEnabled: true, bevelThickness: 0.003 * k, bevelSize: 0.003 * k, bevelSegments: 2 });
      geo.center();
      const mat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });
      holder.add(markOwn(new THREE.Mesh(geo, mat)));
    } else if (id === 'HEX_NUT') {
      const s = new THREE.Shape();
      const R = 0.056 * k;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) s.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        else s.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      s.closePath();
      const hole = new THREE.Path(); hole.absarc(0, 0, 0.025 * k, 0, Math.PI * 2, true); s.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.028 * k, bevelEnabled: true, bevelThickness: 0.005 * k, bevelSize: 0.004 * k, bevelSegments: 2 });
      geo.center();
      const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.20 });
      holder.add(markOwn(new THREE.Mesh(geo, mat)));
    } else if (id === 'DICE') {
      const geo = new THREE.BoxGeometry(0.082 * k, 0.082 * k, 0.082 * k);
      const mats = createDiceMaterial();
      const dm = markOwn(new THREE.Mesh(geo, mats));
      dm.rotation.set(0.25, 0.45, 0);
      holder.add(dm);
    } else if (id === 'SHELL') {
      const brass = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.90, roughness: 0.22 });
      const copper = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.88, roughness: 0.20 });
      const rim = markOwn(new THREE.Mesh(new THREE.CylinderGeometry(0.028 * k, 0.028 * k, 0.012 * k, 14), brass));
      rim.position.y = -0.052 * k;
      const casing = markOwn(new THREE.Mesh(new THREE.CylinderGeometry(0.023 * k, 0.024 * k, 0.072 * k, 14), brass));
      casing.position.y = -0.012 * k;
      const tip = markOwn(new THREE.Mesh(new THREE.ConeGeometry(0.022 * k, 0.050 * k, 14), copper));
      tip.position.y = 0.048 * k;
      holder.add(rim, casing, tip);
    } else if (id === 'STAR') {
      const s = new THREE.Shape();
      const spikes = 5, outerR = 0.068 * k, innerR = 0.028 * k;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = (i % 2 === 0) ? outerR : innerR;
        const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
        if (i === 0) s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.018 * k, bevelEnabled: true, bevelThickness: 0.008 * k, bevelSize: 0.006 * k, bevelSegments: 2 });
      geo.center();
      const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, metalness: 0.88, roughness: 0.16 });
      holder.add(markOwn(new THREE.Mesh(geo, mat)));
    } else if (id === 'VOLT_BOLT') {
      const s = new THREE.Shape();
      s.moveTo(0.016 * k, 0.075 * k);
      s.lineTo(-0.042 * k, -0.005 * k);
      s.lineTo(-0.002 * k, -0.005 * k);
      s.lineTo(-0.020 * k, -0.075 * k);
      s.lineTo(0.045 * k, 0.014 * k);
      s.lineTo(0.004 * k, 0.014 * k);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.016 * k, bevelEnabled: true, bevelThickness: 0.005 * k, bevelSize: 0.004 * k, bevelSegments: 1 });
      geo.center();
      const mat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.45, metalness: 0.82, roughness: 0.14 });
      holder.add(markOwn(new THREE.Mesh(geo, mat)));
    } else if (id === 'DRONE_PROP') {
      const hubMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.86, roughness: 0.25 });
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 0.22, metalness: 0.65, roughness: 0.24 });
      const hub = markOwn(new THREE.Mesh(new THREE.CylinderGeometry(0.020 * k, 0.020 * k, 0.018 * k, 12), hubMat));
      hub.rotation.x = Math.PI / 2;
      holder.add(hub);
      for (let i = 0; i < 3; i++) {
        const bg = new THREE.Group();
        bg.rotation.z = (i * Math.PI * 2) / 3;
        const blade = markOwn(new THREE.Mesh(new THREE.BoxGeometry(0.018 * k, 0.062 * k, 0.006 * k), bladeMat));
        blade.position.y = 0.036 * k;
        blade.rotation.y = 0.28;
        bg.add(blade);
        holder.add(bg);
      }
    } else if (id === 'CROWN') {
      const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.18, metalness: 0.92, roughness: 0.16 });
      const s = new THREE.Shape();
      s.moveTo(-0.056 * k, -0.034 * k);
      s.lineTo(-0.064 * k, 0.038 * k);
      s.lineTo(-0.028 * k, 0.006 * k);
      s.lineTo(0, 0.056 * k);
      s.lineTo(0.028 * k, 0.006 * k);
      s.lineTo(0.064 * k, 0.038 * k);
      s.lineTo(0.056 * k, -0.034 * k);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.022 * k, bevelEnabled: true, bevelThickness: 0.004 * k, bevelSize: 0.003 * k, bevelSegments: 2 });
      geo.center();
      holder.add(markOwn(new THREE.Mesh(geo, gold)));
      const jColors = [0x06b6d4, 0xef4444, 0x10b981];
      [-0.032, 0, 0.032].forEach(function (jx, idx) {
        const jMat = new THREE.MeshStandardMaterial({ color: jColors[idx], emissive: jColors[idx], emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.2 });
        const jewel = markOwn(new THREE.Mesh(new THREE.SphereGeometry(0.009 * k, 10, 10), jMat));
        jewel.position.set(jx * k, -0.010 * k, 0.017 * k);
        holder.add(jewel);
      });
    } else {
      const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.85, roughness: 0.2 });
      holder.add(markOwn(new THREE.Mesh(new THREE.TorusKnotGeometry(0.038 * k, 0.012 * k, 40, 8), mat)));
    }

    pivot.userData.holder = holder;
    return pivot;
  }

  function buildOptionalCharm(normWrap, anchors, charmId) {
    const id = normalizeCharmId(charmId);
    if (!id) return null;
    const charmPivot = buildCharmMesh(id, 1.0);
    if (!charmPivot) return null;
    charmPivot.position.copy(anchors.charm);
    normWrap.add(charmPivot);
    return charmPivot;
  }

  function disposeRigObject(obj) {
    const disposedMats = new Set();
    obj.traverse(function (n) {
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

  async function buildWeaponRig(weaponId, opts) {
    const o = opts || {};
    const ok = await ensureEngine();
    if (!ok) return null;
    const paths = getWeaponGLBPath(weaponId);
    const gltf = await loadGLB(paths.primary, paths.fallback);
    const std = analyzeAndStandardizeWeapon(gltf.scene, o.targetLength || 2.15, weaponId);
    applyFinishToModel(std.normWrap, o.finish || 'FACTORY', std.normBox);
    const charmPivot = buildOptionalCharm(std.normWrap, std.anchors, o.charm);

    return {
      group: std.normWrap,
      normBox: std.normBox,
      anchors: std.anchors,
      muzzleAnchor: std.muzzleAnchor,
      charmPivot: charmPivot,
      dispose: function () { disposeRigObject(std.normWrap); }
    };
  }

  // Rotation-invariant camera fit from unrotated normBox
  function fitCameraToBox(camera, normBox, padding) {
    const THREE = window.THREE;
    if (!camera || !normBox || normBox.isEmpty() || !THREE) return;
    const center = normBox.getCenter(new THREE.Vector3());
    const size = normBox.getSize(new THREE.Vector3());
    const pad = padding || 1.16;
    const aspect = Math.max(0.35, camera.aspect || 1.5);
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const halfTanV = Math.max(0.05, Math.tan(vFov * 0.5));
    const halfTanH = Math.max(0.05, halfTanV * aspect);
    const distV = (Math.max(0.1, size.y) * 0.5) / halfTanV;
    const distH = (Math.max(0.1, size.z) * 0.5) / halfTanH;
    const depthHalf = Math.max(size.x, size.y) * 0.54;
    const dist = Math.max(distV, distH) * pad + depthHalf;
    camera.near = 0.02;
    camera.far = Math.max(60, dist + Math.max(size.x, size.y, size.z) * 4);
    camera.updateProjectionMatrix();
    camera.position.set(center.x, center.y, center.z + Math.max(0.6, dist));
    camera.lookAt(center);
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
      if (lastW > 4 && lastH > 4) {
        if (activeRig.normBox && !activeRig.normBox.isEmpty()) {
          fitCameraToBox(camera, activeRig.normBox, o.fillPadding || 1.16);
        } else {
          fitCameraToObject(camera, pivot, o.fillPadding || 1.16);
        }
        needsRefit = false;
      }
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
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        } catch (err) { return; }
        renderer.domElement.addEventListener('webglcontextlost', function (ev) { try { ev.preventDefault(); } catch (e) {} });
        envRT = createStudioEnvironment(renderer, scene, 1.08);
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
          resizeObs = new ResizeObserver(function () {
            if (updateSize() && needsRefit && activeRig) refitNow();
          });
          resizeObs.observe(containerEl);
        }

        let lastT = performance.now();
        function loop(ts) {
          if (!isAlive) return;
          const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
          lastT = ts;
          if (activeRig && activeRig.charmPivot) {
            activeRig.charmPivot.rotation.z = Math.sin(ts * 0.004) * 0.10;
            if (activeRig.charmPivot.userData && activeRig.charmPivot.userData.holder) {
              activeRig.charmPivot.userData.holder.rotation.y = Math.sin(ts * 0.0018) * 0.42;
            }
          }
          if (pivot) pivot.position.z += (0 - pivot.position.z) * Math.min(1, dt * 14);
          for (let i = activeBeams.length - 1; i >= 0; i--) {
            const b = activeBeams[i];
            b.life -= dt;
            b.mesh.position.addScaledVector(b.dir, dt * b.speed);
            if (b.life <= 0) {
              scene.remove(b.mesh);
              if (b.mesh.geometry) b.mesh.geometry.dispose();
              if (b.mesh.material) b.mesh.material.dispose();
              activeBeams.splice(i, 1);
            } else {
              b.mesh.material.opacity = b.life / b.maxLife;
            }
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
        activeRig = rig;
        pivot.add(activeRig.group);
        needsRefit = true;
        requestAnimationFrame(function () {
          if (!isAlive || myTicket !== loadTicket || !activeRig) return;
          refitNow();
          if (loaderEl) loaderEl.style.display = 'none';
          if (typeof o.onReady === 'function') o.onReady();
        });
        setTimeout(function () { if (isAlive && myTicket === loadTicket && activeRig) refitNow(); }, 70);
        setTimeout(function () { if (isAlive && myTicket === loadTicket && activeRig) refitNow(); }, 220);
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
        const n = next || {};
        if (n.weaponId !== undefined) curWeaponId = n.weaponId;
        if (n.finish !== undefined) curFinish = n.finish;
        if (n.parts !== undefined) curParts = n.parts;
        if (n.charm !== undefined) curCharm = n.charm;
        needsRefit = true;
        loadCurrentWeapon();
      },
      updateSize: updateSize,
      refit: refitNow,
      fireTracer: function (colorHexStr, altColorHexStr) {
        if (!isAlive || !scene || !activeRig || !window.THREE) return;
        const THREE = window.THREE;
        const col = colorHexStr ? parseInt(String(colorHexStr).replace('#', ''), 16) : 0x38bdf8;
        const colAlt = altColorHexStr ? parseInt(String(altColorHexStr).replace('#', ''), 16) : col;
        const isShotgun = String(curWeaponId || '').toLowerCase() === 'breaker';
        const boltR = isShotgun ? 0.025 : 0.017;
        const flashR = isShotgun ? 0.068 : 0.050;
        pivot.position.z -= 0.06;

        const muzzlePos = new THREE.Vector3();
        activeRig.muzzleAnchor.getWorldPosition(muzzlePos);
        const fwdDir = new THREE.Vector3(0, 0, 1).applyQuaternion(pivot.getWorldQuaternion(new THREE.Quaternion())).normalize();

        const flash = new THREE.Mesh(
          new THREE.SphereGeometry(flashR, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
        );
        flash.position.copy(muzzlePos);
        scene.add(flash);
        activeBeams.push({ mesh: flash, dir: new THREE.Vector3(), speed: 0, life: 0.09, maxLife: 0.09 });

        [0, 1].forEach(function (idx) {
          const boltCol = idx === 0 ? col : colAlt;
          const bLen = idx === 0 ? 0.56 : 0.42;
          const boltGeo = new THREE.CylinderGeometry(boltR, boltR, bLen, 8);
          boltGeo.rotateX(Math.PI / 2);
          const bolt = new THREE.Mesh(
            boltGeo,
            new THREE.MeshBasicMaterial({ color: boltCol, transparent: true, opacity: 1 })
          );
          bolt.position.copy(muzzlePos).addScaledVector(fwdDir, bLen * 0.5 + idx * 0.48);
          bolt.lookAt(muzzlePos.clone().addScaledVector(fwdDir, 5));
          scene.add(bolt);
          activeBeams.push({ mesh: bolt, dir: fwdDir, speed: 12.5, life: 0.38, maxLife: 0.38 });
        });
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

  function mountCharmViewer(containerEl, charmId) {
    if (!containerEl) return null;
    if (containerEl._lwCleanup3D) { try { containerEl._lwCleanup3D(); } catch (e) {} }
    let isAlive = true, renderer = null, envRT = null, scene = null, camera = null, charmPivot = null, animId = null;

    ensureEngine().then(function (ok) {
      if (!ok || !isAlive) return;
      const THREE = window.THREE;
      scene = new THREE.Scene();
      const w = Math.max(120, Math.round(containerEl.clientWidth || 180));
      const h = Math.max(120, Math.round(containerEl.clientHeight || 150));
      camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 20);
      camera.position.set(0, -0.35, 1.55);
      camera.lookAt(0, -0.38, 0);
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(w, h);
      } catch (e) { return; }
      envRT = createStudioEnvironment(renderer, scene, 1.15);
      addStudioLights(scene, 1.15);
      charmPivot = buildCharmMesh(charmId, 4.2);
      if (charmPivot) scene.add(charmPivot);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      containerEl.innerHTML = '';
      containerEl.appendChild(renderer.domElement);

      function loop(ts) {
        if (!isAlive) return;
        if (charmPivot) {
          charmPivot.rotation.y = ts * 0.0018;
          charmPivot.rotation.z = Math.sin(ts * 0.0028) * 0.10;
        }
        renderer.render(scene, camera);
        animId = requestAnimationFrame(loop);
      }
      animId = requestAnimationFrame(loop);
    });

    const ctrl = {
      destroy: function () {
        isAlive = false;
        if (animId) cancelAnimationFrame(animId);
        if (charmPivot) { disposeRigObject(charmPivot); charmPivot = null; }
        if (envRT && envRT.dispose) { try { envRT.dispose(); } catch (e) {} }
        if (renderer) { try { renderer.dispose(); } catch (e) {} if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove(); renderer = null; }
      }
    };
    containerEl._lwCleanup3D = ctrl.destroy;
    return ctrl;
  }

  async function processThumbQueue() {
    if (thumbWorkerActive) return;
    thumbWorkerActive = true;
    const ok = await ensureEngine();
    if (!ok) { while (thumbQueue.length) thumbQueue.shift().resolve(null); thumbWorkerActive = false; return; }
    const THREE = window.THREE;
    if (!thumbRenderer) {
      try { thumbRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); thumbRenderer.setSize(256, 144); }
      catch (e) { while (thumbQueue.length) thumbQueue.shift().resolve(null); thumbWorkerActive = false; return; }
    }
    const scene = new THREE.Scene();
    const envRT = createStudioEnvironment(thumbRenderer, scene, 1.08);
    addStudioLights(scene, 1.0);
    const camera = new THREE.PerspectiveCamera(34, 256 / 144, 0.02, 40);

    while (thumbQueue.length > 0) {
      const task = thumbQueue.shift();
      if (thumbCache[task.cacheKey]) { task.resolve(thumbCache[task.cacheKey]); continue; }
      try {
        const rig = await buildWeaponRig(task.weaponId, { finish: task.finishId, targetLength: 2.1 });
        const piv = new THREE.Group(); piv.rotation.y = -Math.PI / 2.25; piv.rotation.x = 0.06; piv.add(rig.group); scene.add(piv);
        if (rig.normBox && !rig.normBox.isEmpty()) fitCameraToBox(camera, rig.normBox, 1.12);
        else fitCameraToObject(camera, piv, 1.12);
        thumbRenderer.render(scene, camera);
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
    buildCharmMesh: buildCharmMesh,
    computeStrictMeshBounds: computeStrictMeshBounds,
    fitCameraToBox: fitCameraToBox,
    fitCameraToObject: fitCameraToObject,
    mountViewer: mountViewer,
    mountCharmViewer: mountCharmViewer,
    getThumbnail: getThumbnail
  };
})();