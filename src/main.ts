import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './style.css';
import { allowStats, forget, HAS_STATS, track } from './analytics';
import { Sound } from './audio';
import { type Lang, LANGUAGES, type Text, TEXTS, translatePage } from './i18n';
import {
  canPourFrom, cardOf, colorOf, easyEnding, hotAt, hotTarget, isDone, isFinished, isFrozen, isHot, isWon, type Mode, MODES, RECIPES, solveLevel, step, usefulSteps,
} from './modes';
import { HIDDEN, LIQUIDS, PEARL } from './palette';
import { Run } from './run';
import { Scene } from './scene';
import { playfulTitle } from './title';
import { tumbler } from './tumble';
import { Refusals } from './moods';
import { visitAt } from './bedtime';
import { closeStorage, countPlay, currentLang, eraseAll, isErased, load, store } from './storage';
import { Stopwatch } from './playtime';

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
const musicBtn = $<HTMLButtonElement>('music');
const symbolsBtn = $<HTMLButtonElement>('symbols');
const hideDoneBtn = $<HTMLButtonElement>('hide-done');
const autoFinishBtn = $<HTMLButtonElement>('auto-finish');
const modesDialog = $<HTMLDialogElement>('modes');

const { save, first } = load();
/** Showing all the gags in a row instead of the game; see showcase.ts. */
const touring = new URLSearchParams(location.search).get('showgags') === 'true';
if (touring) closeStorage();
const sound = new Sound();
const scene = new Scene($<HTMLCanvasElement>('canvas'));

let lang: Lang = currentLang(save);
let text: Text = TEXTS[lang];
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
scene.flame.onOut = () => sound.blow();
scene.flame.onLit = () => sound.light();
scene.cat.onKnock = () => {
  scene.books.knock();
  sound.thud();
};
scene.onSlide = () => sound.slide();
scene.onChase = () => sound.meow();
scene.onGenie = () => sound.genie();
scene.cat.onSwish = () => scene.flame.blowOut(false);
playfulTitle($('modes-title'), (place, back) => sound.hop(back ? 1 - place : place));
const setVersion = tumbler($('version'), { onFall: () => sound.clatter(), onClimb: () => sound.climb(), onWrong: () => sound.reject() });
scene.onImpatient = () => sound.tap();
scene.onStamp = () => sound.stamp();
scene.onHiccup = () => sound.hiccup();
scene.onFaint = () => sound.faint();
scene.onEffect = () => sound.poof();
scene.onFestival = (holiday) => ({
  newyear: () => sound.rocket(),
  epiphany: () => sound.poof(),
  goodfriday: () => sound.meow(),
  easter: () => sound.climb(),
  eastermonday: () => sound.squeak(),
  vappu: () => sound.poof(),
  ascension: () => sound.genie(),
  whitsun: () => sound.hmph(),
  midsummer: () => sound.buzz(),
  allsaints: () => sound.light(),
  independence: () => sound.fanfare(),
  christmas: () => sound.poof(),
  boxing: () => sound.bells(),
})[holiday]();
scene.isCovered = () => modesDialog.open;
scene.snails.onWin = () => sound.fanfare();
scene.mouse.onTake = () => {
  scene.books.mark = 'none';
  sound.mouse();
};
scene.mouse.onPay = () => scene.books.pay();
scene.books.onNotice = () => sound.squeak();
scene.onSlip = () => sound.slip();
scene.onBounce = () => sound.bounce();
// With finished bottles hidden, this one had to wait for its cork.
scene.onFitted = () => {
  const at = run;
  setTimeout(() => { if (at === run && selected < 0) tidy(); }, 500);
};
scene.cat.onStretch = () => sound.meow();
scene.isCorked = (w, i) => isFinished(run.level, run.state, w, i);

