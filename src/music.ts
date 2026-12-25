/**
 * The background music: a slow waltz in D Dorian for harp, music box and flute, written out below and synthesised.
 * It uses only the white notes, like the chords of the sound effects, so the two never clash.
 */
export type Voice = 'harp' | 'box' | 'flute' | 'pad';
/** `at` and `len` are in eighth notes from the start of the bar; `pitch` is a MIDI note number. */
export interface Note { voice: Voice; at: number; len: number; pitch: number; vol: number }

export const EIGHTHS = 6;
/** Seconds per eighth note. */
export const EIGHTH = 0.37;

/** Harp strings for each chord, from the bass up. */
export const CHORDS: Record<string, number[]> = {
  Dm: [38, 45, 50, 53, 57, 62],
  C: [36, 43, 48, 52, 55, 60],
  F: [41, 48, 53, 57, 60, 65],
  G: [43, 50, 55, 59, 62, 67],
  Am: [45, 52, 57, 60, 64, 69],
};

/** One bar per line: the chord, then six eighths. "-" holds the note before it, "." is a rest. */
const parse = (text: string): { chord: string; tune: string[] }[] =>
  text.trim().split('\n').map((line) => {
    const [chord, ...tune] = line.trim().split(/\s+/);
    return { chord, tune };
  });

const THEME = parse(`
  Dm A4 -  D5 -  E5 -
  Am C5 -  -  -  B4 A4
  F  A4 -  C5 -  F5 -
  C  E5 -  -  -  -  .
  Dm F5 -  E5 -  D5 -
  G  D5 -  B4 -  G4 -
  Am A4 -  B4 -  C5 -
  Dm D5 -  -  -  -  .
`);
const ANSWER = parse(`
  F  A5 -  -  -  G5 F5
  C  G5 -  E5 -  C5 -
  G  B4 -  D5 -  G5 -
  Dm F5 -  -  -  E5 D5
  F  C5 -  F5 -  A5 -
  C  G5 -  -  -  E5 -
  Am C5 -  E5 -  D5 C5
  Dm D5 -  -  -  -  .
`);
/** Mostly harp, to leave some quiet between the tunes. */
const REST = parse(`
  Dm .  .  .  .  .  .
  Dm .  .  A5 -  -  -
  C  .  .  .  .  .  .
  C  .  .  G5 -  -  -
  F  .  .  .  .  .  .
  G  .  .  D5 -  -  -
  Am .  .  .  .  .  .
  Am .  .  E5 -  -  -
`);

const FORM: { bars: typeof THEME; lead: Voice }[] = [
  { bars: REST, lead: 'box' },
  { bars: THEME, lead: 'box' },
  { bars: ANSWER, lead: 'flute' },
  { bars: THEME, lead: 'flute' },
  { bars: REST, lead: 'box' },
  { bars: ANSWER, lead: 'box' },
  { bars: THEME, lead: 'flute' },
];
/** Which string is plucked on each eighth; -1 leaves a gap. */
const FIGURES = [
  [0, 2, 3, 4, 3, 2],
  [0, 2, 4, 5, 4, 3],
  [0, 1, 3, 4, 5, 3],
  [0, -1, 2, 3, 4, -1],
];

const SCALE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitchOf = (name: string): number => 12 * (Number(name[1]) + 1) + SCALE[name[0]];

/** After this many bars the piece starts again. */
export const BARS = FORM.reduce((n, s) => n + s.bars.length, 0);

export function barNotes(n: number): Note[] {
  let i = n % BARS;
  let section = 0;
  while (i >= FORM[section].bars.length) i -= FORM[section++].bars.length;
  const { bars, lead } = FORM[section];
  const { chord, tune } = bars[i];
  const strings = CHORDS[chord];
  const notes: Note[] = [];

  const figure = i === 7 ? FIGURES[3] : FIGURES[(section + (i >> 1)) % 3];
  figure.forEach((s, at) => {
    if (s >= 0) notes.push({ voice: 'harp', at, len: EIGHTHS, pitch: strings[s], vol: at ? 0.55 + 0.1 * ((at + i) % 2) : 0.85 });
  });
  [2, 3, 4].forEach((s) => notes.push({ voice: 'pad', at: 0, len: EIGHTHS, pitch: strings[s], vol: 1 }));
  tune.forEach((name, at) => {
    if (name === '-' || name === '.') return;
    let len = 1;
    while (tune[at + len] === '-') len++;
    notes.push({ voice: lead, at, len, pitch: pitchOf(name), vol: at ? 0.8 : 1 });
  });
  return notes;
}

const hz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
const LOOKAHEAD = 1.2;
/** Loud enough for a phone speaker, but under the sound effects. */
const VOLUME = 1.6;

export class Music {
  private bus: GainNode;
  private out: GainNode;
  private strings = new Map<number, { buffer: AudioBuffer; rate: number }>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private bar = 0;
  /** When the next bar starts, on the audio clock. */
  private next = 0;

