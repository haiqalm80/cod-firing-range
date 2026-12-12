import * as THREE from 'three';
import { sfx } from './sound.js';

// --- SCENE & CAMERA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a8c4); // Bright Valorant Range sky tint
scene.fog = new THREE.Fog(0x87a8c4, 25, 75);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 1.7, 9);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// --- LIGHTING ---
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.9));
const sun = new THREE.DirectionalLight(0xfff5e4, 1.1);
sun.position.set(10, 20, 12);
scene.add(sun);

// --- ENCLOSED RANGE ROOM & SOLID COLLISION BOUNDS ---
// Room dimensions: X from -12 to +12, Z from -18 to +12
// Player booth barrier at Z = +4.5 so player stays in the shooting bay
const ROOM_BOUNDS = {
  minX: -11.2,
  maxX: 11.2,
  minZ: 5.2,   // Cannot walk past the shooting bay counter into the bot pit
  maxZ: 11.2   // Cannot walk through the back wall
};

const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c8 });     // Warm sandstone concrete
const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b3540 });     // Dark slate trim
const floorMat = new THREE.MeshStandardMaterial({ color: 0x56606b });    // Range concrete floor
const accentMat = new THREE.MeshStandardMaterial({ color: 0xff4655 });   // Valorant red accent

function addBox(w, h, d, x, y, z, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

// Floor & Roof (open-air middle like Valorant Range, covered booth)
addBox(24, 0.5, 30, 0, -0.25, -3, floorMat);
addBox(24, 0.5, 9, 0, 5.2, 8, trimMat); // Booth ceiling

// 4 Outer Walls (cannot pass through)
addBox(24, 6, 0.8, 0, 3, -18, wallMat);   // Far back wall behind bots
addBox(24, 6, 0.8, 0, 3, 12, wallMat);    // Rear wall behind player
addBox(0.8, 6, 30, -12, 3, -3, wallMat);  // Left wall
addBox(0.8, 6, 30, 12, 3, -3, wallMat);   // Right wall

// Red stripe & distance markers on walls
addBox(23.5, 0.25, 0.85, 0, 1.2, -17.9, accentMat);
addBox(0.85, 0.25, 29.5, -11.9, 1.2, -3, accentMat);
addBox(0.85, 0.25, 29.5, 11.9, 1.2, -3, accentMat);

// Shooting Bay Counter / Barrier (Z = 4.5)
addBox(24, 1.05, 0.8, 0, 0.525, 4.5, trimMat);
addBox(24, 0.12, 0.9, 0, 1.08, 4.5, accentMat);

// Distance lane lines on bot floor
[-6, -11, -15].forEach((zPos) => {
  addBox(22, 0.02, 0.12, 0, 0.01, zPos, accentMat);
});

// --- WEAPON DEFINITIONS & 3D VIEWMODEL ---
const WEAPONS = {
  classic: {
    name: 'CLASSIC',
    auto: false,
    fireRate: 160,
    magSize: 12,
    headDmg: 78,
    bodyDmg: 26,
    recoil: 0.015,
    zoomFov: 65,
    color: 0x3a424d,
    barrelLen: 0.45
  },
  vandal: {
    name: 'VANDAL',
    auto: true,
    fireRate: 105,
    magSize: 25,
    headDmg: 160,
    bodyDmg: 40,
    recoil: 0.026,
    zoomFov: 55,
    color: 0x23272e,
    barrelLen: 0.85
  },
  operator: {
    name: 'OPERATOR',
    auto: false,
    fireRate: 950,
    magSize: 5,
    headDmg: 255,
    bodyDmg: 150,
    recoil: 0.075,
    zoomFov: 28,
    color: 0xb8333e,
    barrelLen: 1.25
  }
};

let currentWeaponKey = 'vandal';
let ammo = WEAPONS.vandal.magSize;
let isReloading = false;
let isScoped = false;
let lastShotTime = 0;
let isMouseDown = false;

// First-person weapon mesh attached to camera
const gunGroup = new THREE.Group();
const gunBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.16, 0.85),
  new THREE.MeshStandardMaterial({ color: 0x23272e })
);
const gunAccent = new THREE.Mesh(
  new THREE.BoxGeometry(0.125, 0.04, 0.5),
  new THREE.MeshStandardMaterial({ color: 0xff4655 })
);
gunAccent.position.set(0, 0.06, 0);
gunGroup.add(gunBody, gunAccent);
gunGroup.position.set(0.32, -0.28, -0.55);
camera.add(gunGroup);

function equipWeapon(key) {
  sfx.unlock();
  currentWeaponKey = key;
  const w = WEAPONS[key];
  ammo = w.magSize;
  isReloading = false;
  setScope(false);

  gunBody.geometry.dispose();
  gunBody.geometry = new THREE.BoxGeometry(0.12, 0.16, w.barrelLen);
  gunBody.material.color.setHex(w.color);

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

// --- VALORANT TRAINING BOTS (HEAD + BODY HITBOXES) ---
const bots = [];
const hitTargets = []; // All shootable meshes (head & body)

function createBot(x, z) {
  const botGroup = new THREE.Group();
  botGroup.position.set(x, 0, z);

  // Body (Torso)
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6 });
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.4), bodyMat);
  bodyMesh.position.y = 0.85;

  // Head (Crit hitbox)
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfacc15 });
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), headMat);
  headMesh.position.y = 1.72;

  // Base pedestal
  const baseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.5, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b })
  );
  baseMesh.position.y = 0.1;

  botGroup.add(bodyMesh, headMesh, baseMesh);
  scene.add(botGroup);

  const botData = {
    group: botGroup,
    bodyMesh,
    headMesh,
    hp: 100
  };

  bodyMesh.userData = { bot: botData, part: 'body' };
  headMesh.userData = { bot: botData, part: 'head' };

  bots.push(botData);
  hitTargets.push(bodyMesh, headMesh);
  return botData;
}