const count = (i: number): number => run.bottles[i].length;
/** Nothing to pour from here: empty, finished or frozen, on every side. */
const isIdle = (i: number): boolean => !canPourFrom(run.level, run.state, i);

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
    if (!bs[i].length) return text.empty;
    const layers = bs[i].map((u, k) => {
      if (w === 0 && k < (run.hidden[i] ?? 0)) return text.colors[HIDDEN];
      const name = text.colors[colorOf(u)];
      if (isFrozen(u)) return text.frozen(name);
      return isHot(u)
        ? text.turning(name, text.colors[hotTarget(u)], hotAt(u) - run.state.pours)
        : name;
    });
    const content = text.fromTop(layers.reverse().join(', '));
    return isFinished(run.level, run.state, w, i) ? `${content}, ${text.finished}` : content;
  });
  if (run.level.taps.includes(i)) sides.push(text.tube);
  if (scene.targets.some((side) => (side[i] ?? null) !== null)) sides.push(text.canPour);
  return text.bottle(i + 1, sides.map((s, w) => (w && mode === 'mirror' ? text.reflection(s) : s)).join('. '));
}

function prompt(): string {
  const pours = run.state.pours;
  if (won) return text.won(pours);
  if (lighting) return text.lightTip;
  // The winning pour may still be in the air.
  if (isWon(run.level, run.state)) return text.pours(pours);
  if (finishing) return text.finishing;
  const stuck = !usefulSteps(run.level, run.state).length;
  if (stuck || lost) {
    const what = stuck ? text.noPours : text.lost;
    return `${what} ${run.extraUsed ? text.undoSome : text.undoOrAdd}`;
  }
  if (level === 1 && !pours) {
    if (selected < 0) return text.modes[mode].firstTip;
    if (mode === 'classic') return text.secondTip;
  }
  return pours ? text.pours(pours) : text.modes[mode].tip;
}

function swatch(color: number): string {
  const { hex, glyph } = LIQUIDS[color];
  const mark = save.symbols ? `<path d="${glyph}" transform="scale(.5)" />` : '';
  return `<svg class="swatch" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><circle r="1" fill="${hex}" />${mark}</svg>`;
}

/** A small picture of the bottle to build. */
function cardPicture(card: number[]): string {
  const layers = card.map((c, k) => {
    const y = 36 - 12 * k;
    const mark = save.symbols ? `<path d="${LIQUIDS[c].glyph}" transform="translate(12 ${y + 6}) scale(4)" />` : '';
    return `<rect y="${y}" width="24" height="12.3" fill="${LIQUIDS[c].hex}" />${mark}`;
  });
  return `<svg viewBox="0 0 24 48" aria-hidden="true">${layers.join('')}</svg>`;
}

function renderCards(): void {
  const made = run.bottles.map((_, i) => (scene.isPouringTo(i) ? -1 : cardOf(run.level, run.bottles, i)));
  const items = run.level.cards.map((card, k) => {
    const label = text.card(card.map((c) => text.colors[c]).join(', '), made.includes(k));
    return `<li role="img" aria-label="${label}" class="${made.includes(k) ? 'done' : ''}">${cardPicture(card)}</li>`;
  });
  recipe.innerHTML = `<ul class="cards" aria-label="${text.goals}">${items.join('')}</ul>`;
}

function renderRecipe(): void {
  recipe.hidden = mode !== 'transmute' && mode !== 'layered';
  if (recipe.hidden) return;
  if (mode === 'layered') {
    renderCards();
    return;
  }
  const goals = [...run.level.goals].map(([color, want]) => {
    const done = run.bottles.filter((b, i) => b[0] === color && !scene.isPouringTo(i) && isFinished(run.level, run.state, 0, i)).length;
    return `<li class="${done === want ? 'done' : ''}">${swatch(color)}<span>${text.colors[color]}</span> <b>${done}/${want}</b></li>`;
  });
  const mixes = RECIPES.map(({ a, b, result }) =>
    `<li aria-label="${text.mix(text.colors[a], text.colors[b], text.colors[result])}">`
    + `${swatch(a)}+${swatch(b)}=${swatch(result)}</li>`);
  recipe.innerHTML = `<ul class="goals" aria-label="${text.goals}">${goals.join('')}</ul>`
    + `<ul class="mixes" aria-label="${text.mixes}">${mixes.join('')}</ul>`;
}

/** Where the bottle in hand can be poured, on each side. */
function findTargets(): (number | null)[][] {
  if (selected < 0) return [];
  const moves = run.bottles.map((_, i) => (i === selected ? null : step(run.level, run.state, selected, i)));
  return run.state.worlds.map((_, w) => moves.map((s) => s?.moves[w]?.color ?? null));
}

