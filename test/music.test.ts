import { describe, expect, it } from 'vitest';
import { MODES } from '../src/modes';
import { barCount, barNotes, CHORDS, PIECES } from '../src/music';

describe.each(MODES)('music for %s', (mode) => {
  const bars = Array.from({ length: barCount(mode) }, (_, n) => barNotes(mode, n));

  it('uses only the white notes the sound effects use', () => {
    for (const n of bars.flatMap((b) => b.notes)) expect([0, 2, 4, 5, 7, 9, 11]).toContain(n.pitch % 12);
  });

  it('has bars of one length and keeps every note inside its bar', () => {
    for (const { notes, eighths } of bars) {
      expect(eighths).toBe(bars[0].eighths);
      for (const n of notes) {
        expect(n.len).toBeGreaterThan(0);
        expect(n.at + n.len).toBeLessThanOrEqual(eighths);
      }
    }
    for (const f of PIECES[mode].figures) expect(f).toHaveLength(bars[0].eighths);
  });

  it('starts every bar of the tune on a note of its chord', () => {
    for (const { notes } of bars) {
      const bass = notes.find((n) => n.voice === 'harp')!.pitch;
      const chord = Object.values(CHORDS).find((c) => c[0] === bass)!.map((p) => p % 12);
      for (const n of notes.filter((x) => x.at === 0 && (x.voice === 'box' || x.voice === 'flute'))) {
        expect(chord).toContain(n.pitch % 12);
      }
    }
  });

  it('repeats after the last bar', () => {
    expect(barNotes(mode, bars.length)).toEqual(barNotes(mode, 0));
  });
});

it('answers each Mirror shelf phrase with the same notes backwards', () => {
  const tune = (from: number) => [0, 1, 2, 3].flatMap((k) =>
    barNotes('mirror', from + k).notes.filter((n) => n.voice === 'box' || n.voice === 'flute').map((n) => [n.pitch, n.len]));
  expect(tune(8)).toEqual(tune(4).reverse());
  expect(tune(16)).toEqual(tune(12).reverse());
});
