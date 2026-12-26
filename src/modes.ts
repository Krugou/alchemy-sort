/** Rules, solver and levels for every game mode. No DOM access in this file. */
import {
  type Bottle, CAPACITY, generateLevel, levelSpec, mulberry32, shuffle, topRun as rawRun,
} from './engine';

export const MODES = ['classic', 'transmute', 'mirror', 'candle', 'volatile', 'siphon', 'layered', 'frost'] as const;
export type Mode = (typeof MODES)[number];

/** `worlds` holds one shelf of bottles, or two in mirror mode: the real one and its reflection. */
export interface State { worlds: Bottle[][]; pours: number }

export interface Level {
  mode: Mode;
  number: number;
  start: State;
  /** Transmute only: bottles wanted of each colour. */
  goals: Map<number, number>;
  /** Siphon only: bottles with a tube, which pour their bottom layer. */
  taps: number[];
  /** Layered only: the bottles to build, each from the bottom up. */
  cards: Bottle[];
}

export interface WorldMove {
  from: number;
  to: number;
  count: number;
  color: number;
  /** Set when the poured colour reacts with `base` to make `result`. */
  fuse?: { base: number; result: number };
  /** Drawn from the bottom of the bottle through its tube. */
  siphon?: true;
}

export interface Step {
  /** One entry per world; null where the pour is not possible. */
  moves: (WorldMove | null)[];
  /** Bottles as they are when the liquid lands, before any layer changes colour. */
  poured: Bottle[][];
  next: State;
  /** Bottles in which a volatile layer changed, or ice thawed. */
  changed: number[];
}

// A unit is a colour id. Volatile units also carry the colour they become, and
// the number of pours after which that happens. Frozen units carry a flag.
export const colorOf = (u: number): number => u & 255;
export const isHot = (u: number): boolean => (u & 0xff00) !== 0;
export const hotTarget = (u: number): number => ((u >> 8) & 255) - 1;
export const hotAt = (u: number): number => u >> 16;
export const hotUnit = (color: number, target: number, at: number): number =>
  color | ((target + 1) << 8) | (at << 16);
const ICE = 1 << 30;
export const isFrozen = (u: number): boolean => (u & ICE) !== 0;
export const frozenUnit = (color: number): number => color | ICE;

const [RUBY, SKY, GOLD, EMERALD, VIOLET, ORANGE] = [0, 1, 2, 3, 4, 5];
export const RECIPES = [
  { a: RUBY, b: SKY, result: VIOLET },
  { a: RUBY, b: GOLD, result: ORANGE },
  { a: GOLD, b: SKY, result: EMERALD },
];
export const fusion = (a: number, b: number): number | undefined =>
  RECIPES.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))?.result;

export const topRun = (b: Bottle): number => rawRun(b.map(colorOf));

function countUnits(bs: Bottle[]): Map<number, number> {
  const n = new Map<number, number>();
  for (const b of bs) for (const u of b) n.set(colorOf(u), (n.get(colorOf(u)) ?? 0) + 1);
  return n;
}

const matches = (b: Bottle, card: Bottle): boolean => b.length === CAPACITY && b.every((u, k) => u === card[k]);

/** The card a full bottle fulfils, or -1. Only the first bottle for each card counts. */
export function cardOf(level: Level, bs: Bottle[], i: number): number {
  const card = level.cards.findIndex((c) => matches(bs[i], c));
  return card >= 0 && bs.findIndex((b) => matches(b, level.cards[card])) === i ? card : -1;
}

/** A finished bottle is corked: it no longer pours. */
export function isFinished(level: Level, state: State, world: number, i: number): boolean {
  const b = state.worlds[world][i];
  if (level.mode === 'layered') return !!b && cardOf(level, state.worlds[world], i) >= 0;
  if (!b || b.length < CAPACITY || b.some(isHot) || topRun(b) < CAPACITY) return false;
  if (level.mode !== 'transmute') return true;
  // While there is more of this colour than the recipe wants, some must still be used up.
  const have = countUnits(state.worlds[world]).get(b[0]);
  return have === (level.goals.get(b[0]) ?? 0) * CAPACITY;
}

/** Nothing left to do with this bottle, on any side. */
export const isDone = (level: Level, state: State, i: number): boolean =>
  state.worlds.every((_, w) => isFinished(level, state, w, i));

