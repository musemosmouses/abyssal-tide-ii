// ABYSSAL TIDE II — audio: WebAudio synth SFX + bassline, no assets.
// Everything is oscillators + noise buffers; mute with M. Audio starts on
// the first user gesture (browser policy); shot-mode runs silent.

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicOn = false;
    this._noiseBuf = null;
    this._musicTimer = 0;
    this._step = 0;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const len = this.ctx.sampleRate * 0.5;
      this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this._noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
    } catch (e) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, freq, delay) {
    if (!this.ctx || this.muted || !this._noiseBuf) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const s = this.ctx.createBufferSource();
    s.buffer = this._noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq || 1200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    s.start(t0);
    s.stop(t0 + dur + 0.02);
  }

  shoot() { this._tone(720, 0.07, 'square', 0.05, 320); }
  enemyDie() { this._noise(0.18, 0.14, 900); this._tone(220, 0.16, 'triangle', 0.1, 60); }
  hurt() { this._tone(160, 0.25, 'sawtooth', 0.16, 50); this._noise(0.2, 0.12, 500); }
  pickup() { this._tone(880, 0.09, 'sine', 0.1, 1320); }
  pearl() { this._tone(1180, 0.08, 'sine', 0.08, 1560); }
  chest() { this._tone(523, 0.12, 'sine', 0.12); this._tone(784, 0.14, 'sine', 0.12, null, 0.1); this._tone(1046, 0.2, 'sine', 0.12, null, 0.2); }
  dash() { this._noise(0.14, 0.1, 2400); }
  sonar() { this._tone(440, 0.5, 'sine', 0.14, 110); this._tone(880, 0.4, 'sine', 0.07, 220, 0.05); }
  bossRoar() { this._tone(90, 0.7, 'sawtooth', 0.2, 45); this._noise(0.6, 0.12, 300); }
  diveClear() { [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.16, 'sine', 0.11, null, i * 0.09)); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => this._tone(f, 0.3, 'triangle', 0.12, null, i * 0.18)); }
  bubble() { this._tone(980, 0.06, 'sine', 0.05, 1400); }
  lowOxygen() { this._tone(196, 0.12, 'sine', 0.1, 180); }

  // Deep-sea bassline: called once per game tick with game time; schedules
  // one note per call when the step changes. Deterministic in-game, the
  // wall clock only drives the audio graph.
  musicTick(t) {
    if (!this.ctx || this.muted) return;
    const step = Math.floor(t * 4);
    if (step === this._step) return;
    this._step = step;
    const bass = [55, 0, 65.4, 0, 49, 0, 58.3, 73.4];
    const n = bass[step % bass.length];
    if (n) this._tone(n, 0.22, 'triangle', 0.07);
    if (step % 16 === 0) this._tone(220, 0.5, 'sine', 0.03, 440);
  }
}
