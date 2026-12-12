// sound.js — Synthesized FPS sound effects via Web Audio API (zero external files)

class SoundFX {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
  }

  // Must be called after a user gesture (click or key press)
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this._createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  _createNoiseBuffer() {
    const length = this.ctx.sampleRate * 1.0; // 1 second of white noise
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  playGunshot(weaponKey = 'vandal') {
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;

    const presets = {
      classic:  { dur: 0.11, filterHz: 1800, punchStart: 190, punchEnd: 55, gain: 0.22 },
      vandal:   { dur: 0.16, filterHz: 2400, punchStart: 240, punchEnd: 48, gain: 0.28 },
      operator: { dur: 0.34, filterHz: 1450, punchStart: 150, punchEnd: 32, gain: 0.42 }
    };
    const p = presets[weaponKey] || presets.vandal;

    // 1. Filtered noise burst (gunshot crack)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(p.filterHz, now);
    filter.Q.setValueAtTime(0.8, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(p.gain, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);

    noise.start(now);
    noise.stop(now + p.dur);

    // 2. Low-end punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(p.punchStart, now);
    osc.frequency.exponentialRampToValueAtTime(p.punchEnd, now + p.dur * 0.7);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(p.gain * 0.9, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur * 0.75);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + p.dur * 0.75);
  }

  _clickAt(timeOffset, startFreq, endFreq, duration = 0.045, volume = 0.22) {
    const t = this.ctx.currentTime + timeOffset;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + duration);
  }

  playReload() {
    this.unlock();
    if (!this.ctx) return;

    // Mag out -> mag in -> bolt rack
    this._clickAt(0.00, 620, 240, 0.04, 0.16);
    this._clickAt(0.42, 480, 880, 0.045, 0.18);
    this._clickAt(0.68, 950, 360, 0.055, 0.22);
  }

  playHeadshotBell() {
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // Fundamental bell tone + bright metallic overtone
    const freqs = [1567.98, 3135.96]; // G6 + octave
    const levels = [0.22, 0.11];

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(levels[idx], now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.44);
    });
  }

  playBodyHit() {
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const sfx = new SoundFX();