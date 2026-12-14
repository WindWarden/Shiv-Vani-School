import * as THREE from 'three';
import { PhysicsWorld } from './physics.js';

function makeChalkboardTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1610';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 28px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('ESTD. 1981 — DETENTION', 256, 86);
  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('DO NOT STAY AFTER DARK', 256, 145);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px Arial';
  ctx.fillText('THE PRINCIPAL SEES ALL', 256, 198);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class UndergroundHorrorLevel {
  constructor(scene, audio, { onExit, onCaught, onRelicFound }) {
    this.scene = scene;
    this.audio = audio;
    this.onExit = onExit;
    this.onCaught = onCaught;
    this.onRelicFound = onRelicFound;

    this.Y = -20; // Isolated underground elevation
    this.group = new THREE.Group();
    this.group.name = 'UndergroundHorror';
    this.physics = new PhysicsWorld(this.Y);

    this._disposables = { geos: [], mats: [], texs: [] };
    this._flickerLights = [];
    this._hbTimer = 0;
    this._clangTimer = 6;
    this._caught = false;

    this._buildLevel();
    scene.add(this.group);
  }

  _trackGeo(g) { this._disposables.geos.push(g); return g; }
  _trackMat(m) { this._disposables.mats.push(m); return m; }
  _trackTex(t) { this._disposables.texs.push(t); return t; }

  _addBox(w, h, d, x, y, z, mat, collider = true, rx = 0, rz = 0) {
    const geo = this._trackGeo(new THREE.BoxGeometry(w, h, d));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, this.Y + y, z);
    m.rotation.set(rx, 0, rz);
    this.group.add(m);
    if (collider) {
      this.physics.addBoxCollider(x - w * 0.5, this.Y + y - h * 0.5, z - d * 0.5, x + w * 0.5, this.Y + y + h * 0.5, z + d * 0.5);
    }
    return m;
  }

  _buildRoomBox(x1, z1, x2, z2, h, wallMat, floorMat, openN = false, openS = false) {
    const w = x2 - x1;
    const d = z2 - z1;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    // Thick watertight floor & ceiling
    this._addBox(w + 0.6, 0.6, d + 0.6, cx, -0.3, cz, floorMat, true);
    this.physics.addFloorSlab(x1 - 0.5, z1 - 0.5, x2 + 0.5, z2 + 0.5, this.Y);
    this._addBox(w + 0.6, 0.3, d + 0.6, cx, h + 0.15, cz, wallMat, false);
    // Thick solid West & East walls
    this._addBox(0.5, h + 0.6, d + 0.5, x1 - 0.25, h * 0.5, cz, wallMat, true);
    this._addBox(0.5, h + 0.6, d + 0.5, x2 + 0.25, h * 0.5, cz, wallMat, true);
    if (!openN) this._addBox(w + 0.5, h + 0.6, 0.5, cx, h * 0.5, z1 - 0.25, wallMat, true);
    if (!openS) this._addBox(w + 0.5, h + 0.6, 0.5, cx, h * 0.5, z2 + 0.25, wallMat, true);
  }

  _buildLevel() {
    const rustMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x3b271e, roughness: 0.85, metalness: 0.35 }));
    const darkConcrete = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.92 }));
    const wetFloor = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.16, metalness: 0.25 }));
    const pipeMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6, metalness: 0.55 }));
    const redGlowMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.3 }));
    const woodMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 }));

    // ZONE 1: Crawling Ventilation Shaft (X: -1.4..1.4, Z: -4..6)
    this._buildRoomBox(-1.4, -4, 1.4, 6, 2.2, rustMat, rustMat, false, true);
    // Exit Hatch / Ladder back to Reception (always works, even in daytime!)
    this._addBox(0.9, 1.8, 0.12, 0, 1.1, -3.7, pipeMat, false);
    this.physics.addInteractable({
      id: 'UG-EXIT-HATCH',
      x: 0, y: this.Y, z: -2.8,
      radius: 2.2,
      label: 'Climb Ladder Back to Reception',
      onInteract: () => this.onExit?.()
    });
    // Blinking red spark light in shaft
    const sparkLight = new THREE.PointLight(0xef4444, 1.2, 8);
    sparkLight.position.set(0, this.Y + 1.8, 2.5);
    this.group.add(sparkLight);
    this._flickerLights.push({ light: sparkLight, base: 1.2, seed: 1.1 });

    // ZONE 2: Flooded/Rusted Boiler & Pipe Corridor (X: -2.2..2.2, Z: 6..24)
    this._buildRoomBox(-2.2, 6, 2.2, 24, 3.2, darkConcrete, wetFloor, true, true);
    // Narrowing wall transitions at Z=6 and Z=24
    this._addBox(1.0, 3.2, 0.25, -1.9, 1.6, 6, darkConcrete, true);
    this._addBox(1.0, 3.2, 0.25, 1.9, 1.6, 6, darkConcrete, true);
    for (let pz = 8; pz <= 22; pz += 4.5) {
      // Overhead rusted pipes
      this._addBox(0.18, 0.18, 4.5, -1.6, 2.85, pz, pipeMat, false);
      this._addBox(0.18, 0.18, 4.5, 1.6, 2.85, pz, pipeMat, false);
      // Red emergency light fixture
      this._addBox(0.35, 0.12, 0.16, 0, 3.1, pz, redGlowMat, false);
    }
    const boilerLight = new THREE.PointLight(0xdc2626, 1.4, 12);
    boilerLight.position.set(0, this.Y + 2.8, 15);
    this.group.add(boilerLight);
    this._flickerLights.push({ light: boilerLight, base: 1.4, seed: 4.3 });

    // ZONE 3: Forgotten 1981 Detention Classroom (X: -6..6, Z: 24..34)
    this._buildRoomBox(-6, 24, 6, 34, 3.4, darkConcrete, darkConcrete, true, true);
    this._addBox(3.8, 3.4, 0.25, -4.1, 1.7, 24, darkConcrete, true);
    this._addBox(3.8, 3.4, 0.25, 4.1, 1.7, 24, darkConcrete, true);
    this._addBox(3.8, 3.4, 0.25, -4.1, 1.7, 34, darkConcrete, true);
    this._addBox(3.8, 3.4, 0.25, 4.1, 1.7, 34, darkConcrete, true);
    // Chalkboard on West wall
    const cbTex = this._trackTex(makeChalkboardTex());
    const cbMat = this._trackMat(new THREE.MeshBasicMaterial({ map: cbTex }));
    const cb = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(3.2, 1.5)), cbMat);
    cb.position.set(-5.85, this.Y + 1.8, 29);
    cb.rotation.y = Math.PI * 0.5;
    this.group.add(cb);
    // Overturned desks & broken chairs
    for (const [dx, dz, rot] of [[-2.8, 27, 0.35], [2.8, 28, -0.4], [-2.5, 31.5, -0.3], [2.6, 31, 0.45]]) {
      this._addBox(1.1, 0.6, 0.65, dx, 0.32, dz, woodMat, true, rot, 0.2);
    }
    const bulbLight = new THREE.PointLight(0xfef08a, 1.1, 11);
    bulbLight.position.set(0, this.Y + 2.9, 29);
    this.group.add(bulbLight);
    this._flickerLights.push({ light: bulbLight, base: 1.1, seed: 8.7 });

    // ZONE 4: The Pillar Labyrinth — Stalker Zone (X: -10..10, Z: 34..54)
    this._buildRoomBox(-10, 34, 10, 54, 3.6, darkConcrete, wetFloor, true, true);
    this._addBox(7.8, 3.6, 0.25, -6.1, 1.8, 54, darkConcrete, true);
    this._addBox(7.8, 3.6, 0.25, 6.1, 1.8, 54, darkConcrete, true);
    for (let px = -6.5; px <= 6.5; px += 4.3) {
      for (let pz = 38; pz <= 50; pz += 4.0) {
        if (Math.abs(px) < 1.2 && pz === 42) continue;
        this._addBox(0.85, 3.6, 0.85, px, 1.8, pz, darkConcrete, true);
      }
    }

    // Shadow Stalker Entity patrolling Pillar Labyrinth
    this.stalker = new THREE.Group();
    const sBodyMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0x020204 }));
    const sBody = new THREE.Mesh(this._trackGeo(new THREE.CapsuleGeometry(0.28, 1.35, 6, 10)), sBodyMat);
    sBody.position.y = 1.1;
    const sHead = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), sBodyMat);
    sHead.position.y = 2.05;
    const sEyeMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    for (const ex of [-0.075, 0.075]) {
      const e = new THREE.Mesh(this._trackGeo(new THREE.SphereGeometry(0.036, 6, 6)), sEyeMat);
      e.position.set(ex, 2.08, 0.21);
      this.stalker.add(e);
    }
    this.stalker.add(sBody, sHead);
    this.stalker.position.set(5.5, this.Y, 44);
    this.group.add(this.stalker);
    this._stalkerWaypoints = [[-5.5, 38], [5.5, 38], [5.5, 50], [-5.5, 50]];
    this._stalkerWp = 1;

    // ZONE 5: The Secret Principal's Vault (X: -5..5, Z: 54..64)
    this._buildRoomBox(-5, 54, 5, 64, 3.6, rustMat, wetFloor, true, false);
    // Glowing 1981 School Relic on Vault Altar
    this._addBox(1.4, 1.0, 1.4, 0, 0.5, 61.5, darkConcrete, true);
    const relicMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      metalness: 0.9,
      roughness: 0.15
    }));
    this.relicMesh = new THREE.Mesh(this._trackGeo(new THREE.OctahedronGeometry(0.36, 0)), relicMat);
    this.relicMesh.position.set(0, this.Y + 1.55, 61.5);
    this.group.add(this.relicMesh);
    const relicLight = new THREE.PointLight(0xfbbf24, 2.0, 10);
    relicLight.position.set(0, this.Y + 2.1, 61.5);
    this.group.add(relicLight);

    this.physics.addInteractable({
      id: 'UG-1981-RELIC',
      x: 0, y: this.Y, z: 61.5,
      radius: 2.4,
      label: 'Claim 1981 School Relic & Return to Reception',
      onInteract: () => {
        this.onRelicFound?.();
        this.onExit?.();
      }
    });

    // Delhi Metro Secret Tunnel beyond Vault (Z = 65..74)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 });
    for (const rz of [68.2, 69.6]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(60, 0.1, 0.12), railMat);
      rail.position.set(0, this.Y + 0.05, rz);
      this.group.add(rail);
    }
    this._metro = new THREE.Group();
    const mBody = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.8, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.25 })
    );
    mBody.position.y = 1.5;
    const mStripe = new THREE.Mesh(
      new THREE.BoxGeometry(14.05, 0.35, 2.44),
      new THREE.MeshStandardMaterial({ color: 0x2563eb })
    );
    mStripe.position.y = 1.65;
    const mLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    mLight.position.set(7.05, 1.3, 0);
    this._metro.add(mBody, mStripe, mLight);
    this._metro.position.set(-45, this.Y, 68.9);
    this.group.add(this._metro);
    this._metroTimer = 5;
    this._metroHorned = false;
  }

  getSpawnPoint() {
    return { x: 0, y: this.Y, z: -1.2, yaw: Math.PI };
  }

  tick(dt, timeSec, playerPos) {
    if (this._caught) return;

    // Flicker underground emergency lights
    for (const fl of this._flickerLights) {
      const n = Math.sin(timeSec * 16 + fl.seed) * Math.sin(timeSec * 5.7 + fl.seed);
      fl.light.intensity = n > 0.2 ? fl.base : (n > -0.3 ? fl.base * 0.25 : 0.05);
    }

    // Rotate 1981 Relic
    if (this.relicMesh) {
      this.relicMesh.rotation.y = timeSec * 1.4;
    }

    // Distant metallic pipe clang in Boiler Corridor
    this._clangTimer -= dt;
    if (this._clangTimer <= 0) {
      this._clangTimer = 8 + Math.random() * 8;
      this.audio?.playDoorSound(true);
    }

    // Patrol Shadow Stalker Entity
    const wp = this._stalkerWaypoints[this._stalkerWp % this._stalkerWaypoints.length];
    const dx = wp[0] - this.stalker.position.x;
    const dz = wp[1] - this.stalker.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) {
      this._stalkerWp = (this._stalkerWp + 1) % this._stalkerWaypoints.length;
    } else {
      const spd = 2.6 * dt;
      this.stalker.position.x += (dx / d) * spd;
      this.stalker.position.z += (dz / d) * spd;
      this.stalker.rotation.y = Math.atan2(dx, dz);
    }

    // Proximity heartbeat & Stalker catch check
    const pDist = Math.hypot(this.stalker.position.x - playerPos.x, this.stalker.position.z - playerPos.z);
    if (pDist < 16) {
      this._hbTimer -= dt;
      if (this._hbTimer <= 0) {
        this._hbTimer = Math.max(0.32, pDist * 0.06);
        this.audio?.playHeartbeat();
      }
    }
    if (pDist < 1.35 && Math.abs(this.Y - playerPos.y) < 2.0) {
      this._caught = true;
      this.audio?.playJumpscare();
      this.onCaught?.();
    }

    // Animated Delhi Metro Train passing every 30s
    if (this._metro) {
      this._metroTimer -= dt;
      if (this._metroTimer <= 0) {
        if (!this._metroHorned) {
          this._metroHorned = true;
          this.audio?.playMetroHorn();
        }
        this._metro.position.x += 26 * dt;
        if (this._metro.position.x > 45) {
          this._metro.position.x = -45;
          this._metroTimer = 30;
          this._metroHorned = false;
        }
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const g of this._disposables.geos) g.dispose();
    for (const m of this._disposables.mats) m.dispose();
    for (const t of this._disposables.texs) t.dispose();
    this._disposables.geos.length = 0;
    this._disposables.mats.length = 0;
    this._disposables.texs.length = 0;
  }
}
