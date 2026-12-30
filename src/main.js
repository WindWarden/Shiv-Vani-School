import * as THREE from 'three';
import { createMaterialLibrary } from './world/materials.js';
import { PhysicsWorld } from './world/physics.js';
import { buildCampusExterior } from './world/campusExterior.js';
import { buildCampusStructure } from './world/campusStructure.js';
import { buildRoomInteriors } from './world/roomInteriors.js';
import { buildTeacherNPCs } from './world/teacherNpcs.js';
import { DayNightCycle } from './world/dayNightCycle.js';
import { NightHorrorSystem } from './world/nightHorror.js';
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
import { SmartboardOS } from './ui/smartboardOs.js';
import { ReceptionPC } from './ui/receptionPc.js';
import { BisleriDeliverySystem } from './systems/bisleriDelivery.js';
import { ParticlePool } from './systems/particlePool.js';
import { BusSystem } from './systems/busSystem.js';
import { RooftopSystem } from './systems/rooftopSystem.js';
import { WeatherSystem } from './systems/weatherSystem.js';
import { SandboxActivities, EMOTE_LIST } from './systems/sandboxActivities.js';
import { HotbarSystem } from './systems/hotbarSystem.js';
import { HighlightFeatures } from './systems/highlightFeatures.js';
import { LivingSchoolSystem } from './world/livingSchool.js';
import { GameModesSystem } from './systems/gameModes.js';
import { SpecialFeatures } from './systems/specialFeatures.js';
import { MiniGamesAndPuzzles } from './systems/miniGamesAndPuzzles.js';
import { UniquePowersSystem } from './systems/uniquePowers.js';

const isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth < 768;

// Clean up any stale Service Workers & auto cache-bust if server buildId changed
const CLIENT_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : null;

async function checkBuildVersionAndReload(serverBuildId) {
  if (!serverBuildId || !CLIENT_BUILD_ID || serverBuildId === CLIENT_BUILD_ID) return;
  if (sessionStorage.getItem('sv_reloaded_build') === serverBuildId) return;
  sessionStorage.setItem('sv_reloaded_build', serverBuildId);

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {}

  window.location.replace(window.location.pathname + '?v=' + encodeURIComponent(serverBuildId));
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const r of regs) r.unregister();
  }).catch(() => {});
}
fetch('/api/version', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => { if (d?.buildId) checkBuildVersionAndReload(d.buildId); })
  .catch(() => {});

// ==================== RENDERER ====================
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isMobile;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbae6fd, 0.0042);

// Rich procedural PMREM environment cubemap (Sky + Horizon + Sun + Ground Bounce) for AAA PBR reflections
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.HemisphereLight(0x7dd3fc, 0x475569, 1.5));
  const skyGeo = new THREE.SphereGeometry(12, 16, 12);
  const skyMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.BackSide });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide })
  );
  groundMesh.rotation.x = Math.PI / 2;
  groundMesh.position.y = -2.5;
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb })
  );
  sunDisc.position.set(6, 7, 5);
  envScene.add(skyMesh, groundMesh, sunDisc);
  const rt = pmrem.fromScene(envScene, 0.035);
  scene.environment = rt.texture;
  skyGeo.dispose(); skyMat.dispose();
  groundMesh.geometry.dispose(); groundMesh.material.dispose();
  sunDisc.geometry.dispose(); sunDisc.material.dispose();
  pmrem.dispose();
}

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 220);

const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 0.68);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
sunLight.position.set(34, 52, 28);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -34; sunLight.shadow.camera.right = 34;
sunLight.shadow.camera.top = 34; sunLight.shadow.camera.bottom = -34;
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 140;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);
const interiorAmbient = addInteriorLights(scene);

// ==================== DAY / NIGHT CYCLE & HORROR ====================
const dayNight = new DayNightCycle(scene, sunLight, hemiLight, interiorAmbient, renderer);
const matLib = createMaterialLibrary();
const audio = new AudioManager();
const physics = new PhysicsWorld();
const nightHorror = new NightHorrorSystem(scene, audio, physics);

let hud;
const onInteractModal = (info) => hud?.showModal(info);

const smartboardOS = new SmartboardOS(scene, renderer);
const receptionPC = new ReceptionPC(scene, renderer);
const bisleriDelivery = new BisleriDeliverySystem(scene);

const { group: extGroup, updateFlag } = buildCampusExterior(scene, matLib, physics, onInteractModal, dayNight, audio);
const { group: structGroup, updateCctvLeds } = buildCampusStructure(scene, matLib, physics, onInteractModal);
const { group: intGroup, updateFans, setRoomLight, updateRoomLights, updateFloorCulling } = buildRoomInteriors(
  scene,
  matLib,
  physics,
  onInteractModal,
  (roomId, on) => {
    audio.playSwitchClick();
    mp.sendLightToggle(roomId, on);
  },
  () => enterUnderground(),
  (room) => smartboardOS.open(room),
  () => receptionPC.open()
);
buildTeacherNPCs(scene, physics, onInteractModal);

