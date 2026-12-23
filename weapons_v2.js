/* weapons_v2.js - Laser Arena AR v3.9.2 (Fixed TDZ ReferenceError on Startup, 7 Active Guns, Exact getFPSMuzzleScreenPct, Per-Gun Charm Anchors, 5 PBR Finishes, 8 Stylish Charms, Realistic Grenades & Animated Tracer Bolts) */
(function () {
  let svgSeq = 0;

  // Keep '?v=3.9.0' matched character-for-character with sw.js CORE_ASSETS precache!
  const VER = '?v=3.9.0';
  const REAL_ASSETS = {
    spark9_side: 'images/spark9_side.jpg' + VER,
    rifle_fps: 'images/rifle_fps.png' + VER,
    spark9_fps: 'images/spark9_fps.png' + VER,
    magno8_fps: 'images/magno8_fps.png' + VER,
    blitz5_fps: 'images/blitz5_fps.png' + VER,
    kronos_fps: 'images/kronos_fps.png' + VER,
    voltex_fps: 'images/voltex_fps.png' + VER,
    breaker_fps: 'images/breaker_fps.png' + VER,
    swarm40_fps: 'images/swarm40_fps.png' + VER
  };

  const CHARM_ALIAS = {
    BULLET: 'SHELL',
    BOLT: 'VOLT_BOLT',
    PROP: 'DRONE_PROP'
  };

  const ASSET_CACHE = {};
  const ASSET_STATUS = {};
  const ASSET_STARTED = {};
  Object.keys(REAL_ASSETS).forEach(function (k) {
    ASSET_CACHE[k] = null;
    ASSET_STATUS[k] = 'idle';
    ASSET_STARTED[k] = false;
  });

  const scheduleIdle = window.requestIdleCallback
    ? function (fn) { window.requestIdleCallback(fn, { timeout: 900 }); }
    : function (fn) { setTimeout(fn, 180); };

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

      const maxDim = flushBottom ? 640 : 512;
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

      const samples = [
        0,
        (w - 1) * 4,
        (h - 1) * w * 4,
        (w * h - 1) * 4,
        Math.floor(w / 2) * 4,
        ((h - 1) * w + Math.floor(w / 2)) * 4,
        Math.floor(h / 2) * w * 4,
        (Math.floor(h / 2) * w + (w - 1)) * 4
      ];
      let transparentSamples = 0;
      for (let i = 0; i < samples.length; i++) {
        if (d[samples[i] + 3] < 180) transparentSamples++;
      }
      const alreadyTransparent = transparentSamples >= 2;
      let modified = false;

      if (!alreadyTransparent) {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        function isBg(p) {
          const idx = p * 4;
          const a = d[idx + 3];
          if (a < 25) return true;
          const r = d[idx], g = d[idx + 1], b = d[idx + 2];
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
        modified = true;
      }

      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        const row = y * w * 4;
        for (let x = 0; x < w; x++) {
          if (d[row + x * 4 + 3] > 14) {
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
      if (!modified && cw >= w - 4 && ch >= h - 4 && scale >= 0.99) {
        return img.src;
      }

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
    if (!src || ASSET_STARTED[key]) return;
    ASSET_STARTED[key] = true;
    ASSET_STATUS[key] = 'loading';
    const img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      scheduleIdle(function () {
        ASSET_CACHE[key] = processWhiteBgAndCrop(img, removeTriggerHole, flushBottom);
        ASSET_STATUS[key] = 'ready';
        updateMountedAssets(key);
        emitAssetEvent(key, 'ready');
      });
    };
    img.onerror = function () {
      ASSET_STATUS[key] = 'error';
      updateMountedAssets(key);
      emitAssetEvent(key, 'error');
    };
    img.src = src;
  }

  function getFinishFilterCSS(finishId) {
    const id = String(finishId || 'FACTORY').toUpperCase();
    if (id === 'CARBON_WEAVE') return 'contrast(1.24) brightness(0.84) saturate(0.45) drop-shadow(0 2px 6px rgba(148,163,184,0.32))';
    if (id === 'GUNMETAL_GOLD') return 'contrast(1.16) brightness(1.02) sepia(0.32) saturate(1.28) drop-shadow(0 2px 8px rgba(217,168,78,0.4))';
    if (id === 'TACTICAL_SPLINTER') return 'contrast(1.14) brightness(1.12) saturate(0.72) hue-rotate(155deg)';
    if (id === 'OBSIDIAN_EMBER') return 'contrast(1.28) brightness(0.82) saturate(1.38) hue-rotate(-14deg) drop-shadow(0 2px 9px rgba(220,38,38,0.45))';
    return 'none';
  }

  /*
   * 7 ACTIVE WEAPONS (SOLARIS sidelined from Light Pass T25 & active loadout)
   * - fpsMuzzleScreenPct: Exact screenshot-measured barrel bore coordinates for combat_v2.js!
   * - charmAnchor: normalized gun-body local coords [x: rear->front, y: bottom->top, z: side]
   */
  const WEAPONS_DATA = [
    {
      id: 'spark9', name: 'SPARK-9', category: 'SECONDARY', classType: 'PISTOL', rarity: 'UNCOMMON',
      price: 0, free: true, grip: 'pistol',
      modelPath: 'models/spark9.glb', fpsKey: 'spark9_fps',
      dmg: 25, rpm: 306, mag: 17, reload: 1.78, aimMs: 150, zoom: 1.2, weight: 0.90,
      handling: 100, climb: 0.55, stability: 0.06, autoFire: false,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Tactical Hi-Capa pistol with crisp steel slide.',
      fpsMuzzle: { x: 0.36, y: 0.11, supShiftX: -0.02, supShiftY: -0.05 },
      fpsMuzzleScreenPct: { xPct: 56.7, yPct: 51.5, supShiftX: -1.1, supShiftY: -1.4 },
      fpsAlign: { mode: 'pistol', shiftX: 11, scale: 1.0 },
      charmAnchor: { x: -0.18, y: 0.14, z: 0.13 },
      clashRig: {
        rigClass: 'pistol',
        modelForwardYawOffset: 0,
        scale: 0.92,
        gripOffset: { x: 0.0, y: -0.02, z: 0.02 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: -0.02, y: -0.04, z: -0.02 }
      },
      mounts: { opticX: 186, opticY: 36, muzzleX: 280, muzzleY: 57, gripX: 234, gripY: 84, tacX: 252, tacY: 82, charmX: 136, charmY: 82 }
    },
    {
      id: 'magno8', name: 'MAGNO-8', category: 'SECONDARY', classType: 'REVOLVER', rarity: 'COMMON',
      price: 300, free: false, grip: 'revolver',
      modelPath: 'models/magno8.glb', fpsKey: 'magno8_fps',
      dmg: 45, rpm: 170, mag: 8, reload: 2.35, aimMs: 180, zoom: 1.25, weight: 1.45,
      handling: 90, climb: 0.92, stability: 0.09, autoFire: false,
      rangeLabel: 'MID', storeDesc: 'Heavy vented-rib tactical revolver with high impact.',
      fpsMuzzle: { x: 0.33, y: 0.09, supShiftX: -0.02, supShiftY: -0.05 },
      fpsMuzzleScreenPct: { xPct: 56.7, yPct: 50.5, supShiftX: -1.1, supShiftY: -1.4 },
      fpsAlign: { mode: 'revolver', shiftX: 12, scale: 1.02 },
      charmAnchor: { x: -0.14, y: 0.08, z: 0.11 },
      clashRig: {
        rigClass: 'pistol',
        modelForwardYawOffset: 0,
        scale: 0.96,
        gripOffset: { x: 0.0, y: -0.01, z: 0.03 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: -0.02, y: -0.04, z: -0.01 }
      },
      mounts: { opticX: 210, opticY: 55, muzzleX: 292, muzzleY: 67, gripX: 220, gripY: 92, tacX: 252, tacY: 92, charmX: 138, charmY: 86 }
    },
    {
      id: 'blitz5', name: 'BLITZ-5', category: 'PRIMARY', classType: 'SMG', rarity: 'UNCOMMON',
      price: 300, free: false, grip: 'rifle',
      modelPath: 'models/blitz5.glb', fpsKey: 'blitz5_fps',
      dmg: 16, rpm: 588, mag: 30, reload: 1.92, aimMs: 185, zoom: 1.25, weight: 2.65,
      handling: 94, climb: 0.48, stability: 0.07, autoFire: true,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Compact rapid-fire SMG built for agile pushes.',
      fpsMuzzle: { x: 0.11, y: 0.12, supShiftX: -0.03, supShiftY: -0.04 },
      fpsMuzzleScreenPct: { xPct: 64.0, yPct: 49.5, supShiftX: -1.6, supShiftY: -1.2 },
      fpsAlign: { mode: 'smg', shiftX: 0, scale: 1.0 },
      charmAnchor: { x: -0.02, y: 0.12, z: 0.11 },
      clashRig: {
        rigClass: 'rifle',
        modelForwardYawOffset: 0,
        scale: 1.0,
        gripOffset: { x: 0.0, y: -0.03, z: 0.06 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: 0.0, y: -0.04, z: 0.28 }
      },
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
      fpsMuzzleScreenPct: { xPct: 59.8, yPct: 62.5, supShiftX: -1.6, supShiftY: -1.4 },
      fpsAlign: { mode: 'rifle', shiftX: 0, scale: 1.0 },
      charmAnchor: { x: -0.06, y: 0.09, z: 0.10 },
      clashRig: {
        rigClass: 'rifle',
        modelForwardYawOffset: 0,
        scale: 1.04,
        gripOffset: { x: 0.0, y: -0.03, z: 0.10 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: 0.0, y: -0.04, z: 0.34 }
      },
      mounts: { opticX: 172, opticY: 57, muzzleX: 312, muzzleY: 68, gripX: 234, gripY: 92, tacX: 266, tacY: 82, charmX: 118, charmY: 85 }
    },
    {
      id: 'voltex', name: 'VOLTEX', category: 'PRIMARY', classType: 'SMG', rarity: 'RARE',
      price: 450, free: false, grip: 'rifle',
      modelPath: 'models/voltex.glb', fpsKey: 'voltex_fps',
      dmg: 19, rpm: 620, mag: 32, reload: 1.85, aimMs: 175, zoom: 1.25, weight: 2.50,
      handling: 96, climb: 0.45, stability: 0.06, autoFire: true,
      rangeLabel: 'MID', storeDesc: 'High-tempo Vector PDW SMG with crisp recoil control.',
      fpsMuzzle: { x: 0.13, y: 0.14, supShiftX: -0.03, supShiftY: -0.04 },
      fpsMuzzleScreenPct: { xPct: 65.6, yPct: 58.0, supShiftX: -1.6, supShiftY: -1.4 },
      fpsAlign: { mode: 'smg', shiftX: 0, scale: 1.0 },
      charmAnchor: { x: -0.05, y: 0.13, z: 0.12 },
      clashRig: {
        rigClass: 'rifle',
        modelForwardYawOffset: 0,
        scale: 0.98,
        gripOffset: { x: 0.0, y: -0.02, z: 0.06 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: 0.0, y: -0.06, z: 0.24 }
      },
      mounts: { opticX: 176, opticY: 57, muzzleX: 292, muzzleY: 69, gripX: 222, gripY: 92, tacX: 254, tacY: 82, charmX: 116, charmY: 84 }
    },
    {
      id: 'breaker', name: 'BREAKER', category: 'PRIMARY', classType: 'SHOTGUN', rarity: 'RARE',
      price: 550, free: false, grip: 'shotgun',
      modelPath: 'models/breaker.glb', fpsKey: 'breaker_fps',
      dmg: 65, rpm: 143, mag: 6, reload: 2.65, aimMs: 220, zoom: 1.15, weight: 3.70,
      handling: 82, climb: 1.25, stability: 0.12, autoFire: false,
      rangeLabel: 'CLOSE', storeDesc: 'Pump-action tactical shotgun with devastating burst.',
      fpsMuzzle: { x: 0.10, y: 0.11, supShiftX: -0.03, supShiftY: -0.04 },
      fpsMuzzleScreenPct: { xPct: 56.5, yPct: 66.5, supShiftX: -1.5, supShiftY: -1.5 },
      fpsAlign: { mode: 'shotgun', shiftX: 0, scale: 1.03 },
      charmAnchor: { x: -0.06, y: 0.06, z: 0.09 },
      clashRig: {
        rigClass: 'rifle',
        modelForwardYawOffset: 0,
        scale: 1.06,
        gripOffset: { x: 0.0, y: -0.02, z: 0.10 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: 0.0, y: -0.05, z: 0.36 }
      },
      mounts: { opticX: 162, opticY: 60, muzzleX: 318, muzzleY: 68, gripX: 224, gripY: 94, tacX: 264, tacY: 86, charmX: 112, charmY: 86 }
    },
    {
      id: 'swarm40', name: 'SWARM-40', category: 'PRIMARY', classType: 'SMG', rarity: 'EPIC',
      price: 650, free: false, grip: 'rifle',
      modelPath: 'models/swarm40.glb', fpsKey: 'swarm40_fps',
      dmg: 14, rpm: 750, mag: 40, reload: 2.08, aimMs: 170, zoom: 1.22, weight: 2.60,
      handling: 95, climb: 0.42, stability: 0.055, autoFire: true,
      rangeLabel: 'CLOSE-MID', storeDesc: 'Bullpup 40-round P90 SMG with ultra-fast RPM.',
      fpsMuzzle: { x: 0.14, y: 0.15, supShiftX: -0.03, supShiftY: -0.04 },
      fpsMuzzleScreenPct: { xPct: 63.0, yPct: 63.0, supShiftX: -1.6, supShiftY: -1.4 },
      fpsAlign: { mode: 'smg', shiftX: 0, scale: 1.0 },
      charmAnchor: { x: 0.02, y: 0.12, z: 0.12 },
      clashRig: {
        rigClass: 'rifle',
        modelForwardYawOffset: Math.PI,
        scale: 0.98,
        gripOffset: { x: 0.0, y: -0.02, z: 0.05 },
        aimRot: { x: 0.0, y: 0.0, z: 0.0 },
        idleRot: { x: 0.0, y: 0.0, z: 0.0 },
        sprintRot: { x: 0.0, y: 0.0, z: 0.0 },
        leftHandSupport: { x: 0.0, y: -0.04, z: 0.23 }
      },
      mounts: { opticX: 194, opticY: 52, muzzleX: 288, muzzleY: 69, gripX: 218, gripY: 92, tacX: 250, tacY: 82, charmX: 126, charmY: 84 }
    }
  ];

  const MODEL_PATHS = {};
  const WEAPONS_MAP = {};
  WEAPONS_DATA.forEach(function (w) {
    MODEL_PATHS[w.id] = w.modelPath;
    WEAPONS_MAP[w.id] = w;
  });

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

  const PARTS_MAP = {};
  Object.keys(GUNSMITH_PARTS).forEach(function (cat) {
    PARTS_MAP[cat] = {};
    GUNSMITH_PARTS[cat].forEach(function (p) { PARTS_MAP[cat][p.id] = p; });
  });

  const FINISHES_DATA = [
    { id: 'FACTORY', name: 'FACTORY', rarity: 'COMMON', price: 0, desc: 'Original authentic weapon finish.' },
    { id: 'CARBON_WEAVE', name: 'CARBON WEAVE', rarity: 'RARE', price: 400, desc: 'Satin black steel, woven carbon fiber & brushed silver edges.' },
    { id: 'GUNMETAL_GOLD', name: 'GUNMETAL GOLD', rarity: 'EPIC', price: 500, desc: 'Brushed gunmetal body with champagne-gold tactical trim.' },
    { id: 'TACTICAL_SPLINTER', name: 'TACTICAL CAMO', rarity: 'RARE', price: 450, desc: 'Sharp geometric arctic & slate splinter camo coat.' },
    { id: 'OBSIDIAN_EMBER', name: 'OBSIDIAN EMBER', rarity: 'LEGENDARY', price: 600, desc: 'Dark obsidian metal with sharp crimson ember fracture lines.' }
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
    { id: 'SUNSET', name: 'SUNSET', rarity: 'LEGENDARY', price: 0, passOnly: true, color: '#fb923c', glow: 'rgba(251,146,60,0.95)' },
    { id: 'PRISM_PULSE', name: 'PRISM PULSE', rarity: 'MYTHIC', price: 0, passOnly: true, passTier: 25, color: '#22d3ee', colorAlt: '#f472b6', glow: 'rgba(34,211,238,0.98)' }
  ];

  const CHARMS_DATA = [
    { id: 'DOG_TAG', name: 'DOG TAG', price: 40, color: '#cbd5e1' },
    { id: 'HEX_NUT', name: 'HEX NUT', price: 55, color: '#94a3b8' },
    { id: 'DICE', name: 'DICE', price: 70, color: '#f8fafc' },
    { id: 'SHELL', name: 'SHELL', price: 85, color: '#f59e0b' },
    { id: 'STAR', name: 'STAR', price: 100, color: '#38bdf8' },
    { id: 'VOLT_BOLT', name: 'VOLT BOLT', price: 120, color: '#22d3ee' },
    { id: 'DRONE_PROP', name: 'DRONE PROP', price: 130, color: '#2dd4bf' },
    { id: 'CROWN', name: 'CROWN', price: 150, color: '#facc15' }
  ];

  const FINISHES_MAP = {};
  FINISHES_DATA.forEach(function (f) { FINISHES_MAP[f.id] = f; });
  const TRACERS_MAP = {};
  TRACERS_DATA.forEach(function (t) { TRACERS_MAP[t.id] = t; });
  const CHARMS_MAP = {};
  CHARMS_DATA.forEach(function (c) { CHARMS_MAP[c.id] = c; });

  const RARITY_COLORS = {
    COMMON: '#64748b',
    UNCOMMON: '#16a34a',
    RARE: '#0284c7',
    EPIC: '#9333ea',
    LEGENDARY: '#d97706',
    MYTHIC: '#dc2626'
  };

  function normalizeCharmId(cId) {
    if (!cId) return null;
    const key = String(cId).toUpperCase().trim();
    const mapped = CHARM_ALIAS[key] || key;
    return CHARMS_MAP[mapped] ? mapped : null;
  }

  function findWeapon(id) {
    const key = String(id || '').toLowerCase().trim();
    return WEAPONS_MAP[key] || WEAPONS_DATA[0];
  }

  function preloadWeaponFPS(weaponId) {
    const w = findWeapon(weaponId);
    const key = w && w.fpsKey ? w.fpsKey : 'rifle_fps';
    preloadAsset(key, false, true);
  }

  function findFinish(id) {
    const key = String(id || 'FACTORY').toUpperCase().trim();
    return FINISHES_MAP[key] || FINISHES_DATA[0];
  }

  function findTracer(id) {
    const key = String(id || 'NONE').toUpperCase().trim();
    return TRACERS_MAP[key] || TRACERS_DATA[0];
  }

  function findCharm(id) {
    const norm = normalizeCharmId(id);
    return norm ? CHARMS_MAP[norm] : null;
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
    const m = w.fpsMuzzle || { x: 0.12, y: 0.12, supShiftX: -0.02, supShiftY: -0.04 };
    return {
      x: isSuppressed ? Math.max(0.02, m.x + (m.supShiftX || 0)) : m.x,
      y: isSuppressed ? Math.max(0.02, m.y + (m.supShiftY || 0)) : m.y
    };
  }

  function getFPSMuzzleScreenPct(weaponId, isSuppressed) {
    const w = findWeapon(weaponId);
    const p = w.fpsMuzzleScreenPct || { xPct: 58.0, yPct: 51.0, supShiftX: -1.4, supShiftY: -1.2 };
    return {
      xPct: isSuppressed ? Math.max(10, p.xPct + (p.supShiftX || 0)) : p.xPct,
      yPct: isSuppressed ? Math.max(10, p.yPct + (p.supShiftY || 0)) : p.yPct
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

    const cats = Object.keys(PARTS_MAP);
    for (let i = 0; i < cats.length; i++) {
      const cat = cats[i];
      const partId = att[cat];
      if (!partId) continue;
      const p = PARTS_MAP[cat][partId];
      if (!p) continue;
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
    }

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
    const id = String(finishId || 'FACTORY').toUpperCase();
    const baseDefs =
      '<linearGradient id="' + uid + '_dark" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#64748b"/><stop offset="22%" stop-color="#334155"/><stop offset="68%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090e1a"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_steel" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#e2e8f0"/><stop offset="30%" stop-color="#64748b"/><stop offset="72%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '_gold" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#fef08a"/><stop offset="38%" stop-color="#d4a03e"/><stop offset="82%" stop-color="#926318"/><stop offset="100%" stop-color="#5c3a09"/>' +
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
    let accentCol = '#94a3b8';
    let strokeCol = '#94a3b8';
    let patternDef = '';

    if (id === 'CARBON_WEAVE') {
      patternDef =
        '<pattern id="' + uid + '_pat" width="10" height="10" patternUnits="userSpaceOnUse">' +
        '<rect width="10" height="10" fill="#111827"/>' +
        '<polygon points="0,0 5,0 5,5 0,5" fill="#1f2937"/>' +
        '<polygon points="5,5 10,5 10,10 5,10" fill="#1f2937"/>' +
        '<line x1="0" y1="0" x2="5" y2="5" stroke="#475569" stroke-width="0.9"/>' +
        '<line x1="5" y1="5" x2="10" y2="10" stroke="#475569" stroke-width="0.9"/>' +
        '<rect x="0" y="0" width="10" height="1" fill="#090d16" opacity="0.65"/>' +
        '</pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#e2e8f0';
      strokeCol = '#cbd5e1';
    } else if (id === 'GUNMETAL_GOLD') {
      patternDef =
        '<pattern id="' + uid + '_pat" width="28" height="20" patternUnits="userSpaceOnUse">' +
        '<rect width="28" height="20" fill="#2b3441"/>' +
        '<line x1="0" y1="4" x2="28" y2="4" stroke="#475569" stroke-width="0.8" opacity="0.7"/>' +
        '<line x1="0" y1="10" x2="28" y2="10" stroke="#1e293b" stroke-width="1" opacity="0.85"/>' +
        '<line x1="0" y1="16" x2="28" y2="16" stroke="#64748b" stroke-width="0.6" opacity="0.55"/>' +
        '<rect x="0" y="0" width="28" height="2" fill="#d4a03e" opacity="0.75"/>' +
        '</pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#e0b04e';
      strokeCol = '#d4a03e';
    } else if (id === 'TACTICAL_SPLINTER') {
      patternDef =
        '<pattern id="' + uid + '_pat" width="36" height="24" patternUnits="userSpaceOnUse">' +
        '<rect width="36" height="24" fill="#1e293b"/>' +
        '<polygon points="0,0 16,0 9,14 0,10" fill="#cbd5e1"/>' +
        '<polygon points="14,24 36,6 36,24" fill="#38bdf8" opacity="0.72"/>' +
        '<polygon points="8,24 22,8 28,24" fill="#475569"/>' +
        '<polygon points="22,0 36,0 30,10" fill="#0f172a"/>' +
        '</pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#38bdf8';
      strokeCol = '#94a3b8';
    } else if (id === 'OBSIDIAN_EMBER') {
      patternDef =
        '<pattern id="' + uid + '_pat" width="30" height="24" patternUnits="userSpaceOnUse">' +
        '<rect width="30" height="24" fill="#121318"/>' +
        '<polygon points="0,24 12,10 18,24" fill="#1f1b24"/>' +
        '<polyline points="0,6 9,13 18,4 30,12" fill="none" stroke="#ef4444" stroke-width="1.6"/>' +
        '<polyline points="4,22 14,14 25,21" fill="none" stroke="#f97316" stroke-width="1.1"/>' +
        '</pattern>';
      bodyFill = 'url(#' + uid + '_pat)';
      accentCol = '#f97316';
      strokeCol = '#ef4444';
    }

    return { defs: '<defs>' + baseDefs + patternDef + '</defs>', bodyFill: bodyFill, accentCol: accentCol, strokeCol: strokeCol };
  }

  function getCharmSVG(charmId, opts) {
    const id = normalizeCharmId(charmId);
    if (!id) return '';
    const o = opts || {};
    const uid = 'lwch' + (++svgSeq);
    const w = o.size || 64;
    const h = o.height || w;
    const withChain = o.withChain !== false;
    const chain = withChain
      ? '<circle cx="32" cy="7" r="3" fill="none" stroke="#cbd5e1" stroke-width="2"/><line x1="32" y1="10" x2="32" y2="18" stroke="#e2e8f0" stroke-width="2.2"/><circle cx="32" cy="14" r="1.4" fill="#94a3b8"/>'
      : '';

    let defs = '';
    let art = '';

    if (id === 'DOG_TAG') {
      defs = '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/></linearGradient>';
      art =
        '<rect x="19" y="18" width="26" height="39" rx="10" fill="url(#' + uid + '_m)" stroke="#0f172a" stroke-width="1.6"/>' +
        '<rect x="21.5" y="20.5" width="21" height="34" rx="8" fill="none" stroke="#e2e8f0" stroke-width="0.9" opacity="0.65"/>' +
        '<circle cx="32" cy="24" r="2.6" fill="#0f172a" stroke="#cbd5e1" stroke-width="0.9"/>' +
        '<line x1="25" y1="34" x2="39" y2="34" stroke="#1e293b" stroke-width="2"/>' +
        '<line x1="25" y1="40" x2="37" y2="40" stroke="#334155" stroke-width="1.6"/>' +
        '<line x1="25" y1="46" x2="34" y2="46" stroke="#334155" stroke-width="1.4"/>' +
        '<polygon points="22,22 29,22 22,38" fill="#fff" opacity="0.22"/>';
    } else if (id === 'HEX_NUT') {
      defs = '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="42%" stop-color="#64748b"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>';
      art =
        '<polygon points="32,17 49,26 49,46 32,55 15,46 15,26" fill="url(#' + uid + '_m)" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<polygon points="32,21 45,28 45,44 32,51 19,44 19,28" fill="none" stroke="#cbd5e1" stroke-width="1.1" opacity="0.7"/>' +
        '<circle cx="32" cy="36" r="9.5" fill="#0b1324" stroke="#94a3b8" stroke-width="1.8"/>' +
        '<circle cx="32" cy="36" r="7" fill="none" stroke="#475569" stroke-width="1.2" stroke-dasharray="2.5 2"/>' +
        '<polygon points="18,27 32,19 32,24 21,30" fill="#fff" opacity="0.28"/>';
    } else if (id === 'DICE') {
      defs =
        '<linearGradient id="' + uid + '_top" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient>' +
        '<linearGradient id="' + uid + '_lft" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient>' +
        '<linearGradient id="' + uid + '_rgt" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#64748b"/></linearGradient>';
      art =
        '<polygon points="32,18 50,27 32,36 14,27" fill="url(#' + uid + '_top)" stroke="#334155" stroke-width="1.3" stroke-linejoin="round"/>' +
        '<polygon points="14,27 32,36 32,56 14,46" fill="url(#' + uid + '_lft)" stroke="#334155" stroke-width="1.3" stroke-linejoin="round"/>' +
        '<polygon points="32,36 50,27 50,46 32,56" fill="url(#' + uid + '_rgt)" stroke="#334155" stroke-width="1.3" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="27" r="2.3" fill="#dc2626"/>' +
        '<circle cx="19.5" cy="35" r="2" fill="#0f172a"/><circle cx="26.5" cy="46.5" r="2" fill="#0f172a"/>' +
        '<circle cx="38" cy="39" r="1.9" fill="#0f172a"/><circle cx="41" cy="41.5" r="1.9" fill="#0f172a"/><circle cx="44" cy="44" r="1.9" fill="#0f172a"/>';
    } else if (id === 'SHELL') {
      defs =
        '<linearGradient id="' + uid + '_br" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#78350f"/><stop offset="30%" stop-color="#fbbf24"/><stop offset="65%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#92400e"/></linearGradient>' +
        '<linearGradient id="' + uid + '_tip" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#9a3412"/><stop offset="40%" stop-color="#fb923c"/><stop offset="100%" stop-color="#7c2d12"/></linearGradient>';
      art =
        '<path d="M25,31 C25,22 29,16 32,14 C35,16 39,22 39,31 Z" fill="url(#' + uid + '_tip)" stroke="#431407" stroke-width="1.2"/>' +
        '<rect x="24" y="30" width="16" height="22" rx="1.5" fill="url(#' + uid + '_br)" stroke="#451a03" stroke-width="1.2"/>' +
        '<rect x="22" y="51" width="20" height="5" rx="1.5" fill="url(#' + uid + '_br)" stroke="#451a03" stroke-width="1.2"/>' +
        '<line x1="25" y1="35" x2="39" y2="35" stroke="#78350f" stroke-width="1" opacity="0.65"/>' +
        '<line x1="29" y1="18" x2="29" y2="50" stroke="#fff" stroke-width="1.6" opacity="0.45"/>';
    } else if (id === 'STAR') {
      defs = '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="42%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient>';
      art =
        '<polygon points="32,16 37.3,27.8 50,29.3 40.5,38 43,51 32,44.4 21,51 23.5,38 14,29.3 26.7,27.8" fill="url(#' + uid + '_m)" stroke="#e0f2fe" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<polygon points="32,16 37.3,27.8 32,36" fill="#fff" opacity="0.42"/>' +
        '<polygon points="32,36 40.5,38 43,51" fill="#0c4a6e" opacity="0.35"/>' +
        '<circle cx="32" cy="34" r="3" fill="#ffffff" opacity="0.7"/>';
    } else if (id === 'VOLT_BOLT') {
      defs = '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#22d3ee"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>';
      art =
        '<polygon points="36,15 19,38 30,38 25,57 46,32 34,32" fill="url(#' + uid + '_m)" stroke="#e0f2fe" stroke-width="1.5" stroke-linejoin="round" style="filter:drop-shadow(0 0 6px rgba(34,211,238,0.85));"/>' +
        '<polygon points="34,19 23,36 31,36" fill="#ffffff" opacity="0.5"/>';
    } else if (id === 'DRONE_PROP') {
      defs = '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#99f6e4"/><stop offset="50%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#134e4a"/></linearGradient>';
      art =
        '<g transform="translate(32,38)">' +
        '<ellipse cx="0" cy="-12" rx="4.5" ry="11" fill="url(#' + uid + '_m)" stroke="#0f172a" stroke-width="1"/>' +
        '<ellipse cx="10.4" cy="6" rx="4.5" ry="11" transform="rotate(120 10.4 6)" fill="url(#' + uid + '_m)" stroke="#0f172a" stroke-width="1"/>' +
        '<ellipse cx="-10.4" cy="6" rx="4.5" ry="11" transform="rotate(240 -10.4 6)" fill="url(#' + uid + '_m)" stroke="#0f172a" stroke-width="1"/>' +
        '<circle cx="0" cy="0" r="6" fill="#1e293b" stroke="#5eead4" stroke-width="1.6"/>' +
        '<circle cx="0" cy="0" r="2.2" fill="#e2e8f0"/>' +
        '</g>';
    } else if (id === 'CROWN') {
      defs = '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="48%" stop-color="#eab308"/><stop offset="100%" stop-color="#854d0e"/></linearGradient>';
      art =
        '<polygon points="15,49 12,26 24,35 32,20 40,35 52,26 49,49" fill="url(#' + uid + '_m)" stroke="#451a03" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<rect x="15" y="45" width="34" height="6" rx="2" fill="url(#' + uid + '_m)" stroke="#451a03" stroke-width="1.2"/>' +
        '<circle cx="32" cy="20" r="2.5" fill="#fef08a" stroke="#78350f" stroke-width="1"/>' +
        '<circle cx="12" cy="26" r="2.1" fill="#fef08a"/>' +
        '<circle cx="52" cy="26" r="2.1" fill="#fef08a"/>' +
        '<circle cx="32" cy="41" r="2.8" fill="#06b6d4" stroke="#fff" stroke-width="0.9"/>' +
        '<circle cx="22" cy="42" r="2" fill="#ef4444"/><circle cx="42" cy="42" r="2" fill="#10b981"/>';
    }

    return (
      '<svg viewBox="0 0 64 64" width="' + w + '" height="' + h + '" style="display:block;overflow:visible;filter:drop-shadow(0 6px 10px rgba(0,0,0,0.6));">' +
      '<defs>' + defs + '</defs>' + chain + art + '</svg>'
    );
  }

  function getCharmMiniSVG(charmId) {
    const id = normalizeCharmId(charmId);
    if (!id) return '';
    return '<g transform="translate(-14,0) scale(0.44)">' + getCharmSVG(id, { size: 64, height: 64, withChain: true }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</g>';
  }

  function getTracerPreviewSVG(tracerId, opts) {
    const o = opts || {};
    const tr = findTracer(tracerId);
    const uid = 'lwtr' + (++svgSeq);
    const col1 = tr.color || '#38bdf8';
    const col2 = tr.colorAlt || col1;
    const h = o.height || 38;
    const isPrism = tr.id === 'PRISM_PULSE';

    return (
      '<svg viewBox="0 0 220 44" preserveAspectRatio="xMidYMid meet" style="width:100%;height:' + h + 'px;display:block;overflow:visible;">' +
      '<defs>' +
      '<linearGradient id="' + uid + '_g" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="' + col1 + '" stop-opacity="0.25"/>' +
      '<stop offset="50%" stop-color="' + col2 + '" stop-opacity="1"/>' +
      '<stop offset="100%" stop-color="#ffffff" stop-opacity="1"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<circle cx="16" cy="22" r="7" fill="' + col1 + '" opacity="0.35" style="animation:lwPulseRing 0.55s ease-in-out infinite;"/>' +
      '<circle cx="16" cy="22" r="3.5" fill="#ffffff"/>' +
      '<line x1="20" y1="22" x2="212" y2="22" stroke="' + col1 + '" stroke-width="' + (isPrism ? '9' : '7') + '" stroke-dasharray="34 26" stroke-linecap="round" opacity="0.38" style="filter:drop-shadow(0 0 10px ' + tr.glow + ');animation:lwBoltShoot 0.52s linear infinite;"/>' +
      '<line x1="20" y1="22" x2="212" y2="22" stroke="url(#' + uid + '_g)" stroke-width="4.2" stroke-dasharray="28 32" stroke-linecap="round" style="animation:lwBoltShoot 0.52s linear infinite;"/>' +
      '<line x1="20" y1="22" x2="212" y2="22" stroke="#ffffff" stroke-width="1.8" stroke-dasharray="18 42" stroke-linecap="round" style="animation:lwBoltShoot 0.52s linear infinite;"/>' +
      (isPrism
        ? '<line x1="20" y1="22" x2="212" y2="22" stroke="#f472b6" stroke-width="2.6" stroke-dasharray="14 46" stroke-linecap="round" opacity="0.9" style="animation:lwBoltShootSlow 0.72s linear infinite;"/>'
        : '') +
      '</svg>'
    );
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
        '<line x1="8" y1="3" x2="46" y2="3" stroke="#475569" stroke-width="1.5"/></g>';
    } else if (muz === 'comp') {
      svg += '<g transform="translate(' + m.muzzleX + ',' + (m.muzzleY - 6) + ')">' +
        '<rect x="0" y="0" width="24" height="12" rx="1" fill="url(#' + uid + '_steel)" stroke="#94a3b8" stroke-width="1"/>' +
        '<rect x="6" y="2" width="4" height="8" fill="#020617"/><rect x="14" y="2" width="4" height="8" fill="#020617"/></g>';
    } else if (muz === 'flash_hider') {
      svg += '<g transform="translate(' + m.muzzleX + ',' + (m.muzzleY - 5) + ')">' +
        '<rect x="0" y="0" width="18" height="10" rx="1" fill="#1e293b" stroke="#64748b" stroke-width="1"/>' +
        '<line x1="4" y1="2" x2="14" y2="2" stroke="#020617" stroke-width="1.8"/><line x1="4" y1="8" x2="14" y2="8" stroke="#020617" stroke-width="1.8"/></g>';
    }

    const grp = p.GRIP || 'std_grip';
    if (grp === 'foregrip') {
      svg += '<g transform="translate(' + (m.gripX - 6) + ',' + m.gripY + ')">' +
        '<rect x="0" y="0" width="12" height="5" fill="#0f172a"/>' +
        '<rect x="1" y="5" width="10" height="28" rx="2" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.2"/>' +
        '<line x1="2" y1="12" x2="10" y2="12" stroke="#3f3f46" stroke-width="1.2"/><line x1="2" y1="20" x2="10" y2="20" stroke="#3f3f46" stroke-width="1.2"/></g>';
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
      '<line x1="' + startX + '" y1="' + startY + '" x2="' + endX + '" y2="' + startY + '" stroke="' + tracerObj.color + '" stroke-width="6" stroke-dasharray="26 22" stroke-linecap="round" opacity="0.7" style="filter:drop-shadow(0 0 12px ' + tracerObj.glow + ');animation:lwBoltShoot 0.45s linear infinite;"/>' +
      '<line x1="' + startX + '" y1="' + startY + '" x2="' + endX + '" y2="' + startY + '" stroke="#ffffff" stroke-width="2" stroke-dasharray="16 32" stroke-linecap="round" style="animation:lwBoltShoot 0.45s linear infinite;"/>' +
      '</g>'
    );
  }

  function buildWeaponBodySVG(uid, w, finishId, hasExt) {
    const skin = buildSkinDefs(uid, finishId);
    const bf = skin.bodyFill;
    const sc = finishId === 'FACTORY' ? '#94a3b8' : skin.strokeCol;
    const ac = finishId === 'FACTORY' ? (w.id === 'spark9' ? '#d4a03e' : '#94a3b8') : skin.accentCol;
    let body = '';

    if (w.id === 'spark9') {
      const spark9Vec =
        '<polygon points="108,88 152,88 138,162 94,162" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<polygon points="114,96 144,96 132,150 104,150" fill="#18181b" stroke="#334155" stroke-width="1"/>' +
        '<g stroke="#27272a" stroke-width="1.4"><line x1="112" y1="106" x2="140" y2="106"/><line x1="110" y1="116" x2="138" y2="116"/><line x1="108" y1="126" x2="136" y2="126"/><line x1="106" y1="136" x2="134" y2="136"/></g>' +
        '<polygon points="90,158 142,158 144,167 88,167" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>' +
        '<path d="M148,90 L188,90 L182,114 L144,114" fill="none" stroke="#334155" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M164,90 Q171,100 163,110" fill="none" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round"/>' +
        '<polygon points="108,77 278,77 272,91 108,91" fill="url(#' + uid + '_dark)" stroke="#475569" stroke-width="1.4"/>' +
        '<polygon points="108,54 276,54 282,66 280,79 106,79" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<g stroke="' + sc + '" stroke-width="1.2" opacity="0.5"><line x1="122" y1="57" x2="122" y2="76"/><line x1="128" y1="57" x2="128" y2="76"/><line x1="134" y1="57" x2="134" y2="76"/><line x1="242" y1="57" x2="242" y2="76"/><line x1="248" y1="57" x2="248" y2="76"/></g>' +
        '<rect x="172" y="54" width="44" height="11" rx="1.5" fill="' + (finishId === 'GUNMETAL_GOLD' ? 'url(#' + uid + '_gold)' : ac) + '" stroke="#1e293b" stroke-width="1"/>' +
        '<rect x="112" y="48" width="12" height="6" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="262" y="49" width="8" height="5" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<circle cx="266" cy="51.5" r="1.2" fill="#00e676"/>';
      body = (hasExt ? '<polygon points="104,158 138,158 143,179 109,179" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>' : '') + spark9Vec;
    } else if (w.id === 'magno8') {
      body =
        '<path d="M104,88 C118,86 144,92 140,116 C136,136 124,158 102,164 C84,168 78,158 84,142 C92,122 96,102 104,88 Z" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.8"/>' +
        '<path d="M134,94 L176,94 L170,118 L130,118" fill="none" stroke="#334155" stroke-width="4"/>' +
        '<path d="M154,96 Q160,104 152,113" fill="none" stroke="#e2e8f0" stroke-width="3"/>' +
        '<path d="M104,68 L92,55 L104,53 L114,66" fill="url(#' + uid + '_steel)" stroke="#1e293b" stroke-width="1.3"/>' +
        '<polygon points="108,60 198,60 198,94 114,94" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.5"/>' +
        '<rect x="132" y="60" width="46" height="34" rx="4" fill="' + (finishId === 'GUNMETAL_GOLD' ? 'url(#' + uid + '_gold)' : 'url(#' + uid + '_steel)') + '" stroke="#0f172a" stroke-width="1.6"/>' +
        '<rect x="138" y="66" width="34" height="6" rx="3" fill="#0f172a" opacity="0.62"/>' +
        '<rect x="138" y="79" width="34" height="6" rx="3" fill="#0f172a" opacity="0.62"/>' +
        '<polygon points="196,56 292,56 292,82 196,86" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.6"/>' +
        '<rect x="196" y="80" width="84" height="10" rx="2" fill="url(#' + uid + '_steel)" stroke="#334155" stroke-width="1.2"/>' +
        '<line x1="200" y1="53" x2="282" y2="53" stroke="' + ac + '" stroke-width="2" stroke-dasharray="6,4"/>' +
        '<rect x="280" y="49" width="8" height="7" fill="#0f172a"/>';
    } else if (w.id === 'breaker') {
      body =
        '<polygon points="18,92 104,70 108,94 24,126" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<rect x="14" y="92" width="10" height="35" rx="2" transform="rotate(-14 14 92)" fill="#09090b" stroke="#334155" stroke-width="1.2"/>' +
        '<polygon points="104,64 196,60 198,90 106,92" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.6"/>' +
        '<rect x="142" y="66" width="38" height="12" rx="1.5" fill="#0f172a" stroke="' + ac + '" stroke-width="1.1"/>' +
        '<rect x="196" y="60" width="122" height="12" rx="2" fill="url(#' + uid + '_steel)" stroke="#64748b" stroke-width="1.4"/>' +
        '<rect x="196" y="75" width="108" height="10" rx="2" fill="' + bf + '" stroke="#475569" stroke-width="1.2"/>' +
        '<rect x="210" y="74" width="66" height="20" rx="3" fill="url(#' + uid + '_grip)" stroke="' + sc + '" stroke-width="1.5"/>' +
        '<g stroke="#3f3f46" stroke-width="2"><line x1="220" y1="76" x2="220" y2="92"/><line x1="232" y1="76" x2="232" y2="92"/><line x1="244" y1="76" x2="244" y2="92"/><line x1="256" y1="76" x2="256" y2="92"/><line x1="268" y1="76" x2="268" y2="92"/></g>' +
        '<rect x="292" y="59" width="8" height="27" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<circle cx="312" cy="58" r="2.2" fill="' + ac + '"/>' +
        '<path d="M114,91 L142,91 L138,108 L112,108" fill="none" stroke="#334155" stroke-width="3.5"/>';
    } else if (w.id === 'swarm40') {
      body =
        '<path d="M36,62 L272,62 L286,74 L276,94 L224,94 L212,118 L184,118 L180,96 L140,96 L132,126 L98,126 L96,100 L42,114 Z" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<polygon points="62,76 96,76 92,98 58,102" fill="#040d1f" stroke="#475569" stroke-width="1.2"/>' +
        '<polygon points="148,76 176,76 174,90 146,90" fill="#040d1f" stroke="#475569" stroke-width="1.2"/>' +
        '<rect x="64" y="53" width="128" height="10" rx="2" fill="rgba(148,163,184,0.35)" stroke="' + sc + '" stroke-width="1.2"/>' +
        '<rect x="70" y="55" width="96" height="6" fill="' + ac + '" opacity="0.7"/>' +
        '<polygon points="184,48 228,48 232,62 180,62" fill="' + (finishId === 'GUNMETAL_GOLD' ? 'url(#' + uid + '_gold)' : 'url(#' + uid + '_steel)') + '" stroke="#64748b" stroke-width="1.4"/>' +
        '<rect x="276" y="65" width="16" height="8" rx="1" fill="url(#' + uid + '_steel)"/>' +
        '<rect x="200" y="88" width="18" height="28" rx="3" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.2"/>';
    } else if (w.id === 'voltex') {
      body =
        '<polygon points="28,60 92,60 92,72 52,96 28,96" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.5"/>' +
        '<rect x="20" y="58" width="9" height="40" rx="2" fill="#09090b"/>' +
        '<path d="M92,54 L268,54 L274,78 L252,78 L234,122 L202,122 L192,86 L156,86 L142,140 L114,140 L122,86 L92,86 Z" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<polygon points="196,104 226,104 218,162 188,162" fill="url(#' + uid + '_grip)" stroke="#64748b" stroke-width="1.5"/>' +
        '<rect x="114" y="45" width="132" height="9" rx="1.5" fill="#1e293b" stroke="' + ac + '" stroke-width="1.2"/>' +
        '<rect x="270" y="62" width="22" height="10" rx="1.5" fill="url(#' + uid + '_steel)"/>' +
        '<rect x="166" y="66" width="38" height="10" rx="1" fill="#0f172a" stroke="' + ac + '" stroke-width="1"/>';
    } else {
      const isSMG = w.classType === 'SMG';
      const magH = hasExt ? 62 : (isSMG ? 46 : 48);
      const barrelLen = isSMG ? 26 : 40;
      const recEnd = isSMG ? 258 : 272;

      body += '<polygon points="26,64 96,62 96,82 54,104 26,104" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.5"/>' +
        '<rect x="20" y="64" width="8" height="40" rx="2" fill="#09090b"/>';
      body += '<polygon points="104,88 130,88 118,144 92,144" fill="url(#' + uid + '_grip)" stroke="#475569" stroke-width="1.6"/>' +
        '<path d="M126,92 L158,92 L154,112 L122,112" fill="none" stroke="#334155" stroke-width="3.5"/>';

      if (isSMG) {
        body += '<path d="M162,88 L192,88 Q196,' + (88 + magH * 0.6) + ' 206,' + (88 + magH) + ' L174,' + (88 + magH) + ' Q166,' + (88 + magH * 0.6) + ' 162,88 Z" fill="url(#' + uid + '_grip)" stroke="#64748b" stroke-width="1.5"/>';
      } else {
        body += '<polygon points="158,88 188,88 196,' + (88 + magH) + ' 166,' + (88 + magH) + '" fill="url(#' + uid + '_grip)" stroke="#64748b" stroke-width="1.5"/>';
      }

      body += '<polygon points="94,56 ' + recEnd + ',56 ' + (recEnd + 4) + ',64 ' + recEnd + ',88 94,88" fill="' + bf + '" stroke="' + sc + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<line x1="100" y1="56" x2="' + (recEnd - 6) + '" y2="56" stroke="' + ac + '" stroke-width="3" stroke-dasharray="6,3"/>' +
        '<rect x="132" y="64" width="38" height="10" rx="1" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="140" y="66" width="18" height="6" fill="' + ac + '"/>' +
        '<g fill="#040d1f" stroke="#475569" stroke-width="0.9"><rect x="196" y="65" width="16" height="6" rx="2"/><rect x="218" y="65" width="16" height="6" rx="2"/></g>' +
        '<rect x="' + recEnd + '" y="64" width="' + barrelLen + '" height="9" rx="1.5" fill="url(#' + uid + '_steel)" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="' + (recEnd + 8) + '" y="56" width="8" height="14" fill="#1e293b"/>' +
        '<rect x="102" y="48" width="10" height="8" fill="#0f172a" stroke="#64748b" stroke-width="1"/>' +
        '<rect x="' + (recEnd - 18) + '" y="48" width="9" height="8" fill="#0f172a" stroke="#64748b" stroke-width="1"/>';
    }

    return { defs: skin.defs, body: body };
  }

  function getWeaponSkinPreviewSVG(weaponId, finishId) {
    const w = findWeapon(weaponId);
    const uid = 'lwsp' + (++svgSeq);
    const built = buildWeaponBodySVG(uid, w, finishId, false);
    const vb = (w.id === 'spark9' || w.id === 'magno8') ? '70 40 232 140'
      : (w.id === 'swarm40' ? '26 40 278 96'
      : (w.id === 'voltex' ? '12 38 292 132'
      : (w.id === 'breaker' ? '6 44 322 92' : '12 40 310 116')));
    return '<svg viewBox="' + vb + '" style="width:100%;height:100%;max-height:66px;display:block;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.55));">' + built.defs + built.body + '</svg>';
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
    const hasExt = parts.MAGAZINE === 'ext_mag';

    const built = buildWeaponBodySVG(uid, w, finishId, hasExt);
    let body = built.body;

    if (w.id === 'spark9' && !o.forceVector) {
      const ready = ASSET_STATUS.spark9_side === 'ready' && ASSET_CACHE.spark9_side;
      const err = ASSET_STATUS.spark9_side === 'error';
      const imgHref = ready ? ASSET_CACHE.spark9_side : REAL_ASSETS.spark9_side;
      const filterCSS = getFinishFilterCSS(finishId);
      if (!err) {
        body =
          (hasExt ? '<polygon points="104,158 138,158 143,179 109,179" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>' : '') +
          '<g data-lw-fallback="spark9_side" style="display:none;">' + built.body + '</g>' +
          '<g transform="translate(284,0) scale(-1,1)">' +
          '<image data-lw-asset="spark9_side" href="' + imgHref + '" xlink:href="' + imgHref + '" x="0" y="24" width="192" height="150" preserveAspectRatio="xMidYMid meet" style="opacity:' + (ready ? '1' : '0') + ';transition:opacity 0.15s;filter:' + (filterCSS !== 'none' ? filterCSS : 'drop-shadow(0 6px 12px rgba(0,0,0,0.45))') + ';" />' +
          '</g>';
      }
    }

    const attSVG = buildAttachmentsSVG(uid, w, parts);
    const charmSVG = charmId
      ? '<g transform="translate(' + w.mounts.charmX + ',' + w.mounts.charmY + ')">' + getCharmMiniSVG(charmId) + '</g>'
      : '';
    const muzzleEffX = w.mounts.muzzleX + (parts.MUZZLE === 'suppressor' ? 52 : 16);
    const tracerSVG = buildLiveTracerBeamSVG(muzzleEffX, w.mounts.muzzleY, showTracer);

    return (
      '<svg viewBox="0 0 435 182" class="lw-weapon-svg" style="width:100%;height:auto;display:block;overflow:visible;">' +
      built.defs + body + attSVG + charmSVG + tracerSVG + '</svg>'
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
    preloadWeaponFPS(w.id);
    const uid = 'lwfp' + (++svgSeq);
    const st = window.LW && window.LW.state;
    const parts = o.parts || (st && st.attachments && st.attachments[w.id]) || {};
    const finishId = o.finish || (st && st.equippedFinishes && st.equippedFinishes[w.id]) || 'FACTORY';
    const skin = buildSkinDefs(uid, finishId);
    const bf = skin.bodyFill;
    const ac = finishId === 'FACTORY' ? (w.id === 'spark9' ? '#d4a03e' : '#38bdf8') : skin.accentCol;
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
        '<polygon points="142,102 158,102 162,122 138,122" fill="' + (w.id === 'magno8' ? '#64748b' : 'url(#' + uid + '_gold)') + '" stroke="#1e293b" stroke-width="1.4"/>' +
        opticFPS +
        '<path d="M90,220 L84,158 C86,126 112,110 136,118 L144,162 L138,220 Z" fill="url(#' + uid + '_grip)" stroke="#3f3f46" stroke-width="2"/>' +
        '<path d="M126,220 L132,140 C138,118 168,116 184,132 L218,220 Z" fill="#18181b" stroke="#52525b" stroke-width="2.2"/>' +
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
        '<path d="M88,220 L146,142 C158,128 182,134 186,154 L152,220 Z" fill="url(#' + uid + '_grip)" stroke="#52525b" stroke-width="2"/>';

      return renderFPSWithAsset(assetKey, '<g transform="translate(10,18)">' + shotgunFallback + '</g>', '0 0 360 220', filterCSS, centerOpticOverlay, { x: 30, y: 8, w: 350, h: 237 }, 'xMaxYMax meet');
    }

    const rifleFallback =
      skin.defs +
      '<path d="M126,230 L172,158 C184,144 206,150 208,170 L178,230 Z" fill="#18181b" stroke="#52525b" stroke-width="2"/>' +
      '<polygon points="168,94 216,92 374,196 346,230 220,230" fill="' + bf + '" stroke="#94a3b8" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="184,96 208,95 316,188 266,188" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/>' +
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
    preloadWeaponFPS(w.id);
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
      muzzleScreenPct: getFPSMuzzleScreenPct(w.id, isSuppressed),
      align: getFPSAlign(w.id),
      isReady: status === 'ready',
      isError: bothFailed,
      fallbackHTML: getFirstPersonHTML(w.id, o)
    };
  }

  function getGadgetSVG(gadgetId) {
    const uid = 'lwgd' + (++svgSeq);
    if (gadgetId === 'flashbang') {
      return (
        '<svg viewBox="0 0 120 144" style="width:100%;height:auto;max-height:110px;filter:drop-shadow(0 12px 16px rgba(0,0,0,0.7));">' +
        '<defs>' +
        '<linearGradient id="' + uid + '_b" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#334155"/><stop offset="28%" stop-color="#cbd5e1"/><stop offset="56%" stop-color="#f8fafc"/><stop offset="82%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>' +
        '<linearGradient id="' + uid + '_c" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1e293b"/><stop offset="45%" stop-color="#64748b"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>' +
        '</defs>' +
        '<circle cx="34" cy="24" r="10" fill="none" stroke="#e2e8f0" stroke-width="3.2"/>' +
        '<line x1="44" y1="24" x2="54" y2="24" stroke="#cbd5e1" stroke-width="3"/>' +
        '<rect x="46" y="12" width="28" height="20" rx="3" fill="url(#' + uid + '_c)" stroke="#0f172a" stroke-width="1.5"/>' +
        '<path d="M74,14 L92,16 C95,16 96,19 96,24 L94,88 C94,91 89,91 89,88 L87,25 L74,23 Z" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>' +
        '<rect x="38" y="32" width="44" height="12" rx="3" fill="url(#' + uid + '_c)" stroke="#0f172a" stroke-width="1.5"/>' +
        '<rect x="40" y="42" width="40" height="74" rx="5" fill="url(#' + uid + '_b)" stroke="#1e293b" stroke-width="1.8"/>' +
        '<rect x="40" y="56" width="40" height="12" fill="#facc15" opacity="0.95"/>' +
        '<g fill="#0f172a"><circle cx="48" cy="49" r="2.2"/><circle cx="60" cy="49" r="2.2"/><circle cx="72" cy="49" r="2.2"/><circle cx="48" cy="108" r="2.2"/><circle cx="60" cy="108" r="2.2"/><circle cx="72" cy="108" r="2.2"/></g>' +
        '<rect x="37" y="114" width="46" height="11" rx="3" fill="url(#' + uid + '_c)" stroke="#0f172a" stroke-width="1.5"/>' +
        '<rect x="40" y="72" width="40" height="4" fill="#334155" opacity="0.6"/>' +
        '<text x="60" y="92" text-anchor="middle" fill="#0f172a" font-size="8.5" font-weight="900" letter-spacing="0.5">M84 STUN</text>' +
        '<rect x="46" y="44" width="5" height="68" fill="#ffffff" opacity="0.32"/>' +
        '</svg>'
      );
    }
    if (gadgetId === 'smoke') {
      return (
        '<svg viewBox="0 0 120 144" style="width:100%;height:auto;max-height:110px;filter:drop-shadow(0 12px 16px rgba(0,0,0,0.7));">' +
        '<defs>' +
        '<linearGradient id="' + uid + '_b" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1e293b"/><stop offset="28%" stop-color="#64748b"/><stop offset="56%" stop-color="#cbd5e1"/><stop offset="85%" stop-color="#475569"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>' +
        '<radialGradient id="' + uid + '_sm" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.55"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/></radialGradient>' +
        '</defs>' +
        '<ellipse cx="52" cy="18" rx="22" ry="12" fill="url(#' + uid + '_sm)"/>' +
        '<ellipse cx="72" cy="12" rx="16" ry="9" fill="url(#' + uid + '_sm)"/>' +
        '<circle cx="32" cy="28" r="10" fill="none" stroke="#e2e8f0" stroke-width="3.2"/>' +
        '<line x1="42" y1="28" x2="52" y2="28" stroke="#cbd5e1" stroke-width="3"/>' +
        '<rect x="45" y="16" width="30" height="20" rx="3" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>' +
        '<path d="M75,18 L92,20 L95,86 L88,86 L86,28 L75,26 Z" fill="#64748b" stroke="#0f172a" stroke-width="1.4"/>' +
        '<rect x="35" y="36" width="50" height="86" rx="7" fill="url(#' + uid + '_b)" stroke="#0f172a" stroke-width="1.8"/>' +
        '<rect x="35" y="54" width="50" height="16" fill="#0284c7" stroke="#0c4a6e" stroke-width="0.8"/>' +
        '<rect x="35" y="96" width="50" height="7" fill="#38bdf8" opacity="0.8"/>' +
        '<rect x="33" y="36" width="54" height="8" rx="2" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>' +
        '<rect x="33" y="116" width="54" height="9" rx="2" fill="#1e293b" stroke="#0f172a" stroke-width="1.2"/>' +
        '<text x="60" y="88" text-anchor="middle" fill="#0f172a" font-size="8.5" font-weight="900">SMOKE</text>' +
        '<rect x="44" y="46" width="6" height="68" fill="#ffffff" opacity="0.26"/>' +
        '</svg>'
      );
    }
    return (
      '<svg viewBox="0 0 120 144" style="width:100%;height:auto;max-height:110px;filter:drop-shadow(0 12px 16px rgba(0,0,0,0.72));">' +
      '<defs>' +
      '<radialGradient id="' + uid + '_g" cx="38%" cy="35%" r="65%"><stop offset="0%" stop-color="#84cc16"/><stop offset="45%" stop-color="#3f6212"/><stop offset="100%" stop-color="#142306"/></radialGradient>' +
      '<linearGradient id="' + uid + '_m" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#334155"/><stop offset="45%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>' +
      '</defs>' +
      '<circle cx="31" cy="24" r="10.5" fill="none" stroke="#e2e8f0" stroke-width="3.2"/>' +
      '<line x1="41" y1="24" x2="52" y2="24" stroke="#cbd5e1" stroke-width="3"/>' +
      '<rect x="46" y="14" width="28" height="22" rx="3" fill="url(#' + uid + '_m)" stroke="#0f172a" stroke-width="1.5"/>' +
      '<rect x="42" y="32" width="36" height="10" rx="2" fill="#475569" stroke="#0f172a" stroke-width="1.4"/>' +
      '<path d="M74,16 L90,22 C99,40 100,66 93,92 L85,90 C90,66 89,44 82,29 L74,26 Z" fill="#65a30d" stroke="#1a2e05" stroke-width="1.5"/>' +
      '<ellipse cx="60" cy="82" rx="32" ry="42" fill="url(#' + uid + '_g)" stroke="#142306" stroke-width="2"/>' +
      '<g stroke="#1a2e05" stroke-width="2.2" opacity="0.88">' +
      '<path d="M31,66 Q60,72 89,66" fill="none"/>' +
      '<path d="M28,84 Q60,91 92,84" fill="none"/>' +
      '<path d="M33,102 Q60,108 87,102" fill="none"/>' +
      '<path d="M46,44 Q39,82 47,120" fill="none"/>' +
      '<path d="M60,41 Q60,82 60,124" fill="none"/>' +
      '<path d="M74,44 Q81,82 73,120" fill="none"/>' +
      '</g>' +
      '<path d="M30,74 Q60,80 90,74" fill="none" stroke="#facc15" stroke-width="3" opacity="0.85"/>' +
      '<ellipse cx="48" cy="64" rx="7" ry="14" transform="rotate(-14 48 64)" fill="#ffffff" opacity="0.22"/>' +
      '</svg>'
    );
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
      '@keyframes lwBeamPulse { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -48px; } }',
      '@keyframes lwBoltShoot { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -60px; } }',
      '@keyframes lwBoltShootSlow { 0% { stroke-dashoffset: -30px; } 100% { stroke-dashoffset: -90px; } }',
      '@keyframes lwPulseRing { 0%, 100% { transform-origin: center; opacity: 0.55; } 50% { transform-origin: center; opacity: 1; } }'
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
    normalizeCharmId: normalizeCharmId,
    findWeapon: findWeapon,
    findFinish: findFinish,
    findTracer: findTracer,
    findCharm: findCharm,
    preloadWeaponFPS: preloadWeaponFPS,
    getFinishFilterCSS: getFinishFilterCSS,
    getFPSAssetKey: getFPSAssetKey,
    getFPSMuzzleNorm: getFPSMuzzleNorm,
    getFPSMuzzleScreenPct: getFPSMuzzleScreenPct,
    getFPSAlign: getFPSAlign,
    getAssetURL: getAssetURL,
    getAssetStatus: getAssetStatus,
    getFPSHandData: getFPSHandData,
    getWeaponStats: getWeaponStats,
    getWeaponSkinPreviewSVG: getWeaponSkinPreviewSVG,
    getTracerPreviewSVG: getTracerPreviewSVG,
    getWeaponSVG: getWeaponSVG,
    getFirstPersonHTML: getFirstPersonHTML,
    getGadgetSVG: getGadgetSVG,
    getPartIconSVG: getPartIconSVG,
    getCharmSVG: getCharmSVG,
    getCharmMiniSVG: getCharmMiniSVG
  };

  // Run preloads STRICTLY AFTER WEAPONS_DATA, WEAPONS_MAP & window.LW.weapons are fully initialized!
  preloadAsset('spark9_side', true, false);
  preloadAsset('rifle_fps', false, true);
  const initialEquipped = (window.LW && window.LW.getEquippedWeapon && window.LW.getEquippedWeapon()) ||
    (window.LW && window.LW.state && window.LW.state.equippedWeapon) || 'spark9';
  preloadWeaponFPS(initialEquipped);

  const lazyKeys = ['spark9_fps', 'magno8_fps', 'blitz5_fps', 'kronos_fps', 'voltex_fps', 'breaker_fps', 'swarm40_fps'];
  lazyKeys.forEach(function (k, idx) {
    setTimeout(function () {
      scheduleIdle(function () { preloadAsset(k, false, true); });
    }, 350 + idx * 240);
  });
})();