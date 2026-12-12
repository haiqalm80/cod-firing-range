import * as THREE from 'three';
import { sfx } from './sound.js';

// --- SCENE & CAMERA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1e293b);
scene.fog = new THREE.Fog(0x1e293b, 30, 80);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.7, 9);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// --- LIGHTING ---
scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.95));
const sun = new THREE.DirectionalLight(0xffffff, 1.25);
sun.position.set(10, 20, 12);
scene.add(sun);

// --- ENCLOSED RANGE ROOM (HIGH-CONTRAST WALLS) & SOLID COLLISION ---
const ROOM_BOUNDS = {
  minX: -11.2,
  maxX: 11.2,
  minZ: 5.2,
  maxZ: 11.2
};

const wallMat = new THREE.MeshStandardMaterial({ color: 0x141920, roughness: 0.8 });
const trimLightMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0 });
const trimCyanMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff });
const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.7 });
const accentRedMat = new THREE.MeshStandardMaterial({ color: 0xff4655 });

function addBox(w, h, d, x, y, z, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

// Floor & Booth Ceiling
addBox(24, 0.5, 30, 0, -0.25, -3, floorMat);
addBox(24, 0.5, 9, 0, 5.2, 8, wallMat);

// 4 Solid Outer Walls
addBox(24, 6, 0.8, 0, 3, -18, wallMat);
addBox(24, 6, 0.8, 0, 3, 12, wallMat);
addBox(0.8, 6, 30, -12, 3, -3, wallMat);
addBox(0.8, 6, 30, 12, 3, -3, wallMat);

// High-Contrast Wall Bands
addBox(23.6, 0.35, 0.86, 0, 5.6, -17.9, trimLightMat);
addBox(23.6, 0.22, 0.86, 0, 2.2, -17.9, trimCyanMat);
addBox(23.6, 0.35, 0.86, 0, 0.4, -17.9, accentRedMat);

addBox(0.86, 0.35, 29.6, -11.9, 5.6, -3, trimLightMat);
addBox(0.86, 0.22, 29.6, -11.9, 2.2, -3, trimCyanMat);
addBox(0.86, 0.35, 29.6, -11.9, 0.4, -3, accentRedMat);

addBox(0.86, 0.35, 29.6, 11.9, 5.6, -3, trimLightMat);
addBox(0.86, 0.22, 29.6, 11.9, 2.2, -3, trimCyanMat);
addBox(0.86, 0.35, 29.6, 11.9, 0.4, -3, accentRedMat);

// Shooting Bay Counter / Barrier
addBox(24, 1.05, 0.8, 0, 0.525, 4.5, wallMat);
addBox(24, 0.14, 0.9, 0, 1.08, 4.5, trimCyanMat);

// Distance Lane Lines on Floor
[-6, -11, -15].forEach((zPos) => {
  addBox(22, 0.025, 0.14, 0, 0.012, zPos, trimLightMat);
});

// --- WEAPON DEFINITIONS & DETAILED VIEWMODELS ---
const WEAPONS = {
  classic: {
    name: 'CLASSIC',
    auto: false,
    fireRate: 160,
    magSize: 12,
    headDmg: 78,
    bodyDmg: 26,
    recoil: 0.015,
    zoomFov: 65
  },
  vandal: {
    name: 'VANDAL',
    auto: true,
    fireRate: 105,
    magSize: 25,
    headDmg: 160,
    bodyDmg: 40,
    recoil: 0.026,
    zoomFov: 55
  },
  operator: {
    name: 'OPERATOR',
    auto: false,
    fireRate: 950,
    magSize: 5,
    headDmg: 255,
    bodyDmg: 150,
    recoil: 0.075,
    zoomFov: 28
  }
};

let currentWeaponKey = 'vandal';
let ammo = WEAPONS.vandal.magSize;
let isReloading = false;
let isScoped = false;
let lastShotTime = 0;
let isMouseDown = false;

const gunGroup = new THREE.Group();
gunGroup.position.set(0.32, -0.28, -0.55);
camera.add(gunGroup);

function clearGunGroup() {
  while (gunGroup.children.length > 0) {
    const child = gunGroup.children[0];
    if (child.geometry) child.geometry.dispose();
    gunGroup.remove(child);
  }
}

function makeGunPart(w, h, d, x, y, z, hex, rx = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4, metalness: 0.3 })
  );
  mesh.position.set(x, y, z);
  mesh.rotation.x = rx;
  gunGroup.add(mesh);
  return mesh;
}

