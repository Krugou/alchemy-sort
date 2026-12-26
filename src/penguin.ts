/** Thawing sometimes sends a small penguin down the copper pipe on its belly. */
export interface Point { x: number; y: number }

/** How often a thaw brings one. */
export const SLIPPERY = 0.25;
const RIDE = 4.6;
const SLOWEST = 300;

/** The place and direction at a distance along the way. */
export function along(way: Point[], distance: number): Point & { angle: number } {
  let left = distance;
  for (let k = 1; k < way.length; k++) {
    const a = way[k - 1];
    const b = way[k];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= length || k === way.length - 1) {
      const u = length ? Math.min(1, left / length) : 1;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    left -= length;
  }
  return { ...way[0], angle: 0 };
}

const total = (way: Point[]): number => way.slice(1).reduce((n, b, k) => n + Math.hypot(b.x - way[k].x, b.y - way[k].y), 0);

export class Penguin {
  /** How much of the way is behind it, from 0 to 1; -1 when there is none. */
  ride = -1;

  start(): boolean {
    if (this.ride >= 0) return false;
    this.ride = 0;
    return true;
  }

  step(dt: number, way: Point[]): void {
    if (this.ride < 0) return;
    this.ride += (dt * this.pace(way)) / (total(way) || 1);
    if (this.ride >= 1) this.ride = -1;
  }

  /** Where it is now. */
  at(way: Point[]): (Point & { angle: number }) | null {
    return this.ride < 0 || way.length < 2 ? null : along(way, this.ride * total(way));
  }

  /** Its speed in pixels per second. */
  pace(way: Point[]): number { return Math.max(SLOWEST, total(way) / RIDE); }

  draw(g: CanvasRenderingContext2D, way: Point[], s: number, now: number, snow = true): void {
    const place = this.at(way);
    if (!place) return;
    const { x, y, angle } = place;
    const back = Math.cos(angle) < -0.1;
    const down = Math.abs(Math.sin(angle)) > 0.5;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (back) g.scale(-1, 1);
    if (down) g.rotate(Math.PI / 2);
    const flap = Math.sin(now * 16) * 0.2;
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(0, 0, 1.1, 0.07, 0, 0, Math.PI * 2);
    g.fill();
    // Feet, body, belly
    g.fillStyle = '#ee9b3a';
    g.beginPath();
    g.ellipse(-1.12, -0.32, 0.26, 0.1, 0.5, 0, Math.PI * 2);
    g.ellipse(-1.1, -0.58, 0.26, 0.1, -0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2d3a4a';
    g.beginPath();
    g.ellipse(-0.1, -0.52, 1.02, 0.5, -0.06, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0.86, -0.82, 0.42, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2f5f0';
    g.beginPath();
    g.ellipse(-0.02, -0.27, 0.9, 0.24, -0.06, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(0.98, -0.74, 0.25, 0.23, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ee9b3a';
    g.beginPath();
    g.moveTo(1.2, -0.86);
    g.lineTo(1.56, -0.72);
    g.lineTo(1.2, -0.62);
    g.fill();
    g.fillStyle = '#16202a';
    g.beginPath();
    g.arc(1.02, -0.86, 0.055, 0, Math.PI * 2);
    g.fill();
    // A wing in the air
    g.strokeStyle = '#46586c';
    g.lineWidth = 0.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0.25, -0.72);
    g.quadraticCurveTo(-0.2, -1.05 - flap, -0.55, -1.12 - flap);
    g.stroke();
    // Snow thrown up behind
    if (!snow) {
      g.restore();
      return;
    }
    g.fillStyle = 'rgba(236,247,252,.75)';
    for (let k = 0; k < 6; k++) {
      const u = (now * 2.4 + k / 6) % 1;
      g.beginPath();
      g.arc(-1.2 - u * 1.5, -0.1 - Math.sin(u * Math.PI) * (0.25 + (k % 3) * 0.18), 0.08 * (1 - u), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}
