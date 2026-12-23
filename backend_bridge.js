/* backend_bridge.js - Laser Arena AR v3.9.0 (Friend Requests Inbox, Exact UID Lookup, Supabase-Ready Hooks, Local Pending Fallback & Play Billing Bridge) */
(function () {
  // =========================================================================
  // FUTURE SETUP: जब Supabase जोड़ना हो तो बस नीचे URL और ANON KEY पेस्ट करें।
  // तब तक गेम बिना किसी नेटवर्क एरर के 100% लोकल + PeerJS लाइव पर चलेगा।
  // =========================================================================
  const BACKEND_CONFIG = {
    SUPABASE_URL: '',       // उदाहरण: 'https://your-project-id.supabase.co'
    SUPABASE_ANON_KEY: '',  // उदाहरण: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
    PROFILE_TABLE: 'player_profiles',
    LEADERBOARD_TABLE: 'leaderboard_scores',
    FRIENDS_TABLE: 'player_friends',
    FRIEND_REQUESTS_TABLE: 'friend_requests',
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
      status text default 'accepted',
      created_at timestamptz default now(),
      unique (owner_uid, friend_uid)
    );
    create table if not exists friend_requests (
      id bigserial primary key,
      from_uid text not null,
      from_name text not null,
      from_weapon text default 'spark9',
      to_uid text not null,
      status text default 'pending', -- 'pending' | 'accepted' | 'rejected'
      created_at timestamptz default now(),
      unique (from_uid, to_uid)
    );
    create table if not exists room_invites (
      id bigserial primary key,
      from_uid text not null,
      from_name text not null,
      to_uid text not null,
      room_code text not null,
      mode text default 'PARTY', -- 'PARTY' | 'CLASH3D'
      status text default 'pending', -- 'pending' | 'accepted' | 'rejected'
      created_at timestamptz default now()
    );
    -- Enable RLS & allow authenticated users to read profiles/leaderboard + manage own rows.
  */

  const SESSION_KEY = 'lwar_cloud_session_v1';
  const LOCAL_REQ_KEY = 'lwar_friend_requests_v1';
  const ONLINE_WINDOW_MS = 90000;
  const INVITE_TTL_MS = 65000;
  const MAX_LOCAL_REQUESTS = 30;

  let pushTimer = null;
  let presenceTimer = null;
  let invitePollTimer = null;
  let friendReqPollTimer = null;
  let lastPushedHash = '';
  let initialized = false;
  let inviteHandler = null;
  let friendRequestHandler = null;
  const seenInviteIds = {};
  const seenFriendReqIds = {};

  function normUid(raw) {
    return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }

  function safeQueryText(raw) {
    return String(raw || '').trim().replace(/[(),*%"']/g, '').slice(0, 32);
  }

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
    if (typeof LW.getUID === 'function') return normUid(LW.getUID());
    if (LW.state) return normUid(LW.state.uid || LW.state.id || '');
    return '';
  }

  function getMyName() {
    return (window.LW && window.LW.state && window.LW.state.name)
      ? String(window.LW.state.name).trim().slice(0, 18)
      : 'PLAYER';
  }

  function getMyWeapon() {
    return (window.LW && window.LW.state && window.LW.state.equippedWeapon)
      ? String(window.LW.state.equippedWeapon).trim().toLowerCase()
      : 'spark9';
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

  // लोकल फ्रेंड रिक्वेस्ट इनबॉक्स (PeerJS लाइव व पेज रिफ्रेश दोनों में सुरक्षित — कभी Friends काउंट में नहीं जुड़ता!)
  function readLocalPendingRequests() {
    try {
      const raw = localStorage.getItem(LOCAL_REQ_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      const myUid = getMyUID();
      const seen = {};
      return arr.filter(function (r) {
        const u = normUid(r && r.fromUid);
        if (!u || (myUid && u === myUid) || seen[u]) return false;
        seen[u] = true;
        return true;
      }).map(function (r) {
        return {
          id: r.id || ('local_' + normUid(r.fromUid)),
          source: r.source || 'peer',
          fromUid: normUid(r.fromUid),
          fromName: String(r.fromName || r.fromUid || 'PLAYER').trim().slice(0, 18),
          fromWeapon: String(r.fromWeapon || 'spark9').toLowerCase(),
          createdAt: Number(r.createdAt || Date.now())
        };
      });
    } catch (e) {
      return [];
    }
  }

  function writeLocalPendingRequests(list) {
    try {
      const safe = Array.isArray(list) ? list.slice(0, MAX_LOCAL_REQUESTS) : [];
      localStorage.setItem(LOCAL_REQ_KEY, JSON.stringify(safe));
      window.dispatchEvent(new CustomEvent('lw:friend-requests-updated', { detail: { count: safe.length } }));
    } catch (e) {}
  }

  function addLocalPendingRequest(req) {
    const r = req || {};
    const fromUid = normUid(r.fromUid);
    const myUid = getMyUID();
    if (!fromUid || (myUid && fromUid === myUid)) return null;

    const existing = readLocalPendingRequests();
    const entry = {
      id: r.id || ('peer_' + fromUid),
      source: r.source || 'peer',
      fromUid: fromUid,
      fromName: String(r.fromName || fromUid).trim().slice(0, 18),
      fromWeapon: String(r.fromWeapon || 'spark9').toLowerCase(),
      createdAt: Number(r.createdAt || Date.now())
    };
    const next = [entry].concat(existing.filter(function (item) {
      return item.fromUid !== fromUid;
    })).slice(0, MAX_LOCAL_REQUESTS);
    writeLocalPendingRequests(next);
    return entry;
  }

  function removeLocalPendingRequest(fromUid) {
    const target = normUid(fromUid);
    if (!target) return false;
    const prev = readLocalPendingRequests();
    const next = prev.filter(function (item) { return item.fromUid !== target; });
    writeLocalPendingRequests(next);
    return next.length !== prev.length;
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
    const myUid = normUid(stateObj.uid || getMyUID());
    const nowIso = new Date().toISOString();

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
  // FRIENDS, EXACT UID PREVIEW LOOKUP, REQUEST INBOX & ROOM INVITES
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

  async function lookupPlayerByUid(rawUid) {
    const uid = normUid(rawUid);
    if (!uid) return { found: false, reason: 'INVALID', uid: '' };
    if (!isConfigured()) return { found: false, reason: 'NOT_CONFIGURED', source: 'local', uid: uid };
    try {
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?select=uid,callsign,weapon,online_at&uid=eq.' + encodeURIComponent(uid) + '&limit=1';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return { found: false, reason: 'NETWORK', uid: uid };
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return { found: false, reason: 'NOT_FOUND', uid: uid };
      const r = rows[0];
      return {
        found: true,
        source: 'supabase',
        uid: normUid(r.uid || uid),
        name: String(r.callsign || 'PLAYER').trim().slice(0, 18),
        weapon: String(r.weapon || 'spark9').toLowerCase(),
        online: isOnlineTimestamp(r.online_at)
      };
    } catch (e) {
      return { found: false, reason: 'NETWORK', uid: uid };
    }
  }

  async function searchPlayerByQuery(rawQuery) {
    const q = safeQueryText(rawQuery);
    if (!q || !isConfigured()) return [];
    try {
      const safe = encodeURIComponent('%' + q + '%');
      const exact = encodeURIComponent(normUid(q));
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?select=uid,callsign,weapon,online_at&or=(uid.eq.' + exact + ',callsign.ilike.' + safe + ')&limit=12';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return [];
      const rows = await res.json();
      if (!Array.isArray(rows)) return [];
      return rows.map(function (r) {
        return {
          uid: normUid(r.uid),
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
      const cleanUids = friendUids.map(normUid).filter(Boolean);
      if (!cleanUids.length) return {};
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?select=uid,callsign,weapon,online_at&uid=in.(' + cleanUids.join(',') + ')';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return {};
      const rows = await res.json();
      const map = {};
      if (Array.isArray(rows)) {
        rows.forEach(function (r) {
          const u = normUid(r.uid);
          if (!u) return;
          map[u] = {
            uid: u,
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
        '?select=friend_uid,status&owner_uid=eq.' + encodeURIComponent(myUid) + '&status=eq.accepted';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return [];
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch (e) {
      return [];
    }
  }

  async function fetchIncomingFriendRequests() {
    const localList = readLocalPendingRequests();
    const myUid = getMyUID();
    if (!isConfigured() || !myUid) return localList;

    try {
      const url = getBase() + '/rest/v1/' + BACKEND_CONFIG.FRIEND_REQUESTS_TABLE +
        '?select=id,from_uid,from_name,from_weapon,created_at' +
        '&to_uid=eq.' + encodeURIComponent(myUid) +
        '&status=eq.pending&order=created_at.desc&limit=25';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return localList;
      const rows = await res.json();
      const mergedMap = {};
      localList.forEach(function (it) { mergedMap[it.fromUid] = it; });

      if (Array.isArray(rows)) {
        rows.forEach(function (r) {
          const fu = normUid(r.from_uid);
          if (!fu || fu === myUid) return;
          const entry = {
            id: r.id,
            source: 'supabase',
            fromUid: fu,
            fromName: String(r.from_name || fu).trim().slice(0, 18),
            fromWeapon: String(r.from_weapon || 'spark9').toLowerCase(),
            createdAt: Date.parse(r.created_at || '') || Date.now()
          };
          mergedMap[fu] = entry;
          if (!seenFriendReqIds[r.id]) {
            seenFriendReqIds[r.id] = true;
            if (typeof friendRequestHandler === 'function') {
              try { friendRequestHandler(entry); } catch (e) {}
            }
          }
        });
      }
      const out = Object.keys(mergedMap).map(function (k) { return mergedMap[k]; });
      out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      return out;
    } catch (e) {
      return localList;
    }
  }

  // हमेशा 'pending' रिक्वेस्ट भेजें (कभी सीधे 'accepted' नहीं!)
  async function sendFriendRequest(targetUid, meta) {
    const myUid = getMyUID();
    const to = normUid(targetUid);
    if (!myUid || !to || to === myUid) return { ok: false, reason: 'INVALID' };
    if (!isConfigured()) return { ok: false, reason: 'NOT_CONFIGURED' };

    const m = meta || {};
    try {
      const res = await fetch(getBase() + '/rest/v1/' + BACKEND_CONFIG.FRIEND_REQUESTS_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({
          from_uid: myUid,
          from_name: String(m.fromName || getMyName()).slice(0, 18),
          from_weapon: String(m.fromWeapon || getMyWeapon()).toLowerCase(),
          to_uid: to,
          status: 'pending'
        })
      });
      return { ok: res.ok, source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function acceptFriendRequest(fromUid) {
    const myUid = getMyUID();
    const from = normUid(fromUid);
    removeLocalPendingRequest(from);
    if (!myUid || !from || from === myUid) return { ok: false, reason: 'INVALID' };
    if (!isConfigured()) return { ok: true, source: 'local' };

    try {
      const base = getBase();
      await fetch(
        base + '/rest/v1/' + BACKEND_CONFIG.FRIEND_REQUESTS_TABLE +
          '?from_uid=eq.' + encodeURIComponent(from) + '&to_uid=eq.' + encodeURIComponent(myUid),
        {
          method: 'PATCH',
          headers: authHeaders({ 'Prefer': 'return=minimal' }),
          body: JSON.stringify({ status: 'accepted' })
        }
      ).catch(function () {});

      const res = await fetch(base + '/rest/v1/' + BACKEND_CONFIG.FRIENDS_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify([
          { owner_uid: myUid, friend_uid: from, status: 'accepted' },
          { owner_uid: from, friend_uid: myUid, status: 'accepted' }
        ])
      });
      return { ok: res.ok, source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function rejectFriendRequest(fromUid) {
    const myUid = getMyUID();
    const from = normUid(fromUid);
    removeLocalPendingRequest(from);
    if (!from) return { ok: false, reason: 'INVALID' };
    if (!isConfigured() || !myUid) return { ok: true, source: 'local' };

    try {
      const res = await fetch(
        getBase() + '/rest/v1/' + BACKEND_CONFIG.FRIEND_REQUESTS_TABLE +
          '?from_uid=eq.' + encodeURIComponent(from) + '&to_uid=eq.' + encodeURIComponent(myUid),
        {
          method: 'PATCH',
          headers: authHeaders({ 'Prefer': 'return=minimal' }),
          body: JSON.stringify({ status: 'rejected' })
        }
      );
      return { ok: res.ok, source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function removeFriend(friendUid) {
    const myUid = getMyUID();
    const target = normUid(friendUid);
    if (!target) return { ok: false, reason: 'INVALID' };
    if (!isConfigured() || !myUid) return { ok: true, source: 'local' };

    try {
      const base = getBase();
      const q = '?or=(and(owner_uid.eq.' + encodeURIComponent(myUid) + ',friend_uid.eq.' + encodeURIComponent(target) + '),' +
        'and(owner_uid.eq.' + encodeURIComponent(target) + ',friend_uid.eq.' + encodeURIComponent(myUid) + '))';
      const res = await fetch(base + '/rest/v1/' + BACKEND_CONFIG.FRIENDS_TABLE + q, {
        method: 'DELETE',
        headers: authHeaders({ 'Prefer': 'return=minimal' })
      });
      return { ok: res.ok, source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function sendRoomInvite(payload) {
    const p = payload || {};
    const myUid = getMyUID();
    const toUid = normUid(p.toUid);
    const roomCode = normUid(p.roomCode);
    if (!isConfigured() || !myUid || !toUid || !roomCode) {
      return { ok: false, reason: 'NOT_CONFIGURED' };
    }
    try {
      const res = await fetch(getBase() + '/rest/v1/' + BACKEND_CONFIG.INVITES_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'return=minimal' }),
        body: JSON.stringify({
          from_uid: myUid,
          from_name: getMyName(),
          to_uid: toUid,
          room_code: roomCode,
          mode: String(p.mode || 'PARTY'),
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
              fromUid: normUid(inv.from_uid),
              fromName: inv.from_name,
              roomCode: normUid(inv.room_code),
              mode: inv.mode || 'PARTY'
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

  function setFriendRequestHandler(fn) {
    friendRequestHandler = typeof fn === 'function' ? fn : null;
  }

  function startRealtimeLoops() {
    clearInterval(presenceTimer);
    clearInterval(invitePollTimer);
    clearInterval(friendReqPollTimer);
    if (!isConfigured()) return;
    presenceTimer = setInterval(pingPresence, 45000);
    invitePollTimer = setInterval(pollRoomInvites, 9000);
    friendReqPollTimer = setInterval(fetchIncomingFriendRequests, 15000);
  }

  function signInWithGoogle() {
    if (!isConfigured()) return { ok: false, reason: 'NOT_CONFIGURED' };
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
    clearInterval(friendReqPollTimer);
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
      fetchIncomingFriendRequests();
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
      fetchIncomingFriendRequests();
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
    // Friends, Exact Lookup, Pending Request Inbox & Invites
    lookupPlayerByUid: lookupPlayerByUid,
    searchPlayerByQuery: searchPlayerByQuery,
    syncFriendsPresence: syncFriendsPresence,
    fetchFriendsList: fetchFriendsList,
    fetchIncomingFriendRequests: fetchIncomingFriendRequests,
    getLocalPendingRequests: readLocalPendingRequests,
    addLocalPendingRequest: addLocalPendingRequest,
    removeLocalPendingRequest: removeLocalPendingRequest,
    sendFriendRequest: sendFriendRequest,
    acceptFriendRequest: acceptFriendRequest,
    rejectFriendRequest: rejectFriendRequest,
    removeFriend: removeFriend,
    setFriendRequestHandler: setFriendRequestHandler,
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