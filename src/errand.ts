/** Now and then a cork misses its bottle, and the lamplighter has to run for another. */
import { drawLamplighter } from './lamplighter';

/** How often a cork gets away. */
export const CLUMSY = 0.06;
const ROLL = 2.4;
const RUN = 1.9;
/** Seconds: winding up, and until the new cork lands. */
const WIND = 0.35;
const FITTED = 0.95;
const LEAVE = 1.5;
const RADIUS = 0.42;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The cork in units of the bottle, with its top edge at y. */
export function drawCork(g: CanvasRenderingContext2D, y: number): void {
  const body = g.createLinearGradient(-0.6, 0, 0.6, 0);
  body.addColorStop(0, '#8a5f38');
  body.addColorStop(0.35, '#d3a36b');
  body.addColorStop(1, '#7c5230');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(-0.62, y);
  g.lineTo(0.62, y);
  g.lineTo(0.53, y + 0.95);
  g.lineTo(-0.53, y + 0.95);
  g.fill();
  g.fillStyle = 'rgba(255,236,200,.45)';
  g.fillRect(-0.62, y, 1.24, 0.09);
}

/** All distances are in units of the bottle, from the middle of its foot. */
export class Errand {
  phase: 'roll' | 'come' | 'throw' | 'leave' | 'done' = 'roll';
  fitted = false;
  onBounce: () => void = () => {};
  onFitted: () => void = () => {};
  private t = 0;
  private x = 0;
  private y: number;
  private vy = -7;
  private turn = 0;
  private person = 0;

  /** The cork leaves towards `side`, and help comes from there. `mouth` is where the bottle opens. */
  constructor(readonly bottle: number, readonly side: 1 | -1, private mouth: number) { this.y = mouth - 0.6; }

  /** `edge` is how far the side of the screen is, and `size` how big a person is beside a bottle. */
  step(dt: number, edge: number, size: number): void {
    this.t += dt;
    const stand = 1.5 + size;
    const next = (phase: Errand['phase']): void => {
      this.phase = phase;
      this.t = 0;
    };
    if (this.phase === 'roll') {
      const v = edge / ROLL;
      this.x += v * dt;
      this.turn += (v / 0.55) * dt;
      this.vy += 34 * dt;
      this.y += this.vy * dt;
      if (this.y > -RADIUS) {
        this.y = -RADIUS;
        if (this.vy > 4) this.onBounce();
        this.vy = this.vy > 4 ? this.vy * -0.45 : 0;
      }
      if (this.x > edge) {
        this.person = edge;
        next('come');
      }
    } else if (this.phase === 'come' && this.t > 0.4) {
      this.person = Math.max(stand, this.person - (edge / RUN) * dt);
      if (this.person === stand) next('throw');
    } else if (this.phase === 'throw') {
      if (this.t > FITTED && !this.fitted) {
        this.fitted = true;
        this.onFitted();
      }
      if (this.t > LEAVE) next('leave');
    } else if (this.phase === 'leave') {
      this.person += (edge / RUN) * 0.8 * dt;
      if (this.person > edge) next('done');
    }
  }

  /** Drawn in units of the bottle. */
  draw(g: CanvasRenderingContext2D, size: number): void {
    const cork = (x: number, y: number, turn: number, scale: number): void => {
      g.save();
      g.translate(x * this.side, y);
      g.rotate(turn * this.side);
      g.scale(scale, scale);
      drawCork(g, -0.47);
      g.restore();
    };
    if (this.phase === 'roll') cork(this.x, this.y, this.turn, 1);
    if (this.phase === 'roll' || this.phase === 'done') return;

    const u = clamp01((this.t - WIND) / (FITTED - WIND));
    const thrown = this.phase === 'leave' || (this.phase === 'throw' && this.t > WIND);
    // The new cork is as big as they are, so it travels on their head. They duck a little before the throw.
    const duck = this.phase === 'throw' && !thrown ? Math.sin((this.t / WIND) * Math.PI) * 0.22 : 0;
    const running = (this.phase === 'come' && this.t > 0.4) || this.phase === 'leave';
    g.save();
    g.scale(size, size);
    drawLamplighter(g, {
      x: (this.person / size) * this.side,
      left: (this.side === 1) !== (this.phase === 'leave'),
      stride: running ? Math.sin(this.t * 19) * 1.3 : 0,
      hop: running ? Math.abs(Math.cos(this.t * 19)) * 0.1 : 0,
      mood: 'calm',
      hand: thrown ? [0.34, -1.12] : [0.56, -2.2 + duck],
      wave: thrown ? undefined : 0,
      behind: thrown ? undefined : () => {
        g.save();
        g.translate(0, -2.2 + duck);
        g.scale(1 / size, 1 / size);
        drawCork(g, -0.95);
        g.restore();
      },
    });
    g.restore();
    if (thrown && !this.fitted) {
      const x = this.person * (1 - u);
      const y0 = -2.2 * size - 0.47;
      const y = y0 + (this.mouth - 0.5 - y0) * u - Math.sin(u * Math.PI) * 2.2;
      cork(x, y, (1 - u) * -Math.PI * 2, 1);
    }
  }
}