export const isWon = (level: Level, state: State): boolean =>
  state.worlds.every((bs, w) => bs.every((b, i) => !b.length || isFinished(level, state, w, i)));

/** The layer that would leave a bottle: its top one, or its bottom one if it has a tube. Ice does not move. */
function outlet(b: Bottle, tap: boolean): { color: number; count: number } | null {
  const units = tap ? b : [...b].reverse();
  if (!units.length || isFrozen(units[0])) return null;
  const color = colorOf(units[0]);
  const end = units.findIndex((u) => isFrozen(u) || colorOf(u) !== color);
  return { color, count: end < 0 ? units.length : end };
}

/** Whether anything can leave this bottle, on any side. */
export const canPourFrom = (level: Level, state: State, i: number): boolean =>
  state.worlds.some((bs, w) => !isFinished(level, state, w, i) && outlet(bs[i], level.taps.includes(i)));

/** How many units a card still asks for here: a pour stops at the line on the card. */
function cardRoom(level: Level, bs: Bottle[], dst: Bottle, color: number, most: number): number {
  let best = 0;
  for (const card of level.cards) {
    if (dst.some((u, k) => u !== card[k]) || bs.some((b) => matches(b, card))) continue;
    let n = 0;
    while (n < most && card[dst.length + n] === color) n++;
    best = Math.max(best, n);
  }
  return best;
}

function moveIn(level: Level, state: State, w: number, from: number, to: number): WorldMove | null {
  const src = state.worlds[w][from];
  const dst = state.worlds[w][to];
  if (from === to || !src?.length || !dst || dst.length >= CAPACITY) return null;
  if (isFinished(level, state, w, from)) return null;
  const tap = level.taps.includes(from);
  const out = outlet(src, tap);
  if (!out) return null;
  const { color } = out;
  const room = Math.min(out.count, CAPACITY - dst.length);
  if (tap) {
    return !dst.length || colorOf(dst[dst.length - 1]) === color ? { from, to, color, count: room, siphon: true } : null;
  }
  if (level.mode === 'layered') {
    const count = cardRoom(level, state.worlds[w], dst, color, room);
    if (count) return { from, to, color, count };
  }
  if (!dst.length) return { from, to, color, count: room };
  const base = colorOf(dst[dst.length - 1]);
  if (base === color) return { from, to, color, count: room };
  const result = level.mode === 'transmute' ? fusion(color, base) : undefined;
  if (result === undefined) return null;
  return { from, to, color, count: Math.min(room, topRun(dst)), fuse: { base, result } };
}

export function step(level: Level, state: State, from: number, to: number): Step | null {
  const moves = state.worlds.map((_, w) => moveIn(level, state, w, from, to));
  if (moves.every((m) => !m)) return null;
  const poured = state.worlds.map((bs, w) => {
    const m = moves[w];
    if (!m) return bs;
    const next = bs.slice();
    const src = bs[from].slice();
    let dst = bs[to].slice();
    const taken = Array.from({ length: m.count }, () => (m.siphon ? src.shift()! : src.pop()!));
    if (m.fuse) dst = [...dst.slice(0, -m.count), ...Array<number>(m.count * 2).fill(m.fuse.result)];
    else dst.push(...taken);
    next[from] = src;
    next[to] = dst;
    return next;
  });
  const pours = state.pours + 1;
  const changed: number[] = [];
  if (level.mode === 'frost') {
    if (!isFinished(level, { worlds: poured, pours }, 0, to)) return { moves, poured, next: { worlds: poured, pours }, changed };
    // A finished bottle gives off heat: it thaws itself and the bottles on both sides.
    const worlds = [poured[0].map((b, i) => {
      if (Math.abs(i - to) > 1 || !b.some(isFrozen)) return b;
      changed.push(i);
      return b.map(colorOf);
    })];
    return { moves, poured, next: { worlds, pours }, changed };
  }
  const worlds = level.mode !== 'volatile' ? poured : poured.map((bs) => bs.map((b, i) => {
    if (!b.some((u) => isHot(u) && hotAt(u) <= pours)) return b;
    changed.push(i);
    return b.map((u) => (isHot(u) && hotAt(u) <= pours ? hotTarget(u) : u));
  }));
  return { moves, poured, next: { worlds, pours }, changed };
}

