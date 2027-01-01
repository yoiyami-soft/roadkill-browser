import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { recruit } from '../../src/core/companions';
import { newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { incidents, MARCH_FROM, nextMarch } from '../../src/core/march';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { areaText, shownPages } from '../../src/core/story';
import type { Command, RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });

/** 住宅街にいて、これから拠点へ帰る状態。この周の事件は「戸口の印」 */
function walker(seed: number): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.incident = 'marks';
  s.phase = 'area';
  s.locationId = 'residential';
  s.notices = [];
  s.clock = MARCH_FROM;
  s.arrivals = ['res_first'];
  for (const q of s.quests) delete q.lead;
  return s;
}
const start = (s: RunState, id: string): RunState => {
  startEvent(ctxOf(s), c.events.find((e) => e.id === id)!);
  s.locationId = 'base';
  return s;
};
/** 出目を変えながら、成功（失敗）するまで選び直す */
const pick = (s: RunState, cmd: Command, win: boolean, ok: (r: RunState) => boolean = (r) => r.lastRoll?.dice.at(-1)?.result === (win ? 'success' : 'failure')): RunState => {
  for (let seed = 1; seed < 400; seed++) {
    const t = structuredClone(s);
    t.rng = new Rng(seed).toState();
    const r = step(t, cmd, c);
    if (ok(r)) return r;
  }
  throw new Error('出ない');
};
const choose = (choiceId: string): Command => ({ type: 'choose', choiceId });
const third = (s: RunState): string | undefined => {
  Object.assign(s.eventCounts, { ev_marks_1: 1, ev_marks_2: 1 });
  delete s.march;
  return nextMarch(s, c)?.id;
};

describe('事件「戸口の印」（GDD C146）', () => {
  it('1周に1件のくじに入っている。拠点へ帰る道で会う', () => {
    expect(incidents(c)).toEqual(['walk', 'posters', 'marks']);
    const met = Array.from({ length: 20 }, (_, i) => step(walker(i + 1), { type: 'travel', to: 'base' }, c).event?.eventId);
    expect(met.filter((x) => x === 'ev_marks_1').length).toBeGreaterThan(12);
  });

  it('1回目か2回目に助けると、3回目は拠点のメーターの裏に印がある。助けないと、戸が字で埋まる', () => {
    const one = start(walker(1), 'ev_marks_1');
    const wiped = step(one, choose('wipe'), c);
    expect([wiped.clock - one.clock, wiped.despair - one.despair]).toEqual([30, 1]);
    expect(third(wiped)).toBe('ev_marks_3');
    expect(third(pick(one, choose('back'), true))).toBe('ev_marks_3');
    expect(third(pick(one, choose('back'), false))).toBe('ev_marks_3b');
    expect(third(step(one, choose('leave'), c))).toBe('ev_marks_3b');
    const two = start(walker(1), 'ev_marks_2');
    for (const id of ['paper', 'chase']) {
      expect(third(pick(two, choose(id), true))).toBe('ev_marks_3');
      expect(third(pick(two, choose(id), false))).toBe('ev_marks_3b');
    }
  });

  it('2回目の始まりは、1回目で字を消したかどうかで変わる', () => {
    const pages = c.events.find((e) => e.id === 'ev_marks_2')!.nodes['start']!.pages!;
    const s = walker(1);
    const first = (helped: boolean): string => shownPages({ ...s, flags: helped ? { marks_helped: true } : {} }, c, pages)[0]!.text;
    expect(first(false)).toContain('前より増えていた');
    expect(first(true)).toContain('もう残っていない');
  });

  it('助けた3回目：ついていくと、つづきがある。包みを受け取ると、食材が1つ増えて終わる', () => {
    const s = start(walker(1), 'ev_marks_3');
    const food = step(s, choose('take'), c);
    expect(food.materials['food']).toBe((s.materials['food'] ?? 0) + 1);
    expect(step(food, { type: 'continue' }, c).phase).toBe('hub');
    const on = step(step(s, choose('follow'), c), { type: 'continue' }, c);
    expect([on.phase, on.event?.nodeId]).toEqual(['event', 'after']);
    for (const id of ['fourth', 'knock']) expect(step(step(on, choose(id), c), { type: 'continue' }, c).phase).toBe('hub');
  });

  it('助けていない3回目：顔を上げさせると、つづきがある（加藤にまかせた時も）。湯を沸かすには水が要る', () => {
    const s = start(walker(1), 'ev_marks_3b');
    expect(step(pick(s, choose('here'), false), { type: 'continue' }, c).phase).toBe('hub');
    const mate = structuredClone(s);
    recruit(ctxOf(mate), 'kato');
    const kato = pick(mate, { type: 'choose', choiceId: 'here', mateId: 'kato' } as Command, true, (r) => !!r.flags['marks_done']);
    for (const r of [pick(s, choose('here'), true), kato]) {
      const on = step(r, { type: 'continue' }, c);
      expect([on.flags['marks_done'], on.event?.nodeId]).toEqual([true, 'after']);
      on.materials = {};
      expect(() => step(on, choose('boil'), c)).toThrow();
      on.materials = { water: 1 };
      expect(visibleChoices(on, c).map((x) => x.id)).toEqual(['boil', 'leave']);
      const end = step(on, choose('boil'), c);
      expect(end.materials['water'] ?? 0).toBe(0);
      expect(step(end, { type: 'continue' }, c).phase).toBe('hub');
    }
  });

  it('千鶴の一言、ニュースの前ぶれ、場所の描写の1行', () => {
    expect(c.voices['chizuru']?.march?.['marks']).toContain('根岸さん');
    const line = (flags: Record<string, boolean>, seen: string[]): string => {
      const s = { ...walker(1), flags, eventCounts: Object.fromEntries(seen.map((x) => [x, 1])) };
      return Array.from({ length: 30 }, (_, i) => areaText({ ...s, clock: s.clock + i * 7 }, c, c.locations.find((l) => l.id === 'shopping')!)).join();
    };
    expect(line({}, ['ev_marks_1'])).toContain('『正』の字がある');
    expect(line({ marks_helped: true }, ['ev_marks_1'])).toContain('字をふいた跡');
    expect(line({ marks_helped: true }, ['ev_marks_1', 'ev_marks_2', 'ev_marks_3'])).toContain('戸を叩いて回っている');
    const news = step({ ...walker(1), phase: 'hub', locationId: 'base' }, { type: 'baseAction', action: 'news' }, c);
    expect(news.lastResult?.text).toContain('ガスの元栓');
  });
});
