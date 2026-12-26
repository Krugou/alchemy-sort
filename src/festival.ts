/** What happens on the shelf on a Finnish public holiday. */
import { drawSign } from './bedtime';
import type { Holiday } from './calendar';
import { Cat } from './cat';
import { drawLamplighter, type Pose } from './lamplighter';
import { LIQUIDS } from './palette';
import { Penguin } from './penguin';
import { drawSnail } from './snails';

/** Seconds from opening the game to the first show, and from one show to the next. */
export const FIRST = 5;
export const AGAIN = 240;

/** In units, from the middle of the shelf: the side of the screen, where there is room to stand, and the height above the shelf. */
export interface Hall { half: number; at: number; top: number }

/** Those that go straight across from right to left, and how fast. */
const CROSS: Partial<Record<Holiday, number>> = { goodfriday: 3.2, easter: 5.5, boxing: 7.5 };
const PACE = 3;
/** Seconds spent in the middle of things. */
const STAY: Record<Holiday, number> = {
  newyear: 7.5, epiphany: 4.6, goodfriday: 0, easter: 0, eastermonday: 6, vappu: 2.2, ascension: 6, whitsun: 6.4,
  midsummer: 4.6, allsaints: 6, independence: 0, christmas: 6, boxing: 0,
};
/** When to make a noise: seconds after arriving, or after setting off across the shelf. */
const CUE: Record<Holiday, number> = {
  newyear: 1.3, epiphany: 2, goodfriday: 2, easter: 1, eastermonday: 2.4, vappu: 2.2, ascension: 0.4, whitsun: 2.6,
  midsummer: 0.6, allsaints: 1.2, independence: 1, christmas: 2, boxing: 0.4,
};
const HATCH = CUE.eastermonday;
const LIFT = STAY.vappu;
/** At the reception: seconds between guests, and for one handshake. */
const NEXT = 3.4;
const SHAKE = 1.5;
const GUESTS = 3;
const GUEST_PACE = 5;
const TAU = Math.PI * 2;
const HUES = [0, 1, 2, 4, 6].map((k) => LIQUIDS[k].hex);

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Festival {
  done = false;
  onCue: () => void = () => {};
  private t = 0;
  private stay: number;
  private arrived = 0;
  private cat = new Cat();
  private penguin = new Penguin();

  constructor(readonly holiday: Holiday) { this.stay = STAY[holiday]; }

  /** Whether the shelf cat has a part in it, so it cannot be anywhere else. */
  static needsCat(holiday: Holiday): boolean { return ['goodfriday', 'independence', 'boxing'].includes(holiday); }

  /** The lamplighter is needed elsewhere, if they can still walk away. */
  hurry(): void {
    if (!CROSS[this.holiday] && this.holiday !== 'vappu' && this.holiday !== 'independence') {
      this.stay = Math.min(this.stay, Math.max(0, this.t - this.arrived));
    }
  }

  step(dt: number, hall: Hall): void {
    const before = this.t;
    this.t += dt;
    const cross = CROSS[this.holiday];
    this.arrived = cross ? 0 : (hall.half + 2 - hall.at) / PACE;
    const cue = this.arrived + CUE[this.holiday];
    if (before < cue && this.t >= cue) this.onCue();
    this.done = this.t > this.arrived + this.length(hall);
  }

  /** Seconds from arriving until nobody is left. */
  private length({ half, at, top }: Hall): number {
    const cross = CROSS[this.holiday];
    if (cross) return (2 * half + 16) / cross;
    if (this.holiday === 'vappu') return LIFT + Math.sqrt((top + 5) / 0.6);
    if (this.holiday === 'independence') return GUESTS * NEXT + (at + half + 6) / GUEST_PACE;
    return this.stay + (half + 3 - at) / this.leaving + (this.holiday === 'allsaints' ? 5 : 0);
  }

  private get leaving(): number { return this.holiday === 'midsummer' ? 8 : PACE; }

  /** How far the bottles float up at the moment, from 0 to 1. */
  get floating(): number {
    const u = this.t - this.arrived;
    return this.holiday === 'ascension' ? ease(clamp01(u / 1.6)) * (1 - ease(clamp01((u - STAY.ascension + 1.6) / 1.6))) : 0;
  }

  /** Drawn in units, from the middle of the shelf. */
  draw(g: CanvasRenderingContext2D, hall: Hall, now: number, caption: string): void {
    const { holiday } = this;
    const { half, at } = hall;
    const cross = CROSS[holiday];
    const u = this.t - this.arrived;
    const x = cross ? half + 6 - cross * this.t
      : u < 0 ? at - PACE * u
        : at + (holiday === 'vappu' || holiday === 'independence' ? 0 : Math.max(0, u - this.stay) * this.leaving);
    const out = !cross && u > this.stay && x > at;
    const walking = u < 0 || out;
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    this[holiday](new Pen(g), x, u, now, hall, {
      x, left: !out, stride: walking ? Math.sin(x * 5) : 0, hop: 0, mood: 'calm', hand: [0.3, -0.95],
    });
    g.restore();
    const show = cross ? 1 : clamp01(u / 0.4) * (1 - clamp01((u - Math.max(this.stay, 3.4)) / 0.4));
    if (show > 0.02) {
      const height = holiday === 'easter' ? 7.6 : holiday === 'vappu' ? 6.2 : holiday === 'newyear' ? 3.6 : 4.1;
      drawSign(g, caption, show, cross ? x : at, half - (cross ? x : at), height, false, half + (cross ? x : at));
    }
  }

  /** One rocket goes up. The other one does not. */
  private newyear(p: Pen, x: number, u: number, now: number, _: Hall, pose: Pose): void {
    const { g } = p;
    const rocket = (y: number, turn: number, lit: boolean): void => {
      g.save();
      g.translate(x - 1.5, y);
      g.rotate(turn);
      p.line('#c9ab78', 0.06, 0, 0, 0, -0.9);
      p.line('#c8372f', 0.26, 0, -0.9, 0, -1.35);
      p.shape('#f3cf4e', -0.17, -1.45, 0, -1.85, 0.17, -1.45);
      if (lit) for (let k = 0; k < 5; k++) p.dot(k % 2 ? '#ffdf8a' : '#ff9a4a', Math.sin(now * 40 + k * 2) * 0.12, 0.05 + k * 0.14, 0.12 - k * 0.018);
      g.restore();
    };
    const up = u - 1.3;
    if (u > 0 && up < 1) rocket(up > 0 ? -7 * up * up : 0, 0, up > -0.8);
    const boom = up - 1;
    if (boom > 0 && boom < 1.5) {
      for (let k = 0; k < 36; k++) {
        const a = (k / 18) * TAU + (k > 17 ? 0.17 : 0);
        const r = (k > 17 ? 1.7 : 3) * (1 - (1 - Math.min(1, boom)) ** 3);
        p.dot(HUES[k > 17 ? 2 : k % HUES.length], x - 1.5 + Math.cos(a) * r, -8 + Math.sin(a) * r + boom * boom * 0.7, 0.13 * (1 - boom / 1.5));
      }
    }
    const second = u - 3.8;
    if (second > 0 && u < this.stay + 1) {
      const flop = ease(clamp01((second - 1.3) / 0.4));
      rocket(-Math.sin(clamp01((second - 0.9) / 0.8) * Math.PI) * 0.7, -flop * 1.5, second < 1.3 && second > 0.4);
      if (second > 1.7) for (let k = 0; k < 4; k++) p.dot(`rgba(200,205,200,${0.4 * clamp01(3 - second)})`, x - 2.2 - k * 0.2, -0.4 - (second - 1.7) * (0.5 + k * 0.2), 0.16 + k * 0.05);
    }
    const lighting = (u > 0.3 && up < 0) || (second > 0 && second < 0.5);
    drawLamplighter(g, {
      ...pose, mood: second > 1.4 && u < this.stay ? 'smug' : 'calm', hop: boom > 0 && boom < 0.6 ? Math.sin((boom / 0.6) * Math.PI) * 0.3 : 0,
      hand: lighting ? [0.95, -0.6] : boom > 0 && boom < 1.4 ? [0.35, -2.1] : pose.hand,
    });
  }

  /** Christmas ends today: out goes the tree, and the hat turns green. */
  private epiphany(p: Pen, x: number, u: number, now: number, _: Hall, pose: Pose): void {
    const { g } = p;
    const shake = u > 0.8 && u < 1.9 ? Math.sin(u * 40) * 0.12 : 0;
    const bare = clamp01((u - 0.8) / 1.1);
    const side = pose.left ? 1 : -1;
    g.save();
    g.translate(x + side * 0.75, -0.55);
    g.scale(side, 1);
    g.rotate(1.15 + shake);
    p.line('#6b4a2c', 0.12, 0, 0.4, 0, -3);
    for (let k = 0; k < 5; k++) {
      const y = -0.2 - k * 0.55;
      const w = 0.95 - k * 0.16;
      for (const s of [-1, 1]) {
        p.line(bare > 0.5 ? '#7d6a45' : '#5d7a45', bare > 0.5 ? 0.06 : 0.24, 0, y - 0.3, s * w, y);
      }
    }
    p.dot('#f3cf4e', 0, -3.1, 0.17);
    g.restore();
    if (u > 0.8) for (let k = 0; k < 26; k++) {
      const fall = clamp01((u - 0.8 - (k % 7) * 0.12) / 0.6);
      if (fall) p.dot('#7d8a45', at(k) + this.place(x, u) + 1.6, -1.6 * (1 - fall * fall) - 0.05, 0.05);
    }
    const change = u - CUE.epiphany;
    drawLamplighter(g, { ...pose, hop: change > 0 && change < 0.4 ? Math.sin((change / 0.4) * Math.PI) * 0.35 : 0, hand: [-0.35, -0.9] }, change > 0 ? 'elf' : 'santa');
    if (change > 0 && change < 0.7) for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + now;
      p.dot(k % 2 ? '#7fc97a' : '#ffe2a3', x + Math.cos(a) * (0.4 + change), -2.15 + Math.sin(a) * (0.4 + change), 0.1 * (1 - change / 0.7));
    }
  }

  /** Where they stood, when they have already moved on. */
  private place(x: number, u: number): number { return x - Math.max(0, u - this.stay) * this.leaving; }

  /** In Finnish the day is Long Friday. */
  private goodfriday({ g, line }: Pen, x: number, _u: number, now: number): void {
    const long = 3.4;
    g.save();
    g.translate(x, 0);
    g.scale(-1, 1);
    line('#cf8a4e', 0.95, -long, -1.25, long, -1.25);
    for (let k = -long; k < long; k += 0.5) line('#a5642f', 0.09, k, -1.67, k + 0.06, -1.3);
    for (const side of [-1, 1]) {
      g.save();
      g.translate(side * long, 0);
      g.beginPath();
      g.rect(side < 0 ? -4 : 0, -5, 4, 6);
      g.clip();
      this.cat.drawStanding(g, now, 0, Math.sin(x * 4 + side) * 0.3, false);
      g.restore();
    }
    g.restore();
  }

  /** A little Easter witch on her broom. She has brought more eggs than she can hold. */
  private easter(p: Pen, x: number, _u: number, now: number, { half }: Hall): void {
    const { g } = p;
    const y = -4.6 + Math.sin(now * 2.2) * 0.35;
    for (let k = 0; k * 4 < 2 * half - 4; k++) {
      const ex = half - 4 - k * 4;
      const since = (ex - x) / CROSS.easter!;
      if (since < 0) continue;
      const fall = 0.75;
      const bounce = since < fall ? -4 * (1 - (since / fall) ** 2) : -Math.abs(Math.sin((since - fall) * 6)) * Math.exp(-(since - fall) * 3) * 1.2;
      drawEgg(p, ex, bounce, 0.6, HUES[k % HUES.length], since < fall ? since * 6 : Math.sin(since * 6) * Math.exp(-since) * 0.6);
    }
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(now * 2.2 + 1) * 0.08);
    p.line('#8a6238', 0.12, -1.6, 0.05, 1.3, 0.2);
    p.shape('#d3a36b', 1.2, 0.05, 2.3, -0.25, 2.2, 0.75, 1.2, 0.35);
    // Skirt, blouse, apron, and boots kicking
    for (const d of [0, 0.22]) p.line('#2a1a10', 0.17, 0.1 + d, 0.2, -0.05 + d, 0.75 + Math.sin(now * 6 + d * 9) * 0.1);
    p.shape('#a5482f', -0.15, -0.75, 0.4, -0.75, 0.85, 0.3, -0.4, 0.3);
    p.shape('#f0e2c2', -0.2, -0.5, 0.15, -0.5, 0.2, 0.25, -0.38, 0.25);
    p.line('#5b8fd9', 0.18, 0.1, -0.7, -0.6, -0.1);
    p.dot('#e9b98f', -0.62, -0.05, 0.1);
    // Willow twigs with feathers
    for (const [dx, dy, k] of [[-1.3, -1.3, 0], [-0.95, -1.5, 2], [-1.55, -0.95, 4]]) {
      p.line('#7a5a3a', 0.05, -0.62, -0.05, dx, dy);
      p.dot(HUES[k], dx, dy, 0.16);
      p.dot('#e8e6dc', (dx - 0.62) / 2, (dy - 0.05) / 2, 0.08);
    }
    p.dot('#c8372f', 0.12, -1.08, 0.4);
    p.dot('#e9b98f', 0.04, -1.05, 0.29);
    p.shape('#c8372f', 0.3, -0.85, 0.85, -0.7 + Math.sin(now * 9) * 0.1, 0.4, -1.1);
    p.dot('#20150e', -0.09, -1.1, 0.04);
    p.dot('#e58a78', -0.02, -0.95, 0.07);
    for (const [fx, fy] of [[-0.1, -0.98], [0.04, -0.9], [0.06, -1.02]]) p.dot('#a5642f', fx, fy, 0.022);
    g.restore();
  }

  /** An egg comes rolling, and somebody is at home. */
  private eastermonday(p: Pen, x: number, u: number, now: number, _: Hall): void {
    const { g } = p;
    const color = HUES[4];
    if (u < 0) {
      drawEgg(p, x, 0, 1, color, x * 1.4);
      return;
    }
    const nudge = u < HATCH ? Math.sin(u * 13) * 0.16 * (Math.sin(u * 3.2) > 0 ? 1 : 0) : 0;
    if (u < HATCH) {
      drawEgg(p, x, 0, 1, color, nudge);
      if (u > 1.4) p.line('#4a2a34', 0.05, x - 0.6, -0.95, x - 0.3, -1.1, x - 0.1, -0.88, x + 0.2, -1.08, x + 0.45, -0.9);
      return;
    }
    const out = u > this.stay;
    const up = ease(clamp01((u - HATCH) / 0.35));
    const spot = this.place(x, u);
    if (!out) {
      g.save();
      g.beginPath();
      g.rect(spot - 2, -0.85, 4, 1);
      g.clip();
      drawEgg(p, spot, 0, 1, color, 0);
      g.restore();
    }
    const hop = out ? Math.abs(Math.sin(u * 11)) * 0.2 : Math.max(0, Math.sin(u * 7)) * 0.15;
    g.save();
    g.beginPath();
    g.rect(x - 3, -5, 6, out ? 6 : 4.2);
    g.clip();
    g.translate(x, -hop - (out ? 0 : 0.45 * up));
    if (out) for (const d of [-0.13, 0.13]) p.line('#ee9b3a', 0.07, d, -0.25, d + Math.sin(u * 22) * d, 0);
    p.dot('#f7d95a', 0, -0.6, 0.46);
    p.dot('#f7d95a', out ? 0.12 : -0.05, -1.12, 0.33);
    const f = out ? 1 : -1;
    p.shape('#ee9b3a', f * 0.35, -1.2, f * 0.68, -1.08 + Math.sin(now * 14) * 0.04, f * 0.35, -1);
    p.dot('#20150e', f * 0.2, -1.2, 0.05);
    // The other half of the shell makes a good hat.
    p.shape(color, -0.38, -1.3, -0.24, -1.72, 0.02, -1.86, 0.28, -1.7, 0.4, -1.3, 0.2, -1.22, 0, -1.34, -0.2, -1.22);
    g.restore();
  }

  /** Too many balloons for the first of May. */
  private vappu(p: Pen, x: number, u: number, now: number, _: Hall, pose: Pose): void {
    const { g } = p;
    const up = 0.6 * Math.max(0, u - LIFT) ** 2;
    const sway = up ? Math.sin(u * 2) * 0.35 : 0;
    const kick = up ? Math.sin(u * 16) : 0;
    g.save();
    g.translate(sway, -up);
    HUES.forEach((color, k) => {
      const bx = x - 0.35 + (k - 2) * 0.62;
      const by = -4.1 - (k % 2) * 0.65 + Math.sin(now * 2 + k) * 0.08;
      p.line('rgba(244,239,228,.7)', 0.03, x - 0.3, -2.1, bx, by + 0.5);
      p.oval(color, bx, by, 0.42, 0.52);
      p.oval('rgba(255,255,255,.45)', bx - 0.14, by - 0.18, 0.08, 0.13);
    });
    // The shadow stays on the shelf.
    drawLamplighter(g, { ...pose, hand: [0.3, -2.1], stride: up ? kick : pose.stride, mood: up ? 'startled' : 'calm', wave: up > 2.5 ? Math.sin(u * 10) : undefined });
    g.restore();
  }

  /** The bottles rise by themselves; see `floating`. */
  private ascension({ g }: Pen, _x: number, u: number, _now: number, _: Hall, pose: Pose): void {
    const f = this.floating;
    drawLamplighter(g, { ...pose, mood: f > 0.05 ? 'startled' : 'calm', hand: f > 0.05 ? [0.45, -1.95 - Math.abs(Math.sin(u * 7)) * 0.2] : pose.hand, hop: f > 0.05 ? Math.abs(Math.sin(u * 7)) * 0.35 : 0 });
  }

  /** No sweetheart at Whitsun, none all summer, as they say. */
  private whitsun(p: Pen, x: number, u: number, now: number, _: Hall, pose: Pose): void {
    const { g } = p;
    const no = u > CUE.whitsun;
    const offer = ease(clamp01(u / 0.5)) * (no ? 0 : 1);
    const hand: [number, number] = [0.4 + offer * 0.45, -1.05 - offer * 0.25 + (no ? 0.4 : 0)];
    const drop = no ? 1 : 0;
    drawLamplighter(g, {
      ...pose, hand, bow: no ? 0.28 * ease(clamp01((u - CUE.whitsun) / 0.8)) : 0,
      front: () => {
        g.save();
        g.translate(hand[0], hand[1]);
        g.rotate(drop * 2.4);
        for (const [dx, dy, k] of [[-0.2, -0.55, 0], [0.05, -0.7, 2], [0.3, -0.52, 6]]) {
          p.line('#5d8a4a', 0.05, 0, 0.1, dx, dy);
          p.dot(LIQUIDS[k].hex, dx, dy, 0.17);
          p.dot('#f6eeda', dx, dy, 0.06);
        }
        g.restore();
      },
    });
    if (u > 0.7 && u < 4.6) {
      const grow = ease(clamp01((u - 0.7) / 0.5));
      const apart = clamp01((u - CUE.whitsun) / 1.8);
      for (const side of [-1, 1]) {
        g.save();
        g.translate(x - 1.5 + side * apart * 0.55, -2.9 + apart * apart * 2.6);
        g.rotate(side * apart * 0.9);
        const s = grow * (1 + (no ? 0 : Math.sin(now * 8) * 0.07));
        g.scale(s * side, s);
        g.globalAlpha = 1 - apart ** 3;
        g.fillStyle = '#e0455a';
        g.beginPath();
        g.moveTo(0, 0.55);
        g.bezierCurveTo(0.95, -0.05, 0.6, -0.75, 0, -0.3);
        if (no) for (const [zx, zy] of [[0.12, -0.1], [-0.08, 0.1], [0.1, 0.3]]) g.lineTo(zx * side, zy);
        g.fill();
        g.restore();
      }
    }
  }

  /** The most Finnish thing about Midsummer. */
  private midsummer(p: Pen, x: number, u: number, now: number, _: Hall, pose: Pose): void {
    const { g } = p;
    const slap = u > 0.6 && u < this.stay ? Math.floor(u * 2.6) % 3 : -1;
    const hands: [number, number][] = [[0.22, -1.62], [-0.1, -2.15], [0.12, -0.75]];
    const fleeing = u > this.stay;
    drawLamplighter(g, {
      ...pose, left: fleeing ? false : slap % 2 === 0 || slap < 0, mood: u > 0.6 ? 'startled' : 'calm',
      hand: slap < 0 ? pose.hand : hands[slap], wave: fleeing ? Math.sin(now * 20) : undefined,
      stride: fleeing ? Math.sin(u * 20) * 1.2 : pose.stride, hop: slap === 2 ? Math.abs(Math.sin(u * 14)) * 0.2 : 0,
    }, 'flowers');
    for (let k = 0; k < 9; k++) {
      const come = clamp01((u + 1) / 1.8);
      const a = now * (2.3 + (k % 4) * 0.5) + k * 2.1;
      const r = 0.55 + (k % 3) * 0.32 + (1 - come) * 7;
      const mx = x - (fleeing ? 0.7 : 0) + Math.cos(a) * r;
      const my = -1.75 + Math.sin(a * 1.3) * r * 0.65;
      if (!come) continue;
      p.oval('rgba(235,245,240,.55)', mx - 0.06, my - 0.13, 0.06, 0.15);
      p.oval('rgba(235,245,240,.55)', mx + 0.06, my - 0.13, 0.06, 0.15);
      p.oval('#a39a8e', mx, my, 0.14, 0.06);
      p.line('#a39a8e', 0.03, mx - 0.12, my, mx - 0.26, my + 0.07);
    }
  }

  /** Not a joke, this one: a candle for those who are missed. */
  private allsaints(p: Pen, _x: number, u: number, now: number, hall: Hall, pose: Pose): void {
    const { g } = p;
    const put = u > 1.2;
    const candle = (cx: number, cy: number, glow: number): void => {
      if (glow > 0) {
        const light = g.createRadialGradient(cx, cy - 0.9, 0, cx, cy - 0.9, 2.6);
        light.addColorStop(0, `rgba(255,190,100,${0.4 * glow})`);
        light.addColorStop(1, 'rgba(255,190,100,0)');
        g.fillStyle = light;
        g.fillRect(cx - 2.6, cy - 3.5, 5.2, 5.2);
      }
      p.shape('#f4efe4', cx - 0.2, cy - 0.65, cx + 0.2, cy - 0.65, cx + 0.2, cy, cx - 0.2, cy);
      if (glow > 0) {
        p.oval('#ffb347', cx, cy - 0.92, 0.1 * glow, (0.24 + Math.sin(now * 7) * 0.02) * glow);
        p.oval('#fff3c4', cx, cy - 0.86, 0.05 * glow, 0.12 * glow);
      }
    };
    const end = this.length(hall);
    if (put) candle(hall.at - 1.2, 0, ease(clamp01((u - 1.2) / 0.6)) * clamp01(end - u));
    const quiet = u > 2.2 && u < this.stay ? ease(clamp01((u - 2.2) / 0.8)) * (1 - ease(clamp01((u - this.stay + 0.6) / 0.6))) : 0;
    drawLamplighter(g, {
      ...pose, hand: put ? [0.22, -0.95] : u > 0 ? [0.42 + clamp01(u) * 0.3, -1.05 + clamp01(u) * 0.4] : [0.42, -1.05], bow: quiet * 0.22,
      front: put ? undefined : () => candle(u > 0 ? 0.42 + clamp01(u) * 0.3 : 0.42, u > 0 ? -1.05 + clamp01(u) * 0.4 : -1.05, 0),
    });
  }

  /** The reception at the palace, where everybody has to shake hands. */
  private independence(p: Pen, _x: number, u: number, now: number, { half, at }: Hall, pose: Pose): void {
    const { g } = p;
    if (u > 0) {
      // The flag, behind the host
      p.line('#d9c39a', 0.08, at + 1.15, 0, at + 1.15, -3.5);
      const wave = Math.sin(now * 3) * 0.06;
      p.shape('#f8f8f4', at + 1.2, -3.45, at + 2.9, -3.45 + wave, at + 2.9, -2.4 + wave, at + 1.2, -2.4);
      p.shape('#1f4e9c', at + 1.65, -3.44, at + 1.95, -3.43, at + 1.95, -2.4, at + 1.65, -2.4);
      p.shape('#1f4e9c', at + 1.2, -3.07, at + 2.9, -3.07 + wave, at + 2.9, -2.78 + wave, at + 1.2, -2.78);
    }
    let shaking = -1;
    // One after another they stop in front of the host, and go on across the shelf.
    for (let k = 0; k < GUESTS; k++) {
      const met = u - 0.6 - k * NEXT;
      const pass = met < 0 ? met : Math.max(0, met - SHAKE);
      // The cat is longer than the others.
      const x = at - (k ? 1.7 : 2.9) - pass * GUEST_PACE;
      if (x > half + 5) continue;
      if (met >= 0 && met < SHAKE) shaking = k;
      const still = met >= 0 && met < SHAKE;
      if (k === 0) {
        g.save();
        g.translate(x, 0);
        this.cat.drawStanding(g, now, still ? 0.12 : 0, still ? 0 : Math.sin(x * 3) * 0.35, !still);
        g.restore();
      } else if (k === 1) {
        g.save();
        g.translate(x - 0.3, 0);
        g.scale(-1.1, 1.1);
        drawSnail(g, ['#5f93a8', '#33596b'], 1, now, false);
        g.restore();
      } else {
        // Penguins do not stop.
        this.penguin.ride = 0;
        this.penguin.draw(g, [{ x: at - 1.7 - met * GUEST_PACE * 1.6, y: 0 }, { x: -1e4, y: 0 }], 0.95, now);
      }
    }
    const worn = u > GUESTS * NEXT;
    const pump = shaking >= 0 ? Math.sin(u * 15) * 0.16 : 0;
    const gone = u > this.length({ half, at, top: 0 }) - 0.5;
    if (gone) g.globalAlpha = clamp01((this.length({ half, at, top: 0 }) - u) * 2);
    drawLamplighter(g, {
      ...pose, left: true, bow: shaking === 1 ? 0.55 : 0,
      // Afterwards the hand goes on without them.
      hand: u < 0 ? pose.hand : [0.72, -1.05 + (worn ? Math.sin(u * 15) * 0.16 : pump)],
    }, 'tophat');
  }

  /** The softest present of all. */
  private christmas(p: Pen, x: number, u: number, now: number, _: Hall, pose: Pose): void {
    const { g } = p;
    const open = u - CUE.christmas;
    const bx = u < 0 ? x - 0.62 : this.place(x, u) - 1.6;
    const by = u < 0 ? -0.75 : -0.75 * (1 - clamp01(u / 0.4));
    p.shape('#c8372f', bx - 0.55, by - 0.85, bx + 0.55, by - 0.85, bx + 0.55, by, bx - 0.55, by);
    p.shape('#f3cf4e', bx - 0.1, by - 0.85, bx + 0.1, by - 0.85, bx + 0.1, by, bx - 0.1, by);
    const lid = clamp01(open / 0.4);
    g.save();
    g.translate(bx - lid * 0.95, by - 0.85 + lid * 0.85);
    g.rotate(-lid * 1.9);
    p.shape('#a82a24', -0.62, -0.2, 0.62, -0.2, 0.62, 0, -0.62, 0);
    p.oval('#f3cf4e', -0.17, -0.3, 0.17, 0.1);
    p.oval('#f3cf4e', 0.17, -0.3, 0.17, 0.1);
    g.restore();
    if (open > 0) {
      const up = ease(clamp01(open / 0.5));
      for (const d of [-0.3, 0.3]) {
        g.save();
        g.translate(bx + d * up, by - 0.8 - up * 1.15 + Math.sin(now * 3 + d) * 0.06);
        g.rotate(d * 0.5);
        p.line('#8f9aa6', 0.3, 0, -0.45, 0, 0.1, -0.28, 0.16);
        p.line('#c8372f', 0.3, 0, -0.42, 0, -0.38);
        p.line('#f4efe4', 0.31, 0, -0.18, 0, -0.14);
        g.restore();
      }
    }
    drawLamplighter(g, { ...pose, mood: open > 1 && u < this.stay ? 'smug' : 'calm', hop: open > 0 && open < 0.4 ? Math.sin((open / 0.4) * Math.PI) * 0.3 : 0, hand: open < 0 ? [0.5, -0.95] : pose.hand });
  }

  /** The traditional sleigh ride, with what horse power there is. */
  private boxing(p: Pen, x: number, _u: number, now: number): void {
    const { g } = p;
    const jolt = Math.abs(Math.sin(now * 9)) * 0.08;
    p.line('#7a4a2a', 0.07, x - 2.6, -1.15, x + 1.6, -0.85);
    g.save();
    g.translate(x - 3.2, -jolt * 1.5);
    g.save();
    this.cat.drawStanding(g, now, 0, Math.sin(now * 20) * 0.5, true);
    g.restore();
    // Antlers, against its will, and a red nose
    for (const s of [-1, 1]) {
      p.line('#8a6238', 0.1, -1.3 + s * 0.25, -2.35, -1.3 + s * 0.42, -2.95, -1.3 + s * 0.75, -3.15);
      p.line('#8a6238', 0.08, -1.3 + s * 0.42, -2.9, -1.3 + s * 0.25, -3.2);
    }
    p.dot('#e0352c', -1.3, -1.65, 0.11);
    g.restore();
    g.save();
    g.translate(x + 2.6, -jolt);
    drawLamplighter(g, { x: 0.15, left: true, stride: 0, hop: 0.12, mood: 'calm', sit: true, hand: [0.75, -1.15], wave: Math.sin(now * 8) });
    g.fillStyle = '#a82a24';
    g.beginPath();
    g.moveTo(-1.25, -1.05);
    g.quadraticCurveTo(-1, -0.6, -0.4, -0.72);
    g.lineTo(0.75, -0.72);
    g.quadraticCurveTo(0.95, -1.4, 1.35, -1.45);
    g.quadraticCurveTo(1.3, -0.5, 0.95, -0.28);
    g.lineTo(-0.9, -0.28);
    g.quadraticCurveTo(-1.3, -0.5, -1.25, -1.05);
    g.fill();
    g.strokeStyle = '#d8a657';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(1.2, -0.04);
    g.lineTo(-1.15, -0.04);
    g.quadraticCurveTo(-1.6, -0.1, -1.5, -0.55);
    g.stroke();
    for (const d of [-0.6, 0.6]) p.line('#d8a657', 0.07, d, -0.28, d, -0.05);
    g.restore();
    for (let k = 0; k < 9; k++) {
      const u = (now * 1.9 + k / 9) % 1;
      p.dot(`rgba(236,247,252,${0.8 * (1 - u)})`, x + 3.8 + u * 2, -0.1 - Math.sin(u * Math.PI) * (0.3 + (k % 3) * 0.22), 0.1);
    }
  }
}

