import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y } from '../world/campusData.js';

export class UniquePowersSystem {
  constructor(scene, physics, audio, particlePool, mpClient, onBanner, onAwardXp) {
    this.scene = scene;
    this.physics = physics;
    this.audio = audio;
    this.particlePool = particlePool;
    this.mpClient = mpClient;
    this.onBanner = onBanner;
    this.onAwardXp = onAwardXp;

    this.root = new THREE.Group();
    scene.add(this.root);

    // 1. Playable Ghost Possession
    this.isGhost = false;
    this.ghostTimer = 0;

    // 2. Size-Changer Chamber (0.35x Ant, 1.0x Normal, 2.5x Titan)
    this.playerScale = 1.0;

    // 3. PT Sir / Principal Disguise
    this.disguise = null; // null | 'pt_sir' | 'principal'

    // 4. 1981 Time-Freeze Pocket Watch
    this.timeWatchUnlocked = false;
    this.timeFreezeTimer = 0;

    // 5. Mirror Dimension Rift
    this.mirrorMode = false;

    // 6. ISRO Mini-Rocket
    this.fuelCells = new Set();
    this.rocketState = 'idle'; // 'idle' | 'countdown' | 'launched'
    this.rocketTimer = 0;

    // 9. Toxic Chemistry Potion
    this.toxicTimer = 0;

    this._buildSizeChamber();
    this._buildDisguiseLockers();
    this._buildMirrorRift();
    this._buildIsroRocket();
    this._buildLaserRave();
    this._buildToxicBeaker();
    this._buildHologramScreen();
  }

  enterGhostMode() {
    this.isGhost = true;
    this.ghostTimer = 45.0;
    this.onBanner?.('👻 GHOST POSSESSION (45s)', 'You are a Ghost! Phase through closed doors & spook friends (touch Courtyard to cure)!');
  }

  activateTimeFreeze() {
    if (!this.timeWatchUnlocked) return false;
    this.timeFreezeTimer = 8.0;
    this.audio?.playPaChime();
    this.onBanner?.('⏱️ 1981 TIME FREEZE (8s)', 'All NPCs, Bus & Sports frozen in time!');
    return true;
  }

  _buildSizeChamber() {
    const phy = CAMPUS_ROOMS.find((r) => r.labType === 'physics' || /physics/i.test(r.name));
    if (!phy) return;
    const cx = (phy.bounds.x1 + phy.bounds.x2) * 0.5 - 1.5;
    const cy = FLOOR_Y[phy.floor];
    const cz = (phy.bounds.z1 + phy.bounds.z2) * 0.5;
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 2.2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    pod.position.set(cx, cy + 1.1, cz);
    this.root.add(pod);

    this.physics.addInteractable({
      id: 'SIZE-CHANGER-CHAMBER',
      x: cx, y: cy, z: cz,
      radius: 2.2,
      label: 'Size-Changer Chamber (Ant 0.35x / Titan 2.5x)',
      onInteract: () => {
        if (this.playerScale === 1.0) this.playerScale = 0.35;
        else if (this.playerScale < 0.5) this.playerScale = 2.5;
        else this.playerScale = 1.0;
        this.audio?.playBubble();
        const tag = this.playerScale < 0.5 ? 'TINY ANT (0.35x)' : (this.playerScale > 1.5 ? 'TITAN GIANT (2.5x)' : 'NORMAL SIZE (1.0x)');
        this.onBanner?.('🔬 SIZE CHANGER', `Mode: ${tag}`);
      }
    });
  }

  _buildDisguiseLockers() {
    this.physics.addInteractable({
      id: 'DISGUISE-PT-SIR',
      x: 5.5, y: 0, z: 20.5,
      radius: 2.4,
      label: 'Equip PT Sir Tracksuit & Whistle (Arrest Friends!)',
      onInteract: () => {
        this.disguise = this.disguise === 'pt_sir' ? null : 'pt_sir';
        this.audio?.playWhistle();
        this.onBanner?.('🕵️ DISGUISE', this.disguise ? 'Equipped PT Sir Tracksuit! Press E near friends to send them to Detention!' : 'Disguise removed.');
      }
    });
    this.physics.addInteractable({
      id: 'DISGUISE-PRINCIPAL',
      x: -2.2, y: 0, z: 18.2,
      radius: 2.2,
      label: 'Equip Principal Blazer (Detention Authority!)',
      onInteract: () => {
        this.disguise = this.disguise === 'principal' ? null : 'principal';
        this.audio?.playSwitchClick();
        this.onBanner?.('🕵️ DISGUISE', this.disguise ? 'Equipped Principal Blazer!' : 'Disguise removed.');
      }
    });
  }

  _buildMirrorRift() {
    this._riftMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.16, 10, 20),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    this._riftMesh.position.set(-4.5, 2.2, 13.5);
    this._riftMesh.visible = false;
    this.root.add(this._riftMesh);

