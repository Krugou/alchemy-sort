/**
 * The background music: one slow piece per mode, written out below and synthesised.
 * All of them use only the white notes, like the chords of the sound effects, so the two never clash.
 */
import type { Mode } from './modes';

export type Voice = 'harp' | 'box' | 'flute' | 'pad';
/** `at` and `len` are in eighth notes from the start of the bar; `pitch` is a MIDI note number. */
export interface Note { voice: Voice; at: number; len: number; pitch: number; vol: number }
interface Bar { chord: string; tune: string[] }
export interface Piece {
  /** Seconds per eighth note. */
  eighth: number;
  /** Which harp string is plucked on each eighth; -1 leaves a gap. The bars take turns through these. */
  figures: number[][];
  /** `over` is a second tune played along with the first, on the flute. */
  form: { bars: Bar[]; lead: Voice; over?: Bar[] }[];
}

/** Harp strings for each chord, from the bass up. */
export const CHORDS: Record<string, number[]> = {
  Dm: [38, 45, 50, 53, 57, 62],
  C: [36, 43, 48, 52, 55, 60],
  Em: [40, 47, 52, 55, 59, 64],
  F: [41, 48, 53, 57, 60, 65],
  G: [43, 50, 55, 59, 62, 67],
  Am: [45, 52, 57, 60, 64, 69],
};

/** One bar per line: the chord, then its eighths. "-" holds the note before it, "." is a rest. */
const parse = (text: string): Bar[] =>
  text.trim().split('\n').map((line) => {
    const [chord, ...tune] = line.trim().split(/\s+/);
    return { chord, tune };
  });
/** Bars with no tune, to leave some quiet. */
const quiet = (eighths: number, chords: string): Bar[] =>
  chords.split(' ').map((chord) => ({ chord, tune: Array<string>(eighths).fill('.') }));
/** The same bars played backwards, each note keeping its length. */
const mirrored = (bars: Bar[]): Bar[] =>
  [...bars].reverse().map(({ chord, tune }) => ({
    chord,
    tune: (tune.join(' ').match(/[A-G.]\d?(?: -)*/g) ?? []).reverse().join(' ').split(' '),
  }));

/** Classic: a waltz in D Dorian. */
const CLASSIC_A = parse(`
  Dm A4 -  D5 -  E5 -
  Am C5 -  -  -  B4 A4
  F  A4 -  C5 -  F5 -
  C  E5 -  -  -  -  .
  Dm F5 -  E5 -  D5 -
  G  D5 -  B4 -  G4 -
  Am A4 -  B4 -  C5 -
  Dm D5 -  -  -  -  .
`);
const CLASSIC_B = parse(`
  F  A5 -  -  -  G5 F5
  C  G5 -  E5 -  C5 -
  G  B4 -  D5 -  G5 -
  Dm F5 -  -  -  E5 D5
  F  C5 -  F5 -  A5 -
  C  G5 -  -  -  E5 -
  Am C5 -  E5 -  D5 C5
  Dm D5 -  -  -  -  .
`);
const CLASSIC_REST = quiet(6, 'Dm Dm C C F G Am Am');

/** Transmutation: a curious, climbing tune in G Mixolydian. */
const TRANSMUTE_A = parse(`
  G  G4 -  B4 -  D5 -  -  -
  F  C5 -  A4 -  F4 -  -  -
  C  G4 -  C5 -  E5 -  D5 C5
  G  D5 -  -  -  -  -  -  .
  G  G5 -  D5 -  B4 -  -  -
  F  A4 -  C5 -  F5 -  -  -
  C  E5 -  D5 -  C5 -  A4 -
  G  B4 -  A4 -  G4 -  -  .
`);
const TRANSMUTE_B = parse(`
  Am E5 -  -  -  D5 -  C5 -
  F  F5 -  -  -  C5 -  A4 -
  C  G4 -  C5 -  E5 -  G5 -
  G  D5 -  -  -  -  -  -  .
  Am C5 -  E5 -  A5 -  -  -
  F  A5 -  F5 -  C5 -  -  -
  Dm D5 -  F5 -  E5 -  D5 -
  G  B4 -  -  -  G4 -  -  .
`);
const TRANSMUTE_REST = quiet(8, 'G F C G');

