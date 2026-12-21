/* coins_wheel.js - Dedicated C+ Panel: 5 Token/Ad Options + 7-Slice 6-Hour Spin Wheel */
(function () {
  let isSpinning = false;
  let currentDeg = 0;
  let timerInt = null;
  let tickTimer = null;
  let onCloseCallback = null;

  const SLICE_COUNT = 7;
  const SLICE_DEG = 360 / SLICE_COUNT;

  // Exact 7 Slices: 3 Golden C Token slots (87% total) + 2 Guns + 2 Gun Skins (13% total)
  const WHEEL_SLICES = [
    { id: 'c10',    label: '10 C',         sub: 'TOKENS', type: 'COINS',  val: 10,             weight: 36,  bg: '#1e3a8a', accent: '#facc15' },
    { id: 'gepard', label: 'GEPARD',       sub: 'SMG',    type: 'WEAPON', val: 'gepard',       weight: 3,   bg: '#065f46', accent: '#4ade80' },
    { id: 'c15',    label: '15 C',         sub: 'TOKENS', type: 'COINS',  val: 15,             weight: 30,  bg: '#1d4ed8', accent: '#fde047' },
    { id: 'carbon', label: 'CARBON',       sub: 'SKIN',   type: 'SKIN',   val: 'CARBON_WEAVE', weight: 3.5, bg: '#581c87', accent: '#c084fc' },
    { id: 'c20',    label: '20 C',         sub: 'TOKENS', type: 'COINS',  val: 20,             weight: 21,  bg: '#0f2942', accent: '#facc15' },
    { id: 'hornet', label: 'HORNET',       sub: 'SMG',    type: 'WEAPON', val: 'hornet',       weight: 2.5, bg: '#7c2d12', accent: '#fb923c' },
    { id: 'arctic', label: 'ARCTIC',       sub: 'SKIN',   type: 'SKIN',   val: 'ARCTIC_SHIFT', weight: 4,   bg: '#0e7490', accent: '#67e8f9' }
  ];

  // Top 5 Golden C Token / Ad Options
  const TOKEN_OPTIONS = [
    { id: 'ad50',   amount: '50',    tag: 'WATCH AD', sub: '15–30 SEC VIDEO', btn: 'WATCH AD', isAd: true },
    { id: 'c100',   amount: '100',   tag: 'STARTER',  sub: 'COMING SOON',     btn: '₹110.00',  isAd: false },
    { id: 'c500',   amount: '500',   tag: 'POPULAR',  sub: 'COMING SOON',     btn: '₹450.00',  isAd: false },
    { id: 'c600',   amount: '600',   tag: 'VALUE',    sub: 'COMING SOON',     btn: '₹550.00',  isAd: false },
    { id: 'c1200',  amount: '1,200', tag: 'ELITE',    sub: 'COMING SOON',     btn: '₹1,100.00',isAd: false }
  ];

  function t(k) {
    return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k;
  }

  function sfxUI(k) {
    if (window.LW && window.LW.sfx) window.LW.sfx.playUI(k);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function coinBadge(sz) {
    return '<span class="lw-c-coin ' + (sz || '') + '">C</span>';
  }

  function formatHMS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function pickWeightedSliceIndex() {
    let total = 0;
    for (let i = 0; i < WHEEL_SLICES.length; i++) total += WHEEL_SLICES[i].weight;
    let r = Math.random() * total;
    for (let i = 0; i < WHEEL_SLICES.length; i++) {
      r -= WHEEL_SLICES[i].weight;
      if (r <= 0) return i;
    }
    return 0;
  }

  function buildWheelSVG() {
    const cx = 140;
    const cy = 140;
    const r = 128;
    let wedges = '';

    for (let i = 0; i < SLICE_COUNT; i++) {
      const sl = WHEEL_SLICES[i];
      const startDeg = i * SLICE_DEG - 90;
      const endDeg = (i + 1) * SLICE_DEG - 90;
      const midDeg = startDeg + SLICE_DEG / 2;

      const rad0 = startDeg * Math.PI / 180;
      const rad1 = endDeg * Math.PI / 180;
      const x0 = (cx + r * Math.cos(rad0)).toFixed(2);
      const y0 = (cy + r * Math.sin(rad0)).toFixed(2);
      const x1 = (cx + r * Math.cos(rad1)).toFixed(2);
      const y1 = (cy + r * Math.sin(rad1)).toFixed(2);

      const d = 'M ' + cx + ' ' + cy + ' L ' + x0 + ' ' + y0 + ' A ' + r + ' ' + r + ' 0 0 1 ' + x1 + ' ' + y1 + ' Z';
      const labelRad = midDeg * Math.PI / 180;
      const lx = (cx + (r * 0.64) * Math.cos(labelRad)).toFixed(2);
      const ly = (cy + (r * 0.64) * Math.sin(labelRad)).toFixed(2);
      const textRot = (midDeg + 90).toFixed(2);

      wedges +=
        '<path d="' + d + '" fill="' + sl.bg + '" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>' +
        '<path d="' + d + '" fill="none" stroke="' + sl.accent + '" stroke-width="1.2" opacity="0.5"/>' +
        '<g transform="translate(' + lx + ',' + ly + ') rotate(' + textRot + ')">' +
        '<text x="0" y="-4" text-anchor="middle" fill="' + sl.accent + '" font-family="Orbitron,Rajdhani,sans-serif" font-size="13" font-weight="900">' + esc(sl.label) + '</text>' +
        '<text x="0" y="10" text-anchor="middle" fill="#e2e8f0" font-family="Rajdhani,sans-serif" font-size="9" font-weight="800" letter-spacing="0.8">' + esc(sl.sub) + '</text>' +
        '</g>';
    }

    // Center metallic hub + outer glowing ring
    return (
      '<svg id="lwcw-wheel-svg" viewBox="0 0 280 280" style="width:100%;height:100%;display:block;transform:rotate(' + currentDeg + 'deg);will-change:transform;">' +
      '<circle cx="140" cy="140" r="134" fill="#09152b" stroke="#38bdf8" stroke-width="3.5"/>' +
      wedges +
      '<circle cx="140" cy="140" r="128" fill="none" stroke="#facc15" stroke-width="2" opacity="0.55"/>' +
      '<circle cx="140" cy="140" r="24" fill="#0d2144" stroke="#facc15" stroke-width="3.5"/>' +
      '<text x="140" y="145" text-anchor="middle" fill="#fef08a" font-family="Orbitron,sans-serif" font-size="14" font-weight="900">C</text>' +
      '</svg>'
    );
  }

  function injectCSS() {
    if (document.getElementById('lw-coins-wheel-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-coins-wheel-css';
    s.textContent = [
      '#lw-cw-root { position:absolute; inset:0; z-index:42; display:flex; flex-direction:column; padding:12px 20px 14px; overflow:hidden; background:linear-gradient(145deg,#041028 0%,#0b2450 56%,#061329 100%); }',
      '.lwcw-top { display:flex; justify-content:space-between; align-items:center; flex-shrink:0; margin-bottom:10px; position:relative; z-index:2; }',
      '.lwcw-packs { display:grid; grid-template-columns:repeat(5,1fr); gap:10px; flex-shrink:0; position:relative; z-index:2; margin-bottom:10px; }',
      '.lwcw-pack { background:rgba(14,34,68,0.92); border:1px solid rgba(148,163,184,0.28); padding:9px 8px 8px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:5px; clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%); }',
      '.lwcw-pack.ad { border-color:rgba(0,230,118,0.65); background:linear-gradient(180deg,rgba(6,78,59,0.75),rgba(10,28,54,0.92)); }',
      '.lwcw-wheel-zone { flex:1; min-height:0; display:flex; align-items:center; justify-content:center; gap:26px; position:relative; z-index:2; }',
      '.lwcw-wheel-wrap { position:relative; width:212px; height:212px; max-height:100%; aspect-ratio:1/1; flex-shrink:0; filter:drop-shadow(0 12px 28px rgba(0,0,0,0.68)); }',
      '.lwcw-pointer { position:absolute; top:-8px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:11px solid transparent; border-right:11px solid transparent; border-top:20px solid #facc15; z-index:5; filter:drop-shadow(0 2px 6px rgba(0,0,0,0.85)); }',
      '.lwcw-info { max-width:250px; display:flex; flex-direction:column; gap:10px; background:rgba(12,28,56,0.86); border:1px solid rgba(56,189,248,0.3); padding:14px 16px; clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%); }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function updateSpinTimerUI() {
    const btn = document.getElementById('lwcw-spin-btn');
    const stText = document.getElementById('lwcw-spin-status');
    if (!btn || !stText) return;
    if (isSpinning) {
      btn.disabled = true;
      btn.textContent = '...';
      return;
    }
    const rem = window.LW.getRemainingSpinMs();
    if (rem <= 0) {
      btn.disabled = false;
      btn.className = 'lw-btn-green';
      btn.textContent = t('spin_free');
      stText.textContent = 'READY • 1 FREE SPIN';
      stText.style.color = '#00e676';
    } else {
      btn.disabled = true;
      btn.className = 'lw-btn-dark';
      btn.textContent = formatHMS(rem);
      stText.textContent = t('next_spin') + ' (6H)';
      stText.style.color = '#94a3b8';
    }
  }

  function scheduleTicks() {
    clearTimeout(tickTimer);
    let step = 0;
    const totalTicks = 24;
    function nextTick() {
      if (!isSpinning || step >= totalTicks) return;
      sfxUI('wheel_tick');
      step++;
      const delay = 55 + Math.pow(step / totalTicks, 2.2) * 320;
      tickTimer = setTimeout(nextTick, delay);
    }
    nextTick();
  }

  function doSpin() {
    if (isSpinning || !window.LW.canFreeSpin()) {
      sfxUI('locked');
      return;
    }

    isSpinning = true;
    window.LW.markFreeSpinUsed();
    updateSpinTimerUI();

    const winIdx = pickWeightedSliceIndex();
    const winSlice = WHEEL_SLICES[winIdx];

    // Exact center angle so top pointer (0 deg / 12 o'clock) lands inside winIdx
    const sliceCenter = winIdx * SLICE_DEG + SLICE_DEG / 2;
    const desiredMod = (360 - sliceCenter + 360) % 360;
    const jitter = (Math.random() - 0.5) * (SLICE_DEG * 0.42);
    const curMod = ((currentDeg % 360) + 360) % 360;
    let delta = desiredMod - curMod + jitter;
    if (delta < 0) delta += 360;
    const targetDeg = currentDeg + 360 * 5 + delta;

    const svgEl = document.getElementById('lwcw-wheel-svg');
    if (svgEl) {
      svgEl.style.transition = 'transform 4.1s cubic-bezier(0.12, 0.85, 0.14, 1)';
      // Force reflow before updating transform
      void svgEl.getBoundingClientRect();
      svgEl.style.transform = 'rotate(' + targetDeg.toFixed(2) + 'deg)';
    }

    currentDeg = targetDeg;
    scheduleTicks();

    setTimeout(function () {
      isSpinning = false;
      clearTimeout(tickTimer);
      sfxUI('wheel_win');

      const res = window.LW.grantReward({ type: winSlice.type, val: winSlice.val });
      const balEl = document.getElementById('lwcw-bal');
      if (balEl) balEl.textContent = String(window.LW.getCoins());

      updateSpinTimerUI();

      let msg = '';
      if (winSlice.type === 'COINS') {
        msg = 'You won ' + winSlice.val + ' Golden C Tokens!';
      } else if (res.duplicate) {
        msg = 'You rolled ' + winSlice.label + ' (already owned) → +' + res.bonusCoins + ' C bonus!';
      } else if (winSlice.type === 'WEAPON') {
        msg = 'RARE UNLOCK! ' + winSlice.label + ' is now unlocked in ARMORY!';
      } else {
        msg = 'RARE UNLOCK! ' + winSlice.label + ' Skin is now unlocked in LOOKS!';
      }
      if (document.getElementById('lw-cw-root')) {
        window.LW.ui.showAlert(msg, 'SPIN REWARD');
      }
    }, 4200);
  }

  function render() {
    injectCSS();
    const shell = document.getElementById('app-shell') || document.body;
    let root = document.getElementById('lw-cw-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-cw-root';
      shell.appendChild(root);
    }

    const st = window.LW.state;
    const packsHTML = TOKEN_OPTIONS.map(function (pk) {
      return (
        '<div class="lwcw-pack ' + (pk.isAd ? 'ad' : '') + '">' +
        '<div style="font-size:9px;font-weight:900;letter-spacing:0.8px;color:' + (pk.isAd ? '#00e676' : '#38bdf8') + ';">' + esc(pk.tag) + '</div>' +
        '<div style="display:flex;align-items:center;gap:5px;">' + coinBadge('sm') +
        '<span class="font-hud" style="font-size:17px;font-weight:900;color:#fef08a;">' + esc(pk.amount) + '</span></div>' +
        '<div style="font-size:9px;color:#cbd5e1;font-weight:700;">' + esc(pk.sub) + '</div>' +
        '<button class="' + (pk.isAd ? 'lw-btn-green' : 'lw-btn-blue') + '" data-pk="' + pk.id + '" style="width:100%;padding:6px 4px;font-size:11px;">' + esc(pk.btn) + '</button>' +
        '</div>'
      );
    }).join('');

    root.innerHTML =
      '<div class="lw-city-bg" style="opacity:0.4;"></div>' +
      '<div class="lwcw-top">' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<button class="lw-back-btn" id="lwcw-back">&lt;</button>' +
      '<div class="font-hud" style="font-size:20px;font-weight:900;">GET <span style="color:#facc15;">C</span> TOKENS</div>' +
      '</div>' +
      '<div class="lw-coin-pill">' + coinBadge('') + '<span class="lw-coin-val" id="lwcw-bal">' + st.coins + '</span></div>' +
      '</div>' +
      '<div class="lwcw-packs">' + packsHTML + '</div>' +
      '<div class="lwcw-wheel-zone">' +
      '<div class="lwcw-wheel-wrap">' +
      '<div class="lwcw-pointer"></div>' +
      buildWheelSVG() +
      '</div>' +
      '<div class="lwcw-info">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span class="font-hud" style="font-size:15px;font-weight:900;">SPIN WHEEL</span>' +
      '<span style="background:#00a84f;color:#031f10;font-size:9px;font-weight:900;padding:1px 7px;">7 SLOTS</span></div>' +
      '<div id="lwcw-spin-status" style="font-size:12px;font-weight:900;letter-spacing:0.8px;"></div>' +
      '<div style="font-size:12px;color:#cbd5e1;font-weight:600;line-height:1.35;">Mostly 10 / 15 / 20 Golden C tokens. Rare chance: 2 Guns & 2 Gun Skins!</div>' +
      '<button class="lw-btn-green" id="lwcw-spin-btn" style="width:100%;padding:11px;font-size:13px;">' + esc(t('spin_free')) + '</button>' +
      '</div></div>';

    document.getElementById('lwcw-back').onclick = close;
    document.getElementById('lwcw-spin-btn').onclick = doSpin;

    const pkBtns = root.querySelectorAll('[data-pk]');
    for (let i = 0; i < pkBtns.length; i++) {
      pkBtns[i].onclick = function () {
        sfxUI('locked');
        window.LW.ui.showAlert(t('coming_soon'), 'C TOKENS');
      };
    }

    clearInterval(timerInt);
    updateSpinTimerUI();
    timerInt = setInterval(updateSpinTimerUI, 1000);
  }

  function open(cb) {
    sfxUI('tab');
    onCloseCallback = typeof cb === 'function' ? cb : null;
    render();
  }

  function close() {
    if (isSpinning) return;
    sfxUI('back');
    clearInterval(timerInt);
    clearTimeout(tickTimer);
    timerInt = null;
    const r = document.getElementById('lw-cw-root');
    if (r) r.remove();
    if (onCloseCallback) {
      const fn = onCloseCallback;
      onCloseCallback = null;
      fn();
    }
  }

  window.LW = window.LW || {};
  window.LW.wheel = {
    WHEEL_SLICES: WHEEL_SLICES,
    open: open,
    close: close
  };
})();