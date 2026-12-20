let playerState = JSON.parse(localStorage.getItem('lwar2_state')) || {
  id: 'WAR' + Math.floor(1000 + Math.random() * 9000),
  name: 'Guest' + Math.floor(1000 + Math.random() * 9000),
  coins: 250, wins: 0, kills: 0, equippedWeapon: 'viper',
  unlockedWeapons: ['viper', 'volt', 'flashbang', 'grenade'],
  attachments: {}, equippedCard: 'standard', unlockedCards: ['standard'],
  equippedEffect: 'none', unlockedEffects: ['none'],
  sound: true, flickReload: true, haptics: true, hideFlashes: false, onboarded: false
};

function saveState() {
  localStorage.setItem('lwar2_state', JSON.stringify(playerState));
  updateTopHUD();
}

function updateTopHUD() {
  const coinsEl = document.getElementById('hud-coins');
  if (coinsEl) coinsEl.innerText = playerState.coins;
  const rInfo = getRankByWins(playerState.wins);
  const hexEl = document.getElementById('hud-rank-hex');
  if (hexEl) { hexEl.innerText = rInfo.current.name.charAt(0); hexEl.style.background = rInfo.current.color; }
}

function goScreen(id) {
  document.querySelectorAll('.screen').forEach(function(s) { s.classList.remove('active'); });
  const target = document.getElementById(id);
  if (target) target.classList.add('active');
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function() {});
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function() {});
  } catch (e) {}
}

function initOnboarding() {
  const lg = document.getElementById('lang-grid');
  if (lg) {
    lg.innerHTML = LANGUAGES.map(function(l) {
      return '<div class="lang-item ' + (l.code === currentLang ? 'selected' : '') + '" onclick="pickLang(\'' + l.code + '\')">' + l.label + '</div>';
    }).join('');
  }
  const sg = document.getElementById('safe-grid');
  if (sg) {
    const icons = ['📍', '⚠️', '✋', '📷', '👤', 'ℹ️', '🎯', '⚡'];
    sg.innerHTML = icons.map(function(ic, idx) {
      return '<div class="safe-card" onclick="document.getElementById(\'safe-tip-text\').innerText=t(\'safe_' + (idx + 1) + '_desc\')"><div style="font-size:20px;">' + ic + '</div><div style="font-size:11px;font-weight:800;">' + t('safe_' + (idx + 1)) + '</div></div>';
    }).join('');
  }
  applyTranslationsToUI();
  updateTopHUD();
  if (playerState.onboarded) enterMainLobby();
}
function pickLang(code) { setLanguage(code); initOnboarding(); }

let selectedAge = null;
function selectAge(a) {
  selectedAge = a;
  document.getElementById('age-u18').classList.toggle('selected', a === 'u18');
  document.getElementById('age-18p').classList.toggle('selected', a === '18p');
  checkBeforePlayReady();
}

function checkBeforePlayReady() {
  document.getElementById('btn-before-go').disabled = !(selectedAge && document.getElementById('chk-terms').checked);
}

async function requestCamPerm() {
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    st.getTracks().forEach(function(tr) { tr.stop(); });
    const el = document.getElementById('cam-perm-status'); el.innerText = 'ON'; el.style.color = '#00e676';
  } catch (e) { alert('Camera permission denied.'); }
}

function requestLocPerm() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(function() {
      const el = document.getElementById('loc-perm-status'); el.innerText = 'ON'; el.style.color = '#00e676';
    }, function() {});
  }
}

function enterMainLobby() {
  playerState.onboarded = true; saveState(); goScreen('scr-lobby'); switchLobbyTab('HOME');
}

let activeTab = 'HOME', armoryCat = 'PRIMARY', selectedWeaponId = playerState.equippedWeapon;
let smithCat = 'OPTIC', rankSub = 'LADDER', standMode = 'SOLO', selectedSquadTeam = 'ALPHA';

