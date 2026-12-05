import * as THREE from 'three';

function createBlackGhostMesh() {
  const g = new THREE.Group();
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x030305, transparent: true, opacity: 0.94 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.92, 6, 12), blackMat);
  body.position.y = 0.88;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), blackMat);
  head.position.y = 1.62;

  // Faint eerie glowing eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (const ex of [-0.065, 0.065]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
    eye.position.set(ex, 1.65, 0.17);
    g.add(eye);
  }
  g.add(body, head);
  g.visible = false;
  return g;
}

export class NightHorrorSystem {
  constructor(scene, audio, physics = null) {
    this.audio = audio;
    this.physics = physics;
    this.flickerTubes = [];
    this.exitSigns = [];
    this._hbTimer = 0;
    this._catchCooldown = 0;
    this._jumpscareTimer = 0;

    // 1. 3 Flickering Corridor Tube Lights
    const tubeGeo = new THREE.BoxGeometry(1.3, 0.07, 0.14);
    for (const [x, y, z] of [
      [-15.5, 3.85, -13.5],
      [15.5, 8.05, 10.0],
      [0, 12.25, -13.5]
    ]) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 0 });
      const mesh = new THREE.Mesh(tubeGeo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      this.flickerTubes.push({ mat, seed: x * 1.7 + z });
    }

    // 2. Faint Red Emergency Exit Dots in Stairwells (Floors 0–3)
    const exitGeo = new THREE.BoxGeometry(0.45, 0.18, 0.05);
    for (let f = 0; f < 4; f++) {
      const fy = f * 4.2 + 2.8;
      for (const [ex, ez] of [[15.0, 17.3], [-20.0, -21.3]]) {
        const mat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0 });
        const m = new THREE.Mesh(exitGeo, mat);
        m.position.set(ex, fy, ez);
        scene.add(m);
        this.exitSigns.push(mat);
      }
    }

    // 3. Single Black Shadow Ghost that lurks at night and occasionally gives a Jumpscare
    this.ghostMesh = createBlackGhostMesh();
    scene.add(this.ghostMesh);

    this.waypoints = [
      { x: -15.5, y: 4.2, z: -13.5, floor: 1 },
      { x: 15.5, y: 4.2, z: -13.5, floor: 1 },
      { x: 24.5, y: 8.4, z: 0.0, floor: 2 },
      { x: -24.5, y: 8.4, z: 0.0, floor: 2 },
      { x: 0.0, y: 12.6, z: -13.5, floor: 3 },
      { x: 0.0, y: 12.6, z: 20.5, floor: 3 },
      { x: -7.5, y: 0.0, z: 20.5, floor: 0 }
    ];
    this.wpIdx = 0;
    this.ghostActive = false;
    this.ghostPos = new THREE.Vector3(-15.5, 4.2, -13.5);
    this.banishTimer = 0;
    this.flashOverlay = document.getElementById('jumpscare-flash');
  }

  getNearestGhostDistance(playerPos) {
    if (!this.ghostActive || !playerPos) return 999;
    return this.ghostPos.distanceTo(playerPos);
  }

  getActiveGhosts() {
    if (!this.ghostActive) return [];
    const floor = Math.max(0, Math.min(3, Math.floor((this.ghostPos.y + 0.5) / 4.2)));
    return [{ x: this.ghostPos.x, y: this.ghostPos.y, z: this.ghostPos.z, floor }];
  }

  update(dt, timeSec, nightFactor, playerPos, playerYaw, flashlightOn, isHidden = false) {
    const isNight = nightFactor > 0.45;

    for (const ft of this.flickerTubes) {
      if (!isNight) {
        ft.mat.emissiveIntensity = 0.02;
      } else {
        const n = Math.sin(timeSec * 19 + ft.seed) * Math.sin(timeSec * 7.3 + ft.seed);
        ft.mat.emissiveIntensity = n > 0.35 ? 1.1 : (n > -0.2 ? 0.12 : 0.0);
      }
    }

    for (const em of this.exitSigns) {
      em.emissiveIntensity = isNight ? 0.65 * nightFactor : 0.02;
    }

    this.ghostActive = isNight;
    this.ghostMesh.visible = isNight;
    if (!isNight) {
      this.flashOverlay?.classList.add('hidden');
      return;
    }

    // Active Jumpscare flash right in front of player for 0.65s
    if (this._jumpscareTimer > 0) {
      this._jumpscareTimer -= dt;
      this.ghostMesh.position.set(
        playerPos.x - Math.sin(playerYaw) * 1.35,
        playerPos.y + Math.sin(timeSec * 45) * 0.06,
        playerPos.z - Math.cos(playerYaw) * 1.35
      );
      this.ghostMesh.rotation.y = playerYaw;
      if (this._jumpscareTimer <= 0) {
        this.flashOverlay?.classList.add('hidden');
        this.wpIdx = (this.wpIdx + 3) % this.waypoints.length;
        const next = this.waypoints[this.wpIdx];
        this.ghostPos.set(next.x, next.y, next.z);
      }
      return;
    }

    // Patrol between dark corridor waypoints
    const target = this.waypoints[this.wpIdx % this.waypoints.length];
    const dx = target.x - this.ghostPos.x;
    const dy = target.y - this.ghostPos.y;
    const dz = target.z - this.ghostPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.4) {
      this.wpIdx = (this.wpIdx + 1) % this.waypoints.length;
    } else {
      const spd = 2.2 * dt;
      this.ghostPos.x += (dx / dist) * spd;
      this.ghostPos.y += (dy / dist) * spd;
      this.ghostPos.z += (dz / dist) * spd;
      this.ghostMesh.rotation.y = Math.atan2(dx, dz);
    }

    this.ghostMesh.position.set(
      this.ghostPos.x,
      this.ghostPos.y + Math.sin(timeSec * 2.5) * 0.14,
      this.ghostPos.z
    );

    if (this._catchCooldown > 0) this._catchCooldown -= dt;

    // Strict 3-condition proximity check: (< 9m, same floor < 2.5m, clear LOS)
    const pDist = Math.hypot(this.ghostPos.x - playerPos.x, this.ghostPos.z - playerPos.z);
    const pDy = Math.abs(this.ghostPos.y - playerPos.y);
    const hasLos = !isHidden && pDist < 9.0 && pDy < 2.5 && (
      !this.physics ||
      this.physics.hasLineOfSight(
        this.ghostPos.x, this.ghostPos.y + 1.2, this.ghostPos.z,
        playerPos.x, playerPos.y + 1.2, playerPos.z
      )
    );

    if (hasLos) {
      // Real proximity heartbeat only when < 9m on same floor with clear line-of-sight
      this._hbTimer -= dt;
      if (this._hbTimer <= 0) {
        this._hbTimer = pDist < 4.5 ? 0.5 : 0.85;
        this.audio?.playHeartbeat();
      }

      // Jumpscare / Catch ONLY when ghost is actually right on top of the player (< 2.2m)
      if (pDist < 2.2 && this._catchCooldown <= 0) {
        this._catchCooldown = 6.0;
        this._jumpscareTimer = 0.65;
        this.audio?.playJumpscare();
        this.flashOverlay?.classList.remove('hidden');
        return { caught: true };
      }
    }

    // Shine flashlight on ghost (with clear LOS) for ~1.8s to banish it (+10 Ghost Hunter pts)
    if (flashlightOn && !isHidden && pDist < 12 && pDy < 2.5) {
      const fx = -Math.sin(playerYaw);
      const fz = -Math.cos(playerYaw);
      const dot = ((this.ghostPos.x - playerPos.x) / Math.max(0.01, pDist)) * fx +
                  ((this.ghostPos.z - playerPos.z) / Math.max(0.01, pDist)) * fz;
      const flashLos = !this.physics || this.physics.hasLineOfSight(
        playerPos.x, playerPos.y + 1.3, playerPos.z,
        this.ghostPos.x, this.ghostPos.y + 1.3, this.ghostPos.z
      );
      if (dot > 0.78 && flashLos) {
        this.banishTimer += dt;
        if (this.banishTimer >= 1.8) {
          const banishedPos = this.ghostPos.clone();
          this.banishTimer = 0;
          this.wpIdx = (this.wpIdx + 3) % this.waypoints.length;
          const next = this.waypoints[this.wpIdx];
          this.ghostPos.set(next.x, next.y, next.z);
          return { banishedPos };
        }
      } else {
        this.banishTimer = Math.max(0, this.banishTimer - dt * 0.8);
      }
    } else {
      this.banishTimer = Math.max(0, this.banishTimer - dt * 0.8);
    }
    return null;
  }
}