function buildWeaponModel(key) {
  clearGunGroup();

  if (key === 'classic') {
    makeGunPart(0.08, 0.11, 0.34, 0, 0.03, -0.05, 0x334155);
    makeGunPart(0.084, 0.025, 0.35, 0, 0.08, -0.05, 0x00e5ff);
    makeGunPart(0.07, 0.16, 0.09, 0, -0.08, 0.07, 0x1e293b, 0.22);
    makeGunPart(0.03, 0.03, 0.04, 0, 0.095, -0.2, 0xff4655);
  } else if (key === 'vandal') {
    makeGunPart(0.1, 0.12, 0.56, 0, 0.02, -0.08, 0x1e293b);
    makeGunPart(0.055, 0.055, 0.32, 0, 0.025, -0.46, 0x475569);
    makeGunPart(0.09, 0.11, 0.28, 0, -0.01, 0.32, 0x334155);
    makeGunPart(0.065, 0.17, 0.08, 0, -0.11, -0.16, 0xff4655, -0.15);
    makeGunPart(0.065, 0.14, 0.08, 0, -0.08, 0.08, 0x0f172a, 0.22);
    makeGunPart(0.08, 0.025, 0.24, 0, 0.09, -0.06, 0x00e5ff);
  } else if (key === 'operator') {
    makeGunPart(0.11, 0.13, 0.66, 0, 0.02, -0.06, 0x2a161b);
    makeGunPart(0.045, 0.045, 0.52, 0, 0.025, -0.62, 0x0f172a);
    makeGunPart(0.095, 0.12, 0.32, 0, -0.01, 0.38, 0xff4655);
    makeGunPart(0.07, 0.14, 0.08, 0, -0.09, -0.14, 0x1e293b);
    makeGunPart(0.07, 0.13, 0.08, 0, -0.08, 0.12, 0x0f172a, 0.2);

    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.36, 14),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.25 })
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.12, -0.08);
    gunGroup.add(scope);

    makeGunPart(0.08, 0.03, 0.03, 0, 0.095, -0.18, 0x00e5ff);
    makeGunPart(0.08, 0.03, 0.03, 0, 0.095, 0.02, 0x00e5ff);
  }
}

buildWeaponModel(currentWeaponKey);

function equipWeapon(key) {
  sfx.unlock();
  currentWeaponKey = key;
  const w = WEAPONS[key];
  ammo = w.magSize;
  isReloading = false;
  setScope(false);

  buildWeaponModel(key);

  document.getElementById('weapon-name').textContent = w.name;
  document.getElementById('mag-size').textContent = w.magSize;
  updateAmmoUI();

  document.querySelectorAll('.weapon-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.weapon === key);
  });
}

function updateAmmoUI() {
  document.getElementById('ammo').textContent = isReloading ? 'RLD' : ammo;
}

function reloadWeapon() {
  if (isReloading) return;
  const w = WEAPONS[currentWeaponKey];
  if (ammo === w.magSize) return;
  isReloading = true;
  setScope(false);
  updateAmmoUI();
  sfx.playReload();
  setTimeout(() => {
    ammo = w.magSize;
    isReloading = false;
    updateAmmoUI();
  }, 900);
}

function setScope(active) {
  isScoped = active;
  const w = WEAPONS[currentWeaponKey];
  camera.fov = active ? w.zoomFov : 75;
  camera.updateProjectionMatrix();

  const overlay = document.getElementById('scope-overlay');
  overlay.classList.toggle('active', active && currentWeaponKey === 'operator');
  gunGroup.visible = !(active && currentWeaponKey === 'operator');
}

// --- REDESIGNED VALORANT TRAINING BOTS ---
const bots = [];
const hitTargets = [];
let activeTimedBot = null;
let botLifeRemainingMs = 2000;
let lastBotTickTime = performance.now();