function respawnBot(bot) {
  bot.hp = 100;
  bot.bodyMesh.material.color.setHex(0x3b82f6);
  bot.headMesh.material.color.setHex(0xfacc15);

  // Random position inside the bot arena (away from walls)
  bot.group.position.x = (Math.random() - 0.5) * 18;
  bot.group.position.z = -3 - Math.random() * 12;
}

// Spawn 5 bots like Valorant's open range
for (let i = 0; i < 5; i++) {
  const b = createBot((i - 2) * 3.5, -8);
  respawnBot(b);
}

// --- GAME MODES (PRACTICE VS TIMED 30S) ---
let gameMode = 'practice'; // 'practice' | 'timed'
let score = 0;
let timeLeft = 30;
let timerInterval = null;
let roundActive = true;

const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const modeLabelEl = document.getElementById('mode-label');

function setGameMode(mode) {
  sfx.unlock();
  gameMode = mode;
  clearInterval(timerInterval);
  score = 0;
  scoreEl.textContent = '0';
  roundActive = true;
  bots.forEach(respawnBot);

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  if (mode === 'practice') {
    modeLabelEl.textContent = 'PRACTICE (NO TIMER)';
    timerEl.textContent = '∞';
  } else {
    modeLabelEl.textContent = 'TIMED DRILL (30S)';
    timeLeft = 30;
    timerEl.textContent = `${timeLeft}s`;
    timerInterval = setInterval(() => {
      if (!shopModal.classList.contains('hidden')) return; // Pause timer while shop is open
      timeLeft -= 1;
      timerEl.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        roundActive = false;
        timerEl.textContent = 'DONE! (Press B to restart)';
      }
    }, 1000);
  }
}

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
  if (!roundActive || isReloading) return;
  const w = WEAPONS[currentWeaponKey];
  const now = performance.now();
  if (now - lastShotTime < w.fireRate) return;

  if (ammo <= 0) {
    reloadWeapon();
    return;
  }

  lastShotTime = now;
  ammo -= 1;
  updateAmmoUI();
  sfx.playGunshot(currentWeaponKey);

  // Gun kickback & camera recoil
  gunGroup.position.z = -0.43;
  pitch = Math.min(Math.PI / 2 - 0.05, pitch + w.recoil);

  // Raycast from center crosshair
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(hitTargets);

  if (hits.length > 0) {
    const hitObj = hits[0].object;
    const { bot, part } = hitObj.userData;
    const isHead = part === 'head';
    const dmg = isHead ? w.headDmg : w.bodyDmg;

    bot.hp -= dmg;
    showHitmarker(isHead);
    if (isHead) {
      sfx.playHeadshotBell();
    } else {
      sfx.playBodyHit();
    }

    // Flash white on hit
    hitObj.material.color.setHex(0xffffff);
    setTimeout(() => {
      if (bot.hp > 0) {
        hitObj.material.color.setHex(isHead ? 0xfacc15 : 0x3b82f6);
      }
    }, 90);

    if (bot.hp <= 0) {
      score += 1;
      scoreEl.textContent = score;
      respawnBot(bot);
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
  const shouldOpen = forceState !== undefined ? forceState : shopModal.classList.contains('hidden');
  if (shouldOpen) {
    shopModal.classList.remove('hidden');
    isMouseDown = false;
    setScope(false);
    if (document.pointerLockElement) document.exitPointerLock();
  } else {
    shopModal.classList.add('hidden');
    renderer.domElement.requestPointerLock();
  }
}

document.getElementById('close-shop').addEventListener('click', () => toggleShop(false));

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => setGameMode(btn.dataset.mode));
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
  if (!shopModal.classList.contains('hidden')) return;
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
function animate() {
  requestAnimationFrame(animate);

  // Full-auto fire support (Vandal)
  if (isMouseDown && WEAPONS[currentWeaponKey].auto) {
    shoot();
  }

  // Smoothly return gun viewmodel after recoil
  gunGroup.position.z += (-0.55 - gunGroup.position.z) * 0.2;

  // Apply camera rotation
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  // Player movement clamped inside solid room walls
  if (document.pointerLockElement === renderer.domElement) {
    const speed = 0.11;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

    if (keys['KeyW']) camera.position.addScaledVector(forward, speed);
    if (keys['KeyS']) camera.position.addScaledVector(forward, -speed);
    if (keys['KeyD']) camera.position.addScaledVector(right, speed);
    if (keys['KeyA']) camera.position.addScaledVector(right, -speed);

    // Wall collision clamp (cannot pass walls or shooting counter)
    camera.position.x = Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, camera.position.x));
    camera.position.z = Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, camera.position.z));
  }

  renderer.render(scene, camera);
}

animate();