/* store_v2.js - Laser Arena AR Store (3D Thumbnail Cards + Full-Popup Bright 3D Gun Viewer + Contrast Studio BG) */
(function () {
  let activeModalViewer = null;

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

  function cleanupModalViewer() {
    if (activeModalViewer) {
      try { activeModalViewer.destroy(); } catch (e) {}
      activeModalViewer = null;
    }
    const oldStage = document.getElementById('lwsp-gun-stage');
    if (oldStage && oldStage._lwCleanup3D) {
      try { oldStage._lwCleanup3D(); } catch (e) {}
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
      '.lws2-grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; }',
      '.lws2-grid-4 { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }',
      '.lws2-card { background:rgba(13,31,62,0.9); border:1px solid rgba(148,163,184,0.26); padding:10px; display:flex; flex-direction:column; justify-content:space-between; gap:8px; cursor:pointer; clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%); transition:border-color 0.14s, transform 0.12s; }',
      '.lws2-card:active { transform:scale(0.97); border-color:#38bdf8; }',
      '.lws2-price-bar { display:flex; align-items:center; justify-content:center; gap:6px; background:linear-gradient(180deg,#1d6fe8,#1249a8); color:#fff; font-family:var(--lw-font-hud); font-size:12px; font-weight:900; padding:6px 8px; clip-path:polygon(0 0,100% 0,100% calc(100% - 5px),calc(100% - 5px) 100%,0 100%); }',
      '.lws2-price-bar.owned { background:rgba(16,185,129,0.2); border:1px solid #00e676; color:#00e676; }'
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
    window.LW.ui.showAlert(label + ' unlocked! Added to ' + destName + '.', 'PURCHASED');
    if (typeof onAfter === 'function') onAfter();
  }

  function openWeaponPreviewModal(w, onAfterBuy) {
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
        fillPadding: 1.02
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
      cleanupModalViewer();
      wrap.remove();
      if (window.LW.lobby && typeof window.LW.lobby.cleanupHomeViewer === 'function') {
        window.LW.lobby.cleanupHomeViewer();
      }
      if (window.LW && window.LW.combat && typeof window.LW.combat.start === 'function') {
        window.LW.combat.start('TRY', { weaponId: w.id });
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

  function openItemConfirmModal(opts) {
    sfxUI('card');
    const old = document.getElementById('lw-st-item-modal');
    if (old) old.remove();

    const st = window.LW.state;
    const canBuy = st.coins >= opts.price;

    const wrap = document.createElement('div');
    wrap.id = 'lw-st-item-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:480px;text-align:center;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:17px;font-weight:900;">' + esc(opts.title || 'STORE') + '</span>' +
      '<button class="lw-btn-danger" id="lwim-x" style="padding:4px 12px;">✕</button></div>' +
      '<div style="display:flex;align-items:center;justify-content:center;padding:14px 0;min-height:90px;">' + opts.previewHTML + '</div>' +
      '<div class="font-hud" style="font-size:22px;font-weight:900;color:#fff;margin-bottom:6px;">' + esc(opts.name) + '</div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:18px;">' + esc(opts.desc || '') + '</div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwim-cancel" style="flex:0.8;padding:12px;">' + esc(t('cancel')) + '</button>' +
      '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwim-buy" style="flex:1.2;padding:12px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + opts.price + '</span></button>' +
      '</div></div>';

    document.body.appendChild(wrap);

    function close() { sfxUI('close'); wrap.remove(); }
    document.getElementById('lwim-x').onclick = close;
    document.getElementById('lwim-cancel').onclick = close;
    document.getElementById('lwim-buy').onclick = function () {
      buyItem(opts.rewardObj, opts.price, opts.name, opts.destName, function () {
        wrap.remove();
        if (typeof opts.onSuccess === 'function') opts.onSuccess();
      });
    };
  }

  function renderInto(container) {
    injectCSS();
    const st = window.LW.state;
    const W = window.LW.weapons;
    const R = window.LW.ranks;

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
            '<div class="lw-store-thumb-box" data-st-thumb="' + w.id + '"><div class="lw-thumb-shimmer"></div></div>' +
            '<div style="display:flex;gap:6px;">' +
            '<div class="lws2-price-bar" style="flex:1;">' + coinBadge('sm') + '<span>' + w.price + '</span></div>' +
            '</div></div>'
          );
        }).join('') + '</div>'
      : '<div style="background:rgba(16,185,129,0.12);border:1px solid #00e676;padding:12px;text-align:center;font-weight:800;color:#00e676;">ALL STORE GUNS UNLOCKED IN ARMORY ✓</div>';

    const gadgetsHTML = '<div class="lws2-grid-3">' + W.FIELD_KIT_DATA.map(function (g) {
      const owned = st.unlockedFieldKit.indexOf(g.id) !== -1;
      return (
        '<div class="lws2-card" data-sgad="' + g.id + '">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;"><span>' + esc(g.name) + '</span><span style="color:#38bdf8;">' + esc(g.rarity) + '</span></div>' +
        '<div style="height:64px;display:flex;align-items:center;justify-content:center;"><div style="width:48px;">' + W.getGadgetSVG(g.id) + '</div></div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + g.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    const storeTracers = W.TRACERS_DATA.filter(function (tr) { return tr.price > 0; });
    const tracersHTML = '<div class="lws2-grid-4">' + storeTracers.map(function (tr) {
      const owned = st.unlockedTracers.indexOf(tr.id) !== -1;
      return (
        '<div class="lws2-card" data-str="' + tr.id + '">' +
        '<div style="font-size:11px;font-weight:900;">' + esc(tr.name) + '</div>' +
        '<div style="height:40px;display:flex;align-items:center;justify-content:center;background:#07132a;padding:0 6px;">' +
        '<div style="width:100%;height:4px;border-radius:3px;background:' + tr.color + ';box-shadow:0 0 12px ' + tr.glow + ';"></div></div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + tr.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    const storeSkins = W.FINISHES_DATA.filter(function (f) { return f.price > 0; });
    const skinsHTML = '<div class="lws2-grid-3">' + storeSkins.map(function (f) {
      const owned = st.unlockedFinishes.indexOf(f.id) !== -1;
      return (
        '<div class="lws2-card" data-sskin="' + f.id + '">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;"><span>' + esc(f.name) + '</span><span style="color:#facc15;">' + esc(f.rarity) + '</span></div>' +
        '<div style="height:62px;display:flex;align-items:center;justify-content:center;">' + W.getWeaponSVG('rattler', { finish: f.id, charm: null }) + '</div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + f.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    const charmsHTML = '<div class="lws2-grid-4">' + W.CHARMS_DATA.map(function (c) {
      const owned = st.unlockedCharms.indexOf(c.id) !== -1;
      return (
        '<div class="lws2-card" data-scharm="' + c.id + '" style="align-items:center;">' +
        '<div style="font-size:10px;font-weight:900;">' + esc(c.name) + '</div>' +
        '<svg viewBox="-14 -2 28 26" width="38" height="36">' + W.getCharmMiniSVG(c.id) + '</svg>' +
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
        '<div style="height:44px;position:relative;overflow:hidden;background:#07132a;display:flex;align-items:center;padding-left:6px;"><div style="width:66px;">' + W.getWeaponSVG(st.equippedWeapon) + '</div>' + e.fxOverlay + '</div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + e.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    container.innerHTML =
      '<div class="lws2-wrap lw-scroll-y" id="lws2-scroll">' +
      '<div><div class="lws2-sec-title">GUNS &amp; BUNDLES (TAP FOR 3D &amp; TRY IN AR)</div>' + gunsHTML + '</div>' +
      '<div><div class="lws2-sec-title">GRENADES &amp; FIELD KIT</div>' + gadgetsHTML + '</div>' +
      '<div><div class="lws2-sec-title">LASER TRACERS</div>' + tracersHTML + '</div>' +
      '<div><div class="lws2-sec-title">GUN SKINS</div>' + skinsHTML + '</div>' +
      '<div><div class="lws2-sec-title">CHARMS</div>' + charmsHTML + '</div>' +
      '<div><div class="lws2-sec-title">TAG CARDS (FRAMES)</div>' + cardsHTML + '</div>' +
      '<div><div class="lws2-sec-title">TAG EFFECTS</div>' + fxHTML + '</div>' +
      '</div>';

    // Load real 3D snapshots asynchronously onto store cards (0 persistent WebGL contexts)
    if (window.LW && window.LW.w3d) {
      container.querySelectorAll('[data-st-thumb]').forEach(function (box) {
        const wId = box.getAttribute('data-st-thumb');
        window.LW.w3d.getThumbnail(wId).then(function (dataUrl) {
          if (!document.body.contains(box)) return;
          if (dataUrl) {
            box.innerHTML = '<img src="' + dataUrl + '" alt="' + esc(wId) + '" style="max-width:94%;max-height:92%;object-fit:contain;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.45));" />';
          } else {
            box.innerHTML = W.getWeaponSVG(wId, { finish: 'FACTORY' });
          }
        });
      });
    }

    function rerender() { renderInto(container); }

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
          previewHTML: '<div style="width:72px;">' + W.getGadgetSVG(g.id) + '</div>',
          rewardObj: { type: 'GADGET', val: g.id },
          destName: 'ARMORY → FIELD KIT',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-str]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-str');
        const tr = W.TRACERS_DATA.find(function (x) { return x.id === id; });
        if (!tr) return;
        if (st.unlockedTracers.indexOf(tr.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to LOOKS → TRACERS to apply.', tr.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK LASER TRACER',
          name: tr.name + ' LASER',
          desc: 'Fires ' + tr.name + ' colored laser beam in AR battle.',
          price: tr.price,
          previewHTML: '<div style="width:260px;height:6px;border-radius:3px;background:' + tr.color + ';box-shadow:0 0 16px ' + tr.glow + ';"></div>',
          rewardObj: { type: 'TRACER', val: tr.id },
          destName: 'LOOKS → TRACERS',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-sskin]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-sskin');
        const f = W.FINISHES_DATA.find(function (x) { return x.id === id; });
        if (!f) return;
        if (st.unlockedFinishes.indexOf(f.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to LOOKS → FINISHES to apply.', f.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK GUN SKIN',
          name: f.name + ' SKIN',
          desc: f.desc,
          price: f.price,
          previewHTML: '<div style="width:260px;">' + W.getWeaponSVG('rattler', { finish: f.id, charm: null }) + '</div>',
          rewardObj: { type: 'SKIN', val: f.id },
          destName: 'LOOKS → FINISHES',
          onSuccess: rerender
        });
      };
    });

    container.querySelectorAll('[data-scharm]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-scharm');
        const c = W.CHARMS_DATA.find(function (x) { return x.id === id; });
        if (!c) return;
        if (st.unlockedCharms.indexOf(c.id) !== -1) {
          sfxUI('tip');
          window.LW.ui.showAlert('Already owned! Go to LOOKS → CHARMS to apply.', c.name);
          return;
        }
        openItemConfirmModal({
          title: 'UNLOCK CHARM',
          name: c.name + ' CHARM',
          desc: 'Hangs on the side of your equipped gun.',
          price: c.price,
          previewHTML: '<svg viewBox="-14 -2 28 26" width="64" height="60">' + W.getCharmMiniSVG(c.id) + '</svg>',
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
          previewHTML: '<div style="width:250px;height:80px;position:relative;overflow:hidden;background:#07132a;display:flex;align-items:center;padding-left:12px;"><div style="width:110px;">' + W.getWeaponSVG(st.equippedWeapon) + '</div>' + e.fxOverlay + '</div>',
          rewardObj: { type: 'EFFECT', val: e.id },
          destName: 'RANKS → TAG EFFECTS',
          onSuccess: rerender
        });
      };
    });

    attachElasticY(document.getElementById('lws2-scroll'));
  }

  window.LW = window.LW || {};
  window.LW.store = {
    renderInto: renderInto
  };
})();