/** Mirror shelf: in A minor. The flute plays a phrase, and the music box answers with its reflection in time. */
const MIRROR_A = parse(`
  Am A4 -  C5 -  E5 -  -  -
  F  F5 -  E5 -  C5 -  -  -
  C  G4 -  C5 -  D5 -  E5 -
  Em B4 -  -  -  E5 -  G5 -
`);
const MIRROR_B = parse(`
  Dm D5 -  F5 -  A5 -  -  -
  Am E5 -  -  -  C5 -  A4 -
  G  B4 -  D5 -  G5 -  D5 -
  Em E5 -  -  -  B4 -  -  -
`);
const MIRROR_REST = quiet(8, 'Am F F Am');

/** Candlelight: a sparse lullaby in C. */
const CANDLE_A = parse(`
  C  E5 -  -  -  G5 -
  F  C5 -  -  -  -  -
  Am E5 -  -  -  C5 -
  G  D5 -  -  -  -  -
  F  A4 -  -  -  C5 -
  C  G4 -  -  -  E5 -
  G  D5 -  -  -  B4 -
  C  C5 -  -  -  -  .
`);
const CANDLE_B = parse(`
  Am C5 -  -  -  E5 -
  Em G5 -  -  -  -  -
  F  F5 -  -  -  C5 -
  C  E5 -  -  -  -  -
  Dm D5 -  -  -  F5 -
  Am E5 -  -  -  C5 -
  G  B4 -  -  -  D5 -
  C  C5 -  -  -  -  .
`);
const CANDLE_REST = quiet(6, 'C F C G');

/** Volatile: five beats to the bar in E Phrygian, so it never quite settles. */
const VOLATILE_A = parse(`
  Em B4 -  -  -  E5 -  G5 -  F5 -
  F  A4 -  -  -  C5 -  F5 -  E5 -
  Dm D5 -  -  -  F5 -  E5 -  D5 -
  Em E5 -  -  -  -  -  B4 -  -  -
  Am C5 -  -  -  E5 -  A5 -  G5 -
  F  F5 -  -  -  C5 -  A4 -  C5 -
  Dm D5 -  -  -  A4 -  F5 -  D5 -
  Em E5 -  -  -  -  -  -  -  -  .
`);
const VOLATILE_B = parse(`
  G  G5 -  -  -  D5 -  B4 -  D5 -
  F  F5 -  -  -  C5 -  A4 -  C5 -
  Am E5 -  -  -  C5 -  A4 -  B4 -
  Em B4 -  -  -  -  -  E5 -  -  -
  G  B4 -  -  -  D5 -  G5 -  -  -
  F  A5 -  -  -  F5 -  C5 -  -  -
  Dm F5 -  -  -  D5 -  A4 -  -  -
  Em E5 -  -  -  -  -  -  -  -  .
`);
const VOLATILE_REST = quiet(10, 'Em F Dm Em');

/** Siphon: a flowing tune in F Lydian. */
const SIPHON_A = parse(`
  F  C5 -  A4 -  C5 -
  G  D5 -  -  -  B4 -
  F  A4 -  C5 -  F5 -
  C  E5 -  -  -  -  .
  Am E5 -  C5 -  A4 -
  G  B4 -  D5 -  G5 -
  F  F5 -  E5 -  C5 -
  F  A4 -  -  -  -  .
`);
const SIPHON_B = parse(`
  Dm F5 -  -  -  E5 D5
  G  B4 -  D5 -  -  -
  C  E5 -  G5 -  E5 -
  Am C5 -  -  -  -  .
  F  A5 -  -  -  G5 F5
  C  E5 -  C5 -  -  -
  G  D5 -  B4 -  G4 -
  F  A4 -  -  -  -  .
`);
const SIPHON_REST = quiet(6, 'F G F C');

