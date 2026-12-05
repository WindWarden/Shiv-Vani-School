import * as THREE from 'three';

const BALLOON_COLORS = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xfacc15, 0xa855f7];

export class HotbarSystem {
  constructor(scene, physics, audio, particlePool, mpClient, playerChar) {
    this.scene = scene;
    this.physics = physics;
    this.audio = audio;
    this.particlePool = particlePool;
    this.mpClient = mpClient;
    this.playerChar = playerChar;

    this.activeSlot = 0; // 0: Phone, 1: Skateboard, 2: Water Balloon, 3: Paper Plane, 4: Snack
    this.snackCount = 2;
    this.skateboardOn = false;
    this._trickSpin = 0;

    // 3D Skateboard deck attached to player mesh
    this._board = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.04, 0.78),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.2 })
    );
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    for (const [wx, wz] of [[-0.09, 0.24], [0.09, 0.24], [-0.09, -0.24], [0.09, -0.24]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, -0.04, wz);
      this._board.add(w);
    }
    this._board.add(deck);
    this._board.position.set(0, 0.06, 0);
    this._board.visible = false;
    playerChar.mesh.add(this._board);

    // Pooled 10 Water Balloons
    const bGeo = new THREE.SphereGeometry(0.14, 10, 8);
    this._balloons = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: BALLOON_COLORS[i % BALLOON_COLORS.length], roughness: 0.2 });
      const mesh = new THREE.Mesh(bGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this._balloons.push({ mesh, active: false, vel: new THREE.Vector3(), life: 0, color: BALLOON_COLORS[i % BALLOON_COLORS.length], isLocal: false });
    }

    this._bindUI();
  }

  _bindUI() {
    document.querySelectorAll('.hotbar-slot').forEach((btn) => {
      const pick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.selectSlot(Number(btn.dataset.slot));
      };
      btn.addEventListener('click', pick);
      btn.addEventListener('touchstart', pick, { passive: false });
    });
  }

  selectSlot(idx) {
    if (idx < 0 || idx > 4) return;
    this.activeSlot = idx;
    this.skateboardOn = idx === 1;
    this._board.visible = this.skateboardOn;

    document.querySelectorAll('.hotbar-slot').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.slot) === idx);
    });
  }

  refillSnacks() {
    this.snackCount = 3;
    const badge = document.getElementById('snack-count');
    if (badge) badge.textContent = String(this.snackCount);
  }

  triggerJumpTrick() {
    if (this.skateboardOn) this._trickSpin = Math.PI * 2;
  }

  spawnBalloon(x, y, z, vx, vy, vz, colorHex, isLocal = false) {
    const slot = this._balloons.find((b) => !b.active) || this._balloons[0];
    slot.active = true;
    slot.isLocal = isLocal;
    slot.life = 4.0;
    slot.color = colorHex || 0x38bdf8;
    slot.mesh.material.color.setHex(slot.color);
    slot.mesh.position.set(x, y, z);
    slot.vel.set(vx, vy, vz);
    slot.mesh.visible = true;
  }

  useActiveItem({ controller, phone, sandbox, onAwardXp }) {
    if (this.activeSlot === 0) {
      phone?.toggle();
      return;
    }
    if (this.activeSlot === 1) {
      // Skateboard kickflip boost
      if (controller.grounded) {
        controller.requestJump = true;
        this.triggerJumpTrick();
      }
      return;
    }
    if (this.activeSlot === 2) {
      // Water Balloon Blaster
      const dirX = -Math.sin(controller.yaw) * Math.cos(controller.pitch);
      const dirY = Math.sin(controller.pitch) + 0.25;
      const dirZ = -Math.cos(controller.yaw) * Math.cos(controller.pitch);
      const speed = 15.5;
      const col = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
      const sx = controller.position.x + dirX * 0.6;
      const sy = controller.position.y + 1.45;
      const sz = controller.position.z + dirZ * 0.6;
      this.spawnBalloon(sx, sy, sz, dirX * speed, dirY * speed, dirZ * speed, col, true);
      this.audio?.playBubble();
      this.mpClient?.sendBalloonThrow({ x: sx, y: sy, z: sz, vx: dirX * speed, vy: dirY * speed, vz: dirZ * speed, color: col });
      onAwardXp?.(2, 1);
      return;
    }
    if (this.activeSlot === 3) {
      sandbox?.launchPaperPlane(controller.position, controller.yaw, controller.pitch);
      onAwardXp?.(2, 1);
      return;
    }
    if (this.activeSlot === 4) {
      if (this.snackCount <= 0) {
        sandbox?.showPaAnnouncement('SNACK EMPTY', 'Visit the Ground-Floor Cafeteria to refill!');
        return;
      }
      this.snackCount--;
      const badge = document.getElementById('snack-count');
      if (badge) badge.textContent = String(this.snackCount);
      sandbox.buffTimer = 20;
      sandbox.speedBuff = 1.4;
      sandbox.jumpBuff = 1.25;
      sandbox.buffLabel = '🥟 Samosa Boost';
      this.audio?.playCrunchSip();
    }
  }

  tick(dt, gravityScale = 1.0, onBalloonImpact = null) {
    if (this._trickSpin > 0) {
      const step = Math.min(this._trickSpin, dt * 11);
      this._trickSpin -= step;
      this._board.rotation.x += step;
    } else {
      this._board.rotation.x = 0;
    }

    const g = 16.5 * gravityScale;
    for (const b of this._balloons) {
      if (!b.active) continue;
      b.life -= dt;
      b.vel.y -= g * dt;
      b.mesh.position.addScaledVector(b.vel, dt);

      const gy = this.physics.getGroundHeight(b.mesh.position.x, b.mesh.position.z, b.mesh.position.y + 0.3, 0.5);
      let hit = b.mesh.position.y <= gy + 0.14 || b.life <= 0;

      if (!hit && onBalloonImpact) {
        hit = onBalloonImpact(b.mesh.position, b.isLocal);
      }

      if (hit) {
        b.active = false;
        b.mesh.visible = false;
        this.audio?.playSplat();
        this.particlePool?.burstWaterSplash(b.mesh.position, b.color);
      }
    }
  }
}
