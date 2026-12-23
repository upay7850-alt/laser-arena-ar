/* weapon3d.js - Laser Arena AR v3.8 (models/ Paths, Smart Resize Cache, Auto-Refit Bounding Fit for Light Pass/Store, Zero Clipping & Safe Dispose) */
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

  // Reference-counted createImageBitmap guard so concurrent GLB parses never restore early
  let cibDisableDepth = 0;
  let cibHadOrig = false;
  let cibOrigFn = null;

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
        if (!window.THREE) {
          await loadScriptOnce(THREE_CDN + '/build/three.min.js');
        }
        if (window.THREE && !window.THREE.GLTFLoader) {
          await loadScriptOnce(THREE_CDN + '/examples/js/loaders/GLTFLoader.js');
        }
        if (window.THREE && !window.THREE.DRACOLoader) {
          try {
            await loadScriptOnce(THREE_CDN + '/examples/js/loaders/DRACOLoader.js');
          } catch (drErr) {
            console.warn('[w3d] DRACOLoader failed:', drErr);
          }
        }
        if (window.THREE && !window.THREE.SkeletonUtils) {
          try {
            await loadScriptOnce(THREE_CDN + '/examples/js/utils/SkeletonUtils.js');
          } catch (skErr) {
            console.warn('[w3d] SkeletonUtils failed:', skErr);
          }
        }
        const ok = !!(window.THREE && window.THREE.GLTFLoader);
        if (!ok || !window.THREE.DRACOLoader || !window.THREE.SkeletonUtils) {
          enginePromise = null;
        }
        return ok;
      } catch (e) {
        enginePromise = null;
        return false;
      }
    })();

    return enginePromise;
  }

  function preloadEngine() {
    ensureEngine();
  }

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
      } catch (e) {
        console.warn('[w3d] DRACOLoader init warning:', e);
      }
    }
    return loader;
  }

  function validateGLBBuffer(buf, url) {
    if (!buf || buf.byteLength < 12) {
      throw new Error('Empty/corrupt GLB (' + (buf ? buf.byteLength : 0) + ' B)');
    }
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf, 0, Math.min(40, buf.byteLength));
    const head4 = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);

    if (head4 === 'glTF') {
      const version = view.getUint32(4, true);
      const declaredLen = view.getUint32(8, true);
      if (version !== 2) {
        throw new Error('Unsupported GLB v' + version + ' (need v2)');
      }
      if (declaredLen > buf.byteLength) {
        throw new Error('Truncated GLB (' + buf.byteLength + '/' + declaredLen + ' B)');
      }
      return;
    }

    const sampleLen = Math.min(24, bytes.length);
    let headStr = '';
    for (let i = 0; i < sampleLen; i++) headStr += String.fromCharCode(bytes[i]);

    if (/^version\s+https:\/\/git-lfs/i.test(headStr)) {
      throw new Error('Git LFS pointer, not real GLB');
    }
    if (/^\s*<(!do|htm)/i.test(headStr)) {
      throw new Error('HTML page returned (check path/404)');
    }
    if (/^\s*\{/.test(headStr)) {
      return;
    }
    throw new Error('Invalid GLB header (' + buf.byteLength + ' B): ' + url);
  }

  function formatParseError(err, url) {
    if (err && err.target && err.target.tagName === 'IMG') {
      return 'Image texture decode error';
    }
    const raw = (err && err.message) ? String(err.message) : '';
    if (!raw) return 'Texture/Model decode error: ' + url;
    if (/meshopt/i.test(raw)) return 'Meshopt GLB unsupported — re-export plain GLB';
    if (/ktx2|basisu/i.test(raw)) return 'KTX2 texture unsupported — re-export plain GLB';
    if (/draco/i.test(raw) && !(window.THREE && window.THREE.DRACOLoader)) {
      return 'DRACOLoader missing — check internet';
    }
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
        loader.parse(buf, basePath, function (gltf) {
          finish(resolve, gltf);
        }, function (err) {
          finish(reject, new Error(formatParseError(err, url)));
        });
      } catch (syncErr) {
        finish(reject, new Error(formatParseError(syncErr, url)));
      }
    });
  }

  function stripBrokenGLBImages(buf) {
    try {
      if (typeof TextDecoder === 'undefined' || typeof TextEncoder === 'undefined') return null;
      if (!buf || buf.byteLength < 20) return null;

      const view = new DataView(buf);
      if (view.getUint32(0, true) !== 0x46546C67) return null;
      if (view.getUint32(4, true) !== 2) return null;

      const jsonLen = view.getUint32(12, true);
      const jsonType = view.getUint32(16, true);
      if (jsonType !== 0x4E4F534A || 20 + jsonLen > buf.byteLength) return null;

      const jsonStr = new TextDecoder('utf-8').decode(new Uint8Array(buf, 20, jsonLen));
      const json = JSON.parse(jsonStr);

      if (Array.isArray(json.materials)) {
        json.materials.forEach(function (m) {
          if (!m) return;
          if (m.pbrMetallicRoughness) {
            delete m.pbrMetallicRoughness.baseColorTexture;
            delete m.pbrMetallicRoughness.metallicRoughnessTexture;
            if (!m.pbrMetallicRoughness.baseColorFactor) {
              m.pbrMetallicRoughness.baseColorFactor = [0.22, 0.25, 0.30, 1];
            }
          } else {
            m.pbrMetallicRoughness = {
              baseColorFactor: [0.22, 0.25, 0.30, 1],
              metallicFactor: 0.45,
              roughnessFactor: 0.42
            };
          }
          delete m.normalTexture;
          delete m.occlusionTexture;
          delete m.emissiveTexture;
          if (m.extensions) {
            if (m.extensions.KHR_materials_pbrSpecularGlossiness) {
              delete m.extensions.KHR_materials_pbrSpecularGlossiness.diffuseTexture;
              delete m.extensions.KHR_materials_pbrSpecularGlossiness.specularGlossinessTexture;
            }
            if (m.extensions.KHR_materials_unlit) {
              delete m.extensions.KHR_materials_unlit;
            }
          }
        });
      }
      delete json.textures;
      delete json.images;
      delete json.samplers;

      if (Array.isArray(json.extensionsUsed)) {
        json.extensionsUsed = json.extensionsUsed.filter(function (ex) {
          return !/webp|basisu|ktx2/i.test(ex);
        });
      }
      if (Array.isArray(json.extensionsRequired)) {
        json.extensionsRequired = json.extensionsRequired.filter(function (ex) {
          return !/webp|basisu|ktx2/i.test(ex);
        });
      }

      const newJsonRaw = new TextEncoder().encode(JSON.stringify(json));
      const paddedJsonLen = (newJsonRaw.length + 3) & ~3;
      const binTail = new Uint8Array(buf, 20 + jsonLen);

      const totalLen = 12 + 8 + paddedJsonLen + binTail.length;
      const out = new Uint8Array(totalLen);
      const outView = new DataView(out.buffer);

      outView.setUint32(0, 0x46546C67, true);
      outView.setUint32(4, 2, true);
      outView.setUint32(8, totalLen, true);
      outView.setUint32(12, paddedJsonLen, true);
      outView.setUint32(16, 0x4E4F534A, true);

      out.set(newJsonRaw, 20);
      for (let i = newJsonRaw.length; i < paddedJsonLen; i++) out[20 + i] = 0x20;
      if (binTail.length > 0) out.set(binTail, 20 + paddedJsonLen);

      return out.buffer;
    } catch (e) {
      return null;
    }
  }

  function clearGLBCache(url) {
    if (url) {
      delete gltfCache[url];
      delete gltfLoading[url];
    } else {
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
      if (!res.ok) {
        throw new Error('HTTP ' + res.status + ' (' + url + ')');
      }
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
          console.warn('[w3d] GLB texture/parse retry with gunmetal fallback:', url, msg);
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
    try {
      return await loadGLBSingle(url);
    } catch (e1) {
      if (fallbackUrl) {
        try {
          return await loadGLBSingle(fallbackUrl);
        } catch (e2) {
          const m1 = e1 && e1.message ? e1.message : 'Primary failed';
          const m2 = e2 && e2.message ? e2.message : '';
          throw new Error(/HTTP 404/i.test(m2) ? m1 : (m1 + ' | ' + m2));
        }
      }
      throw e1;
    }
  }

  function getWeaponGLBPath(weaponId) {
    const id = String(weaponId || 'spark9').toLowerCase();
    const mapped = (window.LW && window.LW.weapons && window.LW.weapons.MODEL_PATHS && window.LW.weapons.MODEL_PATHS[id]) || null;
    return {
      primary: mapped || ('models/' + id + '.glb'),
      fallback: null
    };
  }

  function createStudioEnvironment(renderer, scene, exposure) {
    const THREE = window.THREE;
    if (!renderer || !scene || !THREE.PMREMGenerator) return null;

    try {
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = exposure || 1.02;

      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');

      const sky = ctx.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#cbd5e1');
      sky.addColorStop(0.35, '#64748b');
      sky.addColorStop(0.65, '#334155');
      sky.addColorStop(1, '#0f172a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 256);

      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(60, 24, 140, 32);
      ctx.fillRect(310, 28, 130, 30);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(14, 108, 70, 24);
      ctx.fillRect(425, 108, 70, 24);

      const tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.encoding = THREE.sRGBEncoding;

      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(tex);
      scene.environment = rt.texture;

      tex.dispose();
      pmrem.dispose();
      return rt;
    } catch (e) {
      return null;
    }
  }

  function addStudioLights(scene, intensityScale) {
    const THREE = window.THREE;
    const k = intensityScale || 1;
    const amb = new THREE.AmbientLight(0xffffff, 0.45 * k);
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.58 * k);

    const key = new THREE.DirectionalLight(0xffffff, 1.15 * k);
    key.position.set(5, 7, 6);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.52 * k);
    fill.position.set(-6, 3, 5);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65 * k);
    rim.position.set(0, 4, -6);

    scene.add(amb, hemi, key, fill, rim);
  }

  function brightenModel(root) {
    if (!root) return;
    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const cloned = mats.map(function (m) {
        const cm = m.clone();
        if (typeof cm.envMapIntensity === 'number') {
          cm.envMapIntensity = 0.62;
        }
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

  function makeFinishTexture(finishId) {
    if (!finishId || finishId === 'FACTORY') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    if (finishId === 'MASTERY') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 22;
      for (let i = -256; i < 512; i += 52) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
      }
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      for (let i = -256; i < 512; i += 52) {
        ctx.beginPath(); ctx.moveTo(i + 20, 0); ctx.lineTo(i + 276, 256); ctx.stroke();
      }
    } else if (finishId === 'CARBON_WEAVE') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 16) {
        for (let x = 0; x < 256; x += 16) {
          ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#334155' : '#0f172a';
          ctx.fillRect(x, y, 16, 16);
        }
      }
      ctx.fillStyle = 'rgba(239,68,68,0.45)';
      ctx.fillRect(0, 120, 256, 12);
    } else if (finishId === 'ARCTIC_SHIFT') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(140, 0); ctx.lineTo(75, 130); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(140, 256); ctx.lineTo(256, 110); ctx.lineTo(256, 256); ctx.closePath(); ctx.fill();
    } else if (finishId === 'LAVA_CORE') {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 50); ctx.lineTo(80, 115); ctx.lineTo(170, 45); ctx.lineTo(256, 120);
      ctx.moveTo(20, 230); ctx.lineTo(130, 150); ctx.lineTo(240, 220);
      ctx.stroke();
    } else if (finishId === 'SURVEY') {
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#bef264';
      ctx.lineWidth = 4;
      for (let y = 24; y < 256; y += 38) {
        ctx.beginPath();
        ctx.moveTo(0, y); ctx.quadraticCurveTo(90, y - 22, 160, y); ctx.quadraticCurveTo(210, y + 18, 256, y);
        ctx.stroke();
      }
    } else if (finishId === 'SCOUT_CAMO') {
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(20, 30, 90, 54);
      ctx.fillRect(140, 120, 96, 62);
      ctx.fillStyle = '#052e16';
      ctx.fillRect(50, 160, 110, 50);
    } else if (finishId === 'RECON_MATTE') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 4;
      for (let i = -256; i < 512; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 256); ctx.lineTo(i + 256, 0); ctx.stroke();
      }
    } else if (finishId === 'GLOWTIDE') {
      ctx.fillStyle = '#091529';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#2dd4bf';
      for (let i = 0; i < 32; i++) {
        ctx.beginPath();
        ctx.arc((i * 53) % 240 + 8, (i * 89) % 240 + 8, 5 + (i % 4) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new window.THREE.CanvasTexture(c);
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.encoding = window.THREE.sRGBEncoding;
    return tex;
  }

  function applyFinishToModel(root, finishId) {
    if (!root || !finishId || finishId === 'FACTORY') return null;
    const tex = makeFinishTexture(finishId);
    const tintMap = {
      MASTERY: 0xe0f2fe,
      CARBON_WEAVE: 0x64748b,
      ARCTIC_SHIFT: 0xe2e8f0,
      LAVA_CORE: 0xf97316,
      SURVEY: 0x84cc16,
      SCOUT_CAMO: 0x22c55e,
      RECON_MATTE: 0x06b6d4,
      GLOWTIDE: 0x2dd4bf
    };
    const tint = tintMap[finishId] || 0xffffff;

    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(function (m) {
        if (m.color) m.color.setHex(tint);
        if (tex && !m.map) m.map = tex;
        if (finishId === 'GLOWTIDE' || finishId === 'LAVA_CORE') {
          if (m.emissive) {
            m.emissive.setHex(finishId === 'GLOWTIDE' ? 0x0d9488 : 0x9a3412);
            m.emissiveIntensity = 0.35;
          }
        }
        m.needsUpdate = true;
      });
    });

    return tex;
  }

  function analyzeAndStandardizeWeapon(rawScene, targetLength) {
    const THREE = window.THREE;
    const inner = rawScene.clone(true);
    brightenModel(inner);

    const gLen = new THREE.Group();
    gLen.add(inner);
    gLen.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(gLen);
    let size = box.getSize(new THREE.Vector3());

    if (size.x >= size.y && size.x > size.z * 1.1) {
      gLen.rotation.y = Math.PI / 2;
    } else if (size.y > size.x && size.y > size.z * 1.1) {
      gLen.rotation.x = Math.PI / 2;
    }

    const gRoll = new THREE.Group();
    gRoll.add(gLen);
    gRoll.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(gRoll);
    size = box.getSize(new THREE.Vector3());

    if (size.x > size.y * 1.15) {
      gRoll.rotation.z = Math.PI / 2;
      gRoll.updateMatrixWorld(true);
    }

    const vTmp = new THREE.Vector3();
    box = new THREE.Box3().setFromObject(gRoll);
    const midY = (box.min.y + box.max.y) * 0.5;
    let sumY = 0, cntY = 0;
    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 900));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        sumY += vTmp.y;
        cntY++;
      }
    });
    if (cntY > 0 && (sumY / cntY) < midY) {
      gRoll.rotation.z += Math.PI;
      gRoll.updateMatrixWorld(true);
    }

    const gFlip = new THREE.Group();
    gFlip.add(gRoll);
    gFlip.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(gFlip);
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

    if (minEndCnt > 0 && maxEndCnt > 0) {
      const minSpanY = minEndMaxY - minEndMinY;
      const maxSpanY = maxEndMaxY - maxEndMinY;
      if (minSpanY < maxSpanY * 0.88) {
        gFlip.rotation.y = Math.PI;
        gFlip.updateMatrixWorld(true);
      }
    }

    box = new THREE.Box3().setFromObject(gFlip);
    const center = box.getCenter(new THREE.Vector3());
    size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = (targetLength || 2.15) / maxDim;

    gFlip.position.sub(center);
    const normWrap = new THREE.Group();
    normWrap.add(gFlip);
    normWrap.scale.setScalar(scale);
    normWrap.updateMatrixWorld(true);

    // v3.8: स्केल के बाद एक बार फिर (0,0,0) पर री-सेंटर करें ताकि किसी मॉडल का ऑफ़सेट न बचे
    let normBox = new THREE.Box3().setFromObject(normWrap);
    const normCenter = normBox.getCenter(new THREE.Vector3());
    normWrap.position.sub(normCenter);
    normWrap.updateMatrixWorld(true);
    normBox = new THREE.Box3().setFromObject(normWrap);

    const normSize = normBox.getSize(new THREE.Vector3());
    let tipSumX = 0, tipSumY = 0, tipCnt = 0;
    const tipZThresh = normBox.max.z - normSize.z * 0.1;

    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 900));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (vTmp.z >= tipZThresh && vTmp.y > normBox.min.y + normSize.y * 0.35) {
          tipSumX += vTmp.x;
          tipSumY += vTmp.y;
          tipCnt++;
        }
      }
    });

    const invS = 1 / scale;
    const muzzleX = (tipCnt > 0 ? (tipSumX / tipCnt) : 0) * invS;
    const muzzleY = (tipCnt > 0 ? (tipSumY / tipCnt) : (normBox.max.y - normSize.y * 0.28)) * invS;
    const muzzleZ = normBox.max.z * invS;

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(muzzleX, muzzleY, muzzleZ);
    normWrap.add(muzzleAnchor);

    const anchors = {
      muzzle: new THREE.Vector3(muzzleX, muzzleY, muzzleZ),
      charm: new THREE.Vector3((normSize.x * 0.54) * invS, (muzzleY - normSize.y * 0.14) * invS, (-normSize.z * 0.14) * invS),
      u: invS
    };

    return {
      normWrap: normWrap,
      muzzleAnchor: muzzleAnchor,
      anchors: anchors
    };
  }

  function buildOptionalCharm(normWrap, anchors, charmId) {
    if (!charmId) return null;
    const THREE = window.THREE;
    const u = anchors.u;
    const charmColors = {
      DOG_TAG: 0x94a3b8, HEX_NUT: 0x64748b, DICE: 0xf8fafc,
      BULLET: 0xd97706, STAR: 0x38bdf8, BOLT: 0x22d3ee,
      PROP: 0x2dd4bf, CROWN: 0xfacc15
    };
    const cc = charmColors[charmId] || 0x38bdf8;
    const charmPivot = new THREE.Group();

    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008 * u, 0.008 * u, 0.08 * u, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.7 })
    );
    chain.userData._lwOwnGeo = true;
    chain.position.y = -0.04 * u;
    charmPivot.add(chain);

    const body = new THREE.Mesh(
      charmId === 'DICE' ? new THREE.BoxGeometry(0.075 * u, 0.075 * u, 0.075 * u)
        : new THREE.OctahedronGeometry(0.055 * u, 0),
      new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.5 })
    );
    body.userData._lwOwnGeo = true;
    body.position.y = -0.105 * u;
    charmPivot.add(body);
    charmPivot.position.copy(anchors.charm);
    normWrap.add(charmPivot);
    return charmPivot;
  }

  async function buildWeaponRig(weaponId, opts) {
    const o = opts || {};
    const ok = await ensureEngine();
    if (!ok) return null;

    const paths = getWeaponGLBPath(weaponId);
    const gltf = await loadGLB(paths.primary, paths.fallback);

    const std = analyzeAndStandardizeWeapon(gltf.scene, o.targetLength || 2.15);
    const finishTex = applyFinishToModel(std.normWrap, o.finish || 'FACTORY');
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
        if (finishTex) { try { finishTex.dispose(); } catch (e) {} }
      }
    };
  }

  // v3.8: Box3 X/Y/Z + hFov/vFov डबल-फिट — कोई भी गन (SOLARIS/KRONOS/PISTOL) कभी क्लिप या ओवर-ज़ूम नहीं होगी
  function fitCameraToObject(camera, obj, padding) {
    const THREE = window.THREE;
    if (!camera || !obj || !THREE) return;
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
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
    if (containerEl._lwCleanup3D) {
      try { containerEl._lwCleanup3D(); } catch (e) {}
    }

    containerEl.innerHTML =
      '<div class="lw-3d-loader">' +
      '<div class="lw-3d-spinner"></div>' +
      '<div class="lw-3d-loader-txt">LOADING 3D...</div></div>';

    let isAlive = true;
    let renderer = null;
    let envRT = null;
    let scene = null;
    let camera = null;
    let pivot = null;
    let activeRig = null;
    let animId = null;
    let resizeObs = null;
    let lastW = 0;
    let lastH = 0;
    let needsRefit = false;
    const activeBeams = [];

    let curWeaponId = o.weaponId || 'spark9';
    let curFinish = o.finish || 'FACTORY';
    let curParts = o.parts || {};
    let curCharm = o.charm || null;
    let loadTicket = 0;

    function updateSize() {
      if (!renderer || !camera || !containerEl) return false;
      const w = Math.round(containerEl.clientWidth || 0);
      const h = Math.round(containerEl.clientHeight || 0);
      if (w <= 4 || h <= 4) return false;
      if (w !== lastW || h !== lastH) {
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        needsRefit = true;
      }
      return true;
    }

    function refitNow() {
      if (!isAlive || !camera || !pivot || !activeRig) return;
      updateSize();
      if (lastW > 4 && lastH > 4) {
        fitCameraToObject(camera, pivot, o.fillPadding || 1.16);
        needsRefit = false;
      }
    }

    async function loadCurrentWeapon() {
      const myTicket = ++loadTicket;
      const loaderEl = containerEl.querySelector('.lw-3d-loader');
      if (loaderEl) {
        loaderEl.innerHTML = '<div class="lw-3d-spinner"></div><div class="lw-3d-loader-txt">LOADING 3D...</div>';
        loaderEl.style.display = 'flex';
      }

      const ok = await ensureEngine();
      if (!ok || !isAlive || myTicket !== loadTicket) return;

      const THREE = window.THREE;
      if (!renderer) {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(36, 1.6, 0.02, 60);

        try {
          renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
        } catch (err) {
          return;
        }

        envRT = createStudioEnvironment(renderer, scene, 1.02);
        addStudioLights(scene, 1.0);

        pivot = new THREE.Group();
        pivot.rotation.y = o.initialYaw !== undefined ? o.initialYaw : -Math.PI / 2.25;
        pivot.rotation.x = o.initialPitch !== undefined ? o.initialPitch : 0.06;
        scene.add(pivot);

        renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;';
        containerEl.appendChild(renderer.domElement);

        let down = false, sx = 0, sy = 0, moved = false;
        renderer.domElement.addEventListener('pointerdown', function (e) {
          down = true; moved = false; sx = e.clientX; sy = e.clientY;
          try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {}
        });
        renderer.domElement.addEventListener('pointermove', function (e) {
          if (!down || !pivot) return;
          const rot = window.innerHeight > window.innerWidth;
          const rDx = e.clientX - sx, rDy = e.clientY - sy;
          const dx = rot ? rDy : rDx;
          const dy = rot ? -rDx : rDy;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
          pivot.rotation.y += dx * 0.014;
          pivot.rotation.x = Math.max(-0.65, Math.min(0.65, pivot.rotation.x + dy * 0.01));
          sx = e.clientX; sy = e.clientY;
        });
        function endDrag() {
          if (down && !moved && typeof o.onTap === 'function') o.onTap();
          down = false;
        }
        renderer.domElement.addEventListener('pointerup', endDrag);
        renderer.domElement.addEventListener('pointercancel', endDrag);

        if (typeof ResizeObserver !== 'undefined') {
          resizeObs = new ResizeObserver(function () {
            lastW = 0; lastH = 0;
            updateSize();
            if (activeRig) refitNow();
          });
          resizeObs.observe(containerEl);
        }

        let lastT = performance.now();
        function loop(ts) {
          if (!isAlive) return;
          const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
          lastT = ts;

          if (activeRig && activeRig.charmPivot) {
            activeRig.charmPivot.rotation.z = Math.sin(ts * 0.004) * 0.14;
          }
          if (pivot) pivot.position.z += (0 - pivot.position.z) * Math.min(1, dt * 14);

          for (let i = activeBeams.length - 1; i >= 0; i--) {
            const b = activeBeams[i];
            b.life -= dt;
            b.mesh.position.addScaledVector(b.dir, dt * 14);
            if (b.life <= 0) {
              scene.remove(b.mesh);
              b.mesh.geometry.dispose();
              b.mesh.material.dispose();
              activeBeams.splice(i, 1);
            } else {
              b.mesh.material.opacity = b.life / b.maxLife;
            }
          }

          if (updateSize()) {
            if (needsRefit && activeRig) refitNow();
            renderer.render(scene, camera);
          }
          animId = requestAnimationFrame(loop);
        }
        animId = requestAnimationFrame(loop);
      }

      try {
        const rig = await buildWeaponRig(curWeaponId, {
          finish: curFinish,
          parts: curParts,
          charm: curCharm,
          targetLength: 2.15
        });

        if (!isAlive || myTicket !== loadTicket) {
          if (rig) rig.dispose();
          return;
        }
        if (activeRig) {
          pivot.remove(activeRig.group);
          activeRig.dispose();
          activeRig = null;
        }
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
        // CSS मोडल एनिमेशन सेटल होने के बाद डबल-चेक रीफिट
        setTimeout(function () { if (isAlive && myTicket === loadTicket && activeRig) refitNow(); }, 70);
        setTimeout(function () { if (isAlive && myTicket === loadTicket && activeRig) refitNow(); }, 230);
      } catch (err) {
        const reason = escText(err && err.message ? String(err.message).slice(0, 120) : 'Check GLB file');
        if (loaderEl) {
          loaderEl.innerHTML =
            '<div class="lw-3d-loader-txt" style="color:#f87171;text-align:center;padding:0 12px;">' +
            'MODEL LOAD FAILED<br><span style="font-size:9px;color:#cbd5e1;font-family:sans-serif;">' +
            reason + '</span></div>';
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
      fireTracer: function (colorHexStr) {
        if (!isAlive || !scene || !activeRig || !window.THREE) return;
        const THREE = window.THREE;
        const col = colorHexStr ? parseInt(String(colorHexStr).replace('#', ''), 16) : 0x38bdf8;
        pivot.position.z -= 0.08;

        const muzzlePos = new THREE.Vector3();
        activeRig.muzzleAnchor.getWorldPosition(muzzlePos);

        const fwdDir = new THREE.Vector3(0, 0, 1);
        fwdDir.applyQuaternion(pivot.getWorldQuaternion(new THREE.Quaternion())).normalize();

        const flash = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 8, 8),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 })
        );
        flash.position.copy(muzzlePos);
        scene.add(flash);
        activeBeams.push({ mesh: flash, dir: new THREE.Vector3(0, 0, 0), life: 0.1, maxLife: 0.1 });

        const boltGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8);
        boltGeo.rotateX(Math.PI / 2);
        const bolt = new THREE.Mesh(
          boltGeo,
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1 })
        );
        bolt.position.copy(muzzlePos).addScaledVector(fwdDir, 0.36);
        bolt.lookAt(muzzlePos.clone().addScaledVector(fwdDir, 4));
        scene.add(bolt);
        activeBeams.push({ mesh: bolt, dir: fwdDir, life: 0.35, maxLife: 0.35 });
      },
      destroy: function () {
        isAlive = false;
        if (animId) cancelAnimationFrame(animId);
        if (resizeObs) { try { resizeObs.disconnect(); } catch (e) {} }
        if (activeRig) {
          if (pivot) pivot.remove(activeRig.group);
          activeRig.dispose();
          activeRig = null;
        }
        activeBeams.forEach(function (b) {
          if (scene) scene.remove(b.mesh);
          if (b.mesh.geometry) b.mesh.geometry.dispose();
          if (b.mesh.material) b.mesh.material.dispose();
        });
        activeBeams.length = 0;
        if (envRT && envRT.dispose) { try { envRT.dispose(); } catch (e) {} }
        if (renderer) {
          try { renderer.dispose(); } catch (e) {}
          if (renderer.domElement && renderer.domElement.parentNode) renderer.domElement.remove();
          renderer = null;
        }
      }
    };

    containerEl._lwCleanup3D = controller.destroy;
    return controller;
  }

  async function processThumbQueue() {
    if (thumbWorkerActive) return;
    thumbWorkerActive = true;

    const ok = await ensureEngine();
    if (!ok) {
      while (thumbQueue.length) thumbQueue.shift().resolve(null);
      thumbWorkerActive = false;
      return;
    }

    const THREE = window.THREE;
    if (!thumbRenderer) {
      try {
        thumbRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
        thumbRenderer.setSize(280, 160);
      } catch (e) {
        while (thumbQueue.length) thumbQueue.shift().resolve(null);
        thumbWorkerActive = false;
        return;
      }
    }

    const scene = new THREE.Scene();
    const envRT = createStudioEnvironment(thumbRenderer, scene, 1.02);
    addStudioLights(scene, 1.0);
    const camera = new THREE.PerspectiveCamera(34, 280 / 160, 0.02, 40);

    while (thumbQueue.length > 0) {
      const task = thumbQueue.shift();
      if (thumbCache[task.cacheKey]) {
        task.resolve(thumbCache[task.cacheKey]);
        continue;
      }
      try {
        const rig = await buildWeaponRig(task.weaponId, { finish: task.finishId, targetLength: 2.1 });
        const piv = new THREE.Group();
        piv.rotation.y = -Math.PI / 2.25;
        piv.rotation.x = 0.06;
        piv.add(rig.group);
        scene.add(piv);

        fitCameraToObject(camera, piv, 1.12);
        thumbRenderer.render(scene, camera);
        const dataUrl = thumbRenderer.domElement.toDataURL('image/png');
        thumbCache[task.cacheKey] = dataUrl;

        scene.remove(piv);
        rig.dispose();
        task.resolve(dataUrl);
      } catch (err) {
        task.resolve(null);
      }
    }

    if (envRT && envRT.dispose) { try { envRT.dispose(); } catch (e) {} }
    if (thumbRenderer) {
      try { thumbRenderer.dispose(); } catch (e) {}
      thumbRenderer = null;
    }
    thumbWorkerActive = false;
  }

  function getThumbnail(weaponId, finishId) {
    const id = String(weaponId || 'spark9').toLowerCase();
    const fin = String(finishId || 'FACTORY').toUpperCase();
    const cacheKey = id + '__' + fin;
    if (thumbCache[cacheKey]) return Promise.resolve(thumbCache[cacheKey]);
    return new Promise(function (resolve) {
      thumbQueue.push({ weaponId: id, finishId: fin, cacheKey: cacheKey, resolve: resolve });
      processThumbQueue();
    });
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