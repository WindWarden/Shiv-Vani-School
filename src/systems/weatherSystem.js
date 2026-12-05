import * as THREE from 'three';

const RAIN_COUNT = 240;

export class WeatherSystem {
  constructor(scene, matLib, audio, sunLight) {
    this.scene = scene;
    this.matLib = matLib;
    this.audio = audio;
    this.sunLight = sunLight;
    this.mode = 'clear'; // 'clear' | 'rain' | 'thunder'
    this._lightningCooldown = 8;
    this.lightningFlash = 0;

    // Pooled 240 local rain streaks (LineSegments)
    const positions = new Float32Array(RAIN_COUNT * 2 * 3);
    this._offsets = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      const ox = (Math.random() - 0.5) * 20;
      const oy = Math.random() * 12;
      const oz = (Math.random() - 0.5) * 20;
      this._offsets.push({ ox, oy, oz, spd: 15 + Math.random() * 6 });
      const idx = i * 6;
      positions[idx] = ox;
      positions[idx + 1] = oy;
      positions[idx + 2] = oz;
      positions[idx + 3] = ox;
      positions[idx + 4] = oy - 0.55;
      positions[idx + 5] = oz;
    }

    this._geo = new THREE.BufferGeometry();
    this._geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this._mat = new THREE.LineBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    this.rainLines = new THREE.LineSegments(this._geo, this._mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    scene.add(this.rainLines);
  }

  setMode(mode) {
    this.mode = mode === 'rain' || mode === 'thunder' ? mode : 'clear';
    const isWet = this.mode !== 'clear';
    this.rainLines.visible = isWet;
    if (this.matLib?.courtyardTile) {
      this.matLib.courtyardTile.roughness = isWet ? 0.08 : 0.22;
    }
    if (this.matLib?.breezewayTile) {
      this.matLib.breezewayTile.roughness = isWet ? 0.07 : 0.18;
    }
    this.audio?.setRainAmbiance(this.mode === 'thunder' ? 1.0 : (this.mode === 'rain' ? 0.65 : 0));
  }

  tick(dt, playerPos, isUnderground = false) {
    if (isUnderground || this.mode === 'clear') {
      this.rainLines.visible = false;
      this.audio?.setRainAmbiance(0);
      this.lightningFlash = 0;
      return;
    }

    this.rainLines.visible = true;
    this.audio?.setRainAmbiance(this.mode === 'thunder' ? 1.0 : 0.65);

    const posAttr = this._geo.attributes.position;
    const arr = posAttr.array;
    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;

    for (let i = 0; i < RAIN_COUNT; i++) {
      const o = this._offsets[i];
      o.oy -= o.spd * dt;
      if (o.oy < -1.5) {
        o.oy = 11.5;
        o.ox = (Math.random() - 0.5) * 20;
        o.oz = (Math.random() - 0.5) * 20;
      }
      const idx = i * 6;
      const rx = px + o.ox;
      const ry = py + o.oy;
      const rz = pz + o.oz;
      arr[idx] = rx;
      arr[idx + 1] = ry;
      arr[idx + 2] = rz;
      arr[idx + 3] = rx - 0.06;
      arr[idx + 4] = ry - 0.58;
      arr[idx + 5] = rz - 0.04;
    }
    posAttr.needsUpdate = true;

    if (this.mode === 'thunder') {
      this._lightningCooldown -= dt;
      if (this._lightningCooldown <= 0) {
        this._lightningCooldown = 7 + Math.random() * 11;
        this.lightningFlash = 1.0;
        this.audio?.playThunder();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      }
    } else {
      this.lightningFlash = 0;
    }
  }
}
