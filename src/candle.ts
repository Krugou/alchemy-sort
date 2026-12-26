/** The candle on the shelf: a quick sweep of the mouse blows it out, and a small lamplighter comes to light it again. */

/** The middle of the candle's foot, and the size of one unit, in CSS pixels. */
export interface Place { x: number; y: number; s: number }

interface Person {
  /** Distance to the right of the candle, in units. */
  x: number;
  /** Tired of it, they go to fetch a glass cover, bring it, put it on, look smug and take it off again. */
  phase: 'come' | 'light' | 'go' | 'fetch' | 'bring' | 'cover' | 'smug' | 'lift';
  /** Carrying the glass cover instead of the taper. */
  glass: boolean;
  /** Seconds spent in this phase; negative while still startled. */
  t: number;
}

interface Smoke { x: number; y: number; vx: number; life: number }

/** Pointer speed that blows the candle out, in CSS pixels per second. */
const FAST = 2200;
/** How near the flame the pointer has to pass, in units. */
const NEAR = 2.4;
const FLAME_Y = -4.4;
const WICK_Y = -3.85;
/** Where the lamplighter stops, and how fast they walk. */
const STAND = 1.95;
const PACE = 2.6;
/** Seconds: in the dark before they set off, until the pole reaches the wick, and until it is back up. */
const DARK = 1.2;
const TOUCH = 0.8;
const DONE = 1.7;
/** How many times it may be blown out before they have had enough, and how long it must burn for them to forget. */
const PATIENCE = 5;
const FORGET = 25;
const COVER = 1.6;
const SMUG = 14;
/** The knob of the cover: when it is on, and how high it has to be lifted to clear the flame. */
const KNOB_Y = -6.1;
const CLEAR_Y = -8.9;
const HAND_X = 0.34;
const HAND_Y = -1.12;
const TAU = Math.PI * 2;
const REACH_ANGLE = Math.atan2(WICK_Y - HAND_Y, STAND - HAND_X);
const CARRY_ANGLE = -1.78;
const POLE = Math.hypot(WICK_Y - HAND_Y, STAND - HAND_X);

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export class Candle {
  /** How brightly it burns, from 0 to 1. */
  lit = 1;
  out = false;
  person: Person | null = null;
  onOut: () => void = () => {};
  onLit: () => void = () => {};
  /** Under glass, where no draught can reach it. */
  covered = false;
  private count = 0;
  private burning = 0;
  /** Time left of a slow shake of the head at someone who still tries. */
  private tease = 0;
  private dark = 0;
  private gust = 0;
  private smoke: Smoke[] = [];

  /** The pointer moved from a to b in `dt` seconds. */
  brush(place: Place, ax: number, ay: number, bx: number, by: number, dt: number): void {
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    if (!length || dt <= 0) return;
    // The nearest point on the way counts: a quick pointer jumps right over the flame.
    const u = clamp01(((place.x - ax) * dx + (place.y + FLAME_Y * place.s - ay) * dy) / length ** 2);
    const gap = Math.hypot(ax + dx * u - place.x, ay + dy * u - place.y - FLAME_Y * place.s);
    if (gap > NEAR * place.s) return;
    const fast = length > 20 && length / dt > FAST;
    if (this.covered) {
      if (fast) this.tease = 0.9;
      return;
    }
    this.gust = Math.max(-1, Math.min(1, dx / dt / FAST));
    if (fast) this.blowOut();
  }

  blowOut(): void {
    if (this.out || this.covered) return;
    this.out = true;
    this.dark = 0;
    this.burning = 0;
    this.count++;
    // Caught on the way home: a start, and then back to work. The taper has to be fetched first if they hold the cover.
    if (this.person) Object.assign(this.person, { phase: this.person.glass ? 'fetch' : 'come', t: -0.7 });
    this.onOut();
  }

  /** `edge` is how far away the side of the screen is, in units. */
  step(dt: number, edge: number, still: boolean): void {
    this.lit += ((this.out ? 0 : 1) - this.lit) * (1 - Math.exp(-dt * (this.out ? 16 : 5)));
    this.gust *= Math.exp(-dt * 5);
    this.tease = Math.max(0, this.tease - dt);
    this.burning += dt;
    if (!this.out && !this.person && this.burning > FORGET) this.count = 0;
    if (this.out) {
      this.dark += dt;
      if (!still && this.dark < 2.2 && Math.random() < dt * 16) {
        this.smoke.push({ x: 0, y: WICK_Y, vx: (Math.random() - 0.5) * 0.3, life: 1 });
      }
    }
    for (const p of this.smoke) {
      p.life -= dt / 1.8;
      p.y -= dt * 1.5;
      p.x += (p.vx + Math.sin(p.y * 2.2) * 0.35) * dt;
    }
    this.smoke = this.smoke.filter((p) => p.life > 0);

    if (!this.person) {
      if (this.out && this.dark > DARK) this.person = { x: still ? STAND : edge, phase: 'come', t: 0, glass: false };
      return;
    }
    const p = this.person;
    p.t += dt;
    const start = (phase: Person['phase']): void => { Object.assign(p, { phase, t: 0 }); };
    if ((p.phase === 'come' || p.phase === 'bring') && p.t > 0) {
      p.x = still ? STAND : Math.max(STAND, p.x - PACE * dt);
      if (p.x === STAND) start(p.phase === 'come' ? 'light' : 'cover');
    } else if (p.phase === 'fetch' && p.t > 0) {
      p.x = still ? edge : p.x + PACE * 1.5 * dt;
      if (p.x >= edge) {
        p.glass = !p.glass && !this.out;
        start(p.glass ? 'bring' : 'come');
      }
    } else if (p.phase === 'cover') {
      // Once it is on its way down, it is too late to blow.
      if (p.t > COVER * 0.7) this.covered = true;
      if (p.t > COVER) {
        p.glass = false;
        start('smug');
      }
    } else if (p.phase === 'smug' && p.t > SMUG) {
      p.glass = true;
      start('lift');
    } else if (p.phase === 'lift' && p.t > COVER) {
      this.covered = false;
      this.count = 0;
      this.burning = 0;
      start('go');
    } else if (p.phase === 'light') {
      if (this.out && p.t > TOUCH) {
        this.out = false;
        this.onLit();
      }
      if (p.t > DONE) start(this.count >= PATIENCE ? 'fetch' : 'go');
    } else if (p.phase === 'go') {
      p.x += PACE * dt;
      if (still || p.x > edge) this.person = null;
    }
  }

  draw(g: CanvasRenderingContext2D, place: Place, now: number, still: boolean): void {
    const t = still ? 0 : now;
    g.save();
    g.translate(place.x, place.y);
    g.scale(place.s, place.s);
    this.drawWax(g);
    for (const p of this.smoke) {
      g.fillStyle = `rgba(206,214,206,${0.2 * p.life})`;
      g.beginPath();
      g.arc(p.x, p.y, 0.1 + (1 - p.life) * 0.34, 0, TAU);
      g.fill();
    }
    if (this.lit > 0.02) this.drawFlame(g, t);
    else {
      // The wick keeps glowing for a while.
      g.fillStyle = `rgba(255,110,50,${clamp01(1.6 - this.dark)})`;
      g.beginPath();
      g.arc(0.03, WICK_Y, 0.07, 0, TAU);
      g.fill();
    }
    if (this.covered && !this.person?.glass) drawGlass(g, 0, KNOB_Y);
    if (this.person) this.drawPerson(g, this.person, t, still);
    g.restore();
  }

  private drawWax(g: CanvasRenderingContext2D): void {
    g.fillStyle = '#7a5a2c';
    g.beginPath();
    g.roundRect(-1.35, -0.3, 2.7, 0.3, 0.12);
    g.fill();
    const wax = g.createLinearGradient(-0.65, 0, 0.65, 0);
    wax.addColorStop(0, '#a98f66');
    wax.addColorStop(0.4, '#ecdcb6');
    wax.addColorStop(1, '#9c8159');
    g.fillStyle = wax;
    g.beginPath();
    g.roundRect(-0.65, -3.5, 1.3, 3.2, [0.25, 0.18, 0, 0]);
    g.roundRect(-0.72, -3.3, 0.3, 1.5, 0.15);
    g.fill();
    if (this.lit < 1) {
      g.fillStyle = `rgba(12,18,16,${0.42 * (1 - this.lit)})`;
      g.fill();
    }
    g.strokeStyle = '#2a1c10';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(0, -3.5);
    g.lineTo(0.03, WICK_Y);
    g.stroke();
  }

  private drawFlame(g: CanvasRenderingContext2D, t: number): void {
    const { lit } = this;
    const flick = (1 + Math.sin(t * 9.3) * 0.05 + Math.sin(t * 23.7) * 0.035) * lit;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(0, FLAME_Y, 0, 0, FLAME_Y, 5.5 * flick);
    glow.addColorStop(0, `rgba(255,190,96,${0.42 * lit})`);
    glow.addColorStop(0.3, `rgba(255,150,60,${0.13 * lit})`);
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = glow;
    g.fillRect(-6, FLAME_Y - 6, 12, 12);
    const lean = Math.sin(t * 2.1) * 0.07 + this.gust * 0.8;
    for (const [size, color] of [[1, 'rgba(255,150,52,.9)'], [0.6, 'rgba(255,226,150,.95)']] as const) {
      const w = size * Math.sqrt(lit);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(lean, -3.7 - 1.45 * size * flick);
      g.bezierCurveTo(0.4 * w, -3.7 - 0.8 * size * lit, 0.36 * w, -3.7, 0, -3.7);
      g.bezierCurveTo(-0.36 * w, -3.7, -0.4 * w, -3.7 - 0.8 * size * lit, lean, -3.7 - 1.45 * size * flick);
      g.fill();
    }
    g.restore();
  }

  /** About as tall as half the candle, in a cap, coat and scarf, with a taper on a long pole. */
  private drawPerson(g: CanvasRenderingContext2D, p: Person, t: number, still: boolean): void {
    const walking = !still && p.t > 0 && ['come', 'go', 'fetch', 'bring'].includes(p.phase);
    const stride = walking ? Math.sin(p.x * 5.2) : 0;
    const hop = p.t < 0 && !still ? Math.sin(clamp01((p.t + 0.7) / 0.35) * Math.PI) * 0.32 : 0;
    const raise = p.phase !== 'light' ? 0
      : ease(clamp01(p.t / TOUCH)) * (1 - ease(clamp01((p.t - TOUCH - 0.25) / (DONE - TOUCH - 0.25))));
    g.save();
    const smug = p.phase === 'smug';
    g.translate(p.x + (smug && !still ? Math.sin(this.tease * 21) * this.tease * 0.09 : 0), 0);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(0, 0, 0.55, 0.08, 0, 0, TAU);
    g.fill();
    g.translate(0, -hop - Math.abs(stride) * 0.05);
    // Drawn facing right; the candle is to the left.
    if (p.phase !== 'go' && p.phase !== 'fetch') g.scale(-1, 1);
    g.lineCap = 'round';
    g.lineJoin = 'round';

    const line = (color: string, width: number, ...points: number[]): void => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let k = 0; k < points.length; k += 2) g.lineTo(points[k], points[k + 1]);
      g.stroke();
    };
    for (const swing of [-stride, stride]) {
      const foot = swing * 0.26;
      line('#4b3a2c', 0.2, 0, -0.62, foot, -0.12);
      line('#2a1a10', 0.18, foot, -0.09, foot + 0.13, -0.09);
    }

    const angle = CARRY_ANGLE + (REACH_ANGLE - CARRY_ANGLE) * raise + stride * 0.02;
    const tipX = HAND_X + Math.cos(angle) * POLE;
    const tipY = HAND_Y + Math.sin(angle) * POLE;
    if (smug) line('#8a6238', 0.09, -0.62, 0, -0.62, -5.2);
    else if (p.glass) {
      const k = p.phase === 'cover' ? p.t / COVER : p.phase === 'lift' ? 1 - p.t / COVER : 0;
      // Out over the candle and up, then straight down.
      const over = clamp01(k / 0.6);
      const knobX = lerp(0.5, p.x, ease(over));
      const knobY = lerp(lerp(-6.6, CLEAR_Y, ease(clamp01(over * 1.7))), KNOB_Y, ease(clamp01((k - 0.6) / 0.4)));
      line('#8a6238', 0.09, HAND_X, HAND_Y, knobX, knobY);
      drawGlass(g, knobX, knobY);
    } else line('#8a6238', 0.09, HAND_X - Math.cos(angle) * 0.6, HAND_Y - Math.sin(angle) * 0.6, tipX, tipY);

    // Coat
    g.fillStyle = '#a5482f';
    g.beginPath();
    g.moveTo(-0.2, -1.42);
    g.lineTo(0.2, -1.42);
    g.quadraticCurveTo(0.36, -0.9, 0.42, -0.46);
    g.lineTo(-0.42, -0.46);
    g.quadraticCurveTo(-0.36, -0.9, -0.2, -1.42);
    g.fill();
    line('#6d2b1c', 0.05, 0.12, -1.3, 0.16, -0.5);
    // Arms folded, or one hand on the pole
    if (smug) {
      line('#7c3221', 0.19, -0.2, -1.22, -0.12, -0.94, 0.3, -1.02);
      line('#8f3d28', 0.17, 0.26, -1.2, 0.22, -0.9, -0.14, -1.06);
    } else line('#8a3a26', 0.2, 0, -1.28, 0.1, -1.02, HAND_X, HAND_Y);
    g.fillStyle = '#e9b98f';
    for (const [x, y, r] of [smug ? [0.32, -1.02, 0.08] : [HAND_X, HAND_Y, 0.1], [0.02, -1.7, 0.27], [0.29, -1.67, 0.07]]) {
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    // Scarf, trailing behind
    line('#d8a657', 0.16, -0.18, -1.43, 0.2, -1.43);
    line('#d8a657', 0.12, -0.18, -1.42, -0.42, -1.3 + stride * 0.05, -0.56, -1.12 - stride * 0.06);
    // Eye and cap
    g.fillStyle = '#20150e';
    g.beginPath();
    if (smug) {
      line('#20150e', 0.04, 0.08, -1.72, 0.2, -1.72);
      g.beginPath();
      g.arc(0.13, -1.62, 0.09, 0.2, 1.9);
      g.stroke();
    } else {
      g.arc(0.14, -1.73, p.t < 0 ? 0.055 : 0.038, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#4f6f5c';
    g.beginPath();
    g.arc(0, -1.8, 0.29, Math.PI, 0);
    g.closePath();
    g.roundRect(0.05, -1.87, 0.42, 0.09, 0.045);
    g.fill();

    if (smug || p.glass) {
      g.restore();
      return;
    }
    // The burning taper
    g.globalCompositeOperation = 'lighter';
    const beat = 1 + Math.sin(t * 17) * 0.12;
    const glow = g.createRadialGradient(tipX, tipY, 0, tipX, tipY, 1.7);
    glow.addColorStop(0, 'rgba(255,190,96,.5)');
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = glow;
    g.fillRect(tipX - 1.7, tipY - 1.7, 3.4, 3.4);
    g.fillStyle = 'rgba(255,214,130,.95)';
    g.beginPath();
    g.ellipse(tipX, tipY - 0.12, 0.09, 0.19 * beat, 0, 0, TAU);
    g.fill();
    g.restore();
  }
}

/** The glass cover, hanging from its knob. */
function drawGlass(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.moveTo(-0.78, 2.75);
  g.lineTo(-0.78, 1.15);
  g.bezierCurveTo(-0.78, 0.5, -0.4, 0.27, 0, 0.25);
  g.bezierCurveTo(0.4, 0.27, 0.78, 0.5, 0.78, 1.15);
  g.lineTo(0.78, 2.75);
  g.closePath();
  g.fillStyle = 'rgba(206,236,222,.13)';
  g.fill();
  g.strokeStyle = 'rgba(220,244,232,.72)';
  g.lineWidth = 0.08;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.beginPath();
  g.moveTo(-0.52, 1.1);
  g.lineTo(-0.52, 2.2);
  g.stroke();
  g.fillStyle = '#d8a657';
  g.beginPath();
  g.arc(0, 0.12, 0.15, 0, TAU);
  g.fill();
  g.restore();
}
