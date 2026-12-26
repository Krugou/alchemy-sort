import { describe, expect, it } from 'vitest';
import { type Holiday, holidayOn, shiftFor } from '../src/calendar';
import { Festival } from '../src/festival';
import { TEXTS } from '../src/i18n';

const year = (y: number): string[] => {
  const all: string[] = [];
  for (const d = new Date(y, 0, 1, 12); d.getFullYear() === y; d.setDate(d.getDate() + 1)) {
    const h = holidayOn(d);
    if (h) all.push(`${d.getDate()}.${d.getMonth() + 1}. ${h}`);
  }
  return all;
};

describe('Finnish calendar', () => {
  it('has the public holidays of 2027 and their eves', () => {
    expect(year(2027)).toEqual([
      '1.1. newyear', '6.1. epiphany', '26.3. goodfriday', '28.3. easter', '29.3. eastermonday', '30.4. vappu', '1.5. vappu',
      '6.5. ascension', '16.5. whitsun', '25.6. midsummer', '26.6. midsummer', '6.11. allsaints', '6.12. independence',
      '24.12. christmas', '25.12. christmas', '26.12. boxing', '31.12. newyear',
    ]);
  });
  it('follows Easter and the Saturdays in other years', () => {
    expect(year(2026)).toEqual(expect.arrayContaining(['3.4. goodfriday', '5.4. easter', '14.5. ascension', '24.5. whitsun', '20.6. midsummer', '31.10. allsaints']));
    expect(year(2028)).toEqual(expect.arrayContaining(['14.4. goodfriday', '16.4. easter', '25.5. ascension', '4.6. whitsun', '24.6. midsummer', '4.11. allsaints']));
  });
  it('can be looked at from another day', () => {
    const now = new Date(2026, 11, 26, 15, 30);
    expect(new Date(now.getTime() + shiftFor('?date=2027-05-01', now))).toEqual(new Date(2027, 4, 1, 15, 30));
    expect([shiftFor('', now), shiftFor('?date=soon', now)]).toEqual([0, 0]);
  });
});

describe('festivals', () => {
  const run = (f: Festival, hurry = false): { t: number; cues: number } => {
    let cues = 0;
    f.onCue = () => { cues++; };
    let t = 0;
    for (; !f.done && t < 90; t += 1 / 60) {
      if (hurry && t > 6) f.hurry();
      f.step(1 / 60, { half: 25, at: 11, top: 20 });
    }
    return { t, cues };
  };
  it.each(Object.keys(TEXTS.fi.festival) as Holiday[])('%s has one cue and ends', (holiday) => {
    const { t, cues } = run(new Festival(holiday));
    expect(cues).toBe(1);
    expect(t).toBeLessThan(30);
    expect(run(new Festival(holiday), true).t).toBeLessThanOrEqual(t + 0.1);
  });
});
