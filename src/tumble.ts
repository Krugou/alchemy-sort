/** Tap the version and its digits fall in a heap, then climb back up. Not always in the right order at first. */

const RATTLE = 380;
const FALL = 420;
const CLIMB = 480;
const PUZZLED = 900;
/** How often they get it wrong the first time. */
const CLUMSY = 0.5;

/** Everybody in place but for the first two different digits, which swap. Null if there are none. */
export function mixedUp(text: string): number[] | null {
  const order = [...text].map((_, i) => i);
  const digits = order.filter((i) => /\d/.test(text[i]));
  for (const a of digits) {
    const b = digits.find((i) => i > a && text[i] !== text[a]);
    if (b === undefined) continue;
    [order[a], order[b]] = [b, a];
    return order;
  }
  return null;
}

export interface Clatter { onFall: () => void; onClimb: () => void; onWrong: () => void }

/** Returns the function that sets the text; what comes after its last space can tumble. */
export function tumbler(el: HTMLElement, { onFall, onClimb, onWrong }: Clatter): (text: string) => void {
  let show = 0;
  return (text) => {
    // A new text ends whatever the old one was up to.
    const mine = ++show;
    const cut = text.lastIndexOf(' ') + 1;
    const name = text.slice(cut);
    const spoken = document.createElement('span');
    spoken.className = 'spoken';
    spoken.textContent = text;
    const seen = document.createElement('span');
    seen.setAttribute('aria-hidden', 'true');
    const letters = document.createElement('span');
    letters.className = 'letters';
    letters.append(...[...name].map((c) => {
      const s = document.createElement('span');
      s.textContent = c;
      return s;
    }));
    seen.append(text.slice(0, cut), letters);
    el.replaceChildren(spoken, seen);

    let busy = false;
    seen.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      const all = [...letters.children] as HTMLElement[];
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const boxes = all.map((s) => s.getBoundingClientRect());
      const row = letters.getBoundingClientRect();
      const middle = row.left + row.width / 2;
      const at = (dx: number, dy = 0, turn = 0): string => `translate(${dx}px, ${dy}px) rotate(${turn}deg)`;
      const heap = boxes.map((b) => at((middle - b.left - b.width / 2) * 0.55 + (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 220));
      const go = (from: string[], to: string[], time: number, easing: string, over = 0): Promise<unknown> =>
        Promise.all(all.map((s, k) => s.animate(
          [{ transform: from[k] }, ...(over ? [{ transform: `translateY(-${over}px) ${to[k]}`, offset: 0.6 }] : []), { transform: to[k] }],
          { duration: still ? 1 : time, delay: still ? 0 : k * 40, easing, fill: 'both' },
        ).finished));
      const wait = (time: number): Promise<unknown> => new Promise((r) => { setTimeout(r, time); });
      const home = all.map(() => at(0));
      const order = mixedUp(name);
      // Digits are not all equally wide; the middle of one goes to the middle of the other's place.
      const wrong = order && home.map((_, k) => {
        const to = boxes[order.indexOf(k)];
        return at(to.left + to.width / 2 - boxes[k].left - boxes[k].width / 2);
      });
      try {
        if (!still) {
          await Promise.all(all.map((s) => s.animate(
            [-2, 2, -2, 2, 0].map((d) => ({ transform: `translateX(${d}px)` })), { duration: RATTLE },
          ).finished));
          onFall();
        }
        await go(home, heap, FALL, 'ease-in');
        await wait(500);
        if (wrong && Math.random() < CLUMSY) {
          if (!still) onClimb();
          await go(heap, wrong, CLIMB, 'ease-out', 9);
          await wait(PUZZLED);
          if (!still && mine === show) onWrong();
          await go(wrong, home, CLIMB, 'ease-in-out', 11);
        } else {
          if (!still) onClimb();
          await go(heap, home, CLIMB, 'ease-out', 9);
        }
      } catch { /* The text changed, or the menu was closed. */ }
      all.forEach((s) => s.getAnimations().forEach((a) => a.cancel()));
      busy = false;
    });
  };
}
