/* coins_wheel.js - Laser Arena AR v4.0.0 (Async Server-Verified Gift Code Redeem w/ Double-Tap Lock, Synced PBR Skin Slices & Safe Reward Check) */
(function () {
  let isSpinning = false;
  let redeemingGift = false;
  let currentDeg = 0;
  let timerInt = null;
  let tickTimer = null;
  let onCloseCallback = null;

  const SLICE_COUNT = 7;
  const SLICE_DEG = 360 / SLICE_COUNT;

  const WHEEL_SLICES = [
    { id: 'c10',      label: '10 C',    sub: 'TOKENS', type: 'COINS',  val: 10,                  weight: 36,  bg: '#1e3a8a', accent: '#facc15' },
    { id: 'blitz5',   label: 'BLITZ-5', sub: 'SMG',    type: 'WEAPON', val: 'blitz5',            weight: 3,   bg: '#065f46', accent: '#4ade80' },
    { id: 'c15',      label: '15 C',    sub: 'TOKENS', type: 'COINS',  val: 15,                  weight: 30,  bg: '#1d4ed8', accent: '#fde047' },
    { id: 'carbon',   label: 'CARBON',  sub: 'SKIN',   type: 'SKIN',   val: 'CARBON_WEAVE',      weight: 3.5, bg: '#581c87', accent: '#c084fc' },
    { id: 'c20',      label: '20 C',    sub: 'TOKENS', type: 'COINS',  val: 20,                  weight: 21,  bg: '#0f2942', accent: '#facc15' },
    { id: 'voltex',   label: 'VOLTEX',  sub: 'SMG',    type: 'WEAPON', val: 'voltex',            weight: 2.5, bg: '#7c2d12', accent: '#fb923c' },
    { id: 'splinter', label: 'CAMO',    sub: 'SKIN',   type: 'SKIN',   val: 'TACTICAL_SPLINTER', weight: 4,   bg: '#0e7490', accent: '#67e8f9' }
  ];

  const TOKEN_OPTIONS = [
    { id: 'ad50',  amount: '50',    tag: 'WATCH AD', sub: '15–30 SEC VIDEO', btn: 'WATCH AD',  isAd: true },
    { id: 'c100',  amount: '100',   tag: 'STARTER',  sub: 'COMING SOON',     btn: '₹110.00',   isAd: false },
    { id: 'c500',  amount: '500',   tag: 'POPULAR',  sub: 'COMING SOON',     btn: '₹450.00',   isAd: false },
    { id: 'c600',  amount: '600',   tag: 'VALUE',    sub: 'COMING SOON',     btn: '₹550.00',   isAd: false },
    { id: 'c1200', amount: '1,200', tag: 'ELITE',    sub: 'COMING SOON',     btn: '₹1,100.00', isAd: false }
  ];

  function t(k) {
    return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k;
  }

  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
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
      const lx = (cx + (r * 0.65) * Math.cos(labelRad)).toFixed(2);
      const ly = (cy + (r * 0.65) * Math.sin(labelRad)).toFixed(2);
      const textRot = (midDeg + 90).toFixed(2);
      const fSize = sl.label.length >= 6 ? '11.5' : '13';

      wedges +=
        '<path d="' + d + '" fill="' + sl.bg + '" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>' +
        '<path d="' + d + '" fill="none" stroke="' + sl.accent + '" stroke-width="1.2" opacity="0.5"/>' +
        '<g transform="translate(' + lx + ',' + ly + ') rotate(' + textRot + ')">' +
        '<text x="0" y="-4" text-anchor="middle" fill="' + sl.accent + '" font-family="Orbitron,Rajdhani,sans-serif" font-size="' + fSize + '" font-weight="900">' + esc(sl.label) + '</text>' +
        '<text x="0" y="10" text-anchor="middle" fill="#e2e8f0" font-family="Rajdhani,sans-serif" font-size="9" font-weight="800" letter-spacing="0.8">' + esc(sl.sub) + '</text>' +
        '</g>';
    }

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
      '#lw-cw-root { position:absolute; inset:0; z-index:42; display:flex; flex-direction:column; padding:8px 16px 10px; overflow:hidden; background:linear-gradient(145deg,#041028 0%,#0b2450 56%,#061329 100%); box-sizing:border-box; }',
      '.lwcw-top { display:flex; justify-content:space-between; align-items:center; flex-shrink:0; margin-bottom:6px; position:relative; z-index:2; }',
      '.lwcw-packs { display:grid; grid-template-columns:repeat(5,1fr); gap:8px; flex-shrink:0; position:relative; z-index:2; margin-bottom:6px; }',
      '.lwcw-pack { background:rgba(14,34,68,0.92); border:1px solid rgba(148,163,184,0.28); padding:5px 7px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:3px; clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%); }',
      '.lwcw-pack.ad { border-color:rgba(0,230,118,0.65); background:linear-gradient(180deg,rgba(6,78,59,0.75),rgba(10,28,54,0.92)); }',
      '.lwcw-wheel-zone { flex:1; min-height:0; display:flex; align-items:center; justify-content:space-between; gap:clamp(14px,3vw,34px); padding:8px clamp(6px,2vw,20px) 2px; position:relative; z-index:2; overflow:hidden; box-sizing:border-box; }',
      '.lwcw-wheel-slot { flex:1 1 46%; min-width:0; height:100%; display:flex; align-items:center; justify-content:center; padding-left:clamp(0px,2vw,20px); box-sizing:border-box; }',
      '.lwcw-wheel-wrap { position:relative; height:100%; max-height:min(272px,calc(100% - 4px)); max-width:min(44vw,272px); aspect-ratio:1/1; flex-shrink:0; filter:drop-shadow(0 12px 26px rgba(0,0,0,0.68)); }',
      '.lwcw-pointer { position:absolute; top:-6px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:10px solid transparent; border-right:10px solid transparent; border-top:17px solid #facc15; z-index:5; filter:drop-shadow(0 2px 6px rgba(0,0,0,0.85)); }',
      '.lwcw-right-col { flex:0 0 auto; display:flex; flex-direction:column; gap:7px; width:min(342px,49vw); min-width:230px; max-height:100%; justify-content:center; margin-left:auto; margin-right:clamp(0px,1vw,10px); box-sizing:border-box; }',
      '.lwcw-info { display:flex; flex-direction:column; gap:4px; background:rgba(12,28,56,0.9); border:1px solid rgba(56,189,248,0.34); padding:8px 12px; clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%); box-sizing:border-box; }',
      '.lwcw-gift-card { display:flex; flex-direction:column; gap:5px; background:linear-gradient(135deg,rgba(14,36,74,0.96),rgba(19,25,62,0.94)); border:1.5px solid #38bdf8; box-shadow:0 0 18px rgba(56,189,248,0.28), inset 0 0 14px rgba(250,204,21,0.08); padding:8px 11px; border-radius:6px; box-sizing:border-box; }',
      '.lwcw-gift-row { display:flex; align-items:stretch; gap:7px; }',
      '.lwcw-gift-inp { flex:1; min-width:0; background:#041028; border:1.5px solid #22d3ee; border-radius:4px; color:#fef08a; font-family:Orbitron,Rajdhani,sans-serif; font-size:12.5px; font-weight:800; letter-spacing:1.3px; text-transform:uppercase; padding:6px 9px; outline:none; box-shadow:0 0 12px rgba(34,211,238,0.36), inset 0 0 8px rgba(56,189,248,0.16); user-select:text; -webkit-user-select:text; transition:border-color 0.15s, box-shadow 0.15s; }',
      '.lwcw-gift-inp:focus { border-color:#facc15; box-shadow:0 0 16px rgba(250,204,21,0.55), inset 0 0 10px rgba(250,204,21,0.2); }',
      '.lwcw-gift-inp::placeholder { color:rgba(148,163,184,0.72); font-size:10.5px; letter-spacing:0.7px; }',
      '.lwcw-gift-btn { flex-shrink:0; border:1.5px solid #fde047; border-radius:4px; background:linear-gradient(135deg,#f59e0b 0%,#ec4899 52%,#8b5cf6 100%); color:#ffffff; font-family:Orbitron,Rajdhani,sans-serif; font-style:italic; font-size:11px; font-weight:900; letter-spacing:0.9px; padding:0 13px; cursor:pointer; text-shadow:0 1px 3px rgba(0,0,0,0.65); box-shadow:0 0 14px rgba(236,72,153,0.45); transition:transform 0.1s, filter 0.1s; }',
      '.lwcw-gift-btn:disabled { opacity:0.65; cursor:wait; }',
      '.lwcw-gift-btn:active { transform:scale(0.94); filter:brightness(1.12); }'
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

  function syncCoinCounters() {
    const curCoins = String(window.LW.getCoins());
    const balEl = document.getElementById('lwcw-bal');
    if (balEl) balEl.textContent = curCoins;
    const hudEl = document.getElementById('hud-coins');
    if (hudEl) hudEl.textContent = curCoins;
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
      void svgEl.getBoundingClientRect();
      svgEl.style.transform = 'rotate(' + targetDeg.toFixed(2) + 'deg)';
    }

    currentDeg = targetDeg;
    scheduleTicks();

    setTimeout(function () {
      isSpinning = false;
      clearTimeout(tickTimer);
      sfxUI('wheel_win');

      const res = window.LW.grantReward({ type: winSlice.type, val: winSlice.val }) || {};
      syncCoinCounters();
      updateSpinTimerUI();

      let msg = '';
      if (winSlice.type === 'COINS') {
        msg = 'You won ' + winSlice.val + ' Golden C Tokens!';
      } else if (res.duplicate) {
        msg = 'You rolled ' + winSlice.label + ' (already owned) → +' + (res.bonusCoins || 30) + ' C bonus!';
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

  async function handleRedeemGift() {
    if (redeemingGift) return;
    const inp = document.getElementById('lwcw-gift-inp');
    const btn = document.getElementById('lwcw-gift-btn');
    const msgEl = document.getElementById('lwcw-gift-msg');
    if (!inp) return;

    if (!window.LW || !window.LW.giftCodes || typeof window.LW.giftCodes.redeem !== 'function') {
      sfxUI('locked');
      if (msgEl) {
        msgEl.style.color = '#f87171';
        msgEl.textContent = 'Gift Code module load nahi hua!';
      }
      return;
    }

    redeemingGift = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '...';
    }
    if (msgEl) {
      msgEl.style.color = '#7dd3fc';
      msgEl.textContent = 'जाँच हो रही है...';
    }

    try {
      const res = await window.LW.giftCodes.redeem(inp.value);
      if (!document.getElementById('lw-cw-root')) return;

      if (res && res.ok) {
        sfxUI('wheel_win');
        inp.value = '';
        syncCoinCounters();
        if (msgEl) {
          msgEl.style.color = '#00e676';
          msgEl.textContent = '✓ ' + res.msg;
        }
        window.LW.ui.showAlert(res.msg, res.title || 'GIFT CLAIMED!');
      } else {
        sfxUI('locked');
        const errMsg = (res && res.msg) ? res.msg : 'Gift Code क्लेम नहीं हो सका।';
        if (msgEl) {
          msgEl.style.color = '#f87171';
          msgEl.textContent = '✕ ' + errMsg;
        }
      }
    } catch (e) {
      sfxUI('locked');
      if (msgEl && document.getElementById('lw-cw-root')) {
        msgEl.style.color = '#f87171';
        msgEl.textContent = '✕ सर्वर से संपर्क नहीं हो पाया।';
      }
    } finally {
      redeemingGift = false;
      if (btn && document.body.contains(btn)) {
        btn.disabled = false;
        btn.textContent = 'CLAIM';
      }
    }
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
        '<span class="font-hud" style="font-size:15px;font-weight:900;color:#fef08a;">' + esc(pk.amount) + '</span></div>' +
        '<div style="font-size:8.5px;color:#cbd5e1;font-weight:700;">' + esc(pk.sub) + '</div>' +
        '<button class="' + (pk.isAd ? 'lw-btn-green' : 'lw-btn-blue') + '" data-pk="' + pk.id + '" style="width:100%;padding:4px 4px;font-size:10px;">' + esc(pk.btn) + '</button>' +
        '</div>'
      );
    }).join('');

    root.innerHTML =
      '<div class="lw-city-bg" style="opacity:0.4;"></div>' +
      '<div class="lwcw-top">' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<button class="lw-back-btn" id="lwcw-back">&lt;</button>' +
      '<div class="font-hud" style="font-size:18px;font-weight:900;">GET <span style="color:#facc15;">C</span> TOKENS</div>' +
      '</div>' +
      '<div class="lw-coin-pill">' + coinBadge('') + '<span class="lw-coin-val" id="lwcw-bal">' + st.coins + '</span></div>' +
      '</div>' +
      '<div class="lwcw-packs">' + packsHTML + '</div>' +
      '<div class="lwcw-wheel-zone">' +
      '<div class="lwcw-wheel-slot">' +
      '<div class="lwcw-wheel-wrap">' +
      '<div class="lwcw-pointer"></div>' +
      buildWheelSVG() +
      '</div></div>' +
      '<div class="lwcw-right-col">' +
      '<div class="lwcw-info">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span class="font-hud" style="font-size:13.5px;font-weight:900;">SPIN WHEEL</span>' +
      '<span style="background:#00a84f;color:#031f10;font-size:9px;font-weight:900;padding:1px 7px;">7 SLOTS</span></div>' +
      '<div id="lwcw-spin-status" style="font-size:10.5px;font-weight:900;letter-spacing:0.8px;"></div>' +
      '<div style="font-size:10.5px;color:#cbd5e1;font-weight:600;line-height:1.25;">10 / 15 / 20 C tokens. Rare: BLITZ-5, VOLTEX &amp; 2 PBR Skins!</div>' +
      '<button class="lw-btn-green" id="lwcw-spin-btn" style="width:100%;padding:7px;font-size:11.5px;">' + esc(t('spin_free')) + '</button>' +
      '</div>' +
      '<div class="lwcw-gift-card" data-no-fs="1">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span class="font-hud" style="font-size:11.5px;font-weight:900;color:#fde047;">🎁 GIFT CODE</span>' +
      '<span style="font-size:9px;font-weight:900;color:#67e8f9;letter-spacing:0.7px;">REDEEM REWARD</span></div>' +
      '<div class="lwcw-gift-row">' +
      '<input id="lwcw-gift-inp" class="lwcw-gift-inp" data-no-fs="1" maxlength="24" placeholder="ENTER GIFT CODE" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" />' +
      '<button id="lwcw-gift-btn" class="lwcw-gift-btn" data-no-fs="1">CLAIM</button>' +
      '</div>' +
      '<div id="lwcw-gift-msg" style="font-size:10px;font-weight:800;min-height:12px;color:#94a3b8;">कोड डालकर CLAIM दबाएँ — सीधे C/स्किन/इमोट/गन पाएं!</div>' +
      '</div>' +
      '</div></div>';

    document.getElementById('lwcw-back').onclick = close;
    document.getElementById('lwcw-spin-btn').onclick = doSpin;

    const giftInp = document.getElementById('lwcw-gift-inp');
    const giftBtn = document.getElementById('lwcw-gift-btn');
    if (giftBtn) giftBtn.onclick = handleRedeemGift;
    if (giftInp) {
      giftInp.addEventListener('focus', function () {
        try {
          if (document.fullscreenElement && screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(function () {});
          }
        } catch (e) {}
      });
      giftInp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleRedeemGift();
        }
      });
    }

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