function switchLobbyTab(tab) {
  activeTab = tab;
  const mainTabs = ['HOME', 'ARMORY', 'STANDINGS', 'STORE'];
  document.getElementById('btn-back-sub').style.display = tab === 'HOME' ? 'none' : 'inline-block';
  document.getElementById('main-nav-tabs').style.display = mainTabs.includes(tab) ? 'flex' : 'none';
  document.querySelectorAll('.nav-tab').forEach(function(el) { el.classList.toggle('active', el.getAttribute('data-tab') === tab); });
  const body = document.getElementById('lobby-body');
  if (tab === 'HOME') renderHomeTab(body);
  else if (tab === 'ARMORY') renderArmoryTab(body);
  else if (tab === 'GUNSMITH') renderGunsmithTab(body);
  else if (tab === 'STANDINGS') renderStandingsTab(body);
  else if (tab === 'STORE') renderStoreTab(body);
  else if (tab === 'RANKS') renderRanksTab(body);
  else if (tab === 'SETTINGS') renderSettingsTab(body);
  else if (tab === 'MODES') renderModesTab(body);
  else if (tab === 'SQUAD') renderSquadRoomTab(body);
}
function attach3DRotation(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  let rx = 0, ry = 0, dragging = false, sx = 0, sy = 0;
  el.onpointerdown = function(e) { dragging = true; sx = e.clientX; sy = e.clientY; };
  window.onpointermove = function(e) {
    if (!dragging) return;
    ry += (e.clientX - sx) * 0.45; rx -= (e.clientY - sy) * 0.35;
    rx = Math.max(-35, Math.min(35, rx)); sx = e.clientX; sy = e.clientY;
    el.style.transform = 'rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
  };
  window.onpointerup = function() { dragging = false; };
}

function renderHomeTab(body) {
  const w = WEAPONS_DATA.find(function(x) { return x.id === playerState.equippedWeapon; }) || WEAPONS_DATA[0];
  body.innerHTML = '<div style="display:flex;justify-content:space-between;"><div><div class="font-hud" style="font-size:28px;">' + w.name + '</div><div style="font-size:11px;color:#38bdf8;font-weight:800;">SWIPE GUN TO ROTATE 3D</div></div><div style="background:rgba(16,33,62,0.85);border:1px solid #d946ef;padding:8px 14px;text-align:center;cursor:pointer;" onclick="switchLobbyTab(\'RANKS\')"><div style="font-size:18px;">🦊</div><div class="font-hud" style="font-size:10px;color:#facc15;">SHAKA PASS</div><div style="font-size:10px;font-weight:800;">TIER ' + (Math.floor(playerState.wins / 2) + 1) + '</div></div></div><div class="gun-stage"><div id="home-3d-gun" class="gun-3d-wrap">' + getWeaponSVG(w.id, playerState.attachments[w.id]) + '</div></div><div style="display:flex;justify-content:space-between;align-items:flex-end;"><div><div style="font-size:10px;color:#00e676;font-weight:800;">🎨 ' + w.rarity + '</div><div class="font-hud" style="font-size:18px;">' + w.skin + '</div></div><button class="btn-angled-green" style="font-size:16px;padding:14px 36px;" onclick="switchLobbyTab(\'MODES\')">PLAY</button></div>';
  attach3DRotation('home-3d-gun');
}

