import * as THREE from 'three';

const HOUSE_COLORS = {
  aravali: 0xdc2626,
  nilgiri: 0x16a34a,
  shivalik: 0x2563eb,
  vindhyachal: 0xeab308
};

function makeLabel(name, house) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');

  const hc = HOUSE_COLORS[house] || 0x2563eb;
  const r = (hc >> 16) & 0xff;
  const g = (hc >> 8) & 0xff;
  const b = hc & 0xff;

  ctx.fillStyle = `rgba(${r},${g},${b},0.88)`;
  roundRect(ctx, 0, 0, 320, 80, 14);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 16), 160, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function buildUniform(house) {
  const root = new THREE.Group();
  const hCol = new THREE.Color(HOUSE_COLORS[house] || 0x2563eb);
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x3c4a2e, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: hCol, roughness: 0.5 });

  const addBox = (p, w, h, d, x, y, z, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    p.add(mesh);
    return mesh;
  };

  addBox(root, 0.42, 0.54, 0.24, 0, 1.07, 0, shirtMat);
  addBox(root, 0.14, 0.14, 0.14, -0.14, 1.28, -0.11, badgeMat); // house badge
  addBox(root, 0.43, 0.06, 0.25, 0, 0.81, 0, new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  addBox(root, 0.24, 0.26, 0.24, 0, 1.49, 0, skinMat);
  addBox(root, 0.26, 0.11, 0.26, 0, 1.6, 0.01, hairMat);

  const makeArm = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 1.31, 0);
    addBox(p, 0.13, 0.22, 0.14, 0, -0.11, 0, shirtMat);
    addBox(p, 0.11, 0.28, 0.11, 0, -0.34, 0, skinMat);
    root.add(p);
    return p;
  };
  const makeLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.79, 0);
    addBox(p, 0.17, 0.7, 0.18, 0, -0.35, 0, trouserMat);
    addBox(p, 0.18, 0.1, 0.25, 0, -0.74, -0.03, shoeMat);
    root.add(p);
    return p;
  };

  const armL = makeArm(-0.29);
  const armR = makeArm(0.29);
  const legL = makeLeg(-0.11);
  const legR = makeLeg(0.11);

  // Floating name tag
  const labelTex = makeLabel('?', house);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.28),
    new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false })
  );
  label.position.set(0, 2.0, 0);
  label.renderOrder = 1;
  root.add(label);

  return { root, armL, armR, legL, legR, label, labelTex };
}

export class RemotePlayers {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.players = new Map(); // id -> { root, parts, target, current, labelTex }
  }

  add(p) {
    if (this.players.has(p.id)) return;
    const parts = buildUniform(p.house);
    parts.root.name = `RemotePlayer_${p.id}`;
    parts.root.position.set(p.x || 0, p.y || 0, p.z || 0);
    this.scene.add(parts.root);

    // Update label texture with real name
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 80;
    const ctx = canvas.getContext('2d');
    const hc = HOUSE_COLORS[p.house] || 0x2563eb;
    const r = (hc >> 16) & 0xff, g = (hc >> 8) & 0xff, b = hc & 0xff;
    ctx.fillStyle = `rgba(${r},${g},${b},0.88)`;
    const roundRect2 = (cx, cy, w, h, rad) => {
      cx.beginPath(); cx.moveTo(cy + rad, h < 0 ? cy + h : cy);
      cx.roundRect?.(cx, cy, w, h, rad);
      cx.fill();
    };
    ctx.beginPath(); ctx.roundRect?.(0, 0, 320, 80, 14); ctx.fill?.();
    ctx.fillStyle = `rgba(${r},${g},${b},0.88)`;
    ctx.fillRect(14, 0, 292, 80);
    ctx.beginPath(); ctx.arc(14, 40, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(306, 40, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(14, 0, 292, 80);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name?.slice(0, 16) || 'Player', 160, 40);
    parts.labelTex.image = canvas;
    parts.labelTex.needsUpdate = true;

    this.players.set(p.id, {
      parts,
      walkCycle: 0,
      target: { x: p.x || 0, y: p.y || 0, z: p.z || 0, yaw: 0 },
      current: { x: p.x || 0, y: p.y || 0, z: p.z || 0, yaw: 0 },
      anim: 'idle',
      seatId: null
    });
  }

  update(data) {
    const entry = this.players.get(data.id);
    if (!entry) return;
    entry.target.x = data.x;
    entry.target.y = data.y;
    entry.target.z = data.z;
    entry.target.yaw = data.yaw;
    entry.anim = data.anim || 'idle';
    entry.seatId = data.seatId || null;
    entry.heldItem = data.heldItem || 'none';
  }

  remove(id) {
    const entry = this.players.get(id);
    if (!entry) return;
    this.scene.remove(entry.parts.root);
    this.players.delete(id);
  }

  tick(dt) {
    const lerp = Math.min(1, dt * 14);
    for (const [, entry] of this.players) {
      const { parts, target, current } = entry;
      current.x += (target.x - current.x) * lerp;
      current.y += (target.y - current.y) * lerp;
      current.z += (target.z - current.z) * lerp;

      let dyaw = target.yaw - current.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      current.yaw += dyaw * lerp;

      parts.root.position.set(current.x, current.y, current.z);
      parts.root.rotation.y = current.yaw;

      // Walk cycle animation
      const isMoving = Math.hypot(target.x - current.x, target.z - current.z) > 0.08 && entry.anim !== 'idle';
      if (isMoving) {
        entry.walkCycle += dt * 7.5;
        const swing = Math.sin(entry.walkCycle) * 0.5;
        parts.legL.rotation.x = swing;
        parts.legR.rotation.x = -swing;
        parts.armL.rotation.x = -swing * 0.8;
        parts.armR.rotation.x = swing * 0.8;
      } else {
        parts.legL.rotation.x *= 0.8;
        parts.legR.rotation.x *= 0.8;
        parts.armL.rotation.x *= 0.8;
        parts.armR.rotation.x *= 0.8;
      }

      // Seated pose
      if (entry.seatId) {
        parts.legL.rotation.x = -Math.PI * 0.5;
        parts.legR.rotation.x = -Math.PI * 0.5;
        parts.root.position.y = current.y;
      }

      // Bill-board label to face camera
      parts.parts.label.lookAt(this.camera.position);
    }
  }
}
