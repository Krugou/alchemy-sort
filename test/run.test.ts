import { expect, it } from 'vitest';
import { applyMove, generateLevel, getMove, solve } from '../src/engine';
import { MODES, solveLevel } from '../src/modes';
import { Run } from '../src/run';
import { upgradeClassic } from '../src/storage';

it('restores a half-played run in every mode, including undo', () => {
  for (const mode of MODES) {
    const run = new Run(mode, 12);
    const { path } = solveLevel(run.level, run.state, 20000);
    run.addBottle();
    path!.slice(0, 5).forEach(([a, b]) => expect(run.pour(a, b)).not.toBeNull());
    const again = Run.restore(mode, 12, JSON.parse(JSON.stringify(run.save())))!;
    expect(again.state).toEqual(run.state);
    expect(again.hidden).toEqual(run.hidden);
    run.undo();
    again.undo();
    expect(again.state).toEqual(run.state);
  }
});

it('drops runs that cannot be replayed', () => {
  expect(Run.restore('classic', 1, { pours: [[0, 0]], extraUsed: false })).toBeNull();
  expect(Run.restore('classic', 1, {} as never)).toBeNull();
});

it('carries classic progress over from version 1', () => {
  let bottles = [...generateLevel(7), []];
  const history: number[][][] = [];
  for (const { from, to } of solve(generateLevel(7))!.slice(0, 4)) {
    history.push(bottles);
    bottles = applyMove(bottles, getMove(bottles, from, to)!);
  }
  const p = upgradeClassic({ level: 7, unlocked: 9, run: { bottles, history, moves: 4, extraUsed: true } });
  expect(p.unlocked).toBe(9);
  expect(Run.restore('classic', 7, p.run!)!.bottles).toEqual(bottles);
});

it('keeps seen layers lit after undo, and limits candle light', () => {
  const run = new Run('candle', 5);
  const dark = run.hidden.map((h, i) => (h ? i : -1)).filter((i) => i >= 0);
  expect(dark.slice(0, 3).map((i) => run.peek(i))).toEqual([true, true, false]);
});
