import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { MARCH_FROM, MARCH_GAP, marchStep, nextMarch } from '../../src/core/march';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { areaText } from '../../src/core/story';
import type { RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const list = c.events.filter((e) => e.incident === 'walk');

/** 住宅街にいて、これから拠点へ帰る状態 */
function walker(seed: number, clock = MARCH_FROM): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.incident = 'walk';
  s.phase = 'area';
  s.locationId = 'residential';
  s.notices = [];
  s.clock = clock;
  s.arrivals = ['res_first'];
  for (const q of s.quests) delete q.lead;
  return s;
}
const go = (s: RunState): RunState => step(s, { type: 'travel', to: 'base' }, c);
const next = (s: RunState): string | undefined => nextMarch(s, c)?.id;
const start = (s: RunState, id: string): RunState => {
  startEvent(ctxOf(s), list.find((e) => e.id === id)!);
  return s;
};
/** 目標値に届く・届かない能力にして選ぶ */
const pick = (s: RunState, choiceId: string, win: boolean): RunState => {
  for (let seed = 1; seed < 400; seed++) {
    const t = structuredClone(s);
    t.rng = new Rng(seed).toState();
    const r = step(t, { type: 'choose', choiceId }, c);
    if (r.lastRoll?.dice.at(-1)?.result === (win ? 'success' : 'failure')) return r;
  }
  throw new Error('出ない');
};

describe('事件「行進」（GDD C106）', () => {
  it('17時からは、拠点へ帰る道で、襲撃がなければ必ず会う。17時より前と、どこにも出かけていない時は会わない', () => {
    let met = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = go(walker(seed));
      if (c.events.find((e) => e.id === s.event?.eventId)?.kind === 'raid') continue;
      met++;
      expect(s.event?.eventId).toBe('ev_march_1');
      expect(s.march?.at).toBe(s.clock);
    }
    expect(met).toBeGreaterThan(20);
    const area = step(walker(1), { type: 'travel', to: 'shopping' }, c);
    expect(marchStep(area, c)).toBe(0);
    expect(next(walker(1, MARCH_FROM - 1))).toBeUndefined();
    const first = walker(1);
    first.arrivals = [];
    expect(next(first)).toBeUndefined();
  });

  it('探索では出ない', () => {
    for (let seed = 1; seed <= 60; seed++) expect(list.some((e) => e.id === step(walker(seed), { type: 'explore' }, c).event?.eventId)).toBe(false);
  });

  it('順番に、3時間以上あけて会う。3回で終わる', () => {
    const s = walker(1);
    for (const [i, id] of ['ev_march_1', 'ev_march_2', 'ev_march_3b'].entries()) {
      expect(marchStep(s, c)).toBe(i);
      expect(next(s)).toBe(id);
      s.eventCounts[id] = 1;
      s.march = { at: s.clock, with: [] };
      s.clock += MARCH_GAP - 1;
      expect(next(s)).toBeUndefined();
      s.clock += 1;
    }
    expect(next(s)).toBeUndefined();
  });

  it('1回目か2回目に助けると、3回目は子どもが無事な話になる', () => {
    const third = (s: RunState): string | undefined => {
      Object.assign(s.eventCounts, { ev_march_1: 1, ev_march_2: 1 });
      delete s.march;
      return next(s);
    };
    const one = start(walker(1), 'ev_march_1');
    expect(third(pick(one, 'rest', true))).toBe('ev_march_3');
    expect(third(pick(one, 'rest', false))).toBe('ev_march_3b');
    expect(third(step(one, { type: 'choose', choiceId: 'leave' }, c))).toBe('ev_march_3b');
    one.inventory = [];
    expect(() => step(one, { type: 'choose', choiceId: 'bandage' }, c)).toThrow();
    const two = start(walker(1), 'ev_march_2');
    two.materials = { water: 1 };
    const t = step(two, { type: 'choose', choiceId: 'water' }, c);
    expect(t.materials['water'] ?? 0).toBe(0);
    expect(third(t)).toBe('ev_march_3');
  });

  it('終わりの線を引けると、もう1つ場面が続いて、拠点に着く', () => {
    for (const id of ['ev_march_3', 'ev_march_3b']) {
      const s = start(walker(1), id);
      s.locationId = 'base';
      const lost = step(pick(s, 'goal', false), { type: 'continue' }, c);
      expect([lost.phase, lost.flags['march_done']]).toEqual(['hub', undefined]);
      let won = step(pick(s, 'goal', true), { type: 'continue' }, c);
      expect(won.flags['march_done']).toBe(true);
      expect([won.phase, won.event?.nodeId]).toEqual(['event', 'after']);
      won = step(won, { type: 'choose', choiceId: visibleChoices(won, c).at(-1)!.id }, c);
      won = step(won, { type: 'continue' }, c);
      expect(won.phase).toBe('hub');
    }
  });

  it('会ったあとは、場所の描写にときどき1行付く。会う前は付かない', () => {
    const count = (s: RunState, text: string): number => {
      let n = 0;
      for (let i = 0; i < 60; i++) if (areaText({ ...s, clock: s.clock + i * 7 }, c, c.locations.find((l) => l.id === 'shopping')!).includes(text)) n++;
      return n;
    };
    const s = walker(1);
    expect(count(s, '足音がしている')).toBe(0);
    s.eventCounts['ev_march_1'] = 1;
    expect(count(s, 'そろった足音がしている')).toBeGreaterThan(5);
    s.eventCounts['ev_march_3b'] = 1;
    expect(count(s, '近づいて遠ざかる')).toBeGreaterThan(5);
    s.flags['march_done'] = true;
    expect(count(s, '座って眠っている')).toBeGreaterThan(5);
  });

  it('ニュースには、会う前に1度だけ、駅前を回る列が映る', () => {
    const news = (s: RunState): RunState => step({ ...s, phase: 'hub', locationId: 'base', lastResult: null }, { type: 'baseAction', action: 'news' }, c);
    const a = news(walker(1));
    expect(a.lastResult?.text).toContain('帽子の人が七人');
    a.notices = [];
    expect(news(a).lastResult?.text).not.toContain('帽子の人が七人');
    const met = walker(1);
    met.eventCounts['ev_march_1'] = 1;
    expect(news(met).lastResult?.text).not.toContain('帽子の人が七人');
  });
});
