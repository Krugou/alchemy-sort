import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { Sound } from './audio';
import {
  colorOf, hotAt, hotTarget, isFinished, isHot, isWon, type Mode, MODES, RECIPES, solveLevel, usefulSteps,
} from './modes';
import { LIQUIDS } from './palette';
import { Run } from './run';
import { Scene } from './scene';
import { load, store } from './storage';

const MODE_TEXT: Record<Mode, { name: string; about: string; tip: string }> = {
  classic: {
    name: 'Classic',
    about: 'Sort the liquids until every bottle holds one colour.',
    tip: 'Tap a bottle to pick it up',
  },
  transmute: {
    name: 'Transmutation',
    about: 'Pour ruby, gold and sky onto each other to make new colours, and fill the recipe.',
    tip: 'Pour ruby onto sky, or sky onto ruby, to make violet',
  },
  mirror: {
    name: 'Mirror shelf',
    about: 'Every pour also happens in the reflection. Sort both sides.',
    tip: 'Each pour happens on both sides, wherever it can',
  },
  candle: {
    name: 'Candlelight',
    about: 'Lower layers stay dark until you uncover them or hold up a light.',
    tip: 'Uncover the dark layers, or light up a bottle to see inside',
  },
  volatile: {
    name: 'Volatile',
    about: 'Numbered layers change colour after that many pours.',
    tip: 'A numbered layer takes the colour of its seal after that many pours',
  },
};

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const stage = $('stage');
const message = $('message');
const recipe = $('recipe');
const undoBtn = $<HTMLButtonElement>('undo');
const restartBtn = $<HTMLButtonElement>('restart');
const extraBtn = $<HTMLButtonElement>('extra');
const lightBtn = $<HTMLButtonElement>('light');
const nextBtn = $<HTMLButtonElement>('next');
const prevLevel = $<HTMLButtonElement>('prev-level');
const nextLevel = $<HTMLButtonElement>('next-level');
const muteBtn = $<HTMLButtonElement>('mute');
const symbolsBtn = $<HTMLButtonElement>('symbols');
const modesDialog = $<HTMLDialogElement>('modes');

const { save, first } = load();
const sound = new Sound();
const scene = new Scene($<HTMLCanvasElement>('canvas'));

let mode: Mode = save.mode;
let level = save.progress[mode].level;
let run: Run;
let selected = -1;
let lighting = false;
let won = false;
/** The solver has proved that this position cannot be won. */
let lost = false;
let bottleButtons: HTMLButtonElement[] = [];

scene.onCork = () => sound.cork();
scene.isCorked = (w, i) => isFinished(run.level, run.state, w, i);

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const count = (i: number): number => run.bottles[i].length;
/** Nothing to pour from here: empty or finished, on every side. */
const isIdle = (i: number): boolean =>
  run.state.worlds.every((bs, w) => !bs[i].length || isFinished(run.level, run.state, w, i));

function persist(): void {
  const p = save.progress[mode];
  save.mode = mode;
  // Once a level is won, a reload should continue with the next one.
  p.level = won ? level + 1 : level;
  p.unlocked = Math.max(p.unlocked, p.level);
  p.run = won || !run.touched ? null : run.save();
  store(save);
}

function describe(i: number): string {
  const sides = run.state.worlds.map((bs, w) => {
    if (!bs[i].length) return 'empty';
    const layers = bs[i].map((u, k) => {
      if (w === 0 && k < (run.hidden[i] ?? 0)) return 'unknown';
      const name = LIQUIDS[colorOf(u)].name;
      return isHot(u)
        ? `${name} turning ${LIQUIDS[hotTarget(u)].name} in ${plural(hotAt(u) - run.state.pours, 'pour')}`
        : name;
    });
    return `${layers.reverse().join(', ')}, from the top${isFinished(run.level, run.state, w, i) ? ', finished' : ''}`;
  });
  return `Bottle ${i + 1}: ${sides.join('. Reflection: ')}`;
}

function prompt(): string {
  const pours = run.state.pours;
  if (won) return `Sorted in ${plural(pours, 'pour')}`;
  if (lighting) return 'Tap a bottle to see inside';
  const stuck = !usefulSteps(run.level, run.state).length;
  if (stuck || lost) {
    const what = stuck ? 'No pours left.' : 'This can no longer be finished.';
    return run.extraUsed ? `${what} Undo a few, or restart.` : `${what} Undo, or add a bottle.`;
  }
  if (level === 1 && !pours) {
    if (selected < 0) return MODE_TEXT[mode].tip;
    if (mode === 'classic') return 'Now tap an empty bottle, or one with the same colour on top';
  }
  if (pours) return plural(pours, 'pour');
  if (mode === 'classic') return 'Fill each bottle with one colour';
  return mode === 'transmute' ? 'Fill every bottle on the recipe' : MODE_TEXT[mode].tip;
}

