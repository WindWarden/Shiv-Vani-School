import * as THREE from 'three';
import { createMaterialLibrary } from './world/materials.js';
import { PhysicsWorld } from './world/physics.js';
import { buildCampusExterior } from './world/campusExterior.js';
import { buildCampusStructure } from './world/campusStructure.js';
import { buildRoomInteriors } from './world/roomInteriors.js';
import { createStudentCharacter } from './player/studentCharacter.js';
import { PlayerController } from './player/playerController.js';
import { TELEPORT_POINTS, CAMPUS_ROOMS, FLOOR_HEIGHT, FLOOR_NAMES, getRoomSpawnPoint } from './world/campusData.js';
import { CampusHUD } from './ui/hud.js';
import { MultiplayerClient } from './net/multiplayerClient.js';
import { RemotePlayers } from './net/remotePlayers.js';
import { SeatSystem } from './systems/seatSystem.js';
import { Basketball, addInteriorLights, makeSlideTexture } from './systems/interactiveObjects.js';
import { AudioManager } from './systems/audioManager.js';
import { TouchControls } from './controls/touchControls.js';

// ==================== RENDERER ====================
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bd0f5);
scene.fog = new THREE.Fog(0x9bd0f5, 65, 160);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 220);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 0.85);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
sunLight.position.set(34, 52, 28);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -45; sunLight.shadow.camera.right = 45;
sunLight.shadow.camera.top = 45; sunLight.shadow.camera.bottom = -45;
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 140;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0xf8fafc, 0.42));
addInteriorLights(scene);

// ==================== WORLD BUILD ====================
const matLib = createMaterialLibrary();
const physics = new PhysicsWorld();

let hud;
const onInteractModal = (info) => hud?.showModal(info);

buildCampusExterior(scene, matLib, physics, onInteractModal);
buildCampusStructure(scene, matLib, physics, onInteractModal);
const { updateFans } = buildRoomInteriors(scene, matLib, physics, onInteractModal);

// ==================== SYSTEMS ====================
const audio = new AudioManager();
const basketball = new Basketball(scene, physics, matLib);

// Smartboard slide tracking
let currentSlide = 0;
const smartboardMeshes = new Map(); // roomId -> mesh material
// (slide textures are live-updated per-interaction via physics interactables patching)

// ==================== PLAYER ====================
const student = createStudentCharacter();
scene.add(student.mesh);

// ==================== MULTIPLAYER ====================
const mp = new MultiplayerClient({
  onWorldInit: (snap) => {
    hud?.setPlayerCount(snap.players.length);
    for (const p of snap.players) {
      if (p.id !== mp.selfId) remoteP.add(p);
    }
    // apply seats
    for (const [seatId, pid] of Object.entries(snap.seats || {})) {
      seatSystem.markOccupied(seatId, pid);
    }
    basketball.applyServerUpdate(snap.basketball);
  },
  onPlayerJoined: (p) => {
    if (p.id !== mp.selfId) remoteP.add(p);
    hud?.addChatMsg({ system: true, text: `${p.name} joined the campus`, house: p.house });
    hud?.setPlayerCount(mp.socket?.id ? [...remoteP.players.keys()].length + 1 : 1);
  },
  onPlayerMoved: (d) => remoteP.update(d),
  onPlayerLeft: (d) => {
    remoteP.remove(d.id);
    hud?.setPlayerCount([...remoteP.players.keys()].length + 1);
  },
  onDoorUpdated: (d) => {
    // Forward to physics — find collider idx by door id
    for (const item of physics.interactables) {
      if (item.id === `DOOR-${d.id}` || item.id === d.id) {
        // fire the local onInteract to open/close the door mesh
        // (door interactables store their own toggle fn)
        break;
      }
    }
  },
  onSeatClaimed: (d) => { seatSystem.markOccupied(d.seatId, d.playerId); },
  onSeatReleased: (d) => { seatSystem.markReleased(d.seatId); },
  onSeatDenied: () => { hud?.addChatMsg({ system: true, text: 'Seat already taken!' }); },
  onSmartboardUpdated: (d) => { currentSlide = d.slideIndex; },
  onAuditoriumUpdated: (d) => { /* handled in interactable callbacks */ },
  onBasketballUpdated: (d) => { basketball.applyServerUpdate(d); },
  onChatMessage: (m) => hud?.addChatMsg(m)
});

const remoteP = new RemotePlayers(scene, camera);

// ==================== SEAT SYSTEM ====================
let seatedSeat = null;
const seatSystem = new SeatSystem(
  physics,
  (seat) => {
    // Sit: lock player to seat position
    seatedSeat = seat;
    controller.paused = true; // stop movement
    controller.position.set(seat.x, seat.y - 0.44, seat.z);
    student.mesh.position.copy(controller.position);
    student.mesh.rotation.y = seat.yaw;
    document.getElementById('stand-btn').classList.remove('hidden');
    document.getElementById('interact-prompt').classList.add('hidden');
    mp.sendSeatClaim(seat.id);
    seatSystem.markOccupied(seat.id, 'local');
  },
  (seat, prevId) => {
    // Stand: restore movement
    seatedSeat = null;
    controller.paused = false;
    controller.position.set(seat.x + 0.6, seat.y - 0.44, seat.z + 0.6);
    document.getElementById('stand-btn').classList.add('hidden');
    mp.sendSeatRelease(prevId);
    seatSystem.markReleased(prevId);
  }
);

// Stand button
document.getElementById('stand-btn').addEventListener('click', () => seatSystem.stand());