function renderArmoryTab(body) {
  const w = WEAPONS_DATA.find(function(x) { return x.id === selectedWeaponId; }) || WEAPONS_DATA[0];
  const isUnlocked = playerState.unlockedWeapons.includes(w.id);
  const isEquipped = playerState.equippedWeapon === w.id;
  const list = WEAPONS_DATA.filter(function(x) { return x.category === armoryCat; });
  const actionBtn = isUnlocked ? '<button class="btn-angled-blue" style="flex:1.2;padding:8px;" onclick="switchLobbyTab(\'GUNSMITH\')">GUNSMITH</button>' : '<button class="btn-angled-green" style="flex:1.2;padding:8px;" onclick="buyWeapon(\'' + w.id + '\')">🔒 L ' + w.price + '</button>';
  const equipBtn = (isUnlocked && !isEquipped) ? '<button class="btn-angled-green" style="margin-top:4px;padding:7px;" onclick="equipWeapon(\'' + w.id + '\')">EQUIP</button>' : '';
  const catsHTML = ['PRIMARY', 'SECONDARY', 'FIELD KIT'].map(function(c) { return '<button class="' + (armoryCat === c ? 'btn-angled-green' : 'btn-angled-dark') + '" style="padding:5px 14px;font-size:11px;" onclick="armoryCat=\'' + c + '\';renderArmoryTab(document.getElementById(\'lobby-body\'))">' + c + '</button>'; }).join('');
  const cardsHTML = list.map(function(item) { return '<div class="item-card ' + (item.id === w.id ? 'active' : '') + '" onclick="selectedWeaponId=\'' + item.id + '\';renderArmoryTab(document.getElementById(\'lobby-body\'))"><div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;"><span>' + (playerState.unlockedWeapons.includes(item.id) ? '✓' : '🔒') + '</span><span style="color:#38bdf8;">' + item.rarity + '</span></div><div style="height:36px;">' + getWeaponSVG(item.id, playerState.attachments[item.id]) + '</div><div style="font-size:11px;font-weight:900;">' + item.name + '</div></div>'; }).join('');
  body.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;flex:1;"><div><div class="font-hud" style="font-size:26px;">' + w.name + '</div><div style="font-size:11px;color:#00e676;font-weight:800;">' + w.rarity + '</div></div><div class="gun-stage"><div id="armory-3d-gun" class="gun-3d-wrap">' + getWeaponSVG(w.id, playerState.attachments[w.id]) + '</div></div><div class="stats-box"><div class="stat-line"><span>DAMAGE</span><span>' + w.dmg + '</span></div><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:' + Math.min(100, w.dmg) + '%"></div></div><div class="stat-line"><span>FIRE RATE</span><span>' + w.rpm + ' RPM</span></div><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:' + Math.min(100, w.rpm / 8) + '%"></div></div><div class="stat-line"><span>MAG</span><span>' + w.mag + '</span></div><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:' + Math.min(100, w.mag * 2.5) + '%"></div></div><div style="display:flex;gap:6px;margin-top:8px;"><button class="btn-angled-dark" style="flex:1;padding:8px;" onclick="startMatchMode(\'SOLO\',\'' + w.id + '\')">▶ TRY</button>' + actionBtn + '</div>' + equipBtn + '</div></div><div><div style="display:flex;gap:8px;margin-bottom:6px;">' + catsHTML + '</div><div class="cards-strip">' + cardsHTML + '</div></div>';
  attach3DRotation('armory-3d-gun');
}
function buyWeapon(id) {
  const w = WEAPONS_DATA.find(function(x) { return x.id === id; });
  if (!w || playerState.coins < w.price) { alert('Need more L coins!'); return; }
  playerState.coins -= w.price; playerState.unlockedWeapons.push(id); playerState.equippedWeapon = id; saveState(); renderArmoryTab(document.getElementById('lobby-body'));
}
function equipWeapon(id) { playerState.equippedWeapon = id; saveState(); renderArmoryTab(document.getElementById('lobby-body')); }

function renderGunsmithTab(body) {
  const w = WEAPONS_DATA.find(function(x) { return x.id === selectedWeaponId; }) || WEAPONS_DATA[0];
  if (!playerState.attachments[w.id]) playerState.attachments[w.id] = {};
  const parts = GUNSMITH_PARTS[smithCat] || [];
  const catsHTML = Object.keys(GUNSMITH_PARTS).map(function(cat) { return '<button class="' + (smithCat === cat ? 'btn-angled-blue' : 'btn-angled-dark') + '" style="padding:5px 10px;font-size:10px;" onclick="smithCat=\'' + cat + '\';renderGunsmithTab(document.getElementById(\'lobby-body\'))">' + cat + '</button>'; }).join('');
  const partsHTML = parts.map(function(p) {
    const fitted = (playerState.attachments[w.id][smithCat] || parts[0].id) === p.id;
    return '<div class="item-card ' + (fitted ? 'active' : '') + '" onclick="fitAttachment(\'' + w.id + '\',\'' + smithCat + '\',\'' + p.id + '\',' + p.price + ')"><div style="font-size:11px;font-weight:900;">' + p.name + '</div><div style="font-size:10px;color:' + (fitted ? '#00e676' : '#38bdf8') + ';font-weight:800;">' + (fitted ? 'FITTED' : (p.price === 0 ? 'FREE' : 'L ' + p.price)) + '</div></div>';
  }).join('');
  body.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><div class="font-hud" style="font-size:22px;">GUNSMITH • ' + w.name + '</div><button class="btn-angled-green" style="padding:7px 18px;" onclick="switchLobbyTab(\'ARMORY\')">DONE</button></div><div class="gun-stage"><div id="smith-3d-gun" class="gun-3d-wrap">' + getWeaponSVG(w.id, playerState.attachments[w.id]) + '</div></div><div><div class="cards-strip" style="margin-bottom:6px;">' + catsHTML + '</div><div class="cards-strip">' + partsHTML + '</div></div>';
  attach3DRotation('smith-3d-gun');
}

