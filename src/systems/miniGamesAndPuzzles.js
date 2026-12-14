import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y } from '../world/campusData.js';

export class MiniGamesAndPuzzles {
  constructor(scene, physics, audio, particlePool, mpClient, onOpenModal, onCloseModal, onBanner, onAwardXp) {
    this.scene = scene;
    this.physics = physics;
    this.audio = audio;
    this.particlePool = particlePool;
    this.mpClient = mpClient;
    this.onOpenModal = onOpenModal;
    this.onCloseModal = onCloseModal;
    this.onBanner = onBanner;
    this.onAwardXp = onAwardXp;

    this.root = new THREE.Group();
    scene.add(this.root);

    this.election = { votes: {}, winnerId: null, winnerName: null };
    this.safeUnlocked = false;
    this.drillShakeTimer = 0;
    this._bagAngle = 0;
    this._bagVel = 0;
    this._bookcaseOpen = false;
    this._bookcaseSlide = 0;
    this._flameIdx = 0;
    this._ringChallengeActive = false;
    this._ringTimer = 0;
    this._ringsCleared = 0;

    this._buildSnakePc();
    this._buildSecretBookcase();
    this._buildDetentionVent();
    this._buildVotingBooth();
    this._buildTalentMic();
    this._buildPunchingBag();
    this._buildDroneRings();
    this._buildScienceExhibits();
    this._buildBusStuntRamp();
    this._buildPrincipalSafe();
  }

  _buildSnakePc() {
    const comp = CAMPUS_ROOMS.find((r) => r.labType === 'computers' || /computer lab/i.test(r.name));
    if (!comp) return;
    const cx = (comp.bounds.x1 + comp.bounds.x2) * 0.5;
    const cz = (comp.bounds.z1 + comp.bounds.z2) * 0.5;
    this.physics.addInteractable({
      id: 'PC-NEON-SNAKE',
      x: cx, y: FLOOR_Y[comp.floor], z: cz,
      radius: 2.8,
      label: 'Play Neon Snake Retro Mini-Game',
      onInteract: () => this._openSnakeGame()
    });
  }

