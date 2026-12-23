/* vault_v2.js - Laser Arena AR v3.8 (Real Soldier Vault: Emotes Active + Skins Coming Soon, Zero Plastic Clothes, Backward-Safe API) */
(function () {
  const CATEGORIES = ['DRESS', 'SHIRT', 'PANT', 'MASK', 'HAIR', 'EMOTE'];
  // UI टैब में केवल EMOTE (सक्रिय) और SKINS (असली वर्दी / जल्द आ रहा है) दिखेंगे
  const UI_TABS = ['EMOTE', 'SKINS'];

  const CAT_LABELS = {
    DRESS: 'OUTFIT',
    SHIRT: 'SHIRT',
    PANT: 'PANT',
    MASK: 'MASK',
    HAIR: 'HAIR',
    EMOTE: 'EMOTE',
    SKINS: 'SOLDIER'
  };

  const THEME_LABELS = {
    BEACH: 'BEACH',
    ADVENTURE: 'EXPLORER',
    DESERT: 'DESERT',
    STREET: 'STREET',
    TACTICAL: 'TACTICAL'
  };

  const RARITY_COLORS = {
    COMMON: '#64748b',
    UNCOMMON: '#16a34a',
    RARE: '#0284c7',
    EPIC: '#9333ea',
    LEGENDARY: '#d97706',
    MYTHIC: '#dc2626'
  };

  // पुराने सेव डेटा व Light Pass रिवॉर्ड रेफ़रेंस टूटने से बचाने के लिए कैटलॉग मेमोरी में सुरक्षित रखा गया है
  const VAULT_CATALOG = {
    SHIRT: [
      { id: 'SHIRT_DEFAULT', name: 'Basic Tee', free: true, price: 0, theme: 'STREET', rarity: 'COMMON', color: '#475569', accent: '#94a3b8', pattern: 'solid', vest: false },
      { id: 'SHIRT_BEACH_BREEZE', name: 'Island Breeze', free: true, price: 0, theme: 'BEACH', rarity: 'UNCOMMON', color: '#0ea5a4', accent: '#fb7185', pattern: 'tropical', vest: false },
      { id: 'SHIRT_DESERT_SCOUT', name: 'Dune Scout', price: 180, theme: 'DESERT', rarity: 'UNCOMMON', color: '#c2a375', accent: '#785a32', pattern: 'stripe', vest: true },
      { id: 'SHIRT_EXPLORER_JACKET', name: 'Trail Explorer', price: 260, theme: 'ADVENTURE', rarity: 'RARE', color: '#4d6b3f', accent: '#d6c196', pattern: 'camo', vest: true },
      { id: 'SHIRT_STREET_HOOD', name: 'Urban Bolt', price: 300, theme: 'STREET', rarity: 'RARE', color: '#1e293b', accent: '#f59e0b', pattern: 'stripe', vest: false },
      { id: 'SHIRT_TAC_OPS', name: 'Strike Vest', price: 380, theme: 'TACTICAL', rarity: 'EPIC', color: '#1f2d3d', accent: '#38bdf8', pattern: 'grid', vest: true },
      { id: 'SHIRT_LP_SUNRISE', name: 'Palm Wave', passOnly: true, passLabel: 'LIGHT PASS T04', theme: 'BEACH', rarity: 'RARE', color: '#f97316', accent: '#fef08a', pattern: 'sunset', vest: false }
    ],

    PANT: [
      { id: 'PANT_DEFAULT', name: 'Cargo Dark', free: true, price: 0, theme: 'TACTICAL', rarity: 'COMMON', color: '#1f2937', accent: '#4b5563', belt: '#111827', shoeColor: '#0f172a', pattern: 'solid' },
      { id: 'PANT_BEACH_SHORTS', name: 'Board Shorts', free: true, price: 0, theme: 'BEACH', rarity: 'UNCOMMON', color: '#0284c7', accent: '#f8fafc', belt: '#e2e8f0', shoeColor: '#d97706', pattern: 'stripe' },
      { id: 'PANT_DESERT_CARGO', name: 'Sand Cargo', price: 160, theme: 'DESERT', rarity: 'UNCOMMON', color: '#a8895c', accent: '#6b4f2a', belt: '#5c4033', shoeColor: '#453220', pattern: 'camo' },
      { id: 'PANT_ADV_HIKER', name: 'Ridge Hiker', price: 240, theme: 'ADVENTURE', rarity: 'RARE', color: '#5c4a38', accent: '#84cc16', belt: '#3f2e21', shoeColor: '#292524', pattern: 'solid' },
      { id: 'PANT_STREET_JOGGER', name: 'Metro Jogger', price: 280, theme: 'STREET', rarity: 'RARE', color: '#111827', accent: '#22d3ee', belt: '#334155', shoeColor: '#e2e8f0', pattern: 'stripe' },
      { id: 'PANT_TAC_STEALTH', name: 'Shadow Tact', price: 360, theme: 'TACTICAL', rarity: 'EPIC', color: '#0f172a', accent: '#64748b', belt: '#1e293b', shoeColor: '#020617', pattern: 'grid' },
      { id: 'PANT_LP_DUNE', name: 'Canyon Trek', passOnly: true, passLabel: 'LIGHT PASS T10', theme: 'ADVENTURE', rarity: 'RARE', color: '#9a5b32', accent: '#bef264', belt: '#4a2f1d', shoeColor: '#292524', pattern: 'camo' }
    ],

    DRESS: [
      { id: 'DRESS_BEACH_CAPTAIN', name: 'Coral Captain', price: 420, theme: 'BEACH', rarity: 'RARE', shirtColor: '#f8fafc', shirtAccent: '#0d9488', pantColor: '#0369a1', pantAccent: '#fde68a', belt: '#b45309', shoeColor: '#f1f5f9', pattern: 'tropical', vest: false },
      { id: 'DRESS_ADV_NOMAD', name: 'Jungle Nomad', price: 480, theme: 'ADVENTURE', rarity: 'RARE', shirtColor: '#4b6043', shirtAccent: '#d4b483', pantColor: '#5c4d3c', pantAccent: '#3f6212', belt: '#3e2723', shoeColor: '#2e241b', pattern: 'camo', vest: true },
      { id: 'DRESS_DESERT_RAIDER', name: 'Dune Raider', price: 540, theme: 'DESERT', rarity: 'EPIC', shirtColor: '#c9a66b', shirtAccent: '#7c2d12', pantColor: '#8d6e47', pantAccent: '#f59e0b', belt: '#451a03', shoeColor: '#3b2416', pattern: 'stripe', vest: true },
      { id: 'DRESS_STREET_ACE', name: 'Street Ace', price: 600, theme: 'STREET', rarity: 'EPIC', shirtColor: '#dc2626', shirtAccent: '#f8fafc', pantColor: '#111827', pantAccent: '#ef4444', belt: '#e2e8f0', shoeColor: '#dc2626', pattern: 'stripe', vest: false },
      { id: 'DRESS_TAC_SPEC', name: 'Apex Spec-Ops', price: 720, theme: 'TACTICAL', rarity: 'LEGENDARY', shirtColor: '#1e293b', shirtAccent: '#38bdf8', pantColor: '#0f172a', pantAccent: '#0ea5e9', belt: '#334155', shoeColor: '#090d16', pattern: 'grid', vest: true },
      { id: 'DRESS_LP_HORIZON', name: 'Sunset Voyager', passOnly: true, passLabel: 'LIGHT PASS T20', theme: 'BEACH', rarity: 'LEGENDARY', shirtColor: '#0f2942', shirtAccent: '#facc15', pantColor: '#164e63', pantAccent: '#fb7185', belt: '#d97706', shoeColor: '#f8fafc', pattern: 'sunset', vest: true }
    ],

    MASK: [
      { id: 'MASK_NONE', name: 'No Mask', free: true, price: 0, theme: 'STREET', rarity: 'COMMON', style: 'none', color: 'transparent', accent: 'transparent' },
      { id: 'MASK_BANDANA_SAND', name: 'Sand Bandana', price: 140, theme: 'DESERT', rarity: 'UNCOMMON', style: 'bandana', color: '#c2a375', accent: '#7c2d12' },
      { id: 'MASK_SHADES_BEACH', name: 'Sunset Shades', price: 180, theme: 'BEACH', rarity: 'UNCOMMON', style: 'shades', color: '#0f172a', accent: '#fb923c' },
      { id: 'MASK_GOGGLES_ADV', name: 'Trail Goggles', price: 220, theme: 'ADVENTURE', rarity: 'RARE', style: 'goggles', color: '#5c4033', accent: '#38bdf8' },
      { id: 'MASK_HALF_TAC', name: 'Kevlar Half', price: 300, theme: 'TACTICAL', rarity: 'RARE', style: 'half', color: '#1e293b', accent: '#64748b' },
      { id: 'MASK_VISOR_STREET', name: 'Pulse Visor', price: 340, theme: 'STREET', rarity: 'EPIC', style: 'visor', color: '#0f172a', accent: '#22d3ee', glow: true },
      { id: 'MASK_LP_PHANTOM', name: 'Reef Respirator', passOnly: true, passLabel: 'LIGHT PASS T16', theme: 'TACTICAL', rarity: 'EPIC', style: 'half', color: '#0b2538', accent: '#2dd4bf', glow: true }
    ],

    HAIR: [
      { id: 'HAIR_DEFAULT', name: 'Short Crop', free: true, price: 0, theme: 'TACTICAL', rarity: 'COMMON', style: 'crop', color: '#27201b', highlight: '#45382e' },
      { id: 'HAIR_BEACH_WAVE', name: 'Surfer Wave', price: 160, theme: 'BEACH', rarity: 'UNCOMMON', style: 'wave', color: '#a16207', highlight: '#facc15' },
      { id: 'HAIR_ADV_HAT', name: 'Safari Cap', price: 220, theme: 'ADVENTURE', rarity: 'RARE', style: 'hat', color: '#5f6f47', highlight: '#c2a375' },
      { id: 'HAIR_STREET_SPIKE', name: 'Street Spike', price: 240, theme: 'STREET', rarity: 'RARE', style: 'spike', color: '#18181b', highlight: '#38bdf8' },
      { id: 'HAIR_DESERT_WRAP', name: 'Dune Hood', price: 280, theme: 'DESERT', rarity: 'RARE', style: 'hood', color: '#b59461', highlight: '#6b4f2a' },
      { id: 'HAIR_TAC_HELMET', name: 'Ops Helmet', price: 340, theme: 'TACTICAL', rarity: 'EPIC', style: 'helmet', color: '#24303f', highlight: '#64748b' },
      { id: 'HAIR_LP_CREST', name: 'Solar Crest', passOnly: true, passLabel: 'LIGHT PASS T28', theme: 'STREET', rarity: 'LEGENDARY', style: 'spike', color: '#1e1b2e', highlight: '#f59e0b' }
    ],

    EMOTE: [
      { id: 'EMOTE_1', name: 'Wave Salute', free: true, price: 0, slot: 1, glb: 'models/emote1.glb', theme: 'BEACH', rarity: 'COMMON', icon: '👋' },
      { id: 'EMOTE_2', name: 'Tactical Taunt', price: 250, slot: 2, glb: 'models/emote2.glb', theme: 'STREET', rarity: 'RARE', icon: '🔥' },
      { id: 'EMOTE_3', name: 'Victory Pose', price: 350, slot: 3, glb: 'models/emote3.glb', theme: 'ADVENTURE', rarity: 'EPIC', icon: '🏆' }
      // 4th इमोट जोड़ने के लिए बस नीचे एक लाइन अनकमेंट करें:
      // { id: 'EMOTE_4', name: 'Arena Dance', price: 400, slot: 4, glb: 'models/emote4.glb', theme: 'TACTICAL', rarity: 'LEGENDARY', icon: '💃' }
    ]
  };

  // light_pass.js (30-Tier) के लिए 5 रिवॉर्ड IDs सुरक्षित
  const LIGHT_PASS_VAULT_IDS = {
    SHIRT: 'SHIRT_LP_SUNRISE',
    PANT: 'PANT_LP_DUNE',
    MASK: 'MASK_LP_PHANTOM',
    DRESS: 'DRESS_LP_HORIZON',
    HAIR: 'HAIR_LP_CREST'
  };

  let activeTab = 'EMOTE';
  let previewItem = null;
  let previewCtrl = null;
  let modalEl = null;

  function getState() {
    return (window.LW && window.LW.state) ? window.LW.state : null;
  }

  function isHI() {
    const s = getState();
    return !!(s && s.lang === 'hi');
  }

  function saveStateSafe() {
    if (window.LW && typeof window.LW.saveState === 'function') {
      try { window.LW.saveState(); } catch (e) {}
    }
  }

  function toast(msg) {
    if (window.LW && typeof window.LW.showToast === 'function') {
      window.LW.showToast(msg);
      return;
    }
    const old = document.getElementById('lw-vault-toast');
    if (old) old.remove();
    const d = document.createElement('div');
    d.id = 'lw-vault-toast';
    d.textContent = msg;
    d.style.cssText = 'position:fixed;bottom:18%;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.94);color:#f8fafc;border:1px solid #38bdf8;padding:8px 16px;border-radius:10px;font:700 12px/1.3 sans-serif;z-index:99999;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.remove(); }, 2000);
  }

  function sfxUI(kind) {
    if (window.LW && window.LW.sfx && typeof window.LW.sfx.playUI === 'function') {
      window.LW.sfx.playUI(kind);
    }
  }

  function getItems(cat) {
    return VAULT_CATALOG[String(cat || '').toUpperCase()] || [];
  }

  function findItem(arg1, arg2) {
    if (arg2 !== undefined) {
      const cat = String(arg1 || '').toUpperCase();
      const id = String(arg2 || '');
      const list = VAULT_CATALOG[cat] || [];
      const hit = list.find(function (x) { return x.id === id; });
      return hit ? Object.assign({ category: cat }, hit) : null;
    }
    const targetId = String(arg1 || '');
    for (let i = 0; i < CATEGORIES.length; i++) {
      const c = CATEGORIES[i];
      const hit = VAULT_CATALOG[c].find(function (x) { return x.id === targetId; });
      if (hit) return Object.assign({ category: c }, hit);
    }
    return null;
  }

  // v3.8: Store में केवल सक्रिय EMOTE आइटम ही बेचने के लिए दिखाएँ (प्लास्टिक कपड़े बंद हैं)
  function getAllStoreItems() {
    const out = [];
    VAULT_CATALOG.EMOTE.forEach(function (it) {
      if (!it.free && !it.passOnly && it.price > 0) {
        out.push(Object.assign({ category: 'EMOTE' }, it));
      }
    });
    return out;
  }

  function ensureUnlockedContainer(st) {
    if (!st.unlockedVault || typeof st.unlockedVault !== 'object') {
      st.unlockedVault = { DRESS: [], SHIRT: [], PANT: [], MASK: [], HAIR: [], EMOTE: [] };
    }
    if (!Array.isArray(st.unlockedVault)) {
      CATEGORIES.forEach(function (c) {
        if (!Array.isArray(st.unlockedVault[c])) st.unlockedVault[c] = [];
      });
    }
  }

  function ensureEquippedContainer(st) {
    if (!st.equippedVault || typeof st.equippedVault !== 'object') {
      st.equippedVault = {
        DRESS: '',
        SHIRT: 'SHIRT_DEFAULT',
        PANT: 'PANT_DEFAULT',
        MASK: 'MASK_NONE',
        HAIR: 'HAIR_DEFAULT',
        EMOTE: 'EMOTE_1'
      };
    }
  }

  function isUnlocked(cat, id) {
    const c = String(cat || '').toUpperCase();
    const item = findItem(c, id);
    if (!item) return false;
    if (item.free) return true;

    const st = getState();
    if (!st || !st.unlockedVault) return false;
    if (Array.isArray(st.unlockedVault)) {
      return st.unlockedVault.indexOf(item.id) >= 0;
    }
    const bucket = st.unlockedVault[c];
    return Array.isArray(bucket) && bucket.indexOf(item.id) >= 0;
  }

  function unlockItem(cat, id) {
    const item = findItem(cat, id);
    if (!item) return false;
    const c = item.category;
    const st = getState();
    if (!st) return false;

    if (window.LW && typeof window.LW.grantReward === 'function') {
      try {
        window.LW.grantReward({ type: c, id: item.id, slot: c });
        saveStateSafe();
        return true;
      } catch (e) {}
    }

    ensureUnlockedContainer(st);
    if (Array.isArray(st.unlockedVault)) {
      if (st.unlockedVault.indexOf(item.id) < 0) st.unlockedVault.push(item.id);
    } else if (st.unlockedVault[c].indexOf(item.id) < 0) {
      st.unlockedVault[c].push(item.id);
    }
    saveStateSafe();
    return true;
  }

  function equipItem(cat, id) {
    const item = findItem(cat, id);
    if (!item) return false;
    const c = item.category;
    if (!isUnlocked(c, item.id)) return false;

    const st = getState();
    if (!st) return false;

    if (window.LW && typeof window.LW.equipVaultItem === 'function') {
      try { window.LW.equipVaultItem(c, item.id); } catch (e) {}
    }

    ensureEquippedContainer(st);
    if (c === 'DRESS') {
      st.equippedVault.DRESS = item.id;
    } else if (c === 'SHIRT' || c === 'PANT') {
      st.equippedVault.DRESS = '';
      st.equippedVault[c] = item.id;
    } else {
      st.equippedVault[c] = item.id;
    }
    saveStateSafe();

    try {
      window.dispatchEvent(new CustomEvent('lw:vault-updated', { detail: { category: c, id: item.id } }));
    } catch (e) {}
    return true;
  }

  function buyItem(cat, id) {
    const item = findItem(cat, id);
    if (!item) return { ok: false, reason: 'missing' };
    const c = item.category;
    if (isUnlocked(c, item.id)) return { ok: true, already: true };
    if (item.passOnly || !item.price || item.price <= 0) return { ok: false, reason: 'pass' };

    const st = getState();
    if (!st) return { ok: false, reason: 'state' };
    const coins = Number(st.coins || 0);
    if (coins < item.price) {
      sfxUI('locked');
      toast(isHI() ? ('और C टोकन चाहिए! (' + item.price + ' C)') : ('Need ' + item.price + ' C tokens!'));
      return { ok: false, reason: 'coins' };
    }

    st.coins = coins - item.price;
    unlockItem(c, item.id);
    equipItem(c, item.id);
    sfxUI('buy');
    toast(isHI() ? (item.name + ' अनलॉक व सेट हो गया!') : (item.name + ' unlocked & equipped!'));

    try {
      window.dispatchEvent(new CustomEvent('lw:coins-updated', { detail: { coins: st.coins } }));
    } catch (e) {}
    return { ok: true, coins: st.coins };
  }

  function getRawEquipped() {
    let raw = null;
    if (window.LW && typeof window.LW.getVaultLoadout === 'function') {
      try { raw = window.LW.getVaultLoadout(); } catch (e) {}
    }
    const st = getState();
    if (!raw && st && st.equippedVault) raw = st.equippedVault;
    return {
      DRESS: (raw && raw.DRESS) || '',
      SHIRT: (raw && raw.SHIRT) || 'SHIRT_DEFAULT',
      PANT: (raw && raw.PANT) || 'PANT_DEFAULT',
      MASK: (raw && raw.MASK) || 'MASK_NONE',
      HAIR: (raw && raw.HAIR) || 'HAIR_DEFAULT',
      EMOTE: (raw && raw.EMOTE) || 'EMOTE_1'
    };
  }

  // lobby_char3d.js व PeerJS सिंक के लिए रिज़ॉल्व्ड लोडआउट (असली फौजी वर्दी सक्रिय, कपड़े बंद)
  function getLoadout(override) {
    const eq = Object.assign({}, getRawEquipped(), override || {});
    const dressObj = eq.DRESS ? findItem('DRESS', eq.DRESS) : null;
    const shirtObj = findItem('SHIRT', eq.SHIRT) || VAULT_CATALOG.SHIRT[0];
    const pantObj = findItem('PANT', eq.PANT) || VAULT_CATALOG.PANT[0];
    const maskObj = findItem('MASK', eq.MASK) || VAULT_CATALOG.MASK[0];
    const hairObj = findItem('HAIR', eq.HAIR) || VAULT_CATALOG.HAIR[0];
    const emoteObj = findItem('EMOTE', eq.EMOTE) || VAULT_CATALOG.EMOTE[0];

    return {
      ids: eq,
      DRESS: dressObj,
      SHIRT: shirtObj,
      PANT: pantObj,
      MASK: maskObj,
      HAIR: hairObj,
      EMOTE: emoteObj,
      tintColor: null,
      visual: {
        realSoldierOnly: true,
        mask: maskObj,
        hair: hairObj
      }
    };
  }

  function getEquippedEmotes() {
    return VAULT_CATALOG.EMOTE.slice(0, 4).map(function (em) {
      return Object.assign({}, em, {
        unlocked: isUnlocked('EMOTE', em.id)
      });
    });
  }

  function getItemArtHTML(cat, item) {
    const it = (typeof item === 'string') ? findItem(cat, item) : item;
    if (!it) return '';
    const c = String(cat || it.category || 'EMOTE').toUpperCase();

    if (c === 'EMOTE') {
      return '<div style="font-size:32px;line-height:1;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.45));">' + (it.icon || '🕺') + '</div>';
    }
    if (c === 'DRESS') {
      return '<svg viewBox="0 0 64 74" width="54" height="62">' +
        '<path d="M18,12 L26,8 L38,8 L46,12 L56,24 L48,30 L43,24 L43,40 L21,40 L21,24 L16,30 L8,24 Z" fill="' + it.shirtColor + '" stroke="' + it.shirtAccent + '" stroke-width="2"/>' +
        '<rect x="21" y="38" width="22" height="5" fill="' + (it.belt || '#111827') + '"/>' +
        '<path d="M21,43 L43,43 L45,70 L34,70 L32,54 L30,70 L19,70 Z" fill="' + it.pantColor + '" stroke="' + it.pantAccent + '" stroke-width="1.6"/>' +
        '</svg>';
    }
    if (c === 'SHIRT') {
      return '<svg viewBox="0 0 64 56" width="56" height="48">' +
        '<path d="M16,10 L26,6 L38,6 L48,10 L59,24 L50,32 L45,25 L45,50 L19,50 L19,25 L14,32 L5,24 Z" fill="' + it.color + '" stroke="' + it.accent + '" stroke-width="2.2"/>' +
        (it.vest ? '<rect x="23" y="16" width="18" height="24" rx="2" fill="rgba(0,0,0,0.32)" stroke="' + it.accent + '" stroke-width="1.2"/>' : '<line x1="20" y1="28" x2="44" y2="28" stroke="' + it.accent + '" stroke-width="3"/>') +
        '</svg>';
    }
    if (c === 'PANT') {
      return '<svg viewBox="0 0 64 62" width="52" height="50">' +
        '<rect x="17" y="4" width="30" height="7" rx="2" fill="' + (it.belt || '#111827') + '"/>' +
        '<path d="M17,11 L47,11 L50,56 L36,56 L32,29 L28,56 L14,56 Z" fill="' + it.color + '" stroke="' + it.accent + '" stroke-width="2"/>' +
        '</svg>';
    }
    if (c === 'MASK') {
      if (it.style === 'none') {
        return '<div style="font-size:11px;font-weight:800;color:#94a3b8;letter-spacing:0.5px;">NONE</div>';
      }
      if (it.style === 'shades' || it.style === 'goggles' || it.style === 'visor') {
        return '<svg viewBox="0 0 64 38" width="56" height="32">' +
          '<rect x="6" y="10" width="23" height="16" rx="5" fill="' + it.color + '" stroke="' + it.accent + '" stroke-width="2.2"/>' +
          '<rect x="35" y="10" width="23" height="16" rx="5" fill="' + it.color + '" stroke="' + it.accent + '" stroke-width="2.2"/>' +
          '<line x1="29" y1="16" x2="35" y2="16" stroke="' + it.accent + '" stroke-width="2.5"/>' +
          '</svg>';
      }
      return '<svg viewBox="0 0 64 44" width="54" height="36">' +
        '<path d="M10,10 Q32,2 54,10 L48,32 Q32,42 16,32 Z" fill="' + it.color + '" stroke="' + it.accent + '" stroke-width="2.2"/>' +
        '<line x1="20" y1="20" x2="44" y2="20" stroke="' + it.accent + '" stroke-width="1.8"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 64 52" width="54" height="44">' +
      '<path d="M14,34 C12,16 22,6 32,6 C42,6 52,16 50,34 L44,30 C42,20 22,20 20,30 Z" fill="' + it.color + '" stroke="' + (it.highlight || '#94a3b8') + '" stroke-width="2"/>' +
      (it.style === 'hat' ? '<ellipse cx="32" cy="34" rx="26" ry="5" fill="' + (it.highlight || '#c2a375') + '"/>' : '') +
      '</svg>';
  }

  function updateActionUI() {
    if (!modalEl) return;
    const coinEl = modalEl.querySelector('.lw-vault-coins');
    const st = getState();
    if (coinEl) coinEl.textContent = (st ? Number(st.coins || 0) : 0) + ' C';

    const nameEl = modalEl.querySelector('.lw-vault-prev-name');
    const tagEl = modalEl.querySelector('.lw-vault-prev-tag');
    const btn = modalEl.querySelector('.lw-vault-action-btn');
    if (!btn) return;

    if (activeTab === 'SKINS') {
      if (nameEl) nameEl.textContent = 'SWAT ALPHA';
      if (tagEl) tagEl.textContent = isHI() ? 'असली वर्दी सक्रिय' : 'DEFAULT REAL SOLDIER';
      btn.className = 'lw-vault-action-btn is-equipped';
      btn.textContent = isHI() ? 'सक्रिय' : 'ACTIVE';
      btn.disabled = true;
      return;
    }

    if (!previewItem) return;
    if (nameEl) nameEl.textContent = previewItem.name;
    if (tagEl) tagEl.textContent = 'EMOTE • ' + (previewItem.rarity || 'COMMON');

    const unlocked = isUnlocked('EMOTE', previewItem.id);
    const eq = getRawEquipped();
    const isEq = (eq.EMOTE === previewItem.id);

    btn.className = 'lw-vault-action-btn';
    if (isEq) {
      btn.textContent = isHI() ? 'लगा हुआ' : 'EQUIPPED';
      btn.classList.add('is-equipped');
      btn.disabled = true;
    } else if (unlocked) {
      btn.textContent = isHI() ? 'लगाएँ' : 'EQUIP';
      btn.classList.add('is-equip');
      btn.disabled = false;
    } else if (previewItem.passOnly) {
      btn.textContent = previewItem.passLabel || 'LIGHT PASS';
      btn.classList.add('is-pass');
      btn.disabled = true;
    } else {
      btn.textContent = (isHI() ? 'खरीदें ' : 'BUY ') + previewItem.price + ' C';
      btn.classList.add('is-buy');
      btn.disabled = false;
    }
  }

  function updateGridSelectionWithoutRebuild() {
    if (!modalEl || activeTab !== 'EMOTE') return;
    const eq = getRawEquipped();
    modalEl.querySelectorAll('.lw-vault-card').forEach(function (card) {
      const cid = card.getAttribute('data-vid');
      const item = findItem('EMOTE', cid);
      if (!item) return;

      card.classList.toggle('is-selected', !!(previewItem && previewItem.id === cid));
      const unlocked = isUnlocked('EMOTE', cid);
      const isEq = (eq.EMOTE === cid);
      card.classList.toggle('is-locked', !unlocked);

      const badge = card.querySelector('.lw-vault-badge');
      if (badge) {
        if (isEq) {
          badge.textContent = 'ON';
          badge.style.background = '#16a34a';
        } else if (item.free) {
          badge.textContent = 'FREE';
          badge.style.background = '#0284c7';
        } else if (unlocked) {
          badge.textContent = 'OWNED';
          badge.style.background = '#334155';
        } else {
          badge.textContent = item.price + ' C';
          badge.style.background = '#9333ea';
        }
      }
    });
  }

  function sync3DPreview(item) {
    if (!modalEl) return;
    const stage = modalEl.querySelector('.lw-vault-stage');
    if (!stage) return;

    const previewLoadout = getLoadout();
    const has3D = window.LW && window.LW.char3d && typeof window.LW.char3d.mountPreview === 'function';

    if (has3D) {
      if (!previewCtrl) {
        previewCtrl = window.LW.char3d.mountPreview(stage, {
          loadout: previewLoadout,
          rotatable: true,
          autoEmote: (item && item.category === 'EMOTE') ? item.id : null
        });
      } else if (item && item.category === 'EMOTE' && typeof previewCtrl.playEmote === 'function') {
        previewCtrl.playEmote(item.id);
      }
    } else {
      const fb = stage.querySelector('.lw-vault-fb');
      if (fb) {
        fb.innerHTML =
          getItemArtHTML(item ? item.category : 'EMOTE', item || previewLoadout.EMOTE) +
          '<div style="font-size:10px;color:#94a3b8;margin-top:8px;letter-spacing:0.6px;">3D PREVIEW LOADING</div>';
      }
    }
  }

  function renderActiveTab() {
    if (!modalEl) return;
    const grid = modalEl.querySelector('.lw-vault-grid');
    if (!grid) return;

    if (activeTab === 'SKINS') {
      grid.style.display = 'flex';
      grid.style.flexDirection = 'column';
      grid.style.justifyContent = 'center';
      grid.style.alignItems = 'center';
      grid.innerHTML =
        '<div style="width:100%;max-width:340px;padding:18px 16px;border-radius:10px;background:#0c1c3a;border:1.5px solid rgba(56,189,248,0.45);text-align:center;">' +
        '  <div style="font-size:34px;margin-bottom:6px;">🪖</div>' +
        '  <div style="font-family:Orbitron,sans-serif;font-size:13px;font-weight:900;color:#38bdf8;letter-spacing:1px;">SWAT ALPHA • ACTIVE</div>' +
        '  <div style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.45;">' +
             (isHI()
               ? 'अभी गेम में असली फौजी वर्दी सक्रिय है। नए कॉम्बैट आउटफिट और स्किन अगले अपडेट में जुड़ेंगे!'
               : 'Real SWAT soldier uniform is currently active. New combat skins & outfits are coming in a future update!') +
        '  </div>' +
        '  <div style="margin-top:10px;display:inline-block;padding:4px 10px;border-radius:999px;background:#0f3d28;border:1px solid #00e676;color:#00e676;font-size:10px;font-weight:900;letter-spacing:0.8px;">' +
             (isHI() ? 'COMING SOON' : 'COMING SOON') +
        '  </div>' +
        '</div>';
      return;
    }

    grid.style.display = 'grid';
    grid.style.flexDirection = '';
    grid.style.justifyContent = '';
    grid.style.alignItems = '';

    const items = getItems('EMOTE');
    const eq = getRawEquipped();
    grid.innerHTML = items.map(function (it) {
      const unlocked = isUnlocked('EMOTE', it.id);
      const isEq = (eq.EMOTE === it.id);
      const isSel = (previewItem && previewItem.id === it.id);
      const rarCol = RARITY_COLORS[it.rarity] || '#64748b';
      const badgeTxt = isEq ? 'ON' : (it.free ? 'FREE' : (unlocked ? 'OWNED' : (it.price + ' C')));
      const badgeBg = isEq ? '#16a34a' : (it.free ? '#0284c7' : (unlocked ? '#334155' : '#9333ea'));

      return (
        '<button type="button" class="lw-vault-card' + (isSel ? ' is-selected' : '') + (!unlocked ? ' is-locked' : '') + '" data-vcat="EMOTE" data-vid="' + it.id + '" style="border-bottom:3px solid ' + rarCol + ';">' +
        '<span class="lw-vault-badge" style="background:' + badgeBg + ';">' + badgeTxt + '</span>' +
        '<div class="lw-vault-art">' + getItemArtHTML('EMOTE', it) + '</div>' +
        '<div class="lw-vault-cname">' + it.name + '</div>' +
        '<div class="lw-vault-ctheme">SLOT ' + (it.slot || 1) + '</div>' +
        '</button>'
      );
    }).join('');

    grid.querySelectorAll('.lw-vault-card').forEach(function (card) {
      card.addEventListener('click', function () {
        const id = card.getAttribute('data-vid');
        const picked = findItem('EMOTE', id);
        if (!picked) return;
        sfxUI('card');
        previewItem = picked;
        updateGridSelectionWithoutRebuild();
        updateActionUI();
        sync3DPreview(picked);
      });
    });
  }

  function closeModal() {
    if (previewCtrl && typeof previewCtrl.destroy === 'function') {
      try { previewCtrl.destroy(); } catch (e) {}
    }
    previewCtrl = null;
    if (modalEl && modalEl.parentNode) modalEl.remove();
    modalEl = null;
  }

  function openModal(initialCat) {
    closeModal();
    const req = String(initialCat || '').toUpperCase();
    // यदि कोई पुराना बटन DRESS/SHIRT/PANT खोले तो साफ़ SOLDIER टैब दिखे, वरना EMOTE
    activeTab = (req === 'DRESS' || req === 'SHIRT' || req === 'PANT' || req === 'MASK' || req === 'HAIR' || req === 'SKINS')
      ? 'SKINS'
      : 'EMOTE';

    const eq = getRawEquipped();
    const emoteList = getItems('EMOTE');
    previewItem = findItem('EMOTE', eq.EMOTE) || (emoteList[0] ? Object.assign({ category: 'EMOTE' }, emoteList[0]) : null);

    modalEl = document.createElement('div');
    modalEl.id = 'lw-vault-modal';
    modalEl.className = 'lw-vault-overlay';
    modalEl.style.backgroundColor = '#040d1f';
    modalEl.innerHTML =
      '<div class="lw-vault-shell">' +
      '  <div class="lw-vault-top">' +
      '    <button type="button" class="lw-vault-back">←</button>' +
      '    <div class="lw-vault-title">VAULT</div>' +
      '    <div class="lw-vault-coins">0 C</div>' +
      '  </div>' +
      '  <div class="lw-vault-body">' +
      '    <div class="lw-vault-preview">' +
      '      <div class="lw-vault-stage"><div class="lw-vault-fb"></div></div>' +
      '      <div class="lw-vault-prev-meta">' +
      '        <div class="lw-vault-prev-name"></div>' +
      '        <div class="lw-vault-prev-tag"></div>' +
      '      </div>' +
      '      <button type="button" class="lw-vault-action-btn">EQUIP</button>' +
      '    </div>' +
      '    <div class="lw-vault-right">' +
      '      <div class="lw-vault-tabs">' +
               UI_TABS.map(function (c) {
                 return '<button type="button" class="lw-vault-tab' + (c === activeTab ? ' is-active' : '') + '" data-vtab="' + c + '">' + CAT_LABELS[c] + '</button>';
               }).join('') +
      '      </div>' +
      '      <div class="lw-vault-grid"></div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(modalEl);

    modalEl.querySelector('.lw-vault-back').addEventListener('click', function () {
      sfxUI('back');
      closeModal();
    });

    modalEl.querySelectorAll('.lw-vault-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        const nextTab = tab.getAttribute('data-vtab');
        if (!nextTab || nextTab === activeTab) return;
        sfxUI('tab');
        activeTab = nextTab;
        modalEl.querySelectorAll('.lw-vault-tab').forEach(function (t) {
          t.classList.toggle('is-active', t.getAttribute('data-vtab') === activeTab);
        });
        renderActiveTab();
        updateActionUI();
        sync3DPreview(activeTab === 'EMOTE' ? previewItem : null);
      });
    });

    modalEl.querySelector('.lw-vault-action-btn').addEventListener('click', function () {
      if (activeTab !== 'EMOTE' || !previewItem) return;
      if (isUnlocked('EMOTE', previewItem.id)) {
        if (equipItem('EMOTE', previewItem.id)) {
          sfxUI('claim');
          toast(isHI() ? (previewItem.name + ' सेट हो गया!') : (previewItem.name + ' equipped!'));
        }
      } else {
        buyItem('EMOTE', previewItem.id);
      }
      updateGridSelectionWithoutRebuild();
      updateActionUI();
      sync3DPreview(previewItem);
    });

    renderActiveTab();
    updateActionUI();
    sync3DPreview(activeTab === 'EMOTE' ? previewItem : null);
  }

  window.LW = window.LW || {};
  window.LW.vault = {
    CATEGORIES: CATEGORIES,
    CAT_LABELS: CAT_LABELS,
    THEME_LABELS: THEME_LABELS,
    VAULT_CATALOG: VAULT_CATALOG,
    LIGHT_PASS_VAULT_IDS: LIGHT_PASS_VAULT_IDS,
    getItems: getItems,
    getAllStoreItems: getAllStoreItems,
    findItem: findItem,
    isUnlocked: isUnlocked,
    unlockItem: unlockItem,
    buyItem: buyItem,
    equipItem: equipItem,
    getLoadout: getLoadout,
    getEquippedEmotes: getEquippedEmotes,
    getItemArtHTML: getItemArtHTML,
    openModal: openModal,
    closeModal: closeModal
  };
})();