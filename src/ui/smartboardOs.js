import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_Y } from '../world/campusData.js';

const STUDY_PACKS = {
  junior: {
    title: 'Junior Wing Basics (Nursery – Class V)',
    notes: [
      '• Alphabet Phonics & Rhymes: Twinkle Twinkle, Johnny Johnny',
      '• Number Fun: Addition (+), Subtraction (−), Tables 2–12',
      '• Good Habits: Save Water, Use Green & Blue Dustbins'
    ],
    quiz: { q: 'Which bin is used for wet/organic waste?', opts: ['Green Bin', 'Blue Bin', 'Red Bin'], ans: 0 }
  },
  middle: {
    title: 'Middle Wing Science & Math (Class VI – VIII)',
    notes: [
      '• Force & Pressure: Pressure = Force / Area (Pa)',
      '• Algebra: (a + b)² = a² + 2ab + b²',
      '• Photosynthesis: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂'
    ],
    quiz: { q: 'What is the SI unit of Force?', opts: ['Joule', 'Newton', 'Pascal'], ans: 1 }
  },
  senior: {
    title: 'Senior Secondary STEM (Class IX – XII)',
    notes: [
      '• Physics: F = ma, Ohm’s Law V = IR, Snell’s Law n₁sinθ₁ = n₂sinθ₂',
      '• Chemistry: PV = nRT, pH = −log₁₀[H⁺]',
      '• CS (Python): O(n log n) Merge Sort, SQL SELECT/JOIN'
    ],
    quiz: { q: 'According to Ohm’s Law, V equals:', opts: ['I / R', 'I × R', 'R / I'], ans: 1 }
  }
};

function getSmartboardCamPose(room) {
  const fy = FLOOR_Y[room.floor];
  const { x1, z1, x2, z2 } = room.bounds;
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;
  const rw = x2 - x1;
  const rd = z2 - z1;
  // Smartboard is on the wall opposite doorSide, looking back into the room
  let fx = 0, fz = -1;
  if (room.doorSide === 'N') { fx = 0; fz = 1; }
  if (room.doorSide === 'E') { fx = -1; fz = 0; }
  if (room.doorSide === 'W') { fx = 1; fz = 0; }
  return {
    pos: new THREE.Vector3(cx + fx * (rw * 0.42), fy + 2.1, cz + fz * (rd * 0.42)),
    look: new THREE.Vector3(cx - fx * 1.5, fy + 1.2, cz - fz * 1.5)
  };
}

export class SmartboardOS {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.isOpen = false;
    this.activeTab = 'meeting';
    this.currentRoom = null;
    this.remoteRoom = null;
    this._lastRender = 0;

    this.W = 320;
    this.H = 192;
    this.cam = new THREE.PerspectiveCamera(65, this.W / this.H, 0.1, 80);
    this.rt = new THREE.WebGLRenderTarget(this.W, this.H);
    this._buf = new Uint8Array(this.W * this.H * 4);

    this.rooms = CAMPUS_ROOMS.filter((r) => r.category === 'classroom' || r.category === 'lab');
    this.remoteRoom = this.rooms[0];

