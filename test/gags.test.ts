import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GAGS, TOURS } from '../src/gag-texts';

it('describes every gag in every language', () => {
  for (const { gags } of Object.values(TOURS)) {
    expect(Object.keys(gags).sort()).toEqual([...GAGS].sort());
    for (const words of Object.values(gags)) expect(words.every((w) => w.length > 3)).toBe(true);
  }
});

it('shows every gag in the guide', () => {
  const guide = readFileSync('docs/gags.md', 'utf8');
  const pictures = [...guide.matchAll(/\(gags\/([\w-]+)\.webp\)/g)].map((m) => m[1]);
  expect(pictures).toEqual(expect.arrayContaining([...GAGS]));
  for (const name of pictures) expect(existsSync(`docs/gags/${name}.webp`), name).toBe(true);
});