const hasIce = (state: State): boolean => state.worlds[0].some((b) => b.some(isFrozen));

/** Every pour worth considering, leaving out those that only swap a bottle with an empty one. */
export function usefulSteps(level: Level, state: State): Step[] {
  const n = state.worlds[0].length;
  const empty = (i: number): boolean => state.worlds.every((bs) => !bs[i].length);
  const empties = Array.from({ length: n }, (_, i) => i).filter(empty);
  const tapped = (i: number): boolean => level.taps.includes(i);
  // While there is ice, it matters where on the shelf a bottle is finished.
  const icy = hasIce(state);
  // With a countdown running, or a second shelf, even an idle pour can matter.
  const idleMatters = icy || state.worlds.length > 1 || state.worlds[0].some((b) => b.some(isHot));
  const steps: Step[] = [];
  for (let from = 0; from < n; from++) {
    for (let to = 0; to < n; to++) {
      if (empty(to)) {
        if (!icy && to !== empties.find((i) => tapped(i) === tapped(to))) continue;
      }
      const s = step(level, state, from, to);
      if (!s) continue;
      const idle = empty(to) && tapped(from) === tapped(to) && s.moves[0]?.count === state.worlds[0][from].length;
      if (idleMatters || !idle) steps.push(s);
    }
  }
  return steps;
}

/** Puts everything a bottle would pour on top of the same colour: tidying up, never a decision. */
function isTidying(level: Level, state: State, s: Step): boolean {
  return s.moves.every((m, w) => {
    if (!m) return true;
    const dst = state.worlds[w][m.to];
    const left = outlet(s.poured[w][m.from], level.taps.includes(m.from));
    return !m.fuse && !!dst.length && colorOf(dst[dst.length - 1]) === m.color && left?.color !== m.color;
  });
}

const amount = (s: Step): number => s.moves.reduce((n, m) => n + (m?.count ?? 0), 0);

/** How many pours may be left for the ending to count as near. */
export const FEW = 6;

/**
 * The last few pours, if there is nothing left to think about: each one tidies up,
 * or is the only one that makes sense. Null if the player still has to decide something.
 */
export function easyEnding(level: Level, state: State): [number, number][] | null {
  const path: [number, number][] = [];
  let now = state;
  while (!isWon(level, now)) {
    // A countdown makes the order of pours matter.
    if (path.length === FEW || now.worlds.some((bs) => bs.some((b) => b.some(isHot)))) return null;
    const steps = usefulSteps(level, now);
    const tidying = steps.filter((s) => isTidying(level, now, s));
    // Best a little into a lot, in a bottle that holds nothing else.
    const pure = tidying.filter((s) => s.moves.every((m, w) => !m || now.worlds[w][m.to].every((u) => colorOf(u) === m.color)))
      .sort((x, y) => amount(x) - amount(y))[0];
    // With cards to follow, completing one is just as plain.
    const card = level.mode === 'layered' ? steps.find((s) => isFinished(level, s.next, 0, s.moves[0]!.to)) : undefined;
    const s = card ?? pure ?? tidying[0] ?? (steps.length === 1 ? steps[0] : null);
    if (!s) return null;
    const m = s.moves.find((x) => x)!;
    path.push([m.from, m.to]);
    now = s.next;
  }
  return path;
}

function key(level: Level, state: State): string {
  const n = state.worlds[0].length;
  const parts = Array.from({ length: n }, (_, i) => state.worlds.map((bs) => bs[i].join()).join('/') + (level.taps.includes(i) ? 't' : ''));
  if (hasIce(state)) return parts.join('|');
  const timed = state.worlds[0].some((b) => b.some(isHot));
  return parts.sort().join('|') + (timed ? `@${state.pours}` : '');
}

