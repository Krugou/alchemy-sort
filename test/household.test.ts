import { afterEach, describe, expect, it, vi } from 'vitest';
import { Books } from '../src/books';
import { Candle } from '../src/candle';
import { Cat, LONELY } from '../src/cat';
import { Genie } from '../src/genie';
import { Helper } from '../src/helper';
import { hatFor } from '../src/lamplighter';
import { sortedOrder } from '../src/title';
import { Troupe } from '../src/troupe';

const DT = 1 / 60;
const times = (seconds: number, f: () => void): void => { for (let t = 0; t < seconds; t += DT) f(); };

afterEach(() => { vi.restoreAllMocks(); });

describe('cat by the candle', () => {
  it('swishes the flame out once, and only when it sleeps there', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.39);
    for (const edge of [6, undefined]) {
      const cat = new Cat();
      let swishes = 0;
      cat.onSwish = () => { swishes++; };
      times(30, () => cat.step(DT, LONELY + 1, 8, false, false, edge));
      expect([cat.spot, swishes]).toEqual(edge ? ['candle', 1] : ['books', 0]);
    }
  });
  it('makes the lamplighter jump and tiptoe, and is not held against the player', () => {
    const quick = new Candle();
    const quiet = new Candle();
    quiet.hush = true;
    const time = (c: Candle): number => {
      let t = 0;
      c.blowOut(false);
      for (; c.out; t += DT) c.step(DT, 7, false);
      return t;
    };
    expect(time(quiet)).toBeGreaterThan(time(quick) + 2);
    for (let n = 0; n < 8; n++) time(quick);
    while (quick.person) quick.step(DT, 7, false);
    expect(quick.covered).toBe(false);
  });
  it('comes back only some time after a chase', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const cat = new Cat();
    times(8, () => cat.step(DT, LONELY + 1, 8, false, false));
    expect(cat.phase).toBe('sleep');
    cat.chase(1, 15, 30);
    times(4, () => cat.step(DT, LONELY + 1, 8, false, false));
    expect(cat.phase).toBe('away');
    times(16, () => cat.step(DT, LONELY + 1, 8, false, false));
    expect(cat.phase).toBe('sleep');
  });
});

describe('helper', () => {
  it.each([false, true])('comes when needed, shows the sign and leaves (reduced motion: %s)', (still) => {
    const h = new Helper();
    times(1, () => h.step(DT, true, 9, still));
    times(1, () => h.step(DT, false, 9, still));
    times(1, () => h.step(DT, true, 9, still));
    expect(h.here).toBe(false);
    times(9, () => h.step(DT, true, 9, still));
    expect(h.phase).toBe('sign');
    times(5, () => h.step(DT, false, 9, still));
    expect(h.here).toBe(false);
  });
});

describe('small hours', () => {
  it('means pyjamas, whatever the season', () => {
    expect(hatFor(new Date(2026, 11, 24, 0, 30))).toBe('nightcap');
    expect(hatFor(new Date(2026, 11, 24, 4, 59))).toBe('nightcap');
    expect(hatFor(new Date(2026, 11, 24, 5, 0))).toBe('santa');
    const b = new Books();
    b.night = true;
    expect(b.poke()).toBe(true);
  });
});

describe('visitors', () => {
  it('all go home again', () => {
    const genie = new Genie(0, '#ff0000');
    times(5, () => genie.step(DT));
    expect(genie.done).toBe(true);
    for (const still of [false, true]) {
      const troupe = new Troupe();
      let slides = 0;
      troupe.onSlide = () => { slides++; };
      times(13, () => troupe.step(DT, 12, still));
      expect([troupe.done, slides]).toEqual([true, still ? 0 : 1]);
    }
  });
});

describe('title', () => {
  it('knows its alphabet', () => {
    const name = "Krugou's Alchemy Sort";
    expect(sortedOrder(name).map((i) => name[i]).join('')).toBe("AceghKlmoorrsStuuy'");
  });
});
