import { describe, expect, it } from 'vitest';
import { Candle, type Look } from '../src/candle';
import { Errand } from '../src/errand';
import { hatFor } from '../src/lamplighter';
import { along, Penguin } from '../src/penguin';
import { Reflection } from '../src/reflection';

const DT = 1 / 60;

describe('hats', () => {
  it.each([
    [2026, 12, 1, 'santa'], [2026, 12, 31, 'santa'], [2027, 1, 5, 'santa'], [2027, 1, 6, 'elf'], [2027, 1, 13, 'elf'], [2027, 1, 14, 'cap'], [2026, 12, 6, 'tophat'],
    [2027, 4, 29, 'cap'], [2027, 4, 30, 'student'], [2027, 5, 1, 'student'], [2027, 5, 2, 'cap'],
    // Midsummer Day: 20 June 2026, 26 June 2027.
    [2026, 6, 18, 'cap'], [2026, 6, 19, 'flowers'], [2026, 6, 20, 'flowers'], [2026, 6, 21, 'flowers'], [2026, 6, 22, 'cap'],
    [2026, 6, 26, 'cap'], [2027, 6, 19, 'cap'], [2027, 6, 24, 'cap'], [2027, 6, 25, 'flowers'], [2027, 6, 27, 'flowers'], [2027, 6, 28, 'cap'],
  ])('%i-%i-%i: %s', (y, m, d, hat) => {
    expect(hatFor(new Date(y, m - 1, d, 12))).toBe(hat);
  });
});

describe('runaway cork', () => {
  it.each([4, 60])('is replaced once, from %i units away', (edge) => {
    const e = new Errand(0, 1, -6);
    let fitted = 0;
    e.onFitted = () => { fitted++; };
    let t = 0;
    for (; e.phase !== 'done' && t < 30; t += DT) e.step(DT, edge, 1);
    expect(fitted).toBe(1);
    expect(t).toBeLessThan(11);
  });
});

describe('penguin', () => {
  const way = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 100 }, { x: 0, y: 100 }];
  it('follows the pipe round its bends and leaves', () => {
    expect(along(way, 150)).toMatchObject({ x: 150, y: 0 });
    expect(along(way, 350)).toMatchObject({ x: 300, y: 50 });
    expect(along(way, 500)).toMatchObject({ x: 200, y: 100 });
    const p = new Penguin();
    expect([p.start(), p.start()]).toEqual([true, false]);
    for (let t = 0; t < 6; t += DT) p.step(DT, way);
    expect(p.ride).toBe(-1);
  });
});

describe('reflection', () => {
  const play = (still: boolean, during: (c: Candle, r: Reflection) => void = () => {}): { r: Reflection; waved: boolean; jump: number; late: boolean } => {
    const c = new Candle();
    const r = new Reflection();
    let waved = false;
    let late = false;
    let jump = 0;
    let last: Look['person'] = null;
    for (let t = -1; t < 25; t += DT) {
      if (t < 0 && t + DT >= 0) c.blowOut();
      c.step(DT, 7, still);
      r.step(DT, c.look(), 7, still);
      during(c, r);
      waved ||= r.waving >= 0;
      late ||= c.lit < 0.5 && r.look!.lit > 0.9;
      const p = r.look!.person;
      if (p && last) jump = Math.max(jump, Math.abs(p.x - last.x));
      last = p;
    }
    return { r, waved, jump, late };
  };
  it('lags, waves behind their back, and leaves too', () => {
    const { r, waved, jump, late } = play(false);
    expect([waved, late, r.look!.person, r.waving]).toEqual([true, true, null, -1]);
    expect(r.look!.lit).toBeGreaterThan(0.99);
    expect(jump).toBeLessThan(0.2);
  });
  it('only copies with reduced motion', () => {
    expect(play(true).waved).toBe(false);
  });
  it('catches up when the candle goes out during the wave', () => {
    let again = false;
    const { r, jump } = play(false, (c, m) => {
      if (m.waving > 0.5 && !again) {
        again = true;
        c.blowOut();
      }
    });
    expect(again).toBe(true);
    expect([r.look!.person, r.look!.lit > 0.99]).toEqual([null, true]);
    expect(jump).toBeLessThan(0.2);
  });
});
