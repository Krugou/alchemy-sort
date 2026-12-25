import { describe, expect, it } from 'vitest';
import { BARS, barNotes, CHORDS, EIGHTHS } from '../src/music';

const bars = Array.from({ length: BARS }, (_, n) => barNotes(n));

describe('music', () => {
  it('uses only the white notes the sound effects use', () => {
    for (const n of bars.flat()) expect([0, 2, 4, 5, 7, 9, 11]).toContain(n.pitch % 12);
  });

  it('keeps every note inside its bar', () => {
    for (const n of bars.flat()) {
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.at + n.len).toBeLessThanOrEqual(n.voice === 'harp' ? 2 * EIGHTHS : EIGHTHS);
      expect(n.len).toBeGreaterThan(0);
    }
  });

  it('starts every bar of the tune on a note of its chord', () => {
    for (const notes of bars) {
      const bass = notes.find((n) => n.voice === 'harp')!.pitch;
      const chord = Object.values(CHORDS).find((c) => c[0] === bass)!.map((p) => p % 12);
      const first = notes.find((n) => n.at === 0 && (n.voice === 'box' || n.voice === 'flute'));
      if (first) expect(chord).toContain(first.pitch % 12);
    }
  });

  it('repeats after the last bar', () => {
    expect(barNotes(BARS)).toEqual(barNotes(0));
  });
});
