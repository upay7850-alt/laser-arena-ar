const WEAPONS = [
  { id: 0, name: "Viper SMG", type: "SHORT", dmg: 18, heat: 10, zoom: 1, color: "#00f0ff" },
  { id: 1, name: "Rattler SG", type: "SHORT", dmg: 45, heat: 32, zoom: 1, color: "#f97316" },
  { id: 2, name: "Kodiak AR", type: "MEDIUM", dmg: 28, heat: 16, zoom: 1.2, color: "#38bdf8" },
  { id: 3, name: "Volt Pulse", type: "MEDIUM", dmg: 34, heat: 20, zoom: 1.3, color: "#a855f7" },
  { id: 4, name: "Stingray SR", type: "LONG", dmg: 65, heat: 48, zoom: 2.2, color: "#facc15" },
  { id: 5, name: "Longbow RG", type: "LONG", dmg: 85, heat: 65, zoom: 2.8, color: "#ff3b30" }
];
let currentWeaponIdx = 2;

function renderWeaponGrid() {
  document.getElementById('gun-grid').innerHTML = WEAPONS.map((w, i) => `
    <div class="gun-card ${i === currentWeaponIdx ? 'active' : ''}" onclick="selectWeapon(${i})">
      <div class="g-type">${w.type} • ${w.zoom}X</div>
      <div class="g-name">${w.name}</div>
      <div class="g-dmg">DMG ${w.dmg}</div>
    </div>
  `).join('');
}
renderWeaponGrid();

function selectWeapon(idx) { currentWeaponIdx = idx; renderWeaponGrid(); applyWeaponStats(); }
function cycleWeapon() { currentWeaponIdx = (currentWeaponIdx + 1) % WEAPONS.length; applyWeaponStats(); }
function applyWeaponStats() {
  const w = WEAPONS[currentWeaponIdx];
  document.getElementById('switch-gun-btn').innerText = `🔄 ${w.name} (${w.zoom}x)`;
  document.getElementById('camera').style.transform = `scale(${w.zoom})`;
  document.getElementById('laser-beam').style.background = `linear-gradient(to top, ${w.color}, #fff)`;
  document.getElementById('laser-beam').style.boxShadow = `0 0 16px ${w.color}`;
}

let profile = JSON.parse(localStorage.getItem('lwar2_profile')) || {
  id: "WAR" + Math.floor(1000 + Math.random() * 9000), name: "", kills: 0, wins: 0
};

function getRankInfo(kills) {
  if (kills >= 100) return { title: "LIGHT MASTER", next: 200 };
  if (kills >= 60)  return { title: "PHANTOM", next: 100 };
  if (kills >= 30)  return { title: "VANGUARD", next: 60 };
  if (kills >= 10)  return { title: "STRIKER", next: 30 };
  return { title: "RECRUIT", next: 10 };
}

function updateLobbyUI() {
  const r = getRankInfo(profile.kills);
  document.getElementById('rank-badge').innerText = r.title;
  document.getElementById('xp-text').innerText = `${profile.kills * 50} XP`;
  document.getElementById('xp-fill').style.width = Math.min(100, (profile.kills / r.next) * 100) + "%";
  document.getElementById('stat-kills').innerText = profile.kills;
  document.getElementById('stat-wins').innerText = profile.wins;
  document.getElementById('stat-id').innerText = profile.id;
  if (profile.name) document.getElementById('player-name').value = profile.name;
}
updateLobbyUI();

let soundEnabled = true;
function toggleSound() {
  soundEnabled = !soundEnabled;
  document.getElementById('sound-toggle').innerText = soundEnabled ? "🔊" : "🔇";
}

let selectedTeam = "BLUE";
function selectTeam(team) {
  selectedTeam = team;
  document.getElementById('btn-blue').className = team === 'BLUE' ? 'team-btn selected-blue' : 'team-btn';
  document.getElementById('btn-red').className = team === 'RED' ? 'team-btn selected-red' : 'team-btn';
}

let peer = null, connections = [], isHost = false, isMultiplayer = false, model = null, myRoomCode = "";
let hp = 100, shield = 50, lastHitTime = 0, matchKills = 0;
let heat = 0, isOverheated = false, timeLeft = 180;
let lockedTarget = null, isHeadshot = false, manualTapPoint = null;

