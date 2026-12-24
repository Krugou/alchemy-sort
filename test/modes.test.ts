import { describe, expect, it } from 'vitest';
import { CAPACITY } from '../src/engine';
import {
  colorOf, hotUnit, isFinished, isWon, type Level, makeLevel, type Mode, MODES, solveLevel, type State, step,
} from '../src/modes';

const level = (mode: Mode, worlds: number[][][], goals: [number, number][] = []): Level =>
  ({ mode, number: 1, start: { worlds, pours: 0 }, goals: new Map(goals) });

describe('transmute', () => {
  it('fuses equal amounts and keeps the volume', () => {
    const l = level('transmute', [[[0, 0], [1]]], [[4, 1]]);
    const s = step(l, l.start, 0, 1)!;
    expect(s.next.worlds[0]).toEqual([[0], [4, 4]]);
  });
  it('refuses colours that do not react, and any fusion in classic', () => {
    const t = level('transmute', [[[4], [1]]]);
    expect(step(t, t.start, 0, 1)).toBeNull();
    const c = level('classic', [[[0], [1]]]);
    expect(step(c, c.start, 0, 1)).toBeNull();
  });
  it('only corks what the recipe wants', () => {
    const l = level('transmute', [[[0, 0, 0, 0], [0, 0, 1, 1]]], [[0, 1], [4, 1]]);
    expect(isFinished(l, l.start, 0, 0)).toBe(false);
  });
  it('proves when the recipe is out of reach', () => {
    const l = level('transmute', [[[5, 5], [0, 1, 1], []]], [[4, 1]]);
    expect(solveLevel(l, l.start)).toEqual({ path: null, exhausted: true });
  });
});

describe('mirror', () => {
  it('pours on each side where it can, and is refused only if neither can', () => {
    const l = level('mirror', [[[1, 2], [2]], [[2, 1], [2]]]);
    const s = step(l, l.start, 0, 1)!;
    expect(s.next.worlds).toEqual([[[1], [2, 2]], [[2, 1], [2]]]);
    expect(step(l, l.start, 1, 0)!.moves.map(Boolean)).toEqual([true, false]);
    const none = level('mirror', [[[1], [2]], [[1], [2]]]);
    expect(step(none, none.start, 0, 1)).toBeNull();
  });
});

describe('volatile', () => {
  it('changes a layer on exactly the pour it shows', () => {
    const l = level('volatile', [[[hotUnit(0, 3, 2)], [1], []]]);
    const one = step(l, l.start, 1, 2)!;
    expect(one.changed).toEqual([]);
    const two = step(l, one.next, 2, 1)!;
    expect(two.changed).toEqual([0]);
    expect(two.next.worlds[0][0]).toEqual([3]);
  });
});

for (const mode of MODES.filter((m) => m !== 'classic')) {
  it.concurrent(`${mode}: levels 1-80 are repeatable and can be won with real pours`, () => {
    let slowest = 0;
    let longest = 0;
    for (let n = 1; n <= 80; n++) {
      const t = performance.now();
      const l = makeLevel(mode, n);
      slowest = Math.max(slowest, performance.now() - t);
      if (n % 20 === 0) expect(makeLevel(mode, n)).toEqual(l);
      expect(l.start.worlds.flat().every((b) => b.length === 0 || b.length === CAPACITY)).toBe(true);
      const { path } = solveLevel(l, l.start);
      let state: State = l.start;
      for (const [a, b] of path!) state = step(l, state, a, b)!.next;
      expect(isWon(l, state)).toBe(true);
      expect(state.worlds.flat(2).every((u) => u === colorOf(u))).toBe(true);
      longest = Math.max(longest, path!.length);
    }
    console.log(`${mode}: slowest ${slowest.toFixed(0)} ms, longest solution ${longest}`);
    expect(slowest).toBeLessThan(3000);
  }, 60000);
}