  _openSnakeGame() {
    this.onOpenModal({
      tag: 'COMPUTER LAB • RETRO ARCADE',
      title: 'Neon Snake 1981 (Arrows / WASD / Buttons)',
      body: `
        <div style="text-align:center;">
          <div id="snake-score" style="font-weight:700;color:#4ade80;margin-bottom:6px;">Score: 0</div>
          <canvas id="snake-canvas" width="240" height="240" style="background:#020617;border:2px solid #38bdf8;border-radius:8px;max-width:100%;"></canvas>
          <div style="display:grid;grid-template-columns:repeat(3,48px);gap:6px;justify-content:center;margin-top:8px;">
            <div></div><button class="snk-d" data-dir="U" style="padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;">▲</button><div></div>
            <button class="snk-d" data-dir="L" style="padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;">◀</button>
            <button class="snk-d" data-dir="D" style="padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;">▼</button>
            <button class="snk-d" data-dir="R" style="padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid #475569;">▶</button>
          </div>
        </div>
      `
    });
    setTimeout(() => {
      const cvs = document.getElementById('snake-canvas');
      if (!cvs) return;
      const ctx = cvs.getContext('2d');
      let snake = [{ x: 6, y: 6 }];
      let dir = { x: 1, y: 0 };
      let food = { x: 10, y: 6 };
      let score = 0;

      const setDir = (d) => {
        if (d === 'U' && dir.y === 0) dir = { x: 0, y: -1 };
        if (d === 'D' && dir.y === 0) dir = { x: 0, y: 1 };
        if (d === 'L' && dir.x === 0) dir = { x: -1, y: 0 };
        if (d === 'R' && dir.x === 0) dir = { x: 1, y: 0 };
      };
      document.querySelectorAll('.snk-d').forEach((b) => b.addEventListener('click', () => setDir(b.dataset.dir)));
      const onKey = (e) => {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') setDir('U');
        if (e.code === 'ArrowDown' || e.code === 'KeyS') setDir('D');
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') setDir('L');
        if (e.code === 'ArrowRight' || e.code === 'KeyD') setDir('R');
      };
      window.addEventListener('keydown', onKey);

      const timer = setInterval(() => {
        if (!document.getElementById('snake-canvas')) {
          clearInterval(timer);
          window.removeEventListener('keydown', onKey);
          return;
        }
        const head = { x: (snake[0].x + dir.x + 15) % 15, y: (snake[0].y + dir.y + 15) % 15 };
        if (snake.some((s) => s.x === head.x && s.y === head.y)) {
          snake = [{ x: 6, y: 6 }];
          score = 0;
        } else {
          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            score += 10;
            this.audio?.playChatDing();
            this.onAwardXp?.(5, 3);
            food = { x: Math.floor(Math.random() * 15), y: Math.floor(Math.random() * 15) };
          } else {
            snake.pop();
          }
        }
        const scEl = document.getElementById('snake-score');
        if (scEl) scEl.textContent = `Score: ${score}`;
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, 240, 240);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(food.x * 16 + 2, food.y * 16 + 2, 12, 12);
        ctx.fillStyle = '#4ade80';
        for (const s of snake) ctx.fillRect(s.x * 16 + 1, s.y * 16 + 1, 14, 14);
      }, 130);
    }, 40);
  }

  _buildSecretBookcase() {
    const lib = CAMPUS_ROOMS.find((r) => /senior library/i.test(r.name)) || CAMPUS_ROOMS.find((r) => r.category === 'library');
    if (!lib) return;
    const cx = (lib.bounds.x1 + lib.bounds.x2) * 0.5 + 2.2;
    const cy = FLOOR_Y[lib.floor];
    const cz = (lib.bounds.z1 + lib.bounds.z2) * 0.5;

    this._bookcase = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
    );
    this._bookcaseBaseX = cx;
    this._bookcase.position.set(cx, cy + 1.25, cz);
    const ledger = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.28, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.85 })
    );
    ledger.position.set(0.4, 0.2, 0.26);
    this._bookcase.add(ledger);
    this.root.add(this._bookcase);

    this.physics.addInteractable({
      id: 'SECRET-BOOKCASE',
      x: cx, y: cy, z: cz + 0.8,
      radius: 2.4,
      label: 'Pull "1981 Forbidden Ledger" (Secret Bookcase)',
      onInteract: () => {
        this._bookcaseOpen = !this._bookcaseOpen;
        this.audio?.playDoorSound(true);
        this.onBanner?.('SECRET PASSAGE', this._bookcaseOpen ? '1981 Library Bookcase slid open!' : 'Secret Bookcase closed.');
      }
    });
  }

  _buildDetentionVent() {
    const vent = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.6, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 })
    );
    vent.position.set(-0.2, 0.45, 19.6);
    this.root.add(vent);

    this.physics.addInteractable({
      id: 'DETENTION-ESCAPE-VENT',
      x: -0.2, y: 0, z: 19.2,
      radius: 2.2,
      label: 'Crawl Out Loose Detention Vent (Shortcut to Courtyard)',
      onInteract: () => {
        this.audio?.playDoorSound(true);
        this.onEscapeDetention?.();
      }
    });
  }

  _buildVotingBooth() {
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.3, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.4 })
    );
    booth.position.set(5.5, 1.6, 13.5);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screen.position.set(5.5, 2.0, 13.21);
    screen.rotation.y = Math.PI;
    this.root.add(booth, screen);

    this.physics.addInteractable({
      id: 'EVM-VOTING-BOOTH',
      x: 5.5, y: 0.95, z: 13.0,
      radius: 2.5,
      label: 'Vote for School Head Boy / Head Girl (EVM)',
      onInteract: () => this._openVotingModal()
    });
  }

  _openVotingModal() {
    const candidates = this.getCandidates?.() || [];
    const winnerTxt = this.election.winnerName ? `Current Leader: <b>${this.election.winnerName}</b>` : 'No votes cast yet!';
    const btns = candidates.map(
      (c) => `<button type="button" class="evm-vote-btn" data-id="${c.id}" style="display:block;width:100%;padding:9px;margin:5px 0;border-radius:8px;border:1px solid #38bdf8;background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">🗳️ Vote for ${c.name}</button>`
    ).join('');

    this.onOpenModal({
      tag: 'SHIV VANI STUDENT COUNCIL • EVM',
      title: 'Head Boy / Head Girl Election',
      body: `<p style="margin-bottom:8px;">${winnerTxt}</p><div>${btns || '<i>Invite friends to vote!</i>'}</div>`
    });
    setTimeout(() => {
      document.querySelectorAll('.evm-vote-btn').forEach((b) => {
        b.addEventListener('click', () => {
          this.mpClient?.sendElectionVote(b.dataset.id);
          this.audio?.playSwitchClick();
          this.onAwardXp?.(10, 5);
          this.onCloseModal?.();
        });
      });
    }, 30);
  }

  _buildTalentMic() {
    const aud = CAMPUS_ROOMS.find((r) => r.category === 'auditorium');
    if (!aud) return;
    const cx = (aud.bounds.x1 + aud.bounds.x2) * 0.5 + 2.5;
    const cy = FLOOR_Y[aud.floor];
    const cz = (aud.bounds.z1 + aud.bounds.z2) * 0.5;
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.14, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85 })
    );
    stand.position.set(cx, cy + 0.68, cz);
    this.root.add(stand);
    this.physics.addInteractable({
      id: 'AUD-TALENT-MIC',
      x: cx, y: cy, z: cz,
      radius: 2.5,
      label: 'Perform on Talent Show Mic!',
      onInteract: () => {
        this.audio?.playHoopScore();
        this.particlePool?.burstConfetti(cx, cy + 1.5, cz);
        this.onAwardXp?.(15, 10);
        this.onBanner?.('🎤 TALENT SHOW', 'Standing ovation & crowd applause in Auditorium!');
      }
    });
  }

  _buildPunchingBag() {
    const bx = 11.5, by = 0, bz = -9.5;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 2.6, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 })
    );
    frame.position.set(bx - 0.55, 1.3, bz);
    this._bagPivot = new THREE.Group();
    this._bagPivot.position.set(bx, 2.4, bz);
    const bag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 })
    );
    bag.position.y = -0.85;
    this._bagPivot.add(bag);
    this.root.add(frame, this._bagPivot);

    this.physics.addInteractable({
      id: 'GYM-PUNCHING-BAG',
      x: bx, y: by, z: bz + 0.9,
      radius: 2.4,
      label: 'Punch / Kick Karate Punching Bag!',
      onInteract: () => {
        const power = Math.floor(65 + Math.random() * 35);
        this._bagVel = 7.5;
        this.audio?.playFightPunch();
        this.onAwardXp?.(5, 2);
        this.onBanner?.('🥊 POWER METER', `SMASH! Impact Power: ${power}%`);
      }
    });
  }

  _buildDroneRings() {
    const spots = [
      [0, 5.5, 0], [6, 7.5, -6], [-6, 9.5, 6], [0, 13.0, 0],
      [-10, 18.5, -10], [10, 19.5, -10], [10, 19.5, 10], [0, 20.5, 0]
    ];
    const ringGeo = new THREE.TorusGeometry(1.3, 0.12, 8, 18);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    this._rings = spots.map(([x, y, z]) => {
      const m = new THREE.Mesh(ringGeo, ringMat);
      m.position.set(x, y, z);
      this.root.add(m);
      return { mesh: m, cleared: false };
    });

    this.physics.addInteractable({
      id: 'DRONE-SKY-RINGS',
      x: -11.5, y: 16.8, z: 10.5,
      radius: 2.8,
      label: 'Start Drone Sky-Ring Challenge (60s)',
      onInteract: () => {
        this._ringChallengeActive = true;
        this._ringTimer = 60;
        this._ringsCleared = 0;
        this._rings.forEach((r) => { r.cleared = false; r.mesh.visible = true; });
        this.onBanner?.('🛸 SKY-RING CHALLENGE', 'Fly your FPV Drone through all 8 glowing cyan rings in 60s!');
      }
    });
  }

  _buildScienceExhibits() {
    const phy = CAMPUS_ROOMS.find((r) => r.labType === 'physics' || /physics/i.test(r.name));
    if (phy) {
      const cx = (phy.bounds.x1 + phy.bounds.x2) * 0.5;
      const cz = (phy.bounds.z1 + phy.bounds.z2) * 0.5;
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.15 })
      );
      sphere.position.set(cx, FLOOR_Y[phy.floor] + 1.25, cz);
      this.root.add(sphere);
      this.physics.addInteractable({
        id: 'PHYSICS-PLASMA-BALL',
        x: cx, y: FLOOR_Y[phy.floor], z: cz,
        radius: 2.5,
        label: 'Touch Van de Graaff Plasma Sphere',
        onInteract: () => {
          this.audio?.playSpark();
          this.particlePool?.burstAntiGrav(sphere.position);
          this.onAwardXp?.(8, 3);
        }
      });
    }

    const chem = CAMPUS_ROOMS.find((r) => r.labType === 'chemistry' || /chemistry/i.test(r.name));
    if (chem) {
      const cx = (chem.bounds.x1 + chem.bounds.x2) * 0.5 + 1.5;
      const cz = (chem.bounds.z1 + chem.bounds.z2) * 0.5;
      this._flameMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 8), this._flameMat);
      flame.position.set(cx, FLOOR_Y[chem.floor] + 1.15, cz);
      this.root.add(flame);
      this.physics.addInteractable({
        id: 'CHEM-FLAME-TEST',
        x: cx, y: FLOOR_Y[chem.floor], z: cz,
        radius: 2.5,
        label: 'Test Rainbow Flame Burners',
        onInteract: () => {
          const cols = [0x22c55e, 0xa855f7, 0xf43f5e, 0x38bdf8];
          this._flameIdx = (this._flameIdx + 1) % cols.length;
          this._flameMat.color.setHex(cols[this._flameIdx]);
          this.audio?.playFizz();
        }
      });
    }
  }

  _buildBusStuntRamp() {
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.3, 4.6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })
    );
    ramp.position.set(-22.2, 0.6, 25.5);
    ramp.rotation.x = -0.26;
    this.root.add(ramp);
  }

  _buildPrincipalSafe() {
    const pRoom = CAMPUS_ROOMS.find((r) => r.id === 'PRINCIPAL' || /principal/i.test(r.name));
    if (!pRoom) return;
    const cx = (pRoom.bounds.x1 + pRoom.bounds.x2) * 0.5 + 1.2;
    const cz = (pRoom.bounds.z1 + pRoom.bounds.z2) * 0.5;
    const safe = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.75, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 })
    );
    safe.position.set(cx, 0.4, cz);
    this.root.add(safe);

    this.physics.addInteractable({
      id: 'PRINCIPAL-SECRET-SAFE',
      x: cx, y: 0, z: cz,
      radius: 2.2,
      label: "Open Principal's Secret Safe (4-Digit Code)",
      onInteract: () => this._openSafeModal()
    });
  }

  _openSafeModal() {
    this.onOpenModal({
      tag: "PRINCIPAL'S OFFICE • LOCKED SAFE",
      title: 'Enter 4-Digit Founding Year Code',
      body: `<p style="font-size:12px;color:#94a3b8;margin-bottom:8px;">Hint: Check the school entrance banner ("ESTD. ____")</p>
        <div style="display:flex;gap:8px;"><input id="safe-code-inp" type="text" maxlength="4" placeholder="1981" style="flex:1;padding:8px;border-radius:8px;background:#0f172a;color:#fff;border:1px solid #475569;"/><button id="safe-try-btn" style="padding:8px 14px;border-radius:8px;background:#f59e0b;color:#0f172a;font-weight:800;border:none;cursor:pointer;">Unlock</button></div>`
    });
    setTimeout(() => {
      document.getElementById('safe-try-btn')?.addEventListener('click', () => {
        const val = document.getElementById('safe-code-inp')?.value.trim();
        if (val === '1981') {
          this.safeUnlocked = true;
          this.audio?.playHoopScore();
          this.onAwardXp?.(40, 25);
          this.onCloseModal?.();
          this.onUnlockTimeWatch?.();
          this.onBanner?.('🔓 SAFE UNLOCKED!', 'Found Golden Principal Badge & 1981 Time-Freeze Pocket Watch!');
        } else {
          this.audio?.playWalkieSquelch();
        }
      });
    }, 30);
  }

  tick(dt, timeSec, dronePos, droneActive, camera) {
    // 1. Secret Bookcase smooth slide
    if (this._bookcase) {
      const target = this._bookcaseOpen ? 2.2 : 0;
      this._bookcaseSlide += (target - this._bookcaseSlide) * Math.min(1, dt * 5);
      this._bookcase.position.x = this._bookcaseBaseX + this._bookcaseSlide;
    }

    // 2. Punching Bag swing physics
    if (this._bagPivot) {
      this._bagAngle += this._bagVel * dt;
      this._bagVel -= this._bagAngle * 22 * dt;
      this._bagVel *= Math.max(0, 1 - dt * 2.4);
      this._bagPivot.rotation.x = this._bagAngle;
    }

    // 3. Drone Sky-Rings
    if (this._ringChallengeActive) {
      this._ringTimer -= dt;
      for (const r of this._rings) {
        r.mesh.rotation.y = timeSec * 1.5;
        if (!r.cleared && droneActive && dronePos.distanceTo(r.mesh.position) < 2.2) {
          r.cleared = true;
          r.mesh.visible = false;
          this._ringsCleared++;
          this.audio?.playChatDing();
          this.onAwardXp?.(10, 5);
        }
      }
      if (this._ringsCleared >= this._rings.length) {
        this._ringChallengeActive = false;
        this.onBanner?.('🏆 DRONE MASTER!', 'Cleared all 8 Sky-Rings!');
        this.onAwardXp?.(40, 20);
      } else if (this._ringTimer <= 0) {
        this._ringChallengeActive = false;
        this.onBanner?.('TIME UP', `Cleared ${this._ringsCleared}/8 Drone Sky-Rings.`);
      }
    }

    // 4. Drill earthquake camera shake
    if (this.drillShakeTimer > 0 && camera) {
      this.drillShakeTimer -= dt;
      camera.position.x += Math.sin(timeSec * 42) * 0.03;
    }
  }
}
