/* weapons_v2.js - Laser Arena AR v3.8.2 (Live-Screenshot Pixel-Measured Barrel Bore Coords for All 8 Guns + v3.8.2 Cache Buster) */
(function () {
  let svgSeq = 0;

  const VER = '?v=3.8.2';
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
        if (isImgTag) el.src = url;
        else {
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

      const c0 = d[3], c1 = d[((w - 1) * 4) + 3], c2 = d[((h - 1) * w * 4) + 3], c3 = d[((w * h - 1) * 4) + 3];
      const alreadyTransparent = (c0 < 180 || c1 < 180 || c2 < 180 || c3 < 180);

      if (!alreadyTransparent) {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0, tail = 0;

        function isBg(p) {
          const idx = p * 4;
          const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
          if (a < 25) return true;
          const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
          const luma = (r * 299 + g * 587 + b * 114) / 1000;
          return luma >= 224 && (maxC - minC) <= 28;
        }
        function pushSeed(p) { if (!visited[p] && isBg(p)) { visited[p] = 1; queue[tail++] = p; } }

        for (let x = 0; x < w; x++) { pushSeed(x); pushSeed((h - 1) * w + x); }
        for (let y = 0; y < h; y++) { pushSeed(y * w); pushSeed(y * w + (w - 1)); }

        if (removeTriggerHole) {
          const xStart = Math.floor(w * 0.48), xEnd = Math.floor(w * 0.65);
          const yStart = Math.floor(h * 0.46), yEnd = Math.floor(h * 0.59);
          for (let y = yStart; y <= yEnd; y++) {
            for (let x = xStart; x <= xEnd; x++) {
              const p = y * w + x;
              if (visited[p]) continue;
              const idx = p * 4, r = d[idx], g = d[idx + 1], b = d[idx + 2];
              const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
              const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
              const luma = (r * 299 + g * 587 + b * 114) / 1000;
              if (luma >= 244 && (maxC - minC) <= 12) { visited[p] = 1; queue[tail++] = p; }
            }
          }
        }

        while (head < tail) {
          const p = queue[head++];
          d[p * 4 + 3] = 0;
          const x = p % w, y = (p - x) / w;
          if (x > 0) pushSeed(p - 1);
          if (x < w - 1) pushSeed(p + 1);
          if (y > 0) pushSeed(p - w);
          if (y < h - 1) pushSeed(p + w);
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x, idx = p * 4;
            if (d[idx + 3] === 0) continue;
            if (d[(p - 1) * 4 + 3] === 0 || d[(p + 1) * 4 + 3] === 0 || d[(p - w) * 4 + 3] === 0 || d[(p + w) * 4 + 3] === 0) {
              const r = d[idx], g = d[idx + 1], b = d[idx + 2];
              const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
              const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
              const luma = (r * 299 + g * 587 + b * 114) / 1000;
              if (luma >= 182 && (maxC - minC) <= 34) {
                const factor = Math.max(0, Math.min(1, (226 - luma) / 48));
                d[idx + 3] = Math.round(d[idx + 3] * factor);
                d[idx] = Math.round(r * 0.72); d[idx + 1] = Math.round(g * 0.72); d[idx + 2] = Math.round(b * 0.72);
              }
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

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
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(w - 1, maxX + pad);
      maxY = Math.min(h - 1, maxY + (flushBottom ? 0 : pad));
      const cw = maxX - minX + 1, ch = maxY - minY + 1;
      const out = document.createElement('canvas');
      out.width = cw; out.height = ch;
      out.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);
      return out.toDataURL('image/png');
    } catch (e) { return img.src; }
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

  // v3.8.2: लाइव v3.8.1 स्क्रीनशॉट्स से पिक्सेल-मापी सटीक fpsMuzzleScreen लोकेशन (हर गन की असली बैरल नली पर!)
  const WEAPONS_DATA = [
    {
      id: 'spark9', name: 'SPARK-9', category: 'SECONDARY', classType: 'PISTOL', rarity: 'UNCOMMON',
      price: 0, free: true, grip: 'pistol',
      modelPath: 'models/spark9.glb', fpsKey: 'spark9_fps',
      dmg: 25, rpm: 306, mag: 17, reload: 1.78, aimMs: 150, zoom: 1.2, weight: 0.90,
      handling: 100, climb: 0.55, stability: 0.06, autoFire: false,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Tactical Hi-Capa pistol with copper barrel hood.',
      fpsMuzzle: { x: 0.36, y: 0.09, supShiftX: -0.02, supShiftY: -0.04 },
      fpsMuzzleScreen: { xPct: 56.7, yPct: 51.5, supDx: -1.4, supDy: -1.2 },
      fpsAlign: { mode: 'pistol', leftPct: 66.5, bottomPct: -4, widthPct: 42, heightPct: 54 },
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
      fpsMuzzleScreen: { xPct: 56.7, yPct: 50.5, supDx: -1.4, supDy: -1.2 },
      fpsAlign: { mode: 'revolver', leftPct: 67.2, bottomPct: -4, widthPct: 42, heightPct: 55 },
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
      // v3.8.1 Screenshot 5 (1/30) मापी हुई बैरल नली: पहले 59.8/48.2 बाएँ हवा में था -> अब 64.0/49.5
      fpsMuzzleScreen: { xPct: 64.0, yPct: 49.5, supDx: -1.6, supDy: -1.0 },
      fpsAlign: { mode: 'smg', rightPct: -2, bottomPct: -5, widthPct: 58, heightPct: 68 },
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
      // v3.8.1 Screenshot 6 (14/24) मापी हुई बैरल नली: पहले 64.5/47.0 काफ़ी ऊपर हवा में था -> अब 59.8/62.5
      fpsMuzzleScreen: { xPct: 59.8, yPct: 62.5, supDx: -1.6, supDy: -1.0 },
      fpsAlign: { mode: 'rifle', rightPct: -2, bottomPct: -5, widthPct: 58, heightPct: 68 },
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
      // v3.8.1 Screenshot 7 (19/32) मापी हुई बैरल नली: आयरन साइट से नीचे काले बैरल छेद पर 65.6/58.0
      fpsMuzzleScreen: { xPct: 65.6, yPct: 58.0, supDx: -1.6, supDy: -1.0 },
      fpsAlign: { mode: 'smg', rightPct: -2, bottomPct: -14, widthPct: 56, heightPct: 62 },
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
      // v3.8.1 Screenshot 10 (2/6) मापी हुई बैरल नली: पहले 55.2/48.0 बहुत ऊपर था -> अब 56.5/66.5
      fpsMuzzleScreen: { xPct: 56.5, yPct: 66.5, supDx: -1.4, supDy: -1.0 },
      fpsAlign: { mode: 'shotgun', rightPct: -3, bottomPct: -5, widthPct: 64, heightPct: 72 },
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
      // v3.8.1 Screenshot 4 (20/40) मापी हुई बैरल नली: ऊपरी रेल से नीचे बाहर निकली नोक पर 63.0/63.0
      fpsMuzzleScreen: { xPct: 63.0, yPct: 63.0, supDx: -1.6, supDy: -0.8 },
      fpsAlign: { mode: 'smg', rightPct: -2, bottomPct: -14, widthPct: 57, heightPct: 63 },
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
      fpsMuzzleScreen: { xPct: 60.5, yPct: 61.5, supDx: -1.6, supDy: -1.0 },
      fpsAlign: { mode: 'rifle', rightPct: -2, bottomPct: -5, widthPct: 58, heightPct: 68 },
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

  const RARITY_COLORS = { COMMON: '#64748b', UNCOMMON: '#16a34a', RARE: '#0284c7', EPIC: '#9333ea', LEGENDARY: '#d97706', MYTHIC: '#dc2626' };

  function findWeapon(id) { const key = String(id || '').toLowerCase(); return WEAPONS_DATA.find(function (w) { return w.id === key; }) || WEAPONS_DATA[0]; }
  function findFinish(id) { return FINISHES_DATA.find(function (f) { return f.id === id; }) || FINISHES_DATA[0]; }
  function findTracer(id) { return TRACERS_DATA.find(function (tr) { return tr.id === id; }) || TRACERS_DATA[0]; }
  function getFPSAssetKey(weaponId) { const w = findWeapon(weaponId), primary = w.fpsKey || (w.id + '_fps'); return (REAL_ASSETS[primary] && ASSET_STATUS[primary] !== 'error') ? primary : 'rifle_fps'; }
  function getFPSMuzzleNorm(weaponId, isSuppressed) {
    const w = findWeapon(weaponId), m = w.fpsMuzzle || { x: 0.10, y: 0.12, supShiftX: -0.02, supShiftY: -0.03 };
    return { x: isSuppressed ? Math.max(0.02, m.x + (m.supShiftX || 0)) : m.x, y: isSuppressed ? Math.max(0.02, m.y + (m.supShiftY || 0)) : m.y };
  }
  function getFPSMuzzleScreenPct(weaponId, isSuppressed) {
    const w = findWeapon(weaponId), s = w.fpsMuzzleScreen || { xPct: 60.0, yPct: 50.0, supDx: -1.5, supDy: -1.0 };
    return { xPct: s.xPct + (isSuppressed ? (s.supDx || 0) : 0), yPct: s.yPct + (isSuppressed ? (s.supDy || 0) : 0) };
  }
  function getFPSAlign(weaponId) { return findWeapon(weaponId).fpsAlign || { mode: findWeapon(weaponId).grip || 'rifle' }; }
  function getAssetURL(key) { return (ASSET_STATUS[key] === 'ready' && ASSET_CACHE[key]) ? ASSET_CACHE[key] : (REAL_ASSETS[key] || ''); }
  function getAssetStatus(key) { return ASSET_STATUS[key] || 'error'; }

  function getWeaponStats(wId, customAtt) {
    const base = findWeapon(wId);
    const att = customAtt || (window.LW && window.LW.state && window.LW.state.attachments && window.LW.state.attachments[base.id]) || {};
    let dmg = base.dmg, rpm = base.rpm, mag = base.mag, reload = base.reload, aimMs = base.aimMs, zoom = base.zoom, weight = base.weight, climb = base.climb, stability = base.stability, suppressed = false;
    Object.keys(GUNSMITH_PARTS).forEach(function (cat) {
      const partId = att[cat]; if (!partId) return;
      const p = GUNSMITH_PARTS[cat].find(function (x) { return x.id === partId; }); if (!p) return;
      if (p.dmgAdd) dmg += p.dmgAdd; if (p.rpmAdd) rpm += p.rpmAdd; if (p.magAdd) mag += p.magAdd;
      if (p.reloadAdd) reload += p.reloadAdd; if (p.aimAdd) aimMs += p.aimAdd; if (p.zoomAdd) zoom += p.zoomAdd;
      if (p.weightAdd) weight += p.weightAdd; if (p.climbAdd) climb += p.climbAdd; if (p.stabAdd) stability += p.stabAdd;
      if (p.suppressed) suppressed = true;
    });
    return {
      id: base.id, name: base.name, classType: base.classType, category: base.category, rarity: base.rarity,
      autoFire: base.autoFire, grip: base.grip, modelPath: base.modelPath,
      dmg: Math.max(8, Math.round(dmg)), rpm: Math.max(90, Math.round(rpm)), mag: Math.max(4, Math.round(mag)),
      reload: Math.max(0.95, Number(reload.toFixed(2))), aimMs: Math.max(90, Math.round(aimMs)),
      zoom: Number(Math.max(1.1, zoom).toFixed(2)), weight: Number(Math.max(0.6, weight).toFixed(2)),
      handling: Math.max(55, Math.min(100, Math.round(base.handling - (weight - base.weight) * 28))),
      climb: Number(Math.max(0.18, climb).toFixed(3)), stability: Number(Math.max(0.02, stability).toFixed(3)), suppressed: suppressed
    };
  }

  function buildSkinDefs(uid, finishId) {
    const baseDefs =
      '<linearGradient id="' + uid + '_dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#64748b"/><stop offset="68%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090e1a"/></linearGradient>' +
      '<linearGradient id="' + uid + '_steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="75%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>' +
      '<linearGradient id="' + uid + '_copper" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="100%" stop-color="#7c2d12"/></linearGradient>' +
      '<linearGradient id="' + uid + '_grip" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#27272a"/><stop offset="100%" stop-color="#09090b"/></linearGradient>' +
      '<linearGradient id="' + uid + '_tan" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e7d3b3"/><stop offset="100%" stop-color="#6b5638"/></linearGradient>' +
      '<linearGradient id="' + uid + '_glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#bae6fd" stop-opacity="0.9"/><stop offset="100%" stop-color="#0c4a6e" stop-opacity="0.85"/></linearGradient>';
    let bodyFill = 'url(#' + uid + '_dark)', accentCol = '#d97706', patternDef = '';
    if (finishId === 'MASTERY') { patternDef = '<pattern id="' + uid + '_pat" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="22" height="22" fill="#18181b"/><rect x="0" y="0" width="9" height="22" fill="#f1f5f9"/><rect x="11" y="0" width="2" height="22" fill="#38bdf8"/></pattern>'; bodyFill = 'url(#' + uid + '_pat)'; accentCol = '#38bdf8'; }
    else if (finishId === 'CARBON_WEAVE') { patternDef = '<pattern id="' + uid + '_pat" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#1e293b"/><rect width="4" height="4" fill="#475569"/></pattern>'; bodyFill = 'url(#' + uid + '_pat)'; accentCol = '#ef4444'; }
    else if (finishId === 'ARCTIC_SHIFT') { bodyFill = '#e2e8f0'; accentCol = '#0ea5e9'; }
    else if (finishId === 'LAVA_CORE') { bodyFill = '#1c1917'; accentCol = '#f97316'; }
    else if (finishId === 'SURVEY') { bodyFill = '#3f6212'; accentCol = '#a3e635'; }
    else if (finishId === 'SCOUT_CAMO') { bodyFill = '#14532d'; accentCol = '#4ade80'; }
    else if (finishId === 'RECON_MATTE') { bodyFill = '#0f172a'; accentCol = '#22d3ee'; }
    else if (finishId === 'GLOWTIDE') { bodyFill = '#0b1324'; accentCol = '#2dd4bf'; }
    return { defs: '<defs>' + baseDefs + patternDef + '</defs>', bodyFill: bodyFill, accentCol: accentCol };
  }

  function getCharmMiniSVG(charmId) {
    if (!charmId) return '';
    const c = CHARMS_DATA.find(function (x) { return x.id === charmId; }) || CHARMS_DATA[0];
    return '<g><line x1="0" y1="0" x2="0" y2="6" stroke="#cbd5e1" stroke-width="1.2"/><rect x="-5" y="6" width="10" height="12" rx="2" fill="' + c.color + '" stroke="#0f172a" stroke-width="1"/></g>';
  }

  function buildAttachmentsSVG(uid, w, parts) {
    const m = w.mounts, p = parts || {}; let svg = '';
    if (p.OPTIC && p.OPTIC !== 'irons') svg += '<g transform="translate(' + (m.opticX - 18) + ',' + (m.opticY - 14) + ')"><rect x="0" y="9" width="32" height="6" rx="1" fill="#0f172a"/><circle cx="17" cy="5" r="2" fill="#38bdf8"/></g>';
    if (p.MUZZLE === 'suppressor') svg += '<g transform="translate(' + m.muzzleX + ',' + (m.muzzleY - 7) + ')"><rect x="0" y="0" width="52" height="14" rx="3" fill="#0f172a" stroke="#64748b" stroke-width="1.3"/></g>';
    if (p.TACTICAL === 'red_laser' || p.TACTICAL === 'green_laser') svg += '<line x1="' + m.tacX + '" y1="' + m.tacY + '" x2="' + (m.tacX + 46) + '" y2="' + m.tacY + '" stroke="' + (p.TACTICAL === 'green_laser' ? '#00e676' : '#ef4444') + '" stroke-width="1.5"/>';
    return svg;
  }

  function buildLiveTracerBeamSVG(x, y, tr) {
    if (!tr || tr.id === 'NONE') return '';
    return '<g class="lw-live-tracer-beam"><line x1="' + x + '" y1="' + y + '" x2="' + (x + 135) + '" y2="' + y + '" stroke="' + tr.color + '" stroke-width="5" stroke-linecap="round"/><line x1="' + x + '" y1="' + y + '" x2="' + (x + 135) + '" y2="' + y + '" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></g>';
  }

  function getWeaponSVG(weaponId, opts) {
    const o = opts || {}, w = findWeapon(weaponId), uid = 'lwg' + (++svgSeq), st = window.LW && window.LW.state;
    const parts = o.parts || (st && st.attachments && st.attachments[w.id]) || {};
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const charmId = o.charm !== undefined ? o.charm : (st && st.equippedCharms && st.equippedCharms[w.id]);
    const showTracer = o.tracerId ? findTracer(o.tracerId) : null;
    const skin = buildSkinDefs(uid, finishId), bf = skin.bodyFill;
    const ac = finishId === 'FACTORY' ? (w.id === 'spark9' ? '#d97706' : (w.id === 'solaris' ? '#2dd4bf' : '#94a3b8')) : skin.accentCol;
    let body = '';
    if (w.id === 'spark9') {
      const ready = ASSET_STATUS.spark9_side === 'ready' && ASSET_CACHE.spark9_side;
      const fb = '<polygon points="108,88 152,88 138,162 94,162" fill="url(#' + uid + '_grip)"/><polygon points="108,54 276,54 282,66 280,79 106,79" fill="' + bf + '"/>';
      body = ASSET_STATUS.spark9_side === 'error' ? fb : '<g data-lw-fallback="spark9_side" style="display:none;">' + fb + '</g><g transform="translate(284,0) scale(-1,1)"><image data-lw-asset="spark9_side" href="' + (ready ? ASSET_CACHE.spark9_side : REAL_ASSETS.spark9_side) + '" x="0" y="24" width="192" height="150" preserveAspectRatio="xMidYMid meet" style="opacity:' + (ready ? '1' : '0') + ';filter:' + getFinishFilterCSS(finishId) + ';" /></g>';
    } else if (w.id === 'magno8') body = '<polygon points="108,60 198,60 198,94 114,94" fill="' + bf + '"/><polygon points="196,56 292,56 292,82 196,86" fill="' + bf + '"/><circle cx="284" cy="52" r="1.4" fill="' + ac + '"/>';
    else if (w.id === 'breaker') body = '<polygon points="104,64 196,60 198,90 106,92" fill="' + bf + '"/><rect x="196" y="60" width="122" height="12" rx="2" fill="url(#' + uid + '_steel)"/>';
    else if (w.id === 'swarm40') body = '<path d="M36,62 L272,62 L286,74 L276,94 L224,94 L212,118 L184,118 L180,96 L140,96 L132,126 L98,126 L96,100 L42,114 Z" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6"/>';
    else body = '<polygon points="26,64 96,62 96,82 54,104 26,104" fill="url(#' + uid + '_grip)"/><polygon points="94,56 268,56 272,64 268,88 94,88" fill="' + bf + '" stroke="#94a3b8" stroke-width="1.6"/><rect x="268" y="64" width="38" height="9" fill="url(#' + uid + '_steel)"/>';
    return '<svg viewBox="0 0 435 182" class="lw-weapon-svg" style="width:100%;height:auto;display:block;overflow:visible;">' + skin.defs + body + buildAttachmentsSVG(uid, w, parts) + (charmId ? '<g transform="translate(' + w.mounts.charmX + ',' + w.mounts.charmY + ')">' + getCharmMiniSVG(charmId) + '</g>' : '') + buildLiveTracerBeamSVG(w.mounts.muzzleX + (parts.MUZZLE === 'suppressor' ? 52 : 16), w.mounts.muzzleY, showTracer) + '</svg>';
  }

  function renderFPSWithAsset(assetKey, fallbackSVGContent, fallbackViewBox, filterCSS, imgPos, preserveAspect) {
    const ready = ASSET_STATUS[assetKey] === 'ready' && ASSET_CACHE[assetKey];
    if (ASSET_STATUS[assetKey] === 'error') return '<svg viewBox="' + fallbackViewBox + '" style="width:100%;height:auto;display:block;">' + fallbackSVGContent + '</svg>';
    const p = imgPos || { x: 30, y: 10, w: 320, h: 235 };
    return '<svg viewBox="0 0 380 245" style="width:100%;height:auto;display:block;overflow:visible;"><g data-lw-fallback="' + assetKey + '" style="display:none;">' + fallbackSVGContent + '</g><image data-lw-asset="' + assetKey + '" href="' + (ready ? ASSET_CACHE[assetKey] : REAL_ASSETS[assetKey]) + '" x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" preserveAspectRatio="' + (preserveAspect || 'xMidYMax meet') + '" style="opacity:' + (ready ? '1' : '0') + ';filter:' + filterCSS + ';" /></svg>';
  }

  function getFirstPersonHTML(weaponId, opts) {
    const o = opts || {}, w = findWeapon(weaponId), uid = 'lwfp' + (++svgSeq), st = window.LW && window.LW.state;
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const skin = buildSkinDefs(uid, finishId), assetKey = getFPSAssetKey(w.id), filterCSS = getFinishFilterCSS(finishId);
    if (w.grip === 'pistol' || w.grip === 'revolver') return renderFPSWithAsset(assetKey, skin.defs + '<polygon points="122,74 176,74 188,128 118,128" fill="' + skin.bodyFill + '"/>', '0 0 320 220', filterCSS, { x: 40, y: 12, w: 300, h: 233 }, 'xMidYMax meet');
    if (w.grip === 'shotgun') return renderFPSWithAsset(assetKey, skin.defs + '<polygon points="154,84 188,82 288,220 202,220" fill="' + skin.bodyFill + '"/>', '0 0 360 220', filterCSS, { x: 30, y: 8, w: 350, h: 237 }, 'xMaxYMax meet');
    return renderFPSWithAsset(assetKey, skin.defs + '<polygon points="168,94 216,92 374,196 346,230 220,230" fill="' + skin.bodyFill + '"/>', '0 0 380 230', filterCSS, { x: 35, y: 8, w: 345, h: 237 }, 'xMaxYMax meet');
  }

  function getFPSHandData(weaponId, opts) {
    const o = opts || {}, w = findWeapon(weaponId), st = window.LW && window.LW.state;
    const parts = o.parts || (st && st.attachments && st.attachments[w.id]) || {};
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const isSuppressed = parts.MUZZLE === 'suppressor';
    const key = getFPSAssetKey(w.id), status = ASSET_STATUS[key] || 'error';
    return {
      key: key, weaponId: w.id, grip: w.grip, status: status,
      src: (status === 'ready' && ASSET_CACHE[key]) ? ASSET_CACHE[key] : REAL_ASSETS[key],
      rawSrc: REAL_ASSETS[key], filterCSS: getFinishFilterCSS(finishId),
      muzzle: getFPSMuzzleNorm(w.id, isSuppressed),
      muzzleScreen: getFPSMuzzleScreenPct(w.id, isSuppressed),
      align: getFPSAlign(w.id), isReady: status === 'ready', isError: status === 'error',
      fallbackHTML: getFirstPersonHTML(w.id, o)
    };
  }

  function getGadgetSVG(id) {
    if (id === 'flashbang') return '<svg viewBox="0 0 110 140" style="width:100%;height:auto;"><rect x="34" y="34" width="42" height="82" rx="8" fill="#e2e8f0"/></svg>';
    if (id === 'smoke') return '<svg viewBox="0 0 110 140" style="width:100%;height:auto;"><rect x="34" y="34" width="42" height="82" rx="8" fill="#94a3b8"/></svg>';
    return '<svg viewBox="0 0 110 140" style="width:100%;height:auto;"><rect x="32" y="36" width="46" height="80" rx="14" fill="#3f6212"/></svg>';
  }
  function getPartIconSVG(cat, partId) { return '<svg viewBox="0 0 64 40" width="56" height="34"><rect x="12" y="15" width="40" height="10" rx="2" fill="#334155" stroke="#38bdf8" stroke-width="1"/></svg>'; }

  (function injectLaserFXCSS() {
    if (document.getElementById('lw-laser-fx-css')) return;
    const s = document.createElement('style'); s.id = 'lw-laser-fx-css';
    s.textContent = '@keyframes lwBeamPulse { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -36px; } } @keyframes lwPulseRing { 0%, 100% { transform: scale(1); opacity: 0.9; } 50% { transform: scale(1.4); opacity: 1; } }';
    document.head.appendChild(s);
  })();

  window.LW = window.LW || {};
  window.LW.weapons = {
    WEAPONS_DATA: WEAPONS_DATA, MODEL_PATHS: MODEL_PATHS, FIELD_KIT_DATA: FIELD_KIT_DATA,
    GUNSMITH_PARTS: GUNSMITH_PARTS, FINISHES_DATA: FINISHES_DATA, TRACERS_DATA: TRACERS_DATA,
    CHARMS_DATA: CHARMS_DATA, RARITY_COLORS: RARITY_COLORS,
    findWeapon: findWeapon, findFinish: findFinish, findTracer: findTracer,
    getFPSAssetKey: getFPSAssetKey, getFPSMuzzleNorm: getFPSMuzzleNorm, getFPSMuzzleScreenPct: getFPSMuzzleScreenPct,
    getFPSAlign: getFPSAlign, getAssetURL: getAssetURL, getAssetStatus: getAssetStatus, getFPSHandData: getFPSHandData,
    getWeaponStats: getWeaponStats, getWeaponSVG: getWeaponSVG, getFirstPersonHTML: getFirstPersonHTML,
    getGadgetSVG: getGadgetSVG, getPartIconSVG: getPartIconSVG, getCharmMiniSVG: getCharmMiniSVG
  };
})();