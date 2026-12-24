/* standings_v2.js - Laser Arena AR v4.0.0 (Live Supabase Auto-Fetch Leaderboard, Self-Row Dedupe by UID, 7 Active Guns & Reusable 2-Sided Match Scoreboard Preserved) */
(function () {
  let standMode = 'SOLO';
  let customDataProvider = null;
  let remoteCache = { SOLO: null, SQUADS: null };
  let remoteFetchedAt = { SOLO: 0, SQUADS: 0 };
  let isRefreshing = false;

  const FALLBACK_SOLO = [
    { name: 'FX VANSH 08', weapon: 'kronos',  flag: '🇮🇳', score: 200 },
    { name: 'HIYO',        weapon: 'swarm40', flag: '🇰🇷', score: 200 },
    { name: 'INAM',        weapon: 'kronos',  flag: '🇧🇩', score: 200 },
    { name: 'KSZENX',      weapon: 'spark9',  flag: '🇹🇷', score: 200 },
    { name: 'MATEEN.01',   weapon: 'blitz5',  flag: '🇮🇶', score: 200 },
    { name: 'NOPEEE',      weapon: 'breaker', flag: '🇯🇵', score: 196 },
    { name: 'SOTTAKUN',    weapon: 'kronos',  flag: '🇯🇵', score: 192 },
    { name: 'SHADOW_IND',  weapon: 'breaker', flag: '🇮🇳', score: 185 },
    { name: 'SPARK_X',     weapon: 'swarm40', flag: '🇺🇸', score: 178 },
    { name: 'NOVA_AR',     weapon: 'voltex',  flag: '🇬🇧', score: 171 },
    { name: 'ARJUN_OP',    weapon: 'voltex',  flag: '🇮🇳', score: 164 },
    { name: 'KYRO_99',     weapon: 'magno8',  flag: '🇩🇪', score: 158 },
    { name: 'ZAIN_TAG',    weapon: 'kronos',  flag: '🇦🇪', score: 150 },
    { name: 'ROHIT_AR',    weapon: 'swarm40', flag: '🇮🇳', score: 142 },
    { name: 'BLAZE_BR',    weapon: 'swarm40', flag: '🇧🇷', score: 136 },
    { name: 'MIKE_LASER',  weapon: 'breaker', flag: '🇺🇸', score: 129 },
    { name: 'SORA_JP',     weapon: 'voltex',  flag: '🇯🇵', score: 122 },
    { name: 'KABIR_77',    weapon: 'spark9',  flag: '🇮🇳', score: 114 },
    { name: 'ELITE_TR',    weapon: 'breaker', flag: '🇹🇷', score: 108 },
    { name: 'MAX_DE',      weapon: 'blitz5',  flag: '🇩🇪', score: 96 },
    { name: 'DEV_GAMER',   weapon: 'kronos',  flag: '🇮🇳', score: 88 },
    { name: 'TANGO_MX',    weapon: 'kronos',  flag: '🇲🇽', score: 76 },
    { name: 'ACE_TH',      weapon: 'voltex',  flag: '🇹🇭', score: 65 },
    { name: 'RYU_ID',      weapon: 'breaker', flag: '🇮🇩', score: 54 },
    { name: 'VEX_FR',      weapon: 'spark9',  flag: '🇫🇷', score: 42 },
    { name: 'KIRA_IT',     weapon: 'blitz5',  flag: '🇮🇹', score: 31 },
    { name: 'ANIL_WAR',    weapon: 'magno8',  flag: '🇮🇳', score: 22 },
    { name: 'PULSE_RU',    weapon: 'swarm40', flag: '🇷🇺', score: 15 },
    { name: 'ZEUS_CN',     weapon: 'kronos',  flag: '🇨🇳', score: 9 },
    { name: 'ROOKIE_01',   weapon: 'spark9',  flag: '🇺🇸', score: 5 }
  ];

  const FALLBACK_SQUADS = [
    { name: 'SHR8',         weapon: 'kronos',  flag: '🇸🇦', score: 248 },
    { name: 'LBY0303',      weapon: 'swarm40', flag: '🇹🇼', score: 234 },
    { name: 'SHIVAM',       weapon: 'breaker', flag: '🇮🇳', score: 226 },
    { name: 'AJAY_FITNESS', weapon: 'kronos',  flag: '🇮🇳', score: 221 },
    { name: 'MYSTERIO',     weapon: 'voltex',  flag: '🇮🇳', score: 218 },
    { name: 'BARKI',        weapon: 'kronos',  flag: '🇲🇽', score: 208 },
    { name: 'VIKRAM_OP',    weapon: 'swarm40', flag: '🇮🇳', score: 195 },
    { name: 'GHOST_SQUAD',  weapon: 'breaker', flag: '🇺🇸', score: 184 },
    { name: 'NIGHT_OWL',    weapon: 'voltex',  flag: '🇬🇧', score: 176 },
    { name: 'RAHUL_AR',     weapon: 'blitz5',  flag: '🇮🇳', score: 162 },
    { name: 'FALCON_AE',    weapon: 'kronos',  flag: '🇦🇪', score: 154 },
    { name: 'KAGE_JP',      weapon: 'swarm40', flag: '🇯🇵', score: 145 },
    { name: 'THOR_BR',      weapon: 'breaker', flag: '🇧🇷', score: 138 },
    { name: 'AMAN_PRO',     weapon: 'kronos',  flag: '🇮🇳', score: 125 },
    { name: 'CYBER_TR',     weapon: 'voltex',  flag: '🇹🇷', score: 112 },
    { name: 'DRIFT_DE',     weapon: 'spark9',  flag: '🇩🇪', score: 98 },
    { name: 'LUNA_FR',      weapon: 'magno8',  flag: '🇫🇷', score: 86 },
    { name: 'TIGER_TH',     weapon: 'blitz5',  flag: '🇹🇭', score: 74 },
    { name: 'SUNNY_IN',     weapon: 'swarm40', flag: '🇮🇳', score: 62 },
    { name: 'STORM_ID',     weapon: 'kronos',  flag: '🇮🇩', score: 50 },
    { name: 'NEO_RU',       weapon: 'swarm40', flag: '🇷🇺', score: 38 },
    { name: 'MARCO_IT',     weapon: 'breaker', flag: '🇮🇹', score: 26 },
    { name: 'KAI_CN',       weapon: 'spark9',  flag: '🇨🇳', score: 16 },
    { name: 'MAX_99',       weapon: 'magno8',  flag: '🇺🇸', score: 8 },
    { name: 'ZERO_TAG',     weapon: 'spark9',  flag: '🇮🇳', score: 3 }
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

  function getCardMeta(cardId) {
    const R = window.LW && window.LW.ranks;
    if (!R || !Array.isArray(R.TAG_CARDS_LIST)) return null;
    return R.TAG_CARDS_LIST.find(function (c) { return c.id === cardId; }) || R.TAG_CARDS_LIST[0] || null;
  }

  function getEffectMeta(effectId) {
    const R = window.LW && window.LW.ranks;
    if (!R || !Array.isArray(R.TAG_EFFECTS_LIST)) return null;
    return R.TAG_EFFECTS_LIST.find(function (e) { return e.id === effectId; }) || R.TAG_EFFECTS_LIST[0] || null;
  }

  function injectCSS() {
    if (document.getElementById('lw-standings-v2-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-standings-v2-css';
    s.textContent = [
      '.lwst-wrap { flex:1; display:flex; flex-direction:column; min-height:0; gap:8px; padding-top:4px; }',
      '.lwst-bar { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-shrink:0; }',
      '.lwst-list { flex:1; min-height:0; display:flex; flex-direction:column; gap:6px; padding-right:6px; padding-bottom:16px; }',
      '.lwst-row { display:grid; grid-template-columns:42px 86px 1fr 44px 78px; align-items:center; gap:10px; background:rgba(13,31,62,0.86); border:1px solid rgba(148,163,184,0.2); border-left:3px solid rgba(56,189,248,0.45); padding:5px 14px; min-height:46px; cursor:pointer; clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%); }',
      '.lwst-row:active { filter:brightness(1.14); }',
      '.lwst-row.top3 { border-left-color:#00e676; background:linear-gradient(90deg,rgba(6,78,59,0.42),rgba(13,31,62,0.88)); }',
      '.lwst-row.me { border:1.5px solid #00e676; border-left:4px solid #00e676; background:linear-gradient(90deg,rgba(0,168,79,0.28),rgba(13,31,62,0.92)); }',
      '.lwst-row.pulse { box-shadow:0 0 18px rgba(0,230,118,0.75); }',
      '.lwst-gun { width:78px; height:32px; display:flex; align-items:center; justify-content:center; }',
      '.lwst-gun svg { width:100%; max-height:32px; }',
      '.lwst-rank { font-family:var(--lw-font-hud); font-size:15px; font-weight:900; text-align:center; }',
      '.lwst-score { font-family:var(--lw-font-hud); font-size:15px; font-weight:900; text-align:right; color:#ffffff; }',
      '.lwms-overlay { position:fixed; inset:0; z-index:97000; display:flex; align-items:flex-start; justify-content:center; padding-top:clamp(10px,3vh,24px); background:rgba(2,8,23,0.62); backdrop-filter:blur(4px); }',
      '.lwms-panel { width:min(740px,95vw); max-height:84dvh; display:flex; flex-direction:column; gap:8px; background:linear-gradient(160deg,rgba(9,22,48,0.97),rgba(4,12,28,0.98)); border:1.5px solid rgba(56,189,248,0.48); border-radius:10px; padding:10px 14px 12px; box-shadow:0 18px 42px rgba(0,0,0,0.72); animation:lwmsDrop 0.2s cubic-bezier(0.22,1,0.36,1); }',
      '@keyframes lwmsDrop { from { opacity:0; transform:translateY(-18px) scale(0.98); } to { opacity:1; transform:translateY(0) scale(1); } }',
      '.lwms-head { display:flex; align-items:center; justify-content:space-between; gap:10px; border-bottom:1px solid rgba(148,163,184,0.22); padding-bottom:7px; }',
      '.lwms-vs-bar { display:flex; align-items:center; gap:12px; font-family:var(--lw-font-hud); font-weight:900; }',
      '.lwms-score-pill { padding:2px 10px; border-radius:6px; font-size:15px; min-width:30px; text-align:center; }',
      '.lwms-cols { display:grid; grid-template-columns:1fr 1fr; gap:10px; overflow-y:auto; min-height:0; }',
      '.lwms-cols.single { grid-template-columns:1fr; }',
      '.lwms-team-col { display:flex; flex-direction:column; gap:5px; }',
      '.lwms-team-hdr { font-family:var(--lw-font-hud); font-size:10.5px; font-weight:900; letter-spacing:0.9px; padding:3px 8px; border-radius:4px; display:flex; justify-content:space-between; }',
      '.lwms-team-hdr.left { background:rgba(14,165,233,0.18); border-left:3px solid #38bdf8; color:#7dd3fc; }',
      '.lwms-team-hdr.right { background:rgba(244,63,94,0.18); border-left:3px solid #fb7185; color:#fda4af; }',
      '.lwms-prow { position:relative; display:grid; grid-template-columns:46px 1fr auto; align-items:center; gap:8px; padding:5px 9px; border-radius:6px; overflow:hidden; border:1px solid rgba(148,163,184,0.24); background:rgba(12,26,52,0.92); min-height:42px; }',
      '.lwms-prow.me { border-color:#00e676; box-shadow:inset 0 0 12px rgba(0,230,118,0.2); }',
      '.lwms-prow-bg { position:absolute; inset:0; opacity:0.34; pointer-events:none; }',
      '.lwms-prow-gun { position:relative; z-index:2; width:44px; height:24px; display:flex; align-items:center; justify-content:center; }',
      '.lwms-prow-gun svg { width:100%; max-height:24px; }',
      '.lwms-prow-info { position:relative; z-index:2; min-width:0; }',
      '.lwms-prow-name { font-size:12px; font-weight:900; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-shadow:0 1px 4px #000; }',
      '.lwms-prow-sub { font-size:9px; font-weight:800; color:#cbd5e1; letter-spacing:0.4px; }',
      '.lwms-prow-stats { position:relative; z-index:2; display:flex; align-items:center; gap:8px; font-family:var(--lw-font-hud); font-size:11px; font-weight:900; color:#f8fafc; text-shadow:0 1px 3px #000; }',
      '.lwms-stat-chip { display:flex; flex-direction:column; align-items:center; line-height:1.05; min-width:30px; }',
      '.lwms-stat-chip small { font-size:7.5px; color:#94a3b8; font-weight:800; }',
      '.lwms-foot { display:flex; justify-content:flex-end; gap:10px; padding-top:4px; }'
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

  function closeMatchScoreboard() {
    const old = document.getElementById('lw-ms-popup');
    if (old) old.remove();
  }

  function buildPlayerScoreRow(p) {
    const W = window.LW && window.LW.weapons;
    const card = getCardMeta(p.cardId || p.card || 'STANDARD');
    const ef = getEffectMeta(p.effectId || p.effect || 'NONE');
    const gunSVG = W ? W.getWeaponSVG(p.weapon || 'spark9', { finish: p.finish || 'FACTORY', charm: null }) : '';
    const barCol = (ef && ef.barCol) ? ef.barCol : '#38bdf8';
    const showDmg = (p.damage !== undefined && p.damage !== null);
    const showDeaths = (p.deaths !== undefined && p.deaths !== null);

    return (
      '<div class="lwms-prow' + (p.isMe ? ' me' : '') + '" style="border-left:3px solid ' + barCol + ';">' +
      (card ? '<div class="lwms-prow-bg">' + card.art + '</div>' : '') +
      '<div class="lwms-prow-gun">' + gunSVG + '</div>' +
      '<div class="lwms-prow-info">' +
      '<div class="lwms-prow-name">' + (p.isMe ? '<span style="color:#00e676;margin-right:4px;">YOU</span>' : '') + esc(String(p.name || 'PLAYER').toUpperCase()) + '</div>' +
      '<div class="lwms-prow-sub">' + esc(card ? card.name : 'STANDARD') + '</div>' +
      '</div>' +
      '<div class="lwms-prow-stats">' +
      '<div class="lwms-stat-chip"><span style="color:#00e676;">' + (Number(p.kills) || 0) + '</span><small>KILL</small></div>' +
      (showDmg ? '<div class="lwms-stat-chip"><span style="color:#fde047;">' + (Number(p.damage) || 0) + '</span><small>DMG</small></div>' : '') +
      (showDeaths ? '<div class="lwms-stat-chip"><span style="color:#fca5a5;">' + (Number(p.deaths) || 0) + '</span><small>DEATH</small></div>' : '') +
      '</div></div>'
    );
  }

  function showMatchScoreboard(data, opts) {
    injectCSS();
    closeMatchScoreboard();

    const d = data || {};
    const o = opts || {};
    const isEnd = !!o.isEnd;
    const leftArr = Array.isArray(d.leftTeam) ? d.leftTeam.slice() : [];
    const rightArr = Array.isArray(d.rightTeam) ? d.rightTeam.slice() : [];
    const isTwoSided = rightArr.length > 0 || d.mode === 'TEAM';

    leftArr.sort(function (a, b) {
      if ((b.kills || 0) !== (a.kills || 0)) return (b.kills || 0) - (a.kills || 0);
      return (b.damage || 0) - (a.damage || 0);
    });
    rightArr.sort(function (a, b) {
      if ((b.kills || 0) !== (a.kills || 0)) return (b.kills || 0) - (a.kills || 0);
      return (b.damage || 0) - (a.damage || 0);
    });

    const resTxt = String(d.resultText || (isEnd ? 'MATCH OVER' : 'LIVE SCORE')).toUpperCase();
    const resCol = /VICTORY|WIN/i.test(resTxt) ? '#00e676' : (/DEFEAT|LOSS/i.test(resTxt) ? '#fb7185' : '#38bdf8');

    const leftHTML =
      '<div class="lwms-team-col">' +
      '<div class="lwms-team-hdr left"><span>' + esc(d.leftLabel || 'TEAM A') + '</span><span>' + (d.scoreLeft != null ? d.scoreLeft : leftArr.reduce(function (s, p) { return s + (Number(p.kills) || 0); }, 0)) + '</span></div>' +
      (leftArr.length ? leftArr.map(buildPlayerScoreRow).join('') : '<div style="font-size:11px;color:#94a3b8;text-align:center;padding:8px;">—</div>') +
      '</div>';

    const rightHTML = isTwoSided
      ? '<div class="lwms-team-col">' +
        '<div class="lwms-team-hdr right"><span>' + esc(d.rightLabel || 'TEAM B') + '</span><span>' + (d.scoreRight != null ? d.scoreRight : rightArr.reduce(function (s, p) { return s + (Number(p.kills) || 0); }, 0)) + '</span></div>' +
        (rightArr.length ? rightArr.map(buildPlayerScoreRow).join('') : '<div style="font-size:11px;color:#94a3b8;text-align:center;padding:8px;">—</div>') +
        '</div>'
      : '';

    const wrap = document.createElement('div');
    wrap.id = 'lw-ms-popup';
    wrap.className = 'lwms-overlay';
    wrap.innerHTML =
      '<div class="lwms-panel">' +
      '<div class="lwms-head">' +
      '<div>' +
      '<div style="font-size:9.5px;font-weight:900;color:#94a3b8;letter-spacing:1px;">' + esc(d.title || 'SCOREBOARD') + '</div>' +
      '<div class="font-hud" style="font-size:17px;font-weight:900;color:' + resCol + ';">' + esc(resTxt) + '</div>' +
      '</div>' +
      (isTwoSided
        ? '<div class="lwms-vs-bar">' +
          '<span class="lwms-score-pill" style="background:rgba(14,165,233,0.22);border:1px solid #38bdf8;color:#7dd3fc;">' + (d.scoreLeft != null ? d.scoreLeft : 0) + '</span>' +
          '<span style="font-size:11px;color:#94a3b8;">VS</span>' +
          '<span class="lwms-score-pill" style="background:rgba(244,63,94,0.22);border:1px solid #fb7185;color:#fda4af;">' + (d.scoreRight != null ? d.scoreRight : 0) + '</span>' +
          '</div>'
        : '') +
      (isEnd ? '' : '<button type="button" class="lw-btn-danger" id="lwms-x" style="padding:4px 12px;font-size:12px;">✕</button>') +
      '</div>' +
      '<div class="lwms-cols' + (isTwoSided ? '' : ' single') + '">' + leftHTML + rightHTML + '</div>' +
      (isEnd
        ? '<div class="lwms-foot"><button type="button" class="lw-btn-green" id="lwms-done" style="min-width:150px;padding:8px 18px;font-size:12px;">' + esc(o.buttonLabel || t('done') || 'CONTINUE') + '</button></div>'
        : '') +
      '</div>';

    document.body.appendChild(wrap);

    if (!isEnd) {
      wrap.addEventListener('click', function (e) {
        if (e.target === wrap) {
          sfxUI('close');
          closeMatchScoreboard();
        }
      });
      const xBtn = document.getElementById('lwms-x');
      if (xBtn) {
        xBtn.onclick = function () {
          sfxUI('close');
          closeMatchScoreboard();
        };
      }
    } else {
      const doneBtn = document.getElementById('lwms-done');
      if (doneBtn) {
        doneBtn.onclick = function () {
          sfxUI('continue');
          closeMatchScoreboard();
          if (typeof o.onContinue === 'function') o.onContinue();
        };
      }
    }
  }

  function openPlayerInspectPopup(p, rank) {
    sfxUI('card');
    const st = window.LW.state;
    const isMe = !!p.isMe;
    showMatchScoreboard({
      title: (standMode === 'SOLO' ? 'SOLO' : 'SQUADS') + ' • RANK #' + rank,
      mode: 'SOLO',
      resultText: (p.flag || '🌍') + ' ' + p.name,
      leftLabel: 'PLAYER LOADOUT & SCORE',
      scoreLeft: standMode === 'SOLO' ? ('W' + p.score) : p.score,
      leftTeam: [{
        name: p.name,
        kills: p.score,
        weapon: p.weapon || 'spark9',
        finish: p.finish || 'FACTORY',
        cardId: isMe ? (st.equippedCard || 'STANDARD') : (p.cardId || 'SKYLINE'),
        effectId: isMe ? (st.equippedEffect || 'NONE') : (p.effectId || 'NONE'),
        isMe: isMe
      }]
    }, { isEnd: false });
  }

  function getProvider() {
    if (typeof customDataProvider === 'function') return customDataProvider;
    if (window.LW && window.LW.backend && typeof window.LW.backend.fetchLeaderboard === 'function') {
      return window.LW.backend.fetchLeaderboard;
    }
    return null;
  }

  function buildRankedRows() {
    const st = window.LW.state;
    const myUid = (window.LW && typeof window.LW.getUID === 'function') ? String(window.LW.getUID()).toUpperCase() : String(st.uid || '').toUpperCase();
    const hasCloud = Array.isArray(remoteCache[standMode]) && remoteCache[standMode].length > 0;
    const base = hasCloud ? remoteCache[standMode] : (standMode === 'SOLO' ? FALLBACK_SOLO : FALLBACK_SQUADS);

    const list = [];
    for (let i = 0; i < base.length; i++) {
      const p = base[i];
      if (!p) continue;
      if (hasCloud && myUid && p.uid && String(p.uid).toUpperCase() === myUid) {
        continue;
      }
      list.push(Object.assign({}, p, { isMe: false }));
    }

    const myScore = standMode === 'SOLO' ? (st.soloBestWave || 1) : (st.wins || 0);
    const meRow = {
      uid: myUid,
      name: String(st.name || 'PLAYER').toUpperCase(),
      weapon: st.equippedWeapon || 'spark9',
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

  async function refreshFromCloud(container, mode, preserveScroll) {
    const provider = getProvider();
    if (!provider || isRefreshing) return;
    isRefreshing = true;
    try {
      const fetched = await provider(mode);
      if (Array.isArray(fetched)) {
        remoteCache[mode] = fetched;
        remoteFetchedAt[mode] = Date.now();
      }
    } catch (e) {}
    isRefreshing = false;
    if (container && document.body.contains(container) && standMode === mode) {
      renderInto(container, preserveScroll, true);
    }
  }

  function renderInto(container, preserveScroll, skipAutoFetch) {
    injectCSS();
    const prevScroll = preserveScroll ? container.querySelector('#lwst-scroll') : null;
    const savedScrollY = prevScroll ? prevScroll.scrollTop : 0;

    const W = window.LW.weapons;
    const rows = buildRankedRows().slice(0, 50);
    const hasCloud = Array.isArray(remoteCache[standMode]) && remoteCache[standMode].length > 0;
    const subLbl = (standMode === 'SOLO' ? t('best_wave') : t('wins').toUpperCase()) + (hasCloud ? '  /  LIVE CLOUD' : '  /  TOP 50');

    const rowsHTML = rows.map(function (p, i) {
      const rank = i + 1;
      const gunHTML = W ? W.getWeaponSVG(p.weapon || 'spark9', { finish: p.finish || 'FACTORY', charm: null }) : '';
      const scoreTxt = standMode === 'SOLO' ? ('W' + p.score) : String(p.score);
      const cls = 'lwst-row ' + (p.isMe ? 'me' : (rank <= 3 ? 'top3' : ''));
      const rankColor = rank <= 3 ? '#00e676' : (p.isMe ? '#00e676' : '#e2e8f0');

      return (
        '<div class="' + cls + '" data-st-idx="' + i + '" ' + (p.isMe ? 'id="lwst-my-row"' : '') + '>' +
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

    const scrollEl = document.getElementById('lwst-scroll');
    if (preserveScroll && scrollEl && savedScrollY > 0) {
      scrollEl.scrollTop = savedScrollY;
    }

    container.querySelectorAll('[data-st-idx]').forEach(function (el) {
      el.onclick = function () {
        const idx = Number(this.getAttribute('data-st-idx'));
        if (rows[idx]) openPlayerInspectPopup(rows[idx], idx + 1);
      };
    });

    document.getElementById('lwst-solo').onclick = function () {
      sfxUI('tab');
      standMode = 'SOLO';
      renderInto(container, false);
    };
    document.getElementById('lwst-squads').onclick = function () {
      sfxUI('tab');
      standMode = 'SQUADS';
      renderInto(container, false);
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
    document.getElementById('lwst-ref').onclick = function () {
      sfxUI('forward');
      refreshFromCloud(container, standMode, true);
    };

    attachElasticY(scrollEl);

    if (!skipAutoFetch && getProvider() && (Date.now() - (remoteFetchedAt[standMode] || 0) > 30000)) {
      refreshFromCloud(container, standMode, true);
    }
  }

  function setDataProvider(asyncFn) {
    if (typeof asyncFn === 'function') customDataProvider = asyncFn;
  }

  window.LW = window.LW || {};
  window.LW.standings = {
    renderInto: renderInto,
    setDataProvider: setDataProvider,
    showMatchScoreboard: showMatchScoreboard,
    closeMatchScoreboard: closeMatchScoreboard
  };
})();