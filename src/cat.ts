/** The shelf cat: strolls in when the game is left alone, and leaves when the player is back. */
import { type Place } from './candle';
import { PUSH, TOP_EDGE, TOP_Y } from './books';
import { tint } from './palette';

/** Seconds without any input before it comes. */
export const LONELY = 60;
/** How often it goes for the book first. */
const NAUGHTY = 0.35;
const WALK = 2.3;
const LEAVE = 5.5;
/** Where it sits, to the right of the middle of the books. */
export const BY_BOOKS = 4;
/** In the nudge: seconds until the paw goes out, until the book is at the edge, and until it curls up. */
const AIM = 1.4;
const SHOVE = 5.2;
const PLEASED = 7;
const STRETCH = 1.2;
/** How often it prefers the warmth of the candle, and where it lies there, to the right of the flame. */
const COLD = 0.4;
export const BY_CANDLE = 2.9;
/** Asleep by the candle: seconds until the tail goes up, and until it sweeps through the flame. */
const TAIL_UP = 6;
const SWISH = 9;
/** Seconds before it dares to come back after a chase. */
const REST = 12;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);
const FUR = '#cf8a4e';
const DARK_FUR = '#a5642f';
const PALE_FUR = '#f0d3ac';
const INK = '#20150e';

export class Cat {
  phase: 'away' | 'in' | 'nudge' | 'sleep' | 'stretch' | 'out' | 'chase' = 'away';
  /** By the candle everything is the other way round: it comes from the right and faces left. */
  spot: 'books' | 'candle' = 'books';
  /** One eye open, because something is coming. */
  peek = false;
  /** Lets out a breath through the nose: not worth getting up for. */
  sigh = false;
  private fur = FUR;
  private dark = DARK_FUR;
  private pale = PALE_FUR;
  onSwish: () => void = () => {};
  /** Distance to the right of its place, in units. */
  x = 0;
  /** How far it has pushed the book. */
  push = 0;
  onKnock: () => void = () => {};
  onStretch: () => void = () => {};
  private t = 0;
  private knocked = false;
  private swished = false;
  private rest = 0;
  private hunt = { dir: 1, speed: 0, far: 0 };

  /** Seconds asleep. */
  get slept(): number { return this.phase === 'sleep' ? this.t : 0; }

  /** After the penguin, until both are `far` away. */
  chase(dir: 1 | -1, speed: number, far: number): void {
    this.hunt = { dir, speed, far };
    this.peek = false;
    this.to('chase');
  }

  /** A new colour, all over. */
  dye(color: string): void {
    this.fur = color;
    this.dark = tint(color, -0.35);
    this.pale = tint(color, 0.55);
  }

  /** Gone at once, for the show. */
  vanish(): void { this.to('away'); }

  private to(phase: Cat['phase']): void {
    this.phase = phase;
    this.t = 0;
  }

  /** `candleEdge` is given while the candle is worth lying beside, and is how far off the right side of the screen is.
   *  `quiet` is how long the player has been still, `edge` how far off the left side of the screen is. */
  step(dt: number, quiet: number, edge: number, book: boolean, still: boolean, candleEdge?: number): void {
    this.t += dt;
    this.rest -= dt;
    if (this.spot === 'candle' && candleEdge !== undefined) edge = candleEdge;
    const back = quiet < 0.5;
    if (this.phase !== 'nudge' || this.knocked) this.push = Math.max(0, this.push - dt * 3);
    switch (this.phase) {
      case 'away':
        if (quiet > LONELY && this.rest <= 0) {
          this.spot = candleEdge !== undefined && Math.random() < COLD ? 'candle' : 'books';
          this.swished = false;
          this.x = still ? 0 : -(this.spot === 'candle' ? candleEdge! : edge);
          this.knocked = false;
          this.to('in');
        }
        break;
      case 'in':
        this.x = Math.min(0, this.x + WALK * dt);
        if (back) this.to('out');
        else if (this.x === 0) this.to(this.spot === 'books' && book && !still && Math.random() < NAUGHTY ? 'nudge' : 'sleep');
        break;
      case 'nudge':
        if (back) this.to('stretch');
        else if (!this.knocked) {
          // In two goes, with a long look in between.
          const k = clamp01((this.t - AIM) / (SHOVE - AIM));
          this.push = PUSH * (0.45 * ease(clamp01(k / 0.35)) + 0.55 * ease(clamp01((k - 0.7) / 0.3)));
          if (k === 1) {
            this.knocked = true;
            this.push = 0;
            this.onKnock();
          }
        } else if (this.t > PLEASED) this.to('sleep');
        break;
      case 'chase':
        this.x += this.hunt.dir * this.hunt.speed * dt;
        if (Math.abs(this.x) > this.hunt.far) {
          this.rest = REST;
          this.to('away');
        }
        break;
      case 'sleep':
        if (this.spot === 'candle' && !still && !this.swished && this.t > SWISH) {
          this.swished = true;
          this.onSwish();
        }
        if (back) {
          this.to('stretch');
          this.onStretch();
        }
        break;
      case 'stretch':
        if (this.t > STRETCH) this.to('out');
        break;
      case 'out':
        this.x -= LEAVE * dt;
        if (still || this.x < -edge) this.to('away');
    }
  }

