/** Very rarely, somebody lives in the bottle that was just finished. */
import { drawCork } from './errand';
import { rgba, tint } from './palette';

/** How often. */
export const RARE = 0.03;
/** Room needed above the mouth of the bottle, in its units. */
export const HEADROOM = 3.7;
/** Seconds: out, a look at the cork, a sigh, and back in. */
const OUT = 0.9;
const SIGH = 2.5;
const BACK = 3.7;
const END = 4.6;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Genie {
  private t = 0;
  done = false;

  constructor(readonly bottle: number, private color: string) {}

  step(dt: number): void {
    this.t += dt;
    if (this.t > END) this.done = true;
  }

  /** Drawn in units, from the mouth of the bottle. */
  draw(g: CanvasRenderingContext2D): void {
    const { t, color } = this;
    const out = ease(clamp01(t / OUT));
    const back = ease(clamp01((t - BACK) / (END - BACK)));
    const u = out * (1 - back);
    const sigh = Math.sin(clamp01((t - SIGH) / (BACK - SIGH)) * Math.PI);
    const bob = Math.sin(t * 3) * 0.07;
    const pale = tint(color, 0.35);
    // Squeezing back in takes some wriggling.
    const wriggle = back > 0 && back < 1 ? Math.sin(t * 34) * 0.12 : 0;
    const wide = Math.max(0.12, u * (1 - 0.35 * Math.sin(back * Math.PI)));
    const line = (c: string, w: number, ...p: number[]): void => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(p[0], p[1]);
      if (p.length > 4) g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
      else g.lineTo(p[2], p[3]);
      g.stroke();
    };
    const dot = (c: string, x: number, y: number, r: number, ry = r): void => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, r, ry, 0, 0, TAU);
      g.fill();
    };
    if (u > 0.01) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.translate(wriggle, 0);
      g.scale(wide, u);
      dot(rgba(color, 0.22), 0, -1.7, 1.5, 1.6);
      // A tail of smoke out of the bottle
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(-0.12, 0.25);
      g.bezierCurveTo(-0.5, -0.5, 0.35 + bob * 3, -0.6, -0.5, -1.35);
      g.lineTo(0.5, -1.35);
      g.bezierCurveTo(0.75, -0.6, -0.05 + bob * 3, -0.4, 0.12, 0.25);
      g.fill();
      g.translate(0, bob + sigh * 0.14);
      dot(color, 0, -1.55, 0.58, 0.5 - sigh * 0.05);
      dot(pale, 0, -1.45, 0.3, 0.27);
      // Shoulders drop with the sigh
      const drop = sigh * 0.25;
      line(color, 0.24, -0.45, -1.75 + drop * 0.6, -0.95, -1.5 + drop, -0.62, -1.05 + drop);
      line(color, 0.24, 0.45, -1.75 + drop * 0.6, 0.95, -1.6 + drop, 1.05, -1.95 + drop * 2.4);
      const nod = sigh * 0.12;
      dot(pale, 0, -2.3 + nod, 0.42);
      // Looking at the cork
      for (const side of [-1, 1]) {
        if (sigh > 0.3) line('#20150e', 0.05, side * 0.16 - 0.07, -2.33 + nod, side * 0.16 + 0.07, -2.33 + nod);
        else {
          dot('#fff', side * 0.16, -2.35 + nod, 0.1, 0.12);
          dot('#20150e', side * 0.16 + 0.05, -2.33 + nod, 0.05);
        }
      }
      if (sigh > 0.3) dot('#20150e', 0.02, -2.08 + nod, 0.07, 0.05 + sigh * 0.04);
      else line('#20150e', 0.05, -0.1, -2.1 + nod, 0.02, -2.05 + nod, 0.14, -2.12 + nod);
      // Turban and jewel
      dot('#f0e2bd', 0, -2.68 + nod, 0.46, 0.25);
      dot('#d8c48f', 0.06, -2.82 + nod, 0.3, 0.16);
      dot('#c8372f', 0, -2.62 + nod, 0.08);
      g.restore();
      if (sigh > 0.2) {
        g.fillStyle = `rgba(230,240,235,${0.4 * sigh})`;
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(-0.35 - sigh * (0.5 + k * 0.3), -1.95 + k * 0.06, 0.1 + k * 0.06, 0, TAU);
          g.fill();
        }
      }
    }
    // The cork waits beside them, then comes along to the mouth.
    const x = 1.15 * out * (1 - back);
    const y = -0.6 - 1.9 * out * (1 - back) + sigh * 0.55;
    g.save();
    g.globalAlpha = clamp01(t * 6);
    g.translate(x, y);
    g.rotate(0.2 * (1 - back) + bob);
    g.scale(0.85, 0.85);
    drawCork(g, -0.5);
    g.restore();
  }
}
