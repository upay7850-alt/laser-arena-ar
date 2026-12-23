/* core_state.js - Laser Arena AR v3.7 (State v6, 8-Gun Migration, Vault Inventory, Profile Bio, UID & Friends) */
(function () {
  const STORAGE_KEY = 'lwar2_master_v2';
  const SPIN_COOLDOWN_MS = 6 * 60 * 60 * 1000;

  const WEAPON_MIGRATION = {
    viper: 'spark9',
    onyx: 'magno8',
    gepard: 'blitz5',
    rattler: 'kronos',
    hornet: 'voltex',
    squall: 'breaker',
    locust: 'swarm40',
    caracal: 'solaris',
    kodiak: null
  };

  const RANK_MILESTONES = [
    { id: 'RECRUIT', name: 'RECRUIT', wins: 0, reward: 0, color: '#f97316' },
    { id: 'SCOUT', name: 'SCOUT', wins: 5, reward: 100, color: '#06b6d4' },
    { id: 'VANGUARD', name: 'VANGUARD', wins: 15, reward: 200, color: '#c084fc' },
    { id: 'ACE', name: 'ACE', wins: 30, reward: 300, color: '#10b981' },
    { id: 'PHANTOM', name: 'PHANTOM', wins: 50, reward: 500, color: '#facc15' }
  ];

  function randDigits(n) {
    const min = Math.pow(10, n - 1);
    const max = Math.pow(10, n) - 1;
    return String(Math.floor(min + Math.random() * (max - min + 1)));
  }

  function generateUID() {
    return 'LA-' + randDigits(6);
  }

  function normalizeUID(raw) {
    return String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9-]/g, '').trim().slice(0, 12);
  }

  function migrateWeaponId(wId) {
    if (!wId) return null;
    const key = String(wId).toLowerCase();
    if (Object.prototype.hasOwnProperty.call(WEAPON_MIGRATION, key)) {
      return WEAPON_MIGRATION[key];
    }
    return key;
  }

  function safeParse(raw, fallback) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function createDefaultState() {
    let savedName = 'Guest' + randDigits(4);
    let savedLang = 'hi';
    let savedUID = null;
    try {
      savedName = localStorage.getItem('lw_username') || savedName;
      savedLang = localStorage.getItem('lwar2_lang') || savedLang;
      savedUID = localStorage.getItem('lwar2_uid') || null;
    } catch (e) {}

    let sound = true;
    let haptics = true;
    let hideFlashes = false;
    let flickReload = true;
    let notifications = false;
    let bugReports = true;

    let oldSettings = null;
    try {
      oldSettings = safeParse(localStorage.getItem('lw_pro_settings_v1'), null);
    } catch (e) {}

    if (oldSettings) {
      if (oldSettings.username) savedName = String(oldSettings.username).slice(0, 16);
      if (oldSettings.langCode) savedLang = oldSettings.langCode;
      if (typeof oldSettings.sound === 'boolean') sound = oldSettings.sound;
      if (typeof oldSettings.haptics === 'boolean') haptics = oldSettings.haptics;
      if (typeof oldSettings.hideFlashes === 'boolean') hideFlashes = oldSettings.hideFlashes;
      if (typeof oldSettings.flickReload === 'boolean') flickReload = oldSettings.flickReload;
      if (typeof oldSettings.notifications === 'boolean') notifications = oldSettings.notifications;
      if (typeof oldSettings.bugReports === 'boolean') bugReports = oldSettings.bugReports;
    }

    let savedHud = null;
    try {
      savedHud = safeParse(localStorage.getItem('lw_hud_layout_v1'), null);
    } catch (e) {}

    return {
      version: 6,
      id: 'WAR' + randDigits(4),
      uid: savedUID ? normalizeUID(savedUID) : generateUID(),
      name: savedName,
      bio: 'Ready for Laser Arena AR!',
      authProvider: 'guest',
      email: null,
      lang: savedLang,
      onboarded: false,
      ageGroup: null,
      shareGameData: true,

      friends: [],
      friendRequests: [],

      sound: sound,
      haptics: haptics,
      hideFlashes: hideFlashes,
      flickReload: flickReload,
      notifications: notifications,
      bugReports: bugReports,

      arenaCam: {
        dist: 2.25,
        height: 1.62,
        shoulder: 0.58,
        pitchBias: 0.04
      },

      hudLayout: savedHud || null,

      coins: 100,
      wins: 0,
      soloBestWave: 1,
      kills: 0,
      matchesPlayed: 0,
      claimedRankRewards: ['RECRUIT'],
      claimedGifts: [],

      unlockedWeapons: ['spark9'],
      equippedPrimary: null,
      equippedSecondary: 'spark9',
      equippedWeapon: 'spark9',

      unlockedFieldKit: [],
      equippedFieldKit: null,
      pickupRateLevel: 1,

      unlockedParts: {
        spark9: ['irons', 'std_muzzle', 'std_barrel', 'no_tac', 'std_mag', 'std_grip', 'std_action']
      },
      attachments: {
        spark9: {
          OPTIC: 'irons',
          MUZZLE: 'std_muzzle',
          BARREL: 'std_barrel',
          TACTICAL: 'no_tac',
          MAGAZINE: 'std_mag',
          GRIP: 'std_grip',
          ACTION: 'std_action'
        }
      },

      unlockedFinishes: ['FACTORY'],
      equippedFinishes: { spark9: 'FACTORY' },
      unlockedTracers: ['NONE'],
      equippedTracers: { spark9: 'NONE' },
      unlockedCharms: [],
      equippedCharms: {},

      unlockedCards: ['STANDARD', 'SKYLINE'],
      equippedCard: 'STANDARD',
      unlockedEffects: ['NONE'],
      equippedEffect: 'NONE',

      // Vault Wardrobe & Emotes (Lobby + Profile + Clash 3D)
      unlockedVault: [
        'DRESS_CLASSIC',
        'SHIRT_DEFAULT',
        'PANT_DEFAULT',
        'MASK_NONE',
        'HAIR_DEFAULT',
        'EMOTE_1',
        'EMOTE_2',
        'EMOTE_3'
      ],
      equippedVault: {
        dress: null,
        shirt: 'SHIRT_DEFAULT',
        pant: 'PANT_DEFAULT',
        mask: 'MASK_NONE',
        hair: 'HAIR_DEFAULT',
        emotes: ['EMOTE_1', 'EMOTE_2', 'EMOTE_3', null]
      },

      pass: {
        xp: 0,
        isGold: false,
        doubleXpGames: 0,
        claimedFree: [],
        claimedGold: []
      },

      lastFreeSpinAt: 0
    };
  }

  function migrateWeaponMapKeys(mapObj) {
    if (!mapObj || typeof mapObj !== 'object') return {};
    const out = {};
    Object.keys(mapObj).forEach(function (k) {
      const nk = migrateWeaponId(k);
      if (nk) out[nk] = mapObj[k];
    });
    return out;
  }

  function sanitizeAndMerge(baseDef, raw) {
    if (!raw || typeof raw !== 'object') return baseDef;
    const oldVer = Number(raw.version) || 0;
    const merged = Object.assign({}, baseDef, raw);
    merged.pass = Object.assign({}, baseDef.pass, raw.pass || {});
    merged.arenaCam = Object.assign({}, baseDef.arenaCam, raw.arenaCam || {});
    merged.equippedVault = Object.assign({}, baseDef.equippedVault, raw.equippedVault || {});

    if (oldVer < 5 && raw.arenaCam) {
      const oc = raw.arenaCam;
      if (Math.abs((Number(oc.dist) || 0) - 2.65) < 0.02 &&
          Math.abs((Number(oc.height) || 0) - 1.72) < 0.02 &&
          Math.abs((Number(oc.shoulder) || 0) - 0.68) < 0.02) {
        merged.arenaCam = Object.assign({}, baseDef.arenaCam);
      }
    }

    // v6: Migrate old 9-gun IDs to 8 new copyright-free IDs & refund kodiak once
    let kodiakRefund = 0;
    const rawWeapons = Array.isArray(raw.unlockedWeapons) ? raw.unlockedWeapons : baseDef.unlockedWeapons;
    const migratedWeapons = [];
    rawWeapons.forEach(function (w) {
      const key = String(w || '').toLowerCase();
      if (key === 'kodiak' && oldVer < 6) kodiakRefund = 150;
      const nw = migrateWeaponId(key);
      if (nw && migratedWeapons.indexOf(nw) === -1) migratedWeapons.push(nw);
    });
    if (migratedWeapons.indexOf('spark9') === -1 && migratedWeapons.length === 0) {
      migratedWeapons.push('spark9');
    }
    merged.unlockedWeapons = migratedWeapons;

    merged.equippedPrimary = migrateWeaponId(raw.equippedPrimary);
    merged.equippedSecondary = migrateWeaponId(raw.equippedSecondary) || 'spark9';
    merged.equippedWeapon = migrateWeaponId(raw.equippedWeapon) || merged.unlockedWeapons[0] || 'spark9';
    if (merged.unlockedWeapons.indexOf(merged.equippedWeapon) === -1) {
      merged.equippedWeapon = merged.unlockedWeapons[0] || 'spark9';
    }

    merged.unlockedParts = Object.assign({}, baseDef.unlockedParts, migrateWeaponMapKeys(raw.unlockedParts));
    merged.attachments = Object.assign({}, baseDef.attachments, migrateWeaponMapKeys(raw.attachments));
    merged.equippedFinishes = Object.assign({}, baseDef.equippedFinishes, migrateWeaponMapKeys(raw.equippedFinishes));
    merged.equippedTracers = Object.assign({}, baseDef.equippedTracers, migrateWeaponMapKeys(raw.equippedTracers));
    merged.equippedCharms = Object.assign({}, baseDef.equippedCharms, migrateWeaponMapKeys(raw.equippedCharms));

    if (merged.hudLayout && typeof merged.hudLayout === 'object' && merged.hudLayout.chat) {
      delete merged.hudLayout.chat;
    }

    merged.uid = normalizeUID(raw.uid || baseDef.uid) || generateUID();
    merged.bio = String(raw.bio || baseDef.bio).replace(/[\r\n<>]/g, '').trim().slice(0, 64) || baseDef.bio;
    merged.version = 6;

    if (!Array.isArray(merged.friends)) merged.friends = [];
    merged.friends = merged.friends.filter(function (f) {
      return f && typeof f === 'object' && normalizeUID(f.uid).length >= 4;
    }).map(function (f) {
      return {
        uid: normalizeUID(f.uid),
        name: String(f.name || ('Player-' + normalizeUID(f.uid).slice(-4))).slice(0, 16),
        status: String(f.status || 'PENDING_CLOUD'),
        addedAt: Number(f.addedAt) || Date.now()
      };
    });

    if (!Array.isArray(merged.friendRequests)) merged.friendRequests = [];
    if (!Array.isArray(merged.claimedGifts)) merged.claimedGifts = [];
    if (!Array.isArray(merged.unlockedCards) || merged.unlockedCards.length === 0) merged.unlockedCards = ['STANDARD', 'SKYLINE'];
    if (!Array.isArray(merged.unlockedEffects) || merged.unlockedEffects.length === 0) merged.unlockedEffects = ['NONE'];
    if (!Array.isArray(merged.unlockedFinishes) || merged.unlockedFinishes.length === 0) merged.unlockedFinishes = ['FACTORY'];
    if (!Array.isArray(merged.unlockedTracers) || merged.unlockedTracers.length === 0) merged.unlockedTracers = ['NONE'];
    if (!Array.isArray(merged.unlockedFieldKit)) merged.unlockedFieldKit = [];
    if (!Array.isArray(merged.claimedRankRewards)) merged.claimedRankRewards = ['RECRUIT'];

    if (!Array.isArray(merged.unlockedVault)) merged.unlockedVault = baseDef.unlockedVault.slice();
    baseDef.unlockedVault.forEach(function (dv) {
      if (merged.unlockedVault.indexOf(dv) === -1) merged.unlockedVault.push(dv);
    });

    if (!Array.isArray(merged.equippedVault.emotes)) {
      merged.equippedVault.emotes = baseDef.equippedVault.emotes.slice();
    }
    while (merged.equippedVault.emotes.length < 4) merged.equippedVault.emotes.push(null);
    merged.equippedVault.emotes = merged.equippedVault.emotes.slice(0, 4);

    merged.coins = Math.max(0, Math.floor(Number(merged.coins) || 0)) + kodiakRefund;
    merged.wins = Math.max(0, Math.floor(Number(merged.wins) || 0));
    merged.kills = Math.max(0, Math.floor(Number(merged.kills) || 0));
    merged.soloBestWave = Math.max(1, Math.floor(Number(merged.soloBestWave) || 1));

    merged.arenaCam.dist = Math.max(1.3, Math.min(4.8, Number(merged.arenaCam.dist) || 2.25));
    merged.arenaCam.height = Math.max(1.25, Math.min(2.35, Number(merged.arenaCam.height) || 1.62));
    merged.arenaCam.shoulder = Math.max(0.25, Math.min(1.05, Number(merged.arenaCam.shoulder) || 0.58));
    merged.arenaCam.pitchBias = Math.max(-0.35, Math.min(0.35, Number(merged.arenaCam.pitchBias) || 0.04));

    return merged;
  }

  let needsPersist = false;
  function loadState() {
    const def = createDefaultState();
    let raw = null;
    try {
      raw = safeParse(localStorage.getItem(STORAGE_KEY), null);
    } catch (e) {}
    if (!raw || !raw.uid || (Number(raw.version) || 0) < 6) needsPersist = true;
    return sanitizeAndMerge(def, raw);
  }

  const state = loadState();
  const listeners = {};
  let backendSyncAdapter = null;

  function on(eventName, callback) {
    if (!listeners[eventName]) listeners[eventName] = [];
    listeners[eventName].push(callback);
  }

  function emit(eventName, data) {
    const list = listeners[eventName] || [];
    for (let i = 0; i < list.length; i++) {
      try { list[i](data, state); } catch (e) {}
    }
  }

  function syncLegacyMirrors() {
    try {
      localStorage.setItem('lw_username', state.name);
      localStorage.setItem('lwar2_lang', state.lang);
      localStorage.setItem('lwar2_uid', state.uid);
      localStorage.setItem('lw_coins', String(state.coins));
      localStorage.setItem('lw_wins', String(state.wins));
      if (state.hudLayout) {
        localStorage.setItem('lw_hud_layout_v1', JSON.stringify(state.hudLayout));
      }

      const oldSettings = safeParse(localStorage.getItem('lw_pro_settings_v1'), {});
      oldSettings.username = state.name;
      oldSettings.langCode = state.lang;
      oldSettings.sound = state.sound;
      oldSettings.haptics = state.haptics;
      oldSettings.hideFlashes = state.hideFlashes;
      oldSettings.flickReload = state.flickReload;
      oldSettings.notifications = state.notifications;
      oldSettings.bugReports = state.bugReports;
      localStorage.setItem('lw_pro_settings_v1', JSON.stringify(oldSettings));
    } catch (e) {}
  }

  function save(skipBackendPush) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      syncLegacyMirrors();
      updateGlobalHUD();
      emit('change', state);
      if (!skipBackendPush && backendSyncAdapter && typeof backendSyncAdapter.pushState === 'function') {
        backendSyncAdapter.pushState(exportState());
      }
    } catch (e) {}
  }

  function getUID() {
    return state.uid;
  }

  function setUsername(newName) {
    const clean = String(newName == null ? '' : newName).replace(/[\r\n\t<>]/g, '').trim().slice(0, 16);
    if (clean.length < 2) return { ok: false, reason: 'MIN_2' };
    state.name = clean;
    save();
    emit('profile', { name: state.name, uid: state.uid, bio: state.bio });
    return { ok: true, name: state.name };
  }

  function setBio(newBio) {
    const clean = String(newBio == null ? '' : newBio).replace(/[\r\n\t<>]/g, '').trim().slice(0, 64);
    state.bio = clean || 'Ready for Laser Arena AR!';
    save();
    emit('profile', { name: state.name, uid: state.uid, bio: state.bio });
    return { ok: true, bio: state.bio };
  }

  function getVaultLoadout() {
    const v = state.equippedVault || {};
    return {
      dress: v.dress || null,
      shirt: v.shirt || 'SHIRT_DEFAULT',
      pant: v.pant || 'PANT_DEFAULT',
      mask: v.mask || 'MASK_NONE',
      hair: v.hair || 'HAIR_DEFAULT',
      emotes: Array.isArray(v.emotes) ? v.emotes.slice(0, 4) : ['EMOTE_1', 'EMOTE_2', 'EMOTE_3', null]
    };
  }

  function unlockVaultItem(itemId) {
    if (!itemId) return false;
    if (!Array.isArray(state.unlockedVault)) state.unlockedVault = [];
    if (state.unlockedVault.indexOf(itemId) === -1) {
      state.unlockedVault.push(itemId);
      save();
      return true;
    }
    return false;
  }

  function equipVaultItem(category, itemId, slotIdx) {
    if (!state.equippedVault) state.equippedVault = createDefaultState().equippedVault;
    const cat = String(category || '').toUpperCase();
    if (cat === 'DRESS') {
      state.equippedVault.dress = itemId || null;
    } else if (cat === 'SHIRT') {
      state.equippedVault.dress = null;
      state.equippedVault.shirt = itemId || 'SHIRT_DEFAULT';
    } else if (cat === 'PANT') {
      state.equippedVault.dress = null;
      state.equippedVault.pant = itemId || 'PANT_DEFAULT';
    } else if (cat === 'MASK') {
      state.equippedVault.mask = itemId || 'MASK_NONE';
    } else if (cat === 'HAIR') {
      state.equippedVault.hair = itemId || 'HAIR_DEFAULT';
    } else if (cat === 'EMOTE') {
      const idx = Math.max(0, Math.min(3, Number(slotIdx) || 0));
      if (!Array.isArray(state.equippedVault.emotes)) state.equippedVault.emotes = ['EMOTE_1', 'EMOTE_2', 'EMOTE_3', null];
      state.equippedVault.emotes[idx] = itemId || null;
    }
    save();
    emit('vault', getVaultLoadout());
    return getVaultLoadout();
  }

  function addFriendLocal(uidInput, nameInput) {
    const uid = normalizeUID(uidInput);
    if (uid.length < 4) return { ok: false, reason: 'INVALID_UID' };
    if (uid === state.uid || uid === normalizeUID(state.id)) {
      return { ok: false, reason: 'SELF' };
    }
    if (!Array.isArray(state.friends)) state.friends = [];
    const exists = state.friends.some(function (f) { return f && normalizeUID(f.uid) === uid; });
    if (exists) return { ok: false, reason: 'EXISTS' };

    const cleanName = String(nameInput || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 16) || ('Player-' + uid.slice(-4));
    const entry = {
      uid: uid,
      name: cleanName,
      status: 'OFFLINE',
      addedAt: Date.now()
    };
    state.friends.push(entry);
    save();
    emit('friends', state.friends);
    return { ok: true, friend: entry };
  }

  function removeFriendLocal(uidInput) {
    const uid = normalizeUID(uidInput);
    if (!Array.isArray(state.friends)) state.friends = [];
    const before = state.friends.length;
    state.friends = state.friends.filter(function (f) { return !f || normalizeUID(f.uid) !== uid; });
    if (state.friends.length !== before) {
      save();
      emit('friends', state.friends);
      return true;
    }
    return false;
  }

  function updateGlobalHUD() {
    const coinsEl = document.getElementById('hud-coins');
    if (coinsEl) coinsEl.textContent = String(state.coins);

    const rInfo = getRankInfo();
    const hexEl = document.getElementById('hud-rank-hex');
    if (hexEl) {
      hexEl.style.borderColor = rInfo.current.color;
      hexEl.setAttribute('data-rank', rInfo.current.id);
      const chevrons = hexEl.querySelectorAll('.lw-hex-chev');
      for (let i = 0; i < chevrons.length; i++) {
        chevrons[i].style.stroke = rInfo.current.color;
      }
    }
  }

  function getCoins() { return state.coins; }

  function setCoins(amount) {
    const n = Number(amount);
    state.coins = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
    save();
    emit('coins', state.coins);
    return state.coins;
  }

  function addCoins(delta) {
    const d = Number(delta);
    return setCoins(state.coins + (Number.isFinite(d) ? d : 0));
  }

  function spendCoins(cost) {
    const raw = Number(cost);
    if (!Number.isFinite(raw) || raw < 0) return false;
    const c = Math.floor(raw);
    if (state.coins < c) return false;
    state.coins -= c;
    save();
    emit('coins', state.coins);
    return true;
  }

  function getRankInfo() {
    let current = RANK_MILESTONES[0];
    let next = RANK_MILESTONES[1];
    for (let i = 0; i < RANK_MILESTONES.length; i++) {
      if (state.wins >= RANK_MILESTONES[i].wins) {
        current = RANK_MILESTONES[i];
        next = RANK_MILESTONES[i + 1] || null;
      }
    }
    return { current: current, next: next, ladder: RANK_MILESTONES };
  }

  function checkAndGrantRankMilestones() {
    const unlockedNow = [];
    for (let i = 0; i < RANK_MILESTONES.length; i++) {
      const r = RANK_MILESTONES[i];
      if (state.wins >= r.wins && state.claimedRankRewards.indexOf(r.id) === -1) {
        state.claimedRankRewards.push(r.id);
        if (r.reward > 0) state.coins += r.reward;
        unlockedNow.push(r);
      }
    }
    if (unlockedNow.length > 0) save();
    return unlockedNow;
  }

  function recordMatchResult(opts) {
    const o = opts || {};
    state.matchesPlayed += 1;
    if (o.kills) state.kills += Math.max(0, Math.floor(Number(o.kills) || 0));
    if (o.wave && o.wave > state.soloBestWave) state.soloBestWave = Math.floor(o.wave);
    if (o.won) state.wins += 1;

    const baseXP = (o.won ? 500 : 250) + ((Number(o.kills) || 0) * 50) + ((Number(o.waveCleared) || 0) * 150);
    const xpAdded = addPassXP(baseXP, true);
    const newRanks = checkAndGrantRankMilestones();
    save();
    return { xpAdded: xpAdded, newRanks: newRanks };
  }

  function getPassTier() {
    return Math.min(25, Math.floor(state.pass.xp / 1000) + 1);
  }

  function addPassXP(baseXP, consumeDouble) {
    let mult = 1;
    if (consumeDouble && state.pass.doubleXpGames > 0) {
      mult = 2;
      state.pass.doubleXpGames = Math.max(0, state.pass.doubleXpGames - 1);
    }
    const total = Math.max(0, Math.floor((Number(baseXP) || 0) * mult));
    state.pass.xp = Math.min(24999, state.pass.xp + total);
    save();
    return total;
  }

  function ensureWeaponMaps(wId) {
    const id = migrateWeaponId(wId) || 'spark9';
    if (!state.unlockedParts[id]) {
      state.unlockedParts[id] = ['irons', 'std_muzzle', 'std_barrel', 'no_tac', 'std_mag', 'std_grip', 'std_action'];
    }
    if (!state.attachments[id]) {
      state.attachments[id] = {
        OPTIC: 'irons',
        MUZZLE: 'std_muzzle',
        BARREL: 'std_barrel',
        TACTICAL: 'no_tac',
        MAGAZINE: 'std_mag',
        GRIP: 'std_grip',
        ACTION: 'std_action'
      };
    }
    if (!state.equippedFinishes[id]) state.equippedFinishes[id] = 'FACTORY';
    if (!state.equippedTracers[id]) state.equippedTracers[id] = 'NONE';
  }

  function getGunFinish(wId) {
    const id = migrateWeaponId(wId) || wId;
    return state.equippedFinishes[id] || 'FACTORY';
  }

  function getGunTracer(wId) {
    const id = migrateWeaponId(wId) || wId;
    return state.equippedTracers[id] || 'NONE';
  }

  function getGunCharm(wId) {
    const id = migrateWeaponId(wId) || wId;
    return state.equippedCharms[id] || null;
  }

  function getRemainingSpinMs() {
    const elapsed = Date.now() - (state.lastFreeSpinAt || 0);
    return Math.max(0, SPIN_COOLDOWN_MS - elapsed);
  }

  function canFreeSpin() { return getRemainingSpinMs() === 0; }

  function markFreeSpinUsed() {
    state.lastFreeSpinAt = Date.now();
    save();
  }

  function pushUnique(arr, val) {
    if (arr.indexOf(val) === -1) {
      arr.push(val);
      return true;
    }
    return false;
  }

  function grantReward(item) {
    if (!item || !item.type) return { ok: false };
    let duplicate = false;
    let bonusCoins = 0;

    if (item.type === 'COINS') {
      state.coins += Math.max(0, Math.floor(Number(item.val) || 0));
    } else if (item.type === 'PASS_XP') {
      addPassXP(Number(item.val) || 0, false);
    } else if (item.type === 'XP2X') {
      state.pass.doubleXpGames += Math.max(1, Math.floor(Number(item.val) || 1));
    } else if (item.type === 'GOLD_PASS') {
      if (state.pass.isGold) {
        duplicate = true;
        bonusCoins = 200;
        state.coins += bonusCoins;
      } else {
        state.pass.isGold = true;
      }
    } else if (item.type === 'WEAPON') {
      const wId = migrateWeaponId(item.val) || item.val;
      if (!wId) return { ok: false };
      if (!pushUnique(state.unlockedWeapons, wId)) {
        duplicate = true;
        bonusCoins = 40;
        state.coins += bonusCoins;
      } else {
        ensureWeaponMaps(wId);
      }
    } else if (item.type === 'GADGET') {
      if (!pushUnique(state.unlockedFieldKit, item.val)) {
        duplicate = true;
        bonusCoins = 25;
        state.coins += bonusCoins;
      } else if (!state.equippedFieldKit) {
        state.equippedFieldKit = item.val;
      }
    } else if (item.type === 'SKIN' || item.type === 'FINISH') {
      if (!pushUnique(state.unlockedFinishes, item.val)) {
        duplicate = true;
        bonusCoins = 30;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'TRACER') {
      if (!pushUnique(state.unlockedTracers, item.val)) {
        duplicate = true;
        bonusCoins = 25;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'CHARM') {
      if (!pushUnique(state.unlockedCharms, item.val)) {
        duplicate = true;
        bonusCoins = 20;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'CARD') {
      if (!pushUnique(state.unlockedCards, item.val)) {
        duplicate = true;
        bonusCoins = 30;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'EFFECT') {
      if (!pushUnique(state.unlockedEffects, item.val)) {
        duplicate = true;
        bonusCoins = 30;
        state.coins += bonusCoins;
      }
    } else if (
      item.type === 'DRESS' || item.type === 'SHIRT' || item.type === 'PANT' ||
      item.type === 'MASK' || item.type === 'HAIR' || item.type === 'EMOTE' || item.type === 'VAULT'
    ) {
      if (!Array.isArray(state.unlockedVault)) state.unlockedVault = [];
      if (!pushUnique(state.unlockedVault, item.val)) {
        duplicate = true;
        bonusCoins = 35;
        state.coins += bonusCoins;
      }
    }

    save();
    emit('reward', { item: item, duplicate: duplicate, bonusCoins: bonusCoins });
    return { ok: true, duplicate: duplicate, bonusCoins: bonusCoins };
  }

  function exportState() {
    return JSON.parse(JSON.stringify(state));
  }

  function importState(remoteObj) {
    if (!remoteObj || typeof remoteObj !== 'object') return;
    const clean = sanitizeAndMerge(createDefaultState(), Object.assign({}, state, remoteObj));
    Object.keys(clean).forEach(function (k) {
      state[k] = clean[k];
    });
    save(true);
  }

  function setBackendSync(adapter) {
    backendSyncAdapter = adapter;
  }

  function resetAllData() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('lw_pro_settings_v1');
      localStorage.removeItem('lwar2_state');
      localStorage.removeItem('lw_coins');
      localStorage.removeItem('lw_wins');
      localStorage.removeItem('lw_hud_layout_v1');
      localStorage.removeItem('lwar2_uid');
      localStorage.removeItem('lwar_cloud_session_v1');
    } catch (e) {}
    location.reload();
  }

  window.LW = window.LW || {};
  window.LW.state = state;
  window.LW.RANK_MILESTONES = RANK_MILESTONES;
  window.LW.SPIN_COOLDOWN_MS = SPIN_COOLDOWN_MS;
  window.LW.migrateWeaponId = migrateWeaponId;
  window.LW.save = save;
  window.LW.on = on;
  window.LW.emit = emit;
  window.LW.updateHUD = updateGlobalHUD;
  window.LW.getUID = getUID;
  window.LW.setUsername = setUsername;
  window.LW.setBio = setBio;
  window.LW.getVaultLoadout = getVaultLoadout;
  window.LW.unlockVaultItem = unlockVaultItem;
  window.LW.equipVaultItem = equipVaultItem;
  window.LW.addFriendLocal = addFriendLocal;
  window.LW.removeFriendLocal = removeFriendLocal;
  window.LW.getCoins = getCoins;
  window.LW.setCoins = setCoins;
  window.LW.addCoins = addCoins;
  window.LW.spendCoins = spendCoins;
  window.LW.getRankInfo = getRankInfo;
  window.LW.recordMatchResult = recordMatchResult;
  window.LW.getPassTier = getPassTier;
  window.LW.addPassXP = addPassXP;
  window.LW.ensureWeaponMaps = ensureWeaponMaps;
  window.LW.getGunFinish = getGunFinish;
  window.LW.getGunTracer = getGunTracer;
  window.LW.getGunCharm = getGunCharm;
  window.LW.getRemainingSpinMs = getRemainingSpinMs;
  window.LW.canFreeSpin = canFreeSpin;
  window.LW.markFreeSpinUsed = markFreeSpinUsed;
  window.LW.grantReward = grantReward;
  window.LW.exportState = exportState;
  window.LW.importState = importState;
  window.LW.setBackendSync = setBackendSync;
  window.LW.resetAllData = resetAllData;

  window.playerState = state;
  window.saveState = function () { save(false); };
  window.toggleSoundSetting = function (val) { state.sound = !!val; save(false); };
  window.toggleFlickSetting = function (val) { state.flickReload = !!val; save(false); };

  if (needsPersist) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }
  syncLegacyMirrors();
})();