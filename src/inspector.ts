/** Now and then somebody comes to check that the bottles are up to standard. */

/** How often a finished bottle brings an inspection, and how often the bottle ruins it. */
export const RANDOM_CHECK = 0.06;
const RUDE = 0.4;
const PACE = 3;
/** Seconds: writing before a rude bottle hiccups, until the stamp comes down, and until they go. */
const HIC = 2;
const STAMP = 3.3;
const DONE = 4.4;
/** On the floor. */
const OUT_COLD = 3.4;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class Inspector {
  phase: 'come' | 'check' | 'faint' | 'leave' | 'done' = 'come';
  stamped = false;
  onStamp: () => void = () => {};
  onHiccup: () => void = () => {};
  onFaint: () => void = () => {};
  /** Distance from their place beside the bottle, away from it. */
  x: number;
  private t = 0;
  private rude = Math.random() < RUDE;

  /** They come from `side`, where the edge of the screen is `edge` units off. */
  constructor(readonly bottle: number, readonly side: 1 | -1, edge: number) { this.x = edge; }

  private to(phase: Inspector['phase']): void {
    this.phase = phase;
    this.t = 0;
  }

  /** A bottle has hiccuped within hearing. */
  shock(): void {
    if (this.phase !== 'come' && this.phase !== 'check') return;
    this.to('faint');
    this.onFaint();
  }

  leave(): void { if (this.phase === 'come' || this.phase === 'check') this.to('leave'); }

  step(dt: number, edge: number): void {
    this.t += dt;
    if (this.phase === 'come') {
      this.x = Math.max(0, this.x - PACE * dt);
      if (!this.x) this.to('check');
    } else if (this.phase === 'check') {
      if (this.rude && this.t > HIC) {
        this.rude = false;
        this.onHiccup();
        return;
      }
      if (this.t > STAMP && !this.stamped) {
        this.stamped = true;
        this.onStamp();
      }
      if (this.t > DONE) this.to('leave');
    } else if (this.phase === 'faint' && this.t > OUT_COLD) this.to('leave');
    else if (this.phase === 'leave') {
      // Nobody lingers after fainting at work.
      this.x += PACE * (this.stamped ? 1 : 2.2) * dt;
      if (this.x > edge) this.to('done');
    }
  }

  /** Drawn in units, from their place beside the bottle. */
  draw(g: CanvasRenderingContext2D): void {
    const { t, phase } = this;
    const walking = phase === 'come' || phase === 'leave';
    const stride = walking ? Math.sin(this.x * 5) : 0;
    const down = phase === 'faint' ? ease(clamp01(t / 0.45)) * (1 - ease(clamp01((t - OUT_COLD + 0.4) / 0.4))) : 0;
    const press = phase === 'check' ? Math.sin(clamp01((t - STAMP + 0.35) / 0.8) * Math.PI) : 0;
    const writing = phase === 'check' && t < STAMP - 0.4;
    const line = (color: string, width: number, ...p: number[]): void => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let k = 0; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]);
      g.stroke();
    };
    const dot = (color: string, x: number, y: number, r: number): void => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    };
    g.save();
    g.translate(this.x * this.side, 0);
    // Drawn facing right, towards the bottle or the way out.
    if ((this.side === 1) !== (phase === 'leave')) g.scale(-1, 1);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(-down, 0, 0.5 + down * 0.7, 0.08, 0, 0, TAU);
    g.fill();
    g.save();
    // Flat on their back
    g.translate(0, -0.3 * down);
    g.rotate(-down * Math.PI * 0.5);
    for (const swing of [-stride, stride]) {
      line('#39424e', 0.19, 0, -0.7, swing * 0.26, -0.12);
      line('#14181d', 0.16, swing * 0.26, -0.08, swing * 0.26 + 0.16, -0.08);
    }
    g.fillStyle = '#4c5866';
    g.beginPath();
    g.roundRect(-0.34, -1.5, 0.68, 0.98, [0.2, 0.2, 0.08, 0.08]);
    g.fill();
    line('#f4efe4', 0.13, 0.2, -1.42, 0.22, -1.15);
    line('#c8372f', 0.07, 0.25, -1.4, 0.27, -1.05);
    // Clipboard, dropped with everything else
    if (!down) {
      g.save();
      g.translate(0.5, -1.12);
      g.rotate(0.25);
      g.fillStyle = '#8a6238';
      g.fillRect(-0.04, -0.36, 0.1, 0.72);
      g.fillStyle = '#f6eeda';
      g.fillRect(-0.1, -0.31, 0.07, 0.62);
      g.restore();
    }
    const scribble = writing && t > 0.6 ? Math.sin(t * 17) * 0.09 : 0;
    const hx = press ? 0.45 + press * 0.6 : down ? 0.1 : 0.42;
    const hy = press ? -1.2 - press * 0.45 : down ? -0.6 : -1.1 + scribble;
    line('#3d4754', 0.18, -0.02, -1.32, hx * 0.4, (hy - 1.15) / 2, hx, hy);
    dot('#e0ab84', hx, hy, 0.1);
    if (press) {
      line('#7a3a24', 0.13, hx, hy, hx + 0.2, hy);
      line('#c8372f', 0.14, hx + 0.25, hy - 0.17, hx + 0.25, hy + 0.17);
    }
    // Looks the bottle up and down
    g.save();
    g.translate(0.02, -1.72);
    if (writing) g.rotate(Math.sin(t * 2.4) * 0.22);
    dot('#e0ab84', 0, 0, 0.27);
    dot('#e0ab84', 0.28, 0.04, 0.075);
    if (down) {
      line('#20150e', 0.04, 0.08, -0.08, 0.18, 0.02);
      line('#20150e', 0.04, 0.18, -0.08, 0.08, 0.02);
    } else {
      dot('#20150e', 0.14, -0.02, 0.04);
      g.strokeStyle = '#d8a657';
      g.lineWidth = 0.035;
      g.beginPath();
      g.arc(0.14, -0.02, 0.1, 0, TAU);
      g.stroke();
    }
    line('#3a2a20', 0.07, 0.12, 0.13, 0.25, 0.13);
    // A bowler hat
    g.fillStyle = '#1e242b';
    g.beginPath();
    g.arc(0, -0.13, 0.27, Math.PI, 0);
    g.fill();
    line('#1e242b', 0.09, -0.38, -0.13, 0.38, -0.13);
    g.restore();
    g.restore();
    if (down > 0.9) {
      g.fillStyle = '#ffdf8a';
      for (let k = 0; k < 3; k++) {
        const a = t * 4 + (k * TAU) / 3;
        dot('#ffdf8a', -1.75 + Math.cos(a) * 0.45, -0.95 + Math.sin(a) * 0.13, 0.07);
      }
    }
    g.restore();
  }
}

/** The label on an approved bottle. Drawn in units, from the middle of its base. */
export function drawStamp(g: CanvasRenderingContext2D, words: string, age: number): void {
  const press = 1 + 0.5 * (1 - clamp01(age / 0.15));
  g.save();
  g.translate(0, -2.6);
  g.rotate(-0.16);
  g.scale(press, press);
  g.fillStyle = 'rgba(246,238,218,.94)';
  g.strokeStyle = '#b3261e';
  g.lineWidth = 0.07;
  g.beginPath();
  g.roundRect(-0.92, -0.32, 1.84, 0.64, 0.08);
  g.fill();
  g.stroke();
  g.fillStyle = '#b3261e';
  g.font = "700 20px 'Alegreya Sans', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const k = Math.min(0.03, 1.64 / g.measureText(words).width);
  g.scale(k, k);
  g.fillText(words, 0, 1);
  g.restore();
}