/** No pour helps any more. */
const isStuck = (): boolean => !won && !isWon(run.level, run.state) && (lost || !usefulSteps(run.level, run.state).length);

function refresh(): void {
  scene.needsHelp = isStuck();
  scene.targets = findTargets();
  scene.selected = selected;
  scene.hidden = run.hidden;
  scene.pourCount = run.state.pours;
  $('level').textContent = String(level);
  $('mode-name').textContent = text.modes[mode].name;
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
  musicBtn.setAttribute('aria-pressed', String(save.music && !save.muted));
  symbolsBtn.setAttribute('aria-pressed', String(save.symbols));
  autoFinishBtn.setAttribute('aria-pressed', String(save.autoFinish));
  hideDoneBtn.setAttribute('aria-pressed', String(save.hideDone));
  bottleButtons.forEach((b, i) => {
    b.setAttribute('aria-label', describe(i));
    b.setAttribute('aria-pressed', String(i === selected));
  });
  renderRecipe();
  const line = prompt();
  if (message.textContent !== line) message.textContent = line;
}

/** Finished bottles to keep off the shelves. A won level shows them all again. */
const doneBottles = (landing = -1): boolean[] => run.bottles.map((_, i) =>
  save.hideDone && !won && i !== landing && !scene.isPouringTo(i) && !scene.isCorkLoose(i) && isDone(run.level, run.state, i));

/** Put finished bottles away, or bring them back; `landing` is about to be poured into. */
function tidy(landing = -1): void {
  const away = doneBottles(landing);
  if (away.every((a, i) => a === !!scene.away[i])) return;
  scene.away = away;
  relayout(true);
}

function relayout(glide = false): void {
  const area = stage.getBoundingClientRect();
  if (touring) {
    scene.layout({ x: area.x, y: area.y, w: area.width, h: area.height }, false);
    return;
  }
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
  scene.layout({ x: area.x, y: area.y, w: area.width, h: area.height }, glide).forEach((r, i) => {
    Object.assign(bottleButtons[i].style, {
      left: `${r.x - area.x}px`, top: `${r.y - area.y}px`, width: `${r.w}px`, height: `${r.h}px`,
    });
  });
  // Keyboard players carry on from the nearest bottle that is still there.
  const held = bottleButtons.findIndex((b) => b === document.activeElement);
  if (scene.away[held]) {
    const near = bottleButtons.map((_, i) => i).filter((i) => !scene.away[i])
      .sort((a, b) => Math.abs(a - held) - Math.abs(b - held))[0];
    bottleButtons[near]?.focus({ preventScroll: true });
  }
  bottleButtons.forEach((b, i) => { b.hidden = !!scene.away[i]; });
}

function openLevel(nextMode: Mode, n: number, saved?: Run | null): void {
  // Land any running pour while its own level is still current.
  stopFinishing();
  if (run) scene.finishPours();
  mode = nextMode;
  sound.setMode(mode);
  level = n;
  run = saved ?? new Run(mode, n);
  selected = -1;
  lighting = false;
  won = false;
  undos = 0;
  refusals.clear();
  scene.taps = run.level.taps;
  scene.piped = mode === 'frost';
  scene.setBottles(run.state.worlds, true);
  scene.away = doneBottles();
  checkLost();
  persist();
  renderRecipe();
  relayout();
  refresh();
}

function openMode(m: Mode): void {
  const p = save.progress[m];
  openLevel(m, p.level, p.run && Run.restore(m, p.level, p.run));
}

function checkLost(): void {
  lost = false;
  if (mode === 'classic' || mode === 'mirror' || mode === 'candle') return;
  const { path, exhausted } = solveLevel(run.level, run.state, 2000);
  lost = !path && exhausted;
}

/** Impossible pours, which some bottles take personally. */
const refusals = new Refusals();
function refuse(from: number, to: number): void {
  if (!refusals.add(from, to)) return;
  scene.sulk(to);
  sound.hmph();
}

