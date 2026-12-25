/** Every word the player can see or hear read out, in each language. */
import type { Mode } from './modes';

const en = {
  /** In the order of LIQUIDS in palette.ts. */
  colors: ['ruby', 'sky', 'gold', 'emerald', 'violet', 'orange', 'pink', 'aqua', 'pearl', 'lime', 'indigo', 'umber', 'unknown'],
  modes: {
    classic: {
      name: 'Classic',
      about: 'Sort the liquids until every bottle holds one colour.',
      firstTip: 'Tap a bottle to pick it up',
      tip: 'Fill each bottle with one colour',
    },
    transmute: {
      name: 'Transmutation',
      about: 'Pour ruby, gold and sky onto each other to make new colours, and fill the recipe.',
      firstTip: 'Pour ruby onto sky, or sky onto ruby, to make violet',
      tip: 'Fill every bottle on the recipe',
    },
    mirror: {
      name: 'Mirror shelf',
      about: 'Every pour also happens in the reflection. Sort both sides.',
      firstTip: 'Each pour happens on both sides, wherever it can',
      tip: 'Each pour happens on both sides, wherever it can',
    },
    candle: {
      name: 'Candlelight',
      about: 'Lower layers stay dark until you uncover them or hold up a light.',
      firstTip: 'Uncover the dark layers, or light up a bottle to see inside',
      tip: 'Uncover the dark layers, or light up a bottle to see inside',
    },
    volatile: {
      name: 'Volatile',
      about: 'Numbered layers change colour after that many pours.',
      firstTip: 'A numbered layer takes the colour of its seal after that many pours',
      tip: 'A numbered layer takes the colour of its seal after that many pours',
    },
  } as Record<Mode, { name: string; about: string; firstTip: string; tip: string }>,
  /** Fixed text, placed by data-text, data-label and data-title attributes in index.html. */
  page: {
    level: 'Level',
    prevLevel: 'Previous level',
    nextLevel: 'Next unlocked level',
    changeMode: 'Change mode',
    symbols: 'Show symbols on liquids',
    mute: 'Mute all sound',
    music: 'Music',
    shelves: 'Potion shelves',
    undo: 'Undo',
    restart: 'Restart',
    addBottle: 'Add bottle',
    oncePerLevel: 'Once per level',
    light: 'Light',
    seeInside: 'See inside a bottle',
    next: 'Next level',
    language: 'Language',
  },
  secondTip: 'Now tap an empty bottle, or one with the same colour on top',
  lightTip: 'Tap a bottle to see inside',
  pours: (n: number) => `${n} ${n === 1 ? 'pour' : 'pours'}`,
  won: (n: number) => `Sorted in ${n} ${n === 1 ? 'pour' : 'pours'}`,
  noPours: 'No pours left.',
  lost: 'This can no longer be finished.',
  undoSome: 'Undo a few, or restart.',
  undoOrAdd: 'Undo, or add a bottle.',
  empty: 'empty',
  finished: 'finished',
  fromTop: (layers: string) => `${layers}, from the top`,
  turning: (from: string, to: string, n: number) => `${from} turning ${to} in ${n} ${n === 1 ? 'pour' : 'pours'}`,
  bottle: (n: number, content: string) => `Bottle ${n}: ${content}`,
  reflection: (content: string) => `Reflection: ${content}`,
  goals: 'Bottles to make',
  mixes: 'What makes what',
  mix: (a: string, b: string, result: string) => `${a} and ${b} make ${result}`,
};

export type Text = typeof en;

