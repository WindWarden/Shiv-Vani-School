import * as THREE from 'three';

const SHARED_GEO = {
  torso: new THREE.BoxGeometry(0.36, 0.56, 0.2),
  head: new THREE.SphereGeometry(0.16, 10, 8),
  leg: new THREE.BoxGeometry(0.14, 0.56, 0.14),
  arm: new THREE.BoxGeometry(0.11, 0.48, 0.11),
  pack: new THREE.BoxGeometry(0.28, 0.36, 0.14)
};

const CHATTER_LINES = [
  'Maths test hai aaj!',
  'Canteen chal?',
  'PT Sir aa rahe!',
  'Homework kiya?',
  'Free period hai kya?',
  'Samosa milega aaj!',
  'Bell bajne wali hai!'
];

// Precomputed 3D Waypoint Graph (zero per-frame navmesh cost)
const GRAPH_NODES = {
  gate:       { x: -7.5, y: 0.0, z: 33.5, links: ['breezeway', 'backGate'] },
  backGate:   { x: -22.0, y: 0.0, z: 33.5, links: ['gate', 'busBay'] },
  busBay:     { x: -20.5, y: 0.0, z: 8.2, links: ['backGate', 'breezeway'] },
  breezeway:  { x: -7.5, y: 0.0, z: 21.0, links: ['gate', 'busBay', 'courtyard', 'staffRoom', 'principal'] },
  staffRoom:  { x: 5.5, y: 0.0, z: 20.5, links: ['breezeway', 'stage'] },
  principal:  { x: -1.2, y: 0.0, z: 18.2, links: ['breezeway', 'courtyard'] },
  courtyard:  { x: 0.0, y: 0.0, z: 2.0, links: ['breezeway', 'stage', 'cafeteria', 'washroom', 'corridorF0'] },
  stage:      { x: 7.5, y: 0.95, z: 12.0, links: ['courtyard', 'staffRoom', 'stairsF0'] },
  cafeteria:  { x: -23.0, y: 0.0, z: 21.5, links: ['courtyard', 'breezeway'] },
  washroom:   { x: -23.5, y: 0.0, z: -18.5, links: ['corridorF0'] },
  corridorF0: { x: 0.0, y: 0.0, z: -13.5, links: ['courtyard', 'washroom', 'stairsF0'] },
  stairsF0:   { x: 15.0, y: 0.0, z: 14.5, links: ['stage', 'corridorF0', 'stairsF1'] },
  stairsF1:   { x: 15.0, y: 4.2, z: 14.5, links: ['stairsF0', 'corridorF1', 'stairsF2'] },
  corridorF1: { x: 0.0, y: 4.2, z: -13.5, links: ['stairsF1', 'compLab', 'classF1'] },
  compLab:    { x: -18.0, y: 4.2, z: -21.0, links: ['corridorF1'] },
  classF1:    { x: 12.0, y: 4.2, z: -21.0, links: ['corridorF1'] },
  stairsF2:   { x: 15.0, y: 8.4, z: 14.5, links: ['stairsF1', 'corridorF2', 'stairsF3'] },
  corridorF2: { x: 0.0, y: 8.4, z: -13.5, links: ['stairsF2', 'chemLab', 'classF2'] },
  chemLab:    { x: -23.5, y: 8.4, z: -2.0, links: ['corridorF2'] },
  classF2:    { x: 12.0, y: 8.4, z: -21.0, links: ['corridorF2'] },
  stairsF3:   { x: 15.0, y: 12.6, z: 14.5, links: ['stairsF2', 'auditorium', 'corridorF3'] },
  auditorium: { x: 6.0, y: 12.6, z: 20.5, links: ['stairsF3'] },
  corridorF3: { x: 0.0, y: 12.6, z: -13.5, links: ['stairsF3'] }
};