async function startArena(mode) {
  profile.name = document.getElementById('player-name').value.trim() || "Agent";
  localStorage.setItem('lwar2_profile', JSON.stringify(profile));
  const inputCode = document.getElementById('room-code').value.trim().toUpperCase();
  if (mode === 'JOIN' && !inputCode) { alert("दोस्त का रूम कोड डालें या 'CREATE / SOLO' दबाएं!"); return; }
  isHost = (mode === 'HOST');
  document.getElementById('lobby').style.display = 'none';
  document.getElementById('game-ui').style.display = 'block';
  applyWeaponStats();
  await startCamera();
  setupPeerNetwork(mode, inputCode);
  startTimer();
  loadFastAI();
}

function copyRoomCode() {
  if (myRoomCode) { navigator.clipboard.writeText(myRoomCode); addChat("📋", `कोड ${myRoomCode} कॉपी हो गया!`); }
}

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 640 } }, audio: false });
    document.getElementById('camera').srcObject = stream;
  } catch (e) { document.getElementById('ai-status').innerText = "CAM BLOCKED"; }
}

function setupPeerNetwork(mode, targetCode) {
  myRoomCode = "LW" + Math.floor(1000 + Math.random() * 9000);
  peer = new Peer(myRoomCode);
  peer.on('open', (id) => {
    document.getElementById('room-label').innerText = `${id} (1)`;
    addChat("📡", isHost ? `कोड: ${id} (दोस्तों को बताएं)` : `जुड़ रहे हैं: ${targetCode}...`);
    if (!isHost && targetCode) registerConnection(peer.connect(targetCode));
  });
  peer.on('connection', (conn) => registerConnection(conn));
  peer.on('call', (call) => {
    if (localStream) { call.answer(localStream); call.on('stream', s => attachRemoteAudio(call.peer, s)); }
  });
}

function attachRemoteAudio(peerId, stream) {
  let audio = document.getElementById('audio_' + peerId);
  if (!audio) {
    audio = document.createElement('audio'); audio.id = 'audio_' + peerId; audio.autoplay = true;
    document.getElementById('audio-container').appendChild(audio);
  }
  audio.srcObject = stream;
}

function registerConnection(conn) {
  conn.on('open', () => {
    isMultiplayer = true;
    if (!connections.find(c => c.peer === conn.peer)) connections.push(conn);
    document.getElementById('room-label').innerText = `${myRoomCode} (${connections.length + 1})`;
    conn.send({ type: 'chat', senderId: profile.id, name: profile.name, text: `(${selectedTeam}) जुड़ गया!` });
  });
  conn.on('close', () => {
    connections = connections.filter(c => c.peer !== conn.peer);
    document.getElementById('room-label').innerText = `${myRoomCode} (${connections.length + 1})`;
  });
  conn.on('data', (data) => {
    if (isHost) connections.forEach(c => { if (c.peer !== conn.peer && c.open) c.send(data); });
    if (data.senderId === profile.id) return;
    if (data.type === 'hit' && data.team !== selectedTeam && hp > 0) takeDamage(data.dmg, data.shooterName, data.shooterId);
    else if (data.type === 'eliminated' && data.killerId === profile.id) registerKill(data.victim);
    else if (data.type === 'flash' && data.team !== selectedTeam) triggerFlashFX("#ffffff", 1800);
    else if (data.type === 'grenade' && data.team !== selectedTeam && hp > 0) takeDamage(45, data.shooterName, data.shooterId);
    else if (data.type === 'chat') addChat(data.name, data.text);
  });
}

function broadcastData(payload) {
  payload.senderId = profile.id;
  connections.forEach(c => { if (c.open) c.send(payload); });
}
async function loadFastAI() {
  model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
  document.getElementById('ai-status').innerText = "AI ONLINE";
  setInterval(runAIDetection, 130);
  setInterval(() => { if (!isMultiplayer && lockedTarget && hp > 0) takeDamage(15, "AR Bot", "BOT"); }, 6000);
}

document.getElementById('camera').addEventListener('touchstart', (e) => {
  const touch = e.touches[0];
  manualTapPoint = { x: touch.clientX, y: touch.clientY, time: Date.now() };
});

