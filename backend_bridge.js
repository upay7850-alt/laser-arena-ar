/* backend_bridge.js - Laser Arena AR v4.0.3 (Live Supabase Auth + Google OAuth Web & Capacitor 8 Deep-Link PKCE, Publishable Key Safe, Two-Way Cloud Save, Friends/Requests/Invites Realtime & Anti-Cheat Gift Code RPC) */
(function () {
  const BACKEND_CONFIG = {
    SUPABASE_URL: 'https://wigwqrzhbphbmydvvlnn.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_2lvuDovyequ10Ka0sXezJA_rV53b1rs',
    PROFILE_TABLE: 'player_profiles',
    LEADERBOARD_TABLE: 'leaderboard_scores',
    FRIENDS_TABLE: 'player_friends',
    FRIEND_REQUESTS_TABLE: 'friend_requests',
    INVITES_TABLE: 'room_invites',
    PLAY_BILLING_SERVICE: 'https://play.google.com/billing'
  };

  const LOCAL_REQ_KEY = 'lwar_friend_requests_v1';
  const OAUTH_PENDING_KEY = 'lwar_oauth_pending_v1';
  const NATIVE_REDIRECT_URI = 'com.laserarena.ar://auth/callback';
  const ONLINE_WINDOW_MS = 90000;
  const INVITE_TTL_MS = 65000;
  const MAX_LOCAL_REQUESTS = 30;

  let sbClient = null;
  let currentSession = null;
  let pushTimer = null;
  let presenceTimer = null;
  let invitePollTimer = null;
  let friendReqPollTimer = null;
  let realtimeChannel = null;
  let lastPushedHash = '';
  let initPromise = null;
  let inviteHandler = null;
  let friendRequestHandler = null;
  let nativeListenersBound = false;
  let handlingAuthUrl = false;
  let lastHandledAuthUrl = '';
  const seenInviteIds = {};
  const seenFriendReqIds = {};

  function isNativeApp() {
    try {
      return !!(
        window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === 'function' &&
        window.Capacitor.isNativePlatform()
      );
    } catch (e) {
      return false;
    }
  }

  function getCapPlugin(name) {
    try {
      return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;
    } catch (e) {
      return null;
    }
  }

  function closeNativeBrowserSafe() {
    const Browser = getCapPlugin('Browser');
    if (Browser && typeof Browser.close === 'function') {
      try {
        const p = Browser.close();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (e) {}
    }
  }

  function normUid(raw) {
    return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }

  function safeQueryText(raw) {
    return String(raw || '').trim().replace(/[(),*%"']/g, '').slice(0, 32);
  }

  function isConfigured() {
    return Boolean(
      BACKEND_CONFIG.SUPABASE_URL &&
      BACKEND_CONFIG.SUPABASE_PUBLISHABLE_KEY &&
      BACKEND_CONFIG.SUPABASE_URL.indexOf('http') === 0
    );
  }

  function getBase() {
    return BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '');
  }

  function getClient() {
    if (sbClient) return sbClient;
    if (!isConfigured()) return null;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      const native = isNativeApp();
      const authOpts = native
        ? {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
            flowType: 'pkce'
          }
        : {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          };
      try {
        sbClient = window.supabase.createClient(
          BACKEND_CONFIG.SUPABASE_URL,
          BACKEND_CONFIG.SUPABASE_PUBLISHABLE_KEY,
          { auth: authOpts }
        );
      } catch (e) {
        sbClient = null;
      }
    }
    return sbClient;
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
    if (currentSession && currentSession.access_token) {
      return {
        access_token: currentSession.access_token,
        user_id: currentSession.user ? currentSession.user.id : null,
        email: currentSession.user ? currentSession.user.email : null
      };
    }
    return null;
  }

  function isSignedIn() {
    return !!(currentSession && currentSession.user && currentSession.user.id);
  }

  function isOAuthReturning() {
    try {
      const q = window.location.search || '';
      const h = window.location.hash || '';
      if (q.indexOf('code=') !== -1 || h.indexOf('access_token=') !== -1) return true;
      return localStorage.getItem(OAUTH_PENDING_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function clearOAuthPendingFlag() {
    try { localStorage.removeItem(OAUTH_PENDING_KEY); } catch (e) {}
  }

  function cleanAuthParamsFromUrl() {
    if (isNativeApp()) return;
    try {
      const url = new URL(window.location.href);
      let changed = false;
      ['code', 'state', 'error', 'error_code', 'error_description'].forEach(function (p) {
        if (url.searchParams.has(p)) {
          url.searchParams.delete(p);
          changed = true;
        }
      });
      if (url.hash && url.hash.indexOf('access_token=') !== -1) {
        url.hash = '';
        changed = true;
      }
      if (changed && window.history && typeof window.history.replaceState === 'function') {
        const cleanQs = url.searchParams.toString();
        const nextUrl = url.pathname + (cleanQs ? ('?' + cleanQs) : '') + (url.hash || '');
        window.history.replaceState(null, document.title, nextUrl);
      }
    } catch (e) {}
  }

  // लोकल फ्रेंड रिक्वेस्ट इनबॉक्स (PeerJS लाइव व ऑफ़लाइन फ़ॉलबैक)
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

  function isOnlineTimestamp(isoStr) {
    if (!isoStr) return false;
    const t = Date.parse(isoStr);
    return !isNaN(t) && (Date.now() - t) <= ONLINE_WINDOW_MS;
  }

  function randomUID6() {
    const n = Math.floor(100000 + Math.random() * 900000);
    return 'LA-' + String(n);
  }

  function hasMeaningfulGuestProgress(st) {
    if (!st) return false;
    if (st.authProvider === 'google') return false;
    return (
      (Number(st.coins) || 0) !== 100 ||
      (Number(st.wins) || 0) > 0 ||
      (Number(st.kills) || 0) > 0 ||
      (Array.isArray(st.unlockedWeapons) && st.unlockedWeapons.length > 1) ||
      (Array.isArray(st.unlockedFinishes) && st.unlockedFinishes.length > 1) ||
      (Array.isArray(st.claimedGifts) && st.claimedGifts.length > 0) ||
      (st.pass && ((Number(st.pass.xp) || 0) > 0 || !!st.pass.isGold))
    );
  }

  async function pullCloudProfile() {
    const sb = getClient();
    if (!sb || !currentSession || !currentSession.user) return false;
    const user = currentSession.user;

    try {
      const res = await sb
        .from(BACKEND_CONFIG.PROFILE_TABLE)
        .select('uid, callsign, state_json')
        .eq('user_id', user.id)
        .maybeSingle();

      if (res.error) return false;

      if (res.data && res.data.state_json) {
        const remote = Object.assign({}, res.data.state_json);
        remote.authProvider = 'google';
        remote.email = user.email || remote.email || null;
        remote.onboarded = true;
        if (res.data.uid) remote.uid = res.data.uid;
        if (window.LW && typeof window.LW.importState === 'function') {
          window.LW.importState(remote);
        }
        lastPushedHash = JSON.stringify(window.LW.exportState ? window.LW.exportState() : remote);
        return true;
      }

      // बिल्कुल नया Google अकाउंट (Supabase में अभी प्रोफ़ाइल नहीं बनी):
      if (window.LW && window.LW.state) {
        const st = window.LW.state;
        const keepGuest = hasMeaningfulGuestProgress(st);
        if (!keepGuest && user.user_metadata && user.user_metadata.full_name && /^Guest\d+$/i.test(st.name || '')) {
          st.name = String(user.user_metadata.full_name).replace(/[\r\n\t<>]/g, '').trim().slice(0, 16) || st.name;
        }
        st.authProvider = 'google';
        st.email = user.email || null;
        st.onboarded = true;
        if (typeof window.LW.save === 'function') window.LW.save(true);
        await pushCloudStateNow(window.LW.exportState ? window.LW.exportState() : st);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  async function pushCloudStateNow(stateObj) {
    const sb = getClient();
    if (!sb || !stateObj || !currentSession || !currentSession.user) return false;

    const user = currentSession.user;
    const payloadStr = JSON.stringify(stateObj);
    if (payloadStr === lastPushedHash) return true;

    const nowIso = new Date().toISOString();
    let myUid = normUid(stateObj.uid || getMyUID()) || randomUID6();
    const callsign = String(stateObj.name || 'PLAYER').trim().slice(0, 16) || 'PLAYER';
    const bio = String(stateObj.bio || 'Ready for Laser Arena AR!').trim().slice(0, 64);
    const weapon = String(stateObj.equippedWeapon || 'spark9').toLowerCase();
    const finish = (stateObj.equippedFinishes && stateObj.equippedFinishes[weapon]) || 'FACTORY';

    async function writeProfile(uidToUse) {
      const copyState = Object.assign({}, stateObj, { uid: uidToUse, authProvider: 'google', email: user.email || stateObj.email || null });
      return await sb.from(BACKEND_CONFIG.PROFILE_TABLE).upsert({
        user_id: user.id,
        uid: uidToUse,
        callsign: callsign,
        bio: bio,
        weapon: weapon,
        finish: finish,
        coins: Math.max(0, Math.floor(Number(copyState.coins) || 0)),
        wins: Math.max(0, Math.floor(Number(copyState.wins) || 0)),
        kills: Math.max(0, Math.floor(Number(copyState.kills) || 0)),
        solo_best_wave: Math.max(1, Math.floor(Number(copyState.soloBestWave) || 1)),
        state_json: copyState,
        online_at: nowIso,
        updated_at: nowIso
      }, { onConflict: 'user_id' });
    }

    try {
      let profRes = await writeProfile(myUid);
      if (profRes.error && profRes.error.code === '23505') {
        myUid = randomUID6();
        if (window.LW && window.LW.state) {
          window.LW.state.uid = myUid;
          if (typeof window.LW.save === 'function') window.LW.save(true);
        }
        profRes = await writeProfile(myUid);
      }

      if (!profRes.error) {
        lastPushedHash = JSON.stringify(window.LW && window.LW.exportState ? window.LW.exportState() : stateObj);
      }

      await sb.from(BACKEND_CONFIG.LEADERBOARD_TABLE).upsert({
        user_id: user.id,
        uid: myUid,
        name: callsign.toUpperCase().slice(0, 16),
        bio: bio,
        weapon: weapon,
        finish: finish,
        flag: '🇮🇳',
        solo_wave: Math.max(1, Math.floor(Number(stateObj.soloBestWave) || 1)),
        wins: Math.max(0, Math.floor(Number(stateObj.wins) || 0)),
        kills: Math.max(0, Math.floor(Number(stateObj.kills) || 0)),
        online_at: nowIso,
        updated_at: nowIso
      }, { onConflict: 'user_id' });

      return !profRes.error;
    } catch (e) {
      return false;
    }
  }

  function schedulePushState(stateObj) {
    if (!isConfigured() || !isSignedIn()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushCloudStateNow(stateObj);
    }, 1000);
  }

  async function fetchLeaderboard(mode) {
    const sb = getClient();
    if (!sb) return null;
    try {
      const col = mode === 'SOLO' ? 'solo_wave' : 'wins';
      const res = await sb
        .from(BACKEND_CONFIG.LEADERBOARD_TABLE)
        .select('uid, name, weapon, finish, flag, solo_wave, wins')
        .order(col, { ascending: false })
        .limit(50);

      if (res.error || !Array.isArray(res.data)) return null;
      return res.data.map(function (r) {
        return {
          uid: r.uid || '',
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

  async function pingPresence() {
    const sb = getClient();
    if (!sb || !isSignedIn() || document.hidden) return false;
    const userId = currentSession.user.id;
    const nowIso = new Date().toISOString();
    try {
      const r1 = await sb.from(BACKEND_CONFIG.LEADERBOARD_TABLE).update({ online_at: nowIso }).eq('user_id', userId);
      await sb.from(BACKEND_CONFIG.PROFILE_TABLE).update({ online_at: nowIso }).eq('user_id', userId);
      return !r1.error;
    } catch (e) {
      return false;
    }
  }

  async function lookupPlayerByUid(rawUid) {
    const uid = normUid(rawUid);
    if (!uid) return { found: false, reason: 'INVALID', uid: '' };
    const sb = getClient();
    if (!sb) return { found: false, reason: 'NOT_CONFIGURED', source: 'local', uid: uid };
    try {
      const res = await sb
        .from(BACKEND_CONFIG.LEADERBOARD_TABLE)
        .select('uid, name, bio, weapon, online_at')
        .eq('uid', uid)
        .maybeSingle();

      if (res.error) return { found: false, reason: 'NETWORK', uid: uid };
      if (!res.data) return { found: false, reason: 'NOT_FOUND', uid: uid };
      return {
        found: true,
        source: 'supabase',
        uid: normUid(res.data.uid || uid),
        name: String(res.data.name || 'PLAYER').trim().slice(0, 18),
        bio: String(res.data.bio || '').trim().slice(0, 64),
        weapon: String(res.data.weapon || 'spark9').toLowerCase(),
        online: isOnlineTimestamp(res.data.online_at)
      };
    } catch (e) {
      return { found: false, reason: 'NETWORK', uid: uid };
    }
  }

  async function searchPlayerByQuery(rawQuery) {
    const q = safeQueryText(rawQuery);
    const sb = getClient();
    if (!q || !sb) return [];
    try {
      const exact = normUid(q);
      const res = await sb
        .from(BACKEND_CONFIG.LEADERBOARD_TABLE)
        .select('uid, name, weapon, online_at')
        .or('uid.eq.' + exact + ',name.ilike.%' + q + '%')
        .limit(12);

      if (res.error || !Array.isArray(res.data)) return [];
      return res.data.map(function (r) {
        return {
          uid: normUid(r.uid),
          name: r.name || 'PLAYER',
          weapon: r.weapon || 'spark9',
          online: isOnlineTimestamp(r.online_at)
        };
      });
    } catch (e) {
      return [];
    }
  }

  async function syncFriendsPresence(friendUids) {
    const sb = getClient();
    if (!sb || !Array.isArray(friendUids) || !friendUids.length) return {};
    try {
      const cleanUids = friendUids.map(normUid).filter(Boolean);
      if (!cleanUids.length) return {};
      const res = await sb
        .from(BACKEND_CONFIG.LEADERBOARD_TABLE)
        .select('uid, name, weapon, online_at')
        .in('uid', cleanUids);

      const map = {};
      if (!res.error && Array.isArray(res.data)) {
        res.data.forEach(function (r) {
          const u = normUid(r.uid);
          if (!u) return;
          map[u] = {
            uid: u,
            name: r.name || 'PLAYER',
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
    const sb = getClient();
    const myUid = getMyUID();
    if (!sb || !isSignedIn() || !myUid) return [];
    try {
      const res = await sb
        .from(BACKEND_CONFIG.FRIENDS_TABLE)
        .select('friend_uid, status')
        .eq('owner_uid', myUid)
        .eq('status', 'accepted');
      if (res.error || !Array.isArray(res.data)) return [];
      return res.data;
    } catch (e) {
      return [];
    }
  }

  // क्लाउड के स्वीकृत मित्रों को लोकल state.friends के साथ पक्का सिंक करें
  async function syncFriendsFromCloud() {
    const sb = getClient();
    const myUid = getMyUID();
    if (!sb || !isSignedIn() || !myUid || !window.LW || !window.LW.state) return [];

    try {
      const rows = await fetchFriendsList();
      const cloudUids = [];
      const seen = {};
      rows.forEach(function (r) {
        const fu = normUid(r && r.friend_uid);
        if (fu && fu !== myUid && !seen[fu]) {
          seen[fu] = true;
          cloudUids.push(fu);
        }
      });

      const infoMap = cloudUids.length ? await syncFriendsPresence(cloudUids) : {};
      const curLocal = Array.isArray(window.LW.state.friends) ? window.LW.state.friends : [];
      const localMap = {};
      curLocal.forEach(function (f) {
        if (f && f.uid) localMap[normUid(f.uid)] = f;
      });

      const merged = cloudUids.map(function (fu) {
        const meta = infoMap[fu];
        const prev = localMap[fu];
        return {
          uid: fu,
          name: (meta && meta.name) || (prev && prev.name) || ('Player-' + fu.slice(-4)),
          status: (meta && meta.online) ? 'ONLINE' : 'OFFLINE',
          addedAt: (prev && prev.addedAt) || Date.now()
        };
      });

      window.LW.state.friends = merged;
      if (typeof window.LW.save === 'function') window.LW.save(true);
      if (typeof window.LW.emit === 'function') window.LW.emit('friends', merged);
      return merged;
    } catch (e) {
      return [];
    }
  }

  async function fetchIncomingFriendRequests() {
    const localList = readLocalPendingRequests();
    const sb = getClient();
    const myUid = getMyUID();
    if (!sb || !isSignedIn() || !myUid) return localList;

    try {
      const res = await sb
        .from(BACKEND_CONFIG.FRIEND_REQUESTS_TABLE)
        .select('id, from_uid, from_name, from_weapon, created_at')
        .eq('to_uid', myUid)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(25);

      if (res.error) return localList;
      const mergedMap = {};
      localList.forEach(function (it) { mergedMap[it.fromUid] = it; });

      if (Array.isArray(res.data)) {
        res.data.forEach(function (r) {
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
      window.dispatchEvent(new CustomEvent('lw:friend-requests-updated', { detail: { count: out.length } }));
      return out;
    } catch (e) {
      return localList;
    }
  }

  async function sendFriendRequest(targetUid, meta) {
    const sb = getClient();
    const myUid = getMyUID();
    const to = normUid(targetUid);
    if (!myUid || !to || to === myUid) return { ok: false, reason: 'INVALID' };
    if (!sb || !isSignedIn()) return { ok: false, reason: 'AUTH_REQUIRED' };

    const m = meta || {};
    try {
      const res = await sb
        .from(BACKEND_CONFIG.FRIEND_REQUESTS_TABLE)
        .upsert({
          from_uid: myUid,
          from_name: String(m.fromName || getMyName()).slice(0, 18),
          from_weapon: String(m.fromWeapon || getMyWeapon()).toLowerCase(),
          to_uid: to,
          status: 'pending',
          created_at: new Date().toISOString()
        }, { onConflict: 'from_uid,to_uid' });

      return { ok: !res.error, source: 'supabase', reason: res.error ? res.error.message : '' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function acceptFriendRequest(fromUid) {
    const sb = getClient();
    const myUid = getMyUID();
    const from = normUid(fromUid);
    removeLocalPendingRequest(from);
    if (!myUid || !from || from === myUid) return { ok: false, reason: 'INVALID' };
    if (!sb || !isSignedIn()) return { ok: true, source: 'local' };

    try {
      const res = await sb.rpc('accept_friend_request_rpc', { p_from_uid: from });
      await syncFriendsFromCloud();
      return { ok: !res.error && (!res.data || res.data.ok !== false), source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function rejectFriendRequest(fromUid) {
    const sb = getClient();
    const myUid = getMyUID();
    const from = normUid(fromUid);
    removeLocalPendingRequest(from);
    if (!from) return { ok: false, reason: 'INVALID' };
    if (!sb || !isSignedIn() || !myUid) return { ok: true, source: 'local' };

    try {
      const res = await sb
        .from(BACKEND_CONFIG.FRIEND_REQUESTS_TABLE)
        .update({ status: 'rejected' })
        .eq('from_uid', from)
        .eq('to_uid', myUid);
      return { ok: !res.error, source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function removeFriend(friendUid) {
    const sb = getClient();
    const myUid = getMyUID();
    const target = normUid(friendUid);
    if (!target) return { ok: false, reason: 'INVALID' };
    if (!sb || !isSignedIn() || !myUid) return { ok: true, source: 'local' };

    try {
      const res = await sb.rpc('remove_friend_rpc', { p_friend_uid: target });
      return { ok: !res.error, source: 'supabase' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  async function sendRoomInvite(payload) {
    const p = payload || {};
    const sb = getClient();
    const myUid = getMyUID();
    const toUid = normUid(p.toUid);
    const roomCode = normUid(p.roomCode);
    if (!sb || !isSignedIn() || !myUid || !toUid || !roomCode) {
      return { ok: false, reason: 'NOT_CONFIGURED' };
    }
    try {
      const res = await sb.from(BACKEND_CONFIG.INVITES_TABLE).insert({
        from_uid: myUid,
        from_name: getMyName(),
        to_uid: toUid,
        room_code: roomCode,
        mode: String(p.mode || 'PARTY'),
        status: 'pending'
      });
      return { ok: !res.error };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  function dispatchIncomingInvite(inv) {
    if (!inv || !inv.id || seenInviteIds[inv.id]) return;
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
  }

  async function pollRoomInvites() {
    const sb = getClient();
    const myUid = getMyUID();
    if (!sb || !isSignedIn() || !myUid || document.hidden) return [];
    try {
      const sinceIso = new Date(Date.now() - INVITE_TTL_MS).toISOString();
      const res = await sb
        .from(BACKEND_CONFIG.INVITES_TABLE)
        .select('id, from_uid, from_name, room_code, mode, created_at')
        .eq('to_uid', myUid)
        .eq('status', 'pending')
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false })
        .limit(5);

      if (res.error || !Array.isArray(res.data)) return [];
      res.data.forEach(dispatchIncomingInvite);
      return res.data;
    } catch (e) {
      return [];
    }
  }

  async function respondRoomInvite(inviteId, accepted) {
    const sb = getClient();
    if (!sb || !isSignedIn() || !inviteId) return false;
    try {
      const res = await sb
        .from(BACKEND_CONFIG.INVITES_TABLE)
        .update({ status: accepted ? 'accepted' : 'rejected' })
        .eq('id', inviteId);
      return !res.error;
    } catch (e) {
      return false;
    }
  }

  async function claimGiftCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) return { ok: false, reason: 'INVALID_CODE' };
    const sb = getClient();
    if (!sb || !isSignedIn()) return { ok: false, reason: 'AUTH_REQUIRED' };
    try {
      const res = await sb.rpc('claim_gift_code', { p_code: code });
      if (res.error) return { ok: false, reason: 'NETWORK', error: res.error.message };
      return res.data || { ok: false, reason: 'INVALID_CODE' };
    } catch (e) {
      return { ok: false, reason: 'NETWORK' };
    }
  }

  function setInviteHandler(fn) {
    inviteHandler = typeof fn === 'function' ? fn : null;
  }

  function setFriendRequestHandler(fn) {
    friendRequestHandler = typeof fn === 'function' ? fn : null;
  }

  function stopRealtimeLoops() {
    clearInterval(presenceTimer); presenceTimer = null;
    clearInterval(invitePollTimer); invitePollTimer = null;
    clearInterval(friendReqPollTimer); friendReqPollTimer = null;
    if (realtimeChannel && sbClient) {
      try { sbClient.removeChannel(realtimeChannel); } catch (e) {}
      realtimeChannel = null;
    }
  }

  function startRealtimeLoops() {
    stopRealtimeLoops();
    const sb = getClient();
    const myUid = getMyUID();
    if (!sb || !isSignedIn() || !myUid) return;

    presenceTimer = setInterval(pingPresence, 45000);
    invitePollTimer = setInterval(pollRoomInvites, 9000);
    friendReqPollTimer = setInterval(fetchIncomingFriendRequests, 15000);

    try {
      realtimeChannel = sb.channel('lw-user-' + myUid)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: BACKEND_CONFIG.FRIEND_REQUESTS_TABLE,
          filter: 'to_uid=eq.' + myUid
        }, function () {
          fetchIncomingFriendRequests();
        })
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: BACKEND_CONFIG.INVITES_TABLE,
          filter: 'to_uid=eq.' + myUid
        }, function (payload) {
          if (payload && payload.new && payload.new.status === 'pending') {
            dispatchIncomingInvite(payload.new);
          }
        })
        .subscribe();
    } catch (e) {}
  }

  async function handleNativeAuthUrl(rawUrl, opts) {
    const o = opts || {};
    if (!isNativeApp() || !rawUrl || typeof rawUrl !== 'string') return false;
    if (rawUrl.indexOf(NATIVE_REDIRECT_URI) !== 0) return false;
    if (handlingAuthUrl || lastHandledAuthUrl === rawUrl) return false;

    handlingAuthUrl = true;
    lastHandledAuthUrl = rawUrl;
    closeNativeBrowserSafe();

    const sb = getClient();
    if (!sb || !sb.auth) {
      handlingAuthUrl = false;
      clearOAuthPendingFlag();
      return false;
    }

    try {
      const parsed = new URL(rawUrl);
      const hashRaw = parsed.hash ? parsed.hash.replace(/^#/, '') : '';
      const hashParams = new URLSearchParams(hashRaw);

      if (parsed.searchParams.get('error') || hashParams.get('error')) {
        clearOAuthPendingFlag();
        handlingAuthUrl = false;
        return false;
      }

      const code = parsed.searchParams.get('code');
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      let sess = null;

      if (code) {
        const res = await sb.auth.exchangeCodeForSession(code);
        if (!res.error && res.data && res.data.session) {
          sess = res.data.session;
        }
      } else if (accessToken && refreshToken) {
        const res = await sb.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        });
        if (!res.error && res.data && res.data.session) {
          sess = res.data.session;
        }
      }

      if (sess && sess.user) {
        await hydrateSignedInSession(sess);
        handlingAuthUrl = false;
        if (!o.skipReload) {
          setTimeout(function () {
            try { window.location.reload(); } catch (e) {}
          }, 80);
        }
        return true;
      }
    } catch (e) {}

    clearOAuthPendingFlag();
    handlingAuthUrl = false;
    return false;
  }

  function registerNativeListeners() {
    if (!isNativeApp() || nativeListenersBound) return;
    nativeListenersBound = true;

    const App = getCapPlugin('App');
    if (App && typeof App.addListener === 'function') {
      try {
        App.addListener('appUrlOpen', function (event) {
          if (event && event.url) {
            handleNativeAuthUrl(event.url, { skipReload: false });
          }
        });
      } catch (e) {}
    }

    const Browser = getCapPlugin('Browser');
    if (Browser && typeof Browser.addListener === 'function') {
      try {
        Browser.addListener('browserFinished', function () {
          setTimeout(function () {
            if (!handlingAuthUrl && !isSignedIn()) {
              clearOAuthPendingFlag();
            }
          }, 1500);
        });
      } catch (e) {}
    }
  }

  async function signInWithGoogle() {
    const sb = getClient();
    const native = isNativeApp();
    try { localStorage.setItem(OAUTH_PENDING_KEY, '1'); } catch (e) {}

    if (native) {
      registerNativeListeners();
      const Browser = getCapPlugin('Browser');
      if (sb && sb.auth && Browser && typeof Browser.open === 'function') {
        try {
          const res = await sb.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: NATIVE_REDIRECT_URI,
              skipBrowserRedirect: true,
              queryParams: { prompt: 'select_account' }
            }
          });
          if (!res.error && res.data && res.data.url) {
            await Browser.open({ url: res.data.url });
            return { ok: true, nativePending: true };
          }
        } catch (e) {}
      }
      clearOAuthPendingFlag();
      return { ok: false, reason: 'NATIVE_OAUTH_FAILED' };
    }

    const redirectTo = window.location.origin + window.location.pathname;
    if (sb && sb.auth) {
      try {
        const res = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: redirectTo,
            queryParams: { prompt: 'select_account' }
          }
        });
        if (!res.error) return { ok: true };
      } catch (e) {}
    }

    try {
      const authUrl = getBase() + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(redirectTo);
      window.location.href = authUrl;
      return { ok: true };
    } catch (e) {
      clearOAuthPendingFlag();
      return { ok: false, reason: 'ERROR' };
    }
  }

  async function signOut(opts) {
    const o = opts || {};
    clearTimeout(pushTimer); pushTimer = null;
    stopRealtimeLoops();
    clearOAuthPendingFlag();
    lastPushedHash = '';
    currentSession = null;

    const sb = getClient();
    if (sb && sb.auth) {
      try { await sb.auth.signOut(); } catch (e) {}
    }

    if (window.LW && typeof window.LW.resetAccountToGuest === 'function') {
      window.LW.resetAccountToGuest({ reload: o.reload === true });
    } else if (window.LW && window.LW.state) {
      window.LW.state.authProvider = 'guest';
      window.LW.state.email = null;
      if (typeof window.LW.save === 'function') window.LW.save(true);
    }
    return { ok: true };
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

  async function hydrateSignedInSession(sess) {
    if (!sess || !sess.user) return false;
    currentSession = sess;
    clearOAuthPendingFlag();
    cleanAuthParamsFromUrl();

    await pullCloudProfile();
    await syncFriendsFromCloud();
    await pingPresence();
    await fetchIncomingFriendRequests();
    startRealtimeLoops();
    return true;
  }

  function init() {
    if (initPromise) return initPromise;

    initPromise = (async function () {
      if (window.LW && typeof window.LW.setBackendSync === 'function') {
        window.LW.setBackendSync({ pushState: schedulePushState });
      }
      if (!isConfigured()) return false;

      if (window.LW && window.LW.standings && typeof window.LW.standings.setDataProvider === 'function') {
        window.LW.standings.setDataProvider(fetchLeaderboard);
      }

      const sb = getClient();
      if (!sb) {
        clearOAuthPendingFlag();
        return false;
      }

      registerNativeListeners();

      try {
        let handledLaunch = false;
        if (isNativeApp()) {
          const App = getCapPlugin('App');
          if (App && typeof App.getLaunchUrl === 'function') {
            try {
              const launch = await App.getLaunchUrl();
              if (launch && launch.url) {
                handledLaunch = await handleNativeAuthUrl(launch.url, { skipReload: true });
              }
            } catch (e) {}
          }
        }

        if (!handledLaunch) {
          const res = await sb.auth.getSession();
          const sess = res && res.data ? res.data.session : null;
          if (sess && sess.user) {
            await hydrateSignedInSession(sess);
          } else {
            clearOAuthPendingFlag();
            cleanAuthParamsFromUrl();
          }
        }

        sb.auth.onAuthStateChange(function (event, sess) {
          if (event === 'SIGNED_OUT') {
            currentSession = null;
            stopRealtimeLoops();
          } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && sess && sess.user) {
            currentSession = sess;
          }
        });
      } catch (e) {
        clearOAuthPendingFlag();
      }
      return isSignedIn();
    })();

    return initPromise;
  }

  function whenReady() {
    return initPromise || init();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && pushTimer && window.LW && typeof window.LW.exportState === 'function') {
      clearTimeout(pushTimer);
      pushTimer = null;
      pushCloudStateNow(window.LW.exportState());
    } else if (!document.hidden && isConfigured() && isSignedIn()) {
      pingPresence();
      pollRoomInvites();
      fetchIncomingFriendRequests();
    }
  });

  window.LW = window.LW || {};
  window.LW.backend = {
    CONFIG: BACKEND_CONFIG,
    init: init,
    whenReady: whenReady,
    getClient: getClient,
    isConfigured: isConfigured,
    isNativeApp: isNativeApp,
    isSignedIn: isSignedIn,
    isOAuthReturning: isOAuthReturning,
    getSession: getSession,
    signInWithGoogle: signInWithGoogle,
    signOut: signOut,
    pullCloudProfile: pullCloudProfile,
    pushCloudStateNow: pushCloudStateNow,
    fetchLeaderboard: fetchLeaderboard,
    claimGiftCode: claimGiftCode,
    lookupPlayerByUid: lookupPlayerByUid,
    searchPlayerByQuery: searchPlayerByQuery,
    syncFriendsPresence: syncFriendsPresence,
    syncFriendsFromCloud: syncFriendsFromCloud,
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
    isPlayBillingAvailable: isPlayBillingAvailable,
    purchasePlayProduct: purchasePlayProduct
  };
})();