function buildNextHopTable() {
  const nextHop = {};
  const keys = Object.keys(GRAPH_NODES);
  for (const dst of keys) {
    nextHop[dst] = {};
    const q = [dst];
    const visited = new Set([dst]);
    nextHop[dst][dst] = dst;
    while (q.length) {
      const cur = q.shift();
      for (const nb of GRAPH_NODES[cur].links) {
        if (!visited.has(nb)) {
          visited.add(nb);
          nextHop[dst][nb] = cur;
          q.push(nb);
        }
      }
    }
  }
  return nextHop;
}
const NEXT_HOP = buildNextHopTable();

function makeLightweightNpc(shirtColor, pantsColor, withBackpack = false) {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2a87e, roughness: 0.7 });

  const legL = new THREE.Mesh(SHARED_GEO.leg, pantsMat);
  legL.position.set(-0.09, 0.28, 0);
  const legR = new THREE.Mesh(SHARED_GEO.leg, pantsMat);
  legR.position.set(0.09, 0.28, 0);
  const armL = new THREE.Mesh(SHARED_GEO.arm, shirtMat);
  armL.position.set(-0.24, 0.84, 0);
  const armR = new THREE.Mesh(SHARED_GEO.arm, shirtMat);
  armR.position.set(0.24, 0.84, 0);
  const torso = new THREE.Mesh(SHARED_GEO.torso, shirtMat);
  torso.position.y = 0.84;
  const head = new THREE.Mesh(SHARED_GEO.head, skinMat);
  head.position.y = 1.3;

  g.add(legL, legR, armL, armR, torso, head);
  let pack = null;
  if (withBackpack) {
    pack = new THREE.Mesh(SHARED_GEO.pack, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
    pack.position.set(0, 0.86, -0.16);
    g.add(pack);
  }
  return { root: g, legL, legR, armL, armR, pack };
}

function makeBubbleSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.65, 0.42, 1);
  sprite.visible = false;
  return { sprite, canvas, ctx: canvas.getContext('2d'), tex, timer: 0, owner: null };
}

export class LivingSchoolSystem {
  constructor(scene, audio, busSystem = null, onPaBanner = null) {
    this.scene = scene;
    this.audio = audio;
    this.busSystem = busSystem;
    this.onPaBanner = onPaBanner;

    this.root = new THREE.Group();
    scene.add(this.root);

    this.students = [];
    this.teachers = [];
    this.parents = [];
    this.vehicles = [];
    this.bubbles = [];

    this._chaseTimer = 0;
    this._detentionCooldown = 0;
    this._lastPhaseKey = '';
    this._chatterTimer = 3.0;
    this._fightCooldown = 25;
    this._fightState = null; // { a, b, stage: 'argue'|'walk'|'scuffle'|'busted'|'detention', timer }

    this._initPool();
  }

