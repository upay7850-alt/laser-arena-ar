/* gift_codes.js - Laser Arena AR v3.9.6 (ADDED: BONUS6000 Active Once Per Account/Device, Retired BONUS3000 -> active:false; 7 Active Guns, 5 PBR Skins, 8 Charms & Safe Grant Check Preserved) */
(function () {
  const DEVICE_CLAIM_KEY = 'lw_gift_device_claims_v1';
  const VAULT_TYPES = { DRESS: 'OUTFIT', SHIRT: 'SHIRT', PANT: 'PANT', MASK: 'MASK', HAIR: 'HAIR', EMOTE: 'EMOTE' };

  /* =====================================================================
     यहाँ नए GIFT CODES जोड़ें या बदलें (Edit only this list on GitHub!)
     type के विकल्प:
       'COINS'     -> val में टोकन संख्या लिखें (जैसे 1000)
       'WEAPON'    -> val: 'spark9' | 'magno8' | 'blitz5' | 'kronos' | 'voltex' | 'breaker' | 'swarm40'
       'SKIN'      -> val: 'CARBON_WEAVE' | 'GUNMETAL_GOLD' | 'TACTICAL_SPLINTER' | 'OBSIDIAN_EMBER'
       'TRACER'    -> val: 'COBALT' | 'TEAL' | 'SIGNAL' | 'VIOLET' | 'EMERALD' | 'SEAFOAM' | 'CRIMSON' | 'SUNSET' | 'PRISM_PULSE'
       'CHARM'     -> val: 'DOG_TAG' | 'HEX_NUT' | 'DICE' | 'SHELL' | 'STAR' | 'VOLT_BOLT' | 'DRONE_PROP' | 'CROWN'
       'GADGET'    -> val: 'grenade' | 'flashbang' | 'smoke'
       'CARD'      -> val: 'STATIC' | 'FIELD_DAY' | 'GRID' | 'DRONE_SWARM' | 'ROYAL_GOLD' | 'LOW_TIDE' | 'BOARDWALK' | 'TRAILHEAD' | 'SWITCHBACK' | 'CONTOUR' | 'HORIZON'
       'EFFECT'    -> val: 'SHOCKWAVE' | 'SCANLINE' | 'SOLAR_FLARE' | 'GOLDEN_AURA' | 'STATIC_BURST' | 'ANIME_SLASH' | 'VOID_VORTEX'
       'EMOTE'     -> val: 'EMOTE_1' | 'EMOTE_2' | 'EMOTE_3'
       'GOLD_PASS' -> val: true (Light Pass Gold अनलॉक करने के लिए)
     uidOnly: '' (खाली रखें तो सब क्लेम कर सकते हैं, या किसी खास खिलाड़ी का UID जैसे 'LA-123456' लिखें)
     active:  true (चालू) | false (बंद)
     ===================================================================== */
  const GIFT_CODES = {
    'BONUS6000': { type: 'COINS',  val: 6000,             label: '6000 Golden C Tokens',   active: true,  uidOnly: '' },
    'BONUS3000': { type: 'COINS',  val: 3000,             label: '3000 Golden C Tokens',   active: false, uidOnly: '' },
    'LASER500':  { type: 'COINS',  val: 500,              label: '500 Golden C Tokens',    active: true,  uidOnly: '' },
    'SPARK1000': { type: 'COINS',  val: 1000,             label: '1000 Golden C Tokens',   active: true,  uidOnly: '' },
    'LAVA2026':  { type: 'SKIN',   val: 'OBSIDIAN_EMBER', label: 'OBSIDIAN EMBER Skin',    active: true,  uidOnly: '' },
    'EMOTEPACK': { type: 'EMOTE',  val: 'EMOTE_2',        label: 'Tactical Taunt Emote',   active: false, uidOnly: '' },
    'PRISMPRO':  { type: 'TRACER', val: 'PRISM_PULSE',    label: 'PRISM PULSE Laser',      active: false, uidOnly: '' }
  };

  function getDeviceClaims() {
    try {
      const arr = JSON.parse(localStorage.getItem(DEVICE_CLAIM_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveDeviceClaim(code) {
    try {
      const list = getDeviceClaims();
      if (list.indexOf(code) === -1) {
        list.push(code);
        localStorage.setItem(DEVICE_CLAIM_KEY, JSON.stringify(list));
      }
    } catch (e) {}
  }

  function normalizeCode(raw) {
    return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }

  function addBonusCoins(LW, amount) {
    const amt = Number(amount) || 0;
    if (amt <= 0) return;
    if (typeof LW.addCoins === 'function') {
      LW.addCoins(amt);
    } else {
      LW.state.coins = (Number(LW.state.coins) || 0) + amt;
    }
  }

  function emitCoinUpdate(LW) {
    try {
      window.dispatchEvent(new CustomEvent('lw:coins-updated', { detail: { coins: LW.state.coins } }));
    } catch (e) {}
  }

  function redeem(rawCode) {
    const code = normalizeCode(rawCode);
    if (!code) {
      return { ok: false, title: 'GIFT CODE', msg: 'कृपया पहले सही Gift Code डालें!' };
    }

    const entry = GIFT_CODES[code];
    if (!entry || !entry.active) {
      return { ok: false, title: 'INVALID CODE', msg: 'यह Gift Code गलत है या बंद हो चुका है।' };
    }

    const LW = window.LW;
    if (!LW || !LW.state) {
      return { ok: false, title: 'ERROR', msg: 'गेम डेटा लोड नहीं हुआ, कृपया दोबारा कोशिश करें।' };
    }

    if (entry.uidOnly) {
      const myUid = String(typeof LW.getUID === 'function' ? LW.getUID() : (LW.state.uid || LW.state.id || '')).trim().toUpperCase();
      if (myUid !== String(entry.uidOnly).trim().toUpperCase()) {
        return { ok: false, title: 'RESTRICTED', msg: 'यह Gift Code केवल खास UID (' + entry.uidOnly + ') के लिए है।' };
      }
    }

    if (!Array.isArray(LW.state.claimedGifts)) {
      LW.state.claimedGifts = [];
    }

    const devClaims = getDeviceClaims();
    if (LW.state.claimedGifts.indexOf(code) !== -1 || devClaims.indexOf(code) !== -1) {
      return { ok: false, title: 'ALREADY CLAIMED', msg: 'आप यह Gift Code पहले ही क्लेम कर चुके हैं!' };
    }

    const type = String(entry.type || '').trim().toUpperCase();
    const lbl = entry.label || entry.val;
    let grantRes = { ok: true, duplicate: false, bonusCoins: 0 };

    if (VAULT_TYPES[type]) {
      if (LW.vault && typeof LW.vault.isUnlocked === 'function' && LW.vault.isUnlocked(type, entry.val)) {
        grantRes = { ok: true, duplicate: true, bonusCoins: 100 };
        addBonusCoins(LW, 100);
      } else if (LW.vault && typeof LW.vault.unlockItem === 'function') {
        const unlockedOk = LW.vault.unlockItem(type, entry.val);
        grantRes = { ok: unlockedOk !== false, duplicate: false, bonusCoins: 0 };
        try {
          window.dispatchEvent(new CustomEvent('lw:vault-updated', { detail: { category: type, id: entry.val } }));
        } catch (e) {}
      } else if (typeof LW.grantReward === 'function') {
        grantRes = LW.grantReward({ type: type, id: entry.val, val: entry.val }) || { ok: false };
      }
    } else if (type === 'GOLD_PASS') {
      if (LW.state.pass && LW.state.pass.isGold) {
        grantRes = { ok: true, duplicate: true, bonusCoins: 150 };
        addBonusCoins(LW, 150);
      } else {
        if (typeof LW.grantReward === 'function') {
          grantRes = LW.grantReward({ type: 'GOLD_PASS', val: true }) || { ok: true };
        }
        if (LW.state.pass) LW.state.pass.isGold = true;
      }
    } else if (typeof LW.grantReward === 'function') {
      grantRes = LW.grantReward({ type: type, val: entry.val, id: entry.val }) || { ok: false };
    } else if (type === 'COINS') {
      addBonusCoins(LW, Number(entry.val) || 0);
    }

    // Never mark a code claimed if grantReward failed (e.g., invalid/retired ID)
    if (grantRes && grantRes.ok === false) {
      return { ok: false, title: 'REWARD ERROR', msg: 'यह इनाम अभी उपलब्ध नहीं है, कृपया बाद में प्रयास करें।' };
    }

    LW.state.claimedGifts.push(code);
    saveDeviceClaim(code);
    if (typeof LW.save === 'function') LW.save();
    if (type === 'COINS' || grantRes.duplicate) emitCoinUpdate(LW);

    let destMsg = '';
    if (type === 'COINS') {
      destMsg = '+' + entry.val + ' Golden C टोकन आपके बैलेंस में जुड़ गए!';
    } else if (grantRes.duplicate) {
      destMsg = lbl + ' पहले से मौजूद था, इसलिए +' + (grantRes.bonusCoins || 100) + ' C बोनस मिल गए!';
    } else if (VAULT_TYPES[type]) {
      destMsg = 'बधाई हो! ' + lbl + ' आपके VAULT → ' + VAULT_TYPES[type] + ' में अनलॉक हो गया!';
    } else if (type === 'GOLD_PASS') {
      destMsg = 'बधाई हो! LIGHT PASS GOLD आपके अकाउंट में चालू हो गया!';
    } else if (type === 'WEAPON') {
      destMsg = 'बधाई हो! ' + lbl + ' आपकी ARMORY में अनलॉक हो गई!';
    } else if (type === 'SKIN') {
      destMsg = 'बधाई हो! ' + lbl + ' स्किन LOOKS → FINISHES में अनलॉक हो गई!';
    } else if (type === 'TRACER') {
      destMsg = 'बधाई हो! ' + lbl + ' लेज़र LOOKS → TRACERS में अनलॉक हो गया!';
    } else if (type === 'CHARM') {
      destMsg = 'बधाई हो! ' + lbl + ' चार्म LOOKS → CHARMS में अनलॉक हो गया!';
    } else if (type === 'GADGET') {
      destMsg = 'बधाई हो! ' + lbl + ' ARMORY → FIELD KIT में अनलॉक हो गया!';
    } else if (type === 'CARD') {
      destMsg = 'बधाई हो! ' + lbl + ' कार्ड RANKS → TAG CARDS में अनलॉक हो गया!';
    } else if (type === 'EFFECT') {
      destMsg = 'बधाई हो! ' + lbl + ' इफेक्ट RANKS → TAG EFFECTS में अनलॉक हो गया!';
    } else {
      destMsg = 'बधाई हो! ' + lbl + ' अनलॉक हो गया!';
    }

    return {
      ok: true,
      code: code,
      title: 'GIFT CLAIMED!',
      msg: destMsg,
      type: type,
      val: entry.val
    };
  }

  window.LW = window.LW || {};
  window.LW.giftCodes = {
    CODES: GIFT_CODES,
    redeem: redeem
  };
})();