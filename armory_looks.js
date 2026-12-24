/* armory_looks.js - Laser Arena AR v4.0.4 (Multi-Equip FIELD KIT up to 3 w/ Toggle & Slot Counter; 3D Skin Thumbnails, TRY Return & Gunsmith Preserved) */
(function () {
  let armoryCat = 'PRIMARY';
  let selectedArmoryId = null;
  let pendingOpenTarget = null;
  let smithCat = 'OPTIC';
  let looksTab = 'FINISHES';
  let previewFinish = 'FACTORY';
  let previewTracer = 'NONE';
  let previewCharm = null;

  let activeArmoryViewer = null;
  let activeSmithViewer = null;
  let activeLooksViewer = null;
  let armoryThumbTimer = null;
  let looksThumbTimer = null;
  const looksThumbUrlCache = {};

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function coinBadge(sz) { return '<span class="lw-c-coin ' + (sz || '') + '">C</span>'; }

  function getEqFieldKits() {
    if (window.LW && typeof window.LW.getEquippedFieldKits === 'function') {
      return window.LW.getEquippedFieldKits();
    }
    const st = window.LW && window.LW.state;
    if (st && Array.isArray(st.equippedFieldKits)) return st.equippedFieldKits.slice();
    return (st && st.equippedFieldKit) ? [st.equippedFieldKit] : [];
  }

  function isFieldKitEq(id) {
    if (window.LW && typeof window.LW.isFieldKitEquipped === 'function') {
      return window.LW.isFieldKitEquipped(id);
    }
    const key = String(id || '').toLowerCase();
    return getEqFieldKits().some(function (x) { return String(x || '').toLowerCase() === key; });
  }

  function prepareOpen(weaponId, cat) {
    if (weaponId) {
      const W = window.LW && window.LW.weapons;
      const w = W ? W.findWeapon(weaponId) : null;
      pendingOpenTarget = {
        weaponId: w ? w.id : String(weaponId).toLowerCase(),
        cat: cat || (w ? w.category : 'PRIMARY')
      };
    } else {
      pendingOpenTarget = null;
    }
  }

  function cleanupArmoryViewer() {
    clearTimeout(armoryThumbTimer);
    armoryThumbTimer = null;
    if (activeArmoryViewer) {
      try { activeArmoryViewer.destroy(); } catch (e) {}
      activeArmoryViewer = null;
    }
  }

  function cleanupSmithViewer() {
    if (activeSmithViewer) {
      try { activeSmithViewer.destroy(); } catch (e) {}
      activeSmithViewer = null;
    }
  }

  function cleanupLooksViewer() {
    clearTimeout(looksThumbTimer);
    looksThumbTimer = null;
    if (activeLooksViewer) {
      try { activeLooksViewer.destroy(); } catch (e) {}
      activeLooksViewer = null;
    }
  }

  function hydrateArmoryThumbnails(container) {
    if (!container || !window.LW || !window.LW.w3d || typeof window.LW.w3d.getThumbnail !== 'function') return;
    const boxes = container.querySelectorAll('[data-ar-thumb]');
    boxes.forEach(function (box) {
      const gId = box.getAttribute('data-ar-thumb');
      const fin = box.getAttribute('data-ar-fin') || 'FACTORY';
      const cacheKey = gId + '__' + fin;
      if (looksThumbUrlCache[cacheKey]) {
        box.innerHTML =
          '<img src="' + looksThumbUrlCache[cacheKey] + '" alt="' + esc(gId) + '" ' +
          'style="max-width:96%;max-height:94%;width:auto;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.55));" />';
        return;
      }
      window.LW.w3d.getThumbnail(gId, fin).then(function (dataUrl) {
        if (!dataUrl) return;
        looksThumbUrlCache[cacheKey] = dataUrl;
        if (!document.body.contains(box)) return;
        box.innerHTML =
          '<img src="' + dataUrl + '" alt="' + esc(gId) + '" ' +
          'style="max-width:96%;max-height:94%;width:auto;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.55));" />';
      });
    });
  }

  function hydrateLooksSkinThumbnails(container, weaponId) {
    if (!container || !window.LW || !window.LW.w3d || typeof window.LW.w3d.getThumbnail !== 'function') return;
    const boxes = container.querySelectorAll('[data-lk-skin-thumb]');
    boxes.forEach(function (box) {
      if (box.getAttribute('data-lk-ready') === '1') return;
      const fId = box.getAttribute('data-lk-skin-thumb');
      const gId = box.getAttribute('data-lk-skin-gun') || weaponId;
      if (!fId || !gId) return;
      const cacheKey = gId + '__' + fId;
      window.LW.w3d.getThumbnail(gId, fId).then(function (dataUrl) {
        if (!dataUrl) return;
        looksThumbUrlCache[cacheKey] = dataUrl;
        if (!document.body.contains(box)) return;
        if (box.getAttribute('data-lk-skin-gun') !== gId) return;
        box.setAttribute('data-lk-ready', '1');
        box.innerHTML =
          '<img src="' + dataUrl + '" alt="' + esc(gId + ' ' + fId) + '" ' +
          'style="max-width:98%;max-height:96%;width:auto;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.55));" />';
      });
    });
  }

  function segBarHTML(label, valText, ratio01) {
    const filled = Math.max(1, Math.min(18, Math.round(Math.max(0, Math.min(1, ratio01)) * 18)));
    let blocks = '';
    for (let i = 0; i < 18; i++) {
      blocks += '<div class="lw-seg-block ' + (i < filled ? 'fill' : '') + '"></div>';
    }
    return (
      '<div class="lw-seg-row" style="gap:2px;">' +
      '<div class="lw-seg-head" style="font-size:10px;"><span>' + esc(label) + '</span><span style="color:#ffffff;">' + esc(valText) + '</span></div>' +
      '<div class="lw-seg-track" style="height:5px;">' + blocks + '</div></div>'
    );
  }

  function injectCSS() {
    if (document.getElementById('lw-armory-looks-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-armory-looks-css';
    s.textContent = [
      '.lwa-root { flex:1; display:grid; grid-template-columns:minmax(0,1fr) 210px; gap:10px; min-height:0; min-width:0; overflow:hidden; padding-top:4px; }',
      '.lwa-left { display:flex; flex-direction:column; min-width:0; min-height:0; gap:5px; overflow:hidden; }',
      '.lwa-stage-box { flex:1; min-height:0; min-width:0; position:relative; overflow:hidden; }',
      '.lwa-bottom { flex-shrink:0; display:flex; flex-direction:column; gap:4px; min-width:0; overflow:hidden; }',
      '.lwa-right { display:flex; flex-direction:column; justify-content:space-between; gap:5px; min-height:0; min-width:0; overflow-y:auto; background:rgba(8,22,48,0.90); padding:9px 11px; border:1px solid rgba(148,163,184,0.22); clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%); }',
      '.lwa-cats { display:flex; gap:6px; flex-shrink:0; flex-wrap:nowrap; }',
      '.lwa-strip { display:flex; gap:6px; padding-bottom:2px; align-items:stretch; width:100%; overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; }',
      '.lwa-card { flex:0 0 98px; height:76px; background:rgba(13,31,62,0.92); border:1.5px solid rgba(148,163,184,0.28); padding:4px 5px; cursor:pointer; display:flex; flex-direction:column; justify-content:space-between; gap:2px; box-sizing:border-box; clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%); }',
      '.lwa-card.sel { border-color:#00e676; background:linear-gradient(180deg,rgba(6,78,59,0.55),rgba(10,28,54,0.95)); box-shadow:0 0 10px rgba(0,230,118,0.26); }',
      '.lwa-card.eq-mini { border-color:rgba(0,230,118,0.62); }',
      '.lwa-store-card { flex:0 0 94px; height:76px; background:rgba(14,165,233,0.12); border:1.5px dashed #38bdf8; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; padding:4px; cursor:pointer; box-sizing:border-box; clip-path:polygon(0 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%); }',
      '.lwl-overlay { position:absolute; inset:0; z-index:40; display:flex; flex-direction:column; padding:10px 16px 12px; overflow:hidden; background:linear-gradient(145deg,#041028 0%,#0b2852 55%,#041226 100%); }',
      '.lwl-stats-tbl { background:rgba(8,22,48,0.88); border:1px solid rgba(56,189,248,0.25); padding:9px 11px; display:flex; flex-direction:column; gap:4px; font-size:11px; font-weight:800; }',
      '.lwl-st-row { display:flex; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:2px; }',
      '.lwl-part-tabs { display:flex; gap:5px; border-bottom:1px solid rgba(148,163,184,0.22); margin-bottom:6px; overflow-x:auto; }',
      '.lwl-ptab { background:none; border:none; color:#94a3b8; font-family:var(--lw-font-hud); font-size:10px; font-weight:800; padding:5px 10px; cursor:pointer; white-space:nowrap; border-bottom:3px solid transparent; }',
      '.lwl-ptab.active { color:#fff; border-bottom-color:#00e676; background:rgba(0,168,79,0.16); }',
      '.lwl-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:7px; padding-right:2px; }',
      '.lwl-opt { background:rgba(14,34,68,0.92); border:1.5px solid rgba(148,163,184,0.25); padding:6px; cursor:pointer; display:flex; flex-direction:column; gap:4px; min-width:0; }',
      '.lwl-opt.sel { border-color:#38bdf8; box-shadow:0 0 10px rgba(56,189,248,0.3); }',
      '.lwl-opt.eq { border-color:#00e676; }',
      '.lw-stage-contrast { width:100%; height:100%; background:radial-gradient(circle at 50% 50%, rgba(74,110,168,0.50) 0%, rgba(22,44,82,0.44) 55%, rgba(8,22,48,0.52) 100%); border:1px solid rgba(148,197,255,0.24); position:relative; overflow:hidden; clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%); }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function equipWeaponToState(wId) {
    if (window.LW && typeof window.LW.equipWeapon === 'function') {
      const res = window.LW.equipWeapon(wId);
      if (res && res.ok) return true;
      return false;
    }
    const st = window.LW.state;
    const W = window.LW.weapons;
    const w = W.findWeapon(wId);
    if (!w || st.unlockedWeapons.indexOf(w.id) === -1) return false;
    window.LW.ensureWeaponMaps(w.id);
    if (w.category === 'PRIMARY') {
      st.equippedPrimary = w.id;
      st.equippedSecondary = null;
    } else {
      st.equippedPrimary = null;
      st.equippedSecondary = w.id;
    }
    st.equippedWeapon = w.id;
    window.LW.save();
    return true;
  }

  function getActiveEquippedId() {
    if (window.LW && typeof window.LW.getEquippedWeapon === 'function') {
      return window.LW.getEquippedWeapon();
    }
    return window.LW.state.equippedWeapon || 'spark9';
  }

  // =========================================================
  // 1. ARMORY TAB (Always opens on equipped gun unless returning from TRY)
  // =========================================================
  function renderArmoryInto(container, preserveStripScroll, isCatSwitch) {
    injectCSS();
    const prevStrip = preserveStripScroll ? container.querySelector('#lwa-strip-scroll') : null;
    const savedStripX = prevStrip ? prevStrip.scrollLeft : 0;

    cleanupArmoryViewer();

    const st = window.LW.state;
    const W = window.LW.weapons;
    const activeEqId = getActiveEquippedId();

    if (!preserveStripScroll && !isCatSwitch) {
      if (pendingOpenTarget) {
        armoryCat = pendingOpenTarget.cat || 'PRIMARY';
        selectedArmoryId = pendingOpenTarget.weaponId || activeEqId;
        pendingOpenTarget = null;
      } else {
        const eqObj = W.findWeapon(activeEqId);
        armoryCat = (eqObj && eqObj.category) ? eqObj.category : 'PRIMARY';
        selectedArmoryId = (eqObj && eqObj.id) ? eqObj.id : activeEqId;
      }
    }

    const ownedGunsInCat = W.WEAPONS_DATA.filter(function (w) {
      return w.category === armoryCat && st.unlockedWeapons.indexOf(w.id) !== -1;
    });

    if (armoryCat !== 'FIELD KIT') {
      if (ownedGunsInCat.length > 0 && !ownedGunsInCat.some(function (x) { return x.id === selectedArmoryId; })) {
        const eqInCat = ownedGunsInCat.find(function (x) { return x.id === activeEqId; });
        selectedArmoryId = eqInCat ? eqInCat.id : ownedGunsInCat[0].id;
      }
    }

    const catsHTML = ['PRIMARY', 'SECONDARY', 'FIELD KIT'].map(function (c) {
      return '<button class="' + (armoryCat === c ? 'lw-btn-green' : 'lw-btn-dark') + '" data-acat="' + c + '" style="padding:5px 11px;font-size:10px;white-space:nowrap;">' + esc(c) + '</button>';
    }).join('');

    const moreStoreCard =
      '<div class="lwa-store-card" id="lwa-more-card">' +
      '<div style="font-size:16px;">🛒</div>' +
      '<div class="font-hud" style="font-size:8.5px;font-weight:900;color:#38bdf8;text-align:center;line-height:1.15;">+ MORE IN STORE</div>' +
      '</div>';

    let leftStageHTML = '';
    let rightPanelHTML = '';
    let stripHTML = '';
    let fullSpanHTML = '';

    if (armoryCat === 'FIELD KIT') {
      const ownedKit = W.FIELD_KIT_DATA.filter(function (g) {
        return Array.isArray(st.unlockedFieldKit) && st.unlockedFieldKit.some(function (id) {
          return String(id || '').toLowerCase() === String(g.id || '').toLowerCase();
        });
      });
      const pkLv = st.pickupRateLevel || 1;
      const pkCost = pkLv * 120;
      const maxSlots = (window.LW && window.LW.MAX_EQUIPPED_FIELD_KITS) || 3;
      const eqKits = getEqFieldKits();

      if (ownedKit.length === 0) {
        fullSpanHTML =
          '<div style="grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(12,28,56,0.78);border:1px solid rgba(148,163,184,0.22);padding:20px;">' +
          '<div class="font-hud" style="font-size:17px;color:#cbd5e1;">NO GADGETS UNLOCKED YET</div>' +
          '<button class="lw-btn-blue" id="lwa-go-store">🛒 ' + esc(t('need_more_guns')) + ' &gt;</button></div>';
      } else {
        const curG = ownedKit.find(function (g) { return g.id === selectedArmoryId; }) || ownedKit[0];
        selectedArmoryId = curG.id;
        const isEq = isFieldKitEq(curG.id);

        leftStageHTML =
          '<div class="lw-stage-contrast" style="display:flex;align-items:center;justify-content:center;">' +
          '<div style="position:absolute;top:6px;left:10px;pointer-events:none;">' +
          '<div class="font-hud" style="font-size:20px;font-weight:900;">' + esc(curG.name) + '</div>' +
          '<div style="font-size:10px;color:#38bdf8;font-weight:800;">' + esc(curG.rarity) + '</div></div>' +
          '<div style="position:absolute;top:8px;right:10px;background:rgba(6,16,36,0.88);border:1px solid rgba(0,230,118,0.55);padding:3px 9px;font-size:10px;font-weight:900;color:#00e676;pointer-events:none;">SLOTS: ' + eqKits.length + '/' + maxSlots + '</div>' +
          '<div style="width:118px;">' + W.getGadgetSVG(curG.id) + '</div></div>';

        rightPanelHTML =
          '<div style="display:flex;flex-direction:column;gap:8px;">' +
          '<div style="font-size:12px;color:#cbd5e1;font-weight:700;line-height:1.35;">' + esc(curG.desc) + '</div>' +
          '<div style="font-size:10.5px;color:#00e676;font-weight:900;">EQUIPPED: ' + eqKits.length + ' / ' + maxSlots + ' (ALL 3 ALLOWED)</div>' +
          segBarHTML('PICKUP RATE', 'LV ' + pkLv + '/5', pkLv / 5) +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:6px;">' +
          (pkLv < 5
            ? '<button class="lw-btn-blue" id="lwa-pk-up" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:7px;font-size:11px;">' + coinBadge('sm') + '<span>UPGRADE ' + pkCost + '</span></button>'
            : '<div style="text-align:center;color:#00e676;font-size:11px;font-weight:900;">PICKUP MAXED</div>') +
          '<button class="' + (isEq ? 'lw-btn-dark' : 'lw-btn-green') + '" id="lwa-gad-eq" style="width:100%;padding:8px;font-size:11px;' + (isEq ? 'border-color:#00e676;color:#86efac;' : '') + '">' + esc(isEq ? '✓ EQUIPPED • UNEQUIP' : t('equip')) + '</button>' +
          '</div>';

        stripHTML = ownedKit.map(function (g) {
          const sel = g.id === curG.id;
          const eq = isFieldKitEq(g.id);
          return (
            '<div class="lwa-card ' + (sel ? 'sel' : (eq ? 'eq-mini' : '')) + '" data-aid="' + g.id + '">' +
            '<div style="display:flex;justify-content:space-between;font-size:8.5px;font-weight:900;"><span style="color:#00e676;">' + (eq ? '✓' : '') + '</span><span style="color:#38bdf8;">' + esc(g.rarity) + '</span></div>' +
            '<div style="flex:1;display:flex;align-items:center;justify-content:center;min-height:0;overflow:hidden;"><div style="width:30px;">' + W.getGadgetSVG(g.id) + '</div></div>' +
            '<div style="font-size:9px;font-weight:900;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(g.name) + '</div></div>'
          );
        }).join('') + moreStoreCard;
      }
    } else if (ownedGunsInCat.length === 0) {
      fullSpanHTML =
        '<div style="grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(12,28,56,0.78);border:1px solid rgba(148,163,184,0.22);padding:20px;">' +
        '<div class="font-hud" style="font-size:17px;color:#cbd5e1;">NO ' + esc(armoryCat) + ' GUN UNLOCKED YET</div>' +
        '<div style="font-size:12px;color:#94a3b8;font-weight:700;text-align:center;">Unlock SMGs, Assault Rifles &amp; Shotgun in STORE!</div>' +
        '<button class="lw-btn-green" id="lwa-go-store">🛒 ' + esc(t('need_more_guns')) + ' &gt;</button></div>';
    } else {
      const w = ownedGunsInCat.find(function (x) { return x.id === selectedArmoryId; }) || ownedGunsInCat[0];
      selectedArmoryId = w.id;
      const stats = W.getWeaponStats(w.id);
      const isEq = activeEqId === w.id;
      const rc = W.RARITY_COLORS[w.rarity] || '#38bdf8';

      leftStageHTML =
        '<div class="lw-stage-contrast" style="width:100%;height:100%;">' +
        '<div style="position:absolute;top:6px;left:10px;z-index:8;pointer-events:none;">' +
        '<div class="font-hud" style="font-size:20px;font-weight:900;line-height:1.05;text-shadow:0 2px 10px #000;">' + esc(w.name) + '</div>' +
        '<div style="font-size:10px;font-weight:900;color:' + rc + ';">' + esc(w.classType) + ' • ' + esc(w.rarity) + '</div>' +
        '</div>' +
        '<div id="lwa-gun-3d" style="width:100%;height:100%;position:relative;"></div>' +
        '</div>';

      rightPanelHTML =
        '<div style="display:flex;flex-direction:column;gap:5px;">' +
        segBarHTML('DAMAGE', String(stats.dmg), stats.dmg / 80) +
        segBarHTML('FIRE RATE', stats.rpm + ' RPM', stats.rpm / 850) +
        segBarHTML('MAG', String(stats.mag), stats.mag / 50) +
        segBarHTML('RELOAD', stats.reload + ' S', 1 - (stats.reload - 0.8) / 2.4) +
        segBarHTML('AIM', (stats.aimMs / 1000).toFixed(2) + ' S', 1 - stats.aimMs / 320) +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">' +
        '<div style="display:flex;gap:5px;">' +
        '<button class="lw-btn-dark" id="lwa-try" style="flex:0.8;padding:7px 4px;font-size:10px;">▶ ' + esc(t('try_btn')) + '</button>' +
        '<button class="lw-btn-blue" id="lwa-smith" style="flex:1.2;padding:7px 4px;font-size:10px;">' + esc(t('gunsmith')) + '</button>' +
        '</div>' +
        '<button class="' + (isEq ? 'lw-btn-dark' : 'lw-btn-green') + '" id="lwa-eq" style="width:100%;padding:8px;font-size:11px;" ' + (isEq ? 'disabled' : '') + '>' + esc(isEq ? t('equipped') : t('equip')) + '</button>' +
        '</div>';

      stripHTML = ownedGunsInCat.map(function (g) {
        const sel = g.id === w.id;
        const eq = activeEqId === g.id;
        const finId = window.LW.getGunFinish(g.id);
        const grc = W.RARITY_COLORS[g.rarity] || '#38bdf8';
        return (
          '<div class="lwa-card ' + (sel ? 'sel' : '') + '" data-aid="' + g.id + '">' +
          '<div style="display:flex;justify-content:space-between;font-size:8px;font-weight:900;line-height:1;">' +
          '<span style="color:#00e676;">' + (eq ? '✓' : '') + '</span>' +
          '<span style="color:' + grc + ';">' + esc(g.rarity) + '</span></div>' +
          '<div class="lw-store-thumb-box" data-ar-thumb="' + esc(g.id) + '" data-ar-fin="' + esc(finId) + '" style="height:auto;flex:1;min-height:0;padding:1px 2px;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
          W.getWeaponSkinPreviewSVG(g.id, finId) + '</div>' +
          '<div style="font-size:9px;font-weight:900;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(g.name) + '</div></div>'
        );
      }).join('') + moreStoreCard;
    }

    if (fullSpanHTML) {
      container.innerHTML =
        '<div class="lwa-root">' + fullSpanHTML +
        '<div style="grid-column:1/-1;" class="lwa-cats">' + catsHTML + '</div></div>';
    } else {
      container.innerHTML =
        '<div class="lwa-root">' +
        '<div class="lwa-left">' +
        '<div class="lwa-stage-box">' + leftStageHTML + '</div>' +
        '<div class="lwa-bottom">' +
        '<div class="lwa-cats">' + catsHTML + '</div>' +
        '<div class="lw-scroll-x lwa-strip" id="lwa-strip-scroll">' + stripHTML + '</div>' +
        '</div></div>' +
        '<div class="lwa-right">' + rightPanelHTML + '</div>' +
        '</div>';
    }

    const newStrip = container.querySelector('#lwa-strip-scroll');
    if (preserveStripScroll && newStrip && savedStripX > 0) {
      newStrip.scrollLeft = savedStripX;
    }

    const stageEl = document.getElementById('lwa-gun-3d');
    if (stageEl && selectedArmoryId && armoryCat !== 'FIELD KIT' && window.LW && window.LW.w3d) {
      activeArmoryViewer = window.LW.w3d.mountViewer(stageEl, {
        weaponId: selectedArmoryId,
        finish: window.LW.getGunFinish(selectedArmoryId),
        parts: (st.attachments && st.attachments[selectedArmoryId]) || {},
        charm: window.LW.getGunCharm(selectedArmoryId),
        fillPadding: 1.14
      });
    }

    if (armoryCat !== 'FIELD KIT' && ownedGunsInCat.length > 0) {
      armoryThumbTimer = setTimeout(function () {
        if (document.body.contains(container)) {
          hydrateArmoryThumbnails(container);
        }
      }, 120);
    }

    container.querySelectorAll('[data-acat]').forEach(function (btn) {
      btn.onclick = function () {
        sfxUI('tab');
        armoryCat = this.getAttribute('data-acat');
        renderArmoryInto(container, false, true);
      };
    });

    container.querySelectorAll('[data-aid]').forEach(function (card) {
      card.onclick = function () {
        const nextId = this.getAttribute('data-aid');
        if (nextId === selectedArmoryId) return;
        sfxUI('tip');
        selectedArmoryId = nextId;
        renderArmoryInto(container, true, false);
      };
    });

    const goStore = document.getElementById('lwa-go-store');
    if (goStore) goStore.onclick = function () { sfxUI('tab'); cleanupArmoryViewer(); window.LW.lobby.open('STORE'); };
    const moreCard = document.getElementById('lwa-more-card');
    if (moreCard) moreCard.onclick = function () { sfxUI('tab'); cleanupArmoryViewer(); window.LW.lobby.open('STORE'); };

    const eqBtn = document.getElementById('lwa-eq');
    if (eqBtn) {
      eqBtn.onclick = function () {
        if (equipWeaponToState(selectedArmoryId)) {
          sfxUI('claim');
          renderArmoryInto(container, true, false);
        } else {
          sfxUI('locked');
        }
      };
    }

    const tryBtn = document.getElementById('lwa-try');
    if (tryBtn) {
      tryBtn.onclick = function () {
        sfxUI('play');
        const tryId = selectedArmoryId;
        const tryCat = armoryCat;
        cleanupArmoryViewer();
        if (window.LW && window.LW.combat) {
          window.LW.combat.start('TRY', {
            weaponId: tryId,
            returnTo: { screen: 'ARMORY', weaponId: tryId, cat: tryCat }
          });
        }
      };
    }

    const smithBtn = document.getElementById('lwa-smith');
    if (smithBtn) {
      smithBtn.onclick = function () {
        sfxUI('tab');
        cleanupArmoryViewer();
        openGunsmith(selectedArmoryId, function () { renderArmoryInto(container, true, false); });
      };
    }

    const gadEq = document.getElementById('lwa-gad-eq');
    if (gadEq) {
      gadEq.onclick = function () {
        if (window.LW && typeof window.LW.toggleFieldKit === 'function') {
          const res = window.LW.toggleFieldKit(selectedArmoryId);
          if (res && res.ok) {
            sfxUI(res.equipped ? 'claim' : 'toggle_off');
            renderArmoryInto(container, true, false);
          } else {
            sfxUI('locked');
          }
        } else {
          sfxUI('claim');
          st.equippedFieldKit = selectedArmoryId;
          window.LW.save();
          renderArmoryInto(container, true, false);
        }
      };
    }

    const pkUp = document.getElementById('lwa-pk-up');
    if (pkUp) {
      pkUp.onclick = function () {
        const pkLv = st.pickupRateLevel || 1;
        const cost = pkLv * 120;
        if (window.LW.spendCoins(cost)) {
          sfxUI('buy');
          st.pickupRateLevel = pkLv + 1;
          window.LW.save();
          renderArmoryInto(container, true, false);
        } else {
          sfxUI('locked');
          window.LW.ui.showAlert(t('not_enough_c'));
        }
      };
    }
  }

  // =========================================================
  // 2. GUNSMITH CONFIRMATION MODAL
  // =========================================================
  function openGunsmithConfirmModal(part, cat, onConfirm) {
    sfxUI('card');
    const old = document.getElementById('lw-smith-confirm');
    if (old) old.remove();

    const st = window.LW.state;
    const canBuy = st.coins >= part.price;

    let perkText = '';
    if (part.zoomAdd) perkText += ' +' + (part.zoomAdd * 100).toFixed(0) + '% Zoom';
    if (part.dmgAdd) perkText += ' +' + part.dmgAdd + ' Damage';
    if (part.rpmAdd) perkText += ' +' + part.rpmAdd + ' RPM';
    if (part.magAdd) perkText += ' +' + part.magAdd + ' Mag';
    if (part.suppressed) perkText += ' (3D Silencer + Quiet Gunshot)';

    const wrap = document.createElement('div');
    wrap.id = 'lw-smith-confirm';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '99000';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:440px;text-align:center;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:16px;font-weight:900;">UNLOCK ' + esc(cat) + ' PART</span>' +
      '<button class="lw-btn-danger" id="lwsc-x" style="padding:4px 12px;">✕</button></div>' +
      '<div style="height:62px;display:flex;align-items:center;justify-content:center;margin:10px 0;">' +
      window.LW.weapons.getPartIconSVG(cat, part.id) + '</div>' +
      '<div class="font-hud" style="font-size:22px;font-weight:900;color:#ffffff;">' + esc(part.name) + '</div>' +
      '<div style="font-size:13px;color:#00e676;font-weight:800;margin:6px 0 16px;">' + esc(perkText || 'Custom 3D Gunsmith Modification') + '</div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwsc-no" style="flex:0.8;padding:12px;">' + esc(t('cancel')) + '</button>' +
      '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsc-yes" style="flex:1.2;padding:12px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + part.price + '</span></button>' +
      '</div></div>';

    document.body.appendChild(wrap);

    function close() { sfxUI('close'); wrap.remove(); }
    document.getElementById('lwsc-x').onclick = close;
    document.getElementById('lwsc-no').onclick = close;
    document.getElementById('lwsc-yes').onclick = function () {
      if (window.LW.spendCoins(part.price)) {
        sfxUI('buy');
        wrap.remove();
        if (typeof onConfirm === 'function') onConfirm();
      } else {
        sfxUI('locked');
        window.LW.ui.showAlert(t('not_enough_c') + ' (' + part.price + ' C)');
      }
    };
  }

  // =========================================================
  // 3. SPINNING 3D CHARM INSPECT POPUP
  // =========================================================
  function openCharmPreviewModal(charmObj) {
    if (!charmObj) return;
    sfxUI('card');
    const old = document.getElementById('lw-charm-insp');
    if (old) old.remove();

    let viewer = null;
    const wrap = document.createElement('div');
    wrap.id = 'lw-charm-insp';
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '99000';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:340px;text-align:center;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:15px;font-weight:900;">3D CHARM • ' + esc(charmObj.name) + '</span>' +
      '<button class="lw-btn-danger" id="lwci-x" style="padding:4px 12px;">✕</button></div>' +
      '<div class="lw-stage-contrast" id="lwci-stage" style="height:175px;margin-bottom:10px;display:flex;align-items:center;justify-content:center;">' +
      window.LW.weapons.getCharmSVG(charmObj.id, { size: 96 }) + '</div>' +
      '<button class="lw-btn-green" id="lwci-ok" style="width:100%;padding:9px;">OK</button></div>';

    document.body.appendChild(wrap);
    const stageEl = document.getElementById('lwci-stage');
    if (stageEl && window.LW.w3d && typeof window.LW.w3d.mountCharmViewer === 'function') {
      viewer = window.LW.w3d.mountCharmViewer(stageEl, charmObj.id);
    }

    function close() {
      sfxUI('close');
      if (viewer) { try { viewer.destroy(); } catch (e) {} }
      wrap.remove();
    }
    document.getElementById('lwci-x').onclick = close;
    document.getElementById('lwci-ok').onclick = close;
  }

  // =========================================================
  // 4. LIVE 3D ATTACHMENT GUNSMITH
  // =========================================================
  function openGunsmith(weaponId, onClose) {
    injectCSS();
    cleanupSmithViewer();
    const st = window.LW.state;
    const W = window.LW.weapons;
    const w = W.findWeapon(weaponId || getActiveEquippedId());
    window.LW.ensureWeaponMaps(w.id);

    const shell = document.getElementById('app-shell') || document.body;
    let root = document.getElementById('lw-smith-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-smith-root';
      root.className = 'lwl-overlay';
      shell.appendChild(root);
    }

    const cats = Object.keys(W.GUNSMITH_PARTS);
    const tabsHTML = cats.map(function (c) {
      return '<button class="lwl-ptab ' + (smithCat === c ? 'active' : '') + '" data-scat="' + c + '">' + esc(c) + '</button>';
    }).join('');

    root.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;margin-bottom:6px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<button class="lw-back-btn" id="lws-back">&lt;</button>' +
      '<div class="font-hud" style="font-size:18px;font-weight:900;">' + esc(t('gunsmith')) + ' • ' + esc(w.name) + '</div></div>' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<span id="lws-weight-lbl" style="font-size:12px;font-weight:900;color:#cbd5e1;"></span>' +
      '<div class="lw-coin-pill" id="lws-coin">' + coinBadge('') + '<span class="lw-coin-val" id="lws-coin-val">' + st.coins + '</span></div>' +
      '<button class="lw-btn-green" id="lws-looks" style="padding:7px 14px;font-size:11px;">' + esc(t('looks')) + '</button></div></div>' +
      '<div style="flex:1;display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:12px;align-items:stretch;min-height:0;overflow:hidden;">' +
      '<div style="position:relative;height:100%;display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden;">' +
      '<div style="position:absolute;top:6px;left:10px;z-index:8;pointer-events:none;">' +
      '<div class="font-hud" id="lws-part-title" style="font-size:16px;font-weight:900;line-height:1.1;text-shadow:0 2px 8px #000;"></div>' +
      '<div id="lws-part-cat" style="font-size:10px;color:#38bdf8;font-weight:900;letter-spacing:1px;"></div></div>' +
      '<div class="lw-stage-contrast" style="flex:1;"><div id="lws-gun-3d" style="width:100%;height:100%;position:relative;"></div></div></div>' +
      '<div class="lwl-stats-tbl" id="lws-stats-box" style="overflow-y:auto;"></div></div>' +
      '<div style="flex-shrink:0;position:relative;z-index:5;min-width:0;overflow:hidden;margin-top:4px;">' +
      '<div class="lwl-part-tabs" id="lws-ptabs-wrap">' + tabsHTML + '</div>' +
      '<div class="lw-scroll-x lwa-strip" id="lws-strip-wrap"></div></div>';

    const gun3d = document.getElementById('lws-gun-3d');
    const tabsWrap = document.getElementById('lws-ptabs-wrap');
    const stripWrap = document.getElementById('lws-strip-wrap');
    const statsBox = document.getElementById('lws-stats-box');
    const weightLbl = document.getElementById('lws-weight-lbl');
    const coinVal = document.getElementById('lws-coin-val');
    const partTitle = document.getElementById('lws-part-title');
    const partCat = document.getElementById('lws-part-cat');

    if (gun3d && window.LW && window.LW.w3d) {
      activeSmithViewer = window.LW.w3d.mountViewer(gun3d, {
        weaponId: w.id,
        finish: window.LW.getGunFinish(w.id),
        parts: st.attachments[w.id],
        charm: window.LW.getGunCharm(w.id),
        fillPadding: 1.12
      });
    }

    function sync3DParts() {
      if (activeSmithViewer) {
        activeSmithViewer.updateOptions({
          parts: st.attachments[w.id],
          finish: window.LW.getGunFinish(w.id),
          charm: window.LW.getGunCharm(w.id)
        });
      }
    }

    function refreshHeaderAndStats() {
      const stats = W.getWeaponStats(w.id);
      const parts = W.GUNSMITH_PARTS[smithCat] || [];
      const curPartId = st.attachments[w.id][smithCat] || parts[0].id;
      const curPart = parts.find(function (p) { return p.id === curPartId; }) || parts[0];

      weightLbl.textContent = stats.weight.toFixed(2) + ' KG';
      coinVal.textContent = String(st.coins);
      partTitle.textContent = curPart.name;
      partCat.textContent = smithCat + ' (3D LIVE)';

      statsBox.innerHTML =
        '<div style="display:flex;justify-content:space-between;color:#38bdf8;font-size:10px;font-weight:900;letter-spacing:1px;margin-bottom:2px;"><span>BUILD</span><span>CURRENT</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">DAMAGE</span><span>' + stats.dmg + '</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">FIRE RATE</span><span>' + stats.rpm + ' RPM</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">CAPACITY</span><span>' + stats.mag + '</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">RELOAD</span><span>' + stats.reload + ' S</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">AIM TIME</span><span>' + stats.aimMs + ' MS</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">HANDLING</span><span>' + stats.handling + '%</span></div>' +
        '<div class="lwl-st-row"><span style="color:#94a3b8;">CLIMB</span><span>' + stats.climb + '°</span></div>' +
        '<div class="lwl-st-row" style="border:none;"><span style="color:#94a3b8;">STABILITY</span><span>' + stats.stability + '</span></div>';
    }

    function refreshPartLabel() {
      const parts = W.GUNSMITH_PARTS[smithCat] || [];
      const curPartId = st.attachments[w.id][smithCat] || parts[0].id;
      const curPart = parts.find(function (p) { return p.id === curPartId; }) || parts[0];
      partTitle.textContent = curPart.name;
      partCat.textContent = smithCat + ' (3D LIVE)';
    }

    function buildPartsStrip() {
      const parts = W.GUNSMITH_PARTS[smithCat] || [];
      const curPartId = st.attachments[w.id][smithCat] || parts[0].id;

      stripWrap.innerHTML = parts.map(function (p) {
        const unl = p.price === 0 || (st.unlockedParts[w.id] && st.unlockedParts[w.id].indexOf(p.id) !== -1);
        const fitted = curPartId === p.id;
        return (
          '<div class="lwa-card ' + (fitted ? 'sel' : '') + '" data-spart="' + p.id + '" style="flex:0 0 112px;height:68px;align-items:center;text-align:center;">' +
          '<div style="height:28px;display:flex;align-items:center;justify-content:center;">' + W.getPartIconSVG(smithCat, p.id) + '</div>' +
          '<div style="font-size:9.5px;font-weight:900;white-space:nowrap;">' + esc(p.name) + '</div>' +
          '<div class="lws-pstate" style="font-size:9px;font-weight:900;display:flex;align-items:center;gap:3px;color:' + (fitted ? '#00e676' : (unl ? '#38bdf8' : '#fef08a')) + ';">' +
          (fitted ? 'FITTED' : (unl ? 'EQUIP' : coinBadge('sm') + '<span>' + p.price + '</span>')) + '</div></div>'
        );
      }).join('');

      stripWrap.querySelectorAll('[data-spart]').forEach(function (el) {
        el.onclick = function () {
          const pid = this.getAttribute('data-spart');
          const p = parts.find(function (x) { return x.id === pid; });
          if (!p) return;

          const isUnlocked = p.price === 0 || (st.unlockedParts[w.id] && st.unlockedParts[w.id].indexOf(p.id) !== -1);

          if (!isUnlocked) {
            openGunsmithConfirmModal(p, smithCat, function () {
              st.unlockedParts[w.id].push(p.id);
              st.attachments[w.id][smithCat] = p.id;
              window.LW.save();
              refreshStripSelection();
              refreshHeaderAndStats();
              sync3DParts();
            });
          } else {
            if (st.attachments[w.id][smithCat] === p.id) return;
            sfxUI('claim');
            st.attachments[w.id][smithCat] = p.id;
            window.LW.save();
            refreshStripSelection();
            refreshHeaderAndStats();
            sync3DParts();
          }
        };
      });
    }

    function refreshStripSelection() {
      const parts = W.GUNSMITH_PARTS[smithCat] || [];
      const curPartId = st.attachments[w.id][smithCat] || parts[0].id;
      stripWrap.querySelectorAll('[data-spart]').forEach(function (card) {
        const pid = card.getAttribute('data-spart');
        const p = parts.find(function (x) { return x.id === pid; });
        if (!p) return;
        const unl = p.price === 0 || (st.unlockedParts[w.id] && st.unlockedParts[w.id].indexOf(p.id) !== -1);
        const fitted = curPartId === p.id;
        card.classList.toggle('sel', fitted);
        const stateEl = card.querySelector('.lws-pstate');
        if (stateEl) {
          stateEl.style.color = fitted ? '#00e676' : (unl ? '#38bdf8' : '#fef08a');
          stateEl.innerHTML = fitted ? 'FITTED' : (unl ? 'EQUIP' : coinBadge('sm') + '<span>' + p.price + '</span>');
        }
      });
    }

    tabsWrap.querySelectorAll('[data-scat]').forEach(function (btn) {
      btn.onclick = function () {
        const nextCat = this.getAttribute('data-scat');
        if (nextCat === smithCat) return;
        sfxUI('tab');
        smithCat = nextCat;
        tabsWrap.querySelectorAll('[data-scat]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-scat') === smithCat);
        });
        refreshPartLabel();
        buildPartsStrip();
      };
    });

    document.getElementById('lws-back').onclick = function () {
      sfxUI('back');
      cleanupSmithViewer();
      root.remove();
      if (typeof onClose === 'function') onClose();
    };
    document.getElementById('lws-coin').onclick = function () {
      sfxUI('tab');
      if (window.LW.wheel) window.LW.wheel.open();
    };
    document.getElementById('lws-looks').onclick = function () {
      sfxUI('tab');
      equipWeaponToState(w.id);
      cleanupSmithViewer();
      openLooks(function () {
        refreshHeaderAndStats();
        if (gun3d && window.LW && window.LW.w3d) {
          activeSmithViewer = window.LW.w3d.mountViewer(gun3d, {
            weaponId: w.id,
            finish: window.LW.getGunFinish(w.id),
            parts: st.attachments[w.id],
            charm: window.LW.getGunCharm(w.id),
            fillPadding: 1.12
          });
        }
      });
    };

    refreshHeaderAndStats();
    buildPartsStrip();
  }

  // =========================================================
  // 5. LOOKS (Always resets to FINISHES + Real 3D Skin Thumbnails!)
  // =========================================================
  function openLooks(onClose) {
    injectCSS();
    cleanupLooksViewer();
    looksTab = 'FINISHES';

    const st = window.LW.state;
    const W = window.LW.weapons;
    const wId = getActiveEquippedId();
    const w = W.findWeapon(wId);
    window.LW.ensureWeaponMaps(wId);

    previewFinish = window.LW.getGunFinish(wId);
    previewTracer = window.LW.getGunTracer(wId);
    previewCharm = window.LW.getGunCharm(wId);

    const shell = document.getElementById('app-shell') || document.body;
    let root = document.getElementById('lw-looks-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'lw-looks-root';
      root.className = 'lwl-overlay';
      root.style.zIndex = '44';
      shell.appendChild(root);
    }

    root.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;margin-bottom:6px;">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<button class="lw-back-btn" id="lwl-back">&lt;</button>' +
      '<div class="font-hud" style="font-size:18px;font-weight:900;">' + esc(t('looks')) + '</div></div>' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<button class="lw-btn-dark" id="lwl-inspect" style="padding:6px 12px;font-size:10px;">' + esc(t('inspect')) + '</button>' +
      '<div class="lw-coin-pill" id="lwl-coin">' + coinBadge('') + '<span class="lw-coin-val" id="lwl-coin-val">' + st.coins + '</span></div></div></div>' +
      '<div style="flex:1;display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,0.9fr);gap:14px;min-height:0;overflow:hidden;">' +
      '<div style="display:flex;flex-direction:column;justify-content:space-between;min-height:0;min-width:0;gap:5px;overflow:hidden;">' +
      '<div><div class="font-hud" style="font-size:22px;font-weight:900;line-height:1.05;">' + esc(w.name) + '</div>' +
      '<div id="lwl-subtxt" style="font-size:10px;font-weight:900;color:#00e676;"></div></div>' +
      '<div class="lw-stage-contrast" style="flex:1;min-height:0;"><div id="lwl-gun-stage-wrap" style="width:100%;height:100%;position:relative;"></div></div>' +
      '<div id="lwl-hint" style="font-size:10px;color:#94a3b8;font-weight:800;"></div></div>' +
      '<div id="lwl-right-panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;background:rgba(8,22,48,0.9);border:1px solid rgba(148,163,184,0.24);padding:10px;min-height:0;min-width:0;overflow:hidden;"></div></div>';

    const stageWrap = document.getElementById('lwl-gun-stage-wrap');
    const subTxtEl = document.getElementById('lwl-subtxt');
    const hintEl = document.getElementById('lwl-hint');
    const rightPanel = document.getElementById('lwl-right-panel');

    function fire3DTracer(tracerId) {
      if (looksTab !== 'TRACERS') return;
      const tr = W.findTracer(tracerId);
      if (!tr || tr.id === 'NONE') return;
      if (window.LW && window.LW.sfx) {
        if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
        window.LW.sfx.playShot(wId, !!(st.attachments[wId] && st.attachments[wId].MUZZLE === 'suppressor'));
      }
      if (activeLooksViewer) {
        activeLooksViewer.fireTracer(tr.color, tr.colorAlt || tr.color);
      }
    }

    if (stageWrap && window.LW && window.LW.w3d) {
      activeLooksViewer = window.LW.w3d.mountViewer(stageWrap, {
        weaponId: wId,
        finish: previewFinish,
        parts: (st.attachments && st.attachments[wId]) || {},
        charm: previewCharm,
        fillPadding: 1.14,
        onTap: function () {
          if (looksTab === 'TRACERS' && previewTracer && previewTracer !== 'NONE') {
            fire3DTracer(previewTracer);
          }
        }
      });
    }

    function openInspect() {
      sfxUI('forward');
      let inspViewer = null;
      const m = document.createElement('div');
      m.className = 'lw-modal-overlay';
      m.style.zIndex = '99000';
      m.innerHTML =
        '<div style="width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:14px 22px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span class="font-hud" style="font-size:20px;font-weight:900;">INSPECT • ' + esc(w.name) + '</span>' +
        '<button class="lw-btn-danger" id="lwi-x" style="padding:6px 16px;">' + esc(t('close')) + ' ✕</button></div>' +
        '<div class="lw-stage-contrast" style="flex:1;margin:10px 0;"><div id="lwi-gun" style="width:100%;height:100%;position:relative;"></div></div>' +
        '<div style="text-align:center;font-size:12px;color:#38bdf8;font-weight:800;">SWIPE TO ROTATE 3D</div></div>';
      document.body.appendChild(m);

      const igEl = document.getElementById('lwi-gun');
      if (igEl && window.LW && window.LW.w3d) {
        inspViewer = window.LW.w3d.mountViewer(igEl, {
          weaponId: wId,
          finish: previewFinish,
          parts: (st.attachments && st.attachments[wId]) || {},
          charm: previewCharm,
          fillPadding: 1.10
        });
      }

      document.getElementById('lwi-x').onclick = function () {
        sfxUI('close');
        if (inspViewer) { try { inspViewer.destroy(); } catch (e) {} }
        m.remove();
      };
    }

    function refreshPanel(update3DModel, preserveScroll) {
      const prevVS = preserveScroll ? document.getElementById('lwl-vs') : null;
      const savedScrollY = prevVS ? prevVS.scrollTop : 0;

      const coinEl = document.getElementById('lwl-coin-val');
      if (coinEl) coinEl.textContent = String(st.coins);

      const curEqFin = window.LW.getGunFinish(wId);
      const curEqTr = window.LW.getGunTracer(wId);
      const curEqCh = window.LW.getGunCharm(wId);
      const isTracerTab = looksTab === 'TRACERS';

      let gridHTML = '';
      let actionBtnHTML = '';
      let subTxt = '';

      if (looksTab === 'FINISHES') {
        const selObj = W.findFinish(previewFinish);
        const owned = st.unlockedFinishes.indexOf(selObj.id) !== -1;
        const app = curEqFin === selObj.id;
        subTxt = (app ? 'APPLIED' : 'PREVIEW') + ' / ' + selObj.name;

        gridHTML = W.FINISHES_DATA.map(function (f) {
          const u = st.unlockedFinishes.indexOf(f.id) !== -1;
          const eq = curEqFin === f.id;
          const sel = previewFinish === f.id;
          const cKey = wId + '__' + f.id;
          const cachedUrl = looksThumbUrlCache[cKey] || '';
          const thumbInner = cachedUrl
            ? '<img src="' + cachedUrl + '" alt="' + esc(wId + ' ' + f.id) + '" style="max-width:98%;max-height:96%;width:auto;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.55));" />'
            : W.getWeaponSkinPreviewSVG(wId, f.id);
          const topBadge = eq ? '<span style="color:#00e676;font-size:8.5px;font-weight:900;">APPLIED ✓</span>'
            : (u ? '<span style="color:#38bdf8;font-size:8.5px;font-weight:800;">OWNED</span>'
              : (f.price > 0 ? '<span style="display:flex;align-items:center;gap:2px;font-size:9.5px;color:#fef08a;font-weight:900;">' + f.price + coinBadge('sm') + '</span>' : '<span style="font-size:9px;">🔒</span>'));
          return (
            '<div class="lwl-opt ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-lfin="' + f.id + '">' +
            '<div style="display:flex;justify-content:flex-end;min-height:13px;">' + topBadge + '</div>' +
            '<div data-lk-skin-thumb="' + esc(f.id) + '" data-lk-skin-gun="' + esc(wId) + '" data-lk-ready="' + (cachedUrl ? '1' : '0') + '" style="height:48px;display:flex;align-items:center;justify-content:center;padding:0 2px;overflow:hidden;">' + thumbInner + '</div>' +
            '<div style="font-size:9.5px;font-weight:900;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(f.name) + '</div></div>'
          );
        }).join('');

        if (app) actionBtnHTML = '<button class="lw-btn-dark" style="width:100%;padding:8px;" disabled>' + esc(t('applied')) + '</button>';
        else if (owned) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;padding:8px;">' + esc(t('apply')) + '</button>';
        else actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;padding:8px;display:flex;align-items:center;justify-content:center;gap:6px;">' + coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + selObj.price + '</span></button>';
      } else if (isTracerTab) {
        const selObj = W.findTracer(previewTracer);
        const owned = st.unlockedTracers.indexOf(selObj.id) !== -1;
        const app = curEqTr === selObj.id;
        subTxt = (app ? 'APPLIED' : 'PREVIEW') + ' / ' + selObj.name;

        gridHTML = W.TRACERS_DATA.map(function (tr) {
          const u = st.unlockedTracers.indexOf(tr.id) !== -1;
          const eq = curEqTr === tr.id;
          const sel = previewTracer === tr.id;
          const lockLabel = tr.passTier ? ('T' + tr.passTier) : 'PASS';
          const topBadge = eq ? '<span style="color:#00e676;font-size:8.5px;font-weight:900;">APPLIED ✓</span>'
            : (u ? '<span style="color:#38bdf8;font-size:8.5px;font-weight:800;">OWNED</span>'
              : (tr.price > 0 ? '<span style="display:flex;align-items:center;gap:2px;font-size:9.5px;color:#fef08a;font-weight:900;">' + tr.price + coinBadge('sm') + '</span>' : '<span style="font-size:8.5px;color:#facc15;font-weight:900;">🔒 ' + lockLabel + '</span>'));
          return (
            '<div class="lwl-opt ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-ltr="' + tr.id + '">' +
            '<div style="display:flex;justify-content:flex-end;min-height:13px;">' + topBadge + '</div>' +
            '<div style="height:28px;display:flex;align-items:center;padding:0 2px;">' +
            (tr.id === 'NONE' ? '<div style="width:100%;text-align:center;color:#94a3b8;font-size:16px;">∅</div>' : W.getTracerPreviewSVG(tr.id, { height: 26 })) +
            '</div>' +
            '<div style="font-size:9.5px;font-weight:900;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(tr.name) + '</div></div>'
          );
        }).join('');

        if (app) actionBtnHTML = '<button class="lw-btn-dark" style="width:100%;padding:8px;" disabled>' + esc(t('applied')) + '</button>';
        else if (owned) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;padding:8px;">' + esc(t('apply')) + '</button>';
        else if (selObj.price > 0) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;padding:8px;display:flex;align-items:center;justify-content:center;gap:6px;">' + coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + selObj.price + '</span></button>';
        else actionBtnHTML = '<button class="lw-btn-dark" id="lwl-act" style="width:100%;padding:8px;color:#facc15;">🔒 LIGHT PASS' + (selObj.passTier ? (' T' + selObj.passTier) : '') + '</button>';
      } else {
        const selObj = previewCharm ? W.findCharm(previewCharm) : null;
        const owned = !selObj || st.unlockedCharms.indexOf(selObj.id) !== -1;
        const app = (curEqCh || null) === (selObj ? selObj.id : null);
        subTxt = (app ? 'APPLIED' : 'PREVIEW') + ' / ' + (selObj ? selObj.name : 'NONE');

        const noneTile =
          '<div class="lwl-opt ' + (!selObj ? 'sel' : '') + ' ' + (!curEqCh ? 'eq' : '') + '" data-lch="">' +
          '<div style="min-height:13px;"></div>' +
          '<div style="height:40px;display:flex;align-items:center;justify-content:center;font-size:18px;color:#94a3b8;">∅</div>' +
          '<div style="font-size:9.5px;font-weight:900;text-align:center;">NONE</div></div>';

        gridHTML = noneTile + W.CHARMS_DATA.map(function (c) {
          const u = st.unlockedCharms.indexOf(c.id) !== -1;
          const eq = curEqCh === c.id;
          const sel = selObj && selObj.id === c.id;
          return (
            '<div class="lwl-opt ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-lch="' + c.id + '">' +
            '<div style="display:flex;justify-content:flex-end;font-size:9px;font-weight:900;min-height:13px;">' +
            (eq ? '<span style="color:#00e676;">✓</span>' : (u ? '<span style="color:#38bdf8;">OWNED</span>' : '<span style="color:#fef08a;">' + c.price + ' C</span>')) + '</div>' +
            '<div style="height:40px;display:flex;align-items:center;justify-content:center;">' + W.getCharmSVG(c.id, { size: 40 }) + '</div>' +
            '<div style="font-size:9.5px;font-weight:900;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(c.name) + '</div></div>'
          );
        }).join('');

        const inspMini = selObj ? '<button class="lw-btn-dark" id="lwl-ch-3d" style="padding:8px 10px;font-size:11px;">3D</button>' : '';
        if (app) actionBtnHTML = '<div style="display:flex;gap:6px;">' + inspMini + '<button class="lw-btn-dark" style="flex:1;padding:8px;" disabled>' + esc(t('applied')) + '</button></div>';
        else if (owned) actionBtnHTML = '<div style="display:flex;gap:6px;">' + inspMini + '<button class="lw-btn-green" id="lwl-act" style="flex:1;padding:8px;">' + esc(t('apply')) + '</button></div>';
        else actionBtnHTML = '<div style="display:flex;gap:6px;">' + inspMini + '<button class="lw-btn-green" id="lwl-act" style="flex:1;padding:8px;display:flex;align-items:center;justify-content:center;gap:6px;">' + coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + selObj.price + '</span></button></div>';
      }

      if (subTxtEl) subTxtEl.textContent = subTxt;
      if (hintEl) {
        hintEl.textContent = isTracerTab
          ? 'SWIPE TO ROTATE 3D • TAP GUN OR TRACER TO FIRE 3D LASER'
          : 'SWIPE TO ROTATE 3D MODEL';
      }

      rightPanel.innerHTML =
        '<div style="font-family:var(--lw-font-hud);font-size:13px;font-weight:900;border-left:4px solid #00e676;padding-left:8px;flex-shrink:0;">CUSTOMIZE</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;flex-shrink:0;">' +
        ['FINISHES', 'TRACERS', 'CHARMS'].map(function (tb) {
          return '<button class="' + (looksTab === tb ? 'lw-btn-green' : 'lw-btn-dark') + '" data-ltab="' + tb + '" style="padding:6px 4px;font-size:9.5px;">' + esc(t(tb.toLowerCase())) + '</button>';
        }).join('') + '</div>' +
        '<div class="lw-scroll-y" id="lwl-vs" style="flex:1;min-height:0;"><div class="lwl-grid2">' + gridHTML + '</div></div>' +
        '<div style="flex-shrink:0;">' + actionBtnHTML + '</div>';

      const newVS = document.getElementById('lwl-vs');
      if (preserveScroll && newVS && savedScrollY > 0) {
        newVS.scrollTop = savedScrollY;
      }

      if (looksTab === 'FINISHES') {
        clearTimeout(looksThumbTimer);
        looksThumbTimer = setTimeout(function () {
          if (document.body.contains(rightPanel) && looksTab === 'FINISHES') {
            hydrateLooksSkinThumbnails(rightPanel, wId);
          }
        }, 70);
      }

      if (update3DModel && activeLooksViewer) {
        activeLooksViewer.updateOptions({
          finish: previewFinish,
          charm: previewCharm,
          parts: (st.attachments && st.attachments[wId]) || {}
        });
      }

      rightPanel.querySelectorAll('[data-ltab]').forEach(function (btn) {
        btn.onclick = function () {
          const nextTab = this.getAttribute('data-ltab');
          if (nextTab === looksTab) return;
          sfxUI('tab');
          looksTab = nextTab;
          const prevF = previewFinish;
          const prevC = previewCharm;
          previewFinish = curEqFin;
          previewTracer = curEqTr;
          previewCharm = curEqCh;
          const need3DReset = (prevF !== previewFinish) || (prevC !== previewCharm);
          refreshPanel(need3DReset, false);
        };
      });

      rightPanel.querySelectorAll('[data-lfin]').forEach(function (el) {
        el.onclick = function () {
          sfxUI('tip');
          previewFinish = this.getAttribute('data-lfin');
          refreshPanel(true, true);
        };
      });

      rightPanel.querySelectorAll('[data-ltr]').forEach(function (el) {
        el.onclick = function () {
          previewTracer = this.getAttribute('data-ltr');
          refreshPanel(false, true);
          if (previewTracer !== 'NONE') fire3DTracer(previewTracer);
          else sfxUI('tip');
        };
      });

      rightPanel.querySelectorAll('[data-lch]').forEach(function (el) {
        el.onclick = function () {
          sfxUI('tip');
          const v = this.getAttribute('data-lch');
          previewCharm = v || null;
          refreshPanel(true, true);
        };
      });

      const ch3dBtn = document.getElementById('lwl-ch-3d');
      if (ch3dBtn) {
        ch3dBtn.onclick = function () {
          openCharmPreviewModal(W.findCharm(previewCharm));
        };
      }

      const act = document.getElementById('lwl-act');
      if (act) {
        act.onclick = function () {
          if (looksTab === 'FINISHES') {
            const f = W.findFinish(previewFinish);
            if (st.unlockedFinishes.indexOf(f.id) !== -1) {
              sfxUI('claim');
              st.equippedFinishes[wId] = f.id;
              window.LW.save();
              refreshPanel(false, true);
            } else if (f.price > 0) {
              if (window.LW.spendCoins(f.price)) {
                sfxUI('buy');
                st.unlockedFinishes.push(f.id);
                st.equippedFinishes[wId] = f.id;
                window.LW.save();
                refreshPanel(false, true);
              } else {
                sfxUI('locked');
                window.LW.ui.showAlert(t('not_enough_c'));
              }
            }
          } else if (looksTab === 'TRACERS') {
            const tr = W.findTracer(previewTracer);
            if (st.unlockedTracers.indexOf(tr.id) !== -1) {
              sfxUI('claim');
              st.equippedTracers[wId] = tr.id;
              window.LW.save();
              refreshPanel(false, true);
              if (tr.id !== 'NONE') fire3DTracer(tr.id);
            } else if (tr.price > 0) {
              if (window.LW.spendCoins(tr.price)) {
                sfxUI('buy');
                st.unlockedTracers.push(tr.id);
                st.equippedTracers[wId] = tr.id;
                window.LW.save();
                refreshPanel(false, true);
                if (tr.id !== 'NONE') fire3DTracer(tr.id);
              } else {
                sfxUI('locked');
                window.LW.ui.showAlert(t('not_enough_c'));
              }
            } else {
              sfxUI('locked');
              window.LW.ui.showAlert('Unlock this exclusive tracer in LIGHT PASS!', tr.name);
            }
          } else {
            if (!previewCharm) {
              sfxUI('claim');
              delete st.equippedCharms[wId];
              window.LW.save();
              refreshPanel(false, true);
              return;
            }
            const c = W.findCharm(previewCharm);
            if (!c) return;
            if (st.unlockedCharms.indexOf(c.id) !== -1) {
              sfxUI('claim');
              st.equippedCharms[wId] = c.id;
              window.LW.save();
              refreshPanel(false, true);
            } else if (window.LW.spendCoins(c.price)) {
              sfxUI('buy');
              st.unlockedCharms.push(c.id);
              st.equippedCharms[wId] = c.id;
              window.LW.save();
              refreshPanel(false, true);
            } else {
              sfxUI('locked');
              window.LW.ui.showAlert(t('not_enough_c'));
            }
          }
        };
      }
    }

    document.getElementById('lwl-back').onclick = function () {
      sfxUI('back');
      looksTab = 'FINISHES';
      cleanupLooksViewer();
      root.remove();
      if (typeof onClose === 'function') onClose();
    };
    document.getElementById('lwl-inspect').onclick = openInspect;
    document.getElementById('lwl-coin').onclick = function () { sfxUI('tab'); if (window.LW.wheel) window.LW.wheel.open(); };

    refreshPanel(false, false);
  }

  window.LW = window.LW || {};
  window.LW.armory = {
    renderArmoryInto: renderArmoryInto,
    prepareOpen: prepareOpen,
    openGunsmith: openGunsmith,
    openLooks: openLooks,
    cleanup: function () {
      looksTab = 'FINISHES';
      cleanupArmoryViewer();
      cleanupSmithViewer();
      cleanupLooksViewer();
    }
  };
})();