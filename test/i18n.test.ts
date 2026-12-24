import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pickLang, TEXTS } from '../src/i18n';

it('picks the first supported browser language', () => {
  expect(pickLang(['fi-FI', 'en'])).toBe('fi');
  expect(pickLang(['sv-FI', 'fi', 'en'])).toBe('fi');
  expect(pickLang(['en-GB', 'fi'])).toBe('en');
  expect(pickLang(['de'])).toBe('en');
});

it('has every text the page asks for, in every language', () => {
  const html = readFileSync('index.html', 'utf8');
  const keys = [...html.matchAll(/data-(?:text|label|title)="(\w+)"/g)].map((m) => m[1]);
  expect(keys.length).toBeGreaterThan(10);
  for (const t of Object.values(TEXTS)) {
    for (const k of keys) expect(t.page[k as keyof typeof t.page], k).toBeTruthy();
    expect(t.colors.length).toBe(TEXTS.en.colors.length);
  }
});

it('inflects Finnish pours', () => {
  expect([1, 2].map(TEXTS.fi.pours)).toEqual(['1 kaato', '2 kaatoa']);
});