function createBot(x, z) {
  const botGroup = new THREE.Group();
  botGroup.position.set(x, 0, z);

  const baseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.54, 0.16, 20),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  baseMesh.position.y = 0.08;

  const ringMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.49, 0.49, 0.05, 20),
    new THREE.MeshStandardMaterial({ color: 0x00e5ff })
  );
  ringMesh.position.y = 0.16;

  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.28), legMat);
  leftLeg.position.set(-0.18, 0.42, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.28), legMat);
  rightLeg.position.set(0.18, 0.42, 0);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb });
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.85, 0.38), bodyMat);
  bodyMesh.position.y = 1.1;

  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa });
  const leftShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.42), shoulderMat);
  leftShoulder.position.set(-0.5, 1.35, 0);
  const rightShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.42), shoulderMat);
  rightShoulder.position.set(0.5, 1.35, 0);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xfacc15 });
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), headMat);
  headMesh.position.y = 1.76;

  const visorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.1, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xff4655 })
  );
  visorMesh.position.set(0, 1.78, 0.11);

  botGroup.add(baseMesh, ringMesh, leftLeg, rightLeg, bodyMesh, leftShoulder, rightShoulder, headMesh, visorMesh);
  scene.add(botGroup);

  const botData = {
    group: botGroup,
    bodyMesh,
    headMesh,
    hp: 100,
    strafeDir: Math.random() < 0.5 ? -1 : 1,
    strafeSpeed: 0.035 + Math.random() * 0.025
  };

  bodyMesh.userData = { bot: botData, part: 'body' };
  headMesh.userData = { bot: botData, part: 'head' };

  bots.push(botData);
  hitTargets.push(bodyMesh, headMesh);
  return botData;
}

function setBotActiveInArena(bot, active) {
  bot.group.visible = active;
  bot.bodyMesh.visible = active;
  bot.headMesh.visible = active;
}

function hideAllBots() {
  activeTimedBot = null;
  for (const bot of bots) {
    setBotActiveInArena(bot, false);
  }
}

function showAllBotsForPractice() {
  activeTimedBot = null;
  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];
    setBotActiveInArena(bot, true);
    bot.hp = 100;
    bot.bodyMesh.material.color.setHex(0x2563eb);
    bot.headMesh.material.color.setHex(0xfacc15);
    bot.group.position.set((i - 2) * 3.5, 0, -8);
  }
}

function respawnBot(bot) {
  bot.hp = 100;
  bot.bodyMesh.material.color.setHex(0x2563eb);
  bot.headMesh.material.color.setHex(0xfacc15);
  bot.strafeDir = Math.random() < 0.5 ? -1 : 1;

  bot.group.position.x = (Math.random() - 0.5) * 18;
  bot.group.position.z = -3 - Math.random() * 12;
}

function spawnNextTimedBot(previousBot = null) {
  if (!roundActive || isStartingDrill || gameMode !== 'timed') return;

  const candidates = bots.filter((b) => b !== previousBot);
  const nextBot = candidates.length > 0
    ? candidates[Math.floor(Math.random() * candidates.length)]
    : bots[0];

  for (const bot of bots) {
    setBotActiveInArena(bot, bot === nextBot);
  }

  respawnBot(nextBot);
  activeTimedBot = nextBot;
  botLifeRemainingMs = 2000; // 2 seconds before disappearing if not hit
  lastBotTickTime = performance.now();
}

for (let i = 0; i < 5; i++) {
  createBot((i - 2) * 3.5, -8);
}
showAllBotsForPractice();

// --- GAME MODES (PRACTICE VS TIMED 30S), COUNTDOWN & SUMMARY ---
let gameMode = 'practice';
let score = 0;
let shotsFired = 0;
let shotsHit = 0;
let timeLeft = 30;
let timerInterval = null;
let countdownInterval = null;
let isStartingDrill = false;
let roundActive = true;

const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const modeLabelEl = document.getElementById('mode-label');

const preCountdownEl = document.getElementById('pre-countdown');
const preCountdownNumEl = document.getElementById('pre-countdown-num');

const summaryModal = document.getElementById('summary-modal');
const summaryKillsEl = document.getElementById('summary-kills');
const summaryAccuracyEl = document.getElementById('summary-accuracy');
const summaryShotsEl = document.getElementById('summary-shots');

function clearDrillTimers() {
  clearInterval(timerInterval);
  clearInterval(countdownInterval);
  isStartingDrill = false;
  preCountdownEl.classList.add('hidden');
}

function openSummaryModal() {
  clearDrillTimers();
  hideAllBots();
  const accuracy = shotsFired > 0 ? ((shotsHit / shotsFired) * 100).toFixed(1) : '0.0';
  summaryKillsEl.textContent = String(score);
  summaryAccuracyEl.textContent = `${accuracy}%`;
  summaryShotsEl.textContent = `${shotsHit} / ${shotsFired}`;

  isMouseDown = false;
  setScope(false);
  shopModal.classList.add('hidden');
  summaryModal.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}