function swatch(color: number): string {
  const { hex, glyph } = LIQUIDS[color];
  const mark = save.symbols ? `<path d="${glyph}" transform="scale(.5)" />` : '';
  return `<svg class="swatch" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><circle r="1" fill="${hex}" />${mark}</svg>`;
}

function renderRecipe(): void {
  recipe.hidden = mode !== 'transmute';
  if (recipe.hidden) return;
  const goals = [...run.level.goals].map(([color, want]) => {
    const done = run.bottles.filter((b, i) => b[0] === color && !scene.isPouringTo(i) && isFinished(run.level, run.state, 0, i)).length;
    return `<li class="${done === want ? 'done' : ''}">${swatch(color)}<span>${LIQUIDS[color].name}</span> <b>${done}/${want}</b></li>`;
  });
  const mixes = RECIPES.map(({ a, b, result }) =>
    `<li aria-label="${LIQUIDS[a].name} and ${LIQUIDS[b].name} make ${LIQUIDS[result].name}">`
    + `${swatch(a)}+${swatch(b)}=${swatch(result)}</li>`);
  recipe.innerHTML = `<ul class="goals" aria-label="Bottles to make">${goals.join('')}</ul>`
    + `<ul class="mixes" aria-label="What makes what">${mixes.join('')}</ul>`;
}

function refresh(): void {
  scene.selected = selected;
  scene.hidden = run.hidden;
  scene.pourCount = run.state.pours;
  $('level').textContent = String(level);
  $('mode-name').textContent = MODE_TEXT[mode].name;
  document.body.classList.toggle('won', won);
  document.body.classList.toggle('lighting', lighting);
  undoBtn.disabled = won || !run.canUndo;
  restartBtn.disabled = won || !run.touched;
  extraBtn.disabled = won || run.extraUsed;
  lightBtn.hidden = mode !== 'candle';
  lightBtn.disabled = won || !run.peeks || !run.hidden.some(Boolean);
  lightBtn.setAttribute('aria-pressed', String(lighting));
  $('light-count').textContent = String(run.peeks);
  prevLevel.disabled = level <= 1;
  nextLevel.disabled = level >= save.progress[mode].unlocked;
  muteBtn.setAttribute('aria-pressed', String(save.muted));
  symbolsBtn.setAttribute('aria-pressed', String(save.symbols));
  bottleButtons.forEach((b, i) => {
    b.setAttribute('aria-label', describe(i));
    b.setAttribute('aria-pressed', String(i === selected));
  });
  renderRecipe();
  const text = prompt();
  if (message.textContent !== text) message.textContent = text;
}

