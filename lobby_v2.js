/* lobby_v2.js - Laser Arena AR v3.7 (3D Squad Mannequins, Emote Wheel, Vault/Friends Side Drawer, Profile Tab, Squad Chat & v3.6 Net/Voice Safety) */
(function () {
  let activeTab = 'HOME';
  let expandedMode = null;
  let activeHomeSquad = null;
  let activeProfileChar = null;
  let peerWaitTimer = null;
  let joinTimeoutTimer = null;
  let autoplayUnlockBound = false;
  let emoteCircleOpen = false;
  let chatExpanded = false;

  // Room & Multiplayer State
  let roomMode = 'TEAMS';
  let roomRole = 'HOST';
  let roomCode = '';
  let myTeam = 'ALPHA';
  let aiBotsEnabled = false;

  const SQUAD_COLORS = ['#38bdf8', '#facc15', '#00e676', '#fb7185'];
  const chatHistory = [];
  let friendsDrawerEl = null;
  let friendsPresenceMap = {};

  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' }
    ]
  };

  // Live PeerJS + Separate In/Out Voice Chat Engine
  const net = {
    peer: null,
    conns: {},
    peersInfo: {},
    calls: {},
    inCalls: {},
    outCalls: {},
    localStream: null,
    micOn: false,
    mutedPeers: {},
    audioEls: {},
    statusText: 'OFFLINE',
    onDataListeners: [],
    onRosterChange: null
  };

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

  function getMyUID() {
    const st = window.LW && window.LW.state;
    if (window.LW && typeof window.LW.getUID === 'function') return String(window.LW.getUID() || '');
    return st ? String(st.uid || st.id || '') : '';
  }

  function getMyVaultIDs() {
    if (window.LW && window.LW.vault && typeof window.LW.vault.getLoadout === 'function') {
      return window.LW.vault.getLoadout().ids;
    }
    const st = window.LW && window.LW.state;
    return (st && st.equippedVault) || { DRESS: '', SHIRT: 'SHIRT_DEFAULT', PANT: 'PANT_DEFAULT', MASK: 'MASK_NONE', HAIR: 'HAIR_DEFAULT', EMOTE: 'EMOTE_1' };
  }

  function resolveVaultLoadout(rawVaultIds) {
    if (window.LW && window.LW.vault && typeof window.LW.vault.getLoadout === 'function') {
      return window.LW.vault.getLoadout(rawVaultIds);
    }
    return { ids: rawVaultIds || {}, visual: {} };
  }

  function copyTextSafe(text, title, msg) {
    function fallback() {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(fallback);
    } else {
      fallback();
    }
    if (window.LW && window.LW.ui && msg) {
      window.LW.ui.showAlert(msg, title || 'COPIED');
    }
  }

  function buildInviteURL(code, mode) {
    const base = window.location.origin + window.location.pathname;
    return base + '?join=' + encodeURIComponent(code) + '&mode=' + encodeURIComponent(mode);
  }

  function cleanupHomeViewer() {
    emoteCircleOpen = false;
    if (activeHomeSquad) {
      try { activeHomeSquad.destroy(); } catch (e) {}
      activeHomeSquad = null;
    }
    if (activeProfileChar) {
      try { activeProfileChar.destroy(); } catch (e) {}
      activeProfileChar = null;
    }
    if (window.LW && window.LW.armory && typeof window.LW.armory.cleanup === 'function') {
      try { window.LW.armory.cleanup(); } catch (e) {}
    }
    if (window.LW && window.LW.store && typeof window.LW.store.cleanup === 'function') {
      try { window.LW.store.cleanup(); } catch (e) {}
    }
  }

  function injectLobbyV37CSS() {
    if (document.getElementById('lw-lobby-v37-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-lobby-v37-css';
    s.textContent = [
      '.lw-side-actions { position:absolute; left:14px; top:14px; z-index:16; display:flex; flex-direction:column; gap:8px; }',
      '.lw-side-pill { display:flex; align-items:center; gap:7px; padding:7px 13px; border-radius:8px; border:1.5px solid rgba(56,189,248,0.52); background:linear-gradient(135deg,rgba(12,30,62,0.92),rgba(19,22,52,0.88)); color:#f8fafc; font-family:var(--lw-font-hud); font-size:11px; font-weight:900; letter-spacing:0.8px; cursor:pointer; box-shadow:0 6px 16px rgba(0,0,0,0.45); }',
      '.lw-side-pill.vault { border-color:rgba(192,132,252,0.72); background:linear-gradient(135deg,rgba(76,29,149,0.86),rgba(15,23,42,0.9)); }',
      '.lw-side-pill:active { transform:scale(0.95); }',
      '.lw-home-squad-stage { position:absolute; inset:0; z-index:2; pointer-events:none; }',
      '.lw-emote-fab { position:absolute; right:26%; bottom:74px; z-index:18; width:40px; height:40px; border-radius:50%; border:1.5px solid #facc15; background:rgba(15,23,42,0.88); color:#fef08a; font-size:19px; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 6px 18px rgba(0,0,0,0.55); }',
      '.lw-emote-ring { position:absolute; right:calc(26% - 46px); bottom:118px; z-index:20; width:134px; height:134px; border-radius:50%; background:radial-gradient(circle,rgba(15,23,42,0.94),rgba(30,41,59,0.88)); border:2px solid rgba(56,189,248,0.65); box-shadow:0 10px 28px rgba(0,0,0,0.72); display:flex; align-items:center; justify-content:center; }',
      '.lw-emote-slot { position:absolute; width:44px; height:44px; border-radius:50%; border:1.5px solid #38bdf8; background:rgba(12,28,58,0.96); color:#fff; font-size:19px; display:flex; align-items:center; justify-content:center; cursor:pointer; }',
      '.lw-emote-slot.locked { opacity:0.45; border-color:#64748b; }',
      '.lw-emote-slot.s0 { top:6px; left:50%; transform:translateX(-50%); }',
      '.lw-emote-slot.s1 { right:6px; top:50%; transform:translateY(-50%); }',
      '.lw-emote-slot.s2 { bottom:6px; left:50%; transform:translateX(-50%); }',
      '.lw-emote-slot.s3 { left:6px; top:50%; transform:translateY(-50%); }',
      '.lw-sq-chat-box { position:absolute; left:14px; bottom:56px; z-index:16; width:min(255px,40vw); display:flex; flex-direction:column; gap:4px; }',
      '.lw-sq-chat-log { max-height:76px; overflow-y:auto; display:flex; flex-direction:column; gap:2px; padding:4px 8px; border-radius:6px; background:rgba(4,12,28,0.62); border:1px solid rgba(148,163,184,0.22); font-size:10.5px; line-height:1.25; }',
      '.lw-sq-chat-row { display:flex; gap:5px; align-items:center; }',
      '.lw-sq-chat-inp { flex:1; min-width:0; background:rgba(4,12,28,0.9); border:1px solid #38bdf8; border-radius:5px; color:#f8fafc; padding:5px 8px; font-size:11px; outline:none; user-select:text; -webkit-user-select:text; }',
      '.lw-profile-grid { flex:1; display:grid; grid-template-columns:0.95fr 1.15fr; gap:14px; min-height:0; padding-top:4px; }',
      '.lw-profile-stage-card { position:relative; border-radius:10px; border:1px solid rgba(56,189,248,0.34); background:radial-gradient(circle at 50% 42%, rgba(56,189,248,0.18), rgba(6,18,40,0.92)); overflow:hidden; display:flex; flex-direction:column; }',
      '.lw-profile-bio { width:100%; background:#041028; border:1px solid rgba(148,163,184,0.35); border-radius:6px; color:#f8fafc; font-size:12px; padding:6px 8px; resize:none; height:48px; outline:none; user-select:text; -webkit-user-select:text; }',
      '.lw-fdrawer-ov { position:fixed; inset:0; z-index:95000; background:rgba(2,8,23,0.45); display:flex; justify-content:flex-start; }',
      '.lw-fdrawer { width:min(330px,86vw); height:100%; background:linear-gradient(180deg,#081a38,#040e22); border-right:1.5px solid rgba(56,189,248,0.48); box-shadow:12px 0 36px rgba(0,0,0,0.72); display:flex; flex-direction:column; padding:12px; gap:8px; animation:lwSlideInL 0.18s ease-out; }',
      '@keyframes lwSlideInL { from { transform:translateX(-100%); } to { transform:translateX(0); } }',
      '.lw-online-dot { width:8px; height:8px; border-radius:50%; display:inline-block; flex-shrink:0; }',
      '.lw-inv-pop { position:fixed; top:14px; right:14px; z-index:99500; width:min(310px,88vw); background:linear-gradient(145deg,#0c2248,#07132a); border:2px solid #facc15; border-radius:10px; padding:12px; box-shadow:0 12px 32px rgba(0,0,0,0.75); }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function getRankHexSVG(color) {
    return (
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<polyline class="lw-hex-chev" points="6 10 12 5 18 10"/>' +
      '<polyline class="lw-hex-chev" points="6 15 12 10 18 15"/>' +
      '<polyline class="lw-hex-chev" points="6 20 12 15 18 20"/></svg>'
    );
  }

  function getPaletteIconSVG() {
    return (
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="#38bdf8">' +
      '<path d="M12 2C6.49 2 2 6.03 2 11c0 3.31 2.69 6 6 6h1.5c.83 0 1.5.67 1.5 1.5 0 .39-.15.74-.39 1-.23.27-.38.61-.38 1 0 .83.67 1.5 1.5 1.5H12c5.51 0 10-4.03 10-9S17.51 2 12 2zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>'
    );
  }

  function getGearSVG() {
    return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.15H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  }

  function getModeArtSVG(mode) {
    if (mode === 'SOLO') {
      if (window.LW && window.LW.onboarding) return window.LW.onboarding.getDroneSVG(150);
      return '<div style="font-size:48px;">🛸</div>';
    }
    if (mode === 'FFA') {
      return '<svg viewBox="0 0 140 110" width="128" height="96"><g stroke="#1e293b" stroke-width="2">' +
        '<rect x="18" y="46" width="108" height="10" rx="2" fill="#334155" transform="rotate(-36 70 55)"/>' +
        '<rect x="18" y="46" width="108" height="10" rx="2" fill="#475569" transform="rotate(36 70 55)"/>' +
        '<rect x="14" y="48" width="26" height="12" rx="2" fill="#0f172a" transform="rotate(-36 70 55)"/>' +
        '<rect x="14" y="48" width="26" height="12" rx="2" fill="#0f172a" transform="rotate(36 70 55)"/></g></svg>';
    }
    if (mode === 'TEAMS') {
      return '<svg viewBox="0 0 140 110" width="126" height="94">' +
        '<polygon points="44,18 76,34 68,72 44,86 20,72 12,34" fill="#0284c7" stroke="#bae6fd" stroke-width="3"/>' +
        '<polygon points="96,24 128,40 120,78 96,92 72,78 64,40" fill="#6366f1" stroke="#facc15" stroke-width="3"/>' +
        '<polyline points="72,10 62,48 76,52 64,96" fill="none" stroke="#fef08a" stroke-width="3"/></svg>';
    }
    return '<svg viewBox="0 0 120 120" width="110" height="98">' +
      '<ellipse cx="60" cy="28" rx="14" ry="16" fill="#0f172a" stroke="#67e8f9" stroke-width="2.5"/>' +
      '<rect x="49" y="24" width="22" height="6" rx="2" fill="#22d3ee"/>' +
      '<path d="M36,96 L40,52 Q60,42 80,52 L84,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>' +
      '<rect x="52" y="58" width="16" height="22" rx="2" fill="#0f172a" stroke="#00e676" stroke-width="1.5"/>' +
      '<circle cx="60" cy="69" r="3.5" fill="#00e676"/>' +
      '<circle cx="60" cy="100" r="34" fill="none" stroke="#22d3ee" stroke-width="1.5" stroke-dasharray="6,4" opacity="0.65"/></svg>';
  }

  function getMyProfile() {
    const st = window.LW.state;
    return {
      id: net.peer ? net.peer.id : st.id,
      uid: getMyUID(),
      name: st.name,
      role: roomRole,
      team: myTeam,
      micOn: !!net.micOn,
      weapon: st.equippedWeapon || 'spark9',
      finish: window.LW.getGunFinish(st.equippedWeapon || 'spark9'),
      card: st.equippedCard,
      effect: st.equippedEffect,
      vault: getMyVaultIDs()
    };
  }

  function getSquadMembersFor3D() {
    const me = getMyProfile();
    const list = [{
      id: String(me.id || 'self'),
      name: me.name,
      isHost: roomRole === 'HOST',
      isSelf: true,
      color: SQUAD_COLORS[0],
      loadout: resolveVaultLoadout(me.vault)
    }];
    const pids = Object.keys(net.peersInfo);
    for (let i = 0; i < pids.length && list.length < 4; i++) {
      const pid = pids[i];
      const p = net.peersInfo[pid] || {};
      list.push({
        id: String(pid),
        name: p.name || 'PLAYER',
        isHost: p.role === 'HOST',
        isSelf: false,
        color: SQUAD_COLORS[list.length % SQUAD_COLORS.length],
        loadout: resolveVaultLoadout(p.vault)
      });
    }
    return list;
  }

  function syncHomeSquad3D() {
    if (activeHomeSquad && typeof activeHomeSquad.setSquad === 'function') {
      activeHomeSquad.setSquad(getSquadMembersFor3D());
    }
  }

  function pushChatLine(name, text, colorIdx) {
    const clean = String(text || '').trim().slice(0, 90);
    if (!clean) return;
    chatHistory.push({
      name: String(name || 'PLAYER').slice(0, 14),
      text: clean,
      color: SQUAD_COLORS[(Number(colorIdx) || 0) % SQUAD_COLORS.length]
    });
    if (chatHistory.length > 24) chatHistory.shift();
    renderChatLogOnly();
  }

  function renderChatLogOnly() {
    const logEl = document.getElementById('lw-sq-chat-log');
    if (!logEl) return;
    if (!chatHistory.length) {
      logEl.innerHTML = '<div style="color:#94a3b8;font-size:10px;">Squad Chat तैयार है...</div>';
      return;
    }
    logEl.innerHTML = chatHistory.slice(-12).map(function (m) {
      return '<div><b style="color:' + m.color + ';">' + esc(m.name) + ':</b> <span style="color:#f1f5f9;">' + esc(m.text) + '</span></div>';
    }).join('');
    logEl.scrollTop = logEl.scrollHeight;
  }

  function broadcast(obj) {
    Object.keys(net.conns).forEach(function (pid) {
      const c = net.conns[pid];
      if (c && c.open) {
        try { c.send(obj); } catch (e) {}
      }
    });
  }

  function notifyRoster() {
    syncHomeSquad3D();
    if (typeof net.onRosterChange === 'function') net.onRosterChange();
  }

  function resumeAllAudioEls() {
    Object.keys(net.audioEls).forEach(function (pid) {
      const el = net.audioEls[pid];
      if (el && el.srcObject && el.paused) el.play().catch(function () {});
    });
  }

  function ensureAutoplayUnlock() {
    if (autoplayUnlockBound) return;
    autoplayUnlockBound = true;
    document.addEventListener('pointerdown', resumeAllAudioEls, { passive: true });
  }

  function attachAudioStream(peerId, stream) {
    if (!stream) return;
    ensureAutoplayUnlock();
    let el = net.audioEls[peerId];
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      el.playsInline = true;
      el.volume = 1.0;
      el.style.display = 'none';
      document.body.appendChild(el);
      net.audioEls[peerId] = el;
    }
    if (el.srcObject !== stream) el.srcObject = stream;
    el.muted = !!net.mutedPeers[peerId];
    el.play().catch(function () {});
  }

  function ensureOutgoingCall(pid) {
    if (!net.micOn || !net.localStream || !net.peer || !pid) return;
    if (net.outCalls[pid] && net.outCalls[pid].open) return;
    try {
      const call = net.peer.call(pid, net.localStream, { metadata: { sender: net.peer.id } });
      if (call) {
        net.outCalls[pid] = call;
        net.calls[pid] = call;
        call.on('stream', function (rs) { attachAudioStream(pid, rs); });
        call.on('close', function () { if (net.outCalls[pid] === call) delete net.outCalls[pid]; });
        call.on('error', function () { if (net.outCalls[pid] === call) delete net.outCalls[pid]; });
      }
    } catch (e) {}
  }

  function setPeerMuted(peerId, muted) {
    net.mutedPeers[peerId] = !!muted;
    if (net.audioEls[peerId]) net.audioEls[peerId].muted = !!muted;
    notifyRoster();
  }

  function togglePeerMute(peerId) {
    sfxUI('tip');
    setPeerMuted(peerId, !net.mutedPeers[peerId]);
  }

  async function toggleMic() {
    if (net.micOn && net.localStream) {
      net.micOn = false;
      net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = false; });
      if (window.LW && window.LW.sfx && typeof window.LW.sfx.setVoiceSafe === 'function') window.LW.sfx.setVoiceSafe(false);
      sfxUI('toggle_off');
      broadcast({ type: 'mic_state', micOn: false });
      notifyRoster();
      return false;
    }

    if (!net.localStream) {
      window.LW._inPermissionPrompt = true;
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('No mic');
        net.localStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false
        });
      } catch (e) {
        sfxUI('locked');
        window.LW.ui.showAlert('माइक्रोफोन की अनुमति नहीं मिली! वॉइस चैट के लिए Mic Allow करें।', 'VOICE CHAT');
        return false;
      } finally {
        setTimeout(function () { window.LW._inPermissionPrompt = false; }, 350);
      }
    }

    net.micOn = true;
    net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = true; });
    if (window.LW && window.LW.sfx && typeof window.LW.sfx.setVoiceSafe === 'function') window.LW.sfx.setVoiceSafe(true);
    sfxUI('toggle_on');

    if (net.peer) {
      Object.keys(net.conns).forEach(function (pid) {
        if (net.conns[pid] && net.conns[pid].open) ensureOutgoingCall(pid);
      });
    }
    broadcast({ type: 'mic_state', micOn: true });
    resumeAllAudioEls();
    notifyRoster();
    return true;
  }

  function launchMatch(smMode, useAiBots) {
    cleanupHomeViewer();
    closeFriendsDrawer();
    const isHost = roomRole === 'HOST';
    const botsFlag = !!useAiBots;
    if (smMode === 'ONLINE_AR' && window.LW && window.LW.arena3d) {
      window.LW.arena3d.start({ isHost: isHost, aiBots: botsFlag });
    } else if (window.LW && window.LW.combat) {
      window.LW.combat.start(smMode, { isHost: isHost, aiBots: botsFlag, matchMinutes: 5 });
    }
  }

  function getRoomMaxSlots(mode) {
    return mode === 'TEAMS' ? 6 : 4;
  }

  function pickBalancedJoinTeam(existingPeersInfo, mode) {
    if (mode !== 'TEAMS' && mode !== 'ONLINE_AR') return 'ALPHA';
    const cap = mode === 'ONLINE_AR' ? 2 : 3;
    let a = 0, b = 0;
    Object.keys(existingPeersInfo).forEach(function (k) {
      if (existingPeersInfo[k] && existingPeersInfo[k].team === 'BRAVO') b++;
      else a++;
    });
    if (b < cap && b <= a) return 'BRAVO';
    if (a < cap) return 'ALPHA';
    return 'BRAVO';
  }

  function showIncomingInvitePopup(inv) {
    if (!inv || !inv.roomCode) return;
    const old = document.getElementById('lw-inc-invite');
    if (old) old.remove();
    sfxUI('tab');

    const pop = document.createElement('div');
    pop.id = 'lw-inc-invite';
    pop.className = 'lw-inv-pop';
    pop.innerHTML =
      '<div style="font-size:10px;font-weight:900;color:#facc15;letter-spacing:1px;">📲 ROOM INVITE</div>' +
      '<div class="font-hud" style="font-size:15px;font-weight:900;color:#fff;margin:3px 0;">' + esc(inv.fromName || 'FRIEND') + ' ने बुलाया!</div>' +
      '<div style="font-size:11px;color:#cbd5e1;font-weight:700;margin-bottom:10px;">मोड: ' + esc(inv.mode || 'TEAMS') + ' • कोड: <b style="color:#38bdf8;">' + esc(inv.roomCode) + '</b></div>' +
      '<div style="display:flex;gap:8px;">' +
      '<button class="lw-btn-danger" id="lwinv-rej" style="flex:1;padding:6px;font-size:11px;">REJECT</button>' +
      '<button class="lw-btn-green" id="lwinv-acc" style="flex:1.2;padding:6px;font-size:11px;">ACCEPT</button>' +
      '</div>';
    document.body.appendChild(pop);

    document.getElementById('lwinv-rej').onclick = function () {
      sfxUI('close');
      if (inv.source === 'supabase' && window.LW.backend) window.LW.backend.respondRoomInvite(inv.id, false);
      pop.remove();
    };
    document.getElementById('lwinv-acc').onclick = function () {
      sfxUI('continue');
      if (inv.source === 'supabase' && window.LW.backend) window.LW.backend.respondRoomInvite(inv.id, true);
      pop.remove();
      const m = ['FFA', 'TEAMS', 'ONLINE_AR'].indexOf(inv.mode) !== -1 ? inv.mode : 'TEAMS';
      verifyAndJoinRoom(m, inv.roomCode, function () { open('SQUAD'); }, function (err) {
        if (window.LW.ui) window.LW.ui.showAlert(err, 'INVITE');
      });
    };
  }

  // Supabase ब्रिज हुक रजिस्टर करें
  if (window.LW && window.LW.backend && typeof window.LW.backend.setInviteHandler === 'function') {
    window.LW.backend.setInviteHandler(showIncomingInvitePopup);
  }

  function wireDataConn(conn, joinHooks) {
    const pid = conn.peer;

    conn.on('open', function () {
      const existingPeers = Object.keys(net.conns);
      net.conns[pid] = conn;
      net.statusText = 'CONNECTED';

      if (roomRole === 'HOST') {
        const maxSlots = getRoomMaxSlots(roomMode);
        const curPlayers = 1 + Object.keys(net.peersInfo).length;
        if (curPlayers >= maxSlots) {
          try { conn.send({ type: 'room_welcome', accepted: false, reason: 'ROOM_FULL', maxSlots: maxSlots }); } catch (e) {}
          setTimeout(function () { try { conn.close(); } catch (e) {} }, 180);
          return;
        }
        try {
          conn.send({
            type: 'room_welcome',
            accepted: true,
            mode: roomMode,
            maxSlots: maxSlots,
            aiBots: aiBotsEnabled,
            existingPeers: existingPeers,
            hostProfile: getMyProfile()
          });
        } catch (e) {}
      }

      try { conn.send({ type: 'hello', profile: getMyProfile() }); } catch (e) {}
      if (net.micOn && net.localStream) ensureOutgoingCall(pid);
      notifyRoster();
    });

    conn.on('data', function (data) {
      if (!data || typeof data !== 'object') return;

      if (data.type === 'room_welcome' && joinHooks && !joinHooks.settled) {
        if (!data.accepted) {
          joinHooks.reject(data.reason === 'ROOM_FULL' ? 'यह रूम पहले से फुल है!' : 'रूम ने कनेक्शन अस्वीकार कर दिया।');
          return;
        }
        if (data.mode && joinHooks.expectedMode && data.mode !== joinHooks.expectedMode) {
          joinHooks.reject('यह कोड "' + data.mode + '" मोड का है, सही मोड चुनें!');
          return;
        }
        aiBotsEnabled = !!data.aiBots;
        if (data.hostProfile) net.peersInfo[pid] = data.hostProfile;
        if (Array.isArray(data.existingPeers) && net.peer) {
          data.existingPeers.forEach(function (otherId) {
            if (otherId && otherId !== net.peer.id && !net.conns[otherId]) {
              try {
                const mConn = net.peer.connect(otherId, { reliable: true });
                wireDataConn(mConn, null);
              } catch (e) {}
            }
          });
        }
        myTeam = pickBalancedJoinTeam(net.peersInfo, roomMode);
        try { conn.send({ type: 'hello', profile: getMyProfile() }); } catch (e) {}
        joinHooks.accept();
        return;
      }

      if ((data.type === 'hello' || data.type === 'team_update') && data.profile) {
        net.peersInfo[pid] = data.profile;
        if (net.micOn && net.localStream) ensureOutgoingCall(pid);
        notifyRoster();
      } else if (data.type === 'vault_update' && data.vault) {
        if (net.peersInfo[pid]) {
          net.peersInfo[pid].vault = data.vault;
          if (activeHomeSquad) activeHomeSquad.updateMemberLoadout(pid, resolveVaultLoadout(data.vault));
        }
      } else if (data.type === 'emote' && data.emoteId) {
        if (activeHomeSquad) activeHomeSquad.playEmoteFor(pid, data.emoteId);
        // Clash 3D / दूसरे लिसनर्स को भी पास करें
        for (let i = 0; i < net.onDataListeners.length; i++) {
          try { net.onDataListeners[i](pid, data); } catch (e) {}
        }
      } else if (data.type === 'squad_chat' && data.text) {
        pushChatLine(data.name || (net.peersInfo[pid] && net.peersInfo[pid].name) || 'PLAYER', data.text, data.colorIdx || 1);
      } else if (data.type === 'room_invite' && data.roomCode) {
        showIncomingInvitePopup({ source: 'peerjs', fromName: data.fromName, roomCode: data.roomCode, mode: data.mode });
      } else if (data.type === 'mic_state') {
        if (net.peersInfo[pid]) {
          net.peersInfo[pid].micOn = !!data.micOn;
          notifyRoster();
        }
      } else if (data.type === 'ai_bots_update') {
        aiBotsEnabled = !!data.aiBots;
        notifyRoster();
      } else if (data.type === 'start_match') {
        if (typeof data.aiBots === 'boolean') aiBotsEnabled = data.aiBots;
        launchMatch(data.mode || roomMode, aiBotsEnabled);
      } else {
        for (let i = 0; i < net.onDataListeners.length; i++) {
          try { net.onDataListeners[i](pid, data); } catch (e) {}
        }
      }
    });

    conn.on('error', function () {
      if (joinHooks && !joinHooks.settled) joinHooks.reject('रूम से कनेक्शन नहीं हो पाया। कोड दोबारा जाँचें।');
    });

    conn.on('close', function () {
      if (joinHooks && !joinHooks.settled) joinHooks.reject('रूम कनेक्शन बंद हो गया या कोड गलत है।');
      delete net.conns[pid];
      delete net.peersInfo[pid];
      if (net.inCalls[pid]) { try { net.inCalls[pid].close(); } catch (e) {} delete net.inCalls[pid]; }
      if (net.outCalls[pid]) { try { net.outCalls[pid].close(); } catch (e) {} delete net.outCalls[pid]; }
      if (net.calls[pid]) delete net.calls[pid];
      if (net.audioEls[pid]) { net.audioEls[pid].remove(); delete net.audioEls[pid]; }
      notifyRoster();
    });
  }

  function leaveRoom() {
    if (peerWaitTimer) { clearTimeout(peerWaitTimer); peerWaitTimer = null; }
    if (joinTimeoutTimer) { clearTimeout(joinTimeoutTimer); joinTimeoutTimer = null; }

    Object.keys(net.conns).forEach(function (k) { try { net.conns[k].close(); } catch (e) {} });
    Object.keys(net.inCalls).forEach(function (k) { try { net.inCalls[k].close(); } catch (e) {} });
    Object.keys(net.outCalls).forEach(function (k) { try { net.outCalls[k].close(); } catch (e) {} });
    Object.keys(net.audioEls).forEach(function (k) { try { net.audioEls[k].remove(); } catch (e) {} });

    net.conns = {}; net.inCalls = {}; net.outCalls = {}; net.calls = {};
    net.peersInfo = {}; net.audioEls = {}; net.mutedPeers = {};

    if (net.peer) { try { net.peer.destroy(); } catch (e) {} net.peer = null; }
    if (net.localStream) { net.localStream.getTracks().forEach(function (tr) { tr.stop(); }); net.localStream = null; }
    net.micOn = false;
    net.statusText = 'OFFLINE';
    net.onRosterChange = null;
    if (window.LW && window.LW.sfx && typeof window.LW.sfx.setVoiceSafe === 'function') window.LW.sfx.setVoiceSafe(false);
    syncHomeSquad3D();
  }

  function attachCommonPeerCallHandler(peerObj) {
    peerObj.on('connection', function (conn) { wireDataConn(conn, null); });
    peerObj.on('call', function (call) {
      try { call.answer(); } catch (e) {}
      net.inCalls[call.peer] = call;
      call.on('stream', function (rs) { attachAudioStream(call.peer, rs); });
      call.on('close', function () { if (net.inCalls[call.peer] === call) delete net.inCalls[call.peer]; });
      if (net.micOn && net.localStream) ensureOutgoingCall(call.peer);
    });
  }

  function createHostRoom(mode, code, attempt) {
    if (typeof window.Peer === 'undefined') {
      if ((attempt || 0) < 16) {
        net.statusText = 'LOADING NET...';
        notifyRoster();
        peerWaitTimer = setTimeout(function () { peerWaitTimer = null; createHostRoom(mode, code, (attempt || 0) + 1); }, 250);
      } else {
        net.statusText = 'LOCAL SOLO';
        notifyRoster();
      }
      return;
    }

    const hostPeerId = 'LWAR2-' + code;
    net.statusText = 'CREATING...';
    notifyRoster();

    try {
      net.peer = new window.Peer(hostPeerId, { config: ICE_CONFIG });
      net.peer.on('open', function () { net.statusText = 'ROOM READY'; notifyRoster(); });
      attachCommonPeerCallHandler(net.peer);
      net.peer.on('error', function (err) {
        if (err && err.type === 'unavailable-id') {
          const fresh = Math.random().toString(36).substring(2, 6).toUpperCase();
          leaveRoom();
          roomMode = mode; roomRole = 'HOST'; roomCode = fresh; myTeam = 'ALPHA';
          createHostRoom(mode, fresh, 0);
          return;
        }
        net.statusText = 'LOCAL READY';
        notifyRoster();
      });
    } catch (e) {
      net.statusText = 'LOCAL READY';
      notifyRoster();
    }
  }

  function initHostRoom(mode, code) {
    leaveRoom();
    roomMode = mode;
    roomRole = 'HOST';
    roomCode = code;
    aiBotsEnabled = false;
    myTeam = 'ALPHA';
    createHostRoom(mode, code, 0);
  }

  function verifyAndJoinRoom(mode, code, onSuccess, onFail) {
    leaveRoom();
    roomMode = mode;
    roomRole = 'JOIN';
    roomCode = code;
    aiBotsEnabled = false;
    myTeam = 'BRAVO';

    let settled = false;
    const hooks = {
      expectedMode: mode,
      get settled() { return settled; },
      accept: function () {
        if (settled) return;
        settled = true;
        clearTimeout(joinTimeoutTimer); joinTimeoutTimer = null;
        if (typeof onSuccess === 'function') onSuccess();
      },
      reject: function (reason) {
        if (settled) return;
        settled = true;
        clearTimeout(joinTimeoutTimer); joinTimeoutTimer = null;
        leaveRoom();
        if (typeof onFail === 'function') onFail(reason || 'गलत रूम कोड! इस कोड का कोई रूम नहीं मिला।');
      }
    };

    function attemptConnect(tries) {
      if (settled) return;
      if (typeof window.Peer === 'undefined') {
        if (tries < 16) {
          peerWaitTimer = setTimeout(function () { peerWaitTimer = null; attemptConnect(tries + 1); }, 250);
        } else {
          hooks.reject('इंटरनेट / मल्टीप्लेयर नेटवर्क लोड नहीं हो पाया।');
        }
        return;
      }

      const hostPeerId = 'LWAR2-' + code;
      const myPeerId = 'LWAR2-' + code + '-' + Math.floor(1000 + Math.random() * 8999);
      joinTimeoutTimer = setTimeout(function () {
        hooks.reject('रूम नहीं मिला (Timeout)! सही 4-अक्षर का रूम कोड जाँचें।');
      }, 7500);

      try {
        net.peer = new window.Peer(myPeerId, { config: ICE_CONFIG });
        attachCommonPeerCallHandler(net.peer);
        net.peer.on('open', function () {
          if (settled) return;
          const conn = net.peer.connect(hostPeerId, { reliable: true });
          wireDataConn(conn, hooks);
        });
        net.peer.on('error', function (err) {
          if (settled) return;
          if (err && err.type === 'peer-unavailable') hooks.reject('गलत रूम कोड (' + code + ')! ऐसा कोई रूम अभी खुला नहीं है।');
          else hooks.reject('रूम से जुड़ने में समस्या आई। कोड दोबारा जाँचें।');
        });
      } catch (e) {
        hooks.reject('कनेक्शन शुरू नहीं हो सका।');
      }
    }
    attemptConnect(0);
  }

  function openJoinCodeModal(mode) {
    sfxUI('card');
    const old = document.getElementById('lw-join-modal');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-join-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:420px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:16px;font-weight:900;">' + esc(t('join_room')) + '</span>' +
      '<button class="lw-btn-danger" id="lwjm-x" style="padding:3px 10px;">✕</button></div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:8px;">' + esc(t('enter_code')) + ':</div>' +
      '<input id="lwjm-inp" class="lw-text-inp" data-no-fs="1" maxlength="4" placeholder="ABCD" autocomplete="off" style="font-family:var(--lw-font-hud);font-size:24px;text-align:center;letter-spacing:8px;padding:10px;text-transform:uppercase;margin-bottom:8px;" />' +
      '<div id="lwjm-err" style="font-size:12px;font-weight:800;color:#f87171;min-height:16px;margin-bottom:10px;text-align:center;"></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwjm-no">' + esc(t('cancel')) + '</button>' +
      '<button class="lw-btn-green" id="lwjm-go">' + esc(t('join_room')) + '</button></div></div>';
    document.body.appendChild(wrap);

    const inp = document.getElementById('lwjm-inp');
    const errEl = document.getElementById('lwjm-err');
    const goBtn = document.getElementById('lwjm-go');
    let joiningNow = false;
    setTimeout(function () { inp.focus(); }, 60);

    function submit() {
      if (joiningNow) return;
      const code = inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (code.length < 4) { sfxUI('locked'); errEl.style.color = '#f87171'; errEl.textContent = 'पूरा 4 अक्षर का कोड डालें!'; return; }
      joiningNow = true; sfxUI('tip'); goBtn.disabled = true; goBtn.textContent = 'CHECKING...';
      errEl.style.color = '#38bdf8'; errEl.textContent = 'रूम कोड जाँचा जा रहा है...';
      verifyAndJoinRoom(mode, code, function () {
        joiningNow = false; sfxUI('continue');
        if (document.body.contains(wrap)) wrap.remove();
        open('SQUAD');
      }, function (msg) {
        joiningNow = false; sfxUI('locked');
        if (document.body.contains(wrap)) { goBtn.disabled = false; goBtn.textContent = t('join_room'); errEl.style.color = '#f87171'; errEl.textContent = msg; }
      });
    }

    function cancelModal() { if (joiningNow) leaveRoom(); sfxUI('close'); wrap.remove(); }
    document.getElementById('lwjm-x').onclick = cancelModal;
    document.getElementById('lwjm-no').onclick = cancelModal;
    goBtn.onclick = submit;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
  }

  function closeFriendsDrawer() {
    if (friendsDrawerEl && friendsDrawerEl.parentNode) friendsDrawerEl.remove();
    friendsDrawerEl = null;
  }

  function openFriendsDrawer() {
    injectLobbyV37CSS();
    closeFriendsDrawer();
    sfxUI('tab');

    const st = window.LW.state;
    const myUid = getMyUID();
    friendsDrawerEl = document.createElement('div');
    friendsDrawerEl.className = 'lw-fdrawer-ov';

    function renderDrawer(searchResults, filterTxt) {
      const friends = Array.isArray(st.friends) ? st.friends : [];
      const q = String(filterTxt || '').trim().toLowerCase();
      const shown = friends.filter(function (f) {
        return !q || String(f.name || '').toLowerCase().indexOf(q) >= 0 || String(f.uid || '').toLowerCase().indexOf(q) >= 0;
      });

      const listHTML = shown.length
        ? shown.map(function (f) {
            const pres = friendsPresenceMap[f.uid];
            const isOnline = !!(pres && pres.online);
            return (
              '<div class="lw-friend-row" style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:7px 8px;background:rgba(15,34,68,0.85);border:1px solid rgba(148,163,184,0.22);border-radius:6px;">' +
              '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
              '<span class="lw-online-dot" style="background:' + (isOnline ? '#00e676' : '#64748b') + ';box-shadow:' + (isOnline ? '0 0 8px #00e676' : 'none') + ';"></span>' +
              '<div style="min-width:0;"><div style="font-size:12px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(f.name) + '</div>' +
              '<div style="font-size:9.5px;color:#7dd3fc;font-weight:800;">' + esc(f.uid) + ' • ' + (isOnline ? 'ONLINE' : 'OFFLINE') + '</div></div></div>' +
              '<div style="display:flex;gap:4px;flex-shrink:0;">' +
              '<button class="lw-btn-green" data-finv="' + esc(f.uid) + '" style="padding:3px 7px;font-size:9.5px;">+ INVITE</button>' +
              '<button class="lw-btn-danger" data-frem="' + esc(f.uid) + '" style="padding:3px 6px;font-size:9.5px;">✕</button>' +
              '</div></div>'
            );
          }).join('')
        : '<div style="text-align:center;color:#94a3b8;font-size:11px;padding:14px;">कोई दोस्त नहीं मिला। नीचे UID से जोड़ें!</div>';

      const cloudHTML = (Array.isArray(searchResults) && searchResults.length)
        ? '<div style="border-top:1px solid rgba(148,163,184,0.2);padding-top:6px;">' +
          '<div style="font-size:9.5px;color:#38bdf8;font-weight:900;margin-bottom:4px;">SEARCH RESULTS</div>' +
          searchResults.map(function (r) {
            return (
              '<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;background:rgba(14,165,233,0.1);border-radius:5px;margin-bottom:4px;">' +
              '<div><b style="font-size:11px;color:#fff;">' + esc(r.name) + '</b> <span style="font-size:9px;color:#7dd3fc;">' + esc(r.uid) + '</span></div>' +
              '<button class="lw-btn-blue" data-fadd-uid="' + esc(r.uid) + '" data-fadd-name="' + esc(r.name) + '" style="padding:2px 7px;font-size:9.5px;">+ ADD</button></div>'
            );
          }).join('') + '</div>'
        : '';

      friendsDrawerEl.innerHTML =
        '<div class="lw-fdrawer">' +
        '  <div style="display:flex;justify-content:space-between;align-items:center;">' +
        '    <span class="font-hud" style="font-size:15px;font-weight:900;color:#38bdf8;">FRIENDS (' + friends.length + ')</span>' +
        '    <button class="lw-btn-danger" id="lwfd-close" style="padding:3px 9px;font-size:11px;">✕</button>' +
        '  </div>' +
        '  <input id="lwfd-search" class="lw-text-inp" data-no-fs="1" value="' + esc(filterTxt || '') + '" placeholder="नाम या UID खोजें..." style="padding:6px 8px;font-size:11.5px;" />' +
        '  <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">' + listHTML + cloudHTML + '</div>' +
        '  <div style="border-top:1px solid rgba(148,163,184,0.22);padding-top:7px;display:flex;flex-direction:column;gap:5px;">' +
        '    <div style="font-size:9px;color:#facc15;font-weight:900;">MY UID: ' + esc(myUid) + '</div>' +
        '    <div style="display:flex;gap:5px;">' +
        '      <input id="lwfd-uid" class="lw-text-inp" data-no-fs="1" maxlength="12" placeholder="LA-123456" style="flex:1;text-transform:uppercase;font-size:11px;padding:5px 7px;" />' +
        '      <input id="lwfd-name" class="lw-text-inp" data-no-fs="1" maxlength="14" placeholder="नाम" style="flex:0.85;font-size:11px;padding:5px 7px;" />' +
        '      <button class="lw-btn-green" id="lwfd-add" style="padding:5px 9px;font-size:10px;">+</button>' +
        '    </div>' +
        '    <div id="lwfd-msg" style="font-size:10px;color:#00e676;min-height:12px;font-weight:800;"></div>' +
        '  </div>' +
        '</div>';

      friendsDrawerEl.onclick = function (e) { if (e.target === friendsDrawerEl) { sfxUI('close'); closeFriendsDrawer(); } };
      document.getElementById('lwfd-close').onclick = function () { sfxUI('close'); closeFriendsDrawer(); };

      const sInp = document.getElementById('lwfd-search');
      sInp.addEventListener('keydown', async function (e) {
        if (e.key !== 'Enter') return;
        const val = sInp.value.trim();
        let res = [];
        if (val && window.LW.backend && window.LW.backend.isConfigured()) {
          res = await window.LW.backend.searchPlayerByQuery(val);
        }
        renderDrawer(res, val);
      });

      document.getElementById('lwfd-add').onclick = function () {
        const u = document.getElementById('lwfd-uid').value;
        const n = document.getElementById('lwfd-name').value;
        const res = window.LW.addFriendLocal(u, n);
        const mEl = document.getElementById('lwfd-msg');
        if (res.ok) {
          sfxUI('claim');
          if (window.LW.backend && window.LW.backend.isConfigured()) window.LW.backend.sendFriendRequest(u);
          renderDrawer([], '');
        } else {
          sfxUI('locked');
          mEl.style.color = '#f87171';
          mEl.textContent = res.reason === 'SELF' ? 'खुद को नहीं जोड़ सकते' : (res.reason === 'EXISTS' ? 'पहले से लिस्ट में है' : 'सही UID लिखें');
        }
      };

      friendsDrawerEl.querySelectorAll('[data-fadd-uid]').forEach(function (b) {
        b.onclick = function () {
          const r = window.LW.addFriendLocal(this.getAttribute('data-fadd-uid'), this.getAttribute('data-fadd-name'));
          if (r.ok) { sfxUI('claim'); renderDrawer([], ''); }
        };
      });

      friendsDrawerEl.querySelectorAll('[data-frem]').forEach(function (b) {
        b.onclick = function () {
          sfxUI('back');
          window.LW.removeFriendLocal(this.getAttribute('data-frem'));
          renderDrawer([], sInp.value);
        };
      });

      friendsDrawerEl.querySelectorAll('[data-finv]').forEach(async function (b) {
        b.onclick = async function () {
          const toUid = this.getAttribute('data-finv');
          sfxUI('tip');
          if (!roomCode) {
            const code = Math.random().toString(36).substring(2, 6).toUpperCase();
            initHostRoom('TEAMS', code);
          }
          // 1) Supabase हुक (जुड़ते ही लाइव चलेगा)
          if (window.LW.backend && window.LW.backend.isConfigured()) {
            const sRes = await window.LW.backend.sendRoomInvite({ toUid: toUid, roomCode: roomCode, mode: roomMode });
            if (sRes && sRes.ok) {
              const mEl = document.getElementById('lwfd-msg');
              if (mEl) { mEl.style.color = '#00e676'; mEl.textContent = 'इनवाइट भेजा गया! (' + roomCode + ')'; }
              return;
            }
          }
          // 2) PeerJS कनेक्टेड हो तो सीधा इनवाइट भेजें + लिंक कॉपी
          broadcast({ type: 'room_invite', fromName: st.name, roomCode: roomCode, mode: roomMode });
          const link = buildInviteURL(roomCode, roomMode);
          copyTextSafe('Laser Arena AR खेलो! Code: ' + roomCode + '\n' + link, 'INVITE READY', 'इनवाइट लिंक कॉपी हो गया! (' + roomCode + ')');
        };
      });
    }

    document.body.appendChild(friendsDrawerEl);
    renderDrawer([], '');

    // Supabase ऑनलाइन डॉट सिंक
    if (window.LW.backend && window.LW.backend.isConfigured() && Array.isArray(st.friends) && st.friends.length) {
      window.LW.backend.syncFriendsPresence(st.friends.map(function (f) { return f.uid; })).then(function (map) {
        friendsPresenceMap = map || {};
        if (friendsDrawerEl) renderDrawer([], '');
      });
    }
  }

  function buildSquadChatHTML() {
    return (
      '<div class="lw-sq-chat-box" data-no-fs="1">' +
      '  <div class="lw-sq-chat-log" id="lw-sq-chat-log"></div>' +
      (chatExpanded
        ? '  <div class="lw-sq-chat-row">' +
          '    <input id="lw-sq-chat-inp" class="lw-sq-chat-inp" data-no-fs="1" maxlength="80" placeholder="मैसेज लिखें..." autocomplete="off" />' +
          '    <button class="lw-btn-blue" id="lw-sq-chat-send" style="padding:5px 9px;font-size:10px;">SEND</button>' +
          '    <button class="lw-btn-dark" id="lw-sq-chat-tog" style="padding:5px 7px;font-size:10px;">✕</button>' +
          '  </div>'
        : '  <button class="lw-btn-dark" id="lw-sq-chat-tog" style="align-self:flex-start;padding:3px 10px;font-size:10px;opacity:0.9;">💬 CHAT</button>') +
      '</div>'
    );
  }

  function bindSquadChatEvents(scope) {
    renderChatLogOnly();
    const tog = scope.querySelector('#lw-sq-chat-tog');
    if (tog) {
      tog.onclick = function () {
        sfxUI('tip');
        chatExpanded = !chatExpanded;
        open(activeTab);
      };
    }
    const sendBtn = scope.querySelector('#lw-sq-chat-send');
    const inp = scope.querySelector('#lw-sq-chat-inp');
    function sendChat() {
      if (!inp) return;
      const txt = inp.value.trim();
      if (!txt) return;
      sfxUI('tip');
      const myName = (window.LW.state && window.LW.state.name) || 'PLAYER';
      pushChatLine(myName, txt, 0);
      broadcast({ type: 'squad_chat', name: myName, text: txt, colorIdx: (roomRole === 'HOST' ? 0 : 1) });
      inp.value = '';
    }
    if (sendBtn) sendBtn.onclick = sendChat;
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') sendChat(); });
  }

  function buildEmoteCircleHTML() {
    if (!emoteCircleOpen) return '';
    const emotes = (window.LW.vault && typeof window.LW.vault.getEquippedEmotes === 'function')
      ? window.LW.vault.getEquippedEmotes()
      : [{ id: 'EMOTE_1', icon: '👋', unlocked: true }, { id: 'EMOTE_2', icon: '🔥', unlocked: false }, { id: 'EMOTE_3', icon: '🏆', unlocked: false }];
    const slots = [];
    for (let i = 0; i < 4; i++) {
      const em = emotes[i];
      if (!em) {
        slots.push('<div class="lw-emote-slot s' + i + ' locked" style="font-size:12px;">+</div>');
      } else {
        slots.push('<button type="button" class="lw-emote-slot s' + i + (em.unlocked ? '' : ' locked') + '" data-em-play="' + esc(em.id) + '" data-em-unl="' + (em.unlocked ? '1' : '0') + '">' + (em.icon || '🕺') + '</button>');
      }
    }
    return '<div class="lw-emote-ring">' + slots.join('') + '<button type="button" id="lw-em-close" class="lw-btn-danger" style="width:28px;height:28px;border-radius:50%;padding:0;font-size:11px;">✕</button></div>';
  }

  function ensureShell() {
    const appShell = document.getElementById('app-shell') || document.body;
    let scr = document.getElementById('lw-lobby-v2');
    if (!scr) {
      scr = document.createElement('div');
      scr.id = 'lw-lobby-v2';
      scr.className = 'lw-screen active';
      appShell.appendChild(scr);
    }
    scr.classList.add('active');
    return scr;
  }

  function renderTopNav() {
    const st = window.LW.state;
    const rInfo = window.LW.getRankInfo();
    const isMain = activeTab === 'HOME' || activeTab === 'ARMORY' || activeTab === 'STANDINGS' || activeTab === 'STORE' || activeTab === 'PROFILE';
    const showBack = activeTab !== 'HOME';
    const modeTitle = roomMode === 'ONLINE_AR' ? 'CLASH 3D (2v2)' : (roomMode === 'TEAMS' ? 'TEAMS (3v3)' : 'FREE FOR ALL');

    return (
      '<div class="lw-top-nav">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' +
      (showBack ? '<button class="lw-back-btn" id="lwn-back">&lt;</button>' : '') +
      '<div class="lw-rank-hex" id="hud-rank-hex" style="border-color:' + rInfo.current.color + ';">' + getRankHexSVG(rInfo.current.color) + '</div>' +
      '</div>' +
      (isMain
        ? '<div class="lw-nav-tabs">' +
          '<div class="lw-nav-tab ' + (activeTab === 'HOME' ? 'active' : '') + '" data-ntab="HOME">' + esc(t('home')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'ARMORY' ? 'active' : '') + '" data-ntab="ARMORY">' + esc(t('armory')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'STANDINGS' ? 'active' : '') + '" data-ntab="STANDINGS">' + esc(t('standings')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'STORE' ? 'active' : '') + '" data-ntab="STORE"><span class="lw-free-pill">' + esc(t('free')) + '</span>' + esc(t('store')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'PROFILE' ? 'active' : '') + '" data-ntab="PROFILE">PROFILE</div>' +
          '</div>'
        : '<div class="font-hud" style="font-size:16px;font-weight:900;white-space:nowrap;">' + esc(activeTab === 'MODES' ? t('choose_mode') : modeTitle) + '</div>') +
      '<div class="lw-top-right">' +
      '<div class="lw-coin-pill" id="lwn-coin-plus">' + coinBadge('') + '<span class="lw-coin-val" id="hud-coins">' + st.coins + '</span><span class="lw-coin-plus">+</span></div>' +
      '<button class="lw-gear-btn" id="lwn-gear">' + getGearSVG() + '</button>' +
      '</div></div>'
    );
  }

  function renderHomeBody(body) {
    const st = window.LW.state;
    const W = window.LW.weapons;
    const w = W.findWeapon(st.equippedWeapon || 'spark9');
    const finObj = W.findFinish(window.LW.getGunFinish(w.id));
    const rc = W.RARITY_COLORS[finObj.rarity || w.rarity] || '#38bdf8';
    const hasPassAlert = window.LW.pass && window.LW.pass.hasUnclaimed();
    const miniCrate = window.LW.pass ? window.LW.pass.getMiniCrateSVG() : '';
    const fCount = Array.isArray(st.friends) ? st.friends.length : 0;

    body.innerHTML =
      '<div class="lw-home-squad-stage" id="lw-home-squad3d"></div>' +
      '<div class="lw-side-actions">' +
      '  <button type="button" class="lw-side-pill vault" id="lw-btn-vault">👕 VAULT</button>' +
      '  <button type="button" class="lw-side-pill" id="lw-btn-friends">👥 FRIENDS' + (fCount ? ' (' + fCount + ')' : '') + '</button>' +
      '</div>' +
      '<button type="button" class="lw-emote-fab" id="lw-emote-fab" title="Emote">😊</button>' +
      buildEmoteCircleHTML() +
      buildSquadChatHTML() +
      '<div class="lw-home-pass-badge" id="lw-home-pass">' +
      (hasPassAlert ? '<div class="lw-pass-dot">!</div>' : '') +
      '<div class="lw-pass-img-frame"><img src="images/light_pass_badge.png" alt="LIGHT PASS" /></div>' +
      '<div class="font-hud" style="font-size:14px;font-weight:900;color:#fff;text-shadow:0 2px 8px #000;margin-top:-4px;">LIGHT PASS</div>' +
      '<div style="font-size:11px;font-weight:800;color:#7dd3fc;letter-spacing:1px;">TIER ' + window.LW.getPassTier() + '</div>' +
      '</div>' +
      '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;position:relative;z-index:12;">' +
      '<div class="lw-skin-trigger" id="lw-home-looks">' +
      getPaletteIconSVG() +
      '<div><div style="font-size:10px;font-weight:900;color:' + rc + ';letter-spacing:1px;">' + esc(w.name) + '</div>' +
      '<div class="font-hud" style="font-size:15px;font-weight:900;line-height:1;">' + esc(finObj.name) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      (hasPassAlert ? '<div class="lw-crate-mini" id="lw-home-crate">' + miniCrate + '</div>' : '') +
      '<button class="lw-btn-green" id="lw-home-play" style="min-width:190px;padding:13px 34px;font-size:18px;">' + esc(t('play')) + '</button>' +
      '</div></div>';

    const stageEl = document.getElementById('lw-home-squad3d');
    if (stageEl && window.LW && window.LW.char3d && typeof window.LW.char3d.mountSquad === 'function') {
      activeHomeSquad = window.LW.char3d.mountSquad(stageEl, { members: getSquadMembersFor3D() });
    }

    document.getElementById('lw-btn-vault').onclick = function () {
      sfxUI('tab');
      if (window.LW.vault && typeof window.LW.vault.openModal === 'function') window.LW.vault.openModal();
    };
    document.getElementById('lw-btn-friends').onclick = openFriendsDrawer;
    document.getElementById('lw-emote-fab').onclick = function () {
      sfxUI('tip');
      emoteCircleOpen = !emoteCircleOpen;
      open('HOME');
    };
    const emClose = document.getElementById('lw-em-close');
    if (emClose) emClose.onclick = function () { sfxUI('close'); emoteCircleOpen = false; open('HOME'); };
    body.querySelectorAll('[data-em-play]').forEach(function (btn) {
      btn.onclick = function () {
        const emId = this.getAttribute('data-em-play');
        const unl = this.getAttribute('data-em-unl') === '1';
        if (!unl) {
          sfxUI('locked');
          if (window.LW.vault) window.LW.vault.openModal('EMOTE');
          return;
        }
        sfxUI('claim');
        emoteCircleOpen = false;
        const myId = String(getMyProfile().id || 'self');
        if (activeHomeSquad) activeHomeSquad.playEmoteFor(myId, emId);
        broadcast({ type: 'emote', emoteId: emId });
        open('HOME');
      };
    });

    bindSquadChatEvents(body);

    document.getElementById('lw-home-pass').onclick = function () {
      cleanupHomeViewer();
      if (window.LW.pass) window.LW.pass.open(function () { open('HOME'); });
    };
    const crateBtn = document.getElementById('lw-home-crate');
    if (crateBtn) {
      crateBtn.onclick = function () {
        cleanupHomeViewer();
        if (window.LW.pass) window.LW.pass.open(function () { open('HOME'); });
      };
    }
    document.getElementById('lw-home-looks').onclick = function () {
      sfxUI('tab');
      cleanupHomeViewer();
      if (window.LW.armory) window.LW.armory.openLooks(function () { open('HOME'); });
    };
    document.getElementById('lw-home-play').onclick = function () {
      sfxUI('play');
      expandedMode = null;
      open('MODES');
    };
  }

  function renderProfileBody(body) {
    const st = window.LW.state;
    const myUid = getMyUID();
    const rInfo = window.LW.getRankInfo();
    const providerLabel = st.authProvider === 'google' ? 'GOOGLE ID' : 'GUEST ID';
    const bioText = String(st.bio || '');

    body.innerHTML =
      '<div class="lw-profile-grid">' +
      '  <div class="lw-profile-stage-card">' +
      '    <div id="lw-prof-char3d" style="flex:1;position:relative;min-height:0;"></div>' +
      '    <div style="padding:8px 10px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(148,163,184,0.18);">' +
      '      <span style="font-size:10px;font-weight:900;color:#7dd3fc;">SWIPE TO ROTATE 3D</span>' +
      '      <button class="lw-side-pill vault" id="lwpf-vault" style="padding:5px 10px;font-size:10px;">👕 VAULT</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="lw-panel-card" style="overflow-y:auto;">' +
      '    <div style="display:flex;justify-content:space-between;align-items:center;">' +
      '      <span class="font-hud" style="font-size:15px;color:#38bdf8;">PLAYER PROFILE</span>' +
      '      <span style="font-size:10px;font-weight:900;padding:2px 8px;background:rgba(56,189,248,0.18);border:1px solid #38bdf8;color:#bae6fd;">' + providerLabel + '</span>' +
      '    </div>' +
      '    <div style="display:flex;flex-direction:column;gap:4px;">' +
      '      <label style="font-size:10px;color:#94a3b8;font-weight:900;">CALLSIGN / NAME</label>' +
      '      <div style="display:flex;gap:6px;">' +
      '        <input id="lwpf-name-inp" class="lw-text-inp" data-no-fs="1" maxlength="16" value="' + esc(st.name) + '" placeholder="अपना नाम लिखें" />' +
      '        <button class="lw-btn-green" id="lwpf-name-save" style="padding:6px 14px;font-size:11px;">SAVE</button>' +
      '      </div>' +
      '    </div>' +
      '    <div style="display:flex;flex-direction:column;gap:4px;">' +
      '      <label style="font-size:10px;color:#94a3b8;font-weight:900;">BIO</label>' +
      '      <div style="display:flex;gap:6px;align-items:stretch;">' +
      '        <textarea id="lwpf-bio-inp" class="lw-profile-bio" data-no-fs="1" maxlength="80" placeholder="अपना बायो लिखें...">' + esc(bioText) + '</textarea>' +
      '        <button class="lw-btn-blue" id="lwpf-bio-save" style="padding:6px 12px;font-size:10px;">SAVE</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="lw-uid-box">' +
      '      <span class="font-hud" style="font-size:14px;color:#facc15;letter-spacing:1.4px;">UID: ' + esc(myUid) + '</span>' +
      '      <div style="display:flex;gap:5px;">' +
      '        <button class="lw-btn-blue" id="lwpf-uid-copy" style="padding:4px 9px;font-size:10px;">COPY</button>' +
      '        <button class="lw-btn-dark" id="lwpf-uid-share" style="padding:4px 9px;font-size:10px;">SHARE</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="lw-stat-mini-grid" style="grid-template-columns:repeat(4,1fr);">' +
      '      <div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">RANK</div><div class="font-hud" style="font-size:11px;color:' + rInfo.current.color + ';">' + esc(rInfo.current.name) + '</div></div>' +
      '      <div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">WINS</div><div class="font-hud" style="font-size:13px;color:#00e676;">' + st.wins + '</div></div>' +
      '      <div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">KILLS</div><div class="font-hud" style="font-size:13px;color:#38bdf8;">' + st.kills + '</div></div>' +
      '      <div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">BEST W</div><div class="font-hud" style="font-size:13px;color:#facc15;">W' + (st.soloBestWave || 1) + '</div></div>' +
      '    </div>' +
      '    <div id="lwpf-msg" style="font-size:11px;font-weight:800;color:#00e676;min-height:14px;"></div>' +
      '  </div>' +
      '</div>';

    const pStage = document.getElementById('lw-prof-char3d');
    if (pStage && window.LW && window.LW.char3d && typeof window.LW.char3d.mountPreview === 'function') {
      activeProfileChar = window.LW.char3d.mountPreview(pStage, {
        loadout: resolveVaultLoadout(getMyVaultIDs()),
        rotatable: true
      });
    }

    const msgEl = document.getElementById('lwpf-msg');
    document.getElementById('lwpf-vault').onclick = function () {
      sfxUI('tab');
      if (window.LW.vault) window.LW.vault.openModal();
    };
    document.getElementById('lwpf-name-save').onclick = function () {
      const inp = document.getElementById('lwpf-name-inp');
      const res = window.LW.setUsername(inp.value);
      if (res.ok) {
        sfxUI('claim'); inp.value = res.name;
        broadcast({ type: 'team_update', profile: getMyProfile() });
        msgEl.style.color = '#00e676'; msgEl.textContent = 'नाम सेव हो गया: ' + res.name;
      } else {
        sfxUI('locked'); msgEl.style.color = '#f87171'; msgEl.textContent = 'कम से कम 2 अक्षर लिखें।';
      }
    };
    document.getElementById('lwpf-bio-save').onclick = function () {
      const bInp = document.getElementById('lwpf-bio-inp');
      const val = String(bInp.value || '').trim().slice(0, 80);
      if (typeof window.LW.setBio === 'function') window.LW.setBio(val);
      else { st.bio = val; if (window.LW.save) window.LW.save(); }
      sfxUI('claim');
      msgEl.style.color = '#00e676'; msgEl.textContent = 'बायो सेव हो गया!';
    };
    document.getElementById('lwpf-uid-copy').onclick = function () {
      sfxUI('tip');
      copyTextSafe(myUid, 'MY UID', 'आपका UID कॉपी हो गया: ' + myUid);
    };
    document.getElementById('lwpf-uid-share').onclick = function () {
      sfxUI('tip');
      const txt = 'Laser Arena AR में मुझे फ्रेंड जोड़ो!\nनाम: ' + st.name + '\nUID: ' + myUid + '\n' + window.location.origin + window.location.pathname;
      if (navigator.share) navigator.share({ title: 'Laser Arena AR UID', text: txt }).catch(function () {});
      else copyTextSafe(txt, 'SHARE UID', 'शेयर मैसेज कॉपी हो गया! WhatsApp पर भेजें।');
    };
  }

  function renderModesBody(body) {
    const cards = [
      { id: 'SOLO', cls: 'lw-mode-solo', title: t('solo'), sub: 'AR DRONES • WAVE' },
      { id: 'FFA', cls: 'lw-mode-ffa', title: t('ffa'), sub: '4 PLAYERS • 5 MIN • RESPAWN' },
      { id: 'TEAMS', cls: 'lw-mode-teams', title: t('teams'), sub: '3v3 • 5 MIN • RESPAWN' },
      { id: 'ONLINE_AR', cls: 'lw-mode-online', title: 'CLASH 3D', sub: '2v2 • 5 ROUNDS (BO5)' }
    ];

    const html = cards.map(function (c) {
      const exp = expandedMode === c.id && c.id !== 'SOLO';
      const btns = exp
        ? '<div style="display:flex;flex-direction:column;gap:7px;width:100%;margin-top:6px;">' +
          '<button class="lw-btn-green" data-rm-create="' + c.id + '" style="width:100%;padding:9px 8px;font-size:12px;">' + esc(t('create_room')) + '</button>' +
          '<button class="lw-btn-dark" data-rm-join="' + c.id + '" style="width:100%;padding:8px 8px;font-size:12px;">' + esc(t('join_room')) + '</button></div>'
        : '';
      return (
        '<div class="lw-mode-card ' + c.cls + ' ' + (exp ? 'expanded' : '') + '" data-mode="' + c.id + '">' +
        '<div style="margin:auto 0;display:flex;align-items:center;justify-content:center;">' + getModeArtSVG(c.id) + '</div>' +
        '<div class="font-hud" style="font-size:16px;font-weight:900;text-align:center;">' + esc(c.title) + '</div>' +
        '<div style="font-size:10px;font-weight:900;color:rgba(255,255,255,0.86);letter-spacing:0.7px;text-align:center;">' + esc(c.sub) + '</div>' +
        btns + '</div>'
      );
    }).join('');

    body.innerHTML =
      '<div class="lw-modes-row">' + html + '</div>' +
      '<div style="text-align:center;font-size:11px;color:#94a3b8;font-weight:800;">VOICE CHAT ENABLED IN FFA (4P), TEAMS (3v3) &amp; CLASH 3D (2v2)</div>';

    body.querySelectorAll('[data-mode]').forEach(function (el) {
      el.onclick = function () {
        const m = this.getAttribute('data-mode');
        if (m === 'SOLO') {
          sfxUI('play');
          cleanupHomeViewer();
          if (window.LW && window.LW.combat) window.LW.combat.start('SOLO');
          return;
        }
        sfxUI('tip');
        expandedMode = expandedMode === m ? null : m;
        renderModesBody(body);
      };
    });
    body.querySelectorAll('[data-rm-create]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        sfxUI('continue');
        const code = Math.random().toString(36).substring(2, 6).toUpperCase();
        initHostRoom(this.getAttribute('data-rm-create'), code);
        open('SQUAD');
      };
    });
    body.querySelectorAll('[data-rm-join]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        openJoinCodeModal(this.getAttribute('data-rm-join'));
      };
    });
  }

  function renderSlotCardHTML(p, slotNum, isBravo, isTeamMode) {
    if (p) {
      const muted = !p.isMe && !!net.mutedPeers[p.peerId];
      const borderCol = isBravo ? '#f43f5e' : '#38bdf8';
      const labelCol = isBravo ? '#fb7185' : '#38bdf8';
      const roleTxt = p.isMe ? roomRole : (p.role || 'PLAYER');
      return (
        '<div class="lw-slot-card" style="border-color:' + borderCol + ';">' +
        '<div style="width:100%;display:flex;justify-content:space-between;align-items:center;">' +
        '<span class="font-hud" style="font-size:11px;color:' + labelCol + ';">0' + slotNum + '</span>' +
        (p.isMe
          ? '<span style="font-size:8.5px;color:' + (net.micOn ? '#00e676' : '#94a3b8') + ';font-weight:900;">' + (net.micOn ? '🎙️ ON' : 'MIC OFF') + '</span>'
          : '<button class="lw-btn-dark" data-mute="' + esc(p.peerId) + '" style="padding:1px 5px;font-size:10px;">' + (muted ? '🔇' : (p.micOn ? '🎙️' : '🔊')) + '</button>') +
        '</div>' +
        '<div style="font-size:11px;font-weight:900;text-align:center;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(p.name) + '</div>' +
        '<div class="lw-sq-thumb" data-wthumb="' + esc(p.weapon || 'spark9') + '" style="width:100%;flex:1;min-height:36px;display:flex;align-items:center;justify-content:center;overflow:hidden;"><div class="lw-thumb-shimmer"></div></div>' +
        '<div style="font-size:8.5px;font-weight:900;color:' + (isBravo ? '#fb7185' : '#facc15') + ';white-space:nowrap;">' + esc(roleTxt) + (isTeamMode ? (' • ' + p.team) : '') + '</div>' +
        '</div>'
      );
    }
    return (
      '<div class="lw-slot-empty ' + (aiBotsEnabled ? 'bot-slot' : '') + '">' +
      '<span style="font-size:18px;color:' + (aiBotsEnabled ? '#facc15' : '#38bdf8') + ';">' + (aiBotsEnabled ? '🤖' : '+') + '</span>' +
      '<span style="font-size:9px;font-weight:900;color:' + (aiBotsEnabled ? '#fef08a' : '#cbd5e1') + ';">' + (aiBotsEnabled ? 'AI BOT' : 'WAIT') + '</span>' +
      '</div>'
    );
  }

  function renderSquadBody(body) {
    const isTeamMode = roomMode === 'TEAMS' || roomMode === 'ONLINE_AR';
    const teamCap = roomMode === 'ONLINE_AR' ? 2 : 3;
    const maxSlots = roomMode === 'TEAMS' ? 6 : 4;

    const peerIds = Object.keys(net.peersInfo);
    const allPlayers = [Object.assign({}, getMyProfile(), { isMe: true })];
    peerIds.forEach(function (pid) { allPlayers.push(Object.assign({}, net.peersInfo[pid], { peerId: pid, isMe: false })); });

    let alphaList = [], bravoList = [];
    if (isTeamMode) {
      allPlayers.forEach(function (p) {
        if (p.team === 'BRAVO' && bravoList.length < teamCap) bravoList.push(p);
        else if (alphaList.length < teamCap) alphaList.push(p);
        else if (bravoList.length < teamCap) bravoList.push(p);
      });
    }

    let gridHTML = '';
    if (isTeamMode) {
      const aSlots = [], bSlots = [];
      for (let i = 0; i < teamCap; i++) aSlots.push(renderSlotCardHTML(alphaList[i], i + 1, false, true));
      for (let j = 0; j < teamCap; j++) bSlots.push(renderSlotCardHTML(bravoList[j], j + 1, true, true));
      gridHTML =
        '<div class="lw-squad-split">' +
        '<div class="lw-team-panel alpha"><div class="lw-team-head" style="color:#38bdf8;"><span>TEAM ALPHA</span><span>' + alphaList.length + '/' + teamCap + '</span></div>' +
        '<div class="lw-team-slots cols-' + teamCap + '">' + aSlots.join('') + '</div></div>' +
        '<div class="lw-vs-badge">VS</div>' +
        '<div class="lw-team-panel bravo"><div class="lw-team-head" style="color:#fb7185;"><span>TEAM BRAVO</span><span>' + bravoList.length + '/' + teamCap + '</span></div>' +
        '<div class="lw-team-slots cols-' + teamCap + '">' + bSlots.join('') + '</div></div></div>';
    } else {
      const fSlots = [];
      for (let k = 0; k < maxSlots; k++) fSlots.push(renderSlotCardHTML(allPlayers[k], k + 1, false, false));
      gridHTML = '<div class="lw-ffa-grid">' + fSlots.join('') + '</div>';
    }

    const ruleSummary = roomMode === 'ONLINE_AR' ? '2v2 • 5 ROUNDS (BO5) • NO RESPAWN' : (roomMode === 'TEAMS' ? '3v3 • 5 MIN • 3s RESPAWN • NO FF' : '4P FFA • 5 MIN • 3s RESPAWN');
    const isHost = roomRole === 'HOST';

    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;margin-bottom:6px;gap:6px;flex-wrap:nowrap;">' +
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<button class="lw-btn-dark" id="lwsq-code" style="padding:5px 11px;font-size:11px;color:#fef08a;border-color:#facc15;white-space:nowrap;">CODE: ' + esc(roomCode) + ' 📋</button>' +
      '<button class="lw-btn-blue" id="lwsq-invite" style="padding:5px 10px;font-size:10px;white-space:nowrap;">📲 INVITE</button>' +
      '<button class="lw-btn-dark" id="lwsq-friends" style="padding:5px 9px;font-size:10px;">👥</button>' +
      '</div>' +
      '<div style="font-size:11px;font-weight:900;color:#00e676;white-space:nowrap;">• ' + esc(net.statusText) + ' • ' + allPlayers.length + '/' + maxSlots + '</div>' +
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<button class="' + (net.micOn ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsq-mic" style="padding:5px 10px;font-size:10px;white-space:nowrap;">' + (net.micOn ? '🎙️ ON' : '🔇 OFF') + '</button>' +
      (isTeamMode ? '<button class="lw-btn-blue" id="lwsq-sw" style="padding:5px 10px;font-size:10px;white-space:nowrap;">' + esc(t('switch_team')) + ' (' + myTeam + ')</button>' : '') +
      '</div></div>' +
      gridHTML +
      buildSquadChatHTML() +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:7px;gap:10px;">' +
      '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
      '<button class="lw-ai-toggle-btn ' + (aiBotsEnabled ? 'on' : '') + '" id="lwsq-aibots">' +
      '<span>🤖</span><span>AI BOTS: ' + (aiBotsEnabled ? 'ON' : 'OFF') + '</span>' +
      (!isHost ? '<span style="font-size:9px;opacity:0.7;">(HOST)</span>' : '') +
      '</button>' +
      '<span style="font-size:10px;color:#94a3b8;font-weight:800;white-space:nowrap;">' + esc(ruleSummary) + '</span>' +
      '</div>' +
      (isHost
        ? '<button class="lw-btn-green" id="lwsq-start" style="min-width:176px;padding:11px 24px;font-size:14px;white-space:nowrap;">▶ ' + esc(t('start')) + '</button>'
        : '<button class="lw-btn-dark" id="lwsq-start" disabled style="min-width:176px;padding:11px 18px;font-size:12px;color:#7dd3fc;white-space:nowrap;">⏳ WAITING FOR HOST...</button>') +
      '</div>';

    if (window.LW && window.LW.w3d) {
      body.querySelectorAll('[data-wthumb]').forEach(function (el) {
        const wId = el.getAttribute('data-wthumb');
        window.LW.w3d.getThumbnail(wId).then(function (dataUrl) {
          if (!document.body.contains(el)) return;
          if (dataUrl) el.innerHTML = '<img src="' + dataUrl + '" alt="' + esc(wId) + '" style="max-width:100%;max-height:54px;object-fit:contain;" />';
          else if (window.LW.weapons) el.innerHTML = window.LW.weapons.getWeaponSVG(wId);
        });
      });
    }

    net.onRosterChange = function () { if (activeTab === 'SQUAD') renderSquadBody(body); };
    bindSquadChatEvents(body);

    document.getElementById('lwsq-code').onclick = function () { sfxUI('tip'); copyTextSafe(roomCode, 'ROOM CODE', 'यह 4-अक्षर का Room Code दोस्तों को भेजें: ' + roomCode); };
    document.getElementById('lwsq-friends').onclick = openFriendsDrawer;
    document.getElementById('lwsq-invite').onclick = function () {
      sfxUI('tip');
      const link = buildInviteURL(roomCode, roomMode);
      const label = roomMode === 'ONLINE_AR' ? 'Clash 3D (2v2)' : (roomMode === 'TEAMS' ? 'Teams (3v3)' : 'Free For All');
      const txt = 'Laser Arena AR (' + label + ') में मेरे साथ खेलो!\nRoom Code: ' + roomCode + '\nसीधे जॉइन करने के लिए क्लिक करें:\n' + link;
      if (navigator.share) navigator.share({ title: 'Laser Arena AR Invite', text: txt, url: link }).catch(function () {});
      else copyTextSafe(txt, 'INVITE LINK', 'इनवाइट लिंक कॉपी हो गया! WhatsApp पर भेजें:\n' + link);
    };
    document.getElementById('lwsq-mic').onclick = function () { toggleMic(); };

    const swBtn = document.getElementById('lwsq-sw');
    if (swBtn) {
      swBtn.onclick = function () {
        const target = myTeam === 'ALPHA' ? 'BRAVO' : 'ALPHA';
        const targetCount = target === 'ALPHA' ? alphaList.length : bravoList.length;
        if (targetCount >= teamCap) {
          sfxUI('locked');
          if (window.LW.ui) window.LW.ui.showAlert('TEAM ' + target + ' पहले से भरी हुई है (' + teamCap + '/' + teamCap + ')।', 'TEAM FULL');
          return;
        }
        sfxUI('tip');
        myTeam = target;
        broadcast({ type: 'team_update', profile: getMyProfile() });
        renderSquadBody(body);
      };
    }

    document.getElementById('lwsq-aibots').onclick = function () {
      if (roomRole !== 'HOST') { sfxUI('locked'); return; }
      aiBotsEnabled = !aiBotsEnabled;
      sfxUI(aiBotsEnabled ? 'toggle_on' : 'toggle_off');
      broadcast({ type: 'ai_bots_update', aiBots: aiBotsEnabled });
      renderSquadBody(body);
    };

    body.querySelectorAll('[data-mute]').forEach(function (btn) {
      btn.onclick = function () { togglePeerMute(this.getAttribute('data-mute')); };
    });

    const startBtn = document.getElementById('lwsq-start');
    if (startBtn && isHost) {
      startBtn.onclick = function () {
        sfxUI('play');
        broadcast({ type: 'start_match', mode: roomMode, aiBots: aiBotsEnabled });
        launchMatch(roomMode, aiBotsEnabled);
      };
    }
  }

  function consumePendingInvite() {
    if (!window.LW || !window.LW._pendingInvite) return false;
    const inv = window.LW._pendingInvite;
    window.LW._pendingInvite = null;
    if (window.history && window.history.replaceState) {
      try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch (e) {}
    }
    const allowed = ['FFA', 'TEAMS', 'ONLINE_AR'];
    const m = allowed.indexOf(inv.mode) !== -1 ? inv.mode : 'TEAMS';
    if (inv.code && inv.code.length === 4) {
      verifyAndJoinRoom(m, inv.code, function () { open('SQUAD'); }, function (errMsg) {
        if (window.LW && window.LW.ui) window.LW.ui.showAlert(errMsg, 'INVITE EXPIRED');
        open('HOME');
      });
      return true;
    }
    return false;
  }

  function open(tab) {
    injectLobbyV37CSS();
    cleanupHomeViewer();

    if ((!tab || tab === 'HOME') && consumePendingInvite()) activeTab = 'MODES';
    else activeTab = tab || 'HOME';

    const scr = ensureShell();
    scr.innerHTML = renderTopNav() + '<div class="lw-lobby-body" id="lw-lobby-body"></div>';

    const backBtn = document.getElementById('lwn-back');
    if (backBtn) {
      backBtn.onclick = function () {
        sfxUI('back');
        if (activeTab === 'SQUAD') { leaveRoom(); open('MODES'); }
        else open('HOME');
      };
    }
    const rankHex = document.getElementById('hud-rank-hex');
    if (rankHex) rankHex.onclick = function () { cleanupHomeViewer(); if (window.LW.ranks) window.LW.ranks.open(function () { open(activeTab); }); };
    const coinPlus = document.getElementById('lwn-coin-plus');
    if (coinPlus) coinPlus.onclick = function () { cleanupHomeViewer(); if (window.LW.wheel) window.LW.wheel.open(function () { open(activeTab); }); };
    const gearBtn = document.getElementById('lwn-gear');
    if (gearBtn) gearBtn.onclick = function () { sfxUI('tab'); cleanupHomeViewer(); if (window.LW.settings) window.LW.settings.open(); };

    scr.querySelectorAll('.lw-nav-tab').forEach(function (el) {
      el.onclick = function () {
        const next = this.getAttribute('data-ntab');
        if (next === activeTab) return;
        sfxUI('tab');
        open(next);
      };
    });

    const body = document.getElementById('lw-lobby-body');
    if (activeTab === 'HOME') renderHomeBody(body);
    else if (activeTab === 'ARMORY' && window.LW.armory) window.LW.armory.renderArmoryInto(body);
    else if (activeTab === 'STANDINGS' && window.LW.standings) window.LW.standings.renderInto(body);
    else if (activeTab === 'STORE' && window.LW.store) window.LW.store.renderInto(body);
    else if (activeTab === 'PROFILE') renderProfileBody(body);
    else if (activeTab === 'MODES') renderModesBody(body);
    else if (activeTab === 'SQUAD') renderSquadBody(body);
  }

  // Vault में कपड़ा बदलने पर होम व प्रोफ़ाइल पुतला + PeerJS तुरंत सिंक करें!
  window.addEventListener('lw:vault-updated', function () {
    const vIds = getMyVaultIDs();
    const resolved = resolveVaultLoadout(vIds);
    const myId = String(getMyProfile().id || 'self');
    if (activeHomeSquad) activeHomeSquad.updateMemberLoadout(myId, resolved);
    if (activeProfileChar) activeProfileChar.updateLoadout(resolved);
    broadcast({ type: 'vault_update', vault: vIds });
  });

  window.addEventListener('lw:coins-updated', function (ev) {
    const c = ev && ev.detail ? ev.detail.coins : (window.LW.state ? window.LW.state.coins : '');
    const el = document.getElementById('hud-coins');
    if (el && c !== '') el.textContent = String(c);
  });

  window.switchLobbyTab = function (tab) {
    if (tab === 'FRIENDS') { openFriendsDrawer(); return; }
    if (tab === 'RANKS' && window.LW.ranks) { cleanupHomeViewer(); window.LW.ranks.open(function () { open('HOME'); }); return; }
    if (tab === 'SETTINGS') { cleanupHomeViewer(); if (window.LW.settings) window.LW.settings.open(); return; }
    open(tab || 'HOME');
  };

  window.LW = window.LW || {};
  window.LW.net = Object.assign(net, {
    broadcast: broadcast,
    toggleMic: toggleMic,
    togglePeerMute: togglePeerMute,
    setPeerMuted: setPeerMuted,
    leaveRoom: leaveRoom,
    getMyProfile: getMyProfile
  });
  window.LW.lobby = {
    open: open,
    openFriendsDrawer: openFriendsDrawer,
    closeFriendsDrawer: closeFriendsDrawer,
    showIncomingInvitePopup: showIncomingInvitePopup,
    cleanupHomeViewer: cleanupHomeViewer,
    getRoomInfo: function () { return { mode: roomMode, role: roomRole, code: roomCode, team: myTeam, aiBots: aiBotsEnabled }; }
  };
})();