/** Taps in a row on one bottle; too many give it the hiccups. */
let pokes = { bottle: -1, n: 0, t: 0 };
const HICCUP_AT = 6;
function poke(i: number): void {
  const t = performance.now();
  pokes = { bottle: i, n: pokes.bottle === i && t - pokes.t < 1200 ? pokes.n + 1 : 1, t };
  if (pokes.n < HICCUP_AT || pokes.n % 3) return;
  const at = run;
  // Hiccups never come alone.
  for (const wait of [0, 900]) {
    setTimeout(() => {
      if (at !== run || scene.isPouringFrom(i) || scene.away[i]) return;
      scene.hiccup(i);
      sound.hiccup();
    }, wait);
  }
}

/** Pour from one bottle into another, with everything that goes with it. Returns false if it is not allowed. */
function pour(from: number, to: number): boolean {
  const before = count(to);
  const s = run.pour(from, to);
  if (!s) return false;
  undos = 0;
  refusals.clear();
  selected = -1;
  if (s.moves.some((m) => m?.fuse)) scene.finishPours(to);
  tidy(to);
  const at = run;
  const { delay, duration } = scene.pour(s.moves, s.poured, () => {
    if (at !== run) return;
    scene.settle(run.state.worlds);
    renderRecipe();
    checkWin();
    // Let the cork drop first, and never move the shelves under a player about to pour.
    setTimeout(() => { if (at === run && selected < 0) tidy(); }, 500);
  });
  s.moves.forEach((m, w) => { if (!m) scene.shake(from, w); });
  if (s.changed.length) {
    setTimeout(() => {
      if (at !== run) return;
      if (mode === 'frost') {
        sound.thaw();
        if (scene.thawed()) sound.slide();
      } else sound.turn();
      s.changed.forEach((b) => {
        const top = run.bottles[b]?.at(-1);
        if (top !== undefined) scene.puff(b, mode === 'frost' ? PEARL : colorOf(top));
      });
    }, (delay + duration) * 1000);
  }
  sound.pour(delay, duration, before, before + (s.moves[0]?.count ?? 1));
  if (s.moves.some((m) => m?.fuse)) sound.fuse(delay + duration * 0.5);
  checkLost();
  persist();
  return true;
}

/** Whether the last, obvious pours are being made for the player. */
let finishing = false;
let finishTimer = 0;
function stopFinishing(): void {
  finishing = false;
  clearTimeout(finishTimer);
}

/** Take over if only a few obvious pours are left. Called after the player's own pours, never after an undo. */
function startFinishing(): void {
  stopFinishing();
  // What is still in the dark is for the player to find out.
  if (!save.autoFinish || won || lighting || run.hidden.some(Boolean)) return;
  finishing = !!easyEnding(run.level, run.state)?.length;
  if (finishing) finishTimer = window.setTimeout(finishNext, 700);
}

function finishNext(): void {
  const next = easyEnding(run.level, run.state)?.[0];
  if (!next || won) {
    stopFinishing();
    refresh();
    return;
  }
  // Let a bottle land before it is used again.
  const wait = next.some((i) => scene.isPouringFrom(i) || scene.isPouringTo(i));
  if (!wait) pour(...next);
  finishTimer = window.setTimeout(finishNext, wait ? 80 : 550);
  refresh();
}

function tap(i: number): void {
  if (won) return;
  // The player always comes first.
  stopFinishing();
  scene.snails.scare();
  poke(i);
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
    tidy();
  } else {
    if (pour(selected, i)) {
      startFinishing();
    } else if (!isIdle(i)) {
      // Not a legal pour: assume the player changed their mind and wants this bottle.
      scene.shake(selected);
      sound.select(count(i));
      refuse(selected, i);
      selected = i;
    } else {
      scene.shake(i);
      sound.reject();
      refuse(selected, i);
    }
  }
  refresh();
}

function checkWin(): void {
  if (won || scene.busy || !isWon(run.level, run.state)) return;
  won = true;
  stopFinishing();
  selected = -1;
  persist();
  refresh();
  tidy();
  scene.celebrate();
  if (level % 10 === 0) scene.party();
  sound.win();
  track('level_end', { level_name: `${mode} ${level}`, mode, level, success: true, pours: run.save().pours.length, extra_bottle: run.extraUsed });
  if (!modesDialog.open) nextBtn.focus({ preventScroll: true });
}

