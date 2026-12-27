import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { applyEffect, newRun, startEvent, step, STREET_MAX, streetEvents } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import type { RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const list = c.events.filter((e) => e.onTheWay);
const NOON = 12 * 60;

/** 住宅街にいて、これから商店街へ移る状態 */
function walker(seed: number, clock = NOON): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.phase = 'area';
  s.locationId = 'residential';
  s.notices = [];
  s.clock = clock;
  s.arrivals = ['res_first'];
  for (const q of s.quests) delete q.lead;
  return s;
}
const go = (s: RunState): RunState => step(s, { type: 'travel', to: 'shopping' }, c);
const street = (s: RunState): string | undefined => list.find((e) => e.id === s.event?.eventId)?.id;
const ids = (s: RunState): string[] => streetEvents(s, c).map((e) => e.id.replace('ev_any_', ''));

describe('どこでも起きる街の出来事（GDD C105）', () => {
  it('8本ある', () => expect(list).toHaveLength(8));

  it('場所を移った時に出る。最初の移動では出ない', () => {
    let met = 0;
    for (let seed = 1; seed <= 60; seed++) {
      if (street(go(walker(seed)))) met++;
      const first = walker(seed);
      first.arrivals = [];
      expect(street(go(first))).toBeUndefined();
    }
    // 敵に会わなかった移動の、だいたい半分
    expect(met).toBeGreaterThan(12);
    expect(met).toBeLessThan(40);
  });

  it('探索では出ない', () => {
    for (let seed = 1; seed <= 60; seed++) expect(street(step(walker(seed), { type: 'explore' }, c))).toBeUndefined();
  });

  it(`1周に${STREET_MAX}回まで。同じ話は1度だけ`, () => {
    const s = walker(1);
    s.eventCounts['ev_any_clock117'] = 1;
    expect(ids(s)).not.toContain('clock117');
    expect(ids(s).length).toBeGreaterThan(0);
    s.eventCounts['ev_any_announce'] = 1;
    expect(ids(s)).toEqual([]);
  });

  it('時間と街の崩壊で、出る話が変わる', () => {
    const at = (h: number, wc: string[] = []): string[] => {
      const s = walker(1, h * 60);
      s.worldChanges = wc;
      return ids(s).sort();
    };
    expect(at(12)).toEqual(['announce', 'campaign', 'clock117']);
    expect(at(7)).toEqual(['announce', 'campaign', 'clock117', 'garbage']);
    expect(at(17)).toEqual(['announce', 'campaign', 'chime', 'clock117']);
    expect(at(22)).toEqual(['clock117', 'searchlight']);
    expect(at(22, ['WC01'])).toEqual(['clock117', 'minute', 'searchlight']);
    // 報道停止のあとは、防災無線も黙っている
    expect(at(12, ['WC04', 'WC07'])).toEqual(['ash', 'campaign', 'clock117']);
  });

  it('終わると、着いた時の場面に続く。移動の変化も残っている', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60 && seen < 5; seed++) {
      let s = go(walker(seed));
      if (!street(s)) continue;
      seen++;
      expect(s.locationId).toBe('shopping');
      expect(s.arriving).toBeTruthy();
      s = step(s, { type: 'choose', choiceId: c.events.find((e) => e.id === s.event!.eventId)!.nodes['start']!.choices.at(-1)!.id }, c);
      s = step(s, { type: 'continue' }, c);
      expect(s.phase).toBe('area');
      expect(s.arriving).toBeTruthy();
    }
    expect(seen).toBe(5);
  });

  it('ごみの日：いらない物を渡すと、別の物がもらえる。持っていなければ選べない', () => {
    const s = walker(1, 7 * 60);
    startEvent(ctxOf(s), list.find((e) => e.id === 'ev_any_garbage')!);
    s.materials = {};
    expect(() => step(s, { type: 'choose', choiceId: 'bottle' }, c)).toThrow();
    applyEffect(ctxOf(s), { type: 'material', materialId: 'bottle', qty: 1 });
    const t = step(s, { type: 'choose', choiceId: 'bottle' }, c);
    expect([t.materials['bottle'] ?? 0, t.materials['medicine']]).toEqual([0, 2]);
  });
});
