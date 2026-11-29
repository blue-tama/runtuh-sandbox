// audio.js — semua bunyi disintesis WebAudio di kode, tanpa file audio.
// Bunyi: dentum saat benturan, derit saat balok tegang, retak saat putus,
// dan fanfare kecil saat tantangan berhasil.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._creakAt = 0;
  }

  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  _tone(freq, dur, type, vol, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, lowpass = 800) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  /** Dentum pelan saat benda mendarat keras. */
  thud(strength = 1) {
    this._noise(0.12, 0.12 * Math.min(1, strength));
    this._tone(90, 0.12, 'sine', 0.15 * Math.min(1, strength), 55);
  }

  /** Retakan kayu saat balok putus. */
  snap() {
    this._noise(0.09, 0.25, 2400);
    this._tone(320, 0.08, 'square', 0.08, 140);
  }

  /** Derit kayu, dibatasi sekali per 300 ms. */
  creak() {
    const now = Date.now();
    if (now - this._creakAt < 300) return;
    this._creakAt = now;
    this._tone(180 + Math.random() * 60, 0.18, 'sawtooth', 0.03, 120);
  }

  /** Klik antarmuka. */
  click() { this._tone(660, 0.05, 'sine', 0.08); }

  /** Fanfare tiga nada saat tantangan berhasil. */
  fanfare() {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    [523, 659, 784].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.13), i * 110);
    });
  }

  /** Nada sedih pendek saat gagal. */
  fail() {
    this._tone(300, 0.25, 'triangle', 0.12, 190);
  }
}