  _initPool() {
    // 1. 18 Pooled AI Students with Backpacks
    const houseShirts = [0xdc2626, 0x16a34a, 0x2563eb, 0xeab308];
    const startNodes = ['gate', 'backGate', 'busBay', 'courtyard'];
    for (let i = 0; i < 18; i++) {
      const npc = makeLightweightNpc(houseShirts[i % 4], 0x334155, true);
      const sn = startNodes[i % startNodes.length];
      const p = GRAPH_NODES[sn];
      npc.root.position.set(p.x + ((i % 3) - 1) * 0.9, p.y, p.z + ((i % 2) - 0.5) * 0.9);
      this.root.add(npc.root);
      this.students.push({
        ...npc,
        curNode: sn,
        targetNode: 'courtyard',
        offset: { x: ((i % 5) - 2) * 0.85, z: (Math.floor(i / 5) - 1.5) * 0.95 },
        spd: 1.9 + (i % 4) * 0.25,
        stunTimer: 0,
        isMonitor: i < 2,
        isBusRider: i % 3 === 0,
        despawned: false
      });
    }

    // 2. 4 Pooled Teachers (Diksha Mam, Sneha Mam, 2 Class Teachers)
    const teacherCols = [0x9333ea, 0x0d9488, 0xb45309, 0xbe185d];
    for (let i = 0; i < 4; i++) {
      const t = makeLightweightNpc(teacherCols[i], 0x1e293b, false);
      const sp = GRAPH_NODES.staffRoom;
      t.root.position.set(sp.x + (i - 1.5) * 0.8, sp.y, sp.z);
      this.root.add(t.root);
      this.teachers.push({
        ...t,
        curNode: 'staffRoom',
        targetNode: 'staffRoom',
        offset: { x: (i - 1.5) * 0.7, z: 0 },
        spd: 2.2
      });
    }

    // 3. Main Gate Watchman
    this.watchman = makeLightweightNpc(0xa16207, 0x78350f, false);
    this.watchman.root.position.set(-10.2, 0, 30.8);
    this.root.add(this.watchman.root);

    // 4. Patrolling PT Sir (Blue Tracksuit)
    this.ptSir = makeLightweightNpc(0x1d4ed8, 0x1e293b, false);
    this.ptSir.root.position.set(4, 0, 4);
    this.ptSirPts = [
      { x: -10, y: 0, z: 6 },
      { x: 10, y: 0, z: 6 },
      { x: 10, y: 0, z: -9 },
      { x: -10, y: 0, z: -9 }
    ];
    this.ptSirWp = 1;
    this.root.add(this.ptSir.root);

    // 5. 5 Dispersal Parents + 4 Parked Parent Vehicles (2 Motorcycles + 2 Cars) along Palam-Dabri Road
    const parentCols = [0x475569, 0x0f766e, 0x7c2d12, 0x4338ca, 0x9f1239];
    for (let i = 0; i < 5; i++) {
      const p = makeLightweightNpc(parentCols[i], 0x0f172a, false);
      p.root.position.set(-12 + i * 3.2, 0, 34.5 + (i % 2) * 1.2);
      p.root.visible = false;
      this.root.add(p.root);
      this.parents.push(p);
    }

    const carMat1 = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.4 });
    const carMat2 = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.35 });
    const bikeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 });

    for (const [vx, vz, isBike, mat] of [
      [-14.5, 36.2, false, carMat1],
      [2.5, 36.2, false, carMat2],
      [-4.2, 35.4, true, bikeMat],
      [-23.5, 35.6, true, bikeMat]
    ]) {
      const v = new THREE.Group();
      const body = new THREE.Mesh(
        isBike ? new THREE.BoxGeometry(0.45, 0.65, 1.5) : new THREE.BoxGeometry(1.8, 0.95, 3.8),
        mat
      );
      body.position.y = isBike ? 0.5 : 0.65;
      body.rotation.y = Math.PI * 0.5;
      v.add(body);
      v.position.set(vx, 0, vz);
      v.visible = false;
      this.root.add(v);
      this.vehicles.push(v);
    }

    // 6. 4 Pooled Floating Speech Bubbles + Washroom Scuffle Dust Cloud
    for (let i = 0; i < 4; i++) {
      const b = makeBubbleSprite();
      this.root.add(b.sprite);
      this.bubbles.push(b);
    }
    this._scuffleDust = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 })
    );
    this._scuffleDust.visible = false;
    this.root.add(this._scuffleDust);
  }

  _showNpcBubble(npc, text, duration = 3.2) {
    const slot = this.bubbles.find((b) => b.timer <= 0) || this.bubbles[0];
    const ctx = slot.ctx;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.fillRect(6, 6, 244, 48);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 48);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text).slice(0, 24), 128, 30);
    slot.tex.needsUpdate = true;
    slot.owner = npc;
    slot.timer = duration;
    slot.sprite.visible = true;
  }

  alertPtSir() {
    if (this._chaseTimer <= 0) this.audio?.playWhistle();
    this._chaseTimer = 15.0;
  }

  checkBalloonHit(ballPos, isLocal) {
    for (const s of this.students) {
      if (!s.root.visible) continue;
      if (Math.hypot(s.root.position.x - ballPos.x, s.root.position.z - ballPos.z) < 0.7 &&
          Math.abs(s.root.position.y + 0.8 - ballPos.y) < 1.0) {
        s.stunTimer = 2.5;
        if (isLocal) this.alertPtSir();
        return true;
      }
    }
    if (Math.hypot(this.ptSir.root.position.x - ballPos.x, this.ptSir.root.position.z - ballPos.z) < 0.8 &&
        Math.abs(this.ptSir.root.position.y + 0.8 - ballPos.y) < 1.0) {
      if (isLocal) this.alertPtSir();
      return true;
    }
    return false;
  }

  _moveNpcAlongGraph(npc, dt, timeSec, animateLimbs) {
    const nextKey = NEXT_HOP[npc.targetNode]?.[npc.curNode] || npc.targetNode;
    const wp = GRAPH_NODES[nextKey];
    if (!wp) return;

    const tx = wp.x + (nextKey === npc.targetNode ? npc.offset.x : 0);
    const tz = wp.z + (nextKey === npc.targetNode ? npc.offset.z : 0);
    const dx = tx - npc.root.position.x;
    const dy = wp.y - npc.root.position.y;
    const dz = tz - npc.root.position.z;
    const d = Math.hypot(dx, dy, dz);

    if (d < 0.35) {
      npc.curNode = nextKey;
      if (animateLimbs) {
        npc.legL.rotation.x *= 0.7;
        npc.legR.rotation.x *= 0.7;
      }
      return;
    }

    const step = Math.min(d, npc.spd * dt);
    npc.root.position.x += (dx / d) * step;
    npc.root.position.y += (dy / d) * step;
    npc.root.position.z += (dz / d) * step;
    if (Math.hypot(dx, dz) > 0.05) {
      npc.root.rotation.y = Math.atan2(dx, dz);
    }
    if (animateLimbs) {
      const sw = Math.sin(timeSec * 8.5) * 0.52;
      npc.legL.rotation.x = sw;
      npc.legR.rotation.x = -sw;
      npc.armL.rotation.x = -sw * 0.7;
      npc.armR.rotation.x = sw * 0.7;
    }
  }

  _onPhaseChanged(sched) {
    const { phaseId, periodNum, inTransition, isAuditoriumAssembly } = sched;
    if (phaseId === 'assembly') {
      const dst = isAuditoriumAssembly ? 'auditorium' : 'stage';
      this.students.forEach((s) => { s.despawned = false; s.targetNode = dst; });
      this.teachers.forEach((t) => { t.targetNode = dst; });
      this.busSystem?.setAutoDispersal(false);
      this.onPaBanner?.('MORNING ASSEMBLY', isAuditoriumAssembly ? 'Please gather in the Top-Floor Auditorium!' : 'Line up at the Courtyard Assembly Stage!');
    } else if (phaseId === 'period') {
      if (inTransition) {
        this.audio?.playSchoolBell();
        // Transition: students stroll, Class Monitors stand in front of classes
        this.students.forEach((s, i) => {
          s.despawned = false;
          s.targetNode = s.isMonitor ? (i === 0 ? 'classF1' : 'classF2') : ['corridorF0', 'corridorF1', 'corridorF2'][i % 3];
        });
        this.teachers.forEach((t) => { t.targetNode = 'staffRoom'; });
      } else {
        const classNodes = periodNum >= 5 ? ['compLab', 'chemLab', 'classF1', 'classF2'] : ['classF1', 'classF2', 'corridorF1', 'corridorF2'];
        this.students.forEach((s, i) => { s.targetNode = classNodes[i % classNodes.length]; });
        this.teachers.forEach((t, i) => { t.targetNode = classNodes[i % classNodes.length]; });
      }
    } else if (phaseId === 'recess') {
      this.audio?.playSchoolBell();
      this.onPaBanner?.('RECESS BREAK', 'Lunch Bell! Head to the Cafeteria & Courtyard!');
      const spots = ['cafeteria', 'courtyard', 'stage', 'breezeway'];
      this.students.forEach((s, i) => { s.targetNode = spots[i % spots.length]; });
      this.teachers.forEach((t) => { t.targetNode = 'staffRoom'; });
    } else if (phaseId === 'dispersal') {
      this.audio?.playSchoolBell();
      this.onPaBanner?.('DISPERSAL (CHUTTI!)', 'School buses & parents waiting outside Main Gate!');
      this.students.forEach((s, i) => {
        s.targetNode = s.isBusRider ? 'busBay' : (i % 2 === 0 ? 'gate' : 'backGate');
      });
      this.teachers.forEach((t) => { t.targetNode = 'staffRoom'; });
      this.busSystem?.setAutoDispersal(true);
    } else if (phaseId === 'dusk' || phaseId === 'night') {
      this.busSystem?.setAutoDispersal(false);
      this._fightState = null;
      this._scuffleDust.visible = false;
    }
  }

  tick(dt, timeSec, nightFactor, playerPos, isHiddenOrBus = false, sched = null) {
    if (this._detentionCooldown > 0) this._detentionCooldown -= dt;

    const phaseKey = sched ? `${sched.phaseId}_${sched.periodNum}_${sched.inTransition}` : 'day';
    if (sched && phaseKey !== this._lastPhaseKey) {
      this._lastPhaseKey = phaseKey;
      this._onPhaseChanged(sched);
    }

    const phaseId = sched?.phaseId || (nightFactor >= 0.45 ? 'night' : 'period');
    const showStudents = phaseId !== 'dusk' && phaseId !== 'night';
    const showParents = phaseId === 'dispersal';

    // Parents & Vehicles along Palam-Dabri Road during Dispersal
    for (const p of this.parents) p.root.visible = showParents;
    for (const v of this.vehicles) v.visible = showParents;

    // 1. Update Students (with 30m Animation LOD & Dispersal despawn)
    for (const s of this.students) {
      if (!showStudents || s.despawned) {
        s.root.visible = false;
        continue;
      }
      s.root.visible = true;
      if (s.stunTimer > 0) {
        s.stunTimer -= dt;
        s.root.rotation.y += dt * 10;
        continue;
      }
      const distSq = s.root.position.distanceToSquared(playerPos);
      const near = distSq < 900; // 30m LOD
      this._moveNpcAlongGraph(s, dt, timeSec, near);

      if (phaseId === 'dispersal' && (s.curNode === 'gate' || s.curNode === 'backGate' || s.curNode === 'busBay')) {
        s.despawned = true;
      }
    }

    // 2. Update Teachers
    for (const t of this.teachers) {
      t.root.visible = showStudents;
      if (!showStudents) continue;
      const near = t.root.position.distanceToSquared(playerPos) < 900;
      this._moveNpcAlongGraph(t, dt, timeSec, near);
    }

    // 3. Watchman at Main Gate (stays during Dusk too, hides at Night Lockdown)
    this.watchman.root.visible = phaseId !== 'night';
    if (this.watchman.root.visible) {
      this.watchman.root.position.x = -9.8 + Math.sin(timeSec * 0.45) * 1.4;
      this.watchman.root.rotation.y = Math.cos(timeSec * 0.45) > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }

    // 4. Ambient Student Chatter (within 15m)
    if (showStudents) {
      this._chatterTimer -= dt;
      if (this._chatterTimer <= 0) {
        this._chatterTimer = 4.5 + Math.random() * 3.5;
        const nearby = this.students.filter((s) => s.root.visible && s.root.position.distanceToSquared(playerPos) < 225);
        if (nearby.length) {
          const speaker = nearby[Math.floor(Math.random() * nearby.length)];
          this._showNpcBubble(speaker, CHATTER_LINES[Math.floor(Math.random() * CHATTER_LINES.length)], 3.2);
        }
      }
    }

    // 5. Random Washroom Fights during Transition / Recess + PT Sir Bust
    if (showStudents && (sched?.inTransition || phaseId === 'recess') && !this._fightState) {
      this._fightCooldown -= dt;
      if (this._fightCooldown <= 0) {
        this._fightCooldown = 45;
        const a = this.students[1];
        const b = this.students[2];
        a.targetNode = 'washroom';
        b.targetNode = 'washroom';
        this._showNpcBubble(a, 'Tu washroom aa!', 3.0);
        this._fightState = { a, b, stage: 'walk', timer: 14 };
      }
    }
    if (this._fightState) {
      const fs = this._fightState;
      fs.timer -= dt;
      if (fs.stage === 'walk' && fs.a.curNode === 'washroom' && fs.b.curNode === 'washroom') {
        fs.stage = 'scuffle';
        fs.timer = 10;
        this._scuffleDust.position.set(fs.a.root.position.x, 0.9, fs.a.root.position.z);
        this._scuffleDust.visible = true;
      } else if (fs.stage === 'scuffle') {
        fs.a.armL.rotation.x = Math.sin(timeSec * 18) * 1.3;
        fs.b.armR.rotation.x = Math.cos(timeSec * 18) * 1.3;
        this._scuffleDust.scale.setScalar(0.85 + Math.sin(timeSec * 14) * 0.25);
        if (fs.timer <= 0 || this.ptSir.root.position.distanceTo(fs.a.root.position) < 8) {
          fs.stage = 'busted';
          fs.timer = 6;
          this._scuffleDust.visible = false;
          this.audio?.playWhistle();
          this._showNpcBubble(this.ptSir, 'Principal Office chalo!', 3.5);
          this._showNpcBubble(fs.a, 'Sorry Sir!', 3.5);
          fs.a.targetNode = 'principal';
          fs.b.targetNode = 'principal';
        }
      } else if (fs.stage === 'busted' && fs.timer <= 0) {
        this._fightState = null;
      } else if (fs.timer <= -10) {
        this._scuffleDust.visible = false;
        this._fightState = null;
      }
    }

    // 6. Update Pooled Floating Speech Bubbles
    for (const b of this.bubbles) {
      if (b.timer > 0) {
        b.timer -= dt;
        if (b.owner?.root?.visible) {
          b.sprite.position.set(b.owner.root.position.x, b.owner.root.position.y + 1.85, b.owner.root.position.z);
        }
        if (b.timer <= 0) b.sprite.visible = false;
      }
    }

    // 7. PT Sir Patrol or Chase!
    this.ptSir.root.visible = showStudents;
    if (!showStudents) return null;

    if (this._chaseTimer > 0 && !isHiddenOrBus) {
      this._chaseTimer -= dt;
      const dx = playerPos.x - this.ptSir.root.position.x;
      const dz = playerPos.z - this.ptSir.root.position.z;
      const dy = Math.abs(playerPos.y - this.ptSir.root.position.y);
      const d = Math.hypot(dx, dz);
      if (d > 0.2) {
        const spd = 6.2;
        this.ptSir.root.position.x += (dx / d) * spd * dt;
        this.ptSir.root.position.z += (dz / d) * spd * dt;
        this.ptSir.root.rotation.y = Math.atan2(dx, dz);
        const sw = Math.sin(timeSec * 14) * 0.65;
        this.ptSir.legL.rotation.x = sw;
        this.ptSir.legR.rotation.x = -sw;
      }
      if (d < 1.5 && dy < 2.2 && this._detentionCooldown <= 0) {
        this._chaseTimer = 0;
        this._detentionCooldown = 12;
        return 'caught_detention';
      }
    } else {
      const target = this.ptSirPts[this.ptSirWp];
      const dx = target.x - this.ptSir.root.position.x;
      const dz = target.z - this.ptSir.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.4) {
        this.ptSirWp = (this.ptSirWp + 1) % this.ptSirPts.length;
      } else {
        this.ptSir.root.position.x += (dx / d) * 2.1 * dt;
        this.ptSir.root.position.z += (dz / d) * 2.1 * dt;
        this.ptSir.root.rotation.y = Math.atan2(dx, dz);
        if (this.ptSir.root.position.distanceToSquared(playerPos) < 900) {
          const sw = Math.sin(timeSec * 7) * 0.4;
          this.ptSir.legL.rotation.x = sw;
          this.ptSir.legR.rotation.x = -sw;
        }
      }
    }
    return null;
  }
}