/** Rough distance from a win, or Infinity when the recipe can no longer be made. */
function distance(level: Level, state: State): number {
  let d = 0;
  for (const bs of state.worlds) {
    for (const b of bs) {
      for (let i = 0; i < b.length; i++) {
        if (!i || colorOf(b[i]) !== colorOf(b[i - 1])) d += 2;
        if (isHot(b[i])) d++;
        if (isFrozen(b[i])) d += 2;
      }
    }
  }
  if (level.mode === 'layered') {
    // Layers that follow a card from the bottom up are progress; each card can use only one bottle.
    const bs = state.worlds[0];
    d += bs.reduce((n, b) => n + b.length * 3, 0);
    for (const card of level.cards) {
      d -= 3 * Math.max(...bs.map((b) => {
        let k = 0;
        while (k < b.length && b[k] === card[k]) k++;
        return k === b.length ? k : k / 3 | 0;
      }));
    }
    d = Math.max(0, d);
  }
  if (level.mode === 'transmute') {
    const have = countUnits(state.worlds[0]);
    const results = RECIPES.map((r) => r.result);
    for (const c of new Set([...have.keys(), ...level.goals.keys()])) {
      const diff = (have.get(c) ?? 0) - (level.goals.get(c) ?? 0) * CAPACITY;
      if (results.includes(c) ? diff > 0 : diff < 0) return Infinity;
      d += Math.abs(diff);
    }
  }
  return d;
}

export interface Solution {
  path: [number, number][] | null;
  /** True when every reachable position was tried, so a null path is a proof. */
  exhausted: boolean;
}

/** Greedy best-first search over real pours. */
export function solveLevel(level: Level, start: State, budget = 4000): Solution {
  interface Node { state: State; prev: Node | null; move: [number, number] | null }
  const seen = new Set([key(level, start)]);
  const buckets: Node[][] = [];
  const push = (n: Node): void => {
    const d = distance(level, n.state);
    if (d < Infinity) (buckets[d] ??= []).push(n);
  };
  push({ state: start, prev: null, move: null });
  for (let used = 0; used < budget; used++) {
    const node = buckets.find((b) => b?.length)?.pop();
    if (!node) return { path: null, exhausted: true };
    if (isWon(level, node.state)) {
      const path: [number, number][] = [];
      for (let n: Node | null = node; n?.move; n = n.prev) path.unshift(n.move);
      return { path, exhausted: false };
    }
    for (const s of usefulSteps(level, node.state)) {
      const k = key(level, s.next);
      if (seen.has(k)) continue;
      seen.add(k);
      const m = s.moves.find((x) => x)!;
      push({ state: s.next, prev: node, move: [m.from, m.to] });
    }
  }
  return { path: null, exhausted: false };
}

/** 0-based stage for a level, given the levels at which later stages begin. */
const stageOf = (level: number, starts: number[]): number => starts.filter((s) => level >= s).length;

function deal(units: number[], empties: number, rnd: () => number): Bottle[] | null {
  shuffle(units, rnd);
  const filled = Array.from({ length: units.length / CAPACITY }, (_, i) =>
    units.slice(i * CAPACITY, (i + 1) * CAPACITY));
  if (filled.some((b) => topRun(b) >= 3)) return null;
  return [...filled, ...Array.from({ length: empties }, (): Bottle => [])];
}

const fill = (colors: number[]): number[] => colors.flatMap((c) => Array<number>(CAPACITY).fill(c));

function pickPalette(n: number, rnd: () => number): number[] {
  return shuffle(Array.from({ length: Math.max(n, 7) }, (_, i) => i), rnd).slice(0, n);
}

type Draft = { worlds: Bottle[][] } & Partial<Pick<Level, 'goals' | 'taps' | 'cards'>> | null;

/** How the colours of a card may be arranged, simplest first. */
const CARD_PATTERNS = [[0, 0, 1, 1], [0, 1, 1, 0], [0, 0, 1, 2], [0, 1, 2, 2], [0, 1, 0, 1], [0, 1, 2, 0], [0, 1, 2, 3]];

