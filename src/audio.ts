import type { Mode } from './modes';
import { Music } from './music';

/** All sounds are synthesised; there are no audio files. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private score!: Music;
  private mode: Mode = 'classic';
  muted = false;
  music = true;

  /** Browsers only allow audio after a gesture, so this is called from input handlers. */
  unlock(): void {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.out = ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.8;
      const limiter = ctx.createDynamicsCompressor();
      this.out.connect(limiter).connect(ctx.destination);

      // A short room reverb, so the sounds sit in a small stone workshop.
      const len = Math.floor(ctx.sampleRate * 0.9);
      const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = impulse.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.5;
      }
      const reverb = ctx.createConvolver();
      reverb.buffer = impulse;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      this.out.connect(reverb).connect(wet).connect(limiter);

      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const n = this.noise.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

      this.score = new Music(ctx);
      this.score.setMode(this.mode);
      // Nothing should keep playing from a tab or phone that has been put away.
      document.addEventListener('visibilitychange', () => {
        void (document.hidden ? ctx.suspend() : ctx.resume());
      });
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    this.score.play(this.music && !this.muted);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
    this.setMusic(this.music);
  }

  /** Muting silences the music too, without forgetting that it was on. */
  setMusic(on: boolean): void {
    this.music = on;
    if (this.ctx) this.score.play(on && !this.muted);
  }

  /** Each mode has its own music. */
  setMode(mode: Mode): void {
    this.mode = mode;
    if (this.ctx) this.score.setMode(mode);
  }

  private tone(freq: number, delay: number, dur: number, vol: number, endFreq = freq, type: OscillatorType = 'sine'): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** Struck glass: a few inharmonic partials that die away at different speeds. */
  private glass(freq: number, delay: number, vol: number, dur = 0.5): void {
    this.tone(freq, delay, dur, vol);
    this.tone(freq * 2.76, delay, dur * 0.5, vol * 0.4);
    this.tone(freq * 5.4, delay, dur * 0.22, vol * 0.2);
  }

  /** Emptier bottles ring lower. */
  select(fill: number): void { this.glass(1150 + fill * 170, 0, 0.1); }
  deselect(): void { this.glass(880, 0, 0.06, 0.3); }
  reject(): void {
    this.tone(190, 0, 0.13, 0.22, 120, 'triangle');
    this.tone(170, 0.1, 0.15, 0.18, 100, 'triangle');
  }
  undo(): void { this.tone(620, 0, 0.14, 0.1, 380); }
  addBottle(): void { [784, 1175, 1568].forEach((f, i) => this.glass(f, i * 0.07, 0.09, 0.6)); }

  fuse(delay: number): void {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, delay + i * 0.05, 0.5, 0.07, f * 1.5, 'triangle'));
  }
  /** A layer turning by itself: a soft falling fizz. */
  turn(): void {
    this.tone(900, 0, 0.45, 0.1, 240, 'triangle');
    this.glass(1480, 0.12, 0.06, 0.5);
  }
  /** Ice cracking, then a drip. */
  thaw(): void {
    [2637, 3520, 2093, 3136].forEach((f, i) => this.glass(f, i * 0.045 + Math.random() * 0.02, 0.035, 0.18));
    this.tone(900, 0.28, 0.09, 0.08, 1500);
  }
  hiccup(): void {
    this.tone(240, 0, 0.09, 0.2, 620);
    this.tone(150, 0.2, 0.16, 0.16, 95, 'triangle');
    this.glass(1900, 0.95, 0.03, 0.15);
  }
  /** The bookworm: a cross little squeak. */
  squeak(): void {
    this.tone(980, 0, 0.09, 0.07, 1420, 'triangle');
    this.tone(1300, 0.11, 0.12, 0.07, 860, 'triangle');
  }
  meow(): void {
    this.tone(520, 0, 0.16, 0.07, 860, 'triangle');
    this.tone(850, 0.14, 0.3, 0.07, 470, 'triangle');
  }
  /** A book sliding off, then landing somewhere below. */
  thud(): void {
    this.tone(120, 0.95, 0.2, 0.4, 48);
    this.tone(210, 0.95, 0.07, 0.15, 90, 'triangle');
  }
  /** A cork that misses: a pop with nothing after it. */
  slip(): void { this.tone(300, 0, 0.12, 0.3, 760); }
  bounce(): void { this.tone(420, 0, 0.06, 0.12, 260, 'triangle'); }
  /** A penguin on its belly: a long swish and a small honk. */
  slide(): void {
    this.breath(900, 2600, 1.4, 0.06, 'bandpass');
    this.tone(430, 0.25, 0.1, 0.07, 520, 'triangle');
    this.tone(500, 0.38, 0.16, 0.07, 400, 'triangle');
  }
  /** Round and round, and slowly down. */
  dizzy(): void {
    for (let k = 0; k < 7; k++) this.tone(760 - k * 55 + (k % 2) * 130, k * 0.13, 0.17, 0.06, 700 - k * 55);
  }
  genie(): void {
    [392, 494, 622, 740, 988].forEach((f, i) => this.glass(f, i * 0.08, 0.05, 0.6));
    setTimeout(() => this.breath(700, 260, 0.9, 0.09, 'lowpass'), 2600);
  }
  /** A letter of the title hopping, up the scale on the way out and down on the way back. */
  hop(place: number): void {
    const k = Math.round(place * 9);
    this.tone([523, 587, 659, 784, 880][k % 5] * 2 ** Math.floor(k / 5), 0, 0.09, 0.07);
  }
  /** A small foot, three times. */
  tap(): void { for (let k = 0; k < 3; k++) this.tone(310, k * 0.31, 0.05, 0.1, 190, 'triangle'); }
  /** Deeply offended. */
  hmph(): void {
    this.tone(210, 0, 0.12, 0.16, 260, 'triangle');
    this.tone(260, 0.13, 0.22, 0.14, 130, 'triangle');
    this.breath(1500, 500, 0.35, 0.06, 'bandpass');
  }
  mouse(): void { [1900, 2300, 2100].forEach((f, k) => this.tone(f, k * 0.09, 0.06, 0.04, f * 1.2)); }
  stamp(): void {
    this.tone(150, 0, 0.12, 0.35, 60);
    this.tone(420, 0, 0.04, 0.1, 200, 'triangle');
  }
  /** Down goes the inspector. */
  faint(): void {
    this.tone(700, 0, 0.4, 0.07, 240, 'triangle');
    this.tone(110, 0.42, 0.2, 0.35, 48);
  }
  /** Up with a whistle, and a bang a second later. */
  rocket(): void {
    this.tone(500, 0, 0.95, 0.05, 2100);
    this.tone(120, 1, 0.35, 0.3, 42);
    for (let k = 0; k < 8; k++) this.tone(1800 + ((k * 5) % 7) * 260, 1.1 + k * 0.06, 0.05, 0.03);
  }
  bells(): void { for (let k = 0; k < 14; k++) this.glass(k % 2 ? 2350 : 2640, k * 0.17, k % 4 ? 0.02 : 0.035, 0.16); }
  /** Mosquitoes. */
  buzz(): void { [0, 0.5, 1.1].forEach((at, k) => this.tone(610 + k * 45, at, 0.7, 0.03, 680 - k * 60, 'triangle')); }
  /** A side effect taking hold. */
  poof(): void {
    this.breath(500, 1800, 0.4, 0.1, 'bandpass');
    [587, 740, 1047].forEach((f, k) => this.glass(f, 0.08 + k * 0.07, 0.05, 0.4));
  }
  /** A very small fanfare for a very small race. */
  fanfare(): void { [784, 784, 784, 1047].forEach((f, k) => this.tone(f, k * 0.11, k === 3 ? 0.35 : 0.08, 0.05, f, 'triangle')); }
  clatter(): void { for (let k = 0; k < 7; k++) this.tone(900 + ((k * 7) % 5) * 180, k * 0.05, 0.05, 0.07, 500, 'triangle'); }
  climb(): void { [523, 659, 784, 1047].forEach((f, k) => this.tone(f, k * 0.07, 0.09, 0.06)); }
  shush(): void { this.breath(5200, 3000, 0.5, 0.09, 'bandpass'); }
  /** A candle going out: one short breath. */
  blow(): void { this.breath(1100, 220, 0.4, 0.22, 'lowpass'); }

  private breath(from: number, to: number, dur: number, vol: number, type: BiquadFilterType): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur + 0.05);
  }
  light(): void {
    this.tone(180, 0, 0.3, 0.12, 520, 'triangle');
    this.glass(1760, 0.14, 0.06, 0.7);
  }

  /** Rushing water whose pitch climbs as the target fills, with glugs on top. */
  pour(delay: number, dur: number, fromFill: number, toFill: number): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.2;
    f.frequency.setValueAtTime(480 + fromFill * 200, t);
    f.frequency.linearRampToValueAtTime(480 + toFill * 260, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.17, t + 0.06);
    g.gain.setValueAtTime(0.17, t + Math.max(0.07, dur - 0.08));
    g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.1);
    for (let at = 0.03; at < dur; at += 0.05 + Math.random() * 0.06) {
      const base = 300 + (fromFill + (toFill - fromFill) * (at / dur)) * 110 + Math.random() * 120;
      this.tone(base, delay + at, 0.07, 0.07, base * 1.7);
    }
  }

  cork(): void {
    this.tone(260, 0, 0.1, 0.35, 90);
    [1319, 1976, 2637].forEach((f, i) => this.glass(f, 0.06 + i * 0.06, 0.06, 0.8));
  }

  win(): void {
    [523, 659, 784, 988, 1175, 1568].forEach((f, i) => this.glass(f, i * 0.1, 0.12, 1.3));
    [262, 392].forEach((f) => this.tone(f, 0.5, 1.8, 0.09, f, 'triangle'));
  }
}
