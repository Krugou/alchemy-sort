import { type Bottle, CAPACITY, generateLevel } from './engine';

const KEY = 'alchemy-sort:v1';

/** An unfinished level. */
export interface Run {
  bottles: Bottle[];
  history: Bottle[][];
  moves: number;
  extraUsed: boolean;
}

export interface Save {
  level: number;
  unlocked: number;
  muted: boolean;
  symbols: boolean;
  run: Run | null;
}

const fingerprint = (bs: Bottle[]): string => bs.flat().sort((a, b) => a - b).join();

/** Saved data may be corrupt, or come from an older version that dealt this level differently. */
function validRun(run: Run | null | undefined, level: number): Run | null {
  try {
    if (!run) return null;
    const deal = generateLevel(level);
    const size = deal.length + (run.extraUsed ? 1 : 0);
    const ok = (bs: Bottle[]): boolean =>
      bs.length === size && bs.every((b) => b.length <= CAPACITY) && fingerprint(bs) === fingerprint(deal);
    return ok(run.bottles) && run.history.every(ok) && Number.isInteger(run.moves) ? run : null;
  } catch {
    return null;
  }
}

const levelNumber = (v: unknown): number =>
  Number.isInteger(v) && (v as number) >= 1 && (v as number) < 100000 ? (v as number) : 1;

export function load(): Save {
  let raw: Partial<Save> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch { /* Storage blocked or unreadable: start fresh. */ }
  const level = levelNumber(raw.level);
  return {
    level,
    unlocked: Math.max(level, levelNumber(raw.unlocked)),
    muted: raw.muted === true,
    symbols: raw.symbols === true,
    run: validRun(raw.run, level),
  };
}

export function store(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch { /* Private mode or full storage: the game still works, it just will not resume. */ }
}
