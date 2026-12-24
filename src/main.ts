import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { Sound } from './audio';
import {
  applyMove, type Bottle, cloneBottles, generateLevel, getMove, isComplete, isSolved, usefulMoves,
} from './engine';
import { LIQUIDS } from './palette';
import { Scene } from './scene';
import { load, type Run, store } from './storage';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const stage = $('stage');
const message = $('message');
const undoBtn = $<HTMLButtonElement>('undo');
const restartBtn = $<HTMLButtonElement>('restart');
const extraBtn = $<HTMLButtonElement>('extra');
const nextBtn = $<HTMLButtonElement>('next');
const prevLevel = $<HTMLButtonElement>('prev-level');
const nextLevel = $<HTMLButtonElement>('next-level');
const muteBtn = $<HTMLButtonElement>('mute');
const symbolsBtn = $<HTMLButtonElement>('symbols');

const save = load();
const sound = new Sound();
const scene = new Scene($<HTMLCanvasElement>('canvas'));
scene.onCork = () => sound.cork();

const freshRun = (level: number): Run => ({
  bottles: generateLevel(level), history: [], moves: 0, extraUsed: false,
});

let level = save.level;
let run: Run = save.run ?? freshRun(level);
let selected = -1;
let won = false;
let bottleButtons: HTMLButtonElement[] = [];

function persist(): void {
  // Once a level is won, a reload should continue with the next one.
  save.level = won ? level + 1 : level;
  save.unlocked = Math.max(save.unlocked, save.level);
  save.run = won || !run.history.length && !run.extraUsed ? null : run;
  store(save);
}

function say(text: string): void {
  if (message.textContent !== text) message.textContent = text;
}

function describe(b: Bottle, i: number): string {
  const what = b.length
    ? `${b.map((c) => LIQUIDS[c].name).reverse().join(', ')}, from the top`
    : 'empty';
  return `Bottle ${i + 1}: ${what}${isComplete(b) ? ', finished' : ''}`;
}

function prompt(): string {
  if (won) return `Sorted in ${run.moves} ${run.moves === 1 ? 'pour' : 'pours'}`;
  if (!usefulMoves(run.bottles).length) {
    return run.extraUsed ? 'No pours left. Undo a few, or restart.' : 'No pours left. Undo, or add an empty bottle.';
  }
  if (level === 1 && !run.moves) {
    return selected < 0
      ? 'Tap a bottle to pick it up'
      : 'Now tap an empty bottle, or one with the same colour on top';
  }
  return run.moves ? `${run.moves} ${run.moves === 1 ? 'pour' : 'pours'}` : 'Fill each bottle with one colour';
}

function refresh(): void {
  scene.selected = selected;
  $('level').textContent = String(level);
  document.body.classList.toggle('won', won);
  undoBtn.disabled = won || !run.history.length;
  restartBtn.disabled = won || (!run.history.length && !run.extraUsed);
  extraBtn.disabled = won || run.extraUsed;
  prevLevel.disabled = level <= 1;
  nextLevel.disabled = level >= save.unlocked;
  muteBtn.setAttribute('aria-pressed', String(save.muted));
  symbolsBtn.setAttribute('aria-pressed', String(save.symbols));
  bottleButtons.forEach((b, i) => {
    b.setAttribute('aria-label', describe(run.bottles[i], i));
    b.setAttribute('aria-pressed', String(i === selected));
  });
  say(prompt());
}

function relayout(glide = false): void {
  while (bottleButtons.length > run.bottles.length) bottleButtons.pop()!.remove();
  while (bottleButtons.length < run.bottles.length) {
    const i = bottleButtons.length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bottle';
    b.addEventListener('click', () => tap(i));
    stage.append(b);
    bottleButtons.push(b);
  }
  const area = stage.getBoundingClientRect();
  scene.layout({ x: area.x, y: area.y, w: area.width, h: area.height }, glide).forEach((r, i) => {
    Object.assign(bottleButtons[i].style, {
      left: `${r.x - area.x}px`, top: `${r.y - area.y}px`, width: `${r.w}px`, height: `${r.h}px`,
    });
  });
}

