/** Potions have side effects. Whoever comes to smell a freshly finished bottle finds out. */
import { Cat } from './cat';
import { drawLamplighter, sprout } from './lamplighter';
import { rgba } from './palette';
import { Penguin } from './penguin';

/** How often a finished bottle has them. */
export const POTENT = 0.09;
export type Guest = 'cat' | 'penguin' | 'lamplighter';

const PACE = { cat: 3, penguin: 7, lamplighter: 3 };
/** Seconds: until the fumes arrive, and until the guest has seen enough of the result. */
const SNIFF = 1.3;
const ADMIRE = 3.6;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export class SideEffect {
  phase: 'come' | 'sniff' | 'show' | 'leave' | 'done' = 'come';
  /** Distance to the right of their place, and how high they float. */
  x: number;
  y = 0;
  onEffect: () => void = () => {};
  private t = 0;
  private cat = new Cat();
  private penguin = new Penguin();

  constructor(readonly guest: Guest, readonly bottle: number, private color: string, edge: number) { this.x = edge; }

  private to(phase: SideEffect['phase']): void {
    this.phase = phase;
    this.t = 0;
  }

  /** `edge` and `top` are how far the side and the top of the screen are. */
  step(dt: number, edge: number, top: number): void {
    this.t += dt;
    const pace = PACE[this.guest];
    if (this.phase === 'come') {
      this.x = Math.max(0, this.x - pace * dt);
      if (!this.x) this.to('sniff');
    } else if (this.phase === 'sniff' && this.t > SNIFF) {
      if (this.guest === 'cat') this.cat.dye(this.color);
      if (this.guest === 'lamplighter') sprout();
      this.onEffect();
      this.to('show');
    } else if (this.phase === 'show') {
      if (this.guest === 'penguin') {
        // Lighter and lighter
        this.y += Math.min(3.2, this.t * 1.1) * dt;
        if (this.y > top) this.to('done');
      } else if (this.t > ADMIRE) this.to('leave');
    } else if (this.phase === 'leave') {
      this.x += pace * dt;
      if (this.x > edge) this.to('done');
    }
  }

  /** Drawn in units, from their place. `from` is the mouth of the bottle. */
  draw(g: CanvasRenderingContext2D, from: { x: number; y: number }, now: number): void {
    const { t, phase, guest } = this;
    const walking = phase === 'come' || phase === 'leave';
    const leaving = phase === 'leave';
    const jump = phase === 'show' && guest !== 'penguin' ? Math.sin(clamp01(t / 0.35) * Math.PI) * 0.5 : 0;
    if (guest === 'cat') {
      g.save();
      g.translate(this.x, -jump);
      // A good look at its own back, in disbelief
      const look = phase === 'show' && t > 0.9 && t < 2.4;
      this.cat.drawStanding(g, now, look ? 0.25 : 0, walking ? Math.sin(this.x * 4) * 0.3 : 0, !leaving && !look);
      g.restore();
    } else if (guest === 'lamplighter') {
      const stroke = phase === 'show' && t > 0.8;
      drawLamplighter(g, {
        x: this.x,
        left: !leaving,
        stride: walking ? Math.sin(this.x * 5) : 0,
        hop: jump,
        mood: phase === 'show' && !stroke ? 'startled' : 'calm',
        // Twirling one end of it
        hand: stroke ? [0.62 + Math.cos(t * 7) * 0.05, -1.55 + Math.sin(t * 7) * 0.05] : [0.3, -0.95],
      });
    } else {
      g.save();
      g.translate(this.x + (this.y ? Math.sin(t * 1.6) * 0.5 : 0), -this.y);
      g.rotate(Math.sin(t * 1.3) * Math.min(0.35, this.y * 0.2));
      this.penguin.ride = 0;
      this.penguin.draw(g, [{ x: 0, y: 0 }, { x: -1, y: 0 }], 0.95, now, walking);
      g.restore();
      if (phase === 'show') {
        // Held up by nothing but a few bubbles
        g.fillStyle = rgba(this.color, 0.55);
        for (let k = 0; k < 5; k++) {
          const u = (t * 0.8 + k / 5) % 1;
          g.beginPath();
          g.arc(Math.sin(k * 2.4) * 0.8, -this.y + 0.2 + u * 1.3, 0.14 * (1 - u), 0, TAU);
          g.fill();
        }
      }
    }
    if (phase === 'sniff') {
      for (let k = 0; k < 9; k++) {
        const u = clamp01(t / SNIFF * 1.7 - k * 0.08);
        if (!u || u === 1) continue;
        const a = 1 - u;
        g.fillStyle = rgba(this.color, 0.75 * Math.sin(u * Math.PI));
        g.beginPath();
        g.arc(a * a * from.x + 2 * a * u * (from.x * 0.4) - u * u * 0.8, a * a * from.y + 2 * a * u * (from.y - 1.6) - u * u * 1.5 + Math.sin(u * 9 + k) * 0.15, 0.2 + u * 0.24, 0, TAU);
        g.fill();
      }
    }
  }
}
