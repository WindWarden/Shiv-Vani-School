import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y } from '../world/campusData.js';

export class SpecialFeatures {
  constructor(scene, camera, physics, audio, onBanner, onAwardXp) {
    this.scene = scene;
    this.camera = camera;
    this.physics = physics;
    this.audio = audio;
    this.onBanner = onBanner;
    this.onAwardXp = onAwardXp;

    this.root = new THREE.Group();
    scene.add(this.root);

    // 1. FPV Recon Drone state
    this.droneActive = false;
    this.dronePos = new THREE.Vector3();
    this.droneYaw = 0;
    this.dronePitch = 0;
    this.droneBattery = 100;
    this._droneLook = new THREE.Vector3();

    // 2. School Lockdown & Fuse-Box Escape state
    this.lockdownActive = false;
    this.lockdownTimer = 0;
    this.fixedFuses = new Set();
    this._pulseTimer = 0;

    // 3. Planetarium state
    this.planetariumOn = false;

    // 4. 1981 Cassette state
    this.sepiaTimer = 0;
    this.collectedTapes = new Set();

    // 5. Bunking Class Suspicion
    this.suspicion = 0; // 0..100

    this._buildDrone();
    this._buildLockdown();
    this._buildPlanetarium();
    this._buildCassettes();
  }

