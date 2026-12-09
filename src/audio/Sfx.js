/**
 * Sonidos sintetizados con Web Audio (sin archivos). El contexto se crea con
 * el primer gesto del usuario, como exigen los navegadores.
 */
export class Sfx {
  constructor() { this.ctx = null; this.master = null; this.noise = null; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  get ok() { return this.ctx && this.ctx.state === 'running'; }

  _tone(type, f0, f1, t0, dur, peak, dest = this.master) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  _noise(t0, dur, peak, filterType, freq, freq1) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = filterType; f.frequency.setValueAtTime(freq, t0);
    if (freq1) f.frequency.exponentialRampToValueAtTime(freq1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }

  pick() { if (!this.ok) return; const t = this.ctx.currentTime; this._tone('triangle', 620, 980, t, 0.09, 0.22); }

  click() { if (!this.ok) return; const t = this.ctx.currentTime; this._tone('square', 1400, 900, t, 0.04, 0.08); }

  snap() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this._tone('sine', 210, 85, t, 0.16, 0.55);
    this._noise(t, 0.06, 0.25, 'lowpass', 1100);
    this._tone('sine', 880, 880, t + 0.05, 0.55, 0.09);
    this._tone('sine', 1320, 1320, t + 0.09, 0.6, 0.07);
  }

  wrong() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this._tone('square', 190, 170, t, 0.09, 0.08);
    this._tone('square', 150, 135, t + 0.12, 0.12, 0.08);
  }

  whoosh() { if (!this.ok) return; const t = this.ctx.currentTime; this._noise(t, 0.9, 0.16, 'bandpass', 280, 1600); }

  coin() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this._tone('sine', 2093, 2093, t, 0.22, 0.07);
    this._tone('sine', 3136, 3136, t + 0.03, 0.25, 0.05);
  }

  /** Redoble de tambor y golpe final (anuncio del Pronunciamiento). */
  drumroll() {
    if (!this.ok) return;
    const t0 = this.ctx.currentTime;
    const n = 34;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      this._noise(t0 + i * 0.045, 0.05, 0.05 + k * 0.18, 'highpass', 900);
    }
    const tb = t0 + n * 0.045 + 0.02;
    this._tone('sine', 110, 42, tb, 0.7, 0.8);
    this._noise(tb, 0.35, 0.35, 'lowpass', 700);
  }
}
