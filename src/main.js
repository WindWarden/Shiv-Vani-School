import * as THREE from 'three';
import { createMaterialLibrary } from './world/materials.js';
import { PhysicsWorld } from './world/physics.js';
import { buildCampusExterior } from './world/campusExterior.js';
import { buildCampusStructure } from './world/campusStructure.js';
import { buildRoomInteriors } from './world/roomInteriors.js';
import { createStudentCharacter } from './player/studentCharacter.js';
import { PlayerController } from './player/playerController.js';
import { TELEPORT_POINTS } from './world/campusData.js';
import { CampusHUD } from './ui/hud.js';
import { MultiplayerClient } from './net/multiplayerClient.js';
import { RemotePlayers } from './net/remotePlayers.js';
import { SeatSystem } from './systems/seatSystem.js';
import { Basketball, addInteriorLights } from './systems/interactiveObjects.js';
import { VolleyballSystem } from './systems/volleyballSystem.js';
import { StageVisitorBoard } from './systems/stageBoard.js';
import { AudioManager } from './systems/audioManager.js';
import { TouchControls } from './controls/touchControls.js';
import { InGamePhone } from './ui/phoneApp.js';

// ==================== RENDERER ====================
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bd0f5);
scene.fog = new THREE.Fog(0x9bd0f5, 65, 160);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 220);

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
const student = createStudentCharacter('aravali');
scene.add(student.mesh);

const remoteP = new RemotePlayers(scene, camera);

const mp = new MultiplayerClient({
  onWorldInit: (snap) => {
    hud?.setPlayerCount(snap.players.length);
    for (const p of snap.players) {
      if (p.id !== mp.selfId) remoteP.add(p);
    }
    for (const [seatId, pid] of Object.entries(snap.seats || {})) {
      seatSystem.markOccupied(seatId, pid);
    }
    if (snap.visitors) stageBoard.update(snap.visitors);
    if (snap.chatHistory) {
      for (const m of snap.chatHistory) hud?.addChatMsg(m);
    }
    basketball.applyServerUpdate(snap.basketball);
    volleyball.applyServerUpdate(snap.volleyball);
  },
  onPlayerJoined: (p) => {
    if (p.id !== mp.selfId) remoteP.add(p);
    hud?.setPlayerCount(remoteP.players.size + 1);
  },
  onPlayerMoved: (d) => remoteP.update(d),
  onPlayerLeft: (d) => {
    remoteP.remove(d.id);
    hud?.setPlayerCount(remoteP.players.size + 1);
  },
  onVisitorsUpdated: (v) => stageBoard.update(v),
  onSeatClaimed: (d) => seatSystem.markOccupied(d.seatId, d.playerId),
  onSeatReleased: (d) => seatSystem.markReleased(d.seatId),
  onSeatDenied: () => hud?.addChatMsg({ system: true, text: 'Seat already occupied!' }),
  onBasketballUpdated: (d) => basketball.applyServerUpdate(d),
  onVolleyballUpdated: (d) => volleyball.applyServerUpdate(d),
  onChatMessage: (m) => {
    hud?.addChatMsg(m);
    if (!m.system && m.text) {
      if (m.id === mp.selfId) student.showChatBubble(m.text);
      else remoteP.showBubble(m.id, m.text);
    }
  }
});

const basketball = new Basketball(scene, physics, matLib, audio, (st) => mp.sendBasketballUpdate(st));
let localPlayerName = 'You';
const volleyball = new VolleyballSystem(scene, physics, matLib, audio, {
  onStateChange: (st) => mp.sendVolleyballUpdate(st),
  onTeamAction: (act) => mp.sendVolleyballTeam(act),
  onLocalHit: () => student.triggerHitAnim(),
  getSelfId: () => mp.selfId || 'local',
  getSelfName: () => localPlayerName
});
const stageBoard = new StageVisitorBoard(scene, physics, onInteractModal);

// ==================== SEAT SYSTEM ====================
let seatedSeat = null;
const seatSystem = new SeatSystem(
  physics,
  (seat) => {
    seatedSeat = seat;
    controller.paused = true;
    controller.position.set(seat.x, seat.y - 0.44, seat.z);
    student.mesh.position.copy(controller.position);
    student.mesh.rotation.y = seat.yaw;
    document.getElementById('stand-btn').classList.remove('hidden');
    document.getElementById('interact-prompt').classList.add('hidden');
    mp.sendSeatClaim(seat.id);
    seatSystem.markOccupied(seat.id, 'local');
  },
  (seat, prevId) => {
    seatedSeat = null;
    controller.paused = false;
    controller.position.set(seat.x + 0.6, seat.y - 0.44, seat.z + 0.6);
    document.getElementById('stand-btn').classList.add('hidden');
    mp.sendSeatRelease(prevId);
    seatSystem.markReleased(prevId);
  }
);
document.getElementById('stand-btn').addEventListener('click', () => seatSystem.stand());

// ==================== HUD, PHONE & TOUCH CONTROLS ====================
const isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth < 768;
const touchControls = new TouchControls(document.getElementById('app'), isMobile);