/** Undos in a row; the bottles can only take so many. */
let undos = 0;
const DIZZY_AT = 10;

function undo(): void {
  if (undoBtn.disabled) return;
  stopFinishing();
  // Take the move back first, so that landing a last pour cannot count as a win.
  run.undo();
  refusals.clear();
  scene.snails.scare();
  selected = -1;
  lighting = false;
  scene.setBottles(run.state.worlds, false);
  scene.away = doneBottles();
  relayout(true);
  sound.undo();
  undos++;
  if (undos >= DIZZY_AT && undos % 5 === 0) {
    scene.dizzy();
    sound.dizzy();
  }
  checkLost();
  persist();
  refresh();
}

undoBtn.addEventListener('click', undo);
restartBtn.addEventListener('click', () => {
  sound.undo();
  openLevel(mode, level);
});
extraBtn.addEventListener('click', () => {
  stopFinishing();
  scene.finishPours();
  if (won) return;
  run.addBottle();
  scene.setBottles(run.state.worlds, false);
  scene.away = doneBottles();
  relayout(true);
  sound.addBottle();
  checkLost();
  persist();
  refresh();
});
lightBtn.addEventListener('click', () => {
  stopFinishing();
  lighting = !lighting;
  selected = -1;
  refresh();
});
const goTo = (n: number): void => openLevel(mode, n);
nextBtn.addEventListener('click', () => {
  goTo(level + 1);
  bottleButtons[0]?.focus({ preventScroll: true });
});
prevLevel.addEventListener('click', () => goTo(level - 1));
nextLevel.addEventListener('click', () => goTo(level + 1));
muteBtn.addEventListener('click', () => {
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  if (!save.muted) sound.select(2);
  persist();
  refresh();
});
musicBtn.addEventListener('click', () => {
  // Asking for music while everything is muted turns the sound back on as well.
  save.music = save.muted || !save.music;
  save.muted = false;
  sound.setMuted(false);
  sound.setMusic(save.music);
  persist();
  refresh();
});
symbolsBtn.addEventListener('click', () => {
  save.symbols = scene.symbols = !save.symbols;
  persist();
  refresh();
});

hideDoneBtn.addEventListener('click', () => {
  save.hideDone = !save.hideDone;
  tidy();
  persist();
  refresh();
});

autoFinishBtn.addEventListener('click', () => {
  save.autoFinish = !save.autoFinish;
  if (selected < 0 && run.canUndo) startFinishing();
  else stopFinishing();
  persist();
  refresh();
});

function setLang(next: Lang): void {
  lang = next;
  text = TEXTS[lang];
  scene.books.shh = text.shh;
  scene.books.bed = text.bed;
  scene.words = { still: text.still, approved: text.approved, festival: text.festival };
  translatePage(lang);
  setVersion(text.version(__VERSION__));
}

