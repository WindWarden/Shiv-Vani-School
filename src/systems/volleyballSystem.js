import * as THREE from 'three';
import { createStylizedStudent } from '../player/stylizedCharacter.js';

// 5v5 Playable Volleyball Court in Central Courtyard (X: -11.5..+2.5, Z: -8.5..+1.5)
const COURT = { minX: -11.5, maxX: 2.5, netX: -4.5, minZ: -8.5, maxZ: 1.5, centerZ: -3.5 };

export class VolleyballSystem {
  constructor(scene, physics, matLib, audio, onStateChange, onLocalHit) {
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.onLocalHit = onLocalHit;

    this.x = -8.5; this.y = 0.22; this.z = COURT.centerZ;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.active = false;
    this.scoreA = 0; // Team Red (West side: X < -4.5)
    this.scoreB = 0; // Team Blue (East side: X > -4.5)
    this._botCooldown = 0;
    this._elapsed = 0;

    this._buildCourt(scene, matLib, physics);
    this._buildBall(scene, physics);
    this._buildBots(scene);
  }

  _buildCourt(scene, matLib, physics) {
    const g = new THREE.Group();
    const w = COURT.maxX - COURT.minX; // 14m
    const d = COURT.maxZ - COURT.minZ; // 10m
    const cx = COURT.netX;
    const cz = COURT.centerZ;

    // Court surface tint
    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85, transparent: true, opacity: 0.22 })
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(cx, 0.018, cz);
    g.add(surface);

    // Crisp white boundary lines
    const lineMat = matLib.whitePillar;
    const addLine = (lw, ld, lx, lz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.015, ld), lineMat);
      m.position.set(lx, 0.024, lz);
      g.add(m);
    };
    addLine(w, 0.09, cx, COURT.minZ);
    addLine(w, 0.09, cx, COURT.maxZ);
    addLine(0.09, d, COURT.minX, cz);
    addLine(0.09, d, COURT.maxX, cz);
    addLine(0.08, d, cx - 3.0, cz); // attack line A
    addLine(0.08, d, cx + 3.0, cz); // attack line B

    // Poles & Net at X = -4.5
    for (const pz of [COURT.minZ - 0.25, COURT.maxZ + 0.25]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8), matLib.darkGreyMetal);
      pole.position.set(cx, 1.225, pz);
      g.add(pole);
      physics.addBoxCollider(cx - 0.1, 0, pz - 0.1, cx + 0.1, 2.5, pz + 0.1);
    }
    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(d + 0.4, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    net.rotation.y = Math.PI / 2;
    net.position.set(cx, 1.75, cz);
    g.add(net);
    // Top white tape
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, d + 0.4), matLib.whitePillar);
    tape.position.set(cx, 2.26, cz);
    g.add(tape);

    // Court-side Scoreboard
    const sc = document.createElement('canvas');
    sc.width = 320; sc.height = 112;
    this._scCtx = sc.getContext('2d');
    this._scTex = new THREE.CanvasTexture(sc);
    this._scTex.colorSpace = THREE.SRGBColorSpace;
    this._drawScore();
    const sb = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.78),
      new THREE.MeshBasicMaterial({ map: this._scTex, side: THREE.DoubleSide })
    );
    sb.position.set(cx, 2.85, COURT.minZ - 0.4);
    g.add(sb);

    scene.add(g);
  }

  _buildBall(scene, physics) {
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    this.ballMesh.castShadow = true;
    this.ballMesh.position.set(this.x, this.y, this.z);
    scene.add(this.ballMesh);

    this._interactable = {
      id: 'VOLLEYBALL',
      x: this.x, y: 0, z: this.z,
      radius: 2.3,
      label: 'Serve / Hit Volleyball (5v5)',
      onInteract: () => this.hitByPlayer()
    };
    physics.addInteractable(this._interactable);
  }

  _buildBots(scene) {
    // 5 Red slots (West) & 5 Blue slots (East) — bots fill empty slots & yield to real players on court
    const slotsA = [[-6.5, -5.5], [-6.5, -1.5], [-9.2, -6.5], [-9.2, -3.5], [-9.2, -0.5]];
    const slotsB = [[-2.5, -5.5], [-2.5, -1.5], [0.2, -6.5], [0.2, -3.5], [0.2, -0.5]];
    this.bots = [];

    const spawnTeam = (slots, team, house, yaw) => {
      slots.forEach(([bx, bz], idx) => {
        const char = createStylizedStudent(house);
        char.root.position.set(bx, 0, bz);
        char.root.rotation.y = yaw;
        scene.add(char.root);
        this.bots.push({ team, homeX: bx, homeZ: bz, x: bx, z: bz, yaw, char, idx });
      });
    };
    spawnTeam(slotsA, 'A', 'aravali', -Math.PI * 0.5);
    spawnTeam(slotsB, 'B', 'shivalik', Math.PI * 0.5);
  }

  _drawScore() {
    const ctx = this._scCtx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 320, 112);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 314, 106);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('5v5 VOLLEYBALL', 160, 26);
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 34px Arial';
    ctx.fillText(`RED ${this.scoreA}`, 84, 74);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(':', 160, 74);
    ctx.fillStyle = '#3b82f6';
    ctx.fillText(`${this.scoreB} BLUE`, 236, 74);
    this._scTex.needsUpdate = true;
  }

  hitByPlayer() {
    const onSideA = this.x < COURT.netX;
    const targetX = onSideA ? -1.0 + (Math.random() - 0.5) * 2.5 : -8.0 + (Math.random() - 0.5) * 2.5;
    const targetZ = COURT.centerZ + (Math.random() - 0.5) * 5.0;
    this._launchTo(targetX, targetZ, 1.05);
    this.onLocalHit?.();
    this.audio?.playBubble();
    this.onStateChange?.(this.getState());
  }

  _launchTo(tx, tz, flightTime = 1.05) {
    this.active = true;
    this.y = Math.max(1.0, this.y);
    this.vx = (tx - this.x) / flightTime;
    this.vz = (tz - this.z) / flightTime;
    this.vy = (0.35 - this.y + 0.5 * 9.8 * flightTime * flightTime) / flightTime;
  }

  applyServerUpdate(vb) {
    if (!vb) return;
    this.x = Number(vb.x) ?? this.x;
    this.y = Number(vb.y) ?? this.y;
    this.z = Number(vb.z) ?? this.z;
    this.vx = Number(vb.vx) || 0;
    this.vy = Number(vb.vy) || 0;
    this.vz = Number(vb.vz) || 0;
    this.active = Boolean(vb.active);
    if (typeof vb.scoreA === 'number' && typeof vb.scoreB === 'number') {
      if (vb.scoreA !== this.scoreA || vb.scoreB !== this.scoreB) {
        this.scoreA = vb.scoreA;
        this.scoreB = vb.scoreB;
        this._drawScore();
      }
    }
    this.ballMesh.position.set(this.x, this.y, this.z);
  }

  getState() {
    return {
      x: this.x, y: this.y, z: this.z,
      vx: this.vx, vy: this.vy, vz: this.vz,
      active: this.active, scoreA: this.scoreA, scoreB: this.scoreB
    };
  }

  tick(dt, localPos, remotePlayersMap) {
    this._elapsed += dt;
    if (this._botCooldown > 0) this._botCooldown -= dt;

    // Count real players on each side so bots yield empty slots automatically
    let realA = 0, realB = 0;
    const checkPlayer = (px, pz) => {
      if (px >= COURT.minX && px <= COURT.maxX && pz >= COURT.minZ && pz <= COURT.maxZ) {
        if (px < COURT.netX) realA++;
        else realB++;
      }
    };
    if (localPos) checkPlayer(localPos.x, localPos.z);
    if (remotePlayersMap) {
      for (const [, rp] of remotePlayersMap) checkPlayer(rp.current.x, rp.current.z);
    }

    // Update 5v5 AI bots (hide bots whose slot is filled by real players)
    let countA = 0, countB = 0;
    for (const bot of this.bots) {
      const slotUsed = bot.team === 'A' ? (countA++ < 5 - realA) : (countB++ < 5 - realB);
      bot.char.root.visible = slotUsed;
      if (!slotUsed) continue;

      const ballOnMySide = this.active && (bot.team === 'A' ? this.x < COURT.netX : this.x > COURT.netX);
      const tx = ballOnMySide ? Math.max(COURT.minX + 0.6, Math.min(COURT.maxX - 0.6, this.x)) : bot.homeX;
      const tz = ballOnMySide ? Math.max(COURT.minZ + 0.6, Math.min(COURT.maxZ - 0.6, this.z)) : bot.homeZ;
      const dx = tx - bot.x;
      const dz = tz - bot.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.25) {
        const spd = Math.min(3.4, dist * 3) * dt;
        bot.x += (dx / dist) * spd;
        bot.z += (dz / dist) * spd;
        bot.char.root.position.set(bot.x, 0, bot.z);
        bot.char.updateAnim(dt, 'walk', this._elapsed);
      } else {
        bot.char.updateAnim(dt, 'idle', this._elapsed);
      }

      // Bot returns incoming ball cleanly over net
      if (this.active && this._botCooldown <= 0 && ballOnMySide && this.y < 1.9 && this.vy < 0 && Math.hypot(this.x - bot.x, this.z - bot.z) < 1.35) {
        this._botCooldown = 0.45;
        bot.char.triggerHitAnim();
        const destX = bot.team === 'A' ? -1.5 + (Math.random() - 0.5) * 3.0 : -7.5 + (Math.random() - 0.5) * 3.0;
        const destZ = COURT.centerZ + (Math.random() - 0.5) * 6.0;
        this._launchTo(destX, destZ, 1.0);
      }
    }

    // Ball physics
    if (this.active) {
      this.vy -= 9.8 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;

      // Net collision (X = -4.5, Y: 1.2..2.28)
      if (Math.abs(this.x - COURT.netX) < 0.16 && this.y > 1.2 && this.y < 2.28 && Math.abs(this.z - COURT.centerZ) < 5.2) {
        this.vx = -this.vx * 0.45;
        this.x = this.x < COURT.netX ? COURT.netX - 0.18 : COURT.netX + 0.18;
      }

      if (this.y <= 0.21) {
        this.y = 0.21;
        this.active = false;
        // Point goes to opposite side of where ball landed
        if (this.x < COURT.netX) this.scoreB++;
        else this.scoreA++;
        this._drawScore();
        this.audio?.playHoopScore();
        // Reset to serve spot
        this.x = this.x < COURT.netX ? -8.5 : -0.5;
        this.z = COURT.centerZ;
        this.vx = this.vy = this.vz = 0;
        this.onStateChange?.(this.getState());
      }
    }

    this.ballMesh.position.set(this.x, this.y, this.z);
    this._interactable.x = this.x;
    this._interactable.z = this.z;
  }
}
