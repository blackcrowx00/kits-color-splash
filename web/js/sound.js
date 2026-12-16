// Tiny synthesized sounds (no audio files). Respects the iPhone silent switch
// where Safari supports it.

export class Sound {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  /** Call from a tap: iOS only allows audio after a user gesture. */
  unlock() {
    if (this.ctx || !this.enabled) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    } catch {
      // older Safari: no audioSession
    }
    this.ctx = new AC();
  }

  tone(freq, start, dur, { type = 'sine', vol = 0.18, slide = 0 } = {}) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  play(name, n = 1) {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    switch (name) {
      case 'place':
        this.tone(330, 0, 0.12, { slide: -140, vol: 0.2 });
        break;
      case 'slide':
        this.tone(620 + Math.min(n, 8) * 30, 0, 0.07, { type: 'triangle', vol: 0.08 });
        break;
      case 'clear': {
        const base = 523 * Math.pow(1.122, Math.min(n - 1, 6));
        [0, 0.07, 0.14].forEach((d, i) => this.tone(base * [1, 1.26, 1.5][i], d, 0.22, { type: 'triangle', vol: 0.14 }));
        break;
      }
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.11, 0.3, { type: 'triangle', vol: 0.16 }));
        break;
      case 'lose':
        [392, 330, 262].forEach((f, i) => this.tone(f, i * 0.16, 0.3, { type: 'sine', vol: 0.14 }));
        break;
      case 'tap':
        this.tone(880, 0, 0.04, { type: 'sine', vol: 0.06 });
        break;
      case 'thaw': // a crisp crack
        [1568, 1175].forEach((f, i) => this.tone(f, i * 0.05, 0.08, { type: 'square', vol: 0.05 }));
        break;
      case 'world': // a new theme: a bright rising run
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, i * 0.08, 0.26, { type: 'triangle', vol: 0.12 }));
        break;
      case 'unlock':
        [659, 988].forEach((f, i) => this.tone(f, i * 0.09, 0.18, { type: 'triangle', vol: 0.13 }));
        break;
      default:
        break;
    }
  }
}
