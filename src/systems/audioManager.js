// Procedural Web Audio Sound Engine with Corridor Reverb & Night Horror Ambiance
export class AudioManager {
  constructor() {
    this._ctx = null;
    this._master = null;
    this._dry = null;
    this._wet = null;
    this._convolver = null;
    this._muted = false;
    this._indoors = false;
    this._droneGain = null;
    this._droneStarted = false;
    this._chimeTimer = 10;

    const unlock = () => {
      this._getCtx();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  _getCtx() {
    if (!this._ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this._ctx = new AC();
      this._master = this._ctx.createGain();
      this._master.gain.value = this._muted ? 0 : 0.8;
      this._master.connect(this._ctx.destination);

      this._dry = this._ctx.createGain();
      this._dry.gain.value = 0.85;
      this._dry.connect(this._master);

      // Lightweight procedural 1.0s Corridor / Hall Reverb Impulse
      this._convolver = this._ctx.createConvolver();
      const sr = this._ctx.sampleRate;
      const len = Math.floor(sr * 1.0);
      const ir = this._ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
        }
      }
      this._convolver.buffer = ir;
      this._wet = this._ctx.createGain();
      this._wet.gain.value = 0.04;
      this._convolver.connect(this._wet);
      this._wet.connect(this._master);
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  toggleMute() {
    this._muted = !this._muted;
    if (this._master && this._ctx) {
      this._master.gain.setTargetAtTime(this._muted ? 0 : 0.8, this._ctx.currentTime, 0.03);
    }
    return this._muted;
  }

  setIndoors(indoors) {
    if (this._indoors === indoors) return;
    this._indoors = indoors;
    if (this._wet && this._ctx) {
      this._wet.gain.setTargetAtTime(indoors ? 0.4 : 0.04, this._ctx.currentTime, 0.08);
    }
  }

  _routeNode(node, useReverb = true) {
    node.connect(this._dry);
    if (useReverb && this._convolver) node.connect(this._convolver);
  }

  _beep(freq, type = 'sine', duration = 0.3, gain = 0.3, decay = 0.25, reverb = false) {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      this._routeNode(vol, reverb);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      vol.gain.setValueAtTime(gain, ctx.currentTime);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + decay);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }

  playFootstep(indoors, sprinting) {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * 0.065);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = indoors ? 'bandpass' : 'lowpass';
      filter.frequency.value = indoors ? 1350 : 380;
      filter.Q.value = indoors ? 1.8 : 1.0;

      const vol = ctx.createGain();
      vol.gain.value = (sprinting ? 0.22 : 0.14) * (indoors ? 1.15 : 0.9);

      src.connect(filter);
      filter.connect(vol);
      this._routeNode(vol, indoors);
      src.start();
    } catch {}
  }

  playLandThud(indoors) {
    this._beep(72, 'sine', 0.14, 0.26, 0.12, indoors);
  }

  playDoorSound(isGate = false) {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const t = ctx.currentTime;

      if (isGate) {
        // Heavy metallic sliding sound for Main Gate & Inner Steel Gate
        this._beep(130, 'sawtooth', 0.32, 0.16, 0.28, true);
        this._beep(260, 'triangle', 0.24, 0.1, 0.22, true);
        return;
      }

      // Realistic wooden door creak (filtered sawtooth pitch-sweep) + soft latch click
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const vol = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, t);
      osc.frequency.linearRampToValueAtTime(295, t + 0.14);
      osc.frequency.linearRampToValueAtTime(220, t + 0.34);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t);
      bp.Q.value = 5.5;

      vol.gain.setValueAtTime(0.01, t);
      vol.gain.linearRampToValueAtTime(0.18, t + 0.06);
      vol.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      osc.connect(bp);
      bp.connect(vol);
      this._routeNode(vol, true);
      osc.start(t);
      osc.stop(t + 0.38);

      // Soft latch click (short noise burst)
      const len = Math.floor(ctx.sampleRate * 0.04);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lVol = ctx.createGain();
      lVol.gain.value = 0.14;
      src.connect(lVol);
      this._routeNode(lVol, true);
      src.start(t + 0.3);
    } catch {}
  }

  playSwitchClick() {
    this._beep(1450, 'square', 0.035, 0.14, 0.03, false);
  }

  playCameraSnap() {
    this._beep(1800, 'triangle', 0.04, 0.16, 0.035, false);
    setTimeout(() => this._beep(900, 'square', 0.03, 0.1, 0.025, false), 45);
  }

  playChatDing() {
    this._beep(660, 'sine', 0.12, 0.1, 0.1, false);
  }

  playWhistle() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2650, ctx.currentTime);
      osc.frequency.setValueAtTime(2780, ctx.currentTime + 0.08);
      vol.gain.setValueAtTime(0.14, ctx.currentTime);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(vol);
      this._routeNode(vol, false);
      osc.start();
      osc.stop(ctx.currentTime + 0.32);
    } catch {}
  }

  playBallBounce() {
    this._beep(115, 'sine', 0.11, 0.2, 0.09, false);
  }

  playHeartbeat() {
    this._beep(58, 'sine', 0.12, 0.26, 0.1, false);
    setTimeout(() => this._beep(48, 'sine', 0.14, 0.2, 0.12, false), 150);
  }

  playJumpscare() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      // Sudden dissonant horror stinger + low boom
      for (const freq of [190, 203, 540, 810]) {
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.68, t + 0.55);
        vol.gain.setValueAtTime(0.24, t);
        vol.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        osc.connect(vol);
        this._routeNode(vol, true);
        osc.start(t);
        osc.stop(t + 0.62);
      }
      this._beep(52, 'sine', 0.45, 0.55, 0.4, false);
    } catch {}
  }

  playGuitar(noteIdx = 0) {
    const freqs = [82.4, 110, 146.8, 196, 246.9, 329.6];
    this._beep(freqs[noteIdx % freqs.length], 'sawtooth', 0.6, 0.28, 0.55, true);
  }

  playTabla() {
    this._beep(80, 'sine', 0.18, 0.45, 0.15, true);
    setTimeout(() => this._beep(120, 'sine', 0.1, 0.25, 0.09, true), 80);
  }

  playKeyboard(noteIdx = 0) {
    const freqs = [261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3];
    this._beep(freqs[noteIdx % freqs.length], 'triangle', 0.45, 0.32, 0.4, true);
  }

  playDrums() {
    this._beep(60, 'sine', 0.15, 0.5, 0.12, true);
    this._beep(3000, 'square', 0.08, 0.16, 0.06, true);
  }

  playBrass() {
    this._beep(233.1, 'square', 0.5, 0.22, 0.45, true);
  }

  playClickSound() {
    this.playSwitchClick();
  }

  playBubble() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      this._routeNode(vol, false);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.12);
      vol.gain.setValueAtTime(0.22, ctx.currentTime);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.14);
    } catch {}
  }

  playHoopScore() {
    const ctx = this._getCtx();
    if (!ctx) return;
    for (const [f, t] of [[523, 0], [659, 0.1], [784, 0.2]]) {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.connect(vol);
      this._routeNode(vol, false);
      osc.frequency.value = f;
      osc.type = 'triangle';
      vol.gain.setValueAtTime(0.25, ctx.currentTime + t);
      vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.35);
    }
  }

  playSchoolBell() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      for (let i = 0; i < 4; i++) {
        const t = ctx.currentTime + i * 0.18;
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.connect(vol);
        this._routeNode(vol, true);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1180, t);
        vol.gain.setValueAtTime(0.28, t);
        vol.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.start(t);
        osc.stop(t + 0.3);
      }
    } catch {}
  }

  updateNightAmbiance(nightFactor, dt) {
    if (!this._ctx || this._ctx.state !== 'running') return;
    if (!this._droneStarted && nightFactor > 0.3) {
      this._droneStarted = true;
      this._droneGain = this._ctx.createGain();
      this._droneGain.gain.value = 0;
      const lp = this._ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      this._droneGain.connect(lp);
      lp.connect(this._master);

      for (const freq of [55, 56.4]) {
        const o = this._ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = freq;
        o.connect(this._droneGain);
        o.start();
      }
    }
    if (this._droneGain) {
      const target = nightFactor > 0.35 ? nightFactor * 0.055 : 0;
      this._droneGain.gain.setTargetAtTime(target, this._ctx.currentTime, 0.8);
    }
    if (nightFactor > 0.55) {
      this._chimeTimer -= dt;
      if (this._chimeTimer <= 0) {
        this._chimeTimer = 14 + Math.random() * 10;
        const notes = [440, 415.3, 392, 349.2];
        const n = notes[Math.floor(Math.random() * notes.length)];
        this._beep(n, 'sine', 0.9, 0.045, 0.85, true);
      }
    }
  }

  playBusHorn() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      for (const freq of [293.66, 369.99]) {
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1100;
        vol.gain.setValueAtTime(0.001, t);
        vol.gain.linearRampToValueAtTime(0.18, t + 0.03);
        vol.gain.setValueAtTime(0.18, t + 0.28);
        vol.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(lp);
        lp.connect(vol);
        this._routeNode(vol, true);
        osc.start(t);
        osc.stop(t + 0.45);
      }
    } catch {}
  }

  playPaChime() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const t = ctx.currentTime + idx * 0.14;
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        vol.gain.setValueAtTime(0.18, t);
        vol.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        osc.connect(vol);
        this._routeNode(vol, true);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    } catch {}
  }

  playFireworkPop() {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      // Whistle up then crackle boom
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1400, t + 0.22);
      vol.gain.setValueAtTime(0.08, t);
      vol.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(vol);
      this._routeNode(vol, true);
      osc.start(t);
      osc.stop(t + 0.25);

      setTimeout(() => {
        this._beep(85, 'triangle', 0.35, 0.26, 0.3, true);
        this._playNoiseBurst(0.32, 1800, 0.22);
      }, 210);
    } catch {}
  }

  playThunder() {
    try {
      this._beep(46, 'sawtooth', 0.9, 0.28, 0.7, true);
      this._playNoiseBurst(1.3, 420, 0.26);
    } catch {}
  }

  playCrunchSip() {
    this._playNoiseBurst(0.14, 1500, 0.15);
    setTimeout(() => this._beep(620, 'sine', 0.1, 0.14, 0.08, false), 90);
  }

  playFizz() {
    this._playNoiseBurst(0.35, 3200, 0.12);
    this._beep(320, 'sine', 0.18, 0.12, 0.15, true);
  }

  _playNoiseBurst(duration, cutoff, gainVal) {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const vol = ctx.createGain();
      const t = ctx.currentTime;
      vol.gain.setValueAtTime(gainVal, t);
      vol.gain.exponentialRampToValueAtTime(0.001, t + duration);
      src.connect(filter);
      filter.connect(vol);
      this._routeNode(vol, true);
      src.start(t);
    } catch {}
  }

  setRainAmbiance(level) {
    if (!this._ctx || this._ctx.state !== 'running') return;
    if (!this._rainStarted && level > 0.01) {
      this._rainStarted = true;
      const len = this._ctx.sampleRate * 2;
      const buf = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this._ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = this._ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 0.6;
      this._rainGain = this._ctx.createGain();
      this._rainGain.gain.value = 0;
      src.connect(bp);
      bp.connect(this._rainGain);
      this._rainGain.connect(this._master);
      src.start();
    }
    if (this._rainGain) {
      const target = level > 0.01 ? Math.min(0.14, level * 0.12) : 0;
      this._rainGain.gain.setTargetAtTime(target, this._ctx.currentTime, 0.35);
    }
  }

  updateDjBeat(djOn, isInAud, dt) {
    if (!djOn || !this._ctx || this._ctx.state !== 'running') return;
    this._djTimer = (this._djTimer || 0) - dt;
    if (this._djTimer <= 0) {
      this._djTimer = 0.24; // 125 BPM 8th-note grid
      this._djStep = ((this._djStep || 0) + 1) % 8;
      const volScale = isInAud ? 1.0 : 0.22;
      const s = this._djStep;
      if (s === 0 || s === 4) {
        this._beep(62, 'sine', 0.16, 0.28 * volScale, 0.14, isInAud);
      }
      if (s === 2 || s === 6) {
        this._playNoiseBurst(0.08, 2600, 0.12 * volScale);
      }
      if (s % 2 === 1) {
        const bassNotes = [110, 130.8, 146.8, 164.8];
        this._beep(bassNotes[s % bassNotes.length], 'sawtooth', 0.12, 0.09 * volScale, 0.1, isInAud);
      }
    }
  }

  playSplat() {
    this._playNoiseBurst(0.18, 950, 0.22);
    this._beep(180, 'sine', 0.11, 0.18, 0.09, false);
  }

  playWalkieSquelch() {
    this._playNoiseBurst(0.12, 2400, 0.16);
    setTimeout(() => this._beep(1450, 'square', 0.05, 0.08, 0.04, false), 90);
  }

  playFightPunch() {
    this._beep(95, 'triangle', 0.1, 0.24, 0.08, true);
    this._playNoiseBurst(0.08, 900, 0.16);
  }

  playSpark() {
    this._playNoiseBurst(0.09, 4200, 0.14);
    this._beep(1900, 'sawtooth', 0.06, 0.07, 0.05, true);
  }

  playRocketThrust() {
    this._playNoiseBurst(1.6, 520, 0.28);
    this._beep(52, 'sawtooth', 1.4, 0.24, 1.2, true);
  }

  playMetroHorn() {
    this._beep(220, 'sawtooth', 0.45, 0.16, 0.4, true);
    this._beep(277, 'sawtooth', 0.45, 0.14, 0.4, true);
  }

  updateFireAlarm(active, dt) {
    if (!active || !this._ctx || this._ctx.state !== 'running') return;
    this._alarmTimer = (this._alarmTimer || 0) - dt;
    if (this._alarmTimer <= 0) {
      this._alarmTimer = 0.85;
      this._beep(880, 'sawtooth', 0.32, 0.11, 0.3, true);
      setTimeout(() => this._beep(660, 'sawtooth', 0.32, 0.1, 0.3, true), 340);
    }
  }

  updateAntiGravHum(active, dt) {
    if (!active || !this._ctx || this._ctx.state !== 'running') return;
    this._agTimer = (this._agTimer || 0) - dt;
    if (this._agTimer <= 0) {
      this._agTimer = 1.1;
      this._beep(196, 'sine', 0.8, 0.045, 0.75, false);
    }
  }
}
