import { describe, expect, it } from 'vitest';
import { TEXTS } from '../src/i18n';
import { addPlay, dayOf, playedOn, Stopwatch, THINKING } from '../src/playtime';

describe('played time', () => {
  it('adds up, and starts today again on a new day', () => {
    let p = addPlay(null, 50, '2026-12-26');
    p = addPlay(p, 20, '2026-12-26');
    expect(p).toEqual({ total: 70, today: 70, day: '2026-12-26' });
    expect(playedOn(p, '2026-12-27')).toEqual({ total: 70, today: 0, day: '2026-12-27' });
    expect(addPlay(p, 5, '2026-12-27')).toEqual({ total: 75, today: 5, day: '2026-12-27' });
  });
  it('survives damaged saves', () => {
    for (const raw of [null, 7, 'x', [], { total: -4, today: 'a', day: 'd' }, { total: null, today: NaN, day: 'd' }]) {
      expect(playedOn(raw, 'd')).toEqual({ total: 0, today: 0, day: 'd' });
    }
  });
  it('uses the local date', () => {
    expect(dayOf(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('stopwatch', () => {
  it('stops when nobody touches the game, and goes on when they do', () => {
    const w = new Stopwatch(0);
    for (let t = 1; t <= THINKING + 300; t++) w.tick(t, true);
    expect(w.take()).toBe(THINKING);
    expect(w.take()).toBe(0);
    w.touch(THINKING + 300);
    w.tick(THINKING + 301, true);
    expect(w.take()).toBe(1);
  });
  it('leaves out hidden time and sleep', () => {
    const w = new Stopwatch(0);
    w.tick(1, false);
    w.tick(61, true);
    w.tick(62, true);
    expect(w.take()).toBe(1);
  });
});

it('writes times in both languages', () => {
  const at = [0, 59, 60, 3599, 3600, 11100, 360000];
  expect(at.map(TEXTS.en.time).map((t) => t.replaceAll('\u00a0', ' '))).toEqual(['0 min', '0 min', '1 min', '59 min', '1 h', '3 h 5 min', '100 h']);
  expect(TEXTS.fi.time(11100).replaceAll('\u00a0', ' ')).toBe('3 t 5 min');
});
