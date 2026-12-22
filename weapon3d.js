/* weapon3d.js - Unified Zero-Bug 3D GLB Engine, Procedural 3D Attachments (Silencer/Optics/Charms), Studio PMREM Lighting & Store 3D Thumbnails */
(function () {
  const THREE_CDN = 'https:' + '//cdn.jsdelivr.net/npm/three@0.128.0';
  let enginePromise = null;
  const gltfCache = {};
  const gltfLoading = {};
  const thumbCache = {};
  const thumbQueue = [];
  let thumbWorkerActive = false;
  let thumbRenderer = null;

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[data-lw-dyn="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') return resolve();
        if (existing.getAttribute('data-error') === '1') return reject(new Error('Script failed'));
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.setAttribute('data-lw-dyn', src);
      s.onload = function () {
        s.setAttribute('data-loaded', '1');
        resolve();
      };
      s.onerror = function (err) {
        s.setAttribute('data-error', '1');
        reject(err);
      };
      document.head.appendChild(s);
    });
  }

  function ensureEngine() {
    if (window.THREE && window.THREE.GLTFLoader) {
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
        if (window.THREE && !window.THREE.SkeletonUtils) {
          await loadScriptOnce(THREE_CDN + '/examples/js/utils/SkeletonUtils.js').catch(function () {});
        }
        return !!(window.THREE && window.THREE.GLTFLoader);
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

  function loadGLBSingle(url) {
    if (gltfCache[url]) return Promise.resolve(gltfCache[url]);
    if (gltfLoading[url]) return gltfLoading[url];

    gltfLoading[url] = ensureEngine().then(function (ok) {
      if (!ok) throw new Error('Three.js not loaded');
      return new Promise(function (resolve, reject) {
        const loader = new window.THREE.GLTFLoader();
        loader.load(url, function (gltf) {
          gltfCache[url] = gltf;
          delete gltfLoading[url];
          resolve(gltf);
        }, undefined, function (err) {
          delete gltfLoading[url];
          reject(err || new Error('GLB load error: ' + url));
        });
      });
    });

    return gltfLoading[url];
  }

  async function loadGLB(url, fallbackUrl) {
    try {
      return await loadGLBSingle(url);
    } catch (e) {
      if (fallbackUrl) {
        return await loadGLBSingle(fallbackUrl);
      }
      throw e;
    }
  }

  function getWeaponGLBPath(weaponId) {
    const id = String(weaponId || 'viper').toLowerCase();
    return {
      primary: './' + id + '.glb',
      fallback: id === 'kodiak' ? './Kodiak.glb' : null
    };
  }

  // Creates a bright procedural Studio Softbox Reflection Map so metallic PBR guns shine clearly
  function createStudioEnvironment(renderer, scene) {
    const THREE = window.THREE;
    if (!renderer || !scene || !THREE.PMREMGenerator) return null;

    try {
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.38;

      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');

      const sky = ctx.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#ffffff');
      sky.addColorStop(0.28, '#dbeafe');
      sky.addColorStop(0.55, '#64748b');
      sky.addColorStop(0.82, '#334155');
      sky.addColorStop(1, '#1e293b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 512, 256);

      // Studio softbox highlights for crisp metallic bevel reflections
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(40, 18, 170, 52);
      ctx.fillRect(295, 22, 165, 48);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(10, 95, 110, 44);
      ctx.fillRect(390, 95, 110, 44);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(185, 105, 140, 32);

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
    const amb = new THREE.AmbientLight(0xffffff, 0.95 * k);
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.15 * k);

    const key = new THREE.DirectionalLight(0xffffff, 1.85 * k);
    key.position.set(5, 7, 6);

    const fill = new THREE.DirectionalLight(0xbae6fd, 1.1 * k);
    fill.position.set(-6, 3, 5);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.15 * k);
    rim.position.set(0, 4, -6);

    const frontBounce = new THREE.DirectionalLight(0xffffff, 0.75 * k);
    frontBounce.position.set(0, -3, 6);

    scene.add(amb, hemi, key, fill, rim, frontBounce);
  }

  function brightenModel(root) {
    if (!root) return;
    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const cloned = mats.map(function (m) {
        const cm = m.clone();
        if (typeof cm.metalness === 'number') {
          cm.metalness = Math.min(cm.metalness, 0.56);
        }
        if (typeof cm.roughness === 'number') {
          cm.roughness = Math.max(cm.roughness, 0.24);
        }
        if (cm.color) {
          const lum = cm.color.r * 0.299 + cm.color.g * 0.587 + cm.color.b * 0.114;
          if (!cm.map && lum < 0.09) {
            cm.color.setHex(0x2d3748);
          } else if (lum < 0.15) {
            cm.color.offsetHSL(0, 0, 0.08);
          }
        }
        if (cm.emissive && !cm.emissiveMap) {
          const eLum = cm.emissive.r + cm.emissive.g + cm.emissive.b;
          if (eLum < 0.02) {
            cm.emissive.setHex(0x0b1526);
            cm.emissiveIntensity = 0.32;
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
      ctx.strokeStyle = '#f8fafc';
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
      ctx.fillStyle = 'rgba(239,68,68,0.4)';
      ctx.fillRect(0, 120, 256, 12);
    } else if (finishId === 'ARCTIC_SHIFT') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(140, 0); ctx.lineTo(75, 130); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#475569';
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
      CARBON_WEAVE: 0x94a3b8,
      ARCTIC_SHIFT: 0xf1f5f9,
      LAVA_CORE: 0xfb923c,
      SURVEY: 0xa3e635,
      SCOUT_CAMO: 0x4ade80,
      RECON_MATTE: 0x22d3ee,
      GLOWTIDE: 0x2dd4bf
    };
    const tint = tintMap[finishId] || 0xffffff;

    root.traverse(function (node) {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(function (m) {
        if (m.color) m.color.setHex(tint);
        if (tex && !m.map) {
          m.map = tex;
        }
        if (finishId === 'GLOWTIDE' || finishId === 'LAVA_CORE') {
          if (m.emissive) {
            m.emissive.setHex(finishId === 'GLOWTIDE' ? 0x0d9488 : 0x9a3412);
            m.emissiveIntensity = 0.45;
          }
        }
        m.needsUpdate = true;
      });
    });

    return tex;
  }

  // Analyzes actual 3D geometry so the weapon always points +Z (barrel forward, +Y up)
  // and extracts real barrel muzzle & top rail coordinates!
  function analyzeAndStandardizeWeapon(rawScene, targetLength) {
    const THREE = window.THREE;
    const normWrap = new THREE.Group();
    const inner = rawScene.clone(true);
    brightenModel(inner);
    normWrap.add(inner);

    inner.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(inner);
    let size = box.getSize(new THREE.Vector3());

    // Step 1: Ensure longest horizontal dimension lies along Z
    if (size.x > size.z * 1.12) {
      inner.rotation.y = Math.PI / 2;
      inner.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(inner);
      size = box.getSize(new THREE.Vector3());
    }

    // Step 2: Detect which Z end (+Z vs -Z) is the barrel muzzle vs grip/stock!
    // At the muzzle end, vertices sit higher and have a much narrower vertical span than the stock/grip end.
    const posMinZ = box.min.z;
    const posMaxZ = box.max.z;
    const zSpan = Math.max(0.001, posMaxZ - posMinZ);
    const sliceDepth = zSpan * 0.22;

    let minEndSumY = 0, minEndCnt = 0, minEndMinY = Infinity, minEndMaxY = -Infinity;
    let maxEndSumY = 0, maxEndCnt = 0, maxEndMinY = Infinity, maxEndMaxY = -Infinity;
    const vTmp = new THREE.Vector3();

    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 1200));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (vTmp.z <= posMinZ + sliceDepth) {
          minEndSumY += vTmp.y;
          minEndCnt++;
          if (vTmp.y < minEndMinY) minEndMinY = vTmp.y;
          if (vTmp.y > minEndMaxY) minEndMaxY = vTmp.y;
        }
        if (vTmp.z >= posMaxZ - sliceDepth) {
          maxEndSumY += vTmp.y;
          maxEndCnt++;
          if (vTmp.y < maxEndMinY) maxEndMinY = vTmp.y;
          if (vTmp.y > maxEndMaxY) maxEndMaxY = vTmp.y;
        }
      }
    });

    if (minEndCnt > 0 && maxEndCnt > 0) {
      const minSpanY = minEndMaxY - minEndMinY;
      const maxSpanY = maxEndMaxY - maxEndMinY;
      const minAvgY = minEndSumY / minEndCnt;
      const maxAvgY = maxEndSumY / maxEndCnt;
      // If the -Z end has a thinner barrel span (or sits notably higher), flip 180° so muzzle is at +Z
      if (minSpanY < maxSpanY * 0.85 || (Math.abs(minSpanY - maxSpanY) < size.y * 0.08 && minAvgY > maxAvgY)) {
        inner.rotation.y += Math.PI;
        inner.updateMatrixWorld(true);
      }
    }

    // Step 3: Center & Scale safely (translate inner BEFORE scaling normWrap)
    box = new THREE.Box3().setFromObject(inner);
    const center = box.getCenter(new THREE.Vector3());
    size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = (targetLength || 2.15) / maxDim;

    inner.position.sub(center);
    normWrap.scale.setScalar(scale);
    normWrap.updateMatrixWorld(true);

    // Step 4: Measure real normalized anchors (muzzle tip, top rail, under rail, charm side)
    const normBox = new THREE.Box3().setFromObject(normWrap);
    const normSize = normBox.getSize(new THREE.Vector3());

    let tipSumX = 0, tipSumY = 0, tipCnt = 0;
    let railMaxY = normBox.max.y * 0.82;
    const tipZThresh = normBox.max.z - normSize.z * 0.1;

    inner.traverse(function (node) {
      if (!node.isMesh || !node.geometry || !node.geometry.attributes || !node.geometry.attributes.position) return;
      const pos = node.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 1200));
      for (let i = 0; i < pos.count; i += step) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (vTmp.z >= tipZThresh && vTmp.y > normBox.min.y + normSize.y * 0.35) {
          tipSumX += vTmp.x;
          tipSumY += vTmp.y;
          tipCnt++;
        }
        if (Math.abs(vTmp.z) <= normSize.z * 0.25 && vTmp.y > railMaxY) {
          railMaxY = vTmp.y;
        }
      }
    });

    const muzzleX = tipCnt > 0 ? (tipSumX / tipCnt) : 0;
    const muzzleY = tipCnt > 0 ? (tipSumY / tipCnt) : (normBox.max.y - normSize.y * 0.28);

    // Unscale anchors back into normWrap local coordinates so children added to normWrap match automatically
    const invS = 1 / scale;
    const anchors = {
      muzzle: new THREE.Vector3(muzzleX * invS, muzzleY * invS, normBox.max.z * invS),
      optic: new THREE.Vector3(0, (railMaxY + normSize.y * 0.01) * invS, (normSize.z * 0.04) * invS),
      tactical: new THREE.Vector3((normSize.x * 0.38) * invS, (muzzleY - normSize.y * 0.11) * invS, (normBox.max.z * 0.62) * invS),
      grip: new THREE.Vector3(0, (muzzleY - normSize.y * 0.16) * invS, (normBox.max.z * 0.38) * invS),
      mag: new THREE.Vector3(0, (normBox.min.y + normSize.y * 0.04) * invS, (-normSize.z * 0.08) * invS),
      charm: new THREE.Vector3((normSize.x * 0.56) * invS, (muzzleY - normSize.y * 0.14) * invS, (-normSize.z * 0.16) * invS),
      localScaleUnit: invS,
      normSize: normSize
    };

    return {
      normWrap: normWrap,
      anchors: anchors
    };
  }

  // Procedural 3D Attachments attached directly inside the 3D Weapon Group (rotates in true 3D!)
  function build3DAttachments(normWrap, anchors, weaponId, parts, charmId) {
    const THREE = window.THREE;
    const attachRoot = new THREE.Group();
    const u = anchors.localScaleUnit;
    const isPistol = weaponId === 'viper' || weaponId === 'onyx';
    const p = parts || {};

    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.62 });
    const matteBlack = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.4 });
    const brightSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.68 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.85 });

    // 1. MUZZLE (Silencer / Compensator / Flash Hider)
    let muzzleTipExtension = 0;
    const muz = p.MUZZLE || 'std_muzzle';
    if (muz === 'suppressor') {
      const len = (isPistol ? 0.52 : 0.48) * u;
      const rad = (isPistol ? 0.072 : 0.056) * u;
      const sup = new THREE.Group();

      const body = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 18), matteBlack);
      body.rotation.x = Math.PI / 2;
      body.position.z = len * 0.46;
      sup.add(body);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.12, rad * 1.12, len * 0.14, 18), darkMetal);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = len * 0.05;
      sup.add(collar);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, len * 0.06, 18), brightSteel);
      ring.rotation.x = Math.PI / 2;
      ring.position.z = len * 0.78;
      sup.add(ring);

      const bore = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.45, rad * 0.45, 0.02 * u, 12), new THREE.MeshBasicMaterial({ color: 0x020617 }));
      bore.rotation.x = Math.PI / 2;
      bore.position.z = len * 0.93;
      sup.add(bore);

      sup.position.copy(anchors.muzzle);
      attachRoot.add(sup);
      muzzleTipExtension = len * 0.94;
    } else if (muz === 'comp') {
      const len = 0.22 * u;
      const cw = 0.10 * u;
      const ch = 0.12 * u;
      const comp = new THREE.Group();
      const blk = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, len), darkMetal);
      blk.position.z = len * 0.45;
      comp.add(blk);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(cw * 1.06, ch * 0.35, len * 0.55), new THREE.MeshBasicMaterial({ color: 0x020617 }));
      slot.position.z = len * 0.48;
      comp.add(slot);
      comp.position.copy(anchors.muzzle);
      attachRoot.add(comp);
      muzzleTipExtension = len * 0.92;
    } else if (muz === 'flash_hider') {
      const len = 0.18 * u;
      const rad = 0.048 * u;
      const fh = new THREE.Group();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.9, len, 10), brightSteel);
      cyl.rotation.x = Math.PI / 2;
      cyl.position.z = len * 0.45;
      fh.add(cyl);
      fh.position.copy(anchors.muzzle);
      attachRoot.add(fh);
      muzzleTipExtension = len * 0.9;
    }

    // 2. OPTIC (Red Dot / Holo / 2x / 4x / 6x Scope)
    const optic = p.OPTIC || 'irons';
    if (optic !== 'irons') {
      const op = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.11 * u, 0.04 * u, 0.22 * u), matteBlack);
      base.position.y = 0.02 * u;
      op.add(base);

      if (optic === 'scope2x' || optic === 'scope4x' || optic === 'sniper6x') {
        const sLen = (optic === 'sniper6x' ? 0.72 : (optic === 'scope4x' ? 0.56 : 0.42)) * u;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * u, 0.055 * u, sLen, 16), darkMetal);
        tube.rotation.x = Math.PI / 2;
        tube.position.y = 0.11 * u;
        op.add(tube);

        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * u, 0.058 * u, sLen * 0.24, 16), darkMetal);
        bell.rotation.x = Math.PI / 2;
        bell.position.set(0, 0.11 * u, sLen * 0.44);
        op.add(bell);

        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * u, 0.07 * u, 0.015 * u, 16), lensMat);
        glass.rotation.x = Math.PI / 2;
        glass.position.set(0, 0.11 * u, sLen * 0.56);
        op.add(glass);

        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * u, 0.032 * u, 0.045 * u, 12), brightSteel);
        turret.position.set(0, 0.175 * u, 0);
        op.add(turret);
      } else {
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.12 * u, 0.10 * u, 0.17 * u), darkMetal);
        hood.position.y = 0.08 * u;
        op.add(hood);

        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.095 * u, 0.07 * u, 0.012 * u), lensMat);
        glass.position.set(0, 0.08 * u, 0.07 * u);
        op.add(glass);

        const dotCol = optic === 'greenlight' ? 0x00e676 : 0xef4444;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014 * u, 8, 8), new THREE.MeshBasicMaterial({ color: dotCol }));
        dot.position.set(0, 0.082 * u, 0.01 * u);
        op.add(dot);
      }
      op.position.copy(anchors.optic);
      attachRoot.add(op);
    }

    // 3. TACTICAL (Red/Green Laser or Tac Light)
    const tac = p.TACTICAL || 'no_tac';
    if (tac !== 'no_tac') {
      const tg = new THREE.Group();
      const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075 * u, 0.075 * u, 0.22 * u), matteBlack);
      tg.add(boxMesh);

      if (tac === 'tac_light') {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * u, 0.04 * u, 0.03 * u, 12), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        lamp.rotation.x = Math.PI / 2;
        lamp.position.z = 0.12 * u;
        tg.add(lamp);
      } else {
        const lc = tac === 'green_laser' ? 0x00e676 : 0xef4444;
        const beamLen = 0.65 * u;
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008 * u, 0.008 * u, beamLen, 6),
          new THREE.MeshBasicMaterial({ color: lc, transparent: true, opacity: 0.72 })
        );
        beam.rotation.x = Math.PI / 2;
        beam.position.z = 0.12 * u + beamLen * 0.5;
        tg.add(beam);
      }
      tg.position.copy(anchors.tactical);
      attachRoot.add(tg);
    }

    // 4. GRIP (Foregrip / Angled Grip — non-pistols)
    const grp = p.GRIP || 'std_grip';
    if (!isPistol && grp !== 'std_grip') {
      const gg = new THREE.Group();
      if (grp === 'foregrip') {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * u, 0.042 * u, 0.24 * u, 12), matteBlack);
        stem.position.y = -0.12 * u;
        gg.add(stem);
      } else {
        const ang = new THREE.Mesh(new THREE.BoxGeometry(0.08 * u, 0.09 * u, 0.24 * u), matteBlack);
        ang.rotation.x = 0.35;
        ang.position.y = -0.05 * u;
        gg.add(ang);
      }
      gg.position.copy(anchors.grip);
      attachRoot.add(gg);
    }

    // 5. MAGAZINE (Extended / Fast Mag)
    const mag = p.MAGAZINE || 'std_mag';
    if (mag === 'ext_mag' || mag === 'fast_mag') {
      const mg = new THREE.Mesh(
        new THREE.BoxGeometry(0.075 * u, (mag === 'ext_mag' ? 0.16 : 0.07) * u, 0.12 * u),
        mag === 'fast_mag' ? brightSteel : matteBlack
      );
      mg.position.copy(anchors.mag);
      mg.position.y -= 0.06 * u;
      attachRoot.add(mg);
    }

    // 6. CHARM (3D Hanging Charm)
    let charmPivot = null;
    if (charmId) {
      const charmColors = {
        DOG_TAG: 0x94a3b8, HEX_NUT: 0x64748b, DICE: 0xf8fafc,
        BULLET: 0xd97706, STAR: 0x38bdf8, BOLT: 0x22d3ee,
        PROP: 0x2dd4bf, CROWN: 0xfacc15
      };
      const cc = charmColors[charmId] || 0x38bdf8;
      charmPivot = new THREE.Group();
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * u, 0.008 * u, 0.08 * u, 6), brightSteel);
      chain.position.y = -0.04 * u;
      charmPivot.add(chain);

      const charmBody = new THREE.Mesh(
        charmId === 'DICE' ? new THREE.BoxGeometry(0.075 * u, 0.075 * u, 0.075 * u)
          : new THREE.OctahedronGeometry(0.055 * u, 0),
        new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.5 })
      );
      charmBody.position.y = -0.105 * u;
      charmPivot.add(charmBody);

      charmPivot.position.copy(anchors.charm);
      attachRoot.add(charmPivot);
    }

    normWrap.add(attachRoot);

    // Muzzle Anchor positioned cleanly at the very front of the barrel OR attached suppressor!
    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.copy(anchors.muzzle);
    muzzleAnchor.position.z += muzzleTipExtension;
    normWrap.add(muzzleAnchor);

    return {
      attachRoot: attachRoot,
      muzzleAnchor: muzzleAnchor,
      charmPivot: charmPivot
    };
  }

  async function buildWeaponRig(weaponId, opts) {
    const o = opts || {};
    const ok = await ensureEngine();
    if (!ok) return null;

    const THREE = window.THREE;
    const paths = getWeaponGLBPath(weaponId);
    const gltf = await loadGLB(paths.primary, paths.fallback);

    const std = analyzeAndStandardizeWeapon(gltf.scene, o.targetLength || 2.15);
    const finishTex = applyFinishToModel(std.normWrap, o.finish || 'FACTORY');
    const att = build3DAttachments(std.normWrap, std.anchors, weaponId, o.parts, o.charm);

    return {
      group: std.normWrap,
      anchors: std.anchors,
      muzzleAnchor: att.muzzleAnchor,
      charmPivot: att.charmPivot,
      dispose: function () {
        if (finishTex) { try { finishTex.dispose(); } catch (e) {} }
        std.normWrap.traverse(function (n) {
          if (n.isMesh) {
            if (n.geometry && n.geometry.dispose) { try { n.geometry.dispose(); } catch (e) {} }
            if (n.material) {
              const ms = Array.isArray(n.material) ? n.material : [n.material];
              ms.forEach(function (m) { try { m.dispose(); } catch (e) {} });
            }
          }
        });
      }
    };
  }

  // Fits camera distance mathematically so EVERY gun fills the frame cleanly!
  function fitCameraToObject(camera, obj, padding) {
    const THREE = window.THREE;
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (camera.aspect || 1));

    const distH = (size.y * 0.5) / Math.tan(vFov / 2);
    const distW = (size.x * 0.5) / Math.tan(hFov / 2);
    const dist = Math.max(distH, distW) * (padding || 1.18) + (size.z * 0.35);

    camera.position.set(center.x, center.y, Math.max(1.25, dist));
    camera.lookAt(center);
  }

  // =========================================================
  // INTERACTIVE 3D VIEWER (Home, Store Popup, Armory, Gunsmith, Looks, Inspect)
  // =========================================================
  function mountViewer(containerEl, opts) {
    const o = opts || {};
    if (!containerEl) return null;

    if (containerEl._lwCleanup3D) {
      try { containerEl._lwCleanup3D(); } catch (e) {}
    }

    containerEl.innerHTML =
      '<div class="lw-3d-loader" id="lw-3dl-' + Date.now() + '">' +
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
    const activeBeams = [];

    let curWeaponId = o.weaponId || 'viper';
    let curFinish = o.finish || 'FACTORY';
    let curParts = o.parts || {};
    let curCharm = o.charm || null;
    let loadTicket = 0;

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

    async function loadCurrentWeapon() {
      const myTicket = ++loadTicket;
      const loaderEl = containerEl.querySelector('.lw-3d-loader');
      if (loaderEl) loaderEl.style.display = 'flex';

      const ok = await ensureEngine();
      if (!ok || !isAlive || myTicket !== loadTicket) return;

      const THREE = window.THREE;
      if (!renderer) {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(36, 1.6, 0.08, 60);

        try {
          renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
        } catch (err) {
          return;
        }

        envRT = createStudioEnvironment(renderer, scene);
        addStudioLights(scene, 1.0);

        pivot = new THREE.Group();
        pivot.rotation.y = o.initialYaw !== undefined ? o.initialYaw : -Math.PI / 2.25;
        pivot.rotation.x = o.initialPitch !== undefined ? o.initialPitch : 0.07;
        scene.add(pivot);

        renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;';
        containerEl.appendChild(renderer.domElement);

        let down = false;
        let sx = 0, sy = 0;
        let moved = false;

        renderer.domElement.addEventListener('pointerdown', function (e) {
          down = true;
          moved = false;
          sx = e.clientX;
          sy = e.clientY;
          try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {}
        });
        renderer.domElement.addEventListener('pointermove', function (e) {
          if (!down || !pivot) return;
          const isCssRotated = window.innerHeight > window.innerWidth;
          const rDx = e.clientX - sx;
          const rDy = e.clientY - sy;
          const dx = isCssRotated ? rDy : rDx;
          const dy = isCssRotated ? -rDx : rDy;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
          pivot.rotation.y += dx * 0.014;
          pivot.rotation.x = Math.max(-0.65, Math.min(0.65, pivot.rotation.x + dy * 0.01));
          sx = e.clientX;
          sy = e.clientY;
        });
        function endDrag() {
          if (down && !moved && typeof o.onTap === 'function') {
            o.onTap();
          }
          down = false;
        }
        renderer.domElement.addEventListener('pointerup', endDrag);
        renderer.domElement.addEventListener('pointercancel', endDrag);

        if (typeof ResizeObserver !== 'undefined') {
          resizeObs = new ResizeObserver(function () {
            if (updateSize() && activeRig) {
              fitCameraToObject(camera, pivot, o.fillPadding || 1.18);
            }
          });
          resizeObs.observe(containerEl);
        }

        let lastT = performance.now();
        function loop(ts) {
          if (!isAlive) return;
          const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
          lastT = ts;

          if (o.autoSpin && !down && pivot) {
            pivot.rotation.y += dt * 0.35;
          }
          if (activeRig && activeRig.charmPivot) {
            activeRig.charmPivot.rotation.z = Math.sin(ts * 0.004) * 0.14;
          }
          if (pivot) {
            pivot.position.z += (0 - pivot.position.z) * Math.min(1, dt * 14);
          }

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

        activeRig = rig;
        pivot.add(activeRig.group);

        requestAnimationFrame(function () {
          if (!isAlive || !activeRig) return;
          updateSize();
          fitCameraToObject(camera, pivot, o.fillPadding || 1.18);
          if (loaderEl) loaderEl.style.display = 'none';
          if (typeof o.onReady === 'function') o.onReady();
        });
      } catch (err) {
        if (loaderEl) {
          loaderEl.innerHTML = '<div class="lw-3d-loader-txt" style="color:#f87171;">MODEL LOAD FAILED</div>';
        }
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
        loadCurrentWeapon();
      },
      fireTracer: function (colorHexStr) {
        if (!isAlive || !scene || !activeRig || !window.THREE) return;
        const THREE = window.THREE;
        const col = colorHexStr ? parseInt(String(colorHexStr).replace('#', ''), 16) : 0x38bdf8;

        // Slight realistic recoil kick backward along weapon axis
        pivot.position.z -= 0.08;

        const muzzlePos = new THREE.Vector3();
        activeRig.muzzleAnchor.getWorldPosition(muzzlePos);

        const fwdDir = new THREE.Vector3(0, 0, 1);
        fwdDir.applyQuaternion(pivot.getWorldQuaternion(new THREE.Quaternion())).normalize();

        const flash = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 10, 10),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 })
        );
        flash.position.copy(muzzlePos);
        scene.add(flash);
        activeBeams.push({ mesh: flash, dir: new THREE.Vector3(0, 0, 0), life: 0.12, maxLife: 0.12 });

        const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8);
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
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.remove();
          }
          renderer = null;
        }
      }
    };

    containerEl._lwCleanup3D = controller.destroy;
    return controller;
  }

  // =========================================================
  // SINGLE OFFSCREEN 3D THUMBNAIL GENERATOR FOR STORE CARDS
  // (Uses 1 lightweight offscreen renderer sequentially, cached in memory)
  // =========================================================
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
    const envRT = createStudioEnvironment(thumbRenderer, scene);
    addStudioLights(scene, 1.05);
    const camera = new THREE.PerspectiveCamera(34, 280 / 160, 0.1, 40);

    while (thumbQueue.length > 0) {
      const task = thumbQueue.shift();
      if (thumbCache[task.weaponId]) {
        task.resolve(thumbCache[task.weaponId]);
        continue;
      }
      try {
        const rig = await buildWeaponRig(task.weaponId, { finish: 'FACTORY', targetLength: 2.1 });
        const piv = new THREE.Group();
        piv.rotation.y = -Math.PI / 2.25;
        piv.rotation.x = 0.08;
        piv.add(rig.group);
        scene.add(piv);

        fitCameraToObject(camera, piv, 1.15);
        thumbRenderer.render(scene, camera);
        const dataUrl = thumbRenderer.domElement.toDataURL('image/png');
        thumbCache[task.weaponId] = dataUrl;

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

  function getThumbnail(weaponId) {
    const id = String(weaponId || 'viper').toLowerCase();
    if (thumbCache[id]) return Promise.resolve(thumbCache[id]);
    return new Promise(function (resolve) {
      thumbQueue.push({ weaponId: id, resolve: resolve });
      processThumbQueue();
    });
  }

  window.LW = window.LW || {};
  window.LW.w3d = {
    preloadEngine: preloadEngine,
    ensureEngine: ensureEngine,
    loadGLB: loadGLB,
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