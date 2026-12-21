/* sfx_pack.js - Complete Procedural UI, Multi-Weapon & AR Combat Audio + Haptics Engine */
(function () {
  let ctx = null;
  let masterComp = null;
  let masterGain = null;
  let noiseBuffer = null;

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

  function ensureContext() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        ctx = new AC();
        masterComp = ctx.createDynamicsCompressor();
        masterComp.threshold.setValueAtTime(-14, ctx.currentTime);
        masterComp.knee.setValueAtTime(18, ctx.currentTime);
        masterComp.ratio.setValueAtTime(6, ctx.currentTime);
        masterComp.attack.setValueAtTime(0.003, ctx.currentTime);
        masterComp.release.setValueAtTime(0.12, ctx.currentTime);

        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.85, ctx.currentTime);

        masterComp.connect(masterGain);
        masterGain.connect(ctx.destination);

        // Pre-build 1.5s reusable white-noise buffer
        const len = Math.floor(ctx.sampleRate * 1.5);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function unlockOnGesture() {
    ensureContext();
  }
  document.addEventListener('pointerdown', unlockOnGesture, { passive: true });
  document.addEventListener('touchstart', unlockOnGesture, { passive: true });

  function vibrate(pattern) {
    if (!getPrefs().haptics) return;
    if (navigator && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  function playTone(type, fStart, fEnd, dur, vol, delaySec) {
    const c = ensureContext();
    if (!c || !masterComp) return;
    const t0 = c.currentTime + (delaySec || 0);
    const osc = c.createOscillator();
    const g = c.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, fStart), t0);
    if (fEnd && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + dur);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(g);
    g.connect(masterComp);
    osc.start(t0);
    osc.stop(t0 + dur + 0.015);
  }

  function playNoise(dur, filterType, freqStart, freqEnd, qVal, vol, delaySec) {
    const c = ensureContext();
    if (!c || !masterComp || !noiseBuffer) return;
    const t0 = c.currentTime + (delaySec || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = c.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(Math.max(40, freqStart || 1000), t0);
    if (freqEnd && freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
    }
    if (qVal) filter.Q.setValueAtTime(qVal, t0);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.25, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(masterComp);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // =========================================================
  // 1. UI & MENU SOUND PACK (Distinct sound per action)
  // =========================================================
  function playUI(kind) {
    const k = kind || 'tip';

    if (k === 'play') vibrate([18, 20, 28]);
    else if (k === 'claim' || k === 'buy' || k === 'wheel_win') vibrate([16, 20, 24]);
    else if (k === 'locked' || k === 'error') vibrate([24, 30, 24]);
    else if (k === 'wheel_tick') vibrate(6);
    else vibrate(12);

    if (!getPrefs().sound) return;
    const c = ensureContext();
    if (!c) return;

    if (k === 'tip' || k === 'lang' || k === 'card') {
      // Crisp "tip" tap for language/card switches
      playTone('sine', 210, 82, 0.028, 0.18, 0);
      playTone('triangle', 1240, 620, 0.022, 0.11, 0);
    } else if (k === 'tab') {
      // Smooth tab switch tick
      playTone('sine', 280, 110, 0.032, 0.18, 0);
      playTone('triangle', 920, 1280, 0.026, 0.09, 0.006);
    } else if (k === 'continue' || k === 'forward') {
      // Upward futuristic confirm chime
      playTone('triangle', 520, 740, 0.055, 0.16, 0);
      playTone('sine', 780, 1120, 0.08, 0.18, 0.04);
    } else if (k === 'play') {
      // Heavy tactical battle-entry lock-in
      playTone('sine', 160, 48, 0.14, 0.35, 0);
      playTone('sawtooth', 420, 880, 0.09, 0.11, 0.02);
      playTone('triangle', 880, 1320, 0.12, 0.16, 0.07);
    } else if (k === 'claim' || k === 'buy') {
      // Bright Golden Coin / Reward arpeggio
      playTone('triangle', 740, 740, 0.06, 0.17, 0);
      playTone('triangle', 988, 988, 0.065, 0.18, 0.045);
      playTone('sine', 1318, 1480, 0.13, 0.22, 0.09);
    } else if (k === 'back' || k === 'close') {
      // Soft descending close/back sound
      playTone('sine', 420, 190, 0.05, 0.16, 0);
      playTone('triangle', 680, 320, 0.04, 0.08, 0);
    } else if (k === 'toggle_on') {
      playTone('sine', 220, 95, 0.032, 0.2, 0);
      playTone('triangle', 880, 1340, 0.04, 0.12, 0.005);
    } else if (k === 'toggle_off') {
      playTone('sine', 160, 62, 0.032, 0.2, 0);
      playTone('triangle', 780, 410, 0.04, 0.1, 0.005);
    } else if (k === 'locked' || k === 'error') {
      playTone('sawtooth', 165, 110, 0.07, 0.16, 0);
      playTone('sawtooth', 140, 95, 0.08, 0.16, 0.075);
    } else if (k === 'wheel_tick') {
      playTone('triangle', 1450, 520, 0.018, 0.12, 0);
    } else if (k === 'wheel_win') {
      playTone('triangle', 660, 660, 0.08, 0.18, 0);
      playTone('triangle', 880, 880, 0.08, 0.18, 0.07);
      playTone('triangle', 1100, 1100, 0.09, 0.2, 0.14);
      playTone('sine', 1320, 1760, 0.22, 0.24, 0.21);
    } else if (k === 'crate_charge') {
      playTone('sine', 220, 960, 0.35, 0.22, 0);
      playTone('triangle', 330, 1420, 0.35, 0.12, 0.02);
    } else if (k === 'crate_open') {
      playTone('sine', 150, 42, 0.18, 0.36, 0);
      playNoise(0.22, 'bandpass', 2200, 600, 1.2, 0.22, 0);
      playTone('triangle', 880, 1320, 0.14, 0.18, 0.08);
      playTone('sine', 1320, 1980, 0.24, 0.2, 0.16);
    } else {
      playTone('sine', 200, 75, 0.03, 0.18, 0);
      playTone('triangle', 1000, 400, 0.022, 0.09, 0);
    }
  }

  // =========================================================
  // 2. WEAPON SHOT SFX (Unique per gun + Suppressed variant)
  // =========================================================
  function playShot(weaponId, isSuppressed) {
    const id = String(weaponId || 'viper').toLowerCase();

    if (id === 'squall') vibrate(55);
    else if (id === 'onyx' || id === 'kodiak' || id === 'caracal') vibrate(38);
    else vibrate(22);

    if (!getPrefs().sound) return;
    if (!ensureContext()) return;

    if (isSuppressed) {
      // Tactical Silencer "thwip-puff"
      const isHeavy = id === 'squall' || id === 'kodiak' || id === 'rattler' || id === 'caracal' || id === 'onyx';
      playTone('sine', isHeavy ? 210 : 290, 58, 0.065, isHeavy ? 0.24 : 0.18, 0);
      playNoise(isHeavy ? 0.085 : 0.06, 'bandpass', 1800, 520, 2.2, 0.22, 0);
      playTone('triangle', 950, 320, 0.025, 0.07, 0.01);
      return;
    }

    if (id === 'viper') {
      // Crisp 9mm Pistol crack + subtle slide & brass shell clink
      playTone('triangle', 340, 68, 0.075, 0.34, 0);
      playNoise(0.085, 'highpass', 1300, 650, 0.8, 0.3, 0);
      playTone('sine', 1600, 420, 0.025, 0.1, 0);
      playTone('sine', 3400, 2900, 0.035, 0.04, 0.09);
    } else if (id === 'onyx') {
      // Heavy Revolver booming cannon punch
      playTone('sawtooth', 260, 46, 0.16, 0.36, 0);
      playTone('sine', 180, 38, 0.19, 0.4, 0);
      playNoise(0.18, 'lowpass', 2800, 480, 0.9, 0.42, 0);
    } else if (id === 'gepard') {
      // Compact SMG tight rapid pop
      playTone('triangle', 380, 82, 0.055, 0.26, 0);
      playNoise(0.055, 'bandpass', 1900, 750, 1.1, 0.24, 0);
    } else if (id === 'hornet') {
      // Sharp tactical SMG punch
      playTone('sawtooth', 330, 74, 0.06, 0.24, 0);
      playNoise(0.062, 'bandpass', 2300, 900, 1.0, 0.26, 0);
    } else if (id === 'locust') {
      // Ultra-fast high-RPM sci-fi SMG zip-crack
      playTone('triangle', 520, 115, 0.045, 0.22, 0);
      playNoise(0.045, 'highpass', 2100, 1100, 0.9, 0.2, 0);
      playTone('sine', 1100, 420, 0.03, 0.07, 0);
    } else if (id === 'rattler') {
      // Balanced Assault Rifle snap
      playTone('sawtooth', 290, 58, 0.09, 0.3, 0);
      playTone('sine', 175, 45, 0.1, 0.32, 0);
      playNoise(0.11, 'bandpass', 1650, 480, 0.9, 0.34, 0);
      playTone('sine', 3100, 2600, 0.03, 0.035, 0.08);
    } else if (id === 'kodiak') {
      // Heavy AK-style AR deep thump + metallic bolt clack
      playTone('sawtooth', 220, 42, 0.125, 0.35, 0);
      playTone('sine', 145, 36, 0.14, 0.42, 0);
      playNoise(0.135, 'lowpass', 2100, 390, 1.0, 0.38, 0);
      playTone('triangle', 1450, 680, 0.028, 0.09, 0.015);
    } else if (id === 'caracal') {
      // Elite high-tech laser-AR punch
      playTone('sawtooth', 280, 54, 0.11, 0.32, 0);
      playTone('sine', 165, 44, 0.12, 0.34, 0);
      playTone('triangle', 1280, 320, 0.065, 0.14, 0);
      playNoise(0.1, 'bandpass', 2400, 620, 1.2, 0.3, 0);
    } else if (id === 'squall') {
      // Heavy Pump Shotgun deep blast + quick pump tail
      playTone('sine', 165, 30, 0.24, 0.48, 0);
      playTone('sawtooth', 140, 35, 0.2, 0.32, 0);
      playNoise(0.25, 'lowpass', 3200, 320, 0.7, 0.5, 0);
      playNoise(0.05, 'bandpass', 2600, 1800, 2.5, 0.12, 0.24);
    } else {
      playTone('triangle', 320, 70, 0.08, 0.28, 0);
      playNoise(0.08, 'bandpass', 1700, 600, 1.0, 0.26, 0);
    }
  }

  // =========================================================
  // 3. WEAPON RELOAD & CARTRIDGE SFX (Different per weapon)
  // =========================================================
  function playReload(weaponId, stage) {
    const id = String(weaponId || 'viper').toLowerCase();
    const stg = stage || 'start';
    vibrate(stg === 'done' ? [14, 20, 20] : 16);

    if (!getPrefs().sound) return;
    if (!ensureContext()) return;

    if (id === 'squall') {
      // Shotgun shell thump + heavy pump "chk-chk"
      if (stg === 'start') {
        playTone('sine', 190, 95, 0.05, 0.18, 0);
        playNoise(0.045, 'bandpass', 1400, 900, 2.0, 0.16, 0.06);
      } else {
        playNoise(0.05, 'bandpass', 2200, 1400, 2.2, 0.22, 0);
        playTone('triangle', 680, 320, 0.04, 0.16, 0.01);
        playNoise(0.055, 'bandpass', 2800, 1800, 2.4, 0.24, 0.12);
        playTone('triangle', 920, 480, 0.04, 0.18, 0.13);
      }
      return;
    }

    if (id === 'onyx') {
      // Revolver cylinder swing out + cartridge drops + snap shut
      if (stg === 'start') {
        playTone('triangle', 840, 460, 0.04, 0.16, 0);
        playTone('sine', 2600, 2100, 0.04, 0.07, 0.07);
        playTone('sine', 2850, 2300, 0.04, 0.07, 0.15);
      } else {
        playTone('triangle', 520, 220, 0.05, 0.22, 0);
        playNoise(0.04, 'bandpass', 2500, 1600, 2.0, 0.16, 0.02);
      }
      return;
    }

    if (id === 'viper') {
      // Crisp pistol mag out / slide lock
      if (stg === 'start') {
        playNoise(0.04, 'bandpass', 2400, 1400, 1.8, 0.15, 0);
        playTone('triangle', 740, 380, 0.035, 0.14, 0.02);
      } else {
        playTone('triangle', 560, 1180, 0.04, 0.18, 0);
        playNoise(0.035, 'highpass', 2200, 1200, 1.5, 0.18, 0.05);
      }
      return;
    }

    if (id === 'gepard' || id === 'hornet' || id === 'locust') {
      // Fast SMG mag zip & snap
      if (stg === 'start') {
        playNoise(0.045, 'bandpass', 2000, 1000, 1.6, 0.16, 0);
        playTone('triangle', 620, 340, 0.03, 0.14, 0);
      } else {
        playTone('triangle', 540, 980, 0.04, 0.18, 0);
        playNoise(0.04, 'bandpass', 2600, 1800, 2.0, 0.18, 0.05);
      }
      return;
    }

    // Assault Rifles (rattler, kodiak, caracal)
    if (stg === 'start') {
      playTone('sine', 210, 90, 0.05, 0.2, 0);
      playNoise(0.06, 'bandpass', 1800, 900, 1.8, 0.18, 0.02);
    } else {
      playTone('triangle', 480, 240, 0.045, 0.2, 0);
      playNoise(0.05, 'bandpass', 2400, 1500, 2.2, 0.22, 0.06);
      playTone('triangle', 920, 1320, 0.04, 0.16, 0.11);
    }
  }

  // =========================================================
  // 4. AR COMBAT, DRONE & GADGET SFX
  // =========================================================
  function playHit(isKill) {
    vibrate(isKill ? [18, 20, 28] : 10);
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;

    if (isKill) {
      playTone('triangle', 1100, 1650, 0.06, 0.22, 0);
      playTone('sine', 1650, 2200, 0.09, 0.2, 0.045);
    } else {
      playTone('triangle', 1480, 920, 0.032, 0.16, 0);
    }
  }

  function playDroneShot() {
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playTone('sawtooth', 980, 240, 0.1, 0.14, 0);
    playTone('sine', 620, 190, 0.09, 0.12, 0);
  }

  function playDroneBlast() {
    vibrate([35, 25, 45]);
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playTone('sine', 180, 32, 0.34, 0.44, 0);
    playNoise(0.36, 'lowpass', 2400, 260, 0.8, 0.42, 0);
    playTone('sawtooth', 540, 85, 0.22, 0.16, 0.03);
  }

  function playFlashbang(isBlackFlash) {
    vibrate([45, 30, 50]);
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playTone('sine', 170, 42, 0.2, 0.36, 0);
    playNoise(0.24, 'bandpass', 2800, 700, 1.0, 0.36, 0);
    if (!isBlackFlash) {
      playTone('sine', 3100, 2900, 0.55, 0.06, 0.05);
    }
  }

  function playExplosion() {
    vibrate([50, 30, 60]);
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playTone('sine', 140, 28, 0.42, 0.48, 0);
    playNoise(0.45, 'lowpass', 1800, 220, 0.7, 0.46, 0);
  }

  function playSmoke() {
    vibrate(25);
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playTone('triangle', 600, 240, 0.06, 0.16, 0);
    playNoise(0.65, 'bandpass', 3200, 1400, 1.4, 0.22, 0.04);
  }

  function playLowAmmo() {
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playTone('sine', 1320, 1320, 0.04, 0.12, 0);
  }

  function playSwitchGun() {
    vibrate(14);
    if (!getPrefs().sound) return;
    if (!ensureContext()) return;
    playNoise(0.045, 'bandpass', 2100, 1300, 1.8, 0.15, 0);
    playTone('triangle', 520, 860, 0.04, 0.13, 0.02);
  }

  window.LW = window.LW || {};
  window.LW.sfx = {
    unlock: ensureContext,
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