  _buildDrone() {
    this._droneMesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6, roughness: 0.25 })
    );
    const camLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    camLens.position.set(0, 0, -0.13);
    this._droneMesh.add(body, camLens);
    this._droneMesh.visible = false;
    this.root.add(this._droneMesh);

    const fs = CAMPUS_ROOMS.find((r) => r.labType === 'futureskill' || /future skill/i.test(r.name));
    if (fs) {
      const cx = (fs.bounds.x1 + fs.bounds.x2) * 0.5;
      const cz = (fs.bounds.z1 + fs.bounds.z2) * 0.5;
      this.physics.addInteractable({
        id: 'FPV-DRONE-DOCK',
        x: cx, y: FLOOR_Y[fs.floor], z: cz,
        radius: 2.6,
        label: 'Deploy Future Skill Lab FPV Recon Drone',
        onInteract: () => this.toggleDrone(new THREE.Vector3(cx, FLOOR_Y[fs.floor] + 1.5, cz), 0)
      });
    }
  }

  toggleDrone(playerPos, yaw) {
    if (this.droneActive) {
      this.droneActive = false;
      this._droneMesh.visible = false;
      document.getElementById('drone-hud')?.classList.add('hidden');
      this.audio?.playSwitchClick();
      return false;
    }
    if (this.droneBattery < 10) {
      this.onBanner?.('DRONE LOW BATTERY', 'Wait a few seconds for drone battery to recharge!');
      return false;
    }
    this.droneActive = true;
    this.dronePos.set(playerPos.x, playerPos.y + 1.5, playerPos.z);
    this.droneYaw = yaw;
    this.dronePitch = 0;
    this._droneMesh.visible = true;
    document.getElementById('drone-hud')?.classList.remove('hidden');
    this.audio?.playBubble();
    return true;
  }

  _buildLockdown() {
    const shutMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.7, roughness: 0.35 });
    this._shutters = [];
    this._shutterColliders = [];

    for (const [sx, sz] of [[-7.5, 29.0], [-22.0, 29.0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.8, 0.28), shutMat);
      m.position.set(sx, 1.9, sz);
      m.visible = false;
      this.root.add(m);
      this._shutters.push(m);
      this._shutterColliders.push(this.physics.addBoxCollider(sx - 2.9, 0, sz - 0.2, sx + 2.9, 3.8, sz + 0.2, false));
    }

    // Lockdown trigger in Principal's Office
    const pRoom = CAMPUS_ROOMS.find((r) => r.id === 'PRINCIPAL' || /principal/i.test(r.name));
    if (pRoom) {
      const cx = (pRoom.bounds.x1 + pRoom.bounds.x2) * 0.5 - 1.0;
      const cz = (pRoom.bounds.z1 + pRoom.bounds.z2) * 0.5;
      this.physics.addInteractable({
        id: 'LOCKDOWN-TRIGGER',
        x: cx, y: 0, z: cz,
        radius: 2.5,
        label: 'Trigger School Lockdown & Fuse-Box Escape',
        onInteract: () => { if (!this.lockdownActive) this.startLockdown(); }
      });
    }

    // 3 Glowing Fuse Boxes across Floors 0, 1, 2
    const fuseSpots = [
      { id: 'fuse_0', x: -14.3, y: 0, z: -10.5, label: 'Ground West Corridor' },
      { id: 'fuse_1', x: 14.3, y: 4.2, z: -10.5, label: '1st Floor East Corridor' },
      { id: 'fuse_2', x: -14.3, y: 8.4, z: 8.5, label: '2nd Floor Science Wing' }
    ];
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.9 });
    this._fuses = fuseSpots.map((fs) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.34), fuseMat);
      box.position.set(fs.x, fs.y + 1.4, fs.z);
      this.root.add(box);
      this.physics.addInteractable({
        id: `FUSE-${fs.id}`,
        x: fs.x, y: fs.y, z: fs.z,
        radius: 2.4,
        label: `Restore Fuse Box (${fs.label})`,
        onInteract: () => {
          if (!this.lockdownActive || this.fixedFuses.has(fs.id)) return;
          this.fixedFuses.add(fs.id);
          this.audio?.playHoopScore();
          this.onAwardXp?.(15, 10);
          if (this.fixedFuses.size >= 3) {
            this.endLockdown(true);
          } else {
            this.onBanner?.('FUSE RESTORED', `${this.fixedFuses.size}/3 Fuse Boxes repaired!`);
          }
        }
      });
      return { ...fs, mesh: box };
    });
  }

  startLockdown() {
    this.lockdownActive = true;
    this.lockdownTimer = 180;
    this.fixedFuses.clear();
    for (const m of this._shutters) m.visible = true;
    for (const cIdx of this._shutterColliders) this.physics.colliders[cIdx].active = true;
    this.audio?.playJumpscare();
    this.onBanner?.('🚨 SCHOOL LOCKDOWN', 'Gates locked! Find & fix 3 Fuse Boxes in 3 minutes (Use Phone Thermal Pulse)!');
  }

  endLockdown(won) {
    this.lockdownActive = false;
    for (const m of this._shutters) m.visible = false;
    for (const cIdx of this._shutterColliders) this.physics.colliders[cIdx].active = false;
    document.getElementById('lockdown-hud')?.classList.add('hidden');
    if (won) {
      this.onAwardXp?.(50, 25);
      this.onBanner?.('⚡ POWER RESTORED!', 'Main & Back Gates unlocked! (+50 XP)');
    } else {
      this.onBanner?.('LOCKDOWN ENDED', 'Backup generators restored gate power.');
    }
  }

  pulseFuseBoxes() {
    this._pulseTimer = 8.0;
    if (!this.lockdownActive) {
      this.onBanner?.('THERMAL SCAN', 'No Lockdown active — all 3 Fuse Boxes nominal.');
      return;
    }
    const rem = this._fuses.filter((f) => !this.fixedFuses.has(f.id)).map((f) => f.label).join(', ');
    this.onBanner?.('⚡ THERMAL FUSE PULSE', `Remaining Fuse Boxes: ${rem}`);
  }

  _buildPlanetarium() {
    const aud = CAMPUS_ROOMS.find((r) => r.category === 'auditorium');
    if (!aud) return;
    const cx = (aud.bounds.x1 + aud.bounds.x2) * 0.5;
    const cy = FLOOR_Y[aud.floor];
    const cz = (aud.bounds.z1 + aud.bounds.z2) * 0.5;

    this._planetGroup = new THREE.Group();
    this._planetGroup.position.set(cx, cy + 3.2, cz);

    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    this._planetGroup.add(sun);

    this._planets = [];
    for (const [r, sz, col, spd] of [
      [1.1, 0.12, 0x38bdf8, 1.4],
      [1.7, 0.16, 0xef4444, 0.95],
      [2.4, 0.22, 0xf59e0b, 0.6],
      [3.1, 0.15, 0xa855f7, 0.4]
    ]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(sz, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
      this._planetGroup.add(p);
      this._planets.push({ mesh: p, r, spd });
    }

    this._planetGroup.visible = false;
    this.root.add(this._planetGroup);

    this.physics.addInteractable({
      id: 'AUD-PLANETARIUM',
      x: cx - 4.0, y: cy, z: cz,
      radius: 2.8,
      label: 'Toggle Night Sky Planetarium Projector',
      onInteract: () => {
        this.planetariumOn = !this.planetariumOn;
        this._planetGroup.visible = this.planetariumOn;
        this.audio?.playSwitchClick();
        if (this.planetariumOn) {
          this.onBanner?.('🌌 PLANETARIUM MODE', 'Solar System & Starry Dome active in Auditorium!');
        }
      }
    });
  }

  _buildCassettes() {
    const lore = [
      '1981 Tape #1: Shiv Vani Model Sr. Sec. School founded in Mahavir Enclave...',
      '1981 Tape #2: The Red Corner Staircase was built for Morning Assembly...',
      '1981 Tape #3: Chemistry Lab experiments echoed through 2nd floor halls...',
      '1981 Tape #4: Top-Floor Auditorium hosted the very first Annual Day...',
      '1981 Tape #5: Principal sealed the forgotten Basement Vent in 1981...'
    ];
    const spots = [
      { id: 'tape_1', x: -4.0, y: 8.4, z: 22.5 },
      { id: 'tape_2', x: -24.5, y: 8.4, z: -2.0 },
      { id: 'tape_3', x: 8.0, y: 12.6, z: 20.5 },
      { id: 'tape_4', x: -1.2, y: 0.0, z: 18.2 },
      { id: 'tape_5', x: 0.0, y: -4.5, z: -20.0 }
    ];
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.8 });
    this._tapes = spots.map((s, idx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), tapeMat);
      m.position.set(s.x, s.y + 1.05, s.z);
      this.root.add(m);
      this.physics.addInteractable({
        id: `TAPE-${s.id}`,
        x: s.x, y: s.y, z: s.z,
        radius: 2.2,
        label: `Play 1981 Time-Echo Cassette #${idx + 1}`,
        onInteract: () => {
          this.collectedTapes.add(s.id);
          this.sepiaTimer = 10.0;
          this.audio?.playPaChime();
          this.onAwardXp?.(20, 10);
          this.onBanner?.('📼 1981 TIME-ECHO', lore[idx]);
        }
      });
      return { ...s, mesh: m };
    });
  }

  tick(dt, timeSec, controller, input, suspRate = 0, isHidden = false) {
    // 1. FPV Recon Drone flight & battery
    if (this.droneActive) {
      this.droneBattery = Math.max(0, this.droneBattery - dt * 2.5);
      const speed = 9.0;
      const fx = -Math.sin(this.droneYaw);
      const fz = -Math.cos(this.droneYaw);
      const rx = Math.cos(this.droneYaw);
      const rz = -Math.sin(this.droneYaw);
      this.dronePos.x += (fx * (-input.z) + rx * input.x) * speed * dt;
      this.dronePos.z += (fz * (-input.z) + rz * input.x) * speed * dt;
      if (input.up) this.dronePos.y += 5.5 * dt;
      if (input.down) this.dronePos.y -= 5.5 * dt;
      this.dronePos.y = Math.max(0.4, Math.min(24, this.dronePos.y));

      this._droneMesh.position.copy(this.dronePos);
      this._droneMesh.rotation.y = this.droneYaw;
      this.camera.position.copy(this.dronePos);
      this._droneLook.set(
        this.dronePos.x - Math.sin(this.droneYaw) * Math.cos(this.dronePitch) * 5,
        this.dronePos.y + Math.sin(this.dronePitch) * 5,
        this.dronePos.z - Math.cos(this.droneYaw) * Math.cos(this.dronePitch) * 5
      );
      this.camera.lookAt(this._droneLook);

      const dist = controller ? this.dronePos.distanceTo(controller.position) : 0;
      const dHud = document.getElementById('drone-hud');
      if (dHud) dHud.textContent = `🛸 FPV DRONE • 🔋 ${Math.ceil(this.droneBattery)}% • 📡 ${Math.round(dist)}m/55m`;
      if (this.droneBattery <= 0 || dist > 55) {
        this.toggleDrone(controller?.position || this.dronePos, 0);
      }
    } else {
      this.droneBattery = Math.min(100, this.droneBattery + dt * 6.0);
    }

    // 2. Lockdown & Fuse Boxes
    if (this.lockdownActive) {
      this.lockdownTimer -= dt;
      const lHud = document.getElementById('lockdown-hud');
      if (lHud) {
        lHud.classList.remove('hidden');
        lHud.textContent = `🚨 LOCKDOWN: ${Math.max(0, Math.ceil(this.lockdownTimer))}s • Fuses: ${this.fixedFuses.size}/3`;
      }
      if (this.lockdownTimer <= 0) this.endLockdown(false);
    }
    if (this._pulseTimer > 0) this._pulseTimer -= dt;
    for (const f of this._fuses) {
      f.mesh.visible = !this.fixedFuses.has(f.id);
      if (f.mesh.visible) {
        f.mesh.scale.setScalar(this._pulseTimer > 0 ? 1.35 + Math.sin(timeSec * 10) * 0.25 : 1.0);
      }
    }

    // 3. Planetarium Solar System spin
    if (this.planetariumOn && this._planetGroup) {
      for (const pl of this._planets) {
        const a = timeSec * pl.spd;
        pl.mesh.position.set(Math.cos(a) * pl.r, Math.sin(a * 0.7) * 0.25, Math.sin(a) * pl.r);
      }
    }

    // 4. 1981 Sepia Retro Filter
    if (this.sepiaTimer > 0) this.sepiaTimer = Math.max(0, this.sepiaTimer - dt);
    document.getElementById('sepia-overlay')?.classList.toggle('hidden', this.sepiaTimer <= 0);
    for (const t of this._tapes) t.mesh.rotation.y = timeSec * 1.8;

    // 5. Bunking Class Suspicion Meter
    if (isHidden || suspRate <= 0) {
      this.suspicion = Math.max(0, this.suspicion - dt * 18);
    } else {
      this.suspicion = Math.min(100, this.suspicion + suspRate * 45 * dt);
    }
    const sEl = document.getElementById('suspicion-hud');
    if (sEl) {
      if (this.suspicion > 4) {
        sEl.classList.remove('hidden');
        sEl.textContent = this.suspicion > 70 ? `❗ BUNKING ALERT: ${Math.round(this.suspicion)}%` : `❓ Suspicion: ${Math.round(this.suspicion)}%`;
      } else {
        sEl.classList.add('hidden');
      }
    }
    if (this.suspicion >= 100) {
      this.suspicion = 0;
      return 'caught_bunking';
    }
    return null;
  }
}