/** Where needle number k falls. */
const at = (k: number): number => ((k * 7) % 13) * 0.2 - 1.2;

function drawEgg(p: Pen, x: number, y: number, size: number, color: string, turn: number): void {
  const { g } = p;
  g.save();
  g.translate(x, y - 0.8 * size);
  g.rotate(turn);
  g.scale(size, size);
  g.beginPath();
  g.moveTo(0, -1);
  g.bezierCurveTo(0.95, -0.9, 0.95, 0.8, 0, 0.8);
  g.bezierCurveTo(-0.95, 0.8, -0.95, -0.9, 0, -1);
  g.fillStyle = color;
  g.fill();
  g.clip();
  p.line('#f6eeda', 0.13, -1, -0.25, -0.6, -0.05, -0.2, -0.25, 0.2, -0.05, 0.6, -0.25, 1, -0.05);
  for (let k = -2; k < 3; k++) p.dot('#f3cf4e', k * 0.36, 0.3, 0.1);
  g.restore();
}

class Pen {
  constructor(readonly g: CanvasRenderingContext2D) {}

  readonly line = (color: string, width: number, ...pts: number[]): void => {
    const { g } = this;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
    g.stroke();
  };

  shape(color: string, ...pts: number[]): void {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
    g.fill();
  }

  oval(color: string, x: number, y: number, rx: number, ry: number): void {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
    g.fill();
  }

  dot(color: string, x: number, y: number, r: number): void { this.oval(color, x, y, r, r); }
}
