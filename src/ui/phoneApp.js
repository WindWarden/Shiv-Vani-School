import * as THREE from 'three';

export class InGamePhone {
  constructor(scene, renderer, { onOpenMap, onOpenDirectory, onOpenChat, onGraphicsChange }) {
    this.scene = scene;
    this.renderer = renderer;
    this.onOpenMap = onOpenMap;
    this.onOpenDirectory = onOpenDirectory;
    this.onOpenChat = onOpenChat;
    this.onGraphicsChange = onGraphicsChange;

    this.isOpen = false;
    this.activeApp = 'home'; // 'home' | 'camera' | 'graphics'
    this._lastCamRender = 0;

    // Secondary camera & render target (220x300, only rendered when Camera app is open @ 15 FPS)
    this.camW = 220;
    this.camH = 300;
    this.phoneCam = new THREE.PerspectiveCamera(62, this.camW / this.camH, 0.15, 160);
    this.rt = new THREE.WebGLRenderTarget(this.camW, this.camH);
    this._pixelBuf = new Uint8Array(this.camW * this.camH * 4);

    this._buildUI();
  }

  _buildUI() {
    this.overlay = document.getElementById('phone-overlay');
    this.screenHome = document.getElementById('phone-home');
    this.screenCam = document.getElementById('phone-camera');
    this.screenGfx = document.getElementById('phone-graphics');
    this.camCanvas = document.getElementById('phone-cam-canvas');
    this.camCtx = this.camCanvas.getContext('2d');
    this.imgData = this.camCtx.createImageData(this.camW, this.camH);
    this.photoPreview = document.getElementById('phone-photo-preview');
    this.photoDownload = document.getElementById('phone-photo-download');

    document.getElementById('phone-close-btn').addEventListener('click', () => this.toggle(false));
    document.getElementById('phone-home-btn').addEventListener('click', () => this.showApp('home'));

    document.getElementById('app-camera').addEventListener('click', () => this.showApp('camera'));
    document.getElementById('app-map').addEventListener('click', () => { this.toggle(false); this.onOpenMap?.(); });
    document.getElementById('app-dir').addEventListener('click', () => { this.toggle(false); this.onOpenDirectory?.(); });
    document.getElementById('app-chat').addEventListener('click', () => { this.toggle(false); this.onOpenChat?.(); });
    document.getElementById('app-gfx').addEventListener('click', () => this.showApp('graphics'));

    document.getElementById('phone-shutter').addEventListener('click', () => this._capturePhoto());

    document.querySelectorAll('.gfx-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.gfx-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.onGraphicsChange?.(btn.dataset.quality);
      });
    });
  }

  toggle(force) {
    this.isOpen = force !== undefined ? force : !this.isOpen;
    this.overlay.classList.toggle('hidden', !this.isOpen);
    if (this.isOpen) {
      document.exitPointerLock?.();
    }
  }

  showApp(app) {
    this.activeApp = app;
    this.screenHome.classList.toggle('hidden', app !== 'home');
    this.screenCam.classList.toggle('hidden', app !== 'camera');
    this.screenGfx.classList.toggle('hidden', app !== 'graphics');
  }

  _capturePhoto() {
    const url = this.camCanvas.toDataURL('image/png');
    this.photoPreview.src = url;
    this.photoPreview.classList.remove('hidden');
    this.photoDownload.href = url;
    this.photoDownload.classList.remove('hidden');
  }

  updateCameraFeed(nowMs, playerPos, yaw, pitch) {
    if (!this.isOpen || this.activeApp !== 'camera') return;
    if (nowMs - this._lastCamRender < 66) return; // ~15 FPS throttle
    this._lastCamRender = nowMs;

    // Position secondary camera at student eye level looking ahead
    this.phoneCam.position.set(
      playerPos.x - Math.sin(yaw) * 0.35,
      playerPos.y + 1.5,
      playerPos.z - Math.cos(yaw) * 0.35
    );
    const target = new THREE.Vector3(
      this.phoneCam.position.x - Math.sin(yaw) * Math.cos(pitch) * 5,
      this.phoneCam.position.y + Math.sin(pitch) * 5,
      this.phoneCam.position.z - Math.cos(yaw) * Math.cos(pitch) * 5
    );
    this.phoneCam.lookAt(target);

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.phoneCam);
    this.renderer.readRenderTargetPixels(this.rt, 0, 0, this.camW, this.camH, this._pixelBuf);
    this.renderer.setRenderTarget(prevTarget);

    // Flip Y from WebGL buffer into 2D ImageData
    const dst = this.imgData.data;
    const src = this._pixelBuf;
    const w = this.camW;
    const h = this.camH;
    for (let y = 0; y < h; y++) {
      const srcRow = (h - 1 - y) * w * 4;
      const dstRow = y * w * 4;
      dst.set(src.subarray(srcRow, srcRow + w * 4), dstRow);
    }
    this.camCtx.putImageData(this.imgData, 0, 0);
  }
}
