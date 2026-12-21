/* ranks_fx.js - Continuous Glowing Rank Line + Live Animated Card Frames */
(function () {
  if (document.getElementById('lw-rkfx-css')) return;
  const s = document.createElement('style');
  s.id = 'lw-rkfx-css';
  s.textContent = [
    '@keyframes rkfxGlow { 0%,100% { filter:brightness(1); } 50% { filter:brightness(1.45); } }',
    '@keyframes rkfxSweep { 0% { transform:translateX(-120%) skewX(-22deg); } 100% { transform:translateX(260%) skewX(-22deg); } }',
    '#lw-ranks-root .lwrk-node { position:relative !important; z-index:2 !important; }',
    '#lw-ranks-root .lwrk-hex-ring { position:relative !important; z-index:3 !important; }',
    '#lw-ranks-root .lwrk-line { position:absolute !important; top:70px !important; left:50% !important; width:100% !important; height:4px !important; background:rgba(148,163,184,0.22) !important; margin:0 !important; z-index:1 !important; overflow:hidden !important; }',
    '#lw-ranks-root .lwrk-line-fill { height:100%; animation:rkfxGlow 1.7s infinite; transition:width 0.5s ease; }',
    '#lw-ranks-root .lwrk-prev-frame { border:2px solid #38bdf8 !important; box-shadow:0 0 22px rgba(56,189,248,0.35), inset 0 0 18px rgba(15,23,42,0.85) !important; overflow:hidden !important; animation:rkfxGlow 2.3s infinite !important; }',
    '#lw-ranks-root .lwrk-prev-frame::after { content:""; position:absolute; top:0; bottom:0; left:0; width:38%; background:linear-gradient(90deg,transparent,rgba(255,255,255,0.2),transparent); pointer-events:none; animation:rkfxSweep 2.8s infinite; z-index:5; }'
  ].join('\n');
  document.head.appendChild(s);

  const THRESHOLDS =;
  const COLORS = ['#f97316', '#06b6d4', '#c084fc', '#10b981', '#facc15'];

  function upgradeRankUI() {
    const root = document.getElementById('lw-ranks-root');
    if (!root) return;
    const wins = parseInt(localStorage.getItem('lw_wins') || '0', 10) || 0;
    const nodes = root.querySelectorAll('.lwrk-node');
    nodes.forEach(function (node, idx) {
      if (idx >= nodes.length - 1) return;
      let line = node.querySelector('.lwrk-line');
      if (!line && node.nextElementSibling && node.nextElementSibling.classList.contains('lwrk-line')) {
        line = node.nextElementSibling;
        node.appendChild(line);
      }
      if (!line) return;
      const curW = THRESHOLDS[idx] || 0;
      const nxtW = THRESHOLDS[idx + 1] || 50;
      const pct = wins >= nxtW ? 100 : (wins > curW ? Math.max(12, Math.round(((wins - curW) / (nxtW - curW)) * 100)) : (idx === 0 ? 15 : 0));
      let fill = line.querySelector('.lwrk-line-fill');
      if (!fill) {
        fill = document.createElement('div');
        fill.className = 'lwrk-line-fill';
        line.appendChild(fill);
      }
      fill.style.width = pct + '%';
      fill.style.background = 'linear-gradient(90deg,' + COLORS[idx] + ',' + COLORS[idx + 1] + ')';
      fill.style.boxShadow = '0 0 12px ' + COLORS[idx];
    });
  }

  setInterval(upgradeRankUI, 250);
})();
