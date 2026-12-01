// Web Audio synthesis for Music Centre instruments
export class AudioManager {
  constructor() {
    this._ctx = null;
  }

  _getCtx() {
    if (!this._ctx) {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume();
    }
    return this._ctx;
  }

  _beep(freq, type = 'sine', duration = 0.3, gain = 0.35, decay = 0.25) {
    try {
      const ctx = this._getCtx();
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      vol.gain.setValueAtTime(gain, ctx.currentTime);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + decay);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }

  playGuitar(noteIdx = 0) {
    const freqs = [82.4, 110, 146.8, 196, 246.9, 329.6];
    this._beep(freqs[noteIdx % freqs.length], 'sawtooth', 0.6, 0.3, 0.55);
  }

  playTabla() {
    this._beep(80, 'sine', 0.18, 0.5, 0.15);
    setTimeout(() => this._beep(120, 'sine', 0.1, 0.3, 0.09), 80);
  }

  playKeyboard(noteIdx = 0) {
    const freqs = [261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3];
    this._beep(freqs[noteIdx % freqs.length], 'triangle', 0.45, 0.35, 0.4);
  }

  playDrums() {
    this._beep(60, 'sine', 0.15, 0.6, 0.12);
    this._beep(3000, 'square', 0.08, 0.2, 0.06);
  }

  playBrass() {
    this._beep(233.1, 'square', 0.5, 0.25, 0.45);
  }

  playClickSound() {
    this._beep(1200, 'square', 0.04, 0.12, 0.03);
  }

  playBubble() {
    try {
      const ctx = this._getCtx();
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.12);
      vol.gain.setValueAtTime(0.25, ctx.currentTime);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.14);
    } catch {}
  }

  playHoopScore() {
    const ctx = this._getCtx();
    for (const [f, t] of [[523, 0], [659, 0.1], [784, 0.2]]) {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.frequency.value = f;
      osc.type = 'triangle';
      vol.gain.setValueAtTime(0.3, ctx.currentTime + t);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.35);
    }
  }

  playSchoolBell() {
    try {
      const ctx = this._getCtx();
      for (let i = 0; i < 4; i++) {
        const t = ctx.currentTime + i * 0.18;
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.connect(vol);
        vol.connect(ctx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1180, t);
        vol.gain.setValueAtTime(0.32, t);
        vol.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.start(t);
        osc.stop(t + 0.3);
      }
    } catch {}
  }
}
