/* lobby_friends.js - Laser Arena AR v4.0.0 (Live Cloud Friends Sync, Instant Cloud Friend Request w/o PeerJS Wait, Realtime Toast Handler & Safe 2-Step Profile Removal) */
(function () {
  let drawerEl = null;
  let presenceMap = {};
  let pendingCache = [];
  let listenerBound = false;
  let inviteAutoTimer = null;
  let inviteTickTimer = null;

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
  function normUid(raw) { return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, ''); }
  function cleanUIDForPeer(uid) { return String(uid || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function getMyUID() {
    const st = window.LW && window.LW.state;
    if (window.LW && typeof window.LW.getUID === 'function') return normUid(window.LW.getUID());
    return st ? normUid(st.uid || st.id || '') : '';
  }

  function showToast(msg, color) {
    const old = document.getElementById('lw-mini-toast');
    if (old) old.remove();
    const host = document.getElementById('app-shell') || document.body;
    const el = document.createElement('div');
    el.id = 'lw-mini-toast';
    el.style.cssText = 'position:absolute;top:62px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(4,16,40,0.96);border:1.5px solid ' + (color || '#38bdf8') + ';color:#fff;padding:7px 14px;border-radius:8px;font-size:11.5px;font-weight:900;box-shadow:0 6px 20px rgba(0,0,0,0.55);pointer-events:none;white-space:nowrap;';
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 2800);
  }

  function copyTextSafe(text, title, msg) {
    function fb() {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;';
        document.body.appendChild(ta); ta.focus(); ta.select(); document.execCommand('copy'); ta.remove();
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(fb);
    else fb();
    if (window.LW && window.LW.ui && msg) window.LW.ui.showAlert(msg, title || 'COPIED');
  }

  function buildInviteURL(code, mode, target) {
    const m = mode || 'PARTY';
    const tg = target || (m === 'PARTY' ? 'HOME' : 'SQUAD');
    return window.location.origin + window.location.pathname +
      '?join=' + encodeURIComponent(code) + '&mode=' + encodeURIComponent(m) + '&target=' + encodeURIComponent(tg);
  }

  function injectCSS() {
    if (document.getElementById('lw-lobby-v390-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-lobby-v390-css';
    s.textContent = [
      '.lw-profile-grid{flex:1;display:grid;grid-template-columns:0.95fr 1.15fr;gap:14px;min-height:0;padding-top:4px}',
      '.lw-profile-stage-card{position:relative;border-radius:10px;border:1px solid rgba(56,189,248,0.34);background:radial-gradient(circle at 50% 42%,rgba(56,189,248,0.18),rgba(6,18,40,0.92));overflow:hidden;display:flex;flex-direction:column}',
      '.lw-profile-bio{width:100%;background:#041028;border:1px solid rgba(148,163,184,0.35);border-radius:6px;color:#f8fafc;font-size:12px;padding:6px 8px;resize:none;height:48px;outline:none;user-select:text;-webkit-user-select:text}',
      '.lw-req-dot{position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#ef4444;border:1.5px solid #041028;box-shadow:0 0 8px #ef4444}',
      '.lw-req-icon-btn{position:relative;display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:6px;background:rgba(15,30,62,0.95);border:1px solid rgba(56,189,248,0.45);color:#e0f2fe;font-size:10px;font-weight:900;cursor:pointer}',
      '.lw-req-count-pill{display:inline-flex;align-items:center;justify-content:center;min-width:15px;height:15px;padding:0 4px;border-radius:99px;background:#ef4444;color:#fff;font-size:9px;font-weight:900}',
      '.lw-team-code-pill{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:6px;background:rgba(15,23,42,0.88);border:1px solid rgba(250,204,21,0.75);color:#fef08a;font-size:10px;font-weight:900;cursor:pointer;letter-spacing:0.6px}',
      '.lw-inv-bar-bg{width:100%;height:3px;background:rgba(148,163,184,0.22);border-radius:99px;overflow:hidden;margin-bottom:8px}',
      '.lw-inv-bar-fill{width:100%;height:100%;background:#facc15;transform-origin:left center;transition:width 5s linear}',
      '.lw-friend-row[data-fcard]{cursor:pointer;transition:border-color 0.14s,background 0.14s}',
      '.lw-friend-row[data-fcard]:active{border-color:#38bdf8;background:rgba(14,165,233,0.16)}',
      '.lw-screen.squad-2 #lw-home-play,.lw-screen.squad-3 #lw-home-play{min-width:146px!important;padding:10px 20px!important;font-size:15px!important}',
      '.lw-screen.squad-4 #lw-home-play{min-width:126px!important;padding:9px 14px!important;font-size:14px!important}',
      '.lw-screen.squad-2 .lw-side-actions,.lw-screen.squad-3 .lw-side-actions,.lw-screen.squad-4 .lw-side-actions{transform:scale(0.88);transform-origin:top left}',
      '.lw-screen.squad-4 .lw-home-pass-badge{transform:scale(0.82);transform-origin:center right}',
      '.lw-screen.squad-3 .lw-skin-trigger,.lw-screen.squad-4 .lw-skin-trigger{transform:scale(0.88);transform-origin:bottom left}',
      '@keyframes lwSlideInL{from{transform:translateX(-100%)}to{transform:translateX(0)}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function getCleanFriends() {
    const st = window.LW && window.LW.state;
    const raw = (st && Array.isArray(st.friends)) ? st.friends : [];
    const me = getMyUID(), seen = {}, out = [];
    for (let i = 0; i < raw.length; i++) {
      const f = raw[i]; if (!f || typeof f !== 'object') continue;
      const u = normUid(f.uid);
      if (!u || u.length < 4 || (me && u === me) || seen[u]) continue;
      const stUp = String(f.status || 'OFFLINE').toUpperCase();
      if (stUp === 'SEARCH' || stUp === 'TEMP' || stUp === 'PENDING_SEARCH' || stUp === 'PENDING_IN' || stUp === 'REJECTED') {
        continue;
      }
      seen[u] = true;
      out.push({
        uid: u,
        name: String(f.name || u).trim().slice(0, 18),
        status: (stUp === 'ACCEPTED' || stUp === 'PENDING_CLOUD') ? 'OFFLINE' : stUp
      });
    }
    return out;
  }

  function isAlreadyFriend(uid) {
    const target = normUid(uid);
    return getCleanFriends().some(function (f) { return f.uid === target; });
  }

  function getPendingCount() {
    if (pendingCache.length) return pendingCache.length;
    const b = window.LW && window.LW.backend;
    return (b && typeof b.getLocalPendingRequests === 'function') ? b.getLocalPendingRequests().length : 0;
  }

  function syncDots() {
    const cnt = getPendingCount();
    const d1 = document.getElementById('lw-friends-req-dot');
    if (d1) d1.style.display = cnt > 0 ? 'block' : 'none';
    const d2 = document.getElementById('lwfd-req-dot');
    if (d2) d2.style.display = cnt > 0 ? 'block' : 'none';
    const b1 = document.getElementById('lwfd-req-count');
    if (b1) { b1.textContent = cnt > 0 ? String(cnt) : ''; b1.style.display = cnt > 0 ? 'inline-flex' : 'none'; }
  }

  async function refreshPendingRequests() {
    const b = window.LW && window.LW.backend;
    try {
      if (b && typeof b.fetchIncomingFriendRequests === 'function') pendingCache = await b.fetchIncomingFriendRequests();
      else if (b && typeof b.getLocalPendingRequests === 'function') pendingCache = b.getLocalPendingRequests();
      else pendingCache = [];
    } catch (e) { pendingCache = (b && b.getLocalPendingRequests) ? b.getLocalPendingRequests() : []; }
    syncDots();
    return pendingCache;
  }

  function sendPeerPacket(toUid, payload, senderPeer, onDone) {
    const pid = 'LWAR-UID-' + cleanUIDForPeer(toUid);
    if (!senderPeer || !pid || pid === 'LWAR-UID-') { if (onDone) onDone(false); return; }
    let done = false;
    const tm = setTimeout(function () { if (!done) { done = true; if (onDone) onDone(false); } }, 2800);
    try {
      const c = senderPeer.connect(pid, { reliable: true });
      c.on('open', function () {
        done = true; clearTimeout(tm);
        try { c.send(payload); } catch (e) {}
        setTimeout(function () { try { c.close(); } catch (e) {} }, 600);
        if (onDone) onDone(true);
      });
      c.on('error', function () { if (!done) { done = true; clearTimeout(tm); if (onDone) onDone(false); } });
    } catch (e) { if (!done) { done = true; clearTimeout(tm); if (onDone) onDone(false); } }
  }

  function queryLiveProfile(rawUid, senderPeer) {
    return new Promise(function (resolve) {
      const uid = normUid(rawUid), pid = 'LWAR-UID-' + cleanUIDForPeer(uid);
      if (!senderPeer || !pid || pid === 'LWAR-UID-') { resolve({ found: false, uid: uid }); return; }
      let done = false, c = null;
      const tm = setTimeout(function () { if (!done) { done = true; try { if (c) c.close(); } catch (e) {} resolve({ found: false, uid: uid }); } }, 2600);
      try {
        c = senderPeer.connect(pid, { reliable: true });
        c.on('open', function () { try { c.send({ type: 'profile_query', fromUid: getMyUID() }); } catch (e) {} });
        c.on('data', function (d) {
          if (!done && d && d.type === 'profile_reply') {
            done = true; clearTimeout(tm); try { c.close(); } catch (e) {}
            resolve({ found: true, source: 'peer', uid: normUid(d.uid || uid), name: String(d.name || uid).slice(0, 18), weapon: String(d.weapon || 'spark9').toLowerCase(), online: true });
          }
        });
        c.on('error', function () { if (!done) { done = true; clearTimeout(tm); resolve({ found: false, uid: uid }); } });
      } catch (e) { if (!done) { done = true; clearTimeout(tm); resolve({ found: false, uid: uid }); } }
    });
  }

  function sendDirectInvite(toUid, code, mode, target, senderPeer, fromName, onStatus) {
    sendPeerPacket(toUid, {
      type: 'direct_squad_invite', fromName: fromName || 'FRIEND',
      roomCode: code, mode: mode || 'PARTY', target: target || 'HOME'
    }, senderPeer, function (ok) {
      if (onStatus) onStatus(ok, ok ? 'सीधा इनवाइट दोस्त की स्क्रीन पर भेजा गया!' : 'दोस्त अभी ऑफ़लाइन है (लिंक कॉपी कर दिया)');
    });
  }

  function handleStandbyPacket(conn, data, ctx) {
    if (!data || typeof data !== 'object') return;
    const me = ctx && ctx.getMyProfile ? ctx.getMyProfile() : { uid: getMyUID(), name: 'PLAYER', weapon: 'spark9' };
    if (data.type === 'profile_query') {
      try { conn.send({ type: 'profile_reply', uid: me.uid, name: me.name, weapon: me.weapon || 'spark9', online: true }); } catch (e) {}
    } else if (data.type === 'friend_request') {
      const fu = normUid(data.fromUid);
      if (!fu || fu === getMyUID()) return;
      if (isAlreadyFriend(fu)) {
        try { conn.send({ type: 'friend_req_accepted', fromUid: me.uid, fromName: me.name }); } catch (e) {}
        return;
      }
      if (window.LW.backend && typeof window.LW.backend.addLocalPendingRequest === 'function') {
        const hadPrev = (window.LW.backend.getLocalPendingRequests ? window.LW.backend.getLocalPendingRequests() : [])
          .some(function (r) { return normUid(r.fromUid) === fu; });
        if (window.LW.backend.addLocalPendingRequest({ source: 'peer', fromUid: fu, fromName: data.fromName || fu, fromWeapon: data.fromWeapon || 'spark9' })) {
          refreshPendingRequests();
          if (!hadPrev) {
            sfxUI('tab');
            showToast('📩 नई फ्रेंड रिक्वेस्ट: ' + (data.fromName || fu), '#facc15');
          }
        }
      }
    } else if (data.type === 'friend_req_accepted') {
      const fu = normUid(data.fromUid);
      if (fu && fu !== getMyUID() && typeof window.LW.addFriendLocal === 'function') {
        window.LW.addFriendLocal(fu, data.fromName || fu, 'ONLINE');
        presenceMap[fu] = { online: true };
        showToast('✅ ' + (data.fromName || fu) + ' अब आपका दोस्त है!', '#00e676');
        refreshDrawerIfOpen();
      }
    } else if (data.type === 'direct_squad_invite' && data.roomCode && ctx && ctx.showInvite) {
      ctx.showInvite({ source: 'peerjs', fromName: data.fromName || 'FRIEND', roomCode: normUid(data.roomCode), mode: data.mode || 'PARTY', target: data.target || 'HOME' });
    }
  }

  function clearInviteTimers() {
    clearTimeout(inviteAutoTimer); inviteAutoTimer = null;
    clearInterval(inviteTickTimer); inviteTickTimer = null;
  }

  function showIncomingInvite(inv, onAccept) {
    if (!inv || !inv.roomCode) return;
    injectCSS();
    clearInviteTimers();
    const old = document.getElementById('lw-inc-invite'); if (old) old.remove();
    sfxUI('tab');

    const lbl = (!inv.mode || inv.mode === 'PARTY') ? 'LOBBY PARTY' : (inv.mode === 'ONLINE_AR' ? 'CLASH 3D' : inv.mode);
    const host = document.getElementById('app-shell') || document.body;
    let secLeft = 5;

    const pop = document.createElement('div');
    pop.id = 'lw-inc-invite';
    pop.className = 'lw-inv-pop';
    pop.style.position = 'absolute';
    pop.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<span style="font-size:10px;font-weight:900;color:#facc15;">📲 SQUAD INVITE</span>' +
      '<span id="lwinv-sec" style="font-size:10px;font-weight:900;color:#7dd3fc;">5s</span></div>' +
      '<div class="font-hud" style="font-size:15px;font-weight:900;color:#fff;margin:3px 0;">' + esc(inv.fromName || 'FRIEND') + ' ने बुलाया!</div>' +
      '<div style="font-size:11px;color:#cbd5e1;font-weight:700;margin-bottom:6px;">' + esc(lbl) + ' • कोड: <b style="color:#38bdf8;">' + esc(inv.roomCode) + '</b></div>' +
      '<div class="lw-inv-bar-bg"><div class="lw-inv-bar-fill" id="lwinv-bar"></div></div>' +
      '<div style="display:flex;gap:8px;"><button class="lw-btn-danger" id="lwinv-rej" style="flex:1;padding:6px;font-size:11px;">REJECT</button><button class="lw-btn-green" id="lwinv-acc" style="flex:1.2;padding:6px;font-size:11px;">ACCEPT</button></div>';
    host.appendChild(pop);

    requestAnimationFrame(function () {
      const bar = document.getElementById('lwinv-bar');
      if (bar) bar.style.width = '0%';
    });

    function dismissExpiredOrRejected() {
      clearInviteTimers();
      if (inv.source === 'supabase' && window.LW.backend && window.LW.backend.respondRoomInvite) {
        window.LW.backend.respondRoomInvite(inv.id, false);
      }
      if (pop.parentNode) pop.remove();
    }

    inviteTickTimer = setInterval(function () {
      secLeft--;
      const secEl = document.getElementById('lwinv-sec');
      if (secEl && secLeft > 0) secEl.textContent = secLeft + 's';
    }, 1000);

    inviteAutoTimer = setTimeout(function () {
      dismissExpiredOrRejected();
    }, 5000);

    pop.querySelector('#lwinv-rej').onclick = function () {
      sfxUI('close');
      dismissExpiredOrRejected();
    };
    pop.querySelector('#lwinv-acc').onclick = function () {
      clearInviteTimers();
      sfxUI('continue');
      if (inv.source === 'supabase' && window.LW.backend && window.LW.backend.respondRoomInvite) {
        window.LW.backend.respondRoomInvite(inv.id, true);
      }
      if (pop.parentNode) pop.remove();
      if (onAccept) onAccept(inv);
    };
  }

  async function openFriendProfileModal(friend, initialOnline, api, onRemoved) {
    if (!friend || !friend.uid) return;
    const old = document.getElementById('lw-friend-prof-modal'); if (old) old.remove();
    sfxUI('card');

    let confirmRemove = false;
    let liveName = friend.name || friend.uid;
    let liveOnline = !!initialOnline;
    let liveWeapon = '';

    const wrap = document.createElement('div');
    wrap.id = 'lw-friend-prof-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '99500';
    document.body.appendChild(wrap);

    function renderProfile() {
      const wObj = liveWeapon && window.LW.weapons && window.LW.weapons.findWeapon ? window.LW.weapons.findWeapon(liveWeapon) : null;
      const wLabel = wObj ? wObj.name : (liveWeapon ? String(liveWeapon).toUpperCase() : 'SPARK-9');
      wrap.innerHTML =
        '<div class="lw-modal-box" style="max-width:360px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
        '<span class="font-hud" style="color:#38bdf8;font-size:14px;">FRIEND PROFILE</span>' +
        '<button type="button" class="lw-btn-danger" id="lwfp-x" style="padding:3px 9px;font-size:11px;">✕</button></div>' +
        '<div style="width:100%;background:rgba(14,165,233,0.12);border:1px solid rgba(56,189,248,0.4);border-radius:8px;padding:12px;display:flex;align-items:center;gap:12px;margin-bottom:12px;">' +
        '<div style="width:46px;height:46px;border-radius:50%;background:#041028;border:2px solid ' + (liveOnline ? '#00e676' : '#64748b') + ';display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">🪖</div>' +
        '<div style="flex:1;min-width:0;">' +
        '<div class="font-hud" style="font-size:16px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(liveName) + '</div>' +
        '<div style="font-size:10.5px;color:#7dd3fc;font-weight:800;margin-top:2px;">' + esc(friend.uid) + ' • ' + esc(wLabel) + '</div>' +
        '<div style="font-size:10px;font-weight:900;margin-top:3px;color:' + (liveOnline ? '#00e676' : '#94a3b8') + ';">' + (liveOnline ? '● ONLINE' : '● OFFLINE') + '</div>' +
        '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:8px;">' +
        '<button type="button" class="lw-btn-green" id="lwfp-inv" style="width:100%;padding:9px;font-size:12px;">+ INVITE TO SQUAD</button>' +
        (confirmRemove
          ? '<div style="display:flex;gap:8px;"><button type="button" class="lw-btn-dark" id="lwfp-rcancel" style="flex:1;padding:8px;font-size:11px;">CANCEL</button>' +
            '<button type="button" class="lw-btn-danger" id="lwfp-rconf" style="flex:1.2;padding:8px;font-size:11px;">CONFIRM REMOVE?</button></div>'
          : '<button type="button" class="lw-btn-danger" id="lwfp-rem" style="width:100%;padding:8px;font-size:11px;">REMOVE FRIEND</button>') +
        '</div></div>';

      wrap.onclick = function (e) { if (e.target === wrap) { sfxUI('close'); wrap.remove(); } };
      wrap.querySelector('#lwfp-x').onclick = function () { sfxUI('close'); wrap.remove(); };

      wrap.querySelector('#lwfp-inv').onclick = async function () {
        sfxUI('tip');
        const code = api.initPartyForInvite(), meta = api.getInviteMeta(), me = api.getMyProfile();
        const B = window.LW.backend;
        if (B && B.isConfigured() && (!B.isSignedIn || B.isSignedIn())) {
          const sr = await B.sendRoomInvite({ toUid: friend.uid, roomCode: code, mode: meta.mode });
          if (sr && sr.ok) {
            sendDirectInvite(friend.uid, code, meta.mode, meta.target, api.getSenderPeer(), me.name);
            showToast('इनवाइट भेजा गया! (' + code + ')', '#00e676');
            wrap.remove();
            return;
          }
        }
        const shareTxt = 'Laser Arena AR टीम में आ जाओ!\nTeam Code: ' + code + '\n' + buildInviteURL(code, meta.mode, meta.target);
        sendDirectInvite(friend.uid, code, meta.mode, meta.target, api.getSenderPeer(), me.name, function (ok, msg) {
          if (ok) {
            presenceMap[friend.uid] = { online: true };
            showToast('📲 ' + msg, '#00e676');
          } else {
            copyTextSafe(shareTxt, 'INVITE LINK', 'दोस्त ऑफ़लाइन है — लिंक कॉपी हो गया!\nTeam Code: ' + code);
          }
        });
        api.broadcast({ type: 'room_invite', fromName: me.name, roomCode: code, mode: meta.mode });
        wrap.remove();
      };

      const remBtn = wrap.querySelector('#lwfp-rem');
      if (remBtn) {
        remBtn.onclick = function () {
          sfxUI('tip');
          confirmRemove = true;
          renderProfile();
        };
      }
      const rCancel = wrap.querySelector('#lwfp-rcancel');
      if (rCancel) {
        rCancel.onclick = function () {
          sfxUI('close');
          confirmRemove = false;
          renderProfile();
        };
      }
      const rConf = wrap.querySelector('#lwfp-rconf');
      if (rConf) {
        rConf.onclick = async function () {
          sfxUI('back');
          delete presenceMap[friend.uid];
          if (typeof window.LW.removeFriendLocal === 'function') window.LW.removeFriendLocal(friend.uid);
          if (window.LW.backend && window.LW.backend.removeFriend) await window.LW.backend.removeFriend(friend.uid);
          showToast(liveName + ' को फ्रेंड्स लिस्ट से हटा दिया गया।', '#f87171');
          wrap.remove();
          if (typeof onRemoved === 'function') onRemoved();
        };
      }
    }

    renderProfile();

    try {
      let info = null;
      if (window.LW.backend && window.LW.backend.isConfigured()) info = await window.LW.backend.lookupPlayerByUid(friend.uid);
      if (!info || !info.found) info = await queryLiveProfile(friend.uid, api.getSenderPeer ? api.getSenderPeer() : null);
      if (info && info.found && document.body.contains(wrap)) {
        if (info.name) liveName = info.name;
        if (info.weapon) liveWeapon = info.weapon;
        liveOnline = !!info.online;
        presenceMap[friend.uid] = { online: liveOnline };
        renderProfile();
      }
    } catch (e) {}
  }

  async function openUidPreview(rawUid, api) {
    const uid = normUid(rawUid), meUid = getMyUID();
    const old = document.getElementById('lw-uid-preview-modal'); if (old) old.remove();
    if (!uid || uid.length < 4) { sfxUI('locked'); showToast('सही UID डालें (जैसे LA-123456)', '#f87171'); return; }
    if (meUid && uid === meUid) { sfxUI('locked'); showToast('आप खुद का UID नहीं जोड़ सकते', '#f87171'); return; }
    sfxUI('card');
    const wrap = document.createElement('div'); wrap.id = 'lw-uid-preview-modal'; wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:360px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><span class="font-hud" style="color:#38bdf8;font-size:14px;">PLAYER UID LOOKUP</span><button type="button" class="lw-btn-danger" id="lwup-x" style="padding:3px 9px;font-size:11px;">✕</button></div>' +
      '<div id="lwup-body" style="min-height:90px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:8px;text-align:center;"><div style="font-size:12px;color:#7dd3fc;font-weight:800;">' + esc(uid) + ' खोजा जा रहा है...</div></div></div>';
    document.body.appendChild(wrap);
    wrap.querySelector('#lwup-x').onclick = function () { sfxUI('close'); wrap.remove(); };
    wrap.onclick = function (e) { if (e.target === wrap) { sfxUI('close'); wrap.remove(); } };

    if (api.ensureStandby) api.ensureStandby();
    let info = { found: false, uid: uid, online: false };
    if (window.LW.backend && window.LW.backend.isConfigured()) info = await window.LW.backend.lookupPlayerByUid(uid);
    if (!info || !info.found) info = await queryLiveProfile(uid, api.getSenderPeer ? api.getSenderPeer() : null);
    if (!document.body.contains(wrap)) return;

    const bEl = wrap.querySelector('#lwup-body');
    if (info && info.found) {
      const wObj = window.LW.weapons && window.LW.weapons.findWeapon ? window.LW.weapons.findWeapon(info.weapon || 'spark9') : null;
      const already = isAlreadyFriend(uid), me = api.getMyProfile();
      bEl.innerHTML =
        '<div style="width:100%;background:rgba(14,165,233,0.12);border:1px solid rgba(56,189,248,0.4);border-radius:8px;padding:10px;display:flex;align-items:center;gap:10px;text-align:left;">' +
        '<div style="width:40px;height:40px;border-radius:50%;background:#041028;border:2px solid ' + (info.online ? '#00e676' : '#64748b') + ';display:flex;align-items:center;justify-content:center;font-size:20px;">🪖</div>' +
        '<div style="flex:1;min-width:0;"><div class="font-hud" style="font-size:15px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(info.name) + '</div>' +
        '<div style="font-size:10px;color:#7dd3fc;font-weight:800;">' + esc(info.uid) + ' • ' + esc(wObj ? wObj.name : String(info.weapon || 'SPARK-9').toUpperCase()) + '</div>' +
        '<div style="font-size:9.5px;font-weight:900;color:' + (info.online ? '#00e676' : '#94a3b8') + ';">' + (info.online ? '● ONLINE' : '● OFFLINE') + '</div></div></div>' +
        '<div style="display:flex;gap:8px;width:100%;margin-top:6px;"><button type="button" class="lw-btn-dark" id="lwup-cancel" style="flex:0.8;padding:7px;font-size:11px;">बंद करें</button>' +
        (already ? '<button type="button" class="lw-btn-green" id="lwup-inv" style="flex:1.2;padding:7px;font-size:11px;">✓ दोस्त • INVITE</button>'
                 : '<button type="button" class="lw-btn-green" id="lwup-send" style="flex:1.2;padding:7px;font-size:11px;">+ REQUEST भेजें</button>') + '</div>';
      bEl.querySelector('#lwup-cancel').onclick = function () { sfxUI('close'); wrap.remove(); };
      const sBtn = bEl.querySelector('#lwup-send');
      if (sBtn) sBtn.onclick = async function () {
        sBtn.disabled = true; sBtn.textContent = 'SENDING...';
        let okCloud = false;
        let authNeeded = false;
        const B = window.LW.backend;
        if (B && B.isConfigured()) {
          const r = await B.sendFriendRequest(info.uid, { fromName: me.name, fromWeapon: me.weapon });
          okCloud = !!(r && r.ok);
          if (r && r.reason === 'AUTH_REQUIRED') authNeeded = true;
        }
        if (okCloud) {
          sendPeerPacket(info.uid, { type: 'friend_request', fromUid: meUid, fromName: me.name, fromWeapon: me.weapon }, api.getSenderPeer());
          sfxUI('claim');
          showToast('📩 रिक्वेस्ट भेजी गई: ' + info.name, '#00e676');
          wrap.remove();
          if (api.onRefresh) api.onRefresh();
          return;
        }
        sendPeerPacket(info.uid, { type: 'friend_request', fromUid: meUid, fromName: me.name, fromWeapon: me.weapon }, api.getSenderPeer(), function (okPeer) {
          sfxUI(okPeer ? 'claim' : 'locked');
          if (okPeer) {
            showToast('📩 रिक्वेस्ट भेजी गई: ' + info.name, '#00e676');
          } else if (authNeeded) {
            showToast('फ्रेंड रिक्वेस्ट भेजने के लिए Google से लॉगिन करें!', '#facc15');
          } else {
            showToast('रिक्वेस्ट नहीं जा सकी, दोबारा प्रयास करें', '#f87171');
          }
          wrap.remove(); if (api.onRefresh) api.onRefresh();
        });
      };
      const iBtn = bEl.querySelector('#lwup-inv');
      if (iBtn) iBtn.onclick = async function () {
        sfxUI('tip');
        const code = api.initPartyForInvite();
        const B = window.LW.backend;
        if (B && B.isConfigured() && (!B.isSignedIn || B.isSignedIn())) {
          const sr = await B.sendRoomInvite({ toUid: info.uid, roomCode: code, mode: 'PARTY' });
          if (sr && sr.ok) {
            sendDirectInvite(info.uid, code, 'PARTY', 'HOME', api.getSenderPeer(), me.name);
            showToast('इनवाइट भेजा गया! (' + code + ')', '#00e676');
            wrap.remove();
            return;
          }
        }
        sendDirectInvite(info.uid, code, 'PARTY', 'HOME', api.getSenderPeer(), me.name, function (ok, msg) {
          showToast(msg, ok ? '#00e676' : '#facc15');
          if (!ok) copyTextSafe('Laser Arena AR टीम में आ जाओ!\nTeam Code: ' + code + '\n' + buildInviteURL(code, 'PARTY', 'HOME'), 'INVITE LINK', 'टीम कोड कॉपी: ' + code);
        });
        wrap.remove();
      };
    } else {
      bEl.innerHTML =
        '<div style="font-size:26px;">🔍</div><div style="font-size:12.5px;color:#fff;font-weight:900;">' + esc(uid) + ' नहीं मिला</div>' +
        '<div style="font-size:10.5px;color:#94a3b8;font-weight:700;">सही LA-xxxxxx UID जांचें (या सुनिश्चित करें कि खिलाड़ी ने कम से कम एक बार Google से लॉगिन किया हो)।</div>' +
        '<button type="button" class="lw-btn-dark" id="lwup-cls2" style="margin-top:6px;padding:7px 18px;font-size:11px;">ठीक है</button>';
      bEl.querySelector('#lwup-cls2').onclick = function () { sfxUI('close'); wrap.remove(); };
    }
  }

  async function openRequestsPopup(api) {
    const old = document.getElementById('lw-req-inbox-modal'); if (old) old.remove();
    sfxUI('tab');
    const wrap = document.createElement('div'); wrap.id = 'lw-req-inbox-modal'; wrap.className = 'lw-modal-overlay';
    document.body.appendChild(wrap);
    async function render() {
      const list = await refreshPendingRequests();
      if (!document.body.contains(wrap)) return;
      const rows = list.length ? list.map(function (r) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px;background:rgba(15,30,62,0.92);border:1px solid rgba(56,189,248,0.34);border-radius:7px;">' +
          '<div style="min-width:0;flex:1;"><div style="font-size:12px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(r.fromName || r.fromUid) + '</div>' +
          '<div style="font-size:9.5px;color:#7dd3fc;font-weight:800;">' + esc(r.fromUid) + ' • ' + esc(String(r.fromWeapon || 'SPARK-9').toUpperCase()) + '</div></div>' +
          '<div style="display:flex;gap:5px;"><button type="button" class="lw-btn-green" data-ra="' + esc(r.fromUid) + '" data-rn="' + esc(r.fromName || r.fromUid) + '" style="padding:4px 9px;font-size:12px;">✓</button>' +
          '<button type="button" class="lw-btn-danger" data-rr="' + esc(r.fromUid) + '" style="padding:4px 9px;font-size:12px;">✕</button></div></div>';
      }).join('') : '<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:18px 8px;">कोई नई फ्रेंड रिक्वेस्ट नहीं है।</div>';
      wrap.innerHTML =
        '<div class="lw-modal-box" style="max-width:390px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><span class="font-hud" style="color:#facc15;font-size:14px;">📩 REQUESTS (' + list.length + ')</span><button type="button" class="lw-btn-danger" id="lwreq-x" style="padding:3px 9px;font-size:11px;">✕</button></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">' + rows + '</div></div>';
      wrap.onclick = function (e) { if (e.target === wrap) { sfxUI('close'); wrap.remove(); } };
      wrap.querySelector('#lwreq-x').onclick = function () { sfxUI('close'); wrap.remove(); };
      wrap.querySelectorAll('[data-ra]').forEach(function (b) {
        b.onclick = async function () {
          const fu = this.getAttribute('data-ra'), fn = this.getAttribute('data-rn') || fu, me = api.getMyProfile();
          sfxUI('claim');
          if (window.LW.backend && window.LW.backend.acceptFriendRequest) await window.LW.backend.acceptFriendRequest(fu);
          if (typeof window.LW.addFriendLocal === 'function') window.LW.addFriendLocal(fu, fn, 'ONLINE');
          presenceMap[fu] = { online: true };
          sendPeerPacket(fu, { type: 'friend_req_accepted', fromUid: me.uid, fromName: me.name }, api.getSenderPeer());
          showToast('✅ ' + fn + ' को दोस्त जोड़ लिया!', '#00e676');
          await render(); if (api.onUpdated) api.onUpdated();
          refreshDrawerIfOpen();
        };
      });
      wrap.querySelectorAll('[data-rr]').forEach(function (b) {
        b.onclick = async function () {
          sfxUI('back');
          if (window.LW.backend && window.LW.backend.rejectFriendRequest) await window.LW.backend.rejectFriendRequest(this.getAttribute('data-rr'));
          await render(); if (api.onUpdated) api.onUpdated();
        };
      });
    }
    render();
  }

  function closeDrawer() { if (drawerEl && drawerEl.parentNode) drawerEl.remove(); drawerEl = null; }
  function refreshDrawerIfOpen() { if (drawerEl && typeof drawerEl._refresh === 'function') drawerEl._refresh(); }

  function openDrawer(api) {
    injectCSS(); closeDrawer(); sfxUI('tab');
    if (api.ensureStandby) api.ensureStandby();
    const myUid = getMyUID();
    drawerEl = document.createElement('div'); drawerEl.className = 'lw-fdrawer-ov';

    function render(searchRes, filterTxt) {
      const friends = getCleanFriends(), reqCnt = getPendingCount();
      const q = String(filterTxt || '').trim().toLowerCase();
      const shown = friends.filter(function (f) { return !q || f.name.toLowerCase().indexOf(q) >= 0 || f.uid.toLowerCase().indexOf(q) >= 0; });
      const listHTML = shown.length ? shown.map(function (f) {
        const on = !!(presenceMap[f.uid] ? presenceMap[f.uid].online : (f.status === 'ONLINE' || f.status === 'IN_GAME'));
        return '<div class="lw-friend-row" data-fcard="' + esc(f.uid) + '">' +
          '<div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">' +
          '<span class="lw-online-dot" style="background:' + (on ? '#00e676' : '#64748b') + ';"></span>' +
          '<div style="min-width:0;"><div style="font-size:12px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(f.name) + '</div>' +
          '<div style="font-size:9.5px;color:#7dd3fc;font-weight:800;">' + esc(f.uid) + ' • ' + (on ? 'ONLINE' : 'OFFLINE') + '</div></div></div>' +
          '<button type="button" class="lw-btn-green" data-finv="' + esc(f.uid) + '" style="padding:4px 9px;font-size:9.5px;flex-shrink:0;">+ INVITE</button></div>';
      }).join('') : '<div style="text-align:center;color:#94a3b8;font-size:11px;padding:14px;">कोई दोस्त नहीं मिला। नीचे UID डालकर + दबाएँ!</div>';
      const cloudHTML = (Array.isArray(searchRes) && searchRes.length)
        ? '<div style="border-top:1px solid rgba(148,163,184,0.2);padding-top:6px;">' + searchRes.map(function (r) {
            return '<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 7px;background:rgba(14,165,233,0.1);border-radius:5px;margin-bottom:4px;"><div><b style="font-size:11px;color:#fff;">' + esc(r.name) + '</b> <span style="font-size:9px;color:#7dd3fc;">' + esc(r.uid) + '</span></div><button class="lw-btn-blue" data-fv="' + esc(r.uid) + '" style="padding:2px 7px;font-size:9.5px;">देखें</button></div>';
          }).join('') + '</div>' : '';
      drawerEl.innerHTML =
        '<div class="lw-fdrawer"><div style="display:flex;justify-content:space-between;align-items:center;"><span class="font-hud" style="font-size:15px;color:#38bdf8;">FRIENDS (' + friends.length + ')</span><button class="lw-btn-danger" id="lwfd-close" style="padding:3px 9px;font-size:11px;">✕</button></div>' +
        '<input id="lwfd-search" class="lw-text-inp" data-no-fs="1" value="' + esc(filterTxt || '') + '" placeholder="दोस्त खोजें (नाम/UID)..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="padding:6px 8px;font-size:11.5px;" />' +
        '<div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">' + listHTML + cloudHTML + '</div>' +
        '<div style="border-top:1px solid rgba(148,163,184,0.22);padding-top:7px;display:flex;flex-direction:column;gap:6px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><div style="font-size:9.5px;color:#facc15;font-weight:900;">MY UID: ' + esc(myUid) + '</div>' +
        '<button type="button" class="lw-req-icon-btn" id="lwfd-req-btn">📩 REQUESTS<span class="lw-req-count-pill" id="lwfd-req-count" style="' + (reqCnt > 0 ? 'display:inline-flex;' : 'display:none;') + '">' + reqCnt + '</span><span class="lw-req-dot" id="lwfd-req-dot" style="' + (reqCnt > 0 ? 'display:block;' : 'display:none;') + '"></span></button></div>' +
        '<div style="display:flex;gap:5px;"><input id="lwfd-uid" class="lw-text-inp" data-no-fs="1" maxlength="12" placeholder="LA-123456" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="flex:1;text-transform:uppercase;font-size:11px;padding:6px 8px;" /><button type="button" class="lw-btn-green" id="lwfd-add" style="padding:5px 12px;font-size:13px;">+</button></div>' +
        '<div id="lwfd-msg" style="font-size:10px;color:#00e676;min-height:12px;font-weight:800;"></div></div></div>';
      drawerEl._refresh = function () { render([], sInp ? sInp.value : ''); };
      drawerEl.onclick = function (e) { if (e.target === drawerEl) { sfxUI('close'); closeDrawer(); } };
      drawerEl.querySelector('#lwfd-close').onclick = function () { sfxUI('close'); closeDrawer(); };
      drawerEl.querySelector('#lwfd-req-btn').onclick = function () { openRequestsPopup(Object.assign({}, api, { onUpdated: function () { render([], ''); } })); };
      const sInp = drawerEl.querySelector('#lwfd-search');
      sInp.addEventListener('keydown', async function (e) {
        if (e.key !== 'Enter') return;
        const val = sInp.value.trim();
        const res = (val && window.LW.backend && window.LW.backend.isConfigured()) ? await window.LW.backend.searchPlayerByQuery(val) : [];
        render(res, val);
      });
      const uInp = drawerEl.querySelector('#lwfd-uid');
      function lookup() { openUidPreview(uInp.value, Object.assign({}, api, { onRefresh: function () { render([], ''); } })); }
      drawerEl.querySelector('#lwfd-add').onclick = lookup;
      uInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') lookup(); });
      drawerEl.querySelectorAll('[data-fv]').forEach(function (b) { b.onclick = function () { openUidPreview(this.getAttribute('data-fv'), Object.assign({}, api, { onRefresh: function () { render([], ''); } })); }; });
      drawerEl.querySelectorAll('[data-fcard]').forEach(function (card) {
        card.onclick = function () {
          const fu = this.getAttribute('data-fcard');
          const fObj = shown.find(function (x) { return x.uid === fu; });
          if (!fObj) return;
          const on = !!(presenceMap[fObj.uid] ? presenceMap[fObj.uid].online : (fObj.status === 'ONLINE' || fObj.status === 'IN_GAME'));
          openFriendProfileModal(fObj, on, api, function () {
            render([], sInp ? sInp.value : '');
          });
        };
      });
      drawerEl.querySelectorAll('[data-finv]').forEach(function (b) {
        b.onclick = async function (e) {
          e.stopPropagation();
          const toUid = this.getAttribute('data-finv'), code = api.initPartyForInvite(), meta = api.getInviteMeta(), me = api.getMyProfile();
          const mEl = document.getElementById('lwfd-msg'); sfxUI('tip');
          const B = window.LW.backend;
          if (B && B.isConfigured() && (!B.isSignedIn || B.isSignedIn())) {
            const sr = await B.sendRoomInvite({ toUid: toUid, roomCode: code, mode: meta.mode });
            if (sr && sr.ok) {
              sendDirectInvite(toUid, code, meta.mode, meta.target, api.getSenderPeer(), me.name);
              if (mEl) { mEl.style.color = '#00e676'; mEl.textContent = 'इनवाइट भेजा गया! (' + code + ')'; }
              return;
            }
          }
          const shareTxt = 'Laser Arena AR टीम में आ जाओ!\nTeam Code: ' + code + '\n' + buildInviteURL(code, meta.mode, meta.target);
          sendDirectInvite(toUid, code, meta.mode, meta.target, api.getSenderPeer(), me.name, function (ok, msg) {
            if (mEl) { mEl.style.color = ok ? '#00e676' : '#facc15'; mEl.textContent = msg; }
            if (ok) {
              presenceMap[toUid] = { online: true };
              showToast('📲 ' + msg, '#00e676');
            } else {
              copyTextSafe(shareTxt, 'INVITE LINK', 'दोस्त ऑफ़लाइन है — लिंक कॉपी हो गया!\nTeam Code: ' + code);
            }
          });
          api.broadcast({ type: 'room_invite', fromName: me.name, roomCode: code, mode: meta.mode });
        };
      });
    }
    document.body.appendChild(drawerEl);
    render([], '');
    refreshPendingRequests();

    const B = window.LW.backend;
    if (B && B.isConfigured()) {
      if (typeof B.syncFriendsFromCloud === 'function' && (!B.isSignedIn || B.isSignedIn())) {
        B.syncFriendsFromCloud().then(function (synced) {
          if (Array.isArray(synced)) {
            synced.forEach(function (f) {
              presenceMap[f.uid] = { online: f.status === 'ONLINE' || f.status === 'IN_GAME' };
            });
            refreshDrawerIfOpen();
          }
        });
      } else {
        const cf = getCleanFriends();
        if (cf.length) {
          B.syncFriendsPresence(cf.map(function (f) { return f.uid; })).then(function (map) {
            presenceMap = map || {};
            refreshDrawerIfOpen();
          });
        }
      }
    }
  }

  if (!listenerBound) {
    listenerBound = true;
    window.addEventListener('lw:friend-requests-updated', function () {
      const b = window.LW && window.LW.backend;
      if (b && b.getLocalPendingRequests && (!b.isSignedIn || !b.isSignedIn())) {
        pendingCache = b.getLocalPendingRequests();
      }
      syncDots();
    });
    if (window.LW && window.LW.backend && typeof window.LW.backend.setFriendRequestHandler === 'function') {
      window.LW.backend.setFriendRequestHandler(function (req) {
        refreshPendingRequests();
        if (req && req.fromName) {
          sfxUI('tab');
          showToast('📩 नई फ्रेंड रिक्वेस्ट: ' + req.fromName, '#facc15');
        }
      });
    }
  }

  window.LW = window.LW || {};
  window.LW.lobbyFriends = {
    injectCSS: injectCSS, normUid: normUid, cleanUIDForPeer: cleanUIDForPeer, getMyUID: getMyUID,
    getCleanFriends: getCleanFriends, getPendingCount: getPendingCount, refreshPendingRequests: refreshPendingRequests,
    syncDots: syncDots, showToast: showToast, copyTextSafe: copyTextSafe, buildInviteURL: buildInviteURL,
    handleStandbyPacket: handleStandbyPacket, sendPeerPacket: sendPeerPacket, queryLiveProfile: queryLiveProfile,
    sendDirectInvite: sendDirectInvite, showIncomingInvite: showIncomingInvite,
    openUidPreview: openUidPreview, openFriendProfileModal: openFriendProfileModal, openRequestsPopup: openRequestsPopup,
    openDrawer: openDrawer, closeDrawer: closeDrawer, refreshDrawerIfOpen: refreshDrawerIfOpen
  };
})();