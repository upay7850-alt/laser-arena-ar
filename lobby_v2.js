/* lobby_v2.js - Laser Arena AR v3.9.5 (FIXED: Dynamic Rank Ladder Hexagon+3-Chevron Badge in Top-Left Lobby Header, Clash 3D Host ROUNDS Selector [5/7/11] w/ Full PeerJS Sync; standbyPeer, 140ms Dismiss Flush, Chat & Voice Preserved) */
(function () {
  let activeTab = 'HOME', expandedMode = null;
  let activeHomeSquad = null, activeProfileChar = null;
  let peerWaitTimer = null, joinTimeoutTimer = null, voiceKeepAliveTimer = null;
  let standbyRetryTimer = null, dismissPending = false;
  let autoplayUnlockBound = false, lifecycleBound = false, emoteCircleOpen = false;
  let standbyPeer = null;

  let chatState = 'closed', quickChatOpen = false, unreadChat = 0, lastChatRoomKey = '';
  let roomMode = 'PARTY', roomRole = 'HOST', roomCode = '', myTeam = 'ALPHA', aiBotsEnabled = false;
  let clashTotalRounds = 5;
  const chatHistory = [], senderColorMap = {};
  const SQUAD_COLORS = ['#facc15', '#38bdf8', '#4ade80', '#fb7185'];
  const QUICK_TAGS = [
    { id: 'fire', cls: 'qc-fire', icon: '🔥', label: 'FIRE' },
    { id: 'cool', cls: 'qc-cool', icon: '😎', label: 'COOL' },
    { id: 'hello', cls: 'qc-hello', icon: '👋', label: 'HELLO' },
    { id: 'hi', cls: 'qc-hi', icon: '✌️', label: 'HI!' },
    { id: 'start', cls: 'qc-start', icon: '🎮', label: 'GAME START' },
    { id: 'ready', cls: 'qc-ready', icon: '⚡', label: 'READY!' },
    { id: 'gg', cls: 'qc-gg', icon: '👑', label: 'GG!' },
    { id: 'shot', cls: 'qc-shot', icon: '🎯', label: 'NICE SHOT' },
    { id: 'lol', cls: 'qc-lol', icon: '😂', label: 'LOL' },
    { id: 'group', cls: 'qc-group', icon: '🛡️', label: 'GROUP UP' }
  ];
  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' }
    ]
  };
  const net = {
    peer: null, conns: {}, peersInfo: {}, calls: {}, inCalls: {}, outCalls: {},
    localStream: null, micOn: false, micDesiredOn: false, inMatch: false,
    mutedPeers: {}, audioEls: {}, statusText: 'OFFLINE',
    onDataListeners: [], onRosterChange: null
  };

  function normalizeClashRounds(v) {
    const n = Number(v);
    return (n === 7 || n === 11) ? n : 5;
  }
  function LF() { return window.LW && window.LW.lobbyFriends; }
  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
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
  function getMyUID() { return LF() ? LF().getMyUID() : String((window.LW.state && window.LW.state.uid) || ''); }
  function getMyVaultIDs() {
    if (window.LW.vault && typeof window.LW.vault.getLoadout === 'function') return window.LW.vault.getLoadout().ids;
    return (window.LW.state && window.LW.state.equippedVault) || {};
  }
  function resolveVaultLoadout(ids) {
    return (window.LW.vault && typeof window.LW.vault.getLoadout === 'function') ? window.LW.vault.getLoadout(ids) : { ids: ids || {}, visual: {} };
  }
  function getConnectedCount() { return 1 + Object.keys(net.peersInfo).length; }
  function hasSquadMembers() { return Object.keys(net.peersInfo).length >= 1; }
  function genCode() { return Math.random().toString(36).substring(2, 6).toUpperCase(); }

  function getSenderPeer() {
    if (standbyPeer && !standbyPeer.destroyed && standbyPeer.open) return standbyPeer;
    if (net.peer && !net.peer.destroyed && net.peer.open) return net.peer;
    if (standbyPeer && !standbyPeer.destroyed) return standbyPeer;
    return (net.peer && !net.peer.destroyed) ? net.peer : null;
  }

  function findQuickTag(id) {
    for (let i = 0; i < QUICK_TAGS.length; i++) if (QUICK_TAGS[i].id === id) return QUICK_TAGS[i];
    return null;
  }
  function getSenderColor(name, hintIdx) {
    const key = String(name || 'PLAYER').trim().toUpperCase();
    if (senderColorMap[key]) return senderColorMap[key];
    const used = Object.keys(senderColorMap).length;
    const idx = (typeof hintIdx === 'number' && hintIdx >= 0 && used === 0) ? (hintIdx % 4) : (used % 4);
    senderColorMap[key] = SQUAD_COLORS[idx];
    return senderColorMap[key];
  }
  function getMyColorIdx() {
    const col = getSenderColor(((window.LW.state && window.LW.state.name) || 'PLAYER'), roomRole === 'HOST' ? 0 : 1);
    const i = SQUAD_COLORS.indexOf(col);
    return i >= 0 ? i : 0;
  }
  function clearSquadChat() {
    chatHistory.length = 0;
    Object.keys(senderColorMap).forEach(function (k) { delete senderColorMap[k]; });
    unreadChat = 0; chatState = 'closed'; quickChatOpen = false; lastChatRoomKey = '';
    syncChatWidgetDOM();
  }
  function ensureRoomChatScoped(code) {
    const k = String(code || '').trim().toUpperCase();
    if (k && k !== lastChatRoomKey) { clearSquadChat(); lastChatRoomKey = k; }
  }
  function cleanupHomeViewer() {
    emoteCircleOpen = false;
    if (activeHomeSquad) { try { activeHomeSquad.destroy(); } catch (e) {} activeHomeSquad = null; }
    if (activeProfileChar) { try { activeProfileChar.destroy(); } catch (e) {} activeProfileChar = null; }
    if (window.LW.armory && window.LW.armory.cleanup) { try { window.LW.armory.cleanup(); } catch (e) {} }
    if (window.LW.store && window.LW.store.cleanup) { try { window.LW.store.cleanup(); } catch (e) {} }
  }
  function getMyProfile() {
    const st = window.LW.state, wId = st.equippedWeapon || 'spark9';
    return {
      id: net.peer ? net.peer.id : st.id, uid: getMyUID(), name: st.name, role: roomRole, team: myTeam,
      micOn: !!net.micOn, weapon: wId, finish: window.LW.getGunFinish(wId),
      card: st.equippedCard, effect: st.equippedEffect, vault: getMyVaultIDs()
    };
  }
  function getSquadMembersFor3D() {
    const me = getMyProfile(), others = Object.keys(net.peersInfo);
    const list = [{ id: String(me.id || 'self'), name: me.name, isHost: roomRole === 'HOST', isSelf: true, color: SQUAD_COLORS[0], tintColor: others.length ? SQUAD_COLORS[0] : null, loadout: resolveVaultLoadout(me.vault) }];
    for (let i = 0; i < others.length && list.length < 4; i++) {
      const pid = others[i], p = net.peersInfo[pid] || {}, col = SQUAD_COLORS[list.length % 4];
      list.push({ id: String(pid), name: p.name || 'PLAYER', isHost: p.role === 'HOST', isSelf: false, color: col, tintColor: col, loadout: resolveVaultLoadout(p.vault) });
    }
    return list;
  }
  function syncSquadUIClass() {
    const scr = document.getElementById('lw-lobby-v2'); if (!scr) return;
    scr.classList.remove('squad-2', 'squad-3', 'squad-4');
    if (activeTab === 'HOME') {
      const c = getConnectedCount();
      if (c >= 4) scr.classList.add('squad-4');
      else if (c === 3) scr.classList.add('squad-3');
      else if (c === 2) scr.classList.add('squad-2');
    }
  }
  function syncModeHeaderTitle() {
    const el = document.getElementById('lwn-mode-title');
    if (!el || activeTab !== 'SQUAD') return;
    el.textContent = roomMode === 'ONLINE_AR'
      ? ('CLASH 3D (2v2 • BO' + clashTotalRounds + ')')
      : (roomMode === 'TEAMS' ? 'TEAMS (3v3)' : 'FREE FOR ALL');
  }
  function syncHomeControls() {
    const inParty = hasSquadMembers();
    const mic = document.getElementById('lw-home-mic');
    if (mic) {
      mic.style.display = inParty ? 'inline-flex' : 'none';
      mic.className = 'lw-side-pill' + (net.micOn ? ' vault' : '');
      mic.style.borderColor = net.micOn ? '#00e676' : 'rgba(148,163,184,0.45)';
      mic.textContent = net.micOn ? '🎙️ VOICE ON' : '🔇 VOICE OFF';
    }
    const dis = document.getElementById('lw-home-dismiss');
    if (dis) { dis.style.display = inParty ? 'inline-flex' : 'none'; dis.textContent = roomRole === 'HOST' ? '❌ DISMISS' : '❌ LEAVE'; }
    const tc = document.getElementById('lw-home-teamcode');
    if (tc) { tc.style.display = (roomCode && inParty) ? 'inline-flex' : 'none'; tc.textContent = 'TEAM: ' + roomCode + ' 📋'; }
    const jb = document.getElementById('lw-home-join-code');
    if (jb) jb.style.display = inParty ? 'none' : 'inline-flex';
    syncSquadUIClass();
    if (LF()) LF().syncDots();
  }

  // ===== ZERO-AUTOFILL CHAT BOX =====
  function renderChatHTML(m) {
    const tg = findQuickTag(m.tagId);
    return tg ? '<span class="lw-sq-qc-badge ' + tg.cls + '">' + tg.icon + ' ' + esc(tg.label) + '</span>' : '<span style="color:#fff;">' + esc(m.text) + '</span>';
  }
  function pushChatLine(name, text, colorIdx, tagId) {
    const clean = String(text || '').trim().slice(0, 90); if (!clean) return;
    const sName = String(name || 'PLAYER').slice(0, 14);
    const m = { name: sName, text: clean, tagId: tagId || '', color: getSenderColor(sName, colorIdx) };
    chatHistory.push(m); if (chatHistory.length > 35) chatHistory.shift();
    if (chatState === 'closed') unreadChat = Math.min(99, unreadChat + 1);
    const logEl = document.getElementById('lw-sq-chat-log');
    if (chatState !== 'closed' && logEl) {
      const row = document.createElement('div'); row.className = 'lw-sq-chat-msg';
      row.innerHTML = '<b style="color:' + m.color + ';">' + esc(m.name) + ':</b> ' + renderChatHTML(m);
      logEl.appendChild(row); logEl.scrollTop = logEl.scrollHeight;
      const lastEl = document.getElementById('lw-sq-chat-last-line');
      if (lastEl) lastEl.innerHTML = '<b style="color:' + m.color + ';margin-right:4px;">' + esc(m.name) + ':</b> ' + renderChatHTML(m);
    } else syncChatWidgetDOM();
  }
  function syncChatWidgetDOM() {
    const box = document.getElementById('lw-sq-chat-box'); if (!box) return;
    const inRoom = box.getAttribute('data-in-room') === '1', show = inRoom || hasSquadMembers();
    box.classList.toggle('is-hidden', !show);
    if (!show) { chatState = 'closed'; quickChatOpen = false; unreadChat = 0; return; }
    box.className = 'lw-sq-chat-box' + (inRoom ? ' in-room' : '') + (chatState === 'closed' ? ' is-collapsed' : (chatState === 'expanded' ? ' is-open is-expanded' : ' is-open'));
    const last = chatHistory.length ? chatHistory[chatHistory.length - 1] : null;
    const lastHTML = last ? '<div class="lw-sq-chat-last" id="lw-sq-chat-last-line"><b style="color:' + last.color + ';margin-right:4px;">' + esc(last.name) + ':</b> ' + renderChatHTML(last) + '</div>' : '';
    const togHTML = '<button type="button" class="lw-sq-chat-toggle" id="lw-sq-chat-open">💬 CHAT BOX' + (unreadChat > 0 ? '<span class="lw-sq-chat-badge">' + unreadChat + '</span>' : '') + '</button>';
    if (chatState === 'closed') {
      box.innerHTML = inRoom ? (togHTML + lastHTML) : (lastHTML + togHTML);
      const openFn = function () { sfxUI('tip'); chatState = 'open'; unreadChat = 0; syncChatWidgetDOM(); const i = document.getElementById('lw-sq-chat-inp'); if (i) setTimeout(function () { try { i.focus(); } catch (e) {} }, 40); };
      if (box.querySelector('#lw-sq-chat-open')) box.querySelector('#lw-sq-chat-open').onclick = openFn;
      if (box.querySelector('#lw-sq-chat-last-line')) box.querySelector('#lw-sq-chat-last-line').onclick = openFn;
      return;
    }
    const prev = document.getElementById('lw-sq-chat-inp'), prevVal = prev ? prev.value : '';
    const msgsHTML = chatHistory.slice(chatState === 'expanded' ? -15 : -5).map(function (m) {
      return '<div class="lw-sq-chat-msg"><b style="color:' + m.color + ';">' + esc(m.name) + ':</b> ' + renderChatHTML(m) + '</div>';
    }).join('') || '<div style="color:#94a3b8;font-size:10px;">⚡ दबाकर क्विक टैग भेजें या नीचे लिखें!</div>';
    const qcHTML = quickChatOpen ? '<div class="lw-sq-qc-drawer">' + QUICK_TAGS.map(function (tg) { return '<button type="button" class="lw-sq-qc-chip ' + tg.cls + '" data-qctag="' + tg.id + '">' + tg.icon + ' ' + esc(tg.label) + '</button>'; }).join('') + '</div>' : '';
    const popHTML = '<div class="lw-sq-chat-popup"><div class="lw-sq-chat-head"><span class="lw-sq-chat-title">💬 CHAT BOX</span><div class="lw-sq-chat-actions"><button type="button" class="lw-sq-chat-expand" id="lw-sq-chat-exp">' + (chatState === 'expanded' ? '▼' : '▲') + '</button><button type="button" class="lw-sq-chat-close" id="lw-sq-chat-cls">✕</button></div></div><div class="lw-sq-chat-log" id="lw-sq-chat-log">' + msgsHTML + '</div>' + qcHTML + '<div class="lw-sq-chat-row"><button type="button" class="lw-sq-qc-toggle' + (quickChatOpen ? ' is-on' : '') + '" id="lw-sq-qc-btn">⚡</button><input id="lw-sq-chat-inp" class="lw-sq-chat-inp" data-no-fs="1" maxlength="80" placeholder="मैसेज लिखें..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" /><button type="button" class="lw-sq-chat-send" id="lw-sq-chat-send">SEND</button></div></div>';
    box.innerHTML = inRoom ? (togHTML + lastHTML + popHTML) : popHTML;
    const lg = box.querySelector('#lw-sq-chat-log'); if (lg) lg.scrollTop = lg.scrollHeight;
    const inp = box.querySelector('#lw-sq-chat-inp'); if (inp && prevVal) inp.value = prevVal;
    const closeFn = function () { sfxUI('close'); chatState = 'closed'; quickChatOpen = false; syncChatWidgetDOM(); };
    if (box.querySelector('#lw-sq-chat-open')) box.querySelector('#lw-sq-chat-open').onclick = closeFn;
    box.querySelector('#lw-sq-chat-cls').onclick = closeFn;
    box.querySelector('#lw-sq-chat-exp').onclick = function () { sfxUI('tip'); chatState = chatState === 'expanded' ? 'open' : 'expanded'; syncChatWidgetDOM(); };
    box.querySelector('#lw-sq-qc-btn').onclick = function () { sfxUI('tip'); quickChatOpen = !quickChatOpen; syncChatWidgetDOM(); };
    function send(custom, tagId) {
      const iEl = document.getElementById('lw-sq-chat-inp'), txt = custom !== undefined ? String(custom).trim() : (iEl ? iEl.value.trim() : '');
      if (!txt) return;
      sfxUI('tip');
      const myName = (window.LW.state && window.LW.state.name) || 'PLAYER', ci = getMyColorIdx();
      pushChatLine(myName, txt, ci, tagId || '');
      broadcast({ type: 'squad_chat', name: myName, text: txt, tagId: tagId || '', colorIdx: ci });
      if (tagId) { quickChatOpen = false; syncChatWidgetDOM(); } else if (iEl) iEl.value = '';
    }
    box.querySelectorAll('[data-qctag]').forEach(function (b) { b.onclick = function () { const tg = findQuickTag(this.getAttribute('data-qctag')); if (tg) send(tg.icon + ' ' + tg.label, tg.id); }; });
    box.querySelector('#lw-sq-chat-send').onclick = function () { send(); };
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
  }
  function chatShell(inRoom) {
    return '<div class="lw-sq-chat-box' + (inRoom ? ' in-room' : '') + ((inRoom || hasSquadMembers()) ? '' : ' is-hidden') + '" id="lw-sq-chat-box" data-in-room="' + (inRoom ? '1' : '0') + '" data-no-fs="1"></div>';
  }

  // ===== PEERJS + AUTO-RETRY STANDBY UID + PERSISTENT VOICE =====
  function ensureStandbyUIDPeer() {
    if (net.inMatch || !LF()) return;
    if (standbyPeer && !standbyPeer.destroyed) {
      if (standbyPeer.disconnected) {
        try { standbyPeer.reconnect(); } catch (e) {}
      }
      return;
    }
    if (typeof window.Peer === 'undefined') {
      if (!standbyRetryTimer) {
        standbyRetryTimer = setTimeout(function () {
          standbyRetryTimer = null;
          ensureStandbyUIDPeer();
        }, 600);
      }
      return;
    }
    clearTimeout(standbyRetryTimer);
    standbyRetryTimer = null;
    const uidClean = LF().cleanUIDForPeer(getMyUID()); if (!uidClean) return;
    try {
      standbyPeer = new window.Peer('LWAR-UID-' + uidClean, { config: ICE_CONFIG });
      standbyPeer.on('connection', function (c) {
        c.on('data', function (d) { LF().handleStandbyPacket(c, d, { getMyProfile: getMyProfile, showInvite: showIncomingInvitePopup }); });
      });
      standbyPeer.on('disconnected', function () {
        if (!net.inMatch && standbyPeer && !standbyPeer.destroyed) {
          setTimeout(function () {
            try { if (standbyPeer && !standbyPeer.destroyed && standbyPeer.disconnected) standbyPeer.reconnect(); } catch (e) {}
          }, 700);
        }
      });
      standbyPeer.on('error', function () {});
    } catch (e) {}
  }
  function destroyStandbyUIDPeer() {
    clearTimeout(standbyRetryTimer);
    standbyRetryTimer = null;
    if (standbyPeer) { try { standbyPeer.destroy(); } catch (e) {} standbyPeer = null; }
  }
  function broadcast(obj) {
    Object.keys(net.conns).forEach(function (pid) { const c = net.conns[pid]; if (c && c.open) { try { c.send(obj); } catch (e) {} } });
  }
  function notifyRoster() {
    if (!hasSquadMembers() && !roomCode && !net.inMatch) { chatState = 'closed'; quickChatOpen = false; unreadChat = 0; }
    if (!net.inMatch) ensureStandbyUIDPeer();
    if (activeHomeSquad && activeHomeSquad.setSquad) activeHomeSquad.setSquad(getSquadMembersFor3D());
    syncHomeControls(); syncChatWidgetDOM(); syncModeHeaderTitle();
    if (typeof net.onRosterChange === 'function') net.onRosterChange();
  }
  function resumeAudio() { Object.keys(net.audioEls).forEach(function (k) { const el = net.audioEls[k]; if (el && el.srcObject && el.paused) el.play().catch(function () {}); }); }
  function micHealthy() { return !!(net.localStream && net.localStream.getAudioTracks().some(function (tr) { return tr.readyState === 'live'; })); }
  async function getMicStream() {
    window.LW._inPermissionPrompt = true;
    try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
    finally { setTimeout(function () { window.LW._inPermissionPrompt = false; }, 350); }
  }
  function attachAudio(pid, stream) {
    if (!stream) return;
    if (!autoplayUnlockBound) { autoplayUnlockBound = true; document.addEventListener('pointerup', resumeAudio, { passive: true }); document.addEventListener('click', resumeAudio, { passive: true }); }
    let el = net.audioEls[pid];
    if (!el) { el = document.createElement('audio'); el.autoplay = true; el.playsInline = true; el.volume = 1; el.style.display = 'none'; document.body.appendChild(el); net.audioEls[pid] = el; }
    if (el.srcObject !== stream) el.srcObject = stream;
    el.muted = !!net.mutedPeers[pid]; el.play().catch(function () {});
  }
  function callPeer(pid, force) {
    if (!net.micDesiredOn || !micHealthy() || !net.peer || !pid) return;
    if (!force && net.outCalls[pid] && net.outCalls[pid].open) return;
    if (force && net.outCalls[pid]) { try { net.outCalls[pid].close(); } catch (e) {} delete net.outCalls[pid]; }
    try {
      const c = net.peer.call(pid, net.localStream, { metadata: { sender: net.peer.id } });
      if (c) {
        net.outCalls[pid] = c; net.calls[pid] = c;
        c.on('stream', function (rs) { attachAudio(pid, rs); });
        c.on('close', function () { if (net.outCalls[pid] === c) delete net.outCalls[pid]; if (net.micDesiredOn && net.conns[pid] && net.conns[pid].open) setTimeout(function () { callPeer(pid, false); }, 1200); });
        c.on('error', function () { if (net.outCalls[pid] === c) delete net.outCalls[pid]; });
      }
    } catch (e) {}
  }
  async function keepVoiceAlive() {
    resumeAudio();
    if (net.peer && net.peer.disconnected && !net.peer.destroyed) { try { net.peer.reconnect(); } catch (e) {} }
    if (!net.micDesiredOn) return;
    if (!micHealthy()) {
      try {
        const s = await getMicStream();
        if (!net.micDesiredOn) { s.getTracks().forEach(function (tr) { tr.stop(); }); return; }
        net.localStream = s; net.micOn = true; s.getAudioTracks().forEach(function (tr) { tr.enabled = true; });
        if (window.LW.sfx && window.LW.sfx.setVoiceSafe) window.LW.sfx.setVoiceSafe(true);
        Object.keys(net.conns).forEach(function (pid) { callPeer(pid, true); });
        broadcast({ type: 'mic_state', micOn: true }); notifyRoster();
      } catch (e) {}
      return;
    }
    net.micOn = true; net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = true; });
    Object.keys(net.conns).forEach(function (pid) { if (net.conns[pid] && net.conns[pid].open) callPeer(pid, false); });
  }
  function startVoiceLoop() {
    if (voiceKeepAliveTimer) return;
    voiceKeepAliveTimer = setInterval(function () {
      if (net.peer && !net.peer.destroyed && (net.micDesiredOn || Object.keys(net.conns).length)) {
        resumeAudio();
        if (net.peer.disconnected) { try { net.peer.reconnect(); } catch (e) {} }
        if (net.micDesiredOn && micHealthy()) Object.keys(net.conns).forEach(function (pid) { if (net.conns[pid] && net.conns[pid].open) callPeer(pid, false); });
        broadcast({ type: 'voice_keepalive', micOn: !!net.micOn });
      }
    }, 5000);
  }
  function bindLifecycle() {
    if (lifecycleBound) return; lifecycleBound = true;
    ['visibilitychange', 'pageshow', 'focus', 'online'].forEach(function (ev) {
      (ev === 'visibilitychange' ? document : window).addEventListener(ev, function () {
        if (document.visibilityState !== 'hidden') {
          setTimeout(function () {
            keepVoiceAlive();
            if (!net.inMatch) ensureStandbyUIDPeer();
            if (LF() && window.LW.backend && window.LW.backend.isConfigured && window.LW.backend.isConfigured()) {
              LF().refreshPendingRequests();
            }
          }, 300);
        }
      });
    });
  }
  async function toggleMic() {
    if (net.micDesiredOn && net.micOn) {
      net.micDesiredOn = false; net.micOn = false;
      if (net.localStream) net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = false; });
      if (window.LW.sfx && window.LW.sfx.setVoiceSafe) window.LW.sfx.setVoiceSafe(false);
      sfxUI('toggle_off'); broadcast({ type: 'mic_state', micOn: false }); notifyRoster(); return false;
    }
    if (!micHealthy()) {
      try { net.localStream = await getMicStream(); }
      catch (e) { sfxUI('locked'); window.LW.ui.showAlert('माइक्रोफोन की अनुमति नहीं मिली!', 'VOICE CHAT'); return false; }
    }
    net.micDesiredOn = true; net.micOn = true; net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = true; });
    if (window.LW.sfx && window.LW.sfx.setVoiceSafe) window.LW.sfx.setVoiceSafe(true);
    sfxUI('toggle_on');
    if (net.peer) Object.keys(net.conns).forEach(function (pid) { if (net.conns[pid] && net.conns[pid].open) callPeer(pid, false); });
    broadcast({ type: 'mic_state', micOn: true }); resumeAudio(); startVoiceLoop(); notifyRoster(); return true;
  }
  function setPeerMuted(pid, m) { net.mutedPeers[pid] = !!m; if (net.audioEls[pid]) net.audioEls[pid].muted = !!m; notifyRoster(); }
  function togglePeerMute(pid) { sfxUI('tip'); setPeerMuted(pid, !net.mutedPeers[pid]); }
  function addDataListener(fn) { if (typeof fn === 'function' && net.onDataListeners.indexOf(fn) === -1) net.onDataListeners.push(fn); }
  function removeDataListener(fn) { const i = net.onDataListeners.indexOf(fn); if (i !== -1) net.onDataListeners.splice(i, 1); }

  function pickTeam(info, mode) {
    if (mode !== 'TEAMS' && mode !== 'ONLINE_AR') return 'ALPHA';
    const cap = mode === 'ONLINE_AR' ? 2 : 3; let a = 0, b = 0;
    Object.keys(info).forEach(function (k) { if (info[k] && info[k].team === 'BRAVO') b++; else a++; });
    return (b < cap && b <= a) ? 'BRAVO' : (a < cap ? 'ALPHA' : 'BRAVO');
  }
  function dropPeer(pid) {
    delete net.conns[pid]; delete net.peersInfo[pid];
    if (net.inCalls[pid]) { try { net.inCalls[pid].close(); } catch (e) {} delete net.inCalls[pid]; }
    if (net.outCalls[pid]) { try { net.outCalls[pid].close(); } catch (e) {} delete net.outCalls[pid]; }
    if (net.calls[pid]) delete net.calls[pid];
    if (net.audioEls[pid]) { net.audioEls[pid].remove(); delete net.audioEls[pid]; }
    notifyRoster();
  }
  function launchMatch(smMode, useBots, roundsOverride) {
    const tr = normalizeClashRounds(roundsOverride || clashTotalRounds);
    clashTotalRounds = tr;
    net.inMatch = true; destroyStandbyUIDPeer(); cleanupHomeViewer(); if (LF()) LF().closeDrawer();
    setTimeout(keepVoiceAlive, 600);
    if (smMode === 'ONLINE_AR' && window.LW.arena3d) window.LW.arena3d.start({ isHost: roomRole === 'HOST', aiBots: !!useBots, keepRoom: true, totalRounds: tr });
    else if (window.LW.combat) window.LW.combat.start(smMode, { isHost: roomRole === 'HOST', aiBots: !!useBots, matchMinutes: 5, keepRoom: true });
  }
  function returnToRoom() {
    net.inMatch = false; resumeAudio(); ensureStandbyUIDPeer();
    if (net.micDesiredOn) keepVoiceAlive();
    if (roomCode && roomMode !== 'PARTY' && (net.peer || Object.keys(net.conns).length)) {
      broadcast({ type: 'team_update', profile: getMyProfile() }); open('SQUAD');
    } else open('HOME');
  }

  function showIncomingInvitePopup(inv) {
    if (!LF()) return;
    LF().showIncomingInvite(inv, function (acc) {
      const m = ['FFA', 'TEAMS', 'ONLINE_AR', 'PARTY'].indexOf(acc.mode) !== -1 ? acc.mode : 'PARTY';
      const wantHome = acc.target === 'HOME' || m === 'PARTY';
      verifyAndJoinRoom(m, acc.roomCode, function (hostMode) {
        open(wantHome || hostMode === 'PARTY' ? 'HOME' : 'SQUAD');
      }, function (err) { if (window.LW.ui) window.LW.ui.showAlert(err, 'INVITE'); });
    });
  }
  if (window.LW.backend && window.LW.backend.setInviteHandler) window.LW.backend.setInviteHandler(showIncomingInvitePopup);

  function wireConn(conn, hooks) {
    const pid = conn.peer;
    conn.on('open', function () {
      const existing = Object.keys(net.conns);
      net.conns[pid] = conn; net.statusText = 'CONNECTED'; startVoiceLoop();
      if (roomRole === 'HOST') {
        const cap = roomMode === 'TEAMS' ? 6 : 4;
        if (1 + Object.keys(net.peersInfo).length >= cap) {
          try { conn.send({ type: 'room_welcome', accepted: false, reason: 'ROOM_FULL' }); } catch (e) {}
          setTimeout(function () { try { conn.close(); } catch (e) {} }, 180); return;
        }
        try { conn.send({ type: 'room_welcome', accepted: true, mode: roomMode, aiBots: aiBotsEnabled, totalRounds: clashTotalRounds, existingPeers: existing, hostProfile: getMyProfile() }); } catch (e) {}
      }
      try { conn.send({ type: 'hello', profile: getMyProfile() }); } catch (e) {}
      if (net.micDesiredOn && micHealthy()) callPeer(pid, false);
      notifyRoster();
    });
    conn.on('data', function (d) {
      if (!d || typeof d !== 'object') return;
      if (d.type === 'voice_keepalive') { if (net.peersInfo[pid] && typeof d.micOn === 'boolean') net.peersInfo[pid].micOn = d.micOn; return; }
      if (d.type === 'room_welcome' && hooks && !hooks.settled) {
        if (!d.accepted) { hooks.reject(d.reason === 'ROOM_FULL' ? 'यह टीम/रूम पहले से फुल है!' : 'कनेक्शन अस्वीकार कर दिया गया।'); return; }
        roomMode = d.mode || roomMode; aiBotsEnabled = !!d.aiBots;
        if (d.totalRounds) clashTotalRounds = normalizeClashRounds(d.totalRounds);
        if (d.hostProfile) net.peersInfo[pid] = d.hostProfile;
        if (Array.isArray(d.existingPeers) && net.peer) d.existingPeers.forEach(function (oid) { if (oid && oid !== net.peer.id && !net.conns[oid]) try { wireConn(net.peer.connect(oid, { reliable: true }), null); } catch (e) {} });
        myTeam = pickTeam(net.peersInfo, roomMode);
        try { conn.send({ type: 'hello', profile: getMyProfile() }); } catch (e) {}
        hooks.accept(roomMode); return;
      }
      if (d.type === 'goto_room') {
        roomMode = d.mode || 'ONLINE_AR'; roomCode = d.code || roomCode;
        if (d.totalRounds) clashTotalRounds = normalizeClashRounds(d.totalRounds);
        open('SQUAD');
      }
      else if (d.type === 'member_leave') { const nm = (net.peersInfo[pid] && net.peersInfo[pid].name) || 'PLAYER'; dropPeer(pid); if (LF()) LF().showToast(nm + ' टीम छोड़कर चला गया', '#facc15'); }
      else if (d.type === 'squad_dismiss') { sfxUI('back'); leaveRoom(); if (window.LW.ui) window.LW.ui.showAlert('होस्ट ने टीम हटा दी।', 'PARTY DISMISSED'); open('HOME'); }
      else if ((d.type === 'hello' || d.type === 'team_update') && d.profile) { net.peersInfo[pid] = d.profile; if (net.micDesiredOn && micHealthy()) callPeer(pid, false); notifyRoster(); }
      else if (d.type === 'vault_update' && d.vault && net.peersInfo[pid]) { net.peersInfo[pid].vault = d.vault; if (activeHomeSquad) activeHomeSquad.updateMemberLoadout(pid, resolveVaultLoadout(d.vault)); }
      else if (d.type === 'emote' && d.emoteId) { if (activeHomeSquad) activeHomeSquad.playEmoteFor(pid, d.emoteId); net.onDataListeners.forEach(function (fn) { try { fn(pid, d); } catch (e) {} }); }
      else if (d.type === 'squad_chat' && d.text) pushChatLine(d.name || (net.peersInfo[pid] && net.peersInfo[pid].name) || 'PLAYER', d.text, d.colorIdx, d.tagId || '');
      else if (d.type === 'room_invite' && d.roomCode) showIncomingInvitePopup({ source: 'peerjs', fromName: d.fromName, roomCode: d.roomCode, mode: d.mode, target: d.target });
      else if (d.type === 'mic_state' && net.peersInfo[pid]) { net.peersInfo[pid].micOn = !!d.micOn; notifyRoster(); }
      else if (d.type === 'ai_bots_update') { aiBotsEnabled = !!d.aiBots; notifyRoster(); }
      else if (d.type === 'clash_rounds_update') { clashTotalRounds = normalizeClashRounds(d.totalRounds); notifyRoster(); }
      else if (d.type === 'start_match') {
        if (typeof d.aiBots === 'boolean') aiBotsEnabled = d.aiBots;
        if (d.totalRounds) clashTotalRounds = normalizeClashRounds(d.totalRounds);
        launchMatch(d.mode || roomMode, aiBotsEnabled, clashTotalRounds);
      }
      else net.onDataListeners.forEach(function (fn) { try { fn(pid, d); } catch (e) {} });
    });
    conn.on('error', function () { if (hooks && !hooks.settled) hooks.reject('कनेक्शन नहीं हो पाया।'); });
    conn.on('close', function () { if (hooks && !hooks.settled) hooks.reject('कनेक्शन बंद हो गया।'); dropPeer(pid); });
  }
  function attachPeerHandlers(pObj) {
    pObj.on('connection', function (c) { wireConn(c, null); });
    pObj.on('call', function (c) {
      try { c.answer(); } catch (e) {} net.inCalls[c.peer] = c;
      c.on('stream', function (rs) { attachAudio(c.peer, rs); });
      c.on('close', function () { if (net.inCalls[c.peer] === c) delete net.inCalls[c.peer]; });
      if (net.micDesiredOn && micHealthy()) callPeer(c.peer, false);
    });
    pObj.on('disconnected', function () { if (net.peer === pObj && !pObj.destroyed) setTimeout(function () { try { if (net.peer === pObj && pObj.disconnected) pObj.reconnect(); } catch (e) {} }, 800); });
  }
  function leaveRoom() {
    if (peerWaitTimer) { clearTimeout(peerWaitTimer); peerWaitTimer = null; }
    if (joinTimeoutTimer) { clearTimeout(joinTimeoutTimer); joinTimeoutTimer = null; }
    if (voiceKeepAliveTimer) { clearInterval(voiceKeepAliveTimer); voiceKeepAliveTimer = null; }
    Object.keys(net.conns).forEach(function (k) { try { net.conns[k].close(); } catch (e) {} });
    Object.keys(net.inCalls).forEach(function (k) { try { net.inCalls[k].close(); } catch (e) {} });
    Object.keys(net.outCalls).forEach(function (k) { try { net.outCalls[k].close(); } catch (e) {} });
    Object.keys(net.audioEls).forEach(function (k) { try { net.audioEls[k].remove(); } catch (e) {} });
    net.conns = {}; net.inCalls = {}; net.outCalls = {}; net.calls = {}; net.peersInfo = {}; net.audioEls = {}; net.mutedPeers = {};
    if (net.peer) { try { net.peer.destroy(); } catch (e) {} net.peer = null; }
    if (net.localStream) { net.localStream.getTracks().forEach(function (tr) { tr.stop(); }); net.localStream = null; }
    net.micOn = false; net.micDesiredOn = false; net.inMatch = false; net.statusText = 'OFFLINE'; net.onRosterChange = null;
    roomCode = ''; roomMode = 'PARTY'; roomRole = 'HOST'; myTeam = 'ALPHA'; aiBotsEnabled = false; clashTotalRounds = 5;
    clearSquadChat();
    if (window.LW.sfx && window.LW.sfx.setVoiceSafe) window.LW.sfx.setVoiceSafe(false);
    if (activeHomeSquad && activeHomeSquad.setSquad) activeHomeSquad.setSquad(getSquadMembersFor3D());
    syncHomeControls(); ensureStandbyUIDPeer();
  }
  function dismissLobbyParty() {
    if (dismissPending) return;
    sfxUI('back');
    if (hasSquadMembers()) {
      dismissPending = true;
      broadcast(roomRole === 'HOST' ? { type: 'squad_dismiss' } : { type: 'member_leave' });
      setTimeout(function () {
        dismissPending = false;
        leaveRoom();
        open('HOME');
      }, 140);
    } else {
      leaveRoom();
      open('HOME');
    }
  }
  function createHostRoom(mode, code, attempt) {
    if (typeof window.Peer === 'undefined') {
      if ((attempt || 0) < 16) peerWaitTimer = setTimeout(function () { createHostRoom(mode, code, (attempt || 0) + 1); }, 250);
      else { net.statusText = 'LOCAL SOLO'; notifyRoster(); }
      return;
    }
    net.statusText = 'CREATING...'; notifyRoster();
    try {
      net.peer = new window.Peer('LWAR2-' + code, { config: ICE_CONFIG });
      net.peer.on('open', function () { net.statusText = 'ROOM READY'; startVoiceLoop(); notifyRoster(); });
      attachPeerHandlers(net.peer);
      net.peer.on('error', function (err) {
        if (err && err.type === 'unavailable-id') { initHostRoom(mode, genCode()); return; }
        net.statusText = 'LOCAL READY'; notifyRoster();
      });
    } catch (e) { net.statusText = 'LOCAL READY'; notifyRoster(); }
  }
  function initHostRoom(mode, code) {
    leaveRoom(); roomMode = mode || 'PARTY'; roomRole = 'HOST'; roomCode = code || genCode(); myTeam = 'ALPHA'; clashTotalRounds = 5;
    ensureRoomChatScoped(roomCode); bindLifecycle(); createHostRoom(roomMode, roomCode, 0);
  }
  function initPartyForInvite() {
    if (!roomCode || !net.peer || net.peer.destroyed) initHostRoom('PARTY', genCode());
    return roomCode;
  }
  function verifyAndJoinRoom(mode, code, onSuccess, onFail) {
    leaveRoom(); roomMode = mode || 'PARTY'; roomRole = 'JOIN'; roomCode = String(code || '').toUpperCase(); myTeam = 'BRAVO';
    ensureRoomChatScoped(roomCode); bindLifecycle();
    let settled = false;
    const hooks = {
      get settled() { return settled; },
      accept: function (hm) { if (settled) return; settled = true; clearTimeout(joinTimeoutTimer); if (onSuccess) onSuccess(hm); },
      reject: function (msg) { if (settled) return; settled = true; clearTimeout(joinTimeoutTimer); leaveRoom(); if (onFail) onFail(msg || 'गलत कोड!'); }
    };
    function tryJoin(n) {
      if (settled) return;
      if (typeof window.Peer === 'undefined') { if (n < 16) peerWaitTimer = setTimeout(function () { tryJoin(n + 1); }, 250); else hooks.reject('नेटवर्क लोड नहीं हो पाया।'); return; }
      joinTimeoutTimer = setTimeout(function () { hooks.reject('टीम/रूम नहीं मिला (Timeout)!'); }, 7500);
      try {
        net.peer = new window.Peer('LWAR2-' + roomCode + '-' + Math.floor(1000 + Math.random() * 8999), { config: ICE_CONFIG });
        attachPeerHandlers(net.peer);
        net.peer.on('open', function () { if (!settled) wireConn(net.peer.connect('LWAR2-' + roomCode, { reliable: true }), hooks); });
        net.peer.on('error', function (err) { if (!settled) hooks.reject(err && err.type === 'peer-unavailable' ? 'गलत कोड (' + roomCode + ')!' : 'जुड़ने में समस्या आई।'); });
      } catch (e) { hooks.reject('कनेक्शन शुरू नहीं हो सका।'); }
    }
    tryJoin(0);
  }

  function openJoinCodeModal(mode) {
    sfxUI('card');
    const old = document.getElementById('lw-join-modal'); if (old) old.remove();
    const wrap = document.createElement('div'); wrap.id = 'lw-join-modal'; wrap.className = 'lw-modal-overlay';
    wrap.innerHTML = '<div class="lw-modal-box" style="max-width:410px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><span class="font-hud" style="color:#38bdf8;font-size:15px;">' + esc(mode === 'PARTY' ? 'JOIN TEAM CODE' : t('join_room')) + '</span><button class="lw-btn-danger" id="lwjm-x" style="padding:3px 10px;">✕</button></div><input id="lwjm-inp" class="lw-text-inp" data-no-fs="1" maxlength="4" placeholder="ABCD" autocomplete="off" style="font-family:var(--lw-font-hud);font-size:24px;text-align:center;letter-spacing:8px;padding:10px;text-transform:uppercase;margin-bottom:8px;" /><div id="lwjm-err" style="font-size:12px;font-weight:800;color:#f87171;min-height:16px;margin-bottom:8px;text-align:center;"></div><div style="display:flex;justify-content:flex-end;gap:10px;"><button class="lw-btn-dark" id="lwjm-no">' + esc(t('cancel')) + '</button><button class="lw-btn-green" id="lwjm-go">JOIN</button></div></div>';
    document.body.appendChild(wrap);
    const inp = wrap.querySelector('#lwjm-inp'), errEl = wrap.querySelector('#lwjm-err'), goBtn = wrap.querySelector('#lwjm-go'); let busy = false;
    setTimeout(function () { inp.focus(); }, 60);
    function go() {
      if (busy) return;
      const code = inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (code.length < 4) { sfxUI('locked'); errEl.textContent = 'पूरा 4 अक्षर का कोड डालें!'; return; }
      busy = true; goBtn.disabled = true; goBtn.textContent = '...'; errEl.style.color = '#38bdf8'; errEl.textContent = 'जुड़ रहे हैं...';
      verifyAndJoinRoom(mode, code, function (hm) { busy = false; sfxUI('continue'); wrap.remove(); open(hm === 'PARTY' || mode === 'PARTY' ? 'HOME' : 'SQUAD'); }, function (msg) { busy = false; goBtn.disabled = false; goBtn.textContent = 'JOIN'; errEl.style.color = '#f87171'; errEl.textContent = msg; });
    }
    const cls = function () { if (busy) leaveRoom(); sfxUI('close'); wrap.remove(); };
    wrap.querySelector('#lwjm-x').onclick = cls; wrap.querySelector('#lwjm-no').onclick = cls; goBtn.onclick = go;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }
  function openFriendsDrawer() {
    if (!LF()) return;
    LF().openDrawer({
      getSenderPeer: getSenderPeer, ensureStandby: ensureStandbyUIDPeer, getMyProfile: getMyProfile,
      getRoomCode: function () { return roomCode; }, initPartyForInvite: initPartyForInvite,
      getInviteMeta: function () { return activeTab === 'SQUAD' && roomMode !== 'PARTY' ? { mode: roomMode, target: 'SQUAD' } : { mode: 'PARTY', target: 'HOME' }; },
      broadcast: broadcast, showInvite: showIncomingInvitePopup
    });
  }
  function closeFriendsDrawer() { if (LF()) LF().closeDrawer(); }

  // ===== MULTI-EMOTE RING =====
  function renderEmoteRing() {
    const h = document.getElementById('lw-emote-ring-holder'); if (!h) return;
    if (!emoteCircleOpen) { h.innerHTML = ''; return; }
    const raw = (window.LW.vault && window.LW.vault.getEquippedEmotes) ? window.LW.vault.getEquippedEmotes() : [];
    const eqIds = (window.LW.state && Array.isArray(window.LW.state.equippedEmotes)) ? window.LW.state.equippedEmotes : null;
    const emotes = raw.filter(function (em) {
      if (!em || em.unlocked === false || em.equipped === false) return false;
      if (eqIds && em.equipped === undefined) return eqIds.indexOf(em.id) !== -1;
      return true;
    });
    if (!emotes.length) {
      h.innerHTML = '<div class="lw-emote-ring" style="width:auto;height:auto;padding:12px 14px;border-radius:12px;display:flex;flex-direction:column;gap:8px;align-items:center;"><div style="font-size:11px;font-weight:900;color:#cbd5e1;white-space:nowrap;">कोई इमोट लगा नहीं है — Vault से लगाएँ</div><div style="display:flex;gap:8px;"><button type="button" class="lw-btn-blue" id="lw-em-vault" style="padding:4px 10px;font-size:10px;">VAULT</button><button type="button" id="lw-em-close" class="lw-btn-danger" style="padding:4px 9px;font-size:10px;">✕</button></div></div>';
      h.querySelector('#lw-em-vault').onclick = function () { sfxUI('tab'); emoteCircleOpen = false; renderEmoteRing(); if (window.LW.vault) window.LW.vault.openModal('EMOTE'); };
      h.querySelector('#lw-em-close').onclick = function () { sfxUI('close'); emoteCircleOpen = false; renderEmoteRing(); };
      return;
    }
    const btns = emotes.slice(0, 4).map(function (em, i) { return '<button type="button" class="lw-emote-slot s' + i + '" data-emp="' + esc(em.id) + '">' + (em.icon || '🕺') + '</button>'; }).join('');
    h.innerHTML = '<div class="lw-emote-ring">' + btns + '<button type="button" id="lw-em-close" class="lw-btn-danger" style="width:28px;height:28px;border-radius:50%;padding:0;font-size:11px;">✕</button></div>';
    h.querySelector('#lw-em-close').onclick = function () { sfxUI('close'); emoteCircleOpen = false; renderEmoteRing(); };
    h.querySelectorAll('[data-emp]').forEach(function (b) {
      b.onclick = function () {
        const id = this.getAttribute('data-emp'); sfxUI('claim'); emoteCircleOpen = false; renderEmoteRing();
        if (activeHomeSquad) activeHomeSquad.playEmoteFor(String(getMyProfile().id || 'self'), id);
        broadcast({ type: 'emote', emoteId: id });
      };
    });
  }

  // ===== UI RENDERS =====
  function renderTopNav() {
    const st = window.LW.state, rInfo = window.LW.getRankInfo();
    const isMain = ['HOME', 'ARMORY', 'STANDINGS', 'STORE', 'PROFILE'].indexOf(activeTab) !== -1;
    const modeTitle = roomMode === 'ONLINE_AR' ? ('CLASH 3D (2v2 • BO' + clashTotalRounds + ')') : (roomMode === 'TEAMS' ? 'TEAMS (3v3)' : 'FREE FOR ALL');
    const rankBadgeInner = (window.LW.ranks && typeof window.LW.ranks.getRankBadgeHTML === 'function')
      ? window.LW.ranks.getRankBadgeHTML(rInfo.current.color, { width: 32, height: 36, iconSize: 16 })
      : '<span style="color:' + rInfo.current.color + ';font-size:15px;">▲</span>';
    return '<div class="lw-top-nav"><div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' + (activeTab !== 'HOME' ? '<button class="lw-back-btn" id="lwn-back">&lt;</button>' : '') +
      '<div id="hud-rank-hex" title="' + esc(rInfo.current.name) + '" style="width:36px;height:40px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;filter:drop-shadow(0 0 8px ' + rInfo.current.color + '66);flex-shrink:0;">' + rankBadgeInner + '</div></div>' +
      (isMain ? '<div class="lw-nav-tabs">' + ['HOME', 'ARMORY', 'STANDINGS', 'STORE', 'PROFILE'].map(function (tb) {
        const lbl = tb === 'STORE' ? '<span class="lw-free-pill">' + esc(t('free')) + '</span>' + esc(t('store')) : (tb === 'PROFILE' ? 'PROFILE' : esc(t(tb.toLowerCase())));
        return '<div class="lw-nav-tab ' + (activeTab === tb ? 'active' : '') + '" data-ntab="' + tb + '">' + lbl + '</div>';
      }).join('') + '</div>' : '<div class="font-hud" id="lwn-mode-title" style="font-size:16px;font-weight:900;">' + esc(activeTab === 'MODES' ? t('choose_mode') : modeTitle) + '</div>') +
      '<div class="lw-top-right"><div class="lw-coin-pill" id="lwn-coin-plus"><span class="lw-c-coin">C</span><span class="lw-coin-val" id="hud-coins">' + st.coins + '</span><span class="lw-coin-plus">+</span></div><button class="lw-gear-btn" id="lwn-gear">⚙️</button></div></div>';
  }
  function renderHomeBody(body) {
    const st = window.LW.state, W = window.LW.weapons, w = W.findWeapon(st.equippedWeapon || 'spark9');
    const fin = W.findFinish(window.LW.getGunFinish(w.id)), rc = W.RARITY_COLORS[fin.rarity || w.rarity] || '#38bdf8';
    const hasAlert = window.LW.pass && window.LW.pass.hasUnclaimed(), inParty = hasSquadMembers();
    body.innerHTML =
      '<div class="lw-home-squad-stage" id="lw-home-squad3d"></div>' +
      '<div class="lw-side-actions"><div class="lw-side-row"><button type="button" class="lw-side-pill vault" id="lw-btn-vault">🪖 VAULT</button><button type="button" class="lw-emote-fab" id="lw-emote-fab" title="Emote">😊</button></div>' +
      '<button type="button" class="lw-side-pill" id="lw-btn-friends" style="position:relative;">👥 FRIENDS<span class="lw-req-dot" id="lw-friends-req-dot" style="display:none;"></span></button>' +
      '<button type="button" class="lw-team-code-pill" id="lw-home-teamcode" style="' + (roomCode && inParty ? 'display:inline-flex;' : 'display:none;') + '">TEAM: ' + esc(roomCode) + ' 📋</button>' +
      '<button type="button" class="lw-side-pill" id="lw-home-join-code" style="' + (inParty ? 'display:none;' : 'display:inline-flex;') + '">🔑 TEAM CODE</button>' +
      '<button type="button" class="lw-side-pill" id="lw-home-mic" style="' + (inParty ? 'display:inline-flex;' : 'display:none;') + '">🔇 VOICE OFF</button>' +
      '<button type="button" class="lw-btn-danger" id="lw-home-dismiss" style="padding:6px 12px;font-size:10px;clip-path:none;border-radius:6px;' + (inParty ? 'display:inline-flex;' : 'display:none;') + '">' + (roomRole === 'HOST' ? '❌ DISMISS' : '❌ LEAVE') + '</button></div>' +
      '<div id="lw-emote-ring-holder"></div>' + chatShell(false) +
      '<div class="lw-home-pass-badge" id="lw-home-pass">' + (hasAlert ? '<div class="lw-pass-dot">!</div>' : '') + '<div class="lw-pass-img-frame"><img src="images/light_pass_badge.png" alt="LIGHT PASS" /></div><div class="font-hud" style="font-size:14px;color:#fff;text-shadow:0 2px 8px #000;margin-top:-4px;">LIGHT PASS</div><div style="font-size:11px;font-weight:800;color:#7dd3fc;">TIER ' + window.LW.getPassTier() + '</div></div>' +
      '<div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;position:relative;z-index:12;">' +
      '<div class="lw-skin-trigger" id="lw-home-looks"><span style="font-size:20px;">🎨</span><div><div style="font-size:10px;font-weight:900;color:' + rc + ';">' + esc(w.name) + '</div><div class="font-hud" style="font-size:15px;">' + esc(fin.name) + '</div></div></div>' +
      '<div style="display:flex;align-items:center;gap:14px;">' + (hasAlert ? '<div class="lw-crate-mini" id="lw-home-crate">' + window.LW.pass.getMiniCrateSVG() + '</div>' : '') +
      '<button class="lw-btn-green" id="lw-home-play" style="min-width:190px;padding:13px 34px;font-size:18px;">' + esc(t('play')) + '</button></div></div>';
    const stEl = document.getElementById('lw-home-squad3d');
    if (stEl && window.LW.char3d && window.LW.char3d.mountSquad) activeHomeSquad = window.LW.char3d.mountSquad(stEl, { members: getSquadMembersFor3D() });
    document.getElementById('lw-btn-vault').onclick = function () { sfxUI('tab'); if (window.LW.vault) window.LW.vault.openModal('EMOTE'); };
    document.getElementById('lw-btn-friends').onclick = openFriendsDrawer;
    document.getElementById('lw-home-teamcode').onclick = function () { if (LF() && roomCode) { sfxUI('tip'); LF().copyTextSafe(roomCode, 'TEAM CODE', 'यह टीम कोड दोस्त को भेजें: ' + roomCode); } };
    document.getElementById('lw-home-join-code').onclick = function () { openJoinCodeModal('PARTY'); };
    document.getElementById('lw-home-mic').onclick = toggleMic;
    document.getElementById('lw-home-dismiss').onclick = dismissLobbyParty;
    document.getElementById('lw-emote-fab').onclick = function () { sfxUI('tip'); emoteCircleOpen = !emoteCircleOpen; renderEmoteRing(); };
    document.getElementById('lw-home-pass').onclick = function () { cleanupHomeViewer(); if (window.LW.pass) window.LW.pass.open(function () { open('HOME'); }); };
    const cr = document.getElementById('lw-home-crate'); if (cr) cr.onclick = function () { cleanupHomeViewer(); if (window.LW.pass) window.LW.pass.open(function () { open('HOME'); }); };
    document.getElementById('lw-home-looks').onclick = function () { sfxUI('tab'); cleanupHomeViewer(); if (window.LW.armory) window.LW.armory.openLooks(function () { open('HOME'); }); };
    document.getElementById('lw-home-play').onclick = function () { sfxUI('play'); expandedMode = null; open('MODES'); };
    syncHomeControls(); syncChatWidgetDOM(); renderEmoteRing();
    if (LF()) LF().refreshPendingRequests();
  }
  function renderProfileBody(body) {
    const st = window.LW.state, myUid = getMyUID(), rInfo = window.LW.getRankInfo();
    body.innerHTML =
      '<div class="lw-profile-grid"><div class="lw-profile-stage-card"><div id="lw-prof-char3d" style="flex:1;position:relative;min-height:0;"></div><div style="padding:8px 10px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(148,163,184,0.18);"><span style="font-size:10px;font-weight:900;color:#7dd3fc;">SWIPE TO ROTATE 3D</span><button class="lw-side-pill vault" id="lwpf-vault" style="padding:4px 10px;height:28px;font-size:10px;">🪖 VAULT</button></div></div>' +
      '<div class="lw-panel-card" style="overflow-y:auto;"><div style="display:flex;justify-content:space-between;align-items:center;"><span class="font-hud" style="font-size:15px;color:#38bdf8;">PLAYER PROFILE</span><span style="font-size:10px;font-weight:900;padding:2px 8px;background:rgba(56,189,248,0.18);border:1px solid #38bdf8;color:#bae6fd;">' + (st.authProvider === 'google' ? 'GOOGLE ID' : 'GUEST ID') + '</span></div>' +
      '<div style="display:flex;gap:6px;"><input id="lwpf-name-inp" class="lw-text-inp" data-no-fs="1" maxlength="16" value="' + esc(st.name) + '" /><button class="lw-btn-green" id="lwpf-name-save" style="padding:6px 14px;font-size:11px;">SAVE</button></div>' +
      '<div style="display:flex;gap:6px;"><textarea id="lwpf-bio-inp" class="lw-profile-bio" data-no-fs="1" maxlength="80">' + esc(st.bio || '') + '</textarea><button class="lw-btn-blue" id="lwpf-bio-save" style="padding:6px 12px;font-size:10px;">SAVE</button></div>' +
      '<div class="lw-uid-box"><span class="font-hud" style="font-size:14px;color:#facc15;">UID: ' + esc(myUid) + '</span><div style="display:flex;gap:5px;"><button class="lw-btn-blue" id="lwpf-uid-copy" style="padding:4px 9px;font-size:10px;">COPY</button><button class="lw-btn-dark" id="lwpf-uid-share" style="padding:4px 9px;font-size:10px;">SHARE</button></div></div>' +
      '<div class="lw-stat-mini-grid" style="grid-template-columns:repeat(4,1fr);"><div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;">RANK</div><div class="font-hud" style="font-size:11px;color:' + rInfo.current.color + ';">' + esc(rInfo.current.name) + '</div></div><div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;">WINS</div><div class="font-hud" style="font-size:13px;color:#00e676;">' + st.wins + '</div></div><div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;">KILLS</div><div class="font-hud" style="font-size:13px;color:#38bdf8;">' + st.kills + '</div></div><div class="lw-stat-mini"><div style="font-size:9px;color:#94a3b8;">BEST W</div><div class="font-hud" style="font-size:13px;color:#facc15;">W' + (st.soloBestWave || 1) + '</div></div></div><div id="lwpf-msg" style="font-size:11px;font-weight:800;color:#00e676;min-height:14px;"></div></div></div>';
    const ps = document.getElementById('lw-prof-char3d');
    if (ps && window.LW.char3d && window.LW.char3d.mountPreview) activeProfileChar = window.LW.char3d.mountPreview(ps, { loadout: resolveVaultLoadout(getMyVaultIDs()), rotatable: true });
    const msg = document.getElementById('lwpf-msg');
    document.getElementById('lwpf-vault').onclick = function () { sfxUI('tab'); if (window.LW.vault) window.LW.vault.openModal('EMOTE'); };
    document.getElementById('lwpf-name-save').onclick = function () { const r = window.LW.setUsername(document.getElementById('lwpf-name-inp').value); if (r.ok) { sfxUI('claim'); broadcast({ type: 'team_update', profile: getMyProfile() }); msg.textContent = 'सेव: ' + r.name; } else { sfxUI('locked'); msg.textContent = 'कम से कम 2 अक्षर लिखें।'; } };
    document.getElementById('lwpf-bio-save').onclick = function () { const v = String(document.getElementById('lwpf-bio-inp').value || '').trim().slice(0, 80); if (window.LW.setBio) window.LW.setBio(v); else { st.bio = v; if (window.LW.save) window.LW.save(); } sfxUI('claim'); msg.textContent = 'बायो सेव हो गया!'; };
    document.getElementById('lwpf-uid-copy').onclick = function () { if (LF()) LF().copyTextSafe(myUid, 'MY UID', 'UID कॉपी: ' + myUid); };
    document.getElementById('lwpf-uid-share').onclick = function () { const txt = 'Laser Arena AR में जुड़ो!\nनाम: ' + st.name + '\nUID: ' + myUid; if (navigator.share) navigator.share({ title: 'Laser Arena AR UID', text: txt }).catch(function () {}); else if (LF()) LF().copyTextSafe(txt, 'SHARE UID', 'शेयर मैसेज कॉपी!'); };
  }
  function renderModesBody(body) {
    const cards = [
      { id: 'SOLO', cls: 'lw-mode-solo', icon: '🛸', title: t('solo'), sub: 'AR DRONES • WAVE' },
      { id: 'FFA', cls: 'lw-mode-ffa', icon: '⚔️', title: t('ffa'), sub: '4 PLAYERS • 5 MIN' },
      { id: 'TEAMS', cls: 'lw-mode-teams', icon: '🛡️', title: t('teams'), sub: '3v3 • 5 MIN' },
      { id: 'ONLINE_AR', cls: 'lw-mode-online', icon: '🪖', title: 'CLASH 3D', sub: '2v2 • BO5/7/11' }
    ];
    body.innerHTML = '<div class="lw-modes-row">' + cards.map(function (c) {
      const exp = expandedMode === c.id && c.id !== 'SOLO';
      return '<div class="lw-mode-card ' + c.cls + ' ' + (exp ? 'expanded' : '') + '" data-mode="' + c.id + '"><div style="margin:auto 0;font-size:48px;">' + c.icon + '</div><div class="font-hud" style="font-size:16px;text-align:center;">' + esc(c.title) + '</div><div style="font-size:10px;font-weight:900;color:rgba(255,255,255,0.86);text-align:center;">' + esc(c.sub) + '</div>' +
        (exp ? '<div style="display:flex;flex-direction:column;gap:7px;width:100%;margin-top:6px;"><button class="lw-btn-green" data-rm-create="' + c.id + '" style="width:100%;padding:9px;font-size:12px;">' + esc(t('create_room')) + '</button><button class="lw-btn-dark" data-rm-join="' + c.id + '" style="width:100%;padding:8px;font-size:12px;">' + esc(t('join_room')) + '</button></div>' : '') + '</div>';
    }).join('') + '</div>';
    body.querySelectorAll('[data-mode]').forEach(function (el) {
      el.onclick = function () {
        const m = this.getAttribute('data-mode');
        if (m === 'SOLO') {
          if (hasSquadMembers()) { sfxUI('locked'); if (LF()) LF().showToast('सोलो के लिए पहले टीम से Leave/Dismiss करें', '#facc15'); return; }
          sfxUI('play'); cleanupHomeViewer(); if (window.LW.combat) window.LW.combat.start('SOLO'); return;
        }
        sfxUI('tip'); expandedMode = expandedMode === m ? null : m; renderModesBody(body);
      };
    });
    body.querySelectorAll('[data-rm-create]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation(); const m = this.getAttribute('data-rm-create');
        if (hasSquadMembers() && roomRole !== 'HOST') { sfxUI('locked'); if (LF()) LF().showToast('केवल होस्ट रूम शुरू कर सकता है', '#facc15'); return; }
        sfxUI('continue');
        if (hasSquadMembers() && net.peer && !net.peer.destroyed && roomCode) {
          roomMode = m; broadcast({ type: 'goto_room', mode: m, code: roomCode, totalRounds: clashTotalRounds });
        } else { initHostRoom(m, genCode()); }
        open('SQUAD');
      };
    });
    body.querySelectorAll('[data-rm-join]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); openJoinCodeModal(this.getAttribute('data-rm-join')); }; });
  }
  function slotHTML(p, n, isBravo, isTeam) {
    if (!p) return '<div class="lw-slot-empty ' + (aiBotsEnabled ? 'bot-slot' : '') + '"><span style="font-size:18px;color:' + (aiBotsEnabled ? '#facc15' : '#38bdf8') + ';">' + (aiBotsEnabled ? '🤖' : '+') + '</span><span style="font-size:9px;font-weight:900;">' + (aiBotsEnabled ? 'AI BOT' : 'WAIT') + '</span></div>';
    const muted = !p.isMe && !!net.mutedPeers[p.peerId];
    return '<div class="lw-slot-card" style="border-color:' + (isBravo ? '#f43f5e' : '#38bdf8') + ';"><div style="width:100%;display:flex;justify-content:space-between;align-items:center;"><span class="font-hud" style="font-size:11px;color:' + (isBravo ? '#fb7185' : '#38bdf8') + ';">0' + n + '</span>' + (p.isMe ? '<span style="font-size:8.5px;color:' + (net.micOn ? '#00e676' : '#94a3b8') + ';">' + (net.micOn ? '🎙️' : 'OFF') + '</span>' : '<button class="lw-btn-dark" data-mute="' + esc(p.peerId) + '" style="padding:1px 5px;font-size:10px;">' + (muted ? '🔇' : (p.micOn ? '🎙️' : '🔊')) + '</button>') + '</div><div style="font-size:11px;font-weight:900;text-align:center;">' + esc(p.name) + '</div><div data-wthumb="' + esc(p.weapon || 'spark9') + '" style="width:100%;flex:1;min-height:30px;display:flex;align-items:center;justify-content:center;overflow:hidden;"><div class="lw-thumb-shimmer"></div></div><div style="font-size:8.5px;font-weight:900;color:' + (isBravo ? '#fb7185' : '#facc15') + ';">' + esc(p.isMe ? roomRole : (p.role || 'PLAYER')) + (isTeam ? ' • ' + p.team : '') + '</div></div>';
  }
  function renderSquadBody(body) {
    const isTeam = roomMode === 'TEAMS' || roomMode === 'ONLINE_AR', cap = roomMode === 'ONLINE_AR' ? 2 : 3, max = roomMode === 'TEAMS' ? 6 : 4;
    const all = [Object.assign({}, getMyProfile(), { isMe: true })];
    Object.keys(net.peersInfo).forEach(function (pid) { all.push(Object.assign({}, net.peersInfo[pid], { peerId: pid, isMe: false })); });
    const alpha = [], bravo = [];
    if (isTeam) all.forEach(function (p) { if (p.team === 'BRAVO' && bravo.length < cap) bravo.push(p); else if (alpha.length < cap) alpha.push(p); else bravo.push(p); });
    const grid = isTeam
      ? '<div class="lw-squad-split"><div class="lw-team-panel alpha"><div class="lw-team-head" style="color:#38bdf8;"><span>TEAM ALPHA</span><span>' + alpha.length + '/' + cap + '</span></div><div class="lw-team-slots cols-' + cap + '">' + Array.from({ length: cap }, function (_, i) { return slotHTML(alpha[i], i + 1, false, true); }).join('') + '</div></div><div class="lw-vs-badge">VS</div><div class="lw-team-panel bravo"><div class="lw-team-head" style="color:#fb7185;"><span>TEAM BRAVO</span><span>' + bravo.length + '/' + cap + '</span></div><div class="lw-team-slots cols-' + cap + '">' + Array.from({ length: cap }, function (_, i) { return slotHTML(bravo[i], i + 1, true, true); }).join('') + '</div></div></div>'
      : '<div class="lw-ffa-grid">' + Array.from({ length: max }, function (_, i) { return slotHTML(all[i], i + 1, false, false); }).join('') + '</div>';
    const isHost = roomRole === 'HOST';
    const roundsHTML = (roomMode === 'ONLINE_AR')
      ? '<div style="display:inline-flex;align-items:center;gap:3px;background:rgba(15,23,42,0.88);border:1px solid rgba(56,189,248,0.42);border-radius:6px;padding:2px 5px;">' +
        '<span style="font-size:9px;font-weight:900;color:#7dd3fc;margin-right:2px;">ROUNDS</span>' +
        [5, 7, 11].map(function (rv) {
          const act = clashTotalRounds === rv;
          return '<button type="button" data-cround="' + rv + '" style="border:1px solid ' + (act ? '#00e676' : 'rgba(148,163,184,0.3)') + ';background:' + (act ? '#009e49' : 'rgba(30,41,59,0.85)') + ';color:#fff;font-family:var(--lw-font-hud);font-size:9.5px;font-weight:900;padding:2px 6px;border-radius:4px;cursor:pointer;' + (isHost ? '' : 'opacity:0.8;') + '">' + rv + '</button>';
        }).join('') + '</div>'
      : '';
    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;gap:6px;"><div style="display:flex;gap:5px;align-items:center;"><button class="lw-btn-dark" id="lwsq-code" style="padding:5px 10px;font-size:11px;color:#fef08a;border-color:#facc15;">CODE: ' + esc(roomCode) + ' 📋</button><button class="lw-btn-blue" id="lwsq-invite" style="padding:5px 9px;font-size:10px;">📲 INVITE</button><button class="lw-btn-dark" id="lwsq-friends" style="padding:5px 8px;font-size:10px;">👥</button></div><div style="font-size:10.5px;font-weight:900;color:#00e676;">• ' + esc(net.statusText) + ' • ' + all.length + '/' + max + '</div><div style="display:flex;gap:5px;"><button class="' + (net.micOn ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsq-mic" style="padding:5px 9px;font-size:10px;">' + (net.micOn ? '🎙️ ON' : '🔇 OFF') + '</button>' + (isTeam ? '<button class="lw-btn-blue" id="lwsq-sw" style="padding:5px 9px;font-size:10px;">' + myTeam + '</button>' : '') + '</div></div>' +
      grid + '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:5px;gap:10px;"><div style="display:flex;flex-direction:column;gap:4px;flex:1;"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><button class="lw-ai-toggle-btn ' + (aiBotsEnabled ? 'on' : '') + '" id="lwsq-aibots">🤖 AI BOTS: ' + (aiBotsEnabled ? 'ON' : 'OFF') + '</button>' + roundsHTML + '<button class="lw-btn-danger" id="lwsq-leave" style="padding:5px 10px;font-size:9.5px;clip-path:none;border-radius:6px;">' + (isHost ? 'DISMISS' : 'LEAVE') + '</button></div>' + chatShell(true) + '</div>' +
      (isHost ? '<button class="lw-btn-green" id="lwsq-start" style="min-width:162px;padding:11px 22px;font-size:14px;">▶ ' + esc(t('start')) + '</button>' : '<button class="lw-btn-dark" disabled style="min-width:162px;padding:11px 16px;font-size:12px;color:#7dd3fc;">⏳ WAITING...</button>') + '</div>';
    if (window.LW.w3d) body.querySelectorAll('[data-wthumb]').forEach(function (el) {
      window.LW.w3d.getThumbnail(el.getAttribute('data-wthumb')).then(function (u) {
        if (!document.body.contains(el)) return;
        el.innerHTML = u ? '<img src="' + u + '" style="max-width:100%;max-height:50px;object-fit:contain;" />' : (window.LW.weapons ? window.LW.weapons.getWeaponSVG(el.getAttribute('data-wthumb')) : '');
      });
    });
    net.onRosterChange = function () { if (activeTab === 'SQUAD') renderSquadBody(body); };
    syncChatWidgetDOM(); syncModeHeaderTitle();
    document.getElementById('lwsq-code').onclick = function () { if (LF()) LF().copyTextSafe(roomCode, 'ROOM CODE', 'कोड कॉपी: ' + roomCode); };
    document.getElementById('lwsq-friends').onclick = openFriendsDrawer;
    document.getElementById('lwsq-leave').onclick = dismissLobbyParty;
    document.getElementById('lwsq-invite').onclick = function () {
      if (!LF()) return;
      const link = LF().buildInviteURL(roomCode, roomMode, 'SQUAD'), txt = 'Laser Arena AR रूम कोड: ' + roomCode + '\n' + link;
      if (navigator.share) navigator.share({ title: 'Laser Arena AR', text: txt, url: link }).catch(function () {});
      else LF().copyTextSafe(txt, 'INVITE LINK', 'इनवाइट लिंक कॉपी!');
    };
    document.getElementById('lwsq-mic').onclick = toggleMic;
    const sw = document.getElementById('lwsq-sw'); if (sw) sw.onclick = function () {
      const next = myTeam === 'ALPHA' ? 'BRAVO' : 'ALPHA';
      if ((next === 'ALPHA' ? alpha.length : bravo.length) >= cap) { sfxUI('locked'); return; }
      sfxUI('tip'); myTeam = next; broadcast({ type: 'team_update', profile: getMyProfile() }); renderSquadBody(body);
    };
    document.getElementById('lwsq-aibots').onclick = function () { if (!isHost) { sfxUI('locked'); return; } aiBotsEnabled = !aiBotsEnabled; sfxUI(aiBotsEnabled ? 'toggle_on' : 'toggle_off'); broadcast({ type: 'ai_bots_update', aiBots: aiBotsEnabled }); renderSquadBody(body); };
    body.querySelectorAll('[data-cround]').forEach(function (rb) {
      rb.onclick = function () {
        if (!isHost) {
          sfxUI('locked');
          if (LF()) LF().showToast('केवल होस्ट राउंड संख्या बदल सकता है', '#facc15');
          return;
        }
        const nextR = normalizeClashRounds(this.getAttribute('data-cround'));
        if (nextR === clashTotalRounds) return;
        clashTotalRounds = nextR;
        sfxUI('tip');
        broadcast({ type: 'clash_rounds_update', totalRounds: clashTotalRounds });
        renderSquadBody(body);
      };
    });
    body.querySelectorAll('[data-mute]').forEach(function (b) { b.onclick = function () { togglePeerMute(this.getAttribute('data-mute')); }; });
    const sb = document.getElementById('lwsq-start'); if (sb) sb.onclick = function () { sfxUI('play'); broadcast({ type: 'start_match', mode: roomMode, aiBots: aiBotsEnabled, totalRounds: clashTotalRounds }); launchMatch(roomMode, aiBotsEnabled, clashTotalRounds); };
  }
  function consumePendingInvite() {
    if (!window.LW._pendingInvite) return false;
    const inv = window.LW._pendingInvite; window.LW._pendingInvite = null;
    if (window.history && window.history.replaceState) { try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch (e) {} }
    const m = ['FFA', 'TEAMS', 'ONLINE_AR', 'PARTY'].indexOf(inv.mode) !== -1 ? inv.mode : 'PARTY';
    const wantHome = (inv.target === 'HOME') || (m === 'PARTY');
    if (inv.code && inv.code.length === 4) {
      verifyAndJoinRoom(m, inv.code, function (hm) { open(wantHome || hm === 'PARTY' ? 'HOME' : 'SQUAD'); }, function (err) { if (window.LW.ui) window.LW.ui.showAlert(err, 'INVITE'); open('HOME'); });
      return true;
    }
    return false;
  }
  function open(tab) {
    if (LF()) LF().injectCSS(); bindLifecycle(); cleanupHomeViewer();
    if ((!tab || tab === 'HOME') && consumePendingInvite()) activeTab = 'HOME';
    else activeTab = tab || 'HOME';
    const shell = document.getElementById('app-shell') || document.body;
    let scr = document.getElementById('lw-lobby-v2');
    if (!scr) { scr = document.createElement('div'); scr.id = 'lw-lobby-v2'; scr.className = 'lw-screen active'; shell.appendChild(scr); }
    scr.classList.add('active');
    scr.innerHTML = renderTopNav() + '<div class="lw-lobby-body" id="lw-lobby-body"></div>';
    const back = document.getElementById('lwn-back'); if (back) back.onclick = function () { sfxUI('back'); open('HOME'); };
    const rh = document.getElementById('hud-rank-hex'); if (rh) rh.onclick = function () { cleanupHomeViewer(); if (window.LW.ranks) window.LW.ranks.open(function () { open(activeTab); }); };
    const cp = document.getElementById('lwn-coin-plus'); if (cp) cp.onclick = function () { cleanupHomeViewer(); if (window.LW.wheel) window.LW.wheel.open(function () { open(activeTab); }); };
    const gb = document.getElementById('lwn-gear'); if (gb) gb.onclick = function () { sfxUI('tab'); cleanupHomeViewer(); if (window.LW.settings) window.LW.settings.open(); };
    scr.querySelectorAll('.lw-nav-tab').forEach(function (el) { el.onclick = function () { const n = this.getAttribute('data-ntab'); if (n !== activeTab) { sfxUI('tab'); open(n); } }; });
    const body = document.getElementById('lw-lobby-body');
    if (activeTab === 'HOME') renderHomeBody(body);
    else if (activeTab === 'ARMORY' && window.LW.armory) window.LW.armory.renderArmoryInto(body);
    else if (activeTab === 'STANDINGS' && window.LW.standings) window.LW.standings.renderInto(body);
    else if (activeTab === 'STORE' && window.LW.store) window.LW.store.renderInto(body);
    else if (activeTab === 'PROFILE') renderProfileBody(body);
    else if (activeTab === 'MODES') renderModesBody(body);
    else if (activeTab === 'SQUAD') renderSquadBody(body);
    syncSquadUIClass(); ensureStandbyUIDPeer();
  }

  window.addEventListener('lw:vault-updated', function () {
    const ids = getMyVaultIDs(), res = resolveVaultLoadout(ids);
    if (activeHomeSquad) activeHomeSquad.updateMemberLoadout(String(getMyProfile().id || 'self'), res);
    if (activeProfileChar) activeProfileChar.updateLoadout(res);
    broadcast({ type: 'vault_update', vault: ids });
    if (emoteCircleOpen) renderEmoteRing();
  });
  window.addEventListener('lw:coins-updated', function (ev) {
    const el = document.getElementById('hud-coins'), c = ev && ev.detail ? ev.detail.coins : (window.LW.state ? window.LW.state.coins : '');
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
    broadcast: broadcast, toggleMic: toggleMic, togglePeerMute: togglePeerMute, setPeerMuted: setPeerMuted,
    leaveRoom: leaveRoom, dismissLobbyParty: dismissLobbyParty, keepVoiceAlive: keepVoiceAlive,
    isMicDesired: function () { return !!net.micDesiredOn; },
    addDataListener: addDataListener, removeDataListener: removeDataListener,
    getMyProfile: getMyProfile, getConnectedCount: getConnectedCount
  });
  window.LW.lobby = {
    open: open, returnToRoom: returnToRoom, dismissLobbyParty: dismissLobbyParty,
    openFriendsDrawer: openFriendsDrawer, closeFriendsDrawer: closeFriendsDrawer,
    showIncomingInvitePopup: showIncomingInvitePopup, cleanupHomeViewer: cleanupHomeViewer,
    getRoomInfo: function () { return { mode: roomMode, role: roomRole, code: roomCode, team: myTeam, aiBots: aiBotsEnabled, totalRounds: clashTotalRounds, inMatch: net.inMatch }; }
  };
})();