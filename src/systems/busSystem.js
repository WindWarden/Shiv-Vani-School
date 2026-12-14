import * as THREE from 'three';

function makeBusSignTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 34px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHIV VANI MODEL SR. SEC. SCHOOL', 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SEAT_OFFSETS = {
  driver: new THREE.Vector3(-0.62, 0.92, 2.05),
  pass1: new THREE.Vector3(0.62, 0.92, 1.05),
  pass2: new THREE.Vector3(-0.62, 0.92, -0.05),
  pass3: new THREE.Vector3(0.62, 0.92, -1.05)
};

export class BusSystem {
  constructor(scene, audio, mpClient) {
    this.scene = scene;
    this.audio = audio;
    this.mpClient = mpClient;

    this.state = {
      x: -22.2,
      z: 8.2,
      yaw: 0,
      speed: 0,
      steer: 0,
      seats: { driver: null, pass1: null, pass2: null, pass3: null }
    };
    this.target = { x: -22.2, z: 8.2, yaw: 0, speed: 0, steer: 0 };
    this.localSeat = null;
    this._syncTimer = 0;
    this._wheelSpin = 0;
    this.timeFrozen = false;
    this.busY = 0;
    this.busVelY = 0;

    this.root = new THREE.Group();
    this.root.position.set(this.state.x, 0, this.state.z);
    this._buildMesh();
    scene.add(this.root);
  }