/** Layered elixirs: in C major. The tune is heard alone, then with a second one laid on top. */
const LAYERED_A = parse(`
  C  E5 -  -  -  -  -  D5 -
  G  D5 -  -  -  -  -  B4 -
  Am C5 -  -  -  -  -  A4 -
  F  A4 -  -  -  C5 -  -  -
  C  G4 -  -  -  C5 -  -  -
  F  A4 -  -  -  C5 -  F5 -
  G  D5 -  -  -  B4 -  -  -
  C  C5 -  -  -  -  -  -  .
`);
const LAYERED_TOP = parse(`
  C  G5 -  -  -  E5 -  -  -
  G  G5 -  -  -  -  -  D5 -
  Am E5 -  -  -  C5 -  E5 -
  F  F5 -  -  -  A5 -  -  -
  C  E5 -  G5 -  -  -  E5 -
  F  F5 -  -  -  A5 -  -  -
  G  G5 -  -  -  D5 -  -  -
  C  E5 -  -  -  -  -  -  .
`);
const LAYERED_B = parse(`
  Am A4 -  C5 -  E5 -  -  -
  Em G5 -  -  -  E5 -  B4 -
  F  A4 -  C5 -  F5 -  -  -
  C  E5 -  -  -  G4 -  -  -
  Dm F5 -  -  -  D5 -  -  -
  Am E5 -  -  -  C5 -  -  -
  F  A4 -  C5 -  F5 -  E5 -
  G  D5 -  -  -  -  -  -  .
`);
const LAYERED_REST = quiet(8, 'C G Am F');

/** Frost: still and glassy, with long notes that fall slowly. */
const FROST_A = parse(`
  Dm A5 -  -  -  -  -
  C  G5 -  -  -  E5 -
  Am E5 -  -  -  A5 -
  Dm F5 -  -  -  D5 -
  F  A5 -  -  -  C5 -
  C  E5 -  -  -  -  .
  Am C5 -  -  -  A4 -
  Dm D5 -  -  -  -  .
`);
const FROST_B = parse(`
  Am E5 -  C5 -  -  -
  Em B4 -  -  -  E5 -
  F  F5 -  -  -  A5 -
  C  G5 -  -  -  -  .
  G  D5 -  -  -  G5 -
  Dm F5 -  -  -  A4 -
  Am C5 -  E5 -  -  -
  Am A4 -  -  -  -  .
`);
const FROST_REST = quiet(6, 'Dm Am C Dm');