async function runAIDetection() {
  const video = document.getElementById('camera');
  if (video.readyState !== 4 || !model || hp <= 0) return;
  const preds = await model.detect(video);
  const people = preds.filter(p => p.class === 'person' && p.score > 0.5);
  const scaleX = window.innerWidth / video.videoWidth, scaleY = window.innerHeight / video.videoHeight;
  const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
  let chosen = null;

  if (manualTapPoint && (Date.now() - manualTapPoint.time < 5000)) {
    for (let p of people) {
      const [vx, vy, vw, vh] = p.bbox;
      const x = vx * scaleX, y = vy * scaleY, w = vw * scaleX, h = vh * scaleY;
      if (manualTapPoint.x >= x && manualTapPoint.x <= x + w && manualTapPoint.y >= y && manualTapPoint.y <= y + h) { chosen = { x, y, w, h, manual: true }; break; }
    }
  }
  if (!chosen) {
    let maxArea = 0;
    for (let p of people) {
      const [vx, vy, vw, vh] = p.bbox;
      const x = vx * scaleX, y = vy * scaleY, w = vw * scaleX, h = vh * scaleY;
      if (cx >= x && cx <= x + w && cy >= y && cy <= y + h && w * h > maxArea) { maxArea = w * h; chosen = { x, y, w, h, manual: false }; }
    }
  }

  const scope = document.getElementById('scope'), mBox = document.getElementById('manual-box');
  if (chosen) {
    lockedTarget = chosen; isHeadshot = (cy <= chosen.y + chosen.h * 0.25);
    scope.classList.add('locked'); scope.classList.toggle('headshot', isHeadshot);
    document.getElementById('ai-status').innerText = isHeadshot ? "HEADSHOT LOCK!" : "TARGET LOCKED";
    if (chosen.manual) { mBox.style.display = 'block'; mBox.style.left = chosen.x + 'px'; mBox.style.top = chosen.y + 'px'; mBox.style.width = chosen.w + 'px'; mBox.style.height = chosen.h + 'px'; }
    else mBox.style.display = 'none';
  } else {
    lockedTarget = null; isHeadshot = false; scope.classList.remove('locked', 'headshot'); mBox.style.display = 'none';
    document.getElementById('ai-status').innerText = "SCANNING...";
  }
}

setInterval(() => {
  if (heat > 0 && !isOverheated) { heat = Math.max(0, heat - 6); document.getElementById('heat-bar').style.width = heat + "%"; }
  if (hp > 0 && shield < 50 && Date.now() - lastHitTime > 5000) { shield = Math.min(50, shield + 5); updateBars(); }
}, 400);

function updateBars() {
  document.getElementById('sh-val').innerText = shield; document.getElementById('shield-bar').style.width = (shield * 2) + "%";
  document.getElementById('hp-val').innerText = hp; document.getElementById('hp-bar').style.width = hp + "%";
}

function useCooldown() {
  heat = 0; isOverheated = false; document.getElementById('fire-btn').classList.remove('overheated');
  document.getElementById('heat-bar').style.width = "0%"; addChat("❄️", "Blaster Cooled!");
}

function useFlashbang() {
  const btn = document.getElementById('flash-btn'); btn.disabled = true; btn.style.opacity = "0.5";
  addChat("⚡", "Flashbang Thrown!"); broadcastData({ type: 'flash', team: selectedTeam });
  setTimeout(() => { btn.disabled = false; btn.style.opacity = "1"; }, 12000);
}

function usePlasmaGrenade() {
  const btn = document.getElementById('nade-btn'); btn.disabled = true; btn.style.opacity = "0.5";
  addChat("💣", "Plasma Grenade Thrown!");
  if (!isMultiplayer && lockedTarget) registerKill("AR Bot");
  broadcastData({ type: 'grenade', shooterId: profile.id, shooterName: profile.name, team: selectedTeam });
  setTimeout(() => { btn.disabled = false; btn.style.opacity = "1"; }, 15000);
}

function playSFX(freqStart, freqEnd, dur) {
  if (!soundEnabled) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = 'sawtooth'; osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + dur);
  gain.gain.setValueAtTime(0.22, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + dur);
  osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + dur);
}

