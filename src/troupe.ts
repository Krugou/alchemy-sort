/** Every tenth level the whole household takes a bow. The penguin is late. */
import { drawWorm } from './books';
import { Cat } from './cat';
import { drawLamplighter } from './lamplighter';
import { Penguin } from './penguin';

/** How much of the shelf they need, in units. */
export const STAGE = 10.5;
const ENTER = 2;
const SLIDE = 5.4;
const EXIT = 9.6;
const END = 12;
const STAND = 2.7;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Troupe {
  onSlide: () => void = () => {};
  done = false;
  private t = 0;
  private cat = new Cat();
  private penguin = new Penguin();

  /** `half` is the distance from the middle to the sides of the screen, in units. */
  step(dt: number, half: number, still: boolean): void {
    this.t += dt;
    if (this.t > (still ? 5 : END)) this.done = true;
    if (!still && this.t > SLIDE && this.t - dt <= SLIDE) {
      this.penguin.start();
      this.onSlide();
    }
    // The penguin counts in pixels; a hundred to a unit keeps it within its usual pace.
    this.penguin.step(dt, this.way(half));
  }

  private way(half: number): { x: number; y: number }[] {
    return [{ x: -(half + 2) * 100, y: 0 }, { x: (half + 2) * 100, y: 0 }];
  }

  /** Drawn in units, from the middle of the shelf. */
  draw(g: CanvasRenderingContext2D, half: number, now: number, still: boolean): void {
    const t = this.t;
    const far = half + 2;
    const come = still ? 1 : clamp01(t / ENTER);
    const go = still ? 0 : clamp01((t - EXIT) / (END - EXIT));
    const x = STAND + (far - STAND) * (1 - come + go);
    const walking = !still && (come < 1 || go > 0);
    const bow = still ? 0 : [2.5, 4].reduce((most, at) => Math.max(most, Math.sin(clamp01((t - at) / 1.2) * Math.PI)), 0);
    const up = ease(clamp01((t - 0.8) / 0.8)) * (1 - ease(clamp01((t - EXIT) / 0.7)));

    // The worm comes up from behind the edge of the shelf.
    g.save();
    g.beginPath();
    g.rect(-3, -6, 6, 6);
    g.clip();
    drawWorm(g, 0.5 - up * 2.1 + bow * 0.65, 0, still ? 0 : now);
    g.restore();

    g.save();
    g.translate(x, 0);
    this.cat.drawStanding(g, still ? 0 : now, bow, walking ? Math.sin(x * 4) * 0.3 : 0, go === 0);
    g.restore();
    drawLamplighter(g, { x: -x, left: go > 0, stride: walking ? Math.sin(x * 5) : 0, hop: 0, mood: 'calm', hand: [0.3, -0.95], bow });

    g.save();
    g.scale(0.01, 0.01);
    this.penguin.draw(g, this.way(half), 95, now);
    g.restore();
  }
}
