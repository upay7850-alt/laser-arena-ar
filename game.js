let matchMode = 'SOLO', matchWeapon = null, curAmmo = 17, maxAmmo = 17;
let playerHP = 500, maxHP = 500, isADS = false, isPaused = false, isReloading = false;
let matchTimer = 180, timerInt = null, aiInt = null, aiModel = null;
let lockedPerson = null, peerObj = null, peerConns = [];

function getModifiedWeaponStats(wId) {
  const base = WEAPONS_DATA.find(function(x) { return x.id === wId; }) || WEAPONS_DATA[0];
  const att = (playerState.attachments && playerState.attachments[wId]) || {};
  let dmg = base.dmg, zoom = base.zoom, mag = base.mag;
  Object.keys(att).forEach(function(cat) {
    const part = (GUNSMITH_PARTS[cat] || []).find(function(p) { return p.id === att[cat]; });
    if (part) {
      if (part.dmgAdd) dmg += part.dmgAdd;
      if (part.zoomAdd) zoom += part.zoomAdd;
      if (part.magAdd) mag += part.magAdd;
    }
  });
  return { id: base.id, name: base.name, dmg: dmg, zoom: zoom, mag: mag, reload: base.reload };
}

async function startMatchMode(mode, overrideWeaponId) {
  matchMode = mode || 'SOLO';
  matchWeapon = getModifiedWeaponStats(overrideWeaponId || playerState.equippedWeapon);
  curAmmo = matchWeapon.mag; maxAmmo = matchWeapon.mag;
  playerHP = 500; isADS = false; isPaused = false; isReloading = false; matchTimer = 180;

  document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
  document.getElementById('battle-hud').classList.add('active');
  document.getElementById('hud-mode-badge').innerText = matchMode + ' • WAVE 1';
  document.getElementById('pause-mode-lbl').innerText = matchMode;
  document.getElementById('fp-gun').innerHTML = getWeaponSVG(matchWeapon.id, playerState.attachments[matchWeapon.id]);
  updateBattleHUD();

  initARCamera();
  initMatchMultiplayer();
  startMatchClock();
  initTargetAI();
}

async function initARCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    document.getElementById('camera').srcObject = stream;
    document.getElementById('hud-ai-tag').innerText = 'AR CAMERA ON';
  } catch (e) {
    document.getElementById('hud-ai-tag').innerText = 'PRACTICE MODE';
  }
}

function updateBattleHUD() {
  document.getElementById('hud-hp-num').innerText = playerHP;
  document.getElementById('v-hp-fill').style.height = Math.max(0, (playerHP / maxHP) * 100) + '%';
  document.getElementById('hud-ammo-cur').innerText = curAmmo;
  document.getElementById('hud-ammo-max').innerText = maxAmmo;
  const ticks = [];
  for (let i = 0; i < maxAmmo; i++) {
    ticks.push('<div class="ammo-tick ' + (i < curAmmo ? '' : 'empty') + '"></div>');
  }
  document.getElementById('ammo-ticks-box').innerHTML = ticks.join('');
}

function toggleADS() {
  isADS = !isADS;
  document.getElementById('camera').style.transform = isADS ? 'scale(' + matchWeapon.zoom + ')' : 'scale(1)';
  document.getElementById('btn-aim').style.borderColor = isADS ? '#00e676' : 'rgba(255,255,255,0.85)';
}

function playGunSFX(f1, f2, dur) {
  if (!playerState.sound) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f1, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime + dur);
    g.gain.setValueAtTime(0.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + dur);
  } catch (e) {}
}

function fireWeapon() {
  if (isPaused || isReloading) return;
  if (curAmmo <= 0) { reloadWeapon(); return; }
  curAmmo--;
  updateBattleHUD();
  playGunSFX(950, 110, 0.12);
  const gunEl = document.getElementById('fp-gun');
  gunEl.classList.add('recoil');
  setTimeout(function() { gunEl.classList.remove('recoil'); }, 80);
  if (playerState.haptics && navigator.vibrate) navigator.vibrate(40);

  if (lockedPerson || matchMode === 'SOLO') {
    showTagBanner('TARGET HIT! (-' + matchWeapon.dmg + ')');
    playerState.kills++; playerState.coins += 5; saveState();
  }
  if (matchMode !== 'SOLO') {
    sendPeerMsg({ type: 'hit', dmg: matchWeapon.dmg, shooter: playerState.name, team: selectedSquadTeam, mode: matchMode });
  }
  if (curAmmo === 0) reloadWeapon();
}

