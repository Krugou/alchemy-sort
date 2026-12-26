import { expect, it, vi } from 'vitest';

it('erases everything, and nothing is written afterwards', async () => {
  const kept = new Map([['alchemy-sort:v1', '{"level":9}'], ['somebody-else', 'x']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => { kept.set(k, v); },
    removeItem: (k: string) => { kept.delete(k); },
  });
  const { countPlay, eraseAll, load, store } = await import('../src/storage');
  const { save } = load();
  expect(save.progress.classic.level).toBe(9);
  store(save);
  countPlay(60);
  expect(kept.size).toBe(4);
  eraseAll();
  // Leaving the page saves the time once more; it must not bring anything back.
  store(save);
  countPlay(60);
  expect([...kept.keys()]).toEqual(['somebody-else']);
  expect(load()).toMatchObject({ first: true, save: { progress: { classic: { level: 1, unlocked: 1 } } } });
  vi.unstubAllGlobals();
});
