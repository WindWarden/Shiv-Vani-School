import * as THREE from 'three';

const CCTV_FEEDS = [
  { name: 'Main Gate (Street)', pos: [-7.5, 3.6, 35.5], look: [-7.5, 1.2, 26.0] },
  { name: 'Entry Breezeway Tunnel', pos: [-7.5, 3.5, 28.0], look: [-7.5, 1.2, 13.0] },
  { name: 'Central Courtyard', pos: [-13.5, 6.0, -11.5], look: [4.0, 1.0, 6.0] },
  { name: 'Ground Assembly Stage', pos: [1.0, 4.2, 7.0], look: [7.5, 1.5, 13.5] },
  { name: 'Ground Floor Corridor', pos: [-14.5, 3.2, -13.5], look: [10.0, 1.5, -13.5] },
  { name: '1st Floor Corridor', pos: [-14.5, 7.4, -13.5], look: [10.0, 5.7, -13.5] },
  { name: '2nd Floor Corridor', pos: [14.5, 11.6, -13.5], look: [-10.0, 9.9, -13.5] },
  { name: '3rd Floor Corridor', pos: [14.5, 15.8, -13.5], look: [-10.0, 14.1, -13.5] },
  { name: 'Top-Floor Auditorium', pos: [12.0, 16.0, 20.5], look: [-12.0, 13.8, 20.5] },
  { name: 'Ground Reception', pos: [-4.0, 3.4, 15.5], look: [-1.0, 1.1, 20.0] }
];

export class ReceptionPC {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.isOpen = false;
    this.activeTab = 'logs';
    this.feedIdx = 0;
    this.logs = [];
    this._lastRender = 0;

    this.W = 320;
    this.H = 200;
    this.cam = new THREE.PerspectiveCamera(65, this.W / this.H, 0.1, 120);
    this.rt = new THREE.WebGLRenderTarget(this.W, this.H);
    this._buf = new Uint8Array(this.W * this.H * 4);

    this._bindUI();
  }

  _bindUI() {
    this.modal = document.getElementById('reception-pc-modal');
    if (!this.modal) return;
    this.logsEl = document.getElementById('pc-logs-list');
    this.cctvSelect = document.getElementById('pc-cctv-select');
    this.cctvCanvas = document.getElementById('pc-cctv-canvas');
    this.cctvCtx = this.cctvCanvas.getContext('2d');
    this.cctvImg = this.cctvCtx.createImageData(this.W, this.H);

    CCTV_FEEDS.forEach((f, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = f.name;
      this.cctvSelect.appendChild(opt);
    });
    this.cctvSelect.addEventListener('change', () => {
      this.feedIdx = Number(this.cctvSelect.value) || 0;
    });

    document.getElementById('pc-close')?.addEventListener('click', () => this.close());
    document.getElementById('pc-tab-logs')?.addEventListener('click', () => this.setTab('logs'));
    document.getElementById('pc-tab-cctv')?.addEventListener('click', () => this.setTab('cctv'));
  }

  setLogs(list) {
    this.logs = Array.isArray(list) ? list : [];
    if (this.isOpen && this.activeTab === 'logs') this._renderLogs();
  }

  addLog(entry) {
    if (!entry) return;
    this.logs.unshift(entry);
    if (this.logs.length > 60) this.logs.length = 60;
    if (this.isOpen && this.activeTab === 'logs') this._renderLogs();
  }

  _renderLogs() {
    if (!this.logsEl) return;
    this.logsEl.innerHTML = this.logs.length
      ? this.logs.map((l) => `<div class="pc-log-row"><span class="pc-log-time">[${l.time}]</span> ${l.text}</div>`).join('')
      : '<div style="color:#94a3b8;">No school logs yet.</div>';
  }

  open() {
    this._renderLogs();
    this.setTab('logs');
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
    document.getElementById('pc-view-logs')?.classList.toggle('hidden', tab !== 'logs');
    document.getElementById('pc-view-cctv')?.classList.toggle('hidden', tab !== 'cctv');
    document.getElementById('pc-tab-logs')?.classList.toggle('active', tab === 'logs');
    document.getElementById('pc-tab-cctv')?.classList.toggle('active', tab === 'cctv');
  }

  tick(nowMs) {
    if (!this.isOpen || this.activeTab !== 'cctv') return;
    if (nowMs - this._lastRender < 83) return; // ~12 FPS lazy render
    this._lastRender = nowMs;

    const f = CCTV_FEEDS[this.feedIdx] || CCTV_FEEDS[0];
    this.cam.position.set(f.pos[0], f.pos[1], f.pos[2]);
    this.cam.lookAt(f.look[0], f.look[1], f.look[2]);

    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.cam);
    this.renderer.readRenderTargetPixels(this.rt, 0, 0, this.W, this.H, this._buf);
    this.renderer.setRenderTarget(prev);

    const dst = this.cctvImg.data;
    const src = this._buf;
    for (let y = 0; y < this.H; y++) {
      dst.set(src.subarray((this.H - 1 - y) * this.W * 4, (this.H - y) * this.W * 4), y * this.W * 4);
    }
    this.cctvCtx.putImageData(this.cctvImg, 0, 0);
  }
}
