/* store_v2.js - Laser Arena AR v3.9.4 (FIXED: All-7-Gun 3D Skin Preview Toggle in GUN SKINS & Live 3D Modal, TRY Return to Exact Store Tab/Weapon via prepareOpen & returnTo, Fresh Re-Open Resets to Default First Tab & Scroll Top) */
(function () {
  let activeModalViewer = null;
  let activeVaultViewer = null;
  let activeItemViewer = null;
  let vaultFilterCat = 'ALL';
  let skinPreviewGunId = null;
  let pendingOpenTarget = null;

  function t(k) {
    return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k;
  }

  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function coinBadge(sz) {
    return '<span class="lw-c-coin ' + (sz || '') + '">C</span>';
  }

  function getActiveWeaponId() {
    if (window.LW && typeof window.LW.getEquippedWeapon === 'function') {
      return window.LW.getEquippedWeapon();
    }
    return (window.LW && window.LW.state && window.LW.state.equippedWeapon) || 'spark9';
  }

  function prepareOpen(tab, weaponId) {
    pendingOpenTarget = {
      tab: tab || 'ALL',
      weaponId: weaponId ? String(weaponId).toLowerCase() : null
    };
  }

  function cleanupModalViewer() {
    if (activeModalViewer) {
      try { activeModalViewer.destroy(); } catch (e) {}
      activeModalViewer = null;
    }
    if (activeVaultViewer) {
      try { activeVaultViewer.destroy(); } catch (e) {}
      activeVaultViewer = null;
    }
    if (activeItemViewer) {
      try { activeItemViewer.destroy(); } catch (e) {}
      activeItemViewer = null;
    }
    const oldStage = document.getElementById('lwsp-gun-stage');
    if (oldStage && oldStage._lwCleanup3D) {
      try { oldStage._lwCleanup3D(); } catch (e) {}
    }
    const oldItemStage = document.getElementById('lwim-3d-stage');
    if (oldItemStage && oldItemStage._lwCleanup3D) {
      try { oldItemStage._lwCleanup3D(); } catch (e) {}
    }
    const oldVStage = document.getElementById('lwvp-char-stage');
    if (oldVStage && oldVStage._lwChar3DCleanup) {
      try { oldVStage._lwChar3DCleanup(); } catch (e) {}
    }
  }

  function injectCSS() {
    if (document.getElementById('lw-store-v2-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-store-v2-css';
    s.textContent = [
      '.lws2-wrap { flex:1; min-height:0; overflow-y:auto; padding:6px 6px 26px 2px; display:flex; flex-direction:column; gap:16px; }',
      '.lws2-sec-title { font-family:var(--lw-font-hud); font-size:13px; font-weight:900; letter-spacing:1.2px; color:#38bdf8; margin-bottom:8px; display:flex; align-items:center; gap:8px; }',
      '.lws2-sec-title::before { content:""; width:4px; height:14px; background:#00e676; display:inline-block; }',
      '.lws2-vtabs { display:flex; gap:6px; overflow-x:auto; margin-bottom:8px; padding-bottom:2px; -webkit-overflow-scrolling:touch; }',
      '.lws2-vtab { flex:0 0 auto; background:rgba(15,34,68,0.88); border:1px solid rgba(148,163,184,0.28); color:#cbd5e1; font-family:var(--lw-font-hud); font-size:10px; font-weight:900; padding:4px 10px; cursor:pointer; }',
      '.lws2-vtab.active { background:#9333ea; border-color:#d8b4fe; color:#fff; }',
      '.lws2-gtabs { display:flex; gap:5px; overflow-x:auto; margin-bottom:8px; padding-bottom:2px; -webkit-overflow-scrolling:touch; }',
      '.lws2-gtab { flex:0 0 auto; background:rgba(15,34,68,0.88); border:1px solid rgba(56,189,248,0.28); color:#cbd5e1; font-family:var(--lw-font-hud); font-size:9.5px; font-weight:900; padding:4px 9px; cursor:pointer; }',
      '.lws2-gtab.active { background:#0284c7; border-color:#00e676; color:#fff; box-shadow:0 0 8px rgba(0,230,118,0.28); }',
      '.lws2-grid-3 { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }',
      '.lws2-grid-4 { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }',
      '.lws2-card { background:rgba(13,31,62,0.92); border:1px solid rgba(148,163,184,0.26); padding:9px 10px; display:flex; flex-direction:column; justify-content:space-between; gap:7px; cursor:pointer; min-width:0; clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%); transition:border-color 0.14s, transform 0.12s; }',
      '.lws2-card:active { transform:scale(0.97); border-color:#38bdf8; }',
      '.lws2-card.is-vault { border-color:rgba(192,132,252,0.34); background:linear-gradient(180deg,rgba(46,24,78,0.68),rgba(13,31,62,0.92)); }',
      '.lws2-price-bar { display:flex; align-items:center; justify-content:center; gap:6px; background:linear-gradient(180deg,#1d6fe8,#1249a8); color:#fff; font-family:var(--lw-font-hud); font-size:12px; font-weight:900; padding:6px 8px; clip-path:polygon(0 0,100% 0,100% calc(100% - 5px),calc(100% - 5px) 100%,0 100%); }',
      '.lws2-price-bar.vault-buy { background:linear-gradient(180deg,#a855f7,#7e22ce); }',
      '.lws2-price-bar.owned { background:rgba(16,185,129,0.2); border:1px solid #00e676; color:#00e676; }',
      '.lws2-vault-stage { width:100%; height:220px; position:relative; border-radius:6px; background:radial-gradient(circle at 50% 45%, rgba(168,85,247,0.22), rgba(7,19,42,0.92)); border:1px solid rgba(192,132,252,0.3); overflow:hidden; display:flex; align-items:center; justify-content:center; }',
      '.lws2-item-3d { width:100%; height:158px; position:relative; border-radius:6px; background:radial-gradient(circle at 50% 50%, rgba(56,189,248,0.20), rgba(5,16,38,0.92)); border:1px solid rgba(56,189,248,0.28); overflow:hidden; display:flex; align-items:center; justify-content:center; }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function attachElasticY(el) {
    if (!el) return;
    let startY = 0;
    let pull = 0;
    let active = false;
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      pull = 0;
      active = false;
      el.style.transition = 'none';
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      const atT = el.scrollTop <= 0;
      const atB = Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight;
      if ((atT && dy > 0) || (atB && dy < 0)) {
        active = true;
        const sign = dy < 0 ? -1 : 1;
        const ad = Math.abs(dy);
        pull = sign * (ad * 0.4) / (1 + ad * 0.0025);
        el.style.transform = 'translate3d(0,' + pull + 'px,0)';
      } else if (active) {
        pull = 0;
        el.style.transform = 'translate3d(0,0,0)';
        active = false;
      }
    }, { passive: true });
    function snap() {
      if (!active && pull === 0) return;
      el.style.transition = 'transform 0.42s cubic-bezier(0.22,1.35,0.36,1)';
      el.style.transform = 'translate3d(0,0,0)';
      pull = 0;
      active = false;
    }
    el.addEventListener('touchend', snap, { passive: true });
    el.addEventListener('touchcancel', snap, { passive: true });
  }

  function buyItem(rewardObj, price, label, destName, onAfter) {
    if (!window.LW.spendCoins(price)) {
      sfxUI('locked');
      window.LW.ui.showAlert(t('not_enough_c') + ' (' + price + ' C required)', 'STORE');
      return;
    }
    sfxUI('buy');
    window.LW.grantReward(rewardObj);
    try {
      window.dispatchEvent(new CustomEvent('lw:coins-updated', { detail: { coins: window.LW.state.coins } }));
    } catch (e) {}
    window.LW.ui.showAlert(label + ' unlocked! Added to ' + destName + '.', 'PURCHASED');
    if (typeof onAfter === 'function') onAfter();
  }

  function hydrateSkinThumbnails(container) {
    if (!container || !window.LW || !window.LW.w3d || typeof window.LW.w3d.getThumbnail !== 'function') return;
    container.querySelectorAll('[data-st-skin-thumb]').forEach(function (box) {
      const fId = box.getAttribute('data-st-skin-thumb');
      const gId = box.getAttribute('data-st-skin-gun');
      if (!fId || !gId) return;
      window.LW.w3d.getThumbnail(gId, fId).then(function (dataUrl) {
        if (!dataUrl || !document.body.contains(box)) return;
        // Guard against stale thumbnail overwrite after quick gun toggle
        if (box.getAttribute('data-st-skin-gun') !== gId) return;
        box.innerHTML =
          '<img src="' + dataUrl + '" alt="' + esc(gId + ' ' + fId) + '" ' +
          'style="max-width:96%;max-height:94%;width:auto;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.5));" />';
      });
    });
  }

  function openWeaponPreviewModal(w, onAfterBuy) {
    if (!w) return;
    sfxUI('card');
    cleanupModalViewer();
    const old = document.getElementById('lw-st-prev-modal');
    if (old) old.remove();

    const st = window.LW.state;
    const W = window.LW.weapons;
    const rCol = W.RARITY_COLORS[w.rarity] || '#38bdf8';
    const canBuy = st.coins >= w.price;

    const wrap = document.createElement('div');
    wrap.id = 'lw-st-prev-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:650px;width:96%;max-height:92dvh;overflow-y:auto;padding:14px 18px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<div><span class="font-hud" style="font-size:21px;font-weight:900;">' + esc(w.name) + '</span>' +
      '<span style="margin-left:8px;background:' + rCol + ';color:#fff;font-size:10px;font-weight:900;padding:2px 8px;">' + esc(w.rarity) + '</span>' +
      '<span style="margin-left:8px;font-size:10px;font-weight:800;color:#7dd3fc;">SWIPE TO ROTATE 3D</span></div>' +
      '<button class="lw-btn-danger" id="lwsp-x" style="padding:4px 12px;">✕</button></div>' +
      '<div class="lw-store-3d-stage">' +
      '<div id="lwsp-gun-stage" style="width:100%;height:100%;position:relative;"></div>' +
      '<button class="lw-btn-dark" id="lwsp-try" style="position:absolute;right:8px;bottom:8px;padding:6px 13px;font-size:11px;border-color:#38bdf8;color:#e0f2fe;background:rgba(8,22,48,0.85);z-index:8;">▶ ' + esc(t('try_in_ar')) + '</button>' +
      '</div>' +
      '<div style="font-size:12px;color:#cbd5e1;font-weight:700;margin:8px 0;">' + esc(w.storeDesc) + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;font-size:11px;font-weight:800;text-align:center;">' +
      '<div style="background:rgba(4,13,31,0.72);padding:5px;"><div style="color:#94a3b8;">DAMAGE</div><div class="font-hud" style="font-size:14px;color:#38bdf8;">' + w.dmg + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.72);padding:5px;"><div style="color:#94a3b8;">RPM</div><div class="font-hud" style="font-size:14px;color:#38bdf8;">' + w.rpm + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.72);padding:5px;"><div style="color:#94a3b8;">MAG</div><div class="font-hud" style="font-size:14px;color:#38bdf8;">' + w.mag + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.72);padding:5px;"><div style="color:#94a3b8;">RANGE</div><div class="font-hud" style="font-size:11px;color:#00e676;margin-top:3px;">' + esc(w.rangeLabel) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwsp-cancel" style="flex:0.7;padding:10px;">' + esc(t('cancel')) + '</button>' +
      '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsp-buy" style="flex:1.3;padding:10px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + w.price + '</span></button>' +
      '</div></div>';

    document.body.appendChild(wrap);

    const stageEl = document.getElementById('lwsp-gun-stage');
    if (stageEl && window.LW && window.LW.w3d) {
      activeModalViewer = window.LW.w3d.mountViewer(stageEl, {
        weaponId: w.id,
        finish: 'FACTORY',
        fillPadding: 1.15
      });
    }

    function cleanupAndClose() {
      sfxUI('close');
      cleanupModalViewer();
      wrap.remove();
    }

    document.getElementById('lwsp-x').onclick = cleanupAndClose;
    document.getElementById('lwsp-cancel').onclick = cleanupAndClose;
    document.getElementById('lwsp-try').onclick = function () {
      sfxUI('play');
      const tryTab = vaultFilterCat || 'ALL';
      const tryGunId = w.id;
      cleanupModalViewer();
      wrap.remove();
      if (window.LW.lobby && typeof window.LW.lobby.cleanupHomeViewer === 'function') {
        window.LW.lobby.cleanupHomeViewer();
      }
      if (window.LW && window.LW.combat && typeof window.LW.combat.start === 'function') {
        window.LW.combat.start('TRY', {
          weaponId: tryGunId,
          returnTo: { screen: 'STORE', tab: tryTab, weaponId: tryGunId }
        });
      }
    };
    document.getElementById('lwsp-buy').onclick = function () {
      buyItem({ type: 'WEAPON', val: w.id }, w.price, w.name, 'ARMORY', function () {
        cleanupModalViewer();
        wrap.remove();
        if (typeof onAfterBuy === 'function') onAfterBuy();
      });
    };
  }

  function openVaultPreviewModal(item, onAfterBuy) {
    sfxUI('card');
    cleanupModalViewer();
    const old = document.getElementById('lw-st-vault-modal');
    if (old) old.remove();

    const V = window.LW.vault;
    const st = window.LW.state;
    const catLbl = (V && V.CAT_LABELS && V.CAT_LABELS[item.category]) || item.category;
    const themeLbl = (V && V.THEME_LABELS && V.THEME_LABELS[item.theme]) || item.theme || '';
    const owned = V ? V.isUnlocked(item.category, item.id) : false;
    const canBuy = st.coins >= item.price;

    const wrap = document.createElement('div');
    wrap.id = 'lw-st-vault-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:480px;width:95%;text-align:center;padding:14px 18px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<div style="text-align:left;"><span class="font-hud" style="color:#d8b4fe;font-size:16px;font-weight:900;">VAULT • ' + esc(catLbl) + '</span>' +
      '<div style="font-size:10px;color:#94a3b8;font-weight:800;">' + esc(themeLbl) + ' • ' + esc(item.rarity || 'COMMON') + '</div></div>' +
      '<button class="lw-btn-danger" id="lwvp-x" style="padding:4px 12px;">✕</button></div>' +
      '<div id="lwvp-char-stage" class="lws2-vault-stage">' +
      '<div style="transform:scale(1.6);">' + (V ? V.getItemArtHTML(item.category, item) : '') + '</div>' +
      '</div>' +
      '<div class="font-hud" style="font-size:21px;font-weight:900;color:#fff;margin:10px 0 4px;">' + esc(item.name) + '</div>' +
      '<div style="font-size:12px;color:#cbd5e1;font-weight:700;margin-bottom:14px;">Unlocks directly inside <b>VAULT → ' + esc(catLbl) + '</b></div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwvp-cancel" style="flex:0.7;padding:11px;">' + esc(t('cancel')) + '</button>' +
      (owned
        ? '<button class="lw-btn-blue" id="lwvp-open" style="flex:1.3;padding:11px;">OPEN IN VAULT</button>'
        : '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwvp-buy" style="flex:1.3;padding:11px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
          coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + item.price + '</span></button>') +
      '</div></div>';

    document.body.appendChild(wrap);

    const vStage = document.getElementById('lwvp-char-stage');
    if (vStage && window.LW && window.LW.char3d && typeof window.LW.char3d.mountPreview === 'function') {
      const ov = {};
      if (item.category === 'DRESS') ov.DRESS = item.id;
      else if (item.category === 'SHIRT' || item.category === 'PANT') { ov.DRESS = ''; ov[item.category] = item.id; }
      else ov[item.category] = item.id;
      const previewLoadout = V ? V.getLoadout(ov) : {};
      activeVaultViewer = window.LW.char3d.mountPreview(vStage, {
        loadout: previewLoadout,
        rotatable: true,
        autoEmote: item.category === 'EMOTE' ? item.id : null
      });
    }

    function close() {
      sfxUI('close');
      cleanupModalViewer();
      wrap.remove();
    }

    document.getElementById('lwvp-x').onclick = close;
    document.getElementById('lwvp-cancel').onclick = close;

    const openBtn = document.getElementById('lwvp-open');
    if (openBtn) {
      openBtn.onclick = function () {
        sfxUI('tab');
        close();
        if (V && typeof V.openModal === 'function') V.openModal(item.category);
      };
    }

    const buyBtn = document.getElementById('lwvp-buy');
    if (buyBtn) {
      buyBtn.onclick = function () {
        if (!window.LW.spendCoins(item.price)) {
          sfxUI('locked');
          window.LW.ui.showAlert(t('not_enough_c') + ' (' + item.price + ' C required)', 'STORE');
          return;
        }
        sfxUI('buy');
        if (V && typeof V.unlockItem === 'function') {
          V.unlockItem(item.category, item.id);
        } else {
          window.LW.grantReward({ type: item.category, id: item.id, val: item.id });
        }
        try {
          window.dispatchEvent(new CustomEvent('lw:coins-updated', { detail: { coins: window.LW.state.coins } }));
        } catch (e) {}
        window.LW.ui.showAlert(item.name + ' unlocked! Added to VAULT → ' + catLbl + '.', 'PURCHASED');
        close();
        if (typeof onAfterBuy === 'function') onAfterBuy();
      };
    }
  }

  function openItemConfirmModal(opts) {
    sfxUI('card');
    cleanupModalViewer();
    const old = document.getElementById('lw-st-item-modal');
    if (old) old.remove();

    const st = window.LW.state;
    const canBuy = st.coins >= opts.price;
    const isOwned = !!opts.owned;

    const wrap = document.createElement('div');
    wrap.id = 'lw-st-item-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:500px;width:95%;text-align:center;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:17px;font-weight:900;">' + esc(opts.title || 'STORE') + '</span>' +
      '<button class="lw-btn-danger" id="lwim-x" style="padding:4px 12px;">✕</button></div>' +
      '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:6px 0;min-height:92px;">' + opts.previewHTML + '</div>' +
      '<div class="font-hud" style="font-size:21px;font-weight:900;color:#fff;margin-bottom:4px;">' + esc(opts.name) + '</div>' +
      '<div style="font-size:12.5px;color:#cbd5e1;font-weight:700;margin-bottom:14px;">' + esc(opts.desc || '') + '</div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwim-cancel" style="flex:0.8;padding:11px;">' + esc(isOwned ? t('close') : t('cancel')) + '</button>' +
      (isOwned
        ? '<button class="lw-btn-blue" id="lwim-owned-act" style="flex:1.2;padding:11px;">' + esc(opts.ownedLabel || 'OPEN IN LOOKS') + '</button>'
        : '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwim-buy" style="flex:1.2;padding:11px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
          coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + opts.price + '</span></button>') +
      '</div></div>';

    document.body.appendChild(wrap);

    if (typeof opts.onMounted === 'function') {
      try { activeItemViewer = opts.onMounted(wrap) || null; } catch (e) {}
    }

    function close() {
      sfxUI('close');
      cleanupModalViewer();
      wrap.remove();
    }
    document.getElementById('lwim-x').onclick = close;
    document.getElementById('lwim-cancel').onclick = close;

    const ownedBtn = document.getElementById('lwim-owned-act');
    if (ownedBtn) {
      ownedBtn.onclick = function () {
        sfxUI('tab');
        close();
        if (typeof opts.onOwnedAction === 'function') opts.onOwnedAction();
      };
    }

    const buyBtn = document.getElementById('lwim-buy');
    if (buyBtn) {
      buyBtn.onclick = function () {
        buyItem(opts.rewardObj, opts.price, opts.name, opts.destName, function () {
          cleanupModalViewer();
          wrap.remove();
          if (typeof opts.onSuccess === 'function') opts.onSuccess();
        });
      };
    }
  }

  function renderInto(container, preserveScroll) {
    injectCSS();
    const prevScrollEl = preserveScroll ? container.querySelector('#lws2-scroll') : null;
    const savedScrollY = prevScrollEl ? prevScrollEl.scrollTop : 0;

    const st = window.LW.state;
    const W = window.LW.weapons;
    const R = window.LW.ranks;
    const V = window.LW.vault;
    const eqWId = getActiveWeaponId();
    let autoOpenGunId = null;

    if (!preserveScroll) {
      if (pendingOpenTarget) {
        vaultFilterCat = pendingOpenTarget.tab || 'ALL';
        autoOpenGunId = pendingOpenTarget.weaponId || null;
        pendingOpenTarget = null;
      } else {
        vaultFilterCat = 'ALL';
      }
      skinPreviewGunId = eqWId;
    } else if (!skinPreviewGunId) {
      skinPreviewGunId = eqWId;
    }

    const lockedGuns = W.WEAPONS_DATA.filter(function (w) {
      return !w.free && !w.passOnly && st.unlockedWeapons.indexOf(w.id) === -1;
    });

    const gunsHTML = lockedGuns.length > 0
      ? '<div class="lws2-grid-3">' + lockedGuns.map(function (w) {
          const rc = W.RARITY_COLORS[w.rarity] || '#38bdf8';
          return (
            '<div class="lws2-card" data-swep="' + w.id + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:900;">' +
            '<span style="color:#fff;">' + esc(w.name) + '</span>' +
            '<span style="color:' + rc + ';">' + esc(w.classType) + '</span></div>' +
            '<div class="lw-store-thumb-box" data-st-thumb="' + w.id + '">' + W.getWeaponSkinPreviewSVG(w.id, 'FACTORY') + '</div>' +
            '<div style="display:flex;gap:6px;">' +
            '<div class="lws2-price-bar" style="flex:1;">' + coinBadge('sm') + '<span>' + w.price + '</span></div>' +
            '</div></div>'
          );
        }).join('') + '</div>'
      : '<div style="background:rgba(16,185,129,0.12);border:1px solid #00e676;padding:12px;text-align:center;font-weight:800;color:#00e676;">ALL STORE GUNS UNLOCKED IN ARMORY ✓</div>';

    let vaultSectionHTML = '';
    if (V && typeof V.getAllStoreItems === 'function') {
      const allVItems = V.getAllStoreItems();
      if (allVItems.length > 0) {
        const availableCats = [];
        allVItems.forEach(function (it) {
          if (it && it.category && availableCats.indexOf(it.category) === -1) {
            availableCats.push(it.category);
          }
        });
        if (vaultFilterCat !== 'ALL' && availableCats.indexOf(vaultFilterCat) === -1) {
          vaultFilterCat = 'ALL';
        }
        const vTabKeys = availableCats.length > 1 ? ['ALL'].concat(availableCats) : availableCats;
        const activeTabKey = vTabKeys.length === 1 ? vTabKeys[0] : vaultFilterCat;
        const filteredV = activeTabKey === 'ALL'
          ? allVItems
          : allVItems.filter(function (it) { return it.category === activeTabKey; });

        const vTabsHTML = '<div class="lws2-vtabs">' + vTabKeys.map(function (k) {
          const lbl = k === 'ALL' ? 'ALL' : ((V.CAT_LABELS && V.CAT_LABELS[k]) || k);
          return '<button type="button" class="lws2-vtab' + (activeTabKey === k ? ' active' : '') + '" data-svtab="' + k + '">' + esc(lbl) + '</button>';
        }).join('') + '</div>';

        const vCardsHTML = '<div class="lws2-grid-4">' + filteredV.map(function (it) {
          const owned = V.isUnlocked(it.category, it.id);
          const catLbl = (V.CAT_LABELS && V.CAT_LABELS[it.category]) || it.category;
          return (
            '<div class="lws2-card is-vault" data-svault="' + esc(it.category + '|' + it.id) + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;font-size:9px;font-weight:900;gap:4px;">' +
            '<span style="color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(it.name) + '</span>' +
            '<span style="color:#d8b4fe;flex-shrink:0;">' + esc(catLbl) + '</span></div>' +
            '<div style="height:58px;display:flex;align-items:center;justify-content:center;">' + V.getItemArtHTML(it.category, it) + '</div>' +
            '<div class="lws2-price-bar ' + (owned ? 'owned' : 'vault-buy') + '">' +
            (owned ? '✓ VAULT' : coinBadge('sm') + '<span>' + it.price + '</span>') + '</div></div>'
          );
        }).join('') + '</div>';

        vaultSectionHTML = '<div><div class="lws2-sec-title" style="color:#d8b4fe;">VAULT &amp; EMOTES</div>' + vTabsHTML + vCardsHTML + '</div>';
      }
    }

    const gadgetsHTML = '<div class="lws2-grid-3">' + W.FIELD_KIT_DATA.map(function (g) {
      const owned = st.unlockedFieldKit.indexOf(g.id) !== -1;
      return (
        '<div class="lws2-card" data-sgad="' + g.id + '">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;"><span>' + esc(g.name) + '</span><span style="color:#38bdf8;">' + esc(g.rarity) + '</span></div>' +
        '<div style="height:74px;display:flex;align-items:center;justify-content:center;"><div style="width:62px;">' + W.getGadgetSVG(g.id) + '</div></div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + g.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    const storeTracers = W.TRACERS_DATA.filter(function (tr) { return tr.price > 0; });
    const tracersHTML = '<div class="lws2-grid-4">' + storeTracers.map(function (tr) {
      const owned = st.unlockedTracers.indexOf(tr.id) !== -1;
      return (
        '<div class="lws2-card" data-str="' + tr.id + '">' +
        '<div style="font-size:11px;font-weight:900;">' + esc(tr.name) + '</div>' +
        '<div style="height:44px;display:flex;align-items:center;justify-content:center;background:#07132a;border:1px solid rgba(56,189,248,0.16);padding:0 6px;overflow:hidden;">' +
        W.getTracerPreviewSVG(tr.id, { height: 36 }) + '</div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + tr.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    // 7-Gun 3D Skin Preview Toggle Strip
    const skinGunObj = W.findWeapon(skinPreviewGunId);
    const gunToggleHTML = '<div class="lws2-gtabs" id="lws2-skin-gtabs">' + W.WEAPONS_DATA.map(function (gw) {
      return '<button type="button" class="lws2-gtab' + (gw.id === skinPreviewGunId ? ' active' : '') + '" data-ssgun="' + gw.id + '">' + esc(gw.name) + '</button>';
    }).join('') + '</div>';

    const storeSkins = W.FINISHES_DATA.filter(function (f) { return f.price > 0; });
    const skinsHTML = gunToggleHTML +
      '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">' + storeSkins.map(function (f) {
        const owned = st.unlockedFinishes.indexOf(f.id) !== -1;
        return (
          '<div class="lws2-card" data-sskin="' + f.id + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;gap:6px;">' +
          '<span>' + esc(f.name) + '</span>' +
          '<span style="display:flex;align-items:center;gap:5px;"><span style="background:rgba(56,189,248,0.18);border:1px solid #38bdf8;color:#7dd3fc;font-size:8.5px;padding:1px 4px;">3D</span><span style="color:#facc15;">' + esc(f.rarity) + '</span></span></div>' +
          '<div class="lw-store-thumb-box" data-st-skin-thumb="' + f.id + '" data-st-skin-gun="' + esc(skinPreviewGunId) + '" style="height:78px;display:flex;align-items:center;justify-content:center;padding:2px 6px;">' +
          W.getWeaponSkinPreviewSVG(skinPreviewGunId, f.id) + '</div>' +
          '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + f.price + '</span>') + '</div></div>'
        );
      }).join('') + '</div>';

    const charmsHTML = '<div class="lws2-grid-4">' + W.CHARMS_DATA.map(function (c) {
      const owned = st.unlockedCharms.indexOf(c.id) !== -1;
      return (
        '<div class="lws2-card" data-scharm="' + c.id + '" style="align-items:center;">' +
        '<div style="font-size:10px;font-weight:900;text-align:center;">' + esc(c.name) + '</div>' +
        '<div style="height:56px;display:flex;align-items:center;justify-content:center;">' + W.getCharmSVG(c.id, { size: 52 }) + '</div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '" style="width:100%;">' + (owned ? '✓' : coinBadge('sm') + '<span>' + c.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    const storeCards = R ? R.TAG_CARDS_LIST.filter(function (c) { return c.storeVisible; }) : [];
    const cardsHTML = '<div class="lws2-grid-4">' + storeCards.map(function (c) {
      const owned = st.unlockedCards.indexOf(c.id) !== -1;
      return (
        '<div class="lws2-card" data-scard="' + c.id + '">' +
        '<div style="font-size:10px;font-weight:900;">' + esc(c.name) + '</div>' +
        '<div style="height:44px;overflow:hidden;border:1px solid rgba(255,255,255,0.16);">' + c.art + '</div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + c.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    const storeFX = R ? R.TAG_EFFECTS_LIST.filter(function (e) { return e.storeVisible; }) : [];
    const fxHTML = '<div class="lws2-grid-3">' + storeFX.map(function (e) {
      const owned = st.unlockedEffects.indexOf(e.id) !== -1;
      return (
        '<div class="lws2-card" data-sfx="' + e.id + '">' +
        '<div style="font-size:11px;font-weight:900;">' + esc(e.name) + '</div>' +
        '<div style="height:44px;position:relative;overflow:hidden;background:#07132a;display:flex;align-items:center;padding-left:6px;"><div style="width:66px;">' + W.getWeaponSkinPreviewSVG(eqWId, 'FACTORY') + '</div>' + e.fxOverlay + '</div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + e.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    container.innerHTML =
      '<div class="lws2-wrap lw-scroll-y" id="lws2-scroll">' +
      '<div><div class="lws2-sec-title">GUNS &amp; BUNDLES (UNLOCKS IN ARMORY)</div>' + gunsHTML + '</div>' +
      vaultSectionHTML +
      '<div><div class="lws2-sec-title">GRENADES &amp; FIELD KIT</div>' + gadgetsHTML + '</div>' +
      '<div><div class="lws2-sec-title">LASER TRACERS</div>' + tracersHTML + '</div>' +
      '<div><div class="lws2-sec-title" id="lws2-skin-title">GUN SKINS (3D PREVIEW • ' + esc(skinGunObj.name) + ')</div>' + skinsHTML + '</div>' +
      '<div><div class="lws2-sec-title">CHARMS (TAP FOR 3D PREVIEW)</div>' + charmsHTML + '</div>' +
      '<div><div class="lws2-sec-title">TAG CARDS (FRAMES)</div>' + cardsHTML + '</div>' +
      '<div><div class="lws2-sec-title">TAG EFFECTS</div>' + fxHTML + '</div>' +
      '</div>';

    const scrollEl = document.getElementById('lws2-scroll');
    if (scrollEl) {
      scrollEl.scrollTop = preserveScroll ? savedScrollY : 0;
    }

    if (window.LW && window.LW.w3d) {
      container.querySelectorAll('[data-st-thumb]').forEach(function (box) {
        const wId = box.getAttribute('data-st-thumb');
        window.LW.w3d.getThumbnail(wId).then(function (dataUrl) {
          if (!document.body.contains(box) || !dataUrl) return;
          box.innerHTML = '<img src="' + dataUrl + '" alt="' + esc(wId) + '" style="max-width:94%;max-height:92%;object-fit:contain;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.45));" />';
        });
      });
      hydrateSkinThumbnails(container);
    }

    function rerender() { renderInto(container, true); }

    container.querySelectorAll('[data-ssgun]').forEach(function (btn) {
      btn.onclick = function () {
        const nextGun = this.getAttribute('data-ssgun');
        if (!nextGun || nextGun === skinPreviewGunId) return;
        sfxUI('tip');
        skinPreviewGunId = nextGun;
        const gObj = W.findWeapon(skinPreviewGunId);
        const titleEl = document.getElementById('lws2-skin-title');
        if (titleEl && gObj) titleEl.textContent = 'GUN SKINS (3D PREVIEW • ' + gObj.name + ')';
        container.querySelectorAll('[data-ssgun]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-ssgun') === skinPreviewGunId);
        });
        container.querySelectorAll('[data-st-skin-thumb]').forEach(function (box) {
          const fId = box.getAttribute('data-st-skin-thumb');
          box.setAttribute('data-st-skin-gun', skinPreviewGunId);
          box.innerHTML = W.getWeaponSkinPreviewSVG(skinPreviewGunId, fId);
        });
        hydrateSkinThumbnails(container);
      };
    });

    container.querySelectorAll('[data-svtab]').forEach(function (btn) {
      btn.onclick = function () {
        sfxUI('tab');
        vaultFilterCat = this.getAttribute('data-svtab') || 'ALL';
        rerender();
      };
    });

    container.querySelectorAll('[data-svault]').forEach(function (el) {
      el.onclick = function () {
        if (!V) return;
        const parts = String(this.getAttribute('data-svault') || '').split('|');
        const item = V.findItem(parts[0], parts[1]);
        if (item) openVaultPreviewModal(item, rerender);
      };
    });

    container.querySelectorAll('[data-swep]').forEach(function (el) {
      el.onclick = function () {
        const w = W.findWeapon(this.getAttribute('data-swep'));
        openWeaponPreviewModal(w, rerender);
      };
    });

    container.querySelectorAll('[data-sgad]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-sgad');
        const g = W.FIELD_KIT_DATA.find(function (x) { return x.id === id; });
        if (!g) return;
        if (st.unlockedFieldKit.indexOf(g.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to ARMORY → FIELD KIT to equip.', g.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK GADGET',
          name: g.name,
          desc: g.desc,
          price: g.price,
          previewHTML: '<div style="width:104px;">' + W.getGadgetSVG(g.id) + '</div>',
          rewardObj: { type: 'GADGET', val: g.id },
          destName: 'ARMORY → FIELD KIT',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-str]').forEach(function (el) {
      el.onclick = function () {
        const tr = W.findTracer(this.getAttribute('data-str'));
        if (!tr || tr.id === 'NONE') return;
        if (st.unlockedTracers.indexOf(tr.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to LOOKS → TRACERS to apply.', tr.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK LASER TRACER',
          name: tr.name + ' LASER',
          desc: 'Fires animated ' + tr.name + ' laser bolts in AR & Clash 3D.',
          price: tr.price,
          previewHTML: '<div style="width:100%;max-width:340px;background:#061229;border:1px solid rgba(56,189,248,0.28);padding:12px;">' + W.getTracerPreviewSVG(tr.id, { height: 52 }) + '</div>',
          rewardObj: { type: 'TRACER', val: tr.id },
          destName: 'LOOKS → TRACERS',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-sskin]').forEach(function (el) {
      el.onclick = function () {
        const f = W.findFinish(this.getAttribute('data-sskin'));
        if (!f || f.id === 'FACTORY') return;
        let curModalGunId = skinPreviewGunId || eqWId;
        const alreadyOwned = st.unlockedFinishes.indexOf(f.id) !== -1;
        const modalGunBar =
          '<div class="lws2-gtabs" style="width:100%;margin-bottom:0;justify-content:flex-start;">' +
          W.WEAPONS_DATA.map(function (gw) {
            return '<button type="button" class="lws2-gtab' + (gw.id === curModalGunId ? ' active' : '') + '" data-imgun="' + gw.id + '">' + esc(gw.name) + '</button>';
          }).join('') + '</div>';

        openItemConfirmModal({
          title: alreadyOwned ? '3D SKIN PREVIEW (OWNED)' : 'UNLOCK 3D GUN SKIN',
          name: f.name,
          desc: f.desc + ' (Unlocks for ALL 7 guns! Swipe to rotate 3D)',
          price: f.price,
          owned: alreadyOwned,
          ownedLabel: 'OPEN IN LOOKS',
          onOwnedAction: function () {
            if (window.LW.armory && typeof window.LW.armory.openLooks === 'function') {
              window.LW.armory.openLooks();
            }
          },
          previewHTML:
            '<div class="lws2-item-3d" id="lwim-3d-stage">' + W.getWeaponSkinPreviewSVG(curModalGunId, f.id) + '</div>' +
            modalGunBar,
          onMounted: function (wrapEl) {
            const stEl = document.getElementById('lwim-3d-stage');
            const viewer = (stEl && window.LW.w3d)
              ? window.LW.w3d.mountViewer(stEl, {
                  weaponId: curModalGunId,
                  finish: f.id,
                  fillPadding: 1.12
                })
              : null;
            if (wrapEl) {
              wrapEl.querySelectorAll('[data-imgun]').forEach(function (gb) {
                gb.onclick = function () {
                  const ng = this.getAttribute('data-imgun');
                  if (!ng || ng === curModalGunId) return;
                  sfxUI('tip');
                  curModalGunId = ng;
                  wrapEl.querySelectorAll('[data-imgun]').forEach(function (x) {
                    x.classList.toggle('active', x.getAttribute('data-imgun') === curModalGunId);
                  });
                  if (viewer && typeof viewer.updateOptions === 'function') {
                    viewer.updateOptions({ weaponId: curModalGunId, finish: f.id });
                  }
                };
              });
            }
            return viewer;
          },
          rewardObj: { type: 'SKIN', val: f.id },
          destName: 'LOOKS → FINISHES',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-scharm]').forEach(function (el) {
      el.onclick = function () {
        const c = W.findCharm(this.getAttribute('data-scharm'));
        if (!c) return;
        if (st.unlockedCharms.indexOf(c.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to LOOKS → CHARMS to apply.', c.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK 3D CHARM',
          name: c.name + ' CHARM',
          desc: 'Shiny 3D charm mounted right on your gun rail.',
          price: c.price,
          previewHTML: '<div class="lws2-item-3d" id="lwim-3d-stage">' + W.getCharmSVG(c.id, { size: 92 }) + '</div>',
          onMounted: function () {
            const stEl = document.getElementById('lwim-3d-stage');
            if (stEl && window.LW.w3d && typeof window.LW.w3d.mountCharmViewer === 'function') {
              return window.LW.w3d.mountCharmViewer(stEl, c.id);
            }
            return null;
          },
          rewardObj: { type: 'CHARM', val: c.id },
          destName: 'LOOKS → CHARMS',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-scard]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-scard');
        const c = R && R.TAG_CARDS_LIST.find(function (x) { return x.id === id; });
        if (!c) return;
        if (st.unlockedCards.indexOf(c.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to RANKS → TAG CARDS to equip.', c.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK TAG CARD FRAME',
          name: c.name,
          desc: 'Appears behind your name on battle tag banners.',
          price: c.price,
          previewHTML: '<div style="width:250px;height:95px;overflow:hidden;border:1px solid rgba(255,255,255,0.2);">' + c.art + '</div>',
          rewardObj: { type: 'CARD', val: c.id },
          destName: 'RANKS → TAG CARDS',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-sfx]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-sfx');
        const e = R && R.TAG_EFFECTS_LIST.find(function (x) { return x.id === id; });
        if (!e) return;
        if (st.unlockedEffects.indexOf(e.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to RANKS → TAG EFFECTS to equip.', e.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK TAG EFFECT',
          name: e.name + ' EFFECT',
          desc: 'Animated live effect on your battle tag banner.',
          price: e.price,
          previewHTML: '<div style="width:250px;height:80px;position:relative;overflow:hidden;background:#07132a;display:flex;align-items:center;padding-left:12px;"><div style="width:110px;">' + W.getWeaponSkinPreviewSVG(eqWId, 'FACTORY') + '</div>' + e.fxOverlay + '</div>',
          rewardObj: { type: 'EFFECT', val: e.id },
          destName: 'RANKS → TAG EFFECTS',
          onSuccess: rerender
        });
      };
    });

    attachElasticY(scrollEl);

    // Reopen exact tried gun's 3D preview popup when returning from TRY
    if (autoOpenGunId && lockedGuns.some(function (lw) { return lw.id === autoOpenGunId; })) {
      const targetGun = W.findWeapon(autoOpenGunId);
      setTimeout(function () {
        if (document.body.contains(container) && targetGun) {
          openWeaponPreviewModal(targetGun, rerender);
        }
      }, 45);
    }
  }

  window.LW = window.LW || {};
  window.LW.store = {
    renderInto: renderInto,
    prepareOpen: prepareOpen,
    cleanup: cleanupModalViewer
  };
})();