/* backend_bridge.js - Laser Arena AR v3.7 (Supabase Cloud, Leaderboard, Friends/Presence/Room-Invite Hooks & Play Billing Bridge) */
(function () {
  // =========================================================================
  // FUTURE SETUP: जब Supabase जोड़ना हो तो बस नीचे URL और ANON KEY पेस्ट करें।
  // तब तक गेम बिना किसी नेटवर्क एरर के 100% लोकल + PeerJS पर चलेगा।
  // =========================================================================
  const BACKEND_CONFIG = {
    SUPABASE_URL: '',       // उदाहरण: 'https://your-project-id.supabase.co'
    SUPABASE_ANON_KEY: '',  // उदाहरण: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
    PROFILE_TABLE: 'player_profiles',
    LEADERBOARD_TABLE: 'leaderboard_scores',
    FRIENDS_TABLE: 'player_friends',
    INVITES_TABLE: 'room_invites',
    PLAY_BILLING_SERVICE: 'https://play.google.com/billing'
  };

  /*
    RECOMMENDED SUPABASE SQL SCHEMA (Run once in Supabase SQL Editor later):
    -----------------------------------------------------------------------
    create table if not exists player_profiles (
      user_id uuid primary key references auth.users(id) on delete cascade,
      uid text unique,
      callsign text,
      weapon text default 'spark9',
      state_json jsonb not null,
      online_at timestamptz default now(),
      updated_at timestamptz default now()
    );
    create table if not exists leaderboard_scores (
      user_id uuid primary key references auth.users(id) on delete cascade,
      name text not null,
      weapon text default 'spark9',
      finish text default 'FACTORY',
      flag text default '🇮🇳',
      solo_wave int default 1,
      wins int default 0,
      updated_at timestamptz default now()
    );
    create table if not exists player_friends (
      id bigserial primary key,
      owner_uid text not null,
      friend_uid text not null,
      status text default 'accepted', -- 'pending' | 'accepted'
      created_at timestamptz default now(),
      unique (owner_uid, friend_uid)
    );
    create table if not exists room_invites (
      id bigserial primary key,
      from_uid text not null,
      from_name text not null,
      to_uid text not null,
      room_code text not null,
      mode text default 'CLASH3D',
      status text default 'pending', -- 'pending' | 'accepted' | 'rejected'
      created_at timestamptz default now()
    );
    -- Enable RLS & allow authenticated users to read profiles/leaderboard + manage own rows.
  */

  const SESSION_KEY = 'lwar_cloud_session_v1';
  const ONLINE_WINDOW_MS = 90000;
  const INVITE_TTL_MS = 65000;

  let pushTimer = null;
  let presenceTimer = null;
  let invitePollTimer = null;
  let lastPushedHash = '';
  let initialized = false;
  let inviteHandler = null;
  const seenInviteIds = {};

  function isConfigured() {
    return Boolean(
      BACKEND_CONFIG.SUPABASE_URL &&
      BACKEND_CONFIG.SUPABASE_ANON_KEY &&
      BACKEND_CONFIG.SUPABASE_URL.indexOf('http') === 0
    );
  }

  function getBase() {
    return BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '');
  }

  function getMyUID() {
    const LW = window.LW;
    if (!LW) return '';
    if (typeof LW.getUID === 'function') return String(LW.getUID() || '').trim();
    if (LW.state) return String(LW.state.uid || LW.state.id || '').trim();
    return '';
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.access_token ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(sess) {
    try {
      if (!sess) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    } catch (e) {}
  }

  function parseOAuthRedirect() {
    try {
      const hash = window.location.hash || '';
      if (hash.indexOf('access_token=') === -1) return null;
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      const token = params.get('access_token');
      if (!token) return null;
      const sess = {
        access_token: token,
        refresh_token: params.get('refresh_token') || '',
        expires_at: Date.now() + (Number(params.get('expires_in') || 3600) * 1000)
      };
      saveSession(sess);
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
      }
      return sess;
    } catch (e) {
      return null;
    }
  }

  function authHeaders(extra) {
    const sess = getSession();
    const h = {
      'apikey': BACKEND_CONFIG.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json'
    };
    h['Authorization'] = 'Bearer ' + ((sess && sess.access_token) ? sess.access_token : BACKEND_CONFIG.SUPABASE_ANON_KEY);
    if (extra) Object.assign(h, extra);
    return h;
  }

  async function fetchCurrentUser() {
    if (!isConfigured()) return null;
    const sess = getSession();
    if (!sess || !sess.access_token) return null;
    try {
      const res = await fetch(getBase() + '/auth/v1/user', {
        method: 'GET',
        headers: authHeaders()
      });
      if (!res.ok) {
        if (res.status === 401) saveSession(null);
        return null;
      }
      const user = await res.json();
      if (user && user.id) {
        sess.user_id = user.id;
        sess.email = user.email || null;
        saveSession(sess);
        return user;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  async function pullCloudProfile() {
    if (!isConfigured()) return false;
    const sess = getSession();
    if (!sess || !sess.user_id) return false;

    try {
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?user_id=eq.' + encodeURIComponent(sess.user_id) + '&select=state_json,callsign,uid';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return false;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0].state_json) {
        const remote = rows[0].state_json;
        remote.authProvider = 'google';
        remote.email = sess.email || remote.email || null;
        if (rows[0].uid && !remote.uid) remote.uid = rows[0].uid;
        if (window.LW && typeof window.LW.importState === 'function') {
          window.LW.importState(remote);
        }
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  async function pushCloudStateNow(stateObj) {
    if (!isConfigured() || !stateObj) return false;
    const sess = getSession();
    if (!sess || !sess.user_id) return false;

    const payloadStr = JSON.stringify(stateObj);
    if (payloadStr === lastPushedHash) return true;

    const base = getBase();
    const myUid = String(stateObj.uid || getMyUidSafe() || '').trim();
    const nowIso = new Date().toISOString();

    function getMyUidSafe() { return getMyUID(); }

    try {
      const profileRes = await fetch(base + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({
          user_id: sess.user_id,
          uid: myUid || null,
          callsign: stateObj.name || 'Player',
          weapon: stateObj.equippedWeapon || 'spark9',
          state_json: stateObj,
          online_at: nowIso,
          updated_at: nowIso
        })
      });

      if (profileRes.ok) {
        lastPushedHash = payloadStr;
      }

      await fetch(base + '/rest/v1/' + BACKEND_CONFIG.LEADERBOARD_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({
          user_id: sess.user_id,
          name: String(stateObj.name || 'PLAYER').toUpperCase().slice(0, 16),
          weapon: stateObj.equippedWeapon || 'spark9',
          finish: (stateObj.equippedFinishes && stateObj.equippedFinishes[stateObj.equippedWeapon]) || 'FACTORY',
          solo_wave: Number(stateObj.soloBestWave || 1),
          wins: Number(stateObj.wins || 0),
          updated_at: nowIso
        })
      }).catch(function () {});

      return profileRes.ok;
    } catch (e) {
      return false;
    }
  }

  function schedulePushState(stateObj) {
    if (!isConfigured()) return;
    const sess = getSession();
    if (!sess || !sess.user_id) return;

    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushCloudStateNow(stateObj);
    }, 1200);
  }

  async function fetchLeaderboard(mode) {
    if (!isConfigured()) return null;
    try {
      const orderCol = mode === 'SOLO' ? 'solo_wave.desc' : 'wins.desc';
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.LEADERBOARD_TABLE +
        '?select=name,weapon,finish,flag,solo_wave,wins&order=' + orderCol + '&limit=50';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return null;
      const rows = await res.json();
      if (!Array.isArray(rows)) return null;
      return rows.map(function (r) {
        return {
          name: r.name || 'PLAYER',
          weapon: r.weapon || 'spark9',
          finish: r.finish || 'FACTORY',
          flag: r.flag || '🌍',
          score: mode === 'SOLO' ? Number(r.solo_wave || 1) : Number(r.wins || 0)
        };
      });
    } catch (e) {
      return null;
    }
  }

  // =========================================================================
  // FRIENDS, PRESENCE & PEERJS -> SUPABASE ROOM INVITE HOOKS
  // (lobby_v2.js सीधे इन्हीं फ़ंक्शन को कॉल करता है — बाद में बस Supabase की डालनी है!)
  // =========================================================================
  function isOnlineTimestamp(isoStr) {
    if (!isoStr) return false;
    const t = Date.parse(isoStr);
    return !isNaN(t) && (Date.now() - t) <= ONLINE_WINDOW_MS;
  }

  async function pingPresence() {
    if (!isConfigured() || document.hidden) return false;
    const sess = getSession();
    if (!sess || !sess.user_id) return false;
    try {
      const res = await fetch(
        getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE + '?user_id=eq.' + encodeURIComponent(sess.user_id),
        {
          method: 'PATCH',
          headers: authHeaders({ 'Prefer': 'return=minimal' }),
          body: JSON.stringify({ online_at: new Date().toISOString() })
        }
      );
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  async function searchPlayerByQuery(rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q || !isConfigured()) return [];
    try {
      const safe = encodeURIComponent('%' + q + '%');
      const exact = encodeURIComponent(q.toUpperCase());
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?select=uid,callsign,weapon,online_at&or=(uid.eq.' + exact + ',callsign.ilike.' + safe + ')&limit=12';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return [];
      const rows = await res.json();
      if (!Array.isArray(rows)) return [];
      return rows.map(function (r) {
        return {
          uid: r.uid || '',
          name: r.callsign || 'PLAYER',
          weapon: r.weapon || 'spark9',
          online: isOnlineTimestamp(r.online_at)
        };
      });
    } catch (e) {
      return [];
    }
  }

  async function syncFriendsPresence(friendUids) {
    if (!isConfigured() || !Array.isArray(friendUids) || !friendUids.length) return {};
    try {
      const list = friendUids.map(function (u) { return '"' + String(u).replace(/"/g, '') + '"'; }).join(',');
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?select=uid,callsign,weapon,online_at&uid=in.(' + encodeURIComponent(list) + ')';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return {};
      const rows = await res.json();
      const map = {};
      if (Array.isArray(rows)) {
        rows.forEach(function (r) {
          if (!r.uid) return;
          map[r.uid] = {
            uid: r.uid,
            name: r.callsign || 'PLAYER',
            weapon: r.weapon || 'spark9',
            online: isOnlineTimestamp(r.online_at)
          };
        });
      }
      return map;
    } catch (e) {
      return {};
    }
  }

  async function fetchFriendsList() {
    const myUid = getMyUID();
    if (!isConfigured() || !myUid) return [];
    try {
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.FRIENDS_TABLE +
        '?select=friend_uid,status&owner_uid=eq.' + encodeURIComponent(myUid);
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return [];
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch (e) {
      return [];
    }
  }

  async function sendFriendRequest(targetUid) {
    const myUid = getMyUID();
    const to = String(targetUid || '').trim().toUpperCase();
    if (!isConfigured() || !myUid || !to || to === myUid) {
      return { ok: false, reason: 'NOT_CONFIGURED_OR_INVALID' };
    }
    try {
      const res = await fetch(getBase() + '/rest/v1/' + BACKEND_CONFIG.FRIENDS_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({ owner_uid: myUid, friend_uid: to, status: 'accepted' })
      });
      return { ok: res.ok };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function acceptFriendRequest(fromUid) {
    return sendFriendRequest(fromUid);
  }

  async function sendRoomInvite(payload) {
    const p = payload || {};
    const myUid = getMyUID();
    const toUid = String(p.toUid || '').trim().toUpperCase();
    const roomCode = String(p.roomCode || '').trim().toUpperCase();
    if (!isConfigured() || !myUid || !toUid || !roomCode) {
      return { ok: false, reason: 'NOT_CONFIGURED' };
    }
    const myName = (window.LW && window.LW.state && window.LW.state.name) ? window.LW.state.name : 'PLAYER';
    try {
      const res = await fetch(getBase() + '/rest/v1/' + BACKEND_CONFIG.INVITES_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'return=minimal' }),
        body: JSON.stringify({
          from_uid: myUid,
          from_name: String(myName).slice(0, 18),
          to_uid: toUid,
          room_code: roomCode,
          mode: String(p.mode || 'CLASH3D'),
          status: 'pending'
        })
      });
      return { ok: res.ok };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function pollRoomInvites() {
    const myUid = getMyUID();
    if (!isConfigured() || !myUid || document.hidden) return [];
    try {
      const sinceIso = new Date(Date.now() - INVITE_TTL_MS).toISOString();
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.INVITES_TABLE +
        '?select=id,from_uid,from_name,room_code,mode,created_at' +
        '&to_uid=eq.' + encodeURIComponent(myUid) +
        '&status=eq.pending&created_at=gte.' + encodeURIComponent(sinceIso) +
        '&order=created_at.desc&limit=5';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return [];
      const rows = await res.json();
      if (!Array.isArray(rows)) return [];
      rows.forEach(function (inv) {
        if (!inv || seenInviteIds[inv.id]) return;
        seenInviteIds[inv.id] = true;
        if (typeof inviteHandler === 'function') {
          try {
            inviteHandler({
              id: inv.id,
              source: 'supabase',
              fromUid: inv.from_uid,
              fromName: inv.from_name,
              roomCode: inv.room_code,
              mode: inv.mode
            });
          } catch (e) {}
        }
      });
      return rows;
    } catch (e) {
      return [];
    }
  }

  async function respondRoomInvite(inviteId, accepted) {
    if (!isConfigured() || !inviteId) return false;
    try {
      const res = await fetch(
        getBase() + '/rest/v1/' + BACKEND_CONFIG.INVITES_TABLE + '?id=eq.' + encodeURIComponent(inviteId),
        {
          method: 'PATCH',
          headers: authHeaders({ 'Prefer': 'return=minimal' }),
          body: JSON.stringify({ status: accepted ? 'accepted' : 'rejected' })
        }
      );
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  function setInviteHandler(fn) {
    inviteHandler = typeof fn === 'function' ? fn : null;
  }

  function startRealtimeLoops() {
    clearInterval(presenceTimer);
    clearInterval(invitePollTimer);
    if (!isConfigured()) return;
    presenceTimer = setInterval(pingPresence, 45000);
    invitePollTimer = setInterval(pollRoomInvites, 9000);
  }

  function signInWithGoogle() {
    if (!isConfigured()) {
      return { ok: false, reason: 'NOT_CONFIGURED' };
    }
    try {
      const redirectTo = window.location.origin + window.location.pathname;
      const authUrl = getBase() + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(redirectTo);
      window.location.href = authUrl;
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: 'ERROR' };
    }
  }

  function signOut() {
    clearTimeout(pushTimer);
    clearInterval(presenceTimer);
    clearInterval(invitePollTimer);
    saveSession(null);
    if (window.LW && window.LW.state) {
      window.LW.state.authProvider = 'guest';
      window.LW.state.email = null;
      if (typeof window.LW.save === 'function') window.LW.save();
    }
  }

  async function isPlayBillingAvailable() {
    try {
      if (!('getDigitalGoodsService' in window)) return false;
      const svc = await window.getDigitalGoodsService(BACKEND_CONFIG.PLAY_BILLING_SERVICE);
      return !!svc;
    } catch (e) {
      return false;
    }
  }

  async function purchasePlayProduct(skuId) {
    try {
      if (!('getDigitalGoodsService' in window) || !('PaymentRequest' in window)) {
        return { ok: false, reason: 'NOT_SUPPORTED' };
      }
      const svc = await window.getDigitalGoodsService(BACKEND_CONFIG.PLAY_BILLING_SERVICE);
      if (!svc) return { ok: false, reason: 'NO_SERVICE' };

      const details = await svc.getDetails([skuId]);
      if (!details || details.length === 0) return { ok: false, reason: 'SKU_NOT_FOUND' };

      const req = new PaymentRequest(
        [{ supportedMethods: BACKEND_CONFIG.PLAY_BILLING_SERVICE, data: { sku: skuId } }],
        { total: { label: details[0].title || 'Laser Arena AR Pack', amount: details[0].price } }
      );
      const response = await req.show();
      const token = response && response.details ? response.details.purchaseToken : null;
      if (token && typeof svc.consume === 'function') {
        await svc.consume(token).catch(function () {});
      }
      await response.complete('success');
      return { ok: true, token: token };
    } catch (e) {
      return { ok: false, reason: 'CANCELLED_OR_FAILED' };
    }
  }

  async function init() {
    if (initialized) return;
    initialized = true;

    parseOAuthRedirect();

    if (window.LW && typeof window.LW.setBackendSync === 'function') {
      window.LW.setBackendSync({ pushState: schedulePushState });
    }

    if (!isConfigured()) return;

    if (window.LW && window.LW.standings && typeof window.LW.standings.setDataProvider === 'function') {
      window.LW.standings.setDataProvider(fetchLeaderboard);
    }

    const user = await fetchCurrentUser();
    if (user && window.LW && window.LW.state) {
      window.LW.state.authProvider = 'google';
      window.LW.state.email = user.email || null;
      window.LW.state.onboarded = true;
      await pullCloudProfile();
      if (typeof window.LW.save === 'function') window.LW.save();
      pingPresence();
      startRealtimeLoops();
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && pushTimer && window.LW && typeof window.LW.exportState === 'function') {
      clearTimeout(pushTimer);
      pushTimer = null;
      pushCloudStateNow(window.LW.exportState());
    } else if (!document.hidden && isConfigured()) {
      pingPresence();
      pollRoomInvites();
    }
  });

  window.LW = window.LW || {};
  window.LW.backend = {
    CONFIG: BACKEND_CONFIG,
    init: init,
    isConfigured: isConfigured,
    getSession: getSession,
    signInWithGoogle: signInWithGoogle,
    signOut: signOut,
    pullCloudProfile: pullCloudProfile,
    pushCloudStateNow: pushCloudStateNow,
    fetchLeaderboard: fetchLeaderboard,
    // Friends / Presence / Invite Hooks (Ready for Supabase!)
    searchPlayerByQuery: searchPlayerByQuery,
    syncFriendsPresence: syncFriendsPresence,
    fetchFriendsList: fetchFriendsList,
    sendFriendRequest: sendFriendRequest,
    acceptFriendRequest: acceptFriendRequest,
    sendRoomInvite: sendRoomInvite,
    pollRoomInvites: pollRoomInvites,
    respondRoomInvite: respondRoomInvite,
    setInviteHandler: setInviteHandler,
    pingPresence: pingPresence,
    // Play Billing
    isPlayBillingAvailable: isPlayBillingAvailable,
    purchasePlayProduct: purchasePlayProduct
  };
})();