function beginThirtySecondClock() {
  roundActive = true;
  timeLeft = 30;
  timerEl.textContent = `${timeLeft}s`;
  spawnNextTimedBot();

  timerInterval = setInterval(() => {
    if (!shopModal.classList.contains('hidden') || !summaryModal.classList.contains('hidden')) return;
    timeLeft -= 1;
    timerEl.textContent = `${timeLeft}s`;
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      roundActive = false;
      timerEl.textContent = '0s';
      openSummaryModal();
    }
  }, 1000);
}

function startTimedDrillWithCountdown() {
  clearDrillTimers();
  hideAllBots();
  isStartingDrill = true;
  roundActive = false;
  timeLeft = 30;
  timerEl.textContent = '30s (READY)';

  let count = 3;
  preCountdownNumEl.textContent = String(count);
  preCountdownEl.classList.remove('hidden');

  countdownInterval = setInterval(() => {
    count -= 1;
    if (count > 0) {
      preCountdownNumEl.textContent = String(count);
    } else if (count === 0) {
      preCountdownNumEl.textContent = 'GO!';
    } else {
      clearInterval(countdownInterval);
      isStartingDrill = false;
      preCountdownEl.classList.add('hidden');
      beginThirtySecondClock();
    }
  }, 800);
}

function setGameMode(mode) {
  sfx.unlock();
  gameMode = mode;
  clearDrillTimers();
  score = 0;
  shotsFired = 0;
  shotsHit = 0;
  scoreEl.textContent = '0';
  summaryModal.classList.add('hidden');

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  if (mode === 'practice') {
    roundActive = true;
    modeLabelEl.textContent = 'PRACTICE (NO TIMER)';
    timerEl.textContent = '∞';
    showAllBotsForPractice();
  } else {
    modeLabelEl.textContent = 'TIMED DRILL (30S)';
    startTimedDrillWithCountdown();
  }
}

document.getElementById('restart-drill-btn').addEventListener('click', () => {
  setGameMode('timed');
  renderer.domElement.requestPointerLock();
});

document.getElementById('summary-shop-btn').addEventListener('click', () => {
  summaryModal.classList.add('hidden');
  toggleShop(true);
});

// --- BOT STRAFING TOGGLE ---
let botStrafeEnabled = false;
const strafeBtn = document.getElementById('strafe-toggle-btn');

function setBotStrafe(enabled) {
  sfx.unlock();
  botStrafeEnabled = enabled;
  strafeBtn.classList.toggle('active', enabled);
  strafeBtn.innerHTML = enabled
    ? '<strong>BOT STRAFING: ON</strong><span>Bots strafe left &amp; right in the arena</span>'
    : '<strong>BOT STRAFING: OFF</strong><span>Bots stay in place until eliminated</span>';
}

strafeBtn.addEventListener('click', () => setBotStrafe(!botStrafeEnabled));

// --- SHOOTING & HIT DETECTION ---
const raycaster = new THREE.Raycaster();
const hitmarkerEl = document.getElementById('hitmarker');
let hitmarkerTimeout = null;

function showHitmarker(isHeadshot) {
  hitmarkerEl.style.color = isHeadshot ? '#facc15' : '#ff4655';
  hitmarkerEl.classList.add('show');
  clearTimeout(hitmarkerTimeout);
  hitmarkerTimeout = setTimeout(() => hitmarkerEl.classList.remove('show'), 120);
}

function shoot() {
  if (!roundActive || isStartingDrill || isReloading) return;
  const w = WEAPONS[currentWeaponKey];
  const now = performance.now();
  if (now - lastShotTime < w.fireRate) return;

  if (ammo <= 0) {
    reloadWeapon();
    return;
  }

  lastShotTime = now;
  ammo -= 1;
  shotsFired += 1;
  updateAmmoUI();
  sfx.playGunshot(currentWeaponKey);

  gunGroup.position.z = -0.43;
  pitch = Math.min(Math.PI / 2 - 0.05, pitch + w.recoil);

  const visibleTargets = hitTargets.filter((mesh) => mesh.visible);
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(visibleTargets);

  if (hits.length > 0) {
    const hitObj = hits[0].object;
    const { bot, part } = hitObj.userData;
    const isHead = part === 'head';
    const dmg = isHead ? w.headDmg : w.bodyDmg;

    bot.hp -= dmg;
    shotsHit += 1;
    showHitmarker(isHead);
    if (isHead) {
      sfx.playHeadshotBell();
    } else {
      sfx.playBodyHit();
    }

    hitObj.material.color.setHex(0xffffff);
    setTimeout(() => {
      if (bot.hp > 0) {
        hitObj.material.color.setHex(isHead ? 0xfacc15 : 0x2563eb);
      }
    }, 90);

    if (bot.hp <= 0) {
      score += 1;
      scoreEl.textContent = score;
      if (gameMode === 'timed') {
        spawnNextTimedBot(bot);
      } else {
        respawnBot(bot);
      }
    }
  }
}

