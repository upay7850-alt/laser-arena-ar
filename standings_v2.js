/* standings_v2.js - SOLO & SQUADS Top 50 Leaderboard w/ Real Gun Icons, FIND ME, REFRESH, Elastic & Supabase Hook */
(function () {
  let standMode = 'SOLO';
  let customDataProvider = null; // Future Supabase async provider: function(mode) => Promise<Array>
  let remoteCache = { SOLO: null, SQUADS: null };
  let isRefreshing = false;

  const FALLBACK_SOLO = [
    { name: 'FX VANSH 08', weapon: 'kodiak',  flag: '🇮🇳', score: 200 },
    { name: 'HIYO',        weapon: 'caracal', flag: '🇰🇷', score: 200 },
    { name: 'INAM',        weapon: 'rattler', flag: '🇧🇩', score: 200 },
    { name: 'KSZENX',      weapon: 'viper',   flag: '🇹🇷', score: 200 },
    { name: 'MATEEN.01',   weapon: 'gepard',  flag: '🇮🇶', score: 200 },
    { name: 'NOPEEE',      weapon: 'kodiak',  flag: '🇯🇵', score: 196 },
    { name: 'SOTTAKUN',    weapon: 'rattler', flag: '🇯🇵', score: 192 },
    { name: 'SHADOW_IND',  weapon: 'squall',  flag: '🇮🇳', score: 185 },
    { name: 'VIPER_X',     weapon: 'locust',  flag: '🇺🇸', score: 178 },
    { name: 'NOVA_AR',     weapon: 'hornet',  flag: '🇬🇧', score: 171 },
    { name: 'ARJUN_OP',    weapon: 'caracal', flag: '🇮🇳', score: 164 },
    { name: 'KYRO_99',     weapon: 'onyx',    flag: '🇩🇪', score: 158 },
    { name: 'ZAIN_TAG',    weapon: 'rattler', flag: '🇦🇪', score: 150 },
    { name: 'ROHIT_AR',    weapon: 'kodiak',  flag: '🇮🇳', score: 142 },
    { name: 'BLAZE_BR',    weapon: 'locust',  flag: '🇧🇷', score: 136 },
    { name: 'MIKE_LASER',  weapon: 'squall',  flag: '🇺🇸', score: 129 },
    { name: 'SORA_JP',     weapon: 'hornet',  flag: '🇯🇵', score: 122 },
    { name: 'KABIR_77',    weapon: 'viper',   flag: '🇮🇳', score: 114 },
    { name: 'ELITE_TR',    weapon: 'caracal', flag: '🇹🇷', score: 108 },
    { name: 'MAX_DE',      weapon: 'gepard',  flag: '🇩🇪', score: 96 },
    { name: 'DEV_GAMER',   weapon: 'kodiak',  flag: '🇮🇳', score: 88 },
    { name: 'TANGO_MX',    weapon: 'rattler', flag: '🇲🇽', score: 76 },
    { name: 'ACE_TH',      weapon: 'hornet',  flag: '🇹🇭', score: 65 },
    { name: 'RYU_ID',      weapon: 'squall',  flag: '🇮🇩', score: 54 },
    { name: 'VEX_FR',      weapon: 'viper',   flag: '🇫🇷', score: 42 },
    { name: 'KIRA_IT',     weapon: 'gepard',  flag: '🇮🇹', score: 31 },
    { name: 'ANIL_WAR',    weapon: 'onyx',    flag: '🇮🇳', score: 22 },
    { name: 'PULSE_RU',    weapon: 'locust',  flag: '🇷🇺', score: 15 },
    { name: 'ZEUS_CN',     weapon: 'rattler', flag: '🇨🇳', score: 9 },
    { name: 'ROOKIE_01',   weapon: 'viper',   flag: '🇺🇸', score: 5 }
  ];

  const FALLBACK_SQUADS = [
    { name: 'SHR8',           weapon: 'caracal', flag: '🇸🇦', score: 248 },
    { name: 'LBY0303',        weapon: 'locust',  flag: '🇹🇼', score: 234 },
    { name: 'SHIVAM',         weapon: 'kodiak',  flag: '🇮🇳', score: 226 },
    { name: 'AJAY_FITNESS',   weapon: 'rattler', flag: '🇮🇳', score: 221 },
    { name: 'MYSTERIO',       weapon: 'kodiak',  flag: '🇮🇳', score: 218 },
    { name: 'BARKI',          weapon: 'rattler', flag: '🇲🇽', score: 208 },
    { name: 'VIKRAM_OP',      weapon: 'caracal', flag: '🇮🇳', score: 195 },
    { name: 'GHOST_SQUAD',    weapon: 'squall',  flag: '🇺🇸', score: 184 },
    { name: 'NIGHT_OWL',      weapon: 'hornet',  flag: '🇬🇧', score: 176 },
    { name: 'RAHUL_AR',       weapon: 'gepard',  flag: '🇮🇳', score: 162 },
    { name: 'FALCON_AE',      weapon: 'kodiak',  flag: '🇦🇪', score: 154 },
    { name: 'KAGE_JP',        weapon: 'locust',  flag: '🇯🇵', score: 145 },
    { name: 'THOR_BR',        weapon: 'squall',  flag: '🇧🇷', score: 138 },
    { name: 'AMAN_PRO',       weapon: 'rattler', flag: '🇮🇳', score: 125 },
    { name: 'CYBER_TR',       weapon: 'hornet',  flag: '🇹🇷', score: 112 },
    { name: 'DRIFT_DE',       weapon: 'viper',   flag: '🇩🇪', score: 98 },
    { name: 'LUNA_FR',        weapon: 'onyx',    flag: '🇫🇷', score: 86 },
    { name: 'TIGER_TH',       weapon: 'gepard',  flag: '🇹🇭', score: 74 },
    { name: 'SUNNY_IN',       weapon: 'kodiak',  flag: '🇮🇳', score: 62 },
    { name: 'STORM_ID',       weapon: 'rattler', flag: '🇮🇩', score: 50 },
    { name: 'NEO_RU',         weapon: 'locust',  flag: '🇷🇺', score: 38 },
    { name: 'MARCO_IT',       weapon: 'squall',  flag: '🇮🇹', score: 26 },
    { name: 'KAI_CN',         weapon: 'viper',   flag: '🇨🇳', score: 16 },
    { name: 'MAX_99',         weapon: 'onyx',    flag: '🇺🇸', score: 8 },
    { name: 'ZERO_TAG',       weapon: 'viper',   flag: '🇮🇳', score: 3 }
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

  function injectCSS() {
    if (document.getElementById('lw-standings-v2-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-standings-v2-css';
    s.textContent = [
      '.lwst-wrap { flex:1; display:flex; flex-direction:column; min-height:0; gap:8px; padding-top:4px; }',
      '.lwst-bar { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-shrink:0; }',
      '.lwst-list { flex:1; min-height:0; display:flex; flex-direction:column; gap:6px; padding-right:6px; padding-bottom:16px; }',
      '.lwst-row { display:grid; grid-template-columns:42px 86px 1fr 44px 78px; align-items:center; gap:10px; background:rgba(13,31,62,0.86); border:1px solid rgba(148,163,184,0.2); border-left:3px solid rgba(56,189,248,0.45); padding:5px 14px; min-height:46px; clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%); }',
      '.lwst-row.top3 { border-left-color:#00e676; background:linear-gradient(90deg,rgba(6,78,59,0.42),rgba(13,31,62,0.88)); }',
      '.lwst-row.me { border:1.5px solid #00e676; border-left:4px solid #00e676; background:linear-gradient(90deg,rgba(0,168,79,0.28),rgba(13,31,62,0.92)); }',
      '.lwst-row.pulse { box-shadow:0 0 18px rgba(0,230,118,0.75); }',
      '.lwst-gun { width:78px; height:32px; display:flex; align-items:center; justify-content:center; }',
      '.lwst-gun svg { width:100%; max-height:32px; }',
      '.lwst-rank { font-family:var(--lw-font-hud); font-size:15px; font-weight:900; text-align:center; }',
      '.lwst-score { font-family:var(--lw-font-hud); font-size:15px; font-weight:900; text-align:right; color:#ffffff; }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function attachElasticY(el) {
    if (!el) return;
    let startY = 0;
    let pull = 0;
    let active = false;
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      pull = 0;
      active = false;
      el.style.transition = 'none';
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      const atT = el.scrollTop <= 0;
      const atB = Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight;
      if ((atT && dy > 0) || (atB && dy < 0)) {
        active = true;
        const sign = dy < 0 ? -1 : 1;
        const ad = Math.abs(dy);
        pull = sign * (ad * 0.42) / (1 + ad * 0.0025);
        el.style.transform = 'translate3d(0,' + pull + 'px,0)';
      } else if (active) {
        pull = 0;
        el.style.transform = 'translate3d(0,0,0)';
        active = false;
      }
    }, { passive: true });
    function snap() {
      if (!active && pull === 0) return;
      el.style.transition = 'transform 0.44s cubic-bezier(0.22,1.35,0.36,1)';
      el.style.transform = 'translate3d(0,0,0)';
      pull = 0;
      active = false;
    }
    el.addEventListener('touchend', snap, { passive: true });
    el.addEventListener('touchcancel', snap, { passive: true });
  }

  function buildRankedRows() {
    const st = window.LW.state;
    const base = remoteCache[standMode] || (standMode === 'SOLO' ? FALLBACK_SOLO : FALLBACK_SQUADS);
    const list = base.map(function (p) { return Object.assign({}, p, { isMe: false }); });

    const myScore = standMode === 'SOLO' ? (st.soloBestWave || 1) : (st.wins || 0);
    const meRow = {
      name: st.name.toUpperCase(),
      weapon: st.equippedWeapon || 'viper',
      finish: window.LW.getGunFinish ? window.LW.getGunFinish(st.equippedWeapon) : 'FACTORY',
      flag: '🇮🇳',
      score: myScore,
      isMe: true
    };
    list.push(meRow);
    list.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.isMe ? -1 : 1;
    });
    return list;
  }

  function renderInto(container) {
    injectCSS();
    const W = window.LW.weapons;
    const rows = buildRankedRows();
    const subLbl = standMode === 'SOLO' ? (t('best_wave') + '  /  TOP 50') : (t('wins').toUpperCase() + '  /  TOP 50');

    const rowsHTML = rows.slice(0, 50).map(function (p, i) {
      const rank = i + 1;
      const gunHTML = W ? W.getWeaponSVG(p.weapon || 'viper', { finish: p.finish || 'FACTORY', charm: null }) : '';
      const scoreTxt = standMode === 'SOLO' ? ('W' + p.score) : String(p.score);
      const cls = 'lwst-row ' + (p.isMe ? 'me' : (rank <= 3 ? 'top3' : ''));
      const rankColor = rank <= 3 ? '#00e676' : (p.isMe ? '#00e676' : '#e2e8f0');

      return (
        '<div class="' + cls + '" ' + (p.isMe ? 'id="lwst-my-row"' : '') + '>' +
        '<div class="lwst-rank" style="color:' + rankColor + ';">' + rank + '</div>' +
        '<div class="lwst-gun">' + gunHTML + '</div>' +
        '<div style="font-size:15px;font-weight:900;letter-spacing:0.6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
        (p.isMe ? '<span style="color:#00e676;margin-right:6px;">YOU</span>' : '') + esc(p.name) + '</div>' +
        '<div style="font-size:20px;text-align:center;">' + esc(p.flag || '🌍') + '</div>' +
        '<div class="lwst-score">' + esc(scoreTxt) + '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="lwst-wrap">' +
      '<div class="lwst-bar">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<button class="' + (standMode === 'SOLO' ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwst-solo" style="padding:6px 16px;font-size:11px;">' + esc(t('solo')) + '</button>' +
      '<button class="' + (standMode === 'SQUADS' ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwst-squads" style="padding:6px 16px;font-size:11px;">' + esc(t('squads')) + '</button>' +
      '<span style="font-size:11px;font-weight:900;color:#cbd5e1;letter-spacing:1px;margin-left:8px;">' + esc(subLbl) + '</span>' +
      '</div>' +
      '<div style="display:flex;gap:8px;">' +
      '<button class="lw-btn-dark" id="lwst-find" style="padding:6px 14px;font-size:11px;">' + esc(t('find_me')) + '</button>' +
      '<button class="lw-btn-dark" id="lwst-ref" style="padding:6px 14px;font-size:11px;">' + (isRefreshing ? '...' : esc(t('refresh'))) + '</button>' +
      '</div></div>' +
      '<div class="lwst-list lw-scroll-y" id="lwst-scroll">' + rowsHTML + '</div>' +
      '</div>';

    document.getElementById('lwst-solo').onclick = function () {
      sfxUI('tab');
      standMode = 'SOLO';
      renderInto(container);
    };
    document.getElementById('lwst-squads').onclick = function () {
      sfxUI('tab');
      standMode = 'SQUADS';
      renderInto(container);
    };
    document.getElementById('lwst-find').onclick = function () {
      sfxUI('tip');
      const me = document.getElementById('lwst-my-row');
      if (me) {
        me.scrollIntoView({ behavior: 'smooth', block: 'center' });
        me.classList.add('pulse');
        setTimeout(function () { me.classList.remove('pulse'); }, 1400);
      }
    };
    document.getElementById('lwst-ref').onclick = async function () {
      sfxUI('forward');
      if (customDataProvider) {
        isRefreshing = true;
        renderInto(container);
        try {
          const fetched = await customDataProvider(standMode);
          if (Array.isArray(fetched)) remoteCache[standMode] = fetched;
        } catch (e) {}
        isRefreshing = false;
      }
      renderInto(container);
    };

    attachElasticY(document.getElementById('lwst-scroll'));
  }

  function setDataProvider(asyncFn) {
    if (typeof asyncFn === 'function') customDataProvider = asyncFn;
  }

  window.LW = window.LW || {};
  window.LW.standings = {
    renderInto: renderInto,
    setDataProvider: setDataProvider
  };
})();