function reloadWeapon() {
  if (isReloading || curAmmo === maxAmmo) return;
  isReloading = true;
  document.getElementById('hud-ai-tag').innerText = 'RELOADING...';
  setTimeout(function() {
    curAmmo = maxAmmo; isReloading = false;
    document.getElementById('hud-ai-tag').innerText = 'READY';
    updateBattleHUD();
  }, matchWeapon.reload * 1000);
}

window.addEventListener('devicemotion', function(e) {
  if (!playerState.flickReload || isPaused) return;
  const acc = e.accelerationIncludingGravity;
  if (acc && (Math.abs(acc.x) > 22 || Math.abs(acc.y) > 22)) reloadWeapon();
});

function useFieldGadget() {
  const fx = document.getElementById('screen-fx');
  fx.style.background = playerState.hideFlashes ? '#000000' : '#ffffff';
  fx.style.opacity = '0.9';
  setTimeout(function() { fx.style.opacity = '0'; }, 800);
  sendPeerMsg({ type: 'flash', team: selectedSquadTeam, mode: matchMode });
}

function showTagBanner(txt) {
  const el = document.getElementById('kill-popup');
  el.innerText = txt; el.style.display = 'block';
  setTimeout(function() { el.style.display = 'none'; }, 1200);
}

async function initTargetAI() {
  if (typeof cocoSsd === 'undefined') return;
  try {
    aiModel = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
    aiInt = setInterval(async function() {
      const vid = document.getElementById('camera');
      if (isPaused || !aiModel || vid.readyState !== 4) return;
      const preds = await aiModel.detect(vid);
      const p = preds.find(function(x) { return x.class === 'person' && x.score > 0.5; });
      const ch = document.getElementById('crosshair');
      if (p) { lockedPerson = p; ch.classList.add('locked'); }
      else { lockedPerson = null; ch.classList.remove('locked'); }
    }, 200);
  } catch (e) {}
}

function initMatchMultiplayer() {
  if (matchMode === 'SOLO' || typeof Peer === 'undefined') return;
  const myCode = currentRoomRole === 'HOST' ? targetJoinCode : ('P' + Math.floor(100 + Math.random() * 899));
  peerObj = new Peer(myCode);
  peerObj.on('open', function() {
    if (currentRoomRole === 'JOIN' && targetJoinCode) setupPeerConn(peerObj.connect(targetJoinCode));
  });
  peerObj.on('connection', function(c) { setupPeerConn(c); });
}

function setupPeerConn(conn) {
  conn.on('open', function() { peerConns.push(conn); });
  conn.on('data', function(d) {
    if (d.type === 'hit' && (d.mode === 'FFA' || d.team !== selectedSquadTeam)) {
      playerHP = Math.max(0, playerHP - d.dmg); updateBattleHUD();
      if (playerHP === 0) { showTagBanner('TAGGED BY ' + d.shooter); setTimeout(function() { playerHP = 500; updateBattleHUD(); }, 3000); }
    }
  });
}

function sendPeerMsg(obj) { peerConns.forEach(function(c) { if (c.open) c.send(obj); }); }

function startMatchClock() {
  clearInterval(timerInt);
  timerInt = setInterval(function() {
    if (isPaused) return;
    matchTimer--;
    const m = String(Math.floor(matchTimer / 60)).padStart(2, '0');
    const s = String(matchTimer % 60).padStart(2, '0');
    document.getElementById('hud-timer').innerText = m + ':' + s;
    if (matchTimer <= 0) exitBattleToLobby(true);
  }, 1000);
}

function togglePause(val) { isPaused = val; document.getElementById('pause-modal').classList.toggle('active', val); }
function recenterGrip() { document.getElementById('fp-gun').style.transform = 'translateX(-50%)'; togglePause(false); }
function resetTracking() { lockedPerson = null; document.getElementById('crosshair').classList.remove('locked'); togglePause(false); }

function exitBattleToLobby(won) {
  clearInterval(timerInt); clearInterval(aiInt);
  if (won) { playerState.wins++; playerState.coins += 25; }
  saveState(); togglePause(false);
  document.getElementById('battle-hud').classList.remove('active');
  document.getElementById('scr-lobby').classList.add('active');
  switchLobbyTab('HOME');
}

if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/sw.js').catch(function() {}); }
