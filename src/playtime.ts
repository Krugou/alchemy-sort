/** How long the game has been played, in seconds: in all, and on the latest day. */
export interface Played { total: number; today: number; day: string }

/** Seconds without touching anything before the clock stops. Long enough to think. */
export const THINKING = 120;
/** A longer gap than this between ticks means the device was asleep. */
const GAP = 3;

/** The date where the player is. */
export const dayOf = (d: Date): string =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

const seconds = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Makes sense of whatever was stored, and starts today from zero on a new day. */
export function playedOn(raw: any, day: string): Played {
  const total = seconds(raw?.total);
  return { total, today: raw?.day === day ? Math.min(total, seconds(raw.today)) : 0, day };
}

export const addPlay = (raw: unknown, spent: number, day: string): Played => {
  const p = playedOn(raw, day);
  return { total: p.total + spent, today: p.today + spent, day };
};

/** Whole hours and minutes. */
export const hoursAndMinutes = (s: number): [number, number] => [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];

/** Counts the seconds in which somebody is really playing. Times are in seconds. */
export class Stopwatch {
  private last: number;
  private touched: number;
  private spent = 0;

  constructor(now: number) {
    this.last = now;
    this.touched = now;
  }

  touch(now: number): void { this.touched = now; }

  tick(now: number, visible: boolean): void {
    const gap = now - this.last;
    this.last = now;
    if (visible && gap > 0 && gap <= GAP && now - this.touched <= THINKING) this.spent += gap;
  }

  /** What has been counted since the last time this was asked. */
  take(): number {
    const { spent } = this;
    this.spent = 0;
    return spent;
  }
}
