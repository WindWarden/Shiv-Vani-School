import * as THREE from 'three';

const ROOF_Y = 16.8;
const TELESCOPE_POS = new THREE.Vector3(-8.5, ROOF_Y, 12.6);
const ZIP_START = new THREE.Vector3(0, ROOF_Y + 1.15, -11.4);
const ZIP_END = new THREE.Vector3(0, 1.3, 10.6);

export class RooftopSystem {
  constructor(scene, camera, audio) {
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.telescopeActive = false;
    this.ziplineProgress = -1; // -1 = idle, 0..1 = riding
    this.root = new THREE.Group();
    this._buildProps();
    scene.add(this.root);
  }

  _buildProps() {
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.2 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });
    const solarMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.15, metalness: 0.55 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });

    // Overhead Sintex Water Tanks
    for (const [tx, tz] of [[-23, -6], [-23, 6], [23, -6]]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 2.2), steelMat);
      stand.position.set(tx, ROOF_Y + 0.4, tz);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.9, 14), tankMat);
      tank.position.set(tx, ROOF_Y + 1.75, tz);
      tank.castShadow = true;
      this.root.add(stand, tank);
    }

    // Solar Panel Array on North Rooftop
    for (let i = -2; i <= 2; i++) {
      const sx = i * 4.2;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.9, 0.15), steelMat);
      frame.position.set(sx, ROOF_Y + 0.45, -21);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.8), solarMat);
      panel.position.set(sx, ROOF_Y + 1.0, -21);
      panel.rotation.x = 0.35;
      panel.castShadow = true;
      this.root.add(frame, panel);
    }

    // Astronomical Telescope on South-West Rooftop
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.35, 1.15, 6), steelMat);
    tripod.position.set(TELESCOPE_POS.x, ROOF_Y + 0.58, TELESCOPE_POS.z);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.1, 12), brassMat);
    tube.position.set(TELESCOPE_POS.x, ROOF_Y + 1.28, TELESCOPE_POS.z);
    tube.rotation.x = -0.35;
    this.root.add(tripod, tube);

    // Courtyard Zipline Posts & Cable
    const topPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 10), steelMat);
    topPost.position.set(ZIP_START.x, ROOF_Y + 1.1, ZIP_START.z);
    const botPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.5, 10), steelMat);
    botPost.position.set(ZIP_END.x, 1.25, ZIP_END.z);
    this.root.add(topPost, botPost);

    const cableGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(ZIP_START.x, ROOF_Y + 2.05, ZIP_START.z),
      new THREE.Vector3(ZIP_END.x, 2.35, ZIP_END.z)
    ]);
    const cable = new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0xe2e8f0 }));
    this.root.add(cable);

    this._trolley = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.28), brassMat);
    this._trolley.position.set(ZIP_START.x, ROOF_Y + 2.0, ZIP_START.z);
    this.root.add(this._trolley);
  }

  getInteractPrompt(playerPos) {
    if (this.ziplineProgress >= 0) return null;
    if (this.telescopeActive) {
      return { type: 'telescope_exit', label: 'Exit Telescope View' };
    }
    if (playerPos.y > ROOF_Y - 0.8) {
      if (playerPos.distanceTo(TELESCOPE_POS) < 2.8) {
        return { type: 'telescope', label: 'Look Through Telescope' };
      }
      if (Math.hypot(playerPos.x - ZIP_START.x, playerPos.z - ZIP_START.z) < 2.8) {
        return { type: 'zipline', label: 'Ride Zipline to Courtyard' };
      }
    }
    return null;
  }

  toggleTelescope(active) {
    this.telescopeActive = active ?? !this.telescopeActive;
    this.audio?.playSwitchClick();
  }

  startZipline() {
    this.ziplineProgress = 0;
    this.audio?.playWhistle();
  }

  tick(dt, controller) {
    const targetFov = this.telescopeActive ? 22 : 68;
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }

    if (this.ziplineProgress >= 0 && controller) {
      this.ziplineProgress += dt * 0.42;
      const t = Math.min(1, this.ziplineProgress);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const px = THREE.MathUtils.lerp(ZIP_START.x, ZIP_END.x, ease);
      const py = THREE.MathUtils.lerp(ROOF_Y + 0.35, 0.3, ease);
      const pz = THREE.MathUtils.lerp(ZIP_START.z, ZIP_END.z, ease);
      controller.position.set(px, py, pz);
      controller.velocityY = 0;
      controller.grounded = false;
      this._trolley.position.set(px, py + 1.65, pz);

      if (t >= 1) {
        this.ziplineProgress = -1;
        controller.position.set(ZIP_END.x, 0.05, ZIP_END.z + 1.2);
        controller.grounded = true;
        this._trolley.position.set(ZIP_START.x, ROOF_Y + 2.0, ZIP_START.z);
      }
    }
  }
}