function renderModes(): void {
  $('mode-list').replaceChildren(...MODES.map((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<strong>${text.modes[m].name}</strong><span class="about">${text.modes[m].about}</span>`
      + `<span class="at">${text.page.level} ${save.progress[m].level}</span>`;
    if (m === mode) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => {
      modesDialog.close();
      if (m !== mode) {
        openMode(m);
        track('select_mode', { mode: m, level });
      }
      sound.select(3);
    });
    return b;
  }));
  $('languages').replaceChildren(...(Object.keys(LANGUAGES) as Lang[]).map((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.lang = l;
    b.textContent = LANGUAGES[l];
    b.setAttribute('aria-pressed', String(l === lang));
    b.addEventListener('click', () => {
      save.lang = l;
      setLang(l);
      persist();
      refresh();
      renderModes();
      renderStats();
      clock();
      $('languages').querySelector<HTMLElement>(`[lang=${l}]`)?.focus();
    });
    return b;
  }));
}

const watch = new Stopwatch(performance.now() / 1000);

/** Saves the time played so far, and shows it if the menu is open. */
function clock(): void {
  watch.tick(performance.now() / 1000, !document.hidden);
  const spent = watch.take();
  const { today, total } = countPlay(spent);
  const visit = visitAt(today, spent);
  if (visit) scene.visit(visit);
  $('played').replaceChildren(...[[text.playedToday, today], [text.playedTotal, total]].flatMap(([label, time]) => {
    const s = document.createElement('span');
    s.textContent = `${label} ${text.time(time as number)}`;
    return [s, ' '];
  }));
}

/** Asks once; after that a small button shows the answer and changes it. */
function renderStats(): void {
  const { stats } = save;
  $('ask-stats').hidden = !HAS_STATS || touring || stats !== undefined;
  $('stats').hidden = !HAS_STATS || touring || stats === undefined;
  $('stats').textContent = stats ? text.page.statsOn : text.page.statsOff;
}
function setStats(yes: boolean): void {
  save.stats = yes;
  persist();
  allowStats(yes);
  renderStats();
  $('stats').focus();
}
$('stats-yes').addEventListener('click', () => setStats(true));
$('stats-no').addEventListener('click', () => setStats(false));
$('stats').addEventListener('click', () => setStats(!save.stats));

function showModes(): void {
  renderModes();
  renderStats();
  clock();
  modesDialog.showModal();
}
$('choose-mode').addEventListener('click', showModes);
modesDialog.addEventListener('click', (e) => { if (e.target === modesDialog) modesDialog.close(); });

const resetDialog = $<HTMLDialogElement>('confirm-reset');
$('reset').addEventListener('click', () => resetDialog.showModal());
$('keep').addEventListener('click', () => resetDialog.close());
resetDialog.addEventListener('click', (e) => { if (e.target === resetDialog) resetDialog.close(); });
$('erase').addEventListener('click', () => {
  eraseAll();
  forget();
  location.reload();
});
window.addEventListener('storage', (e) => {
  if (!isErased(e)) return;
  closeStorage();
  location.reload();
});

window.addEventListener('keydown', (e) => {
  if (modesDialog.open || touring) return;
  if (e.key === 'Escape' && (selected >= 0 || lighting)) {
    selected = -1;
    lighting = false;
    tidy();
    refresh();
  } else if (e.key.toLowerCase() === 'u' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault();
    undo();
  }
});

let pointer = { x: 0, y: 0, t: -1000 };
window.addEventListener('pointermove', (e) => {
  if (touring) return;
  const dt = (e.timeStamp - pointer.t) / 1000;
  // After a longer gap the pointer may have come back from anywhere.
  if (dt < 0.1 && !modesDialog.open) scene.brush(pointer.x, pointer.y, e.clientX, e.clientY, Math.max(dt, 0.004));
  pointer = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  document.body.style.cursor = scene.overBooks(e.clientX, e.clientY) ? 'pointer' : '';
});
window.addEventListener('click', (e) => {
  if (touring || modesDialog.open || (e.target as Element).closest('button, dialog') || !scene.overBooks(e.clientX, e.clientY)) return;
  if (scene.books.poke()) sound.shush();
  else sound.squeak();
});
for (const type of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(type, () => {
  if (!touring) scene.wake();
  watch.touch(performance.now() / 1000);
}, true);
let ticks = 0;
setInterval(() => {
  watch.tick(performance.now() / 1000, !document.hidden);
  if (modesDialog.open || ++ticks % 10 === 0) clock();
}, 1000);
document.addEventListener('visibilitychange', () => {
  // On the way out, the time until now still counts.
  watch.tick(performance.now() / 1000, document.hidden);
  clock();
});
window.addEventListener('pagehide', clock);

// Browsers allow audio only after a click or key press; this runs before the buttons' own handlers.
for (const type of ['click', 'keydown']) window.addEventListener(type, () => sound.unlock(), true);
sound.setMuted(save.muted);
sound.setMusic(save.music);
scene.symbols = save.symbols;
if (save.stats && !touring) allowStats(true);
setLang(lang);
openMode(mode);
new ResizeObserver(() => relayout()).observe(stage);
window.addEventListener('resize', () => relayout());
void document.fonts.ready.then(() => relayout());
if (touring) {
  document.body.classList.add('touring');
  void import('./showcase').then(({ showGags }) => showGags({
    scene, sound, lang, openMenu: showModes, closeMenu: () => modesDialog.close(), layout: relayout,
  }));
} else if (first) showModes();
