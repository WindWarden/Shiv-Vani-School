import * as THREE from 'three';
import { CAMPUS_ROOMS, FLOOR_HEIGHT } from '../world/campusData.js';

const ELEVATOR_FLOORS = [
  { label: 'Ground (0)', y: 0 },
  { label: '1st Floor', y: 4.2 },
  { label: '2nd Floor', y: 8.4 },
  { label: '3rd Floor (Aud)', y: 12.6 },
  { label: 'Rooftop (F4)', y: 16.8 }
];

export class HighlightFeatures {
  constructor(scene, physics, audio, particlePool, mpClient, onOpenModal, onCloseModal) {
    this.scene = scene;
    this.physics = physics;
    this.audio = audio;
    this.particlePool = particlePool;
    this.mpClient = mpClient;
    this.onOpenModal = onOpenModal;
    this.onCloseModal = onCloseModal;

    this.antiGravEndsAt = 0;
    this.fireAlarm = false;
    this.inLocker = null;

    this._elevPos = new THREE.Vector3(-12.6, 0, -9.8);
    this._elevTargetY = 0;
    this._elevCurrentY = 0;
    this._elevRiding = false;

    this.root = new THREE.Group();
    scene.add(this.root);

    this._buildAntiGravCore();
    this._buildGlassElevator();
    this._buildPolaroidWall();
    this._buildFireAlarms();
    this._buildLockers();
  }

