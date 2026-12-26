import { isLang, type Lang, pickLang } from './i18n';
import { type Mode, MODES } from './modes';
import { addPlay, dayOf, type Played } from './playtime';
import type { SavedRun } from './run';

const KEY = 'alchemy-sort:v2';
const CLASSIC_KEY = 'alchemy-sort:v1';
const TIME_KEY = 'alchemy-sort:time';

export interface Progress { level: number; unlocked: number; run: SavedRun | null }

export interface Save {
  mode: Mode;
  muted: boolean;
  music: boolean;
  symbols: boolean;
  hideDone: boolean;
  /** Pour the last few for the player once they are obvious. */
  autoFinish: boolean;
  /** Unset until the player chooses, so the browser's language is followed. */
  lang?: Lang;
  /** Whether statistics may be collected. Unset until the player answers. */
  stats?: boolean;
  progress: Record<Mode, Progress>;
}

const levelNumber = (v: unknown): number =>
  Number.isInteger(v) && (v as number) >= 1 && (v as number) < 100000 ? (v as number) : 1;

function read(key: string): Record<string, any> | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null');
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

/** Version 1 had only the classic mode, and stored a snapshot of the bottles before each pour. */
export function upgradeClassic(old: Record<string, any>): Progress {
  let run: SavedRun | null = null;
  try {
    if (old.run) {
      const states: number[][][] = [...old.run.history, old.run.bottles];
      const pours = states.slice(1).map((s, k): [number, number] => [
        s.findIndex((b, i) => b.length < states[k][i].length),
        s.findIndex((b, i) => b.length > states[k][i].length),
      ]);
      run = { pours, extraUsed: old.run.extraUsed === true };
    }
  } catch { /* Damaged run: keep the level number, start the level again. */ }
  return { level: levelNumber(old.level), unlocked: levelNumber(old.unlocked), run };
}

/** `first` is true for players who have not seen the choice of modes yet. */
export function load(): { save: Save; first: boolean } {
  const raw = read(KEY);
  const old = raw ? null : read(CLASSIC_KEY);
  const settings = raw ?? old ?? {};
  const progress = Object.fromEntries(MODES.map((m) => {
    const p = old && m === 'classic' ? upgradeClassic(old) : raw?.progress?.[m] ?? {};
    const level = levelNumber(p.level);
    return [m, { level, unlocked: Math.max(level, levelNumber(p.unlocked)), run: p.run ?? null }];
  })) as Record<Mode, Progress>;
  return {
    first: !raw,
    save: {
      mode: MODES.includes(raw?.mode) ? raw!.mode : 'classic',
      muted: settings.muted === true,
      music: settings.music !== false,
      symbols: settings.symbols === true,
      hideDone: settings.hideDone === true,
      autoFinish: settings.autoFinish !== false,
      lang: isLang(raw?.lang) ? raw.lang : undefined,
      stats: typeof raw?.stats === 'boolean' ? raw.stats : undefined,
      progress,
    },
  };
}

export const currentLang = (save: Save): Lang => save.lang ?? pickLang(navigator.languages ?? []);

/** Nothing may be written any more: the page is about to start afresh. */
let closed = false;
export function closeStorage(): void { closed = true; }

/** Forgets the player: every level, the time played and the settings. The page has to be loaded again after this. */
export function eraseAll(): void {
  closeStorage();
  // Version 1 as well, or its progress would come back.
  for (const key of [CLASSIC_KEY, TIME_KEY, KEY]) {
    try {
      localStorage.removeItem(key);
    } catch { /* Then nothing was stored either. */ }
  }
}

/** Another tab has erased everything, and this one must not put it back. */
export const isErased = (e: StorageEvent): boolean => (e.key === KEY || e.key === null) && e.newValue === null;

export function store(save: Save): void {
  if (closed) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch { /* Private mode or full storage: the game still works, it just will not resume. */ }
}

/** Adds to the time played and returns it. Kept apart from the rest and read afresh, so that two open tabs add up. */
export function countPlay(spent: number): Played {
  const played = addPlay(read(TIME_KEY), spent, dayOf(new Date()));
  if (spent && !closed) {
    try {
      localStorage.setItem(TIME_KEY, JSON.stringify(played));
    } catch { /* As above. */ }
  }
  return played;
}
