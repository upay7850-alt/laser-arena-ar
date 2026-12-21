/* store_v2.js - Pure Golden-C Store (Locked Guns + TRY IN AR, Gadgets, Skins, Tracers, Charms, Frames & FX) */
(function () {
  function t(k) {
    return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k;
  }

  function sfxUI(k) {
    if (window.LW && window.LW.sfx) window.LW.sfx.playUI(k);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function coinBadge(sz) {
    return '<span class="lw-c-coin ' + (sz || '') + '">C</span>';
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
      '.lws2-grid-5 { display:grid; grid-template-columns:repeat(5,1fr); gap:9px; }',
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
      '<div class="lw-modal-box" style="max-width:600px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<div><span class="font-hud" style="font-size:22px;font-weight:900;">' + esc(w.name) + '</span>' +
      '<span style="margin-left:8px;background:' + rCol + ';color:#fff;font-size:10px;font-weight:900;padding:2px 8px;">' + esc(w.rarity) + '</span></div>' +
      '<button class="lw-btn-danger" id="lwsp-x" style="padding:4px 12px;">✕</button></div>' +
      '<div style="display:flex;align-items:center;justify-content:center;padding:8px 0;position:relative;">' +
      '<div style="width:320px;max-width:90%;filter:drop-shadow(0 14px 24px rgba(0,0,0,0.75));">' + W.getWeaponSVG(w.id, { finish: 'FACTORY' }) + '</div>' +
      '<button class="lw-btn-dark" id="lwsp-try" style="position:absolute;right:4px;bottom:8px;padding:7px 14px;font-size:11px;border-color:#38bdf8;color:#7dd3fc;">▶ ' + esc(t('try_in_ar')) + '</button>' +
      '</div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:10px;">' + esc(w.storeDesc) + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;font-size:11px;font-weight:800;text-align:center;">' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">DAMAGE</div><div class="font-hud" style="font-size:15px;color:#38bdf8;">' + w.dmg + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">RPM</div><div class="font-hud" style="font-size:15px;color:#38bdf8;">' + w.rpm + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">MAG</div><div class="font-hud" style="font-size:15px;color:#38bdf8;">' + w.mag + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">RANGE</div><div class="font-hud" style="font-size:12px;color:#00e676;margin-top:3px;">' + esc(w.rangeLabel) + '</div></div>' +
      '</div>' +
      '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsp-buy" style="width:100%;padding:12px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + w.price + '</span></button>' +
      '</div>';

    document.body.appendChild(wrap);

    document.getElementById('lwsp-x').onclick = function () { sfxUI('close'); wrap.remove(); };
    document.getElementById('lwsp-try').onclick = function () {
      sfxUI('play');
      wrap.remove();
      if (window.LW && window.LW.combat && typeof window.LW.combat.start === 'function') {
        window.LW.combat.start('TRY', { weaponId: w.id });
      } else {
        window.LW.ui.showAlert('AR Combat module ready soon!', 'TRY IN AR');
      }
    };
    document.getElementById('lwsp-buy').onclick = function () {
      buyItem({ type: 'WEAPON', val: w.id }, w.price, w.name, 'ARMORY', function () {
        wrap.remove();
        if (typeof onAfterBuy === 'function') onAfterBuy();
      });
    };
  }

  function renderInto(container) {
    injectCSS();
    const st = window.LW.state;
    const W = window.LW.weapons;
    const R = window.LW.ranks;

    // 1. ONLY LOCKED store-buyable Guns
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
            '<div style="height:68px;display:flex;align-items:center;justify-content:center;">' + W.getWeaponSVG(w.id, { finish: 'FACTORY' }) + '</div>' +
            '<div style="display:flex;gap:6px;">' +
            '<div class="lws2-price-bar" style="flex:1;">' + coinBadge('sm') + '<span>' + w.price + '</span></div>' +
            '</div></div>'
          );
        }).join('') + '</div>'
      : '<div style="background:rgba(16,185,129,0.12);border:1px solid #00e676;padding:12px;text-align:center;font-weight:800;color:#00e676;">ALL STORE GUNS UNLOCKED IN ARMORY ✓</div>';

    // 2. FIELD KIT (Grenades)
    const gadgetsHTML = '<div class="lws2-grid-3">' + W.FIELD_KIT_DATA.map(function (g) {
      const owned = st.unlockedFieldKit.indexOf(g.id) !== -1;
      return (
        '<div class="lws2-card" data-sgad="' + g.id + '">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;"><span>' + esc(g.name) + '</span><span style="color:#38bdf8;">' + esc(g.rarity) + '</span></div>' +
        '<div style="height:64px;display:flex;align-items:center;justify-content:center;"><div style="width:48px;">' + W.getGadgetSVG(g.id) + '</div></div>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '">' + (owned ? '✓ ' + esc(t('owned')) : coinBadge('sm') + '<span>' + g.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    // 3. STORE TRACERS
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

    // 4. STORE GUN SKINS (Finishes)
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

    // 5. CHARMS
    const charmsHTML = '<div class="lws2-grid-4">' + W.CHARMS_DATA.map(function (c) {
      const owned = st.unlockedCharms.indexOf(c.id) !== -1;
      return (
        '<div class="lws2-card" data-scharm="' + c.id + '" style="align-items:center;">' +
        '<div style="font-size:10px;font-weight:900;">' + esc(c.name) + '</div>' +
        '<svg viewBox="-14 -2 28 26" width="38" height="36">' + W.getCharmMiniSVG(c.id) + '</svg>' +
        '<div class="lws2-price-bar ' + (owned ? 'owned' : '') + '" style="width:100%;">' + (owned ? '✓' : coinBadge('sm') + '<span>' + c.price + '</span>') + '</div></div>'
      );
    }).join('') + '</div>';

    // 6. CALLING CARDS & TAG EFFECTS (Synced straight to RANKS!)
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
      '<div><div class="lws2-sec-title">GUNS &amp; BUNDLES (TAP TO TRY IN AR)</div>' + gunsHTML + '</div>' +
      '<div><div class="lws2-sec-title">GRENADES &amp; FIELD KIT</div>' + gadgetsHTML + '</div>' +
      '<div><div class="lws2-sec-title">LASER TRACERS</div>' + tracersHTML + '</div>' +
      '<div><div class="lws2-sec-title">GUN SKINS</div>' + skinsHTML + '</div>' +
      '<div><div class="lws2-sec-title">CHARMS</div>' + charmsHTML + '</div>' +
      '<div><div class="lws2-sec-title">TAG CARDS (FRAMES)</div>' + cardsHTML + '</div>' +
      '<div><div class="lws2-sec-title">TAG EFFECTS</div>' + fxHTML + '</div>' +
      '</div>';

    function rerender() { renderInto(container); }

    // Bind purchase & preview actions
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
        if (st.unlockedFieldKit.indexOf(g.id) !== -1) { sfxUI('tip'); return; }
        buyItem({ type: 'GADGET', val: g.id }, g.price, g.name, 'ARMORY → FIELD KIT', rerender);
      };
    });

    container.querySelectorAll('[data-str]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-str');
        const tr = W.TRACERS_DATA.find(function (x) { return x.id === id; });
        if (!tr || st.unlockedTracers.indexOf(tr.id) !== -1) return;
        buyItem({ type: 'TRACER', val: tr.id }, tr.price, tr.name + ' Laser', 'LOOKS → TRACERS', rerender);
      };
    });

    container.querySelectorAll('[data-sskin]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-sskin');
        const f = W.FINISHES_DATA.find(function (x) { return x.id === id; });
        if (!f || st.unlockedFinishes.indexOf(f.id) !== -1) return;
        buyItem({ type: 'SKIN', val: f.id }, f.price, f.name + ' Skin', 'LOOKS → FINISHES', rerender);
      };
    });

    container.querySelectorAll('[data-scharm]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-scharm');
        const c = W.CHARMS_DATA.find(function (x) { return x.id === id; });
        if (!c || st.unlockedCharms.indexOf(c.id) !== -1) return;
        buyItem({ type: 'CHARM', val: c.id }, c.price, c.name + ' Charm', 'LOOKS → CHARMS', rerender);
      };
    });

    container.querySelectorAll('[data-scard]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-scard');
        const c = R && R.TAG_CARDS_LIST.find(function (x) { return x.id === id; });
        if (!c || st.unlockedCards.indexOf(c.id) !== -1) return;
        buyItem({ type: 'CARD', val: c.id }, c.price, c.name + ' Frame', 'RANKS → TAG CARDS', rerender);
      };
    });

    container.querySelectorAll('[data-sfx]').forEach(function (el) {
      el.onclick = function () {
        const id = this.getAttribute('data-sfx');
        const e = R && R.TAG_EFFECTS_LIST.find(function (x) { return x.id === id; });
        if (!e || st.unlockedEffects.indexOf(e.id) !== -1) return;
        buyItem({ type: 'EFFECT', val: e.id }, e.price, e.name + ' Effect', 'RANKS → TAG EFFECTS', rerender);
      };
    });

    attachElasticY(document.getElementById('lws2-scroll'));
  }

  window.LW = window.LW || {};
  window.LW.store = {
    renderInto: renderInto
  };
})();