import { describe, expect, it } from 'vitest';
import { presentCompanions } from '../../src/core/companions';
import { CONTENT as c } from '../../src/core/content';
import { firstEvent, FRAGMENT_FROM, MEET_FROM, newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import type { EventDef, RunState } from '../../src/core/types';

/** 出る順番（GDD C110）・仲間の勧誘（C111）・作り直した文章（C112） */
const mates = c.events.filter((e) => e.companion && !e.mood);
const rewritten = c.events.filter((e) => e.companion || e.id === 'ev_comp_danger' || e.fragment || e.kind === 'escape' || /^ev_(hosp|hu|hw|ind|rain|res|riv|sch|shop|sta)_/.test(e.id));
/** 挿絵を求めない出来事：挿絵待ち（届いたら、ここから外す）と、仲間の様子（いつもの場面の挿絵のうち、文と合う物だけを使う。GDD C141） */
const noArt = (e: EventDef): boolean => e.id.startsWith('ev_none_') || !!e.mood;

const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });

/** 1つの場所で、探索できる状態 */
function inArea(area: string, seed = 1): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.phase = 'area';
  s.locationId = area;
  s.notices = [];
  return s;
}
function start(ev: EventDef, seed: number): RunState {
  const s = inArea(ev.area, seed);
  startEvent(ctxOf(s), ev);
  return s;
}

describe('探索で先に出る出来事の順番（GDD C110）', () => {
  const list = (area: string): EventDef[] => c.events.filter((e) => e.kind === 'random' && e.area === area && !e.odd && !e.tale && !e.march && !e.onTheWay && e.doubt !== 2);
  it(`仲間 → 真相の断片（${FRAGMENT_FROM}回目から、1周に1つ） → 夜だけ → 分からない人`, () => {
    const s = inArea('hospital');
    s.stats.explores = MEET_FROM;
    expect(firstEvent(s, c, list('hospital'))?.companion).toBe('sayuri');
    s.stats.explores = FRAGMENT_FROM;
    const rest = list('hospital').filter((e) => !e.companion);
    expect(firstEvent(s, c, rest)?.fragment).toBe('tf_delirium');
    s.eventCounts['ev_tf_order'] = 1;
    s.stats.explores = 5;
    expect(firstEvent(s, c, rest)?.nightOnly).toBe(true);
    expect(firstEvent(s, c, rest.filter((e) => !e.nightOnly))?.doubt).toBe(1);
  });
  it('探索の回数が偶数の時は、夜だけの出来事と分からない人は先に出ない（ふつうの出来事の番も残す）', () => {
    const s = inArea('hospital');
    s.eventCounts['ev_tf_order'] = 1;
    s.stats.explores = 6;
    expect(firstEvent(s, c, list('hospital').filter((e) => !e.companion))).toBeUndefined();
  });
});

describe('仲間の勧誘（GDD C111）', () => {
  it('仲間になる道は、魅力の判定に成功するか、物を渡すかの2つだけ', () => {
    expect(mates).toHaveLength(8);
    for (const ev of mates) {
      const joins = Object.values(ev.nodes).flatMap((n) => n.choices).filter((x) => x.success?.effects?.some((e) => e.type === 'recruit'));
      expect(joins.map((x) => x.kind).sort(), ev.id).toEqual(['check', 'locked']);
      expect(joins.every((x) => !x.failure?.next && !x.failure?.effects?.some((e) => e.type === 'recruit')), ev.id).toBe(true);
    }
  });
  it('誘って失敗したら、その場面は終わり、その周はもう会えない', () => {
    const seen = { ok: 0, ng: 0 };
    for (const ev of mates)
      for (let seed = 1; seed <= 12; seed++) {
        const s = start(ev, seed);
        const t = step(s, { type: 'choose', choiceId: 'invite' }, c);
        const joined = presentCompanions(t).length > 0;
        if (joined) seen.ok++;
        else {
          seen.ng++;
          expect(t.event?.next ?? null, ev.id).toBeNull();
          expect(t.eventCounts[ev.id]).toBe(ev.repeatPolicy.maxPerRun);
        }
      }
    expect(seen.ok).toBeGreaterThan(5);
    expect(seen.ng).toBeGreaterThan(5);
  });
  it('物を渡せば必ず仲間になり、素材が1つ減る。持っていなければ選べない', () => {
    for (const ev of mates) {
      const give = ev.nodes['start']!.choices.find((x) => x.id === 'give')!;
      const cond = give.lock!.condition;
      if (cond.type !== 'hasMaterial') throw new Error(ev.id);
      const s = start(ev, 3);
      s.materials = { [cond.materialId]: 2 };
      const t = step(s, { type: 'choose', choiceId: 'give' }, c);
      expect(presentCompanions(t).map((x) => x.id)).toEqual([ev.companion]);
      expect(t.materials[cond.materialId]).toBe(1);
      const none = start(ev, 3);
      none.materials = {};
      expect(visibleChoices(none, c).map((x) => x.id)).toContain('give');
      expect(() => step(none, { type: 'choose', choiceId: 'give' }, c)).toThrow();
    }
  });
});

describe('作り直した文章（GDD C112）', () => {
  it('挿絵が、どれも1回は使われ、選択肢の文にも必ず挿絵がある', () => {
    const used = new Set<string>();
    for (const ev of rewritten.filter((e) => !noArt(e)))
      for (const [id, n] of Object.entries(ev.nodes)) {
        expect(n.illust, `${ev.id}/${id}`).toBeTruthy();
        for (const x of [n.illust, ...(n.pages ?? []).map((p) => p.illust), ...n.choices.flatMap((ch) => [ch.success?.illust, ch.failure?.illust])]) if (x) used.add(x);
      }
    expect(used.size).toBe(36 + 11 + 12 + 10 + 11 + 12 + 13 + 14 + 14 + 20 + 10 + 4); // 最後の4枚は雨の真相（GDD C134）
  });
  it('どの文も1行19字・4行まで。地の文に「……」「——」がない', () => {
    expect(rewritten).toHaveLength(58 + 2 + 15); // 2つは雨の真相の断片（GDD C134）、15は仲間の様子（GDD C141）
    for (const ev of rewritten)
      for (const [id, n] of Object.entries(ev.nodes)) {
        const texts = [...(n.pages ?? []).map((p) => p.text), String(n.text), ...n.choices.flatMap((x) => [x.success?.text, x.failure?.text, ...Object.values(x.mates ?? {}).flatMap((m) => [m.success, m.failure])])].filter((x): x is string => !!x);
        for (const t of texts) {
          const rows = t.replaceAll('{player}', '名前').split('\n');
          expect(rows.length, `${ev.id}/${id}: ${t}`).toBeLessThanOrEqual(4);
          for (const r of rows) expect(r.length, `${ev.id}/${id}: ${r}`).toBeLessThanOrEqual(19);
          expect(t.replace(/「[^」]*」|『[^』]*』/g, ''), `${ev.id}/${id}`).not.toMatch(/…|——|あなた/);
        }
      }
  });
  it('最初の場面には、めくるページがある', () => {
    for (const ev of rewritten) expect(ev.nodes['start']!.pages?.length ?? 0, ev.id).toBeGreaterThanOrEqual(2);
  });
});
