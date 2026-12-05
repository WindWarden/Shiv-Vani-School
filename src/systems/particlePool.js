import * as THREE from 'three';

const MAX_PARTICLES = 300;

export class ParticlePool {
  constructor(scene) {
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);
    this.vel = new Float32Array(MAX_PARTICLES * 3);
    this.life = new Float32Array(MAX_PARTICLES);
    this.maxLife = new Float32Array(MAX_PARTICLES);
    this.gravity = new Float32Array(MAX_PARTICLES);
    this.cursor = 0;

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // Park all particles below map initially
    for (let i = 0; i < MAX_PARTICLES; i++) this.positions[i * 3 + 1] = -999;
  }

  emit(x, y, z, vx, vy, vz, r, g, b, life = 1.4, grav = -9.8) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.colors[i * 3] = r;
    this.colors[i * 3 + 1] = g;
    this.colors[i * 3 + 2] = b;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.gravity[i] = grav;
  }

  burstFirework(x, y, z) {
    const pal = [[1, 0.25, 0.25], [0.2, 0.85, 1], [1, 0.85, 0.2], [0.8, 0.3, 1], [0.2, 1, 0.5]];
    const col = pal[Math.floor(Math.random() * pal.length)];
    for (let k = 0; k < 48; k++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = 4 + Math.random() * 6;
      this.emit(
        x, y, z,
        Math.sin(ph) * Math.cos(th) * spd,
        Math.cos(ph) * spd + 2,
        Math.sin(ph) * Math.sin(th) * spd,
        col[0], col[1], col[2], 1.5, -5.0
      );
    }
  }

  burstConfetti(x, y, z) {
    const pal = [[1, 0.2, 0.4], [0.2, 0.8, 1], [1, 0.9, 0.2], [0.4, 1, 0.4]];
    for (let k = 0; k < 40; k++) {
      const c = pal[k % pal.length];
      this.emit(
        x + (Math.random() - 0.5) * 8,
        y + Math.random() * 1.5,
        z + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 2.5,
        Math.random() * 2.0,
        (Math.random() - 0.5) * 2.5,
        c[0], c[1], c[2], 2.2, -1.8
      );
    }
  }

  burstChemSmoke(x, y, z) {
    for (let k = 0; k < 28; k++) {
      this.emit(
        x + (Math.random() - 0.5) * 0.3,
        y,
        z + (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 1.2,
        1.5 + Math.random() * 2.5,
        (Math.random() - 0.5) * 1.2,
        0.5, 0.95, 0.65, 1.4, 0.4
      );
    }
  }

  burstGhostBanish(x, y, z) {
    for (let k = 0; k < 32; k++) {
      this.emit(
        x, y + 1.0, z,
        (Math.random() - 0.5) * 5,
        Math.random() * 4,
        (Math.random() - 0.5) * 5,
        0.25, 0.9, 1.0, 1.1, -2.0
      );
    }
  }

  tick(dt) {
    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.life[i] <= 0) continue;
      anyActive = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      this.vel[i * 3 + 1] += this.gravity[i] * dt;
      this.positions[i * 3] += this.vel[i * 3] * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    if (anyActive) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }
}
