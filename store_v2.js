/* store_v2.js - Production-Grade Golden-C Store with 3D GLB Weapon Preview + Universal Purchase Modals */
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

  function attach3D(el) {
    if (!el) return;
    let rx = 0;
    let ry = 0;
    let down = false;
    let sx = 0;
    let sy = 0;
    el.addEventListener('pointerdown', function (e) {
      down = true; sx = e.clientX; sy = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    el.addEventListener('pointermove', function (e) {
      if (!down) return;
      ry += (e.clientX - sx) * 0.45;
      rx -= (e.clientY - sy) * 0.3;
      rx = Math.max(-32, Math.min(32, rx));
      sx = e.clientX; sy = e.clientY;
      el.style.transform = 'rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg)';
    });
    function up() { down = false; }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[data-lw-dyn="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') return resolve();
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.setAttribute('data-lw-dyn', src);
      s.onload = function () { s.setAttribute('data-loaded', '1'); resolve(); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function ensureThreeLoaded() {
    const p = 'https:' + '//';
    const threeUrl = p + 'cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
    const gltfUrl = p + 'cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js';
    if (!window.THREE) await loadScriptOnce(threeUrl);
    if (window.THREE && !window.THREE.GLTFLoader) {
      await loadScriptOnce(gltfUrl).catch(function () {});
    }
    return !!(window.THREE && window.THREE.GLTFLoader);
  }

  // Smooth 3D weapon mounter for store preview modal with memory cleanup
  function mountGLBWeapon(containerEl, weaponId, fallbackSVGHTML) {
    if (!containerEl) return;
    if (containerEl._lwCleanup3D) {
      try { containerEl._lwCleanup3D(); } catch (e) {}
    }

    containerEl.innerHTML =
      '<div class="lw-3d-fallback" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;">' +
      fallbackSVGHTML + '</div>';

    ensureThreeLoaded().then(function (ok) {
      if (!ok || !document.body.contains(containerEl)) return;
      const THREE = window.THREE;
      const glbPath = './' + weaponId + '.glb';

      const w = containerEl.clientWidth || 320;
      const h = containerEl.clientHeight || 140;
      if (w <= 0 || h <= 0) return;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
      camera.position.set(0, 0, 3.4);

      let renderer = null;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
        renderer.setSize(w, h);
      } catch (err) {
        return;
      }

      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
      fillLight.position.set(-6, -3, -4);
      scene.add(fillLight);

      const pivot = new THREE.Group();
      scene.add(pivot);

      let animId = null;
      let isAlive = true;

      function renderFrame() {
        if (!isAlive) return;
        renderer.render(scene, camera);
        animId = requestAnimationFrame(renderFrame);
      }

      const loader = new THREE.GLTFLoader();
      loader.load(glbPath, function (gltf) {
        if (!isAlive || !document.body.contains(containerEl)) return;
        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetScale = 2.05 / maxDim;

        model.position.sub(center);
        model.scale.set(targetScale, targetScale, targetScale);
        pivot.add(model);

        pivot.rotation.y = -Math.PI / 2.3;
        pivot.rotation.x = 0.08;

        const fb = containerEl.querySelector('.lw-3d-fallback');
        if (fb) fb.style.display = 'none';

        renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none;';
        containerEl.appendChild(renderer.domElement);
        renderFrame();

        let down = false;
        let sx = 0, sy = 0;
        renderer.domElement.addEventListener('pointerdown', function (e) {
          down = true;
          sx = e.clientX; sy = e.clientY;
          try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {}
        });
        renderer.domElement.addEventListener('pointermove', function (e) {
          if (!down) return;
          pivot.rotation.y += (e.clientX - sx) * 0.014;
          pivot.rotation.x = Math.max(-0.6, Math.min(0.6, pivot.rotation.x + (e.clientY - sy) * 0.01));
          sx = e.clientX; sy = e.clientY;
        });
        function stopDrag() { down = false; }
        renderer.domElement.addEventListener('pointerup', stopDrag);
        renderer.domElement.addEventListener('pointercancel', stopDrag);
      }, undefined, function () {
        attach3D(containerEl.querySelector('.lw-3d-fallback'));
      });

      containerEl._lwCleanup3D = function () {
        isAlive = false;
        if (animId) cancelAnimationFrame(animId);
        if (renderer) {
          try { renderer.dispose(); } catch (e) {}
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.remove();
          }
        }
      };
    });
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

  // 1. Weapon Preview & Confirmation Modal with 3D GLB Integration
  function openWeaponPreviewModal(w, onAfterBuy) {
    sfxUI('card');
    const old = document.getElementById('lw-st-prev-modal');
    if (old) {
      const oldStage = old.querySelector('#lwsp-gun-stage');
      if (oldStage && oldStage._lwCleanup3D) {
        try { oldStage._lwCleanup3D(); } catch (e) {}
      }
      old.remove();
    }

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
      '<div id="lwsp-gun-stage" style="width:340px;max-width:92%;height:150px;position:relative;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 14px 24px rgba(0,0,0,0.75));"></div>' +
      '<button class="lw-btn-dark" id="lwsp-try" style="position:absolute;right:4px;bottom:8px;padding:7px 14px;font-size:11px;border-color:#38bdf8;color:#7dd3fc;z-index:5;">▶ ' + esc(t('try_in_ar')) + '</button>' +
      '</div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:10px;">' + esc(w.storeDesc) + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;font-size:11px;font-weight:800;text-align:center;">' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">DAMAGE</div><div class="font-hud" style="font-size:15px;color:#38bdf8;">' + w.dmg + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">RPM</div><div class="font-hud" style="font-size:15px;color:#38bdf8;">' + w.rpm + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">MAG</div><div class="font-hud" style="font-size:15px;color:#38bdf8;">' + w.mag + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.7);padding:6px;"><div style="color:#94a3b8;">RANGE</div><div class="font-hud" style="font-size:12px;color:#00e676;margin-top:3px;">' + esc(w.rangeLabel) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwsp-cancel" style="flex:0.7;padding:12px;">' + esc(t('cancel')) + '</button>' +
      '<button class="' + (canBuy ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsp-buy" style="flex:1.3;padding:12px;display:flex;align-items:center;justify-content:center;gap:8px;">' +
      coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + w.price + '</span></button>' +
      '</div></div>';

    document.body.appendChild(wrap);

    const stageEl = document.getElementById('lwsp-gun-stage');
    if (stageEl) {
      mountGLBWeapon(stageEl, w.id, W.getWeaponSVG(w.id, { finish: 'FACTORY' }));
    }

    function cleanupAndClose() {
      sfxUI('close');
      if (stageEl && stageEl._lwCleanup3D) {
        try { stageEl._lwCleanup3D(); } catch (e) {}
      }
      wrap.remove();
    }

    document.getElementById('lwsp-x').onclick = cleanupAndClose;
    document.getElementById('lwsp-cancel').onclick = cleanupAndClose;
    document.getElementById('lwsp-try').onclick = function () {
      sfxUI('play');
      if (stageEl && stageEl._lwCleanup3D) {
        try { stageEl._lwCleanup3D(); } catch (e) {}
      }
      wrap.remove();
      if (window.LW && window.LW.combat && typeof window.LW.combat.start === 'function') {
        window.LW.combat.start('TRY', { weaponId: w.id });
      }
    };
    document.getElementById('lwsp-buy').onclick = function () {
      buyItem({ type: 'WEAPON', val: w.id }, w.price, w.name, 'ARMORY', function () {
        if (stageEl && stageEl._lwCleanup3D) {
          try { stageEl._lwCleanup3D(); } catch (e) {}
        }
        wrap.remove();
        if (typeof onAfterBuy === 'function') onAfterBuy();
      });
    };
  }

  // 2. Universal Preview & Confirmation Modal for Gadgets, Skins, Tracers, Charms, Frames & FX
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

    // 4. STORE GUN SKINS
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

    // 6. CALLING CARDS & TAG EFFECTS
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

    // 1. Guns -> Gun Preview Modal
    container.querySelectorAll('[data-swep]').forEach(function (el) {
      el.onclick = function () {
        const w = W.findWeapon(this.getAttribute('data-swep'));
        openWeaponPreviewModal(w, rerender);
      };
    });

    // 2. Gadgets -> Preview & Confirm Modal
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

    // 3. Tracers -> Preview & Confirm Modal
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

    // 4. Skins -> Preview & Confirm Modal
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

    // 5. Charms -> Preview & Confirm Modal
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

    // 6. Calling Cards -> Preview & Confirm Modal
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

    // 7. Tag Effects -> Preview & Confirm Modal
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