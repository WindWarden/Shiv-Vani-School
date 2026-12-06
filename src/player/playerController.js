import * as THREE from 'three';

export class PlayerController {
  constructor(camera, domElement, physics, character, onToggleMinimap, onToggleDirectory, onInteract) {
    this.camera = camera;
    this.domElement = domElement;
    this.physics = physics;
    this.character = character;
    this.onToggleMinimap = onToggleMinimap;
    this.onToggleDirectory = onToggleDirectory;
    this.onInteract = onInteract;

    this.position = new THREE.Vector3(-7.5, 0, 34.5);
    this.velocityY = 0;
    this.grounded = true;
    this.yaw = 0;
    this.pitch = -0.1;
    this.firstPerson = false;

    this.keys = {};
    this.pointerLocked = false;
    this.dragging = false;
    this.paused = false;
    this.isMoving = false;
    this.sprinting = false;
    this.requestJump = false;
    this.touchMove = null; // { x, y } from joystick
    this.speedMultiplier = 1.0;
    this.jumpMultiplier = 1.0;
    this.gravityScale = 1.0;
    this.emoteOverride = null;
    this.skipMove = false;

    // Pre-allocated scratch vectors (zero-GC render loop)
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._move = new THREE.Vector3();
    this._eyePos = new THREE.Vector3();
    this._lookDir = new THREE.Vector3();
    this._camOffset = new THREE.Vector3();
    this._camDesired = new THREE.Vector3();

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['KeyM', 'KeyL', 'KeyV', 'KeyE', 'KeyT'].includes(e.code)) {
        if (e.code === 'KeyM' && !this.paused) { this.onToggleMinimap(); return; }
        if (e.code === 'KeyL') { this.onToggleDirectory(); return; }
        if (e.code === 'KeyV' && !this.paused) {
          this.firstPerson = !this.firstPerson;
          this.character.mesh.visible = !this.firstPerson;
          return;
        }
        if (e.code === 'KeyE' && !this.paused) { this.onInteract(); return; }
        if (e.code === 'KeyT') return; // handled by main.js
      }
      if (e.code === 'Space' && !this.paused) { this.requestJump = true; }
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
    });

    this.domElement.addEventListener('mousedown', () => { this.dragging = true; });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (this.paused) return;
      if (!this.pointerLocked && !this.dragging) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch -= e.movementY * 0.0018;
      this.pitch = Math.max(-1.1, Math.min(0.85, this.pitch));
    });
  }

  lockPointer() {
    try {
      const res = this.domElement.requestPointerLock?.();
      if (res?.catch) res.catch(() => {});
    } catch {}
  }

  teleport(x, y, z, yaw = 0) {
    this.position.set(x, y, z);
    this.velocityY = 0;
    this.grounded = true;
    this.yaw = yaw;
  }

  update(dt) {
    if (this.paused) return;
    const clampedDt = Math.min(dt, 0.05);

    const forward = this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = this._move.set(0, 0, 0);

    // Keyboard movement
    if (this.keys['KeyW'] || this.keys['ArrowUp']) move.add(forward);
    if (this.keys['KeyS'] || this.keys['ArrowDown']) move.sub(forward);
    if (this.keys['KeyD'] || this.keys['ArrowRight']) move.add(right);
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) move.sub(right);

    // Touch joystick override
    if (this.touchMove) {
      move.addScaledVector(forward, -this.touchMove.y);
      move.addScaledVector(right, this.touchMove.x);
    }

    this.sprinting = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) ||
      this.touchSprintLocked ||
      (this.touchMove && Math.hypot(this.touchMove.x, this.touchMove.y) > 0.75);

    const moveSpeed = (this.sprinting ? 8.2 : 4.8) * (this.speedMultiplier || 1.0);
    this.isMoving = !this.skipMove && move.lengthSq() > 0;
    let horizSpeed = 0;

    if (!this.skipMove) {
      // Sub-step horizontal movement + collision so sprinting or frame drops never tunnel through walls
      const steps = (clampedDt > 0.022 || this.sprinting) ? 2 : 1;
      const subDt = clampedDt / steps;
      if (this.isMoving) {
        move.normalize();
        horizSpeed = moveSpeed / 4.8;
        if (!this.firstPerson) {
          const targetRot = Math.atan2(-move.x, -move.z);
          let diff = targetRot - this.character.mesh.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.character.mesh.rotation.y += diff * Math.min(1, clampedDt * 12);
        }
      }

      // Strict Grounded Jump (no mid-air double jump / flying)
      if ((this.requestJump || this.keys['Space']) && this.grounded) {
        this.velocityY = 7.4 * (this.jumpMultiplier || 1.0);
        this.grounded = false;
      }
      this.requestJump = false;

      for (let s = 0; s < steps; s++) {
        if (this.isMoving) {
          this.position.x += move.x * moveSpeed * subDt;
          this.position.z += move.z * moveSpeed * subDt;
        }
        this.velocityY -= 24.0 * (this.gravityScale || 1.0) * subDt;
        this.position.y += this.velocityY * subDt;

        this.physics.resolveHorizontal(this.position, 0.34, 1.65);
        if (this.position.y > -5) {
          this.position.x = Math.max(-44, Math.min(44, this.position.x));
          this.position.z = Math.max(-37, Math.min(43, this.position.z));
        }

        const groundY = this.physics.getGroundHeight(this.position.x, this.position.z, this.position.y, 0.72);
        if (this.position.y <= groundY + 0.02 && this.velocityY <= 0) {
          this.position.y = groundY; this.velocityY = 0; this.grounded = true;
        } else if (this.grounded && this.position.y > groundY && this.position.y - groundY < 0.45) {
          this.position.y = groundY;
        } else if (this.position.y > groundY + 0.05) {
          this.grounded = false;
        }
      }
    } else {
      this.requestJump = false;
    }

    this.character.mesh.position.copy(this.position);
    const animState = this.skipMove ? 'sit' : (!this.grounded ? 'jump' : (this.isMoving ? (this.sprinting ? 'sprint' : 'walk') : (this.emoteOverride || 'idle')));
    this.character.animate(clampedDt, horizSpeed, animState);

    // Camera (zero-GC + 3rd-person wall clip push)
    const eyePos = this._eyePos.set(this.position.x, this.position.y + 1.52, this.position.z);
    if (this.firstPerson) {
      this.camera.position.copy(eyePos);
      this._lookDir.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
      this._camDesired.copy(eyePos).add(this._lookDir);
      this.camera.lookAt(this._camDesired);
    } else {
      const camDist = 3.2;
      this._camOffset.set(
        Math.sin(this.yaw) * Math.cos(this.pitch) * camDist,
        Math.max(-0.3, -Math.sin(this.pitch) * camDist) + 0.55,
        Math.cos(this.yaw) * Math.cos(this.pitch) * camDist
      );
      const desired = this._camDesired.copy(eyePos).add(this._camOffset);
      desired.y = Math.max(this.position.y + 0.45, desired.y);
      const clipT = this.physics.clipCameraSegment(eyePos.x, eyePos.y, eyePos.z, desired.x, desired.y, desired.z);
      if (clipT < 0.99) {
        desired.lerpVectors(eyePos, desired, clipT);
      }
      this.camera.position.lerp(desired, Math.min(1, clampedDt * 18));
      this.camera.lookAt(eyePos.x, eyePos.y + 0.1, eyePos.z);
    }
  }
}