// --- INPUT, SHOP (B KEY), & POINTER LOCK ---
const keys = {};
let yaw = 0;
let pitch = 0;

const shopModal = document.getElementById('shop-modal');
const lockBanner = document.getElementById('lock-banner');

function toggleShop(forceState) {
  sfx.unlock();
  if (!summaryModal.classList.contains('hidden')) {
    summaryModal.classList.add('hidden');
  }
  const shouldOpen = forceState !== undefined ? forceState : shopModal.classList.contains('hidden');
  if (shouldOpen) {
    shopModal.classList.remove('hidden');
    isMouseDown = false;
    setScope(false);
    if (document.pointerLockElement) document.exitPointerLock();
  } else {
    lastBotTickTime = performance.now();
    shopModal.classList.add('hidden');
    renderer.domElement.requestPointerLock();
  }
}

document.getElementById('close-shop').addEventListener('click', () => toggleShop(false));

document.querySelectorAll('.mode-btn').forEach((btn) => {
  if (btn.dataset.mode) {
    btn.addEventListener('click', () => setGameMode(btn.dataset.mode));
  }
});

document.querySelectorAll('.weapon-btn').forEach((btn) => {
  btn.addEventListener('click', () => equipWeapon(btn.dataset.weapon));
});

window.addEventListener('keydown', (e) => {
  sfx.unlock();
  keys[e.code] = true;
  if (e.code === 'KeyB') {
    toggleShop();
  } else if (e.code === 'KeyR') {
    reloadWeapon();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  lockBanner.style.display = locked ? 'none' : 'block';
  if (!locked) isMouseDown = false;
});

renderer.domElement.addEventListener('mousedown', (e) => {
  sfx.unlock();
  if (!shopModal.classList.contains('hidden') || !summaryModal.classList.contains('hidden')) return;
  if (document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock();
    return;
  }
  if (e.button === 0) {
    isMouseDown = true;
    shoot();
  } else if (e.button === 2) {
    setScope(!isScoped);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) isMouseDown = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  const sens = isScoped ? 0.0009 : 0.002;
  yaw -= e.movementX * sens;
  pitch -= e.movementY * sens;
  pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, pitch));
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- MAIN LOOP ---
function animate(now = performance.now()) {
  requestAnimationFrame(animate);

  const deltaMs = Math.min(100, now - lastBotTickTime);
  lastBotTickTime = now;

  const isPaused = !shopModal.classList.contains('hidden') || !summaryModal.classList.contains('hidden');

  // 2-second per-bot lifetime in Timed Drill mode
  if (gameMode === 'timed' && roundActive && !isStartingDrill && !isPaused && activeTimedBot) {
    botLifeRemainingMs -= deltaMs;
    if (botLifeRemainingMs <= 0) {
      spawnNextTimedBot(activeTimedBot);
    }
  }

  if (isMouseDown && WEAPONS[currentWeaponKey].auto) {
    shoot();
  }

  // Strafe active bot(s) left and right inside arena bounds
  if (botStrafeEnabled && roundActive && !isStartingDrill && !isPaused) {
    const minBotX = -10.5;
    const maxBotX = 10.5;
    const movingBots = gameMode === 'timed' ? (activeTimedBot ? [activeTimedBot] : []) : bots;
    for (const bot of movingBots) {
      bot.group.position.x += bot.strafeDir * bot.strafeSpeed;
      if (bot.group.position.x <= minBotX) {
        bot.group.position.x = minBotX;
        bot.strafeDir = 1;
      } else if (bot.group.position.x >= maxBotX) {
        bot.group.position.x = maxBotX;
        bot.strafeDir = -1;
      }
    }
  }

  gunGroup.position.z += (-0.55 - gunGroup.position.z) * 0.2;

  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  if (document.pointerLockElement === renderer.domElement) {
    const speed = 0.11;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

    if (keys['KeyW']) camera.position.addScaledVector(forward, speed);
    if (keys['KeyS']) camera.position.addScaledVector(forward, -speed);
    if (keys['KeyD']) camera.position.addScaledVector(right, speed);
    if (keys['KeyA']) camera.position.addScaledVector(right, -speed);

    camera.position.x = Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, camera.position.x));
    camera.position.z = Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, camera.position.z));
  }

  renderer.render(scene, camera);
}

animate();