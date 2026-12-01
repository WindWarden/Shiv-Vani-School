import * as THREE from 'three';

export class NightHorrorSystem {
  constructor(scene) {
    this.flickerTubes = [];
    this.exitSigns = [];
    this._cooldown = 0;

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

    // 2. Faint Red Emergency Exit Glow in Stairwells (Floors 0–3)
    const exitGeo = new THREE.BoxGeometry(0.55, 0.22, 0.06);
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

    // 3. Mysterious Shadow Silhouette with Faint Glowing Eyes
    this.shadow = new THREE.Group();
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x050508, transparent: true, opacity: 0.92 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 8), darkMat);
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), darkMat);
    head.position.y = 1.56;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    for (const ex of [-0.045, 0.045]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
      eye.position.set(ex, 1.58, 0.13);
      this.shadow.add(eye);
    }
    this.shadow.add(body, head);
    this.shadow.visible = false;
    scene.add(this.shadow);

    this.spots = [
      { x: -15.5, y: 4.2, z: -13.5, ry: 0 },
      { x: 15.5, y: 8.4, z: -10.5, ry: 0 },
      { x: 0, y: 12.6, z: -13.5, ry: 0 },
      { x: -24.5, y: 0, z: 0, ry: Math.PI * 0.5 }
    ];
    this.spotIdx = 0;
  }

  update(dt, timeSec, nightFactor, playerPos, playerYaw, flashlightOn) {
    const isNight = nightFactor > 0.5;

    // Flickering corridor tube lights
    for (const ft of this.flickerTubes) {
      if (!isNight) {
        ft.mat.emissiveIntensity = 0.05;
      } else {
        const n = Math.sin(timeSec * 19 + ft.seed) * Math.sin(timeSec * 7.3 + ft.seed);
        ft.mat.emissiveIntensity = n > 0.35 ? 1.4 : (n > -0.2 ? 0.15 : 0.0);
      }
    }

    // Red emergency exit glow
    for (const em of this.exitSigns) {
      em.emissiveIntensity = isNight ? 0.9 * nightFactor : 0.05;
    }

    // Shadow silhouette spawns far away at night, vanishes if player gets close or shines flashlight on it
    if (!isNight) {
      this.shadow.visible = false;
      return;
    }

    if (this._cooldown > 0) {
      this._cooldown -= dt;
      return;
    }

    if (!this.shadow.visible) {
      const sp = this.spots[this.spotIdx % this.spots.length];
      this.spotIdx++;
      const dist = Math.hypot(sp.x - playerPos.x, sp.z - playerPos.z);
      if (dist > 14) {
        this.shadow.position.set(sp.x, sp.y, sp.z);
        this.shadow.rotation.y = sp.ry;
        this.shadow.visible = true;
      }
    } else {
      const dx = this.shadow.position.x - playerPos.x;
      const dz = this.shadow.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const dy = Math.abs(this.shadow.position.y - playerPos.y);

      let flashed = false;
      if (flashlightOn && dist < 18 && dy < 3) {
        const fx = -Math.sin(playerYaw);
        const fz = -Math.cos(playerYaw);
        const dot = (dx / Math.max(0.01, dist)) * fx + (dz / Math.max(0.01, dist)) * fz;
        if (dot > 0.78) flashed = true;
      }

      if ((dist < 7.5 && dy < 2.5) || flashed) {
        this.shadow.visible = false;
        this._cooldown = 18;
      }
    }
  }
}
