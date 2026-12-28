import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { DOUBT_GAP, doubtOpen, nextDoubt } from '../../src/core/doubt';
import { newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { shownPages } from '../../src/core/story';
import type { RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const firsts = c.events.filter((e) => e.doubt === 1);
const afters = c.events.filter((e) => e.doubt === 2);
const STATES = ['calm', 'early', 'gone'] as const;
type Who = (typeof STATES)[number];

/** 住宅街にいる状態 */
function walker(seed: number): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.phase = 'area';
  s.locationId = 'residential';
  s.notices = [];
  s.clock = 12 * 60;
  s.arrivals = ['res_first'];
  s.materials['water'] = 2;
  for (const q of s.quests) delete q.lead;
  return s;
}
/** 女に会ったところ（状態を決めておく） */
function met(who: Who, seed = 1): RunState {
  const s = walker(seed);
  startEvent(ctxOf(s), firsts[0]!);
  s.event!.hidden['who'] = who;
  return s;
}
const choose = (s: RunState, id: string): RunState => step(s, { type: 'choose', choiceId: id }, c);
const on = (s: RunState): RunState => step(s, { type: 'continue' }, c);
const shown = (s: RunState): string[] => visibleChoices(s, c).map((x) => x.id);
/** 2つ確かめて、決める場面まで進む */
const decide = (who: Who): RunState => on(choose(on(choose(met(who), 'who')), 'time'));

describe('正常か感染者か分からない人（GDD C107）', () => {
  it('住宅街を探索して敵に会わなければ、ほかの出来事より先に出る。1周に1本まで', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = step(walker(seed), { type: 'explore' }, c);
      const ev = c.events.find((e) => e.id === s.event?.eventId);
      expect(ev?.doubt).not.toBe(2);
      if (ev?.doubt !== 1) {
        // 影・仲間の出来事のほかに、ふだんの出来事が先に出ることはない
        if (ev) expect(ev.kind === 'shade' || !!ev.companion).toBe(true);
        continue;
      }
      seen++;
      expect(s.doubt?.at).toBe(s.clock);
      expect(doubtOpen(s, c)).toBe(false);
    }
    expect(seen).toBeGreaterThan(10);
    const again = walker(1);
    again.eventCounts['ev_doubt_bus'] = 1;
    for (let i = 1; i <= 40; i++) {
      again.rng = new Rng(i).toState();
      expect(step(again, { type: 'explore' }, c).event?.eventId).not.toBe('ev_doubt_bus');
    }
  });

  it('3つの状態が、どれも出る', () => {
    const got = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = walker(1);
      startEvent({ ...ctxOf(s), rng: new Rng(seed) }, firsts[0]!);
      got.add(s.event!.hidden['who']!);
    }
    expect([...got].sort()).toEqual([...STATES].sort());
  });

  it('はじまりのページと、別れる時の文は、どの状態でも同じ（分からないまま別れる）', () => {
    const intro = STATES.map((w) => { const s = met(w); return JSON.stringify(shownPages(s, c, firsts[0]!.nodes['start']!.pages!)); });
    expect(new Set(intro).size).toBe(1);
    const bye = STATES.map((w) => choose(decide(w), 'leave').event?.result?.text);
    expect(new Set(bye).size).toBe(1);
  });

  it('2つまで確かめられる。確かめたものは、2回目には出ない', () => {
    let s = met('early');
    expect(shown(s)).toEqual(['who', 'time', 'hand']);
    s = on(choose(s, 'time'));
    expect(shown(s)).toEqual(['who', 'hand']);
    s = on(choose(s, 'who'));
    expect(s.event?.nodeId).toBe('decide');
    expect(shown(s)).toEqual(['pull', 'water', 'leave']);
  });

  it('状態としたことで、続きが決まる', () => {
    const want: Record<Who, Record<string, string>> = {
      calm: { pull: 'meet', water: 'meet', leave: 'bag' },
      early: { pull: 'walk', water: 'told', leave: 'walk' },
      gone: { pull: 'walk', water: 'walk', leave: 'walk' },
    };
    for (const who of STATES)
      for (const [act, end] of Object.entries(want[who])) {
        let s = decide(who);
        s.player.hp = 20;
        s = choose(s, act);
        // 続きのページがあれば、終わりまで進む
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(nextDoubt(s, c)).toBeNull();
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_bus_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });

  it('続きは2時間後から、移動して何も起きなければ会う。1度だけ', () => {
    let area = 0;
    let home = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = walker(seed);
      s.eventCounts['ev_doubt_bus'] = 1;
      s.flags['doubt_bus_bag'] = true;
      s.doubt = { at: s.clock - DOUBT_GAP };
      const a = step(s, { type: 'travel', to: 'shopping' }, c);
      if (a.event?.eventId === 'ev_doubt_bus_bag') area++;
      const b = step(s, { type: 'travel', to: 'base' }, c);
      if (b.event?.eventId === 'ev_doubt_bus_bag') home++;
      const early = structuredClone(s);
      early.doubt = { at: s.clock };
      expect(step(early, { type: 'travel', to: 'base' }, c).event?.eventId).not.toBe('ev_doubt_bus_bag');
      const twice = structuredClone(s);
      twice.eventCounts['ev_doubt_bus_bag'] = 1;
      expect(nextDoubt(twice, c)).toBeNull();
    }
    expect(area).toBeGreaterThan(5);
    expect(home).toBeGreaterThan(20);
  });

  it('前の版のセーブ（doubt がない）でも、続きは出ない', () => {
    const s = walker(1);
    s.flags['doubt_bus_bag'] = true;
    expect(nextDoubt(s, c)).toBeNull();
  });
});
