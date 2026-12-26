import { Books } from './books';
import { Candle, type Place } from './candle';
import { BY_BOOKS, BY_CANDLE, Cat } from './cat';
import { CLUMSY, drawCork, Errand } from './errand';
import { Penguin, type Point, SLIPPERY } from './penguin';
import { Bedtime, type Visit } from './bedtime';
import { type Guest, POTENT, SideEffect } from './fumes';
import { drawStamp, Inspector, RANDOM_CHECK } from './inspector';
import { BORED, drawBack, drawLegs, drawWatch, LATE, SULK, sulking } from './moods';
import { type Holiday, holidayOn, today } from './calendar';
import { AGAIN, Festival, FIRST, type Hall } from './festival';
import { BY_RIBBON, HOLE, Mouse } from './mouse';
import { Snails } from './snails';
import { Reflection } from './reflection';
import { Genie, HEADROOM, RARE } from './genie';
import { Helper } from './helper';
import { isNight, sprout } from './lamplighter';
import { STAGE, Troupe } from './troupe';
import type { Bottle } from './engine';
import { colorOf, hotAt, hotTarget, isFrozen, isHot, type WorldMove } from './modes';
import {
  HALF_WIDTH, interiorPath, MOUTH_Y, NECK, rotate, spillTilt, surfaceLevels,
} from './glass';
import { HIDDEN, LIQUIDS, rgba, tint } from './palette';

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
  /** Time left of a hiccup. */
  hic: number;
  /** How clearly it shows that the held bottle can be poured here, and in which colour. */
  hint: number;
  /** Time left of seeing stars. */
  dizzy: number;
  hintColor: number;
  /** Time left of sulking. */
  sulk: number;
  cork: number;
  /** 1 on the shelf, 0 once put away. */
  shown: number;
  /** Time left of the swirl after two colours fuse, and which colours to swirl. */
  swirl: number;
  swirlColors: [number, number];
}

/** One set of bottles. The reflection is laid out upside down and drawn through a flip. */
interface World { bottles: Bottle[]; homes: Home[]; views: View[]; sign: 1 | -1 }

interface Pour extends WorldMove {
  world: number;
  /** Units in each bottle before the pour. */
  srcVolume: number;
  start: number;
  dir: 1 | -1;
  onDone: () => void;
}

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; sign: 1 | -1 }

