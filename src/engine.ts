/** Pure game rules, solver and level generator. No DOM access in this file. */

export const CAPACITY = 4;

/** Colour ids from bottom to top. */
export type Bottle = number[];

export interface Move {
  from: number;
  to: number;
  count: number;
  color: number;
}

export interface LevelSpec {
  colors: number;
  empties: number;
}

export const cloneBottles = (b: readonly Bottle[]): Bottle[] => b.map((x) => x.slice());

/** Number of consecutive units of the same colour at the top. */
export function topRun(b: Bottle): number {
  if (!b.length) return 0;
  const c = b[b.length - 1];
  let n = 1;
  while (n < b.length && b[b.length - 1 - n] === c) n++;
  return n;
}

export const isUniform = (b: Bottle): boolean => topRun(b) === b.length;
export const isComplete = (b: Bottle): boolean => b.length === CAPACITY && isUniform(b);
export const isSolved = (bs: readonly Bottle[]): boolean =>
  bs.every((b) => b.length === 0 || isComplete(b));

export function getMove(bs: readonly Bottle[], from: number, to: number): Move | null {
  if (from === to) return null;
  const src = bs[from];
  const dst = bs[to];
  if (!src?.length || !dst || dst.length >= CAPACITY) return null;
  const color = src[src.length - 1];
  if (dst.length && dst[dst.length - 1] !== color) return null;
  return { from, to, color, count: Math.min(topRun(src), CAPACITY - dst.length) };
}

export function applyMove(bs: readonly Bottle[], m: Move): Bottle[] {
  const next = cloneBottles(bs);
  for (let i = 0; i < m.count; i++) next[m.to].push(next[m.from].pop()!);
  return next;
}

/** Legal moves, minus the ones that cannot change anything that matters. */
export function usefulMoves(bs: readonly Bottle[]): Move[] {
  const moves: Move[] = [];
  const firstEmpty = bs.findIndex((b) => !b.length);
  for (let from = 0; from < bs.length; from++) {
    const src = bs[from];
    if (!src.length || isComplete(src)) continue;
    for (let to = 0; to < bs.length; to++) {
      // Empty bottles are interchangeable, and moving a single colour into one is a no-op.
      if (!bs[to].length && (to !== firstEmpty || isUniform(src))) continue;
      const m = getMove(bs, from, to);
      if (m) moves.push(m);
    }
  }
  return moves;
}

const stateKey = (bs: readonly Bottle[]): string =>
  bs
    .map((b) => String.fromCharCode(...b.map((c) => c + 65)))
    .sort()
    .join('|');

/** Depth-first search. Returns a winning line, or null if none was found within the budget. */
export function solve(start: readonly Bottle[], budget = 20000): Move[] | null {
  const seen = new Set<string>();
  const path: Move[] = [];

  const visit = (bs: readonly Bottle[]): boolean => {
    if (isSolved(bs)) return true;
    const key = stateKey(bs);
    if (seen.has(key) || seen.size >= budget) return false;
    seen.add(key);
    const score = (m: Move): number => {
      const joins = bs[m.to].length > 0;
      const wholeRun = m.count === topRun(bs[m.from]);
      return (joins ? 4 : 0) + (wholeRun ? 2 : 0) + (m.count === bs[m.from].length ? 1 : 0);
    };
    for (const m of usefulMoves(bs).sort((a, b) => score(b) - score(a))) {
      path.push(m);
      if (visit(applyMove(bs, m))) return true;
      path.pop();
    }
    return false;
  };

  return visit(start) ? path : null;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rnd: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const MAX_COLORS = 12;
/** First level at which each colour count appears, starting from 3 colours. */
const COLOR_STEPS = [1, 3, 6, 11, 17, 25, 35, 47, 61, 77];

export function levelSpec(level: number): LevelSpec {
  const colors = 2 + COLOR_STEPS.filter((s) => level >= s).length;
  // Every fifth level from 10 on is a tight one: fewer colours, but a single spare bottle.
  if (level >= 10 && level % 5 === 0) return { colors: Math.min(colors, 5), empties: 1 };
  return { colors, empties: 2 };
}

/**
 * Deterministic per level number. A deal is only returned once the solver has
 * found a complete solution for it, so every level can be finished without help.
 */
export function generateLevel(level: number): Bottle[] {
  const { colors, empties } = levelSpec(level);
  const rnd = mulberry32(level * 7919 + 101);
  // Early levels draw from a slightly larger pool, so they do not all look the same.
  const pool = Array.from({ length: Math.max(colors, 7) }, (_, i) => i);
  for (;;) {
    const palette = shuffle(pool.slice(), rnd).slice(0, colors);
    const units = shuffle(palette.flatMap((c) => Array<number>(CAPACITY).fill(c)), rnd);
    const filled = palette.map((_, i) => units.slice(i * CAPACITY, (i + 1) * CAPACITY));
    if (filled.some((b) => topRun(b) >= 3 || isComplete(b))) continue;
    const deal = [...filled, ...Array.from({ length: empties }, (): Bottle => [])];
    if (solve(deal)) return deal;
  }
}
