import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { recruit } from '../../src/core/companions';
import { newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { incidentOf, incidents, MARCH_FROM, MARCH_GAP, nextMarch } from '../../src/core/march';
import { carryOf, emptyMeta, mergeRun, parseMeta } from '../../src/core/meta';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import { areaText } from '../../src/core/story';
import type { Command, RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });

/** 住宅街にいて、これから拠点へ帰る状態。この周の事件は「さがしています」 */
function walker(seed: number): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.incident = 'posters';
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
  Object.assign(s.eventCounts, { ev_posters_1: 1, ev_posters_2: 1 });
  delete s.march;
  return nextMarch(s, c)?.id;
};

describe('1周に1件の事件（GDD C145）', () => {
  it('どの事件も出る。前の周と同じ物は出ない。ほかの抽選は変わらない', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const a = newRun(c, 'aoi', 'aoi_a', seed * 7919);
      const id = incidentOf(a);
      seen.add(id);
      const b = newRun(c, 'aoi', 'aoi_a', seed * 7919, { fragments: [], decoded: [], incident: id });
      expect(incidentOf(b)).not.toBe(id);
      expect({ ...b, incident: id }).toEqual(a);
    }
    expect([...seen].sort()).toEqual(incidents(c).sort());
  });

  it('周回の記録に残り、次の周へ引き継ぐ。前の版のセーブは「行進」のまま続く', () => {
    const s = newRun(c, 'aoi', 'aoi_a', 1);
    s.incident = 'posters';
    const m = mergeRun(emptyMeta(), s, c).meta;
    expect(carryOf(m).incident).toBe('posters');
    expect(parseMeta(JSON.parse(JSON.stringify(m)), c).incident).toBe('posters');
    expect(parseMeta({ ...m, incident: 'nazo' }, c).incident).toBeNull();
    const load = (run: object) => parseSave(JSON.parse(JSON.stringify({ ...wrapRun(s), run })), c);
    const { incident: _incident, ...old } = s;
    const r = load(old);
    expect(r.ok && incidentOf(r.save.run)).toBe('walk');
    expect(load({ ...s, incident: 'nazo' }).ok).toBe(false);
  });

  it('その周の事件だけに会う', () => {
    for (const id of incidents(c)) {
      const s = walker(1);
      s.incident = id;
      for (let i = 1; i <= 3; i++) {
        const ev = nextMarch(s, c)!;
        expect([ev.incident, ev.march]).toEqual([id, i]);
        s.eventCounts[ev.id] = 1;
        s.march = { at: s.clock, with: [] };
        expect(nextMarch(s, c)).toBeNull();
        s.clock += MARCH_GAP;
      }
      expect(nextMarch(s, c)).toBeNull();
    }
  });
});

describe('事件「さがしています」（GDD C145）', () => {
  it('拠点へ帰る道で会う', () => {
    const met = Array.from({ length: 20 }, (_, i) => step(walker(i + 1), { type: 'travel', to: 'base' }, c).event?.eventId);
    expect(met.filter((x) => x === 'ev_posters_1').length).toBeGreaterThan(12);
    expect(met).not.toContain('ev_march_1');
  });

  it('1回目か2回目に助けると、3回目は二人が会える。助けないと、弟が感染している', () => {
    const one = start(walker(1), 'ev_posters_1');
    const t = one.clock;
    const led = step(one, choose('guide'), c);
    expect(led.clock - t).toBe(30);
    expect(third(led)).toBe('ev_posters_3');
    expect(third(pick(one, choose('write'), true))).toBe('ev_posters_3');
    expect(third(pick(one, choose('write'), false))).toBe('ev_posters_3b');
    expect(third(step(one, choose('leave'), c))).toBe('ev_posters_3b');
    const two = start(walker(1), 'ev_posters_2');
    for (const id of ['circle', 'tell']) {
      expect(third(pick(two, choose(id), true))).toBe('ev_posters_3');
      expect(third(pick(two, choose(id), false))).toBe('ev_posters_3b');
    }
  });

  it('二人が会えたあと、貼り紙をはがすのを手伝うと、もう1つ場面が続く', () => {
    const s = start(walker(1), 'ev_posters_3');
    const tape = step(s, choose('tape'), c);
    expect(tape.materials['tape']).toBe((s.materials['tape'] ?? 0) + 2);
    expect(step(tape, { type: 'continue' }, c).phase).toBe('hub');
    let on = step(step(s, choose('peel'), c), { type: 'continue' }, c);
    expect([on.phase, on.event?.nodeId]).toEqual(['event', 'after']);
    on = step(step(on, choose('trace'), c), { type: 'continue' }, c);
    expect(on.phase).toBe('hub');
  });

  it('兄が笑えると、つづきがある。加藤にまかせた時も同じ。テープがあれば、二枚をつなげる', () => {
    const s = start(walker(1), 'ev_posters_3b');
    const lost = step(pick(s, choose('smile'), false), { type: 'continue' }, c);
    expect([lost.phase, lost.flags['posters_done']]).toEqual(['hub', undefined]);
    const mate = structuredClone(s);
    recruit(ctxOf(mate), 'kato');
    const kato = pick(mate, { type: 'choose', choiceId: 'smile', mateId: 'kato' } as Command, true, (r) => !!r.flags['posters_done']);
    expect(kato.lastResult?.text ?? kato.event?.result?.text).toContain('だれが撮った');
    for (const r of [pick(s, choose('smile'), true), kato]) {
      const on = step(r, { type: 'continue' }, c);
      expect([on.flags['posters_done'], on.event?.nodeId]).toEqual([true, 'after']);
      on.materials = {};
      expect(() => step(on, choose('join'), c)).toThrow();
      on.materials = { tape: 1 };
      expect(visibleChoices(on, c).map((x) => x.id)).toEqual(['join', 'leave']);
      const end = step(on, choose('join'), c);
      expect(end.materials['tape'] ?? 0).toBe(0);
      expect(step(end, { type: 'continue' }, c).phase).toBe('hub');
    }
  });

  it('1回目のあとに、加藤が話す。ニュースには、会う前に1度だけ前ぶれが出る。場所の描写にも1行付く', () => {
    const s = walker(1);
    recruit(ctxOf(s), 'kato');
    s.eventCounts['ev_posters_1'] = 1;
    s.march = { at: s.clock, with: ['kato'] };
    let said = false;
    for (let i = 1; i <= 20 && !said; i++) {
      let r = step({ ...structuredClone(s), phase: 'hub', locationId: 'base', rng: new Rng(i).toState() }, { type: 'travel', to: 'residential' }, c);
      if (r.phase === 'area' && r.arriving) r = step(r, { type: 'arrive' }, c);
      said = r.notices.some((n) => n.who === 'kato' && n.text.includes('二枚来ていた'));
    }
    expect(said).toBe(true);
    const count = (text: string): number => Array.from({ length: 60 }, (_, i) => areaText({ ...s, clock: s.clock + i * 7 }, c, c.locations.find((l) => l.id === 'shopping')!)).filter((x) => x.includes(text)).length;
    expect(count('同じ顔が笑っている')).toBeGreaterThan(5);
    expect(count('足音がしている')).toBe(0);
    const news = (x: RunState): RunState => step({ ...x, phase: 'hub', locationId: 'base', lastResult: null, notices: [] }, { type: 'baseAction', action: 'news' }, c);
    const a = news(walker(1));
    expect(a.lastResult?.text).toContain('二枚とも、同じ顔だった');
    expect(news(a).lastResult?.text).not.toContain('二枚とも、同じ顔だった');
  });
});
