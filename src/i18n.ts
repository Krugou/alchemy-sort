/** Every word the player can see or hear read out, in each language. */
import { hoursAndMinutes } from './playtime';

/** Such as "3 h 5 min", with spaces that do not break. */
const timeIn = (hour: string) => (s: number): string => {
  const [h, m] = hoursAndMinutes(s);
  return [h ? `${h}\u00a0${hour}` : '', m || !h ? `${m}\u00a0min` : ''].filter(Boolean).join('\u00a0');
};
import type { Holiday } from './calendar';
import type { Mode } from './modes';

const en = {
  /** In the order of LIQUIDS in palette.ts. */
  colors: ['ruby', 'sky', 'gold', 'emerald', 'violet', 'orange', 'pink', 'aqua', 'pearl', 'lime', 'indigo', 'umber', 'unknown'],
  modes: {
    classic: {
      name: 'Classic',
      about: 'One colour in every bottle.',
      firstTip: 'Tap a bottle to pick it up',
      tip: 'Fill each bottle with one colour',
    },
    transmute: {
      name: 'Transmutation',
      about: 'Mix colours to fill the recipe.',
      firstTip: 'Pour ruby onto sky, or sky onto ruby, to make violet',
      tip: 'Fill every bottle on the recipe',
    },
    mirror: {
      name: 'Mirror shelf',
      about: 'Every pour also happens in the reflection.',
      firstTip: 'Each pour happens on both sides, wherever it can',
      tip: 'Each pour happens on both sides, wherever it can',
    },
    candle: {
      name: 'Candlelight',
      about: 'Lower layers stay dark until uncovered.',
      firstTip: 'Uncover the dark layers, or light up a bottle to see inside',
      tip: 'Uncover the dark layers, or light up a bottle to see inside',
    },
    volatile: {
      name: 'Volatile',
      about: 'Numbered layers change colour as you pour.',
      firstTip: 'A numbered layer takes the colour of its seal after that many pours',
      tip: 'A numbered layer takes the colour of its seal after that many pours',
    },
    siphon: {
      name: 'Siphon',
      about: 'Bottles with a tube pour from the bottom.',
      firstTip: 'A bottle with a tube pours its bottom layer first',
      tip: 'A bottle with a tube pours its bottom layer first',
    },
    layered: {
      name: 'Layered elixirs',
      about: 'Build the layers shown on the cards.',
      firstTip: 'Fill one bottle for each card, from the bottom up',
      tip: 'A new colour goes on top only where a card asks for it',
    },
    frost: {
      name: 'Frost',
      about: 'Finished bottles thaw the ice beside them.',
      firstTip: 'Ice will not pour. Finish a bottle to thaw the ones next to it',
      tip: 'A finished bottle thaws its neighbours along the copper pipe',
    },
  } as Record<Mode, { name: string; about: string; firstTip: string; tip: string }>,
  /** Fixed text, placed by data-text, data-label and data-title attributes in index.html. */
  page: {
    level: 'Level',
    prevLevel: 'Previous level',
    nextLevel: 'Next unlocked level',
    changeMode: 'Change mode',
    symbols: 'Show symbols on liquids',
    hideDone: 'Hide finished bottles',
    autoFinish: 'Finish easy endings for me',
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
    statsAsk: 'May the game collect play statistics? It uses Google Analytics and its cookies.',
    statsYes: 'Allow',
    statsNo: 'No thanks',
    statsOn: 'Statistics: on',
    statsOff: 'Statistics: off',
    reset: 'Reset all data',
    resetTitle: 'Erase everything?',
    resetText: 'Your levels in every mode, the time played and your settings will be erased. This cannot be undone.',
    keep: 'Cancel',
    erase: 'Erase everything',
  },
  secondTip: 'Now tap an empty bottle, or one with the same colour on top',
  lightTip: 'Tap a bottle to see inside',
  pours: (n: number) => `${n} ${n === 1 ? 'pour' : 'pours'}`,
  won: (n: number) => `Sorted in ${n} ${n === 1 ? 'pour' : 'pours'}`,
  finishing: 'The rest pours itself',
  noPours: 'No pours left.',
  lost: 'This can no longer be finished.',
  undoSome: 'Undo a few, or restart.',
  undoOrAdd: 'Undo, or add a bottle.',
  /** On the bookworm's sign, so it has to be short. */
  shh: 'Shh!',
  bed: 'Go to bed!',
  /** On the lamplighter's sign after an hour, and on the inspector's label. */
  still: 'Still here?',
  approved: 'Approved',
  /** On the sign over what happens on each public holiday. */
  festival: {
    newyear: 'Happy New Year!',
    epiphany: 'Christmas is over!',
    goodfriday: 'A very long Friday',
    easter: 'Happy Easter!',
    eastermonday: 'Happy Easter Monday!',
    vappu: 'Happy Vappu!',
    ascension: 'Ascension Day',
    whitsun: 'No sweetheart this Whitsun',
    midsummer: 'Happy Midsummer!',
    allsaints: "All Saints' Day",
    independence: 'Independence Day reception',
    christmas: 'Wool socks. Again.',
    boxing: 'Boxing Day sleigh ride',
  } as Record<Holiday, string>,
  version: (v: string) => `Version ${v}`,
  time: timeIn('h'),
  playedToday: 'Played today',
  playedTotal: 'In total',
  empty: 'empty',
  finished: 'finished',
  canPour: 'you can pour here',
  fromTop: (layers: string) => `${layers}, from the top`,
  turning: (from: string, to: string, n: number) => `${from} turning ${to} in ${n} ${n === 1 ? 'pour' : 'pours'}`,
  bottle: (n: number, content: string) => `Bottle ${n}: ${content}`,
  reflection: (content: string) => `Reflection: ${content}`,
  frozen: (color: string) => `frozen ${color}`,
  tube: 'pours from the bottom',
  card: (layers: string, done: boolean) => `${layers}, from the bottom${done ? ', finished' : ''}`,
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
      about: 'Joka pulloon vain yhtä väriä.',
      firstTip: 'Nosta pullo napauttamalla sitä',
      tip: 'Täytä jokainen pullo yhdellä värillä',
    },
    transmute: {
      name: 'Transmutaatio',
      about: 'Sekoita värejä ja täytä resepti.',
      firstTip: 'Kaada rubiinia safiirin päälle tai päinvastoin, niin saat violettia',
      tip: 'Täytä kaikki reseptin pullot',
    },
    mirror: {
      name: 'Peilihylly',
      about: 'Jokainen kaato tapahtuu myös heijastuksessa.',
      firstTip: 'Kaato tapahtuu molemmilla puolilla aina, kun se on mahdollista',
      tip: 'Kaato tapahtuu molemmilla puolilla aina, kun se on mahdollista',
    },
    candle: {
      name: 'Kynttilänvalo',
      about: 'Alemmat kerrokset ovat pimeässä.',
      firstTip: 'Paljasta pimeät kerrokset tai katso pulloon valon avulla',
      tip: 'Paljasta pimeät kerrokset tai katso pulloon valon avulla',
    },
    volatile: {
      name: 'Epävakaa',
      about: 'Numeroidut kerrokset vaihtavat väriä.',
      firstTip: 'Numero kertoo, monenko kaadon päästä kerros muuttuu sinettinsä väriseksi',
      tip: 'Numero kertoo, monenko kaadon päästä kerros muuttuu sinettinsä väriseksi',
    },
    siphon: {
      name: 'Lappo',
      about: 'Putkellinen pullo tyhjenee pohjasta.',
      firstTip: 'Putkellisesta pullosta kaatuu ensin alin kerros',
      tip: 'Putkellisesta pullosta kaatuu ensin alin kerros',
    },
    layered: {
      name: 'Kerroseliksiirit',
      about: 'Rakenna korttien näyttämät kerrokset.',
      firstTip: 'Täytä yksi pullo jokaista korttia kohti, pohjalta alkaen',
      tip: 'Uuden värin voi kaataa päälle vain, jos jokin kortti pyytää sitä',
    },
    frost: {
      name: 'Pakkanen',
      about: 'Valmis pullo sulattaa jään viereltään.',
      firstTip: 'Jää ei kaadu. Valmis pullo sulattaa vieressään olevat',
      tip: 'Valmis pullo sulattaa naapurinsa kupariputken varrella',
    },
  },
  page: {
    level: 'Taso',
    prevLevel: 'Edellinen taso',
    nextLevel: 'Seuraava avattu taso',
    changeMode: 'Vaihda pelimuotoa',
    symbols: 'Näytä symbolit nesteissä',
    hideDone: 'Piilota valmiit pullot',
    autoFinish: 'Kaada helpot loput puolestani',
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
    statsAsk: 'Saako peli kerätä tilastoja pelaamisesta? Se käyttää Google Analyticsia ja sen evästeitä.',
    statsYes: 'Salli',
    statsNo: 'Ei kiitos',
    statsOn: 'Tilastot: päällä',
    statsOff: 'Tilastot: pois',
    reset: 'Nollaa kaikki tiedot',
    resetTitle: 'Poistetaanko kaikki?',
    resetText: 'Kaikkien pelimuotojen tasot, peliaika ja asetukset poistetaan. Tätä ei voi perua.',
    keep: 'Peruuta',
    erase: 'Poista kaikki',
  },
  secondTip: 'Napauta sitten tyhjää pulloa tai pulloa, jossa on sama väri päällimmäisenä',
  lightTip: 'Napauta pulloa, jonka sisään haluat nähdä',
  pours: (n) => `${n} ${n === 1 ? 'kaato' : 'kaatoa'}`,
  won: (n) => `Valmis ${n} kaadolla`,
  finishing: 'Loput kaatuvat itsestään',
  noPours: 'Kaatoja ei ole jäljellä.',
  lost: 'Tasoa ei voi enää ratkaista tästä.',
  undoSome: 'Kumoa muutama kaato tai aloita alusta.',
  undoOrAdd: 'Kumoa tai lisää pullo.',
  shh: 'Hys!',
  bed: 'Nukkumaan!',
  still: 'Vieläkö täällä?',
  approved: 'Hyväksytty',
  festival: {
    newyear: 'Hyvää uutta vuotta!',
    epiphany: 'Loppiainen: joulu loppui!',
    goodfriday: 'Pitkäperjantai',
    easter: 'Virpoi, varpoi!',
    eastermonday: 'Hyvää pääsiäistä!',
    vappu: 'Hauskaa vappua!',
    ascension: 'Helatorstai',
    whitsun: 'Ei heilaa helluntaina',
    midsummer: 'Hyvää juhannusta!',
    allsaints: 'Pyhäinpäivä',
    independence: 'Linnan juhlat',
    christmas: 'Villasukat. Taas.',
    boxing: 'Tapaninajelu',
  },
  version: (v: string) => `Versio ${v}`,
  time: timeIn('t'),
  playedToday: 'Pelattu tänään',
  playedTotal: 'Yhteensä',
  empty: 'tyhjä',
  finished: 'valmis',
  canPour: 'tähän voi kaataa',
  fromTop: (layers) => `ylhäältä alas ${layers}`,
  turning: (from, to, n) => `${from} (${n} kaadon päästä ${to})`,
  bottle: (n, content) => `Pullo ${n}: ${content}`,
  reflection: (content) => `Heijastus: ${content}`,
  frozen: (color) => `${color} (jäässä)`,
  tube: 'kaatuu pohjalta',
  card: (layers, done) => `alhaalta ylös ${layers}${done ? ', valmis' : ''}`,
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
