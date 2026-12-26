/** The Finnish public holidays, and the eves that are celebrated just as much. */
export type Holiday = 'newyear' | 'epiphany' | 'goodfriday' | 'easter' | 'eastermonday' | 'vappu' | 'ascension' | 'whitsun'
  | 'midsummer' | 'allsaints' | 'independence' | 'christmas' | 'boxing';

/** Easter Sunday, by the Gregorian calendar (Meeus, Jones and Butcher). */
export function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

const FIXED: Record<string, Holiday> = {
  '1-1': 'newyear', '1-6': 'epiphany', '4-30': 'vappu', '5-1': 'vappu', '12-6': 'independence',
  '12-24': 'christmas', '12-25': 'christmas', '12-26': 'boxing', '12-31': 'newyear',
};
/** Days from Easter Sunday. */
const MOVING: Record<number, Holiday> = { [-2]: 'goodfriday', 0: 'easter', 1: 'eastermonday', 39: 'ascension', 49: 'whitsun' };

export function holidayOn(date: Date): Holiday | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const fixed = FIXED[`${month}-${day}`];
  if (fixed) return fixed;
  // Rounded, because summer time makes one of the days shorter.
  const since = Math.round((new Date(date.getFullYear(), month - 1, day).getTime() - easter(date.getFullYear()).getTime()) / 864e5);
  if (MOVING[since]) return MOVING[since];
  // Midsummer Day is the Saturday from the 20th to the 26th of June, and its eve matters even more.
  if (month === 6 && ((date.getDay() === 6 && day >= 20 && day <= 26) || (date.getDay() === 5 && day >= 19 && day <= 25))) return 'midsummer';
  // The Saturday from 31 October to 6 November
  if (date.getDay() === 6 && ((month === 10 && day === 31) || (month === 11 && day <= 6))) return 'allsaints';
  return null;
}

/** Add ?date=2027-05-01 to the address to see how the shelf looks on another day. */
export function shiftFor(search: string, now: Date): number {
  const [, y, m, d] = /[?&]date=(\d{4})-(\d\d)-(\d\d)(?:&|$)/.exec(search)?.map(Number) ?? [];
  if (!y) return 0;
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).getTime() - now.getTime();
}
let shift = typeof location === 'undefined' ? 0 : shiftFor(location.search, new Date());

/** For the tour of the gags: such as 2027-05-01T12:00:00, or null for the real time. */
export function showDay(day: string | null): void { shift = day ? new Date(day).getTime() - Date.now() : 0; }

/** The date on the shelf. Playing time always goes by the real one. */
export const today = (): Date => new Date(Date.now() + shift);