function fitAttachment(wId, cat, partId, price) {
  if (price > 0 && playerState.coins < price) { alert('Need more L coins!'); return; }
  if (price > 0) playerState.coins -= price;
  playerState.attachments[wId][cat] = partId; saveState(); renderGunsmithTab(document.getElementById('lobby-body'));
}

function renderRanksTab(body) {
  const rInfo = getRankByWins(playerState.wins);
  const curCard = TAG_CARDS_DATA.find(function(c) { return c.id === playerState.equippedCard; }) || TAG_CARDS_DATA[0];
  let content = '';
  if (rankSub === 'LADDER') {
    content = '<div class="cards-strip" style="width:100%;">' + RANKS_LADDER.map(function(r) { return '<div class="item-card ' + (r.id === rInfo.current.id ? 'active' : '') + '" style="min-width:140px;height:145px;align-items:center;text-align:center;"><div style="font-size:10px;color:#00e676;font-weight:800;">' + (r.id === rInfo.current.id ? 'YOU' : r.winsReq + ' WINS') + '</div><div class="hex-badge" style="background:' + r.color + ';width:46px;height:50px;">★</div><div class="font-hud" style="font-size:13px;">' + r.name + '</div><div style="font-size:11px;color:#38bdf8;">' + (r.reward > 0 ? 'L +' + r.reward : 'START') + '</div></div>'; }).join('') + '</div>';
  } else if (rankSub === 'CARDS') {
    content = '<div class="two-col" style="width:100%;"><div class="live-preview-box ' + curCard.animClass + '"><div class="font-hud" style="font-size:16px;">' + playerState.name + '</div></div><div class="cards-strip" style="flex-wrap:wrap;">' + TAG_CARDS_DATA.map(function(c) { return '<div class="item-card ' + (playerState.equippedCard === c.id ? 'active' : '') + '" onclick="selectTagCard(\'' + c.id + '\',' + c.price + ')"><div style="font-size:12px;font-weight:900;">' + c.name + '</div><div style="font-size:10px;color:#38bdf8;">' + (playerState.unlockedCards.includes(c.id) ? 'EQUIP' : 'L ' + c.price) + '</div></div>'; }).join('') + '</div></div>';
  } else {
    content = '<div class="two-col" style="width:100%;"><div class="live-preview-box frame-skyline"><div style="font-size:10px;color:#ff5e1a;">TAGGED BY</div><div class="font-hud" style="font-size:16px;">' + playerState.name + '</div><div style="font-size:10px;color:#38bdf8;">FX: ' + playerState.equippedEffect.toUpperCase() + '</div></div><div class="cards-strip" style="flex-wrap:wrap;">' + TAG_EFFECTS_DATA.map(function(fx) { return '<div class="item-card ' + (playerState.equippedEffect === fx.id ? 'active' : '') + '" onclick="selectTagEffect(\'' + fx.id + '\',' + fx.price + ')"><div style="font-size:12px;font-weight:900;">' + fx.name + '</div><div style="font-size:10px;color:#38bdf8;">' + (playerState.unlockedEffects.includes(fx.id) ? 'EQUIP' : 'L ' + fx.price) + '</div></div>'; }).join('') + '</div></div>';
  }
  body.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;gap:10px;"><button class="' + (rankSub === 'LADDER' ? 'btn-angled-blue' : 'btn-angled-dark') + '" style="padding:6px 12px;" onclick="rankSub=\'LADDER\';renderRanksTab(document.getElementById(\'lobby-body\'))">RANK LADDER</button><button class="' + (rankSub === 'CARDS' ? 'btn-angled-blue' : 'btn-angled-dark') + '" style="padding:6px 12px;" onclick="rankSub=\'CARDS\';renderRanksTab(document.getElementById(\'lobby-body\'))">TAG CARDS</button><button class="' + (rankSub === 'EFFECTS' ? 'btn-angled-blue' : 'btn-angled-dark') + '" style="padding:6px 12px;" onclick="rankSub=\'EFFECTS\';renderRanksTab(document.getElementById(\'lobby-body\'))">TAG EFFECTS</button></div><div class="font-hud" style="font-size:13px;">' + playerState.wins + ' WINS</div></div><div style="flex:1;display:flex;align-items:center;">' + content + '</div>';
}