function draft(mode: Mode, n: number, rnd: () => number): Draft {
  if (mode === 'transmute') {
    const size = 2 + stageOf(n, [3, 7, 13, 23, 37]);
    // One recipe for the first ten levels, two for the next ten, then all three.
    const results = [VIOLET, ORANGE, EMERALD].slice(0, 1 + stageOf(n, [11, 21]));
    const fused = Math.max(1, Math.floor(size / 2));
    const colors = [
      ...Array.from({ length: fused }, (_, i) =>
        i < results.length ? results[(i + n) % results.length] : results[Math.floor(rnd() * results.length)]),
      ...shuffle([RUBY, SKY, GOLD, 6, 7, 8], rnd).slice(0, size - fused),
    ];
    const goals = new Map<number, number>();
    colors.forEach((c) => goals.set(c, (goals.get(c) ?? 0) + 1));
    const units = colors.flatMap((c, i) => {
      const r = RECIPES.find((x) => x.result === c);
      if (!r) return fill([c]);
      // Later levels start with some of the result already mixed, as an extra obstacle.
      return i === 0 && n > 5 && rnd() < 0.4 ? [c, c, r.a, r.b] : [r.a, r.a, r.b, r.b];
    });
    const bottles = deal(units, 2, rnd);
    return bottles && { worlds: [bottles], goals };
  }
  if (mode === 'mirror') {
    const palette = pickPalette(3 + stageOf(n, [6, 18, 40]), rnd);
    const front = deal(fill(palette), 2, rnd);
    const back = deal(fill(palette), 2, rnd);
    return front && back && { worlds: [front, back] };
  }
  if (mode === 'layered') {
    const size = 3 + stageOf(n, [5, 13, 26, 45]);
    const patterns = CARD_PATTERNS.slice(0, 1 + stageOf(n, [2, 4, 8, 14, 20, 30]));
    const palette = pickPalette(size, rnd);
    const cards: Bottle[] = [];
    while (cards.length < size) {
      const pattern = patterns[Math.floor(rnd() * patterns.length)];
      const picked = shuffle(palette.slice(), rnd);
      const card = pattern.map((k) => picked[k % size]);
      if (!cards.some((c) => matches(c, card))) cards.push(card);
    }
    const bottles = deal(cards.flat(), 2, rnd);
    if (!bottles || bottles.some((b) => cards.some((c) => matches(b, c)))) return null;
    return { worlds: [bottles], cards };
  }
  const colors = Math.min(levelSpec(n % 5 ? n : n + 1).colors, mode === 'volatile' || mode === 'frost' ? 9 : 12);
  const palette = pickPalette(colors, rnd);
  const units = fill(palette);
  if (mode === 'volatile') {
    const hot = 1 + stageOf(n, [4, 9, 16, 26, 40]);
    const places = shuffle(units.map((_, i) => i), rnd).slice(0, hot);
    for (const i of places) {
      const others = palette.filter((c) => c !== units[i]);
      const now = others[Math.floor(rnd() * others.length)];
      units[i] = hotUnit(now, units[i], 3 + Math.floor(rnd() * (colors + 2)));
    }
  }
  const bottles = deal(units, 2, rnd);
  if (!bottles) return null;
  const some = (k: number): number[] => shuffle(palette.map((_, i) => i), rnd).slice(0, k);
  if (mode === 'siphon') {
    const taps = some(Math.min(Math.ceil(colors * 0.6), 1 + stageOf(n, [3, 7, 14, 24, 40])));
    return { worlds: [bottles], taps };
  }
  if (mode === 'frost') {
    const iced = some(Math.min(colors - 2, 1 + stageOf(n, [4, 9, 18, 30, 50])));
    iced.forEach((i, k) => {
      // The first is frozen on top, so there is always a bottle that has to be thawed.
      const at = k ? 1 + Math.floor(rnd() * 3) : CAPACITY - 1;
      bottles[i] = bottles[i].map((u, j) => (j === at || (j === at - 1 && n > 12) ? frozenUnit(u) : u));
    });
    // The empty bottles stand among the others, because neighbours matter.
    return { worlds: [shuffle(bottles, rnd)] };
  }
  return { worlds: [bottles] };
}

/** The same mode and number always give the same level, and it is always one the solver finished. */
export function makeLevel(mode: Mode, number: number): Level {
  if (mode === 'classic') {
    return { mode, number, start: { worlds: [generateLevel(number)], pours: 0 }, goals: new Map(), taps: [], cards: [] };
  }
  const rnd = mulberry32(number * 7919 + 104729 * MODES.indexOf(mode));
  for (;;) {
    const d = draft(mode, number, rnd);
    if (!d) continue;
    const level: Level = {
      mode, number, start: { worlds: d.worlds, pours: 0 }, goals: d.goals ?? new Map(), taps: d.taps ?? [], cards: d.cards ?? [],
    };
    const { path } = solveLevel(level, level.start);
    if (path && path.length > 2) return level;
  }
}

export const withExtraBottle = (s: State): State => ({ ...s, worlds: s.worlds.map((bs) => [...bs, []]) });
