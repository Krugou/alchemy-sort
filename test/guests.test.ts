import { afterEach, describe, expect, it, vi } from 'vitest';
import { ASK, Bedtime, SIT, visitAt } from '../src/bedtime';
import { Books } from '../src/books';
import { type Guest, SideEffect } from '../src/fumes';
import { Inspector } from '../src/inspector';
import { Refusals, SULK, sulking } from '../src/moods';
import { Mouse } from '../src/mouse';
import { PONDER, Snails } from '../src/snails';
import { mixedUp } from '../src/tumble';

const DT = 1 / 60;
const times = (seconds: number, f: () => void): void => { for (let t = 0; t < seconds; t += DT) f(); };

afterEach(() => { vi.restoreAllMocks(); });

describe('bedtime', () => {
  it('comes once an hour is full, and again after two', () => {
    expect([visitAt(ASK - 1, 10), visitAt(ASK, 10), visitAt(ASK + 10, 10), visitAt(SIT + 3, 10)]).toEqual([null, 'ask', null, 'sit']);
    // Opening the game again must not repeat it.
    expect(visitAt(ASK + 500, 0)).toBe(null);
  });
  it.each([['ask', false, 20], ['ask', true, 20], ['sit', false, 60], ['sit', true, 60]] as const)('%s ends (reduced motion: %s)', (visit, still, most) => {
    const b = new Bedtime(visit, 9, still);
    times(5, () => b.step(DT, 9, still, false));
    expect(b.phase).toBe('stay');
    times(most, () => b.step(DT, 9, still, false));
    expect(b.phase).toBe('done');
  });
  it('is cut short when they are needed', () => {
    const b = new Bedtime('sit', 9, false);
    times(8, () => b.step(DT, 9, false, false));
    times(3, () => b.step(DT, 9, false, true));
    expect(b.phase).toBe('done');
  });
});

describe('sulking', () => {
  it('starts at the third try of the same pour', () => {
    const r = new Refusals();
    expect([r.add(0, 1), r.add(1, 0), r.add(0, 1), r.add(0, 2), r.add(0, 1)]).toEqual([false, false, false, false, true]);
    r.add(1, 0);
    r.clear();
    expect([r.add(1, 0), r.add(1, 0)]).toEqual([false, false]);
  });
  it('begins and ends facing the player', () => {
    expect(sulking(0, false)).toEqual({ cork: 0, turn: 1, back: false });
    expect(sulking(SULK / 2, false)).toEqual({ cork: 1, turn: 1, back: true });
    expect([sulking(SULK - 0.01, false).back, sulking(0.01, false).back]).toEqual([false, false]);
  });
});

describe('snail race', () => {
  it('waits for a thinking player, hides from pours and has one winner', () => {
    const s = new Snails();
    let wins = 0;
    s.onWin = () => { wins++; };
    times(PONDER - 1, () => s.step(DT, true));
    expect(s.racing).toBe(false);
    times(10, () => s.step(DT, true));
    s.scare();
    times(1, () => s.step(DT, true));
    const before = [...s.at];
    times(2, () => s.step(DT, true));
    expect([s.racing, s.out, s.at]).toEqual([true, 0, before]);
    times(70, () => s.step(DT, true));
    expect([wins, s.racing]).toEqual([1, false]);
  });
});

describe('mouse', () => {
  it.each([0, 1.5, 3, 4.1, 30])('never takes the ribbon without paying, if seen after %s s', (at) => {
    const m = new Mouse();
    const b = new Books();
    m.onTake = () => { b.mark = 'none'; };
    m.onPay = () => b.pay();
    m.start(4);
    let t = 0;
    times(40, () => { m.step(DT, (t += DT) > at, 4); });
    expect(m.here).toBe(false);
    expect(b.mark).toBe(m.hasRibbon ? 'cheese' : 'ribbon');
    let notices = 0;
    b.onNotice = () => { notices++; };
    times(45, () => b.step(DT, true));
    expect([b.mark, notices]).toEqual(['ribbon', m.hasRibbon ? 1 : 0]);
  });
});

describe('health inspector', () => {
  it.each([[0.9, 1, 0], [0.1, 0, 1]])('approves or faints (luck %s)', (luck, stamps, faints) => {
    vi.spyOn(Math, 'random').mockReturnValue(luck);
    const i = new Inspector(0, 1, 9);
    const n = { stamps: 0, faints: 0 };
    i.onStamp = () => { n.stamps++; };
    i.onHiccup = () => i.shock();
    i.onFaint = () => { n.faints++; };
    times(25, () => i.step(DT, 9));
    expect([i.phase, n]).toEqual(['done', { stamps, faints }]);
  });
});

describe('side effects', () => {
  it.each(['cat', 'penguin', 'lamplighter'] as Guest[])('take hold of the %s once, and wander off', (guest) => {
    const e = new SideEffect(guest, 0, '#8844cc', 9);
    let effects = 0;
    e.onEffect = () => { effects++; };
    times(25, () => e.step(DT, 9, 20));
    expect([effects, e.phase]).toEqual([1, 'done']);
  });
});

describe('version number', () => {
  it('gets two digits the wrong way round, if they differ', () => {
    expect(mixedUp('1.2.0')).toEqual([2, 1, 0, 3, 4]);
    expect(mixedUp('1.1.10')).toEqual([5, 1, 2, 3, 4, 0]);
    expect([mixedUp('1.1.1'), mixedUp('dev')]).toEqual([null, null]);
  });
});
