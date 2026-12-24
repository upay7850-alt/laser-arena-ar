/* sfx_pack.js - Laser Arena AR v3.9.4 (FIXED: Instant First-Touch AudioContext Rebuild After Background/Tab Switch, Handles Frozen 'running'/'suspended'/'interrupted' States, 220ms Gesture Verify Fallback, Zero Dropped Tap After Wake; 5-Click Crate & 8-Gun Audio Preserved) */
(function () {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let bgResumeInFlight = false;
  let resumeTimer = null;
  let wakeProbeTimer = null;
  let gestureVerifyTimer = null;
  let unlockedOnce = false;
  let voiceSafeMode = false;
  let activeVoices = 0;

  let lastClockVal = -1;
  let lastClockWall = 0;
  let stuckStrikes = 0;
  let softResumeTried = false;
  let lastRebuildAt = 0;
  let lastGestureAt = 0;

  // Wake-from-background tracking so first touch always heals frozen/interrupted audio
  let needsWakeCheck = false;
  let wakeClockFrozen = false;
  let wakeTimeSample = -1;
  let wentBackgroundAt = 0;

  let pendingQueue = [];

  const MAX_VOICES = 18;
  const MAX_PENDING = 6;
  const PENDING_TTL_MS = 650;
  const REBUILD_COOLDOWN_MS = 3000;
  const WAKE_REBUILD_COOLDOWN_MS = 1200;
  const BASE_GAIN = 0.76;
  const VOICE_SAFE_GAIN = 0.62;

  function getPrefs() {
    if (window.LW && window.LW.state) {
      return {
        sound: window.LW.state.sound !== false,
        haptics: window.LW.state.haptics !== false
      };
    }
    let sound = true;
    let haptics = true;
    try {
      const s = JSON.parse(localStorage.getItem('lw_pro_settings_v1') || '{}');
      if (typeof s.sound === 'boolean') sound = s.sound;
      if (typeof s.haptics === 'boolean') haptics = s.haptics;
    } catch (e) {}
    return { sound: sound, haptics: haptics };
  }

  function applyMasterLevel(immediate) {
    if (!ctx || !masterGain || ctx.state === 'closed') return;
    const target = voiceSafeMode ? VOICE_SAFE_GAIN : BASE_GAIN;
    try {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      if (immediate) masterGain.gain.setValueAtTime(target, now);
      else masterGain.gain.setTargetAtTime(target, now, 0.06);
    } catch (e) {}
  }

  function resetClockWatch() {
    lastClockVal = -1;
    lastClockWall = 0;
    stuckStrikes = 0;
    softResumeTried = false;
  }

  function markClockHealthy(c) {
    if (!c || c.state !== 'running') return;
    lastClockVal = c.currentTime;
    lastClockWall = Date.now();
    stuckStrikes = 0;
    softResumeTried = false;
    needsWakeCheck = false;
    wakeClockFrozen = false;
    wakeTimeSample = -1;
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

  function flushPending() {
    if (!pendingQueue.length) return;
    if (!ctx || ctx.state !== 'running' || !getPrefs().sound) {
      pendingQueue = [];
      return;
    }
    const now = Date.now();
    const list = pendingQueue;
    pendingQueue = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (now - item.ts > PENDING_TTL_MS) continue;
      if (activeVoices >= (item.priority ? MAX_VOICES : MAX_VOICES - 2)) continue;
      try { item.fn(ctx); } catch (e) {}
    }
  }

  function enqueuePending(fn, priority) {
    const now = Date.now();
    pendingQueue = pendingQueue.filter(function (item) {
      return now - item.ts <= PENDING_TTL_MS;
    });
    if (pendingQueue.length >= MAX_PENDING) {
      const dropIdx = pendingQueue.findIndex(function (item) { return !item.priority; });
      pendingQueue.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }
    pendingQueue.push({ fn: fn, ts: now, priority: !!priority });
  }

  function shouldHardRebuild(fromGesture) {
    if (!ctx || ctx.state === 'closed') return true;
    if (document.hidden) return false;
    if (!fromGesture && bgResumeInFlight) return false;

    const now = Date.now();
    const cur = ctx.currentTime;

    // Immediate heal on first touch after background/tab switch if frozen or interrupted
    if (fromGesture && (wakeClockFrozen || ctx.state === 'interrupted')) {
      if (now - lastRebuildAt >= WAKE_REBUILD_COOLDOWN_MS) return true;
    }

    if (fromGesture && needsWakeCheck && ctx.state === 'running' && wakeTimeSample >= 0 && cur <= wakeTimeSample) {
      if (now - wentBackgroundAt >= 200 && now - lastRebuildAt >= WAKE_REBUILD_COOLDOWN_MS) return true;
    }

    if (ctx.state !== 'running') return false;

    if (lastClockVal < 0) {
      lastClockVal = cur;
      lastClockWall = now;
      return false;
    }
    if (cur > lastClockVal) {
      markClockHealthy(ctx);
      return false;
    }

    // Fast gesture self-heal if Chrome left context in zombie 'running' state
    if (fromGesture && (now - lastClockWall >= 520) && (now - lastRebuildAt >= WAKE_REBUILD_COOLDOWN_MS)) {
      return true;
    }

    if (now - lastClockWall < 850) return false;

    lastClockWall = now;
    stuckStrikes++;

    if (!softResumeTried && stuckStrikes >= 1 && typeof ctx.resume === 'function') {
      softResumeTried = true;
      try {
        ctx.resume().then(function () {
          if (ctx && ctx.state === 'running' && ctx.currentTime > cur) {
            markClockHealthy(ctx);
          }
        }).catch(function () {});
      } catch (e) {}
      return false;
    }

    if (stuckStrikes >= 2 && now - lastRebuildAt >= REBUILD_COOLDOWN_MS) {
      return true;
    }
    return false;
  }

  function rebuildContext(force, preservePending) {
    const cooldown = preservePending ? WAKE_REBUILD_COOLDOWN_MS : REBUILD_COOLDOWN_MS;
    if (!force && ctx && ctx.state !== 'closed' && Date.now() - lastRebuildAt < cooldown) {
      return ctx;
    }

    clearTimeout(resumeTimer); resumeTimer = null;
    clearTimeout(gestureVerifyTimer); gestureVerifyTimer = null;
    bgResumeInFlight = false;
    unlockedOnce = false;
    activeVoices = 0;
    needsWakeCheck = false;
    wakeClockFrozen = false;
    wakeTimeSample = -1;
    if (!preservePending) pendingQueue = [];
    resetClockWatch();
    lastRebuildAt = Date.now();

    if (ctx) {
      try { ctx.onstatechange = null; } catch (e) {}
      try {
        if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
          ctx.close().catch(function () {});
        }
      } catch (e) {}
    }

    ctx = null;
    masterGain = null;
    noiseBuffer = null;

    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-18, ctx.currentTime);
      comp.knee.setValueAtTime(28, ctx.currentTime);
      comp.ratio.setValueAtTime(5, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.2, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(voiceSafeMode ? VOICE_SAFE_GAIN : BASE_GAIN, ctx.currentTime);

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
          applyMasterLevel(false);
          if (ctx.currentTime > 0 || !needsWakeCheck) {
            lastClockVal = ctx.currentTime;
            lastClockWall = Date.now();
            stuckStrikes = 0;
            softResumeTried = false;
            wakeClockFrozen = false;
          }
          flushPending();
        }
      };

      return ctx;
    } catch (e) {
      ctx = null;
      return null;
    }
  }

  function safeResume(targetCtx, fromGesture) {
    if (!targetCtx || targetCtx.state === 'closed' || targetCtx.state === 'running') return;
    if (typeof targetCtx.resume !== 'function') return;
    if (!fromGesture && bgResumeInFlight) return;

    if (!fromGesture) {
      bgResumeInFlight = true;
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(function () {
        bgResumeInFlight = false;
      }, 900);
    }

    try {
      targetCtx.resume().then(function () {
        clearTimeout(resumeTimer);
        resumeTimer = null;
        bgResumeInFlight = false;
        if (targetCtx === ctx && targetCtx.state === 'running') {
          if (wakeTimeSample < 0 || targetCtx.currentTime > wakeTimeSample) {
            markClockHealthy(targetCtx);
          } else {
            lastClockVal = targetCtx.currentTime;
            lastClockWall = Date.now();
          }
          if (fromGesture && !unlockedOnce) unlockSilentBuffer(targetCtx);
          flushPending();
        }
      }).catch(function () {
        clearTimeout(resumeTimer);
        resumeTimer = null;
        bgResumeInFlight = false;
        if (fromGesture) wakeClockFrozen = true;
      });
    } catch (e) {
      clearTimeout(resumeTimer);
      resumeTimer = null;
      bgResumeInFlight = false;
      if (fromGesture) wakeClockFrozen = true;
    }
  }

  function scheduleGestureVerify(snapCtx, snapTime) {
    clearTimeout(gestureVerifyTimer);
    gestureVerifyTimer = setTimeout(function () {
      gestureVerifyTimer = null;
      if (document.hidden || !ctx || ctx !== snapCtx || !getPrefs().sound) return;
      if (ctx.state !== 'running' || ctx.currentTime <= snapTime) {
        const fresh = rebuildContext(true, true);
        if (fresh) {
          safeResume(fresh, true);
          if (fresh.state === 'running') {
            unlockSilentBuffer(fresh);
            flushPending();
          }
        }
      } else {
        markClockHealthy(ctx);
      }
    }, 220);
  }

  function ensureContext(fromGesture) {
    try {
      if (!ctx || ctx.state === 'closed') {
        rebuildContext(true, !!fromGesture);
      } else if (shouldHardRebuild(!!fromGesture)) {
        rebuildContext(true, !!fromGesture);
      }
      if (!ctx) return null;

      if (ctx.state === 'running') {
        if (fromGesture && !unlockedOnce) unlockSilentBuffer(ctx);
        if (fromGesture && needsWakeCheck) scheduleGestureVerify(ctx, ctx.currentTime);
        return ctx;
      }

      const snapCtx = ctx;
      const snapTime = ctx.currentTime;
      safeResume(ctx, !!fromGesture);
      if (fromGesture) scheduleGestureVerify(snapCtx, snapTime);
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function runAudio(fn, priority) {
    if (!getPrefs().sound) return;
    const cap = priority ? MAX_VOICES : MAX_VOICES - 2;
    if (activeVoices >= cap) return;

    const c = ensureContext(!!priority);
    if (!c) return;

    if (c.state === 'running') {
      fn(c);
    } else {
      enqueuePending(fn, priority);
      safeResume(c, !!priority);
    }
  }

  function onGestureUnlock() {
    const now = Date.now();
    // Never throttle valid gestures while waking from background or while context isn't running!
    if (ctx && ctx.state === 'running' && unlockedOnce && !needsWakeCheck && !wakeClockFrozen && (now - lastGestureAt < 50)) return;
    lastGestureAt = now;
    const c = ensureContext(true);
    if (c && c.state === 'running') flushPending();
  }

  ['click', 'touchend', 'pointerup', 'keydown'].forEach(function (evt) {
    document.addEventListener(evt, onGestureUnlock, { capture: true, passive: true });
  });

  function onBackground() {
    wentBackgroundAt = Date.now();
    needsWakeCheck = true;
    wakeTimeSample = (ctx && ctx.state !== 'closed') ? ctx.currentTime : -1;
    clearTimeout(wakeProbeTimer);
    clearTimeout(gestureVerifyTimer);
  }

  function onWake() {
    if (document.hidden) {
      onBackground();
      return;
    }
    clearTimeout(wakeProbeTimer);

    if (!ctx || ctx.state === 'closed') {
      ensureContext(false);
      return;
    }

    const tBefore = ctx.currentTime;
    wakeTimeSample = tBefore;
    needsWakeCheck = true;

    if (ctx.state !== 'running') {
      safeResume(ctx, false);
    }

    // Fast 280ms probe after returning from another app/tab to flag frozen audio for instant first-touch rebuild
    wakeProbeTimer = setTimeout(function () {
      if (document.hidden || !ctx) return;
      if (ctx.state !== 'running' || ctx.currentTime <= tBefore) {
        wakeClockFrozen = true;
        lastClockVal = ctx.currentTime;
        lastClockWall = Date.now() - 600;
        if (ctx.state !== 'running') safeResume(ctx, false);
      } else {
        markClockHealthy(ctx);
      }
    }, 280);
  }

  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('pagehide', onBackground);
  window.addEventListener('blur', onBackground);
  window.addEventListener('pageshow', onWake);
  window.addEventListener('focus', onWake);
  document.addEventListener('fullscreenchange', onWake);

  function vibrate(pattern) {
    if (!getPrefs().haptics) return;
    if (navigator && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  function playTone(type, fStart, fEnd, dur, vol, delaySec, priority) {
    runAudio(function (c) {
      try {
        const dest = masterGain || c.destination;
        const d = Math.max(0.022, dur || 0.05);
        const dl = Math.max(0, delaySec || 0);
        const t0 = c.currentTime + 0.002 + dl;
        const atk = Math.min(0.004, d * 0.2);
        const peak = Math.max(0.008, Math.min(0.85, vol || 0.25));

        const osc = c.createOscillator();
        const g = c.createGain();

        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(Math.max(30, fStart), t0);
        if (fEnd && fEnd !== fStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t0 + d);
        }

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + atk);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);

        osc.connect(g);
        g.connect(dest);

        activeVoices++;
        let cleaned = false;
        let tid = null;
        function cleanupNode() {
          if (cleaned) return;
          cleaned = true;
          clearTimeout(tid);
          activeVoices = Math.max(0, activeVoices - 1);
          try { osc.disconnect(); } catch (e) {}
          try { g.disconnect(); } catch (e) {}
        }
        osc.onended = cleanupNode;
        tid = setTimeout(cleanupNode, Math.ceil((d + dl + 0.16) * 1000));

        osc.start(t0);
        osc.stop(t0 + d + 0.02);
      } catch (e) {}
    }, priority);
  }

  function playNoise(dur, filterType, freqStart, freqEnd, qVal, vol, delaySec, priority) {
    runAudio(function (c) {
      try {
        if (!noiseBuffer) return;
        const dest = masterGain || c.destination;
        const d = Math.max(0.022, dur || 0.08);
        const dl = Math.max(0, delaySec || 0);
        const t0 = c.currentTime + 0.002 + dl;
        const atk = Math.min(0.004, d * 0.18);
        const peak = Math.max(0.008, Math.min(0.85, vol || 0.28));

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
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + atk);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);

        src.connect(filter);
        filter.connect(g);
        g.connect(dest);

        activeVoices++;
        let cleaned = false;
        let tid = null;
        function cleanupNode() {
          if (cleaned) return;
          cleaned = true;
          clearTimeout(tid);
          activeVoices = Math.max(0, activeVoices - 1);
          try { src.disconnect(); } catch (e) {}
          try { filter.disconnect(); } catch (e) {}
          try { g.disconnect(); } catch (e) {}
        }
        src.onended = cleanupNode;
        tid = setTimeout(cleanupNode, Math.ceil((d + dl + 0.16) * 1000));

        src.start(t0);
        src.stop(t0 + d + 0.02);
      } catch (e) {}
    }, priority);
  }

  function playUI(kind, extra) {
    const k = kind || 'tip';
    const step = (typeof extra === 'number')
      ? Math.max(1, Math.min(5, extra))
      : (extra && typeof extra.step === 'number' ? Math.max(1, Math.min(5, extra.step)) : 1);

    if (k === 'play') vibrate([18, 22, 30]);
    else if (k === 'claim' || k === 'buy' || k === 'wheel_win') vibrate([16, 20, 26]);
    else if (k === 'locked' || k === 'error') vibrate([24, 30, 24]);
    else if (k === 'wheel_tick') vibrate(8);
    else if (k === 'crate_charge') vibrate(12 + step * 8);
    else if (k === 'crate_open') vibrate([22, 18, 36]);
    else vibrate(14);

    if (!getPrefs().sound) return;
    ensureContext(true);

    if (k === 'tip' || k === 'lang' || k === 'card' || k === 'btn') {
      playTone('sine', 240, 82, 0.042, 0.32, 0, true);
      playTone('triangle', 1280, 560, 0.032, 0.19, 0, true);
    } else if (k === 'tab') {
      playTone('sine', 300, 110, 0.044, 0.3, 0, true);
      playTone('triangle', 920, 1340, 0.046, 0.17, 0.01, true);
    } else if (k === 'continue' || k === 'forward') {
      playTone('triangle', 520, 780, 0.075, 0.25, 0, true);
      playTone('sine', 780, 1180, 0.11, 0.26, 0.05, true);
    } else if (k === 'play') {
      playTone('sine', 180, 50, 0.16, 0.42, 0, true);
      playTone('sawtooth', 420, 900, 0.11, 0.17, 0.025, true);
      playTone('triangle', 880, 1380, 0.14, 0.25, 0.08, true);
    } else if (k === 'claim' || k === 'buy') {
      playTone('triangle', 740, 760, 0.075, 0.26, 0, true);
      playTone('triangle', 988, 1020, 0.085, 0.28, 0.055, true);
      playTone('sine', 1318, 1560, 0.16, 0.3, 0.11, true);
    } else if (k === 'back' || k === 'close') {
      playTone('sine', 420, 180, 0.065, 0.26, 0, true);
      playTone('triangle', 680, 300, 0.055, 0.15, 0, true);
    } else if (k === 'toggle_on') {
      playTone('sine', 230, 92, 0.042, 0.28, 0, true);
      playTone('triangle', 880, 1380, 0.055, 0.2, 0.008, true);
    } else if (k === 'toggle_off') {
      playTone('sine', 170, 62, 0.042, 0.28, 0, true);
      playTone('triangle', 780, 390, 0.055, 0.17, 0.008, true);
    } else if (k === 'locked' || k === 'error') {
      playTone('sawtooth', 170, 110, 0.085, 0.22, 0, true);
      playTone('sawtooth', 140, 92, 0.095, 0.22, 0.09, true);
    } else if (k === 'wheel_tick') {
      playTone('triangle', 1450, 520, 0.028, 0.2, 0, true);
    } else if (k === 'wheel_win') {
      playTone('triangle', 660, 660, 0.09, 0.26, 0, true);
      playTone('triangle', 880, 880, 0.09, 0.26, 0.08, true);
      playTone('triangle', 1100, 1100, 0.1, 0.28, 0.16, true);
      playTone('sine', 1320, 1760, 0.24, 0.32, 0.24, true);
    } else if (k === 'crate_charge') {
      const baseF = 200 + (step - 1) * 95;
      const peakF = 480 + (step - 1) * 235;
      const dur = 0.22 + step * 0.045;
      const vol = 0.24 + step * 0.035;
      playTone('sine', baseF, peakF, dur, vol, 0, true);
      playTone('triangle', baseF * 1.5, peakF * 1.45, dur, 0.14 + step * 0.025, 0.015, true);
      if (step >= 3) {
        playNoise(0.14 + step * 0.03, 'bandpass', 900 + step * 350, 2200 + step * 400, 1.5, 0.12 + step * 0.03, 0, true);
      }
    } else if (k === 'crate_open') {
      playTone('sine', 155, 42, 0.22, 0.44, 0, true);
      playNoise(0.26, 'bandpass', 2400, 560, 1.2, 0.32, 0, true);
      playTone('triangle', 880, 1340, 0.16, 0.28, 0.09, true);
      playTone('sine', 1320, 2080, 0.3, 0.3, 0.17, true);
    } else {
      playTone('sine', 220, 75, 0.04, 0.28, 0, true);
      playTone('triangle', 1050, 420, 0.03, 0.17, 0, true);
    }
  }

  function playShot(weaponId, isSuppressed) {
    const id = String(weaponId || 'spark9').toLowerCase();

    if (id === 'breaker') vibrate(55);
    else if (id === 'magno8' || id === 'solaris') vibrate(38);
    else vibrate(22);

    if (!getPrefs().sound) return;
    ensureContext(true);

    if (isSuppressed) {
      const isHeavy = id === 'breaker' || id === 'kronos' || id === 'solaris' || id === 'magno8';
      playTone('sine', isHeavy ? 210 : 290, 58, 0.075, isHeavy ? 0.28 : 0.22, 0, false);
      playNoise(isHeavy ? 0.095 : 0.07, 'bandpass', 1800, 520, 2.0, 0.26, 0, false);
      playTone('triangle', 950, 320, 0.032, 0.11, 0.01, false);
      return;
    }

    if (id === 'spark9') {
      playTone('triangle', 360, 68, 0.085, 0.4, 0, false);
      playNoise(0.095, 'highpass', 1300, 650, 0.8, 0.32, 0, false);
      playTone('sine', 1650, 420, 0.03, 0.14, 0, false);
      playTone('sine', 3400, 2850, 0.04, 0.065, 0.095, false);
    } else if (id === 'magno8') {
      playTone('sawtooth', 260, 46, 0.17, 0.4, 0, false);
      playTone('sine', 180, 38, 0.2, 0.44, 0, false);
      playNoise(0.19, 'lowpass', 2800, 480, 0.9, 0.42, 0, false);
    } else if (id === 'blitz5') {
      playTone('triangle', 380, 82, 0.065, 0.32, 0, false);
      playNoise(0.065, 'bandpass', 1900, 750, 1.1, 0.26, 0, false);
    } else if (id === 'voltex') {
      playTone('sawtooth', 330, 74, 0.07, 0.3, 0, false);
      playNoise(0.072, 'bandpass', 2300, 900, 1.0, 0.28, 0, false);
    } else if (id === 'swarm40') {
      playTone('triangle', 520, 115, 0.055, 0.26, 0, false);
      playNoise(0.055, 'highpass', 2100, 1100, 0.9, 0.24, 0, false);
      playTone('sine', 1100, 420, 0.035, 0.11, 0, false);
    } else if (id === 'kronos') {
      playTone('sawtooth', 290, 58, 0.1, 0.34, 0, false);
      playTone('sine', 175, 45, 0.11, 0.38, 0, false);
      playNoise(0.12, 'bandpass', 1650, 480, 0.9, 0.35, 0, false);
      playTone('sine', 3100, 2600, 0.035, 0.055, 0.085, false);
    } else if (id === 'solaris') {
      playTone('sawtooth', 280, 54, 0.12, 0.36, 0, false);
      playTone('sine', 165, 44, 0.13, 0.4, 0, false);
      playTone('triangle', 1280, 320, 0.075, 0.19, 0, false);
      playNoise(0.11, 'bandpass', 2400, 620, 1.2, 0.34, 0, false);
    } else if (id === 'breaker') {
      playTone('sine', 165, 30, 0.25, 0.5, 0, false);
      playTone('sawtooth', 140, 35, 0.21, 0.35, 0, false);
      playNoise(0.26, 'lowpass', 3200, 320, 0.7, 0.48, 0, false);
      playNoise(0.06, 'bandpass', 2600, 1800, 2.4, 0.17, 0.24, false);
    } else {
      playTone('triangle', 320, 70, 0.09, 0.34, 0, false);
      playNoise(0.09, 'bandpass', 1700, 600, 1.0, 0.3, 0, false);
    }
  }

  function playReload(weaponId, stage) {
    const id = String(weaponId || 'spark9').toLowerCase();
    const stg = stage || 'start';
    vibrate(stg === 'done' ? [14, 20, 22] : 16);

    if (!getPrefs().sound) return;
    ensureContext(true);

    if (id === 'breaker') {
      if (stg === 'start') {
        playTone('sine', 190, 95, 0.06, 0.24, 0, false);
        playNoise(0.055, 'bandpass', 1400, 900, 2.0, 0.2, 0.06, false);
      } else {
        playNoise(0.06, 'bandpass', 2200, 1400, 2.2, 0.26, 0, false);
        playTone('triangle', 680, 320, 0.05, 0.22, 0.01, false);
        playNoise(0.065, 'bandpass', 2800, 1800, 2.4, 0.28, 0.12, false);
        playTone('triangle', 920, 480, 0.05, 0.24, 0.13, false);
      }
      return;
    }

    if (id === 'magno8') {
      if (stg === 'start') {
        playTone('triangle', 840, 460, 0.05, 0.22, 0, false);
        playTone('sine', 2600, 2100, 0.045, 0.1, 0.07, false);
        playTone('sine', 2850, 2300, 0.045, 0.1, 0.15, false);
      } else {
        playTone('triangle', 520, 220, 0.06, 0.28, 0, false);
        playNoise(0.05, 'bandpass', 2500, 1600, 2.0, 0.2, 0.02, false);
      }
      return;
    }

    if (id === 'spark9') {
      if (stg === 'start') {
        playNoise(0.05, 'bandpass', 2400, 1400, 1.8, 0.2, 0, false);
        playTone('triangle', 740, 380, 0.045, 0.2, 0.02, false);
      } else {
        playTone('triangle', 560, 1180, 0.05, 0.24, 0, false);
        playNoise(0.045, 'highpass', 2200, 1200, 1.5, 0.22, 0.05, false);
      }
      return;
    }

    if (id === 'blitz5' || id === 'voltex' || id === 'swarm40') {
      if (stg === 'start') {
        playNoise(0.055, 'bandpass', 2000, 1000, 1.6, 0.22, 0, false);
        playTone('triangle', 620, 340, 0.04, 0.2, 0, false);
      } else {
        playTone('triangle', 540, 980, 0.05, 0.24, 0, false);
        playNoise(0.05, 'bandpass', 2600, 1800, 2.0, 0.22, 0.05, false);
      }
      return;
    }

    if (stg === 'start') {
      playTone('sine', 210, 90, 0.06, 0.26, 0, false);
      playNoise(0.07, 'bandpass', 1800, 900, 1.8, 0.22, 0.02, false);
    } else {
      playTone('triangle', 480, 240, 0.055, 0.26, 0, false);
      playNoise(0.06, 'bandpass', 2400, 1500, 2.2, 0.26, 0.06, false);
      playTone('triangle', 920, 1320, 0.05, 0.22, 0.11, false);
    }
  }

  function playHit(isKill) {
    vibrate(isKill ? [18, 20, 28] : 12);
    if (!getPrefs().sound) return;
    ensureContext(false);

    if (isKill) {
      playTone('triangle', 1100, 1650, 0.07, 0.28, 0, true);
      playTone('sine', 1650, 2200, 0.11, 0.26, 0.05, true);
    } else {
      playTone('triangle', 1480, 920, 0.04, 0.22, 0, true);
    }
  }

  function playDroneShot() {
    if (!getPrefs().sound) return;
    ensureContext(false);
    playTone('sawtooth', 980, 240, 0.11, 0.18, 0, false);
    playTone('sine', 620, 190, 0.1, 0.16, 0, false);
  }

  function playDroneBlast() {
    vibrate([35, 25, 45]);
    if (!getPrefs().sound) return;
    ensureContext(false);
    playTone('sine', 180, 32, 0.36, 0.45, 0, false);
    playNoise(0.38, 'lowpass', 2400, 260, 0.8, 0.44, 0, false);
    playTone('sawtooth', 540, 85, 0.24, 0.2, 0.03, false);
  }

  function playFlashbang(isBlackFlash) {
    vibrate([45, 30, 50]);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playTone('sine', 170, 42, 0.22, 0.4, 0, false);
    playNoise(0.26, 'bandpass', 2800, 700, 1.0, 0.38, 0, false);
    if (!isBlackFlash) {
      playTone('sine', 3100, 2900, 0.55, 0.08, 0.05, false);
    }
  }

  function playExplosion() {
    vibrate([50, 30, 60]);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playTone('sine', 140, 28, 0.44, 0.48, 0, false);
    playNoise(0.46, 'lowpass', 1800, 220, 0.7, 0.46, 0, false);
  }

  function playSmoke() {
    vibrate(25);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playTone('triangle', 600, 240, 0.07, 0.22, 0, false);
    playNoise(0.65, 'bandpass', 3200, 1400, 1.4, 0.28, 0.04, false);
  }

  function playLowAmmo() {
    if (!getPrefs().sound) return;
    ensureContext(false);
    playTone('sine', 1320, 1320, 0.055, 0.18, 0, true);
  }

  function playSwitchGun() {
    vibrate(14);
    if (!getPrefs().sound) return;
    ensureContext(true);
    playNoise(0.055, 'bandpass', 2100, 1300, 1.8, 0.2, 0, true);
    playTone('triangle', 520, 860, 0.05, 0.18, 0.02, true);
  }

  function setVoiceSafe(enabled) {
    voiceSafeMode = !!enabled;
    applyMasterLevel(false);
  }

  window.LW = window.LW || {};
  window.LW.sfx = {
    unlock: function () { return ensureContext(true); },
    getContext: function () { return ensureContext(false); },
    getMasterGain: function () { ensureContext(false); return masterGain; },
    resetAudio: function () { return rebuildContext(true); },
    setVoiceSafe: setVoiceSafe,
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