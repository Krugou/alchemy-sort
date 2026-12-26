/**
 * Every gag in a row, at ?showgags=true. It borrows the scene and sets each one up by hand, which is why it
 * reaches for private fields with ['name']. Nothing here is loaded in the ordinary game, and nothing is saved.
 */
import type { Sound } from './audio';
import { Bedtime } from './bedtime';
import { type Holiday, showDay } from './calendar';
import type { Bottle } from './engine';
import { Festival } from './festival';
import { type Gag, GAGS, TOURS } from './gag-texts';
import type { Lang } from './i18n';
import { HOLE } from './mouse';
import type { Scene } from './scene';

interface Stage {
  scene: Scene;
  sound: Sound;
  lang: Lang;
  openMenu: () => void;
  closeMenu: () => void;
  /** Where the bottles go. */
  layout: () => void;
}

const FEW: Bottle[] = [[0, 0, 0, 0], [1, 2, 1, 2], [2, 1, 2], [3, 3, 3, 3]];
const FROST: Bottle[] = [[0, 0, 0, 0], [1, 2, 1, 2], [2, 1, 2], [3, 3, 3, 3], [4, 5, 4], [5, 5, 4], []];
const DAYS: Record<Holiday, string> = {
  newyear: '2027-01-01', epiphany: '2027-01-06', goodfriday: '2027-03-26', easter: '2027-03-28', eastermonday: '2027-03-29',
  vappu: '2027-05-01', ascension: '2027-05-06', whitsun: '2027-05-16', midsummer: '2027-06-26', allsaints: '2027-11-06',
  independence: '2027-12-06', christmas: '2027-12-25', boxing: '2027-12-26',
};
const NOON = 'T12:00:00';
/** Seconds each one gets. A holiday ends when everybody has left. */
const SECONDS: Record<Exclude<Gag, `holiday-${string}`>, number> = {
  candle: 8.5, cover: 9.5, mirror: 11, nap: 9, book: 8.5, tail: 9, story: 7, chase: 7, slide: 5.5, mouse: 8.5, worm: 4, night: 8.5, snails: 8,
  hiccup: 3, impatient: 8.5, sulk: 5.2, dizzy: 3.8, cork: 9.5, genie: 5.6, 'effect-cat': 8, 'effect-penguin': 8, 'effect-lamplighter': 8,
  inspector: 8, faint: 8, helper: 7, 'still-here': 6, popcorn: 10, bow: 12.2, title: 6, version: 5.5, fireworks: 3,
};
const LONGEST = 30;

/** Put private state in place. */
const set = (target: object, state: Record<string, unknown>): void => { Object.assign(target, state); };

/** While `f` runs, every throw of the dice comes out as `luck`. */
function withLuck<T>(luck: number, f: () => T): T {
  const { random } = Math;
  Math.random = () => luck;
  try {
    return f();
  } finally {
    Math.random = random;
  }
}

