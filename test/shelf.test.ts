import { afterEach, describe, expect, it, vi } from 'vitest';
import { Books } from '../src/books';
import { Cat, LONELY } from '../src/cat';

afterEach(() => { vi.restoreAllMocks(); });

describe('cat', () => {
  const run = (c: Cat, seconds: number, quiet: number, book = true, still = false): void => {
    for (let t = 0; t < seconds; t += 1 / 60) c.step(1 / 60, quiet, 8, book, still);
  };
  it.each([false, true])('sleeps while the player is away and leaves when they are back (reduced motion: %s)', (still) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const c = new Cat();
    run(c, 5, LONELY - 1, true, still);
    expect(c.phase).toBe('away');
    run(c, 5, LONELY + 1, true, still);
    expect(c.phase).toBe('sleep');
    run(c, 4, 0, true, still);
    expect(c.phase).toBe('away');
  });
  it('knocks the book off once, but only if there is one', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    for (const book of [true, false]) {
      const c = new Cat();
      let knocks = 0;
      c.onKnock = () => { knocks++; };
      run(c, 15, LONELY + 1, book);
      expect([knocks, c.phase]).toEqual([book ? 1 : 0, 'sleep']);
    }
  });
  it('lets go of the book when the player catches it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const c = new Cat();
    let knocks = 0;
    c.onKnock = () => { knocks++; };
    while (c.push < 0.3) c.step(1 / 60, LONELY + 1, 8, true, false);
    run(c, 5, 0);
    expect([knocks, c.push, c.phase]).toEqual([0, 0, 'away']);
  });
});

describe('books', () => {
  const run = (b: Books, seconds: number, alone = true): void => {
    for (let t = 0; t < seconds; t += 1 / 60) b.step(1 / 60, alone);
  };
  it('brings out the sign after a few clicks, and forgives', () => {
    const b = new Books();
    expect([1, 2, 3, 4].map(() => b.poke())).toEqual([false, false, false, true]);
    run(b, 9);
    expect(b.poke()).toBe(false);
  });
  it('puts the top book back once the cat has gone', () => {
    const b = new Books();
    b.knock();
    run(b, 20, false);
    expect(b.hasTop).toBe(false);
    run(b, 6);
    expect(b.hasTop).toBe(true);
  });
});
