import * as THREE from 'three';

function makeLabelTex(text, bg = '#0284c7') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class BisleriDeliverySystem {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.phase = 'idle'; // 'driveIn' | 'unload' | 'carry' | 'return' | 'driveOut' | 'despawnWait'
    this.timer = 0;
    this.deliveredBottles = [];
    this.van = null;
    this.vikas = null;
    this.carriedJar = null;
    this._geos = [];
    this._mats = [];
    this._texs = [];
  }

  _g(geo) { this._geos.push(geo); return geo; }
  _m(mat) { this._mats.push(mat); return mat; }
  _t(tex) { this._texs.push(tex); return tex; }

  triggerDelivery() {
    if (this.active) return; // One active delivery at a time
    this.active = true;
    this.phase = 'driveIn';
    this.timer = 0;

    const whiteMat = this._m(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    const blueMat = this._m(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
    const tireMat = this._m(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 }));
    const glassMat = this._m(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.15 }));
    const skinMat = this._m(new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.6 }));

    // Build Bisleri Delivery Van
    this.van = new THREE.Group();
    const body = new THREE.Mesh(this._g(new THREE.BoxGeometry(2.1, 1.5, 4.2)), whiteMat);
    body.position.y = 1.05;
    const stripe = new THREE.Mesh(this._g(new THREE.BoxGeometry(2.14, 0.45, 4.22)), blueMat);
    stripe.position.y = 0.9;
    const wind = new THREE.Mesh(this._g(new THREE.BoxGeometry(1.85, 0.55, 0.1)), glassMat);
    wind.position.set(0, 1.35, -2.08);
    const signTex = this._t(makeLabelTex('BISLERI 20L', '#0369a1'));
    const signMat = this._m(new THREE.MeshBasicMaterial({ map: signTex }));
    const signL = new THREE.Mesh(this._g(new THREE.PlaneGeometry(2.4, 0.6)), signMat);
    signL.position.set(-1.08, 1.3, 0);
    signL.rotation.y = -Math.PI * 0.5;
    const signR = new THREE.Mesh(this._g(new THREE.PlaneGeometry(2.4, 0.6)), signMat);
    signR.position.set(1.08, 1.3, 0);
    signR.rotation.y = Math.PI * 0.5;
    this.van.add(body, stripe, wind, signL, signR);

    const wGeo = this._g(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12));
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]]) {
      const w = new THREE.Mesh(wGeo, tireMat);
      w.position.set(wx, 0.36, wz);
      this.van.add(w);
    }
    this.van.position.set(-7.5, 0, 36);
    this.scene.add(this.van);

    // Build Vikas Delivery NPC
    this.vikas = new THREE.Group();
    const vTorso = new THREE.Mesh(this._g(new THREE.CapsuleGeometry(0.16, 0.3, 4, 8)), blueMat);
    vTorso.position.y = 1.05;
    const vHead = new THREE.Mesh(this._g(new THREE.SphereGeometry(0.14, 10, 8)), skinMat);
    vHead.position.y = 1.48;
    const vLegs = new THREE.Mesh(this._g(new THREE.BoxGeometry(0.28, 0.72, 0.16)), tireMat);
    vLegs.position.y = 0.36;
    const vTagTex = this._t(makeLabelTex('Vikas', '#0f172a'));
    const vTag = new THREE.Sprite(this._m(new THREE.SpriteMaterial({ map: vTagTex, transparent: true })));
    vTag.position.set(0, 1.95, 0);
    vTag.scale.set(1.0, 0.25, 1);
    this.vikas.add(vTorso, vHead, vLegs, vTag);

    // Blue 20L Bisleri Jar carried by Vikas
    this.carriedJar = new THREE.Mesh(
      this._g(new THREE.CylinderGeometry(0.16, 0.16, 0.44, 10)),
      this._m(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.88, roughness: 0.2 }))
    );
    this.carriedJar.position.set(0, 1.1, -0.35);
    this.carriedJar.visible = false;
    this.vikas.add(this.carriedJar);

    this.vikas.visible = false;
    this.scene.add(this.vikas);
  }

  _spawnDeliveredJar() {
    // Cap max stacked containers at 5 to avoid clutter
    if (this.deliveredBottles.length >= 5) {
      const old = this.deliveredBottles.shift();
      this.scene.remove(old);
      old.geometry.dispose();
      old.material.dispose();
    }
    const idx = this.deliveredBottles.length;
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.44, 10),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.88, roughness: 0.2 })
    );
    jar.position.set(-15.0 + (idx % 3) * 0.42, 0.22, 13.6 + Math.floor(idx / 3) * 0.42);
    this.scene.add(jar);
    this.deliveredBottles.push(jar);
  }

  _moveToward(obj, tx, tz, speed, dt) {
    const dx = tx - obj.position.x;
    const dz = tz - obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    obj.position.x += (dx / d) * speed * dt;
    obj.position.z += (dz / d) * speed * dt;
    obj.rotation.y = Math.atan2(-dx, -dz);
    return false;
  }

  tick(dt) {
    if (!this.active) return;

    if (this.phase === 'driveIn') {
      // Drive through Breezeway into Courtyard & park beside yellow School Bus (-17.2, 8.2)
      if (this.van.position.z > 10.5) {
        this._moveToward(this.van, -7.5, 10.2, 6.5, dt);
      } else if (this._moveToward(this.van, -17.2, 8.2, 5.0, dt)) {
        this.phase = 'unload';
        this.vikas.position.set(-16.2, 0, 8.2);
        this.vikas.visible = true;
      }
    } else if (this.phase === 'unload') {
      // Vikas walks to back door of van (-14.8, 8.2)
      if (this._moveToward(this.vikas, -14.8, 8.2, 2.8, dt)) {
        this.carriedJar.visible = true;
        this.phase = 'carry';
      }
    } else if (this.phase === 'carry') {
      // Carries 20L Bisleri container to parking/walkway corner (-15.0, 13.6)
      if (this._moveToward(this.vikas, -15.0, 13.6, 2.5, dt)) {
        this.carriedJar.visible = false;
        this._spawnDeliveredJar();
        this.phase = 'return';
      }
    } else if (this.phase === 'return') {
      if (this._moveToward(this.vikas, -16.2, 8.2, 2.8, dt)) {
        this.vikas.visible = false;
        this.phase = 'driveOut';
      }
    } else if (this.phase === 'driveOut') {
      if (this.van.position.x < -8.0 && this.van.position.z < 12.0) {
        this._moveToward(this.van, -7.5, 10.2, 5.0, dt);
      } else if (this._moveToward(this.van, -7.5, 38.0, 6.8, dt)) {
        this.phase = 'despawnWait';
        this.timer = 10.0; // Despawn 10 seconds after exiting gate
      }
    } else if (this.phase === 'despawnWait') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.disposeDelivery();
      }
    }
  }

  disposeDelivery() {
    if (this.van) this.scene.remove(this.van);
    if (this.vikas) this.scene.remove(this.vikas);
    this.van = null;
    this.vikas = null;
    this.carriedJar = null;
    for (const g of this._geos) g.dispose();
    for (const m of this._mats) m.dispose();
    for (const t of this._texs) t.dispose();
    this._geos.length = 0;
    this._mats.length = 0;
    this._texs.length = 0;
    this.active = false;
    this.phase = 'idle';
  }
}
