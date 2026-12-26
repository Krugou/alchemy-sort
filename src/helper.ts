/** When nothing more can be done, the lamplighter comes to have a look, and points to Undo. */
import { drawLamplighter } from './lamplighter';

const PACE = 3.2;
/** Seconds: of trouble before they come, and of thinking before the sign goes up. */
const TROUBLE = 1.4;
const THINK = 2.6;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Helper {
  phase: 'away' | 'come' | 'think' | 'sign' | 'leave' = 'away';
  /** Distance to the right of their place, in units. */
  x = 0;
  private t = 0;

  get here(): boolean { return this.phase !== 'away'; }

  private to(phase: Helper['phase']): void {
    this.phase = phase;
    this.t = 0;
  }

  leave(): void { this.to('away'); }

  step(dt: number, needed: boolean, edge: number, still: boolean): void {
    this.t = this.phase === 'away' && !needed ? 0 : this.t + dt;
    if (this.phase === 'away') {
      if (this.t > TROUBLE) {
        this.x = still ? 0 : edge;
        this.to('come');
      }
    } else if (this.phase === 'leave') {
      this.x += PACE * dt;
      if (still || this.x > edge) this.to('away');
    } else if (!needed) this.to('leave');
    else if (this.phase === 'come') {
      this.x = Math.max(0, this.x - PACE * dt);
      if (!this.x) this.to('think');
    } else if (this.phase === 'think' && this.t > THINK) this.to('sign');
  }

  /** Drawn in units, from the place where they stand. */
  draw(g: CanvasRenderingContext2D, still: boolean): void {
    if (!this.here) return;
    const walking = !still && (this.phase === 'come' || this.phase === 'leave');
    const scratch = this.phase === 'think' && !still ? Math.sin(this.t * 14) * 0.06 : 0;
    const up = this.phase === 'sign' ? ease(clamp01(this.t / 0.4)) : 0;
    drawLamplighter(g, {
      x: this.x,
      left: this.phase !== 'leave',
      stride: walking ? Math.sin(this.x * 5) : 0,
      hop: 0,
      mood: 'calm',
      hand: this.phase === 'think' ? [0.2 + scratch, -2.02] : up ? [0.42, -1.2 - up * 0.35] : [0.3, -0.95],
      front: up ? () => {
        const y = -2.45 - up * 0.55;
        g.strokeStyle = '#8a6238';
        g.lineWidth = 0.09;
        g.beginPath();
        g.moveTo(0.42, -1.35);
        g.lineTo(0.42, y);
        g.stroke();
        g.save();
        g.translate(0.42, y);
        // Facing left, but the arrow must still point back.
        g.scale(-up, up);
        g.fillStyle = '#e9d6a8';
        g.beginPath();
        g.roundRect(-0.8, -0.6, 1.6, 1.2, 0.1);
        g.fill();
        g.strokeStyle = '#2c1d12';
        g.lineWidth = 0.13;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(-0.22, -0.36);
        g.lineTo(-0.46, -0.12);
        g.lineTo(-0.22, 0.12);
        g.moveTo(-0.46, -0.12);
        g.lineTo(0.18, -0.12);
        g.arc(0.18, 0.12, 0.24, -Math.PI / 2, Math.PI / 2);
        g.lineTo(-0.1, 0.36);
        g.stroke();
        g.restore();
      } : undefined,
    });
    if (this.phase === 'think') {
      // Thoughts
      g.fillStyle = 'rgba(255,240,205,.85)';
      for (let k = 0; k < 3; k++) {
        if (this.t < 0.5 + k * 0.45) continue;
        g.beginPath();
        g.arc(this.x + 0.5 + k * 0.32, -2.5 - k * 0.22, 0.08 + k * 0.04, 0, TAU);
        g.fill();
      }
    }
  }
}
