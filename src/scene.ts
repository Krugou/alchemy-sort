import { type Bottle, isComplete, type Move } from './engine';
import {
  HALF_WIDTH, interiorPath, MOUTH_Y, NECK, rotate, spillTilt, surfaceLevels,
} from './glass';
import { LIQUIDS, rgba, tint } from './palette';

interface Rect { x: number; y: number; w: number; h: number }
interface Home { x: number; y: number }

/** Animated, purely visual state of one bottle. */
interface View {
  x: number;
  y: number;
  lift: number;
  liftV: number;
  slosh: number;
  shake: number;
  cork: number;
}

interface Pour extends Move {
  /** Units in each bottle before the pour. */
  srcVolume: number;
  start: number;
  dir: 1 | -1;
  onDone: () => void;
}

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }

const PITCH = 2.85;
const ROW_UNITS = 7.5;
const TRAVEL = 0.27;
const RETURN = 0.3;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const pourTime = (count: number): number => 0.2 + 0.17 * count;

const GLYPHS = LIQUIDS.map((l) => new Path2D(l.glyph));

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private bg = document.createElement('canvas');
  private dpr = 1;
  private w = 0;
  private h = 0;
  private s = 20;
  private stage: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private homes: Home[] = [];
  private rowYs: number[] = [];
  private views: View[] = [];
  private bottles: Bottle[] = [];
  private pours: Pour[] = [];
  private sparks: Spark[] = [];
  private candle: { x: number; y: number; s: number } | null = null;
  private now = 0;
  private last = 0;

  selected = -1;
  symbols = false;
  onCork: () => void = () => {};
  reduced = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    const frame = (ms: number): void => {
      this.now = ms / 1000;
      const dt = Math.min(0.05, this.now - this.last);
      this.last = this.now;
      this.step(dt);
      this.draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /** Swap in a new set of bottles with no pour, for example on a new level or undo. */
  setBottles(bottles: Bottle[], fresh: boolean): void {
    this.finishPours();
    const old = this.bottles;
    this.bottles = bottles;
    if (fresh) this.views = [];
    this.views.length = Math.min(this.views.length, bottles.length);
    bottles.forEach((b, i) => {
      if (this.views[i] && old[i]?.length !== b.length) this.views[i].slosh = 1;
    });
  }

  /**
   * Measure the page and place the bottles; `glide` animates those already on
   * the shelf to their new spots. Returns hit areas in CSS pixels.
   */
  layout(stage: Rect, glide: boolean): Rect[] {
    this.stage = stage;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    for (const c of [this.canvas, this.bg]) {
      c.width = Math.round(this.w * this.dpr);
      c.height = Math.round(this.h * this.dpr);
    }

    const n = this.bottles.length;
    let rows = 1;
    this.s = 0;
    for (let r = 1; r <= Math.min(4, n); r++) {
      const s = Math.min(stage.w / (Math.ceil(n / r) * PITCH), stage.h / (r * ROW_UNITS), 46);
      if (s > this.s + 0.01) { this.s = s; rows = r; }
    }
    const s = this.s;
    const rowH = Math.min(stage.h / rows, ROW_UNITS * s * 1.18);
    const top = stage.y + (stage.h - rowH * rows) / 2;
    this.homes = [];
    this.rowYs = [];
    let left = n;
    let widest = 0;
    for (let r = 0; r < rows; r++) {
      const inRow = Math.ceil(left / (rows - r));
      left -= inRow;
      const y = top + rowH * (r + 1) - 0.42 * s;
      this.rowYs.push(y);
      const pitch = Math.min(stage.w / inRow, PITCH * s * 1.12);
      widest = Math.max(widest, pitch * inRow);
      for (let c = 0; c < inRow; c++) {
        this.homes.push({ x: stage.x + stage.w / 2 + (c - (inRow - 1) / 2) * pitch, y });
      }
    }
    this.homes.forEach((home, i) => {
      this.views[i] ??= { x: home.x, y: home.y - s * 0.8, lift: 0, liftV: 0, slosh: 1, shake: 0, cork: 0 };
      if (!glide) Object.assign(this.views[i], home);
    });

    const margin = (stage.w - widest) / 2;
    const shelf = this.rowYs[this.rowYs.length - 1];
    this.candle = margin > 130
      ? { x: stage.x + stage.w - Math.min(margin / 2, 170), y: shelf, s: Math.min(s, 30) }
      : null;
    this.paintBackground(margin > 130 ? stage.x + Math.min(margin / 2, 170) : null);

    return this.homes.map(({ x, y }) => ({
      x: x - 1.3 * s, y: y + (MOUTH_Y - 0.5) * s, w: 2.6 * s, h: 6.8 * s,
    }));
  }

  /** Begin the animation for a move that has already been applied to `after`. */
  pour(move: Move, after: Bottle[], onDone: () => void): { delay: number; duration: number } {
    const from = this.homes[move.from];
    const to = this.homes[move.to];
    const mid = this.stage.x + this.stage.w / 2;
    const dir = Math.abs(from.x - to.x) < 1 ? (to.x > mid ? 1 : -1) : from.x < to.x ? 1 : -1;
    this.pours.push({ ...move, srcVolume: this.bottles[move.from].length, start: this.now, dir, onDone });
    this.bottles = after;
    return { delay: TRAVEL, duration: pourTime(move.count) };
  }

  /** Complete running pours at once; with an index, only those that touch that bottle. */
  finishPours(touching?: number): void {
    const done = this.pours.filter((p) => touching === undefined || p.from === touching || p.to === touching);
    this.pours = this.pours.filter((p) => !done.includes(p));
    done.forEach((p) => p.onDone());
  }

  isPouringFrom(i: number): boolean { return this.pours.some((p) => p.from === i); }
  get busy(): boolean { return this.pours.length > 0; }
  shake(i: number): void { if (this.views[i]) this.views[i].shake = 1; }

  celebrate(): void {
    this.bottles.forEach((b, i) => { if (b.length) this.burst(i, LIQUIDS[b[0]].hex, 16); });
  }

  private burst(i: number, color: string, n: number): void {
    if (this.reduced.matches) return;
    const { x, y } = this.homes[i];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const v = (3 + Math.random() * 7) * this.s;
      const max = 0.6 + Math.random() * 0.8;
      this.sparks.push({
        x, y: y + MOUTH_Y * this.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: max, max, color: k % 3 ? color : '#ffe2a3', size: 0.03 + Math.random() * 0.06,
      });
    }
  }

  private step(dt: number): void {
    const now = this.now;
    const done = this.pours.filter((p) => now - p.start >= TRAVEL + pourTime(p.count) + RETURN);
    if (done.length) {
      this.pours = this.pours.filter((p) => !done.includes(p));
      done.forEach((p) => { this.views[p.from].lift = 0; this.views[p.from].liftV = 0; p.onDone(); });
    }
    const k = 1 - Math.exp(-dt * 13);
    this.views.forEach((v, i) => {
      const home = this.homes[i];
      if (!home) return;
      v.x = lerp(v.x, home.x, k);
      v.y = lerp(v.y, home.y, k);
      const goal = this.selected === i ? 0.55 : 0;
      v.liftV += ((goal - v.lift) * 420 - v.liftV * 26) * dt;
      v.lift += v.liftV * dt;
      v.slosh *= Math.exp(-dt * 2.6);
      v.shake = Math.max(0, v.shake - dt * 2.8);

      const corked = isComplete(this.bottles[i] ?? []) && !this.pours.some((p) => p.to === i);
      if (!corked) v.cork = 0;
      else if (v.cork < 1) {
        if (v.cork === 0) {
          this.onCork();
          this.burst(i, LIQUIDS[this.bottles[i][0]].hex, 14);
        }
        v.cork = Math.min(1, v.cork + dt * 3.2);
      }
    });
    for (const p of this.sparks) {
      p.life -= dt;
      p.vy += 9 * this.s * dt;
      p.vx *= 1 - 1.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);
  }

  // ---- Drawing -------------------------------------------------------------

  private paintBackground(booksX: number | null): void {
    const g = this.bg.getContext('2d')!;
    const { w, h, s } = this;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#111b17';
    g.fillRect(0, 0, w, h);

    // Panelled wall
    const panel = Math.max(64, Math.min(120, w / 9));
    for (let x = (w / 2) % panel - panel; x < w; x += panel) {
      g.fillStyle = 'rgba(0,0,0,.28)';
      g.fillRect(x, 0, 2, h);
      g.fillStyle = 'rgba(190,220,190,.03)';
      g.fillRect(x + 2, 0, 1, h);
    }

    // Lamplight
    const cx = this.candle ? this.candle.x : w * 0.5;
    const cy = this.candle ? this.candle.y - 5 * this.candle.s : h * 0.32;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    glow.addColorStop(0, 'rgba(255,176,84,.26)');
    glow.addColorStop(0.35, 'rgba(214,130,58,.11)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    const vignette = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    vignette.addColorStop(0, 'rgba(4,8,7,0)');
    vignette.addColorStop(1, 'rgba(4,8,7,.72)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, h);

    // Shelves
    const thick = Math.max(7, s * 0.42);
    for (const y of this.rowYs) {
      const shade = g.createLinearGradient(0, y + thick, 0, y + thick + s * 1.6);
      shade.addColorStop(0, 'rgba(0,0,0,.5)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = shade;
      g.fillRect(0, y + thick, w, s * 1.6);
      const wood = g.createLinearGradient(0, y, 0, y + thick);
      wood.addColorStop(0, '#6f4a2b');
      wood.addColorStop(0.22, '#4a2f1b');
      wood.addColorStop(1, '#2a1a10');
      g.fillStyle = wood;
      g.fillRect(0, y, w, thick);
      g.fillStyle = 'rgba(255,206,138,.32)';
      g.fillRect(0, y, w, 1);
    }

    if (booksX !== null) {
      const y = this.rowYs[this.rowYs.length - 1];
      const u = this.candle!.s;
      const books: [number, number, string, number][] = [
        [5.6, 1.05, '#54302c', 0], [5, 0.85, '#2f4a45', 0.25], [4.3, 0.95, '#6a5230', -0.2],
      ];
      let by = y;
      for (const [bw, bh, color, off] of books) {
        by -= bh * u;
        const x = booksX - (bw / 2 - off) * u;
        g.fillStyle = color;
        g.beginPath();
        g.roundRect(x, by, bw * u, bh * u - 1, [u * 0.3, 2, 2, u * 0.3]);
        g.fill();
        g.fillStyle = 'rgba(255,214,150,.28)';
        for (const band of [0.5, 0.75, bw - 0.9]) g.fillRect(x + band * u, by, 2, bh * u - 1);
        g.fillStyle = 'rgba(255,220,170,.14)';
        g.fillRect(x + 2, by, bw * u - 4, 1.5);
      }
    }
  }

  private draw(): void {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.bg.width) return;
    g.drawImage(this.bg, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.candle) this.drawCandle();

    const flying = new Set(this.pours.map((p) => p.from));
    this.homes.forEach((_, i) => {
      if (!flying.has(i) && i !== this.selected) this.drawResting(i);
    });
    if (this.selected >= 0 && !flying.has(this.selected)) this.drawResting(this.selected);
    this.pours.forEach((p) => this.drawPour(p));

    g.globalCompositeOperation = 'lighter';
    for (const p of this.sparks) {
      g.globalAlpha = clamp01(p.life / p.max) * 0.9;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * this.s, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  /** Units of a pour that have left the source, and that have landed in the target. */
  private progress(p: Pour): { left: number; landed: number; t: number } {
    const t = this.now - p.start;
    const u = (t - TRAVEL) / pourTime(p.count);
    return { t, left: p.count * ease(clamp01(u)), landed: p.count * ease(clamp01(u - 0.1 * (1 - clamp01(u)))) };
  }

  /** What is visibly in a bottle right now, as [colour, volume] from the bottom up. */
  private contents(i: number): [number, number][] {
    const runs: [number, number][] = [];
    const add = (c: number, v: number): void => {
      const lastRun = runs[runs.length - 1];
      if (lastRun?.[0] === c) lastRun[1] += v;
      else runs.push([c, v]);
    };
    for (const c of this.bottles[i] ?? []) add(c, 1);
    for (const p of this.pours) {
      const { left, landed } = this.progress(p);
      if (p.from === i) add(p.color, p.count - left);
      if (p.to === i) add(p.color, landed - p.count);
    }
    return runs.filter((r) => r[1] > 0.001);
  }

  private drawResting(i: number): void {
    const v = this.views[i];
    const s = this.s;
    const shake = this.reduced.matches ? 0 : Math.sin(v.shake * 26) * v.shake * 0.16 * s;
    const runs = this.contents(i);
    const color = runs.length ? LIQUIDS[runs[runs.length - 1][0]].hex : '#cfe6da';
    const y = v.y - v.lift * s;

    // Coloured light on the shelf, and a halo while the bottle is held or finished.
    const g = this.ctx;
    g.save();
    g.translate(v.x, v.y);
    g.scale(1, 0.16);
    const pool = g.createRadialGradient(0, 0, 0, 0, 0, 1.7 * s);
    pool.addColorStop(0, rgba(color, runs.length ? 0.42 : 0.1));
    pool.addColorStop(1, rgba(color, 0));
    g.fillStyle = pool;
    g.fillRect(-2 * s, -2 * s, 4 * s, 4 * s);
    g.restore();
    const halo = Math.max(clamp01(v.lift / 0.55), v.cork * 0.4);
    if (halo > 0.01) this.halo(v.x, y - 2.9 * s, color, halo);
    this.drawBottle(v.x + shake, y, 0, runs, i, v.cork);
  }

  private halo(x: number, y: number, color: string, strength: number): void {
    const g = this.ctx;
    const s = this.s;
    g.save();
    g.translate(x, y);
    g.scale(1, 1.9);
    const r = g.createRadialGradient(0, 0, 0.6 * s, 0, 0, 2.4 * s);
    r.addColorStop(0, rgba(color, 0.5 * strength));
    r.addColorStop(1, rgba(color, 0));
    g.fillStyle = r;
    g.fillRect(-2.4 * s, -2.4 * s, 4.8 * s, 4.8 * s);
    g.restore();
  }

  private drawPour(p: Pour): void {
    const s = this.s;
    const { t, left, landed } = this.progress(p);
    const tv = this.views[p.to];
    const home = this.views[p.from];
    const lipX = tv.x - p.dir * 0.12 * s;
    const lipY = tv.y - tv.lift * s + (MOUTH_Y - 0.45) * s;
    const pose = (volume: number): [number, number, number] => {
      const a = spillTilt(volume) * p.dir;
      const [lx, ly] = rotate(p.dir * NECK, MOUTH_Y, a);
      return [lipX - lx * s, lipY - ly * s, a];
    };
    const end = TRAVEL + pourTime(p.count);
    let [x, y, a] = pose(p.srcVolume - left);
    if (t < TRAVEL) {
      const e = ease(clamp01(t / TRAVEL));
      x = lerp(home.x, x, e);
      y = lerp(home.y - 0.55 * s, y, e);
      a *= e * e;
    } else if (t > end) {
      const e = ease(clamp01((t - end) / RETURN));
      x = lerp(x, home.x, e);
      y = lerp(y, home.y, e);
      a *= 1 - e;
    }

    const volume = this.contents(p.to).reduce((n, r) => n + r[1], 0);
    if (left > 0.001 && landed < p.count - 0.001) {
      const g = this.ctx;
      const surface = tv.y + surfaceLevels([Math.max(0.02, volume)], 0)[0] * s;
      const u = (t - TRAVEL) / pourTime(p.count);
      const head = lerp(lipY, surface, clamp01(u / 0.1));
      const tail = lerp(lipY, surface, clamp01((u - 0.92) / 0.08));
      const width = 0.3 * s * clamp01(0.45 + Math.sin(clamp01(u) * Math.PI));
      const color = LIQUIDS[p.color].hex;
      const wob = this.reduced.matches ? 0 : Math.sin(this.now * 31) * 0.03 * s;
      g.lineCap = 'round';
      const line = (w: number, c: string, dx: number): void => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(lipX + dx, tail);
        g.quadraticCurveTo(tv.x + dx + wob, lerp(tail, head, 0.25), tv.x + dx, head);
        g.stroke();
      };
      line(width, color, 0);
      line(width * 0.28, tint(color, 0.5), -width * 0.16);
      tv.slosh = Math.max(tv.slosh, 0.8);
    }
    this.halo(x + Math.sin(a) * 2.9 * s, y - Math.cos(a) * 2.9 * s, LIQUIDS[p.color].hex, 0.35);
    this.drawBottle(x, y, a, this.contents(p.from), p.from, 0);
  }

  private drawBottle(x: number, y: number, tilt: number, runs: [number, number][], seed: number, cork: number): void {
    const g = this.ctx;
    const still = this.reduced.matches;
    const t = still ? 0 : this.now;
    g.save();
    g.translate(x, y);
    g.scale(this.s, this.s);
    g.rotate(tilt);

    // Glass back wall
    g.fillStyle = 'rgba(196,232,216,.075)';
    g.fill(interiorPath);

    if (runs.length) {
      const totals: number[] = [];
      runs.reduce((sum, r) => (totals.push(sum + r[1]), sum + r[1]), 0);
      const levels = surfaceLevels(totals, tilt);
      g.save();
      g.clip(interiorPath);
      g.rotate(-tilt);
      const span = 8;
      // Painter's order: the top liquid fills everything, then lower ones cover it.
      for (let r = runs.length - 1; r >= 0; r--) {
        const color = LIQUIDS[runs[r][0]].hex;
        const ly = levels[r];
        const top = r === runs.length - 1;
        g.fillStyle = color;
        g.beginPath();
        if (top) {
          const amp = still ? 0 : 0.018 + 0.09 * (this.views[seed]?.slosh ?? 0);
          g.moveTo(-span, ly);
          for (let k = -span; k <= span; k += 0.25) {
            g.lineTo(k, ly + Math.sin(k * 2.4 + t * 5.5 + seed) * amp);
          }
          g.lineTo(span, 9);
          g.lineTo(-span, 9);
          g.fill();
          g.strokeStyle = tint(color, 0.55);
          g.lineWidth = 0.11;
          g.stroke();
        } else {
          g.fillRect(-span, ly, span * 2, 9 - ly);
          g.fillStyle = 'rgba(255,255,255,.16)';
          g.fillRect(-span, ly, span * 2, 0.05);
        }
      }
      g.rotate(tilt);

      // Shimmer: a soft band of light drifting up through the liquid
      if (!still) {
        const bandY = -((t * 0.55 + seed * 1.37) % 8) + 1;
        const band = g.createLinearGradient(-1, bandY - 0.9, 1, bandY + 0.9);
        band.addColorStop(0.2, 'rgba(255,255,255,0)');
        band.addColorStop(0.5, 'rgba(255,255,255,.12)');
        band.addColorStop(0.8, 'rgba(255,255,255,0)');
        g.fillStyle = band;
        g.fillRect(-1, bandY - 2, 2, 4);
      }
      if (Math.abs(tilt) < 0.05) {
        const surface = levels[levels.length - 1];
        if (!still) {
          for (let k = 0; k < 5; k++) {
            const speed = 0.35 + ((seed * 7 + k * 13) % 10) * 0.045;
            const by = -((t * speed + k * 1.9 + seed) % 5);
            if (by < surface + 0.12) continue;
            const bx = Math.sin(k * 2.7 + seed) * 0.62 + Math.sin(t * 2 + k) * 0.06;
            g.fillStyle = 'rgba(255,255,255,.34)';
            g.beginPath();
            g.arc(bx, by, 0.045 + (k % 3) * 0.025, 0, TAU);
            g.fill();
          }
        }
        if (this.symbols) this.drawGlyphs(runs);
      }

      // Cylinder shading, over the liquid only
      const shade = g.createLinearGradient(-1, 0, 1, 0);
      shade.addColorStop(0, 'rgba(0,0,0,.34)');
      shade.addColorStop(0.24, 'rgba(255,255,255,.04)');
      shade.addColorStop(0.6, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,.4)');
      g.fillStyle = shade;
      const surfaceTop = Math.abs(tilt) < 0.05 ? levels[levels.length - 1] : MOUTH_Y;
      g.fillRect(-1, surfaceTop, 2, -surfaceTop);
      g.restore();
    }

    // Glass front: rim, etched marks, highlights, lip
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(214,240,226,.5)';
    g.lineWidth = 0.1;
    g.stroke(interiorPath);
    g.strokeStyle = 'rgba(255,255,255,.3)';
    g.lineWidth = 0.05;
    g.beginPath();
    for (const mark of MARKS) { g.moveTo(HALF_WIDTH - 0.12, mark); g.lineTo(HALF_WIDTH - 0.42, mark); }
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.42)';
    g.lineWidth = 0.15;
    g.beginPath();
    g.moveTo(-0.72, -4.45);
    g.lineTo(-0.72, -1.5);
    g.moveTo(-0.72, -1.12);
    g.lineTo(-0.72, -0.95);
    g.stroke();

    if (cork > 0) {
      const u = clamp01(cork * 1.5);
      const drop = (1 - u * u) * 1.6 - Math.sin(clamp01(cork * 3 - 2) * Math.PI) * 0.09;
      const cy = MOUTH_Y - 0.42 - drop;
      g.globalAlpha = clamp01(cork * 5);
      const body = g.createLinearGradient(-0.6, 0, 0.6, 0);
      body.addColorStop(0, '#8a5f38');
      body.addColorStop(0.35, '#d3a36b');
      body.addColorStop(1, '#7c5230');
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(-0.62, cy);
      g.lineTo(0.62, cy);
      g.lineTo(0.53, cy + 0.95);
      g.lineTo(-0.53, cy + 0.95);
      g.fill();
      g.fillStyle = 'rgba(255,236,200,.45)';
      g.fillRect(-0.62, cy, 1.24, 0.09);
      g.globalAlpha = 1;
    }
    g.fillStyle = 'rgba(206,236,222,.3)';
    g.strokeStyle = 'rgba(232,250,240,.7)';
    g.lineWidth = 0.07;
    g.beginPath();
    g.roundRect(-0.82, MOUTH_Y - 0.04, 1.64, 0.27, 0.13);
    g.fill();
    g.stroke();
    g.restore();
  }

  private drawGlyphs(runs: [number, number][]): void {
    const g = this.ctx;
    let unit = 0;
    for (const [color, volume] of runs) {
      for (let k = 0; k < Math.round(volume) && unit < GLYPH_YS.length; k++, unit++) {
        g.save();
        g.translate(0, GLYPH_YS[unit]);
        g.scale(0.36, 0.36);
        g.lineWidth = 0.3;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = GLYPH_INK[color];
        g.stroke(GLYPHS[color]);
        g.restore();
      }
    }
  }

  private drawCandle(): void {
    const g = this.ctx;
    const { x, y, s } = this.candle!;
    const t = this.reduced.matches ? 0 : this.now;
    const flick = 1 + Math.sin(t * 9.3) * 0.05 + Math.sin(t * 23.7) * 0.035;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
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
    g.strokeStyle = '#2a1c10';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(0, -3.5);
    g.lineTo(0.03, -3.85);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(0, -4.4, 0, 0, -4.4, 5.5 * flick);
    glow.addColorStop(0, 'rgba(255,190,96,.42)');
    glow.addColorStop(0.3, 'rgba(255,150,60,.13)');
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = glow;
    g.fillRect(-6, -10.4, 12, 12);
    const lean = Math.sin(t * 2.1) * 0.07;
    for (const [size, color] of [[1, 'rgba(255,150,52,.9)'], [0.6, 'rgba(255,226,150,.95)']] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(lean, -3.7 - 1.45 * size * flick);
      g.bezierCurveTo(0.4 * size, -3.7 - 0.8 * size, 0.36 * size, -3.7, 0, -3.7);
      g.bezierCurveTo(-0.36 * size, -3.7, -0.4 * size, -3.7 - 0.8 * size, lean, -3.7 - 1.45 * size * flick);
      g.fill();
    }
    g.restore();
  }
}

const MARKS = surfaceLevels([1, 2, 3, 4], 0);
const GLYPH_YS = MARKS.map((y, i) => (y + (MARKS[i - 1] ?? 0)) / 2);
/** Dark ink on bright liquids, pale ink on dark ones. */
const GLYPH_INK = LIQUIDS.map(({ hex }) => {
  const n = parseInt(hex.slice(1), 16);
  const luma = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  return luma > 118 ? 'rgba(20,12,8,.72)' : 'rgba(255,246,228,.85)';
});