  draw(g: CanvasRenderingContext2D, place: Place, now: number, still: boolean): void {
    if (this.phase === 'away') return;
    const t = still ? 0 : now;
    g.save();
    g.translate(place.x, place.y);
    g.scale(place.s, place.s);
    if (this.spot === 'candle') g.scale(-1, 1);
    g.translate(this.x, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(0, 0, 1.5, 0.1, 0, 0, TAU);
    g.fill();
    if (this.phase === 'sleep') this.drawAsleep(g, t);
    else if (this.phase === 'nudge') this.drawSitting(g, t);
    else if (this.phase === 'chase') this.drawStanding(g, t, 0, Math.sin(this.t * 24) * 0.55, this.hunt.dir < 0);
    else {
      const leaving = this.phase === 'out';
      const stretching = this.phase === 'stretch';
      const bow = stretching ? Math.sin(clamp01(this.t / STRETCH) * Math.PI) : 0;
      this.drawStanding(g, t, bow, stretching ? 0 : Math.sin(this.x * (leaving ? 3 : 4)) * 0.3, leaving);
    }
    g.restore();
  }

  private line(g: CanvasRenderingContext2D, color: string, width: number, ...p: number[]): void {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    else if (p.length === 8) g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
    else g.lineTo(p[2], p[3]);
    g.stroke();
  }

  private blob(g: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, turn, 0, TAU);
    g.fill();
  }

  /** The face, turned to the player. */
  private drawHead(g: CanvasRenderingContext2D, x: number, y: number, eyes: 'shut' | 'open' | 'wide' | 'one', turn = 0): void {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    for (const side of [-1, 1]) {
      g.fillStyle = this.fur;
      g.beginPath();
      g.moveTo(side * 0.5, -0.12);
      g.lineTo(side * 0.46, -0.74);
      g.lineTo(side * 0.08, -0.4);
      g.fill();
      g.fillStyle = '#e8a890';
      g.beginPath();
      g.moveTo(side * 0.42, -0.3);
      g.lineTo(side * 0.41, -0.58);
      g.lineTo(side * 0.22, -0.4);
      g.fill();
    }
    this.blob(g, this.fur, 0, 0, 0.56, 0.47);
    this.blob(g, this.pale, 0, 0.2, 0.27, 0.19);
    for (const dx of [-0.13, 0, 0.13]) this.line(g, this.dark, 0.06, dx, -0.42, dx * 0.9, -0.27);
    for (const side of [-1, 1]) {
      if (eyes === 'shut' || (eyes === 'one' && side < 0)) this.line(g, INK, 0.045, side * 0.32, -0.02, side * 0.22, 0.06, side * 0.12, -0.02);
      else {
        this.blob(g, '#dfe58a', side * 0.23, -0.03, 0.115, eyes === 'wide' ? 0.13 : 0.08);
        this.blob(g, INK, side * 0.23, -0.03, eyes === 'wide' ? 0.07 : 0.035, eyes === 'wide' ? 0.1 : 0.075);
      }
      this.line(g, 'rgba(255,246,228,.6)', 0.025, side * 0.24, 0.17, side * 0.72, 0.1);
      this.line(g, 'rgba(255,246,228,.6)', 0.025, side * 0.24, 0.22, side * 0.7, 0.26);
      this.line(g, INK, 0.035, 0, 0.2, side * 0.05, 0.28, side * 0.13, 0.25);
    }
    this.blob(g, '#c9705f', 0, 0.15, 0.06, 0.045);
    g.restore();
  }