const _ = -1;
export const PIECES: Record<Mode, Piece> = {
  classic: {
    eighth: 0.5,
    figures: [[0, _, 2, _, 3, _], [0, _, 3, _, 2, _], [0, _, 2, _, 4, _], [0, _, _, _, 3, _]],
    form: [
      { bars: CLASSIC_REST, lead: 'box' },
      { bars: CLASSIC_A, lead: 'box' },
      { bars: CLASSIC_B, lead: 'flute' },
      { bars: CLASSIC_A, lead: 'flute' },
      { bars: CLASSIC_REST, lead: 'box' },
      { bars: CLASSIC_B, lead: 'box' },
      { bars: CLASSIC_A, lead: 'flute' },
    ],
  },
  transmute: {
    eighth: 0.46,
    figures: [[0, _, 2, _, 3, _, 4, _], [0, _, 3, _, 2, _, _, _]],
    form: [
      { bars: TRANSMUTE_REST, lead: 'box' },
      { bars: TRANSMUTE_A, lead: 'flute' },
      { bars: TRANSMUTE_B, lead: 'box' },
      { bars: TRANSMUTE_A, lead: 'box' },
      { bars: TRANSMUTE_REST, lead: 'box' },
      { bars: TRANSMUTE_B, lead: 'flute' },
    ],
  },
  mirror: {
    eighth: 0.5,
    figures: [[0, _, 2, _, 3, _, 2, _]],
    form: [
      { bars: MIRROR_REST, lead: 'box' },
      { bars: MIRROR_A, lead: 'flute' },
      { bars: mirrored(MIRROR_A), lead: 'box' },
      { bars: MIRROR_B, lead: 'flute' },
      { bars: mirrored(MIRROR_B), lead: 'box' },
      { bars: MIRROR_REST, lead: 'box' },
      { bars: MIRROR_A, lead: 'box' },
      { bars: mirrored(MIRROR_A), lead: 'flute' },
    ],
  },
  candle: {
    eighth: 0.58,
    figures: [[0, _, _, _, 3, _], [0, _, 2, _, _, _]],
    form: [
      { bars: CANDLE_REST, lead: 'box' },
      { bars: CANDLE_A, lead: 'box' },
      { bars: CANDLE_B, lead: 'box' },
      { bars: CANDLE_REST, lead: 'box' },
      { bars: CANDLE_A, lead: 'flute' },
    ],
  },
  volatile: {
    eighth: 0.44,
    figures: [[0, _, 3, _, 2, _, 4, _, 3, _], [0, _, _, _, 3, _, 2, _, _, _]],
    form: [
      { bars: VOLATILE_REST, lead: 'box' },
      { bars: VOLATILE_A, lead: 'flute' },
      { bars: VOLATILE_B, lead: 'box' },
      { bars: VOLATILE_REST, lead: 'box' },
      { bars: VOLATILE_A, lead: 'box' },
      { bars: VOLATILE_B, lead: 'flute' },
    ],
  },
  siphon: {
    eighth: 0.48,
    figures: [[0, _, 2, _, 4, _], [0, _, 3, _, 2, _]],
    form: [
      { bars: SIPHON_REST, lead: 'box' },
      { bars: SIPHON_A, lead: 'flute' },
      { bars: SIPHON_B, lead: 'box' },
      { bars: SIPHON_A, lead: 'box' },
      { bars: SIPHON_REST, lead: 'box' },
      { bars: SIPHON_B, lead: 'flute' },
      { bars: SIPHON_A, lead: 'flute' },
    ],
  },
  layered: {
    eighth: 0.48,
    figures: [[0, _, 2, _, 3, _, _, _], [0, _, 3, _, 2, _, _, _]],
    form: [
      { bars: LAYERED_REST, lead: 'box' },
      { bars: LAYERED_A, lead: 'box' },
      { bars: LAYERED_A, lead: 'box', over: LAYERED_TOP },
      { bars: LAYERED_B, lead: 'flute' },
      { bars: LAYERED_REST, lead: 'box' },
      { bars: LAYERED_A, lead: 'box', over: LAYERED_TOP },
    ],
  },
  frost: {
    eighth: 0.56,
    figures: [[0, _, _, _, 4, _], [0, _, 3, _, _, _]],
    form: [
      { bars: FROST_REST, lead: 'box' },
      { bars: FROST_A, lead: 'box' },
      { bars: FROST_B, lead: 'flute' },
      { bars: FROST_REST, lead: 'box' },
      { bars: FROST_A, lead: 'box' },
      { bars: FROST_B, lead: 'box' },
    ],
  },
};

const SCALE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitchOf = (name: string): number => 12 * (Number(name[1]) + 1) + SCALE[name[0]];

/** After this many bars the piece starts again. */
export const barCount = (mode: Mode): number => PIECES[mode].form.reduce((n, s) => n + s.bars.length, 0);

