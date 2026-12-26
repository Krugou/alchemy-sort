/** While the player thinks, two snails race along the front of the shelf. Any pour sends them into their shells. */

/** Seconds without a pour or a pick before a race starts, and before the snails dare to come out again. */
export const PONDER = 12;
const DARE = 4;
/** Seconds from side to side at an average pace, and between two races. */
const LAP = 34;
const REST = 80;
/** Where the finish is, as part of the way. */
export const FINISH = 0.93;
const TAU = Math.PI * 2;
const SHELLS = [['#c9704e', '#8d4029'], ['#5f93a8', '#33596b']];

export class Snails {
  racing = false;
  /** How far each has come, from 0 at one side of the screen to 1 at the other. */
  at = [0, 0];
  winner = -1;
  /** From 0 inside the shell to 1 all the way out. */
  out = 1;
  onWin: () => void = () => {};
  private calm = 0;
  private rest = 0;
  private t = 0;
  private luck = [0, 0];

  /** Something moved. */
  scare(): void { this.calm = 0; }

  stop(): void { this.racing = false; }

  step(dt: number, allowed: boolean): void {
    this.calm += dt;
    this.rest -= dt;
    if (!allowed) {
      this.racing = false;
      return;
    }
    if (!this.racing) {
      if (this.calm < PONDER || this.rest > 0) return;
      this.racing = true;
      this.at = [0, 0];
      this.winner = -1;
      this.out = 1;
      this.t = 0;
      this.luck = [Math.random() * TAU, Math.random() * TAU];
    }
    // Quickly in, slowly out.
    this.out = this.calm < DARE ? Math.max(0, this.out - dt * 6) : Math.min(1, this.out + dt * 0.9);
    if (this.out < 1) return;
    this.t += dt;
    this.at = this.at.map((x, k) => x + (dt / LAP) * (1 + 0.55 * Math.sin(this.t * 0.7 + this.luck[k]) + 0.12 * Math.sin(this.luck[k] * 5)));
    if (this.winner < 0 && Math.max(...this.at) >= FINISH) {
      this.winner = this.at[0] >= this.at[1] ? 0 : 1;
      this.onWin();
    }
    if (Math.min(...this.at) >= 1) {
      this.racing = false;
      this.rest = REST;
    }
  }

  /** Along the edge at y, with `s` pixels to a unit. */
  draw(g: CanvasRenderingContext2D, width: number, y: number, s: number, now: number): void {
    if (!this.racing) return;
    const way = (p: number): number => (p * (width + 4 * s)) - 2 * s;
    g.save();
    g.translate(way(FINISH), y);
    g.scale(s, s);
    g.fillStyle = '#d9c39a';
    g.fillRect(-0.04, -1.5, 0.08, 1.5);
    for (let k = 0; k < 8; k++) {
      g.fillStyle = (k + (k >> 2)) % 2 ? '#f4efe4' : '#20150e';
      g.fillRect(0.04 + (k % 4) * 0.2, -1.5 + (k >> 2) * 0.2, 0.2, 0.2);
    }
    g.restore();
    // The one further back on the shelf first
    [1, 0].forEach((k) => {
      g.save();
      g.translate(way(this.at[k]), y - k * 0.12 * s);
      g.scale(s, s);
      this.drawSnail(g, SHELLS[k], now + k * 1.7, k === this.winner);
      g.restore();
    });
  }

  private drawSnail(g: CanvasRenderingContext2D, [shell, dark]: string[], now: number, proud: boolean): void {
    const { out } = this;
    const stretch = 1 + Math.sin(now * 3) * 0.07 * out;
    g.lineCap = 'round';
    if (out > 0.02) {
      g.strokeStyle = '#d8c79a';
      g.lineWidth = 0.26;
      g.beginPath();
      g.moveTo(-0.75 * out * stretch, -0.13);
      g.lineTo(0.6 * out * stretch, -0.13);
      g.quadraticCurveTo(0.9 * out * stretch, -0.15, 0.92 * out * stretch, -0.5 * out);
      g.stroke();
      const x = 0.92 * out * stretch;
      g.lineWidth = 0.06;
      for (const [dx, dy] of [[0.02, -0.42], [0.25, -0.34]]) {
        const sway = Math.sin(now * 2 + dx * 9) * 0.05;
        g.beginPath();
        g.moveTo(x, -0.52 * out);
        g.lineTo(x + (dx + sway) * out, (-0.52 + dy) * out);
        g.stroke();
        g.fillStyle = '#20150e';
        g.beginPath();
        g.arc(x + (dx + sway) * out, (-0.52 + dy) * out, 0.065, 0, TAU);
        g.fill();
      }
    }
    g.fillStyle = shell;
    g.beginPath();
    g.arc(-0.08, -0.5 + (1 - out) * 0.06, 0.46, 0, TAU);
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 0.08;
    g.beginPath();
    for (let a = 0; a < 11; a += 0.35) {
      const r = 0.035 * a;
      g.lineTo(-0.08 + Math.cos(a) * r, -0.5 + (1 - out) * 0.06 + Math.sin(a) * r);
    }
    g.stroke();
    if (proud) {
      // A laurel wreath, worn on the shell
      g.fillStyle = '#f3cf4e';
      for (let k = 0; k < 7; k++) {
        const a = Math.PI + (k / 6) * Math.PI;
        g.beginPath();
        g.ellipse(-0.08 + Math.cos(a) * 0.48, -0.55 + Math.sin(a) * 0.48, 0.14, 0.06, a + 1.1, 0, TAU);
        g.fill();
      }
    }
  }
}
