/* gift_codes.js - Laser Arena AR Gift Code Manager (GitHub se aasani se edit karein) */
(function () {
  const DEVICE_CLAIM_KEY = 'lw_gift_device_claims_v1';

  /* =====================================================================
     यहाँ नए GIFT CODES जोड़ें या बदलें (Edit only this list on GitHub!)
     type के विकल्प:
       'COINS'  -> val में टोकन संख्या लिखें (जैसे 1000)
       'SKIN'   -> val: 'CARBON_WEAVE' | 'ARCTIC_SHIFT' | 'LAVA_CORE' | 'MASTERY' | 'GLOWTIDE'
       'WEAPON' -> val: 'onyx' | 'gepard' | 'rattler' | 'hornet' | 'squall' | 'locust' | 'kodiak' | 'caracal'
       'TRACER' -> val: 'COBALT' | 'TEAL' | 'SIGNAL' | 'VIOLET' | 'EMERALD'
       'CHARM'  -> val: 'DOG_TAG' | 'DICE' | 'BULLET' | 'STAR' | 'BOLT' | 'CROWN'
       'GADGET' -> val: 'grenade' | 'flashbang' | 'smoke'
     uidOnly: '' (खाली रखें तो सब क्लेम कर सकते हैं, या किसी खास खिलाड़ी का UID जैसे 'LA-123456' लिखें)
     active:  true (चालू) | false (बंद)
     ===================================================================== */
  const GIFT_CODES = {
    'LASER500':  { type: 'COINS',  val: 500,         label: '500 Golden C Tokens', active: true,  uidOnly: '' },
    'VIPER1000': { type: 'COINS',  val: 1000,        label: '1000 Golden C Tokens', active: true, uidOnly: '' },
    'LAVA2026':  { type: 'SKIN',   val: 'LAVA_CORE', label: 'LAVA CORE Gun Skin',  active: true,  uidOnly: '' },
    'KODIAKPRO': { type: 'WEAPON', val: 'kodiak',    label: 'KODIAK Assault Rifle', active: false, uidOnly: '' }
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

    // Check UID lock if set for a specific player
    if (entry.uidOnly) {
      const myUid = (typeof LW.getUID === 'function' ? LW.getUID() : (LW.state.uid || LW.state.id || '')).toUpperCase();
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

    // Grant Reward to exact destination (Coins / Armory / Looks)
    let grantRes = { duplicate: false, bonusCoins: 0 };
    if (typeof LW.grantReward === 'function') {
      grantRes = LW.grantReward({ type: entry.type, val: entry.val }) || grantRes;
    } else if (entry.type === 'COINS' && typeof LW.addCoins === 'function') {
      LW.addCoins(Number(entry.val) || 0);
    }

    LW.state.claimedGifts.push(code);
    saveDeviceClaim(code);
    if (typeof LW.save === 'function') LW.save();

    let destMsg = '';
    if (entry.type === 'COINS') {
      destMsg = '+' + entry.val + ' Golden C टोकन आपके बैलेंस में जुड़ गए!';
    } else if (grantRes.duplicate) {
      destMsg = (entry.label || entry.val) + ' पहले से मौजूद था, इसलिए +' + (grantRes.bonusCoins || 100) + ' C बोनस मिल गए!';
    } else if (entry.type === 'WEAPON') {
      destMsg = 'बधाई हो! ' + (entry.label || entry.val) + ' आपकी ARMORY में अनलॉक हो गई!';
    } else if (entry.type === 'SKIN') {
      destMsg = 'बधाई हो! ' + (entry.label || entry.val) + ' स्किन LOOKS → FINISHES में अनलॉक हो गई!';
    } else if (entry.type === 'TRACER') {
      destMsg = 'बधाई हो! ' + (entry.label || entry.val) + ' लेज़र LOOKS → TRACERS में अनलॉक हो गया!';
    } else if (entry.type === 'CHARM') {
      destMsg = 'बधाई हो! ' + (entry.label || entry.val) + ' चार्म LOOKS → CHARMS में अनलॉक हो गया!';
    } else if (entry.type === 'GADGET') {
      destMsg = 'बधाई हो! ' + (entry.label || entry.val) + ' ARMORY → FIELD KIT में अनलॉक हो गया!';
    }

    return {
      ok: true,
      code: code,
      title: 'GIFT CLAIMED!',
      msg: destMsg,
      type: entry.type,
      val: entry.val
    };
  }

  window.LW = window.LW || {};
  window.LW.giftCodes = {
    CODES: GIFT_CODES,
    redeem: redeem
  };
})();