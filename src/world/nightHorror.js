import * as THREE from 'three';

function createGhostMesh(auraColor = 0x38bdf8, eyeColor = 0xef4444) {
  const g = new THREE.Group();
  const auraMat = new THREE.MeshStandardMaterial({
    color: auraColor,
    emissive: auraColor,
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.52,
    roughness: 0.3
  });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 6, 12), auraMat);
  body.position.y = 0.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), auraMat);
  head.position.y = 1.56;

  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  for (const ex of [-0.065, 0.065]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 1.59, 0.17);
    g.add(eye);
  }
  g.add(body, head);
  g.visible = false;
  return { group: g, auraMat };
}

export class NightHorrorSystem {
  constructor(scene, audio) {
    this.audio = audio;
    this.flickerTubes = [];
    this.exitSigns = [];
    this._hbTimer = 0;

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

    // 3. 3 Roaming Glowing School Ghosts (Corridors, Staircases, Auditorium)
    const routes = [
      {
        floor: 1,
        y: 4.2,
        aura: 0x38bdf8,
        eye: 0xef4444,
        pts: [[-15.5, -13.5], [15.5, -13.5], [15.5, 10.0], [-15.5, 10.0]]
      },
      {
        floor: 2,
        y: 8.4,
        aura: 0xa855f7,
        eye: 0xfef08a,
        pts: [[24.5, -14.0], [24.5, 12.0], [-24.5, 12.0], [-24.5, -14.0]]
      },
      {
        floor: 3,
        y: 12.6,
        aura: 0x22d3ee,
        eye: 0xef4444,
        pts: [[-10.0, 20.5], [10.0, 20.5], [15.5, 13.5], [-15.5, -13.5]]
      }
    ];

    this.ghosts = routes.map((r) => {
      const { group, auraMat } = createGhostMesh(r.aura, r.eye);
      group.position.set(r.pts[0][0], r.y, r.pts[0][1]);
      scene.add(group);
      return { ...r, group, auraMat, wpIdx: 1, speed: 2.1, active: false };
    });
  }

  getActiveGhosts() {
    return this.ghosts
      .filter((g) => g.active)
      .map((g) => ({ x: g.group.position.x, y: g.y, z: g.group.position.z, floor: g.floor }));
  }

  update(dt, timeSec, nightFactor, playerPos, playerYaw, flashlightOn) {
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

    let nearestDist = Infinity;
    for (const gh of this.ghosts) {
      gh.active = isNight;
      gh.group.visible = isNight;
      if (!isNight) continue;

      // Patrol between waypoints
      const target = gh.pts[gh.wpIdx % gh.pts.length];
      const dx = target[0] - gh.group.position.x;
      const dz = target[1] - gh.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        gh.wpIdx = (gh.wpIdx + 1) % gh.pts.length;
      } else {
        gh.group.position.x += (dx / d) * gh.speed * dt;
        gh.group.position.z += (dz / d) * gh.speed * dt;
        gh.group.rotation.y = Math.atan2(dx, dz);
      }
      // Subtle floating bob & eerie aura pulse
      gh.group.position.y = gh.y + Math.sin(timeSec * 2.6 + gh.floor) * 0.18;
      gh.auraMat.emissiveIntensity = 0.65 + Math.sin(timeSec * 4.0 + gh.floor) * 0.25;

      // Check proximity / flashlight recoil
      const px = gh.group.position.x - playerPos.x;
      const pz = gh.group.position.z - playerPos.z;
      const pDist = Math.hypot(px, pz);
      const pDy = Math.abs(gh.y - playerPos.y);
      if (pDy < 2.6 && pDist < nearestDist) nearestDist = pDist;

      let flashed = false;
      if (flashlightOn && pDist < 12 && pDy < 2.6) {
        const fx = -Math.sin(playerYaw);
        const fz = -Math.cos(playerYaw);
        const dot = (px / Math.max(0.01, pDist)) * fx + (pz / Math.max(0.01, pDist)) * fz;
        if (dot > 0.84) flashed = true;
      }
      if (pDy < 2.2 && (pDist < 3.8 || flashed)) {
        gh.wpIdx = (gh.wpIdx + 2) % gh.pts.length;
        const next = gh.pts[gh.wpIdx];
        gh.group.position.x = next[0];
        gh.group.position.z = next[1];
      }
    }

    // Subtle proximity heartbeat when a ghost is nearby at night
    if (isNight && nearestDist < 15) {
      this._hbTimer -= dt;
      if (this._hbTimer <= 0) {
        this._hbTimer = nearestDist < 7 ? 0.55 : 0.9;
        this.audio?.playHeartbeat();
      }
    }
  }
}