// ==================== LAZY-LOADED UNDERGROUND HORROR SWAP ====================
let undergroundLevel = null;
let currentZone = 'school';
const transitionEl = document.getElementById('transition-overlay');

async function enterUnderground() {
  if (undergroundLevel) return;
  if (dayNight.nightFactor <= 0.45) {
    audio.playSwitchClick();
    onInteractModal({
      tag: 'LOCKED VENTILATION GRATE',
      title: 'Reception Wall Vent',
      body: '<p>Vent is bolted shut — strange scratching comes from inside at night...</p>'
    });
    return;
  }

  audio.playDoorSound(true);
  transitionEl?.classList.remove('hidden');
  controller.paused = true;

  const { UndergroundHorrorLevel } = await import('./world/undergroundHorror.js');
  setTimeout(() => {
    extGroup.visible = false;
    structGroup.visible = false;
    intGroup.visible = false;
    volleyball.ballMesh.visible = false;
    basketball.mesh.visible = false;

    undergroundLevel = new UndergroundHorrorLevel(scene, audio, {
      onExit: () => exitUnderground(false),
      onCaught: () => exitUnderground(true),
      onRelicFound: () => {
        document.getElementById('relic-badge')?.classList.remove('hidden');
        onInteractModal({
          tag: 'SECRET ACHIEVEMENT UNLOCKED',
          title: '1981 Relic Finder',
          body: '<p>You recovered the glowing <b>1981 School Relic</b> from the Principal\'s Underground Vault and escaped back to Reception!</p>'
        });
      }
    });

    currentZone = 'underground';
    controller.physics = undergroundLevel.physics;
    const sp = undergroundLevel.getSpawnPoint();
    controller.teleport(sp.x, sp.y, sp.z, sp.yaw);
    controller.paused = false;
    transitionEl?.classList.add('hidden');
  }, 850);
}

function exitUnderground(wasCaught = false) {
  if (!undergroundLevel) return;
  undergroundLevel.dispose();
  undergroundLevel = null;

  currentZone = 'school';
  extGroup.visible = true;
  structGroup.visible = true;
  intGroup.visible = true;
  volleyball.ballMesh.visible = true;
  basketball.mesh.visible = true;

  controller.physics = physics;
  controller.teleport(-1.25, 0, 19.6, Math.PI);

  if (wasCaught) {
    const jf = document.getElementById('jumpscare-flash');
    jf?.classList.remove('hidden');
    setTimeout(() => jf?.classList.add('hidden'), 650);
  }
}

// ==================== PLAYER & FLASHLIGHT ====================
const student = createStudentCharacter('aravali', 'boy');
scene.add(student.mesh);

const flashlight = new THREE.SpotLight(0xfffbeb, 0, 34, Math.PI / 5, 0.4, 1.2);
const flashTarget = new THREE.Object3D();
scene.add(flashlight, flashTarget);
flashlight.target = flashTarget;
let flashlightOn = false;

const toggleFlashlight = () => {
  flashlightOn = !flashlightOn;
  flashlight.intensity = flashlightOn ? 4.5 : 0;
  audio.playSwitchClick();
  return flashlightOn;
};

const remoteP = new RemotePlayers(scene, camera);