  constructor(private ctx: BaseAudioContext) {
    this.bus = ctx.createGain();
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.bus.connect(this.out).connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 2.4);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = impulse.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < len; i++) {
        // Stone and wood swallow the high notes, so the echo is dull.
        low += 0.3 * (Math.random() * 2 - 1 - low);
        d[i] = low * (1 - i / len) ** 3;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    this.bus.connect(reverb).connect(wet).connect(this.out);
  }

  /** Fades in or out. Playing again carries on from the bar where it stopped. */
  play(on: boolean): void {
    if (on === (this.timer !== undefined)) return;
    this.out.gain.setTargetAtTime(on ? VOLUME : 0, this.ctx.currentTime, on ? 0.5 : 0.12);
    if (on) {
      this.timer = setInterval(() => this.schedule(this.ctx.currentTime + LOOKAHEAD), 250);
      this.schedule(this.ctx.currentTime + LOOKAHEAD);
    } else {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  /** Queues every bar that starts before `until`. */
  schedule(until: number): void {
    this.next = Math.max(this.next, this.ctx.currentTime + 0.1);
    while (this.next < until) {
      for (const note of barNotes(this.bar)) this.sound(note, this.next + note.at * EIGHTH);
      this.next += EIGHTHS * EIGHTH;
      this.bar = (this.bar + 1) % BARS;
    }
  }

  private sound({ voice, len, pitch, vol }: Note, start: number): void {
    const dur = len * EIGHTH;
    // No two notes of a real player land exactly on the beat.
    const t = voice === 'pad' ? start : start + Math.random() * 0.014;
    if (voice === 'harp') this.pluck(pitch, t, vol * 0.13);
    else if (voice === 'box') this.chime(pitch + 12, t, vol * 0.05);
    else if (voice === 'flute') this.blow(pitch, t, dur, vol * 0.026);
    else this.hum(pitch, t, dur, vol * 0.009);
  }

  /** A plucked string (Karplus-Strong): a burst of noise going round a loop that softens it each time. */
  private pluck(pitch: number, t: number, vol: number): void {
    const { ctx } = this;
    let string = this.strings.get(pitch);
    if (!string) {
      const rate = ctx.sampleRate;
      const f = hz(pitch);
      const period = Math.round(rate / f - 0.5);
      const buffer = ctx.createBuffer(1, Math.floor(rate * 2.6), rate);
      const d = buffer.getChannelData(0);
      let low = 0;
      let mean = 0;
      for (let i = 0; i < period; i++) {
        low += 0.35 * (Math.random() * 2 - 1 - low);
        d[i] = low;
        mean += low / period;
      }
      let peak = 0;
      for (let i = 0; i < period; i++) peak = Math.max(peak, Math.abs(d[i] -= mean));
      for (let i = 0; i < period; i++) d[i] /= peak;
      const keep = 10 ** (-3 / (f * 2.8));
      for (let i = period + 1; i < d.length; i++) d[i] = keep * 0.5 * (d[i - period] + d[i - period - 1]);
      // The loop is a whole number of samples; the playback speed corrects the tuning.
      string = { buffer, rate: (f * (period + 0.5)) / rate };
      this.strings.set(pitch, string);
    }
    const src = ctx.createBufferSource();
    src.buffer = string.buffer;
    src.playbackRate.value = string.rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.setValueAtTime(vol, t + 1.6);
    g.gain.linearRampToValueAtTime(0, t + 2.4);
    const pan = ctx.createStereoPanner();
    pan.pan.value = (pitch - 53) / 50;
    src.connect(g).connect(pan).connect(this.bus);
    src.start(t);
    src.stop(t + 2.45);
  }

  private chime(pitch: number, t: number, vol: number): void {
    [[1, 1, 1.9], [3, 0.16, 0.7], [6.2, 0.05, 0.25]].forEach(([ratio, part, dur]) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = hz(pitch) * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * part, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.00001, t + dur);
      o.connect(g).connect(this.bus);
      o.start(t);
      o.stop(t + dur);
    });
  }

  private blow(pitch: number, t: number, dur: number, vol: number): void {
    const { ctx } = this;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.09);
    g.gain.setValueAtTime(vol, t + dur - 0.06);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.14);
    g.connect(this.bus);
    // Vibrato comes in only once a long note has settled.
    const vibrato = ctx.createOscillator();
    const depth = ctx.createGain();
    vibrato.frequency.value = 4.8;
    depth.gain.setValueAtTime(0, t + 0.25);
    depth.gain.linearRampToValueAtTime(11, t + 0.9);
    vibrato.connect(depth);
    const voices = [[1, 1], [2, 0.18], [3, 0.05]].map(([ratio, part]) => {
      const o = ctx.createOscillator();
      const level = ctx.createGain();
      o.frequency.value = hz(pitch) * ratio;
      level.gain.value = part;
      depth.connect(o.detune);
      o.connect(level).connect(g);
      return o;
    });
    [vibrato, ...voices].forEach((o) => { o.start(t); o.stop(t + dur + 0.16); });
  }

  /** Slow strings underneath, overlapping from one bar to the next. */
  private hum(pitch: number, t: number, dur: number, vol: number): void {
    const { ctx } = this;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.8);
    g.gain.setValueAtTime(vol, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.8);
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 650;
    g.connect(soft).connect(this.bus);
    [-5, 5].forEach((cents) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(pitch);
      o.detune.value = cents;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.82);
    });
  }
}
