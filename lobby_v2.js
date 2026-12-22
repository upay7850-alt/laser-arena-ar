/* lobby_v2.js - Laser Arena AR v3.6 (Verified Room Code Join, Host-Only Start, Full Mesh Peers & Two-Way Voice Chat Fix) */
(function () {
  let activeTab = 'HOME';
  let expandedMode = null;
  let activeHomeViewer = null;
  let peerWaitTimer = null;
  let joinTimeoutTimer = null;
  let autoplayUnlockBound = false;

  // Room & Multiplayer State
  let roomMode = 'TEAMS';
  let roomRole = 'HOST';
  let roomCode = '';
  let myTeam = 'ALPHA';
  let aiBotsEnabled = false; // Default OFF — only fills empty slots when Host turns ON!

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
    calls: {},     // Legacy alias
    inCalls: {},   // Incoming audio calls (recv)
    outCalls: {},  // Outgoing audio calls (send localStream)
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
    if (activeHomeViewer) {
      try { activeHomeViewer.destroy(); } catch (e) {}
      activeHomeViewer = null;
    }
    const oldStage = document.getElementById('lw-home-gun3d');
    if (oldStage && oldStage._lwCleanup3D) {
      try { oldStage._lwCleanup3D(); } catch (e) {}
    }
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
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="#38bdf8">' +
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
      uid: window.LW.getUID ? window.LW.getUID() : (st.uid || st.id),
      name: st.name,
      role: roomRole,
      team: myTeam,
      micOn: !!net.micOn,
      weapon: st.equippedWeapon,
      finish: window.LW.getGunFinish(st.equippedWeapon),
      card: st.equippedCard,
      effect: st.equippedEffect
    };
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
    if (typeof net.onRosterChange === 'function') net.onRosterChange();
  }

  function resumeAllAudioEls() {
    Object.keys(net.audioEls).forEach(function (pid) {
      const el = net.audioEls[pid];
      if (el && el.srcObject && el.paused) {
        el.play().catch(function () {});
      }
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
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = !!net.mutedPeers[peerId];
    el.play().catch(function () {});
  }

  // Always opens a fresh outgoing audio call for peerId if localStream is ready and not already sent
  function ensureOutgoingCall(pid) {
    if (!net.micOn || !net.localStream || !net.peer || !pid) return;
    if (net.outCalls[pid] && net.outCalls[pid].open) return;
    try {
      const call = net.peer.call(pid, net.localStream, { metadata: { sender: net.peer.id } });
      if (call) {
        net.outCalls[pid] = call;
        net.calls[pid] = call;
        call.on('stream', function (rs) { attachAudioStream(pid, rs); });
        call.on('close', function () {
          if (net.outCalls[pid] === call) delete net.outCalls[pid];
        });
        call.on('error', function () {
          if (net.outCalls[pid] === call) delete net.outCalls[pid];
        });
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
      sfxUI('toggle_off');
      broadcast({ type: 'mic_state', micOn: false });
      notifyRoster();
      return false;
    }

    if (!net.localStream) {
      window.LW._inPermissionPrompt = true;
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('No mic');
        }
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
    sfxUI('toggle_on');

    // Send outgoing audio call to ALL connected peers regardless of whether they called us earlier!
    if (net.peer) {
      Object.keys(net.conns).forEach(function (pid) {
        if (net.conns[pid] && net.conns[pid].open) {
          ensureOutgoingCall(pid);
        }
      });
    }
    broadcast({ type: 'mic_state', micOn: true });
    resumeAllAudioEls();
    notifyRoster();
    return true;
  }

  function launchMatch(smMode, useAiBots) {
    cleanupHomeViewer();
    const isHost = roomRole === 'HOST';
    const botsFlag = !!useAiBots;
    if (smMode === 'ONLINE_AR' && window.LW && window.LW.arena3d) {
      window.LW.arena3d.start({ isHost: isHost, aiBots: botsFlag });
    } else if (window.LW && window.LW.combat) {
      window.LW.combat.start(smMode, { isHost: isHost, aiBots: botsFlag, matchMinutes: 5 });
    }
  }

  function getRoomMaxSlots(mode) {
    if (mode === 'TEAMS') return 6;
    return 4; // FFA & ONLINE_AR (Clash 3D 2v2)
  }

  function pickBalancedJoinTeam(existingPeersInfo, mode) {
    if (mode !== 'TEAMS' && mode !== 'ONLINE_AR') return 'ALPHA';
    const cap = mode === 'ONLINE_AR' ? 2 : 3;
    let a = myTeam === 'ALPHA' ? 0 : 0;
    let b = 0;
    // Host is always counted in existingPeersInfo on joiner side
    Object.keys(existingPeersInfo).forEach(function (k) {
      if (existingPeersInfo[k] && existingPeersInfo[k].team === 'BRAVO') b++;
      else a++;
    });
    if (b < cap && b <= a) return 'BRAVO';
    if (a < cap) return 'ALPHA';
    return 'BRAVO';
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
          try {
            conn.send({ type: 'room_welcome', accepted: false, reason: 'ROOM_FULL', maxSlots: maxSlots });
          } catch (e) {}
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

      if (net.micOn && net.localStream) {
        ensureOutgoingCall(pid);
      }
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
        if (data.hostProfile) {
          net.peersInfo[pid] = data.hostProfile;
        }
        // Connect mesh to any other players already inside the room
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
        // Re-check outgoing audio call if our mic is already on
        if (net.micOn && net.localStream) ensureOutgoingCall(pid);
        notifyRoster();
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
      if (joinHooks && !joinHooks.settled) {
        joinHooks.reject('रूम से कनेक्शन नहीं हो पाया। कोड दोबारा जाँचें।');
      }
    });

    conn.on('close', function () {
      if (joinHooks && !joinHooks.settled) {
        joinHooks.reject('रूम कनेक्शन बंद हो गया या कोड गलत है।');
      }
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

    net.conns = {};
    net.inCalls = {};
    net.outCalls = {};
    net.calls = {};
    net.peersInfo = {};
    net.audioEls = {};
    net.mutedPeers = {};

    if (net.peer) {
      try { net.peer.destroy(); } catch (e) {}
      net.peer = null;
    }
    if (net.localStream) {
      net.localStream.getTracks().forEach(function (tr) { tr.stop(); });
      net.localStream = null;
    }
    net.micOn = false;
    net.statusText = 'OFFLINE';
    net.onRosterChange = null;
  }

  function attachCommonPeerCallHandler(peerObj) {
    peerObj.on('connection', function (conn) {
      wireDataConn(conn, null);
    });
    peerObj.on('call', function (call) {
      // Answer incoming call cleanly as receive-only; our outgoing audio travels on net.outCalls
      try { call.answer(); } catch (e) {}
      net.inCalls[call.peer] = call;
      call.on('stream', function (rs) { attachAudioStream(call.peer, rs); });
      call.on('close', function () {
        if (net.inCalls[call.peer] === call) delete net.inCalls[call.peer];
      });
      // If our mic is already ON, make sure we also send our stream back to this caller
      if (net.micOn && net.localStream) {
        ensureOutgoingCall(call.peer);
      }
    });
  }

  function createHostRoom(mode, code, attempt) {
    if (typeof window.Peer === 'undefined') {
      if ((attempt || 0) < 16) {
        net.statusText = 'LOADING NET...';
        notifyRoster();
        peerWaitTimer = setTimeout(function () {
          peerWaitTimer = null;
          createHostRoom(mode, code, (attempt || 0) + 1);
        }, 250);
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
      net.peer.on('open', function () {
        net.statusText = 'ROOM READY';
        notifyRoster();
      });
      attachCommonPeerCallHandler(net.peer);
      net.peer.on('error', function (err) {
        if (err && err.type === 'unavailable-id') {
          // Rare code collision: auto-regenerate fresh code
          const fresh = Math.random().toString(36).substring(2, 6).toUpperCase();
          roomCode = fresh;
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

  // Strictly verifies that the Host room actually exists before allowing entry into SQUAD screen!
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
        clearTimeout(joinTimeoutTimer);
        joinTimeoutTimer = null;
        if (typeof onSuccess === 'function') onSuccess();
      },
      reject: function (reason) {
        if (settled) return;
        settled = true;
        clearTimeout(joinTimeoutTimer);
        joinTimeoutTimer = null;
        leaveRoom();
        if (typeof onFail === 'function') onFail(reason || 'गलत रूम कोड! इस कोड का कोई रूम नहीं मिला।');
      }
    };

    function attemptConnect(tries) {
      if (settled) return;
      if (typeof window.Peer === 'undefined') {
        if (tries < 16) {
          peerWaitTimer = setTimeout(function () {
            peerWaitTimer = null;
            attemptConnect(tries + 1);
          }, 250);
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
          if (err && err.type === 'peer-unavailable') {
            hooks.reject('गलत रूम कोड (' + code + ')! ऐसा कोई रूम अभी खुला नहीं है।');
          } else {
            hooks.reject('रूम से जुड़ने में समस्या आई। कोड दोबारा जाँचें।');
          }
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
    const noBtn = document.getElementById('lwjm-no');
    let joiningNow = false;

    setTimeout(function () { inp.focus(); }, 60);

    function submit() {
      if (joiningNow) return;
      const code = inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (code.length < 4) {
        sfxUI('locked');
        errEl.style.color = '#f87171';
        errEl.textContent = 'पूरा 4 अक्षर का कोड डालें!';
        return;
      }

      joiningNow = true;
      sfxUI('tip');
      goBtn.disabled = true;
      goBtn.textContent = 'CHECKING...';
      errEl.style.color = '#38bdf8';
      errEl.textContent = 'रूम कोड जाँचा जा रहा है...';

      verifyAndJoinRoom(
        mode,
        code,
        function onOk() {
          joiningNow = false;
          sfxUI('continue');
          if (document.body.contains(wrap)) wrap.remove();
          open('SQUAD');
        },
        function onFail(msg) {
          joiningNow = false;
          sfxUI('locked');
          if (document.body.contains(wrap)) {
            goBtn.disabled = false;
            goBtn.textContent = t('join_room');
            errEl.style.color = '#f87171';
            errEl.textContent = msg;
          }
        }
      );
    }

    function cancelModal() {
      if (joiningNow) leaveRoom();
      sfxUI('close');
      wrap.remove();
    }

    document.getElementById('lwjm-x').onclick = cancelModal;
    noBtn.onclick = cancelModal;
    goBtn.onclick = submit;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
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
    const isMain = activeTab === 'HOME' || activeTab === 'ARMORY' || activeTab === 'STANDINGS' || activeTab === 'STORE' || activeTab === 'FRIENDS';
    const showBack = activeTab !== 'HOME';
    const modeTitle = roomMode === 'ONLINE_AR' ? 'CLASH 3D (2v2)' : (roomMode === 'TEAMS' ? 'TEAMS (3v3)' : 'FREE FOR ALL');
    const fCount = Array.isArray(st.friends) ? st.friends.length : 0;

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
          '<div class="lw-nav-tab ' + (activeTab === 'FRIENDS' ? 'active' : '') + '" data-ntab="FRIENDS">' + (fCount > 0 ? '<span class="lw-tab-count-pill">' + fCount + '</span>' : '') + 'FRIENDS</div>' +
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
    const w = W.findWeapon(st.equippedWeapon);
    const finId = window.LW.getGunFinish(w.id);
    const finObj = W.findFinish(finId);
    const charmId = window.LW.getGunCharm(w.id);
    const parts = (st.attachments && st.attachments[w.id]) || {};
    const rc = W.RARITY_COLORS[finObj.rarity || w.rarity] || '#38bdf8';
    const hasPassAlert = window.LW.pass && window.LW.pass.hasUnclaimed();
    const miniCrate = window.LW.pass ? window.LW.pass.getMiniCrateSVG() : '';

    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;">' +
      '<div><div class="font-hud" style="font-size:32px;font-weight:900;text-shadow:0 4px 14px rgba(0,0,0,0.65);">' + esc(w.name) + '</div>' +
      '<div style="font-size:11px;color:#38bdf8;font-weight:800;letter-spacing:1px;">SWIPE GUN TO ROTATE 3D</div></div>' +
      '</div>' +
      '<div class="lw-gun-stage">' +
      '<div class="lw-gun-3d" id="lw-home-gun3d" style="width:480px;max-width:78%;height:100%;position:relative;"></div>' +
      '</div>' +
      '<div class="lw-home-pass-badge" id="lw-home-pass">' +
      (hasPassAlert ? '<div class="lw-pass-dot">!</div>' : '') +
      '<div class="lw-pass-img-frame"><img src="light_pass_badge.png" alt="LIGHT PASS" /></div>' +
      '<div class="font-hud" style="font-size:14px;font-weight:900;color:#fff;text-shadow:0 2px 8px #000;margin-top:-4px;">LIGHT PASS</div>' +
      '<div style="font-size:11px;font-weight:800;color:#7dd3fc;letter-spacing:1px;">TIER ' + window.LW.getPassTier() + '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;position:relative;z-index:10;">' +
      '<div class="lw-skin-trigger" id="lw-home-looks">' +
      getPaletteIconSVG() +
      '<div><div style="font-size:10px;font-weight:900;color:' + rc + ';letter-spacing:1px;">' + esc(finObj.rarity || w.rarity) + '</div>' +
      '<div class="font-hud" style="font-size:19px;font-weight:900;line-height:1;">' + esc(finObj.name) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      (hasPassAlert ? '<div class="lw-crate-mini" id="lw-home-crate">' + miniCrate + '</div>' : '') +
      '<button class="lw-btn-green" id="lw-home-play" style="min-width:196px;padding:14px 36px;font-size:18px;">' + esc(t('play')) + '</button>' +
      '</div></div>';

    const stageEl = document.getElementById('lw-home-gun3d');
    if (stageEl && window.LW && window.LW.w3d) {
      activeHomeViewer = window.LW.w3d.mountViewer(stageEl, {
        weaponId: w.id,
        finish: finId,
        parts: parts,
        charm: charmId,
        fillPadding: 1.15
      });
    }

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

  function renderFriendsBody(body) {
    const st = window.LW.state;
    const myUid = window.LW.getUID ? window.LW.getUID() : (st.uid || st.id);
    const friends = Array.isArray(st.friends) ? st.friends : [];
    const rInfo = window.LW.getRankInfo();
    const providerLabel = st.authProvider === 'google' ? 'GOOGLE ID' : 'GUEST ID';

    const friendRowsHTML = friends.length === 0
      ? '<div style="margin:auto;text-align:center;color:#94a3b8;font-size:12px;font-weight:700;padding:12px;">' +
        'अभी कोई दोस्त जुड़ा नहीं है।<br/>ऊपर दोस्त का UID डालें या स्क्वाड लॉबी से WhatsApp लिंक भेजें।</div>'
      : friends.map(function (f) {
          return (
            '<div class="lw-friend-row">' +
            '<div style="min-width:0;">' +
            '<div style="font-size:13px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(f.name) + '</div>' +
            '<div style="font-size:10px;color:#7dd3fc;font-weight:800;letter-spacing:0.6px;">' + esc(f.uid) + ' • <span style="color:#facc15;">CLOUD PENDING</span></div>' +
            '</div>' +
            '<div style="display:flex;gap:6px;flex-shrink:0;">' +
            '<button class="lw-btn-danger" data-frem="' + esc(f.uid) + '" style="padding:4px 9px;font-size:11px;">✕</button>' +
            '</div></div>'
          );
        }).join('');

    body.innerHTML =
      '<div class="lw-friends-wrap">' +
      '<div class="lw-panel-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span class="font-hud" style="font-size:14px;color:#38bdf8;">मेरी प्रोफ़ाइल</span>' +
      '<span style="font-size:10px;font-weight:900;padding:2px 8px;background:rgba(56,189,248,0.18);border:1px solid #38bdf8;color:#bae6fd;">' + providerLabel + '</span>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:4px;">' +
      '<label style="font-size:10px;color:#94a3b8;font-weight:900;">USERNAME (सभी गेस्ट/गूगल के लिए)</label>' +
      '<div style="display:flex;gap:6px;">' +
      '<input id="lwf-name-inp" class="lw-text-inp" data-no-fs="1" maxlength="16" value="' + esc(st.name) + '" placeholder="अपना नाम लिखें" />' +
      '<button class="lw-btn-green" id="lwf-name-save" style="padding:6px 14px;font-size:11px;white-space:nowrap;">SAVE</button>' +
      '</div></div>' +
      '<div style="display:flex;flex-direction:column;gap:4px;">' +
      '<label style="font-size:10px;color:#94a3b8;font-weight:900;">मेरा स्थायी UID (दोस्त जोड़ने के लिए)</label>' +
      '<div class="lw-uid-box">' +
      '<span class="font-hud" style="font-size:15px;color:#facc15;letter-spacing:1.5px;">' + esc(myUid) + '</span>' +
      '<div style="display:flex;gap:5px;">' +
      '<button class="lw-btn-blue" id="lwf-uid-copy" style="padding:4px 10px;font-size:10px;">COPY</button>' +
      '<button class="lw-btn-dark" id="lwf-uid-share" style="padding:4px 10px;font-size:10px;">SHARE</button>' +
      '</div></div></div>' +
      '<div class="lw-stat-mini-grid">' +
      '<div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">RANK</div><div class="font-hud" style="font-size:12px;color:' + rInfo.current.color + ';">' + esc(rInfo.current.name) + '</div></div>' +
      '<div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">WINS</div><div class="font-hud" style="font-size:14px;color:#00e676;">' + st.wins + '</div></div>' +
      '<div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;font-weight:900;">KILLS</div><div class="font-hud" style="font-size:14px;color:#38bdf8;">' + st.kills + '</div></div>' +
      '</div>' +
      '<div id="lwf-prof-msg" style="font-size:11px;font-weight:800;color:#00e676;min-height:14px;"></div>' +
      '</div>' +
      '<div class="lw-panel-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span class="font-hud" style="font-size:14px;color:#00e676;">मेरे दोस्त (' + friends.length + ')</span>' +
      '<span style="font-size:10px;color:#facc15;font-weight:800;">GUEST ↔ GUEST READY</span>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 0.9fr auto;gap:6px;">' +
      '<input id="lwf-add-uid" class="lw-text-inp" data-no-fs="1" maxlength="12" placeholder="UID (जैसे LA-123456)" style="text-transform:uppercase;" />' +
      '<input id="lwf-add-name" class="lw-text-inp" data-no-fs="1" maxlength="16" placeholder="दोस्त का नाम (वैकल्पिक)" />' +
      '<button class="lw-btn-green" id="lwf-add-btn" style="padding:6px 14px;font-size:11px;white-space:nowrap;">+ ADD</button>' +
      '</div>' +
      '<div id="lwf-add-msg" style="font-size:11px;font-weight:800;color:#38bdf8;min-height:14px;"></div>' +
      '<div class="lw-friend-list lw-scroll-y">' + friendRowsHTML + '</div>' +
      '<div style="font-size:10px;color:#94a3b8;font-weight:700;line-height:1.25;">लाइव ऑनलाइन स्टेटस और सीधा इन-गेम इनवाइट <b>Supabase</b> जुड़ने के बाद चालू होंगे। अभी स्क्वाड लॉबी से WhatsApp लिंक भेजकर दोस्तों को तुरंत बुला सकते हैं।</div>' +
      '</div></div>';

    const profMsg = document.getElementById('lwf-prof-msg');
    document.getElementById('lwf-name-save').onclick = function () {
      const inp = document.getElementById('lwf-name-inp');
      const res = window.LW.setUsername(inp.value);
      if (res.ok) {
        sfxUI('claim');
        inp.value = res.name;
        broadcast({ type: 'team_update', profile: getMyProfile() });
        profMsg.style.color = '#00e676';
        profMsg.textContent = 'नाम सेव हो गया: ' + res.name;
      } else {
        sfxUI('locked');
        profMsg.style.color = '#f87171';
        profMsg.textContent = 'कम से कम 2 अक्षर लिखें।';
      }
    };

    document.getElementById('lwf-uid-copy').onclick = function () {
      sfxUI('tip');
      copyTextSafe(myUid, 'MY UID', 'आपका UID कॉपी हो गया: ' + myUid);
    };

    document.getElementById('lwf-uid-share').onclick = function () {
      sfxUI('tip');
      const txt = 'Laser Arena AR में मुझे फ्रेंड जोड़ो!\nमेरा नाम: ' + st.name + '\nमेरा UID: ' + myUid + '\n' + window.location.origin + window.location.pathname;
      if (navigator.share) {
        navigator.share({ title: 'Laser Arena AR UID', text: txt }).catch(function () {});
      } else {
        copyTextSafe(txt, 'SHARE UID', 'शेयर मैसेज कॉपी हो गया! WhatsApp पर पेस्ट करके भेजें।');
      }
    };

    const addMsg = document.getElementById('lwf-add-msg');
    document.getElementById('lwf-add-btn').onclick = function () {
      const uidInp = document.getElementById('lwf-add-uid');
      const nameInp = document.getElementById('lwf-add-name');
      const res = window.LW.addFriendLocal(uidInp.value, nameInp.value);
      if (res.ok) {
        sfxUI('claim');
        open('FRIENDS');
      } else {
        sfxUI('locked');
        addMsg.style.color = '#f87171';
        if (res.reason === 'SELF') addMsg.textContent = 'आप अपना खुद का UID नहीं जोड़ सकते।';
        else if (res.reason === 'EXISTS') addMsg.textContent = 'यह दोस्त पहले से आपकी लिस्ट में है।';
        else addMsg.textContent = 'कृपया सही UID डालें (जैसे LA-123456)।';
      }
    };

    body.querySelectorAll('[data-frem]').forEach(function (btn) {
      btn.onclick = function () {
        sfxUI('back');
        window.LW.removeFriendLocal(this.getAttribute('data-frem'));
        open('FRIENDS');
      };
    });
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
        const m = this.getAttribute('data-rm-create');
        sfxUI('continue');
        const code = Math.random().toString(36).substring(2, 6).toUpperCase();
        initHostRoom(m, code);
        open('SQUAD');
      };
    });

    body.querySelectorAll('[data-rm-join]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        const m = this.getAttribute('data-rm-join');
        openJoinCodeModal(m);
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
        '<div class="lw-sq-thumb" data-wthumb="' + esc(p.weapon || 'viper') + '" style="width:100%;flex:1;min-height:36px;display:flex;align-items:center;justify-content:center;overflow:hidden;"><div class="lw-thumb-shimmer"></div></div>' +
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
    peerIds.forEach(function (pid) {
      allPlayers.push(Object.assign({}, net.peersInfo[pid], { peerId: pid, isMe: false }));
    });

    let alphaList = [];
    let bravoList = [];
    if (isTeamMode) {
      allPlayers.forEach(function (p) {
        if (p.team === 'BRAVO' && bravoList.length < teamCap) bravoList.push(p);
        else if (alphaList.length < teamCap) alphaList.push(p);
        else if (bravoList.length < teamCap) bravoList.push(p);
      });
    }

    let gridHTML = '';
    if (isTeamMode) {
      const aSlots = [];
      const bSlots = [];
      for (let i = 0; i < teamCap; i++) aSlots.push(renderSlotCardHTML(alphaList[i], i + 1, false, true));
      for (let j = 0; j < teamCap; j++) bSlots.push(renderSlotCardHTML(bravoList[j], j + 1, true, true));

      gridHTML =
        '<div class="lw-squad-split">' +
        '<div class="lw-team-panel alpha">' +
        '<div class="lw-team-head" style="color:#38bdf8;"><span>TEAM ALPHA</span><span>' + alphaList.length + '/' + teamCap + '</span></div>' +
        '<div class="lw-team-slots cols-' + teamCap + '">' + aSlots.join('') + '</div></div>' +
        '<div class="lw-vs-badge">VS</div>' +
        '<div class="lw-team-panel bravo">' +
        '<div class="lw-team-head" style="color:#fb7185;"><span>TEAM BRAVO</span><span>' + bravoList.length + '/' + teamCap + '</span></div>' +
        '<div class="lw-team-slots cols-' + teamCap + '">' + bSlots.join('') + '</div></div>' +
        '</div>';
    } else {
      const fSlots = [];
      for (let k = 0; k < maxSlots; k++) fSlots.push(renderSlotCardHTML(allPlayers[k], k + 1, false, false));
      gridHTML = '<div class="lw-ffa-grid">' + fSlots.join('') + '</div>';
    }

    const ruleSummary = roomMode === 'ONLINE_AR'
      ? '2v2 • 5 ROUNDS (BO5) • NO RESPAWN'
      : (roomMode === 'TEAMS' ? '3v3 • 5 MIN • 3s RESPAWN • NO FF' : '4P FFA • 5 MIN • 3s RESPAWN');

    const isHost = roomRole === 'HOST';

    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;margin-bottom:6px;gap:6px;flex-wrap:nowrap;">' +
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<button class="lw-btn-dark" id="lwsq-code" style="padding:5px 11px;font-size:11px;color:#fef08a;border-color:#facc15;white-space:nowrap;">CODE: ' + esc(roomCode) + ' 📋</button>' +
      '<button class="lw-btn-blue" id="lwsq-invite" style="padding:5px 10px;font-size:10px;white-space:nowrap;">📲 INVITE</button>' +
      '</div>' +
      '<div style="font-size:11px;font-weight:900;color:#00e676;white-space:nowrap;">• ' + esc(net.statusText) + ' • ' + allPlayers.length + '/' + maxSlots + '</div>' +
      '<div style="display:flex;gap:6px;align-items:center;">' +
      '<button class="' + (net.micOn ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsq-mic" style="padding:5px 10px;font-size:10px;white-space:nowrap;">' + (net.micOn ? '🎙️ ON' : '🔇 OFF') + '</button>' +
      (isTeamMode ? '<button class="lw-btn-blue" id="lwsq-sw" style="padding:5px 10px;font-size:10px;white-space:nowrap;">' + esc(t('switch_team')) + ' (' + myTeam + ')</button>' : '') +
      '</div></div>' +
      gridHTML +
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
          if (dataUrl) {
            el.innerHTML = '<img src="' + dataUrl + '" alt="' + esc(wId) + '" style="max-width:100%;max-height:54px;object-fit:contain;" />';
          } else if (window.LW.weapons) {
            el.innerHTML = window.LW.weapons.getWeaponSVG(wId);
          }
        });
      });
    }

    net.onRosterChange = function () {
      if (activeTab === 'SQUAD') renderSquadBody(body);
    };

    document.getElementById('lwsq-code').onclick = function () {
      sfxUI('tip');
      copyTextSafe(roomCode, 'ROOM CODE', 'यह 4-अक्षर का Room Code दोस्तों को भेजें: ' + roomCode);
    };

    document.getElementById('lwsq-invite').onclick = function () {
      sfxUI('tip');
      const link = buildInviteURL(roomCode, roomMode);
      const label = roomMode === 'ONLINE_AR' ? 'Clash 3D (2v2)' : (roomMode === 'TEAMS' ? 'Teams (3v3)' : 'Free For All');
      const txt = 'Laser Arena AR (' + label + ') में मेरे साथ खेलो!\nRoom Code: ' + roomCode + '\nसीधे जॉइन करने के लिए क्लिक करें:\n' + link;
      if (navigator.share) {
        navigator.share({ title: 'Laser Arena AR Invite', text: txt, url: link }).catch(function () {});
      } else {
        copyTextSafe(txt, 'INVITE LINK', 'इनवाइट लिंक कॉपी हो गया! WhatsApp पर भेजें:\n' + link);
      }
    };

    document.getElementById('lwsq-mic').onclick = function () {
      toggleMic();
    };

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
      if (roomRole !== 'HOST') {
        sfxUI('locked');
        return;
      }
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
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      } catch (e) {}
    }
    const allowed = ['FFA', 'TEAMS', 'ONLINE_AR'];
    const m = allowed.indexOf(inv.mode) !== -1 ? inv.mode : 'TEAMS';
    if (inv.code && inv.code.length === 4) {
      verifyAndJoinRoom(
        m,
        inv.code,
        function () { open('SQUAD'); },
        function (errMsg) {
          if (window.LW && window.LW.ui) {
            window.LW.ui.showAlert(errMsg, 'INVITE EXPIRED');
          }
          open('HOME');
        }
      );
      return true;
    }
    return false;
  }

  function open(tab) {
    cleanupHomeViewer();

    if ((!tab || tab === 'HOME') && consumePendingInvite()) {
      activeTab = 'MODES';
    } else {
      activeTab = tab || 'HOME';
    }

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
    if (rankHex) {
      rankHex.onclick = function () {
        cleanupHomeViewer();
        if (window.LW.ranks) window.LW.ranks.open(function () { open(activeTab); });
      };
    }

    const coinPlus = document.getElementById('lwn-coin-plus');
    if (coinPlus) {
      coinPlus.onclick = function () {
        cleanupHomeViewer();
        if (window.LW.wheel) window.LW.wheel.open(function () { open(activeTab); });
      };
    }

    const gearBtn = document.getElementById('lwn-gear');
    if (gearBtn) {
      gearBtn.onclick = function () {
        sfxUI('tab');
        cleanupHomeViewer();
        if (window.LW.settings && typeof window.LW.settings.open === 'function') {
          window.LW.settings.open();
        } else if (typeof window.switchLobbyTab === 'function') {
          window.switchLobbyTab('SETTINGS');
        }
      };
    }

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
    else if (activeTab === 'FRIENDS') renderFriendsBody(body);
    else if (activeTab === 'MODES') renderModesBody(body);
    else if (activeTab === 'SQUAD') renderSquadBody(body);
  }

  window.switchLobbyTab = function (tab) {
    if (tab === 'RANKS' && window.LW.ranks) {
      cleanupHomeViewer();
      window.LW.ranks.open(function () { open('HOME'); });
      return;
    }
    if (tab === 'SETTINGS') {
      cleanupHomeViewer();
      if (window.LW && window.LW.settings && typeof window.LW.settings.open === 'function') {
        window.LW.settings.open();
      }
      return;
    }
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
    cleanupHomeViewer: cleanupHomeViewer,
    getRoomInfo: function () {
      return { mode: roomMode, role: roomRole, code: roomCode, team: myTeam, aiBots: aiBotsEnabled };
    }
  };
})();