hud = new CampusHUD((x, y, z, yaw) => controller.teleport(x, y, z, yaw));
hud._chatSendFn = (text) => mp.sendChat(text);

const phone = new InGamePhone(scene, renderer, {
  onOpenMap: () => hud.toggleMinimap(true),
  onOpenDirectory: () => hud.toggleDirectory(true),
  onOpenChat: () => hud.toggleChat(true),
  onGraphicsChange: (quality) => {
    if (quality === 'low') {
      renderer.setPixelRatio(1.0);
      renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      renderer.shadowMap.enabled = true;
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true;
    }
  }
});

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
    if (nearestInteractable) {
      if (nearestInteractable.id === 'BASKETBALL' && basketball.carrierId === 'local') {
        student.triggerHitAnim();
      }
      nearestInteractable.onInteract();
    }
  }
);

// Top-left Roblox-style buttons & shortcuts
document.getElementById('btn-chat-toggle').addEventListener('click', () => hud.toggleChat());
document.getElementById('btn-phone-toggle').addEventListener('click', () => phone.toggle());
document.getElementById('btn-touch-toggle').addEventListener('click', () => {
  touchControls.setEnabled(!touchControls.enabled);
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.code === 'KeyT' || (e.code === 'Enter' && !hud.isChatOpen() && joinOverlay.classList.contains('hidden'))) {
    hud.toggleChat();
  } else if (e.code === 'KeyP' && joinOverlay.classList.contains('hidden')) {
    phone.toggle();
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
let selectedGender = 'boy';

document.querySelectorAll('.gender-btn').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.gender-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    selectedGender = b.dataset.gender;
  });
});

document.querySelectorAll('.house-btn').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.house-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    selectedHouse = b.dataset.house;
  });
});

document.getElementById('btn-enter').addEventListener('click', () => {
  const name = document.getElementById('join-name').value.trim() || 'Student';
  localPlayerName = name;
  student.setProfile(selectedHouse, selectedGender);
  joinOverlay.classList.add('hidden');
  mp.connect({ name, house: selectedHouse, gender: selectedGender });
  if (!isMobile) controller.lockPointer();
});

canvas.addEventListener('click', () => {
  if (!joinOverlay.classList.contains('hidden')) return;
  if (document.activeElement?.tagName === 'INPUT') return;
  if (!hud.isModalOpen() && !volleyball.isTeamModalOpen() && !isMobile) controller.lockPointer();
});

function handleViewportResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w <= 0 || h <= 0) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => {
  handleViewportResize();
  setTimeout(handleViewportResize, 120);
});

// ==================== MULTIPLAYER DELTA SYNC (15 Hz) ====================
let lastMoveSend = 0;
let lastSent = { x: NaN, y: NaN, z: NaN, yaw: NaN, anim: '', heldItem: '' };

function maybeBroadcastMove(now) {
  if (!mp.connected || now - lastMoveSend < 66) return;
  const anim = seatedSeat ? 'sit' : (!controller.grounded ? 'jump' : (controller.isMoving ? (controller.sprinting ? 'sprint' : 'walk') : 'idle'));
  const yaw = controller.firstPerson ? controller.yaw : student.mesh.rotation.y;
  const heldItem = basketball.carrierId === 'local' ? 'basketball' : 'none';

  const changed =
    Math.abs(controller.position.x - lastSent.x) > 0.02 ||
    Math.abs(controller.position.y - lastSent.y) > 0.02 ||
    Math.abs(controller.position.z - lastSent.z) > 0.02 ||
    Math.abs(yaw - lastSent.yaw) > 0.02 ||
    anim !== lastSent.anim ||
    heldItem !== lastSent.heldItem;

  if (!changed) return;
  lastMoveSend = now;
  lastSent = { x: controller.position.x, y: controller.position.y, z: controller.position.z, yaw, anim, heldItem };
  mp.sendMove(lastSent);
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

  if (touchControls.enabled) {
    const { dx, dy, active } = touchControls.joystick;
    controller.touchMove = active ? { x: dx, y: dy } : null;
    controller.touchSprintLocked = touchControls.sprintLocked;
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
  }

  const blockingModal = hud.isModalOpen() || volleyball.isTeamModalOpen() || !joinOverlay.classList.contains('hidden');
  controller.paused = blockingModal;
  if (!seatedSeat) {
    controller.update(dt);
  } else {
    student.animate(dt, 0, 'sit');
  }

  basketball.tick(dt);
  if (basketball.carrierId === 'local') {
    basketball.carry(controller.position, controller.yaw);
    document.getElementById('hud-held-item').classList.remove('hidden');
  } else {
    document.getElementById('hud-held-item').classList.add('hidden');
  }

  volleyball.tick(dt);
  updateFans(now * 0.001);
  remoteP.tick(dt);
  maybeBroadcastMove(now);

  nearestInteractable = seatedSeat ? null : physics.findNearestInteractable(controller.position);
  touchControls.highlightInteract(!!nearestInteractable);

  hud.update(controller.position, controller.yaw, controller.firstPerson, nearestInteractable, currentFps, remoteP.players);
  phone.updateCameraFeed(now, controller.position, controller.yaw, controller.pitch, student.mesh);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