export function showGags({ scene, sound, lang, openMenu, closeMenu, layout }: Stage): void {
  const text = TOURS[lang];
  // Whoever opens this address has asked to see things move.
  scene.reduced = { matches: false } as MediaQueryList;
  scene.isCorked = (w, i) => {
    const b = scene['worlds'][w].bottles[i];
    return b.length === 4 && b.every((u) => u === b[0]);
  };
  scene.onFitted = () => {};

  /** An empty stage, with everybody at home. */
  function clear(id: Gag): void {
    closeMenu();
    showDay(id.startsWith('holiday-') ? DAYS[id.slice(8) as Holiday] + NOON
      : id === 'fireworks' ? DAYS.newyear + NOON : id === 'night' ? '2027-02-10T01:30:00' : null);
    const bottles = (['chase', 'slide'].includes(id) ? FROST : id === 'tail' ? FEW.slice(0, 3) : FEW).map((b) => [...b]);
    scene.piped = id === 'chase' || id === 'slide';
    scene.away = [];
    scene.taps = [];
    scene.hidden = [];
    scene.targets = [];
    scene.selected = -1;
    scene.needsHelp = false;
    set(scene, {
      errand: null, genie: null, troupe: null, partyDue: false, inspector: null, stamp: null, notice: null, noticeDue: null, effect: null,
      festival: null, showIn: Infinity, quiet: 1, squeezed: { quiet: true, nap: true }, bubbles: [], held: 0, passed: true,
    });
    scene['helper'].leave();
    scene['penguin'].ride = -1;
    set(scene.flame, { lit: 1, out: false, person: null, covered: false, count: 0, dark: 0, hush: false, smoke: [] });
    set(scene['mirror'], { look: null, waving: -1, hurry: false, past: [] });
    scene.cat.vanish();
    set(scene.cat, { rest: 0, peek: false, sigh: false, push: 0, spot: 'books' });
    set(scene.books, { fall: null, gone: false, back: -1, clicks: 0, stay: 0, up: 0, open: 0, mark: 'ribbon', push: 0, shake: 0 });
    scene.mouse.phase = 'away';
    set(scene.snails, { racing: false, rest: Infinity });
    scene.setBottles(id === 'mirror' ? [bottles, bottles.map((b) => [...b])] : [bottles], true);
    layout();
    scene['worlds'].forEach(({ views }, w) => views.forEach((v, i) => {
      set(v, { cork: scene.isCorked(w, i) ? 1 : 0, sulk: 0, dizzy: 0, hic: 0, shown: 1, slosh: 0 });
    }));
    set(scene, { age: 5 });
  }

  /** The dull part, in no time and without a sound. */
  function skip(until: () => boolean): boolean {
    const { muted } = sound;
    sound.muted = true;
    for (let k = 0; k < 60 * 60 && !until(); k++) scene['step'](1 / 60);
    sound.muted = muted;
    return until();
  }

  const asleep = (spot: 'books' | 'candle', t: number): boolean => {
    const candle = scene['candle'];
    const rug = scene['rug'];
    if (!rug || (spot === 'candle' && (!candle || (scene['w'] - candle.x) / candle.s <= 4.6))) return false;
    set(scene, { quiet: 61 });
    set(scene.cat, { phase: 'sleep', spot, x: 0, t, swished: false });
    return true;
  };
  const stepsIn = (naughty: boolean): boolean => {
    if (!scene['rug'] || (naughty && !scene['pile'])) return false;
    set(scene, { quiet: 61 });
    return withLuck(0.99, () => skip(() => scene.cat.phase === 'in' && scene.cat.x > (naughty ? -0.1 : -4)))
      && (!naughty || withLuck(0.1, () => skip(() => scene.cat.phase === 'nudge')));
  };
  const effect = (luck: number): boolean => {
    withLuck(luck, () => scene['release'](3));
    if (!scene['effect']) return false;
    scene['effect'].x = Math.min(4, scene['effect'].x);
    return true;
  };
  const inspection = (luck: number): boolean => {
    withLuck(luck, () => scene['inspect']());
    if (!scene['inspector']) return false;
    scene['inspector'].x = Math.min(3.5, scene['inspector'].x);
    return true;
  };
  const visit = (what: 'ask' | 'sit'): boolean => {
    if (!scene['spare'] || !scene['roomy']) return false;
    set(scene, { notice: new Bedtime(what, 3.5, false) });
    return true;
  };
  const blowOut = (): boolean => {
    if (!scene['candle']) return false;
    scene.flame.blowOut();
    return true;
  };
  const inMenu = (letters: string): boolean => {
    openMenu();
    const el = document.querySelector<HTMLElement>(letters);
    setTimeout(() => el?.isConnected && el.click(), 900);
    return true;
  };

  /** Each returns whether there is room for it on this screen. */
  const start: Record<keyof typeof SECONDS, () => boolean> = {
    candle: blowOut,
    mirror: blowOut,
    cover: () => {
      const candle = scene['candle'];
      if (!candle) return false;
      set(scene.flame, { count: 5, person: { x: 6, phase: 'bring', glass: true, t: 0 } });
      return true;
    },
    nap: () => stepsIn(false),
    book: () => stepsIn(true),
    tail: () => asleep('candle', 5),
    story: () => !!scene['pile'] && asleep('books', 19.5),
    chase: () => !!scene['pile'] && scene['canSlide'] && asleep('books', 36) && scene['penguin'].start(),
    slide: () => {
      const there = scene['canSlide'] && scene['penguin'].start();
      if (there) scene.onSlide();
      return there;
    },
    mouse: () => {
      const pile = scene['pile'];
      if (!pile || pile.x / pile.s < HOLE) return false;
      scene.mouse.start(3);
      return true;
    },
    worm: () => {
      if (!scene['pile']) return false;
      for (let k = 0; k < 4; k++) scene.books.poke();
      sound.shush();
      return true;
    },
    night: () => {
      scene.books.poke();
      return blowOut();
    },
    snails: () => {
      set(scene.snails, { racing: !scene['small'], at: [0.79, 0.8], winner: -1, out: 1, t: 0, calm: 10, luck: [1, 2] });
      return !scene['small'];
    },
    hiccup: () => {
      const hic = (): void => {
        scene.hiccup(1);
        sound.hiccup();
      };
      hic();
      later(1.3, hic);
      return true;
    },
    impatient: () => {
      scene.selected = 1;
      set(scene, { holding: 1, held: 8 });
      return true;
    },
    sulk: () => {
      scene.sulk(2);
      sound.hmph();
      return true;
    },
    dizzy: () => {
      scene.dizzy();
      sound.dizzy();
      return true;
    },
    cork: () => {
      scene['worlds'][0].views[3].cork = 0.001;
      return withLuck(0.05, () => scene['slips'](0, 3));
    },
    genie: () => {
      // It needs headroom, so a bottle on the top shelf
      scene['worlds'][0].views[0].cork = 0.001;
      return withLuck(0.01, () => scene['slips'](0, 0));
    },
    'effect-cat': () => effect(0.1),
    'effect-penguin': () => effect(0.4),
    'effect-lamplighter': () => effect(0.9),
    inspector: () => inspection(0.9),
    faint: () => inspection(0.1),
    helper: () => {
      if (!scene['spare']) return false;
      scene.needsHelp = true;
      set(scene['helper'], { phase: 'come', x: 3, t: 0 });
      return true;
    },
    'still-here': () => visit('ask'),
    popcorn: () => visit('sit'),
    bow: () => {
      scene.party();
      return scene['partyDue'];
    },
    title: () => inMenu('#modes-title .letters'),
    version: () => inMenu('#version .letters'),
    fireworks: () => {
      [0, 3].forEach((i, k) => later(k, () => {
        withLuck(0.99, () => scene['corked'](i));
        sound.cork();
      }));
      return true;
    },
  };

  function holiday(day: Holiday): boolean {
    if (!scene['spare'] || !scene['roomy']) return false;
    const f = new Festival(day);
    const hall = scene['hall'];
    // Straight to the entrance
    while (f['t'] < 0.6 || f['t'] < f['arrived'] - 1.2) f.step(1 / 60, hall);
    f.onCue = () => scene.onFestival(day);
    set(scene, { festival: f });
    return true;
  }

  // ---- The programme ---------------------------------------------------------

  let at = -1;
  let clock = 0;
  let skipped = new Set<Gag>();
  let cues: { at: number; run: () => void }[] = [];
  /** Something that happens a few seconds into the act. */
  const later = (seconds: number, run: () => void): void => { cues.push({ at: seconds, run }); };

  const bar = document.createElement('div');
  bar.id = 'tour';
  const title = document.createElement('p');
  const how = document.createElement('p');
  title.className = 'name';
  const words = document.createElement('div');
  words.setAttribute('role', 'status');
  words.append(title, how);
  const buttons = document.createElement('div');
  buttons.className = 'controls';
  const button = (label: string, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', run);
    buttons.append(b);
    return b;
  };
  button(text.previous, () => go(-1));
  const next = button(text.next, () => go(1));
  button(text.play, () => {
    const url = new URL(location.href);
    url.searchParams.delete('showgags');
    location.href = url.href;
  });
  bar.append(words, buttons);
  document.querySelector('footer')!.append(bar);

  /** On to the next one that fits, in either direction. */
  function go(way: 1 | -1): void {
    if (at >= GAGS.length && way === 1) {
      at = -1;
      skipped = new Set();
    }
    for (;;) {
      at = Math.max(-1, at + way);
      clock = 0;
      cues = [];
      if (at < 0) way = 1;
      else if (at >= GAGS.length) {
        clear('nap');
        title.textContent = text.end;
        how.textContent = text.skipped(skipped.size);
        next.textContent = text.again;
        return;
      } else {
        const id = GAGS[at];
        clear(id);
        if (id.startsWith('holiday-') ? holiday(id.slice(8) as Holiday) : start[id as keyof typeof start]()) {
          const [name, hint] = text.gags[id];
          title.textContent = `${at + 1}/${GAGS.length} ${name}`;
          how.textContent = hint;
          next.textContent = text.next;
          bar.dataset.gag = id;
          return;
        }
        skipped.add(id);
      }
    }
  }

  const TICK = 0.1;
  setInterval(() => {
    if (document.hidden || at >= GAGS.length) return;
    clock += TICK;
    cues.filter((c) => c.at < clock).forEach((c) => c.run());
    cues = cues.filter((c) => c.at >= clock);
    const id = GAGS[at];
    const over = id.startsWith('holiday-') ? clock > 1 && (!scene['festival'] || clock > LONGEST) : clock > SECONDS[id as keyof typeof SECONDS];
    if (over) go(1);
  }, TICK * 1000);
  go(1);
}
