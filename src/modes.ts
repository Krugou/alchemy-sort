/** Rules, solver and levels for every game mode. No DOM access in this file. */
import {
  type Bottle, CAPACITY, generateLevel, levelSpec, mulberry32, shuffle, topRun as rawRun,
} from './engine';

export const MODES = ['classic', 'transmute', 'mirror', 'candle', 'volatile'] as const;
export type Mode = (typeof MODES)[number];

/** `worlds` holds one shelf of bottles, or two in mirror mode: the real one and its reflection. */
export interface State { worlds: Bottle[][]; pours: number }

export interface Level {
  mode: Mode;
  number: number;
  start: State;
  /** Transmute only: bottles wanted of each colour. */
  goals: Map<number, number>;
}

export interface WorldMove {
  from: number;
  to: number;
  count: number;
  color: number;
  /** Set when the poured colour reacts with `base` to make `result`. */
  fuse?: { base: number; result: number };
}

export interface Step {
  /** One entry per world; null where the pour is not possible. */
  moves: (WorldMove | null)[];
  /** Bottles as they are when the liquid lands, before any layer changes colour. */
  poured: Bottle[][];
  next: State;
  /** Bottles in which a volatile layer changed. */
  changed: number[];
}

// A unit is a colour id. Volatile units also carry the colour they become, and
// the number of pours after which that happens.
export const colorOf = (u: number): number => u & 255;
export const isHot = (u: number): boolean => u > 255;
export const hotTarget = (u: number): number => ((u >> 8) & 255) - 1;
export const hotAt = (u: number): number => u >> 16;
export const hotUnit = (color: number, target: number, at: number): number =>
  color | ((target + 1) << 8) | (at << 16);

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

/** A finished bottle is corked: it no longer pours. */
export function isFinished(level: Level, state: State, world: number, i: number): boolean {
  const b = state.worlds[world][i];
  if (!b || b.length < CAPACITY || b.some(isHot) || topRun(b) < CAPACITY) return false;
  if (level.mode !== 'transmute') return true;
  // While there is more of this colour than the recipe wants, some must still be used up.
  const have = countUnits(state.worlds[world]).get(b[0]);
  return have === (level.goals.get(b[0]) ?? 0) * CAPACITY;
}

export const isWon = (level: Level, state: State): boolean =>
  state.worlds.every((bs, w) => bs.every((b, i) => !b.length || isFinished(level, state, w, i)));

function moveIn(level: Level, state: State, w: number, from: number, to: number): WorldMove | null {
  const src = state.worlds[w][from];
  const dst = state.worlds[w][to];
  if (from === to || !src?.length || !dst || dst.length >= CAPACITY) return null;
  if (isFinished(level, state, w, from)) return null;
  const color = colorOf(src[src.length - 1]);
  const room = Math.min(topRun(src), CAPACITY - dst.length);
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
    const taken = Array.from({ length: m.count }, () => src.pop()!);
    if (m.fuse) dst = [...dst.slice(0, -m.count), ...Array<number>(m.count * 2).fill(m.fuse.result)];
    else dst.push(...taken);
    next[from] = src;
    next[to] = dst;
    return next;
  });
  const pours = state.pours + 1;
  const changed: number[] = [];
  const worlds = level.mode !== 'volatile' ? poured : poured.map((bs) => bs.map((b, i) => {
    if (!b.some((u) => isHot(u) && hotAt(u) <= pours)) return b;
    changed.push(i);
    return b.map((u) => (isHot(u) && hotAt(u) <= pours ? hotTarget(u) : u));
  }));
  return { moves, poured, next: { worlds, pours }, changed };
}

/** Every pour worth considering, leaving out those that only swap a bottle with an empty one. */
export function usefulSteps(level: Level, state: State): Step[] {
  const n = state.worlds[0].length;
  const empty = (i: number): boolean => state.worlds.every((bs) => !bs[i].length);
  const firstEmpty = Array.from({ length: n }, (_, i) => i).find(empty);
  // With a countdown running, or a second shelf, even an idle pour can matter.
  const idleMatters = state.worlds.length > 1 || state.worlds[0].some((b) => b.some(isHot));
  const steps: Step[] = [];
  for (let from = 0; from < n; from++) {
    for (let to = 0; to < n; to++) {
      if (empty(to)) {
        if (to !== firstEmpty) continue;
        const src = state.worlds[0][from];
        if (!idleMatters && topRun(src) === src.length) continue;
      }
      const s = step(level, state, from, to);
      if (s) steps.push(s);
    }
  }
  return steps;
}

function key(state: State): string {
  const n = state.worlds[0].length;
  const parts = Array.from({ length: n }, (_, i) => state.worlds.map((bs) => bs[i].join()).join('/'));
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
      }
    }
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
  const seen = new Set([key(start)]);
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
      const k = key(s.next);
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

type Draft = { worlds: Bottle[][]; goals?: Map<number, number> } | null;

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
  const colors = Math.min(levelSpec(n % 5 ? n : n + 1).colors, mode === 'volatile' ? 9 : 12);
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
  return bottles && { worlds: [bottles] };
}

/** The same mode and number always give the same level, and it is always one the solver finished. */
export function makeLevel(mode: Mode, number: number): Level {
  if (mode === 'classic') {
    return { mode, number, start: { worlds: [generateLevel(number)], pours: 0 }, goals: new Map() };
  }
  const rnd = mulberry32(number * 7919 + 104729 * MODES.indexOf(mode));
  for (;;) {
    const d = draft(mode, number, rnd);
    if (!d) continue;
    const level: Level = {
      mode, number, start: { worlds: d.worlds, pours: 0 }, goals: d.goals ?? new Map(),
    };
    const { path } = solveLevel(level, level.start);
    if (path && path.length > 2) return level;
  }
}

export const withExtraBottle = (s: State): State => ({ ...s, worlds: s.worlds.map((bs) => [...bs, []]) });