function selectTagCard(id, price) {
  if (!playerState.unlockedCards.includes(id)) { if (playerState.coins < price) { alert('Need ' + price + ' L!'); return; } playerState.coins -= price; playerState.unlockedCards.push(id); }
  playerState.equippedCard = id; saveState(); renderRanksTab(document.getElementById('lobby-body'));
}
function selectTagEffect(id, price) {
  if (!playerState.unlockedEffects.includes(id)) { if (playerState.coins < price) { alert('Need ' + price + ' L!'); return; } playerState.coins -= price; playerState.unlockedEffects.push(id); }
  playerState.equippedEffect = id; saveState(); renderRanksTab(document.getElementById('lobby-body'));
}
function renderStandingsTab(body) {
  const rows = LEADERBOARD_DATA.map(function(p, idx) {
    return '<div style="display:flex;justify-content:space-between;background:rgba(16,33,62,0.85);padding:6px 12px;border-left:3px solid ' + (idx < 3 ? '#00e676' : '#38bdf8') + ';"><div><strong style="color:#00e676;">' + (idx + 1) + '</strong> &nbsp; ' + p.weapon + ' &nbsp; <strong>' + p.name + '</strong> ' + p.flag + '</div><strong class="font-hud">' + (standMode === 'SOLO' ? p.soloWave : p.squadWave) + '</strong></div>';
  }).join('');
  body.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><div style="display:flex;gap:8px;"><button class="' + (standMode === 'SOLO' ? 'btn-angled-green' : 'btn-angled-dark') + '" style="padding:5px 14px;" onclick="standMode=\'SOLO\';renderStandingsTab(document.getElementById(\'lobby-body\'))">SOLO</button><button class="' + (standMode === 'SQUADS' ? 'btn-angled-green' : 'btn-angled-dark') + '" style="padding:5px 14px;" onclick="standMode=\'SQUADS\';renderStandingsTab(document.getElementById(\'lobby-body\'))">SQUADS</button></div><div style="font-size:11px;color:#38bdf8;font-weight:800;">BEST WAVE / TOP 50</div></div><div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:5px;margin-top:6px;">' + rows + '<div style="display:flex;justify-content:space-between;background:rgba(0,200,83,0.2);padding:6px 12px;border-left:3px solid #00e676;"><div><strong>YOU</strong> • <strong>' + playerState.name + '</strong> 🇮🇳</div><strong class="font-hud">W' + (playerState.wins + 1) + '</strong></div></div>';
}

function renderStoreTab(body) {
  const packs = STORE_PACKS.map(function(pk) {
    return '<div style="background:rgba(16,33,62,0.9);border:1px solid rgba(56,189,248,0.35);padding:10px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;text-align:center;"><div style="width:100%;display:flex;justify-content:space-between;font-size:10px;font-weight:800;"><span style="color:#facc15;">' + pk.title + '</span><span style="color:#00e676;">' + pk.tag + '</span></div><div style="margin:6px 0;">' + (pk.weaponId ? '<div style="height:44px;">' + getWeaponSVG(pk.weaponId) + '</div>' : '<span style="font-size:28px;">🎁</span>') + '</div>' + (pk.coins > 0 ? '<div style="font-size:11px;color:#38bdf8;font-weight:900;">+ L ' + pk.coins + '</div>' : '') + '<button class="' + (pk.isFree ? 'btn-angled-green' : 'btn-angled-blue') + '" style="width:100%;margin-top:4px;padding:7px;" onclick="claimStorePack(\'' + pk.id + '\')">' + pk.priceText + '</button></div>';
  }).join('');
  body.innerHTML = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;flex:1;overflow-y:auto;padding:4px;">' + packs + '</div>';
}

