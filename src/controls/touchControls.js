export class TouchControls {
  constructor(container, isMobile) {
    this.enabled = isMobile;
    this.joystick = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 };
    this.look = { active: false, id: null, lastX: 0, lastY: 0, dYaw: 0, dPitch: 0 };
    this.buttons = { jump: false, interact: false, cam: false, useItem: false };
    this.sensitivity = Number(localStorage.getItem('sv_cam_sens') || 1.0);
    this.sprintLocked = false;
    this._root = null;
    this._interactBtn = null;
    this._sprintBtn = null;
    this._container = container;

    if (this.enabled) this._build(container);
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (flag && !this._root) {
      this._build(this._container);
    } else if (this._root) {
      this._root.style.display = flag ? 'block' : 'none';
    }
  }

  _build(container) {
    document.body.style.touchAction = 'none';

    const root = document.createElement('div');
    root.id = 'touch-ui';
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:20;touch-action:none;user-select:none;';
    this._root = root;

    // Left Floating Thumbstick Zone
    const joyZone = document.createElement('div');
    joyZone.style.cssText = 'position:absolute;left:0;bottom:0;width:45%;height:58%;pointer-events:all;touch-action:none;';
    const joyPad = document.createElement('div');
    joyPad.style.cssText = 'position:absolute;left:24px;bottom:34px;width:116px;height:116px;border-radius:50%;background:rgba(15,23,42,0.45);backdrop-filter:blur(8px);border:2px solid rgba(255,255,255,0.28);display:flex;align-items:center;justify-content:center;';
    const knob = document.createElement('div');
    knob.style.cssText = 'width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,0.6);border:2px solid rgba(255,255,255,0.85);box-shadow:0 4px 12px rgba(0,0,0,0.3);';
    joyPad.appendChild(knob);
    joyZone.appendChild(joyPad);

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.joystick.active = true;
      this.joystick.id = t.identifier;
      const r = joyPad.getBoundingClientRect();
      this.joystick.startX = r.left + r.width / 2;
      this.joystick.startY = r.top + r.height / 2;
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joystick.id) {
          const dx = t.clientX - this.joystick.startX;
          const dy = t.clientY - this.joystick.startY;
          const len = Math.hypot(dx, dy);
          const max = 46;
          this.joystick.dx = dx / Math.max(len, max);
          this.joystick.dy = dy / Math.max(len, max);
          knob.style.transform = `translate(${Math.min(len, max) * this.joystick.dx}px,${Math.min(len, max) * this.joystick.dy}px)`;
        }
      }
    }, { passive: false });

    const joyEnd = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joystick.id) {
          this.joystick.active = false;
          this.joystick.dx = 0;
          this.joystick.dy = 0;
          knob.style.transform = '';
        }
      }
    };
    joyZone.addEventListener('touchend', joyEnd, { passive: false });
    joyZone.addEventListener('touchcancel', joyEnd, { passive: false });

    // Right Touch-Drag Camera Look Zone
    const lookZone = document.createElement('div');
    lookZone.style.cssText = 'position:absolute;right:0;top:12%;width:55%;height:56%;pointer-events:all;touch-action:none;';
    lookZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (!this.look.active) {
        const t = e.changedTouches[0];
        this.look.active = true;
        this.look.id = t.identifier;
        this.look.lastX = t.clientX;
        this.look.lastY = t.clientY;
      }
    }, { passive: false });
    lookZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.look.id) {
          this.look.dYaw += (t.clientX - this.look.lastX) * -0.0042 * this.sensitivity;
          this.look.dPitch += (t.clientY - this.look.lastY) * -0.0032 * this.sensitivity;
          this.look.lastX = t.clientX;
          this.look.lastY = t.clientY;
        }
      }
    }, { passive: false });
    const lookEnd = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.look.id) this.look.active = false;
      }
    };
    lookZone.addEventListener('touchend', lookEnd, { passive: false });
    lookZone.addEventListener('touchcancel', lookEnd, { passive: false });

    // Glassmorphic Action Buttons Cluster (Bottom-Right, above hotbar)
    const btnCluster = document.createElement('div');
    btnCluster.style.cssText = 'position:absolute;right:14px;bottom:68px;display:grid;grid-template-columns:repeat(2,58px);gap:8px;pointer-events:all;';

    const mkGlassBtn = (svg, subText, onTap) => {
      const b = document.createElement('button');
      b.innerHTML = `${svg}<span style="font-size:9px;font-weight:700;margin-top:2px;">${subText}</span>`;
      b.style.cssText = 'width:62px;height:62px;border-radius:50%;border:1.5px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.58);backdrop-filter:blur(10px);color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:all;touch-action:manipulation;box-shadow:0 6px 18px rgba(0,0,0,0.35);transition:transform 0.1s,background 0.15s;';
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        b.style.transform = 'scale(0.92)';
        onTap(b);
      }, { passive: false });
      b.addEventListener('touchend', () => { b.style.transform = 'scale(1)'; }, { passive: false });
      return b;
    };

    const jumpSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    const actSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>';
    const sprintSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
    const camSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';

    this._sprintBtn = mkGlassBtn(sprintSvg, 'Sprint', (b) => {
      this.sprintLocked = !this.sprintLocked;
      b.style.background = this.sprintLocked ? 'rgba(234,179,8,0.85)' : 'rgba(15,23,42,0.58)';
    });
    this._interactBtn = mkGlassBtn(actSvg, 'Act (E)', () => { this.buttons.interact = true; });
    const useSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
    const useBtn = mkGlassBtn(useSvg, 'Use Item', () => { this.buttons.useItem = true; });
    const camBtn = mkGlassBtn(camSvg, 'Cam', () => { this.buttons.cam = true; });
    const jumpBtn = mkGlassBtn(jumpSvg, 'Jump', () => { this.buttons.jump = true; });

    btnCluster.append(this._sprintBtn, useBtn, this._interactBtn, jumpBtn, camBtn);
    root.append(joyZone, lookZone, btnCluster);
    container.appendChild(root);
  }

  highlightInteract(near) {
    if (!this._interactBtn) return;
    this._interactBtn.style.background = near ? 'rgba(37,99,235,0.88)' : 'rgba(15,23,42,0.58)';
    this._interactBtn.style.borderColor = near ? '#38bdf8' : 'rgba(255,255,255,0.35)';
  }

  consumeButton(name) {
    const val = this.buttons[name];
    this.buttons[name] = false;
    return val;
  }

  flushLook() {
    const dy = this.look.dYaw;
    const dp = this.look.dPitch;
    this.look.dYaw = 0;
    this.look.dPitch = 0;
    return { dYaw: dy, dPitch: dp };
  }
}