// ==================== MULTIPLAYER & ZERO-CACHE VERSION CHECK ====================
const mp = new MultiplayerClient({
  onWorldInit: (snap) => {
    if (snap.buildId) {
      checkBuildVersionAndReload(snap.buildId);
    }
    if (snap.cycleEpochMs) dayNight.setEpoch(snap.cycleEpochMs);
    if (snap.roomLights) {
      for (const [rid, on] of Object.entries(snap.roomLights)) setRoomLight(rid, on);
    }

    hud?.setPlayerCount(snap.players.length);
    for (const p of snap.players) {
      if (p.id !== mp.selfId) remoteP.add(p);
    }
    for (const [seatId, pid] of Object.entries(snap.seats || {})) {
      seatSystem.markOccupied(seatId, pid);
    }
    if (snap.visitors) stageBoard.update(snap.visitors);
    if (snap.schoolLogs) receptionPC.setLogs(snap.schoolLogs);
    if (snap.chatHistory) {
      for (const m of snap.chatHistory) hud?.addChatMsg(m);
    }
    basketball.applyServerUpdate(snap.basketball);
    volleyball.applyServerUpdate(snap.volleyball);
    if (snap.bus) busSystem.applyRemoteState(snap.bus);
    if (snap.djMode !== undefined) sandbox.setDjMode(snap.djMode);
    if (snap.weather) {
      weatherSystem.setMode(snap.weather);
      phone.setWeatherActive(snap.weather);
    }
    if (snap.ghostScores) {
      const list = Array.isArray(snap.ghostScores)
        ? snap.ghostScores
        : Object.entries(snap.ghostScores).map(([name, score]) => ({ name, score })).sort((a, b) => b.score - a.score);
      stageBoard.updateGhostScores(list);
    }
    if (snap.artStrokes) sandbox.applyArtStrokes(snap.artStrokes);
    if (snap.antiGravEndsAt) highlights.setAntiGrav(snap.antiGravEndsAt);
    if (snap.fireAlarm !== undefined) highlights.setFireAlarm(snap.fireAlarm);
    if (snap.polaroids) highlights.updatePolaroids(snap.polaroids);
    if (snap.hideSeek) gameModes.applyHideSeek(snap.hideSeek);
    if (snap.election) miniGames.election = snap.election;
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
  onLightUpdated: ({ roomId, on }) => setRoomLight(roomId, on),
  onVisitorsUpdated: (v) => stageBoard.update(v),
  onSchoolLog: (l) => receptionPC.addLog(l),
  onBisleriDispatched: () => bisleriDelivery.triggerDelivery(),
  onSeatClaimed: (d) => seatSystem.markOccupied(d.seatId, d.playerId),
  onSeatReleased: (d) => seatSystem.markReleased(d.seatId),
  onSeatDenied: () => hud?.addChatMsg({ system: true, text: 'Seat already occupied!' }),
  onBasketballUpdated: (d) => basketball.applyServerUpdate(d),
  onVolleyballUpdated: (d) => volleyball.applyServerUpdate(d),
  onBusUpdated: (b) => busSystem.applyRemoteState(b),
  onBusHorn: () => audio.playBusHorn(),
  onDjMode: ({ on }) => sandbox.setDjMode(on),
  onPaAnnounced: ({ speaker, text }) => sandbox.showPaAnnouncement(speaker, text),
  onFireworksLaunched: ({ x, y, z }) => {
    audio.playFireworkPop();
    particlePool.burstFirework(new THREE.Vector3(x, y, z));
  },
  onWeatherUpdated: ({ mode }) => {
    weatherSystem.setMode(mode);
    phone.setWeatherActive(mode);
  },
  onGhostScores: (scores) => {
    const list = Array.isArray(scores)
      ? scores
      : Object.entries(scores || {}).map(([name, score]) => ({ name, score })).sort((a, b) => b.score - a.score);
    stageBoard.updateGhostScores(list);
  },
  onArtDrawn: (st) => sandbox.drawArtStroke(st, true),
  onAntiGravUpdated: (d) => highlights.setAntiGrav(d.endsAt),
  onAlarmUpdated: (d) => {
    highlights.setFireAlarm(d.active);
    if (d.active) livingSchool.alertPtSir();
  },
  onPolaroidsUpdated: (list) => highlights.updatePolaroids(list),
  onBalloonThrown: () => {},
  onHideSeekUpdated: (hs) => gameModes.applyHideSeek(hs),
  onElectionUpdated: (el) => {
    miniGames.election = el;
    student.setSash(el?.winnerId === mp.selfId);
    if (el?.winnerName) sandbox.showPaAnnouncement('🗳️ HEAD LEADER ELECTED', `${el.winnerName} is now School Head Boy/Girl!`);
  },
  onDrillTriggered: () => {
    highlights.setFireAlarm(true);
    miniGames.drillShakeTimer = 6.0;
    livingSchool.triggerEvacuationDrill();
    sandbox.showPaAnnouncement('🚨 EVACUATION DRILL', 'Earthquake/Fire Drill! All students evacuate to Central Courtyard!');
  },
  onRocketLaunched: () => powers.triggerRocketLaunch(),
  onDisguiseDetained: ({ by }) => {
    controller.teleport(-1.2, 0, 18.2, 0);
    gameModes.startDetention();
    sandbox.showPaAnnouncement('🚨 DETENTION', `Caught by ${by}!`);
  },
  onChatMessage: (m) => {
    hud?.addChatMsg(m);
    if (!m.system && m.text) {
      audio.playChatDing();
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
const particlePool = new ParticlePool(scene);
const busSystem = new BusSystem(scene, audio, mp);
const rooftopSystem = new RooftopSystem(scene, camera, audio);
const weatherSystem = new WeatherSystem(scene, matLib, audio, sunLight);
const sandbox = new SandboxActivities(scene, physics, audio, particlePool, mp, onInteractModal, () => hud?.closeModal());
const highlights = new HighlightFeatures(scene, physics, audio, particlePool, mp, onInteractModal, () => hud?.closeModal());
const livingSchool = new LivingSchoolSystem(scene, audio, busSystem, (title, msg) => sandbox.showPaAnnouncement(title, msg), physics);
const gameModes = new GameModesSystem(mp, audio, onInteractModal, () => hud?.closeModal());
const special = new SpecialFeatures(scene, camera, physics, audio, (t, m) => sandbox.showPaAnnouncement(t, m), (x, c) => gameModes.award(x, c));
const miniGames = new MiniGamesAndPuzzles(scene, physics, audio, particlePool, mp, onInteractModal, () => hud?.closeModal(), (t, m) => sandbox.showPaAnnouncement(t, m), (x, c) => gameModes.award(x, c));
const powers = new UniquePowersSystem(scene, physics, audio, particlePool, mp, (t, m) => sandbox.showPaAnnouncement(t, m), (x, c) => gameModes.award(x, c));

miniGames.getCandidates = () => {
  const list = [{ id: mp.selfId || 'local', name: localPlayerName }];
  for (const [id, rp] of remoteP.players) list.push({ id, name: rp.name || 'Student' });
  return list;
};
miniGames.onEscapeDetention = () => {
  gameModes.detentionTimer = 0;
  controller.teleport(0, 0, 10.5, 0);
  sandbox.showPaAnnouncement('VENT ESCAPE!', 'Crawled out of Detention to the Courtyard!');
};
miniGames.onUnlockTimeWatch = () => {
  powers.timeWatchUnlocked = true;
  document.getElementById('btn-timewatch')?.classList.remove('hidden');
};
document.getElementById('btn-timewatch')?.addEventListener('click', () => powers.activateTimeFreeze());
document.getElementById('btn-tp-fight')?.addEventListener('click', () => {
  const fa = livingSchool.getFightAlert();
  if (fa) controller.teleport(fa.x, fa.y, fa.z, Math.PI);
});

// Evacuation Drill button inside Principal's Office
physics.addInteractable({
  id: 'EVAC-DRILL-SWITCH',
  x: -1.6, y: 0, z: 17.5,
  radius: 2.3,
  label: 'Trigger School Evacuation Drill',
  onInteract: () => {
    mp.sendDrillTrigger();
    highlights.setFireAlarm(true);
    miniGames.drillShakeTimer = 6.0;
    livingSchool.triggerEvacuationDrill();
  }
});

highlights.onAlarmTriggered = () => livingSchool.alertPtSir();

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

// ==================== EMOTE WHEEL, PAPER PLANE & BUS HORN ====================
const emoteWheelEl = document.getElementById('emote-wheel');
const toggleEmoteWheel = (force) => {
  const show = force !== undefined ? force : emoteWheelEl.classList.contains('hidden');
  emoteWheelEl.classList.toggle('hidden', !show);
};
EMOTE_LIST.forEach((em) => {
  const btn = document.createElement('button');
  btn.textContent = em.label;
  btn.style.cssText = 'padding:10px 8px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font-weight:700;font-size:13px;cursor:pointer;';
  btn.addEventListener('click', () => {
    sandbox.selectEmote(em.id);
    toggleEmoteWheel(false);
  });
  emoteWheelEl.appendChild(btn);
});

document.getElementById('btn-emote-toggle')?.addEventListener('click', () => toggleEmoteWheel());
document.getElementById('btn-plane-toggle')?.addEventListener('click', () => {
  sandbox.launchPaperPlane(controller.position, controller.yaw, controller.pitch);
});
document.getElementById('btn-bus-horn')?.addEventListener('click', () => {
  if (busSystem.localSeat === 'driver') busSystem.triggerHorn();
});

const hotbar = new HotbarSystem(audio);
document.getElementById('btn-modes-toggle')?.addEventListener('click', () => gameModes.openModal());

// Prevent mobile virtual keyboard flicker / camera drag when typing in inputs
document.addEventListener('touchstart', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') e.stopPropagation();
}, { capture: true, passive: true });

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
    e.stopPropagation();
    return;
  }
  if (controller.paused) return;
  if (e.code === 'Digit1') hotbar.selectSlot(0);
  else if (e.code === 'Digit2') hotbar.selectSlot(1);
  else if (e.code === 'Digit3') hotbar.selectSlot(2);
  else if (e.code === 'Digit4') hotbar.selectSlot(3);
  else if (e.code === 'Digit5') hotbar.selectSlot(4);
  else if (e.code === 'KeyQ') hotbar.useActiveItem({ controller, phone, sandbox, special, nightHorror, isNight: dayNight.nightFactor > 0.45, onAwardXp: (x, c) => gameModes.award(x, c) });
  else if (e.code === 'KeyB') {
    toggleEmoteWheel();
  } else if (e.code === 'KeyG') {
    const fa = livingSchool.getFightAlert();
    if (fa) controller.teleport(fa.x, fa.y, fa.z, Math.PI);
    else sandbox.launchPaperPlane(controller.position, controller.yaw, controller.pitch);
  } else if (e.code === 'KeyH' && busSystem.localSeat === 'driver') {
    busSystem.triggerHorn();
  }
});

// ==================== HUD, PHONE & TOUCH CONTROLS ====================
const touchControls = new TouchControls(document.getElementById('app'), isMobile);

hud = new CampusHUD((x, y, z, yaw) => controller.teleport(x, y, z, yaw));
hud._chatSendFn = (text) => mp.sendChat(text);

const phone = new InGamePhone(scene, renderer, {
  onOpenMap: () => hud.toggleMinimap(true),
  onOpenDirectory: () => hud.toggleDirectory(true),
  onOpenChat: () => hud.toggleChat(true),
  onToggleFlashlight: toggleFlashlight,
  onCameraSnap: () => audio.playCameraSnap(),
  onCallBisleri: () => {
    bisleriDelivery.triggerDelivery();
    mp.sendBisleriOrder();
  },
  onWeatherChange: (mode) => {
    weatherSystem.setMode(mode);
    mp.sendWeather(mode);
  },
  onLaunchFireworks: () => {
    const fx = (Math.random() - 0.5) * 14;
    const fz = (Math.random() - 0.5) * 12;
    const fy = 10 + Math.random() * 6;
    audio.playFireworkPop();
    particlePool.burstFirework(new THREE.Vector3(fx, fy, fz));
    mp.sendFireworks({ x: fx, y: fy, z: fz });
  },
  onPinPolaroid: (dataUrl) => {
    mp.sendPolaroidPin(dataUrl);
    gameModes.award(10, 5);
  },
  onSensitivityChange: (v) => { touchControls.sensitivity = v; },
  onThermalPulse: () => special.pulseFuseBoxes(),
  onGraphicsChange: (quality) => {
    if (quality === 'low') {
      renderer.setPixelRatio(1.0);
      renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      renderer.shadowMap.enabled = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2.0));
      renderer.shadowMap.enabled = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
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
    if (highlights.inLocker) { highlights.inLocker = null; student.mesh.visible = !controller.firstPerson; return; }
    if (rooftopSystem.telescopeActive) { rooftopSystem.toggleTelescope(false); return; }
    if (busSystem.localSeat) { busSystem.exitSeat(controller); return; }
    if (seatedSeat) { seatSystem.stand(); return; }
    if (powers.disguise) {
      for (const [pid, rp] of remoteP.players) {
        if (Math.hypot(rp.current.x - controller.position.x, rp.current.z - controller.position.z) < 2.4 &&
            Math.abs(rp.current.y - controller.position.y) < 2.0) {
          mp.sendDisguiseTag(pid);
          audio.playWhistle();
          gameModes.award(20, 10);
          return;
        }
      }
    }
    if (livingSchool.reportFight(controller.position)) {
      gameModes.award(25, 10);
      sandbox.showPaAnnouncement('REPORTED FIGHT', '+25 Discipline XP!');
      return;
    }
    const special = busSystem.getInteractPrompt(controller.position, controller.grounded) ||
      rooftopSystem.getInteractPrompt(controller.position);
    if (special) {
      if (special.type === 'bus_seat') busSystem.enterSeat(special.seat, mp.selfId);
      else if (special.type === 'telescope') rooftopSystem.toggleTelescope(true);
      else if (special.type === 'zipline') rooftopSystem.startZipline();
      return;
    }
    if (nearestInteractable) {
      if (nearestInteractable.id === 'BASKETBALL' && basketball.carrierId === 'local') {
        student.triggerHitAnim();
      } else if (nearestInteractable.id.startsWith('DOOR-')) {
        audio.playDoorSound(false);
      } else if (nearestInteractable.id === 'MAIN-GATE' || nearestInteractable.id === 'BREEZEWAY-SWING-GATE') {
        audio.playDoorSound(true);
      }
      nearestInteractable.onInteract();
    }
  }
);

document.getElementById('btn-chat-toggle').addEventListener('click', () => hud.toggleChat());
document.getElementById('btn-phone-toggle').addEventListener('click', () => phone.toggle());
document.getElementById('btn-touch-toggle').addEventListener('click', () => {
  touchControls.setEnabled(!touchControls.enabled);
});
const muteBtn = document.getElementById('btn-mute-toggle');
muteBtn?.addEventListener('click', () => {
  const muted = audio.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.code === 'KeyT' || (e.code === 'Enter' && !hud.isChatOpen() && joinOverlay.classList.contains('hidden'))) {
    hud.toggleChat();
  } else if (e.code === 'KeyP' && joinOverlay.classList.contains('hidden')) {
    phone.toggle();
  } else if (e.code === 'KeyF' && joinOverlay.classList.contains('hidden')) {
    toggleFlashlight();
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
  if (!hud.isModalOpen() && !volleyball.isTeamModalOpen() && !smartboardOS.isOpen && !receptionPC.isOpen && !isMobile) controller.lockPointer();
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
let lastSent = { x: NaN, y: NaN, z: NaN, yaw: NaN, anim: '', heldItem: '', zone: 'school', phoneOpen: false, flashlightOn: false, hasCrown: false, playerScale: 1, isGhost: false, disguise: null, isHeadLeader: false };

function maybeBroadcastMove(now) {
  if (!mp.connected || now - lastMoveSend < 66) return;
  const anim = (seatedSeat || busSystem.localSeat)
    ? 'sit'
    : (!controller.grounded ? 'jump' : (controller.isMoving ? (controller.sprinting ? 'sprint' : 'walk') : (phone.selfiePose || sandbox.activeEmote || 'idle')));
  const yaw = controller.firstPerson ? controller.yaw : student.mesh.rotation.y;
  const heldItem = basketball.carrierId === 'local' ? 'basketball' : 'none';
  const isHeadLeader = miniGames.election?.winnerId === mp.selfId;

  const changed =
    Math.abs(controller.position.x - lastSent.x) > 0.02 ||
    Math.abs(controller.position.y - lastSent.y) > 0.02 ||
    Math.abs(controller.position.z - lastSent.z) > 0.02 ||
    Math.abs(yaw - lastSent.yaw) > 0.02 ||
    anim !== lastSent.anim ||
    heldItem !== lastSent.heldItem ||
    currentZone !== lastSent.zone ||
    phone.isOpen !== lastSent.phoneOpen ||
    flashlightOn !== lastSent.flashlightOn ||
    sandbox.hasCrown !== lastSent.hasCrown ||
    powers.playerScale !== lastSent.playerScale ||
    powers.isGhost !== lastSent.isGhost ||
    powers.disguise !== lastSent.disguise ||
    isHeadLeader !== lastSent.isHeadLeader;

  if (!changed) return;
  lastMoveSend = now;
  lastSent = {
    x: controller.position.x, y: controller.position.y, z: controller.position.z, yaw, anim, heldItem,
    zone: currentZone, phoneOpen: phone.isOpen, flashlightOn, hasCrown: sandbox.hasCrown,
    playerScale: powers.playerScale, isGhost: powers.isGhost, disguise: powers.disguise, isHeadLeader
  };
  mp.sendMove(lastSent);
}

// ==================== MAIN LOOP ====================
let lastTime = performance.now();
let fpsAcc = 0, fpsFrames = 0, currentFps = 60;
let stepTimer = 0;
let wasGrounded = true;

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
    if (touchControls.consumeButton('useItem')) {
      hotbar.useActiveItem({ controller, phone, sandbox, special, nightHorror, isNight: dayNight.nightFactor > 0.45, onAwardXp: (x, c) => gameModes.award(x, c) });
    }
    if (touchControls.consumeButton('interact')) {
      if (special.droneActive) special.toggleDrone(controller.position, controller.yaw);
      else if (livingSchool.reportFight(controller.position)) { gameModes.award(25, 10); sandbox.showPaAnnouncement('REPORTED FIGHT', '+25 Discipline XP!'); }
      else if (highlights.inLocker) { highlights.inLocker = null; student.mesh.visible = !controller.firstPerson; }
      else if (rooftopSystem.telescopeActive) rooftopSystem.toggleTelescope(false);
      else if (busSystem.localSeat) busSystem.exitSeat(controller);
      else if (seatedSeat) seatSystem.stand();
      else {
        const sp = busSystem.getInteractPrompt(controller.position, controller.grounded) ||
          rooftopSystem.getInteractPrompt(controller.position);
        if (sp?.type === 'bus_seat') busSystem.enterSeat(sp.seat, mp.selfId);
        else if (sp?.type === 'telescope') rooftopSystem.toggleTelescope(true);
        else if (sp?.type === 'zipline') rooftopSystem.startZipline();
        else if (nearestInteractable) nearestInteractable.onInteract();
      }
    }
    if (touchControls.consumeButton('cam')) {
      controller.firstPerson = !controller.firstPerson;
      student.mesh.visible = !controller.firstPerson;
    }
  }

  const blockingModal = hud.isModalOpen() || volleyball.isTeamModalOpen() || smartboardOS.isOpen || receptionPC.isOpen || !joinOverlay.classList.contains('hidden');
  controller.paused = blockingModal;
  controller.skipMove = Boolean(busSystem.localSeat || rooftopSystem.ziplineProgress >= 0 || highlights.inLocker || special.droneActive);
  controller.gravityScale = (powers.mirrorMode || powers.toxicTimer > 0) ? 0.34 : highlights.getGravityScale();
  controller.speedMultiplier = sandbox.speedBuff * (powers.playerScale > 1.5 ? 1.35 : 1.0);
  controller.jumpMultiplier = sandbox.jumpBuff;
  controller.emoteOverride = phone.selfiePose || sandbox.activeEmote;

  if (special.droneActive) {
    if (touchControls.enabled) {
      const l = touchControls.flushLook();
      special.droneYaw += l.dYaw;
      special.dronePitch = Math.max(-1.0, Math.min(0.9, special.dronePitch + l.dPitch));
    } else {
      special.droneYaw = controller.yaw;
      special.dronePitch = controller.pitch;
    }
  } else if (!seatedSeat) {
    controller.update(dt);
    if (controller.isMoving || !controller.grounded) sandbox.activeEmote = null;
  } else {
    student.animate(dt, 0, 'sit');
  }

  // Bus driving / passenger seat sync & horn button visibility
  const busMoveInput = {
    move: {
      x: (controller.keys['KeyD'] || controller.keys['ArrowRight'] ? 1 : 0) - (controller.keys['KeyA'] || controller.keys['ArrowLeft'] ? 1 : 0) + (controller.touchMove ? controller.touchMove.x : 0),
      z: (controller.keys['KeyS'] || controller.keys['ArrowDown'] ? 1 : 0) - (controller.keys['KeyW'] || controller.keys['ArrowUp'] ? 1 : 0) + (controller.touchMove ? controller.touchMove.y : 0)
    }
  };
  busSystem.tick(dt, busMoveInput, controller, dayNight.nightFactor);
  document.getElementById('btn-bus-horn')?.classList.toggle('hidden', busSystem.localSeat !== 'driver');

  // Rooftop Telescope & Zipline
  rooftopSystem.tick(dt, controller);

  // Safety floor catch in Underground Horror Map
  if (currentZone === 'underground' && undergroundLevel && controller.position.y < -25) {
    const sp = undergroundLevel.getSpawnPoint();
    controller.teleport(sp.x, sp.y, sp.z, sp.yaw);
  }

  // Update 3D iPhone 18 Pro Max in hand & Flashlight beam
  student.setGearState(phone.isOpen, flashlightOn);

  // Update Flashlight SpotLight position & aim
  if (flashlightOn) {
    flashlight.position.set(controller.position.x, controller.position.y + 1.45, controller.position.z);
    flashTarget.position.set(
      controller.position.x - Math.sin(controller.yaw) * 8,
      controller.position.y + 1.2 + Math.sin(controller.pitch) * 6,
      controller.position.z - Math.cos(controller.yaw) * 8
    );
  }

  basketball.tick(dt);
  if (basketball.carrierId === 'local') {
    basketball.carry(controller.position, controller.yaw);
    document.getElementById('hud-held-item').classList.remove('hidden');
  } else {
    document.getElementById('hud-held-item').classList.add('hidden');
  }

  const timeSec = now * 0.001;
  const nowMs = Date.now();
  dayNight.update(nowMs);
  const sched = dayNight.getScheduleInfo(nowMs);
  const timeEl = document.getElementById('hud-school-time');
  if (timeEl) timeEl.textContent = `${sched.clockStr} • ${sched.label}`;

  if (currentZone === 'school') {
    updateFloorCulling(controller.position.y);
    updateRoomLights(controller.position, dayNight.nightFactor);
    const banishRes = nightHorror.update(dt, timeSec, dayNight.nightFactor, controller.position, controller.yaw, flashlightOn, Boolean(highlights.inLocker));
    if (banishRes?.banishedPos) {
      particlePool.burstGhostBanish(banishRes.banishedPos);
      audio.playHoopScore();
      mp.sendGhostBanished();
      gameModes.award(25, 10);
      sandbox.showPaAnnouncement('GHOST BANISHED!', '+10 Ghost Hunter Points & +25 XP!');
    }
    if (banishRes?.caught) {
      if (gameModes.nightSurvivalOn) gameModes.onGhostCaught(controller);
      else powers.enterGhostMode();
    }
    const frozen = powers.timeFreezeTimer > 0;
    livingSchool.timeFrozen = frozen;
    busSystem.timeFrozen = frozen;
    if (!frozen) {
      volleyball.tick(dt);
      bisleriDelivery.tick(dt);
    }
    highlights.tick(dt, timeSec, controller, student);
    miniGames.tick(dt, timeSec, special.dronePos, special.droneActive, camera);
    powers.tick(dt, timeSec, controller, student, dayNight.nightFactor, sandbox.djMode, miniGames.election?.winnerName, livingSchool.getFightAlert(), remoteP.players);
    const fa = livingSchool.getFightAlert();
    document.getElementById('fight-alert-bar')?.classList.toggle('hidden', !fa);
    const ptEvent = livingSchool.tick(dt, timeSec, dayNight.nightFactor, controller.position, Boolean(highlights.inLocker || busSystem.localSeat || powers.isGhost), sched);
    if (ptEvent === 'caught_detention') {
      controller.teleport(-1.2, 0, 18.2, 0);
      gameModes.startDetention();
    }
    updateFans(timeSec);
    updateFlag(timeSec);
    updateCctvLeds(timeSec);
  } else if (undergroundLevel) {
    undergroundLevel.tick(dt, timeSec, controller.position);
  }

  const droneInput = {
    x: (controller.keys['KeyD'] || controller.keys['ArrowRight'] ? 1 : 0) - (controller.keys['KeyA'] || controller.keys['ArrowLeft'] ? 1 : 0) + (controller.touchMove ? controller.touchMove.x : 0),
    z: (controller.keys['KeyS'] || controller.keys['ArrowDown'] ? 1 : 0) - (controller.keys['KeyW'] || controller.keys['ArrowUp'] ? 1 : 0) + (controller.touchMove ? controller.touchMove.y : 0),
    up: Boolean(controller.keys['Space']),
    down: Boolean(controller.keys['ShiftLeft'] || controller.keys['ShiftRight'])
  };
  const suspRate = currentZone === 'school' ? livingSchool.getSuspicionRate(controller.position, sched) : 0;
  const specEvt = special.tick(dt, timeSec, controller, droneInput, suspRate, Boolean(highlights.inLocker || seatedSeat));
  if (specEvt === 'caught_bunking') {
    controller.teleport(-1.2, 0, 18.2, 0);
    gameModes.startDetention();
  }
  gameModes.tick(dt, controller, remoteP.players, mp.selfId, dayNight.nightFactor > 0.45);
  document.getElementById('alarm-flash')?.classList.toggle('hidden', !highlights.fireAlarm);

  weatherSystem.tick(dt, controller.position, currentZone === 'underground');
  if (weatherSystem.lightningFlash > 0) {
    sunLight.intensity += weatherSystem.lightningFlash * 3.8;
  }
  particlePool.tick(dt);
  sandbox.tick(dt, timeSec, controller.position, currentZone, student);
  phone.updateRadar(nightHorror.getNearestGhostDistance(controller.position), dayNight.nightFactor > 0.45);

  const buffBadge = document.getElementById('buff-badge');
  if (buffBadge) {
    if (sandbox.buffTimer > 0) {
      buffBadge.textContent = `${sandbox.buffLabel} (${Math.ceil(sandbox.buffTimer)}s)`;
      buffBadge.classList.remove('hidden');
    } else {
      buffBadge.classList.add('hidden');
    }
  }

  // Surface-aware footsteps, landing thud, corridor echo & night horror drone
  const p = controller.position;
  const inCourtyard = currentZone === 'school' && p.x >= -14 && p.x <= 14 && p.z >= -12 && p.z <= 12 && p.y < 1.5;
  const isOutdoors = currentZone === 'school' && (inCourtyard || p.z > 29.2 || p.z < -29.2);
  const isIndoors = !isOutdoors;
  audio.setIndoors(isIndoors);
  audio.updateNightAmbiance(currentZone === 'underground' ? 1.0 : dayNight.nightFactor, dt);

  if (!wasGrounded && controller.grounded) audio.playLandThud(isIndoors);
  wasGrounded = controller.grounded;

  if (!seatedSeat && controller.isMoving && controller.grounded && !blockingModal) {
    stepTimer -= dt;
    if (stepTimer <= 0) {
      stepTimer = controller.sprinting ? 0.30 : 0.45;
      audio.playFootstep(isIndoors, controller.sprinting);
    }
  } else {
    stepTimer = 0.08;
  }

  remoteP.tick(dt, currentZone);
  maybeBroadcastMove(now);

  if (!window._lastInteractCheck || now - window._lastInteractCheck > 100) {
    window._lastInteractCheck = now;
    const specialPrompt = busSystem.getInteractPrompt(controller.position, controller.grounded) ||
      rooftopSystem.getInteractPrompt(controller.position);
    nearestInteractable = seatedSeat ? null : (specialPrompt ? { id: specialPrompt.type, label: specialPrompt.label } : controller.physics.findNearestInteractable(controller.position));
    touchControls.highlightInteract(!!nearestInteractable);
  }

  hud.update(controller.position, controller.yaw, controller.firstPerson, nearestInteractable, currentFps, remoteP.players, nightHorror.getActiveGhosts(), livingSchool.getFightAlert());
  phone.updateCameraFeed(now, controller.position, controller.yaw, controller.pitch, student.mesh);
  smartboardOS.tick(now);
  receptionPC.tick(now);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
