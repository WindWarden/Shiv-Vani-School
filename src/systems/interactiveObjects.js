import * as THREE from 'three';

// Smartboard slide textures generated on canvas
const SLIDES = [
  { label: 'Science', color: '#0e7490', text: ['Newton\'s Laws of Motion', 'F = ma', 'Class X Physics — Chapter 9', 'Speed = Distance / Time'] },
  { label: 'Mathematics', color: '#7c3aed', text: ['Quadratic Equations', 'ax² + bx + c = 0', 'Discriminant: b² − 4ac', 'Chapter 4 — Class X'] },
  { label: 'Geography', color: '#15803d', text: ['Map Projections & Scale', 'Latitude & Longitude', 'India: Physical Features', 'Geography Lab Activity'] },
  { label: 'Quiz Time!', color: '#b91c1c', text: ['Q: Highest peak in India?', 'A: Mt. K2 (8,611m)', 'Q: Capital of Rajasthan?', 'A: Jaipur 🏯'] }
];

export function makeSlideTexture(slideIdx) {
  const slide = SLIDES[slideIdx % SLIDES.length];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = slide.color;
  ctx.fillRect(0, 0, 512, 46);

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(`📚  ${slide.label}  — Tata ClassEdge`, 14, 30);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 24px Arial';
  ctx.fillText(slide.text[0], 18, 90);
  ctx.font = '20px Arial';
  for (let i = 1; i < slide.text.length; i++) {
    ctx.fillText(slide.text[i], 18, 110 + i * 38);
  }

  // Corner dot-grid watermark
  for (let gx = 460; gx < 512; gx += 8) {
    for (let gy = 50; gy < 100; gy += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Basketball system
export class Basketball {
  constructor(scene, physics, matLib) {
    const geo = new THREE.SphereGeometry(0.22, 16, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.05 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.name = 'Basketball';

    this.x = 11.2; this.y = 0.14; this.z = 7.6;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.flying = false;
    this.score = 0;
    this.carrierId = null; // 'local' or socketId

    this._scoreEl = null;
    this._mesh = this.mesh;
    scene.add(this.mesh);

    // Score display plane above hoop
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 96;
    const sctx = sc.getContext('2d');
    sctx.fillStyle = '#0f172a';
    sctx.fillRect(0, 0, 256, 96);
    sctx.fillStyle = '#fde047';
    sctx.font = 'bold 32px Arial';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('SCORE: 0', 128, 48);
    this._scoreTex = new THREE.CanvasTexture(sc);
    this._scoreCanvas = sc;
    this._scoreCtx = sctx;
    this._scoreTex.colorSpace = THREE.SRGBColorSpace;
    const scoreMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.6),
      new THREE.MeshBasicMaterial({ map: this._scoreTex, transparent: true })
    );
    scoreMesh.position.set(12.8, 4.1, 7.6);
    scene.add(scoreMesh);

    physics.addInteractable({
      id: 'BASKETBALL',
      x: 11.2, y: 0.14, z: 7.6,
      radius: 1.6,
      label: 'Pick Up Basketball',
      onInteract: () => {
        if (this.carrierId === null) {
          this.carrierId = 'local';
        } else if (this.carrierId === 'local') {
          this.shoot();
        }
      }
    });
  }

  carry(playerPos, yaw) {
    if (this.carrierId !== 'local') return;
    this.x = playerPos.x + Math.sin(-yaw) * 0.7;
    this.y = playerPos.y + 1.2;
    this.z = playerPos.z + Math.cos(-yaw) * 0.7;
    this.mesh.position.set(this.x, this.y, this.z);
  }

  shoot() {
    if (this.carrierId !== 'local') return;
    this.carrierId = null;
    this.flying = true;
    // Aim toward hoop at (12.8, 3.1, 7.6) from current carry position
    const dx = 12.8 - this.x;
    const dy = 3.1 - this.y;
    const dz = 7.6 - this.z;
    const dist = Math.hypot(dx, dz);
    const speed = Math.max(6, dist * 1.6);
    this.vx = (dx / dist) * speed * 0.85;
    this.vy = Math.sqrt(2 * 9.8 * (Math.max(1, dy + 1.5)));
    this.vz = (dz / dist) * speed * 0.85;
  }

  applyServerUpdate(ball) {
    if (this.carrierId === 'local') return; // local player owns it
    this.x = ball.x; this.y = ball.y; this.z = ball.z;
    this.vx = ball.vx; this.vy = ball.vy; this.vz = ball.vz;
    this.flying = ball.flying;
    this.carrierId = ball.carrierId;
    if (typeof ball.score === 'number' && ball.score !== this.score) {
      this.score = ball.score;
      this._updateScoreDisplay();
    }
    this.mesh.position.set(this.x, this.y, this.z);
  }

  _updateScoreDisplay() {
    const ctx = this._scoreCtx;
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`SCORE: ${this.score}`, 128, 48);
    this._scoreTex.needsUpdate = true;
  }

  tick(dt) {
    if (!this.flying) return;
    this.vy -= 9.8 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;

    // Check hoop detection (cylinder r=0.28 at x=12.8, z=7.6, y=2.9)
    const inHoop = Math.hypot(this.x - 12.8, this.z - 7.6) < 0.32 &&
      this.y < 3.1 && this.y > 2.4 && this.vy < 0;

    if (this.y <= 0.22) {
      this.y = 0.22;
      this.vx *= 0.52;
      this.vy *= -0.42;
      this.vz *= 0.52;
      if (Math.abs(this.vy) < 0.5) { this.flying = false; this.vx = 0; this.vy = 0; this.vz = 0; }
    }
    if (inHoop) {
      this.score++;
      this._updateScoreDisplay();
      this.flying = false;
      this.x = 11.2; this.y = 0.22; this.z = 7.6;
      this.vx = 0; this.vy = 0; this.vz = 0;
    }
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.x += dt * 4;
    this.mesh.rotation.z += dt * 2;
  }

  getState() {
    return { carrierId: this.carrierId, x: this.x, y: this.y, z: this.z, vx: this.vx, vy: this.vy, vz: this.vz, flying: this.flying, score: this.score };
  }
}

// Interior corridor point-lights for warmth
export function addInteriorLights(scene) {
  const rooms = [
    // Ground Floor corridors
    { x: 0, y: 1.8, z: 0 },      // Courtyard center soft light
    { x: -7.5, y: 1.8, z: 20.5 }, // Breezeway
    // Auditorium (top floor)
    { x: -2, y: 13.2, z: 20.5 },
    { x: 6, y: 13.2, z: 20.5 },
    // Science wing corridors
    { x: -24, y: 9.0, z: 0 },
    { x: 24, y: 9.0, z: 0 }
  ];

  for (const r of rooms) {
    const light = new THREE.PointLight(0xfff4e6, 0.6, 14, 1.8);
    light.position.set(r.x, r.y, r.z);
    scene.add(light);
  }

  // Warm ambient fill inside (supplement exterior HemiLight for interior feel)
  const warmAmbient = new THREE.AmbientLight(0xfff8e7, 0.18);
  scene.add(warmAmbient);
}