const fi: Text = {
  colors: ['rubiini', 'safiiri', 'kulta', 'smaragdi', 'violetti', 'oranssi', 'pinkki', 'turkoosi', 'helmi', 'limetti', 'indigo', 'umbra', 'tuntematon'],
  modes: {
    classic: {
      name: 'Klassinen',
      about: 'Lajittele nesteet niin, että jokaisessa pullossa on vain yhtä väriä.',
      firstTip: 'Nosta pullo napauttamalla sitä',
      tip: 'Täytä jokainen pullo yhdellä värillä',
    },
    transmute: {
      name: 'Transmutaatio',
      about: 'Yhdistä rubiinia, kultaa ja safiiria uusiksi väreiksi ja täytä resepti.',
      firstTip: 'Kaada rubiinia safiirin päälle tai päinvastoin, niin saat violettia',
      tip: 'Täytä kaikki reseptin pullot',
    },
    mirror: {
      name: 'Peilihylly',
      about: 'Jokainen kaato tapahtuu myös heijastuksessa. Lajittele molemmat puolet.',
      firstTip: 'Kaato tapahtuu molemmilla puolilla aina, kun se on mahdollista',
      tip: 'Kaato tapahtuu molemmilla puolilla aina, kun se on mahdollista',
    },
    candle: {
      name: 'Kynttilänvalo',
      about: 'Alemmat kerrokset ovat pimeässä, kunnes paljastat ne tai näytät valoa.',
      firstTip: 'Paljasta pimeät kerrokset tai katso pulloon valon avulla',
      tip: 'Paljasta pimeät kerrokset tai katso pulloon valon avulla',
    },
    volatile: {
      name: 'Epävakaa',
      about: 'Numeroidut kerrokset vaihtavat väriä, kun numeron verran kaatoja on tehty.',
      firstTip: 'Numero kertoo, monenko kaadon päästä kerros muuttuu sinettinsä väriseksi',
      tip: 'Numero kertoo, monenko kaadon päästä kerros muuttuu sinettinsä väriseksi',
    },
  },
  page: {
    level: 'Taso',
    prevLevel: 'Edellinen taso',
    nextLevel: 'Seuraava avattu taso',
    changeMode: 'Vaihda pelimuotoa',
    symbols: 'Näytä symbolit nesteissä',
    mute: 'Mykistä kaikki äänet',
    music: 'Musiikki',
    shelves: 'Pullohyllyt',
    undo: 'Kumoa',
    restart: 'Aloita alusta',
    addBottle: 'Lisää pullo',
    oncePerLevel: 'Kerran tasossa',
    light: 'Valo',
    seeInside: 'Katso pullon sisään',
    next: 'Seuraava taso',
    language: 'Kieli',
  },
  secondTip: 'Napauta sitten tyhjää pulloa tai pulloa, jossa on sama väri päällimmäisenä',
  lightTip: 'Napauta pulloa, jonka sisään haluat nähdä',
  pours: (n) => `${n} ${n === 1 ? 'kaato' : 'kaatoa'}`,
  won: (n) => `Valmis ${n} kaadolla`,
  noPours: 'Kaatoja ei ole jäljellä.',
  lost: 'Tasoa ei voi enää ratkaista tästä.',
  undoSome: 'Kumoa muutama kaato tai aloita alusta.',
  undoOrAdd: 'Kumoa tai lisää pullo.',
  empty: 'tyhjä',
  finished: 'valmis',
  fromTop: (layers) => `ylhäältä alas ${layers}`,
  turning: (from, to, n) => `${from} (${n} kaadon päästä ${to})`,
  bottle: (n, content) => `Pullo ${n}: ${content}`,
  reflection: (content) => `Heijastus: ${content}`,
  goals: 'Valmistettavat pullot',
  mixes: 'Mistä mikäkin syntyy',
  mix: (a, b, result) => `${a} ja ${b}: ${result}`,
};

export const TEXTS = { en, fi };
export type Lang = keyof typeof TEXTS;
/** Each language is listed under its own name. */
export const LANGUAGES: Record<Lang, string> = { en: 'English', fi: 'Suomi' };

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && Object.hasOwn(TEXTS, v);

/** The first of the browser's preferred languages that the game has. */
export function pickLang(preferred: readonly string[]): Lang {
  return preferred.map((l) => l.toLowerCase().split('-')[0]).find(isLang) ?? 'en';
}

export function translatePage(lang: Lang): void {
  const { page } = TEXTS[lang];
  const each = (attr: string, apply: (el: HTMLElement, text: string) => void): void => {
    document.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((el) => {
      apply(el, page[el.dataset[attr] as keyof typeof page]);
    });
  };
  document.documentElement.lang = lang;
  each('text', (el, t) => { el.textContent = t; });
  each('label', (el, t) => { el.setAttribute('aria-label', t); });
  each('title', (el, t) => { el.title = t; });
}
