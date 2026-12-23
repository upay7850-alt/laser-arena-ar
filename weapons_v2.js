/* weapons_v2.js - Laser Arena AR v3.8 (8 Renamed Weapons, Exact Per-Gun FPS Alignment & Barrel Muzzle Coords for Real Laser Beam) */
(function () {
  let svgSeq = 0;

  const VER = '?v=3.8';
  const REAL_ASSETS = {
    spark9_side: 'images/spark9_side.jpg' + VER,
    rifle_fps: 'images/rifle_fps.png' + VER,
    spark9_fps: 'images/spark9_fps.png' + VER,
    magno8_fps: 'images/magno8_fps.png' + VER,
    blitz5_fps: 'images/blitz5_fps.png' + VER,
    kronos_fps: 'images/kronos_fps.png' + VER,
    voltex_fps: 'images/voltex_fps.png' + VER,
    breaker_fps: 'images/breaker_fps.png' + VER,
    swarm40_fps: 'images/swarm40_fps.png' + VER,
    solaris_fps: 'images/solaris_fps.png' + VER
  };

  const ASSET_CACHE = {};
  const ASSET_STATUS = {};
  Object.keys(REAL_ASSETS).forEach(function (k) {
    ASSET_CACHE[k] = null;
    ASSET_STATUS[k] = 'loading';
  });

  function emitAssetEvent(key, status) {
    try {
      window.dispatchEvent(new CustomEvent('lw:asset-ready', { detail: { key: key, status: status } }));
    } catch (e) {}
  }

  function updateMountedAssets(key) {
    const url = ASSET_CACHE[key];
    const st = ASSET_STATUS[key];
    const nodes = document.querySelectorAll('[data-lw-asset="' + key + '"]');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const isImgTag = el.tagName && el.tagName.toUpperCase() === 'IMG';
      if (st === 'ready' && url) {
        if (isImgTag) {
          el.src = url;
        } else {
          el.setAttribute('href', url);
          el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
        }
        el.style.display = '';
        el.style.opacity = '1';
      } else if (st === 'error') {
        el.style.display = 'none';
      }
    }
    if (st === 'error') {
      const fbs = document.querySelectorAll('[data-lw-fallback="' + key + '"]');
      for (let i = 0; i < fbs.length; i++) {
        fbs[i].style.display = (fbs[i].tagName && fbs[i].tagName.toUpperCase() === 'DIV') ? 'block' : 'inline';
      }
    }
  }

  function processWhiteBgAndCrop(img, removeTriggerHole, flushBottom) {
    try {
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      if (!nw || !nh) return img.src;

      const maxDim = flushBottom ? 896 : 768;
      const scale = Math.min(1, maxDim / Math.max(nw, nh));
      const w = Math.max(1, Math.round(nw * scale));
      const h = Math.max(1, Math.round(nh * scale));

      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // अगर PNG पहले से पारदर्शी (transparent) है तो flood-fill स्किप करें
      const c0 = d[3], c1 = d[((w - 1) * 4) + 3], c2 = d[((h - 1) * w * 4) + 3], c3 = d[((w * h - 1) * 4) + 3];
      const alreadyTransparent = (c0 < 180 || c1 < 180 || c2 < 180 || c3 < 180);

      if (!alreadyTransparent) {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        function isBg(p) {
          const idx = p * 4;
          const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
          if (a < 25) return true;
          const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
          const luma = (r * 299 + g * 587 + b * 114) / 1000;
          return luma >= 224 && (maxC - minC) <= 28;
        }

        function pushSeed(p) {
          if (!visited[p] && isBg(p)) {
            visited[p] = 1;
            queue[tail++] = p;
          }
        }

        for (let x = 0; x < w; x++) {
          pushSeed(x);
          pushSeed((h - 1) * w + x);
        }
        for (let y = 0; y < h; y++) {
          pushSeed(y * w);
          pushSeed(y * w + (w - 1));
        }

        if (removeTriggerHole) {
          const xStart = Math.floor(w * 0.48), xEnd = Math.floor(w * 0.65);
          const yStart = Math.floor(h * 0.46), yEnd = Math.floor(h * 0.59);
          for (let y = yStart; y <= yEnd; y++) {
            for (let x = xStart; x <= xEnd; x++) {
              const p = y * w + x;
              if (visited[p]) continue;
              const idx = p * 4;
              const r = d[idx], g = d[idx + 1], b = d[idx + 2];
              const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
              const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
              const luma = (r * 299 + g * 587 + b * 114) / 1000;
              if (luma >= 244 && (maxC - minC) <= 12) {
                visited[p] = 1;
                queue[tail++] = p;
              }
            }
          }
        }

        while (head < tail) {
          const p = queue[head++];
          d[p * 4 + 3] = 0;
          const x = p % w;
          const y = (p - x) / w;
          if (x > 0) pushSeed(p - 1);
          if (x < w - 1) pushSeed(p + 1);
          if (y > 0) pushSeed(p - w);
          if (y < h - 1) pushSeed(p + w);
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            const idx = p * 4;
            if (d[idx + 3] === 0) continue;
            if (d[(p - 1) * 4 + 3] === 0 || d[(p + 1) * 4 + 3] === 0 || d[(p - w) * 4 + 3] === 0 || d[(p + w) * 4 + 3] === 0) {
              const r = d[idx], g = d[idx + 1], b = d[idx + 2];
              const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
              const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
              const luma = (r * 299 + g * 587 + b * 114) / 1000;
              if (luma >= 182 && (maxC - minC) <= 34) {
                const factor = Math.max(0, Math.min(1, (226 - luma) / 48));
                d[idx + 3] = Math.round(d[idx + 3] * factor);
                d[idx] = Math.round(r * 0.72);
                d[idx + 1] = Math.round(g * 0.72);
                d[idx + 2] = Math.round(b * 0.72);
              }
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
      }

      // अतिरिक्त खाली पारदर्शी मार्जिन क्रॉप करें ताकि muzzle coords हमेशा सटीक बैठें
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 14) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) return img.src;

      const pad = 2;
      const padBottom = flushBottom ? 0 : pad;
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(w - 1, maxX + pad);
      maxY = Math.min(h - 1, maxY + padBottom);

      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const out = document.createElement('canvas');
      out.width = cw;
      out.height = ch;
      out.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
      return out.toDataURL('image/png');
    } catch (e) {
      return img.src;
    }
  }

  function preloadAsset(key, removeTriggerHole, flushBottom) {
    const src = REAL_ASSETS[key];
    if (!src) return;
    const img = new Image();
    img.onload = function () {
      setTimeout(function () {
        ASSET_CACHE[key] = processWhiteBgAndCrop(img, removeTriggerHole, flushBottom);
        ASSET_STATUS[key] = 'ready';
        updateMountedAssets(key);
        emitAssetEvent(key, 'ready');
      }, 0);
    };
    img.onerror = function () {
      ASSET_STATUS[key] = 'error';
      updateMountedAssets(key);
      emitAssetEvent(key, 'error');
    };
    img.src = src;
  }

  // साइड इमेज, बैकअप फ़ॉलबैक व सभी 8 FPS हाथ-गन PNG प्रीलोड करें
  preloadAsset('spark9_side', true, false);
  preloadAsset('rifle_fps', false, true);
  preloadAsset('spark9_fps', false, true);
  preloadAsset('magno8_fps', false, true);
  preloadAsset('blitz5_fps', false, true);
  preloadAsset('kronos_fps', false, true);
  preloadAsset('voltex_fps', false, true);
  preloadAsset('breaker_fps', false, true);
  preloadAsset('swarm40_fps', false, true);
  preloadAsset('solaris_fps', false, true);

  function getFinishFilterCSS(finishId) {
    if (finishId === 'MASTERY') return 'contrast(1.18) brightness(1.16) saturate(0.25) drop-shadow(0 0 8px rgba(56,189,248,0.65))';
    if (finishId === 'CARBON_WEAVE') return 'contrast(1.25) brightness(0.84) saturate(1.1)';
    if (finishId === 'ARCTIC_SHIFT') return 'brightness(1.32) contrast(1.06) saturate(0.32) hue-rotate(165deg)';
    if (finishId === 'LAVA_CORE') return 'contrast(1.22) saturate(1.85) hue-rotate(-14deg) drop-shadow(0 0 10px rgba(249,115,22,0.75))';
    if (finishId === 'SURVEY') return 'sepia(0.45) hue-rotate(48deg) saturate(1.35) brightness(0.95)';
    if (finishId === 'SCOUT_CAMO') return 'sepia(0.55) hue-rotate(68deg) saturate(1.3) brightness(0.86)';
    if (finishId === 'RECON_MATTE') return 'hue-rotate(165deg) saturate(1.35) brightness(0.92) drop-shadow(0 0 8px rgba(34,211,238,0.55))';
    if (finishId === 'GLOWTIDE') return 'hue-rotate(135deg) saturate(1.85) brightness(1.06) drop-shadow(0 0 12px rgba(45,212,191,0.8))';
    return 'none';
  }

  // 8 गन (v3.8: style_v2.css के साथ 100% सिंक्ड per-gun alignment व सटीक muzzle टिप)
  const WEAPONS_DATA = [
    {
      id: 'spark9', name: 'SPARK-9', category: 'SECONDARY', classType: 'PISTOL', rarity: 'UNCOMMON',
      price: 0, free: true, grip: 'pistol',
      modelPath: 'models/spark9.glb', fpsKey: 'spark9_fps',
      dmg: 25, rpm: 306, mag: 17, reload: 1.78, aimMs: 150, zoom: 1.2, weight: 0.90,
      handling: 100, climb: 0.55, stability: 0.06, autoFire: false,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Tactical Hi-Capa pistol with copper barrel hood.',
      fpsMuzzle: { x: 0.36, y: 0.09, supShiftX: -0.02, supShiftY: -0.04 },
      fpsAlign: { mode: 'pistol', leftPct: 59.8, bottomPct: -4, widthPct: 42, heightPct: 54, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 186, opticY: 36, muzzleX: 280, muzzleY: 57, gripX: 234, gripY: 84, tacX: 252, tacY: 82, charmX: 136, charmY: 82 }
    },
    {
      id: 'magno8', name: 'MAGNO-8', category: 'SECONDARY', classType: 'REVOLVER', rarity: 'COMMON',
      price: 300, free: false, grip: 'revolver',
      modelPath: 'models/magno8.glb', fpsKey: 'magno8_fps',
      dmg: 45, rpm: 170, mag: 8, reload: 2.35, aimMs: 180, zoom: 1.25, weight: 1.45,
      handling: 90, climb: 0.92, stability: 0.09, autoFire: false,
      rangeLabel: 'MID', storeDesc: 'Heavy vented-rib tactical revolver with high impact.',
      fpsMuzzle: { x: 0.34, y: 0.08, supShiftX: -0.02, supShiftY: -0.04 },
      fpsAlign: { mode: 'revolver', leftPct: 60.5, bottomPct: -4, widthPct: 42, heightPct: 55, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 210, opticY: 55, muzzleX: 292, muzzleY: 67, gripX: 220, gripY: 92, tacX: 252, tacY: 92, charmX: 138, charmY: 86 }
    },
    {
      id: 'blitz5', name: 'BLITZ-5', category: 'PRIMARY', classType: 'SMG', rarity: 'UNCOMMON',
      price: 300, free: false, grip: 'rifle',
      modelPath: 'models/blitz5.glb', fpsKey: 'blitz5_fps',
      dmg: 16, rpm: 588, mag: 30, reload: 1.92, aimMs: 185, zoom: 1.25, weight: 2.65,
      handling: 94, climb: 0.48, stability: 0.07, autoFire: true,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Compact rapid-fire SMG built for agile pushes.',
      fpsMuzzle: { x: 0.10, y: 0.12, supShiftX: -0.03, supShiftY: -0.04 },
      fpsAlign: { mode: 'smg', rightPct: -2, bottomPct: -5, widthPct: 58, heightPct: 68, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 175, opticY: 58, muzzleX: 298, muzzleY: 70, gripX: 228, gripY: 94, tacX: 256, tacY: 84, charmX: 120, charmY: 86 }
    },
    {
      id: 'kronos', name: 'KRONOS', category: 'PRIMARY', classType: 'AR', rarity: 'RARE',
      price: 400, free: false, grip: 'rifle',
      modelPath: 'models/kronos.glb', fpsKey: 'kronos_fps',
      dmg: 24, rpm: 420, mag: 24, reload: 1.98, aimMs: 210, zoom: 1.35, weight: 3.10,
      handling: 86, climb: 0.56, stability: 0.065, autoFire: true,
      rangeLabel: 'MID-LONG', storeDesc: 'Modular tactical assault rifle with balanced recoil.',
      fpsMuzzle: { x: 0.09, y: 0.11, supShiftX: -0.03, supShiftY: -0.04 },
      fpsAlign: { mode: 'rifle', rightPct: -2, bottomPct: -5, widthPct: 58, heightPct: 68, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 172, opticY: 57, muzzleX: 312, muzzleY: 68, gripX: 234, gripY: 92, tacX: 266, tacY: 82, charmX: 118, charmY: 85 }
    },
    {
      id: 'voltex', name: 'VOLTEX', category: 'PRIMARY', classType: 'SMG', rarity: 'RARE',
      price: 450, free: false, grip: 'rifle',
      modelPath: 'models/voltex.glb', fpsKey: 'voltex_fps',
      dmg: 19, rpm: 620, mag: 32, reload: 1.85, aimMs: 175, zoom: 1.25, weight: 2.50,
      handling: 96, climb: 0.45, stability: 0.06, autoFire: true,
      rangeLabel: 'MID', storeDesc: 'High-tempo Vector PDW SMG with crisp recoil control.',
      fpsMuzzle: { x: 0.07, y: 0.10, supShiftX: -0.02, supShiftY: -0.03 },
      fpsAlign: { mode: 'smg', rightPct: -2, bottomPct: -14, widthPct: 56, heightPct: 62, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 176, opticY: 57, muzzleX: 292, muzzleY: 69, gripX: 222, gripY: 92, tacX: 254, tacY: 82, charmX: 116, charmY: 84 }
    },
    {
      id: 'breaker', name: 'BREAKER', category: 'PRIMARY', classType: 'SHOTGUN', rarity: 'RARE',
      price: 550, free: false, grip: 'shotgun',
      modelPath: 'models/breaker.glb', fpsKey: 'breaker_fps',
      dmg: 65, rpm: 143, mag: 6, reload: 2.65, aimMs: 220, zoom: 1.15, weight: 3.70,
      handling: 82, climb: 1.25, stability: 0.12, autoFire: false,
      rangeLabel: 'CLOSE', storeDesc: 'Pump-action tactical shotgun with devastating burst.',
      fpsMuzzle: { x: 0.08, y: 0.09, supShiftX: -0.02, supShiftY: -0.03 },
      fpsAlign: { mode: 'shotgun', rightPct: -3, bottomPct: -5, widthPct: 64, heightPct: 72, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 162, opticY: 60, muzzleX: 318, muzzleY: 68, gripX: 224, gripY: 94, tacX: 264, tacY: 86, charmX: 112, charmY: 86 }
    },
    {
      id: 'swarm40', name: 'SWARM-40', category: 'PRIMARY', classType: 'SMG', rarity: 'EPIC',
      price: 650, free: false, grip: 'rifle',
      modelPath: 'models/swarm40.glb', fpsKey: 'swarm40_fps',
      dmg: 14, rpm: 750, mag: 40, reload: 2.08, aimMs: 170, zoom: 1.22, weight: 2.60,
      handling: 95, climb: 0.42, stability: 0.055, autoFire: true,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Bullpup 40-round P90 SMG with ultra-fast RPM.',
      fpsMuzzle: { x: 0.05, y: 0.20, supShiftX: -0.02, supShiftY: -0.03 },
      fpsAlign: { mode: 'smg', rightPct: -2, bottomPct: -14, widthPct: 57, heightPct: 63, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 194, opticY: 52, muzzleX: 288, muzzleY: 69, gripX: 218, gripY: 92, tacX: 250, tacY: 82, charmX: 126, charmY: 84 }
    },
    {
      id: 'solaris', name: 'SOLARIS', category: 'PRIMARY', classType: 'AR', rarity: 'LEGENDARY',
      price: 0, passOnly: true, passLabel: 'LIGHT PASS T25', grip: 'rifle',
      modelPath: 'models/solaris.glb', fpsKey: 'solaris_fps',
      dmg: 32, rpm: 500, mag: 30, reload: 1.85, aimMs: 190, zoom: 1.48, weight: 3.40,
      handling: 92, climb: 0.48, stability: 0.05, autoFire: true,
      rangeLabel: 'LONG', storeDesc: 'Elite Light Pass T25 battle rifle with precision laser rail.',
      fpsMuzzle: { x: 0.07, y: 0.10, supShiftX: -0.03, supShiftY: -0.04 },
      fpsAlign: { mode: 'rifle', rightPct: -2, bottomPct: -5, widthPct: 58, heightPct: 68, shiftX: 0, scale: 1.0 },
      mounts: { opticX: 176, opticY: 55, muzzleX: 320, muzzleY: 67, gripX: 234, gripY: 91, tacX: 270, tacY: 81, charmX: 120, charmY: 84 }
    }
  ];

  const MODEL_PATHS = {};
  WEAPONS_DATA.forEach(function (w) { MODEL_PATHS[w.id] = w.modelPath; });

  const FIELD_KIT_DATA = [
    { id: 'grenade', name: 'GRENADE', rarity: 'RARE', price: 150, dmg: 120, desc: 'High-impact blast grenade for drone clusters & rooms.' },
    { id: 'flashbang', name: 'FLASHBANG', rarity: 'UNCOMMON', price: 120, dmg: 0, desc: 'Blinds enemies with white/black flash depending on Settings.' },
    { id: 'smoke', name: 'SMOKE GRENADE', rarity: 'RARE', price: 150, dmg: 0, desc: 'Deploys dense tactical smoke screen for cover.' }
  ];

  const GUNSMITH_PARTS = {
    OPTIC: [
      { id: 'irons', name: 'IRONS', price: 0, zoomAdd: 0, aimAdd: 0, weightAdd: 0 },
      { id: 'pinpoint', name: 'PINPOINT', price: 15, zoomAdd: 0.2, aimAdd: -15, weightAdd: 0.05 },
      { id: 'greenlight', name: 'GREENLIGHT', price: 25, zoomAdd: 0.35, aimAdd: -10, weightAdd: 0.08 },
      { id: 'sentry', name: 'SENTRY HOLO', price: 35, zoomAdd: 0.5, aimAdd: 5, weightAdd: 0.12 },
      { id: 'scope2x', name: '2X SCOUT', price: 45, zoomAdd: 0.9, aimAdd: 12, weightAdd: 0.18 },
      { id: 'scope4x', name: '4X TACTICAL', price: 60, zoomAdd: 1.7, aimAdd: 25, weightAdd: 0.26 },
      { id: 'sniper6x', name: '6X SNIPER', price: 80, zoomAdd: 2.6, aimAdd: 40, weightAdd: 0.34 }
    ],
    MUZZLE: [
      { id: 'std_muzzle', name: 'STANDARD', price: 0, dmgAdd: 0, climbAdd: 0, weightAdd: 0 },
      { id: 'flash_hider', name: 'FLASH HIDER', price: 30, dmgAdd: 2, climbAdd: -0.05, weightAdd: 0.06 },
      { id: 'suppressor', name: 'SILENCER', price: 35, dmgAdd: 3, climbAdd: -0.08, weightAdd: 0.14, suppressed: true },
      { id: 'comp', name: 'COMPENSATOR', price: 45, dmgAdd: 5, climbAdd: -0.14, weightAdd: 0.10 }
    ],
    BARREL: [
      { id: 'std_barrel', name: 'FACTORY', price: 0, dmgAdd: 0, aimAdd: 0, weightAdd: 0 },
      { id: 'fluted_barrel', name: 'FLUTED BARREL', price: 40, dmgAdd: 4, aimAdd: -12, weightAdd: -0.12 },
      { id: 'heavy_barrel', name: 'HEAVY BARREL', price: 55, dmgAdd: 7, aimAdd: 10, weightAdd: 0.24 }
    ],
    TACTICAL: [
      { id: 'no_tac', name: 'NONE', price: 0, aimAdd: 0, stabAdd: 0, weightAdd: 0 },
      { id: 'red_laser', name: 'RED LASER', price: 30, aimAdd: -18, stabAdd: -0.008, weightAdd: 0.04 },
      { id: 'tac_light', name: 'TAC LIGHT', price: 35, aimAdd: -12, stabAdd: -0.01, weightAdd: 0.07 },
      { id: 'green_laser', name: 'GREEN LASER', price: 45, aimAdd: -24, stabAdd: -0.014, weightAdd: 0.05 }
    ],
    MAGAZINE: [
      { id: 'std_mag', name: 'STANDARD', price: 0, magAdd: 0, reloadAdd: 0, weightAdd: 0 },
      { id: 'fast_mag', name: 'FAST MAG', price: 30, magAdd: 0, reloadAdd: -0.35, weightAdd: -0.05 },
      { id: 'ext_mag', name: 'EXTENDED MAG', price: 50, magAdd: 10, reloadAdd: 0.18, weightAdd: 0.20 }
    ],
    GRIP: [
      { id: 'std_grip', name: 'STANDARD', price: 0, climbAdd: 0, stabAdd: 0, weightAdd: 0 },
      { id: 'angled_grip', name: 'ANGLED GRIP', price: 25, aimAdd: -14, climbAdd: -0.05, weightAdd: 0.06 },
      { id: 'foregrip', name: 'FOREGRIP', price: 35, climbAdd: -0.12, stabAdd: -0.012, weightAdd: 0.09 }
    ],
    ACTION: [
      { id: 'std_action', name: 'STANDARD', price: 0, rpmAdd: 0, dmgAdd: 0, weightAdd: 0 },
      { id: 'hair_trigger', name: 'HAIR TRIGGER', price: 40, rpmAdd: 40, dmgAdd: 1, weightAdd: 0 },
      { id: 'rapid_bolt', name: 'RAPID BOLT', price: 65, rpmAdd: 85, dmgAdd: 2, weightAdd: 0.04 }
    ]
  };

  const FINISHES_DATA = [
    { id: 'FACTORY', name: 'FACTORY', rarity: 'COMMON', price: 0, desc: 'Standard issue brushed steel.' },
    { id: 'MASTERY', name: 'MASTERY', rarity: 'EPIC', price: 0, masteryKills: 25, desc: 'Unlock by tagging 25 targets.' },
    { id: 'CARBON_WEAVE', name: 'CARBON WEAVE', rarity: 'RARE', price: 450, desc: 'Woven carbon chassis with red trim.' },
    { id: 'ARCTIC_SHIFT', name: 'ARCTIC SHIFT', rarity: 'RARE', price: 450, desc: 'Glacier-white geometric stealth pattern.' },
    { id: 'LAVA_CORE', name: 'LAVA CORE', rarity: 'LEGENDARY', price: 550, desc: 'Dark obsidian cracked with molten ember.' },
    { id: 'SURVEY', name: 'SURVEY', rarity: 'RARE', price: 0, passOnly: true, desc: 'Light Pass Tier 01 Gold tactical finish.' },
    { id: 'SCOUT_CAMO', name: 'SCOUT CAMO', rarity: 'RARE', price: 0, passOnly: true, desc: 'Light Pass Tier 07 Gold woodland pattern.' },
    { id: 'RECON_MATTE', name: 'RECON MATTE', rarity: 'EPIC', price: 0, passOnly: true, desc: 'Light Pass Tier 11 Gold midnight cyan.' },
    { id: 'GLOWTIDE', name: 'GLOWTIDE', rarity: 'MYTHIC', price: 0, passOnly: true, desc: 'Light Pass Tier 24 Gold bioluminescent skin.' }
  ];

  const TRACERS_DATA = [
    { id: 'NONE', name: 'NONE', rarity: 'COMMON', price: 0, color: '#fde68a', glow: 'rgba(253,230,138,0.65)' },
    { id: 'COBALT', name: 'COBALT', rarity: 'RARE', price: 250, color: '#3b82f6', glow: 'rgba(59,130,246,0.95)' },
    { id: 'TEAL', name: 'TEAL', rarity: 'RARE', price: 250, color: '#2dd4bf', glow: 'rgba(45,212,191,0.95)' },
    { id: 'SIGNAL', name: 'SIGNAL', rarity: 'EPIC', price: 250, color: '#ef4444', glow: 'rgba(239,68,68,0.95)' },
    { id: 'VIOLET', name: 'VIOLET', rarity: 'EPIC', price: 250, color: '#c084fc', glow: 'rgba(192,132,252,0.95)' },
    { id: 'EMERALD', name: 'EMERALD', rarity: 'RARE', price: 0, passOnly: true, color: '#00e676', glow: 'rgba(0,230,118,0.95)' },
    { id: 'SEAFOAM', name: 'SEAFOAM', rarity: 'RARE', price: 0, passOnly: true, color: '#7dd3fc', glow: 'rgba(125,211,252,0.95)' },
    { id: 'CRIMSON', name: 'CRIMSON', rarity: 'EPIC', price: 0, passOnly: true, color: '#fb7185', glow: 'rgba(251,113,133,0.95)' },
    { id: 'SUNSET', name: 'SUNSET', rarity: 'LEGENDARY', price: 0, passOnly: true, color: '#fb923c', glow: 'rgba(251,146,60,0.95)' }
  ];

  const CHARMS_DATA = [
    { id: 'DOG_TAG', name: 'DOG TAG', price: 40, color: '#94a3b8' },
    { id: 'HEX_NUT', name: 'HEX NUT', price: 55, color: '#64748b' },
    { id: 'DICE', name: 'DICE', price: 70, color: '#f8fafc' },
    { id: 'BULLET', name: 'SHELL', price: 85, color: '#d97706' },
    { id: 'STAR', name: 'STAR', price: 100, color: '#38bdf8' },
    { id: 'BOLT', name: 'VOLT BOLT', price: 120, color: '#22d3ee' },
    { id: 'PROP', name: 'DRONE PROP', price: 130, color: '#2dd4bf' },
    { id: 'CROWN', name: 'CROWN', price: 150, color: '#facc15' }
  ];

  const RARITY_COLORS = {
    COMMON: '#64748b',
    UNCOMMON: '#16a34a',
    RARE: '#0284c7',
    EPIC: '#9333ea',
    LEGENDARY: '#d97706',
    MYTHIC: '#dc2626'
  };

  function findWeapon(id) {
    const key = String(id || '').toLowerCase();
    return WEAPONS_DATA.find(function (w) { return w.id === key; }) || WEAPONS_DATA[0];
  }

  function findFinish(id) {
    return FINISHES_DATA.find(function (f) { return f.id === id; }) || FINISHES_DATA[0];
  }

  function findTracer(id) {
    return TRACERS_DATA.find(function (tr) { return tr.id === id; }) || TRACERS_DATA[0];
  }

  function getFPSAssetKey(weaponId) {
    const w = findWeapon(weaponId);
    const primary = w.fpsKey || (w.id + '_fps');
    if (REAL_ASSETS[primary] && ASSET_STATUS[primary] !== 'error') {
      return primary;
    }
    return 'rifle_fps';
  }

  function getFPSMuzzleNorm(weaponId, isSuppressed) {
    const w = findWeapon(weaponId);
    const m = w.fpsMuzzle || { x: 0.10, y: 0.12, supShiftX: -0.02, supShiftY: -0.03 };
    return {
      x: isSuppressed ? Math.max(0.02, m.x + (m.supShiftX || 0)) : m.x,
      y: isSuppressed ? Math.max(0.02, m.y + (m.supShiftY || 0)) : m.y
    };
  }

  function getFPSAlign(weaponId) {
    const w = findWeapon(weaponId);
    return w.fpsAlign || { mode: w.grip || 'rifle', shiftX: 0, scale: 1.0 };
  }

  function getAssetURL(key) {
    return (ASSET_STATUS[key] === 'ready' && ASSET_CACHE[key]) ? ASSET_CACHE[key] : (REAL_ASSETS[key] || '');
  }

  function getAssetStatus(key) {
    return ASSET_STATUS[key] || 'error';
  }

  function getWeaponStats(wId, customAtt) {
    const base = findWeapon(wId);
    const att = customAtt || (window.LW && window.LW.state && window.LW.state.attachments && window.LW.state.attachments[base.id]) || {};
    let dmg = base.dmg;
    let rpm = base.rpm;
    let mag = base.mag;
    let reload = base.reload;
    let aimMs = base.aimMs;
    let zoom = base.zoom;
    let weight = base.weight;
    let climb = base.climb;
    let stability = base.stability;
    let suppressed = false;

    Object.keys(GUNSMITH_PARTS).forEach(function (cat) {
      const partId = att[cat];
      if (!partId) return;
      const p = GUNSMITH_PARTS[cat].find(function (x) { return x.id === partId; });
      if (!p) return;
      if (p.dmgAdd) dmg += p.dmgAdd;
      if (p.rpmAdd) rpm += p.rpmAdd;
      if (p.magAdd) mag += p.magAdd;
      if (p.reloadAdd) reload += p.reloadAdd;
      if (p.aimAdd) aimMs += p.aimAdd;
      if (p.zoomAdd) zoom += p.zoomAdd;
      if (p.weightAdd) weight += p.weightAdd;
      if (p.climbAdd) climb += p.climbAdd;
      if (p.stabAdd) stability += p.stabAdd;
      if (p.suppressed) suppressed = true;
    });

    const handling = Math.max(55, Math.min(100, Math.round(base.handling - (weight - base.weight) * 28)));
    return {
      id: base.id,
      name: base.name,
      classType: base.classType,
      category: base.category,
      rarity: base.rarity,
      autoFire: base.autoFire,
      grip: base.grip,
      modelPath: base.modelPath,
      dmg: Math.max(8, Math.round(dmg)),
      rpm: Math.max(90, Math.round(rpm)),
      mag: Math.max(4, Math.round(mag)),
      reload: Math.max(0.95, Number(reload.toFixed(2))),
      aimMs: Math.max(90, Math.round(aimMs)),
      zoom: Number(Math.max(1.1, zoom).toFixed(2)),
      weight: Number(Math.max(0.6, weight).toFixed(2)),
      handling: handling,
      climb: Number(Math.max(0.18, climb).toFixed(3)),
      stability: Number(Math.max(0.02, stability).toFixed(3)),
      suppressed: suppressed
    };
  }

  function buildSkinDefs(uid, finishId) {
    const baseDefs =
      '<linearGradient id="' + uid + '_dark" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#64748b"/><stop offset="22%" stop-color="#334155"/><stop offset="68%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090e1a"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_steel" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#cbd5e1"/><stop offset="35%" stop-color="#64748b"/><stop offset="75%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_copper" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#fdba74"/><stop offset="48%" stop-color="#d97706"/><stop offset="100%" stop-color="#7c2d12"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_grip" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#27272a"/><stop offset="55%" stop-color="#18181b"/><stop offset="100%" stop-color="#09090b"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_tan" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#e7d3b3"/><stop offset="50%" stop-color="#b4976b"/><stop offset="100%" stop-color="#6b5638"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_glass" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#bae6fd" stop-opacity="0.9"/><stop offset="50%" stop-color="#0284c7" stop-opacity="0.65"/><stop offset="100%" stop-color="#0c4a6e" stop-opacity="0.85"/>' +
      '</linearGradient>';

    let bodyFill = 'url(#' + uid + '_dark)';
    let accentCol = '#d97706';
    let patternDef = '';

    if (finishId === 'MASTERY') {
      patternDef = '<pattern id="' + uid + '_pat" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="22" height="22" fill="#18181b"/><rect x="0" y="0" width="9" height="22" fill="#f1f5f9"/><rect x="11" y="0" width="2" height="22" fill="#38bdf8"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#38bdf8';
    } else if (finishId === 'CARBON_WEAVE') {
      patternDef = '<pattern id="' + uid + '_pat" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#1e293b"/><rect width="4" height="4" fill="#475569"/><rect x="4" y="4" width="4" height="4" fill="#334155"/><rect x="0" y="3" width="8" height="1" fill="#0f172a"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#ef4444';
    } else if (finishId === 'ARCTIC_SHIFT') {
      patternDef = '<pattern id="' + uid + '_pat" width="32" height="24" patternUnits="userSpaceOnUse"><rect width="32" height="24" fill="#e2e8f0"/><polygon points="0,0 18,0 10,16 0,12" fill="#38bdf8" opacity="0.45"/><polygon points="18,24 32,10 32,24" fill="#334155" opacity="0.55"/><polygon points="8,24 20,10 28,24" fill="#94a3b8" opacity="0.4"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#0ea5e9';
    } else if (finishId === 'LAVA_CORE') {
      patternDef = '<pattern id="' + uid + '_pat" width="26" height="22" patternUnits="userSpaceOnUse"><rect width="26" height="22" fill="#1c1917"/><polyline points="0,6 8,12 16,4 26,11" fill="none" stroke="#f97316" stroke-width="2"/><polyline points="4,22 13,14 22,22" fill="none" stroke="#ef4444" stroke-width="1.6"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#f97316';
    } else if (finishId === 'SURVEY') {
      patternDef = '<pattern id="' + uid + '_pat" width="34" height="26" patternUnits="userSpaceOnUse"><rect width="34" height="26" fill="#3f6212"/><path d="M0,12 Q10,4 18,12 T34,12" fill="none" stroke="#bef264" stroke-width="1" opacity="0.55"/><path d="M0,20 Q12,12 22,20 T34,20" fill="none" stroke="#84cc16" stroke-width="1" opacity="0.45"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#a3e635';
    } else if (finishId === 'SCOUT_CAMO') {
      patternDef = '<pattern id="' + uid + '_pat" width="28" height="22" patternUnits="userSpaceOnUse"><rect width="28" height="22" fill="#14532d"/><rect x="2" y="2" width="10" height="6" fill="#166534"/><rect x="14" y="8" width="10" height="6" fill="#052e16"/><rect x="4" y="14" width="12" height="5" fill="#4d7c0f"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#4ade80';
    } else if (finishId === 'RECON_MATTE') {
      patternDef = '<pattern id="' + uid + '_pat" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#0f172a"/><line x1="0" y1="16" x2="16" y2="0" stroke="#06b6d4" stroke-width="1.2" opacity="0.45"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#22d3ee';
    } else if (finishId === 'GLOWTIDE') {
      patternDef = '<pattern id="' + uid + '_pat" width="24" height="20" patternUnits="userSpaceOnUse"><rect width="24" height="20" fill="#0b1324"/><circle cx="5" cy="6" r="1.7" fill="#2dd4bf"/><circle cx="13" cy="4" r="1.2" fill="#00e676"/><circle cx="19" cy="12" r="2" fill="#34d399"/><circle cx="8" cy="15" r="1.3" fill="#5eead4"/><circle cx="15" cy="17" r="1" fill="#00e676"/></pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#2dd4bf';
    }

    return { defs: '<defs>' + baseDefs + patternDef + '</defs>', bodyFill: bodyFill, accentCol: accentCol };
  }

  function getCharmMiniSVG(charmId) {
    if (!charmId) return '';
    const c = CHARMS_DATA.find(function (x) { return x.id === charmId; }) || CHARMS_DATA[0];
    if (charmId === 'CROWN') {
      return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><polygon points="-7,16 -8,7 -3,11 0,6 3,11 8,7 7,16" fill="#facc15" stroke="#92400e" stroke-width="1"/></g>';
    }
    if (charmId === 'STAR') {
      return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><polygon points="0,5 2,10 7,10 3,13 5,18 0,15 -5,18 -3,13 -7,10 -2,10" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.9"/></g>';
    }
    if (charmId === 'BOLT') {
      return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><polygon points="2,6 -4,13 0,13 -2,20 5,12 1,12" fill="#22d3ee" stroke="#fff" stroke-width="0.8"/></g>';
    }
    if (charmId === 'DICE') {
      return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><rect x="-6" y="6" width="12" height="12" rx="2" fill="#f8fafc" stroke="#334155" stroke-width="1"/><circle cx="-2.5" cy="9.5" r="1.1" fill="#1e293b"/><circle cx="2.5" cy="14.5" r="1.1" fill="#1e293b"/></g>';
    }
    if (charmId === 'BULLET') {
      return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><rect x="-3.5" y="9" width="7" height="10" rx="1" fill="#d97706" stroke="#78350f" stroke-width="0.9"/><polygon points="-3.5,9 0,5 3.5,9" fill="#facc15"/></g>';
    }
    return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><rect x="-5" y="6" width="10" height="12" rx="2" fill="' + c.color + '" stroke="#0f172a" stroke-width="1"/></g>';
  }

  function buildAttachmentsSVG(uid, w, parts) {
    const m = w.mounts;
    const p = parts || {};
    let svg = '';

    const optic = p.OPTIC || 'irons';
    if (optic === 'pinpoint') {
      svg += '<g transform="translate(' + (m.opticX - 18) + ',' + (m.opticY - 14) + ')">' +
        '<rect x="0" y="9" width="32" height="6" rx="1" fill="#0f172a" stroke="#475569" stroke-width="1"/>' +
        '<polygon points="4,9 12,1 26,1 30,9" fill="url(#' + uid + '_dark)" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="11" y="2" width="12" height="6" fill="url(#' + uid + '_glass)"/>' +
        '<circle cx="17" cy="5" r="1.3" fill="#ef4444"/></g>';
    } else if (optic === 'greenlight') {
      svg += '<g transform="translate(' + (m.opticX - 20) + ',' + (m.opticY - 18) + ')">' +
        '<rect x="0" y="13" width="36" height="6" rx="1" fill="#0f172a" stroke="#475569" stroke-width="1"/>' +
        '<rect x="5" y="2" width="26" height="12" rx="2" fill="url(#' + uid + '_dark)" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="9" y="4" width="18" height="8" fill="#052e16" stroke="#22c55e" stroke-width="1"/>' +
        '<circle cx="18" cy="8" r="1.6" fill="#00e676"/></g>';
    } else if (optic === 'sentry') {
      svg += '<g transform="translate(' + (m.opticX - 24) + ',' + (m.opticY - 21) + ')">' +
        '<rect x="2" y="15" width="44" height="7" rx="1" fill="#0f172a" stroke="#475569" stroke-width="1"/>' +
        '<rect x="0" y="2" width="48" height="14" rx="2" fill="url(#' + uid + '_dark)" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<rect x="18" y="0" width="10" height="3" fill="#475569"/>' +
        '<circle cx="44" cy="9" r="5" fill="url(#' + uid + '_glass)" stroke="#ef4444" stroke-width="1.3"/></g>';
    } else if (optic === 'scope2x' || optic === 'scope4x' || optic === 'sniper6x') {
      const len = optic === 'sniper6x' ? 92 : (optic === 'scope4x' ? 74 : 56);
      const sx = m.opticX - Math.round(len / 2);
      svg += '<g transform="translate(' + sx + ',' + (m.opticY - 22) + ')">' +
        '<rect x="14" y="14" width="8" height="9" fill="#0f172a" stroke="#475569" stroke-width="1"/>' +
        '<rect x="' + (len - 22) + '" y="14" width="8" height="9" fill="#0f172a" stroke="#475569" stroke-width="1"/>' +
        '<rect x="4" y="4" width="' + (len - 8) + '" height="12" rx="3" fill="url(#' + uid + '_steel)" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<ellipse cx="4" cy="10" rx="4" ry="8" fill="#0f172a" stroke="#64748b" stroke-width="1.2"/>' +
        '<ellipse cx="' + (len - 4) + '" cy="10" rx="5" ry="9.5" fill="url(#' + uid + '_glass)" stroke="#38bdf8" stroke-width="1.5"/>' +
        '<rect x="' + Math.round(len / 2 - 5) + '" y="0" width="10" height="5" fill="#1e293b" stroke="#64748b" stroke-width="1"/></g>';
    }

    const muz = p.MUZZLE || 'std_muzzle';
    if (muz === 'suppressor') {
      svg += '<g transform="translate(' + m.muzzleX + ',' + (m.muzzleY - 7) + ')">' +
        '<rect x="0" y="0" width="52" height="14" rx="3" fill="#0f172a" stroke="#64748b" stroke-width="1.3"/>' +
        '<line x1="8" y1="3" x2="46" y2="3" stroke="#475569" stroke-width="1.5"/>' +
        '<line x1="14" y1="0" x2="14" y2="14" stroke="#334155" stroke-width="1"/>' +
        '<line x1="38" y1="0" x2="38" y2="14" stroke="#334155" stroke-width="1"/></g>';
    } else if (muz === 'comp') {
      svg += '<g transform="translate(' + m.muzzleX + ',' + (m.muzzleY - 6) + ')">' +
        '<rect x="0" y="0" width="24" height="12" rx="1" fill="url(#' + uid + '_steel)" stroke="#94a3b8" stroke-width="1"/>' +
        '<rect x="6" y="2" width="4" height="8" fill="#020617"/>' +
        '<rect x="14" y="2" width="4" height="8" fill="#020617"/></g>';
    } else if (muz === 'flash_hider') {
      svg += '<g transform="translate(' + m.muzzleX + ',' + (m.muzzleY - 5) + ')">' +
        '<rect x="0" y="0" width="18" height="10" rx="1" fill="#1e293b" stroke="#64748b" stroke-width="1"/>' +
        '<line x1="4" y1="2" x2="14" y2="2" stroke="#020617" stroke-width="1.8"/>' +
        '<line x1="4" y1="8" x2="14" y2="8" stroke="#020617" stroke-width="1.8"/></g>';
    }

    const grp = p.GRIP || 'std_grip';
    if (grp === 'foregrip') {
      svg += '<g transform="translate(' + (m.gripX - 6) + ',' + m.gripY + ')">' +
        '<rect x="0" y="0" width="12" height="5" fill="#0f172a"/>' +
        '<rect x="1" y="5" width="10" height="28" rx="2" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.2"/>' +
        '<line x1="2" y1="11" x2="10" y2="11" stroke="#3f3f46" stroke-width="1.2"/>' +
        '<line x1="2" y1="17" x2="10" y2="17" stroke="#3f3f46" stroke-width="1.2"/>' +
        '<line x1="2" y1="23" x2="10" y2="23" stroke="#3f3f46" stroke-width="1.2"/></g>';
    } else if (grp === 'angled_grip') {
      svg += '<polygon points="' + (m.gripX - 18) + ',' + m.gripY + ' ' + (m.gripX + 16) + ',' + m.gripY + ' ' + (m.gripX + 6) + ',' + (m.gripY + 14) + ' ' + (m.gripX - 8) + ',' + (m.gripY + 14) + '" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.2"/>';
    }

    const tac = p.TACTICAL || 'no_tac';
    if (tac === 'red_laser' || tac === 'green_laser') {
      const lc = tac === 'green_laser' ? '#00e676' : '#ef4444';
      svg += '<g transform="translate(' + (m.tacX - 12) + ',' + (m.tacY - 5) + ')">' +
        '<rect x="0" y="0" width="22" height="9" rx="1.5" fill="#1e293b" stroke="#64748b" stroke-width="1"/>' +
        '<circle cx="20" cy="4.5" r="2.2" fill="' + lc + '"/>' +
        '<line x1="22" y1="4.5" x2="66" y2="4.5" stroke="' + lc + '" stroke-width="1.5" opacity="0.72"/></g>';
    } else if (tac === 'tac_light') {
      svg += '<g transform="translate(' + (m.tacX - 10) + ',' + (m.tacY - 5) + ')">' +
        '<rect x="0" y="0" width="22" height="10" rx="2" fill="#0f172a" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="19" y="-1" width="4" height="12" fill="#fde047" opacity="0.85"/></g>';
    }

    return svg;
  }

  function buildLiveTracerBeamSVG(muzzleOriginX, muzzleOriginY, tracerObj) {
    if (!tracerObj || tracerObj.id === 'NONE') return '';
    const startX = muzzleOriginX;
    const startY = muzzleOriginY;
    const endX = startX + 135;

    return (
      '<g class="lw-live-tracer-beam">' +
      '<circle cx="' + startX + '" cy="' + startY + '" r="5" fill="' + tracerObj.color + '" style="filter:drop-shadow(0 0 8px ' + tracerObj.color + ');animation:lwPulseRing 0.5s infinite;"/>' +
      '<circle cx="' + startX + '" cy="' + startY + '" r="2" fill="#ffffff"/>' +
      '<line x1="' + startX + '" y1="' + startY + '" x2="' + endX + '" y2="' + startY + '" stroke="' + tracerObj.color + '" stroke-width="6" stroke-linecap="round" opacity="0.75" style="filter:drop-shadow(0 0 14px ' + tracerObj.glow + ');"/>' +
      '<line x1="' + startX + '" y1="' + startY + '" x2="' + endX + '" y2="' + startY + '" stroke="' + tracerObj.color + '" stroke-width="4" stroke-dasharray="24 12" stroke-linecap="round" style="animation:lwBeamPulse 0.4s linear infinite;"/>' +
      '<line x1="' + startX + '" y1="' + startY + '" x2="' + endX + '" y2="' + startY + '" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>' +
      '</g>'
    );
  }

  function getWeaponSVG(weaponId, opts) {
    const o = opts || {};
    const w = findWeapon(weaponId);
    const uid = 'lwg' + (++svgSeq);
    const st = window.LW && window.LW.state;
    const parts = o.parts || (st && st.attachments && st.attachments[w.id]) || {};
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const charmId = o.charm !== undefined ? o.charm : (st && st.equippedCharms && st.equippedCharms[w.id]);
    const showTracer = o.tracerId ? findTracer(o.tracerId) : null;

    const skin = buildSkinDefs(uid, finishId);
    const bf = skin.bodyFill;
    const ac = finishId === 'FACTORY' ? (w.id === 'spark9' ? '#d97706' : (w.id === 'solaris' ? '#2dd4bf' : '#94a3b8')) : skin.accentCol;
    const hasExt = parts.MAGAZINE === 'ext_mag';

    let body = '';

    if (w.id === 'spark9') {
      const spark9Fallback =
        '<polygon points="108,88 152,88 138,162 94,162" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<polygon points="114,96 144,96 132,150 104,150" fill="#18181b" stroke="#334155" stroke-width="1"/>' +
        '<g stroke="#27272a" stroke-width="1.4"><line x1="112" y1="106" x2="140" y2="106"/><line x1="110" y1="116" x2="138" y2="116"/><line x1="108" y1="126" x2="136" y2="126"/><line x1="106" y1="136" x2="134" y2="136"/></g>' +
        '<polygon points="90,158 142,158 144,167 88,167" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>' +
        '<path d="M96,86 Q104,76 118,80 L114,92 Z" fill="url(#' + uid + '_steel)" stroke="#475569" stroke-width="1.2"/>' +
        '<path d="M148,90 L188,90 L182,114 L144,114" fill="none" stroke="#334155" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M164,90 Q171,100 163,110" fill="none" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M97,76 Q92,62 104,60 L108,68 Z" fill="none" stroke="url(#' + uid + '_copper)" stroke-width="4" stroke-linejoin="round"/>' +
        '<polygon points="108,77 278,77 272,91 108,91" fill="url(#' + uid + '_dark)" stroke="#475569" stroke-width="1.4"/>' +
        '<polygon points="108,54 276,54 282,66 280,79 106,79" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<rect x="172" y="54" width="44" height="11" rx="1.5" fill="' + (finishId === 'FACTORY' ? 'url(#' + uid + '_copper)' : ac) + '" stroke="#1e293b" stroke-width="1"/>' +
        '<rect x="112" y="48" width="12" height="6" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="262" y="49" width="8" height="5" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<circle cx="266" cy="51.5" r="1.2" fill="#00e676"/>';

      const ready = ASSET_STATUS.spark9_side === 'ready' && ASSET_CACHE.spark9_side;
      const err = ASSET_STATUS.spark9_side === 'error';
      const imgHref = ready ? ASSET_CACHE.spark9_side : REAL_ASSETS.spark9_side;
      const filterCSS = getFinishFilterCSS(finishId);

      body =
        (hasExt ? '<polygon points="104,158 138,158 143,179 109,179" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>' : '') +
        (err
          ? spark9Fallback
          : '<g data-lw-fallback="spark9_side" style="display:none;">' + spark9Fallback + '</g>' +
            '<g transform="translate(284,0) scale(-1,1)">' +
            '<image data-lw-asset="spark9_side" href="' + imgHref + '" xlink:href="' + imgHref + '" x="0" y="24" width="192" height="150" preserveAspectRatio="xMidYMid meet" style="opacity:' + (ready ? '1' : '0') + ';transition:opacity 0.15s;filter:' + (filterCSS !== 'none' ? filterCSS : 'drop-shadow(0 6px 12px rgba(0,0,0,0.45))') + ';" />' +
            '</g>');
    } else if (w.id === 'magno8') {
      body =
        '<path d="M104,88 C118,86 144,92 140,116 C136,136 124,158 102,164 C84,168 78,158 84,142 C92,122 96,102 104,88 Z" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.8"/>' +
        '<path d="M134,94 L176,94 L170,118 L130,118" fill="none" stroke="#334155" stroke-width="4"/>' +
        '<path d="M154,96 Q160,104 152,113" fill="none" stroke="#e2e8f0" stroke-width="3"/>' +
        '<path d="M104,68 L92,55 L104,53 L114,66" fill="url(#' + uid + '_steel)" stroke="#1e293b" stroke-width="1.3"/>' +
        '<polygon points="108,60 198,60 198,94 114,94" fill="' + bf + '" stroke="#64748b" stroke-width="1.5"/>' +
        '<rect x="132" y="60" width="46" height="34" rx="4" fill="url(#' + uid + '_steel)" stroke="#0f172a" stroke-width="1.6"/>' +
        '<rect x="138" y="66" width="34" height="6" rx="3" fill="#0f172a" opacity="0.62"/>' +
        '<rect x="138" y="79" width="34" height="6" rx="3" fill="#0f172a" opacity="0.62"/>' +
        '<polygon points="196,56 292,56 292,82 196,86" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6"/>' +
        '<rect x="196" y="80" width="84" height="10" rx="2" fill="url(#' + uid + '_steel)" stroke="#334155" stroke-width="1.2"/>' +
        '<rect x="212" y="59" width="16" height="4" fill="#020617"/>' +
        '<rect x="236" y="59" width="16" height="4" fill="#020617"/>' +
        '<rect x="260" y="59" width="16" height="4" fill="#020617"/>' +
        '<line x1="200" y1="53" x2="282" y2="53" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6,4"/>' +
        '<rect x="280" y="49" width="8" height="7" fill="#0f172a"/>' +
        '<circle cx="284" cy="52" r="1.4" fill="' + ac + '"/>';
    } else if (w.id === 'breaker') {
      body =
        '<polygon points="18,92 104,70 108,94 24,126" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<rect x="14" y="92" width="10" height="35" rx="2" transform="rotate(-14 14 92)" fill="#09090b" stroke="#334155" stroke-width="1.2"/>' +
        '<polygon points="104,64 196,60 198,90 106,92" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6"/>' +
        '<rect x="142" y="66" width="38" height="12" rx="1.5" fill="#0f172a" stroke="#64748b" stroke-width="1.1"/>' +
        '<line x1="112" y1="60" x2="188" y2="58" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5,3"/>' +
        '<rect x="196" y="60" width="122" height="12" rx="2" fill="url(#' + uid + '_steel)" stroke="#64748b" stroke-width="1.4"/>' +
        '<rect x="206" y="62" width="86" height="4" fill="#0f172a" opacity="0.5"/>' +
        '<rect x="196" y="75" width="108" height="10" rx="2" fill="url(#' + uid + '_dark)" stroke="#475569" stroke-width="1.2"/>' +
        '<rect x="210" y="74" width="66" height="20" rx="3" fill="url(#' + uid + '_grip)" stroke="#64748b" stroke-width="1.5"/>' +
        '<g stroke="#3f3f46" stroke-width="2"><line x1="220" y1="76" x2="220" y2="92"/><line x1="228" y1="76" x2="228" y2="92"/><line x1="236" y1="76" x2="236" y2="92"/><line x1="244" y1="76" x2="244" y2="92"/><line x1="252" y1="76" x2="252" y2="92"/><line x1="260" y1="76" x2="260" y2="92"/><line x1="268" y1="76" x2="268" y2="92"/></g>' +
        '<rect x="292" y="59" width="8" height="27" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<circle cx="312" cy="58" r="2.2" fill="' + ac + '"/>' +
        '<path d="M114,91 L142,91 L138,108 L112,108" fill="none" stroke="#334155" stroke-width="3.5"/>';
    } else if (w.id === 'swarm40') {
      body =
        '<path d="M36,62 L272,62 L286,74 L276,94 L224,94 L212,118 L184,118 L180,96 L140,96 L132,126 L98,126 L96,100 L42,114 Z" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<polygon points="62,76 96,76 92,98 58,102" fill="#040d1f" stroke="#475569" stroke-width="1.2"/>' +
        '<polygon points="148,76 176,76 174,90 146,90" fill="#040d1f" stroke="#475569" stroke-width="1.2"/>' +
        '<rect x="64" y="53" width="128" height="10" rx="2" fill="rgba(148,163,184,0.35)" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="70" y="55" width="96" height="6" fill="' + ac + '" opacity="0.55"/>' +
        '<polygon points="184,48 228,48 232,62 180,62" fill="url(#' + uid + '_steel)" stroke="#64748b" stroke-width="1.4"/>' +
        '<rect x="276" y="65" width="16" height="8" rx="1" fill="url(#' + uid + '_steel)"/>' +
        '<rect x="200" y="88" width="18" height="28" rx="3" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.2"/>';
    } else {
      const isHeavy = w.id === 'solaris';
      const isSMG = w.classType === 'SMG';
      const magH = hasExt ? 62 : (isSMG ? 46 : 48);
      const barrelLen = isSMG ? 26 : (isHeavy ? 46 : 38);
      const recEnd = isSMG ? 258 : 272;

      if (w.id === 'solaris') {
        body += '<polygon points="24,62 94,58 94,88 64,88 46,112 24,112" fill="url(#' + uid + '_tan)" stroke="#475569" stroke-width="1.6" stroke-linejoin="round"/>' +
          '<rect x="18" y="62" width="9" height="50" rx="2" fill="#09090b"/>';
      } else {
        body += '<polygon points="26,64 96,62 96,82 54,104 26,104" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.5"/>' +
          '<rect x="20" y="64" width="8" height="40" rx="2" fill="#09090b"/>';
      }

      body += '<polygon points="104,88 130,88 118,144 92,144" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.6"/>' +
        '<path d="M126,92 L158,92 L154,112 L122,112" fill="none" stroke="#334155" stroke-width="3.5"/>' +
        '<path d="M139,93 Q145,101 138,109" fill="none" stroke="#cbd5e1" stroke-width="2.5"/>';

      if (isSMG) {
        body += '<path d="M162,88 L192,88 Q196,' + (88 + magH * 0.6) + ' 206,' + (88 + magH) + ' L174,' + (88 + magH) + ' Q166,' + (88 + magH * 0.6) + ' 162,88 Z" fill="url(#' + uid + '_grip)" stroke="#64748b" stroke-width="1.5"/>' +
          '<line x1="176" y1="96" x2="188" y2="' + (82 + magH) + '" stroke="' + ac + '" stroke-width="2" opacity="0.65"/>';
      } else {
        body += '<polygon points="158,88 188,88 196,' + (88 + magH) + ' 166,' + (88 + magH) + '" fill="' + (w.id === 'solaris' ? 'url(#' + uid + '_tan)' : 'url(#' + uid + '_grip)') + '" stroke="#64748b" stroke-width="1.5"/>' +
          '<rect x="166" y="96" width="22" height="4" fill="' + ac + '" opacity="0.75"/>';
      }

      body += '<polygon points="94,56 ' + recEnd + ',56 ' + (recEnd + 4) + ',64 ' + recEnd + ',88 94,88" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<polygon points="96,57 ' + (recEnd - 4) + ',57 ' + (recEnd - 6) + ',63 96,63" fill="#fff" opacity="0.16"/>' +
        '<line x1="100" y1="56" x2="' + (recEnd - 6) + '" y2="56" stroke="#cbd5e1" stroke-width="3" stroke-dasharray="6,3"/>' +
        '<rect x="132" y="64" width="38" height="10" rx="1" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="140" y="66" width="18" height="6" fill="' + ac + '"/>' +
        '<g fill="#040d1f" stroke="#475569" stroke-width="0.9">' +
        '<rect x="196" y="65" width="16" height="6" rx="2"/>' +
        '<rect x="218" y="65" width="16" height="6" rx="2"/>' +
        '<rect x="240" y="65" width="14" height="6" rx="2"/></g>' +
        '<rect x="' + recEnd + '" y="64" width="' + barrelLen + '" height="9" rx="1.5" fill="url(#' + uid + '_steel)" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="' + (recEnd + 8) + '" y="56" width="8" height="14" fill="#1e293b"/>' +
        '<rect x="102" y="48" width="10" height="8" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="' + (recEnd - 18) + '" y="48" width="9" height="8" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<circle cx="118" cy="76" r="3" fill="' + ac + '" stroke="#0f172a" stroke-width="1"/>' +
        '<circle cx="152" cy="82" r="2.2" fill="#94a3b8"/>';
    }

    const attSVG = buildAttachmentsSVG(uid, w, parts);
    const charmSVG = charmId
      ? '<g transform="translate(' + w.mounts.charmX + ',' + w.mounts.charmY + ')">' + getCharmMiniSVG(charmId) + '</g>'
      : '';

    const muzzleEffX = w.mounts.muzzleX + (parts.MUZZLE === 'suppressor' ? 52 : 16);
    const tracerSVG = buildLiveTracerBeamSVG(muzzleEffX, w.mounts.muzzleY, showTracer);

    return (
      '<svg viewBox="0 0 435 182" class="lw-weapon-svg" style="width:100%;height:auto;display:block;overflow:visible;">' +
      skin.defs + body + attSVG + charmSVG + tracerSVG + '</svg>'
    );
  }

  function renderFPSWithAsset(assetKey, fallbackSVGContent, fallbackViewBox, filterCSS, opticOverlay, imgPos, preserveAspect) {
    const ready = ASSET_STATUS[assetKey] === 'ready' && ASSET_CACHE[assetKey];
    const err = ASSET_STATUS[assetKey] === 'error';
    const imgHref = ready ? ASSET_CACHE[assetKey] : REAL_ASSETS[assetKey];

    if (err) {
      return '<svg viewBox="' + fallbackViewBox + '" style="width:100%;height:auto;display:block;filter:drop-shadow(0 14px 24px rgba(0,0,0,0.85));">' + fallbackSVGContent + '</svg>';
    }

    const p = imgPos || { x: 30, y: 10, w: 320, h: 235 };
    const par = preserveAspect || 'xMidYMax meet';
    return (
      '<svg viewBox="0 0 380 245" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 16px 26px rgba(0,0,0,0.85));">' +
      '<g data-lw-fallback="' + assetKey + '" style="display:none;">' + fallbackSVGContent + '</g>' +
      '<image data-lw-asset="' + assetKey + '" href="' + imgHref + '" xlink:href="' + imgHref + '" x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" preserveAspectRatio="' + par + '" style="opacity:' + (ready ? '1' : '0') + ';transition:opacity 0.15s;filter:' + filterCSS + ';" />' +
      (opticOverlay || '') +
      '</svg>'
    );
  }

  function getFirstPersonHTML(weaponId, opts) {
    const o = opts || {};
    const w = findWeapon(weaponId);
    const uid = 'lwfp' + (++svgSeq);
    const st = window.LW && window.LW.state;
    const parts = o.parts || (st && st.attachments && st.attachments[w.id]) || {};
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const skin = buildSkinDefs(uid, finishId);
    const bf = skin.bodyFill;
    const ac = finishId === 'FACTORY' ? (w.id === 'spark9' ? '#d97706' : '#38bdf8') : skin.accentCol;
    const hasOptic = parts.OPTIC && parts.OPTIC !== 'irons';
    const isLongScope = parts.OPTIC === 'scope2x' || parts.OPTIC === 'scope4x' || parts.OPTIC === 'sniper6x';
    const filterCSS = getFinishFilterCSS(finishId);
    const assetKey = getFPSAssetKey(w.id);

    const opticFPS = hasOptic
      ? (isLongScope
          ? '<circle cx="150" cy="60" r="24" fill="rgba(4,13,31,0.72)" stroke="#475569" stroke-width="4"/><circle cx="150" cy="60" r="20" fill="none" stroke="#38bdf8" stroke-width="1.5"/><line x1="130" y1="60" x2="170" y2="60" stroke="rgba(56,189,248,0.65)" stroke-width="1"/><line x1="150" y1="40" x2="150" y2="80" stroke="rgba(56,189,248,0.65)" stroke-width="1"/><circle cx="150" cy="60" r="2.2" fill="#00e676"/>'
          : '<rect x="132" y="44" width="36" height="24" rx="4" fill="rgba(15,23,42,0.5)" stroke="#475569" stroke-width="3"/><circle cx="150" cy="56" r="2.4" fill="' + (parts.OPTIC === 'greenlight' ? '#00e676' : '#ef4444') + '"/>')
      : '<rect x="134" y="64" width="32" height="10" fill="#1e293b" stroke="#475569" stroke-width="1.5"/><rect x="145" y="62" width="10" height="8" fill="#090d16"/>';

    const centerOpticOverlay = hasOptic
      ? opticFPS.replace(/cx="150"/g, 'cx="188"').replace(/x1="130"/g, 'x1="168"').replace(/x2="170"/g, 'x2="208"').replace(/x1="150"/g, 'x1="188"').replace(/x2="150"/g, 'x2="188"').replace(/x="132"/g, 'x="170"').replace(/y="44"/g, 'y="26"').replace(/cy="56"/g, 'cy="38"').replace(/cy="60"/g, 'cy="42"').replace(/y1="60"/g, 'y1="42"').replace(/y2="60"/g, 'y2="42"').replace(/y1="40"/g, 'y1="22"').replace(/y2="80"/g, 'y2="62"')
      : '';

    if (w.grip === 'pistol' || w.grip === 'revolver') {
      const pistolFallback =
        skin.defs +
        '<polygon points="122,74 176,74 188,128 118,128" fill="' + bf + '" stroke="#475569" stroke-width="2"/>' +
        '<polygon points="134,76 164,76 168,120 132,120" fill="url(#' + uid + '_steel)" opacity="0.5"/>' +
        '<polygon points="142,102 158,102 162,122 138,122" fill="' + (w.id === 'magno8' ? '#64748b' : 'url(#' + uid + '_copper)') + '" stroke="#1e293b" stroke-width="1.4"/>' +
        opticFPS +
        '<path d="M90,220 L84,158 C86,126 112,110 136,118 L144,162 L138,220 Z" fill="url(#' + uid + '_grip)" stroke="#3f3f46" stroke-width="2"/>' +
        '<polygon points="98,144 126,132 132,158 102,168" fill="url(#' + uid + '_tan)" opacity="0.72"/>' +
        '<path d="M126,220 L132,140 C138,118 168,116 184,132 L218,220 Z" fill="#18181b" stroke="#52525b" stroke-width="2.2"/>' +
        '<path d="M138,150 Q158,136 178,152" fill="none" stroke="#3f3f46" stroke-width="2.5"/>' +
        '<polygon points="144,166 176,162 186,192 146,198" fill="url(#' + uid + '_tan)" opacity="0.65"/>' +
        '<rect x="148" y="128" width="24" height="10" rx="3" fill="#334155"/>';

      const pos = w.id === 'magno8' ? { x: 40, y: 10, w: 300, h: 235 } : { x: 40, y: 12, w: 300, h: 233 };
      return renderFPSWithAsset(assetKey, '<g transform="translate(30,15)">' + pistolFallback + '</g>', '0 0 320 220', filterCSS, centerOpticOverlay, pos, 'xMidYMax meet');
    }

    if (w.grip === 'shotgun') {
      const shotgunFallback =
        skin.defs +
        '<polygon points="154,84 188,82 288,220 202,220" fill="' + bf + '" stroke="#64748b" stroke-width="2"/>' +
        '<polygon points="164,86 178,86 244,220 218,220" fill="url(#' + uid + '_steel)" opacity="0.55"/>' +
        '<circle cx="171" cy="80" r="3.2" fill="' + ac + '"/>' +
        opticFPS.replace('cx="150"', 'cx="172"').replace('x="132"', 'x="154"').replace('x="134"', 'x="156"').replace('x="145"', 'x="167"') +
        '<path d="M88,220 L146,142 C158,128 182,134 186,154 L152,220 Z" fill="url(#' + uid + '_grip)" stroke="#52525b" stroke-width="2"/>' +
        '<polygon points="116,178 144,148 164,162 136,196" fill="url(#' + uid + '_tan)" opacity="0.72"/>';

      return renderFPSWithAsset(assetKey, '<g transform="translate(10,18)">' + shotgunFallback + '</g>', '0 0 360 220', filterCSS, centerOpticOverlay, { x: 30, y: 8, w: 350, h: 237 }, 'xMaxYMax meet');
    }

    const rifleFallback =
      skin.defs +
      '<path d="M126,230 L172,158 C184,144 206,150 208,170 L178,230 Z" fill="#18181b" stroke="#52525b" stroke-width="2"/>' +
      '<polygon points="130,230 158,186 184,200 164,230" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>' +
      '<polygon points="168,94 216,92 374,196 346,230 220,230" fill="' + bf + '" stroke="#94a3b8" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="184,96 208,95 316,188 266,188" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>' +
      '<g stroke="#94a3b8" stroke-width="2" opacity="0.65"><line x1="200" y1="108" x2="218" y2="107"/><line x1="214" y1="120" x2="236" y2="119"/><line x1="230" y1="134" x2="256" y2="133"/><line x1="248" y1="150" x2="280" y2="148"/><line x1="268" y1="168" x2="306" y2="166"/></g>' +
      '<line x1="194" y1="96" x2="286" y2="188" stroke="' + ac + '" stroke-width="2.5" opacity="0.85"/>' +
      (hasOptic
        ? '<rect x="208" y="66" width="54" height="34" rx="6" fill="rgba(15,23,42,0.7)" stroke="#64748b" stroke-width="4"/><circle cx="235" cy="83" r="3" fill="' + (parts.OPTIC === 'greenlight' ? '#00e676' : '#38bdf8') + '"/>'
        : '<path d="M222,126 L222,74 L242,74 L242,96 L278,96 L278,74 L296,74 L296,132 Z" fill="url(#' + uid + '_steel)" stroke="#0f172a" stroke-width="2"/><circle cx="259" cy="96" r="5" fill="#040d1f"/>') +
      '<polygon points="186,96 196,96 194,78 188,78" fill="#0f172a" stroke="#64748b" stroke-width="1"/>';

    return renderFPSWithAsset(assetKey, '<g transform="translate(0,15)">' + rifleFallback + '</g>', '0 0 380 230', filterCSS, centerOpticOverlay, { x: 35, y: 8, w: 345, h: 237 }, 'xMaxYMax meet');
  }

  function getFPSHandData(weaponId, opts) {
    const o = opts || {};
    const w = findWeapon(weaponId);
    const st = window.LW && window.LW.state;
    const parts = o.parts || (st && st.attachments && st.attachments[w.id]) || {};
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const isSuppressed = parts.MUZZLE === 'suppressor';

    const key = getFPSAssetKey(w.id);
    const status = ASSET_STATUS[key] || 'error';
    const bothFailed = (status === 'error');

    return {
      key: key,
      weaponId: w.id,
      grip: w.grip,
      status: status,
      src: (status === 'ready' && ASSET_CACHE[key]) ? ASSET_CACHE[key] : REAL_ASSETS[key],
      rawSrc: REAL_ASSETS[key],
      filterCSS: getFinishFilterCSS(finishId),
      muzzle: getFPSMuzzleNorm(w.id, isSuppressed),
      align: getFPSAlign(w.id),
      isReady: status === 'ready',
      isError: bothFailed,
      fallbackHTML: getFirstPersonHTML(w.id, o)
    };
  }

  function getGadgetSVG(gadgetId) {
    if (gadgetId === 'flashbang') {
      return '<svg viewBox="0 0 110 140" style="width:100%;height:auto;filter:drop-shadow(0 12px 18px rgba(0,0,0,0.65));">' +
        '<rect x="34" y="34" width="42" height="82" rx="8" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>' +
        '<rect x="34" y="56" width="42" height="14" fill="#facc15"/>' +
        '<rect x="34" y="88" width="42" height="10" fill="#cbd5e1"/>' +
        '<rect x="42" y="18" width="26" height="16" rx="2" fill="#475569"/>' +
        '<path d="M68,20 L84,20 L86,78 L78,78 L76,28 L68,28 Z" fill="#94a3b8"/>' +
        '<circle cx="32" cy="24" r="9" fill="none" stroke="#cbd5e1" stroke-width="3"/>' +
        '<text x="55" y="106" text-anchor="middle" fill="#0f172a" font-size="9" font-weight="900">FLASH</text></svg>';
    }
    if (gadgetId === 'smoke') {
      return '<svg viewBox="0 0 110 140" style="width:100%;height:auto;filter:drop-shadow(0 12px 18px rgba(0,0,0,0.65));">' +
        '<rect x="34" y="34" width="42" height="82" rx="8" fill="#94a3b8" stroke="#334155" stroke-width="2"/>' +
        '<rect x="34" y="56" width="42" height="14" fill="#0284c7"/>' +
        '<rect x="42" y="18" width="26" height="16" rx="2" fill="#334155"/>' +
        '<path d="M68,20 L84,20 L86,78 L78,78 L76,28 L68,28 Z" fill="#64748b"/>' +
        '<circle cx="32" cy="24" r="9" fill="none" stroke="#e2e8f0" stroke-width="3"/>' +
        '<text x="55" y="106" text-anchor="middle" fill="#0f172a" font-size="9" font-weight="900">SMOKE</text></svg>';
    }
    return '<svg viewBox="0 0 110 140" style="width:100%;height:auto;filter:drop-shadow(0 12px 18px rgba(0,0,0,0.65));">' +
      '<rect x="32" y="36" width="46" height="80" rx="14" fill="#3f6212" stroke="#1a2e05" stroke-width="2"/>' +
      '<line x1="34" y1="54" x2="76" y2="54" stroke="#1a2e05" stroke-width="2"/>' +
      '<line x1="34" y1="74" x2="76" y2="74" stroke="#1a2e05" stroke-width="2"/>' +
      '<line x1="34" y1="94" x2="76" y2="94" stroke="#1a2e05" stroke-width="2"/>' +
      '<rect x="42" y="18" width="26" height="18" rx="2" fill="#64748b"/>' +
      '<path d="M68,20 L84,20 L86,78 L78,78 L76,28 L68,28 Z" fill="#65a30d"/>' +
      '<circle cx="32" cy="24" r="9" fill="none" stroke="#e2e8f0" stroke-width="3"/></svg>';
  }

  function getPartIconSVG(cat, partId) {
    if (cat === 'OPTIC') {
      if (partId === 'irons') return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="14" y="24" width="36" height="8" fill="#334155"/><polygon points="22,24 26,10 38,10 42,24" fill="#475569"/><rect x="29" y="12" width="6" height="12" fill="#040d1f"/></svg>';
      if (partId === 'scope2x' || partId === 'scope4x' || partId === 'sniper6x') {
        return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="10" y="14" width="44" height="12" rx="3" fill="#475569" stroke="#94a3b8" stroke-width="1.5"/><circle cx="54" cy="20" r="8" fill="#0284c7" stroke="#38bdf8" stroke-width="1.8"/><rect x="28" y="8" width="8" height="6" fill="#1e293b"/></svg>';
      }
      return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="12" y="26" width="40" height="7" fill="#1e293b"/><polygon points="18,26 24,10 42,10 48,26" fill="#334155" stroke="#64748b" stroke-width="1.5"/><circle cx="33" cy="18" r="3" fill="' + (partId === 'greenlight' ? '#00e676' : '#ef4444') + '"/></svg>';
    }
    if (cat === 'MUZZLE') {
      return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="8" y="13" width="48" height="14" rx="3" fill="' + (partId === 'suppressor' ? '#0f172a' : '#475569') + '" stroke="#94a3b8" stroke-width="1.5"/><line x1="20" y1="13" x2="20" y2="27" stroke="#64748b"/><line x1="44" y1="13" x2="44" y2="27" stroke="#64748b"/></svg>';
    }
    if (cat === 'MAGAZINE') {
      return '<svg viewBox="0 0 64 40" width="56" height="34"><polygon points="22,6 42,6 46,34 26,34" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/><rect x="26" y="16" width="16" height="4" fill="#38bdf8"/></svg>';
    }
    if (cat === 'TACTICAL') {
      return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="10" y="13" width="28" height="14" rx="2" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/><line x1="38" y1="20" x2="60" y2="20" stroke="' + (partId === 'green_laser' ? '#00e676' : (partId === 'tac_light' ? '#facc15' : '#ef4444')) + '" stroke-width="3"/></svg>';
    }
    return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="14" y="15" width="36" height="10" rx="2" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/><rect x="24" y="9" width="16" height="22" rx="2" fill="#1e293b" stroke="#38bdf8" stroke-width="1"/></svg>';
  }

  (function injectLaserFXCSS() {
    if (document.getElementById('lw-laser-fx-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-laser-fx-css';
    s.textContent = [
      '@keyframes lwBeamPulse { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -36px; } }',
      '@keyframes lwPulseRing { 0%, 100% { transform: scale(1); opacity: 0.9; } 50% { transform: scale(1.4); opacity: 1; } }'
    ].join('\n');
    document.head.appendChild(s);
  })();

  window.LW = window.LW || {};
  window.LW.weapons = {
    WEAPONS_DATA: WEAPONS_DATA,
    MODEL_PATHS: MODEL_PATHS,
    FIELD_KIT_DATA: FIELD_KIT_DATA,
    GUNSMITH_PARTS: GUNSMITH_PARTS,
    FINISHES_DATA: FINISHES_DATA,
    TRACERS_DATA: TRACERS_DATA,
    CHARMS_DATA: CHARMS_DATA,
    RARITY_COLORS: RARITY_COLORS,
    findWeapon: findWeapon,
    findFinish: findFinish,
    findTracer: findTracer,
    getFPSAssetKey: getFPSAssetKey,
    getFPSMuzzleNorm: getFPSMuzzleNorm,
    getFPSAlign: getFPSAlign,
    getAssetURL: getAssetURL,
    getAssetStatus: getAssetStatus,
    getFPSHandData: getFPSHandData,
    getWeaponStats: getWeaponStats,
    getWeaponSVG: getWeaponSVG,
    getFirstPersonHTML: getFirstPersonHTML,
    getGadgetSVG: getGadgetSVG,
    getPartIconSVG: getPartIconSVG,
    getCharmMiniSVG: getCharmMiniSVG
  };
})();