  _buildAntiGravCore() {
    const fs = CAMPUS_ROOMS.find((r) => r.labType === 'futureskill' || /future skill/i.test(r.name));
    if (!fs) return;
    const b = fs.bounds;
    const cx = (b.x1 + b.x2) * 0.5 + 1.8;
    const cy = fs.floor * FLOOR_HEIGHT;
    const cz = (b.z1 + b.z2) * 0.5 - 1.4;

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 })
    );
    ped.position.set(cx, cy + 0.45, cz);
    this._agCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.9,
        metalness: 0.4,
        roughness: 0.15
      })
    );
    this._agCore.position.set(cx, cy + 1.35, cz);
    this.root.add(ped, this._agCore);

    this.physics.addInteractable({
      id: 'ANTIGRAV-CORE',
      x: cx, y: cy, z: cz,
      radius: 2.8,
      label: 'Activate Anti-Gravity Core (30s Moon Physics!)',
      onInteract: () => {
        this.mpClient?.sendAntiGrav(true);
        this.setAntiGrav(Date.now() + 30000);
        this.particlePool?.burstAntiGrav(this._agCore.position);
      }
    });
  }

  setAntiGrav(endsAt) {
    this.antiGravEndsAt = Number(endsAt) || 0;
  }

  isAntiGravActive() {
    return Date.now() < this.antiGravEndsAt;
  }

  getGravityScale() {
    return this.isAntiGravActive() ? 0.34 : 1.0;
  }

  _buildGlassElevator() {
    const ex = this._elevPos.x;
    const ez = this._elevPos.z;
    const shaftH = 17.8;

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.2,
      side: THREE.DoubleSide
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 });

    // Corner guide rails
    for (const [ox, oz] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, shaftH, 0.1), steelMat);
      post.position.set(ex + ox, shaftH * 0.5, ez + oz);
      this.root.add(post);
    }

    // Back & side glass panels
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.1, shaftH), glassMat);
    backGlass.position.set(ex, shaftH * 0.5, ez - 1.05);
    this.root.add(backGlass);

    // Moving cabin floor + trim
    this._elevCabin = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 2.0), steelMat);
    floor.position.y = 0.08;
    const glowTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.04, 0.06, 2.04),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    glowTrim.position.y = 0.16;
    this._elevCabin.add(floor, glowTrim);
    this._elevCabin.position.set(ex, 0, ez);
    this.root.add(this._elevCabin);

    // Call/Ride interactable on each floor
    for (const fl of ELEVATOR_FLOORS) {
      this.physics.addInteractable({
        id: `GLASS-LIFT-${fl.y}`,
        x: ex, y: fl.y, z: ez + 1.35,
        radius: 2.8,
        label: 'Use Glass Elevator (Select Floor)',
        onInteract: () => this._openElevatorModal()
      });
    }
  }

  _openElevatorModal() {
    const btns = ELEVATOR_FLOORS.map(
      (fl, i) => `<button type="button" class="elev-floor-btn" data-idx="${i}" style="display:block;width:100%;padding:10px;margin:6px 0;border-radius:10px;border:1px solid #38bdf8;background:#1e293b;color:#f8fafc;font-weight:700;cursor:pointer;">🛗 ${fl.label}</button>`
    ).join('');
    this.onOpenModal({
      tag: 'SHIV VANI GLASS LIFT',
      title: 'Select Destination Floor',
      body: `<div>${btns}</div>`
    });
    setTimeout(() => {
      document.querySelectorAll('.elev-floor-btn').forEach((b) => {
        b.addEventListener('click', () => {
          const fl = ELEVATOR_FLOORS[Number(b.dataset.idx)];
          if (fl) {
            this._elevTargetY = fl.y;
            this._elevRiding = true;
            this.audio?.playSwitchClick();
            this.onCloseModal?.();
          }
        });
      });
    }, 30);
  }

  _buildPolaroidWall() {
    this._polCanvas = document.createElement('canvas');
    this._polCanvas.width = 512;
    this._polCanvas.height = 320;
    this._polCtx = this._polCanvas.getContext('2d');
    this._polTex = new THREE.CanvasTexture(this._polCanvas);
    this._polTex.colorSpace = THREE.SRGBColorSpace;

    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), standMat);
    post.position.set(-2.6, 1.7, 14.35);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 0.1), standMat);
    frame.position.set(-2.6, 2.3, 14.35);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.42),
      new THREE.MeshBasicMaterial({ map: this._polTex })
    );
    screen.position.set(-2.6, 2.3, 14.29);
    screen.rotation.y = Math.PI;
    this.root.add(post, frame, screen);

    this.updatePolaroids([]);
  }

  updatePolaroids(list) {
    const ctx = this._polCtx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('📸 SCHOOL MEMORIES — POLAROID WALL', 256, 27);

    const items = Array.isArray(list) ? list.slice(0, 6) : [];
    if (!items.length) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px Arial';
      ctx.fillText('Take a photo on iPhone 18 Pro Max & Pin it here!', 256, 175);
      this._polTex.needsUpdate = true;
      return;
    }

    items.forEach((p, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const px = 22 + col * 162;
      const py = 54 + row * 128;

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px, py, 144, 118);
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 11px Arial';
      ctx.fillText(String(p.author || 'Student').slice(0, 16), px + 72, py + 109);

      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, px + 6, py + 6, 132, 90);
        this._polTex.needsUpdate = true;
      };
      img.src = p.dataUrl;
    });
    this._polTex.needsUpdate = true;
  }

  _buildFireAlarms() {
    this._alarmLights = [];
    this._alarmInteractables = [];
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.3 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // Mount flush on the solid West corridor pillar at X = -14.1, Z = 4.0 (all 4 floors)
    for (let f = 0; f < 4; f++) {
      const fy = f * FLOOR_HEIGHT;
      const ax = -14.34;
      const az = 4.0;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.24), boxMat);
      box.position.set(ax, fy + 1.45, az);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), glassMat);
      bulb.position.set(ax - 0.04, fy + 1.7, az);
      this.root.add(box, bulb);
      this._alarmLights.push(bulb);

      const item = {
        id: `FIRE-ALARM-F${f}`,
        x: ax - 0.55, y: fy, z: az,
        radius: 2.3,
        label: 'Break Glass & Pull Fire Alarm!',
        onInteract: () => {
          const next = !this.fireAlarm;
          this.mpClient?.sendAlarm(next);
          this.setFireAlarm(next);
          if (next) this.onAlarmTriggered?.();
        }
      };
      this._alarmInteractables.push(item);
      this.physics.addInteractable(item);
    }

    // Reset Alarm button at Reception
    this.physics.addInteractable({
      id: 'FIRE-ALARM-RESET',
      x: -4.8, y: 0, z: 17.5,
      radius: 2.5,
      label: 'Reset School Fire Alarm (Reception)',
      onInteract: () => {
        if (this.fireAlarm) {
          this.mpClient?.sendAlarm(false);
          this.setFireAlarm(false);
        }
      }
    });
  }

  setFireAlarm(active) {
    this.fireAlarm = Boolean(active);
    this._alarmAutoStop = this.fireAlarm ? 25.0 : 0;
    if (this._alarmInteractables) {
      for (const it of this._alarmInteractables) {
        it.label = this.fireAlarm ? 'Silence / Reset Fire Alarm' : 'Break Glass & Pull Fire Alarm!';
      }
    }
  }

  _buildLockers() {
    const lockerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.35 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    const spots = [
      { x: -15.5, y: 0, z: -13.2 },
      { x: 15.5, y: 0, z: -13.2 },
      { x: -15.5, y: 4.2, z: -13.2 },
      { x: 15.5, y: 4.2, z: -13.2 },
      { x: -15.5, y: 8.4, z: 13.2 },
      { x: 15.5, y: 8.4, z: -13.2 },
      { x: -15.5, y: 12.6, z: -13.2 },
      { x: 15.5, y: 12.6, z: -13.2 }
    ];

    spots.forEach((sp, i) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.95, 0.65), lockerMat);
      body.position.y = 0.975;
      const slits = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.04), trimMat);
      slits.position.set(0, 1.55, 0.33);
      grp.add(body, slits);
      grp.position.set(sp.x, sp.y, sp.z);
      this.root.add(grp);

      this.physics.addInteractable({
        id: `LOCKER-${i}`,
        x: sp.x, y: sp.y, z: sp.z + 0.7,
        radius: 2.2,
        label: 'Hide Inside Classroom Locker',
        onInteract: () => {
          this.inLocker = this.inLocker ? null : sp;
          this.audio?.playDoorSound(false);
        }
      });
    });
  }

  tick(dt, timeSec, controller, playerChar) {
    // 1. Anti-Gravity Core animation & hum
    if (this._agCore) {
      this._agCore.rotation.y = timeSec * (this.isAntiGravActive() ? 4.5 : 1.2);
      this._agCore.position.y = Math.floor(this._agCore.position.y / FLOOR_HEIGHT) * FLOOR_HEIGHT + 1.35 + Math.sin(timeSec * 2.5) * 0.1;
    }
    this.audio?.updateAntiGravHum(this.isAntiGravActive(), dt);

    // 2. Glass Elevator smooth ride
    if (Math.abs(this._elevCurrentY - this._elevTargetY) > 0.03) {
      const dir = Math.sign(this._elevTargetY - this._elevCurrentY);
      this._elevCurrentY += dir * Math.min(Math.abs(this._elevTargetY - this._elevCurrentY), 6.2 * dt);
      this._elevCabin.position.y = this._elevCurrentY;
      if (this._elevRiding && controller) {
        controller.position.set(this._elevPos.x, this._elevCurrentY + 0.16, this._elevPos.z);
        controller.velocityY = 0;
        controller.grounded = true;
      }
    } else if (this._elevRiding) {
      this._elevRiding = false;
      if (controller) {
        controller.position.set(this._elevPos.x, this._elevTargetY + 0.05, this._elevPos.z + 1.6);
      }
    }

    // 3. Fire Alarm strobe, siren & 25s auto-reset
    if (this.fireAlarm) {
      this._alarmAutoStop -= dt;
      if (this._alarmAutoStop <= 0) {
        this.mpClient?.sendAlarm(false);
        this.setFireAlarm(false);
      } else {
        const flash = Math.sin(timeSec * 14) > 0;
        for (const b of this._alarmLights) {
          b.material.color.setHex(flash ? 0xff0000 : 0x450a0a);
        }
      }
    } else {
      for (const b of this._alarmLights) b.material.color.setHex(0xfef08a);
    }
    this.audio?.updateFireAlarm(this.fireAlarm, dt);

    // 4. Locker hiding lock
    if (this.inLocker && controller) {
      controller.position.set(this.inLocker.x, this.inLocker.y, this.inLocker.z);
      controller.velocityY = 0;
      if (playerChar) playerChar.mesh.visible = false;
    }
  }
}
