/* lobby_v2.js - Production-Grade Home Lobby (3D GLB Weapon Viewer) + CLASH 3D Routing + PeerJS Room & WebRTC Voice Chat */
(function () {
  let activeTab = 'HOME';
  let expandedMode = null;

  // Room & Multiplayer State
  let roomMode = 'TEAMS';
  let roomRole = 'HOST';
  let roomCode = '';
  let myTeam = 'ALPHA';

  // Live PeerJS + Voice Chat Engine (shared seamlessly across the game)
  const net = {
    peer: null,
    conns: {},
    peersInfo: {},
    calls: {},
    localStream: null,
    micOn: false,
    mutedPeers: {},
    audioEls: {},
    statusText: 'OFFLINE',
    onDataListeners: [],
    onRosterChange: null
  };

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

  function getRankHexSVG(color) {
    return (
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<polyline class="lw-hex-chev" points="6 10 12 5 18 10"/>' +
      '<polyline class="lw-hex-chev" points="6 15 12 10 18 15"/>' +
      '<polyline class="lw-hex-chev" points="6 20 12 15 18 20"/></svg>'
    );
  }

  function getPaletteIconSVG() {
    return (
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="#38bdf8">' +
      '<path d="M12 2C6.49 2 2 6.03 2 11c0 3.31 2.69 6 6 6h1.5c.83 0 1.5.67 1.5 1.5 0 .39-.15.74-.39 1-.23.27-.38.61-.38 1 0 .83.67 1.5 1.5 1.5H12c5.51 0 10-4.03 10-9S17.51 2 12 2zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>'
    );
  }

  function getGearSVG() {
    return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.42 1.15H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  }

  function getModeArtSVG(mode) {
    if (mode === 'SOLO') {
      if (window.LW && window.LW.onboarding) return window.LW.onboarding.getDroneSVG(150);
      return '<div style="font-size:48px;">🛸</div>';
    }
    if (mode === 'FFA') {
      return '<svg viewBox="0 0 140 110" width="128" height="96"><g stroke="#1e293b" stroke-width="2">' +
        '<rect x="18" y="46" width="108" height="10" rx="2" fill="#334155" transform="rotate(-36 70 55)"/>' +
        '<rect x="18" y="46" width="108" height="10" rx="2" fill="#475569" transform="rotate(36 70 55)"/>' +
        '<rect x="14" y="48" width="26" height="12" rx="2" fill="#0f172a" transform="rotate(-36 70 55)"/>' +
        '<rect x="14" y="48" width="26" height="12" rx="2" fill="#0f172a" transform="rotate(36 70 55)"/></g></svg>';
    }
    if (mode === 'TEAMS') {
      return '<svg viewBox="0 0 140 110" width="126" height="94">' +
        '<polygon points="44,18 76,34 68,72 44,86 20,72 12,34" fill="#0284c7" stroke="#bae6fd" stroke-width="3"/>' +
        '<polygon points="96,24 128,40 120,78 96,92 72,78 64,40" fill="#6366f1" stroke="#facc15" stroke-width="3"/>' +
        '<polyline points="72,10 62,48 76,52 64,96" fill="none" stroke="#fef08a" stroke-width="3"/></svg>';
    }
    return '<svg viewBox="0 0 120 120" width="110" height="98">' +
      '<ellipse cx="60" cy="28" rx="14" ry="16" fill="#0f172a" stroke="#67e8f9" stroke-width="2.5"/>' +
      '<rect x="49" y="24" width="22" height="6" rx="2" fill="#22d3ee"/>' +
      '<path d="M36,96 L40,52 Q60,42 80,52 L84,96 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>' +
      '<rect x="52" y="58" width="16" height="22" rx="2" fill="#0f172a" stroke="#00e676" stroke-width="1.5"/>' +
      '<circle cx="60" cy="69" r="3.5" fill="#00e676"/>' +
      '<circle cx="60" cy="100" r="34" fill="none" stroke="#22d3ee" stroke-width="1.5" stroke-dasharray="6,4" opacity="0.65"/></svg>';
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

  // Self-contained 3D weapon mounter with smooth 360-degree touch rotation & graceful SVG fallback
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

      const w = containerEl.clientWidth || 440;
      const h = containerEl.clientHeight || 260;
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
        const targetScale = 2.15 / maxDim;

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

  // =========================================================
  // PEERJS MULTIPLAYER + LIVE VOICE CHAT ENGINE (window.LW.net)
  // =========================================================
  function getMyProfile() {
    const st = window.LW.state;
    return {
      id: net.peer ? net.peer.id : st.id,
      name: st.name,
      team: myTeam,
      weapon: st.equippedWeapon,
      finish: window.LW.getGunFinish(st.equippedWeapon),
      card: st.equippedCard,
      effect: st.equippedEffect
    };
  }

  function broadcast(obj) {
    Object.keys(net.conns).forEach(function (pid) {
      const c = net.conns[pid];
      if (c && c.open) {
        try { c.send(obj); } catch (e) {}
      }
    });
  }

  function notifyRoster() {
    if (typeof net.onRosterChange === 'function') net.onRosterChange();
  }

  function attachAudioStream(peerId, stream) {
    let el = net.audioEls[peerId];
    if (!el) {
      el = document.createElement('audio');
      el.autoplay = true;
      el.playsInline = true;
      el.style.display = 'none';
      document.body.appendChild(el);
      net.audioEls[peerId] = el;
    }
    el.srcObject = stream;
    el.muted = !!net.mutedPeers[peerId];
    el.play().catch(function () {});
  }

  function setPeerMuted(peerId, muted) {
    net.mutedPeers[peerId] = !!muted;
    if (net.audioEls[peerId]) net.audioEls[peerId].muted = !!muted;
    notifyRoster();
  }

  function togglePeerMute(peerId) {
    sfxUI('tip');
    setPeerMuted(peerId, !net.mutedPeers[peerId]);
  }

  async function toggleMic() {
    if (net.micOn && net.localStream) {
      net.micOn = false;
      net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = false; });
      sfxUI('toggle_off');
      notifyRoster();
      return false;
    }
    if (!net.localStream) {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('No mic');
        }
        net.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch (e) {
        sfxUI('locked');
        window.LW.ui.showAlert('Microphone permission denied. Voice chat requires mic access.', 'VOICE CHAT');
        return false;
      }
    }
    net.micOn = true;
    net.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = true; });
    sfxUI('toggle_on');

    if (net.peer) {
      Object.keys(net.conns).forEach(function (pid) {
        if (!net.calls[pid]) {
          try {
            const call = net.peer.call(pid, net.localStream);
            if (call) {
              net.calls[pid] = call;
              call.on('stream', function (rs) { attachAudioStream(pid, rs); });
            }
          } catch (e) {}
        }
      });
    }
    notifyRoster();
    return true;
  }

  function wireDataConn(conn) {
    const pid = conn.peer;
    conn.on('open', function () {
      net.conns[pid] = conn;
      net.statusText = 'CONNECTED';
      conn.send({ type: 'hello', profile: getMyProfile() });
      if (net.localStream && net.micOn && net.peer && !net.calls[pid]) {
        try {
          const call = net.peer.call(pid, net.localStream);
          if (call) {
            net.calls[pid] = call;
            call.on('stream', function (rs) { attachAudioStream(pid, rs); });
          }
        } catch (e) {}
      }
      notifyRoster();
    });
    conn.on('data', function (data) {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'hello' && data.profile) {
        net.peersInfo[pid] = data.profile;
        notifyRoster();
      } else if (data.type === 'team_update' && data.profile) {
        net.peersInfo[pid] = data.profile;
        notifyRoster();
      } else if (data.type === 'start_match') {
        const smMode = data.mode || roomMode;
        if (smMode === 'ONLINE_AR' && window.LW && window.LW.arena3d) {
          window.LW.arena3d.start({ isHost: false });
        } else if (window.LW && window.LW.combat) {
          window.LW.combat.start(smMode, { isHost: false });
        }
      } else {
        for (let i = 0; i < net.onDataListeners.length; i++) {
          try { net.onDataListeners[i](pid, data); } catch (e) {}
        }
      }
    });
    conn.on('close', function () {
      delete net.conns[pid];
      delete net.peersInfo[pid];
      if (net.calls[pid]) { try { net.calls[pid].close(); } catch (e) {} delete net.calls[pid]; }
      if (net.audioEls[pid]) { net.audioEls[pid].remove(); delete net.audioEls[pid]; }
      notifyRoster();
    });
  }

  function leaveRoom() {
    Object.keys(net.conns).forEach(function (k) { try { net.conns[k].close(); } catch (e) {} });
    Object.keys(net.calls).forEach(function (k) { try { net.calls[k].close(); } catch (e) {} });
    Object.keys(net.audioEls).forEach(function (k) { try { net.audioEls[k].remove(); } catch (e) {} });
    net.conns = {};
    net.calls = {};
    net.peersInfo = {};
    net.audioEls = {};
    net.mutedPeers = {};
    if (net.peer) {
      try { net.peer.destroy(); } catch (e) {}
      net.peer = null;
    }
    if (net.localStream) {
      net.localStream.getTracks().forEach(function (tr) { tr.stop(); });
      net.localStream = null;
    }
    net.micOn = false;
    net.statusText = 'OFFLINE';
    net.onRosterChange = null;
  }

  function initRoomPeer(mode, role, code) {
    leaveRoom();
    roomMode = mode;
    roomRole = role;
    roomCode = code;
    if (typeof window.Peer === 'undefined') {
      net.statusText = 'OFFLINE / DEMO';
      notifyRoster();
      return;
    }

    const hostPeerId = 'LWAR2-' + code;
    const myPeerId = role === 'HOST' ? hostPeerId : ('LWAR2-' + code + '-' + Math.floor(100 + Math.random() * 899));
    net.statusText = 'CONNECTING...';

    try {
      net.peer = new window.Peer(myPeerId);
      net.peer.on('open', function () {
        net.statusText = role === 'HOST' ? 'ROOM READY' : 'JOINING...';
        if (role === 'JOIN') {
          const conn = net.peer.connect(hostPeerId);
          wireDataConn(conn);
        }
        notifyRoster();
      });
      net.peer.on('connection', function (conn) {
        wireDataConn(conn);
      });
      net.peer.on('call', function (call) {
        if (net.localStream) call.answer(net.localStream);
        else call.answer();
        net.calls[call.peer] = call;
        call.on('stream', function (rs) { attachAudioStream(call.peer, rs); });
      });
      net.peer.on('error', function () {
        net.statusText = 'LOCAL READY';
        notifyRoster();
      });
    } catch (e) {
      net.statusText = 'LOCAL READY';
    }
  }

  function openJoinCodeModal(mode) {
    sfxUI('card');
    const old = document.getElementById('lw-join-modal');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'lw-join-modal';
    wrap.className = 'lw-modal-overlay';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:410px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<span class="font-hud" style="color:#38bdf8;font-size:16px;font-weight:900;">' + esc(t('join_room')) + '</span>' +
      '<button class="lw-btn-danger" id="lwjm-x" style="padding:3px 10px;">✕</button></div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:700;margin-bottom:8px;">' + esc(t('enter_code')) + ':</div>' +
      '<input id="lwjm-inp" maxlength="4" placeholder="ABCD" autocomplete="off" style="width:100%;background:#041028;border:1.5px solid #38bdf8;color:#fff;font-family:var(--lw-font-hud);font-size:24px;text-align:center;letter-spacing:8px;padding:10px;text-transform:uppercase;margin-bottom:14px;outline:none;user-select:text;-webkit-user-select:text;" />' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwjm-no">' + esc(t('cancel')) + '</button>' +
      '<button class="lw-btn-green" id="lwjm-go">' + esc(t('join_room')) + '</button></div></div>';
    document.body.appendChild(wrap);

    const inp = document.getElementById('lwjm-inp');
    setTimeout(function () { inp.focus(); }, 60);

    function submit() {
      const code = inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (code.length < 4) {
        sfxUI('locked');
        return;
      }
      sfxUI('continue');
      wrap.remove();
      initRoomPeer(mode, 'JOIN', code);
      open('SQUAD');
    }

    document.getElementById('lwjm-x').onclick = function () { sfxUI('close'); wrap.remove(); };
    document.getElementById('lwjm-no').onclick = function () { sfxUI('close'); wrap.remove(); };
    document.getElementById('lwjm-go').onclick = submit;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
  }

  // =========================================================
  // SHELL & TAB RENDERING
  // =========================================================
  function ensureShell() {
    const appShell = document.getElementById('app-shell') || document.body;
    let scr = document.getElementById('lw-lobby-v2');
    if (!scr) {
      scr = document.createElement('div');
      scr.id = 'lw-lobby-v2';
      scr.className = 'lw-screen active';
      appShell.appendChild(scr);
    }
    scr.classList.add('active');
    return scr;
  }

  function renderTopNav() {
    const st = window.LW.state;
    const rInfo = window.LW.getRankInfo();
    const isMain = activeTab === 'HOME' || activeTab === 'ARMORY' || activeTab === 'STANDINGS' || activeTab === 'STORE';
    const showBack = activeTab !== 'HOME';
    const modeTitle = roomMode === 'ONLINE_AR' ? 'CLASH 3D' : roomMode;

    return (
      '<div class="lw-top-nav">' +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      (showBack ? '<button class="lw-back-btn" id="lwn-back">&lt;</button>' : '') +
      '<div class="lw-rank-hex" id="hud-rank-hex" style="border-color:' + rInfo.current.color + ';">' + getRankHexSVG(rInfo.current.color) + '</div>' +
      '</div>' +
      (isMain
        ? '<div class="lw-nav-tabs">' +
          '<div class="lw-nav-tab ' + (activeTab === 'HOME' ? 'active' : '') + '" data-ntab="HOME">' + esc(t('home')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'ARMORY' ? 'active' : '') + '" data-ntab="ARMORY">' + esc(t('armory')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'STANDINGS' ? 'active' : '') + '" data-ntab="STANDINGS">' + esc(t('standings')) + '</div>' +
          '<div class="lw-nav-tab ' + (activeTab === 'STORE' ? 'active' : '') + '" data-ntab="STORE"><span class="lw-free-pill">' + esc(t('free')) + '</span>' + esc(t('store')) + '</div>' +
          '</div>'
        : '<div class="font-hud" style="font-size:18px;font-weight:900;">' + esc(activeTab === 'MODES' ? t('choose_mode') : modeTitle) + '</div>') +
      '<div class="lw-top-right">' +
      '<div class="lw-coin-pill" id="lwn-coin-plus">' + coinBadge('') + '<span class="lw-coin-val" id="hud-coins">' + st.coins + '</span><span class="lw-coin-plus">+</span></div>' +
      '<button class="lw-gear-btn" id="lwn-gear">' + getGearSVG() + '</button>' +
      '</div></div>'
    );
  }

  function renderHomeBody(body) {
    const st = window.LW.state;
    const W = window.LW.weapons;
    const w = W.findWeapon(st.equippedWeapon);
    const finId = window.LW.getGunFinish(w.id);
    const finObj = W.findFinish(finId);
    const rc = W.RARITY_COLORS[finObj.rarity || w.rarity] || '#38bdf8';
    const hasPassAlert = window.LW.pass && window.LW.pass.hasUnclaimed();
    const passBadge = window.LW.pass ? window.LW.pass.getBadgeSVG() : '';
    const miniCrate = window.LW.pass ? window.LW.pass.getMiniCrateSVG() : '';

    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;">' +
      '<div><div class="font-hud" style="font-size:32px;font-weight:900;text-shadow:0 4px 14px rgba(0,0,0,0.65);">' + esc(w.name) + '</div>' +
      '<div style="font-size:11px;color:#38bdf8;font-weight:800;letter-spacing:1px;">SWIPE GUN TO ROTATE 3D</div></div>' +
      '</div>' +
      '<div class="lw-gun-stage">' +
      '<div class="lw-gun-3d" id="lw-home-gun3d" style="width:440px;max-width:76%;height:54dvh;position:relative;"></div>' +
      '</div>' +
      '<div class="lw-home-pass-badge" id="lw-home-pass">' +
      (hasPassAlert ? '<div class="lw-pass-dot">!</div>' : '') +
      passBadge +
      '<div class="font-hud" style="font-size:15px;font-weight:900;color:#fff;text-shadow:0 2px 8px #000;margin-top:-6px;">LIGHT PASS</div>' +
      '<div style="font-size:11px;font-weight:800;color:#7dd3fc;letter-spacing:1px;">TIER ' + window.LW.getPassTier() + '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;position:relative;z-index:10;">' +
      '<div class="lw-skin-trigger" id="lw-home-looks">' +
      getPaletteIconSVG() +
      '<div><div style="font-size:10px;font-weight:900;color:' + rc + ';letter-spacing:1px;">' + esc(finObj.rarity || w.rarity) + '</div>' +
      '<div class="font-hud" style="font-size:19px;font-weight:900;line-height:1;">' + esc(finObj.name) + '</div></div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:14px;">' +
      (hasPassAlert ? '<div class="lw-crate-mini" id="lw-home-crate">' + miniCrate + '</div>' : '') +
      '<button class="lw-btn-green" id="lw-home-play" style="min-width:196px;padding:14px 36px;font-size:18px;">' + esc(t('play')) + '</button>' +
      '</div></div>';

    const stageEl = document.getElementById('lw-home-gun3d');
    if (stageEl) {
      mountGLBWeapon(stageEl, w.id, W.getWeaponSVG(w.id));
    }

    document.getElementById('lw-home-pass').onclick = function () {
      if (window.LW.pass) window.LW.pass.open(function () { open('HOME'); });
    };
    const crateBtn = document.getElementById('lw-home-crate');
    if (crateBtn) {
      crateBtn.onclick = function () {
        if (window.LW.pass) window.LW.pass.open(function () { open('HOME'); });
      };
    }
    document.getElementById('lw-home-looks').onclick = function () {
      sfxUI('tab');
      if (window.LW.armory) window.LW.armory.openLooks(function () { open('HOME'); });
    };
    document.getElementById('lw-home-play').onclick = function () {
      sfxUI('play');
      expandedMode = null;
      open('MODES');
    };
  }

  function renderModesBody(body) {
    const cards = [
      { id: 'SOLO', cls: 'lw-mode-solo', title: t('solo'), sub: 'AR DRONES' },
      { id: 'FFA', cls: 'lw-mode-ffa', title: t('ffa'), sub: 'NEARBY • VOICE' },
      { id: 'TEAMS', cls: 'lw-mode-teams', title: t('teams'), sub: '3v3 • VOICE' },
      { id: 'ONLINE_AR', cls: 'lw-mode-online', title: 'CLASH 3D', sub: '2v2 TPP ARENA • VOICE' }
    ];

    const html = cards.map(function (c) {
      const exp = expandedMode === c.id && c.id !== 'SOLO';
      const btns = exp
        ? '<div style="display:flex;flex-direction:column;gap:7px;width:100%;margin-top:6px;">' +
          '<button class="lw-btn-green" data-rm-create="' + c.id + '" style="width:100%;padding:9px 8px;font-size:12px;">' + esc(t('create_room')) + '</button>' +
          '<button class="lw-btn-dark" data-rm-join="' + c.id + '" style="width:100%;padding:8px 8px;font-size:12px;">' + esc(t('join_room')) + '</button></div>'
        : '';

      return (
        '<div class="lw-mode-card ' + c.cls + ' ' + (exp ? 'expanded' : '') + '" data-mode="' + c.id + '">' +
        '<div style="margin:auto 0;display:flex;align-items:center;justify-content:center;">' + getModeArtSVG(c.id) + '</div>' +
        '<div class="font-hud" style="font-size:16px;font-weight:900;text-align:center;">' + esc(c.title) + '</div>' +
        '<div style="font-size:10px;font-weight:900;color:rgba(255,255,255,0.82);letter-spacing:0.8px;">' + esc(c.sub) + '</div>' +
        btns + '</div>'
      );
    }).join('');

    body.innerHTML =
      '<div class="lw-modes-row">' + html + '</div>' +
      '<div style="text-align:center;font-size:11px;color:#94a3b8;font-weight:800;">VOICE CHAT ENABLED IN FREE FOR ALL, TEAMS &amp; CLASH 3D</div>';

    body.querySelectorAll('[data-mode]').forEach(function (el) {
      el.onclick = function () {
        const m = this.getAttribute('data-mode');
        if (m === 'SOLO') {
          sfxUI('play');
          if (window.LW && window.LW.combat) window.LW.combat.start('SOLO');
          return;
        }
        sfxUI('tip');
        expandedMode = expandedMode === m ? null : m;
        renderModesBody(body);
      };
    });

    body.querySelectorAll('[data-rm-create]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        const m = this.getAttribute('data-rm-create');
        sfxUI('continue');
        const code = Math.random().toString(36).substring(2, 6).toUpperCase();
        initRoomPeer(m, 'HOST', code);
        open('SQUAD');
      };
    });

    body.querySelectorAll('[data-rm-join]').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        const m = this.getAttribute('data-rm-join');
        openJoinCodeModal(m);
      };
    });
  }

  function renderSquadBody(body) {
    const W = window.LW.weapons;
    const isTeamMode = roomMode === 'TEAMS' || roomMode === 'ONLINE_AR';
    const peerIds = Object.keys(net.peersInfo);
    const allPlayers = [Object.assign({}, getMyProfile(), { isMe: true })];
    peerIds.forEach(function (pid) {
      allPlayers.push(Object.assign({}, net.peersInfo[pid], { peerId: pid, isMe: false }));
    });

    const maxSlots = roomMode === 'ONLINE_AR' ? 4 : 6;
    const slotsHTML = [];
    for (let i = 0; i < maxSlots; i++) {
      const p = allPlayers[i];
      if (p) {
        const isBravo = isTeamMode && p.team === 'BRAVO';
        const muted = !p.isMe && !!net.mutedPeers[p.peerId];
        slotsHTML.push(
          '<div style="background:rgba(12,28,58,0.92);border:1.5px solid ' + (isBravo ? '#f43f5e' : '#38bdf8') + ';padding:8px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;gap:4px;">' +
          '<div style="width:100%;display:flex;justify-content:space-between;align-items:center;">' +
          '<span class="font-hud" style="font-size:13px;color:' + (isBravo ? '#fb7185' : '#38bdf8') + ';">0' + (i + 1) + '</span>' +
          (p.isMe
            ? '<span style="font-size:9px;color:#00e676;font-weight:900;">' + (net.micOn ? '🎙️ ON' : 'MIC OFF') + '</span>'
            : '<button class="lw-btn-dark" data-mute="' + esc(p.peerId) + '" style="padding:2px 6px;font-size:11px;">' + (muted ? '🔇' : '🔊') + '</button>') +
          '</div>' +
          '<div style="font-size:12px;font-weight:900;text-align:center;">' + esc(p.name) + '</div>' +
          '<div style="width:100%;max-height:54px;display:flex;align-items:center;justify-content:center;">' + W.getWeaponSVG(p.weapon || 'viper', { finish: p.finish || 'FACTORY' }) + '</div>' +
          '<div style="font-size:9px;font-weight:900;color:' + (isBravo ? '#fb7185' : '#facc15') + ';">' + (p.isMe ? roomRole : 'PLAYER') + (isTeamMode ? (' • ' + p.team) : '') + '</div></div>'
        );
      } else {
        slotsHTML.push(
          '<div style="background:rgba(10,24,48,0.58);border:1px dashed rgba(148,163,184,0.3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;opacity:0.7;">' +
          '<span style="font-size:22px;color:#38bdf8;">+</span><span style="font-size:10px;font-weight:800;">' + (roomMode === 'ONLINE_AR' ? 'BOT / WAIT' : 'WAIT') + '</span></div>'
        );
      }
    }

    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;margin-bottom:6px;gap:8px;">' +
      '<button class="lw-btn-dark" id="lwsq-code" style="padding:6px 14px;font-size:12px;color:#fef08a;border-color:#facc15;">CODE: ' + esc(roomCode) + ' 📋</button>' +
      '<div style="font-size:12px;font-weight:900;color:#00e676;">• ' + esc(net.statusText) + ' • ' + allPlayers.length + '/' + maxSlots + '</div>' +
      '<div style="display:flex;gap:8px;">' +
      '<button class="' + (net.micOn ? 'lw-btn-green' : 'lw-btn-dark') + '" id="lwsq-mic" style="padding:6px 12px;font-size:11px;">' + (net.micOn ? '🎙️ MIC ON' : '🔇 MIC OFF') + '</button>' +
      (isTeamMode ? '<button class="lw-btn-blue" id="lwsq-sw" style="padding:6px 12px;font-size:11px;">' + esc(t('switch_team')) + ' (' + myTeam + ')</button>' : '') +
      '</div></div>' +
      '<div style="flex:1;display:grid;grid-template-columns:repeat(' + (maxSlots === 4 ? 4 : 6) + ',1fr);gap:8px;min-height:0;">' + slotsHTML.join('') + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">' +
      '<span style="font-size:11px;color:#94a3b8;font-weight:800;">' + (roomMode === 'ONLINE_AR' ? '3D CLASH SQUAD • TPP COVER • AI BOTS AUTO-FILL • VOICE CHAT' : 'CAMERA MULTIPLAYER • LIVE VOICE CHAT') + '</span>' +
      '<button class="lw-btn-green" id="lwsq-start" style="min-width:190px;padding:12px 28px;font-size:15px;">' + esc(t('ready') + ' / ' + t('start')) + '</button></div>';

    net.onRosterChange = function () {
      if (activeTab === 'SQUAD') renderSquadBody(body);
    };

    document.getElementById('lwsq-code').onclick = function () {
      sfxUI('tip');
      if (navigator.clipboard) navigator.clipboard.writeText(roomCode).catch(function () {});
      window.LW.ui.showAlert('Share this 4-letter Room Code with friends: ' + roomCode, 'ROOM CODE');
    };
    document.getElementById('lwsq-mic').onclick = function () {
      toggleMic();
    };
    const swBtn = document.getElementById('lwsq-sw');
    if (swBtn) {
      swBtn.onclick = function () {
        sfxUI('tip');
        myTeam = myTeam === 'ALPHA' ? 'BRAVO' : 'ALPHA';
        broadcast({ type: 'team_update', profile: getMyProfile() });
        renderSquadBody(body);
      };
    }
    body.querySelectorAll('[data-mute]').forEach(function (btn) {
      btn.onclick = function () { togglePeerMute(this.getAttribute('data-mute')); };
    });
    document.getElementById('lwsq-start').onclick = function () {
      sfxUI('play');
      broadcast({ type: 'start_match', mode: roomMode });
      if (roomMode === 'ONLINE_AR' && window.LW && window.LW.arena3d) {
        window.LW.arena3d.start({ isHost: roomRole === 'HOST' });
      } else if (window.LW && window.LW.combat) {
        window.LW.combat.start(roomMode, { isHost: roomRole === 'HOST' });
      }
    };
  }

  function open(tab) {
    const oldStage = document.getElementById('lw-home-gun3d');
    if (oldStage && oldStage._lwCleanup3D) {
      try { oldStage._lwCleanup3D(); } catch (e) {}
    }

    activeTab = tab || 'HOME';
    const scr = ensureShell();
    scr.innerHTML = renderTopNav() + '<div class="lw-lobby-body" id="lw-lobby-body"></div>';

    const backBtn = document.getElementById('lwn-back');
    if (backBtn) {
      backBtn.onclick = function () {
        sfxUI('back');
        if (activeTab === 'SQUAD') { leaveRoom(); open('MODES'); }
        else open('HOME');
      };
    }

    const rankHex = document.getElementById('hud-rank-hex');
    if (rankHex) {
      rankHex.onclick = function () {
        if (window.LW.ranks) window.LW.ranks.open(function () { open(activeTab); });
      };
    }

    const coinPlus = document.getElementById('lwn-coin-plus');
    if (coinPlus) {
      coinPlus.onclick = function () {
        if (window.LW.wheel) window.LW.wheel.open(function () { open(activeTab); });
      };
    }

    const gearBtn = document.getElementById('lwn-gear');
    if (gearBtn) {
      gearBtn.onclick = function () {
        sfxUI('tab');
        if (typeof window.switchLobbyTab === 'function') window.switchLobbyTab('SETTINGS');
      };
    }

    scr.querySelectorAll('.lw-nav-tab').forEach(function (el) {
      el.onclick = function () {
        const next = this.getAttribute('data-ntab');
        if (next === activeTab) return;
        sfxUI('tab');
        open(next);
      };
    });

    const body = document.getElementById('lw-lobby-body');
    if (activeTab === 'HOME') renderHomeBody(body);
    else if (activeTab === 'ARMORY' && window.LW.armory) window.LW.armory.renderArmoryInto(body);
    else if (activeTab === 'STANDINGS' && window.LW.standings) window.LW.standings.renderInto(body);
    else if (activeTab === 'STORE' && window.LW.store) window.LW.store.renderInto(body);
    else if (activeTab === 'MODES') renderModesBody(body);
    else if (activeTab === 'SQUAD') renderSquadBody(body);
  }

  window.switchLobbyTab = function (tab) {
    if (tab === 'RANKS' && window.LW.ranks) { window.LW.ranks.open(function () { open('HOME'); }); return; }
    if (tab === 'SETTINGS') return;
    open(tab || 'HOME');
  };

  window.LW = window.LW || {};
  window.LW.net = Object.assign(net, {
    broadcast: broadcast,
    toggleMic: toggleMic,
    togglePeerMute: togglePeerMute,
    setPeerMuted: setPeerMuted,
    leaveRoom: leaveRoom,
    getMyProfile: getMyProfile
  });
  window.LW.lobby = {
    open: open,
    getRoomInfo: function () { return { mode: roomMode, role: roomRole, code: roomCode, team: myTeam }; }
  };
})();