import * as THREE from 'three';

// Bug-free deterministic Basketball physics + shared warm interior fill
export class Basketball {
  constructor(scene, physics, _matLib, audio, onStateChange) {
    this.audio = audio;
    this.onStateChange = onStateChange;

    const geo = new THREE.SphereGeometry(0.22, 16, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.05 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.name = 'Basketball';

    this.x = 11.2; this.y = 0.22; this.z = 7.6;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.flying = false;
    this.score = 0;
    this.carrierId = null;
    this.mesh.position.set(this.x, this.y, this.z);
    scene.add(this.mesh);

    // Scoreboard above basketball hoop
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 96;
    this._scoreCanvas = sc;
    this._scoreCtx = sc.getContext('2d');
    this._scoreTex = new THREE.CanvasTexture(sc);
    this._scoreTex.colorSpace = THREE.SRGBColorSpace;
    this._updateScoreDisplay();

    const scoreMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.6),
      new THREE.MeshBasicMaterial({ map: this._scoreTex, side: THREE.DoubleSide })
    );
    scoreMesh.position.set(12.45, 4.15, 7.6);
    scoreMesh.rotation.y = -Math.PI * 0.5;
    scene.add(scoreMesh);

    this._interactable = {
      id: 'BASKETBALL',
      x: this.x, y: 0, z: this.z,
      radius: 2.0,
      label: 'Pick Up Basketball',
      onInteract: () => {
        if (this.carrierId === null) {
          this.carrierId = 'local';
          this.flying = false;
          this.onStateChange?.(this.getState());
        } else if (this.carrierId === 'local') {
          this.shoot();
        }
      }
    };
    physics.addInteractable(this._interactable);
  }

  carry(playerPos, yaw) {
    if (this.carrierId !== 'local') return;
    this.x = playerPos.x - Math.sin(yaw) * 0.68;
    this.y = playerPos.y + 1.15;
    this.z = playerPos.z - Math.cos(yaw) * 0.68;
    this.mesh.position.set(this.x, this.y, this.z);
    this._interactable.x = this.x;
    this._interactable.y = playerPos.y;
    this._interactable.z = this.z;
    this._interactable.label = 'Shoot Basketball';
  }

  shoot() {
    if (this.carrierId !== 'local') return;
    this.carrierId = null;
    this.flying = true;

    // Hoop rim center is at (12.12, 2.85, 7.6)
    const targetX = 12.12;
    const targetY = 2.95;
    const targetZ = 7.6;
    const dx = targetX - this.x;
    const dz = targetZ - this.z;
    const dist = Math.max(0.8, Math.hypot(dx, dz));
    const flightTime = Math.max(0.55, Math.min(1.15, dist * 0.14));

    this.vx = dx / flightTime;
    this.vz = dz / flightTime;
    this.vy = (targetY - this.y + 0.5 * 9.8 * flightTime * flightTime) / flightTime;

    this.audio?.playBubble();
    this._interactable.label = 'Pick Up Basketball';
    this.onStateChange?.(this.getState());
  }

  applyServerUpdate(ball) {
    if (!ball || this.carrierId === 'local') return;
    this.x = Number(ball.x) || 11.2;
    this.y = Math.max(0.22, Number(ball.y) || 0.22);
    this.z = Number(ball.z) || 7.6;
    this.vx = Number(ball.vx) || 0;
    this.vy = Number(ball.vy) || 0;
    this.vz = Number(ball.vz) || 0;
    this.flying = Boolean(ball.flying);
    this.carrierId = ball.carrierId ?? null;
    if (typeof ball.score === 'number' && ball.score !== this.score) {
      this.score = ball.score;
      this._updateScoreDisplay();
    }
    this.mesh.position.set(this.x, this.y, this.z);
    this._interactable.x = this.x;
    this._interactable.z = this.z;
  }

  _updateScoreDisplay() {
    const ctx = this._scoreCtx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 250, 90);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`HOOPS: ${this.score}`, 128, 48);
    this._scoreTex.needsUpdate = true;
  }

  _resetToCourt() {
    this.flying = false;
    this.x = 11.2; this.y = 0.22; this.z = 7.6;
    this.vx = 0; this.vy = 0; this.vz = 0;
  }

  tick(dt) {
    if (!this.flying) {
      this._interactable.x = this.x;
      this._interactable.z = this.z;
      return;
    }

    // 2 deterministic sub-steps to prevent tunneling
    const subDt = Math.min(dt, 0.05) * 0.5;
    for (let s = 0; s < 2; s++) {
      this.vy -= 9.8 * subDt;
      this.x += this.vx * subDt;
      this.y += this.vy * subDt;
      this.z += this.vz * subDt;

      // Backboard collision (X ~ 12.45, Y: 2.55..3.7, Z: 6.7..8.5)
      if (this.x >= 12.23 && this.x <= 12.65 && this.y >= 2.55 && this.y <= 3.7 && Math.abs(this.z - 7.6) < 0.85) {
        this.x = 12.22;
        this.vx = -Math.abs(this.vx) * 0.55;
      }

      // Hoop score check (rim at 12.12, 2.85, 7.6)
      if (Math.hypot(this.x - 12.12, this.z - 7.6) < 0.32 && this.y < 2.95 && this.y > 2.58 && this.vy < 0) {
        this.score++;
        this._updateScoreDisplay();
        this.audio?.playHoopScore();
        this._resetToCourt();
        this.onStateChange?.(this.getState());
        break;
      }

      // Ground bounce restitution
      if (this.y <= 0.22) {
        this.y = 0.22;
        this.vx *= 0.65;
        this.vz *= 0.65;
        if (Math.abs(this.vy) > 0.65) {
          this.vy = Math.abs(this.vy) * 0.62;
          this.audio?.playBallBounce();
        } else {
          this.vy = 0;
          this.vx = 0;
          this.vz = 0;
          this.flying = false;
          this.onStateChange?.(this.getState());
          break;
        }
      }

      // Out-of-bounds anti-glitch reset
      if (this.x < -14 || this.x > 14 || this.z < -12 || this.z > 12 || Number.isNaN(this.x)) {
        this._resetToCourt();
        this.onStateChange?.(this.getState());
        break;
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.x += dt * 4;
    this.mesh.rotation.z += dt * 2;
    this._interactable.x = this.x;
    this._interactable.z = this.z;
  }

  getState() {
    return {
      carrierId: this.carrierId,
      x: this.x, y: this.y, z: this.z,
      vx: this.vx, vy: this.vy, vz: this.vz,
      flying: this.flying,
      score: this.score
    };
  }
}

export function addInteriorLights(scene) {
  const warmAmbient = new THREE.AmbientLight(0xfff5e4, 0.35);
  scene.add(warmAmbient);
  return warmAmbient;
}

export function makeSlideTexture(slideIdx) {
  const SLIDES = [
    { label: 'Science', color: '#0e7490', text: ["Newton's Laws of Motion", 'F = ma', 'Class X Physics — Chapter 9', 'Speed = Distance / Time'] },
    { label: 'Mathematics', color: '#7c3aed', text: ['Quadratic Equations', 'ax² + bx + c = 0', 'Discriminant: b² − 4ac', 'Chapter 4 — Class X'] },
    { label: 'Geography', color: '#15803d', text: ['Map Projections & Scale', 'Latitude & Longitude', 'India: Physical Features', 'Geography Lab Activity'] },
    { label: 'Quiz Time!', color: '#b91c1c', text: ['Q: Highest peak in India?', 'A: Mt. K2 (8,611m)', 'Q: Capital of Rajasthan?', 'A: Jaipur'] }
  ];
  const slide = SLIDES[slideIdx % SLIDES.length];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = slide.color;
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.fillText(`${slide.label} — Tata ClassEdge`, 14, 30);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 24px Arial';
  ctx.fillText(slide.text[0], 18, 90);
  ctx.font = '20px Arial';
  for (let i = 1; i < slide.text.length; i++) {
    ctx.fillText(slide.text[i], 18, 110 + i * 38);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
