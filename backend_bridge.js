/* backend_bridge.js - Modular Supabase (Auth, Cloud Save, Leaderboard) & Google Play Console Billing Bridge */
(function () {
  // =========================================================================
  // FUTURE SETUP: Paste your Supabase Project URL & Anon Key here when ready.
  // Until then, the game safely runs 100% locally with zero network errors.
  // =========================================================================
  const BACKEND_CONFIG = {
    SUPABASE_URL: '',       // Example: 'https://your-project-id.supabase.co'
    SUPABASE_ANON_KEY: '',  // Example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
    PROFILE_TABLE: 'player_profiles',
    LEADERBOARD_TABLE: 'leaderboard_scores',
    PLAY_BILLING_SERVICE: 'https://play.google.com/billing'
  };

  /*
    RECOMMENDED SUPABASE SQL SCHEMA (Run once in Supabase SQL Editor later):
    -----------------------------------------------------------------------
    create table if not exists player_profiles (
      user_id uuid primary key references auth.users(id) on delete cascade,
      callsign text,
      state_json jsonb not null,
      updated_at timestamptz default now()
    );
    create table if not exists leaderboard_scores (
      user_id uuid primary key references auth.users(id) on delete cascade,
      name text not null,
      weapon text default 'viper',
      finish text default 'FACTORY',
      flag text default '🇮🇳',
      solo_wave int default 1,
      wins int default 0,
      updated_at timestamptz default now()
    );
    -- Enable RLS & allow authenticated users to read leaderboard + edit own rows.
  */

  const SESSION_KEY = 'lwar_cloud_session_v1';
  let pushTimer = null;
  let lastPushedHash = '';
  let initialized = false;

  function isConfigured() {
    return Boolean(
      BACKEND_CONFIG.SUPABASE_URL &&
      BACKEND_CONFIG.SUPABASE_ANON_KEY &&
      BACKEND_CONFIG.SUPABASE_URL.indexOf('http') === 0
    );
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
    if (sess && sess.access_token) {
      h['Authorization'] = 'Bearer ' + sess.access_token;
    } else {
      h['Authorization'] = 'Bearer ' + BACKEND_CONFIG.SUPABASE_ANON_KEY;
    }
    if (extra) Object.assign(h, extra);
    return h;
  }

  async function fetchCurrentUser() {
    if (!isConfigured()) return null;
    const sess = getSession();
    if (!sess || !sess.access_token) return null;
    try {
      const res = await fetch(BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/user', {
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
      const base = BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '');
      const url = base + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE +
        '?user_id=eq.' + encodeURIComponent(sess.user_id) + '&select=state_json,callsign';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return false;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0].state_json) {
        const remote = rows[0].state_json;
        remote.authProvider = 'google';
        remote.email = sess.email || remote.email || null;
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

    const base = BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '');
    try {
      const profileRes = await fetch(base + '/rest/v1/' + BACKEND_CONFIG.PROFILE_TABLE, {
        method: 'POST',
        headers: authHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({
          user_id: sess.user_id,
          callsign: stateObj.name || 'Player',
          state_json: stateObj,
          updated_at: new Date().toISOString()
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
          weapon: stateObj.equippedWeapon || 'viper',
          finish: (stateObj.equippedFinishes && stateObj.equippedFinishes[stateObj.equippedWeapon]) || 'FACTORY',
          solo_wave: Number(stateObj.soloBestWave || 1),
          wins: Number(stateObj.wins || 0),
          updated_at: new Date().toISOString()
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
      const base = BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '');
      const orderCol = mode === 'SOLO' ? 'solo_wave.desc' : 'wins.desc';
      const url = base + '/rest/v1/' + BACKEND_CONFIG.LEADERBOARD_TABLE +
        '?select=name,weapon,finish,flag,solo_wave,wins&order=' + orderCol + '&limit=50';
      const res = await fetch(url, { method: 'GET', headers: authHeaders() });
      if (!res.ok) return null;
      const rows = await res.json();
      if (!Array.isArray(rows)) return null;
      return rows.map(function (r) {
        return {
          name: r.name || 'PLAYER',
          weapon: r.weapon || 'viper',
          finish: r.finish || 'FACTORY',
          flag: r.flag || '🌍',
          score: mode === 'SOLO' ? Number(r.solo_wave || 1) : Number(r.wins || 0)
        };
      });
    } catch (e) {
      return null;
    }
  }

  function signInWithGoogle() {
    if (!isConfigured()) {
      return { ok: false, reason: 'NOT_CONFIGURED' };
    }
    try {
      const redirectTo = window.location.origin + window.location.pathname;
      const authUrl = BACKEND_CONFIG.SUPABASE_URL.replace(/\/$/, '') +
        '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(redirectTo);
      window.location.href = authUrl;
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: 'ERROR' };
    }
  }

  function signOut() {
    clearTimeout(pushTimer);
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
      window.LW.setBackendSync({
        pushState: schedulePushState
      });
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
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && pushTimer && window.LW && typeof window.LW.exportState === 'function') {
      clearTimeout(pushTimer);
      pushTimer = null;
      pushCloudStateNow(window.LW.exportState());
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
    isPlayBillingAvailable: isPlayBillingAvailable,
    purchasePlayProduct: purchasePlayProduct
  };
})();