    this.physics.addInteractable({
      id: 'MIRROR-RIFT-PORTAL',
      x: -4.5, y: 0.95, z: 13.5,
      radius: 2.5,
      label: 'Enter Stranger Mirror Dimension Rift (Night)',
      onInteract: () => {
        this.mirrorMode = !this.mirrorMode;
        this.audio?.playJumpscare();
        this.onBanner?.(this.mirrorMode ? '🌀 MIRROR DIMENSION' : 'RETURNED TO CAMPUS', this.mirrorMode ? 'Ash & Low-Gravity Mirror World!' : 'Back to normal reality.');
      }
    });
  }

  _buildIsroRocket() {
    // 2 Fuel Cells in Chemistry & Physics Labs
    const chem = CAMPUS_ROOMS.find((r) => r.labType === 'chemistry');
    const phy = CAMPUS_ROOMS.find((r) => r.labType === 'physics');
    const fMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.8 });

    if (chem) {
      const cx = (chem.bounds.x1 + chem.bounds.x2) * 0.5 - 1.5;
      const cz = (chem.bounds.z1 + chem.bounds.z2) * 0.5 + 1.2;
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 10), fMat);
      cell.position.set(cx, FLOOR_Y[chem.floor] + 1.1, cz);
      this.root.add(cell);
      this.physics.addInteractable({
        id: 'FUEL-CELL-CHEM', x: cx, y: FLOOR_Y[chem.floor], z: cz, radius: 2.2,
        label: 'Collect ISRO Rocket Fuel Cell #1',
        onInteract: () => {
          this.fuelCells.add('chem');
          cell.visible = false;
          this.audio?.playChatDing();
          this.onBanner?.('🚀 FUEL CELL', `Collected ${this.fuelCells.size}/2 Rocket Fuel Cells!`);
        }
      });
    }
    if (phy) {
      const cx = (phy.bounds.x1 + phy.bounds.x2) * 0.5 + 1.5;
      const cz = (phy.bounds.z1 + phy.bounds.z2) * 0.5 + 1.2;
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 10), fMat);
      cell.position.set(cx, FLOOR_Y[phy.floor] + 1.1, cz);
      this.root.add(cell);
      this.physics.addInteractable({
        id: 'FUEL-CELL-PHY', x: cx, y: FLOOR_Y[phy.floor], z: cz, radius: 2.2,
        label: 'Collect ISRO Rocket Fuel Cell #2',
        onInteract: () => {
          this.fuelCells.add('phy');
          cell.visible = false;
          this.audio?.playChatDing();
          this.onBanner?.('🚀 FUEL CELL', `Collected ${this.fuelCells.size}/2 Rocket Fuel Cells!`);
        }
      });
    }

    // Rooftop ISRO Rocket & Launchpad
    this._rocket = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    body.position.y = 1.1;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.75, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 })
    );
    cone.position.y = 2.55;
    this._rocket.add(body, cone);
    this._rocket.position.set(-12, 16.8, -18);
    this.root.add(this._rocket);

    this.physics.addInteractable({
      id: 'ISRO-ROCKET-PAD',
      x: -12, y: 16.8, z: -18,
      radius: 3.0,
      label: 'Launch Rooftop ISRO Mini-Rocket!',
      onInteract: () => {
        if (this.rocketState !== 'idle') return;
        this.mpClient?.sendRocketLaunch();
        this.triggerRocketLaunch();
      }
    });
  }

  triggerRocketLaunch() {
    if (this.rocketState !== 'idle') return;
    this.rocketState = 'countdown';
    this.rocketTimer = 5.0;
    this.onBanner?.('🚀 ISRO LAUNCHPAD', 'T-Minus 5 Seconds to Liftoff!');
  }

  _buildLaserRave() {
    this._lasers = [];
    const cols = [0xec4899, 0x38bdf8, 0x22c55e, 0xa855f7];
    for (let i = 0; i < 4; i++) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.45, 36, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      beam.position.set(-6 + i * 4, 19, 13);
      beam.visible = false;
      this.root.add(beam);
      this._lasers.push(beam);
    }
  }

  _buildToxicBeaker() {
    const chem = CAMPUS_ROOMS.find((r) => r.labType === 'chemistry');
    if (!chem) return;
    const cx = (chem.bounds.x1 + chem.bounds.x2) * 0.5;
    const cz = (chem.bounds.z1 + chem.bounds.z2) * 0.5 - 1.2;
    const beaker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.3, 10),
      new THREE.MeshBasicMaterial({ color: 0xa3e635 })
    );
    beaker.position.set(cx, FLOOR_Y[chem.floor] + 1.15, cz);
    this.root.add(beaker);
    this.physics.addInteractable({
      id: 'TOXIC-POTION-BEAKER',
      x: cx, y: FLOOR_Y[chem.floor], z: cz,
      radius: 2.3,
      label: 'Drink Mystery Toxic Potion (Zero-G + Rainbow!)',
      onInteract: () => {
        this.toxicTimer = 20.0;
        this.audio?.playFizz();
        this.onBanner?.('🧪 TOXIC POTION', '20s Zero-Gravity + Rainbow Vision!');
      }
    });
  }

  _buildHologramScreen() {
    this._holoCanvas = document.createElement('canvas');
    this._holoCanvas.width = 512;
    this._holoCanvas.height = 256;
    this._holoCtx = this._holoCanvas.getContext('2d');
    this._holoTex = new THREE.CanvasTexture(this._holoCanvas);
    this._holoTex.colorSpace = THREE.SRGBColorSpace;

    const holo = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 3.0),
      new THREE.MeshBasicMaterial({ map: this._holoTex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
    );
    holo.position.set(0, 5.2, 12.8);
    this.root.add(holo);
    this._holoLastDraw = 0;
  }

  tick(dt, timeSec, controller, playerChar, nightFactor, djMode, electionWinner, fightAlert, remotePlayersMap) {
    // 1. Ghost Possession timer & auto-cure in Courtyard sunlight
    if (this.isGhost) {
      this.ghostTimer -= dt;
      const inCourtyardDay = nightFactor < 0.45 && Math.abs(controller.position.x) < 12 && Math.abs(controller.position.z) < 10;
      if (this.ghostTimer <= 0 || inCourtyardDay) {
        this.isGhost = false;
        this.onBanner?.('✨ CURED!', 'You returned to human form!');
      }
    }
    playerChar?.setGhostMode(this.isGhost);
    playerChar?.setScale(this.playerScale);
    playerChar?.setDisguise(this.disguise);

    // 2. Time Freeze
    if (this.timeFreezeTimer > 0) this.timeFreezeTimer = Math.max(0, this.timeFreezeTimer - dt);
    document.getElementById('timefreeze-overlay')?.classList.toggle('hidden', this.timeFreezeTimer <= 0);

    // 3. Mirror Dimension Rift visibility & overlay
    this._riftMesh.visible = nightFactor > 0.45;
    this._riftMesh.rotation.z = timeSec * 1.6;
    document.getElementById('mirror-overlay')?.classList.toggle('hidden', !this.mirrorMode);

    // 4. ISRO Mini-Rocket Launch
    if (this.rocketState === 'countdown') {
      this.rocketTimer -= dt;
      if (this.rocketTimer <= 0) {
        this.rocketState = 'launched';
        this.rocketTimer = 8.0;
        this.audio?.playRocketThrust();
        this.onBanner?.('🚀 LIFTOFF!', 'ISRO Student Rocket launched into orbit!');
        this.onAwardXp?.(35, 20);
      }
    } else if (this.rocketState === 'launched') {
      this.rocketTimer -= dt;
      this._rocket.position.y += 18 * dt;
      if (Math.random() < 0.45) {
        this.particlePool?.burstChemSmoke(this._rocket.position.x, this._rocket.position.y - 0.5, this._rocket.position.z);
      }
      if (this.rocketTimer <= 0) {
        this.rocketState = 'idle';
        this._rocket.position.set(-12, 16.8, -18);
      }
    }

    // 5. Sky-Piercing Laser Rave
    for (let i = 0; i < this._lasers.length; i++) {
      const b = this._lasers[i];
      b.visible = djMode || nightFactor > 0.45;
      if (b.visible) {
        b.rotation.z = Math.sin(timeSec * 1.9 + i) * 0.55;
        b.rotation.x = Math.cos(timeSec * 1.4 + i) * 0.45;
      }
    }

    // 6. Toxic Potion Rainbow Overlay
    if (this.toxicTimer > 0) this.toxicTimer = Math.max(0, this.toxicTimer - dt);
    document.getElementById('rainbow-overlay')?.classList.toggle('hidden', this.toxicTimer <= 0);

    // 7. Giant Hologram Broadcast Screen (throttled 2 Hz)
    if (timeSec - this._holoLastDraw > 0.5) {
      this._holoLastDraw = timeSec;
      const ctx = this._holoCtx;
      ctx.clearRect(0, 0, 512, 256);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 504, 248);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 22px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('SHIV VANI LIVE HOLOGRAM BROADCAST', 256, 36);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 18px Arial';
      ctx.fillText(`Head Leader: ${electionWinner || 'Vote at Stage EVM!'}`, 256, 82);
      ctx.fillStyle = fightAlert?.active ? '#fb923c' : '#4ade80';
      ctx.fillText(fightAlert?.active ? '⚠️ LIVE FIGHT IN GROUND WASHROOM!' : 'Campus Status: Peaceful', 256, 128);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '16px Arial';
      ctx.fillText(`Online Students: ${(remotePlayersMap?.size || 0) + 1}`, 256, 174);
      this._holoTex.needsUpdate = true;
    }
  }
}