function relayout(glide = false): void {
  const n = run.bottles.length;
  while (bottleButtons.length > n) bottleButtons.pop()!.remove();
  while (bottleButtons.length < n) {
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

function openLevel(nextMode: Mode, n: number, saved?: Run | null): void {
  // Land any running pour while its own level is still current.
  if (run) scene.finishPours();
  mode = nextMode;
  level = n;
  run = saved ?? new Run(mode, n);
  selected = -1;
  lighting = false;
  won = false;
  scene.setBottles(run.state.worlds, true);
  checkLost();
  persist();
  relayout();
  refresh();
}

function openMode(m: Mode): void {
  const p = save.progress[m];
  openLevel(m, p.level, p.run && Run.restore(m, p.level, p.run));
}

function checkLost(): void {
  lost = false;
  if (mode !== 'transmute' && mode !== 'volatile') return;
  const { path, exhausted } = solveLevel(run.level, run.state, 2000);
  lost = !path && exhausted;
}

function tap(i: number): void {
  sound.unlock();
  if (won) return;
  if (lighting) {
    if (run.peek(i)) {
      lighting = false;
      sound.light();
      persist();
    } else {
      scene.shake(i);
      sound.reject();
    }
    refresh();
    return;
  }
  // A bottle still in the air lands at once, so quick players never have to wait.
  if (scene.isPouringFrom(i) || scene.isFusing(i) || selected < 0) scene.finishPours(i);
  if (won) return;

  if (selected < 0) {
    if (isIdle(i)) {
      scene.shake(i);
      sound.reject();
      return;
    }
    selected = i;
    sound.select(count(i));
  } else if (selected === i) {
    selected = -1;
    sound.deselect();
  } else {
    const from = selected;
    const before = count(i);
    const s = run.pour(from, i);
    if (s) {
      selected = -1;
      if (s.moves.some((m) => m?.fuse)) scene.finishPours(i);
      const at = run;
      const { delay, duration } = scene.pour(s.moves, s.poured, () => {
        if (at !== run) return;
        scene.settle(run.state.worlds);
        renderRecipe();
        checkWin();
      });
      s.moves.forEach((m, w) => { if (!m) scene.shake(from, w); });
      if (s.changed.length) {
        setTimeout(() => {
          if (at !== run) return;
          sound.turn();
          s.changed.forEach((b) => {
            const top = run.bottles[b]?.at(-1);
            if (top !== undefined) scene.puff(b, colorOf(top));
          });
        }, (delay + duration) * 1000);
      }
      sound.pour(delay, duration, before, before + (s.moves[0]?.count ?? 1));
      if (s.moves.some((m) => m?.fuse)) sound.fuse(delay + duration * 0.5);
      checkLost();
      persist();
    } else if (!isIdle(i)) {
      // Not a legal pour: assume the player changed their mind and wants this bottle.
      scene.shake(selected);
      selected = i;
      sound.select(count(i));
    } else {
      scene.shake(i);
      sound.reject();
    }
  }
  refresh();
}

function checkWin(): void {
  if (won || scene.busy || !isWon(run.level, run.state)) return;
  won = true;
  selected = -1;
  persist();
  refresh();
  scene.celebrate();
  sound.win();
  if (!modesDialog.open) nextBtn.focus({ preventScroll: true });
}

function undo(): void {
  if (undoBtn.disabled) return;
  sound.unlock();
  // Take the move back first, so that landing a last pour cannot count as a win.
  run.undo();
  selected = -1;
  lighting = false;
  scene.setBottles(run.state.worlds, false);
  relayout();
  sound.undo();
  checkLost();
  persist();
  refresh();
}

undoBtn.addEventListener('click', undo);
restartBtn.addEventListener('click', () => {
  sound.unlock();
  sound.undo();
  openLevel(mode, level);
});
extraBtn.addEventListener('click', () => {
  sound.unlock();
  scene.finishPours();
  if (won) return;
  run.addBottle();
  scene.setBottles(run.state.worlds, false);
  relayout(true);
  sound.addBottle();
  checkLost();
  persist();
  refresh();
});
lightBtn.addEventListener('click', () => {
  sound.unlock();
  lighting = !lighting;
  selected = -1;
  refresh();
});
const goTo = (n: number): void => { sound.unlock(); openLevel(mode, n); };
nextBtn.addEventListener('click', () => {
  goTo(level + 1);
  bottleButtons[0]?.focus({ preventScroll: true });
});
prevLevel.addEventListener('click', () => goTo(level - 1));
nextLevel.addEventListener('click', () => goTo(level + 1));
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

function showModes(): void {
  const list = $('mode-list');
  list.replaceChildren(...MODES.map((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<strong>${MODE_TEXT[m].name}</strong><span class="at">Level ${save.progress[m].level}</span>`
      + `<span class="about">${MODE_TEXT[m].about}</span>`;
    if (m === mode) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => {
      sound.unlock();
      modesDialog.close();
      if (m !== mode) openMode(m);
      sound.select(3);
    });
    return b;
  }));
  modesDialog.showModal();
}
$('choose-mode').addEventListener('click', showModes);
modesDialog.addEventListener('click', (e) => { if (e.target === modesDialog) modesDialog.close(); });

window.addEventListener('keydown', (e) => {
  if (modesDialog.open) return;
  if (e.key === 'Escape' && (selected >= 0 || lighting)) {
    selected = -1;
    lighting = false;
    refresh();
  } else if (e.key.toLowerCase() === 'u' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault();
    undo();
  }
});

sound.setMuted(save.muted);
scene.symbols = save.symbols;
openMode(mode);
new ResizeObserver(() => relayout()).observe(stage);
window.addEventListener('resize', () => relayout());
void document.fonts.ready.then(() => relayout());
if (first) showModes();