export function barNotes(mode: Mode, n: number): { notes: Note[]; eighths: number } {
  const { form, figures } = PIECES[mode];
  let i = n % barCount(mode);
  let section = 0;
  while (i >= form[section].bars.length) i -= form[section++].bars.length;
  const { bars, lead, over } = form[section];
  const { chord, tune } = bars[i];
  const strings = CHORDS[chord];
  const eighths = tune.length;
  const notes: Note[] = [];

  figures[i % figures.length].forEach((s, at) => {
    if (s >= 0) notes.push({ voice: 'harp', at, len: eighths - at, pitch: strings[s], vol: at ? 0.7 : 1 });
  });
  [2, 3, 4].forEach((s) => notes.push({ voice: 'pad', at: 0, len: eighths, pitch: strings[s], vol: 1 }));
  const play = (line: string[], voice: Voice): void => line.forEach((name, at) => {
    if (name === '-' || name === '.') return;
    let len = 1;
    while (line[at + len] === '-') len++;
    notes.push({ voice, at, len, pitch: pitchOf(name), vol: at ? 0.8 : 1 });
  });
  play(tune, lead);
  if (over) play(over[i].tune, 'flute');
  return { notes, eighths };
}

const hz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
const LOOKAHEAD = 1.2;
/** Loud enough for a phone speaker, but under the sound effects. */
const VOLUME = 1.6;

export class Music {
  /** Everything the current piece plays goes through here, so that it can be faded out as a whole. */
  private bus!: GainNode;
  private reverb: ConvolverNode;
  private out: GainNode;
  private strings = new Map<number, { buffer: AudioBuffer; rate: number }>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private mode: Mode = 'classic';
  private bar = 0;
  /** When the next bar starts, on the audio clock. */
  private next = 0;

  constructor(private ctx: BaseAudioContext) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(ctx.destination);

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
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    this.reverb.connect(wet).connect(this.out);
    this.openBus();
  }

  private openBus(): void {
    this.bus = this.ctx.createGain();
    this.bus.connect(this.out);
    this.bus.connect(this.reverb);
  }

  /** Changes to the piece for this mode: the old one fades away, then the new one begins. */
  setMode(mode: Mode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.bar = 0;
    const old = this.bus;
    const now = this.ctx.currentTime;
    old.gain.setTargetAtTime(0, now, 0.3);
    setTimeout(() => old.disconnect(), 8000);
    this.openBus();
    this.next = now + 1;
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
      const { eighth } = PIECES[this.mode];
      const { notes, eighths } = barNotes(this.mode, this.bar);
      for (const note of notes) this.sound(note, this.next + note.at * eighth, note.len * eighth);
      this.next += eighths * eighth;
      this.bar = (this.bar + 1) % barCount(this.mode);
    }
  }

  private sound({ voice, pitch, vol }: Note, start: number, dur: number): void {
    // No two notes of a real player land exactly on the beat.
    const t = voice === 'pad' ? start : start + Math.random() * 0.014;
    if (voice === 'harp') this.pluck(pitch, t, vol * 0.075);
    else if (voice === 'box') this.chime(pitch, t, vol * 0.05);
    else if (voice === 'flute') this.blow(pitch, t, dur, vol * 0.026);
    else this.hum(pitch, t, dur, vol * 0.009);
  }

  /**
   * A plucked string (Karplus-Strong): a burst of noise going round a loop that softens it each time.
   * The burst is dull and the attack slow, like a fingertip on gut; a bright one is harsh on the ears.
   */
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
      let lower = 0;
      let mean = 0;
      for (let i = 0; i < period; i++) {
        low += 0.12 * (Math.random() * 2 - 1 - low);
        lower += 0.12 * (low - lower);
        d[i] = lower;
        mean += lower / period;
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
    g.gain.linearRampToValueAtTime(vol, t + 0.025);
    g.gain.setValueAtTime(vol, t + 1.6);
    g.gain.linearRampToValueAtTime(0, t + 2.4);
    const pan = ctx.createStereoPanner();
    pan.pan.value = (pitch - 53) / 50;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 900;
    soft.Q.value = 0.5;
    src.connect(soft).connect(g).connect(pan).connect(this.bus);
    src.start(t);
    src.stop(t + 2.45);
  }

  private chime(pitch: number, t: number, vol: number): void {
    [[1, 1, 2.2], [3, 0.08, 0.7]].forEach(([ratio, part, dur]) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = hz(pitch) * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * part, t + 0.012);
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