function openLevel(n: number, saved?: Run): void {
  level = n;
  run = saved ?? freshRun(n);
  selected = -1;
  won = false;
  scene.setBottles(run.bottles, true);
  relayout();
  persist();
  refresh();
}

function tap(i: number): void {
  sound.unlock();
  if (won) return;
  // A bottle still in the air lands at once, so quick players never have to wait.
  if (scene.isPouringFrom(i) || selected < 0) scene.finishPours(i);
  if (won) return;

  if (selected < 0) {
    const b = run.bottles[i];
    if (!b.length || isComplete(b)) {
      scene.shake(i);
      sound.reject();
      return;
    }
    selected = i;
    sound.select(b.length);
  } else if (selected === i) {
    selected = -1;
    sound.deselect();
  } else {
    const move = getMove(run.bottles, selected, i);
    if (move) {
      const before = run.bottles[i].length;
      run.history.push(run.bottles);
      run.bottles = applyMove(run.bottles, move);
      run.moves++;
      selected = -1;
      const { delay, duration } = scene.pour(move, run.bottles, checkWin);
      sound.pour(delay, duration, before, before + move.count);
      persist();
    } else if (run.bottles[i].length && !isComplete(run.bottles[i])) {
      // Not a legal pour: assume the player changed their mind and wants this bottle.
      scene.shake(selected);
      selected = i;
      sound.select(run.bottles[i].length);
    } else {
      scene.shake(i);
      sound.reject();
    }
  }
  refresh();
}

function checkWin(): void {
  if (won || scene.busy || !isSolved(run.bottles)) return;
  won = true;
  selected = -1;
  persist();
  refresh();
  scene.celebrate();
  sound.win();
  nextBtn.focus({ preventScroll: true });
}

function undo(): void {
  if (undoBtn.disabled) return;
  sound.unlock();
  // Take the move back first, so that landing a last pour cannot count as a win.
  run.bottles = run.history.pop()!;
  run.moves--;
  selected = -1;
  scene.setBottles(run.bottles, false);
  sound.undo();
  persist();
  refresh();
}

undoBtn.addEventListener('click', undo);
restartBtn.addEventListener('click', () => {
  sound.unlock();
  sound.undo();
  openLevel(level);
});
extraBtn.addEventListener('click', () => {
  sound.unlock();
  scene.finishPours();
  if (won) return;
  // Added to past states too, so undo never takes the helper bottle away.
  run.bottles = [...cloneBottles(run.bottles), []];
  run.history = run.history.map((h) => [...h, []]);
  run.extraUsed = true;
  scene.setBottles(run.bottles, false);
  relayout(true);
  sound.addBottle();
  persist();
  refresh();
});
const goTo = (n: number) => () => { sound.unlock(); openLevel(n); };
nextBtn.addEventListener('click', () => {
  goTo(level + 1)();
  bottleButtons[0]?.focus({ preventScroll: true });
});
prevLevel.addEventListener('click', () => goTo(level - 1)());
nextLevel.addEventListener('click', () => goTo(level + 1)());
muteBtn.addEventListener('click', () => {
  sound.unlock();
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  if (!save.muted) sound.select(2);
  persist();
  refresh();
});
symbolsBtn.addEventListener('click', () => {
  save.symbols = scene.symbols = !save.symbols;
  persist();
  refresh();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selected >= 0) {
    selected = -1;
    refresh();
  } else if (e.key.toLowerCase() === 'u' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault();
    undo();
  }
});

sound.setMuted(save.muted);
scene.symbols = save.symbols;
openLevel(level, run);
new ResizeObserver(() => relayout()).observe(stage);
window.addEventListener('resize', () => relayout());
void document.fonts.ready.then(() => relayout());
