/** How a bottle shows that it has had enough of waiting, or of being asked the same thing. */

/** Seconds in the hand before the foot starts tapping, and before the watch comes out. */
export const BORED = 9;
export const LATE = 14;
/** How long a sulk lasts, in seconds. */
export const SULK = 4.5;
const ENOUGH = 3;
const SPIN = 0.45;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Remembers which impossible pours have been tried since the last real one. */
export class Refusals {
  private tried = new Map<string, number>();

  /** Returns whether the bottle takes offence, which is at every third try. */
  add(from: number, to: number): boolean {
    const pair = `${from}>${to}`;
    const n = (this.tried.get(pair) ?? 0) + 1;
    this.tried.set(pair, n);
    return n % ENOUGH === 0;
  }

  clear(): void { this.tried.clear(); }
}

/** The cork and how wide the bottle looks as it turns around, with `left` seconds of the sulk to go. */
export function sulking(left: number, still: boolean): { cork: number; turn: number; back: boolean } {
  if (left <= 0) return { cork: 0, turn: 1, back: false };
  const since = SULK - left;
  const u = Math.min(since, left) / SPIN;
  return {
    cork: Math.min(1, since * 3.2, left * 4),
    turn: still || u >= 1 ? 1 : Math.max(0.06, Math.abs(Math.cos(u * Math.PI))),
    back: still || u > 0.5,
  };
}

/** Two short legs down to the shelf, one of them tapping. Drawn in units, from the middle of the bottle's base. */
export function drawLegs(g: CanvasRenderingContext2D, length: number, strength: number, now: number): void {
  // Three taps and a rest
  const beat = (now * 3.2) % 4;
  const tap = now && beat < 3 ? Math.sin((beat % 1) * Math.PI) * 0.5 : 0;
  g.save();
  g.globalAlpha *= strength;
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    g.strokeStyle = '#d6efe2';
    g.lineWidth = 0.13;
    g.beginPath();
    g.moveTo(side * 0.38, 0);
    g.lineTo(side * 0.42, length - 0.12);
    g.stroke();
    g.save();
    g.translate(side * 0.36, length - 0.1);
    g.rotate(side > 0 ? -tap : 0);
    g.fillStyle = '#7a3a24';
    g.beginPath();
    g.ellipse(0.16, 0, 0.3, 0.13, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  g.restore();
}

/** A pocket watch, held up in front of the bottle by a thin arm. */
export function drawWatch(g: CanvasRenderingContext2D, since: number, now: number): void {
  const up = clamp01(since / 0.5);
  const sway = Math.sin(now * 2.6) * 0.05;
  const x = -0.62 + sway;
  const y = -1.55 - up * 0.55;
  g.save();
  g.globalAlpha *= up;
  g.lineCap = 'round';
  g.strokeStyle = '#d6efe2';
  g.lineWidth = 0.13;
  g.beginPath();
  g.moveTo(-1, -2.3);
  g.quadraticCurveTo(-1.45, -2.5, -0.95, y - 0.72);
  g.lineTo(-0.66, y - 0.66);
  g.stroke();
  g.strokeStyle = '#d8a657';
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(-0.66, y - 0.66);
  g.lineTo(x, y - 0.4);
  g.stroke();
  g.fillStyle = '#d8a657';
  g.beginPath();
  g.arc(x, y, 0.46, 0, TAU);
  g.fill();
  g.fillStyle = '#f6eeda';
  g.beginPath();
  g.arc(x, y, 0.36, 0, TAU);
  g.fill();
  g.strokeStyle = '#2c1d12';
  // The hands go faster than they should.
  for (const [speed, length, width] of [[2.4, 0.27, 0.05], [0.2, 0.17, 0.07]]) {
    const a = now * speed - Math.PI / 2;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    g.stroke();
  }
  g.restore();
}

/** Seen from behind: apron strings in a bow, and a huff of steam above. */
export function drawBack(g: CanvasRenderingContext2D, mouth: number, left: number, now: number): void {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#f0e2c2';
  g.fillStyle = '#f0e2c2';
  g.lineWidth = 0.13;
  g.beginPath();
  g.moveTo(-1, -2.5);
  g.quadraticCurveTo(0, -2.2, 1, -2.5);
  g.moveTo(0, -2.34);
  g.lineTo(-0.28, -1.6);
  g.moveTo(0, -2.34);
  g.lineTo(0.3, -1.66);
  g.stroke();
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, -2.35);
    g.bezierCurveTo(side * 0.3, -2.95, side * 0.85, -2.7, side * 0.62, -2.3);
    g.quadraticCurveTo(side * 0.4, -2.05, 0, -2.35);
    g.fill();
  }
  g.beginPath();
  g.arc(0, -2.35, 0.13, 0, TAU);
  g.fillStyle = '#cdb98d';
  g.fill();
  const huff = now ? ((SULK - left) % 1.4) / 1.1 : 0.4;
  if (huff < 1) {
    g.fillStyle = `rgba(240,246,240,${0.65 * Math.sin(huff * Math.PI)})`;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(side * (0.85 + huff * 0.55 + k * 0.17), mouth - 0.15 - huff * 0.45 - (k % 2) * 0.13, 0.13 + huff * 0.09, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();
}