  private drawAsleep(g: CanvasRenderingContext2D, t: number): void {
    const breath = Math.sin(t * 1.7) * 0.03;
    this.blob(g, this.fur, 0.1, -0.68 - breath / 2, 1.38, 0.7 + breath);
    for (const x of [-0.05, 0.35, 0.75]) this.line(g, this.dark, 0.1, x, -1.32 + Math.abs(x - 0.1) * 0.12 - breath, x + 0.14, -1.1, x + 0.08, -0.85);
    if (this.spot === 'candle' && this.t > TAIL_UP && this.t < SWISH + 1.2) this.drawTail(g, t);
    else this.line(g, this.dark, 0.33, 1.3, -0.5, 1.3, -0.1, 0.5, -0.17, -0.25, -0.18);
    this.drawHead(g, -0.85, -0.56, this.peek ? 'one' : 'shut', -0.12);
    if (this.sigh) {
      const u = (t % 1.6) / 1.6;
      for (const dy of [-0.09, 0.12]) this.blob(g, `rgba(240,246,240,${0.7 * Math.sin(u * Math.PI)})`, -1.45 - u * 0.6, -0.36 + dy, 0.12 + u * 0.12, 0.09 + u * 0.08);
      return;
    }
    g.fillStyle = 'rgba(255,240,205,.85)';
    g.textAlign = 'center';
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.28 + k / 3) % 1;
      g.save();
      g.globalAlpha = Math.sin(u * Math.PI) * 0.85;
      g.translate(-0.7 + u * 0.9 + Math.sin(u * 6) * 0.12, -1.35 - u * 1.5);
      g.scale(0.03 + u * 0.025, 0.03 + u * 0.025);
      g.font = "400 15px 'IM Fell English', Georgia, serif";
      g.fillText('z', 0, 0);
      g.restore();
    }
  }

  /** Rising in its sleep, swaying, and then right through the flame. */
  private drawTail(g: CanvasRenderingContext2D, t: number): void {
    const up = ease(clamp01((this.t - TAIL_UP) / 1.8)) * (1 - ease(clamp01((this.t - SWISH - 0.25) / 0.6)));
    const sweep = ease(clamp01((this.t - SWISH + 0.35) / 0.5));
    const sway = Math.sin(t * 3) * 0.22 * (1 - sweep);
    const x = 1.3 + (0.35 + sway + sweep * 1.75) * up;
    const y = -0.4 - 3.9 * up;
    this.line(g, this.dark, 0.3, 1.15, -0.5, 1.9, -0.9 - up, 0.9 - sway, -1.2 - 2 * up, x, y);
    // A little singed
    if (sweep === 1) this.blob(g, '#2a1a10', x, y, 0.17, 0.17);
  }

  /** Sitting by the books, with one paw busy and both eyes on the player. */
  private drawSitting(g: CanvasRenderingContext2D, t: number): void {
    const lean = -0.45 * clamp01(this.push / PUSH);
    this.line(g, this.dark, 0.3, 0.7, -0.2, 1.7, -0.1, 1.7, -0.9 + Math.sin(t * 2.6) * 0.18, 1.45, -1.3);
    g.fillStyle = this.fur;
    g.beginPath();
    g.moveTo(-0.62, 0);
    g.bezierCurveTo(-0.75, -0.9, -0.55 + lean, -1.5, -0.3 + lean, -1.9);
    g.lineTo(0.35 + lean, -1.9);
    g.bezierCurveTo(0.8 + lean * 0.5, -1.4, 1.1, -0.5, 0.95, 0);
    g.fill();
    this.blob(g, this.pale, -0.12 + lean * 0.7, -1.15, 0.26, 0.5);
    this.blob(g, this.pale, 0.1, -0.1, 0.3, 0.13);
    for (const y of [-1.3, -1, -0.7]) this.line(g, this.dark, 0.09, 0.5 + (y + 1.3) * 0.3, y, 0.75 + (y + 1.3) * 0.35, y + 0.06);
    const out = this.knocked ? 1 - ease(clamp01((this.t - SHOVE) / 0.5)) : ease(clamp01((this.t - 0.6) / (AIM - 0.6)));
    // The paw rests on the edge of the book, or on the shelf.
    const reach = TOP_EDGE - BY_BOOKS - (this.knocked ? PUSH + 0.3 : this.push);
    const px = -0.4 + (reach + 0.4) * out;
    const py = -0.1 + (TOP_Y + 0.1) * out;
    this.line(g, this.fur, 0.32, -0.32 + lean, -1.35, (px - 0.5) / 2, (py - 1.35) / 2 + 0.35 * out, px, py);
    this.blob(g, this.pale, px, py, 0.2, 0.17);
    this.drawHead(g, 0.02 + lean, -2.2, this.t < AIM || this.knocked ? 'open' : 'wide', 0.05);
  }

  /** On all fours. A `bow` puts the front end down and the back end up; `gait` swings the legs. */
  drawStanding(g: CanvasRenderingContext2D, t: number, bow: number, gait: number, left: boolean): void {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.scale(left ? -1 : 1, 1);
    const front = -1.25 + bow * 0.7;
    const rear = -1.25 - bow * 0.12;
    this.line(g, this.dark, 0.24, -1.05, rear, -1.7, rear - 0.1, -1.55, -2.1, -1.8 + Math.sin(t * 3) * 0.12, -2.5);
    for (const [x, y, swing] of [[-0.85, rear, gait], [0.75, front, -gait]]) {
      this.line(g, this.dark, 0.28, x, y, x + swing + (x > 0 ? bow * 0.8 : 0), -0.14);
    }
    g.strokeStyle = this.fur;
    g.lineWidth = 0.95;
    g.beginPath();
    g.moveTo(-0.7, rear);
    g.quadraticCurveTo(0, (front + rear) / 2 + bow * 0.2, 0.7, front);
    g.stroke();
    for (const [x, y, swing] of [[-0.7, rear, -gait], [0.9, front, gait]]) {
      const foot = x + swing + (x > 0 ? bow * 0.9 : 0);
      this.line(g, this.fur, 0.3, x, y, foot, -0.15);
      this.blob(g, this.pale, foot + 0.06, -0.12, 0.2, 0.12);
    }
    for (const x of [-0.6, -0.2, 0.2]) {
      const y = rear + (front - rear) * ((x + 0.7) / 1.4);
      this.line(g, this.dark, 0.09, x, y - 0.42, x + 0.06, y - 0.05);
    }
    this.drawHead(g, 1.3, front - 0.55, bow > 0.3 ? 'shut' : 'open');
  }
}
