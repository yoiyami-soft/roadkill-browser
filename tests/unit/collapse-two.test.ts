import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { applyEffect, escapeRoutes, eventWeight, step } from '../../src/core/engine';
import { raidWeights } from '../../src/core/raid';
import { Rng } from '../../src/core/rng';
import { evalCondition, type Ctx } from '../../src/core/rules';
import { shopLineup } from '../../src/core/shop';
import { pickArrival } from '../../src/core/story';
import type { RunState } from '../../src/core/types';
import { foundRun } from './fixtures';

/** 街の崩壊「市民の暴徒化」（WC05）と「橋の閉鎖」（WC12）（GDD C147） */
const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });

function shopping(seed = 5, falls: string[] = []): RunState {
  let s = foundRun(c, 'aoi', 'aoi_b', seed);
  s = step(s, { type: 'begin' }, c);
  while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
  return { ...s, locationId: 'shopping', phase: 'area', worldChanges: falls };
}
const enter = (s: RunState): RunState => step(s, { type: 'shop', action: 'enter' }, c);
const leave = (s: RunState): RunState => step(s, { type: 'shop', action: 'leave' }, c);

describe('崩壊の選ばれ方', () => {
  it('5回起きても、「大規模火災」と「橋の閉鎖」は両方は起きない。道は必ず1本残り、どちらの崩壊も出る', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const s = foundRun(c, 'aoi', 'aoi_b', seed);
      for (const q of s.quests) {
        s.currentQuestId = q.questId;
        applyEffect(ctxOf(s), { type: 'quest', action: 'complete', ending: 'normal' });
        s.notices = [];
      }
      expect(new Set(s.worldChanges).size).toBe(s.worldChanges.length);
      expect(s.worldChanges.includes('WC07') && s.worldChanges.includes('WC12')).toBe(false);
      expect(escapeRoutes(s, c).some((r) => r.open)).toBe(true);
      for (const id of s.worldChanges) seen.add(id);
    }
    expect([...seen].sort()).toEqual(c.worldChanges.map((w) => w.id).sort());
  });
  it('どの場所にも、着いた時の場面が1つずつある', () => {
    for (const loc of c.locations.filter((l) => l.arrivals?.length))
      for (const [id, name] of [['WC05', 'riot'], ['WC12', 'bridge']] as const) {
        const s = shopping(5, [id]);
        s.locationId = loc.id;
        s.arrivals = loc.arrivals!.filter((a) => !a.id.endsWith(`_${name}`)).map((a) => a.id);
        expect(pickArrival(s, c, loc)?.id).toMatch(new RegExp(`_${name}$`));
        s.worldChanges = [];
        expect(pickArrival(s, c, loc)).toBeNull();
      }
  });
});

describe('橋の閉鎖', () => {
  it('北橋から脱出できない。出来事「北橋の検問」も出なくなる', () => {
    const s = shopping(5, ['WC12']);
    expect(escapeRoutes(s, c).map((r) => [r.route.id, r.open])).toEqual([['south', true], ['north', false]]);
    const ev = c.events.find((e) => e.id === 'ev_riv_bridge')!;
    const open = (x: RunState): boolean => ev.conditions.every((k) => evalCondition(x, c, k));
    expect([open(s), open(shopping())]).toEqual([false, true]);
  });
});

describe('市民の暴徒化', () => {
  it('拠点を襲うのは、略奪者がいちばん多くなる。「警察機能の崩壊」と両方でも同じ', () => {
    for (const falls of [['WC05'], ['WC08', 'WC05']]) expect(raidWeights(shopping(5, falls), c)).toEqual({ echo: 25, human: 60, owner: 15, caller: 0 });
  });
  it('八木質店の品物が1つ減る。残りの並びは変わらない。災厄「涸れた街」なら5つ', () => {
    const was = shopLineup(shopping(), c);
    expect(shopLineup(shopping(5, ['WC05']), c)).toEqual(was.slice(0, 3));
    expect(shopLineup({ ...shopping(5, ['WC05']), calamityId: 'cal_dry' }, c)).toHaveLength(5);
  });
  it('八木さんは、わけを1度だけ話す。初めての客には、あいさつが先', () => {
    const t = c.shop.texts;
    const says = (s: RunState): string => s.lastResult!.text.split('\n\n')[0]!;
    const a = enter(shopping(5, ['WC05']));
    expect(says(a)).toBe(t.enter);
    const b = enter(leave(a));
    expect(says(b)).toBe(t.riot);
    expect(says(enter(leave(b)))).toBe(t.again);
    expect(says(enter(leave(enter(shopping()))))).toBe(t.again);
  });
  it('人間の出来事は2倍出やすい。「警察機能の崩壊」と両方でも2倍のまま', () => {
    const ev = c.events.find((e) => e.id === 'ev_hu_checkpoint')!;
    const w = (falls: string[]): number => eventWeight(shopping(5, falls), c, ev, false);
    expect([w(['WC05']), w(['WC08']), w(['WC05', 'WC08'])]).toEqual([2, 2, 2].map((x) => x * w([])));
  });
});
