/** The candle's corner in the mirror. It copies everything a moment late, and fools about when nobody is looking. */
import { type Look, PACE } from './candle';

const LATE = 0.35;
/** Seconds into the lamplighter's way home before their back is safely turned. */
const TURNED = 0.7;
const WAVE = 2;

export class Reflection {
  /** What the mirror shows. */
  look: Look | null = null;
  /** Seconds into the wave, or -1. */
  waving = -1;
  private hurry = false;
  private past: { at: number; look: Look }[] = [];
  private clock = 0;

  step(dt: number, real: Look, edge: number, still: boolean): void {
    this.clock += dt;
    this.past.push({ at: this.clock, look: real });
    while (this.past.length > 1 && this.past[1].at <= this.clock - LATE) this.past.shift();
    const then = this.past[0].look;
    const mine = this.look?.person ?? null;

    if (this.waving >= 0 && mine) {
      this.waving += dt;
      this.look = { ...then, person: mine };
      // Caught, or done: catch up.
      if (this.waving > WAVE || real.person?.phase === 'come') {
        this.waving = -1;
        this.hurry = true;
      }
      return;
    }
    if (this.hurry && mine) {
      const goal = then.person ? then.person.x : edge;
      const pace = PACE * 2.6 * dt;
      const x = mine.x + Math.max(-pace, Math.min(pace, goal - mine.x));
      this.look = { ...then, person: { ...(then.person ?? mine), phase: then.person?.phase ?? 'go', x } };
      if (x === goal) {
        this.hurry = false;
        if (!then.person) this.look.person = null;
      }
      return;
    }
    this.hurry = false;
    this.look = then;
    const p = then.person;
    if (!still && p?.phase === 'go' && !p.glass && mine?.phase === 'go' && mine.t < TURNED && p.t >= TURNED) this.waving = 0;
  }
}
