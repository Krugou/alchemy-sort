/** Click the name of the game and it takes the word "Sort" personally. */
import { LIQUIDS, tint } from './palette';

const HOP = 520;
const STAGGER = 45;
const PROUD = 1500;

/** The order the letters go in, as their old positions. Spaces are left out, and an apostrophe has to go last. */
export function sortedOrder(text: string): number[] {
  const mark = (c: string): number => (/[a-z]/.test(c) ? 0 : 1);
  return [...text].map((c, i) => ({ c: c.toLowerCase(), i })).filter(({ c }) => c !== ' ')
    .sort((a, b) => mark(a.c) - mark(b.c) || (a.c < b.c ? -1 : a.c > b.c ? 1 : a.i - b.i)).map(({ i }) => i);
}

/** `onHop` is called as each letter sets off, with its place in the row from 0 to 1. */
export function playfulTitle(title: HTMLElement, onHop: (place: number, back: boolean) => void): void {
  const text = title.textContent ?? '';
  const name = document.createElement('span');
  name.className = 'spoken';
  name.textContent = text;
  const letters = document.createElement('span');
  letters.setAttribute('aria-hidden', 'true');
  letters.className = 'letters';
  letters.append(...[...text].map((c) => {
    const s = document.createElement('span');
    s.textContent = c === ' ' ? '\u00a0' : c;
    return s;
  }));
  title.replaceChildren(name, letters);

  let busy = false;
  letters.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    const all = [...letters.children] as HTMLElement[];
    const order = sortedOrder(text);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const boxes = all.map((el) => el.getBoundingClientRect());
    const row = letters.getBoundingClientRect();
    let x = row.left + (row.width - order.reduce((n, i) => n + boxes[i].width, 0)) / 2;
    const plays = order.map((i, k) => {
      const dx = x - boxes[i].left;
      x += boxes[i].width;
      const ink = tint(LIQUIDS[k % (LIQUIDS.length - 1)].hex, -0.4);
      const el = all[i];
      const there = `translate(${dx}px, 0)`;
      const between = (rise: number): string => `translate(${dx / 2}px, ${rise}px) rotate(${dx > 0 ? 25 : -25}deg)`;
      const hop = (frames: Keyframe[], delay: number, back: boolean): Promise<unknown> => {
        if (!still) setTimeout(() => onHop(k / order.length, back), delay);
        return el.animate(frames, { duration: still ? 1 : HOP, delay: still ? 0 : delay, easing: 'ease-in-out', fill: 'both' }).finished;
      };
      return { el, k, there, ink, between, hop };
    });
    try {
      await Promise.all(plays.map(({ k, there, ink, between, hop }) =>
        hop([{ transform: 'none' }, { transform: between(k % 2 ? 16 : -20), color: ink }, { transform: there, color: ink }], k * STAGGER, false)));
      // Very pleased with themselves
      if (!still) {
        await Promise.all(plays.map(({ el, k, there }) => el.animate(
          [{ transform: there }, { transform: `${there} translateY(-6px)` }, { transform: there }],
          { duration: 300, delay: 150 + k * 50, easing: 'ease-out' },
        ).finished));
      }
      await new Promise((r) => { setTimeout(r, still ? PROUD : PROUD / 2); });
      await Promise.all(plays.map(({ k, there, ink, between, hop }) =>
        hop([{ transform: there, color: ink }, { transform: between(k % 2 ? -20 : 16), color: ink }, { transform: 'none' }], (plays.length - k) * STAGGER, true)));
    } catch { /* The menu was closed halfway. */ }
    all.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    busy = false;
  });
}
