import * as THREE from 'three';
import { createStylizedStudent } from '../player/stylizedCharacter.js';

const COURT = { minX: -11.5, maxX: 2.5, netX: -4.5, minZ: -8.5, maxZ: 1.5, centerZ: -3.5 };
const SLOTS_A = [[-6.5, -5.5], [-6.5, -1.5], [-9.4, -6.5], [-9.4, -3.5], [-9.4, -0.5]];
const SLOTS_B = [[-2.5, -5.5], [-2.5, -1.5], [0.4, -6.5], [0.4, -3.5], [0.4, -0.5]];

function makeSpotTexture(num, color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class VolleyballSystem {
  constructor(scene, physics, matLib, audio, { onStateChange, onTeamAction, onLocalHit, getSelfId, getSelfName }) {
    this.audio = audio;
    this.onStateChange = onStateChange;
    this.onTeamAction = onTeamAction;
    this.onLocalHit = onLocalHit;
    this.getSelfId = getSelfId || (() => 'local');
    this.getSelfName = getSelfName || (() => 'You');

    this.x = -4.5; this.y = 0.21; this.z = COURT.centerZ;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.active = false;
    this.matchRunning = false;
    this.scoreA = 0;
    this.scoreB = 0;
    this.teamA = [null, null, null, null, null];
    this.teamB = [null, null, null, null, null];
    this._botCooldown = 0;
    this._elapsed = 0;
    this.serveCountdown = 0;
    this.servingTeam = 'A';
    this._lastSecShown = -1;

    this._buildCourt(scene, matLib, physics);
    this._buildBall(scene, physics);
    this._buildBots(scene);
    this._bindModalUI();
  }

  _buildCourt(scene, matLib, physics) {
    const g = new THREE.Group();
    const w = COURT.maxX - COURT.minX;
    const d = COURT.maxZ - COURT.minZ;
    const cx = COURT.netX;
    const cz = COURT.centerZ;

    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85, transparent: true, opacity: 0.22 })
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.set(cx, 0.018, cz);
    g.add(surface);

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
    addLine(0.08, d, cx - 3.0, cz);
    addLine(0.08, d, cx + 3.0, cz);

    // 5 Numbered Spots on Team A (Red) & 5 on Team B (Blue)
    const spotGeo = new THREE.PlaneGeometry(0.95, 0.95);
    SLOTS_A.forEach(([sx, sz], i) => {
      const m = new THREE.Mesh(spotGeo, new THREE.MeshBasicMaterial({ map: makeSpotTexture(i + 1, '#ef4444'), transparent: true }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(sx, 0.028, sz);
      g.add(m);
    });
    SLOTS_B.forEach(([sx, sz], i) => {
      const m = new THREE.Mesh(spotGeo, new THREE.MeshBasicMaterial({ map: makeSpotTexture(i + 1, '#3b82f6'), transparent: true }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(sx, 0.028, sz);
      g.add(m);
    });

    // Poles & Net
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
    // Top white tape + solid player collider so players cannot walk through the net
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, d + 0.4), matLib.whitePillar);
    tape.position.set(cx, 2.26, cz);
    g.add(tape);
    physics.addBoxCollider(cx - 0.16, 0, COURT.minZ - 0.25, cx + 0.16, 2.35, COURT.maxZ + 0.25);

    // Court-side Scoreboard (top) + Team Management Board (directly below)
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
    sb.position.set(cx, 2.95, COURT.minZ - 0.4);
    g.add(sb);

    // Team Management Board directly below Scoreboard
    const tc = document.createElement('canvas');
    tc.width = 384; tc.height = 160;
    this._tmCtx = tc.getContext('2d');
    this._tmTex = new THREE.CanvasTexture(tc);
    this._tmTex.colorSpace = THREE.SRGBColorSpace;
    this._drawTeamBoard();

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.9, 0.12), matLib.darkGreyMetal);
    post.position.set(cx, 1.45, COURT.minZ - 0.45);
    const tmMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.92),
      new THREE.MeshBasicMaterial({ map: this._tmTex, side: THREE.DoubleSide })
    );
    tmMesh.position.set(cx, 1.95, COURT.minZ - 0.38);
    g.add(post, tmMesh);

    physics.addInteractable({
      id: 'VOLLEYBALL-TEAM-BOARD',
      x: cx, y: 0, z: COURT.minZ - 0.3,
      radius: 2.8,
      label: 'Volleyball Teams & Start/Stop Match',
      onInteract: () => this.openTeamModal()
    });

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
      label: 'Serve / Hit Volleyball',
      onInteract: () => this.hitByPlayer()
    };
    physics.addInteractable(this._interactable);
  }

  _buildBots(scene) {
    this.botsA = SLOTS_A.map(([bx, bz]) => {
      const char = createStylizedStudent('aravali');
      char.root.position.set(bx, 0, bz);
      char.root.rotation.y = -Math.PI * 0.5;
      char.root.visible = false;
      scene.add(char.root);
      return { team: 'A', homeX: bx, homeZ: bz, x: bx, z: bz, char };
    });
    this.botsB = SLOTS_B.map(([bx, bz]) => {
      const char = createStylizedStudent('shivalik');
      char.root.position.set(bx, 0, bz);
      char.root.rotation.y = Math.PI * 0.5;
      char.root.visible = false;
      scene.add(char.root);
      return { team: 'B', homeX: bx, homeZ: bz, x: bx, z: bz, char };
    });
  }

  _bindModalUI() {
    this.modal = document.getElementById('vb-modal');
    if (!this.modal) return;
    document.getElementById('vb-close')?.addEventListener('click', () => this.closeTeamModal());
    document.getElementById('vb-start')?.addEventListener('click', () => this.dispatchTeamAction({ action: 'start' }));
    document.getElementById('vb-stop')?.addEventListener('click', () => this.dispatchTeamAction({ action: 'stop' }));
    document.getElementById('vb-clear-ai')?.addEventListener('click', () => this.dispatchTeamAction({ action: 'clearAI' }));
  }

  openTeamModal() {
    if (!this.modal) return;
    this.renderTeamModal();
    this.modal.classList.remove('hidden');
    document.exitPointerLock?.();
  }

  closeTeamModal() {
    this.modal?.classList.add('hidden');
  }

  isTeamModalOpen() {
    return this.modal && !this.modal.classList.contains('hidden');
  }

  dispatchTeamAction(act) {
    // Apply locally immediately for offline/solo responsiveness, then emit to server
    const selfId = this.getSelfId();
    const selfName = this.getSelfName();
    const clearMe = () => {
      for (let i = 0; i < 5; i++) {
        if (this.teamA[i]?.id === selfId) this.teamA[i] = null;
        if (this.teamB[i]?.id === selfId) this.teamB[i] = null;
      }
    };

    if (act.action === 'join') {
      const arr = act.team === 'A' ? this.teamA : this.teamB;
      if (!arr[act.slot]) { clearMe(); arr[act.slot] = { type: 'player', id: selfId, name: selfName }; }
    } else if (act.action === 'leave') {
      clearMe();
    } else if (act.action === 'addAI') {
      const arr = act.team === 'A' ? this.teamA : this.teamB;
      if (!arr[act.slot]) arr[act.slot] = { type: 'ai', name: `AI ${act.team}${act.slot + 1}` };
    } else if (act.action === 'clearAI') {
      for (let i = 0; i < 5; i++) {
        if (this.teamA[i]?.type === 'ai') this.teamA[i] = null;
        if (this.teamB[i]?.type === 'ai') this.teamB[i] = null;
      }
    } else if (act.action === 'start') {
      this.matchRunning = true;
      this.active = true;
      this.x = -8.5; this.y = 1.4; this.z = COURT.centerZ;
      this.vx = 5.5; this.vy = 5.2; this.vz = 0;
      this.audio?.playWhistle();
    } else if (act.action === 'stop') {
      this.matchRunning = false;
      this.active = false;
      this.serveCountdown = 0;
      this.x = -4.5; this.y = 0.21; this.z = COURT.centerZ;
      this.vx = this.vy = this.vz = 0;
    }

    this._syncBotVisibility();
    this._drawTeamBoard();
    this._drawScore();
    this.renderTeamModal();
    this.onTeamAction?.(act);
  }

  _syncBotVisibility() {
    for (let i = 0; i < 5; i++) {
      this.botsA[i].char.root.visible = this.teamA[i]?.type === 'ai';
      this.botsB[i].char.root.visible = this.teamB[i]?.type === 'ai';
    }
  }

  renderTeamModal() {
    const listA = document.getElementById('vb-team-a');
    const listB = document.getElementById('vb-team-b');
    const status = document.getElementById('vb-match-status');
    if (!listA || !listB) return;

    const selfId = this.getSelfId();
    if (status) status.textContent = this.matchRunning ? 'MATCH LIVE' : 'IDLE (Press Start Match)';

    const renderSide = (container, arr, team) => {
      container.innerHTML = '';
      arr.forEach((slot, idx) => {
        const row = document.createElement('div');
        row.className = 'vb-slot-row';
        const label = document.createElement('span');
        label.textContent = `${idx + 1}. ${slot ? slot.name : 'Empty'}`;
        row.appendChild(label);

        const btns = document.createElement('div');
        btns.className = 'vb-slot-btns';
        if (!slot) {
          const jBtn = document.createElement('button');
          jBtn.className = 'action-btn';
          jBtn.textContent = 'Join';
          jBtn.onclick = () => this.dispatchTeamAction({ action: 'join', team, slot: idx });

          const aiBtn = document.createElement('button');
          aiBtn.className = 'action-btn secondary';
          aiBtn.textContent = '+AI';
          aiBtn.onclick = () => this.dispatchTeamAction({ action: 'addAI', team, slot: idx });
          btns.append(jBtn, aiBtn);
        } else if (slot.type === 'player' && slot.id === selfId) {
          const lBtn = document.createElement('button');
          lBtn.className = 'action-btn secondary';
          lBtn.textContent = 'Leave';
          lBtn.onclick = () => this.dispatchTeamAction({ action: 'leave' });
          btns.appendChild(lBtn);
        }
        row.appendChild(btns);
        container.appendChild(row);
      });
    };

    renderSide(listA, this.teamA, 'A');
    renderSide(listB, this.teamB, 'B');
  }

  _drawScore() {
    const ctx = this._scCtx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 320, 112);
    ctx.strokeStyle = this.matchRunning ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 314, 106);
    ctx.fillStyle = this.matchRunning ? '#4ade80' : '#94a3b8';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    const headerText = this.serveCountdown > 0
      ? `AI SERVING IN ${Math.ceil(this.serveCountdown)}s...`
      : (this.matchRunning ? '5v5 VOLLEYBALL • LIVE' : '5v5 VOLLEYBALL • IDLE');
    ctx.fillText(headerText, 160, 24);
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 34px Arial';
    ctx.fillText(`RED ${this.scoreA}`, 84, 74);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(':', 160, 74);
    ctx.fillStyle = '#3b82f6';
    ctx.fillText(`${this.scoreB} BLUE`, 236, 74);
    this._scTex.needsUpdate = true;
  }

  _drawTeamBoard() {
    const ctx = this._tmCtx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 384, 160);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 378, 154);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('TEAM BOARD (Press E to Manage / Start)', 192, 24);

    const aCount = this.teamA.filter(Boolean).length;
    const bCount = this.teamB.filter(Boolean).length;
    ctx.font = 'bold 18px Arial';
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`TEAM A: ${aCount}/5`, 96, 62);
    ctx.fillStyle = '#3b82f6';
    ctx.fillText(`TEAM B: ${bCount}/5`, 288, 62);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px Arial';
    ctx.fillText('Join Slot • Add AI • Start / Stop', 192, 112);
    this._tmTex.needsUpdate = true;
  }

  hitByPlayer() {
    if (!this.matchRunning) {
      this.openTeamModal();
      return;
    }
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
    this.matchRunning = Boolean(vb.matchRunning);
    if (Array.isArray(vb.teamA)) this.teamA = vb.teamA;
    if (Array.isArray(vb.teamB)) this.teamB = vb.teamB;
    if (typeof vb.scoreA === 'number') this.scoreA = vb.scoreA;
    if (typeof vb.scoreB === 'number') this.scoreB = vb.scoreB;

    this._syncBotVisibility();
    this._drawScore();
    this._drawTeamBoard();
    if (this.isTeamModalOpen()) this.renderTeamModal();
    this.ballMesh.position.set(this.x, this.y, this.z);
  }

  getState() {
    return {
      x: this.x, y: this.y, z: this.z,
      vx: this.vx, vy: this.vy, vz: this.vz,
      active: this.active, matchRunning: this.matchRunning,
      scoreA: this.scoreA, scoreB: this.scoreB
    };
  }

  tick(dt) {
    this._elapsed += dt;
    if (!this.matchRunning) {
      this.ballMesh.position.set(this.x, this.y, this.z);
      this._interactable.x = this.x;
      this._interactable.z = this.z;
      return;
    }

    if (this._botCooldown > 0) this._botCooldown -= dt;

    const stepBots = (botList, teamArr) => {
      for (let i = 0; i < 5; i++) {
        const bot = botList[i];
        const isAI = teamArr[i]?.type === 'ai';
        bot.char.root.visible = isAI;
        if (!isAI) continue;

        const ballOnMySide = this.active && (bot.team === 'A' ? this.x < COURT.netX : this.x > COURT.netX);
        const tx = ballOnMySide ? Math.max(COURT.minX + 0.6, Math.min(COURT.maxX - 0.6, this.x)) : bot.homeX;
        const tz = ballOnMySide ? Math.max(COURT.minZ + 0.6, Math.min(COURT.maxZ - 0.6, this.z)) : bot.homeZ;
        const dx = tx - bot.x;
        const dz = tz - bot.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.25) {
          const spd = Math.min(3.5, dist * 3) * dt;
          bot.x += (dx / dist) * spd;
          bot.z += (dz / dist) * spd;
          bot.char.root.position.set(bot.x, 0, bot.z);
          bot.char.updateAnim(dt, 'walk', this._elapsed);
        } else {
          bot.char.updateAnim(dt, 'idle', this._elapsed);
        }

        if (this.active && this._botCooldown <= 0 && ballOnMySide && this.y < 1.9 && this.vy < 0 && Math.hypot(this.x - bot.x, this.z - bot.z) < 1.45) {
          this._botCooldown = 0.45;
          bot.char.triggerHitAnim();
          const destX = bot.team === 'A' ? -1.5 + (Math.random() - 0.5) * 3.0 : -7.5 + (Math.random() - 0.5) * 3.0;
          const destZ = COURT.centerZ + (Math.random() - 0.5) * 6.0;
          this._launchTo(destX, destZ, 1.0);
        }
      }
    };

    stepBots(this.botsA, this.teamA);
    stepBots(this.botsB, this.teamB);

    // 5-Second AI Auto-Serve countdown when ball is waiting on AI's side
    if (!this.active && this.serveCountdown > 0) {
      this.serveCountdown -= dt;
      const sec = Math.ceil(this.serveCountdown);
      if (sec !== this._lastSecShown) {
        this._lastSecShown = sec;
        this._drawScore();
      }
      if (this.serveCountdown <= 0) {
        this.serveCountdown = 0;
        this._lastSecShown = -1;
        const destX = this.servingTeam === 'A' ? -1.5 + (Math.random() - 0.5) * 2.5 : -7.5 + (Math.random() - 0.5) * 2.5;
        const destZ = COURT.centerZ + (Math.random() - 0.5) * 5.0;
        this._launchTo(destX, destZ, 1.05);
        this.audio?.playBubble();
        this._drawScore();
        this.onStateChange?.(this.getState());
      }
    }

    if (this.active) {
      this.vy -= 9.8 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;

      if (Math.abs(this.x - COURT.netX) < 0.16 && this.y > 1.2 && this.y < 2.28 && Math.abs(this.z - COURT.centerZ) < 5.2) {
        this.vx = -this.vx * 0.45;
        this.x = this.x < COURT.netX ? COURT.netX - 0.18 : COURT.netX + 0.18;
      }

      if (this.y <= 0.21) {
        this.y = 0.21;
        this.active = false;
        if (this.x < COURT.netX) {
          this.scoreB++;
          this.servingTeam = 'B';
        } else {
          this.scoreA++;
          this.servingTeam = 'A';
        }
        // Place ball on serving side
        this.x = this.servingTeam === 'A' ? -8.5 : -0.5;
        this.z = COURT.centerZ;
        this.vx = this.vy = this.vz = 0;
        const servingArr = this.servingTeam === 'A' ? this.teamA : this.teamB;
        if (servingArr.some((s) => s?.type === 'ai')) {
          this.serveCountdown = 5.0;
          this._lastSecShown = 5;
        }
        this._drawScore();
        this.audio?.playHoopScore();
        this.onStateChange?.(this.getState());
      }
    }

    this.ballMesh.position.set(this.x, this.y, this.z);
    this._interactable.x = this.x;
    this._interactable.z = this.z;
  }
}
