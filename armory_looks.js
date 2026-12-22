/* armory_looks.js - Production-Grade 3D GLB Weapon Viewer + Zero-Lag Gunsmith + 2D-Locked Flying Laser Projectile (TRACERS Only) */
(function () {
  let armoryCat = 'PRIMARY';
  let selectedArmoryId = null;
  let smithCat = 'OPTIC';
  let looksTab = 'FINISHES';
  let previewFinish = 'FACTORY';
  let previewTracer = 'NONE';
  let previewCharm = null;

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function sfxUI(k) { if (window.LW && window.LW.sfx) window.LW.sfx.playUI(k); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function coinBadge(sz) { return '<span class="lw-c-coin ' + (sz || '') + '">C</span>'; }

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
      rx -= (e.clientY - sy) * 0.32;
      rx = Math.max(-35, Math.min(35, rx));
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

  // Mounts real .glb 3D weapon with 360-degree touch rotation & soft lighting; retains SVG fallback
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

      const w = containerEl.clientWidth || 400;
      const h = containerEl.clientHeight || 240;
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

      scene.add(new THREE.AmbientLight(0xffffff, 0.82));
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
        const targetScale = 2.1 / maxDim;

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
        // Safe fallback on 404 or network issue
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

  function segBarHTML(label, valText, ratio01) {
    const filled = Math.max(1, Math.min(18, Math.round(Math.max(0, Math.min(1, ratio01)) * 18)));
    let blocks = '';
    for (let i = 0; i < 18; i++) {
      blocks += '<div class="lw-seg-block ' + (i < filled ? 'fill' : '') + '"></div>';
    }
    return (
      '<div class="lw-seg-row">' +
      '<div class="lw-seg-head"><span>' + esc(label) + '</span><span style="color:#ffffff;">' + esc(valText) + '</span></div>' +
      '<div class="lw-seg-track">' + blocks + '</div></div>'
    );
  }

  function injectCSS() {
    if (document.getElementById('lw-armory-looks-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-armory-looks-css';
    s.textContent = [
      '.lwa-root { flex:1; display:flex; flex-direction:column; justify-content:space-between; min-height:0; gap:6px; padding-top:4px; }',
      '.lwa-mid { flex:1; display:grid; grid-template-columns:1fr 225px; gap:14px; align-items:center; min-height:0; }',
      '.lwa-cats { display:flex; gap:8px; margin-bottom:6px; flex-shrink:0; }',
      '.lwa-strip { display:flex; gap:9px; padding-bottom:4px; align-items:stretch; }',
      '.lwa-card { flex:0 0 132px; background:rgba(13,31,62,0.92); border:1.5px solid rgba(148,163,184,0.28); padding:6px 8px; cursor:pointer; display:flex; flex-direction:column; justify-content:space-between; gap:4px; clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%); }',
      '.lwa-card.sel { border-color:#00e676; background:linear-gradient(180deg,rgba(6,78,59,0.55),rgba(10,28,54,0.95)); box-shadow:0 0 12px rgba(0,230,118,0.26); }',
      '.lwa-store-card { flex:0 0 132px; background:rgba(14,165,233,0.12); border:1.5px dashed #38bdf8; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; padding:8px; cursor:pointer; clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%); }',
      '.lwl-overlay { position:absolute; inset:0; z-index:40; display:flex; flex-direction:column; padding:12px 20px 14px; overflow:hidden; background:linear-gradient(145deg,#041028 0%,#0b2852 55%,#041226 100%); }',
      '.lwl-stats-tbl { background:rgba(8,22,48,0.88); border:1px solid rgba(56,189,248,0.25); padding:10px 12px; display:flex; flex-direction:column; gap:5px; font-size:12px; font-weight:800; }',
      '.lwl-st-row { display:flex; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:3px; }',
      '.lwl-part-tabs { display:flex; gap:6px; border-bottom:1px solid rgba(148,163,184,0.22); margin-bottom:8px; overflow-x:auto; }',
      '.lwl-ptab { background:none; border:none; color:#94a3b8; font-family:var(--lw-font-hud); font-size:11px; font-weight:800; padding:6px 12px; cursor:pointer; white-space:nowrap; border-bottom:3px solid transparent; }',
      '.lwl-ptab.active { color:#fff; border-bottom-color:#00e676; background:rgba(0,168,79,0.16); }',
      '.lwl-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-right:4px; }',
      '.lwl-opt { background:rgba(14,34,68,0.92); border:1.5px solid rgba(148,163,184,0.25); padding:6px; cursor:pointer; display:flex; flex-direction:column; gap:4px; }',
      '.lwl-opt.sel { border-color:#38bdf8; box-shadow:0 0 10px rgba(56,189,248,0.3); }',
      '.lwl-opt.eq { border-color:#00e676; }',
      '#lws-gun-3d { filter:none !important; }',
      '#lws-gun-3d svg { max-height:42dvh; }',
      '.lw-recoil-anim { animation: lwGunKick 0.14s ease-out; }',
      '@keyframes lwGunKick { 0% { transform: scale(1); } 40% { transform: translateX(-10px) scale(0.98); } 100% { transform: scale(1); } }',
      '@keyframes lwMuzzlePop { 0% { transform:translate(-50%,-50%) scale(0.4); opacity:1; } 100% { transform:translate(-50%,-50%) scale(2); opacity:0; } }',
      '@keyframes lwTracerFly { 0% { transform:translateY(-50%) translateX(0px) scaleX(0.12); opacity:1; } 25% { transform:translateY(-50%) translateX(0px) scaleX(1); opacity:1; } 70% { transform:translateY(-50%) translateX(150px) scaleX(0.92); opacity:0.95; } 100% { transform:translateY(-50%) translateX(320px) scaleX(0.75); opacity:0; } }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function equipWeaponToState(wId) {
    const st = window.LW.state;
    const W = window.LW.weapons;
    const w = W.findWeapon(wId);
    if (!w) return;
    window.LW.ensureWeaponMaps(w.id);
    if (w.category === 'PRIMARY') st.equippedPrimary = w.id;
    else st.equippedSecondary = w.id;
    st.equippedWeapon = w.id;
    window.LW.save();
  }

  // =========================================================
  // 1. ARMORY TAB
  // =========================================================
  function renderArmoryInto(container) {
    injectCSS();
    const st = window.LW.state;
    const W = window.LW.weapons;

    const ownedGunsInCat = W.WEAPONS_DATA.filter(function (w) {
      return w.category === armoryCat && st.unlockedWeapons.indexOf(w.id) !== -1;
    });

    if (armoryCat !== 'FIELD KIT') {
      if (ownedGunsInCat.length > 0 && !ownedGunsInCat.some(function (x) { return x.id === selectedArmoryId; })) {
        selectedArmoryId = ownedGunsInCat[0].id;
      }
    }

    const catsHTML = ['PRIMARY', 'SECONDARY', 'FIELD KIT'].map(function (c) {
      return '<button class="' + (armoryCat === c ? 'lw-btn-green' : 'lw-btn-dark') + '" data-acat="' + c + '" style="padding:6px 14px;font-size:11px;">' + esc(c) + '</button>';
    }).join('');

    let midHTML = '';
    let stripHTML = '';

    const moreStoreCard =
      '<div class="lwa-store-card" id="lwa-more-card">' +
      '<div style="font-size:22px;">🛒</div>' +
      '<div class="font-hud" style="font-size:11px;font-weight:900;color:#38bdf8;text-align:center;">+ MORE IN STORE</div>' +
      '</div>';

    if (armoryCat === 'FIELD KIT') {
      const ownedKit = W.FIELD_KIT_DATA.filter(function (g) {
        return st.unlockedFieldKit.indexOf(g.id) !== -1;
      });
      const pkLv = st.pickupRateLevel || 1;
      const pkCost = pkLv * 120;

      if (ownedKit.length === 0) {
        midHTML =
          '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;grid-column:1/-1;background:rgba(12,28,56,0.75);border:1px solid rgba(148,163,184,0.22);padding:24px;">' +
          '<div class="font-hud" style="font-size:18px;color:#cbd5e1;">NO GADGETS UNLOCKED YET</div>' +
          '<button class="lw-btn-blue" id="lwa-go-store">🛒 ' + esc(t('need_more_guns')) + ' &gt;</button></div>';
      } else {
        const curG = ownedKit.find(function (g) { return g.id === selectedArmoryId; }) || ownedKit[0];
        selectedArmoryId = curG.id;
        const isEq = st.equippedFieldKit === curG.id;

        midHTML =
          '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;height:100%;">' +
          '<div style="position:absolute;top:0;left:0;"><div class="font-hud" style="font-size:26px;font-weight:900;">' + esc(curG.name) + '</div>' +
          '<div style="font-size:12px;color:#38bdf8;font-weight:800;">' + esc(curG.rarity) + '</div></div>' +
          '<div style="width:130px;">' + W.getGadgetSVG(curG.id) + '</div></div>' +
          '<div style="display:flex;flex-direction:column;gap:10px;background:rgba(10,26,54,0.82);padding:14px;border:1px solid rgba(148,163,184,0.22);">' +
          '<div style="font-size:13px;color:#cbd5e1;font-weight:700;">' + esc(curG.desc) + '</div>' +
          segBarHTML('PICKUP RATE', 'LV ' + pkLv + '/5', pkLv / 5) +
          (pkLv < 5
            ? '<button class="lw-btn-blue" id="lwa-pk-up" style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px;">' + coinBadge('sm') + '<span>UPGRADE ' + pkCost + '</span></button>'
            : '<div style="text-align:center;color:#00e676;font-size:11px;font-weight:900;">PICKUP MAXED</div>') +
          '<button class="' + (isEq ? 'lw-btn-dark' : 'lw-btn-green') + '" id="lwa-gad-eq" ' + (isEq ? 'disabled' : '') + '>' + esc(isEq ? t('equipped') : t('equip')) + '</button>' +
          '</div>';

        stripHTML = ownedKit.map(function (g) {
          const sel = g.id === curG.id;
          const eq = st.equippedFieldKit === g.id;
          return (
            '<div class="lwa-card ' + (sel ? 'sel' : '') + '" data-aid="' + g.id + '">' +
            '<div style="display:flex;justify-content:space-between;font-size:10px;font-weight:900;"><span>' + (eq ? '✓' : '') + '</span><span style="color:#38bdf8;">' + esc(g.rarity) + '</span></div>' +
            '<div style="height:40px;display:flex;align-items:center;justify-content:center;"><div style="width:32px;">' + W.getGadgetSVG(g.id) + '</div></div>' +
            '<div style="font-size:11px;font-weight:900;text-align:center;">' + esc(g.name) + '</div></div>'
          );
        }).join('') + moreStoreCard;
      }
    } else if (ownedGunsInCat.length === 0) {
      midHTML =
        '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;grid-column:1/-1;background:rgba(12,28,56,0.75);border:1px solid rgba(148,163,184,0.22);padding:24px;">' +
        '<div class="font-hud" style="font-size:18px;color:#cbd5e1;">NO ' + esc(armoryCat) + ' GUN UNLOCKED YET</div>' +
        '<div style="font-size:13px;color:#94a3b8;font-weight:700;">Unlock SMGs, Assault Rifles &amp; Shotgun in STORE or LIGHT PASS!</div>' +
        '<button class="lw-btn-green" id="lwa-go-store">🛒 ' + esc(t('need_more_guns')) + ' &gt;</button></div>';
    } else {
      const w = ownedGunsInCat.find(function (x) { return x.id === selectedArmoryId; }) || ownedGunsInCat[0];
      selectedArmoryId = w.id;
      const stats = W.getWeaponStats(w.id);
      const isEq = st.equippedWeapon === w.id;
      const rc = W.RARITY_COLORS[w.rarity] || '#38bdf8';

      midHTML =
        '<div style="display:flex;flex-direction:column;height:100%;position:relative;min-height:0;">' +
        '<div style="position:absolute;top:0;left:0;z-index:3;">' +
        '<div class="font-hud" style="font-size:26px;font-weight:900;">' + esc(w.name) + '</div>' +
        '<div style="font-size:11px;font-weight:900;color:' + rc + ';">' + esc(w.classType) + ' • ' + esc(w.rarity) + '</div>' +
        '</div>' +
        '<div class="lw-gun-stage" style="padding-top:18px;">' +
        '<div class="lw-gun-3d" id="lwa-gun-3d"></div>' +
        '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:7px;background:rgba(8,22,48,0.82);padding:12px 14px;border:1px solid rgba(148,163,184,0.22);clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%);">' +
        segBarHTML('DAMAGE', String(stats.dmg), stats.dmg / 80) +
        segBarHTML('FIRE RATE', stats.rpm + ' RPM', stats.rpm / 850) +
        segBarHTML('MAG', String(stats.mag), stats.mag / 50) +
        segBarHTML('RELOAD', stats.reload + ' S', 1 - (stats.reload - 0.8) / 2.4) +
        segBarHTML('AIM', (stats.aimMs / 1000).toFixed(2) + ' S', 1 - stats.aimMs / 320) +
        '<div style="display:flex;gap:6px;margin-top:6px;">' +
        '<button class="lw-btn-dark" id="lwa-try" style="flex:0.8;padding:8px 6px;font-size:11px;">▶ ' + esc(t('try_btn')) + '</button>' +
        '<button class="lw-btn-blue" id="lwa-smith" style="flex:1.2;padding:8px 6px;font-size:11px;">' + esc(t('gunsmith')) + '</button>' +
        '</div>' +
        '<button class="' + (isEq ? 'lw-btn-dark' : 'lw-btn-green') + '" id="lwa-eq" style="width:100%;padding:8px;" ' + (isEq ? 'disabled' : '') + '>' + esc(isEq ? t('equipped') : t('equip')) + '</button>' +
        '</div>';

      stripHTML = ownedGunsInCat.map(function (g) {
        const sel = g.id === w.id;
        const eq = st.equippedWeapon === g.id;
        const grc = W.RARITY_COLORS[g.rarity] || '#38bdf8';
        return (
          '<div class="lwa-card ' + (sel ? 'sel' : '') + '" data-aid="' + g.id + '">' +
          '<div style="display:flex;justify-content:space-between;font-size:10px;font-weight:900;">' +
          '<span style="color:#00e676;">' + (eq ? '✓' : '') + '</span>' +
          '<span style="color:' + grc + ';">' + esc(g.rarity) + '</span></div>' +
          '<div style="height:44px;display:flex;align-items:center;justify-content:center;">' + W.getWeaponSVG(g.id) + '</div>' +
          '<div style="font-size:11px;font-weight:900;">' + esc(g.name) + '</div></div>'
        );
      }).join('') + moreStoreCard;
    }

    container.innerHTML =
      '<div class="lwa-root">' +
      '<div class="lwa-mid">' + midHTML + '</div>' +
      '<div><div class="lwa-cats">' + catsHTML + '</div>' +
      '<div class="lw-scroll-x lwa-strip">' + stripHTML + '</div></div></div>';

    const stageEl = document.getElementById('lwa-gun-3d');
    if (stageEl && selectedArmoryId) {
      mountGLBWeapon(stageEl, selectedArmoryId, W.getWeaponSVG(selectedArmoryId));
    }

    container.querySelectorAll('[data-acat]').forEach(function (btn) {
      btn.onclick = function () {
        sfxUI('tab');
        armoryCat = this.getAttribute('data-acat');
        renderArmoryInto(container);
      };
    });

    container.querySelectorAll('[data-aid]').forEach(function (card) {
      card.onclick = function () {
        sfxUI('tip');
        selectedArmoryId = this.getAttribute('data-aid');
        renderArmoryInto(container);
      };
    });

    const goStore = document.getElementById('lwa-go-store');
    if (goStore) goStore.onclick = function () { sfxUI('tab'); window.LW.lobby.open('STORE'); };
    const moreCard = document.getElementById('lwa-more-card');
    if (moreCard) moreCard.onclick = function () { sfxUI('tab'); window.LW.lobby.open('STORE'); };

    const eqBtn = document.getElementById('lwa-eq');
    if (eqBtn) {
      eqBtn.onclick = function () {
        sfxUI('claim');
        equipWeaponToState(selectedArmoryId);
        renderArmoryInto(container);
      };
    }

    const tryBtn = document.getElementById('lwa-try');
    if (tryBtn) {
      tryBtn.onclick = function () {
        sfxUI('play');
        if (window.LW && window.LW.combat) window.LW.combat.start('TRY', { weaponId: selectedArmoryId });
      };
    }

    const smithBtn = document.getElementById('lwa-smith');
    if (smithBtn) {
      smithBtn.onclick = function () {
        sfxUI('tab');
        openGunsmith(selectedArmoryId, function () { renderArmoryInto(container); });
      };
    }

    const gadEq = document.getElementById('lwa-gad-eq');
    if (gadEq) {
      gadEq.onclick = function () {
        sfxUI('claim');
        st.equippedFieldKit = selectedArmoryId;
        window.LW.save();
        renderArmoryInto(container);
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
          renderArmoryInto(container);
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
    if (part.suppressed) perkText += ' (Silences Gunshot Sound)';

    const wrap = document.createElement('div');
    wrap.id = 'lw-smith-confirm';
    wrap.className = 'lw-modal-overlay';
    wrap.style.cssText = 'z-index:99000;backdrop-filter:none;background:rgba(3,10,24,0.88);';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:440px;text-align:center;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:16px;font-weight:900;">UNLOCK ' + esc(cat) + ' PART</span>' +
      '<button class="lw-btn-danger" id="lwsc-x" style="padding:4px 12px;">✕</button></div>' +
      '<div style="height:62px;display:flex;align-items:center;justify-content:center;margin:10px 0;">' +
      window.LW.weapons.getPartIconSVG(cat, part.id) + '</div>' +
      '<div class="font-hud" style="font-size:22px;font-weight:900;color:#ffffff;">' + esc(part.name) + '</div>' +
      '<div style="font-size:13px;color:#00e676;font-weight:800;margin:6px 0 16px;">' + esc(perkText || 'Custom Gunsmith Modification') + '</div>' +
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
  // 3. TRUE ZERO-LAG GUNSMITH (Non-Overlapping Header + Fast Strip)
  // =========================================================
  function openGunsmith(weaponId, onClose) {
    injectCSS();
    const st = window.LW.state;
    const W = window.LW.weapons;
    const w = W.findWeapon(weaponId || st.equippedWeapon);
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
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<button class="lw-back-btn" id="lws-back">&lt;</button>' +
      '<div class="font-hud" style="font-size:20px;font-weight:900;">' + esc(t('gunsmith')) + ' • ' + esc(w.name) + '</div></div>' +
      '<div style="display:flex;align-items:center;gap:12px;">' +
      '<span id="lws-weight-lbl" style="font-size:13px;font-weight:900;color:#cbd5e1;"></span>' +
      '<div class="lw-coin-pill" id="lws-coin">' + coinBadge('') + '<span class="lw-coin-val" id="lws-coin-val">' + st.coins + '</span></div>' +
      '<button class="lw-btn-green" id="lws-looks" style="padding:7px 16px;font-size:11px;">' + esc(t('looks')) + '</button></div></div>' +
      '<div style="flex:1;display:grid;grid-template-columns:1fr 220px;gap:14px;align-items:center;min-height:0;overflow:hidden;">' +
      '<div style="position:relative;height:100%;display:flex;flex-direction:column;min-height:0;overflow:hidden;">' +
      '<div style="position:absolute;top:2px;left:0;z-index:4;pointer-events:none;">' +
      '<div class="font-hud" id="lws-part-title" style="font-size:17px;font-weight:900;line-height:1.1;"></div>' +
      '<div id="lws-part-cat" style="font-size:11px;color:#38bdf8;font-weight:900;letter-spacing:1px;"></div></div>' +
      '<div class="lw-gun-stage" style="padding-top:24px;"><div class="lw-gun-3d" id="lws-gun-3d"></div></div></div>' +
      '<div class="lwl-stats-tbl" id="lws-stats-box"></div></div>' +
      '<div style="flex-shrink:0;position:relative;z-index:5;">' +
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

    attach3D(gun3d);
    gun3d.innerHTML = W.getWeaponSVG(w.id);
    let cachedViperImg = gun3d.querySelector('[data-lw-asset="viper_side"]');

    function refreshGunVisualFast() {
      const html = W.getWeaponSVG(w.id);
      if (w.id === 'viper' && cachedViperImg) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html.replace(/<image[^>]*data-lw-asset="viper_side"[^>]*\/?>/, '<g id="lws-img-mount"></g>');
        const mount = tmp.querySelector('#lws-img-mount');
        if (mount) {
          mount.replaceWith(cachedViperImg);
          gun3d.replaceChildren(tmp.firstElementChild);
          return;
        }
      }
      gun3d.innerHTML = html;
      cachedViperImg = gun3d.querySelector('[data-lw-asset="viper_side"]');
    }

    function refreshHeaderAndStats() {
      const stats = W.getWeaponStats(w.id);
      const parts = W.GUNSMITH_PARTS[smithCat] || [];
      const curPartId = st.attachments[w.id][smithCat] || parts[0].id;
      const curPart = parts.find(function (p) { return p.id === curPartId; }) || parts[0];

      weightLbl.textContent = stats.weight.toFixed(2) + ' KG';
      coinVal.textContent = String(st.coins);
      partTitle.textContent = curPart.name;
      partCat.textContent = smithCat;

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
      partCat.textContent = smithCat;
    }

    function buildPartsStrip() {
      const parts = W.GUNSMITH_PARTS[smithCat] || [];
      const curPartId = st.attachments[w.id][smithCat] || parts[0].id;

      stripWrap.innerHTML = parts.map(function (p) {
        const unl = p.price === 0 || (st.unlockedParts[w.id] && st.unlockedParts[w.id].indexOf(p.id) !== -1);
        const fitted = curPartId === p.id;
        return (
          '<div class="lwa-card ' + (fitted ? 'sel' : '') + '" data-spart="' + p.id + '" style="flex:0 0 128px;align-items:center;text-align:center;">' +
          '<div style="height:36px;display:flex;align-items:center;justify-content:center;">' + W.getPartIconSVG(smithCat, p.id) + '</div>' +
          '<div style="font-size:11px;font-weight:900;">' + esc(p.name) + '</div>' +
          '<div class="lws-pstate" style="font-size:10px;font-weight:900;display:flex;align-items:center;gap:4px;color:' + (fitted ? '#00e676' : (unl ? '#38bdf8' : '#fef08a')) + ';">' +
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
              refreshGunVisualFast();
            });
          } else {
            if (st.attachments[w.id][smithCat] === p.id) return;
            sfxUI('claim');
            st.attachments[w.id][smithCat] = p.id;
            window.LW.save();
            refreshStripSelection();
            refreshHeaderAndStats();
            refreshGunVisualFast();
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
      openLooks(function () {
        refreshHeaderAndStats();
        refreshGunVisualFast();
      });
    };

    refreshHeaderAndStats();
    buildPartsStrip();
  }

  // =========================================================
  // 4. LOOKS (2D Locked + Flying Laser Projectile on TRACERS Tab)
  // =========================================================
  function openLooks(onClose) {
    injectCSS();
    const st = window.LW.state;
    const W = window.LW.weapons;
    const wId = st.equippedWeapon;
    const w = W.findWeapon(wId);
    window.LW.ensureWeaponMaps(wId);

    if (st.kills >= 25 && st.unlockedFinishes.indexOf('MASTERY') === -1) {
      st.unlockedFinishes.push('MASTERY');
      window.LW.save();
    }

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

    function fireTracerProjectile(tracerId) {
      if (looksTab !== 'TRACERS') return;
      const tr = W.findTracer(tracerId);
      if (!tr || tr.id === 'NONE') return;

      if (window.LW && window.LW.sfx) window.LW.sfx.playShot(wId, false);

      const stage = document.getElementById('lwl-gun-stage-wrap');
      if (stage) {
        stage.classList.remove('lw-recoil-anim');
        void stage.offsetWidth;
        stage.classList.add('lw-recoil-anim');
      }

      const fxLayer = document.getElementById('lwl-tracer-fx');
      if (!fxLayer) return;

      const att = (st.attachments && st.attachments[wId]) || {};
      const muzExtra = att.MUZZLE === 'suppressor' ? 52 : (att.MUZZLE === 'comp' ? 24 : (att.MUZZLE === 'flash_hider' ? 18 : 2));
      const mxPct = ((w.mounts.muzzleX + muzExtra) / 435) * 100;
      const myPct = (w.mounts.muzzleY / 182) * 100;

      const pop = document.createElement('div');
      pop.style.cssText =
        'position:absolute;left:' + mxPct.toFixed(2) + '%;top:' + myPct.toFixed(2) + '%;' +
        'width:24px;height:24px;border-radius:50%;pointer-events:none;' +
        'background:radial-gradient(circle,#ffffff 0%,' + tr.color + ' 48%,transparent 75%);' +
        'animation:lwMuzzlePop 0.14s ease-out forwards;';
      fxLayer.appendChild(pop);

      const bolt = document.createElement('div');
      bolt.style.cssText =
        'position:absolute;left:' + mxPct.toFixed(2) + '%;top:' + myPct.toFixed(2) + '%;' +
        'width:185px;height:4px;border-radius:4px;pointer-events:none;transform-origin:left center;' +
        'background:linear-gradient(90deg,transparent 0%,' + tr.color + ' 28%,#ffffff 90%,#ffffff 100%);' +
        'box-shadow:0 0 14px ' + tr.glow + ', 0 0 5px ' + tr.color + ';' +
        'animation:lwTracerFly 0.44s cubic-bezier(0.18,0.85,0.28,1) forwards;';

      const orb = document.createElement('div');
      orb.style.cssText =
        'position:absolute;right:-4px;top:50%;transform:translateY(-50%);' +
        'width:10px;height:10px;border-radius:50%;background:#ffffff;' +
        'box-shadow:0 0 10px 4px ' + tr.color + ', 0 0 20px ' + tr.glow + ';';
      bolt.appendChild(orb);
      fxLayer.appendChild(bolt);

      setTimeout(function () {
        pop.remove();
        bolt.remove();
      }, 480);
    }

    function openInspect() {
      sfxUI('forward');
      const m = document.createElement('div');
      m.className = 'lw-modal-overlay';
      m.style.zIndex = '99000';
      m.innerHTML =
        '<div style="width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:14px 22px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span class="font-hud" style="font-size:20px;font-weight:900;">INSPECT • ' + esc(w.name) + '</span>' +
        '<button class="lw-btn-danger" id="lwi-x" style="padding:6px 16px;">' + esc(t('close')) + ' ✕</button></div>' +
        '<div class="lw-gun-stage"><div class="lw-gun-3d" id="lwi-gun" style="width:620px;max-width:88%;height:58dvh;position:relative;"></div></div>' +
        '<div style="text-align:center;font-size:12px;color:#38bdf8;font-weight:800;">SWIPE TO ROTATE 3D</div></div>';
      document.body.appendChild(m);

      const igEl = document.getElementById('lwi-gun');
      mountGLBWeapon(igEl, wId, W.getWeaponSVG(wId, { finish: previewFinish, charm: previewCharm, tracerId: null }));

      document.getElementById('lwi-x').onclick = function () {
        sfxUI('close');
        if (igEl && igEl._lwCleanup3D) igEl._lwCleanup3D();
        m.remove();
      };
    }

    function draw() {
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
          const topBadge = eq ? '<span style="color:#00e676;font-size:9px;font-weight:900;">APPLIED ✓</span>'
            : (u ? '<span style="color:#38bdf8;font-size:9px;font-weight:800;">OWNED</span>'
              : (f.price > 0 ? '<span style="display:flex;align-items:center;gap:3px;font-size:10px;color:#fef08a;font-weight:900;">' + f.price + coinBadge('sm') + '</span>' : '<span style="font-size:10px;">🔒</span>'));
          return (
            '<div class="lwl-opt ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-lfin="' + f.id + '">' +
            '<div style="display:flex;justify-content:flex-end;">' + topBadge + '</div>' +
            '<div style="height:40px;display:flex;align-items:center;justify-content:center;">' + W.getWeaponSVG(wId, { finish: f.id, charm: null, tracerId: null }) + '</div>' +
            '<div style="font-size:10px;font-weight:900;text-align:center;">' + esc(f.name) + '</div></div>'
          );
        }).join('');

        if (app) actionBtnHTML = '<button class="lw-btn-dark" style="width:100%;" disabled>' + esc(t('applied')) + '</button>';
        else if (owned) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;">' + esc(t('apply')) + '</button>';
        else if (selObj.price > 0) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;display:flex;align-items:center;justify-content:center;gap:6px;">' + coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + selObj.price + '</span></button>';
        else actionBtnHTML = '<button class="lw-btn-dark" id="lwl-act" style="width:100%;color:#facc15;">🔒 ' + esc(selObj.masteryKills ? ('TAG ' + selObj.masteryKills + ' (' + st.kills + '/25)') : 'LIGHT PASS') + '</button>';
      } else if (isTracerTab) {
        const selObj = W.findTracer(previewTracer);
        const owned = st.unlockedTracers.indexOf(selObj.id) !== -1;
        const app = curEqTr === selObj.id;
        subTxt = (app ? 'APPLIED' : 'PREVIEW') + ' / ' + selObj.name;

        gridHTML = W.TRACERS_DATA.map(function (tr) {
          const u = st.unlockedTracers.indexOf(tr.id) !== -1;
          const eq = curEqTr === tr.id;
          const sel = previewTracer === tr.id;
          const topBadge = eq ? '<span style="color:#00e676;font-size:9px;font-weight:900;">APPLIED ✓</span>'
            : (u ? '<span style="color:#38bdf8;font-size:9px;font-weight:800;">OWNED</span>'
              : (tr.price > 0 ? '<span style="display:flex;align-items:center;gap:3px;font-size:10px;color:#fef08a;font-weight:900;">' + tr.price + coinBadge('sm') + '</span>' : '<span style="font-size:10px;">🔒</span>'));
          return (
            '<div class="lwl-opt ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-ltr="' + tr.id + '">' +
            '<div style="display:flex;justify-content:flex-end;">' + topBadge + '</div>' +
            '<div style="height:28px;display:flex;align-items:center;padding:0 4px;">' +
            (tr.id === 'NONE' ? '<div style="width:100%;text-align:center;color:#94a3b8;font-size:16px;">∅</div>' : '<div style="width:100%;height:5px;border-radius:3px;background:' + tr.color + ';box-shadow:0 0 12px ' + tr.glow + ';"></div>') +
            '</div>' +
            '<div style="font-size:10px;font-weight:900;text-align:center;">' + esc(tr.name) + '</div></div>'
          );
        }).join('');

        if (app) actionBtnHTML = '<button class="lw-btn-dark" style="width:100%;" disabled>' + esc(t('applied')) + '</button>';
        else if (owned) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;">' + esc(t('apply')) + '</button>';
        else if (selObj.price > 0) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;display:flex;align-items:center;justify-content:center;gap:6px;">' + coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + selObj.price + '</span></button>';
        else actionBtnHTML = '<button class="lw-btn-dark" id="lwl-act" style="width:100%;color:#facc15;">🔒 LIGHT PASS</button>';
      } else {
        const selObj = previewCharm ? W.CHARMS_DATA.find(function (c) { return c.id === previewCharm; }) : null;
        const owned = !selObj || st.unlockedCharms.indexOf(selObj.id) !== -1;
        const app = (curEqCh || null) === (previewCharm || null);
        subTxt = (app ? 'APPLIED' : 'PREVIEW') + ' / ' + (selObj ? selObj.name : 'NONE');

        const noneTile =
          '<div class="lwl-opt ' + (!previewCharm ? 'sel' : '') + ' ' + (!curEqCh ? 'eq' : '') + '" data-lch="">' +
          '<div style="height:36px;display:flex;align-items:center;justify-content:center;font-size:18px;color:#94a3b8;">∅</div>' +
          '<div style="font-size:10px;font-weight:900;text-align:center;">NONE</div></div>';

        gridHTML = noneTile + W.CHARMS_DATA.map(function (c) {
          const u = st.unlockedCharms.indexOf(c.id) !== -1;
          const eq = curEqCh === c.id;
          const sel = previewCharm === c.id;
          return (
            '<div class="lwl-opt ' + (sel ? 'sel' : '') + ' ' + (eq ? 'eq' : '') + '" data-lch="' + c.id + '">' +
            '<div style="display:flex;justify-content:flex-end;font-size:10px;font-weight:900;">' +
            (eq ? '<span style="color:#00e676;">✓</span>' : (u ? '<span style="color:#38bdf8;">OWNED</span>' : '<span style="color:#fef08a;">' + c.price + ' C</span>')) + '</div>' +
            '<div style="height:34px;display:flex;align-items:center;justify-content:center;"><svg viewBox="-12 -2 24 24" width="32" height="32">' + W.getCharmMiniSVG(c.id) + '</svg></div>' +
            '<div style="font-size:10px;font-weight:900;text-align:center;">' + esc(c.name) + '</div></div>'
          );
        }).join('');

        if (app) actionBtnHTML = '<button class="lw-btn-dark" style="width:100%;" disabled>' + esc(t('applied')) + '</button>';
        else if (owned) actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;">' + esc(t('apply')) + '</button>';
        else actionBtnHTML = '<button class="lw-btn-green" id="lwl-act" style="width:100%;display:flex;align-items:center;justify-content:center;gap:6px;">' + coinBadge('sm') + '<span>' + esc(t('buy')) + ' ' + selObj.price + '</span></button>';
      }

      const gunWrapStyle = isTracerTab
        ? 'position:relative;width:360px;max-width:86%;margin-left:0;margin-right:auto;cursor:pointer;'
        : 'position:relative;width:420px;max-width:92%;';

      root.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;margin-bottom:8px;">' +
        '<div style="display:flex;align-items:center;gap:12px;">' +
        '<button class="lw-back-btn" id="lwl-back">&lt;</button>' +
        '<div class="font-hud" style="font-size:20px;font-weight:900;">' + esc(t('looks')) + '</div></div>' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
        '<button class="lw-btn-dark" id="lwl-inspect" style="padding:6px 14px;font-size:11px;">' + esc(t('inspect')) + '</button>' +
        '<div class="lw-coin-pill" id="lwl-coin">' + coinBadge('') + '<span class="lw-coin-val">' + st.coins + '</span></div></div></div>' +
        '<div style="flex:1;display:grid;grid-template-columns:1.2fr 0.88fr;gap:16px;min-height:0;">' +
        '<div style="display:flex;flex-direction:column;justify-content:space-between;min-height:0;">' +
        '<div><div class="font-hud" style="font-size:26px;font-weight:900;">' + esc(w.name) + '</div>' +
        '<div style="font-size:11px;font-weight:900;color:#00e676;">' + esc(subTxt) + '</div></div>' +
        '<div class="lw-gun-stage" id="lwl-stage-box" style="overflow:hidden;justify-content:' + (isTracerTab ? 'flex-start' : 'center') + ';padding-left:' + (isTracerTab ? '8px' : '0') + ';background:rgba(8,22,48,0.62);border:1px solid rgba(148,163,184,0.2);clip-path:polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%);">' +
        '<div class="lw-gun-3d" id="lwl-gun-stage-wrap" style="' + gunWrapStyle + '">' +
        W.getWeaponSVG(wId, { finish: previewFinish, charm: previewCharm, tracerId: null }) +
        (isTracerTab ? '<div id="lwl-tracer-fx" style="position:absolute;inset:0;pointer-events:none;z-index:5;overflow:visible;"></div>' : '') +
        '</div></div>' +
        '<div style="font-size:11px;color:#94a3b8;font-weight:800;">' +
        (isTracerTab ? 'TAP ANY TRACER OR GUN TO FIRE • 2D LASER PREVIEW' : 'SWIPE TO ROTATE 3D') +
        '</div></div>' +
        '<div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;background:rgba(8,22,48,0.9);border:1px solid rgba(148,163,184,0.24);padding:12px;min-height:0;">' +
        '<div style="font-family:var(--lw-font-hud);font-size:14px;font-weight:900;border-left:4px solid #00e676;padding-left:8px;">CUSTOMIZE</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;flex-shrink:0;">' +
        ['FINISHES', 'TRACERS', 'CHARMS'].map(function (tb) {
          return '<button class="' + (looksTab === tb ? 'lw-btn-green' : 'lw-btn-dark') + '" data-ltab="' + tb + '" style="padding:7px 4px;font-size:10px;">' + esc(t(tb.toLowerCase())) + '</button>';
        }).join('') + '</div>' +
        '<div class="lw-scroll-y" style="flex:1;"><div class="lwl-grid2">' + gridHTML + '</div></div>' +
        actionBtnHTML + '</div></div>';

      const stageWrap = document.getElementById('lwl-gun-stage-wrap');
      if (!isTracerTab) {
        attach3D(stageWrap);
      } else {
        const sb = document.getElementById('lwl-stage-box');
        if (sb) {
          sb.onclick = function () {
            if (previewTracer && previewTracer !== 'NONE') fireTracerProjectile(previewTracer);
          };
        }
      }

      document.getElementById('lwl-back').onclick = function () {
        sfxUI('back');
        root.remove();
        if (typeof onClose === 'function') onClose();
      };
      document.getElementById('lwl-inspect').onclick = openInspect;
      document.getElementById('lwl-coin').onclick = function () { sfxUI('tab'); if (window.LW.wheel) window.LW.wheel.open(); };

      root.querySelectorAll('[data-ltab]').forEach(function (btn) {
        btn.onclick = function () {
          sfxUI('tab');
          looksTab = this.getAttribute('data-ltab');
          draw();
        };
      });
      root.querySelectorAll('[data-lfin]').forEach(function (el) {
        el.onclick = function () { sfxUI('tip'); previewFinish = this.getAttribute('data-lfin'); draw(); };
      });
      root.querySelectorAll('[data-ltr]').forEach(function (el) {
        el.onclick = function () {
          previewTracer = this.getAttribute('data-ltr');
          draw();
          if (previewTracer !== 'NONE') {
            requestAnimationFrame(function () { fireTracerProjectile(previewTracer); });
          } else {
            sfxUI('tip');
          }
        };
      });
      root.querySelectorAll('[data-lch]').forEach(function (el) {
        el.onclick = function () { sfxUI('tip'); const v = this.getAttribute('data-lch'); previewCharm = v || null; draw(); };
      });

      const act = document.getElementById('lwl-act');
      if (act) {
        act.onclick = function () {
          if (looksTab === 'FINISHES') {
            const f = W.findFinish(previewFinish);
            if (st.unlockedFinishes.indexOf(f.id) !== -1) {
              sfxUI('claim');
              st.equippedFinishes[wId] = f.id;
              window.LW.save();
              draw();
            } else if (f.price > 0) {
              if (window.LW.spendCoins(f.price)) {
                sfxUI('buy');
                st.unlockedFinishes.push(f.id);
                st.equippedFinishes[wId] = f.id;
                window.LW.save();
                draw();
              } else {
                sfxUI('locked');
                window.LW.ui.showAlert(t('not_enough_c'));
              }
            } else {
              sfxUI('locked');
              window.LW.ui.showAlert(f.desc, f.name);
            }
          } else if (looksTab === 'TRACERS') {
            const tr = W.findTracer(previewTracer);
            if (st.unlockedTracers.indexOf(tr.id) !== -1) {
              sfxUI('claim');
              st.equippedTracers[wId] = tr.id;
              window.LW.save();
              draw();
              if (tr.id !== 'NONE') requestAnimationFrame(function () { fireTracerProjectile(tr.id); });
            } else if (tr.price > 0) {
              if (window.LW.spendCoins(tr.price)) {
                sfxUI('buy');
                st.unlockedTracers.push(tr.id);
                st.equippedTracers[wId] = tr.id;
                window.LW.save();
                draw();
                if (tr.id !== 'NONE') requestAnimationFrame(function () { fireTracerProjectile(tr.id); });
              } else {
                sfxUI('locked');
                window.LW.ui.showAlert(t('not_enough_c'));
              }
            } else {
              sfxUI('locked');
              window.LW.ui.showAlert('Unlock this tracer in LIGHT PASS!', tr.name);
            }
          } else {
            if (!previewCharm) {
              sfxUI('claim');
              delete st.equippedCharms[wId];
              window.LW.save();
              draw();
              return;
            }
            const c = W.CHARMS_DATA.find(function (x) { return x.id === previewCharm; });
            if (!c) return;
            if (st.unlockedCharms.indexOf(c.id) !== -1) {
              sfxUI('claim');
              st.equippedCharms[wId] = c.id;
              window.LW.save();
              draw();
            } else if (window.LW.spendCoins(c.price)) {
              sfxUI('buy');
              st.unlockedCharms.push(c.id);
              st.equippedCharms[wId] = c.id;
              window.LW.save();
              draw();
            } else {
              sfxUI('locked');
              window.LW.ui.showAlert(t('not_enough_c'));
            }
          }
        };
      }
    }

    draw();
  }

  window.LW = window.LW || {};
  window.LW.armory = {
    renderArmoryInto: renderArmoryInto,
    openGunsmith: openGunsmith,
    openLooks: openLooks
  };
})();