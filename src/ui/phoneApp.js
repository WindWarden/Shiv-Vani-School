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
    this.isFrontCam = false; // false = Back Camera, true = Front Selfie Camera
    this._lastCamRender = 0;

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
    document.getElementById('phone-flip-cam')?.addEventListener('click', () => {
      this.isFrontCam = !this.isFrontCam;
    });

    document.getElementById('app-camera').addEventListener('click', () => this.showApp('camera'));
    document.getElementById('app-map').addEventListener('click', () => { this.onOpenMap?.(); });
    document.getElementById('app-dir').addEventListener('click', () => { this.onOpenDirectory?.(); });
    document.getElementById('app-chat').addEventListener('click', () => { this.onOpenChat?.(); });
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
    // Do NOT exit pointer lock or freeze movement — player moves freely while phone is open!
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

  updateCameraFeed(nowMs, playerPos, yaw, pitch, studentMesh) {
    if (!this.isOpen || this.activeApp !== 'camera') return;
    if (nowMs - this._lastCamRender < 66) return; // ~15 FPS throttle
    this._lastCamRender = nowMs;

    const prevVis = studentMesh ? studentMesh.visible : true;
    if (this.isFrontCam) {
      // Front Selfie Camera: positioned ~1.85m in front of player looking back at their 3D character
      const charYaw = studentMesh ? studentMesh.rotation.y : yaw;
      this.phoneCam.position.set(
        playerPos.x - Math.sin(charYaw) * 1.85,
        playerPos.y + 1.55,
        playerPos.z - Math.cos(charYaw) * 1.85
      );
      this.phoneCam.lookAt(playerPos.x, playerPos.y + 1.25, playerPos.z);
      if (studentMesh) studentMesh.visible = true;
    } else {
      // Back Camera: forward view from player eye level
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
    }

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.phoneCam);
    this.renderer.readRenderTargetPixels(this.rt, 0, 0, this.camW, this.camH, this._pixelBuf);
    this.renderer.setRenderTarget(prevTarget);
    if (studentMesh) studentMesh.visible = prevVis;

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
