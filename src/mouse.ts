/** A mouse who needs the bookworm's bookmark more than the bookworm does. It pays in cheese. */

/** Where it stands, to the left of the middle of the books. */
export const BY_RIBBON = -3.55;
/** Room it needs between the middle of the books and the side of the screen, in units. */
export const HOLE = 5;
const RUN = 4.5;
const FLEE = 9;
/** Seconds: a look around, until the ribbon comes loose, and until the cheese is in its place. */
const SNIFF = 0.9;
const TUG = 2.4;
const PAY = 3.2;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export class Mouse {
  phase: 'away' | 'in' | 'work' | 'out' = 'away';
  /** Distance to the right of its place; never more than 0. */
  x = 0;
  hasRibbon = false;
  onTake: () => void = () => {};
  /** The deal is done: cheese for the ribbon. */
  onPay: () => void = () => {};
  private t = 0;
  private paid = false;

  get here(): boolean { return this.phase !== 'away'; }

  start(edge: number): void {
    if (this.here) return;
    this.x = -edge;
    this.hasRibbon = this.paid = false;
    this.phase = 'in';
  }

  /** `seen` is when the player is back; `edge` is how far the side of the screen is. */
  step(dt: number, seen: boolean, edge: number): void {
    if (!this.here) return;
    this.t += dt;
    const flee = (): void => { this.phase = 'out'; };
    if (this.phase === 'in') {
      this.x = Math.min(0, this.x + RUN * dt);
      if (seen) flee();
      else if (!this.x) {
        this.phase = 'work';
        this.t = 0;
      }
    } else if (this.phase === 'work') {
      if (this.t > TUG && !this.hasRibbon) {
        this.hasRibbon = true;
        this.onTake();
      }
      // An honest mouse: once it has the ribbon, it always pays.
      if (this.hasRibbon && !this.paid && (seen || this.t > PAY)) {
        this.paid = true;
        this.onPay();
      }
      if (seen || this.t > PAY + 0.4) flee();
    } else {
      this.x -= FLEE * dt;
      if (this.x < -edge) this.phase = 'away';
    }
  }

  /** Drawn in units, from the place where it stands, facing right. */
  draw(g: CanvasRenderingContext2D): void {
    if (!this.here) return;
    const { t, phase } = this;
    const running = phase !== 'work';
    const reach = running ? 0 : clamp01((t - SNIFF) / 0.35);
    const tug = reach && !this.hasRibbon ? Math.sin(t * 22) * 0.08 : 0;
    const left = phase === 'out' || (!running && t < SNIFF && t > SNIFF * 0.45);
    const blob = (color: string, x: number, y: number, rx: number, ry = rx, turn = 0): void => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, rx, ry, turn, 0, TAU);
      g.fill();
    };
    g.save();
    g.translate(this.x + tug, 0);
    if (left) g.scale(-1, 1);
    g.lineCap = 'round';
    blob('rgba(0,0,0,.3)', 0, 0, 0.7, 0.06);
    g.strokeStyle = '#d9a0a0';
    g.lineWidth = 0.08;
    g.beginPath();
    g.moveTo(-0.45, -0.2);
    g.bezierCurveTo(-0.9, -0.1, -1, -0.6 + Math.sin(t * 9) * 0.1, -1.4, -0.35);
    g.stroke();
    const step = running ? Math.sin(t * 32) * 0.17 : 0;
    for (const [x, d] of [[-0.3, step], [0.25, -step]]) if (x < 0 || reach < 0.5) blob('#d9a0a0', x + d, -0.05, 0.13, 0.06);
    // Up on its hind legs to reach
    g.translate(-0.3, -0.2);
    g.rotate(-reach * 0.95);
    g.translate(0.3, 0.2);
    blob('#9a918b', 0, -0.36, 0.56, 0.34);
    blob('#9a918b', 0.58, -0.5, 0.32, 0.25, 0.2);
    for (const [x, y] of [[0.38, -0.78], [0.55, -0.8]]) {
      blob('#857b75', x, y, 0.2);
      blob('#d9a0a0', x, y, 0.12);
    }
    blob('#20150e', 0.68, -0.56, 0.045);
    blob('#d9808a', 0.9, -0.46, 0.055);
    if (reach > 0.3) {
      g.strokeStyle = '#857b75';
      g.lineWidth = 0.1;
      g.beginPath();
      g.moveTo(0.3, -0.25);
      g.lineTo(0.75, -0.2);
      g.stroke();
    }
    if (this.hasRibbon) {
      g.strokeStyle = '#c8372f';
      g.lineWidth = 0.17;
      g.beginPath();
      g.moveTo(0.86, -0.4);
      g.quadraticCurveTo(0.2, -1 - Math.sin(t * 14) * 0.08, -0.7, -0.75 + Math.sin(t * 14) * 0.15);
      g.stroke();
    }
    g.restore();
  }
}
