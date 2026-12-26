/** The name of each gag and how to see it, for the tour at ?showgags=true. Loaded only then, so it is apart from i18n.ts. */
import type { Lang } from './i18n';

export const GAGS = [
  'candle', 'cover', 'mirror', 'nap', 'book', 'tail', 'story', 'chase', 'slide', 'mouse', 'worm', 'night', 'snails',
  'hiccup', 'impatient', 'sulk', 'dizzy', 'cork', 'genie', 'effect-cat', 'effect-penguin', 'effect-lamplighter', 'inspector', 'faint',
  'helper', 'still-here', 'popcorn', 'bow', 'title', 'version',
  'holiday-newyear', 'fireworks', 'holiday-epiphany', 'holiday-goodfriday', 'holiday-easter', 'holiday-eastermonday', 'holiday-vappu',
  'holiday-ascension', 'holiday-whitsun', 'holiday-midsummer', 'holiday-allsaints', 'holiday-independence', 'holiday-christmas', 'holiday-boxing',
] as const;
export type Gag = (typeof GAGS)[number];

interface Tour {
  previous: string;
  next: string;
  again: string;
  play: string;
  end: string;
  skipped: (n: number) => string;
  gags: Record<Gag, [name: string, how: string]>;
}

const en: Tour = {
  previous: 'Previous',
  next: 'Next',
  again: 'Start again',
  play: 'Play the game',
  end: 'That was all of them',
  skipped: (n) => (n ? `${n} more need a wider screen` : 'Thank you for watching'),
  gags: {
    candle: ['Draught', 'Sweep the mouse quickly past the candle'],
    cover: ['Enough is enough', 'Blow the candle out five times'],
    mirror: ['The reflection waves', 'Blow the candle out in Mirror shelf'],
    nap: ['Shelf cat', 'Leave the game alone for a minute'],
    book: ['The cat and the book', 'Sometimes the cat goes for the book first'],
    tail: ['A warm tail', 'Sometimes the cat sleeps by the candle'],
    story: ['Bedtime story', 'Let the cat sleep by the books for 20 seconds'],
    chase: ['Penguin chase', 'Let the cat sleep by the books in Frost'],
    slide: ['Slippery pipe', 'Thaw some ice in Frost'],
    mouse: ['Paid in cheese', 'Sit still, and watch the bookmark'],
    worm: ['The bookworm', 'Keep clicking the books'],
    night: ['Past bedtime', 'Play between midnight and five'],
    snails: ['Snail race', 'Think for twelve seconds'],
    hiccup: ['Hiccups', 'Tap the same bottle six times'],
    impatient: ['Impatient bottle', 'Hold a bottle without pouring'],
    sulk: ['The sulk', 'Try the same impossible pour three times'],
    dizzy: ['Dizzy bottles', 'Undo ten times in a row'],
    cork: ['Runaway cork', 'Finish bottles until a cork misses'],
    genie: ['Somebody lives here', 'Finish a bottle, and be very lucky'],
    'effect-cat': ['Side effects: the cat', 'Finish a bottle with strong fumes'],
    'effect-penguin': ['Side effects: the penguin', 'Finish a bottle with strong fumes'],
    'effect-lamplighter': ['Side effects: the moustache', 'Finish a bottle with strong fumes'],
    inspector: ['Health inspector', 'Finish a bottle on inspection day'],
    faint: ['Failed inspection', 'A bottle hiccups at the wrong moment'],
    helper: ['Friendly advice', 'Get stuck with no way to win'],
    'still-here': ['Still here?', 'Play for an hour in one day'],
    popcorn: ['A seat in the front row', 'Play for two hours in one day'],
    bow: ['Taking a bow', 'Finish every tenth level'],
    title: ['A sorted title', 'Click the name of the game in the menu'],
    version: ['Butterfingers', 'Click the version number in the menu'],
    'holiday-newyear': ["New Year", '31 December and 1 January'],
    fireworks: ['Fireworks', 'Finish a bottle at New Year'],
    'holiday-epiphany': ['Epiphany', '6 January: the tree goes out and the hat turns green'],
    'holiday-goodfriday': ['Good Friday', 'Called Long Friday in Finnish'],
    'holiday-easter': ['Easter Sunday', 'Easter witches are a Finnish tradition'],
    'holiday-eastermonday': ['Easter Monday', 'Somebody hatches'],
    'holiday-vappu': ['Vappu', '30 April and 1 May'],
    'holiday-ascension': ['Ascension Day', '39 days after Easter'],
    'holiday-whitsun': ['Whitsun', 'No sweetheart at Whitsun, none all summer, as Finns say'],
    'holiday-midsummer': ['Midsummer', 'Midsummer Eve and Midsummer Day'],
    'holiday-allsaints': ["All Saints' Day", 'A quiet candle'],
    'holiday-independence': ['Independence Day', '6 December: the reception at the palace'],
    'holiday-christmas': ['Christmas', '24 and 25 December'],
    'holiday-boxing': ['Boxing Day', '26 December: the traditional sleigh ride'],
  },
};

