/* sfx_pack.js - Laser Arena AR v3.5 (Bulletproof Shared AudioContext, Silent-Buffer Unlock, Stuck-Clock Auto-Recovery, Node Cleanup & Voice Cap) */
(function () {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let resumeInFlight = false;
  let resumeTimer = null;
  let unlockedOnce = false;
  let activeVoices = 0;
  let lastClockVal = -1;
  let lastClockWall = 0;
  let stuckStrikes = 0;
  const MAX_VOICES = 14;

  function getPrefs() {
    let sound = true;
    let haptics = true;

    if (window.LW && window.LW.state) {
      sound = window.LW.state.sound !== false;
      haptics = window.LW.state.haptics !== false;
    } else {
      try {
        const s = JSON.parse(localStorage.getItem('lw_pro_settings_v1') || '{}');
        if (typeof s.sound === 'boolean') sound = s.sound;
        if (typeof s.haptics === 'boolean') haptics = s.haptics;
      } catch (e) {}
    }
    return { sound: sound, haptics: haptics };
  }

  function unlockSilentBuffer(c) {
    if (!c || c.state !== 'running') return;
    try {
      const buf = c.createBuffer(1, 1, c.sampleRate);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.onended = function () {
        try { src.disconnect(); } catch (e) {}
      };
      src.start(0);
      unlockedOnce = true;
    } catch (e) {}
  }

  function isContextStuck() {
    if (!ctx || document.hidden) return false;
    if (ctx.state === 'closed') return true;
    if (ctx.state !== 'running') return false;

    const now = Date.now();
    const cur = ctx.currentTime;
    if (lastClockVal < 0) {
      lastClockVal = cur;
      lastClockWall = now;
      return false;
    }
    if (cur > lastClockVal) {
      lastClockVal = cur;
      lastClockWall = now;
      stuckStrikes = 0;
      return false;
    }
    if (now - lastClockWall > 1400) {
      stuckStrikes++;
      lastClockWall = now;
      if (stuckStrikes >= 2) return true;
    }
    return false;
  }

  function rebuildContext() {
    clearTimeout(resumeTimer);
    resumeTimer = null;
    resumeInFlight = false;
    unlockedOnce = false;
    activeVoices = 0;
    lastClockVal = -1;
    lastClockWall = 0;
    stuckStrikes = 0;

    if (ctx) {
      try { ctx.onstatechange = null; } catch (e) {}
      try { if (ctx.state !== 'closed' && typeof ctx.close === 'function') ctx.close().catch(function () {}); } catch (e) {}
    }
    ctx = null;
    masterGain = null;
    noiseBuffer = null;

    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, ctx.currentTime);
      comp.knee.setValueAtTime(24, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.003, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.95, ctx.currentTime);

      masterGain.connect(comp);
      comp.connect(ctx.destination);

      const len = Math.floor(ctx.sampleRate * 1.0);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      ctx.onstatechange = function () {
        if (!ctx) return;
        if (ctx.state === 'running') {
          lastClockVal = ctx.currentTime;
          lastClockWall = Date.now();
          stuckStrikes = 0;
        }
      };

      return ctx;
    } catch (e) {
      ctx = null;
      return null;
    }
  }

  function ensureContext(fromGesture) {
    try {
      if (!ctx || ctx.state === 'closed' || isContextStuck()) {
        rebuildContext();
      }
      if (!ctx) return null;

      if (ctx.state === 'running') {
        if (fromGesture && !unlockedOnce) unlockSilentBuffer(ctx);
        return ctx;
      }

      if (!resumeInFlight && typeof ctx.resume === 'function') {
        resumeInFlight = true;
        const targetCtx = ctx;
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(function () {
          resumeInFlight = false;
        }, 1200);

        targetCtx.resume().then(function () {
          clearTimeout(resumeTimer);
          resumeInFlight = false;
          if (targetCtx === ctx && targetCtx.state === 'running') {
            lastClockVal = targetCtx.currentTime;
            lastClockWall = Date.now();
            stuckStrikes = 0;
            if (fromGesture) unlockSilentBuffer(targetCtx);
          }
        }).catch(function () {
          clearTimeout(resumeTimer);
          resumeInFlight = false;
        });
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function runAudio(fn) {
    if (!getPrefs().sound) return;
    if (activeVoices >= MAX_VOICES) return;
    const c = ensureContext(false);
    if (!c) return;
    if (c.state === 'running') {
      fn(c);
    } else if (!resumeInFlight && typeof c.resume === 'function') {
      resumeInFlight = true;
      c.resume().then(function () {
        resumeInFlight = false;
        if (c === ctx && c.state === 'running' && getPrefs().sound && activeVoices < MAX_VOICES) {
          fn(c);
        }
      }).catch(function () {
        resumeInFlight = false;
      });
    }
  }

  function onGestureUnlock() {
    ensureContext(true);
  }

  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (evt) {
    document.addEventListener(evt, onGestureUnlock, { capture: true, passive: true });
  });

  function onWake() {
    if (document.hidden) return;
    if (!ctx || ctx.state !== 'running' || isContextStuck()) {
      ensureContext(false);
    }
  }
  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('pageshow', onWake);
  window.addEventListener('focus', onWake);
  document.addEventListener('fullscreenchange', onWake);

  function vibrate(pattern) {
    if (!getPrefs().haptics) return;
    if (navigator && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  function playTone(type, fStart, fEnd, dur, vol, delaySec) {
    runAudio(function (c) {
      try {
        const dest = masterGain || c.destination;
        const d = Math.max(0.02, dur || 0.05);
        const dl = Math.max(0, delaySec || 0);
        const t0 = c.currentTime + dl;

        const osc = c.createOscillator();
        const g = c.createGain();

        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(Math.max(30, fStart), t0);
        if (fEnd && fEnd !== fStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t0 + d);
        }

        g.gain.setValueAtTime(Math.max(0.01, vol || 0.25), t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + d);

        osc.connect(g);
        g.connect(dest);

        activeVoices++;
        let cleaned = false;
        function cleanupNode() {
          if (cleaned) return;
          cleaned = true;
          activeVoices = Math.max(0, activeVoices - 1);
          try { osc.disconnect(); } catch (e) {}
          try { g.disconnect(); } catch (e) {}
        }
        osc.onended = cleanupNode;
        setTimeout(cleanupNode, Math.ceil((d + dl + 0.14) * 1000));

        osc.start(t0);
        osc.stop(t0 + d + 0.02);
      } catch (e) {}
    });
  }

  function playNoise(dur, filterType, freqStart, freqEnd, qVal, vol, delaySec) {
    runAudio(function (c) {
      try {
        if (!noiseBuffer) return;
        const dest = masterGain || c.destination;
        const d = Math.max(0.02, dur || 0.08);
        const dl = Math.max(0, delaySec || 0);
        const t0 = c.currentTime + dl;

        const src = c.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = c.createBiquadFilter();
        filter.type = filterType || 'bandpass';
        filter.frequency.setValueAtTime(Math.max(60, freqStart || 1000), t0);
        if (freqEnd && freqEnd !== freqStart) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t0 + d);
        }
        if (qVal) filter.Q.setValueAtTime(qVal, t0);

        const g = c.createGain();
        g.gain.setValueAtTime(Math.max(0.01, vol || 0.28), t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + d);

        src.connect(filter);
        filter.connect(g);
        g.connect(dest);

        activeVoices++;
        let cleaned = false;
        function cleanupNode() {
          if (cleaned) return;
          cleaned = true;
          activeVoices = Math.max(0, activeVoices - 1);
          try { src.disconnect(); } catch (e) {}
          try { filter.disconnect(); } catch (e) {}
          try { g.disconnect(); } catch (e) {}
        }
        src.onended = cleanupNode;
        setTimeout(cleanupNode, Math.ceil((d + dl + 0.14) * 1000));

        src.start(t0);
        src.stop(t0 + d + 0.02);
      } catch (e) {}
    });
  }

  function playUI(kind) {
    const k = kind || 'tip';

    if (k === 'play') vibrate([18, 22, 30]);
    else if (k === 'claim' || k === 'buy' || k === 'wheel_win') vibrate([16, 20, 26]);
    else if (k === 'locked' || k === 'error') vibrate([24, 30, 24]);
    else if (k === 'wheel_tick') vibrate(8);
    else vibrate(14);

    if (!getPrefs().sound) return;
    ensureContext(true);

    if (k === 'tip' || k === 'lang' || k === 'card' || k === 'btn') {
      playTone('sine', 240, 82, 0.04, 0.34, 0);
      playTone('triangle', 1280, 560, 0.032, 0.2, 0);
    } else if (k === 'tab') {
      playTone('sine', 300, 110, 0.042, 0.32, 0);
      playTone('triangle', 920, 1340, 0.045, 0.18, 0.01);
    } else if (k === 'continue' || k === 'forward') {
      playTone('triangle', 520, 780, 0.075, 0.26, 0);
      playTone('sine', 780, 1180, 0.11, 0.28, 0.05);
    } else if (k === 'play') {
      playTone('sine', 180, 50, 0.16, 0.45, 0);
      playTone('sawtooth', 420, 900, 0.11, 0.18, 0.025);
      playTone('triangle', 880, 1380, 0.14, 0.26, 0.08);
    } else if (k === 'claim' || k === 'buy') {
      playTone('triangle', 740, 760, 0.075, 0.28, 0);
      playTone('triangle', 988, 1020, 0.085, 0.3, 0.055);
      playTone('sine', 1318, 1560, 0.16, 0.32, 0.11);
    } else if (k === 'back' || k === 'close') {
      playTone('sine', 420, 180, 0.065, 0.28, 0);
      playTone('triangle', 680, 300, 0.055, 0.16, 0);
    } else if (k === 'toggle_on') {
      playTone('sine', 230, 92, 0.042, 0.3, 0);
      playTone('triangle', 880, 1380, 0.055, 0.22, 0.008);
    } else if (k === 'toggle_off') {
      playTone('sine', 170, 62, 0.042, 0.3, 0);
      playTone('triangle', 780, 390, 0.055, 0.18, 0.008);
    } else if (k === 'locked' || k === 'error') {
      playTone('sawtooth', 170, 110, 0.085, 0.24, 0);
      playTone('sawtooth', 140, 92, 0.095, 0.24, 0.09);
    } else if (k === 'wheel_tick') {
      playTone('triangle', 1450, 520, 0.028, 0.22, 0);
    } else if (k === 'wheel_win') {
      playTone('triangle', 660, 660, 0.09, 0.28, 0);
      playTone('triangle', 880, 880, 0.09, 0.28, 0.08);
      playTone('triangle', 1100, 1100, 0.1, 0.3, 0.16);
      playTone('sine', 1320, 1760, 0.24, 0.34, 0.24);
    } else if (k === 'crate_charge') {
      playTone('sine', 220, 980, 0.36, 0.32, 0);
      playTone('triangle', 330, 1460, 0.36, 0.2, 0.02);
    } else if (k === 'crate_open') {
      playTone('sine', 155, 42, 0.2, 0.45, 0);
      playNoise(0.24, 'bandpass', 2200, 600, 1.2, 0.32, 0);
      playTone('triangle', 880, 1340, 0.16, 0.28, 0.09);
      playTone('sine', 1320, 1980, 0.28, 0.3, 0.18);
    } else {
      playTone('sine', 220, 75, 0.038, 0.3, 0);
      playTone('triangle', 1050, 420, 0.03, 0.18, 0);
    }
  }

  function playShot(weaponId, isSuppressed) {
    const id = String(weaponId || 'viper').toLowerCase();

    if (id === 'squall') vibrate(55);
    else if (id === 'onyx' || id === 'kodiak' || id === 'caracal') vibrate(38);
    else vibrate(22);

    if (!getPrefs().sound) return;
    ensureContext(true);

    if (isSuppressed) {
      const isHeavy = id === 'squall' || id === 'kodiak' || id === 'rattler' || id === 'caracal' || id === 'onyx';
      playTone('sine', isHeavy ? 210 : 290, 58, 0.075, isHeavy ? 0.3 : 0.24, 0);
      playNoise(isHeavy ? 0.095 : 0.07, 'bandpass', 1800, 520, 2.0, 0.28, 0);
      playTone('triangle', 950, 320, 0.032, 0.12, 0.01);
      return;
    }

    if (id === 'viper') {
      playTone('triangle', 360, 68, 0.085, 0.42, 0);
      playNoise(0.095, 'highpass', 1300, 650, 0.8, 0.34, 0);
      playTone('sine', 1650, 420, 0.03, 0.15, 0);
      playTone('sine', 3400, 2850, 0.04, 0.07, 0.095);
    } else if (id === 'onyx') {
      playTone('sawtooth', 260, 46, 0.17, 0.42, 0);
      playTone('sine', 180, 38, 0.2, 0.48, 0);
      playNoise(0.19, 'lowpass', 2800, 480, 0.9, 0.46, 0);
    } else if (id === 'gepard') {
      playTone('triangle', 380, 82, 0.065, 0.34, 0);
      playNoise(0.065, 'bandpass', 1900, 750, 1.1, 0.28, 0);
    } else if (id === 'hornet') {
      playTone('sawtooth', 330, 74, 0.07, 0.32, 0);
      playNoise(0.072, 'bandpass', 2300, 900, 1.0, 0.3, 0);
    } else if (id === 'locust') {
      playTone('triangle', 520, 115, 0.055, 0.28, 0);
      playNoise(0.055, 'highpass', 2100, 1100, 0.9, 0.25, 0);
      playTone('sine', 1100, 420, 0.035, 0.12, 0);
    } else if (id === 'rattler') {
      playTone('sawtooth', 290, 58, 0.1, 0.36, 0);
      playTone('sine', 175, 45, 0.11, 0.4, 0);
      playNoise(0.12, 'bandpass', 1650, 480, 0.9, 0.38, 0);
      playTone('sine', 3100, 2600, 0.035, 0.06, 0.085);
    } else if (id === 'kodiak') {
      playTone('sawtooth', 220, 42, 0.135, 0.42, 0);
      playTone('sine', 145, 36, 0.15, 0.48, 0);
      playNoise(0.145, 'lowpass', 2100, 390, 1.0, 0.44, 0);
      playTone('triangle', 1450, 680, 0.035, 0.14, 0.015);
    } else if (id === 'caracal') {
      playTone('sawtooth', 280, 54, 0.12, 0.38, 0);
      playTone('sine', 165, 44, 0.13, 0.42, 0);
      playTone('triangle', 1280, 320, 0.075, 0.2, 0);
      playNoise(0.11, 'bandpass', 2400, 620, 1.2, 0.36, 0);
    } else if (id === 'squall') {
      playTone('sine', 165, 30, 0.25, 0.55, 0);
      playTone('sawtooth', 140, 35, 0.21, 0.38, 0);
      playNoise(0.26, 'lowpass', 3200, 320, 0.7, 0.55, 0);
      playNoise(0.06, 'bandpass', 2600, 1800, 2.4, 0.18, 0.24);
    } else {
      playTone('triangle', 320, 70, 0.09, 0.36, 0);
      playNoise(0.09, 'bandpass', 1700, 600, 1.0, 0.32, 0);
    }
  }

  function playReload(weaponId, stage) {
    const id = String(weaponId || 'viper').toLowerCase();
    const stg = stage || 'start';
    vibrate(stg === 'done' ? [14, 20, 22] : 16);

    if (!getPrefs().sound) return;
    ensureContext(true);

    if (id === 'squall') {
      if (stg === 'start') {
        playTone('sine', 190, 95, 0.06, 0.26, 0);
        playNoise(0.055, 'bandpass', 1400, 900, 2.0, 0.22, 0.06);
      } else {
        playNoise(0.06, 'bandpass', 2200, 1400, 2.2, 0.28, 0);
        playTone('triangle', 680, 320, 0.05, 0.24, 0.01);
        playNoise(0.065, 'bandpass', 2800, 1800, 2.4, 0.3, 0.12);
        playTone('triangle', 920, 480, 0.05, 0.26, 0.13);
      }
      return;
    }

    if (id === 'onyx') {
      if (stg === 'start') {
        playTone('triangle', 840, 460, 0.05, 0.24, 0);
        playTone('sine', 2600, 2100, 0.045, 0.11, 0.07);
        playTone('sine', 2850, 2300, 0.045, 0.11, 0.15);
      } else {
        playTone('triangle', 520, 220, 0.06, 0.3, 0);
        playNoise(0.05, 'bandpass', 2500, 1600, 2.0, 0.22, 0.02);
      }
      return;
    }

    if (id === 'viper') {
      if (stg === 'start') {
        playNoise(0.05, 'bandpass', 2400, 1400, 1.8, 0.22, 0);
        playTone('triangle', 740, 380, 0.045, 0.22, 0.02);
      } else {
        playTone('triangle', 560, 1180, 0.05, 0.26, 0);
        playNoise(0.045, 'highpass', 2200, 1200, 1.5, 0.24, 0.05);
      }
      return;
    }

    if (id === 'gepard' || id === 'hornet' || id === 'locust') {
      if (stg === 'start') {
        playNoise(0.055, 'bandpass', 2000, 1000, 1.6, 0.24, 0);
        playTone('triangle', 620, 340, 0.04, 0.22, 0);
      } else {
        playTone('triangle', 540, 980, 0.05, 0.26, 0);
        playNoise(0.05, 'bandpass', 2600, 1800, 2.0, 0.24, 0.05);
      }
      return;
    }

    if (stg === 'start') {
      playTone('sine', 210, 90, 0.06, 0.28, 0);
      playNoise(0.07, 'bandpass', 1800, 900, 1.8, 0.24, 0.02);
    } else {
      playTone('triangle', 480, 240, 0.055, 0.28, 0);
      playNoise(0.06, 'bandpass', 2400, 1500, 2.2, 0.28, 0.06);
      playTone('triangle', 920, 1320, 0.05, 0.24, 0.11);
    }
  }

  function playHit(isKill) {
    vibrate(isKill ? [18, 20, 28] : 12);
    if (!getPrefs().sound) return;
    ensureContext(false);

    if (isKill) {
      playTone('triangle', 1100, 1650, 0.07, 0.3, 0);
      playTone('sine', 1650, 2200, 0.11, 0.28, 0.05);
    } else {
      playTone('triangle', 1480, 920, 0.04, 0.24, 0);
    }
  }

  function playDroneShot() {
    if (!getPrefs().sound) return;
    ensureContext(false);
    playTone('sawtooth', 980, 240, 0.11, 0.2, 0);
    playTone('sine', 620, 190, 0.1, 0.18, 0);
  }

  function playDroneBlast() {
    vibrate([35, 25, 45]);
    if (!getPrefs().sound) return;
    ensureContext(false);
    playTone('sine', 180, 32, 0.36, 0.5, 0);
    playNoise(0.38, 'lowpass', 2400, 260, 0.8, 0.48, 0);
    playTone('sawtooth', 540, 85, 0.24, 0.22, 0.03);
  }

  function playFlashbang(isBlackFlash) {
    vibrate([45, 30, 50]);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playTone('sine', 170, 42, 0.22, 0.44, 0);
    playNoise(0.26, 'bandpass', 2800, 700, 1.0, 0.42, 0);
    if (!isBlackFlash) {
      playTone('sine', 3100, 2900, 0.55, 0.09, 0.05);
    }
  }

  function playExplosion() {
    vibrate([50, 30, 60]);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playTone('sine', 140, 28, 0.44, 0.54, 0);
    playNoise(0.46, 'lowpass', 1800, 220, 0.7, 0.52, 0);
  }

  function playSmoke() {
    vibrate(25);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playTone('triangle', 600, 240, 0.07, 0.24, 0);
    playNoise(0.65, 'bandpass', 3200, 1400, 1.4, 0.3, 0.04);
  }

  function playLowAmmo() {
    if (!getPrefs().sound) return;
    ensureContext(false);
    playTone('sine', 1320, 1320, 0.055, 0.2, 0);
  }

  function playSwitchGun() {
    vibrate(14);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playNoise(0.055, 'bandpass', 2100, 1300, 1.8, 0.22, 0);
    playTone('triangle', 520, 860, 0.05, 0.2, 0.02);
  }

  window.LW = window.LW || {};
  window.LW.sfx = {
    unlock: function () { return ensureContext(true); },
    getContext: function () { return ensureContext(false); },
    getMasterGain: function () { ensureContext(false); return masterGain; },
    resetAudio: function () { return rebuildContext(); },
    vibrate: vibrate,
    playUI: playUI,
    playShot: playShot,
    playReload: playReload,
    playHit: playHit,
    playDroneShot: playDroneShot,
    playDroneBlast: playDroneBlast,
    playFlashbang: playFlashbang,
    playExplosion: playExplosion,
    playSmoke: playSmoke,
    playLowAmmo: playLowAmmo,
    playSwitchGun: playSwitchGun
  };
})();