  _buildMesh() {
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.15 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.75 });
    this._headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.2
    });

    // Lower & upper chassis
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 6.2), yellowMat);
    lowerBody.position.set(0, 0.95, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.root.add(lowerBody);

    const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, 6.1), yellowMat);
    upperRoof.position.set(0, 2.52, 0);
    upperRoof.castShadow = true;
    this.root.add(upperRoof);

    // Pillars & dark belt stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.16, 6.22), trimMat);
    stripe.position.set(0, 1.38, 0);
    this.root.add(stripe);

    const signMat = new THREE.MeshBasicMaterial({ map: makeBusSignTexture() });
    const signL = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.42), signMat);
    signL.position.set(-1.17, 1.12, 0);
    signL.rotation.y = -Math.PI / 2;
    const signR = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.42), signMat);
    signR.position.set(1.17, 1.12, 0);
    signR.rotation.y = Math.PI / 2;
    this.root.add(signL, signR);

    // Side & front/back window bands
    const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 5.4), glassMat);
    sideGlassL.position.set(-1.11, 1.95, -0.1);
    const sideGlassR = sideGlassL.clone();
    sideGlassR.position.x = 1.11;
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.08), glassMat);
    frontGlass.position.set(0, 1.95, 3.04);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.05, 0.14), yellowMat);
    backWall.position.set(0, 1.95, -3.02);
    this.root.add(sideGlassL, sideGlassR, frontGlass, backWall);

    // Corner pillars
    for (const px of [-1.09, 1.09]) {
      for (const pz of [-2.95, -0.95, 1.05, 2.98]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.14), yellowMat);
        pil.position.set(px, 1.95, pz);
        this.root.add(pil);
      }
    }

    // Bumpers
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.24, 0.24), trimMat);
    fBumper.position.set(0, 0.48, 3.12);
    const rBumper = fBumper.clone();
    rBumper.position.z = -3.12;
    this.root.add(fBumper, rBumper);

    // Headlight meshes + 1 pooled SpotLight for night driving
    const hlL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), this._headlightMat);
    hlL.rotation.x = Math.PI / 2;
    hlL.position.set(-0.78, 0.78, 3.11);
    const hlR = hlL.clone();
    hlR.position.x = 0.78;
    this.root.add(hlL, hlR);

    this.headlight = new THREE.SpotLight(0xfffbeb, 0, 28, Math.PI / 4.2, 0.45, 1.3);
    this.headlight.position.set(0, 0.9, 3.15);
    this.headlightTarget = new THREE.Object3D();
    this.headlightTarget.position.set(0, 0.2, 14);
    this.root.add(this.headlight, this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    // 4 Wheels (front pair inside steer pivots)
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
    rimGeo.rotateZ(Math.PI / 2);

    this._frontSteerPivots = [];
    this._wheelMeshes = [];
    for (const [wx, wz, isFront] of [
      [-1.12, 1.95, true],
      [1.12, 1.95, true],
      [-1.12, -1.95, false],
      [1.12, -1.95, false]
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.42, wz);
      const wGroup = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wGroup.add(tire, rim);
      pivot.add(wGroup);
      this.root.add(pivot);
      this._wheelMeshes.push(wGroup);
      if (isFront) this._frontSteerPivots.push(pivot);
    }
  }

  applyRemoteState(busState) {
    if (!busState) return;
    if ('driverId' in busState || Array.isArray(busState.passengers)) {
      this.state.seats = {
        driver: busState.driverId || null,
        pass1: busState.passengers?.[0] || null,
        pass2: busState.passengers?.[1] || null,
        pass3: busState.passengers?.[2] || null
      };
    } else if (busState.seats) {
      this.state.seats = { ...busState.seats };
    }
    if (this.localSeat === 'driver') return;
    if (typeof busState.x === 'number') this.target.x = busState.x;
    if (typeof busState.z === 'number') this.target.z = busState.z;
    if (typeof busState.yaw === 'number') this.target.yaw = busState.yaw;
    if (typeof busState.speed === 'number') this.target.speed = busState.speed;
    if (typeof busState.steer === 'number') this.target.steer = busState.steer;
  }

  getInteractPrompt(playerPos, isGrounded) {
    if (!isGrounded && !this.localSeat) return null;
    if (this.localSeat) {
      return {
        type: 'bus_exit',
        label: this.localSeat === 'driver' ? 'Exit Driver Seat' : 'Exit School Bus'
      };
    }
    const dx = playerPos.x - this.state.x;
    const dz = playerPos.z - this.state.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > 22) return null;

    // Local coordinates relative to bus
    const c = Math.cos(-this.state.yaw);
    const s = Math.sin(-this.state.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;

    if (lx < 0.3 && lz > 0.4 && !this.state.seats.driver) {
      return { type: 'bus_seat', seat: 'driver', label: 'Drive School Bus' };
    }
    for (const seat of ['pass1', 'pass2', 'pass3']) {
      if (!this.state.seats[seat]) {
        return { type: 'bus_seat', seat, label: 'Ride Bus as Passenger' };
      }
    }
    return null;
  }

  enterSeat(seat, myId) {
    this.localSeat = seat;
    this.state.seats[seat] = myId || 'local';
    if (seat === 'driver') {
      this.mpClient?.sendBusSeat('driver');
    } else {
      const slot = seat === 'pass1' ? 0 : (seat === 'pass2' ? 1 : 2);
      this.mpClient?.sendBusSeat('passenger', slot);
    }
  }

  exitSeat(controller) {
    if (!this.localSeat) return;
    const wasDriver = this.localSeat === 'driver';
    this.localSeat = null;
    this.state.speed = 0;
    this.mpClient?.sendBusSeat('exit');
    if (controller) {
      const side = wasDriver ? -2.1 : 2.1;
      const c = Math.cos(this.state.yaw);
      const s = Math.sin(this.state.yaw);
      controller.position.set(this.state.x + side * c, 0.05, this.state.z - side * s);
      controller.velocityY = 0;
    }
  }

  triggerHorn() {
    this.audio?.playBusHorn();
    this.mpClient?.sendBusHorn();
  }

  setAutoDispersal(active) {
    if (active && !this._autoDispersal && !this.state.seats.driver) {
      this._autoDispersal = true;
      this._autoTime = 0;
    } else if (!active && this._autoDispersal) {
      this._autoDispersal = false;
      this.target.x = -22.2;
      this.target.z = 8.2;
      this.target.yaw = 0;
      this.target.speed = 0;
    }
  }

  _canOccupy(nx, nz) {
    if (nx < -36 || nx > 36 || nz < -26 || nz > 37) return false;
    // Keep out of main school building footprint so bus drives cleanly around exterior & road
    if (nx > -19.2 && nx < 19.2 && nz > -18.5 && nz < 13.6) return false;
    return true;
  }

  tick(dt, input, controller, nightFactor) {
    if (this.timeFrozen) return;
    // 1. Night headlight
    const hlOn = nightFactor > 0.35;
    this.headlight.intensity = hlOn ? 3.8 : 0;
    this._headlightMat.emissiveIntensity = hlOn ? 1.8 : 0.15;

    // 2. Driving physics if local player is driver
    if (this.localSeat === 'driver' && input) {
      const throttle = -input.move.z; // forward W gives move.z = -1
      const steerInput = -input.move.x; // left A gives move.x = -1 -> positive yaw turn

      if (Math.abs(throttle) > 0.05) {
        this.state.speed += throttle * 11 * dt;
      } else {
        this.state.speed *= Math.max(0, 1 - dt * 3.2);
      }
      this.state.speed = Math.max(-5.5, Math.min(13.5, this.state.speed));
      this.state.steer += (steerInput * 0.55 - this.state.steer) * Math.min(1, dt * 8);

      if (Math.abs(this.state.speed) > 0.15) {
        const turnDir = this.state.speed >= 0 ? 1 : -1;
        this.state.yaw += this.state.steer * turnDir * (Math.abs(this.state.speed) / 6.5) * dt * 1.45;
      }

      const nx = this.state.x + Math.sin(this.state.yaw) * this.state.speed * dt;
      const nz = this.state.z + Math.cos(this.state.yaw) * this.state.speed * dt;
      if (this._canOccupy(nx, nz)) {
        this.state.x = nx;
        this.state.z = nz;
      } else {
        this.state.speed *= -0.25;
      }

      this._syncTimer += dt;
      if (this._syncTimer >= 0.065) {
        this._syncTimer = 0;
        this.mpClient?.sendBusUpdate({
          x: Number(this.state.x.toFixed(2)),
          z: Number(this.state.z.toFixed(2)),
          yaw: Number(this.state.yaw.toFixed(3)),
          speed: Number(this.state.speed.toFixed(2)),
          steer: Number(this.state.steer.toFixed(2))
        });
      }
    } else if (this._autoDispersal && !this.state.seats.driver) {
      this._autoTime = (this._autoTime || 0) + dt;
      // 0..10s: pull forward onto Palam-Dabri Road (z = 34), 10..20s: drive east, 100..120s: return to bay
      if (this._autoTime < 10) {
        const u = this._autoTime / 10;
        this.state.x = THREE.MathUtils.lerp(-22.2, -22.2, u);
        this.state.z = THREE.MathUtils.lerp(8.2, 34.5, u);
        this.state.yaw = 0;
        this.state.speed = 2.6;
      } else if (this._autoTime < 22) {
        const u = (this._autoTime - 10) / 12;
        this.state.x = THREE.MathUtils.lerp(-22.2, 36.0, u);
        this.state.z = 34.5;
        this.state.yaw = Math.PI * 0.5;
        this.state.speed = 4.8;
      } else if (this._autoTime < 105) {
        this.state.x = 36.0;
        this.state.z = 34.5;
        this.state.speed = 0;
      } else if (this._autoTime < 120) {
        const u = (this._autoTime - 105) / 15;
        this.state.x = THREE.MathUtils.lerp(36.0, -22.2, u);
        this.state.z = THREE.MathUtils.lerp(34.5, 8.2, u);
        this.state.yaw = -Math.PI * 0.75;
        this.state.speed = 3.5;
      } else {
        this._autoDispersal = false;
        this.state.x = -22.2;
        this.state.z = 8.2;
        this.state.yaw = 0;
        this.state.speed = 0;
      }
    } else {
      const lerp = Math.min(1, dt * 10);
      this.state.x += (this.target.x - this.state.x) * lerp;
      this.state.z += (this.target.z - this.state.z) * lerp;
      let dy = this.target.yaw - this.state.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.state.yaw += dy * lerp;
      this.state.speed = this.target.speed;
      this.state.steer = this.target.steer;
    }

    // 3. Stunt Ramp launch on Palam-Dabri Road (-22.2, 25.5) & Apply transform
    if (this.localSeat === 'driver' && this.busY <= 0.05 && Math.abs(this.state.speed) > 7.5 &&
        Math.hypot(this.state.x - (-22.2), this.state.z - 25.5) < 2.6) {
      this.busVelY = 8.5;
      this.audio?.playBusHorn();
    }
    if (this.busY > 0 || this.busVelY > 0) {
      this.busVelY -= 19.5 * dt;
      this.busY += this.busVelY * dt;
      if (this.busY <= 0) {
        this.busY = 0;
        this.busVelY = 0;
      }
    }

    this.root.position.set(this.state.x, this.busY, this.state.z);
    this.root.rotation.y = this.state.yaw;
    this.root.rotation.x = this.busY > 0.1 ? -this.busVelY * 0.035 : 0;
    this._wheelSpin += (this.state.speed / 0.42) * dt;
    for (const w of this._wheelMeshes) w.rotation.x = this._wheelSpin;
    for (const p of this._frontSteerPivots) p.rotation.y = this.state.steer * 0.65;

    // 4. Lock local seated player to seat world position
    if (this.localSeat && controller) {
      const off = SEAT_OFFSETS[this.localSeat] || SEAT_OFFSETS.driver;
      const c = Math.cos(this.state.yaw);
      const s = Math.sin(this.state.yaw);
      controller.position.set(
        this.state.x + off.x * c + off.z * s,
        off.y,
        this.state.z - off.x * s + off.z * c
      );
      controller.velocityY = 0;
      controller.grounded = true;
    }
  }
}