const PITCH = 2.85;
const ROW_UNITS = 7.5;
const MIRROR_ROW_UNITS = 14.4;
const TRAVEL = 0.27;
const RETURN = 0.3;
/** How far to the side of its target a bottle pouring through its tube stands, and how far above. */
const REACH = 1.95;
const RAISE = 1.5;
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
  private rowYs: number[] = [];
  private worlds: World[] = [];
  private pours: Pour[] = [];
  private sparks: Spark[] = [];
  /** Where the candle stands, if there is room for one. */
  private candle: Place | null = null;
  readonly flame = new Candle();
  /** Where the books lie, on the same screens as the candle. */
  private pile: Place | null = null;
  readonly books = new Books();
  /** Where the cat sleeps, in front of the bottles. */
  private rug: Place | null = null;
  readonly cat = new Cat();
  private bubbles: { x: number; y: number; r: number; life: number; color: string; sign: 1 | -1 }[] = [];
  /** The candle's corner in the mirror mode's reflection. */
  private mirror = new Reflection();
  /** A cork that got away, and the run for a new one. */
  private errand: Errand | null = null;
  private penguin = new Penguin();
  /** The penguin has already come by during this nap. */
  private passed = false;
  private genie: Genie | null = null;
  private helper = new Helper();
  /** Where the helper has room to stand. */
  private spare: Place | null = null;
  private troupe: Troupe | null = null;
  private partyDue = false;
  private inspector: Inspector | null = null;
  /** The approved bottle, and when that was. */
  private stamp: { bottle: number; at: number } | null = null;
  private notice: Bedtime | null = null;
  private noticeDue: Visit | null = null;
  private effect: SideEffect | null = null;
  private festival: Festival | null = null;
  /** Seconds until the next show, on a holiday. */
  private showIn = FIRST;
  readonly mouse = new Mouse();
  /** Chances the mouse has had during this quiet spell, and during this nap. */
  private squeezed = { quiet: false, nap: false };
  readonly snails = new Snails();
  /** A phone, and room for somebody wider than one person beside the last bottle. */
  private small = false;
  private roomy = false;
  /** Seconds the same bottle has been held. */
  private held = 0;
  private holding = -1;
  /** The player is stuck, and somebody could point that out. */
  needsHelp = false;
  /** The copper pipe from end to end, along the top of the shelves. */
  private slide: Point[] = [];
  /** Seconds since these bottles were put out. */
  private age = 0;
  /** Seconds since the player last did anything. */
  private quiet = 0;
  private now = 0;
  private last = 0;

  selected = -1;
  symbols = false;
  /** Units in the dark, counted from the bottom of each bottle. */
  hidden: number[] = [];
  /** Bottles with a tube that pours their bottom layer. */
  taps: number[] = [];
  /** Lay the shelves out as one winding line, joined by a copper pipe, so that neighbours always stand side by side. */
  piped = false;
  /** Finished bottles taken off the shelves. The others close up around them. */
  away: boolean[] = [];
  /** Pours made so far, for the countdown on volatile layers. */
  pourCount = 0;
  isCorked: (world: number, i: number) => boolean = () => false;
  onCork: () => void = () => {};
  /** The colour each bottle would get from the one being held, or null where it cannot be poured. */
  targets: (number | null)[][] = [];
  onSlip: () => void = () => {};
  onSlide: () => void = () => {};
  onChase: () => void = () => {};
  onGenie: () => void = () => {};
  onBounce: () => void = () => {};
  onFitted: () => void = () => {};
  onImpatient: () => void = () => {};
  onStamp: () => void = () => {};
  onHiccup: () => void = () => {};
  onFaint: () => void = () => {};
  onEffect: () => void = () => {};
  onFestival: (holiday: Holiday) => void = () => {};
  /** Written on the lamplighter's sign, and on the inspector's label. */
  words = { still: '', approved: '', festival: {} as Record<Holiday, string> };
  /** Something covers the shelf, so visitors had better wait. */
  isCovered: () => boolean = () => false;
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
  setBottles(worlds: Bottle[][], fresh: boolean): void {
    this.finishPours();
    const old = this.worlds;
    this.errand = null;
    this.genie = null;
    this.troupe = null;
    this.partyDue = false;
    this.inspector?.leave();
    if (fresh) {
      this.inspector = null;
      this.effect = null;
      this.stamp = null;
      this.helper.leave();
      this.sparks = [];
      this.age = 0;
    }
    this.worlds = worlds.map((bottles, w) => {
      const views = fresh ? [] : old[w]?.views ?? [];
      bottles.forEach((b, i) => {
        if (views[i] && old[w].bottles[i]?.length !== b.length) views[i].slosh = 1;
      });
      return { bottles, views, homes: old[w]?.homes ?? [], sign: w ? -1 : 1 };
    });
  }

  /** Update what the bottles hold once every pour has landed. */
  settle(worlds: Bottle[][]): void {
    if (!this.pours.length) this.worlds.forEach((world, w) => { world.bottles = worlds[w]; });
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

    const shown = this.worlds[0].bottles.flatMap((_, i) => (this.away[i] ? [] : [i]));
    const n = Math.max(1, shown.length);
    const mirrored = this.worlds.length > 1;
    const rowUnits = mirrored ? MIRROR_ROW_UNITS : ROW_UNITS;
    let rows = 1;
    this.s = 0;
    for (let r = 1; r <= Math.min(4, n); r++) {
      const s = Math.min(stage.w / (Math.ceil(n / r) * PITCH), stage.h / (r * rowUnits), 46);
      if (s > this.s + 0.01) { this.s = s; rows = r; }
    }
    const s = this.s;
    const rowH = Math.min(stage.h / rows, rowUnits * s * 1.18);
    const top = stage.y + (stage.h - rowH * rows) / 2;
    const spots: Home[] = [];
    this.rowYs = [];
    let left = n;
    let widest = 0;
    for (let r = 0; r < rows; r++) {
      const inRow = Math.ceil(left / (rows - r));
      left -= inRow;
      const y = top + rowH * (r + 1) - (mirrored ? 7.1 : 0.42) * s;
      this.rowYs.push(y);
      const pitch = Math.min(stage.w / inRow, PITCH * s * 1.12);
      widest = Math.max(widest, pitch * inRow);
      for (let k = 0; k < inRow; k++) {
        const c = this.piped && r % 2 ? inRow - 1 - k : k;
        spots.push({ x: stage.x + stage.w / 2 + (c - (inRow - 1) / 2) * pitch, y });
      }
    }
    // A bottle that is away stays where it was, out of sight.
    const homes = this.worlds[0].bottles.map((_, i) =>
      (this.away[i] ? this.worlds[0].homes[i] ?? spots[0] : spots[shown.indexOf(i)]));
    this.worlds.forEach((world) => {
      world.homes = world.sign === 1 ? homes : homes.map(({ x, y }) => ({ x, y: -(y + this.thickness) }));
      world.homes.forEach((home, i) => {
        world.views[i] ??= {
          x: home.x, y: home.y - s * 0.8, lift: 0, liftV: 0, slosh: 1, shake: 0, hic: 0, dizzy: 0, hint: 0, hintColor: 0, sulk: 0, cork: 0, shown: this.away[i] ? 0 : 1, swirl: 0, swirlColors: [0, 0],
        };
        if (!glide || world.views[i].shown < 0.02) Object.assign(world.views[i], home);
      });
    });

    const margin = (stage.w - widest) / 2;
    const shelf = this.rowYs[this.rowYs.length - 1];
    this.candle = margin > 130
      ? { x: stage.x + stage.w - Math.min(margin / 2, 170), y: shelf, s: Math.min(s, 30) }
      : null;
    this.pile = this.candle && { ...this.candle, x: stage.x + Math.min(margin / 2, 170) };
    this.findRoom(spots.filter((p) => p.y === shelf), shelf);
    this.paintBackground();
    if (this.piped) this.paintPipe(spots);
    this.slide = this.piped ? this.wayDown(spots) : [];

    return homes.map(({ x, y }) => ({
      x: x - 1.3 * s, y: y + (MOUTH_Y - 0.5) * s, w: 2.6 * s, h: (mirrored ? 13.4 : 6.8) * s,
    }));
  }

  /** Visitors may stand in front of the bottles on a large screen. On a phone they need a free piece of shelf, or stay away. */
  private findRoom(row: Home[], y: number): void {
    const { stage, s } = this;
    const unit = Math.min(s, 30);
    const small = this.small = Math.min(this.w, this.h) < 500;
    const left = Math.min(...row.map((p) => p.x)) - 1.15 * s - stage.x;
    const last = Math.max(...row.map((p) => p.x)) + 1.15 * s;
    const right = stage.x + stage.w - last;
    // A cat can curl up a little tighter if it has to.
    const cat = Math.min(unit, left / 3.1);
    if (this.pile) this.rug = { x: this.pile.x + BY_BOOKS * unit, y, s: unit };
    else if (cat >= unit * 0.72) this.rug = { x: stage.x + left / 2, y, s: cat };
    else this.rug = small ? null : { x: this.w * 0.42, y, s: unit };
    if (right >= 2.2 * unit) this.spare = { x: last + 1.1 * unit, y, s: unit };
    else this.spare = small ? null : { x: Math.min(last, stage.x + stage.w - 1.2 * unit), y, s: unit };
    this.roomy = !small || right >= 5 * unit;
  }

  /** Where the cat is at home on this visit. */
  private get bed(): Place | null {
    return this.cat.spot === 'candle' ? this.candle && { ...this.candle, x: this.candle.x + BY_CANDLE * this.candle.s } : this.rug;
  }

  /** Somebody is out on the shelf already. There is only one lamplighter. */
  private get occupied(): boolean { return !!this.errand || this.helper.here || !!this.troupe || !!this.inspector || !!this.notice || !!this.effect || !!this.festival; }

  /** Every tenth level: the household takes a bow, if there is a stage for it. */
  party(): void { this.partyDue = this.stage.w >= STAGE * 14; }

  dizzy(): void { this.worlds.forEach(({ views }) => views.forEach((v) => { v.dizzy = 3.2; })); }

  /** The player has been here for an hour, or two. */
  visit(visit: Visit): void { this.noticeDue = visit; }

  /** The bottle turns its back on whoever keeps asking. */
  sulk(i: number): void { this.worlds.forEach(({ views }) => { views[i].sulk = SULK; }); }

  /** Whether everybody is at home and the candle can do without help. */
  private get free(): boolean { return !this.occupied && !this.flame.person && !this.flame.out && !this.genie && !this.partyDue; }

  /** A bottle has just been corked: somebody may take an interest. */
  private corked(i: number): void {
    if (this.reduced.matches || this.age < 1) return;
    // Fireworks, on phones as well
    if (holidayOn(today()) === 'newyear') for (const k of [0, 2, 4, 6]) this.burst(0, i, LIQUIDS[k].hex, 14);
    if (this.worlds.length > 1) return;
    const luck = Math.random();
    if (luck < POTENT) this.release(i);
    else if (luck < POTENT + RANDOM_CHECK) this.inspect();
  }

  /** The fumes find whoever is out already, or somebody who was just passing. */
  private release(i: number): void {
    if (this.flame.person || this.errand || this.helper.here) {
      sprout();
      this.onEffect();
      return;
    }
    if (!this.free || !this.spare || !this.roomy) return;
    const guests: Guest[] = this.cat.phase === 'away' ? ['cat', 'penguin', 'lamplighter'] : ['penguin', 'lamplighter'];
    const guest = guests[Math.floor(Math.random() * guests.length)];
    this.effect = new SideEffect(guest, i, LIQUIDS[colorOf(this.worlds[0].bottles[i][0])].hex, this.spareEdge);
    this.effect.onEffect = () => this.onEffect();
  }

  /** To the finished bottle on the lowest shelf that is nearest to a side of the screen. */
  private inspect(): void {
    if (!this.free || this.small) return;
    const { homes } = this.worlds[0];
    const shelf = this.rowYs[this.rowYs.length - 1];
    const reach = (i: number): number => Math.min(homes[i].x, this.w - homes[i].x);
    const [i] = homes.map((_, k) => k).filter((k) => homes[k].y === shelf && !this.away[k] && this.isCorked(0, k) && this.stamp?.bottle !== k).sort((a, b) => reach(a) - reach(b));
    if (i === undefined) return;
    const side = homes[i].x > this.w / 2 ? 1 : -1;
    const inspector = new Inspector(i, side, this.inspectorEdge(i, side));
    inspector.onStamp = () => {
      this.stamp = { bottle: i, at: this.now };
      this.onStamp();
    };
    inspector.onHiccup = () => {
      this.hiccup(i);
      this.onHiccup();
    };
    inspector.onFaint = () => this.onFaint();
    this.inspector = inspector;
  }

  private get personSize(): number { return Math.min(this.s, 30); }
  private inspectorX(i: number, side: number): number { return this.worlds[0].homes[i].x + side * (1.1 * this.s + 1.05 * this.personSize); }
  private inspectorEdge(i: number, side: number): number {
    const x = this.inspectorX(i, side);
    return (side === 1 ? this.w - x : x) / this.personSize + 1.5;
  }
  private get spareEdge(): number { return this.spare ? (this.w - this.spare.x) / this.spare.s + 2.5 : 0; }

  private get hall(): Hall {
    const s = this.personSize;
    const y = this.rowYs[this.rowYs.length - 1];
    return { half: this.w / 2 / s, at: ((this.spare?.x ?? 0) - this.w / 2) / s, top: y / s };
  }

  private stepFestival(dt: number, still: boolean): void {
    const { festival } = this;
    if (festival) {
      if (this.needsHelp || this.flame.out) festival.hurry();
      festival.step(dt, this.hall);
      if (festival.done || !this.spare || !this.roomy) this.festival = null;
      return;
    }
    const holiday = holidayOn(today());
    this.showIn -= dt;
    if (!holiday || this.showIn > 0 || still || !this.free || !this.spare || !this.roomy || this.needsHelp || this.isCovered() || this.noticeDue) return;
    if (Festival.needsCat(holiday) && this.cat.phase !== 'away') return;
    this.showIn = AGAIN;
    this.festival = new Festival(holiday);
    this.festival.onCue = () => this.onFestival(holiday);
  }

  private stepGuests(dt: number, still: boolean): void {
    const { inspector, effect, notice, spare, mouse, cat, pile } = this;
    if (inspector) {
      if (inspector.bottle >= this.worlds[0].homes.length || this.away[inspector.bottle] || !this.isCorked(0, inspector.bottle)) inspector.leave();
      inspector.step(dt, this.inspectorEdge(inspector.bottle, inspector.side));
      if (inspector.phase === 'done' || this.small) this.inspector = null;
    }
    if (this.stamp && !this.isCorked(0, this.stamp.bottle)) this.stamp = null;

    if (effect) {
      effect.step(dt, this.spareEdge, spare ? spare.y / spare.s + 1 : 0);
      if (effect.phase === 'done' || !spare || !this.roomy) this.effect = null;
    }

    if (this.noticeDue && this.free && !this.isCovered() && !this.needsHelp) {
      // Where there is no room for them, they never ask.
      if (spare && this.roomy) this.notice = new Bedtime(this.noticeDue, this.spareEdge, still);
      this.noticeDue = null;
    }
    if (notice) {
      notice.step(dt, this.spareEdge, still, this.needsHelp || this.flame.out);
      if (notice.phase === 'done' || !spare || !this.roomy) this.notice = null;
    }

    const hole = pile ? pile.x / pile.s : 0;
    const chance = (): void => { if (Math.random() < 0.5) mouse.start(hole + BY_RIBBON + 1.5); };
    if (hole >= HOLE && !still && this.worlds.length === 1 && this.books.mark === 'ribbon') {
      if (this.quiet < 1) this.squeezed.quiet = false;
      else if (this.quiet > 22 && this.quiet < 40 && !this.squeezed.quiet) {
        this.squeezed.quiet = true;
        chance();
      }
      if (!cat.slept) this.squeezed.nap = false;
      else if (cat.slept > 9 && cat.spot === 'books' && !this.squeezed.nap) {
        this.squeezed.nap = true;
        chance();
      }
    }
    mouse.step(dt, this.quiet < 0.5, hole + BY_RIBBON + 1.5);
    cat.sigh = mouse.here && cat.slept > 0 && cat.spot === 'books';
    if (cat.sigh) cat.peek = true;

    this.snails.step(dt, !still && !this.small && this.worlds.length === 1);
  }

  private stepVisitors(dt: number): void {
    const still = this.reduced.matches;
    const { cat, candle, penguin } = this;
    this.quiet += dt;

    if (this.partyDue && !this.occupied && !this.flame.person && !this.flame.out && !this.genie) {
      this.partyDue = false;
      this.troupe = new Troupe();
      this.troupe.onSlide = () => this.onSlide();
      cat.vanish();
    }
    this.troupe?.step(dt, this.w / 2 / this.troupeSize, still);
    if (this.troupe?.done) this.troupe = null;

    const fits = !!this.spare && !this.flame.out && !this.flame.person && !this.errand && !this.troupe
      && !this.inspector && !this.notice && !this.effect && !this.festival;
    const spare = this.spare ?? { x: 0, s: 1 };
    this.helper.step(dt, this.needsHelp && fits, (this.w - spare.x) / spare.s + 1.5, still);

    // Beside the candle there must be room for the cat, and a flame to swish at.
    const beside = candle ? (this.w - candle.x) / candle.s : 0;
    const warm = beside > 4.6 && this.worlds.length === 1 && this.flame.lit > 0.9 && !this.flame.covered && !this.flame.person;
    const there = cat.phase !== 'away' && cat.spot === 'candle';
    if (cat.phase !== 'away' && !this.bed) cat.vanish();
    cat.step(dt, this.rug && !this.troupe ? this.quiet : 0, this.rug ? this.rug.x / this.rug.s + 3 : 0,
      !!this.pile && this.books.hasTop, still, warm || there ? beside - BY_CANDLE + 3 : undefined);
    this.flame.hush = cat.slept > 0 && cat.spot === 'candle';

    if (!cat.slept) this.passed = false;
    if (this.piped && !still && cat.slept > 35 && cat.spot === 'books' && !this.passed) {
      this.passed = true;
      if (this.canSlide && penguin.start()) this.onSlide();
    }
    const p = penguin.at(this.slide);
    cat.peek = false;
    if (p && this.rug && cat.slept && cat.spot === 'books' && Math.abs(p.y - this.rug.y) < 1) {
      const dir = Math.cos(p.angle) < 0 ? -1 : 1;
      const past = ((p.x - this.rug.x) * dir) / this.rug.s;
      cat.peek = past > -9;
      if (past > 2) {
        cat.chase(dir, (penguin.pace(this.slide) / this.rug.s) * 1.05, this.w / this.rug.s + 4);
        this.onChase();
      }
    }

    this.stepGuests(dt, still);
    this.stepFestival(dt, still);

    this.books.night = isNight(today());
    this.books.reading = cat.slept > 20 && cat.spot === 'books';
    this.books.push = cat.push;
    this.books.step(dt, cat.phase === 'away');
  }

  private get troupeSize(): number { return Math.min(this.s, 30, this.stage.w / STAGE); }

  /** The pipe has to stay clear of the sides of the screen at its bends. */
  private get canSlide(): boolean {
    const room = 0.7 * Math.min(this.s, 30);
    return this.slide.length > 1 && this.slide.slice(1, -1).every(({ x }) => x > room && x < this.w - room);
  }

  /** Begin the animation for a pour; `after` is what each world holds once it lands. */
  pour(moves: (WorldMove | null)[], after: Bottle[][], onDone: () => void): { delay: number; duration: number } {
    let duration = 0;
    moves.forEach((move, w) => {
      const world = this.worlds[w];
      if (move) {
        const from = world.homes[move.from];
        const to = world.homes[move.to];
        const mid = this.stage.x + this.stage.w / 2;
        let dir: 1 | -1 = Math.abs(from.x - to.x) < 1 ? (to.x > mid ? 1 : -1) : from.x < to.x ? 1 : -1;
        if (move.siphon) {
          // Stand on the other side rather than off the edge of the shelf.
          const x = to.x - dir * REACH * this.s;
          if (x < this.stage.x + this.s || x > this.stage.x + this.stage.w - this.s) dir = dir === 1 ? -1 : 1;
        }
        this.pours.push({
          ...move, world: w, srcVolume: world.bottles[move.from].length, start: this.now, dir, onDone,
        });
        duration = Math.max(duration, pourTime(move.count));
      }
      world.bottles = after[w];
      // No time for moods now.
      if (move) for (const i of [move.from, move.to]) world.views[i].sulk = 0;
    });
    return { delay: TRAVEL, duration };
  }

  /** Complete running pours at once; with an index, only those that touch that bottle. */
  finishPours(touching?: number): void {
    const done = this.pours.filter((p) => touching === undefined || p.from === touching || p.to === touching);
    this.pours = this.pours.filter((p) => !done.includes(p));
    done.forEach((p) => p.onDone());
  }

  isPouringFrom(i: number): boolean { return this.pours.some((p) => p.from === i); }
  isPouringTo(i: number): boolean { return this.pours.some((p) => p.to === i); }
  isFusing(i: number): boolean { return this.pours.some((p) => p.to === i && !!p.fuse); }
  get busy(): boolean { return this.pours.length > 0; }
  shake(i: number, world?: number): void {
    this.worlds.forEach(({ views }, w) => { if (views[i] && (world ?? w) === w) views[i].shake = 1; });
  }

  /** A puff of the new colour, when a layer changes by itself. */
  puff(i: number, color: number): void { this.burst(0, i, LIQUIDS[color].hex, 12); }

  celebrate(): void {
    this.worlds.forEach(({ bottles }, w) => bottles.forEach((b, i) => {
      if (b.length) this.burst(w, i, LIQUIDS[colorOf(b[0])].hex, 16);
    }));
  }

  private burst(w: number, i: number, color: string, n: number): void {
    if (this.reduced.matches) return;
    const { homes, sign } = this.worlds[w];
    const { x, y } = homes[i];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const v = (3 + Math.random() * 7) * this.s;
      const max = 0.6 + Math.random() * 0.8;
      this.sparks.push({
        x, y: y + MOUTH_Y * this.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: max, max, color: k % 3 ? color : '#ffe2a3', size: 0.03 + Math.random() * 0.06, sign,
      });
    }
  }

  /** The pointer moved from a to b in `dt` seconds. */
  brush(ax: number, ay: number, bx: number, by: number, dt: number): void {
    if (this.candle) this.flame.brush(this.candle, ax, ay, bx, by, dt);
  }

  /** The player is there: the cat has no business on the shelf. */
  wake(): void { this.quiet = 0; }

  /** Its cork has got away, so the bottle is not quite finished with. */
  isCorkLoose(i: number): boolean { return (this.errand?.bottle === i && !this.errand.fitted) || this.genie?.bottle === i; }

  /** Ice has melted. Returns whether somebody took the chance to slide. */
  thawed(): boolean {
    return this.piped && this.canSlide && !this.reduced.matches && Math.random() < SLIPPERY && this.penguin.start();
  }

  /** Whether this cork is one of those that miss. */
  private slips(w: number, i: number): boolean {
    // One pair of hands: not while the candle needs them, nor when a saved level is put back on the shelf.
    if (w || this.worlds.length > 1 || this.occupied || this.genie || this.flame.person || this.flame.out || this.age < 1) return false;
    if (this.reduced.matches) return false;
    const home = this.worlds[0].homes[i];
    const luck = Math.random();
    if (luck < RARE) {
      // Nobody's head should disappear under the shelf above, or under the buttons.
      if (home.y !== this.rowYs[0] || home.y + (MOUTH_Y - HEADROOM) * this.s < this.stage.y) return false;
      this.genie = new Genie(i, LIQUIDS[colorOf(this.worlds[0].bottles[i][0])].hex);
      this.onGenie();
      return true;
    }
    if (luck >= RARE + CLUMSY) return false;
    // The lamplighter has to have both feet on the screen while throwing.
    const size = Math.min(1, 30 / this.s);
    const sides = ([1, -1] as const).filter((side) => {
      const x = home.x + side * (1.5 + 2 * size) * this.s;
      return x > this.stage.x && x < this.stage.x + this.stage.w;
    });
    if (!sides.length) return false;
    const near = home.x > this.w / 2 ? 1 : -1;
    const errand = new Errand(i, sides.includes(near) ? near : sides[0], MOUTH_Y);
    errand.onBounce = () => this.onBounce();
    errand.onFitted = () => this.fit(i);
    this.errand = errand;
    this.onSlip();
    return true;
  }

  /** The cork is in after all. */
  private fit(i: number): void {
    this.worlds[0].views[i].cork = 0.55;
    this.onCork();
    this.burst(0, i, LIQUIDS[colorOf(this.worlds[0].bottles[i][0])].hex, 14);
    this.onFitted();
    this.corked(i);
  }

  private stepGenie(dt: number): void {
    const { genie } = this;
    if (!genie) return;
    genie.step(dt);
    const corked = this.isCorked(0, genie.bottle);
    if (corked && !genie.done) return;
    this.genie = null;
    if (corked) this.fit(genie.bottle);
  }

  private stepErrand(dt: number): void {
    const e = this.errand;
    if (!e) return;
    const { x } = this.worlds[0].homes[e.bottle];
    e.step(dt, (e.side === 1 ? this.w - x : x) / this.s + 1.5, Math.min(1, 30 / this.s));
    if (e.phase === 'done' || !this.isCorked(0, e.bottle)) this.errand = null;
  }

  overBooks(x: number, y: number): boolean { return !!this.pile && this.books.isAt(this.pile, x, y); }

  /** The bottle hops, wobbles and lets go of a bubble. */
  hiccup(i: number): void {
    this.inspector?.shock();
    this.worlds.forEach(({ views, homes, bottles, sign }) => {
      views[i].hic = 0.8;
      const top = bottles[i].at(-1);
      this.bubbles.push({
        x: homes[i].x, y: homes[i].y + (MOUTH_Y - 0.7) * this.s, r: 0.34 + Math.random() * 0.14, life: 1,
        color: top === undefined ? '#cfe6da' : LIQUIDS[colorOf(top)].hex, sign,
      });
    });
  }

  private step(dt: number): void {
    const now = this.now;
    this.age += dt;
    if (this.candle) {
      const edge = (this.w - this.candle.x) / this.candle.s + 1;
      this.flame.step(dt, edge, this.reduced.matches, this.occupied);
      this.mirror.step(dt, this.flame.look(), edge, this.reduced.matches);
    }
    this.stepErrand(dt);
    this.stepGenie(dt);
    if (this.slide.length) this.penguin.step(dt, this.slide);
    else this.penguin.ride = -1;
    const done = this.pours.filter((p) => now - p.start >= TRAVEL + pourTime(p.count) + RETURN);
    if (done.length) {
      this.pours = this.pours.filter((p) => !done.includes(p));
      done.forEach((p) => { const v = this.worlds[p.world].views[p.from]; v.lift = 0; v.liftV = 0; p.onDone(); });
    }
    this.stepVisitors(dt);
    if (this.selected !== this.holding) {
      this.holding = this.selected;
      this.held = 0;
    }
    if (this.selected >= 0 && !this.isCovered()) {
      const before = this.held;
      this.held += dt;
      if ([BORED, LATE].some((at) => before < at && this.held >= at)) this.onImpatient();
    }
    for (const b of this.bubbles) {
      b.life -= dt / 1.7;
      if (!this.reduced.matches) b.y -= dt * 1.7 * this.s;
    }
    this.bubbles = this.bubbles.filter((b) => b.life > 0);

    const k = 1 - Math.exp(-dt * 13);
    this.worlds.forEach(({ views, homes, bottles }, w) => views.forEach((v, i) => {
      const home = homes[i];
      if (!home) return;
      v.x = lerp(v.x, home.x, k);
      v.y = lerp(v.y, home.y, k);
      const goal = this.selected === i ? 0.55 : 0;
      v.liftV += ((goal - v.lift) * 420 - v.liftV * 26) * dt;
      v.lift += v.liftV * dt;
      v.slosh *= Math.exp(-dt * 2.6);
      v.shake = Math.max(0, v.shake - dt * 2.8);
      v.hic = Math.max(0, v.hic - dt);
      v.dizzy = Math.max(0, v.dizzy - dt);
      v.sulk = Math.max(0, v.sulk - dt);
      const color = this.targets[w]?.[i] ?? null;
      if (color !== null) v.hintColor = color;
      v.hint = lerp(v.hint, color === null ? 0 : 1, k);
      v.swirl = Math.max(0, v.swirl - dt);
      v.shown = lerp(v.shown, this.away[i] ? 0 : 1, k);

      const corked = this.isCorked(w, i) && !this.pours.some((p) => p.world === w && p.to === i);
      if (!corked) v.cork = 0;
      else if (v.cork < 1 && !(w === 0 && this.isCorkLoose(i))) {
        if (v.cork === 0 && !this.away[i] && this.slips(w, i)) {
          v.cork = 0.001;
          return;
        }
        if (v.cork === 0 && !this.away[i]) {
          this.onCork();
          this.burst(w, i, LIQUIDS[colorOf(bottles[i][0])].hex, 14);
          if (!w) this.corked(i);
        }
        v.cork = Math.min(1, v.cork + dt * 3.2);
      }
    }));
    for (const p of this.sparks) {
      p.life -= dt;
      p.vy += 9 * this.s * dt;
      p.vx *= 1 - 1.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);
  }

  private get thickness(): number { return Math.max(7, this.s * 0.42); }

  // ---- Drawing -------------------------------------------------------------

  private paintBackground(): void {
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
    const thick = this.thickness;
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
  }

  /** Along the first shelf from its outer end, down with the pipe at each bend, and off the end of the last one. */
  private wayDown(spots: Home[]): Point[] {
    const way: Point[] = [{ x: -3 * this.s, y: spots[0].y }];
    spots.forEach(({ x, y }, i) => {
      const before = spots[i - 1];
      if (before && before.y !== y) {
        const side = before.x > this.stage.x + this.stage.w / 2 ? 1 : -1;
        const bend = (side === 1 ? Math.max(before.x, x) : Math.min(before.x, x)) + side * 1.36 * this.s;
        way.push({ x: bend, y: before.y }, { x: bend, y });
      }
    });
    const rightwards = this.rowYs.length % 2 === 1;
    way.push({ x: rightwards ? this.w + 3 * this.s : -3 * this.s, y: spots[spots.length - 1].y });
    return way;
  }

  /** The heat pipe in frost mode: along every shelf, and down the side to the next one. */
  private paintPipe(homes: Home[]): void {
    const g = this.bg.getContext('2d')!;
    const s = this.s;
    const dy = this.thickness * 0.5;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    homes.forEach(({ x, y }, i) => {
      const before = homes[i - 1];
      if (!before) g.moveTo(x, y + dy);
      else if (before.y !== y) {
        const side = before.x > this.stage.x + this.stage.w / 2 ? 1 : -1;
        const bend = (side === 1 ? Math.max(before.x, x) : Math.min(before.x, x)) + side * 1.36 * s;
        g.lineTo(bend, before.y + dy);
        g.lineTo(bend, y + dy);
        g.lineTo(x, y + dy);
      } else g.lineTo(x, y + dy);
    });
    for (const [width, color] of [[0.3, '#3a1c0f'], [0.22, '#b8683a'], [0.07, '#f0b083']] as const) {
      g.lineWidth = width * s;
      g.strokeStyle = color;
      g.stroke();
    }
    // A joint under every bottle.
    g.fillStyle = '#d98a55';
    for (const { x, y } of homes) g.fillRect(x - 0.32 * s, y + dy - 0.17 * s, 0.64 * s, 0.34 * s);
  }

  private draw(): void {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.bg.width) return;
    g.drawImage(this.bg, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.pile) this.books.draw(g, this.pile, this.now, this.reduced.matches);
    if (this.candle) {
      if (this.flame.lit < 0.99) {
        // The room goes dim, but the bottles stay bright enough to play.
        g.fillStyle = `rgba(4,9,10,${0.55 * (1 - this.flame.lit)})`;
        g.fillRect(0, 0, this.w, this.h);
      }
      if (this.cat.spot === 'candle') this.cat.draw(g, this.bed!, this.now, this.reduced.matches);
      this.flame.draw(g, this.candle, this.now, this.reduced.matches);
    }

    if (this.worlds.length > 1) {
      g.save();
      g.scale(1, -1);
      const down = (p: Place): Place => ({ ...p, y: -(p.y + this.thickness) });
      const still = this.reduced.matches;
      g.save();
      // A book that has fallen past the shelf must not come up out of the mirror.
      g.beginPath();
      g.rect(0, -this.h, this.w, this.h - (this.rowYs[this.rowYs.length - 1] + this.thickness));
      g.clip();
      if (this.pile) this.books.draw(g, down(this.pile), this.now, still);
      if (this.candle && this.mirror.look) {
        const { waving, look } = this.mirror;
        this.flame.draw(g, down(this.candle), this.now, still, look, waving < 0 ? undefined : Math.sin(waving * 13));
      }
      g.restore();
      this.drawWorld(1);
      if (this.rug && this.cat.spot === 'books') this.cat.draw(g, down(this.rug), this.now, still);
      g.restore();
      // A dark, cool sheen keeps the reflection behind the real bottles.
      for (const y of this.rowYs) {
        const top = y + this.thickness;
        const sheen = g.createLinearGradient(0, top, 0, top + 7 * this.s);
        sheen.addColorStop(0, 'rgba(12,34,38,.12)');
        sheen.addColorStop(1, 'rgba(8,24,28,.3)');
        g.fillStyle = sheen;
        g.fillRect(0, top, this.w, 7 * this.s);
      }
    }
    if (this.worlds.length) this.drawWorld(0);
    if (this.errand) {
      const { x, y } = this.worlds[0].homes[this.errand.bottle];
      g.save();
      g.translate(x, y);
      g.scale(this.s, this.s);
      this.errand.draw(g, Math.min(1, 30 / this.s));
      g.restore();
    }
    if (this.worlds.length) {
      const front = Math.max(9, this.thickness);
      this.snails.draw(g, this.w, this.rowYs[this.rowYs.length - 1] + this.thickness, front * 0.95, this.now);
    }
    if (this.pile) this.inUnits({ ...this.pile, x: this.pile.x + BY_RIBBON * this.pile.s }, () => this.mouse.draw(g));
    this.penguin.draw(g, this.slide, Math.min(this.s, 30) * 0.95, this.now);
    if (this.rug && this.cat.spot === 'books') this.cat.draw(g, this.rug, this.now, this.reduced.matches);
    if (this.genie) {
      const { x, y } = this.worlds[0].homes[this.genie.bottle];
      this.inUnits({ x, y: y + MOUTH_Y * this.s, s: this.s }, () => this.genie!.draw(g));
    }
    if (this.spare) this.inUnits(this.spare, () => this.helper.draw(g, this.reduced.matches));
    if (this.spare && this.notice) {
      const room = (this.w - this.spare.x) / this.spare.s;
      this.inUnits(this.spare, () => this.notice!.draw(g, this.words.still, room, this.reduced.matches));
    }
    if (this.spare && this.effect) {
      const home = this.worlds[0].homes[this.effect.bottle] ?? this.spare;
      const { x, y, s } = this.spare;
      const mouth = { x: (home.x - x) / s, y: (home.y + (MOUTH_Y - 0.5) * this.s - y) / s };
      this.inUnits(this.spare, () => this.effect!.draw(g, mouth, this.now));
    }
    if (this.festival) {
      const { festival, hall } = this;
      const place = { x: this.w / 2, y: this.rowYs[this.rowYs.length - 1], s: this.personSize };
      this.inUnits(place, () => festival.draw(g, hall, this.now, this.words.festival[festival.holiday]));
    }
    if (this.inspector) {
      const { bottle, side } = this.inspector;
      const x = this.inspectorX(bottle, side);
      this.inUnits({ x, y: this.worlds[0].homes[bottle].y, s: this.personSize }, () => this.inspector!.draw(g));
    }
    if (this.troupe) {
      const size = this.troupeSize;
      const place = { x: this.stage.x + this.stage.w / 2, y: this.rowYs[this.rowYs.length - 1], s: size };
      this.inUnits(place, () => this.troupe!.draw(g, this.w / 2 / size, this.now, this.reduced.matches));
    }
    this.bubbles.forEach((b) => this.drawBubble(b));

    g.globalCompositeOperation = 'lighter';
    for (const p of this.sparks) {
      g.globalAlpha = clamp01(p.life / p.max) * 0.9;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y * p.sign, p.size * this.s, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  private inUnits({ x, y, s }: Place, draw: () => void): void {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.scale(s, s);
    draw();
    this.ctx.restore();
  }

  /** Little stars around the neck, from too much undoing. */
  private drawStars(x: number, y: number, strength: number): void {
    const g = this.ctx;
    const t = this.reduced.matches ? 0 : this.now * 3.4;
    this.inUnits({ x, y: y + (MOUTH_Y + 0.55) * this.s, s: this.s }, () => {
      g.fillStyle = '#ffdf8a';
      for (let k = 0; k < 4; k++) {
        const a = t + (k * TAU) / 4;
        // Those behind the neck are fainter and smaller.
        const near = (Math.sin(a) + 1) / 2;
        const r = 0.17 + near * 0.12;
        g.globalAlpha = strength * (0.3 + near * 0.7);
        g.beginPath();
        for (let p = 0; p < 10; p++) {
          const b = -Math.PI / 2 + (p * Math.PI) / 5;
          const d = p % 2 ? r * 0.45 : r;
          g.lineTo(Math.cos(a) * 1.25 + Math.cos(b) * d, Math.sin(a) * 0.3 + Math.sin(b) * d);
        }
        g.fill();
      }
    });
  }

  /** Rises, wobbles and pops. */
  private drawBubble({ x, y, r, life, color, sign }: Scene['bubbles'][number]): void {
    const g = this.ctx;
    const pop = clamp01(1 - life / 0.08);
    const age = 1 - life;
    const wob = this.reduced.matches ? 0 : Math.sin(age * 24) * 0.06;
    g.save();
    g.translate(x + (this.reduced.matches ? 0 : Math.sin(age * 9) * 0.35 * this.s), y * sign);
    g.scale(this.s, this.s);
    g.globalAlpha = 1 - pop;
    const size = r * Math.min(1, age * 8 + 0.3) * (1 + pop * 0.6);
    g.beginPath();
    g.ellipse(0, 0, size * (1 + wob), size * (1 - wob), 0, 0, TAU);
    g.fillStyle = rgba(color, 0.32);
    g.fill();
    g.strokeStyle = tint(color, 0.5);
    g.lineWidth = 0.06;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath();
    g.arc(-size * 0.35, -size * 0.38, size * 0.16, 0, TAU);
    g.fill();
    g.restore();
  }

  private drawWorld(w: number): void {
    const flying = new Set(this.pours.filter((p) => p.world === w).map((p) => p.from));
    this.worlds[w].homes.forEach((_, i) => {
      if (!flying.has(i) && i !== this.selected) this.drawResting(w, i);
    });
    if (this.selected >= 0 && !flying.has(this.selected)) this.drawResting(w, this.selected);
    this.pours.forEach((p) => { if (p.world === w) this.drawPour(p); });
  }

  /** Units of a pour that have left the source, and that have landed in the target. */
  private progress(p: Pour): { left: number; landed: number; t: number } {
    const t = this.now - p.start;
    const u = (t - TRAVEL) / pourTime(p.count);
    return { t, left: p.count * ease(clamp01(u)), landed: p.count * ease(clamp01(u - 0.1 * (1 - clamp01(u)))) };
  }

  /** What is visibly in a bottle right now, as [colour, volume] from the bottom up. */
  private contents(w: number, i: number): [number, number][] {
    const runs: [number, number][] = [];
    const add = (c: number, v: number): void => {
      const lastRun = runs[runs.length - 1];
      if (lastRun?.[0] === c) lastRun[1] += v;
      else runs.push([c, v]);
    };
    const bottle = this.worlds[w].bottles[i] ?? [];
    const dark = w === 0 ? this.hidden[i] ?? 0 : 0;
    const pours = this.pours.filter((p) => p.world === w);
    // A fusion turns the layer it lands on, so the old colour shrinks as the new one grows.
    const fusing = pours.find((p) => p.to === i && p.fuse);
    const settled = fusing ? bottle.length - fusing.count * 2 : bottle.length;
    bottle.slice(0, settled).forEach((u, k) => add(k < dark ? HIDDEN : colorOf(u), 1));
    if (fusing) {
      const { landed } = this.progress(fusing);
      add(fusing.fuse!.base, fusing.count - landed);
      add(fusing.fuse!.result, landed * 2);
    }
    for (const p of pours) {
      const { left, landed } = this.progress(p);
      if (p.from === i && p.siphon) runs.unshift([p.color, p.count - left]);
      else if (p.from === i) add(p.color, p.count - left);
      if (p.to === i && !p.fuse) add(p.color, landed - p.count);
    }
    return runs.filter((r) => r[1] > 0.001);
  }

  private drawResting(w: number, i: number): void {
    const v = this.worlds[w].views[i];
    if (!v || v.shown < 0.02) return;
    const s = this.s;
    const shake = this.reduced.matches ? 0 : Math.sin(v.shake * 26) * v.shake * 0.16 * s;
    const runs = this.contents(w, i);
    const color = runs.length ? LIQUIDS[runs[runs.length - 1][0]].hex : '#cfe6da';
    // A hiccup is a small hop; the tilt stays below what counts as pouring.
    const hic = this.reduced.matches ? 0 : v.hic / 0.8;
    const afloat = (this.festival?.floating ?? 0) * (0.55 + 0.25 * Math.sin(this.now * 1.7 + i * 1.3));
    const y = v.y - (v.lift + afloat + Math.max(0, Math.sin((1 - hic) * Math.PI * 3)) * hic * 0.42) * s;
    const dizzy = clamp01(v.dizzy / 0.6);
    const wobble = Math.sin(hic * 24) * hic * 0.045 + (this.reduced.matches ? 0 : Math.sin(this.now * 5 + i) * 0.03 * dizzy * (1 - hic));

    // Coloured light on the shelf, and a halo while the bottle is held or finished.
    const g = this.ctx;
    g.globalAlpha = v.shown;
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
    const at = { x: v.x + shake, y, s };
    const now = this.reduced.matches ? 0 : this.now;
    const bored = i === this.selected ? clamp01((this.held - BORED) / 0.4) : 0;
    if (bored) this.inUnits(at, () => drawLegs(g, Math.max(0.3, v.lift), bored, now));
    const mood = sulking(v.sulk, this.reduced.matches);
    this.drawBottle(v.x + shake, y, wobble, runs, w, i, Math.max(v.cork, mood.cork), mood.turn);
    if (mood.back) this.inUnits(at, () => drawBack(g, MOUTH_Y, v.sulk, now));
    if (bored && this.held > LATE) this.inUnits(at, () => drawWatch(g, this.held - LATE, now));
    if (w === 0 && this.stamp?.bottle === i) this.inUnits(at, () => drawStamp(g, this.words.approved, this.now - this.stamp!.at));
    if (dizzy > 0.02) this.drawStars(v.x + shake, y, dizzy * v.shown);
    if (v.hint > 0.02) this.drawHint(v.x + shake, y, LIQUIDS[v.hintColor].hex, v.hint * v.shown);
    g.globalAlpha = 1;
  }

  /** The held bottle can be poured here: a glint on the rim, and a drop waiting above it. */
  private drawHint(x: number, y: number, color: string, strength: number): void {
    const g = this.ctx;
    const bob = this.reduced.matches ? 0 : Math.sin(this.now * 3.2) * 0.07;
    g.save();
    g.translate(x, y);
    g.scale(this.s, this.s);
    g.globalAlpha = strength * 0.75;
    const glow = g.createRadialGradient(0, MOUTH_Y, 0, 0, MOUTH_Y, 1.5);
    glow.addColorStop(0, rgba(color, 0.2));
    glow.addColorStop(1, rgba(color, 0));
    g.fillStyle = glow;
    g.fillRect(-1.5, MOUTH_Y - 1.5, 3, 3);
    g.strokeStyle = tint(color, 0.45);
    g.lineWidth = 0.1;
    g.beginPath();
    g.roundRect(-0.82, MOUTH_Y - 0.04, 1.64, 0.27, 0.13);
    g.stroke();
    g.translate(0, MOUTH_Y - 0.62 + bob);
    g.scale(0.85, 0.85);
    g.fillStyle = tint(color, 0.2);
    g.beginPath();
    g.moveTo(0, -0.34);
    g.bezierCurveTo(0.1, -0.14, 0.2, -0.04, 0.2, 0.08);
    g.arc(0, 0.08, 0.2, 0, Math.PI);
    g.bezierCurveTo(-0.2, -0.04, -0.1, -0.14, 0, -0.34);
    g.fill();
    g.restore();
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
    const { views } = this.worlds[p.world];
    const tv = views[p.to];
    const home = views[p.from];
    const lipX = tv.x - p.dir * (p.siphon ? REACH - SPOUT_X : 0.12) * s;
    const lipY = p.siphon ? tv.y - (tv.lift + RAISE - SPOUT_Y) * s : tv.y - tv.lift * s + (MOUTH_Y - 0.45) * s;
    const pose = (volume: number): [number, number, number] => {
      if (p.siphon) return [tv.x - p.dir * REACH * s, tv.y - (tv.lift + RAISE) * s, 0];
      const a = spillTilt(volume) * p.dir;
      const [lx, ly] = rotate(p.dir * NECK, MOUTH_Y, a);
      return [lipX - lx * s, lipY - ly * s, a];
    };
    const end = TRAVEL + pourTime(p.count);
    let [x, y, a] = pose(p.srcVolume - left);
    // The tube is on the right; to pour to the left, the bottle turns around on its way.
    let turn = p.siphon ? p.dir as number : 1;
    if (t < TRAVEL) {
      const e = ease(clamp01(t / TRAVEL));
      x = lerp(home.x, x, e);
      y = lerp(home.y - 0.55 * s, y, e);
      a *= e * e;
      turn = lerp(1, turn, e);
    } else if (t > end) {
      const e = ease(clamp01((t - end) / RETURN));
      x = lerp(x, home.x, e);
      y = lerp(y, home.y, e);
      a *= 1 - e;
      turn = lerp(turn, 1, e);
    }

    const volume = this.contents(p.world, p.to).reduce((n, r) => n + r[1], 0);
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
      if (p.fuse) {
        tv.swirl = 1.1;
        tv.swirlColors = [p.color, p.fuse.base];
      }
    }
    this.halo(x + Math.sin(a) * 2.9 * s, y - Math.cos(a) * 2.9 * s, LIQUIDS[p.color].hex, 0.35);
    this.drawBottle(x, y, a, this.contents(p.world, p.from), p.world, p.from, 0, Math.abs(turn) < 0.05 ? 0.05 : turn);
  }

  private drawBottle(x: number, y: number, tilt: number, runs: [number, number][], w: number, seed: number, cork: number, turn = 1): void {
    const g = this.ctx;
    const view = this.worlds[w].views[seed];
    const still = this.reduced.matches;
    const t = still ? 0 : this.now;
    g.save();
    g.translate(x, y);
    g.scale(this.s * turn, this.s);
    g.rotate(tilt);
    const flying = this.pours.some((p) => p.world === w && p.from === seed);
    if (w === 0 && this.taps.includes(seed)) this.drawTube(runs.length ? LIQUIDS[runs[0][0]].hex : null);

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
          const amp = still ? 0 : 0.018 + 0.09 * view.slosh;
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
        if (view.swirl > 0 && !still) {
          view.swirlColors.forEach((c, k) => {
            g.strokeStyle = rgba(LIQUIDS[c].hex, Math.min(1, view.swirl) * 0.85);
            g.lineWidth = 0.16;
            g.beginPath();
            for (let q = 0; q <= 1; q += 0.05) {
              const x = Math.sin(q * 7 + t * 7 + k * Math.PI) * (0.25 + 0.6 * q);
              const yy = surface + 0.15 + q * 1.7;
              if (q) g.lineTo(x, yy);
              else g.moveTo(x, yy);
            }
            g.stroke();
          });
        }
        if (!flying) this.drawMarks(w, seed, runs);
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
      const alpha = g.globalAlpha;
      g.globalAlpha = alpha * clamp01(cork * 5);
      drawCork(g, cy);
      g.globalAlpha = alpha;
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

  /** The glass tube of a siphon bottle, filled with the colour it would pour. */
  private drawTube(color: string | null): void {
    const g = this.ctx;
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(214,240,226,.62)';
    g.lineWidth = 0.34;
    g.stroke(TUBE);
    g.strokeStyle = color ?? '#1d2a25';
    g.lineWidth = 0.21;
    g.stroke(TUBE);
    // A brass collar where it leaves the bottle.
    g.fillStyle = '#d8a657';
    g.fillRect(0.94, -0.72, 0.16, 0.48);
  }

  /** Frost over one layer: the colour stays readable under pale, cracked ice. */
  private drawIce(unit: number): void {
    const g = this.ctx;
    const top = MARKS[unit];
    const h = (MARKS[unit - 1] ?? 0) - top;
    g.fillStyle = 'rgba(222,243,255,.17)';
    g.fillRect(-1, top, 2, h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(248,253,255,.95)';
    g.lineWidth = 0.09;
    g.strokeRect(-0.93, top + 0.07, 1.86, h - 0.14);
    g.lineWidth = 0.05;
    g.beginPath();
    for (const [x0, y0, x1, y1, x2, y2] of ICE_CRACKS) {
      g.moveTo(x0, top + y0 * h);
      g.lineTo(x1, top + y1 * h);
      g.lineTo(x2, top + y2 * h);
    }
    g.stroke();
    if (this.symbols) return;
    g.lineWidth = 0.1;
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 6;
      g.moveTo(-Math.cos(a) * 0.34, top + h / 2 - Math.sin(a) * 0.34);
      g.lineTo(Math.cos(a) * 0.34, top + h / 2 + Math.sin(a) * 0.34);
    }
    g.stroke();
  }

  /** Symbols, question marks and countdowns: whatever is written on each layer. */
  private drawMarks(w: number, i: number, runs: [number, number][]): void {
    const g = this.ctx;
    const { bottles, sign } = this.worlds[w];
    const incoming = this.pours.reduce((n, p) => n + (p.world === w && p.to === i ? p.count : 0), 0);
    const settled = (bottles[i]?.length ?? 0) - incoming;
    let unit = 0;
    for (const [color, volume] of runs) {
      for (let k = 0; k < Math.round(volume) && unit < GLYPH_YS.length; k++, unit++) {
        const u = unit < settled ? bottles[i][unit] : 0;
        const hot = isHot(u) && color !== HIDDEN;
        if (isFrozen(u)) this.drawIce(unit);
        if (this.symbols || color === HIDDEN) {
          g.save();
          g.translate(hot ? -0.42 : 0, GLYPH_YS[unit]);
          // Upright in the reflection too: a flipped triangle would mean another liquid.
          g.scale(0.36, 0.36 * sign);
          g.lineWidth = 0.3;
          g.lineCap = 'round';
          g.lineJoin = 'round';
          g.strokeStyle = GLYPH_INK[color];
          g.stroke(GLYPHS[color]);
          g.restore();
        }
        if (hot) this.drawCountdown(this.symbols ? 0.42 : 0, GLYPH_YS[unit], hotTarget(u), hotAt(u) - this.pourCount);
      }
    }
  }

  /** A seal in the colour the layer will become, with the pours left until it does. */
  private drawCountdown(x: number, y: number, target: number, left: number): void {
    const g = this.ctx;
    const beat = this.reduced.matches || left > 1 ? 0 : Math.sin(this.now * 9) * 0.03;
    g.beginPath();
    g.arc(x, y, 0.47 + beat, 0, TAU);
    g.fillStyle = LIQUIDS[target].hex;
    g.fill();
    g.strokeStyle = 'rgba(20,12,8,.85)';
    g.lineWidth = 0.09;
    g.stroke();
    g.save();
    g.translate(x, y);
    g.scale(0.05, 0.05);
    g.font = "700 14px 'Alegreya Sans', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = GLYPH_INK[target];
    g.fillText(String(Math.max(1, left)), 0, 1);
    g.restore();
  }
}

/** Where the tube of a siphon bottle ends, seen from the middle of its base. */
const SPOUT_X = 1.7;
const SPOUT_Y = -5.25;
const TUBE = new Path2D(`M.95 -.48H1.08Q1.27 -.48 1.27 -.7V-5.35C1.27 -6 ${SPOUT_X} -6 ${SPOUT_X} -5.4V${SPOUT_Y}`);
const ICE_CRACKS = [[-0.93, 0.35, -0.7, 0.5, -0.78, 0.8], [0.93, 0.25, 0.66, 0.42, 0.74, 0.7], [-0.5, 0.06, -0.42, 0.25, -0.58, 0.36], [0.4, 0.94, 0.5, 0.76, 0.36, 0.68]];

const MARKS = surfaceLevels([1, 2, 3, 4], 0);
const GLYPH_YS = MARKS.map((y, i) => (y + (MARKS[i - 1] ?? 0)) / 2);
/** Dark ink on bright liquids, pale ink on dark ones. */
const GLYPH_INK = LIQUIDS.map(({ hex }) => {
  const n = parseInt(hex.slice(1), 16);
  const luma = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  return luma > 118 ? 'rgba(20,12,8,.72)' : 'rgba(255,246,228,.85)';
});
