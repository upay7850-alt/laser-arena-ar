/* gift_codes.js - Laser Arena AR v4.0.0 (Server-Verified Anti-Cheat Gift Codes via Supabase claim_gift_code RPC + Immediate Cloud Save) */
(function () {
  const DEVICE_CLAIM_KEY = 'lw_gift_device_claims_v1';
  const VAULT_TYPES = { DRESS: 'OUTFIT', SHIRT: 'SHIRT', PANT: 'PANT', MASK: 'MASK', HAIR: 'HAIR', EMOTE: 'EMOTE' };

  /* स्थानीय संदर्भ सूची (मुख्य वेरिफिकेशन Supabase की gift_codes टेबल व claim_gift_code RPC से होती है) */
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

  async function redeem(rawCode) {
    const code = normalizeCode(rawCode);
    if (!code) {
      return { ok: false, title: 'GIFT CODE', msg: 'कृपया पहले सही Gift Code डालें!' };
    }

    const LW = window.LW;
    if (!LW || !LW.state) {
      return { ok: false, title: 'ERROR', msg: 'गेम डेटा लोड नहीं हुआ, कृपया दोबारा कोशिश करें।' };
    }

    const localMeta = GIFT_CODES[code] || null;
    if (localMeta && localMeta.uidOnly) {
      const myUid = String(typeof LW.getUID === 'function' ? LW.getUID() : (LW.state.uid || LW.state.id || '')).trim().toUpperCase();
      if (myUid !== String(localMeta.uidOnly).trim().toUpperCase()) {
        return { ok: false, title: 'RESTRICTED', msg: 'यह Gift Code केवल खास UID (' + localMeta.uidOnly + ') के लिए है।' };
      }
    }

    const B = LW.backend;
    if (B && typeof B.isConfigured === 'function' && B.isConfigured()) {
      if (typeof B.isSignedIn === 'function' && !B.isSignedIn()) {
        return {
          ok: false,
          title: 'GOOGLE LOGIN REQUIRED',
          msg: 'Gift Code क्लेम करने के लिए पहले Settings → ACCOUNT से Google लॉगिन करें!'
        };
      }

      const rpcRes = await B.claimGiftCode(code);
      if (!rpcRes || !rpcRes.ok) {
        const reason = rpcRes && rpcRes.reason ? rpcRes.reason : 'INVALID_CODE';
        if (reason === 'AUTH_REQUIRED') {
          return { ok: false, title: 'LOGIN REQUIRED', msg: 'कृपया पहले Google से लॉगिन करें!' };
        }
        if (reason === 'ALREADY_CLAIMED') {
          if (!Array.isArray(LW.state.claimedGifts)) LW.state.claimedGifts = [];
          if (LW.state.claimedGifts.indexOf(code) === -1) {
            LW.state.claimedGifts.push(code);
            if (typeof LW.save === 'function') LW.save(true);
          }
          return { ok: false, title: 'ALREADY CLAIMED', msg: 'आप यह Gift Code अपने इस Google खाते पर पहले ही क्लेम कर चुके हैं!' };
        }
        if (reason === 'EXPIRED') {
          return { ok: false, title: 'EXPIRED CODE', msg: 'यह Gift Code बंद हो चुका है।' };
        }
        if (reason === 'NETWORK') {
          return { ok: false, title: 'NETWORK ERROR', msg: 'सर्वर से संपर्क नहीं हो पाया, इंटरनेट जांचकर दोबारा कोशिश करें।' };
        }
        return { ok: false, title: 'INVALID CODE', msg: 'यह Gift Code गलत है या उपलब्ध नहीं है।' };
      }

      const rawType = String(rpcRes.reward_type || (localMeta && localMeta.type) || '').trim().toUpperCase();
      const type = rawType === 'FINISH' ? 'SKIN' : rawType;
      const val = (rpcRes.reward_val !== undefined && rpcRes.reward_val !== null)
        ? (type === 'COINS' ? Number(rpcRes.reward_val) : String(rpcRes.reward_val))
        : (localMeta && localMeta.val);
      const lbl = rpcRes.label || (localMeta && localMeta.label) || String(val);

      return applyRewardAndSave(LW, code, type, val, lbl, true);
    }

    // ऑफ़लाइन फ़ॉलबैक (केवल जब बैकएंड कॉन्फ़िगर न हो)
    if (!localMeta || !localMeta.active) {
      return { ok: false, title: 'INVALID CODE', msg: 'यह Gift Code गलत है या बंद हो चुका है।' };
    }

    if (!Array.isArray(LW.state.claimedGifts)) LW.state.claimedGifts = [];
    const devClaims = getDeviceClaims();
    if (LW.state.claimedGifts.indexOf(code) !== -1 || devClaims.indexOf(code) !== -1) {
      return { ok: false, title: 'ALREADY CLAIMED', msg: 'आप यह Gift Code पहले ही क्लेम कर चुके हैं!' };
    }

    const type = String(localMeta.type || '').trim().toUpperCase();
    const lbl = localMeta.label || localMeta.val;
    return applyRewardAndSave(LW, code, type, localMeta.val, lbl, false);
  }

  async function applyRewardAndSave(LW, code, type, val, lbl, pushCloudNow) {
    if (!Array.isArray(LW.state.claimedGifts)) LW.state.claimedGifts = [];
    let grantRes = { ok: true, duplicate: false, bonusCoins: 0 };

    if (VAULT_TYPES[type]) {
      if (LW.vault && typeof LW.vault.isUnlocked === 'function' && LW.vault.isUnlocked(type, val)) {
        grantRes = { ok: true, duplicate: true, bonusCoins: 100 };
        addBonusCoins(LW, 100);
      } else if (LW.vault && typeof LW.vault.unlockItem === 'function') {
        const unlockedOk = LW.vault.unlockItem(type, val);
        grantRes = { ok: unlockedOk !== false, duplicate: false, bonusCoins: 0 };
        try {
          window.dispatchEvent(new CustomEvent('lw:vault-updated', { detail: { category: type, id: val } }));
        } catch (e) {}
      } else if (typeof LW.grantReward === 'function') {
        grantRes = LW.grantReward({ type: type, id: val, val: val }) || { ok: false };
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
      grantRes = LW.grantReward({ type: type, val: val, id: val }) || { ok: false };
    } else if (type === 'COINS') {
      addBonusCoins(LW, Number(val) || 0);
    }

    if (grantRes && grantRes.ok === false) {
      return { ok: false, title: 'REWARD ERROR', msg: 'यह इनाम अभी उपलब्ध नहीं है, कृपया बाद में प्रयास करें।' };
    }

    if (LW.state.claimedGifts.indexOf(code) === -1) LW.state.claimedGifts.push(code);
    saveDeviceClaim(code);

    if (typeof LW.save === 'function') LW.save(true);
    if (pushCloudNow && LW.backend && typeof LW.backend.pushCloudStateNow === 'function' && typeof LW.exportState === 'function') {
      await LW.backend.pushCloudStateNow(LW.exportState());
    }
    if (type === 'COINS' || grantRes.duplicate) emitCoinUpdate(LW);

    let destMsg = '';
    if (type === 'COINS') {
      destMsg = '+' + val + ' Golden C टोकन आपके बैलेंस में जुड़ गए!';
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
      val: val
    };
  }

  window.LW = window.LW || {};
  window.LW.giftCodes = {
    CODES: GIFT_CODES,
    redeem: redeem
  };
})();