import * as THREE from 'three';

export class InGamePhone {
  constructor(scene, renderer, { onOpenMap, onOpenDirectory, onOpenChat, onToggleFlashlight, onCameraSnap, onCallBisleri, onGraphicsChange, onWeatherChange, onLaunchFireworks, onPinPolaroid, onSensitivityChange, onThermalPulse }) {
    this.scene = scene;
    this.renderer = renderer;
    this.onOpenMap = onOpenMap;
    this.onOpenDirectory = onOpenDirectory;
    this.onOpenChat = onOpenChat;
    this.onToggleFlashlight = onToggleFlashlight;
    this.onCameraSnap = onCameraSnap;
    this.onCallBisleri = onCallBisleri;
    this.onGraphicsChange = onGraphicsChange;
    this.onWeatherChange = onWeatherChange;
    this.onLaunchFireworks = onLaunchFireworks;
    this.onPinPolaroid = onPinPolaroid;
    this.onSensitivityChange = onSensitivityChange;
    this.onThermalPulse = onThermalPulse;

    this.isOpen = false;
    this.activeApp = 'home'; // 'home' | 'camera' | 'contacts' | 'graphics'
    this.isFrontCam = false;
    this.nightVision = false;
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
    this.screenContacts = document.getElementById('phone-contacts');
    this.screenRadar = document.getElementById('phone-radar');
    this.screenWeather = document.getElementById('phone-weather');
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
    const poses = [null, 'selfie_peace', 'selfie_thumbs', 'selfie_dab', 'selfie_lean'];
    let poseIdx = 0;
    const poseBtn = document.getElementById('phone-pose-btn');
    poseBtn?.addEventListener('click', () => {
      poseIdx = (poseIdx + 1) % poses.length;
      this.selfiePose = poses[poseIdx];
      poseBtn.style.background = this.selfiePose ? '#ec4899' : 'rgba(15,23,42,0.8)';
    });
    const nvBtn = document.getElementById('phone-nv-btn');
    nvBtn?.addEventListener('click', () => {
      this.nightVision = !this.nightVision;
      nvBtn.style.background = this.nightVision ? '#16a34a' : 'rgba(15,23,42,0.8)';
    });

    document.getElementById('app-camera').addEventListener('click', () => this.showApp('camera'));
    document.getElementById('app-map').addEventListener('click', () => { this.onOpenMap?.(); });
    document.getElementById('app-dir').addEventListener('click', () => { this.onOpenDirectory?.(); });
    document.getElementById('app-chat').addEventListener('click', () => { this.onOpenChat?.(); });
    document.getElementById('app-contacts')?.addEventListener('click', () => this.showApp('contacts'));
    const callBtn = document.getElementById('btn-call-bisleri');
    const callStatus = document.getElementById('bisleri-call-status');
    callBtn?.addEventListener('click', () => {
      if (callBtn.disabled) return;
      callBtn.disabled = true;
      callStatus?.classList.remove('hidden');
      this.onCallBisleri?.();
      setTimeout(() => {
        callStatus?.classList.add('hidden');
        callBtn.disabled = false;
        this.showApp('home');
      }, 5000);
    });
    document.getElementById('app-flash')?.addEventListener('click', (e) => {
      const on = this.onToggleFlashlight?.();
      e.currentTarget.style.background = on ? 'rgba(234,179,8,0.45)' : 'rgba(255,255,255,0.1)';
    });
    document.getElementById('app-radar')?.addEventListener('click', () => this.showApp('radar'));
    document.getElementById('app-weather')?.addEventListener('click', () => this.showApp('weather'));
    document.getElementById('app-fireworks')?.addEventListener('click', () => {
      this.onLaunchFireworks?.();
    });
    document.getElementById('app-thermal')?.addEventListener('click', () => {
      this.onThermalPulse?.();
    });
    document.getElementById('app-gfx').addEventListener('click', () => this.showApp('graphics'));

    document.querySelectorAll('.weather-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setWeatherActive(btn.dataset.weather);
        this.onWeatherChange?.(btn.dataset.weather);
      });
    });

    document.getElementById('phone-shutter').addEventListener('click', () => this._capturePhoto());
    this.photoDownload.addEventListener('click', async (e) => {
      if (!this._lastBlob) return;
      const file = new File([this._lastBlob], `shiv-vani-${Date.now()}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        e.preventDefault();
        try {
          await navigator.share({ files: [file], title: 'Shiv Vani 3D Photo' });
        } catch {}
      }
    });

    document.querySelectorAll('.gfx-btn[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.gfx-btn[data-quality]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.onGraphicsChange?.(btn.dataset.quality);
      });
    });

    const pinBtn = document.getElementById('phone-pin-polaroid');
    pinBtn?.addEventListener('click', () => {
      if (!this.camCanvas) return;
      const tmp = document.createElement('canvas');
      tmp.width = 160;
      tmp.height = 120;
      tmp.getContext('2d').drawImage(this.camCanvas, 0, 0, 160, 120);
      const dataUrl = tmp.toDataURL('image/jpeg', 0.65);
      this.onPinPolaroid?.(dataUrl);
      pinBtn.textContent = 'Pinned!';
      setTimeout(() => { pinBtn.textContent = '📌 Pin'; }, 2000);
    });

    const sensSlider = document.getElementById('phone-cam-sens');
    if (sensSlider) {
      sensSlider.value = localStorage.getItem('sv_cam_sens') || '1.0';
      sensSlider.addEventListener('input', () => {
        const v = Number(sensSlider.value) || 1.0;
        localStorage.setItem('sv_cam_sens', String(v));
        this.onSensitivityChange?.(v);
      });
    }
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
    this.screenContacts?.classList.toggle('hidden', app !== 'contacts');
    this.screenRadar?.classList.toggle('hidden', app !== 'radar');
    this.screenWeather?.classList.toggle('hidden', app !== 'weather');
    this.screenGfx.classList.toggle('hidden', app !== 'graphics');
  }

  setWeatherActive(mode) {
    document.querySelectorAll('.weather-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.weather === mode);
    });
  }

  updateRadar(dist, isNight) {
    if (!this.isOpen || this.activeApp !== 'radar') return;
    const ring = document.getElementById('radar-ring');
    const st = document.getElementById('radar-status');
    if (!ring || !st) return;
    if (!isNight) {
      ring.style.borderColor = '#64748b';
      st.textContent = 'Daytime — Ghost Dormant';
      return;
    }
    const d = Math.round(dist);
    if (d < 10) {
      ring.style.borderColor = '#ef4444';
      st.textContent = `DANGER! ${d}m away!`;
    } else if (d < 22) {
      ring.style.borderColor = '#f59e0b';
      st.textContent = `Nearby: ${d}m`;
    } else {
      ring.style.borderColor = '#22c55e';
      st.textContent = `Clear (${d}m)`;
    }
  }

  _capturePhoto() {
    this.onCameraSnap?.();
    this.camCanvas.toBlob((blob) => {
      if (!blob) return;
      if (this._lastObjUrl) URL.revokeObjectURL(this._lastObjUrl);
      this._lastBlob = blob;
      const objUrl = URL.createObjectURL(blob);
      this._lastObjUrl = objUrl;

      this.photoPreview.src = objUrl;
      this.photoPreview.classList.remove('hidden');
      this.photoDownload.href = objUrl;
      this.photoDownload.download = `shiv-vani-${Date.now()}.png`;
      this.photoDownload.classList.remove('hidden');

      // Auto-trigger download so PC & Android save directly to Downloads/Gallery
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `shiv-vani-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, 'image/png');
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

    // Flip Y from WebGL buffer into 2D ImageData (+ optional Night Vision green phosphor + scanlines)
    const dst = this.imgData.data;
    const src = this._pixelBuf;
    const w = this.camW;
    const h = this.camH;
    const nv = this.nightVision;
    for (let y = 0; y < h; y++) {
      const srcRow = (h - 1 - y) * w * 4;
      const dstRow = y * w * 4;
      if (!nv) {
        dst.set(src.subarray(srcRow, srcRow + w * 4), dstRow);
      } else {
        const scan = (y % 3 === 0) ? 0.78 : 1.05;
        for (let x = 0; x < w; x++) {
          const si = srcRow + x * 4;
          const di = dstRow + x * 4;
          const lum = (0.299 * src[si] + 0.587 * src[si + 1] + 0.114 * src[si + 2]) * 2.1 * scan;
          dst[di] = Math.min(255, lum * 0.22);
          dst[di + 1] = Math.min(255, lum + 24);
          dst[di + 2] = Math.min(255, lum * 0.28);
          dst[di + 3] = 255;
        }
      }
    }
    this.camCtx.putImageData(this.imgData, 0, 0);
  }
}
