/** The pile of books on wide screens, and the bookworm who would like some quiet. */
import type { Place } from './candle';

/** Width, height, colour and how far off centre, from the bottom up. */
const PILE: [number, number, string, number][] = [
  [5.6, 1.05, '#54302c', 0], [5, 0.85, '#2f4a45', 0.25], [4.3, 0.95, '#6a5230', -0.2],
];
const TOP = 2;
/** Height of the pile without its top book. */
const LOW = 1.9;
/** The right-hand edge of the top book, and how high its middle is: where a paw would go. */
export const TOP_EDGE = 1.95;
export const TOP_Y = -2.37;
/** How far the book can be pushed before it is thrown off. */
export const PUSH = 1.4;
const UP_FOR = 2.4;
/** Clicks in a row before the sign comes out, and seconds until they are forgiven. */
const SIGN_AT = 4;
const FORGIVE = 8;
const RETURN = 2.2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Books {
  /** Written on the bookworm's sign. */
  shh = 'Shh!';
  /** How far the cat has pushed the top book. */
  push = 0;
  /** The top book in the air, seen from its place on the pile. */
  fall: { x: number; y: number; vx: number; vy: number; turn: number } | null = null;
  gone = false;
  /** Seconds into bringing the top book back, or -1. */
  private back = -1;
  private away = 0;
  private up = 0;
  private stay = 0;
  private clicks = 0;
  private since = 0;
  private shake = 0;

  get hasTop(): boolean { return !this.fall && !this.gone && this.back < 0; }
  get sign(): boolean { return this.clicks >= SIGN_AT; }

  isAt(place: Place, x: number, y: number): boolean {
    return Math.abs(x - place.x) < 2.9 * place.s && y < place.y && y > place.y - 3.1 * place.s;
  }

  /** Returns whether the bookworm has had enough and holds up the sign. */
  poke(): boolean {
    this.clicks++;
    this.since = 0;
    this.stay = UP_FOR;
    this.shake = 1;
    return this.sign;
  }

  /** Off the edge it goes. */
  knock(): void {
    if (this.hasTop) this.fall = { x: -this.push, y: 0, vx: -4.5, vy: 0, turn: 0 };
    this.push = 0;
  }

  /** The book is brought back once nobody is there to push it down again. */
  step(dt: number, alone: boolean): void {
    this.since += dt;
    this.stay -= dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.up += ((this.stay > 0 && this.back < 0 ? 1 : 0) - this.up) * (1 - Math.exp(-dt * 9));
    if (this.since > FORGIVE) this.clicks = 0;
    const f = this.fall;
    if (f) {
      f.x += f.vx * dt;
      // Past the edge of the book below, it tips over.
      if (f.x < -2.05) {
        f.vy += 34 * dt;
        f.y += f.vy * dt;
        f.turn -= 3.4 * dt;
      }
      if (f.y > 40) {
        this.fall = null;
        this.gone = true;
        this.away = 0;
      }
    } else if (this.gone) {
      this.away += dt;
      if (alone && this.away > 3 && this.stay < -0.5) {
        this.gone = false;
        this.back = 0;
      }
    } else if (this.back >= 0) {
      this.back += dt;
      if (this.back > RETURN) this.back = -1;
    }
  }

  draw(g: CanvasRenderingContext2D, place: Place, now: number, still: boolean): void {
    g.save();
    g.translate(place.x, place.y);
    g.scale(place.s, place.s);
    const pile = this.hasTop ? LOW + 0.95 : LOW;
    if (this.back >= 0) {
      // Up from behind the pile with the book on its head, then down again without it.
      const k = this.back / RETURN;
      const lift = -1.1 + 2 * ease(clamp01(k / 0.45)) - 0.9 * ease(clamp01((k - 0.6) / 0.2));
      const head = Math.min(-LOW - lift + 0.38, -LOW + 0.5) + 1.4 * ease(clamp01((k - 0.6) / 0.3));
      this.drawWorm(g, head, 0, now, still);
      this.drawBook(g, TOP, 0, -LOW - lift, 0);
    } else if (this.up > 0.02) {
      const wag = still ? 0 : Math.sin(this.shake * 22) * this.shake * 0.13;
      this.drawWorm(g, -pile + 0.5 - 1.3 * this.up, wag, now, still);
    }
    this.drawBook(g, 0, 0, 0, 0);
    this.drawBook(g, 1, 0, -PILE[0][1], 0);
    if (this.hasTop) this.drawBook(g, TOP, -this.push, -LOW, 0);
    if (this.fall) this.drawBook(g, TOP, this.fall.x, -LOW + this.fall.y, this.fall.turn);
    g.restore();
  }

  private drawBook(g: CanvasRenderingContext2D, i: number, dx: number, y: number, turn: number): void {
    const [w, h, color, off] = PILE[i];
    g.save();
    g.translate(off + dx, y - h / 2);
    g.rotate(turn);
    g.translate(-w / 2, -h / 2);
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(0, 0, w, h - 0.03, [0.3, 0.07, 0.07, 0.3]);
    g.fill();
    g.fillStyle = 'rgba(255,214,150,.28)';
    for (const band of [0.5, 0.75, w - 0.9]) g.fillRect(band, 0, 0.07, h - 0.03);
    g.fillStyle = 'rgba(255,220,170,.14)';
    g.fillRect(0.07, 0, w - 0.14, 0.05);
    g.restore();
  }

  private drawWorm(g: CanvasRenderingContext2D, y: number, wag: number, now: number, still: boolean): void {
    const sway = still ? 0 : Math.sin(now * 2.2) * 0.05;
    const x = wag + sway;
    g.save();
    // Only what is above the pile, or it would show through the gaps between the books.
    g.beginPath();
    g.rect(-9, -20, 18, 20 - (this.hasTop ? LOW + 0.9 : LOW - 0.05));
    g.clip();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (this.sign) {
      g.strokeStyle = '#8a6238';
      g.lineWidth = 0.1;
      g.beginPath();
      g.moveTo(0.95, y + 1.7);
      g.lineTo(1.35, y - 0.2);
      g.stroke();
      g.save();
      g.translate(1.5, y - 0.45);
      g.rotate(0.1 + wag * 0.3);
      g.fillStyle = '#e9d6a8';
      g.beginPath();
      g.roundRect(-0.95, -0.48, 1.9, 0.96, 0.08);
      g.fill();
      g.fillStyle = '#2c1d12';
      g.scale(0.05, 0.05);
      g.font = "400 15px 'IM Fell English', Georgia, serif";
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(this.shh, 0, 1);
      g.restore();
    }
    const body = (color: string, width: number): void => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(-0.1, y + 2);
      g.quadraticCurveTo(0.22 - sway, y + 0.9, x, y);
      g.stroke();
    };
    body('#a9c26a', 0.62);
    g.setLineDash([0.05, 0.3]);
    g.lineCap = 'butt';
    body('#87a04c', 0.6);
    g.setLineDash([]);
    g.lineCap = 'round';

    g.translate(x, y);
    g.fillStyle = '#b8d077';
    g.beginPath();
    g.arc(0, 0, 0.42, 0, Math.PI * 2);
    g.fill();
    for (const side of [-1, 1]) {
      g.fillStyle = 'rgba(244,250,240,.92)';
      g.strokeStyle = '#3b2716';
      g.lineWidth = 0.055;
      g.beginPath();
      g.arc(side * 0.2, -0.04, 0.17, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#20150e';
      g.beginPath();
      g.arc(side * 0.2 + 0.02, -0.01, 0.055, 0, Math.PI * 2);
      g.fill();
      // Cross eyebrows
      g.beginPath();
      g.moveTo(side * 0.36, -0.33);
      g.lineTo(side * 0.1, -0.23);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0.33, 0.1, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
    g.restore();
  }
}
