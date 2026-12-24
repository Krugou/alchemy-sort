/** One attempt at a level. Saved as the list of pours, and rebuilt by replaying them. */
import {
  type Level, makeLevel, type Mode, type State, step, type Step, topRun, withExtraBottle,
} from './modes';

export const PEEKS = 2;

export interface SavedRun {
  pours: [number, number][];
  extraUsed: boolean;
  /** Candle mode: units still in the dark, counted from the bottom of each bottle. */
  hidden?: number[];
  peeks?: number;
}

export class Run {
  readonly level: Level;
  state: State;
  extraUsed = false;
  hidden: number[] = [];
  peeks = PEEKS;
  private pours: [number, number][] = [];
  private history: State[] = [];

  constructor(mode: Mode, number: number) {
    this.level = makeLevel(mode, number);
    this.state = this.level.start;
    if (mode === 'candle') this.hidden = this.bottles.map((b) => b.length - topRun(b));
  }

  /** Returns null if the save is damaged or belongs to an older version of the level. */
  static restore(mode: Mode, number: number, saved: SavedRun): Run | null {
    try {
      const run = new Run(mode, number);
      if (saved.extraUsed) run.addBottle();
      for (const [from, to] of saved.pours) if (!run.pour(from, to)) return null;
      if (mode === 'candle') {
        run.hidden = run.hidden.map((h, i) => Math.max(0, Math.min(h, saved.hidden?.[i] ?? h)));
        run.peeks = Math.max(0, Math.min(PEEKS, saved.peeks ?? PEEKS));
      }
      return run;
    } catch {
      return null;
    }
  }

  get bottles() { return this.state.worlds[0]; }
  get canUndo(): boolean { return this.history.length > 0; }
  get touched(): boolean { return this.canUndo || this.extraUsed || this.peeks < PEEKS; }

  pour(from: number, to: number): Step | null {
    const s = step(this.level, this.state, from, to);
    if (!s) return null;
    this.history.push(this.state);
    this.pours.push([from, to]);
    this.state = s.next;
    // Whatever has come to the top is now in the light. Undo does not make you forget it.
    this.hidden = this.hidden.map((h, i) => Math.min(h, this.bottles[i].length - topRun(this.bottles[i])));
    return s;
  }

  undo(): void {
    this.state = this.history.pop() ?? this.state;
    this.pours.pop();
  }

  /** Added to past states too, so undo never takes the helper bottle away. */
  addBottle(): void {
    this.state = withExtraBottle(this.state);
    this.history = this.history.map(withExtraBottle);
    this.extraUsed = true;
    if (this.level.mode === 'candle') this.hidden.push(0);
  }

  peek(i: number): boolean {
    if (!this.peeks || !this.hidden[i]) return false;
    this.hidden[i] = 0;
    this.peeks--;
    return true;
  }

  save(): SavedRun {
    return {
      pours: this.pours,
      extraUsed: this.extraUsed,
      ...(this.level.mode === 'candle' ? { hidden: this.hidden, peeks: this.peeks } : {}),
    };
  }
}
