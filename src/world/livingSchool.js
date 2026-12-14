import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y, getDoorPosition } from './campusData.js';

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

function getFrontDir(doorSide) {
  if (doorSide === 'S') return { fx: 0, fz: -1, rotY: 0 };
  if (doorSide === 'N') return { fx: 0, fz: 1, rotY: Math.PI };
  if (doorSide === 'E') return { fx: -1, fz: 0, rotY: Math.PI * 0.5 };
  return { fx: 1, fz: 0, rotY: -Math.PI * 0.5 };
}

function buildCampusGraph() {
  const nodes = {
    gate:      { x: -7.5, y: 0.0, z: 33.5, links: ['breezeway', 'backGate'] },
    backGate:  { x: -22.0, y: 0.0, z: 33.5, links: ['gate', 'busBay'] },
    busBay:    { x: -20.5, y: 0.0, z: 8.2, links: ['backGate', 'breezeway'] },
    breezeway: { x: -7.5, y: 0.0, z: 21.0, links: ['gate', 'busBay', 'courtyard', 'staffRoom', 'principal'] },
    staffRoom: { x: 5.5, y: 0.0, z: 20.5, links: ['breezeway', 'corS_0'] },
    principal: { x: -1.2, y: 0.0, z: 18.2, links: ['breezeway', 'courtyard'] },
    courtyard: { x: 0.0, y: 0.0, z: 2.0, links: ['breezeway', 'stage', 'cafeteria', 'corN_0', 'corW_0', 'corE_0'] },
    stage:     { x: 7.5, y: 0.95, z: 12.0, links: ['courtyard', 'corS_0'] },
    cafeteria: { x: -23.0, y: 0.0, z: 21.5, links: ['courtyard', 'corW_0'] },
    washroom:  { x: -23.5, y: 0.0, z: -18.5, links: ['corN_0'] },
    auditorium:{ x: 6.0, y: 12.6, z: 20.5, links: ['corS_3', 'stLand_3'] }
  };

  // Floor corridors & Red Corner Staircase Tower landings (F0..F3)
  for (let f = 0; f < 4; f++) {
    const fy = FLOOR_Y[f];
    nodes[`corN_${f}`]   = { x: 0.0, y: fy, z: -13.5, links: [`corW_${f}`, `corE_${f}`] };
    nodes[`corW_${f}`]   = { x: -15.5, y: fy, z: 0.0, links: [`corN_${f}`, `corS_${f}`] };
    nodes[`corE_${f}`]   = { x: 15.5, y: fy, z: 0.0, links: [`corN_${f}`, `corS_${f}`, `stLand_${f}`] };
    nodes[`corS_${f}`]   = { x: 0.0, y: fy, z: 13.5, links: [`corW_${f}`, `corE_${f}`, `stLand_${f}`] };
    nodes[`stLand_${f}`] = { x: 14.9, y: fy, z: 13.15, links: [`corE_${f}`, `corS_${f}`] };
  }
  nodes.corN_0.links.push('courtyard', 'washroom');
  nodes.corW_0.links.push('courtyard', 'cafeteria');
  nodes.corE_0.links.push('courtyard');
  nodes.corS_0.links.push('staffRoom', 'stage');
  nodes.corS_3.links.push('auditorium');
  nodes.stLand_3.links.push('auditorium');

  // Strict grounded switchback stair flights inside Red Corner Staircase Tower (no vertical air-lerp!)
  for (let f = 0; f < 3; f++) {
    const fy = FLOOR_Y[f];
    const bot = `stBot_${f}`;
    const mid = `stMid_${f}`;
    const top = `stTop_${f}`;
    nodes[bot] = { x: 15.8, y: fy, z: 13.15, links: [`stLand_${f}`, mid] };
    nodes[mid] = { x: 19.0, y: fy + 2.1, z: 14.5, links: [bot, top] };
    nodes[top] = { x: 15.8, y: fy + 4.2, z: 15.85, links: [mid, `stLand_${f + 1}`] };
    nodes[`stLand_${f}`].links.push(bot);
    nodes[`stLand_${f + 1}`].links.push(top);
  }

  // Pick 12 evenly distributed classrooms/labs across F0..F3 (3 per floor)
  const selectedRooms = [];
  for (let f = 0; f < 4; f++) {
    const floorRooms = CAMPUS_ROOMS.filter(
      (r) => r.floor === f && (r.category === 'classroom' || r.labType === 'computers' || r.labType === 'chemistry')
    );
    const step = Math.max(1, Math.floor(floorRooms.length / 3));
    for (let k = 0; k < 3 && k * step < floorRooms.length; k++) {
      selectedRooms.push(floorRooms[k * step]);
    }
  }

  const roomMeta = {};
  for (const r of selectedRooms) {
    const fy = FLOOR_Y[r.floor];
    const dp = getDoorPosition(r);
    const fd = getFrontDir(r.doorSide);
    const cx = (r.bounds.x1 + r.bounds.x2) * 0.5;
    const cz = (r.bounds.z1 + r.bounds.z2) * 0.5;
    const rw = r.bounds.x2 - r.bounds.x1;
    const rd = r.bounds.z2 - r.bounds.z1;

    // Outside door corridor node
    const outX = dp.x + (r.doorSide === 'W' ? -1.4 : (r.doorSide === 'E' ? 1.4 : 0));
    const outZ = dp.z + (r.doorSide === 'N' ? -1.4 : (r.doorSide === 'S' ? 1.4 : 0));

    // Nearest floor corridor spine
    let corNode = `corN_${r.floor}`;
    let bestD = Infinity;
    for (const cname of [`corN_${r.floor}`, `corW_${r.floor}`, `corE_${r.floor}`, `corS_${r.floor}`]) {
      const cn = nodes[cname];
      const d = Math.hypot(cn.x - outX, cn.z - outZ);
      if (d < bestD) { bestD = d; corNode = cname; }
    }

    const doorKey = `door_${r.id}`;
    const inKey = `in_${r.id}`;
    nodes[doorKey] = { x: outX, y: fy, z: outZ, links: [corNode, inKey] };
    nodes[corNode].links.push(doorKey);

    // Podium position in front of Tata ClassEdge Smartboard
    const podX = cx + fd.fx * (rw * 0.25);
    const podZ = cz + fd.fz * (rd * 0.28);
    nodes[inKey] = { x: cx, y: fy, z: cz, links: [doorKey] };

    // 6 unique desk seats inside classroom (zero student stacking)
    const spanX = rw - 2.0;
    const spanZ = rd - 2.2;
    const seats = [];
    for (const row of [-1, 0, 1]) {
      for (const col of [-1, 1]) {
        const dx = cx + col * (spanX * 0.33);
        const dz = cz + row * (spanZ * 0.28) - fd.fz * 0.45;
        seats.push({ x: dx - 0.25, y: fy, z: dz - fd.fz * 0.38, yaw: fd.rotY });
      }
    }

    roomMeta[r.id] = {
      room: r,
      doorKey,
      inKey,
      podium: { x: podX, y: fy, z: podZ, yaw: fd.rotY + Math.PI },
      seatPos: seats[0],
      seats
    };
  }

  // Precompute BFS NEXT_HOP table once
  const nextHop = {};
  const keys = Object.keys(nodes);
  for (const dst of keys) {
    nextHop[dst] = {};
    const q = [dst];
    const visited = new Set([dst]);
    nextHop[dst][dst] = dst;
    while (q.length) {
      const cur = q.shift();
      for (const nb of nodes[cur].links) {
        if (!visited.has(nb)) {
          visited.add(nb);
          nextHop[dst][nb] = cur;
          q.push(nb);
        }
      }
    }
  }

  return { nodes, nextHop, roomMeta, roomIds: Object.keys(roomMeta) };
}