function claimStorePack(id) {
  const pk = STORE_PACKS.find(function(x) { return x.id === id; });
  if (!pk) return;
  if (pk.weaponId && !playerState.unlockedWeapons.includes(pk.weaponId)) playerState.unlockedWeapons.push(pk.weaponId);
  playerState.coins += pk.coins; saveState(); alert((pk.isFree ? 'Claimed: ' : 'Unlocked: ') + pk.title);
}

function renderSettingsTab(body) {
  body.innerHTML = '<div class="two-col" style="align-items:start;"><div style="display:flex;flex-direction:column;gap:8px;"><div style="background:rgba(16,33,62,0.9);padding:10px;border:1px solid rgba(255,255,255,0.2);display:flex;justify-content:space-between;align-items:center;"><div><div style="font-size:10px;color:#38bdf8;">ACCOUNT • ' + playerState.id + '</div><strong style="font-size:15px;">' + playerState.name + '</strong></div><button class="btn-angled-green" style="padding:6px 12px;" onclick="editCallsign()">EDIT NAME</button></div><div style="background:rgba(16,33,62,0.9);padding:10px;border:1px solid rgba(255,255,255,0.2);display:flex;justify-content:space-between;align-items:center;"><div><div style="font-size:10px;color:#38bdf8;">LANGUAGE</div><strong>' + currentLang.toUpperCase() + '</strong></div><button class="btn-angled-dark" style="padding:6px 12px;" onclick="goScreen(\'scr-lang\')">CHANGE</button></div></div><div style="display:flex;flex-direction:column;gap:8px;"><label style="background:rgba(16,33,62,0.9);padding:9px 12px;display:flex;justify-content:space-between;font-weight:800;font-size:12px;"><span>SOUND</span><input type="checkbox" ' + (playerState.sound ? 'checked' : '') + ' onchange="toggleSoundSetting(this.checked)"/></label><label style="background:rgba(16,33,62,0.9);padding:9px 12px;display:flex;justify-content:space-between;font-weight:800;font-size:12px;"><span>FLICK TO RELOAD</span><input type="checkbox" ' + (playerState.flickReload ? 'checked' : '') + ' onchange="toggleFlickSetting(this.checked)"/></label><label style="background:rgba(16,33,62,0.9);padding:9px 12px;display:flex;justify-content:space-between;font-weight:800;font-size:12px;"><span>HAPTICS</span><input type="checkbox" ' + (playerState.haptics ? 'checked' : '') + ' onchange="playerState.haptics=this.checked;saveState()"/></label><label style="background:rgba(16,33,62,0.9);padding:9px 12px;display:flex;justify-content:space-between;font-weight:800;font-size:12px;"><span>HIDE FLASHES</span><input type="checkbox" ' + (playerState.hideFlashes ? 'checked' : '') + ' onchange="playerState.hideFlashes=this.checked;saveState()"/></label></div></div>';
}

function editCallsign() { const n = prompt('Enter new username:', playerState.name); if (n && n.trim()) { playerState.name = n.trim().slice(0, 12); saveState(); renderSettingsTab(document.getElementById('lobby-body')); } }
function toggleSoundSetting(val) { playerState.sound = val; saveState(); }
function toggleFlickSetting(val) { playerState.flickReload = val; saveState(); }