    this._bindUI();
  }

  _bindUI() {
    this.modal = document.getElementById('smartboard-modal');
    if (!this.modal) return;
    this.titleEl = document.getElementById('sb-room-title');
    this.selectEl = document.getElementById('sb-remote-select');
    this.remoteCanvas = document.getElementById('sb-remote-canvas');
    this.remoteCtx = this.remoteCanvas.getContext('2d');
    this.remoteImg = this.remoteCtx.createImageData(this.W, this.H);

    this.pipCanvas = document.getElementById('sb-pip-canvas');
    this.pipCtx = this.pipCanvas.getContext('2d');

    // Populate remote room dropdown
    this.rooms.forEach((r) => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = `${r.code} • ${r.name}`;
      this.selectEl.appendChild(opt);
    });
    this.selectEl.addEventListener('change', () => {
      const found = this.rooms.find((r) => r.id === this.selectEl.value);
      if (found) this.remoteRoom = found;
    });

    document.getElementById('sb-close')?.addEventListener('click', () => this.close());
    document.getElementById('sb-tab-meeting')?.addEventListener('click', () => this.setTab('meeting'));
    document.getElementById('sb-tab-study')?.addEventListener('click', () => this.setTab('study'));
  }

  open(room) {
    this.currentRoom = room || this.rooms[0];
    if (!this.remoteRoom || this.remoteRoom.id === this.currentRoom.id) {
      this.remoteRoom = this.rooms.find((r) => r.id !== this.currentRoom.id) || this.rooms[0];
      if (this.selectEl) this.selectEl.value = this.remoteRoom.id;
    }
    if (this.titleEl) this.titleEl.textContent = `ShivVani OS — ${this.currentRoom.code} (${this.currentRoom.name})`;
    this._renderStudyPack();
    this.setTab('meeting');
    this.isOpen = true;
    this.modal?.classList.remove('hidden');
    document.exitPointerLock?.();
  }

  close() {
    this.isOpen = false;
    this.modal?.classList.add('hidden');
  }

  setTab(tab) {
    this.activeTab = tab;
    document.getElementById('sb-view-meeting')?.classList.toggle('hidden', tab !== 'meeting');
    document.getElementById('sb-view-study')?.classList.toggle('hidden', tab !== 'study');
    document.getElementById('sb-tab-meeting')?.classList.toggle('active', tab === 'meeting');
    document.getElementById('sb-tab-study')?.classList.toggle('active', tab === 'study');
  }

  _renderStudyPack() {
    const tier = this.currentRoom?.tier || 'middle';
    const pack = STUDY_PACKS[tier] || STUDY_PACKS.middle;
    const notesEl = document.getElementById('sb-study-notes');
    const quizEl = document.getElementById('sb-study-quiz');
    if (!notesEl || !quizEl) return;

    notesEl.innerHTML = `<h3>${pack.title}</h3><ul>${pack.notes.map((n) => `<li>${n}</li>`).join('')}</ul>`;
    quizEl.innerHTML = `<div style="font-weight:700;margin-bottom:6px;">Quick Quiz: ${pack.quiz.q}</div>`;
    const fb = document.createElement('div');
    fb.style.marginTop = '6px';
    pack.quiz.opts.forEach((opt, i) => {
      const b = document.createElement('button');
      b.className = 'action-btn secondary';
      b.style.marginRight = '6px';
      b.textContent = opt;
      b.onclick = () => {
        fb.textContent = i === pack.quiz.ans ? '✅ Correct!' : '❌ Try again!';
        fb.style.color = i === pack.quiz.ans ? '#4ade80' : '#f87171';
      };
      quizEl.appendChild(b);
    });
    quizEl.appendChild(fb);
  }

  _renderCamToCanvas(room, ctx, imgData) {
    const pose = getSmartboardCamPose(room);
    this.cam.position.copy(pose.pos);
    this.cam.lookAt(pose.look);
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.cam);
    this.renderer.readRenderTargetPixels(this.rt, 0, 0, this.W, this.H, this._buf);
    this.renderer.setRenderTarget(prev);

    const dst = imgData.data;
    const src = this._buf;
    for (let y = 0; y < this.H; y++) {
      dst.set(src.subarray((this.H - 1 - y) * this.W * 4, (this.H - y) * this.W * 4), y * this.W * 4);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  tick(nowMs) {
    if (!this.isOpen || this.activeTab !== 'meeting') return;
    if (nowMs - this._lastRender < 83) return; // ~12 FPS lazy render
    this._lastRender = nowMs;

    if (this.remoteRoom) {
      this._renderCamToCanvas(this.remoteRoom, this.remoteCtx, this.remoteImg);
    }
    if (this.currentRoom) {
      this._renderCamToCanvas(this.currentRoom, this.remoteCtx, this.remoteImg);
      // Draw local smartboard PiP cleanly onto pipCanvas
      this.pipCtx.drawImage(this.remoteCanvas, 0, 0, this.pipCanvas.width, this.pipCanvas.height);
      // Re-render remote into main canvas
      if (this.remoteRoom) {
        this._renderCamToCanvas(this.remoteRoom, this.remoteCtx, this.remoteImg);
      }
    }
  }
}
