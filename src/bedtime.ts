/** After an hour of play the lamplighter comes to ask. After two they bring a chair and something to eat. */
import { drawLamplighter } from './lamplighter';

/** Seconds played in one day before each visit. */
export const ASK = 3600;
export const SIT = 7200;
export type Visit = 'ask' | 'sit';

const PACE = 2.8;
const ASKING = 7;
const SITTING = 45;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

/** The visit that falls due as the time played today grows by `spent` to `today`. */
export function visitAt(today: number, spent: number): Visit | null {
  const passed = (at: number): boolean => today >= at && today - spent < at;
  return passed(SIT) ? 'sit' : passed(ASK) ? 'ask' : null;
}

export class Bedtime {
  phase: 'come' | 'stay' | 'leave' | 'done' = 'come';
  /** Distance to the right of their place, in units. */
  x: number;
  onArrive: () => void = () => {};
  private t = 0;

  constructor(readonly visit: Visit, edge: number, still: boolean) { this.x = still ? 0 : edge; }

  /** In a `hurry` they are needed elsewhere. */
  step(dt: number, edge: number, still: boolean, hurry: boolean): void {
    this.t += dt;
    if (this.phase === 'come') {
      this.x = Math.max(0, this.x - PACE * dt);
      if (!this.x) {
        this.phase = 'stay';
        this.t = 0;
        this.onArrive();
      }
    } else if (this.phase === 'stay') {
      if (hurry || this.t > (this.visit === 'sit' ? SITTING : ASKING)) this.phase = 'leave';
    } else if (this.phase === 'leave') {
      this.x += PACE * (hurry ? 2 : 1) * dt;
      if (still || this.x > edge) this.phase = 'done';
    }
  }

  /** Drawn in units, from their place; `room` is how far the right side of the screen is. */
  draw(g: CanvasRenderingContext2D, words: string, room: number, still: boolean): void {
    if (this.phase === 'done') return;
    const { t } = this;
    const staying = this.phase === 'stay';
    const stride = staying || still ? 0 : Math.sin(this.x * 5);
    if (this.visit === 'ask') {
      const up = staying ? ease(clamp01(t / 0.4)) : 0;
      drawLamplighter(g, { x: this.x, left: this.phase !== 'leave', stride, hop: 0, mood: 'calm', hand: up ? [0.42, -1.2 - up * 0.35] : [0.3, -0.95] });
      if (up) drawSign(g, words, up, this.x - 0.42, room + 0.42);
      return;
    }
    const sitting = staying && t > 0.5;
    // From the lap to the mouth, a handful at a time
    const bite = sitting && !still ? Math.max(0, Math.sin(t * 1.9)) ** 3 : 0;
    drawLamplighter(g, {
      x: this.x,
      left: this.phase !== 'leave',
      stride,
      hop: 0,
      mood: 'calm',
      sit: sitting,
      hand: sitting ? [0.42 - bite * 0.12, -0.98 - bite * 0.62] : [0.3, -1.95],
      behind: () => {
        g.save();
        // Carried upside down on the head
        if (!sitting) {
          g.translate(0, -2.45);
          g.scale(1, -1);
        }
        g.strokeStyle = '#8a6238';
        g.lineWidth = 0.13;
        g.beginPath();
        g.moveTo(-0.45, -1.75);
        g.lineTo(-0.42, 0);
        g.moveTo(0.35, -0.5);
        g.lineTo(0.38, 0);
        g.moveTo(-0.45, -0.5);
        g.lineTo(0.42, -0.5);
        g.moveTo(-0.47, -1.6);
        g.lineTo(-0.44, -1.1);
        g.stroke();
        g.restore();
      },
      front: sitting ? () => {
        g.fillStyle = '#f4efe4';
        g.beginPath();
        g.moveTo(0.24, -1.02);
        g.lineTo(0.74, -1.02);
        g.lineTo(0.66, -0.52);
        g.lineTo(0.32, -0.52);
        g.fill();
        g.fillStyle = '#c8372f';
        for (const x of [0.32, 0.5]) g.fillRect(x, -1.02, 0.09, 0.5);
        g.fillStyle = '#ffeeb8';
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.arc(0.29 + k * 0.1, -1.06 - (k % 2) * 0.06, 0.08, 0, TAU);
          g.fill();
        }
      } : undefined,
    });
  }
}

/** A sign on a pole at x, with `room` to the right of it and `space` to the left. Without a pole it hangs in the air. */
export function drawSign(g: CanvasRenderingContext2D, words: string, up: number, x: number, room: number, height = 2.45 + up * 0.55, pole = true, space = Infinity): void {
  g.save();
  g.font = "400 15px 'IM Fell English', Georgia, serif";
  const wide = g.measureText(words).width * 0.05 + 0.5;
  g.translate(x, -height);
  g.strokeStyle = '#8a6238';
  g.lineWidth = 0.09;
  g.beginPath();
  if (pole) {
    g.moveTo(0, 1.6);
    g.lineTo(0, 0);
  }
  g.stroke();
  g.scale(up, up);
  g.translate(Math.max(wide / 2 + 0.2 - space, Math.min(0, room - wide / 2 - 0.2)), 0);
  g.rotate(-0.04);
  g.fillStyle = '#e9d6a8';
  g.beginPath();
  g.roundRect(-wide / 2, -0.5, wide, 1, 0.08);
  g.fill();
  g.fillStyle = '#2c1d12';
  g.scale(0.05, 0.05);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(words, 0, 1);
  g.restore();
}
