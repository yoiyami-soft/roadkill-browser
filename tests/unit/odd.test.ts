import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { applyEffect, newRun, startEvent, step } from '../../src/core/engine';
import { nextOdd, ODD_MAX } from '../../src/core/odd';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { shownPages } from '../../src/core/story';
import type { RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const list = c.events.filter((e) => e.odd);

function walker(seed: number, area = 'residential', clock = 12 * 60): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.phase = 'area';
  s.locationId = area;
  s.notices = [];
  s.clock = clock;
  s.arrivals = ['res_first'];
  for (const q of s.quests) delete q.lead;
  return s;
}
const oddOf = (s: RunState): string | undefined => list.find((e) => e.id === s.event?.eventId)?.id;

describe('感染者のおかしな行動（GDD C109）', () => {
  it('6本。別々の場所に1本ずつある', () => {
    expect(list.map((e) => e.area).sort()).toEqual(['hospital', 'industrial', 'residential', 'school', 'shopping', 'station']);
  });

  it('探索で敵に会うはずの時の、一部だけがこの場面に代わる', () => {
    let odd = 0;
    let foe = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = walker(seed);
      s.areaExplores = { residential: 1 };
      const t = step(s, { type: 'explore' }, c);
      if (oddOf(t)) odd++;
      else if (t.combat || c.events.find((e) => e.id === t.event?.eventId)?.kind === 'shade') foe++;
    }
    expect(foe).toBeGreaterThan(0);
    // 敵に会うはずだった探索の、だいたい7割
    expect(odd / (odd + foe)).toBeGreaterThan(0.55);
    expect(odd / (odd + foe)).toBeLessThan(0.85);
  });

  it('場所を移った時には出ない', () => {
    for (let seed = 1; seed <= 60; seed++) expect(oddOf(step(walker(seed), { type: 'travel', to: 'shopping' }, c))).toBeUndefined();
  });

  it(`同じ話は1度だけ、1周に${ODD_MAX}本まで`, () => {
    const s = walker(1);
    expect(nextOdd(s, c)?.id).toBe('ev_odd_family');
    s.eventCounts['ev_odd_family'] = 1;
    expect(nextOdd(s, c)).toBeNull();
    s.locationId = 'school';
    expect(nextOdd(s, c)?.id).toBe('ev_odd_roll');
    s.eventCounts['ev_odd_home'] = 1;
    expect(nextOdd(s, c)).toBeNull();
    s.locationId = 'river';
    s.eventCounts = {};
    expect(nextOdd(s, c)).toBeNull();
  });

  it('どの選び方でも、戦いにならずに探索の画面へ戻る', () => {
    for (const ev of list)
      for (const ch of ev.nodes['start']!.choices)
        for (let seed = 1; seed <= 12; seed++) {
          let s = walker(seed, ev.area);
          startEvent(ctxOf(s), ev);
          s = step(s, { type: 'choose', choiceId: ch.id }, c);
          for (let i = 0; i < 10 && s.phase === 'event'; i++) {
            if (s.event?.result) s = step(s, { type: 'continue' }, c);
            else s = step(s, { type: 'choose', choiceId: ev.nodes[s.event!.nodeId]!.choices.at(-1)!.id }, c);
          }
          expect(s.combat ?? null).toBeNull();
          expect(['area', 'notice', 'result']).toContain(s.phase);
        }
  });

  it('夜は、ろうそくの明かりの文に変わる。ミオがいれば、ミオが話す', () => {
    const text = (id: string, clock: number, mio = false): string => {
      const s = walker(1, 'school', clock);
      if (mio) applyEffect(ctxOf(s), { type: 'recruit', companionId: 'mio' });
      startEvent(ctxOf(s), list.find((e) => e.id === id)!);
      return shownPages(s, c, list.find((e) => e.id === id)!.nodes['start']!.pages ?? []).map((p) => p.text).join('\n');
    };
    expect(text('ev_odd_family', 12 * 60)).not.toContain('ろうそく');
    expect(text('ev_odd_family', 23 * 60)).toContain('ろうそく');
    expect(text('ev_odd_roll', 12 * 60)).not.toContain('ミオ');
    expect(text('ev_odd_roll', 12 * 60, true)).toContain('藤田くん');
  });

  it('仲間にまかせて成功すると、続きの場面の物も受けとって、そこで終わる', () => {
    let won = 0;
    for (let seed = 1; seed <= 40 && !won; seed++) {
      let s = walker(seed, 'station');
      applyEffect(ctxOf(s), { type: 'recruit', companionId: 'ritsu' });
      startEvent(ctxOf(s), list.find((e) => e.id === 'ev_odd_roof')!);
      const had = s.materials['water'] ?? 0;
      s = step(s, { type: 'choose', choiceId: 'note', mateId: 'ritsu' }, c);
      if (!s.event?.result?.text.includes('成功')) continue;
      won++;
      expect(s.materials['water'] ?? 0).toBe(had + 1);
      s = step(s, { type: 'continue' }, c);
      expect(s.event ?? null).toBeNull();
    }
    expect(won).toBe(1);
  });
});