let expandedMode = null, currentRoomMode = 'TEAMS', currentRoomRole = 'HOST', targetJoinCode = '';
function renderModesTab(body) {
  const ffaBtns = expandedMode === 'FFA' ? '<div style="display:flex;flex-direction:column;gap:6px;width:100%;margin-top:8px;"><button class="btn-angled-green" onclick="event.stopPropagation();openSquadRoom(\'FFA\',\'HOST\')">CREATE ROOM</button><button class="btn-angled-dark" onclick="event.stopPropagation();promptJoinRoom(\'FFA\')">JOIN ROOM</button></div>' : '';
  const teamBtns = expandedMode === 'TEAMS' ? '<div style="display:flex;flex-direction:column;gap:6px;width:100%;margin-top:8px;"><button class="btn-angled-green" onclick="event.stopPropagation();openSquadRoom(\'TEAMS\',\'HOST\')">CREATE ROOM</button><button class="btn-angled-dark" onclick="event.stopPropagation();promptJoinRoom(\'TEAMS\')">JOIN ROOM</button></div>' : '';
  body.innerHTML = '<h2 class="font-hud" style="font-size:22px;">CHOOSE MODE</h2><div class="modes-row"><div class="mode-card mode-solo" onclick="startMatchMode(\'SOLO\')"><div style="font-size:46px;margin:auto 0;">🛸</div><div class="font-hud" style="font-size:18px;">SOLO</div></div><div class="mode-card mode-ffa" onclick="expandedMode=\'FFA\';renderModesTab(document.getElementById(\'lobby-body\'))"><div style="font-size:42px;margin:auto 0;">⚔️</div><div class="font-hud" style="font-size:16px;">FREE FOR ALL</div>' + ffaBtns + '</div><div class="mode-card mode-teams" onclick="expandedMode=\'TEAMS\';renderModesTab(document.getElementById(\'lobby-body\'))"><div style="font-size:42px;margin:auto 0;">🦊🐺</div><div class="font-hud" style="font-size:18px;">TEAMS</div>' + teamBtns + '</div></div>';
}

function promptJoinRoom(mode) { const c = prompt('Enter 4-character Room Code:'); if (c && c.trim()) { targetJoinCode = c.trim().toUpperCase(); openSquadRoom(mode, 'JOIN'); } }
function openSquadRoom(mode, role) { currentRoomMode = mode; currentRoomRole = role; if (role === 'HOST') targetJoinCode = Math.random().toString(36).substring(2, 6).toUpperCase(); switchLobbyTab('SQUAD'); }

function renderSquadRoomTab(body) {
  const w = WEAPONS_DATA.find(function(x) { return x.id === playerState.equippedWeapon; }) || WEAPONS_DATA[0];
  const slots = [0, 1, 2, 3, 4, 5].map(function(i) {
    const isBravo = i >= 3;
    const isMe = (selectedSquadTeam === 'ALPHA' && i === 0) || (selectedSquadTeam === 'BRAVO' && i === 3);
    if (isMe) return '<div class="slot-card ' + (isBravo ? 'bravo' : '') + '"><div class="font-hud" style="font-size:18px;color:#38bdf8;">0' + (i + 1) + '</div><div style="font-size:11px;font-weight:900;">' + playerState.name + '</div><div style="width:100%;">' + getWeaponSVG(w.id, playerState.attachments[w.id]) + '</div><div style="font-size:10px;color:#ff5e1a;font-weight:800;">' + currentRoomRole + '</div></div>';
    return '<div class="slot-card ' + (isBravo ? 'bravo' : '') + '" style="justify-content:center;opacity:0.65;"><div style="font-size:20px;color:#38bdf8;">+</div><div style="font-size:10px;">INVITE</div></div>';
  }).join('');
  const switchBtn = currentRoomMode === 'TEAMS' ? '<button class="btn-angled-dark" style="padding:5px 12px;" onclick="selectedSquadTeam=selectedSquadTeam===\'ALPHA\'?\'BRAVO\':\'ALPHA\';renderSquadRoomTab(document.getElementById(\'lobby-body\'))">SWITCH (' + selectedSquadTeam + ')</button>' : '<div></div>';
  body.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><button class="btn-angled-dark" style="padding:5px 12px;" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + targetJoinCode + '\');alert(\'Room Code: ' + targetJoinCode + '\')">📤 ' + targetJoinCode + '</button><div style="font-size:11px;color:#00e676;font-weight:800;">• ' + (currentRoomMode === 'TEAMS' ? 'TEAM ELIMINATION' : 'FREE FOR ALL') + ' • 1/6</div>' + switchBtn + '</div><div class="squad-grid">' + slots + '</div><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:11px;color:#94a3b8;font-weight:800;">EVEN FOOTING • UPGRADES COUNT</div><button class="btn-angled-green" style="padding:12px 32px;" onclick="startMatchMode(\'' + currentRoomMode + '\')">READY / START</button></div>';
}

window.addEventListener('DOMContentLoaded', initOnboarding);