document.getElementById('fire-btn').addEventListener('click', () => {
  if (hp <= 0 || isOverheated) return;
  const w = WEAPONS[currentWeaponIdx]; playSFX(1050, 120, 0.13);
  heat += w.heat;
  if (heat >= 100) {
    heat = 100; isOverheated = true; document.getElementById('fire-btn').classList.add('overheated');
    setTimeout(() => { isOverheated = false; heat = 0; document.getElementById('fire-btn').classList.remove('overheated'); document.getElementById('heat-bar').style.width = "0%"; }, 2800);
  }
  document.getElementById('heat-bar').style.width = heat + "%";

  const beam = document.getElementById('laser-beam'), gun = document.getElementById('gun-graphic');
  beam.style.transform = "rotate(-32deg) scaleY(1)"; gun.classList.add('recoil');
  setTimeout(() => { beam.style.transform = "rotate(-32deg) scaleY(0)"; gun.classList.remove('recoil'); }, 80);

  if (lockedTarget) {
    const dmg = isHeadshot ? w.dmg * 2 : w.dmg;
    const hitX = document.getElementById('hit-x'); hitX.style.opacity = '1'; setTimeout(() => hitX.style.opacity = '0', 140);
    playSFX(1600, 1800, 0.05);
    if (navigator.vibrate) navigator.vibrate(isHeadshot ? 120 : 50);
    if (!isMultiplayer) registerKill("AR Bot");
    else broadcastData({ type: 'hit', shooterId: profile.id, shooterName: profile.name, team: selectedTeam, dmg });
  }
});

function registerKill(victimName) {
  matchKills++; profile.kills++; localStorage.setItem('lwar2_profile', JSON.stringify(profile));
  const banner = document.getElementById('kill-banner');
  banner.innerText = `TARGET DOWN - ${victimName.toUpperCase()}`; banner.classList.add('show');
  setTimeout(() => banner.classList.remove('show'), 1800);
}

function triggerFlashFX(color, duration) {
  const fx = document.getElementById('screen-fx'); fx.style.background = color; fx.style.opacity = "1";
  setTimeout(() => fx.style.opacity = "0", duration);
}

function takeDamage(dmg, attacker, attackerId) {
  lastHitTime = Date.now();
  if (shield > 0) { const absorb = Math.min(shield, dmg); shield -= absorb; dmg -= absorb; }
  hp = Math.max(0, hp - dmg); updateBars();
  triggerFlashFX("rgba(255, 59, 48, 0.45)", 150);
  if (navigator.vibrate) navigator.vibrate(140);
  if (hp === 0) {
    addChat("💀", `${attacker} ने एलिमिनेट किया!`);
    broadcastData({ type: 'eliminated', killerId: attackerId, victim: profile.name });
    setTimeout(() => { hp = 100; shield = 50; updateBars(); addChat("⚡", "Respawned!"); }, 3000);
  }
}

function sendChat(text) { addChat(profile.name, text); broadcastData({ type: 'chat', name: profile.name, text }); }
function addChat(sender, text) {
  const feed = document.getElementById('chat-feed'), d = document.createElement('div');
  d.className = 'msg'; d.innerHTML = `<strong>${sender}:</strong> ${text}`; feed.appendChild(d); feed.scrollTop = feed.scrollHeight;
}

let localStream = null, voiceActive = false;
async function toggleVoice() {
  const btn = document.getElementById('mic-btn');
  if (!voiceActive) {
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true }); voiceActive = true;
      btn.innerText = "🎤 Voice: ON"; btn.classList.add('active');
      connections.forEach(c => { const call = peer.call(c.peer, localStream); call.on('stream', s => attachRemoteAudio(c.peer, s)); });
    } catch (e) { addChat("❌", "Mic Permission दें"); }
  } else {
    if (localStream) localStream.getTracks().forEach(t => t.stop());
    voiceActive = false; btn.innerText = "🎤 Voice: OFF"; btn.classList.remove('active');
  }
}

function startTimer() {
  const tInt = setInterval(() => {
    timeLeft--;
    const m = String(Math.floor(timeLeft / 60)).padStart(2, '0'), s = String(timeLeft % 60).padStart(2, '0');
    document.getElementById('timer-box').innerText = `${m}:${s}`;
    if (timeLeft <= 0) {
      clearInterval(tInt);
      if (matchKills > 0) { profile.wins++; localStorage.setItem('lwar2_profile', JSON.stringify(profile)); }
      document.getElementById('podium-stats').innerHTML = `OPERATIVE: ${profile.name}<br>RANK: ${getRankInfo(profile.kills).title}<br>MATCH KILLS: ${matchKills}`;
      document.getElementById('end-modal').style.display = 'flex';
    }
  }, 1000);
}
