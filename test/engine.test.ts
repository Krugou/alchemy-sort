import { describe, expect, it } from 'vitest';
import {
  applyMove, CAPACITY, generateLevel, getMove, isSolved, levelSpec, MAX_COLORS, solve, usefulMoves,
} from '../src/engine';

describe('pouring rules', () => {
  it('moves the whole matching run when it fits', () => {
    const m = getMove([[1, 2, 2], [2]], 0, 1)!;
    expect(m.count).toBe(2);
    expect(applyMove([[1, 2, 2], [2]], m)).toEqual([[1], [2, 2, 2]]);
  });
  it('moves only what fits', () => {
    expect(applyMove([[2, 2, 2], [1, 1, 2]], getMove([[2, 2, 2], [1, 1, 2]], 0, 1)!))
      .toEqual([[2, 2], [1, 1, 2, 2]]);
  });
  it('rejects mismatched, full, empty-source and self pours', () => {
    expect(getMove([[1], [2]], 0, 1)).toBeNull();
    expect(getMove([[1], [2, 2, 2, 1]], 0, 1)).toBeNull();
    expect(getMove([[], [2]], 0, 1)).toBeNull();
    expect(getMove([[1], [2]], 0, 0)).toBeNull();
  });
  it('allows any colour into an empty bottle', () => {
    expect(getMove([[1, 2], []], 0, 1)?.count).toBe(1);
  });
  it('requires full single-colour bottles to win', () => {
    expect(isSolved([[1, 1, 1, 1], []])).toBe(true);
    expect(isSolved([[1, 1], [1, 1]])).toBe(false);
  });
  it('sees a dead end', () => {
    expect(usefulMoves([[1, 2, 1, 2], [2, 1, 2, 1]])).toEqual([]);
    expect(solve([[1, 2, 1, 2], [2, 1, 2, 1]])).toBeNull();
  });
});

describe('level generator', () => {
  it('starts with 3 colours and grows to the maximum', () => {
    expect(levelSpec(1).colors).toBe(3);
    expect(levelSpec(3).colors).toBe(4);
    expect(levelSpec(999).colors).toBe(MAX_COLORS);
  });
  it('is deterministic', () => {
    expect(generateLevel(42)).toEqual(generateLevel(42));
  });
  it('makes 300 well-formed levels, each finished by replaying its solution', () => {
    let slowest = 0;
    for (let level = 1; level <= 300; level++) {
      const t = performance.now();
      const deal = generateLevel(level);
      slowest = Math.max(slowest, performance.now() - t);
      const { colors, empties } = levelSpec(level);
      expect(deal.length).toBe(colors + empties);
      const counts = new Map<number, number>();
      deal.flat().forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
      expect(counts.size).toBe(colors);
      expect([...counts.values()].every((n) => n === CAPACITY)).toBe(true);
      let state = deal;
      for (const step of solve(deal)!) {
        const legal = getMove(state, step.from, step.to);
        expect(legal).toEqual(step);
        state = applyMove(state, legal!);
      }
      expect(isSolved(state)).toBe(true);
    }
    console.log(`slowest level: ${slowest.toFixed(0)} ms`);
    expect(slowest).toBeLessThan(2000);
  }, 60000);
});
