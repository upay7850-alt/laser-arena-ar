/* core_state.js - Laser Arena AR v4.0.4 (Multi-Equip Field Kit up to 3 w/ Safe Legacy Migration, Cloud-Safe Account Import & State v10) */
(function () {
  const STORAGE_KEY = 'lwar2_master_v2';
  const SPIN_COOLDOWN_MS = 6 * 60 * 60 * 1000;
  const STATE_VERSION = 10;
  const MAX_EQUIPPED_FIELD_KITS = 3;

  // 7 Active Weapons (SOLARIS sidelined from active loadout & Light Pass T25)
  const PRIMARY_WEAPON_IDS = ['blitz5', 'kronos', 'voltex', 'breaker', 'swarm40'];
  const SECONDARY_WEAPON_IDS = ['spark9', 'magno8'];
  const ACTIVE_WEAPON_IDS = PRIMARY_WEAPON_IDS.concat(SECONDARY_WEAPON_IDS);
  const RETIRED_WEAPON_IDS = ['kodiak', 'solaris'];

  // Clean Finish Registry (5 crisp PBR finishes incl. FACTORY)
  const VALID_FINISH_IDS = [
    'FACTORY',
    'CARBON_WEAVE',
    'GUNMETAL_GOLD',
    'TACTICAL_SPLINTER',
    'OBSIDIAN_EMBER'
  ];

  // 8 Stylish Distinct Charms
  const VALID_CHARM_IDS = [
    'DOG_TAG',
    'HEX_NUT',
    'DICE',
    'SHELL',
    'STAR',
    'VOLT_BOLT',
    'DRONE_PROP',
    'CROWN'
  ];

  const EXCLUSIVE_PASS_TRACER_ID = 'PRISM_PULSE';
  const VALID_EMOTE_IDS = ['EMOTE_1', 'EMOTE_2', 'EMOTE_3', 'EMOTE_4'];

  const EMOTE_SLOT_MAP = {
    EMOTE_1: 0,
    EMOTE_2: 1,
    EMOTE_3: 2,
    EMOTE_4: 3
  };

  const WEAPON_MIGRATION = {
    viper: 'spark9',
    onyx: 'magno8',
    gepard: 'blitz5',
    rattler: 'kronos',
    hornet: 'voltex',
    squall: 'breaker',
    locust: 'swarm40',
    caracal: null,
    solaris: null,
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

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function migrateWeaponId(wId) {
    if (!wId) return null;
    const key = String(wId).toLowerCase().trim();
    if (Object.prototype.hasOwnProperty.call(WEAPON_MIGRATION, key)) {
      return WEAPON_MIGRATION[key];
    }
    if (ACTIVE_WEAPON_IDS.indexOf(key) !== -1) return key;
    return null;
  }

  function getWeaponClass(wId) {
    const id = migrateWeaponId(wId) || String(wId || '').toLowerCase();
    if (SECONDARY_WEAPON_IDS.indexOf(id) !== -1) return 'SECONDARY';
    if (PRIMARY_WEAPON_IDS.indexOf(id) !== -1) return 'PRIMARY';
    return null;
  }

  function safeParse(raw, fallback) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function normalizeFinishId(fId) {
    const key = String(fId || 'FACTORY').toUpperCase().trim();
    return VALID_FINISH_IDS.indexOf(key) !== -1 ? key : 'FACTORY';
  }

  function normalizeCharmId(cId) {
    if (!cId) return null;
    const key = String(cId).toUpperCase().trim();
    return VALID_CHARM_IDS.indexOf(key) !== -1 ? key : null;
  }

  function findIdIndexCI(list, targetId) {
    if (!Array.isArray(list) || !targetId) return -1;
    const key = String(targetId).trim().toLowerCase();
    for (let i = 0; i < list.length; i++) {
      if (String(list[i] == null ? '' : list[i]).trim().toLowerCase() === key) return i;
    }
    return -1;
  }

  function dedupeStringIds(rawList) {
    if (!Array.isArray(rawList)) return [];
    const out = [];
    const seen = {};
    for (let i = 0; i < rawList.length; i++) {
      const val = String(rawList[i] == null ? '' : rawList[i]).trim();
      if (!val) continue;
      const key = val.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      out.push(val);
    }
    return out;
  }

  function syncFieldKitMirrors(obj) {
    const unlocked = dedupeStringIds(obj.unlockedFieldKit);
    obj.unlockedFieldKit = unlocked;

    let rawEq = [];
    if (Array.isArray(obj.equippedFieldKits)) {
      rawEq = obj.equippedFieldKits.slice();
    } else if (obj.equippedFieldKit) {
      rawEq = [obj.equippedFieldKit];
    }

    const cleanEq = [];
    const seen = {};
    for (let i = 0; i < rawEq.length; i++) {
      const candidate = String(rawEq[i] == null ? '' : rawEq[i]).trim();
      if (!candidate) continue;
      const uIdx = findIdIndexCI(unlocked, candidate);
      if (uIdx === -1) continue;
      const exactId = unlocked[uIdx];
      const key = exactId.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      cleanEq.push(exactId);
      if (cleanEq.length >= MAX_EQUIPPED_FIELD_KITS) break;
    }

    obj.equippedFieldKits = cleanEq;
    obj.equippedFieldKit = cleanEq.length > 0 ? cleanEq[0] : null;
  }

  function createDefaultState(opts) {
    const o = opts || {};
    let savedName = 'Guest' + randDigits(4);
    let savedLang = 'hi';
    let savedUID = null;
    try {
      if (!o.fresh) {
        savedName = localStorage.getItem('lw_username') || savedName;
        savedUID = localStorage.getItem('lwar2_uid') || null;
      }
      savedLang = localStorage.getItem('lwar2_lang') || savedLang;
    } catch (e) {}

    let sound = true;
    let haptics = true;
    let hideFlashes = false;
    let flickReload = true;
    let notifications = false;
    let bugReports = true;

    let gyroEnabled = false;
    let gyroInvertX = false;
    let gyroInvertY = false;
    let gyroSens = 1.0;
    let touchSens = 1.0;
    let invertY = false;

    let oldSettings = null;
    try {
      oldSettings = safeParse(localStorage.getItem('lw_pro_settings_v1'), null);
    } catch (e) {}

    if (oldSettings) {
      if (!o.fresh && oldSettings.username) savedName = String(oldSettings.username).slice(0, 16);
      if (oldSettings.langCode) savedLang = oldSettings.langCode;
      if (typeof oldSettings.sound === 'boolean') sound = oldSettings.sound;
      if (typeof oldSettings.haptics === 'boolean') haptics = oldSettings.haptics;
      if (typeof oldSettings.hideFlashes === 'boolean') hideFlashes = oldSettings.hideFlashes;
      if (typeof oldSettings.flickReload === 'boolean') flickReload = oldSettings.flickReload;
      if (typeof oldSettings.notifications === 'boolean') notifications = oldSettings.notifications;
      if (typeof oldSettings.bugReports === 'boolean') bugReports = oldSettings.bugReports;
      if (typeof oldSettings.gyroEnabled === 'boolean') gyroEnabled = oldSettings.gyroEnabled;
      if (typeof oldSettings.gyroInvertX === 'boolean') gyroInvertX = oldSettings.gyroInvertX;
      if (typeof oldSettings.gyroInvertY === 'boolean') gyroInvertY = oldSettings.gyroInvertY;
      if (oldSettings.gyroSens != null) gyroSens = clampNum(oldSettings.gyroSens, 0.2, 3.0, 1.0);
      else if (oldSettings.gyroSensitivity != null) gyroSens = clampNum(oldSettings.gyroSensitivity, 0.2, 3.0, 1.0);
      if (oldSettings.touchSens != null) touchSens = clampNum(oldSettings.touchSens, 0.3, 2.5, 1.0);
      else if (oldSettings.touchSensitivity != null) touchSens = clampNum(oldSettings.touchSensitivity, 0.3, 2.5, 1.0);
      if (typeof oldSettings.invertY === 'boolean') invertY = oldSettings.invertY;
      else if (typeof oldSettings.aimInvertY === 'boolean') invertY = oldSettings.aimInvertY;
    }

    let savedHud = null;
    try {
      savedHud = safeParse(localStorage.getItem('lw_hud_layout_v1'), null);
    } catch (e) {}

    return {
      version: STATE_VERSION,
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

      gyroEnabled: gyroEnabled,
      gyroInvertX: gyroInvertX,
      gyroInvertY: gyroInvertY,
      gyroSens: gyroSens,
      touchSens: touchSens,
      invertY: invertY,
      gyroSensitivity: gyroSens,
      touchSensitivity: touchSens,
      aimInvertY: invertY,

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
      equippedFieldKits: [],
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

      unlockedVault: [
        'DRESS_CLASSIC',
        'SHIRT_DEFAULT',
        'PANT_DEFAULT',
        'MASK_NONE',
        'HAIR_DEFAULT',
        'EMOTE_1'
      ],
      equippedEmotes: ['EMOTE_1'],
      equippedVault: {
        dress: null,
        shirt: 'SHIRT_DEFAULT',
        pant: 'PANT_DEFAULT',
        mask: 'MASK_NONE',
        hair: 'HAIR_DEFAULT',
        EMOTE: 'EMOTE_1',
        emotes: ['EMOTE_1', null, null, null]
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

  function dedupeFriendsList(rawFriends, selfUid, selfId) {
    if (!Array.isArray(rawFriends)) return [];
    const seen = {};
    const out = [];
    const normSelfUid = normalizeUID(selfUid);
    const normSelfId = normalizeUID(selfId);

    for (let i = 0; i < rawFriends.length; i++) {
      const f = rawFriends[i];
      if (!f || typeof f !== 'object') continue;
      const uid = normalizeUID(f.uid);
      if (uid.length < 4) continue;
      if (uid === normSelfUid || (normSelfId && uid === normSelfId)) continue;
      if (seen[uid]) continue;

      const rawStatus = String(f.status || 'OFFLINE').toUpperCase();
      if (rawStatus === 'SEARCH' || rawStatus === 'TEMP' || rawStatus === 'PENDING_SEARCH' || rawStatus === 'PENDING_IN') {
        continue;
      }

      seen[uid] = true;
      out.push({
        uid: uid,
        name: String(f.name || ('Player-' + uid.slice(-4))).replace(/[\r\n\t<>]/g, '').trim().slice(0, 16) || ('Player-' + uid.slice(-4)),
        status: rawStatus === 'PENDING_CLOUD' ? 'OFFLINE' : rawStatus,
        addedAt: Number(f.addedAt) || Date.now()
      });
    }
    return out;
  }

  function dedupeRequestsList(rawReqs, selfUid, selfId, friendsList) {
    if (!Array.isArray(rawReqs)) return [];
    const friendSet = {};
    for (let i = 0; i < friendsList.length; i++) {
      friendSet[normalizeUID(friendsList[i].uid)] = true;
    }
    const seen = {};
    const out = [];
    const normSelfUid = normalizeUID(selfUid);
    const normSelfId = normalizeUID(selfId);

    for (let i = 0; i < rawReqs.length; i++) {
      const r = rawReqs[i];
      if (!r || typeof r !== 'object') continue;
      const uid = normalizeUID(r.uid || r.fromUid || r.from_uid);
      if (uid.length < 4) continue;
      if (uid === normSelfUid || (normSelfId && uid === normSelfId)) continue;
      if (friendSet[uid]) continue;
      const dir = String(r.direction || r.dir || 'IN').toUpperCase() === 'OUT' ? 'OUT' : 'IN';
      const key = uid + ':' + dir;
      if (seen[key]) continue;
      seen[key] = true;

      out.push({
        uid: uid,
        name: String(r.name || r.fromName || ('Player-' + uid.slice(-4))).replace(/[\r\n\t<>]/g, '').trim().slice(0, 16) || ('Player-' + uid.slice(-4)),
        bio: String(r.bio || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 64),
        direction: dir,
        createdAt: Number(r.createdAt) || Date.now()
      });
    }
    return out;
  }

  function sanitizeActiveEmoteIds(rawList) {
    if (!Array.isArray(rawList)) return null;
    const out = [];
    const seen = {};
    for (let i = 0; i < rawList.length; i++) {
      if (!rawList[i]) continue;
      const id = String(rawList[i]).toUpperCase().trim();
      if (!id || seen[id] || VALID_EMOTE_IDS.indexOf(id) === -1) continue;
      seen[id] = true;
      out.push(id);
      if (out.length >= 4) break;
    }
    return out;
  }

  function toSlotsFromActive(activeIds) {
    const slots = [null, null, null, null];
    for (let i = 0; i < activeIds.length && i < 4; i++) {
      const id = activeIds[i];
      const pref = Object.prototype.hasOwnProperty.call(EMOTE_SLOT_MAP, id) ? EMOTE_SLOT_MAP[id] : -1;
      if (pref >= 0 && !slots[pref]) slots[pref] = id;
      else {
        const emptyIdx = slots.indexOf(null);
        if (emptyIdx !== -1) slots[emptyIdx] = id;
      }
    }
    return slots;
  }

  function syncEmoteMirrors(obj, activeIds) {
    const clean = sanitizeActiveEmoteIds(activeIds) || [];
    obj.equippedEmotes = clean.slice(0, 3);
    if (!obj.equippedVault || typeof obj.equippedVault !== 'object') obj.equippedVault = {};
    obj.equippedVault.emotes = toSlotsFromActive(clean);
    obj.equippedVault.EMOTE = clean[0] || '';
  }

  function syncControlAliases(obj) {
    const gs = obj.gyroSens != null ? obj.gyroSens : (obj.gyroSensitivity != null ? obj.gyroSensitivity : 1.0);
    const ts = obj.touchSens != null ? obj.touchSens : (obj.touchSensitivity != null ? obj.touchSensitivity : 1.0);
    const iy = typeof obj.invertY === 'boolean' ? obj.invertY : (typeof obj.aimInvertY === 'boolean' ? obj.aimInvertY : false);

    obj.gyroSens = clampNum(gs, 0.2, 3.0, 1.0);
    obj.touchSens = clampNum(ts, 0.3, 2.5, 1.0);
    obj.invertY = Boolean(iy);
    obj.gyroSensitivity = obj.gyroSens;
    obj.touchSensitivity = obj.touchSens;
    obj.aimInvertY = obj.invertY;
    obj.gyroEnabled = Boolean(obj.gyroEnabled);
    obj.gyroInvertX = Boolean(obj.gyroInvertX);
    obj.gyroInvertY = Boolean(obj.gyroInvertY);
  }

  function syncActiveWeaponSlots(merged) {
    const active = migrateWeaponId(merged.equippedWeapon);
    let chosen = null;

    if (active && merged.unlockedWeapons.indexOf(active) !== -1) {
      chosen = active;
    } else {
      const p = migrateWeaponId(merged.equippedPrimary);
      const s = migrateWeaponId(merged.equippedSecondary);
      if (p && merged.unlockedWeapons.indexOf(p) !== -1) chosen = p;
      else if (s && merged.unlockedWeapons.indexOf(s) !== -1) chosen = s;
      else chosen = merged.unlockedWeapons[0] || 'spark9';
    }

    merged.equippedWeapon = chosen;
    if (getWeaponClass(chosen) === 'PRIMARY') {
      merged.equippedPrimary = chosen;
      merged.equippedSecondary = null;
    } else {
      merged.equippedPrimary = null;
      merged.equippedSecondary = chosen;
    }
  }

  function sanitizeAndMerge(baseDef, raw) {
    if (!raw || typeof raw !== 'object') return baseDef;
    const oldVer = Number(raw.version) || 0;
    const merged = Object.assign({}, baseDef, raw);
    merged.pass = Object.assign({}, baseDef.pass, raw.pass || {});
    merged.arenaCam = Object.assign({}, baseDef.arenaCam, raw.arenaCam || {});
    merged.equippedVault = Object.assign({}, baseDef.equippedVault, raw.equippedVault || {});

    if (raw.equippedVault) {
      if (raw.equippedVault.DRESS !== undefined && !raw.equippedVault.dress) merged.equippedVault.dress = raw.equippedVault.DRESS || null;
      if (raw.equippedVault.SHIRT && !raw.equippedVault.shirt) merged.equippedVault.shirt = raw.equippedVault.SHIRT;
      if (raw.equippedVault.PANT && !raw.equippedVault.pant) merged.equippedVault.pant = raw.equippedVault.PANT;
      if (raw.equippedVault.MASK && !raw.equippedVault.mask) merged.equippedVault.mask = raw.equippedVault.MASK;
      if (raw.equippedVault.HAIR && !raw.equippedVault.hair) merged.equippedVault.hair = raw.equippedVault.HAIR;
    }

    if (oldVer < 5 && raw.arenaCam) {
      const oc = raw.arenaCam;
      if (Math.abs((Number(oc.dist) || 0) - 2.65) < 0.02 &&
          Math.abs((Number(oc.height) || 0) - 1.72) < 0.02 &&
          Math.abs((Number(oc.shoulder) || 0) - 0.68) < 0.02) {
        merged.arenaCam = Object.assign({}, baseDef.arenaCam);
      }
    }

    let retiredRefund = 0;
    const rawWeapons = Array.isArray(raw.unlockedWeapons) ? raw.unlockedWeapons : baseDef.unlockedWeapons;
    const migratedWeapons = [];
    rawWeapons.forEach(function (w) {
      const key = String(w || '').toLowerCase().trim();
      if (key === 'kodiak' && oldVer < 6) retiredRefund += 150;
      const nw = migrateWeaponId(key);
      if (nw && migratedWeapons.indexOf(nw) === -1) migratedWeapons.push(nw);
    });
    if (migratedWeapons.length === 0) migratedWeapons.push('spark9');
    merged.unlockedWeapons = migratedWeapons;

    syncActiveWeaponSlots(merged);

    merged.unlockedParts = Object.assign({}, baseDef.unlockedParts, migrateWeaponMapKeys(raw.unlockedParts));
    merged.attachments = Object.assign({}, baseDef.attachments, migrateWeaponMapKeys(raw.attachments));

    const rawUnlockedFinishes = Array.isArray(raw.unlockedFinishes) ? raw.unlockedFinishes : ['FACTORY'];
    const cleanFinishes = ['FACTORY'];
    rawUnlockedFinishes.forEach(function (f) {
      const fid = String(f || '').toUpperCase().trim();
      if (VALID_FINISH_IDS.indexOf(fid) !== -1 && cleanFinishes.indexOf(fid) === -1) {
        cleanFinishes.push(fid);
      }
    });
    merged.unlockedFinishes = cleanFinishes;

    const rawEqFinishes = migrateWeaponMapKeys(raw.equippedFinishes);
    const cleanEqFinishes = { spark9: 'FACTORY' };
    Object.keys(rawEqFinishes).forEach(function (wId) {
      const normF = normalizeFinishId(rawEqFinishes[wId]);
      cleanEqFinishes[wId] = cleanFinishes.indexOf(normF) !== -1 ? normF : 'FACTORY';
    });
    merged.equippedFinishes = cleanEqFinishes;

    const rawUnlockedCharms = Array.isArray(raw.unlockedCharms) ? raw.unlockedCharms : [];
    const cleanCharms = [];
    rawUnlockedCharms.forEach(function (c) {
      const cid = normalizeCharmId(c);
      if (cid && cleanCharms.indexOf(cid) === -1) cleanCharms.push(cid);
    });
    merged.unlockedCharms = cleanCharms;

    const rawEqCharms = migrateWeaponMapKeys(raw.equippedCharms);
    const cleanEqCharms = {};
    Object.keys(rawEqCharms).forEach(function (wId) {
      const cid = normalizeCharmId(rawEqCharms[wId]);
      if (cid && cleanCharms.indexOf(cid) !== -1) cleanEqCharms[wId] = cid;
    });
    merged.equippedCharms = cleanEqCharms;

    merged.equippedTracers = Object.assign({}, baseDef.equippedTracers, migrateWeaponMapKeys(raw.equippedTracers));

    if (merged.hudLayout && typeof merged.hudLayout === 'object' && merged.hudLayout.chat) {
      delete merged.hudLayout.chat;
    }

    merged.uid = normalizeUID(raw.uid || baseDef.uid) || generateUID();
    merged.bio = String(raw.bio || baseDef.bio).replace(/[\r\n<>]/g, '').trim().slice(0, 64) || baseDef.bio;
    merged.version = STATE_VERSION;

    merged.friends = dedupeFriendsList(raw.friends, merged.uid, merged.id);
    merged.friendRequests = dedupeRequestsList(raw.friendRequests, merged.uid, merged.id, merged.friends);

    if (!Array.isArray(merged.claimedGifts)) merged.claimedGifts = [];
    if (!Array.isArray(merged.unlockedCards) || merged.unlockedCards.length === 0) merged.unlockedCards = ['STANDARD', 'SKYLINE'];
    if (!Array.isArray(merged.unlockedEffects) || merged.unlockedEffects.length === 0) merged.unlockedEffects = ['NONE'];
    if (!Array.isArray(merged.unlockedTracers) || merged.unlockedTracers.length === 0) merged.unlockedTracers = ['NONE'];
    if (merged.unlockedTracers.indexOf('NONE') === -1) merged.unlockedTracers.unshift('NONE');
    if (!Array.isArray(merged.unlockedFieldKit)) merged.unlockedFieldKit = [];
    if (!Array.isArray(raw.equippedFieldKits)) {
      merged.equippedFieldKits = raw.equippedFieldKit ? [raw.equippedFieldKit] : [];
    }
    syncFieldKitMirrors(merged);
    if (!Array.isArray(merged.claimedRankRewards)) merged.claimedRankRewards = ['RECRUIT'];

    if (!Array.isArray(merged.unlockedVault)) {
      const flat = baseDef.unlockedVault.slice();
      if (merged.unlockedVault && typeof merged.unlockedVault === 'object') {
        Object.keys(merged.unlockedVault).forEach(function (k) {
          const arr = merged.unlockedVault[k];
          if (Array.isArray(arr)) arr.forEach(function (id) { if (id && flat.indexOf(id) === -1) flat.push(id); });
        });
      }
      merged.unlockedVault = flat;
    }

    if (oldVer < 9) {
      merged.unlockedVault = merged.unlockedVault.filter(function (id) {
        return id !== 'EMOTE_2' && id !== 'EMOTE_3';
      });
    }

    baseDef.unlockedVault.forEach(function (dv) {
      if (merged.unlockedVault.indexOf(dv) === -1) merged.unlockedVault.push(dv);
    });

    let resolvedEmotes = null;
    if (Array.isArray(raw.equippedEmotes)) {
      resolvedEmotes = sanitizeActiveEmoteIds(raw.equippedEmotes);
    } else if (raw.equippedVault && Array.isArray(raw.equippedVault.emotes)) {
      resolvedEmotes = sanitizeActiveEmoteIds(raw.equippedVault.emotes);
    } else {
      resolvedEmotes = baseDef.equippedEmotes.slice();
    }
    if (Array.isArray(resolvedEmotes)) {
      resolvedEmotes = resolvedEmotes.filter(function (id) {
        return merged.unlockedVault.indexOf(id) !== -1;
      });
    }
    syncEmoteMirrors(merged, resolvedEmotes);

    merged.coins = Math.max(0, Math.floor(Number(merged.coins) || 0)) + retiredRefund;
    merged.wins = Math.max(0, Math.floor(Number(merged.wins) || 0));
    merged.kills = Math.max(0, Math.floor(Number(merged.kills) || 0));
    merged.soloBestWave = Math.max(1, Math.floor(Number(merged.soloBestWave) || 1));

    if (raw.gyroSens == null && raw.gyroSensitivity != null) merged.gyroSens = raw.gyroSensitivity;
    if (raw.touchSens == null && raw.touchSensitivity != null) merged.touchSens = raw.touchSensitivity;
    if (typeof raw.invertY !== 'boolean' && typeof raw.aimInvertY === 'boolean') merged.invertY = raw.aimInvertY;
    syncControlAliases(merged);

    merged.arenaCam.dist = clampNum(merged.arenaCam.dist, 1.3, 4.8, 2.25);
    merged.arenaCam.height = clampNum(merged.arenaCam.height, 1.25, 2.35, 1.62);
    merged.arenaCam.shoulder = clampNum(merged.arenaCam.shoulder, 0.25, 1.05, 0.58);
    merged.arenaCam.pitchBias = clampNum(merged.arenaCam.pitchBias, -0.35, 0.35, 0.04);

    return merged;
  }

  let needsPersist = false;
  function loadState() {
    const def = createDefaultState();
    let raw = null;
    try {
      raw = safeParse(localStorage.getItem(STORAGE_KEY), null);
    } catch (e) {}
    if (!raw || !raw.uid || (Number(raw.version) || 0) < STATE_VERSION) needsPersist = true;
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
      syncControlAliases(state);
      syncFieldKitMirrors(state);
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
      oldSettings.gyroEnabled = state.gyroEnabled;
      oldSettings.gyroInvertX = state.gyroInvertX;
      oldSettings.gyroInvertY = state.gyroInvertY;
      oldSettings.gyroSens = state.gyroSens;
      oldSettings.touchSens = state.touchSens;
      oldSettings.invertY = state.invertY;
      oldSettings.gyroSensitivity = state.gyroSens;
      oldSettings.touchSensitivity = state.touchSens;
      oldSettings.aimInvertY = state.invertY;
      localStorage.setItem('lw_pro_settings_v1', JSON.stringify(oldSettings));
    } catch (e) {}
  }

  function save(skipBackendPush) {
    try {
      syncControlAliases(state);
      syncFieldKitMirrors(state);
      if (Array.isArray(state.equippedEmotes)) {
        syncEmoteMirrors(state, state.equippedEmotes);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      syncLegacyMirrors();
      updateGlobalHUD();
      emit('change', state);
      if (!skipBackendPush && backendSyncAdapter && typeof backendSyncAdapter.pushState === 'function') {
        backendSyncAdapter.pushState(exportState());
      }
    } catch (e) {}
  }

  function getUID() { return state.uid; }

  function setUsername(newName) {
    const clean = String(newName == null ? '' : newName).replace(/[\r\n\t<>]/g, '').trim().slice(0, 16);
    if (clean.length < 2) return { ok: false, reason: 'MIN_2' };
    state.name = clean;
    save();
    emit('profile', { name: state.name, uid: state.uid, bio: state.bio });
    return { ok: true, name: state.name };
  }

  function setBio(newBio) {
    const clean = String(newBio == null ? '' : newBio).replace(/[\r\n<>]/g, '').trim().slice(0, 64);
    state.bio = clean || 'Ready for Laser Arena AR!';
    save();
    emit('profile', { name: state.name, uid: state.uid, bio: state.bio });
    return { ok: true, bio: state.bio };
  }

  function getEquippedWeapon() {
    syncActiveWeaponSlots(state);
    return state.equippedWeapon;
  }

  function equipWeapon(wId) {
    const id = migrateWeaponId(wId);
    if (!id) return { ok: false, reason: 'INVALID_WEAPON' };
    if (state.unlockedWeapons.indexOf(id) === -1) return { ok: false, reason: 'LOCKED' };

    ensureWeaponMaps(id);
    state.equippedWeapon = id;
    if (getWeaponClass(id) === 'PRIMARY') {
      state.equippedPrimary = id;
      state.equippedSecondary = null;
    } else {
      state.equippedPrimary = null;
      state.equippedSecondary = id;
    }

    save();
    emit('weapon', {
      id: id,
      weaponClass: getWeaponClass(id),
      equippedPrimary: state.equippedPrimary,
      equippedSecondary: state.equippedSecondary
    });
    return {
      ok: true,
      id: id,
      weaponClass: getWeaponClass(id),
      equippedPrimary: state.equippedPrimary,
      equippedSecondary: state.equippedSecondary
    };
  }

  // =========================================================
  // MULTI-EQUIP FIELD KIT HELPERS (Up to 3 Gadgets Together)
  // =========================================================
  function getEquippedFieldKits() {
    syncFieldKitMirrors(state);
    return state.equippedFieldKits.slice();
  }

  function isFieldKitEquipped(gadgetId) {
    syncFieldKitMirrors(state);
    return findIdIndexCI(state.equippedFieldKits, gadgetId) !== -1;
  }

  function setFieldKitEquipped(gadgetId, enabled) {
    syncFieldKitMirrors(state);
    const uIdx = findIdIndexCI(state.unlockedFieldKit, gadgetId);
    if (uIdx === -1) return { ok: false, reason: 'LOCKED' };
    const exactId = state.unlockedFieldKit[uIdx];
    const eqIdx = findIdIndexCI(state.equippedFieldKits, exactId);

    if (enabled) {
      if (eqIdx === -1) {
        if (state.equippedFieldKits.length >= MAX_EQUIPPED_FIELD_KITS) {
          return { ok: false, reason: 'MAX_LIMIT', kits: state.equippedFieldKits.slice() };
        }
        state.equippedFieldKits.push(exactId);
      }
    } else if (eqIdx !== -1) {
      state.equippedFieldKits.splice(eqIdx, 1);
    }

    state.equippedFieldKit = state.equippedFieldKits.length > 0 ? state.equippedFieldKits[0] : null;
    save();
    const out = state.equippedFieldKits.slice();
    emit('fieldkit', { id: exactId, equipped: isFieldKitEquipped(exactId), kits: out });
    return { ok: true, id: exactId, equipped: isFieldKitEquipped(exactId), kits: out };
  }

  function toggleFieldKit(gadgetId) {
    return setFieldKitEquipped(gadgetId, !isFieldKitEquipped(gadgetId));
  }

  function setPrimaryFieldKit(gadgetId) {
    syncFieldKitMirrors(state);
    const eqIdx = findIdIndexCI(state.equippedFieldKits, gadgetId);
    if (eqIdx === -1) return { ok: false, reason: 'NOT_EQUIPPED' };
    const chosen = state.equippedFieldKits.splice(eqIdx, 1)[0];
    state.equippedFieldKits.unshift(chosen);
    state.equippedFieldKit = chosen;
    save();
    const out = state.equippedFieldKits.slice();
    emit('fieldkit', { id: chosen, equipped: true, kits: out });
    return { ok: true, id: chosen, kits: out };
  }

  function getGyroSettings() {
    syncControlAliases(state);
    return {
      gyroEnabled: state.gyroEnabled,
      gyroInvertX: state.gyroInvertX,
      gyroInvertY: state.gyroInvertY,
      gyroSens: state.gyroSens,
      touchSens: state.touchSens,
      invertY: state.invertY,
      gyroSensitivity: state.gyroSens,
      touchSensitivity: state.touchSens,
      aimInvertY: state.invertY
    };
  }

  function setGyroSettings(partial) {
    if (!partial || typeof partial !== 'object') return getGyroSettings();
    if (typeof partial.gyroEnabled === 'boolean') state.gyroEnabled = partial.gyroEnabled;
    if (typeof partial.gyroInvertX === 'boolean') state.gyroInvertX = partial.gyroInvertX;
    if (typeof partial.gyroInvertY === 'boolean') state.gyroInvertY = partial.gyroInvertY;
    if (partial.gyroSens != null) state.gyroSens = clampNum(partial.gyroSens, 0.2, 3.0, 1.0);
    else if (partial.gyroSensitivity != null) state.gyroSens = clampNum(partial.gyroSensitivity, 0.2, 3.0, 1.0);
    if (partial.touchSens != null) state.touchSens = clampNum(partial.touchSens, 0.3, 2.5, 1.0);
    else if (partial.touchSensitivity != null) state.touchSens = clampNum(partial.touchSensitivity, 0.3, 2.5, 1.0);
    if (typeof partial.invertY === 'boolean') state.invertY = partial.invertY;
    else if (typeof partial.aimInvertY === 'boolean') state.invertY = partial.aimInvertY;
    save();
    const snap = getGyroSettings();
    emit('controls', snap);
    return snap;
  }

  function getEquippedEmoteIds() {
    const raw = Array.isArray(state.equippedEmotes)
      ? state.equippedEmotes
      : (state.equippedVault && Array.isArray(state.equippedVault.emotes) ? state.equippedVault.emotes : []);
    return (sanitizeActiveEmoteIds(raw) || []).filter(function (id) {
      return Array.isArray(state.unlockedVault) && state.unlockedVault.indexOf(id) !== -1;
    }).slice(0, 3);
  }

  function getVaultLoadout() {
    const v = state.equippedVault || {};
    const activeIds = getEquippedEmoteIds();
    return {
      dress: v.dress || null,
      shirt: v.shirt || 'SHIRT_DEFAULT',
      pant: v.pant || 'PANT_DEFAULT',
      mask: v.mask || 'MASK_NONE',
      hair: v.hair || 'HAIR_DEFAULT',
      emotes: toSlotsFromActive(activeIds),
      DRESS: v.dress || '',
      SHIRT: v.shirt || 'SHIRT_DEFAULT',
      PANT: v.pant || 'PANT_DEFAULT',
      MASK: v.mask || 'MASK_NONE',
      HAIR: v.hair || 'HAIR_DEFAULT',
      EMOTE: activeIds[0] || '',
      EMOTES: activeIds.slice()
    };
  }

  function getEquippedEmotes() {
    return getEquippedEmoteIds();
  }

  function isEmoteEquipped(emoteId) {
    const id = String(emoteId || '').toUpperCase().trim();
    if (!id) return false;
    return getEquippedEmoteIds().indexOf(id) !== -1;
  }

  function setEmoteEquipped(emoteId, enabled) {
    const id = String(emoteId || '').toUpperCase().trim();
    if (!id || VALID_EMOTE_IDS.indexOf(id) === -1) return { ok: false, reason: 'INVALID' };
    const list = getEquippedEmoteIds();

    if (enabled) {
      if (!Array.isArray(state.unlockedVault) || state.unlockedVault.indexOf(id) === -1) {
        return { ok: false, reason: 'LOCKED' };
      }
      if (list.indexOf(id) === -1) list.push(id);
    } else {
      const idx = list.indexOf(id);
      if (idx !== -1) list.splice(idx, 1);
    }

    syncEmoteMirrors(state, list.slice(0, 3));
    save();
    emit('vault', getVaultLoadout());
    return {
      ok: true,
      id: id,
      equipped: isEmoteEquipped(id),
      emotes: state.equippedVault.emotes.slice(0, 4),
      activeEmotes: getEquippedEmoteIds()
    };
  }

  function toggleEmote(emoteId) {
    return setEmoteEquipped(emoteId, !isEmoteEquipped(emoteId));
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
      const cleanId = itemId ? String(itemId).toUpperCase().trim() : null;
      if (slotIdx == null && cleanId) {
        return toggleEmote(cleanId);
      }
      const slots = toSlotsFromActive(getEquippedEmoteIds());
      const idx = Math.max(0, Math.min(3, Number(slotIdx) || 0));
      if (cleanId) {
        for (let i = 0; i < slots.length; i++) {
          if (i !== idx && slots[i] === cleanId) slots[i] = null;
        }
      }
      slots[idx] = cleanId;
      syncEmoteMirrors(state, slots.filter(Boolean));
    }
    save();
    emit('vault', getVaultLoadout());
    return getVaultLoadout();
  }

  function getFriendCount() {
    state.friends = dedupeFriendsList(state.friends, state.uid, state.id);
    return state.friends.length;
  }

  function addFriendLocal(uidInput, nameInput, statusInput) {
    const uid = normalizeUID(uidInput);
    if (uid.length < 4) return { ok: false, reason: 'INVALID_UID' };
    if (uid === state.uid || uid === normalizeUID(state.id)) {
      return { ok: false, reason: 'SELF' };
    }
    state.friends = dedupeFriendsList(state.friends, state.uid, state.id);
    const exists = state.friends.some(function (f) { return f && normalizeUID(f.uid) === uid; });
    if (exists) return { ok: false, reason: 'EXISTS' };

    const cleanName = String(nameInput || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 16) || ('Player-' + uid.slice(-4));
    const status = String(statusInput || 'OFFLINE').toUpperCase();
    const entry = {
      uid: uid,
      name: cleanName,
      status: status === 'ONLINE' || status === 'IN_GAME' ? status : 'OFFLINE',
      addedAt: Date.now()
    };
    state.friends.push(entry);
    state.friendRequests = dedupeRequestsList(state.friendRequests, state.uid, state.id, state.friends);
    save();
    emit('friends', state.friends);
    emit('friend_requests', state.friendRequests);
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

  function getFriendRequests(directionFilter) {
    state.friendRequests = dedupeRequestsList(state.friendRequests, state.uid, state.id, state.friends);
    if (!directionFilter) return state.friendRequests.slice();
    const dir = String(directionFilter).toUpperCase();
    return state.friendRequests.filter(function (r) { return r.direction === dir; });
  }

  function getIncomingRequestCount() {
    return getFriendRequests('IN').length;
  }

  function addFriendRequest(req) {
    if (!req || typeof req !== 'object') return { ok: false, reason: 'INVALID' };
    const uid = normalizeUID(req.uid || req.fromUid || req.from_uid);
    if (uid.length < 4) return { ok: false, reason: 'INVALID_UID' };
    if (uid === state.uid || uid === normalizeUID(state.id)) return { ok: false, reason: 'SELF' };
    state.friends = dedupeFriendsList(state.friends, state.uid, state.id);
    if (state.friends.some(function (f) { return normalizeUID(f.uid) === uid; })) {
      return { ok: false, reason: 'ALREADY_FRIEND' };
    }
    const dir = String(req.direction || 'IN').toUpperCase() === 'OUT' ? 'OUT' : 'IN';
    state.friendRequests = dedupeRequestsList(state.friendRequests, state.uid, state.id, state.friends);
    if (state.friendRequests.some(function (r) { return r.uid === uid && r.direction === dir; })) {
      return { ok: false, reason: 'EXISTS' };
    }

    const entry = {
      uid: uid,
      name: String(req.name || req.fromName || ('Player-' + uid.slice(-4))).replace(/[\r\n\t<>]/g, '').trim().slice(0, 16) || ('Player-' + uid.slice(-4)),
      bio: String(req.bio || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 64),
      direction: dir,
      createdAt: Number(req.createdAt) || Date.now()
    };
    state.friendRequests.unshift(entry);
    save();
    emit('friend_requests', state.friendRequests);
    return { ok: true, request: entry };
  }

  function acceptFriendRequest(uidInput, statusInput) {
    const uid = normalizeUID(uidInput);
    const list = getFriendRequests();
    const match = list.find(function (r) { return r.uid === uid; });
    if (!match) return { ok: false, reason: 'NOT_FOUND' };
    const res = addFriendLocal(match.uid, match.name, statusInput || 'ONLINE');
    state.friendRequests = state.friendRequests.filter(function (r) { return r.uid !== uid; });
    save();
    emit('friend_requests', state.friendRequests);
    return res;
  }

  function rejectFriendRequest(uidInput) {
    const uid = normalizeUID(uidInput);
    const before = Array.isArray(state.friendRequests) ? state.friendRequests.length : 0;
    state.friendRequests = (state.friendRequests || []).filter(function (r) { return !r || normalizeUID(r.uid) !== uid; });
    if (state.friendRequests.length !== before) {
      save();
      emit('friend_requests', state.friendRequests);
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
    return Math.min(30, Math.floor(state.pass.xp / 1000) + 1);
  }

  function addPassXP(baseXP, consumeDouble) {
    let mult = 1;
    if (consumeDouble && state.pass.doubleXpGames > 0) {
      mult = 2;
      state.pass.doubleXpGames = Math.max(0, state.pass.doubleXpGames - 1);
    }
    const total = Math.max(0, Math.floor((Number(baseXP) || 0) * mult));
    state.pass.xp = Math.min(29999, state.pass.xp + total);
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
    if (!state.equippedFinishes[id] || VALID_FINISH_IDS.indexOf(state.equippedFinishes[id]) === -1) {
      state.equippedFinishes[id] = 'FACTORY';
    }
    if (!state.equippedTracers[id]) state.equippedTracers[id] = 'NONE';
    if (state.equippedCharms[id] && VALID_CHARM_IDS.indexOf(state.equippedCharms[id]) === -1) {
      delete state.equippedCharms[id];
    }
  }

  function getGunFinish(wId) {
    const id = migrateWeaponId(wId) || wId;
    return normalizeFinishId(state.equippedFinishes[id]);
  }

  function getGunTracer(wId) {
    const id = migrateWeaponId(wId) || wId;
    return state.equippedTracers[id] || 'NONE';
  }

  function getGunCharm(wId) {
    const id = migrateWeaponId(wId) || wId;
    return normalizeCharmId(state.equippedCharms[id]);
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
    const rawVal = item.val !== undefined ? item.val : item.id;

    if (item.type === 'COINS') {
      state.coins += Math.max(0, Math.floor(Number(rawVal) || 0));
    } else if (item.type === 'PASS_XP') {
      addPassXP(Number(rawVal) || 0, false);
    } else if (item.type === 'XP2X') {
      state.pass.doubleXpGames += Math.max(1, Math.floor(Number(rawVal) || 1));
    } else if (item.type === 'GOLD_PASS') {
      if (state.pass.isGold) {
        duplicate = true;
        bonusCoins = 200;
        state.coins += bonusCoins;
      } else {
        state.pass.isGold = true;
      }
    } else if (item.type === 'WEAPON') {
      const wId = migrateWeaponId(rawVal);
      if (!wId) return { ok: false };
      if (!pushUnique(state.unlockedWeapons, wId)) {
        duplicate = true;
        bonusCoins = 40;
        state.coins += bonusCoins;
      } else {
        ensureWeaponMaps(wId);
      }
    } else if (item.type === 'GADGET') {
      const gVal = String(rawVal == null ? '' : rawVal).trim();
      if (!gVal) return { ok: false };
      if (findIdIndexCI(state.unlockedFieldKit, gVal) !== -1) {
        duplicate = true;
        bonusCoins = 25;
        state.coins += bonusCoins;
      } else {
        state.unlockedFieldKit.push(gVal);
        if (!Array.isArray(state.equippedFieldKits)) state.equippedFieldKits = [];
        if (state.equippedFieldKits.length < MAX_EQUIPPED_FIELD_KITS) {
          state.equippedFieldKits.push(gVal);
        }
        syncFieldKitMirrors(state);
      }
    } else if (item.type === 'SKIN' || item.type === 'FINISH') {
      const fId = String(rawVal || '').toUpperCase().trim();
      if (VALID_FINISH_IDS.indexOf(fId) === -1) return { ok: false };
      if (!pushUnique(state.unlockedFinishes, fId)) {
        duplicate = true;
        bonusCoins = 30;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'TRACER') {
      const tId = String(rawVal || '').toUpperCase().trim();
      if (!tId) return { ok: false };
      if (!pushUnique(state.unlockedTracers, tId)) {
        duplicate = true;
        bonusCoins = 25;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'CHARM') {
      const cId = normalizeCharmId(rawVal);
      if (!cId) return { ok: false };
      if (!pushUnique(state.unlockedCharms, cId)) {
        duplicate = true;
        bonusCoins = 20;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'CARD') {
      if (!pushUnique(state.unlockedCards, rawVal)) {
        duplicate = true;
        bonusCoins = 30;
        state.coins += bonusCoins;
      }
    } else if (item.type === 'EFFECT') {
      if (!pushUnique(state.unlockedEffects, rawVal)) {
        duplicate = true;
        bonusCoins = 30;
        state.coins += bonusCoins;
      }
    } else if (
      item.type === 'DRESS' || item.type === 'SHIRT' || item.type === 'PANT' ||
      item.type === 'MASK' || item.type === 'HAIR' || item.type === 'EMOTE' || item.type === 'VAULT'
    ) {
      if (!Array.isArray(state.unlockedVault)) state.unlockedVault = [];
      if (!pushUnique(state.unlockedVault, rawVal)) {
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
    const def = createDefaultState({ fresh: true });
    if (!remoteObj.lang && state.lang) def.lang = state.lang;
    if (!remoteObj.hudLayout && state.hudLayout) def.hudLayout = state.hudLayout;

    const clean = sanitizeAndMerge(def, remoteObj);
    Object.keys(state).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(clean, k)) delete state[k];
    });
    Object.keys(clean).forEach(function (k) {
      state[k] = clean[k];
    });
    save(true);
    emit('profile', { name: state.name, uid: state.uid, bio: state.bio });
    emit('coins', state.coins);
    emit('friends', state.friends);
    emit('weapon', { id: state.equippedWeapon });
    emit('fieldkit', { kits: state.equippedFieldKits.slice() });
    emit('vault', getVaultLoadout());
  }

  // साफ़ Logout: खिलाड़ी के भाषा व HUD सेटिंग्स सुरक्षित रखते हुए नया Guest स्टेट बनाए ताकि अगले खाते से डेटा न मिले
  function resetAccountToGuest(opts) {
    const o = opts || {};
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('lwar2_state');
      localStorage.removeItem('lw_coins');
      localStorage.removeItem('lw_wins');
      localStorage.removeItem('lw_username');
      localStorage.removeItem('lwar2_uid');
      localStorage.removeItem('lwar_cloud_session_v1');
      localStorage.removeItem('lwar_friend_requests_v1');
      localStorage.removeItem('lwar_oauth_pending_v1');
      localStorage.removeItem('lw_gift_device_claims_v1');
    } catch (e) {}

    const fresh = createDefaultState({ fresh: true });
    fresh.onboarded = false;
    fresh.authProvider = 'guest';
    fresh.email = null;

    Object.keys(state).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(fresh, k)) delete state[k];
    });
    Object.keys(fresh).forEach(function (k) {
      state[k] = fresh[k];
    });

    save(true);
    emit('profile', { name: state.name, uid: state.uid, bio: state.bio });
    emit('coins', state.coins);
    emit('friends', state.friends);
    emit('weapon', { id: state.equippedWeapon });
    emit('fieldkit', { kits: [] });
    emit('vault', getVaultLoadout());

    if (o.reload) {
      location.reload();
    }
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
      localStorage.removeItem('lwar_friend_requests_v1');
      localStorage.removeItem('lwar_oauth_pending_v1');
      localStorage.removeItem('lw_gift_device_claims_v1');
    } catch (e) {}
    location.reload();
  }

  window.LW = window.LW || {};
  window.LW.state = state;
  window.LW.RANK_MILESTONES = RANK_MILESTONES;
  window.LW.SPIN_COOLDOWN_MS = SPIN_COOLDOWN_MS;
  window.LW.MAX_EQUIPPED_FIELD_KITS = MAX_EQUIPPED_FIELD_KITS;
  window.LW.PRIMARY_WEAPON_IDS = PRIMARY_WEAPON_IDS;
  window.LW.SECONDARY_WEAPON_IDS = SECONDARY_WEAPON_IDS;
  window.LW.ACTIVE_WEAPON_IDS = ACTIVE_WEAPON_IDS;
  window.LW.RETIRED_WEAPON_IDS = RETIRED_WEAPON_IDS;
  window.LW.VALID_FINISH_IDS = VALID_FINISH_IDS;
  window.LW.VALID_CHARM_IDS = VALID_CHARM_IDS;
  window.LW.EXCLUSIVE_PASS_TRACER_ID = EXCLUSIVE_PASS_TRACER_ID;

  window.LW.normalizeUID = normalizeUID;
  window.LW.migrateWeaponId = migrateWeaponId;
  window.LW.getWeaponClass = getWeaponClass;
  window.LW.getEquippedWeapon = getEquippedWeapon;
  window.LW.equipWeapon = equipWeapon;
  window.LW.getEquippedFieldKits = getEquippedFieldKits;
  window.LW.isFieldKitEquipped = isFieldKitEquipped;
  window.LW.setFieldKitEquipped = setFieldKitEquipped;
  window.LW.toggleFieldKit = toggleFieldKit;
  window.LW.setPrimaryFieldKit = setPrimaryFieldKit;
  window.LW.save = save;
  window.LW.on = on;
  window.LW.emit = emit;
  window.LW.updateHUD = updateGlobalHUD;
  window.LW.getUID = getUID;
  window.LW.setUsername = setUsername;
  window.LW.setBio = setBio;

  window.LW.getGyroSettings = getGyroSettings;
  window.LW.setGyroSettings = setGyroSettings;

  window.LW.getVaultLoadout = getVaultLoadout;
  window.LW.getEquippedEmoteIds = getEquippedEmoteIds;
  window.LW.getEquippedEmotes = getEquippedEmotes;
  window.LW.isEmoteEquipped = isEmoteEquipped;
  window.LW.setEmoteEquipped = setEmoteEquipped;
  window.LW.toggleEmote = toggleEmote;
  window.LW.unlockVaultItem = unlockVaultItem;
  window.LW.equipVaultItem = equipVaultItem;

  window.LW.getFriendCount = getFriendCount;
  window.LW.addFriendLocal = addFriendLocal;
  window.LW.removeFriendLocal = removeFriendLocal;
  window.LW.getFriendRequests = getFriendRequests;
  window.LW.getIncomingRequestCount = getIncomingRequestCount;
  window.LW.addFriendRequest = addFriendRequest;
  window.LW.acceptFriendRequest = acceptFriendRequest;
  window.LW.rejectFriendRequest = rejectFriendRequest;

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
  window.LW.resetAccountToGuest = resetAccountToGuest;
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