import * as THREE from 'three';
import { createStylizedStudent, HOUSE_COLORS } from '../player/stylizedCharacter.js';

function makeNameTagTexture(name, house) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  const hc = HOUSE_COLORS[house] || 0x2563eb;
  const r = (hc >> 16) & 0xff;
  const g = (hc >> 8) & 0xff;
  const b = hc & 0xff;

  ctx.fillStyle = `rgba(${r},${g},${b},0.9)`;
  ctx.beginPath();
  ctx.roundRect?.(4, 4, 312, 72, 16);
  if (!ctx.roundRect) ctx.rect(4, 4, 312, 72);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(name || 'Player').slice(0, 16), 160, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RemotePlayers {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.players = new Map();
    this._time = 0;
  }

  add(p) {
    if (this.players.has(p.id)) return;
    const char = createStylizedStudent(p.house, p.gender || 'boy');
    char.root.name = `RemotePlayer_${p.id}`;
    char.root.position.set(p.x || 0, p.y || 0, p.z || 0);

    const labelTex = makeNameTagTexture(p.name, p.house);
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthWrite: false })
    );
    label.position.set(0, 1.92, 0);
    label.scale.set(1.15, 0.29, 1);
    char.root.add(label);

    this.scene.add(char.root);
    this.players.set(p.id, {
      char,
      target: { x: p.x || 0, y: p.y || 0, z: p.z || 0, yaw: p.yaw || 0 },
      current: { x: p.x || 0, y: p.y || 0, z: p.z || 0, yaw: p.yaw || 0 },
      anim: p.anim || 'idle',
      seatId: p.seatId || null,
      zone: p.zone || 'school',
      phoneOpen: Boolean(p.phoneOpen),
      flashlightOn: Boolean(p.flashlightOn),
      hasCrown: Boolean(p.hasCrown)
    });
    char.setCrown(Boolean(p.hasCrown));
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
    if (data.zone) entry.zone = data.zone;
    entry.phoneOpen = Boolean(data.phoneOpen);
    entry.flashlightOn = Boolean(data.flashlightOn);
    entry.char.setGearState(entry.phoneOpen, entry.flashlightOn);
    if (data.hasCrown !== undefined) {
      entry.hasCrown = Boolean(data.hasCrown);
      entry.char.setCrown(entry.hasCrown);
    }
    if (data.isHeadLeader !== undefined) entry.char.setSash(data.isHeadLeader);
    if (data.isGhost !== undefined) entry.char.setGhostMode(data.isGhost);
    if (data.disguise !== undefined) entry.char.setDisguise(data.disguise);
    if (data.playerScale !== undefined) entry.char.setScale(data.playerScale);
  }

  showBubble(playerId, text) {
    const entry = this.players.get(playerId);
    if (entry) entry.char.showChatBubble(text);
  }

  remove(id) {
    const entry = this.players.get(id);
    if (!entry) return;
    this.scene.remove(entry.char.root);
    this.players.delete(id);
  }

  tick(dt, localZone = 'school') {
    this._time += dt;
    const lerp = Math.min(1, dt * 14);
    for (const [, entry] of this.players) {
      const { char, target, current } = entry;
      char.root.visible = (entry.zone || 'school') === localZone;
      if (!char.root.visible) continue;
      current.x += (target.x - current.x) * lerp;
      current.y += (target.y - current.y) * lerp;
      current.z += (target.z - current.z) * lerp;

      let dyaw = target.yaw - current.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      current.yaw += dyaw * lerp;

      char.root.position.set(current.x, current.y, current.z);
      char.root.rotation.y = current.yaw;

      const animState = entry.seatId ? 'sit' : entry.anim;
      char.updateAnim(dt, animState, this._time);
    }
  }
}
