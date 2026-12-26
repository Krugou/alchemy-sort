import { describe, expect, it } from 'vitest';
import { CAPACITY } from '../src/engine';
import {
  canPourFrom, colorOf, easyEnding, frozenUnit, hotUnit, isDone, isFinished, isWon, type Level, makeLevel, type Mode, MODES, solveLevel, type State, step,
} from '../src/modes';

const level = (mode: Mode, worlds: number[][][], goals: [number, number][] = [], rest: Partial<Level> = {}): Level =>
  ({ mode, number: 1, start: { worlds, pours: 0 }, goals: new Map(goals), taps: [], cards: [], ...rest });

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
  it('is done with a bottle only when both sides are finished', () => {
    const l = level('mirror', [[[1, 1, 1, 1], [2, 2, 2, 2]], [[1, 1, 1, 1], [2, 2, 2]]]);
    expect([0, 1].map((i) => isDone(l, l.start, i))).toEqual([true, false]);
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

describe('siphon', () => {
  it('pours the bottom layer of a bottle with a tube, and the top layer of any other', () => {
    const l = level('siphon', [[[1, 1, 2], [2, 1], []]], [], { taps: [0] });
    expect(step(l, l.start, 0, 1)!.next.worlds[0]).toEqual([[2], [2, 1, 1, 1], []]);
    expect(step(l, l.start, 1, 2)!.next.worlds[0]).toEqual([[1, 1, 2], [2], [1]]);
    expect(step(l, l.start, 1, 0)).toBeNull();
  });
});

describe('layered', () => {
  const cards = [[0, 0, 1, 1], [1, 2, 2, 0]];
  it('takes a new colour only where a card asks for it, and stops at its line', () => {
    const l = level('layered', [[[2, 1, 1, 1], [0, 0], [0], [2]]], [], { cards });
    expect(step(l, l.start, 0, 1)!.next.worlds[0]).toEqual([[2, 1], [0, 0, 1, 1], [0], [2]]);
    expect(step(l, l.start, 0, 2)).toBeNull();
    expect(step(l, l.start, 0, 3)).toBeNull();
  });
  it('finishes one bottle for each card', () => {
    const l = level('layered', [[[0, 0, 1, 1], [0, 0, 1, 1], [0, 0, 0, 0]]], [], { cards });
    expect([0, 1, 2].map((i) => isFinished(l, l.start, 0, i))).toEqual([true, false, false]);
  });
});

describe('frost', () => {
  it('keeps ice in place until a neighbour is finished', () => {
    const l = level('frost', [[[1, frozenUnit(2)], [0, 0, 0], [frozenUnit(1), 0], [frozenUnit(2)]]]);
    expect(canPourFrom(l, l.start, 0)).toBe(false);
    const s = step(l, l.start, 2, 1)!;
    expect(s.changed).toEqual([0, 2]);
    expect(s.next.worlds[0]).toEqual([[1, 2], [0, 0, 0, 0], [1], [frozenUnit(2)]]);
  });
  it('pours only the part of a layer that is above the ice', () => {
    const l = level('frost', [[[frozenUnit(1), 1], []]]);
    expect(step(l, l.start, 0, 1)!.next.worlds[0]).toEqual([[frozenUnit(1)], [1]]);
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
      if (mode === 'frost') expect(l.start.worlds.flat(2).some((u) => u !== colorOf(u))).toBe(true);
      expect(state.worlds.flat(2).every((u) => u === colorOf(u))).toBe(true);
      longest = Math.max(longest, path!.length);
    }
    console.log(`${mode}: slowest ${slowest.toFixed(0)} ms, longest solution ${longest}`);
    expect(slowest).toBeLessThan(3000);
  }, 60000);
}

describe('easy ending', () => {
  const ending = (mode: Mode, worlds: number[][][]): [number, number][] | null => {
    const l = level(mode, worlds);
    return easyEnding(l, l.start);
  };
  it('takes over when only the same colours have to be put together', () => {
    expect(ending('classic', [[[1, 1, 1], [1], []]])).toEqual([[1, 0]]);
    expect(ending('classic', [[[1, 1, 1, 2], [2, 2, 2], [1]]])).toHaveLength(2);
    expect(ending('mirror', [[[1, 1], [1, 1]], [[2, 2], [2, 2]]])).toHaveLength(1);
  });
  it('leaves decisions, countdowns and long endings to the player', () => {
    expect(ending('classic', [[[1, 2, 1, 2], [2, 1, 2, 1], [], []]])).toBeNull();
    expect(ending('volatile', [[[1, 1, 1], [hotUnit(1, 2, 9)], []]])).toBeNull();
    expect(ending('classic', [[1, 2, 3, 4].flatMap((c) => [[c, c], [c], [c]])])).toBeNull();
  });
  it('fuses nothing by itself while there is a choice', () => {
    const l = level('transmute', [[[0, 0], [1, 1], [0, 0], [1, 1], []]], [[4, 2]]);
    expect(easyEnding(l, l.start)).toBeNull();
  });
  it.each(MODES)('comes up in %s, and wins', (mode) => {
    let seen = 0;
    for (let n = 1; n <= 20; n++) {
      const l = makeLevel(mode, n);
      let state = l.start;
      for (const [from, to] of solveLevel(l, state).path!) {
        state = step(l, state, from, to)!.next;
        const rest = easyEnding(l, state);
        if (!rest?.length) continue;
        seen++;
        expect(rest.length).toBeLessThanOrEqual(6);
        expect(isWon(l, rest.reduce((s, [a, b]) => step(l, s, a, b)!.next, state))).toBe(true);
        break;
      }
    }
    expect(seen).toBeGreaterThan(9);
  });
});
