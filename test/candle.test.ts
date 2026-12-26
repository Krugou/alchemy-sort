import { describe, expect, it } from 'vitest';
import { Candle } from '../src/candle';

const place = { x: 1000, y: 700, s: 30 };
const flameY = 700 - 4.4 * 30;
const run = (c: Candle, seconds: number, still = false): void => {
  for (let t = 0; t < seconds; t += 1 / 60) c.step(1 / 60, 7, still);
};

describe('candle', () => {
  it('goes out only for a fast sweep close to the flame', () => {
    const c = new Candle();
    c.brush(place, 900, flameY, 1100, flameY, 0.5);
    expect(c.out).toBe(false);
    c.brush(place, 900, flameY - 200, 1100, flameY - 200, 0.02);
    expect(c.out).toBe(false);
    c.brush(place, 900, flameY, 1100, flameY, 0.02);
    expect(c.out).toBe(true);
  });
  it.each([false, true])('is lit again by someone who then leaves (reduced motion: %s)', (still) => {
    const c = new Candle();
    let lit = 0;
    c.onLit = () => { lit++; };
    c.blowOut();
    run(c, 1.5, still);
    expect(c.person).not.toBeNull();
    run(c, 9, still);
    expect([c.out, lit, c.person]).toEqual([false, 1, null]);
    expect(c.lit).toBeGreaterThan(0.99);
  });
  it('brings the lamplighter back when it is blown out behind them', () => {
    const c = new Candle();
    c.blowOut();
    while (c.person?.phase !== 'go') c.step(1 / 60, 7, false);
    run(c, 0.5);
    c.blowOut();
    expect(c.person.phase).toBe('come');
    run(c, 10);
    expect([c.out, c.person]).toEqual([false, null]);
  });
  it('is put under glass after the fifth time, and freed again later', () => {
    const c = new Candle();
    for (let n = 0; n < 5; n++) {
      c.blowOut();
      while (c.out) c.step(1 / 60, 7, false);
    }
    while (c.person?.phase !== 'smug') c.step(1 / 60, 7, false);
    c.brush(place, 900, flameY, 1100, flameY, 0.02);
    expect([c.out, c.covered]).toEqual([false, true]);
    run(c, 22);
    expect([c.covered, c.person]).toEqual([false, null]);
    c.blowOut();
    run(c, 10);
    expect([c.out, c.covered, c.person]).toEqual([false, false, null]);
  });
  it.each([0.5, 1.5, 4, 6, 8, 10])('is always lit in the end, even if blown out again after %s s', (wait) => {
    const c = new Candle();
    for (let n = 0; n < 12; n++) {
      c.blowOut();
      run(c, wait);
    }
    run(c, 60);
    expect([c.out, c.covered, c.person]).toEqual([false, false, null]);
  });
});
