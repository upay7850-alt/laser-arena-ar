/* arena3d.js - Free Fire / PUBG Clash Squad Style 3D TPP Arena (Drag-on-FIRE Aim + Cover-Aware Aim-Assist + Custom HUD Sync) */
(function () {
  // Future rigged/animated soldier GLB paths (leave null for built-in articulated 3D soldiers)
  const SOLDIER_GLB_CONFIG = {
    alpha: null, // e.g. 'soldier_alpha.glb'
    bravo: null  // e.g. 'soldier_bravo.glb'
  };

  const ARENA_W = 44; // -22 .. +22
  const ARENA_D = 34; // -17 .. +17
  const WIN_ROUNDS = 3; // Best of 5 (first to 3 wins)
  const ROUND_SECONDS = 90;
  const PLAYER_SPEED = 6.6;
  const CROUCH_SPEED = 4.0;
  const BOT_SPEED = 3.8;
  const PLAYER_RADIUS = 0.62;

  const OBSTACLES = [
    { x: 0, z: 0, w: 5.8, d: 1.25, h: 1.75, color: 0x334155, stripe: 0x38bdf8 },
    { x: -8.6, z: -1.4, w: 3.4, d: 2.8, h: 2.35, color: 0x475569, stripe: 0xf97316 },
    { x: 8.6, z: 1.4, w: 3.4, d: 2.8, h: 2.35, color: 0x475569, stripe: 0x2dd4bf },
    { x: -4.4, z: 8.0, w: 4.4, d: 0.95, h: 1.15, color: 0x1e293b, stripe: 0x00e676 },
    { x: 4.4, z: -8.0, w: 4.4, d: 0.95, h: 1.15, color: 0x1e293b, stripe: 0xf43f5e },
    { x: -14.2, z: 6.8, w: 2.3, d: 2.3, h: 3.1, color: 0x334155, stripe: 0x38bdf8 },
    { x: 14.2, z: -6.8, w: 2.3, d: 2.3, h: 3.1, color: 0x334155, stripe: 0xf43f5e }
  ];

  let active = false;
  let paused = false;
  let roundEnding = false;
  let rootEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let rafId = null;
  let clockInt = null;
  let fireInterval = null;
  let lastTs = 0;
  let lastSyncTs = 0;
  let netBound = false;
  let muteDrawerOpen = false;

  let coverMeshes = [];
  let tracerBolts = [];
  let impactSparks = [];
  let units = {};
  let myId = 'me';
  let myTeam = 'ALPHA';
  let isHost = true;

  let alphaWins = 0;
  let bravoWins = 0;
  let roundNum = 1;
  let roundTime = ROUND_SECONDS;
  let matchKills = 0;
  let matchCoins = 0;

  let activeWeaponId = 'viper';
  let wStats = null;
  let curAmmo = 17;
  let maxAmmo = 17;
  let isReloading = false;
  let isADS = false;
  let isCrouching = false;
  let isHoldingFire = false;

  let yaw = 0;
  let pitch = 0.04;
  let recoilPitch = 0;

  // Multi-touch joystick, look & fire drag tracking
  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  let joyX = 0;
  let joyY = 0;
  let lookPointerId = null;
  let lookSX = 0;
  let lookSY = 0;
  let firePtrId = null;
  let fireSX = 0;
  let fireSY = 0;
  let fireStartX = 0;
  let fireStartY = 0;

  function t(k) { return window.LW && window.LW.i18n ? window.LW.i18n.t(k) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function sfxUI(k) { if (window.LW && window.LW.sfx) window.LW.sfx.playUI(k); }

  function getHudLayout() {
    const def = {
      aim: { x: 8, y: 83, scale: 1 },
      reload: { x: 20, y: 84, scale: 1 },
      fire: { x: 92, y: 83, scale: 1 }
    };
    try {
      const raw = JSON.parse(localStorage.getItem('lw_hud_layout_v1') || 'null');
      if (!raw || typeof raw !== 'object') return def;
      return {
        aim: Object.assign({}, def.aim, raw.aim || {}),
        reload: Object.assign({}, def.reload, raw.reload || {}),
        fire: Object.assign({}, def.fire, raw.fire || {})
      };
    } catch (e) {
      return def;
    }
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
    return !!window.THREE;
  }

  function createFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);
    ctx.strokeStyle = 'rgba(56,189,248,0.08)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * 128, 0); ctx.lineTo(i * 128, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 128); ctx.lineTo(512, i * 128); ctx.stroke();
    }
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.03) + ')';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 6, 6);
    }
    const tex = new window.THREE.CanvasTexture(c);
    tex.wrapS = window.THREE.RepeatWrapping;
    tex.wrapT = window.THREE.RepeatWrapping;
    tex.repeat.set(11, 8.5);
    return tex;
  }

  function createNameSprite(name, colorHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 68;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 68);
    ctx.fillStyle = 'rgba(4,12,28,0.78)';
    ctx.fillRect(18, 6, 220, 32);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 6, 220, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(name || 'PLAYER').slice(0, 12).toUpperCase(), 128, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(38, 44, 180, 14);
    ctx.fillStyle = colorHex;
    ctx.fillRect(40, 46, 176, 10);

    const tex = new window.THREE.CanvasTexture(c);
    const mat = new window.THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new window.THREE.Sprite(mat);
    sp.scale.set(1.75, 0.46, 1);
    sp.position.set(0, 2.38, 0);
    sp.userData = { canvas: c, ctx: ctx, tex: tex, name: name, color: colorHex, lastHp: 100 };
    return sp;
  }

  function updateNameSpriteHP(sprite, hpRatio) {
    if (!sprite || !sprite.userData) return;
    const pct = Math.max(0, Math.min(100, Math.round(hpRatio * 100)));
    if (sprite.userData.lastHp === pct) return;
    sprite.userData.lastHp = pct;
    const u = sprite.userData;
    const ctx = u.ctx;
    ctx.clearRect(0, 42, 256, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(38, 44, 180, 14);
    ctx.fillStyle = pct < 30 ? '#ef4444' : u.color;
    ctx.fillRect(40, 46, Math.round(1.76 * pct), 10);
    u.tex.needsUpdate = true;
  }

  function createSoldierModel(opts) {
    const THREE = window.THREE;
    const isBravo = opts.team === 'BRAVO';
    const teamHex = isBravo ? 0xf43f5e : 0x38bdf8;
    const teamCss = isBravo ? '#f43f5e' : '#38bdf8';

    const root = new THREE.Group();
    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);

    const armorMat = new THREE.MeshStandardMaterial({ color: isBravo ? 0x2f1f26 : 0x1e293b, roughness: 0.45, metalness: 0.45 });
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.1 });
    const accentMat = new THREE.MeshStandardMaterial({ color: teamHex, emissive: teamHex, emissiveIntensity: 0.45, roughness: 0.35 });
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.8 });

    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    root.add(sh);

    const legGeo = new THREE.BoxGeometry(0.24, 0.82, 0.26);
    const bootGeo = new THREE.BoxGeometry(0.26, 0.16, 0.34);

    const lLeg = new THREE.Group();
    lLeg.position.set(-0.17, 0.84, 0);
    const lLegMesh = new THREE.Mesh(legGeo, suitMat);
    lLegMesh.position.y = -0.39;
    const lBoot = new THREE.Mesh(bootGeo, armorMat);
    lBoot.position.set(0, -0.78, -0.04);
    lLeg.add(lLegMesh, lBoot);
    bodyGrp.add(lLeg);

    const rLeg = new THREE.Group();
    rLeg.position.set(0.17, 0.84, 0);
    const rLegMesh = new THREE.Mesh(legGeo, suitMat);
    rLegMesh.position.y = -0.39;
    const rBoot = new THREE.Mesh(bootGeo, armorMat);
    rBoot.position.set(0, -0.78, -0.04);
    rLeg.add(rLegMesh, rBoot);
    bodyGrp.add(rLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.36), armorMat);
    torso.position.y = 1.22;
    bodyGrp.add(torso);

    const vestBand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.39), accentMat);
    vestBand.position.y = 1.28;
    bodyGrp.add(vestBand);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.18), suitMat);
    pack.position.set(0, 1.26, 0.24);
    bodyGrp.add(pack);

    const head = new THREE.Group();
    head.position.set(0, 1.78, 0);
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.44), armorMat);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), accentMat);
    visor.position.set(0, 0.03, -0.21);
    head.add(helmet, visor);
    bodyGrp.add(head);

    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.2), suitMat);
    lArm.position.set(-0.4, 1.32, -0.18);
    lArm.rotation.x = 1.15;
    lArm.rotation.z = -0.35;
    bodyGrp.add(lArm);

    const rArm = new THREE.Group();
    rArm.position.set(0.36, 1.38, -0.05);
    const armSeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.2), suitMat);
    armSeg.position.set(0, -0.04, -0.26);
    armSeg.rotation.x = Math.PI / 2;
    rArm.add(armSeg);

    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.88), gunMat);
    gun.position.set(-0.04, 0.02, -0.66);
    const gunStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.34), accentMat);
    gunStripe.position.set(-0.04, 0.06, -0.58);
    const muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    muzzleFlash.position.set(-0.04, 0.02, -1.16);
    muzzleFlash.visible = false;
    rArm.add(gun, gunStripe, muzzleFlash);
    bodyGrp.add(rArm);

    const hitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 2.0, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 1.0;
    hitbox.userData = { unitId: opts.id };
    root.add(hitbox);

    let labelSprite = null;
    if (!opts.isMe) {
      labelSprite = createNameSprite(opts.name, teamCss);
      root.add(labelSprite);
    }

    const glbUrl = SOLDIER_GLB_CONFIG[isBravo ? 'bravo' : 'alpha'];
    if (glbUrl && THREE.GLTFLoader) {
      const loader = new THREE.GLTFLoader();
      loader.load(glbUrl, function (gltf) {
        const m = gltf.scene;
        m.scale.set(1, 1, 1);
        m.rotation.y = Math.PI;
        bodyGrp.visible = false;
        root.add(m);
        if (gltf.animations && gltf.animations.length > 0) {
          root.userData.mixer = new THREE.AnimationMixer(m);
          root.userData.action = root.userData.mixer.clipAction(gltf.animations[0]);
          root.userData.action.play();
        }
      }, undefined, function () {});
    }

    return {
      root: root,
      bodyGrp: bodyGrp,
      lLeg: lLeg,
      rLeg: rLeg,
      rArm: rArm,
      muzzleFlash: muzzleFlash,
      hitbox: hitbox,
      labelSprite: labelSprite
    };
  }

  function buildArenaScene() {
    const THREE = window.THREE;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1f3f);
    scene.fog = new THREE.FogExp2(0x0b1f3f, 0.0155);

    const w = rootEl.clientWidth || window.innerWidth;
    const h = rootEl.clientHeight || window.innerHeight;
    camera = new THREE.PerspectiveCamera(62, w / h, 0.2, 160);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(w, h);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;';
    rootEl.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.05);
    sun.position.set(16, 26, 14);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rim.position.set(-18, 12, -16);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W + 4, ARENA_D + 4),
      new THREE.MeshStandardMaterial({ map: createFloorTexture(), roughness: 0.9, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const midLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_W, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.y = 0.015;
    scene.add(midLine);

    coverMeshes = [];
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.78, metalness: 0.2 });

    const bounds = [
      { x: 0, z: -ARENA_D / 2 - 0.5, w: ARENA_W + 2, d: 1, h: 4.4, stripe: 0xf43f5e },
      { x: 0, z: ARENA_D / 2 + 0.5, w: ARENA_W + 2, d: 1, h: 4.4, stripe: 0x38bdf8 },
      { x: -ARENA_W / 2 - 0.5, z: 0, w: 1, d: ARENA_D + 2, h: 4.4, stripe: 0x38bdf8 },
      { x: ARENA_W / 2 + 0.5, z: 0, w: 1, d: ARENA_D + 2, h: 4.4, stripe: 0xf43f5e }
    ];
    bounds.forEach(function (b) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
      mesh.position.set(b.x, b.h / 2, b.z);
      scene.add(mesh);
      coverMeshes.push(mesh);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(b.w > b.d ? b.w : 1.06, 0.14, b.d > b.w ? b.d : 1.06),
        new THREE.MeshBasicMaterial({ color: b.stripe })
      );
      trim.position.set(b.x, b.h - 0.25, b.z);
      scene.add(trim);
    });

    OBSTACLES.forEach(function (o) {
      const mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.7, metalness: 0.24 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), mat);
      mesh.position.set(o.x, o.h / 2, o.z);
      scene.add(mesh);
      coverMeshes.push(mesh);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(o.w + 0.08, 0.12, o.d + 0.08),
        new THREE.MeshBasicMaterial({ color: o.stripe })
      );
      cap.position.set(o.x, o.h - 0.06, o.z);
      scene.add(cap);
    });

    const bldgMat = new THREE.MeshBasicMaterial({ color: 0x071329 });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 36 + (i % 3) * 8;
      const bh = 14 + (i % 5) * 6;
      const bw = 5 + (i % 4) * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgMat);
      b.position.set(Math.cos(ang) * dist, bh / 2 - 2, Math.sin(ang) * dist);
      scene.add(b);
    }
  }

  function resolveCollisions(x, z, r) {
    let nx = Math.max(-ARENA_W / 2 + r, Math.min(ARENA_W / 2 - r, x));
    let nz = Math.max(-ARENA_D / 2 + r, Math.min(ARENA_D / 2 - r, z));
    for (let i = 0; i < OBSTACLES.length; i++) {
      const o = OBSTACLES[i];
      const hw = o.w / 2 + r;
      const hd = o.d / 2 + r;
      const dx = nx - o.x;
      const dz = nz - o.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const px = hw - Math.abs(dx);
        const pz = hd - Math.abs(dz);
        if (px < pz) nx += dx < 0 ? -px : px;
        else nz += dz < 0 ? -pz : pz;
      }
    }
    return { x: nx, z: nz };
  }

  function getSpawnPos(team, slotIdx) {
    const zBase = team === 'ALPHA' ? 12.6 : -12.6;
    const xBase = slotIdx === 0 ? -3.6 : 3.6;
    return { x: xBase, z: zBase, yaw: team === 'ALPHA' ? 0 : Math.PI };
  }

  function spawnAllUnits() {
    Object.keys(units).forEach(function (id) {
      if (units[id].model && units[id].model.root) scene.remove(units[id].model.root);
    });
    units = {};

    const st = window.LW.state;
    const peers = (window.LW.net && window.LW.net.peersInfo) ? Object.keys(window.LW.net.peersInfo) : [];
    const alphaList = [];
    const bravoList = [];

    const meProfile = { id: myId, name: st.name || 'YOU', team: myTeam, weapon: activeWeaponId, isMe: true, isBot: false };
    if (myTeam === 'ALPHA') alphaList.push(meProfile);
    else bravoList.push(meProfile);

    peers.forEach(function (pid) {
      const info = window.LW.net.peersInfo[pid] || {};
      const tm = info.team === 'BRAVO' ? 'BRAVO' : 'ALPHA';
      const entry = { id: pid, name: info.name || 'PLAYER', team: tm, weapon: info.weapon || 'rattler', isMe: false, isBot: false };
      if (tm === 'ALPHA' && alphaList.length < 2) alphaList.push(entry);
      else if (bravoList.length < 2) bravoList.push(entry);
    });

    let botIdx = 1;
    while (alphaList.length < 2) {
      alphaList.push({ id: 'bot_a' + (botIdx++), name: 'ALLY_BOT', team: 'ALPHA', weapon: 'rattler', isMe: false, isBot: true });
    }
    while (bravoList.length < 2) {
      const bn = botIdx === 1 ? 'VIPER_BOT' : 'SHADOW_BOT';
      bravoList.push({ id: 'bot_b' + (botIdx++), name: bn, team: 'BRAVO', weapon: botIdx % 2 === 0 ? 'kodiak' : 'gepard', isMe: false, isBot: true });
    }

    alphaList.concat(bravoList).forEach(function (cfg, globalIdx) {
      const slot = cfg.team === 'ALPHA' ? alphaList.indexOf(cfg) : bravoList.indexOf(cfg);
      const sp = getSpawnPos(cfg.team, slot);
      const model = createSoldierModel(cfg);
      model.root.position.set(sp.x, 0, sp.z);
      model.root.rotation.y = sp.yaw;
      scene.add(model.root);

      units[cfg.id] = {
        id: cfg.id,
        name: cfg.name,
        team: cfg.team,
        weapon: cfg.weapon,
        isMe: cfg.isMe,
        isBot: cfg.isBot,
        x: sp.x,
        z: sp.z,
        yaw: sp.yaw,
        hp: 200,
        maxHp: 200,
        alive: true,
        crouch: false,
        walkPhase: Math.random() * 6,
        moving: false,
        flashTimer: 0,
        botCD: 1.0 + Math.random() * 0.9,
        botStrafe: (globalIdx % 2 === 0 ? 1 : -1),
        botDirTimer: 1.4 + Math.random() * 1.5,
        model: model
      };
    });

    const me = units[myId];
    if (me) {
      yaw = me.yaw;
      pitch = 0.04;
      recoilPitch = 0;
    }
  }

  function resetRound() {
    roundEnding = false;
    roundTime = ROUND_SECONDS;
    isReloading = false;
    curAmmo = maxAmmo;
    isCrouching = false;

    const aList = Object.values(units).filter(function (u) { return u.team === 'ALPHA'; });
    const bList = Object.values(units).filter(function (u) { return u.team === 'BRAVO'; });

    Object.values(units).forEach(function (u) {
      const slot = u.team === 'ALPHA' ? aList.indexOf(u) : bList.indexOf(u);
      const sp = getSpawnPos(u.team, Math.max(0, slot));
      u.x = sp.x;
      u.z = sp.z;
      u.yaw = sp.yaw;
      u.hp = u.maxHp;
      u.alive = true;
      u.crouch = false;
      u.model.root.visible = true;
      u.model.bodyGrp.rotation.x = 0;
      u.model.bodyGrp.position.y = 0;
      u.model.root.position.set(u.x, 0, u.z);
      u.model.root.rotation.y = u.yaw;
      if (u.model.labelSprite) updateNameSpriteHP(u.model.labelSprite, 1);
    });

    const me = units[myId];
    if (me) {
      yaw = me.yaw;
      pitch = 0.04;
    }
    showBanner('ROUND ' + roundNum + ' • FIGHT!', '#00e676', 1400);
    updateHUD();
  }

  function spawnTracerBolt(startPos, endPos, colorHex) {
    if (window.LW && window.LW.state && window.LW.state.hideFlashes) return;
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    const len = dir.length();
    if (len < 0.2) return;
    const geo = new THREE.CylinderGeometry(0.032, 0.032, Math.min(len, 5.5), 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startPos).addScaledVector(dir.normalize(), Math.min(2.75, len * 0.5));
    mesh.lookAt(endPos);
    scene.add(mesh);
    tracerBolts.push({ mesh: mesh, life: 0.14, maxLife: 0.14 });
  }

  function spawnImpactSpark(pos, colorHex) {
    const THREE = window.THREE;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 6, 6),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
    );
    m.position.copy(pos);
    scene.add(m);
    impactSparks.push({ mesh: m, life: 0.18, maxLife: 0.18 });
  }

  function getGunMuzzleWorldPos(unit) {
    const THREE = window.THREE;
    const v = new THREE.Vector3();
    if (unit && unit.model && unit.model.muzzleFlash) {
      unit.model.muzzleFlash.getWorldPosition(v);
      return v;
    }
    return new THREE.Vector3(unit.x, 1.3, unit.z);
  }

  function getTracerColorHex(weaponId) {
    if (window.LW && window.LW.getGunTracer && window.LW.weapons) {
      const tr = window.LW.weapons.findTracer(window.LW.getGunTracer(weaponId));
      if (tr && tr.color) return parseInt(tr.color.replace('#', ''), 16);
    }
    return 0xfde047;
  }

  function checkLineOfSight(aPos, bPos) {
    const THREE = window.THREE;
    const dir = new THREE.Vector3().subVectors(bPos, aPos);
    const dist = dir.length();
    if (dist < 0.1) return true;
    const rc = new THREE.Raycaster(aPos, dir.normalize(), 0.2, dist - 0.35);
    const hits = rc.intersectObjects(coverMeshes, false);
    return hits.length === 0;
  }

  function applyDamage(targetId, dmg, attackerUnit) {
    const target = units[targetId];
    if (!target || !target.alive || roundEnding) return;
    target.hp = Math.max(0, target.hp - dmg);
    if (target.model.labelSprite) updateNameSpriteHP(target.model.labelSprite, target.hp / target.maxHp);

    if (target.isMe) {
      const fx = document.getElementById('lwa3-dmg-fx');
      if (fx && !(window.LW.state && window.LW.state.hideFlashes)) {
        fx.style.opacity = '0.7';
        setTimeout(function () { if (fx) fx.style.opacity = '0'; }, 130);
      }
    }

    if (target.hp <= 0) {
      target.alive = false;
      target.model.bodyGrp.rotation.x = Math.PI / 2;
      target.model.bodyGrp.position.y = 0.22;
      if (target.model.labelSprite) updateNameSpriteHP(target.model.labelSprite, 0);
      if (attackerUnit && attackerUnit.isMe) {
        matchKills++;
        matchCoins += 20;
        if (window.LW.sfx) window.LW.sfx.playHit(true);
        showBanner('ELIMINATED ' + target.name + '!', '#00e676', 900);
      }
      checkRoundEnd();
    }
    updateHUD();
  }

  function checkRoundEnd() {
    if (roundEnding) return;
    const alphaAlive = Object.values(units).some(function (u) { return u.team === 'ALPHA' && u.alive; });
    const bravoAlive = Object.values(units).some(function (u) { return u.team === 'BRAVO' && u.alive; });
    if (alphaAlive && bravoAlive) return;

    roundEnding = true;
    stopHoldingFire();
    const winner = alphaAlive ? 'ALPHA' : 'BRAVO';
    if (winner === 'ALPHA') alphaWins++;
    else bravoWins++;

    const iWonRound = winner === myTeam;
    if (iWonRound) matchCoins += 25;
    sfxUI(iWonRound ? 'claim' : 'locked');
    showBanner((iWonRound ? 'ROUND WON!' : 'ROUND LOST!') + ' (' + alphaWins + ' - ' + bravoWins + ')', iWonRound ? '#00e676' : '#f87171', 2100);
    updateHUD();

    setTimeout(function () {
      if (!active) return;
      if (alphaWins >= WIN_ROUNDS || bravoWins >= WIN_ROUNDS) {
        finishMatch(alphaWins >= WIN_ROUNDS ? myTeam === 'ALPHA' : myTeam === 'BRAVO');
      } else {
        roundNum++;
        resetRound();
      }
    }, 2200);
  }

  function firePlayerShot() {
    const me = units[myId];
    if (!active || paused || roundEnding || !me || !me.alive || isReloading) return;
    if (curAmmo <= 0) { startReload(); return; }

    curAmmo--;
    updateHUD();
    if (window.LW.sfx) window.LW.sfx.playShot(wStats.id, wStats.suppressed);
    if (curAmmo > 0 && curAmmo <= 3 && window.LW.sfx) window.LW.sfx.playLowAmmo();

    // Subtle upward recoil (negative pitch looks slightly up in this camera rig)
    recoilPitch = Math.max(-0.08, recoilPitch - wStats.climb * 0.022);
    me.flashTimer = 0.065;
    me.model.muzzleFlash.visible = true;

    const THREE = window.THREE;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(0, 0), camera);

    const enemyHitboxes = [];
    Object.values(units).forEach(function (u) {
      if (u.alive && u.team !== myTeam) enemyHitboxes.push(u.model.hitbox);
    });

    const wallHits = rc.intersectObjects(coverMeshes, false);
    const enemyHits = rc.intersectObjects(enemyHitboxes, false);

    let maxWallDist = 999;
    let endPoint = rc.ray.origin.clone().addScaledVector(rc.ray.direction, 60);
    if (wallHits.length > 0) {
      maxWallDist = wallHits[0].distance;
      endPoint = wallHits[0].point.clone();
    }

    let hitEnemy = null;
    if (enemyHits.length > 0 && enemyHits[0].distance < maxWallDist && enemyHits[0].distance > 1.2) {
      hitEnemy = enemyHits[0];
      endPoint = hitEnemy.point.clone();
    }

    const muzzlePos = getGunMuzzleWorldPos(me);
    const trHex = getTracerColorHex(activeWeaponId);
    spawnTracerBolt(muzzlePos, endPoint, trHex);

    if (window.LW.net) {
      window.LW.net.broadcast({
        type: 'a3d_shot',
        sx: muzzlePos.x, sy: muzzlePos.y, sz: muzzlePos.z,
        ex: endPoint.x, ey: endPoint.y, ez: endPoint.z,
        color: trHex,
        weapon: activeWeaponId
      });
    }

    if (hitEnemy) {
      const uid = hitEnemy.object.userData.unitId;
      const isHead = hitEnemy.point.y >= 1.52;
      const dmg = Math.round(wStats.dmg * (isHead ? 1.45 : 1.0));
      spawnImpactSpark(hitEnemy.point, isHead ? 0xfacc15 : 0xef4444);
      const ch = document.getElementById('lwa3-ch');
      if (ch) {
        ch.classList.add('hit');
        setTimeout(function () { if (ch) ch.classList.remove('hit'); }, 110);
      }
      if (window.LW.sfx && units[uid] && units[uid].hp - dmg > 0) window.LW.sfx.playHit(false);
      applyDamage(uid, dmg, me);
      if (window.LW.net && units[uid] && !units[uid].isBot) {
        window.LW.net.broadcast({ type: 'a3d_hit', target: uid, dmg: dmg, shooter: myId });
      }
    } else if (wallHits.length > 0) {
      spawnImpactSpark(wallHits[0].point, 0x38bdf8);
    }

    if (curAmmo === 0) startReload();
  }

  function startHoldingFire() {
    if (isHoldingFire) return;
    isHoldingFire = true;
    const btn = document.getElementById('lwa3-fire');
    if (btn) btn.classList.add('holding');
    firePlayerShot();
    if (wStats && wStats.autoFire) {
      const delay = Math.max(80, Math.round(60000 / wStats.rpm));
      clearInterval(fireInterval);
      fireInterval = setInterval(function () {
        if (isHoldingFire && !paused && !isReloading) firePlayerShot();
      }, delay);
    }
  }

  function stopHoldingFire() {
    isHoldingFire = false;
    clearInterval(fireInterval);
    fireInterval = null;
    const btn = document.getElementById('lwa3-fire');
    if (btn) btn.classList.remove('holding');
  }

  function startReload() {
    if (isReloading || curAmmo === maxAmmo || !active) return;
    isReloading = true;
    stopHoldingFire();
    if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'start');
    updateHUD();
    setTimeout(function () {
      if (!active) return;
      curAmmo = maxAmmo;
      isReloading = false;
      if (window.LW.sfx) window.LW.sfx.playReload(activeWeaponId, 'done');
      updateHUD();
    }, (wStats ? wStats.reload : 1.7) * 1000);
  }

  function switchActiveGun() {
    const st = window.LW.state;
    const nextId = activeWeaponId === st.equippedPrimary ? st.equippedSecondary : st.equippedPrimary;
    if (!nextId) return;
    stopHoldingFire();
    isReloading = false;
    activeWeaponId = nextId;
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    curAmmo = wStats.mag;
    maxAmmo = wStats.mag;
    if (window.LW.sfx) window.LW.sfx.playSwitchGun();
    updateHUD();
  }

  function applySoftAimAssist(dt) {
    const me = units[myId];
    if (!isHoldingFire || paused || roundEnding || !me || !me.alive || !window.THREE) return;
    const THREE = window.THREE;
    const eyeMe = new THREE.Vector3(me.x, me.crouch ? 1.25 : 1.6, me.z);
    let bestDelta = 0.28; // ~16 deg magnet cone
    let chosenDelta = 0;

    Object.values(units).forEach(function (u) {
      if (!u.alive || u.team === myTeam) return;
      const dist = Math.hypot(u.x - me.x, u.z - me.z);
      if (dist > 30 || dist < 1.2) return;
      const targetYaw = Math.atan2(-(u.x - me.x), -(u.z - me.z));
      let dYaw = targetYaw - yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      if (Math.abs(dYaw) < bestDelta) {
        if (checkLineOfSight(eyeMe, new THREE.Vector3(u.x, 1.3, u.z))) {
          bestDelta = Math.abs(dYaw);
          chosenDelta = dYaw;
        }
      }
    });

    if (chosenDelta !== 0) {
      yaw += chosenDelta * Math.min(1, dt * 5.2);
    }
  }

  function updateBots(dt) {
    if (!isHost && Object.keys(window.LW.net.peersInfo || {}).length > 0) return;
    const THREE = window.THREE;
    const allUnits = Object.values(units);

    allUnits.forEach(function (bot) {
      if (!bot.isBot || !bot.alive || roundEnding) return;

      let nearest = null;
      let bestDist = 999;
      allUnits.forEach(function (u) {
        if (!u.alive || u.team === bot.team) return;
        const d = Math.hypot(u.x - bot.x, u.z - bot.z);
        if (d < bestDist) { bestDist = d; nearest = u; }
      });
      if (!nearest) return;

      const dx = nearest.x - bot.x;
      const dz = nearest.z - bot.z;
      const targetYaw = Math.atan2(-dx, -dz);
      bot.yaw = targetYaw;

      const eyeA = new THREE.Vector3(bot.x, 1.35, bot.z);
      const eyeB = new THREE.Vector3(nearest.x, 1.25, nearest.z);
      const canSee = checkLineOfSight(eyeA, eyeB);

      bot.botDirTimer -= dt;
      if (bot.botDirTimer <= 0) {
        bot.botDirTimer = 1.1 + Math.random() * 1.4;
        bot.botStrafe = Math.random() < 0.5 ? -1 : 1;
      }

      const fwdX = -Math.sin(targetYaw);
      const fwdZ = -Math.cos(targetYaw);
      const rgtX = Math.cos(targetYaw);
      const rgtZ = -Math.sin(targetYaw);

      let mvX = rgtX * bot.botStrafe * 0.72;
      let mvZ = rgtZ * bot.botStrafe * 0.72;
      if (bestDist > 11 || !canSee) {
        mvX += fwdX * 0.85;
        mvZ += fwdZ * 0.85;
      } else if (bestDist < 5.5) {
        mvX -= fwdX * 0.5;
        mvZ -= fwdZ * 0.5;
      }

      const len = Math.hypot(mvX, mvZ) || 1;
      const res = resolveCollisions(bot.x + (mvX / len) * BOT_SPEED * dt, bot.z + (mvZ / len) * BOT_SPEED * dt, PLAYER_RADIUS);
      bot.moving = Math.hypot(res.x - bot.x, res.z - bot.z) > 0.01;
      bot.x = res.x;
      bot.z = res.z;

      if (canSee) {
        bot.botCD -= dt;
        if (bot.botCD <= 0) {
          bot.botCD = 0.85 + Math.random() * 0.75;
          bot.flashTimer = 0.065;
          bot.model.muzzleFlash.visible = true;
          const mPos = getGunMuzzleWorldPos(bot);
          const tPos = new THREE.Vector3(nearest.x + (Math.random() - 0.5) * 0.8, 1.2 + (Math.random() - 0.5) * 0.4, nearest.z + (Math.random() - 0.5) * 0.8);
          spawnTracerBolt(mPos, tPos, bot.team === 'BRAVO' ? 0xfb7185 : 0x38bdf8);
          if (Math.random() < 0.56) {
            applyDamage(nearest.id, 14, bot);
          }
          if (window.LW.sfx && bestDist < 22) window.LW.sfx.playShot(bot.weapon || 'rattler', false);
        }
      }
    });
  }

  function updateUnitVisuals(dt) {
    Object.values(units).forEach(function (u) {
      if (!u.model) return;
      u.model.root.position.set(u.x, 0, u.z);
      u.model.root.rotation.y = u.yaw;

      if (u.flashTimer > 0) {
        u.flashTimer -= dt;
        if (u.flashTimer <= 0) u.model.muzzleFlash.visible = false;
      }

      if (u.alive) {
        const targetY = u.crouch ? -0.34 : 0;
        u.model.bodyGrp.position.y += (targetY - u.model.bodyGrp.position.y) * Math.min(1, dt * 14);
        if (u.moving) {
          u.walkPhase += dt * 11;
          const sw = Math.sin(u.walkPhase) * 0.58;
          u.model.lLeg.rotation.x = sw;
          u.model.rLeg.rotation.x = -sw;
        } else {
          u.model.lLeg.rotation.x *= 0.82;
          u.model.rLeg.rotation.x *= 0.82;
        }
      }
      if (u.model.root.userData.mixer) u.model.root.userData.mixer.update(dt);
    });
  }

  function updateTPPCamera(dt) {
    const me = units[myId];
    if (!me || !camera) return;
    const THREE = window.THREE;

    recoilPitch += (0 - recoilPitch) * Math.min(1, dt * 12);
    const effPitch = Math.max(-0.42, Math.min(0.44, pitch + recoilPitch));

    const targetFov = isADS ? 44 : 62;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
    camera.updateProjectionMatrix();

    const dist = isADS ? 2.05 : 4.25;
    const shoulder = isADS ? 0.62 : 0.82;
    const headY = me.crouch ? 1.32 : 1.88;

    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rgtX = Math.cos(yaw);
    const rgtZ = -Math.sin(yaw);

    const anchor = new THREE.Vector3(me.x + rgtX * shoulder, headY, me.z + rgtZ * shoulder);
    const backDir = new THREE.Vector3(
      -fwdX * Math.cos(effPitch) + rgtX * 0.08,
      Math.sin(effPitch) * 0.9 + 0.14,
      -fwdZ * Math.cos(effPitch) + rgtZ * 0.08
    ).normalize();

    const desiredDist = dist;
    const rc = new THREE.Raycaster(anchor, backDir, 0.2, desiredDist);
    const hits = rc.intersectObjects(coverMeshes, false);
    const finalDist = hits.length > 0 ? Math.max(0.95, hits[0].distance - 0.35) : desiredDist;

    camera.position.copy(anchor).addScaledVector(backDir, finalDist);
    const lookTarget = new THREE.Vector3(
      anchor.x + fwdX * 22,
      headY - Math.sin(effPitch) * 14,
      anchor.z + fwdZ * 22
    );
    camera.lookAt(lookTarget);
  }

  function updateFX(dt) {
    for (let i = tracerBolts.length - 1; i >= 0; i--) {
      const b = tracerBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        tracerBolts.splice(i, 1);
      } else {
        b.mesh.material.opacity = b.life / b.maxLife;
      }
    }
    for (let i = impactSparks.length - 1; i >= 0; i--) {
      const s = impactSparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        impactSparks.splice(i, 1);
      } else {
        const sc = 1 + (1 - s.life / s.maxLife) * 1.4;
        s.mesh.scale.set(sc, sc, sc);
        s.mesh.material.opacity = s.life / s.maxLife;
      }
    }
  }

  function gameLoop(ts) {
    if (!active) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;

    if (!paused) {
      const me = units[myId];
      if (me && me.alive && !roundEnding) {
        const mag = Math.hypot(joyX, joyY);
        if (mag > 0.08) {
          const spd = me.crouch ? CROUCH_SPEED : PLAYER_SPEED;
          const fwdX = -Math.sin(yaw);
          const fwdZ = -Math.cos(yaw);
          const rgtX = Math.cos(yaw);
          const rgtZ = -Math.sin(yaw);
          const mx = rgtX * joyX + fwdX * (-joyY);
          const mz = rgtZ * joyX + fwdZ * (-joyY);
          const res = resolveCollisions(me.x + mx * spd * dt, me.z + mz * spd * dt, PLAYER_RADIUS);
          me.x = res.x;
          me.z = res.z;
          me.moving = true;
        } else {
          me.moving = false;
        }
        applySoftAimAssist(dt);
        me.yaw = yaw;
        me.crouch = isCrouching;
      }

      if (ts - lastSyncTs > 95 && window.LW.net && me) {
        lastSyncTs = ts;
        window.LW.net.broadcast({
          type: 'a3d_pos',
          id: myId, x: me.x, z: me.z, yaw: me.yaw, crouch: me.crouch, moving: me.moving, hp: me.hp
        });
      }

      updateBots(dt);
      updateUnitVisuals(dt);
      updateTPPCamera(dt);
      updateFX(dt);
      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(gameLoop);
  }

  function showBanner(msg, color, ms) {
    const el = document.getElementById('lwa3-banner');
    if (!el) return;
    el.textContent = msg;
    el.style.color = color || '#ffffff';
    el.style.borderColor = color || '#38bdf8';
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(function () { if (el) el.style.display = 'none'; }, ms || 1200);
  }

  function updateHUD() {
    const me = units[myId];
    const hpNum = document.getElementById('lwa3-hp-num');
    const hpFill = document.getElementById('lwa3-hp-fill');
    if (me && hpNum && hpFill) {
      hpNum.textContent = String(Math.round(me.hp));
      const pct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100));
      hpFill.style.height = pct + '%';
      hpFill.style.background = pct < 30 ? '#ef4444' : '#ffffff';
    }
    const sa = document.getElementById('lwa3-score-a');
    const sb = document.getElementById('lwa3-score-b');
    const rnd = document.getElementById('lwa3-round');
    if (sa) sa.textContent = String(alphaWins);
    if (sb) sb.textContent = String(bravoWins);
    if (rnd) rnd.textContent = 'R' + roundNum;

    const ac = document.getElementById('lwa3-ammo-cur');
    const am = document.getElementById('lwa3-ammo-max');
    const wn = document.getElementById('lwa3-wname');
    if (ac) ac.textContent = isReloading ? '..' : String(curAmmo);
    if (am) am.textContent = String(maxAmmo);
    if (wn && wStats) wn.textContent = wStats.name;
  }

  function injectCSS() {
    if (document.getElementById('lw-arena3d-css')) return;
    const s = document.createElement('style');
    s.id = 'lw-arena3d-css';
    s.textContent = [
      '#lw-arena3d-root { position:absolute; inset:0; z-index:28; overflow:hidden; background:#041028; touch-action:none; }',
      '.lwa3-ch { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:26px; height:26px; border:1.5px solid rgba(255,255,255,0.85); border-radius:50%; z-index:15; pointer-events:none; transition:transform 0.08s, border-color 0.08s; }',
      '.lwa3-ch::after { content:""; position:absolute; top:50%; left:50%; width:4px; height:4px; border-radius:50%; background:#00e676; transform:translate(-50%,-50%); }',
      '.lwa3-ch.hit { border-color:#ef4444; transform:translate(-50%,-50%) scale(1.35); }',
      '#lwa3-joy-zone { position:absolute; left:18px; bottom:24px; width:126px; height:126px; border-radius:50%; background:rgba(8,22,48,0.42); border:2px solid rgba(56,189,248,0.45); z-index:19; touch-action:none; }',
      '#lwa3-joy-knob { position:absolute; top:50%; left:50%; width:52px; height:52px; margin:-26px 0 0 -26px; border-radius:50%; background:rgba(56,189,248,0.55); border:2px solid #fff; pointer-events:none; }'
    ].join('\n');
    document.head.appendChild(s);
  }

  function buildHUD() {
    const st = window.LW.state;
    const hl = getHudLayout();
    const hasSecondGun = st.equippedPrimary && st.equippedSecondary && st.equippedPrimary !== st.equippedSecondary;

    const hud = document.createElement('div');
    hud.id = 'lwa3-hud';
    hud.style.cssText = 'position:absolute;inset:0;z-index:10;pointer-events:none;';
    hud.innerHTML =
      '<div id="lwa3-dmg-fx" style="position:absolute;inset:0;background:radial-gradient(circle,transparent 35%,rgba(239,68,68,0.65) 100%);opacity:0;pointer-events:none;transition:opacity 0.1s;z-index:12;"></div>' +
      '<div id="lwa3-look-zone" style="position:absolute;inset:0;z-index:8;pointer-events:auto;touch-action:none;"></div>' +
      '<div class="lwa3-ch" id="lwa3-ch"></div>' +
      '<div id="lwa3-banner" class="font-hud" style="position:absolute;top:58px;left:50%;transform:translateX(-50%);background:rgba(4,12,28,0.9);border:1.5px solid #00e676;padding:6px 18px;font-size:14px;display:none;z-index:24;"></div>' +
      '<div style="position:absolute;top:12px;left:16px;display:flex;flex-direction:column;align-items:center;gap:6px;z-index:20;">' +
      '<button id="lwa3-pause" style="pointer-events:auto;width:36px;height:36px;border-radius:50%;background:rgba(10,20,40,0.68);border:2px solid #fff;color:#fff;font-weight:900;">||</button>' +
      '<div id="lwa3-hp-num" style="font-size:13px;font-weight:900;text-shadow:0 2px 6px #000;">200</div>' +
      '<div class="lw-v-hp-track" style="height:100px;"><div class="lw-v-hp-fill" id="lwa3-hp-fill"></div></div></div>' +
      '<div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:rgba(6,16,36,0.84);border:1px solid rgba(148,163,184,0.35);padding:4px 12px;z-index:20;">' +
      '<span class="font-hud" id="lwa3-score-a" style="color:#38bdf8;font-size:15px;">0</span>' +
      '<span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span>' +
      '<span class="font-hud" id="lwa3-round" style="font-size:11px;color:#facc15;">R1</span>' +
      '<span id="lwa3-timer" class="font-hud" style="font-size:11px;margin:0 4px;">01:30</span>' +
      '<span style="font-size:11px;color:#94a3b8;font-weight:900;">|</span>' +
      '<span class="font-hud" id="lwa3-score-b" style="color:#f43f5e;font-size:15px;">0</span>' +
      '<button id="lwa3-mic" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;margin-left:6px;">🔇</button>' +
      '<button id="lwa3-players" class="lw-btn-dark" style="pointer-events:auto;padding:3px 8px;font-size:11px;">👥</button>' +
      '</div>' +
      '<div style="position:absolute;top:12px;right:16px;text-align:right;z-index:20;text-shadow:0 2px 6px #000;">' +
      '<div id="lwa3-wname" class="font-hud" style="font-size:11px;color:#38bdf8;">VIPER</div>' +
      '<div class="font-hud" style="font-size:17px;"><span id="lwa3-ammo-cur">17</span><span style="font-size:11px;opacity:0.75;">/<span id="lwa3-ammo-max">17</span></span></div></div>' +
      '<div id="lwa3-joy-zone" style="pointer-events:auto;"><div id="lwa3-joy-knob"></div></div>' +
      '<button id="lwa3-crouch" class="lw-btn-dark" style="pointer-events:auto;position:absolute;bottom:22px;right:118px;padding:7px 11px;font-size:10px;z-index:20;">CROUCH</button>' +
      (hasSecondGun ? '<button id="lwa3-switch" class="lw-btn-blue" style="pointer-events:auto;position:absolute;bottom:62px;right:118px;padding:7px 10px;font-size:10px;z-index:20;">SWITCH</button>' : '') +
      '<div style="position:absolute;left:' + hl.aim.x + '%;top:' + hl.aim.y + '%;transform:translate(-50%,-50%) scale(' + hl.aim.scale + ');z-index:20;">' +
      '<button id="lwa3-aim" class="lw-circle-btn" style="pointer-events:auto;">' + esc(t('aim')) + '</button></div>' +
      '<div style="position:absolute;left:' + hl.reload.x + '%;top:' + hl.reload.y + '%;transform:translate(-50%,-50%) scale(' + hl.reload.scale + ');z-index:20;">' +
      '<button id="lwa3-reload" class="lw-btn-dark" style="pointer-events:auto;padding:8px 13px;font-size:11px;white-space:nowrap;">' + esc(t('reload')) + '</button></div>' +
      '<div style="position:absolute;left:' + hl.fire.x + '%;top:' + hl.fire.y + '%;transform:translate(-50%,-50%) scale(' + hl.fire.scale + ');z-index:20;">' +
      '<button id="lwa3-fire" class="lw-circle-btn" style="pointer-events:auto;">' + esc(t('fire')) + '</button></div>' +
      '<div id="lwa3-mute-drawer" style="pointer-events:auto;position:absolute;top:52px;left:50%;transform:translateX(-50%);background:rgba(6,16,36,0.94);border:1px solid #38bdf8;padding:10px 14px;min-width:220px;display:none;z-index:30;"></div>';

    rootEl.appendChild(hud);
    bindControls();
  }

  function bindControls() {
    const joyZone = document.getElementById('lwa3-joy-zone');
    const joyKnob = document.getElementById('lwa3-joy-knob');
    const lookZone = document.getElementById('lwa3-look-zone');

    const hl = getHudLayout();
    if (hl.aim.x < 24 && hl.aim.y > 68) {
      joyZone.style.bottom = '112px';
    }

    joyZone.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      joyPointerId = e.pointerId;
      const r = joyZone.getBoundingClientRect();
      joyCenterX = r.left + r.width / 2;
      joyCenterY = r.top + r.height / 2;
      try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
    });
    joyZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== joyPointerId) return;
      const maxR = 42;
      const dx = e.clientX - joyCenterX;
      const dy = e.clientY - joyCenterY;
      const d = Math.hypot(dx, dy);
      const cl = Math.min(maxR, d);
      const ang = Math.atan2(dy, dx);
      const ox = Math.cos(ang) * cl;
      const oy = Math.sin(ang) * cl;
      joyKnob.style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px)';
      joyX = ox / maxR;
      joyY = oy / maxR;
    });
    function endJoy(e) {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      joyX = 0; joyY = 0;
      joyKnob.style.transform = 'translate(0px,0px)';
    }
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);

    lookZone.addEventListener('pointerdown', function (e) {
      if (lookPointerId !== null) return;
      lookPointerId = e.pointerId;
      lookSX = e.clientX;
      lookSY = e.clientY;
    });
    lookZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== lookPointerId || paused) return;
      const dx = e.clientX - lookSX;
      const dy = e.clientY - lookSY;
      yaw -= dx * (isADS ? 0.004 : 0.0065);
      // Natural vertical look: drag UP (dy<0) -> pitch decreases -> look UP!
      pitch = Math.max(-0.42, Math.min(0.42, pitch + dy * (isADS ? 0.003 : 0.0048)));
      lookSX = e.clientX;
      lookSY = e.clientY;
    });
    function endLook(e) {
      if (e.pointerId !== lookPointerId) return;
      lookPointerId = null;
    }
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);

    const fireBtn = document.getElementById('lwa3-fire');
    fireBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      firePtrId = e.pointerId;
      fireSX = e.clientX;
      fireSY = e.clientY;
      fireStartX = e.clientX;
      fireStartY = e.clientY;
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
      if (window.LW && window.LW.sfx && typeof window.LW.sfx.unlock === 'function') window.LW.sfx.unlock();
      startHoldingFire();
    });
    fireBtn.addEventListener('pointermove', function (e) {
      if (e.pointerId !== firePtrId || !isHoldingFire || paused) return;
      const dx = e.clientX - fireSX;
      const dy = e.clientY - fireSY;
      fireSX = e.clientX;
      fireSY = e.clientY;
      yaw -= dx * (isADS ? 0.0038 : 0.0065);
      pitch = Math.max(-0.42, Math.min(0.42, pitch + dy * (isADS ? 0.0032 : 0.0052)));

      // Subtle thumb-follow shift on Fire button (±16px)
      const ox = Math.max(-16, Math.min(16, e.clientX - fireStartX));
      const oy = Math.max(-16, Math.min(16, e.clientY - fireStartY));
      fireBtn.style.transform = 'translate3d(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px,0) scale(0.92)';
    });
    function endFirePtr(e) {
      if (e && firePtrId !== null && e.pointerId !== firePtrId) return;
      firePtrId = null;
      fireBtn.style.transform = '';
      stopHoldingFire();
    }
    fireBtn.addEventListener('pointerup', endFirePtr);
    fireBtn.addEventListener('pointercancel', endFirePtr);

    document.getElementById('lwa3-aim').onclick = function () {
      isADS = !isADS;
      sfxUI('tip');
      this.style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.88)';
    };
    document.getElementById('lwa3-reload').onclick = startReload;
    document.getElementById('lwa3-crouch').onclick = function () {
      isCrouching = !isCrouching;
      sfxUI('tip');
      this.style.borderColor = isCrouching ? '#00e676' : 'rgba(148,163,184,0.34)';
    };
    const swBtn = document.getElementById('lwa3-switch');
    if (swBtn) swBtn.onclick = switchActiveGun;

    document.getElementById('lwa3-mic').onclick = async function () {
      if (!window.LW.net) return;
      const on = await window.LW.net.toggleMic();
      this.textContent = on ? '🎙️' : '🔇';
      this.style.borderColor = on ? '#00e676' : 'rgba(148,163,184,0.34)';
    };
    document.getElementById('lwa3-players').onclick = function () {
      sfxUI('tip');
      muteDrawerOpen = !muteDrawerOpen;
      renderMuteDrawer();
    };
    document.getElementById('lwa3-pause').onclick = openPause;
  }

  function renderMuteDrawer() {
    const box = document.getElementById('lwa3-mute-drawer');
    if (!box) return;
    if (!muteDrawerOpen || !window.LW.net) { box.style.display = 'none'; return; }
    const net = window.LW.net;
    const pids = Object.keys(net.peersInfo);
    if (pids.length === 0) {
      box.innerHTML = '<div style="font-size:12px;color:#94a3b8;font-weight:800;text-align:center;">Playing with AI Squad Bots.</div>';
    } else {
      box.innerHTML = '<div style="font-size:11px;color:#38bdf8;font-weight:900;margin-bottom:6px;">VOICE CHAT</div>' +
        pids.map(function (pid) {
          const info = net.peersInfo[pid];
          const muted = !!net.mutedPeers[pid];
          return '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;">' +
            '<span style="font-size:12px;font-weight:800;">' + esc(info.name) + '</span>' +
            '<button class="lw-btn-dark" data-a3m="' + esc(pid) + '" style="padding:3px 9px;font-size:11px;">' + (muted ? '🔇' : '🔊') + '</button></div>';
        }).join('');
      box.querySelectorAll('[data-a3m]').forEach(function (b) {
        b.onclick = function () { net.togglePeerMute(this.getAttribute('data-a3m')); renderMuteDrawer(); };
      });
    }
    box.style.display = 'block';
  }

  function openPause() {
    paused = true;
    stopHoldingFire();
    sfxUI('back');
    const old = document.getElementById('lwa3-pause-modal');
    if (old) old.remove();
    const st = window.LW.state;
    const m = document.createElement('div');
    m.id = 'lwa3-pause-modal';
    m.className = 'lw-modal-overlay';
    m.style.zIndex = '65';
    m.innerHTML =
      '<div class="lw-modal-box" style="max-width:420px;text-align:center;">' +
      '<div class="font-hud" style="font-size:26px;margin-bottom:10px;">CLASH 3D • PAUSED</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;margin-bottom:14px;border-top:1px solid rgba(255,255,255,0.14);border-bottom:1px solid rgba(255,255,255,0.14);">' +
      '<span style="font-size:14px;font-weight:900;">' + esc(t('sound')) + '</span>' +
      '<div class="lw-toggle ' + (st.sound ? 'on' : '') + '" id="lwa3-snd"><div class="lw-toggle-knob"></div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;">' +
      '<button class="lw-btn-green" id="lwa3-res" style="width:100%;">▶ ' + esc(t('resume')) + '</button>' +
      '<button class="lw-btn-dark" id="lwa3-ext" style="width:100%;color:#f87171;">EXIT TO LOBBY</button></div></div>';
    document.body.appendChild(m);
    document.getElementById('lwa3-snd').onclick = function () {
      st.sound = !st.sound;
      this.classList.toggle('on', st.sound);
      window.LW.save();
      sfxUI(st.sound ? 'toggle_on' : 'toggle_off');
    };
    document.getElementById('lwa3-res').onclick = function () { sfxUI('continue'); m.remove(); paused = false; };
    document.getElementById('lwa3-ext').onclick = function () {
      sfxUI('back');
      m.remove();
      stop();
      if (window.LW.lobby) window.LW.lobby.open('HOME');
    };
  }

  function bindNet() {
    if (netBound || !window.LW.net) return;
    netBound = true;
    window.LW.net.onDataListeners.push(function (pid, data) {
      if (!active || !data) return;
      if (data.type === 'a3d_pos' && units[pid]) {
        units[pid].x = data.x;
        units[pid].z = data.z;
        units[pid].yaw = data.yaw;
        units[pid].crouch = !!data.crouch;
        units[pid].moving = !!data.moving;
      } else if (data.type === 'a3d_shot' && window.THREE) {
        const THREE = window.THREE;
        spawnTracerBolt(new THREE.Vector3(data.sx, data.sy, data.sz), new THREE.Vector3(data.ex, data.ey, data.ez), data.color || 0xfb7185);
        if (window.LW.sfx) window.LW.sfx.playShot(data.weapon || 'rattler', false);
      } else if (data.type === 'a3d_hit' && data.target === myId) {
        applyDamage(myId, data.dmg || 16, units[pid] || null);
      }
    });
  }

  function finishMatch(won) {
    const fKills = matchKills;
    const fCoins = matchCoins + (won ? 50 : 15);
    stop();

    window.LW.addCoins(fCoins);
    const res = window.LW.recordMatchResult({ won: won, kills: fKills });
    sfxUI(won ? 'wheel_win' : 'back');

    const wrap = document.createElement('div');
    wrap.className = 'lw-modal-overlay';
    wrap.style.zIndex = '98500';
    wrap.innerHTML =
      '<div class="lw-modal-box" style="max-width:450px;text-align:center;">' +
      '<div class="font-hud" style="font-size:30px;font-weight:900;color:' + (won ? '#00e676' : '#f87171') + ';margin-bottom:8px;">' + (won ? 'VICTORY!' : 'DEFEAT') + '</div>' +
      '<div style="font-size:13px;color:#cbd5e1;font-weight:800;margin-bottom:12px;">CLASH 3D • ' + alphaWins + ' - ' + bravoWins + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">KILLS</div><div class="font-hud" style="font-size:20px;">' + fKills + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">GOLDEN C</div><div class="font-hud" style="font-size:20px;color:#facc15;">+' + fCoins + '</div></div>' +
      '<div style="background:rgba(4,13,31,0.75);padding:10px;"><div style="font-size:10px;color:#94a3b8;font-weight:900;">PASS XP</div><div class="font-hud" style="font-size:20px;color:#38bdf8;">+' + res.xpAdded + '</div></div></div>' +
      '<div style="display:flex;gap:10px;">' +
      '<button class="lw-btn-dark" id="lwa3-home" style="flex:1;">' + esc(t('home')) + '</button>' +
      '<button class="lw-btn-green" id="lwa3-again" style="flex:1;">' + esc(t('play_again')) + '</button></div></div>';
    document.body.appendChild(wrap);

    document.getElementById('lwa3-home').onclick = function () { sfxUI('back'); wrap.remove(); if (window.LW.lobby) window.LW.lobby.open('HOME'); };
    document.getElementById('lwa3-again').onclick = function () { sfxUI('play'); wrap.remove(); start({ isHost: isHost }); };
  }

  function onResize() {
    if (!active || !renderer || !camera || !rootEl) return;
    const w = rootEl.clientWidth || window.innerWidth;
    const h = rootEl.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function stop() {
    active = false;
    paused = false;
    roundEnding = false;
    isHoldingFire = false;
    firePtrId = null;
    joyPointerId = null;
    lookPointerId = null;
    muteDrawerOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    clearInterval(fireInterval);
    clearInterval(clockInt);
    window.removeEventListener('resize', onResize);
    if (renderer) {
      try { renderer.dispose(); } catch (e) {}
      renderer = null;
    }
    scene = null;
    camera = null;
    coverMeshes = [];
    tracerBolts = [];
    impactSparks = [];
    units = {};
    const pm = document.getElementById('lwa3-pause-modal');
    if (pm) pm.remove();
    if (rootEl) { rootEl.remove(); rootEl = null; }
  }

  async function start(opts) {
    const o = opts || {};
    stop();
    injectCSS();

    const lobby = document.getElementById('lw-lobby-v2');
    if (lobby) lobby.classList.remove('active');

    const shell = document.getElementById('app-shell') || document.body;
    rootEl = document.createElement('div');
    rootEl.id = 'lw-arena3d-root';
    rootEl.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;color:#38bdf8;font-family:Orbitron,sans-serif;font-weight:900;"><div>LOADING 3D ARENA...</div><div style="font-size:12px;color:#94a3b8;">CLASH SQUAD TPP</div></div>';
    shell.appendChild(rootEl);

    let ok = false;
    try { ok = await ensureThreeLoaded(); } catch (e) { ok = false; }
    if (!ok) {
      rootEl.remove(); rootEl = null;
      if (window.LW.ui) window.LW.ui.showAlert('3D Engine load failed! Check internet connection.', 'CLASH 3D');
      if (window.LW.lobby) window.LW.lobby.open('HOME');
      return;
    }

    active = true;
    isHost = o.isHost !== false;
    myTeam = (window.LW.lobby && window.LW.lobby.getRoomInfo().team) || 'ALPHA';
    myId = (window.LW.net && window.LW.net.peer && window.LW.net.peer.id) || 'me';
    activeWeaponId = window.LW.state.equippedWeapon || 'viper';
    wStats = window.LW.weapons.getWeaponStats(activeWeaponId);
    maxAmmo = wStats.mag;
    curAmmo = wStats.mag;
    isReloading = false;
    isADS = false;
    isCrouching = false;

    alphaWins = 0;
    bravoWins = 0;
    roundNum = 1;
    roundTime = ROUND_SECONDS;
    matchKills = 0;
    matchCoins = 0;
    roundEnding = false;

    rootEl.innerHTML = '';
    buildArenaScene();
    spawnAllUnits();
    buildHUD();
    bindNet();
    updateHUD();
    showBanner('CLASH 3D • ROUND 1', '#00e676', 1400);

    window.addEventListener('resize', onResize);
    if (window.LW.ui && typeof window.LW.ui.forceLandscapeLock === 'function') window.LW.ui.forceLandscapeLock();

    clockInt = setInterval(function () {
      if (!active || paused || roundEnding) return;
      roundTime--;
      const tm = document.getElementById('lwa3-timer');
      if (tm) {
        const m = String(Math.floor(roundTime / 60)).padStart(2, '0');
        const s = String(roundTime % 60).padStart(2, '0');
        tm.textContent = m + ':' + s;
      }
      if (roundTime <= 0) {
        const aHp = Object.values(units).filter(function (u) { return u.team === 'ALPHA' && u.alive; }).reduce(function (acc, u) { return acc + u.hp; }, 0);
        const bHp = Object.values(units).filter(function (u) { return u.team === 'BRAVO' && u.alive; }).reduce(function (acc, u) { return acc + u.hp; }, 0);
        roundEnding = true;
        if (aHp >= bHp) alphaWins++; else bravoWins++;
        showBanner('TIME UP! (' + alphaWins + ' - ' + bravoWins + ')', '#facc15', 1800);
        setTimeout(function () {
          if (!active) return;
          if (alphaWins >= WIN_ROUNDS || bravoWins >= WIN_ROUNDS) finishMatch(alphaWins >= WIN_ROUNDS ? myTeam === 'ALPHA' : myTeam === 'BRAVO');
          else { roundNum++; resetRound(); }
        }, 1900);
      }
    }, 1000);

    lastTs = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  window.LW = window.LW || {};
  window.LW.arena3d = {
    start: start,
    stop: stop
  };
})();