/* combat_gadgets.js - Laser Arena AR v4.0.4 (Shared Free Fire Style Multi-Equip Field Kit Slot, Real Armory SVG, Auto-Flip Compact Slide Tray & Arm->Fire State for AR + Clash 3D) */
(function () {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function sfxUI(k) {
    if (window.LW && window.LW.sfx) {
      if (typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      window.LW.sfx.playUI(k);
    }
  }

  function getEquippedList() {
    let raw = [];
    if (window.LW && typeof window.LW.getEquippedFieldKits === 'function') {
      raw = window.LW.getEquippedFieldKits();
    } else {
      const st = window.LW && window.LW.state;
      if (st && Array.isArray(st.equippedFieldKits)) raw = st.equippedFieldKits;
      else if (st && st.equippedFieldKit) raw = [st.equippedFieldKit];
    }
    const out = [];
    const seen = {};
    for (let i = 0; i < raw.length; i++) {
      const id = String(raw[i] == null ? '' : raw[i]).trim();
      if (!id) continue;
      const key = id.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      out.push(id);
      if (out.length >= 3) break;
    }
    return out;
  }

  function getLabel(gId) {
    const k = String(gId || '').toLowerCase();
    if (k === 'flashbang') return 'FLASHBANG';
    if (k === 'smoke') return 'SMOKE';
    return 'GRENADE';
  }

  function getSVG(gId) {
    if (window.LW && window.LW.weapons && typeof window.LW.weapons.getGadgetSVG === 'function') {
      return window.LW.weapons.getGadgetSVG(gId);
    }
    return '<span style="font-size:20px;">💣</span>';
  }

  function injectCSS() {
    if (document.getElementById('lw-combat-gadgets-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-combat-gadgets-css';
    s.textContent = [
      '.lw-gad-anchor{position:relative;display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:none;}',
      '.lw-gad-main{width:54px;height:54px;border-radius:50%;background:rgba(12,26,52,0.74);border:2px solid rgba(226,232,240,0.85);display:flex;align-items:center;justify-content:center;position:relative;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);transition:transform 0.1s,border-color 0.15s,box-shadow 0.15s;padding:0;touch-action:none;}',
      '.lw-gad-main:active{transform:scale(0.91);}',
      '.lw-gad-main.empty{opacity:0.46;filter:grayscale(0.75);}',
      '.lw-gad-main.armed{border-color:#facc15 !important;background:rgba(161,98,7,0.52) !important;box-shadow:0 0 18px rgba(250,204,21,0.86) !important;animation:lwGadPulse 0.85s ease-in-out infinite;}',
      '.lw-gad-svg{width:32px;height:38px;display:flex;align-items:center;justify-content:center;pointer-events:none;}',
      '.lw-gad-svg svg{width:100% !important;height:100% !important;max-height:100% !important;display:block;}',
      '.lw-gad-cnt{position:absolute;right:-2px;bottom:-2px;min-width:19px;height:19px;padding:0 4px;border-radius:999px;background:#041028;border:1.5px solid #38bdf8;color:#ffffff;font-family:var(--lw-font-hud,Orbitron,sans-serif);font-size:9.5px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;pointer-events:none;}',
      '.lw-gad-arrow{position:absolute;left:-19px;top:50%;transform:translateY(-50%);width:20px;height:34px;border-radius:8px 3px 3px 8px;background:rgba(8,22,48,0.92);border:1.5px solid rgba(56,189,248,0.8);color:#7dd3fc;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:4;padding:0;touch-action:none;}',
      '.lw-gad-anchor.flip-right .lw-gad-arrow{left:auto;right:-19px;border-radius:3px 8px 8px 3px;}',
      '.lw-gad-arrow.open{border-color:#facc15;color:#facc15;}',
      '.lw-gad-tray{position:absolute;right:calc(100% + 22px);top:50%;transform:translateY(-50%);display:none;align-items:center;gap:5px;padding:4px 6px;border-radius:28px;background:rgba(6,16,36,0.95);border:1.5px solid rgba(56,189,248,0.7);box-shadow:0 8px 20px rgba(0,0,0,0.72);z-index:6;pointer-events:auto;}',
      '.lw-gad-anchor.flip-right .lw-gad-tray{right:auto;left:calc(100% + 22px);}',
      '.lw-gad-tray.open{display:flex;animation:lwGadTrayIn 0.14s ease-out;}',
      '.lw-gad-anchor.flip-right .lw-gad-tray.open{animation:lwGadTrayInR 0.14s ease-out;}',
      '.lw-gad-opt{width:44px;height:44px;border-radius:50%;background:rgba(16,36,68,0.94);border:1.5px solid rgba(148,163,184,0.48);position:relative;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;flex-shrink:0;touch-action:none;}',
      '.lw-gad-opt.empty{opacity:0.44;filter:grayscale(0.7);}',
      '.lw-gad-opt .lw-gad-svg{width:26px;height:31px;}',
      '.lw-gad-opt .lw-gad-cnt{min-width:16px;height:16px;font-size:8.5px;right:-2px;bottom:-2px;}',
      '.throw-armed{border-color:#facc15 !important;background:rgba(202,138,4,0.48) !important;color:#fef08a !important;box-shadow:0 0 18px rgba(250,204,21,0.78) !important;}',
      '.lw-crosshair.throw-mode{border-radius:50% !important;width:26px !important;height:26px !important;border:2px dashed #facc15 !important;background:none !important;filter:drop-shadow(0 0 6px #facc15) !important;}',
      '.lw-crosshair.throw-mode::after{background:#facc15 !important;}',
      '.lwa3-ch.throw-mode{width:26px !important;height:26px !important;border-radius:50% !important;border:2px dashed #facc15 !important;filter:drop-shadow(0 0 6px #facc15) !important;}',
      '.lwa3-ch.throw-mode span{display:none !important;}',
      '.lwa3-ch.throw-mode .lwa3-ch-dot{background:#facc15 !important;left:50% !important;top:50% !important;transform:translate(-50%,-50%) !important;}',
      '.lw-thrown-gad{position:absolute;width:34px;height:40px;pointer-events:none;z-index:17;transform:translate(-50%,-50%);will-change:left,top,transform;}',
      '.lw-thrown-gad svg{width:100% !important;height:100% !important;max-height:100% !important;display:block;}',
      '.lw-thrown-gad.fusing{animation:lwGadFuse 0.16s linear infinite;}',
      '.lw-smoke-cloud{position:absolute;inset:0;z-index:16;pointer-events:none;background:radial-gradient(circle at var(--sx,50%) var(--sy,48%),rgba(226,232,240,0.92) 0%,rgba(148,163,184,0.78) 32%,rgba(100,116,139,0.40) 58%,transparent 78%);opacity:0;transition:opacity 0.45s ease;}',
      '.lw-smoke-cloud.active{opacity:1;}',
      '@keyframes lwGadPulse{0%,100%{transform:scale(1);}50%{transform:scale(1.06);}}',
      '@keyframes lwGadTrayIn{from{opacity:0;transform:translateY(-50%) translateX(8px);}to{opacity:1;transform:translateY(-50%) translateX(0);}}',
      '@keyframes lwGadTrayInR{from{opacity:0;transform:translateY(-50%) translateX(-8px);}to{opacity:1;transform:translateY(-50%) translateX(0);}}',
      '@keyframes lwGadFuse{0%,100%{filter:brightness(1) drop-shadow(0 0 4px #ef4444);}50%{filter:brightness(2.2) drop-shadow(0 0 14px #facc15);}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function createController(opts) {
    const o = opts || {};
    const prefix = o.prefix || 'lwg';
    const fireBtnId = o.fireBtnId || '';
    const crosshairId = o.crosshairId || '';
    const onBanner = typeof o.onBanner === 'function' ? o.onBanner : function () {};
    const onArmChange = typeof o.onArmChange === 'function' ? o.onArmChange : function () {};
    const canInteract = typeof o.canInteract === 'function' ? o.canInteract : function () { return true; };

    let equipped = [];
    let selectedId = null;
    let charges = {};
    let trayOpen = false;
    let armed = false;
    let flipRight = false;

    const ids = {
      anchor: prefix + '-gad-anchor',
      main: prefix + '-gadget',
      arrow: prefix + '-gadget-arrow',
      tray: prefix + '-gadget-tray'
    };

    function reset(perGadgetCount) {
      const n = Math.max(0, Math.floor(Number(perGadgetCount) || 2));
      equipped = getEquippedList();
      charges = {};
      equipped.forEach(function (id) { charges[id] = n; });
      selectedId = equipped.length > 0 ? equipped[0] : null;
      trayOpen = false;
      armed = false;
      refresh();
    }

    function getCount(id) {
      if (!id) return 0;
      return Math.max(0, Number(charges[id]) || 0);
    }

    function buildSlotHTML(layoutX) {
      if (!equipped.length) return '';
      flipRight = Number(layoutX) < 38;
      const showArrow = equipped.length > 1;
      return (
        '<div class="lw-gad-anchor' + (flipRight ? ' flip-right' : '') + '" id="' + ids.anchor + '">' +
        (showArrow
          ? '<div class="lw-gad-tray" id="' + ids.tray + '"></div>' +
            '<button type="button" class="lw-hud-interactive lw-gad-arrow" id="' + ids.arrow + '" aria-label="Switch Gadget">' + (flipRight ? '▶' : '◀') + '</button>'
          : '') +
        '<button type="button" class="lw-hud-interactive lw-gad-main" id="' + ids.main + '" aria-label="' + esc(getLabel(selectedId)) + '"></button>' +
        '</div>'
      );
    }

    function refresh() {
      const fireBtn = fireBtnId ? document.getElementById(fireBtnId) : null;
      const ch = crosshairId ? document.getElementById(crosshairId) : null;
      if (fireBtn) fireBtn.classList.toggle('throw-armed', armed);
      if (ch) ch.classList.toggle('throw-mode', armed);

      const anchorEl = document.getElementById(ids.anchor);
      if (anchorEl) anchorEl.classList.toggle('flip-right', flipRight);

      const mainBtn = document.getElementById(ids.main);
      if (!mainBtn || !selectedId) return;

      const cnt = getCount(selectedId);
      mainBtn.innerHTML =
        '<div class="lw-gad-svg">' + getSVG(selectedId) + '</div>' +
        '<span class="lw-gad-cnt">' + cnt + '</span>';
      mainBtn.classList.toggle('empty', cnt <= 0);
      mainBtn.classList.toggle('armed', armed && cnt > 0);
      mainBtn.setAttribute('aria-label', getLabel(selectedId));

      const arrowBtn = document.getElementById(ids.arrow);
      if (arrowBtn) {
        arrowBtn.classList.toggle('open', trayOpen);
        if (flipRight) arrowBtn.textContent = trayOpen ? '◀' : '▶';
        else arrowBtn.textContent = trayOpen ? '▶' : '◀';
      }

      const trayEl = document.getElementById(ids.tray);
      if (!trayEl) return;
      const others = equipped.filter(function (id) { return id !== selectedId; });
      trayEl.innerHTML = others.map(function (id) {
        const oc = getCount(id);
        return (
          '<button type="button" class="lw-hud-interactive lw-gad-opt ' + (oc <= 0 ? 'empty' : '') + '" data-gpick="' + esc(id) + '" aria-label="' + esc(getLabel(id)) + '">' +
          '<div class="lw-gad-svg">' + getSVG(id) + '</div>' +
          '<span class="lw-gad-cnt">' + oc + '</span></button>'
        );
      }).join('');
      trayEl.classList.toggle('open', trayOpen && others.length > 0);

      trayEl.querySelectorAll('[data-gpick]').forEach(function (btn) {
        btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        btn.onclick = function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (!canInteract()) return;
          const nextId = this.getAttribute('data-gpick');
          select(nextId);
        };
      });
    }

    function setArmed(val) {
      const next = !!val && !!selectedId && getCount(selectedId) > 0;
      if (armed === next) { refresh(); return armed; }
      armed = next;
      refresh();
      onArmChange(armed, selectedId);
      return armed;
    }

    function toggleArm() {
      if (!canInteract() || !selectedId) return false;
      trayOpen = false;
      const cnt = getCount(selectedId);
      if (cnt <= 0) {
        sfxUI('locked');
        onBanner('NO ' + getLabel(selectedId) + ' LEFT', '#f87171', 900);
        setArmed(false);
        return false;
      }
      const nowArmed = setArmed(!armed);
      sfxUI(nowArmed ? 'tip' : 'back');
      if (nowArmed) onBanner(getLabel(selectedId) + ' READY • TAP FIRE', '#facc15', 1100);
      return nowArmed;
    }

    function select(nextId) {
      if (!nextId) return;
      sfxUI('tip');
      selectedId = nextId;
      trayOpen = false;
      if (window.LW && typeof window.LW.setPrimaryFieldKit === 'function') {
        window.LW.setPrimaryFieldKit(nextId);
      }
      const nextCnt = getCount(nextId);
      if (nextCnt <= 0) setArmed(false);
      else refresh();
      onBanner(getLabel(nextId) + (nextCnt > 0 ? (armed ? ' READY • TAP FIRE' : ' SELECTED') : ' (0)'), nextCnt > 0 ? '#38bdf8' : '#f87171', 900);
    }

    function consumeSelected() {
      if (!selectedId || getCount(selectedId) <= 0) {
        setArmed(false);
        return null;
      }
      const usedId = selectedId;
      charges[usedId] = Math.max(0, getCount(usedId) - 1);
      trayOpen = false;
      setArmed(false);
      return { id: usedId, remaining: charges[usedId] };
    }

    function bind() {
      const mainBtn = document.getElementById(ids.main);
      if (mainBtn) {
        mainBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        mainBtn.onclick = function (e) {
          e.preventDefault();
          e.stopPropagation();
          toggleArm();
        };
      }
      const arrowBtn = document.getElementById(ids.arrow);
      if (arrowBtn) {
        arrowBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        arrowBtn.onclick = function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (!canInteract()) return;
          sfxUI('tip');
          trayOpen = !trayOpen;
          refresh();
        };
      }
      refresh();
    }

    function closeTray() {
      if (!trayOpen) return;
      trayOpen = false;
      refresh();
    }

    return {
      reset: reset,
      hasAny: function () { return equipped.length > 0; },
      getEquipped: function () { return equipped.slice(); },
      getSelected: function () { return selectedId; },
      getCount: getCount,
      isArmed: function () { return armed; },
      setArmed: setArmed,
      toggleArm: toggleArm,
      select: select,
      consumeSelected: consumeSelected,
      closeTray: closeTray,
      buildSlotHTML: buildSlotHTML,
      bind: bind,
      refresh: refresh
    };
  }

  window.LW = window.LW || {};
  window.LW.combatGadgets = {
    injectCSS: injectCSS,
    getEquippedList: getEquippedList,
    getLabel: getLabel,
    getSVG: getSVG,
    createController: createController
  };
})();