const fi: Tour = {
  previous: 'Edellinen',
  next: 'Seuraava',
  again: 'Alusta',
  play: 'Pelaa',
  end: 'Siinä olivat kaikki',
  skipped: (n) => (n ? `${n} muuta tarvitsee leveämmän näytön` : 'Kiitos katsomisesta'),
  gags: {
    candle: ['Veto käy', 'Pyyhkäise hiirellä nopeasti kynttilän ohi'],
    cover: ['Nyt riittää', 'Puhalla kynttilä sammuksiin viisi kertaa'],
    mirror: ['Peilikuva vilkuttaa', 'Sammuta kynttilä Peilihyllyssä'],
    nap: ['Hyllykissa', 'Jätä peli rauhaan minuutiksi'],
    book: ['Kissa ja kirja', 'Joskus kissa käy ensin kirjan kimppuun'],
    tail: ['Lämmin häntä', 'Joskus kissa nukkuu kynttilän vieressä'],
    story: ['Iltasatu', 'Anna kissan nukkua kirjojen vieressä 20 sekuntia'],
    chase: ['Pingviinijahti', 'Anna kissan nukkua kirjojen vieressä Pakkasessa'],
    slide: ['Liukas putki', 'Sulata jäätä Pakkasessa'],
    mouse: ['Maksu juustona', 'Istu hiljaa ja vahdi kirjanmerkkiä'],
    worm: ['Lukutoukka', 'Napsuttele kirjoja'],
    night: ['Nukkumaanmenoaika', 'Pelaa puolenyön ja aamuviiden välillä'],
    snails: ['Etanakisa', 'Mieti kaksitoista sekuntia'],
    hiccup: ['Hikka', 'Napauta samaa pulloa kuusi kertaa'],
    impatient: ['Kärsimätön pullo', 'Pidä pulloa kädessä kaatamatta'],
    sulk: ['Mökötys', 'Yritä samaa mahdotonta kaatoa kolmesti'],
    dizzy: ['Pyörryttää', 'Kumoa kymmenen kertaa peräkkäin'],
    cork: ['Karannut korkki', 'Täytä pulloja, kunnes korkki menee ohi'],
    genie: ['Täällä asuu joku', 'Täytä pullo, ja ole hyvin onnekas'],
    'effect-cat': ['Sivuvaikutuksia: kissa', 'Täytä pullo, josta nousee höyryjä'],
    'effect-penguin': ['Sivuvaikutuksia: pingviini', 'Täytä pullo, josta nousee höyryjä'],
    'effect-lamplighter': ['Sivuvaikutuksia: viikset', 'Täytä pullo, josta nousee höyryjä'],
    inspector: ['Terveystarkastaja', 'Täytä pullo tarkastuspäivänä'],
    faint: ['Hylätty tarkastus', 'Pullolla on hikka väärällä hetkellä'],
    helper: ['Ystävällinen neuvo', 'Jää jumiin'],
    'still-here': ['Vieläkö täällä?', 'Pelaa tunti saman päivän aikana'],
    popcorn: ['Eturivin paikka', 'Pelaa kaksi tuntia saman päivän aikana'],
    bow: ['Kumarrus', 'Läpäise joka kymmenes taso'],
    title: ['Lajiteltu otsikko', 'Napsauta pelin nimeä valikossa'],
    version: ['Tumpelot numerot', 'Napsauta versionumeroa valikossa'],
    'holiday-newyear': ['Uusivuosi', '31. joulukuuta ja 1. tammikuuta'],
    fireworks: ['Ilotulitus', 'Täytä pullo uutenavuotena'],
    'holiday-epiphany': ['Loppiainen', '6. tammikuuta kuusi lähtee ja lakki vihertyy'],
    'holiday-goodfriday': ['Pitkäperjantai', 'Kissakin on pitkä'],
    'holiday-easter': ['Pääsiäispäivä', 'Noita lentää yli'],
    'holiday-eastermonday': ['2. pääsiäispäivä', 'Joku kuoriutuu'],
    'holiday-vappu': ['Vappu', '30. huhtikuuta ja 1. toukokuuta'],
    'holiday-ascension': ['Helatorstai', '39 päivää pääsiäisestä'],
    'holiday-whitsun': ['Helluntai', 'Jos ei heilaa helluntaina, niin ei koko kesänä'],
    'holiday-midsummer': ['Juhannus', 'Juhannusaatto ja juhannuspäivä'],
    'holiday-allsaints': ['Pyhäinpäivä', 'Hiljainen kynttilä'],
    'holiday-independence': ['Itsenäisyyspäivä', '6. joulukuuta kätellään Linnassa'],
    'holiday-christmas': ['Joulu', '24. ja 25. joulukuuta'],
    'holiday-boxing': ['Tapaninpäivä', '26. joulukuuta ajellaan reellä'],
  },
};

export const TOURS: Record<Lang, Tour> = { en, fi };