function makeLightweightNpc(shirtColor, pantsColor, withBackpack = false) {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2a87e, roughness: 0.7 });

  const body = new THREE.Group();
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

  body.add(legL, legR, armL, armR, torso, head);
  let pack = null;
  if (withBackpack) {
    pack = new THREE.Mesh(SHARED_GEO.pack, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }));
    pack.position.set(0, 0.86, -0.16);
    body.add(pack);
  }
  g.add(body);
  return { root: g, body, legL, legR, armL, armR, pack };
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
  constructor(scene, audio, busSystem = null, onPaBanner = null, physics = null) {
    this.scene = scene;
    this.audio = audio;
    this.busSystem = busSystem;
    this.onPaBanner = onPaBanner;
    this.physics = physics;

    this.root = new THREE.Group();
    scene.add(this.root);

    this.graph = buildCampusGraph();
    this.students = [];
    this.teachers = [];
    this.parents = [];
    this.vehicles = [];
    this.bubbles = [];

    this._chaseTimer = 0;
    this._detentionCooldown = 0;
    this._lastPhaseKey = '';
    this._chatterTimer = 3.0;
    this._fightCooldown = 14;
    this._fightState = null;
    this._recessFightDone = false;
    this.timeFrozen = false;
    this.evacDrillActive = false;

    this._initPool();
    this._initSeatedInstancedStudents();
  }

  _initSeatedInstancedStudents() {
    // Populate ALL 65 classrooms with seated students using 3 InstancedMesh draw calls (zero mobile lag)
    const seats = [];
    for (const room of CAMPUS_ROOMS) {
      if (room.category !== 'classroom') continue;
      const fy = FLOOR_Y[room.floor];
      const cx = (room.bounds.x1 + room.bounds.x2) * 0.5;
      const cz = (room.bounds.z1 + room.bounds.z2) * 0.5;
      const spanX = (room.bounds.x2 - room.bounds.x1) - 2.0;
      const spanZ = (room.bounds.z2 - room.bounds.z1) - 2.2;
      const fd = getFrontDir(room.doorSide);

      for (const r of [-1, 0, 1]) {
        for (const c of [-1, 1]) {
          const dx = cx + c * (spanX * 0.33);
          const dz = cz + r * (spanZ * 0.28) - fd.fz * 0.45;
          seats.push({ x: dx - 0.25, y: fy + 0.42, z: dz - fd.fz * 0.38, rotY: fd.rotY });
        }
      }
    }

    const count = seats.length;
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xe2a87e, roughness: 0.7 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

    const mTorso = new THREE.InstancedMesh(SHARED_GEO.torso, torsoMat, count);
    const mHead = new THREE.InstancedMesh(SHARED_GEO.head, headMat, count);
    const mLegs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), legMat, count);

    const dummy = new THREE.Object3D();
    const houseColors = [new THREE.Color(0xdc2626), new THREE.Color(0x16a34a), new THREE.Color(0x2563eb), new THREE.Color(0xeab308)];

    seats.forEach((s, i) => {
      dummy.position.set(s.x, s.y + 0.3, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      mTorso.setMatrixAt(i, dummy.matrix);
      mTorso.setColorAt(i, houseColors[i % 4]);

      dummy.position.set(s.x, s.y + 0.74, s.z);
      dummy.updateMatrix();
      mHead.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, s.y + 0.04, s.z + Math.cos(s.rotY) * 0.12);
      dummy.updateMatrix();
      mLegs.setMatrixAt(i, dummy.matrix);
    });

    mTorso.instanceMatrix.needsUpdate = true;
    if (mTorso.instanceColor) mTorso.instanceColor.needsUpdate = true;
    mHead.instanceMatrix.needsUpdate = true;
    mLegs.instanceMatrix.needsUpdate = true;

    this._seatedGroup = new THREE.Group();
    this._seatedGroup.add(mTorso, mHead, mLegs);
    this._seatedGroup.visible = false;
    this.root.add(this._seatedGroup);
  }

  _initPool() {
    const nodes = this.graph.nodes;
    const roomIds = this.graph.roomIds;
    const houseShirts = [0xdc2626, 0x16a34a, 0x2563eb, 0xeab308];
    const startNodes = ['gate', 'backGate', 'busBay', 'courtyard'];

    // 1. 18 Animated AI Students distributed evenly across the 12 classrooms (F0..F3)
    for (let i = 0; i < 18; i++) {
      const npc = makeLightweightNpc(houseShirts[i % 4], 0x334155, true);
      const sn = startNodes[i % startNodes.length];
      const p = nodes[sn];
      npc.root.position.set(p.x + ((i % 3) - 1) * 0.85, p.y, p.z + ((i % 2) - 0.5) * 0.85);
      this.root.add(npc.root);
      this.students.push({
        ...npc,
        curNode: sn,
        targetNode: 'courtyard',
        assignedRoomId: roomIds[i % roomIds.length],
        seatIndex: Math.floor(i / roomIds.length) % 6,
        offset: { x: ((i % 5) - 2) * 0.85, z: (Math.floor(i / 5) - 1.5) * 0.85 },
        spd: 2.0 + (i % 4) * 0.22,
        stunTimer: 0,
        stuckTimer: 0,
        lastX: p.x,
        lastZ: p.z,
        isMonitor: i < 4,
        isBusRider: i % 3 === 0,
        despawned: false,
        pose: 'stand',
        openedDoorFor: null
      });
    }

    // 2. 4 Animated Teachers (rotate across classrooms & labs)
    const teacherCols = [0x9333ea, 0x0d9488, 0xb45309, 0xbe185d];
    for (let i = 0; i < 4; i++) {
      const t = makeLightweightNpc(teacherCols[i], 0x1e293b, false);
      const sp = nodes.staffRoom;
      t.root.position.set(sp.x + (i - 1.5) * 0.8, sp.y, sp.z);
      this.root.add(t.root);
      this.teachers.push({
        ...t,
        curNode: 'staffRoom',
        targetNode: 'staffRoom',
        assignedRoomId: roomIds[(i * 3) % roomIds.length],
        offset: { x: (i - 1.5) * 0.5, z: 0 },
        spd: 2.35,
        pose: 'stand',
        closedDoorFor: null,
        stuckTimer: 0,
        lastX: sp.x,
        lastZ: sp.z
      });
    }

    // 3. Main Gate Watchman
    this.watchman = makeLightweightNpc(0xa16207, 0x78350f, false);
    this.watchman.root.position.set(-10.2, 0, 30.8);
    this.root.add(this.watchman.root);

    // 4. Patrolling PT Sir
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

    // 5. 5 Dispersal Parents + 4 Parked Parent Vehicles along Palam-Dabri Road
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
      const body = new THREE.Mesh(isBike ? new THREE.BoxGeometry(0.45, 0.65, 1.5) : new THREE.BoxGeometry(1.8, 0.95, 3.8), mat);
      body.position.y = isBike ? 0.5 : 0.65;
      body.rotation.y = Math.PI * 0.5;
      v.add(body);
      v.position.set(vx, 0, vz);
      v.visible = false;
      this.root.add(v);
      this.vehicles.push(v);
    }

    // 6. 4 Pooled Speech Bubbles + Scuffle Dust Cloud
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

  getFightAlert() {
    if (!this._fightState) return null;
    return { active: true, x: -20.5, y: 0, z: -18.5, stage: this._fightState.stage, locationName: 'Ground Washroom' };
  }

  triggerEvacuationDrill() {
    this.evacDrillActive = true;
    this.students.forEach((s) => { s.despawned = false; s.targetNode = 'courtyard'; });
    this.teachers.forEach((t) => { t.targetNode = 'courtyard'; });
    setTimeout(() => { this.evacDrillActive = false; }, 22000);
  }

  reportFight(playerPos) {
    if (!this._fightState || this._fightState.reported) return false;
    const pt = this.ptSir.root.position;
    if (Math.hypot(pt.x - playerPos.x, pt.z - playerPos.z) < 4.0) {
      this._fightState.reported = true;
      this.audio?.playWhistle();
      this._showNpcBubble(this.ptSir, 'Main abhi aata hoon!', 3.0);
      this._fightState.timer = 0.2; // PT Sir breaks it up immediately
      return true;
    }
    return false;
  }

  getSuspicionRate(playerPos, sched) {
    if (!sched || sched.phaseId !== 'period' || sched.inTransition) return 0;
    // Check if player is near PT Sir or any Teacher in corridors (< 11m, same floor)
    const checkList = [this.ptSir, ...this.teachers];
    for (const npc of checkList) {
      if (!npc.root.visible) continue;
      const dy = Math.abs(npc.root.position.y - playerPos.y);
      if (dy > 2.2) continue;
      const d = Math.hypot(npc.root.position.x - playerPos.x, npc.root.position.z - playerPos.z);
      if (d < 10.5) {
        if (!this.physics || this.physics.hasLineOfSight(npc.root.position.x, npc.root.position.y + 1.2, npc.root.position.z, playerPos.x, playerPos.y + 1.2, playerPos.z)) {
          return d < 5.0 ? 0.35 : 0.18;
        }
      }
    }
    return 0;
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

  _applyPose(npc, timeSec) {
    if (npc.pose === 'sit') {
      npc.body.position.y = -0.32;
      npc.legL.rotation.x = -Math.PI * 0.48;
      npc.legR.rotation.x = -Math.PI * 0.48;
      npc.armL.rotation.x = -0.25;
      npc.armR.rotation.x = -0.25;
      return;
    }
    npc.body.position.y = 0;
    if (npc.pose === 'teach') {
      npc.legL.rotation.x = 0;
      npc.legR.rotation.x = 0;
      npc.armL.rotation.x = 0.05;
      npc.armR.rotation.x = -1.25 + Math.sin(timeSec * 4.5) * 0.45;
      return;
    }
    if (npc.pose === 'monitor') {
      npc.legL.rotation.x = 0;
      npc.legR.rotation.x = 0;
      npc.armL.rotation.x = -0.35;
      npc.armR.rotation.x = -0.35 + Math.sin(timeSec * 3) * 0.15;
    }
  }

  _moveNpcAlongGraph(npc, dt, timeSec, animateLimbs, isTeacher = false) {
    const nodes = this.graph.nodes;
    const nextKey = this.graph.nextHop[npc.targetNode]?.[npc.curNode] || npc.targetNode;
    const wp = nodes[nextKey];
    if (!wp) return;

    // Open classroom door when arriving outside it
    if (nextKey.startsWith('door_') && npc.openedDoorFor !== nextKey) {
      const rid = nextKey.slice(5);
      this.physics?.setDoorOpen(rid, true);
      npc.openedDoorFor = nextKey;
    }

    let tx = wp.x;
    let tz = wp.z;
    let ty = wp.y;
    const meta = this.graph.roomMeta[npc.assignedRoomId];
    if (nextKey === npc.targetNode && nextKey.startsWith('in_') && meta) {
      if (isTeacher) {
        tx = meta.podium.x;
        tz = meta.podium.z;
      } else {
        const seat = meta.seats?.[npc.seatIndex % meta.seats.length] || meta.seatPos;
        tx = seat.x;
        tz = seat.z;
      }
    } else if (nextKey.startsWith('st')) {
      // 2-lane stair offset: Left = Up, Right = Down
      const goingUp = ty >= npc.root.position.y;
      tz += goingUp ? -0.35 : 0.35;
    } else if (nextKey === npc.targetNode) {
      tx += npc.offset.x;
      tz += npc.offset.z;
    }

    const dx = tx - npc.root.position.x;
    const dy = ty - npc.root.position.y;
    const dz = tz - npc.root.position.z;
    const d = Math.hypot(dx, dy, dz);

    // 3-second stuck recovery
    const moved = Math.hypot(npc.root.position.x - (npc.lastX ?? npc.root.position.x), npc.root.position.z - (npc.lastZ ?? npc.root.position.z));
    if (moved < 0.02 && d >= 0.32) {
      npc.stuckTimer = (npc.stuckTimer || 0) + dt;
      if (npc.stuckTimer >= 3.0) {
        npc.stuckTimer = 0;
        npc.curNode = nextKey;
        return;
      }
    } else {
      npc.stuckTimer = 0;
    }
    npc.lastX = npc.root.position.x;
    npc.lastZ = npc.root.position.z;

    if (d < 0.32) {
      npc.curNode = nextKey;
      // Teacher closes door after entering classroom & starts teaching at podium!
      if (isTeacher && nextKey.startsWith('in_') && meta) {
        if (npc.closedDoorFor !== meta.room.id) {
          this.physics?.setDoorOpen(meta.room.id, false);
          npc.closedDoorFor = meta.room.id;
        }
        npc.root.rotation.y = meta.podium.yaw;
        npc.pose = 'teach';
      } else if (!isTeacher && nextKey.startsWith('in_') && meta) {
        npc.root.rotation.y = meta.seatPos.yaw;
        npc.pose = npc.isMonitor ? 'monitor' : 'sit';
      } else {
        npc.pose = 'stand';
      }
      if (animateLimbs) this._applyPose(npc, timeSec);
      return;
    }

    npc.pose = 'walk';
    npc.body.position.y = 0;
    const step = Math.min(d, npc.spd * dt);
    npc.root.position.x += (dx / d) * step;
    npc.root.position.z += (dz / d) * step;

    // Grounded Y: clamp to exact floor slab / stair ramp height (zero mid-air floating!)
    const rawY = npc.root.position.y + (dy / d) * step;
    if (this.physics && !nextKey.startsWith('st')) {
      npc.root.position.y = this.physics.getGroundHeight(npc.root.position.x, npc.root.position.z, rawY + 0.35, 0.85);
    } else {
      npc.root.position.y = rawY;
    }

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
    const roomIds = this.graph.roomIds;

    if (phaseId === 'assembly') {
      const dst = isAuditoriumAssembly ? 'auditorium' : 'stage';
      this.students.forEach((s) => { s.despawned = false; s.openedDoorFor = null; s.targetNode = dst; });
      this.teachers.forEach((t) => { t.closedDoorFor = null; t.openedDoorFor = null; t.targetNode = dst; });
      this.busSystem?.setAutoDispersal(false);
      this.onPaBanner?.('MORNING ASSEMBLY', isAuditoriumAssembly ? 'Please gather in the Top-Floor Auditorium!' : 'Line up at the Courtyard Assembly Stage!');
    } else if (phaseId === 'period') {
      if (inTransition) {
        this.audio?.playSchoolBell();
        this.students.forEach((s, i) => {
          s.despawned = false;
          s.openedDoorFor = null;
          if (s.isMonitor) {
            const rid = roomIds[(i + periodNum) % roomIds.length];
            s.assignedRoomId = rid;
            s.targetNode = `in_${rid}`;
          } else {
            s.targetNode = [`corN_${i % 4}`, `corS_${i % 4}`][i % 2];
          }
        });
        this.teachers.forEach((t) => {
          t.closedDoorFor = null;
          t.openedDoorFor = null;
          t.targetNode = 'staffRoom';
        });
      } else {
        this.students.forEach((s, i) => {
          const rid = roomIds[(i + periodNum) % roomIds.length];
          s.assignedRoomId = rid;
          s.targetNode = `in_${rid}`;
        });
        this.teachers.forEach((t, i) => {
          const rid = roomIds[(i * 3 + periodNum) % roomIds.length];
          t.assignedRoomId = rid;
          t.closedDoorFor = null;
          t.targetNode = `in_${rid}`;
        });
      }
    } else if (phaseId === 'recess') {
      this.audio?.playSchoolBell();
      this.onPaBanner?.('RECESS BREAK', 'Lunch Bell! Head to the Cafeteria & Courtyard!');
      const spots = ['cafeteria', 'courtyard', 'stage', 'breezeway'];
      this.students.forEach((s, i) => { s.openedDoorFor = null; s.targetNode = spots[i % spots.length]; });
      this.teachers.forEach((t) => { t.closedDoorFor = null; t.targetNode = 'staffRoom'; });
    } else if (phaseId === 'dispersal') {
      this.audio?.playSchoolBell();
      this.onPaBanner?.('DISPERSAL (CHUTTI!)', 'School buses & parents waiting outside Main Gate!');
      this.students.forEach((s, i) => {
        s.openedDoorFor = null;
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
    if (this.timeFrozen) return null;
    if (this._detentionCooldown > 0) this._detentionCooldown -= dt;

    const phaseKey = sched ? `${sched.phaseId}_${sched.periodNum}_${sched.inTransition}` : 'day';
    if (sched && phaseKey !== this._lastPhaseKey) {
      this._lastPhaseKey = phaseKey;
      this._onPhaseChanged(sched);
    }

    const phaseId = sched?.phaseId || (nightFactor >= 0.45 ? 'night' : 'period');
    const showStudents = phaseId !== 'dusk' && phaseId !== 'night';
    const showParents = phaseId === 'dispersal';

    // Show InstancedMesh seated students across ALL 65 classrooms during active Periods 1–8
    if (this._seatedGroup) {
      this._seatedGroup.visible = phaseId === 'period' && !sched?.inTransition;
    }

    for (const p of this.parents) p.root.visible = showParents;
    for (const v of this.vehicles) v.visible = showParents;

    // 1. Update Students (30m Animation LOD + soft 0.7m horizontal separation)
    for (let i = 0; i < this.students.length; i++) {
      const s = this.students[i];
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
      const near = s.root.position.distanceToSquared(playerPos) < 900;
      this._moveNpcAlongGraph(s, dt, timeSec, near, false);
      if (s.pose === 'walk') {
        for (let j = 0; j < this.students.length; j++) {
          if (i === j) continue;
          const o = this.students[j];
          if (!o.root.visible || o.pose !== 'walk') continue;
          if (Math.abs(o.root.position.y - s.root.position.y) > 1.0) continue;
          const sx = s.root.position.x - o.root.position.x;
          const sz = s.root.position.z - o.root.position.z;
          const sd = Math.hypot(sx, sz);
          if (sd > 0.01 && sd < 0.7) {
            const push = (0.7 - sd) * 1.8 * dt;
            s.root.position.x += (sx / sd) * push;
            s.root.position.z += (sz / sd) * push;
          }
        }
      }
      if (phaseId === 'dispersal' && (s.curNode === 'gate' || s.curNode === 'backGate' || s.curNode === 'busBay')) {
        s.despawned = true;
      }
    }

    // 2. Update Teachers
    for (const t of this.teachers) {
      t.root.visible = showStudents;
      if (!showStudents) continue;
      const near = t.root.position.distanceToSquared(playerPos) < 900;
      this._moveNpcAlongGraph(t, dt, timeSec, near, true);
    }

    // 3. Watchman at Main Gate
    this.watchman.root.visible = phaseId !== 'night';
    if (this.watchman.root.visible) {
      this.watchman.root.position.x = -9.8 + Math.sin(timeSec * 0.45) * 1.4;
      this.watchman.root.rotation.y = Math.cos(timeSec * 0.45) > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }

    // 4. Ambient Chatter (15m range)
    if (showStudents) {
      this._chatterTimer -= dt;
      if (this._chatterTimer <= 0) {
        this._chatterTimer = 4.5 + Math.random() * 3.5;
        const nearby = this.students.filter((s) => s.root.visible && s.pose !== 'sit' && s.root.position.distanceToSquared(playerPos) < 225);
        if (nearby.length) {
          const speaker = nearby[Math.floor(Math.random() * nearby.length)];
          this._showNpcBubble(speaker, CHATTER_LINES[Math.floor(Math.random() * CHATTER_LINES.length)], 3.2);
        }
      }
    }

    // 5. Guaranteed Recess Fights + Frequent Transition Fights, Spectator Crowd & Punch/Kick SFX
    if (phaseId !== 'recess') this._recessFightDone = false;
    const shouldStartFight = showStudents && !this._fightState && (
      (phaseId === 'recess' && !this._recessFightDone) ||
      (sched?.inTransition && (this._fightCooldown -= dt) <= 0)
    );
    if (shouldStartFight) {
      if (phaseId === 'recess') this._recessFightDone = true;
      this._fightCooldown = 16;
      const a = this.students[4];
      const b = this.students[5];
      a.targetNode = 'washroom';
      b.targetNode = 'washroom';
      this._showNpcBubble(a, 'Tu washroom aa!', 3.0);

      // Route 5 Spectator Crowd students around the fight
      const cheerLines = ['Oye ladai!', 'Maaro!', 'PT Sir aa rahe!', 'Video banao!'];
      for (let k = 6; k <= 10; k++) {
        const sp = this.students[k];
        if (sp) {
          sp.targetNode = 'washroom';
          this._showNpcBubble(sp, cheerLines[k % cheerLines.length], 3.2);
        }
      }
      this._fightState = { a, b, stage: 'walk', timer: 16, reported: false, punchSfxTimer: 0 };
      this.onPaBanner?.('⚠️ FIGHT ALERT', 'Students heading to Ground Washroom for a fight!');
    }
    if (this._fightState) {
      const fs = this._fightState;
      fs.timer -= dt;
      if (fs.stage === 'walk' && fs.a.curNode === 'washroom' && fs.b.curNode === 'washroom') {
        fs.stage = 'scuffle';
        fs.timer = 12;
        this._scuffleDust.position.set(fs.a.root.position.x, 0.9, fs.a.root.position.z);
        this._scuffleDust.visible = true;
      } else if (fs.stage === 'scuffle') {
        fs.a.armL.rotation.x = Math.sin(timeSec * 18) * 1.4;
        fs.a.legR.rotation.x = Math.cos(timeSec * 14) * 0.9;
        fs.b.armR.rotation.x = Math.cos(timeSec * 18) * 1.4;
        fs.b.legL.rotation.x = Math.sin(timeSec * 14) * 0.9;
        for (let k = 6; k <= 10; k++) {
          const sp = this.students[k];
          if (sp && sp.curNode === 'washroom') {
            sp.body.position.y = Math.abs(Math.sin(timeSec * 8 + k)) * 0.16;
          }
        }
        fs.punchSfxTimer -= dt;
        if (fs.punchSfxTimer <= 0) {
          fs.punchSfxTimer = 0.45;
          if (fs.a.root.position.distanceToSquared(playerPos) < 784) {
            this.audio?.playFightPunch();
          }
        }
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

    // 6. Pooled Floating Speech Bubbles
    for (const b of this.bubbles) {
      if (b.timer > 0) {
        b.timer -= dt;
        if (b.owner?.root?.visible) {
          b.sprite.position.set(b.owner.root.position.x, b.owner.root.position.y + 1.85, b.owner.root.position.z);
        }
        if (b.timer <= 0) b.sprite.visible = false;
      }
    }

    // 7. PT Sir Patrol or Chase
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
