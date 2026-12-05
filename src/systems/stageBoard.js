import * as THREE from 'three';

const HOUSE_HEX = {
  aravali: '#ef4444',
  nilgiri: '#22c55e',
  shivalik: '#3b82f6',
  vindhyachal: '#eab308'
};

export class StageVisitorBoard {
  constructor(scene, physics, onOpenModal) {
    this.onOpenModal = onOpenModal;
    this.visitors = { active: [], past: [] };
    this.ghostScores = [];

    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 320;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    // Stand & Digital Board on Ground Assembly Stage (X = 2.6, Y = 0.95..2.85, Z = 14.3)
    const group = new THREE.Group();
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), standMat);
    post.position.set(2.6, 1.7, 14.35);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 0.1), standMat);
    frame.position.set(2.6, 2.3, 14.35);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.42),
      new THREE.MeshBasicMaterial({ map: this.tex })
    );
    screen.position.set(2.6, 2.3, 14.29);
    screen.rotation.y = Math.PI;
    group.add(post, frame, screen);
    scene.add(group);

    this.draw();

    physics.addInteractable({
      id: 'STAGE-VISITOR-BOARD',
      x: 2.6, y: 0.95, z: 14.0,
      radius: 2.6,
      label: 'View Active Players & Past Visitors',
      onInteract: () => this.openOverlay()
    });
  }

  update(visitors) {
    if (!visitors) return;
    this.visitors = visitors;
    this.draw();
  }

  updateGhostScores(scores) {
    this.ghostScores = Array.isArray(scores) ? scores : [];
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 512, 46);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 506, 314);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`CAMPUS VISITOR BOARD (${this.visitors.active.length} ONLINE)`, 256, 30);

    // Left Column: Active Players
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 16px Arial';
    ctx.fillText('ACTIVE NOW:', 18, 74);
    ctx.font = '15px Arial';
    this.visitors.active.slice(0, 8).forEach((p, i) => {
      ctx.fillStyle = HOUSE_HEX[p.house] || '#ffffff';
      const suffix = p.zone === 'underground' ? ' (Basement)' : '';
      ctx.fillText(`● ${p.name}${suffix}`, 20, 100 + i * 24);
    });

    // Divider
    ctx.fillStyle = '#334155';
    ctx.fillRect(254, 58, 2, 240);

    // Right Column: Ghost Hunters & Past Visitors
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 15px Arial';
    ctx.fillText('GHOST HUNTERS (TOP):', 270, 74);
    ctx.font = '14px Arial';
    if (this.ghostScores.length) {
      this.ghostScores.slice(0, 4).forEach((g, i) => {
        ctx.fillStyle = HOUSE_HEX[g.house] || '#fde047';
        ctx.fillText(`★ ${g.name}: ${g.score} pts`, 270, 96 + i * 21);
      });
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Shine torch 2s on Ghost!', 270, 96);
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px Arial';
    ctx.fillText('RECENT VISITORS:', 270, 196);
    ctx.font = '13px Arial';
    this.visitors.past.slice(0, 4).forEach((v, i) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(`${v.name} (${v.time || ''})`, 270, 218 + i * 21);
    });

    this.tex.needsUpdate = true;
  }

  openOverlay() {
    const activeHtml = this.visitors.active.length
      ? this.visitors.active
          .map((p) => `<span class="pill" style="background:${HOUSE_HEX[p.house] || '#2563eb'};margin:2px;">${p.name}</span>`)
          .join('')
      : '<i>No players online</i>';
    const pastHtml = this.visitors.past.length
      ? this.visitors.past
          .slice(0, 40)
          .map((v) => `<li><b>${v.name}</b> (${v.house}) — ${v.time || ''}</li>`)
          .join('')
      : '<li>No past visitors recorded yet</li>';

    const ghostHtml = this.ghostScores.length
      ? this.ghostScores
          .map((g, i) => `<li><b>#${i + 1} ${g.name}</b> — ${g.score} pts</li>`)
          .join('')
      : '<li>No ghosts banished yet — shine Flashlight on the Night Ghost for 2 seconds!</li>';

    this.onOpenModal({
      tag: 'STAGE VISITOR & GHOST HUNTER BOARD',
      title: `Active Players (${this.visitors.active.length}) & Leaderboard`,
      body: `<div style="margin-bottom:10px;"><b>Currently Online:</b><br/>${activeHtml}</div><div style="margin-bottom:10px;"><b>👻 Ghost Hunter Leaderboard:</b><ul style="margin-top:4px;">${ghostHtml}</ul></div><div><b>Recent Campus Visitors (Last ${this.visitors.past.length}):</b><ul style="margin-top:4px;max-height:150px;overflow-y:auto;">${pastHtml}</ul></div>`
    });
  }
}