// ==================== DETECT MOBILE ====================
const isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth < 768;
const touchControls = new TouchControls(document.getElementById('app'), isMobile);

// ==================== HUD ====================
hud = new CampusHUD((x, y, z, yaw) => controller.teleport(x, y, z, yaw));
hud._chatSendFn = (text) => mp.sendChat(text);

// ==================== CONTROLLER ====================
let nearestInteractable = null;

const controller = new PlayerController(
  camera,
  canvas,
  physics,
  student,
  () => hud.toggleMinimap(),
  () => hud.toggleDirectory(),
  () => {
    if (hud.isModalOpen()) { hud.closeModal(); return; }
    if (seatedSeat) { seatSystem.stand(); return; }
    if (nearestInteractable) nearestInteractable.onInteract();
  }
);

// Override playerController's bindEvents to also open chat on T / Enter
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyT' || (e.code === 'Enter' && !hud.isChatOpen())) {
    hud.toggleChat();
  }
});

// ==================== QUICK JUMP ====================
const teleportSelect = document.getElementById('teleport-select');
teleportSelect.addEventListener('change', () => {
  const key = teleportSelect.value;
  if (key && TELEPORT_POINTS[key]) {
    const tp = TELEPORT_POINTS[key];
    controller.teleport(tp.x, tp.y, tp.z, tp.yaw);
  }
  teleportSelect.value = '';
  teleportSelect.blur();
});

// ==================== JOIN SCREEN ====================
const joinOverlay = document.getElementById('join-overlay');
let selectedHouse = 'aravali';

document.querySelectorAll('.house-btn').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.house-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    selectedHouse = b.dataset.house;
  });
});

document.getElementById('btn-enter').addEventListener('click', () => {
  const name = document.getElementById('join-name').value.trim() || 'Student';
  joinOverlay.classList.add('hidden');
  mp.connect({ name, house: selectedHouse });
  if (!isMobile) controller.lockPointer();
});

canvas.addEventListener('click', () => {
  if (!joinOverlay.classList.contains('hidden')) return;
  if (!hud.isModalOpen() && !isMobile) controller.lockPointer();
});

// ==================== RESIZE ====================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==================== MULTIPLAYER MOVE BROADCAST (delta-only @ 10Hz) ====================
let lastMoveSend = 0;
let lastSentState = { x: NaN, y: NaN, z: NaN, yaw: NaN, anim: '', heldItem: '' };

function maybebroadcastMove(now) {
  if (!mp.connected || now - lastMoveSend < 100) return;
  const anim = controller.isMoving ? (controller.sprinting ? 'sprint' : 'walk') : (seatedSeat ? 'sit' : 'idle');
  const yaw = controller.firstPerson ? controller.yaw : student.mesh.rotation.y;
  const heldItem = basketball.carrierId === 'local' ? 'basketball' : 'none';

  const moved =
    Math.abs(controller.position.x - lastSentState.x) > 0.02 ||
    Math.abs(controller.position.y - lastSentState.y) > 0.02 ||
    Math.abs(controller.position.z - lastSentState.z) > 0.02 ||
    Math.abs(yaw - lastSentState.yaw) > 0.02 ||
    anim !== lastSentState.anim ||
    heldItem !== lastSentState.heldItem;

  if (!moved) return;

  lastMoveSend = now;
  lastSentState = { x: controller.position.x, y: controller.position.y, z: controller.position.z, yaw, anim, heldItem };
  mp.sendMove(lastSentState);
}

// ==================== MAIN LOOP ====================
let lastTime = performance.now();
let fpsAcc = 0, fpsFrames = 0, currentFps = 60;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 0.5) { currentFps = Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }

  // Apply touch joystick to controller
  if (isMobile && touchControls.enabled) {
    const { dx, dy, active } = touchControls.joystick;
    controller.touchMove = active ? { x: dx, y: dy } : null;
    const lookDelta = touchControls.flushLook();
    controller.yaw += lookDelta.dYaw;
    controller.pitch = Math.max(-1.1, Math.min(0.85, controller.pitch + lookDelta.dPitch));
    if (touchControls.consumeButton('jump')) controller.requestJump = true;
    if (touchControls.consumeButton('interact')) {
      if (seatedSeat) seatSystem.stand();
      else if (nearestInteractable) nearestInteractable.onInteract();
    }
    if (touchControls.consumeButton('cam')) {
      controller.firstPerson = !controller.firstPerson;
      student.mesh.visible = !controller.firstPerson;
    }
    if (touchControls.consumeButton('chat')) hud.toggleChat();
  }

  const wasModalOpen = hud.isModalOpen();
  if (!wasModalOpen && !joinOverlay.classList.contains('hidden')) {
    // still on join screen
  } else {
    controller.paused = wasModalOpen || !joinOverlay.classList.contains('hidden');
    if (!seatedSeat) controller.update(dt);
  }

  basketball.tick(dt);
  if (basketball.carrierId === 'local') {
    basketball.carry(controller.position, controller.yaw);
    document.getElementById('hud-held-item').classList.remove('hidden');
  } else {
    document.getElementById('hud-held-item').classList.add('hidden');
  }

  updateFans(now * 0.001);
  remoteP.tick(dt);
  maybebroadcastMove(now);

  nearestInteractable = seatedSeat ? null : physics.findNearestInteractable(controller.position);
  touchControls.highlightInteract(!!nearestInteractable);

  if (hud) {
    hud.update(controller.position, controller.yaw, controller.firstPerson, nearestInteractable, currentFps, remoteP.players);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
