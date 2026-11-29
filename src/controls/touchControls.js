export class TouchControls {
  constructor(container, isMobile) {
    this.enabled = isMobile;
    this.joystick = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 };
    this.look = { active: false, id: null, lastX: 0, lastY: 0, dYaw: 0, dPitch: 0 };
    this.buttons = { jump: false, interact: false, cam: false, chat: false, stand: false };
    this._lookEl = null;
    this._joyEl = null;
    this._knobEl = null;
    this._container = container;

    if (this.enabled) this._build(container);
  }

  _build(container) {
    // prevent browser zoom / bounce
    document.body.style.touchAction = 'none';

    const root = document.createElement('div');
    root.id = 'touch-ui';
    root.style.cssText = `
      position:fixed;inset:0;pointer-events:none;z-index:20;
      touch-action:none;user-select:none;
    `;

    // ---- Left Joystick Zone ----
    const joyZone = document.createElement('div');
    joyZone.style.cssText = `
      position:absolute;left:0;bottom:0;width:48%;height:60%;
      pointer-events:all;touch-action:none;
    `;
    const joyPad = document.createElement('div');
    joyPad.style.cssText = `
      position:absolute;left:28px;bottom:38px;
      width:120px;height:120px;border-radius:50%;
      background:rgba(255,255,255,0.1);border:2px solid rgba(255,255,255,0.28);
      display:flex;align-items:center;justify-content:center;
    `;
    const knob = document.createElement('div');
    knob.style.cssText = `
      width:52px;height:52px;border-radius:50%;
      background:rgba(255,255,255,0.45);border:2px solid rgba(255,255,255,0.7);
    `;
    joyPad.appendChild(knob);
    joyZone.appendChild(joyPad);
    this._joyEl = joyPad;
    this._knobEl = knob;

    joyZone.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; this.joystick.active = true; this.joystick.id = t.identifier; const r = joyPad.getBoundingClientRect(); this.joystick.startX = r.left + r.width / 2; this.joystick.startY = r.top + r.height / 2; }, { passive: false });
    joyZone.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === this.joystick.id) { const dx = t.clientX - this.joystick.startX; const dy = t.clientY - this.joystick.startY; const len = Math.hypot(dx, dy); const max = 48; this.joystick.dx = dx / Math.max(len, max); this.joystick.dy = dy / Math.max(len, max); const cx = Math.min(len, max) * this.joystick.dx; const cy = Math.min(len, max) * this.joystick.dy; knob.style.transform = `translate(${cx}px,${cy}px)`; } } }, { passive: false });
    const joyEnd = (e) => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === this.joystick.id) { this.joystick.active = false; this.joystick.dx = 0; this.joystick.dy = 0; knob.style.transform = ''; } } };
    joyZone.addEventListener('touchend', joyEnd, { passive: false });
    joyZone.addEventListener('touchcancel', joyEnd, { passive: false });

    // ---- Right Look Zone ----
    const lookZone = document.createElement('div');
    lookZone.style.cssText = `
      position:absolute;right:0;top:0;width:52%;height:70%;
      pointer-events:all;touch-action:none;
    `;
    lookZone.addEventListener('touchstart', (e) => { e.preventDefault(); if (!this.look.active) { const t = e.changedTouches[0]; this.look.active = true; this.look.id = t.identifier; this.look.lastX = t.clientX; this.look.lastY = t.clientY; } }, { passive: false });
    lookZone.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === this.look.id) { this.look.dYaw += (t.clientX - this.look.lastX) * -0.004; this.look.dPitch += (t.clientY - this.look.lastY) * -0.003; this.look.lastX = t.clientX; this.look.lastY = t.clientY; } } }, { passive: false });
    const lookEnd = (e) => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === this.look.id) { this.look.active = false; } } };
    lookZone.addEventListener('touchend', lookEnd, { passive: false });
    lookZone.addEventListener('touchcancel', lookEnd, { passive: false });

    // ---- Action Buttons (right side) ----
    const btnPanel = document.createElement('div');
    btnPanel.style.cssText = `
      position:absolute;right:16px;bottom:38px;
      display:flex;flex-direction:column;gap:10px;
      pointer-events:all;
    `;
    const mkBtn = (label, color, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `
        width:60px;height:60px;border-radius:50%;border:2px solid rgba(255,255,255,0.4);
        background:${color};color:#fff;font-size:11px;font-weight:700;
        pointer-events:all;touch-action:manipulation;cursor:pointer;
      `;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); onClick(); }, { passive: false });
      return b;
    };
    this._interactBtn = mkBtn('E\nSit', 'rgba(37,99,235,0.85)', () => { this.buttons.interact = true; });
    this._jumpBtn = mkBtn('Jump', 'rgba(5,150,105,0.85)', () => { this.buttons.jump = true; });
    this._camBtn = mkBtn('Cam\nV', 'rgba(109,40,217,0.85)', () => { this.buttons.cam = true; });
    this._chatBtn = mkBtn('Chat\nT', 'rgba(180,83,9,0.85)', () => { this.buttons.chat = true; });

    btnPanel.append(this._interactBtn, this._jumpBtn, this._camBtn, this._chatBtn);

    root.append(joyZone, lookZone, btnPanel);
    container.appendChild(root);
    this._interactBtn._el = this._interactBtn;
  }

  highlightInteract(near) {
    if (!this._interactBtn) return;
    this._interactBtn.style.background = near
      ? 'rgba(234,179,8,0.95)'
      : 'rgba(37,99,235,0.85)';
    this._interactBtn.textContent = near ? '⚡ E' : 'E\nSit';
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
