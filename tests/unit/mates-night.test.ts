import { describe, expect, it } from 'vitest';
import { ASK_REFUSE_FEAR, ENTRUST_FEAR, ENTRUST_TRUST, entrustOptions, entrustPercent } from '../../src/core/companions';
import { applyEffect, MEET_FROM, newRun, NIGHT_MAX, nightOpen, startEvent, step, visibleChoices } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { type Ctx, isNight } from '../../src/core/rules';
import type { RunState } from '../../src/core/types';
import { choiceTiles } from '../../src/ui/tiles';
import { CALM_CONTENT } from './fixtures';

const c = CALM_CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });

/** 1つの場所で、探索できる状態。活路の発生と、着いた時の場面はなくしておく */
function area(id: string, seed = 1, mate?: string): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.phase = 'area';
  s.locationId = id;
  s.notices = [];
  for (const q of s.quests) delete q.lead;
  if (mate) applyEffect(ctxOf(s), { type: 'recruit', companionId: mate });
  return s;
}
function event(id: string, seed: number, mate: string): RunState {
  const ev = c.events.find((e) => e.id === id)!;
  const s = area(ev.area === '*' ? 'residential' : ev.area, seed, mate);
  startEvent(ctxOf(s), ev);
  return s;
}
const night = 22 * 60;

describe('仲間に必ず会える（GDD C101）', () => {
  it(`まだだれとも会っていなければ、${MEET_FROM}回目の探索から、その場所の仲間の出来事が先に出る`, () => {
    let met = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = area('school', seed);
      s.stats.explores = MEET_FROM - 1;
      const t = step(s, { type: 'explore' }, c);
      const ev = c.events.find((e) => e.id === t.event?.eventId);
      // 敵との遭遇（影）のほうが先
      if (t.combat || ev?.kind === 'shade') continue;
      expect(ev?.companion).toBe('mio');
      met++;
    }
    expect(met).toBeGreaterThan(5);
  });
  it('（ホームセンターのほかは）どの場所にも、仲間の出来事が1つある', () => {
    for (const l of c.locations.filter((x) => x.kind === 'area' && !x.deep)) expect(c.events.filter((e) => e.companion && !e.mood && e.area === l.id).length, l.id).toBe(1);
  });
});

describe('〇〇にまかせる（GDD C101）', () => {
  it('成功すれば自分で成功した時と同じ物、失敗しても自分はけがをしない', () => {
    const seen = { success: 0, failure: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const s = event('ev_hurt_trap', seed, 'gen');
      const st = s.companions[0]!;
      const t = step(s, { type: 'choose', choiceId: 'cross', mateId: 'gen' }, c);
      const after = t.companions[0]!;
      const ok = t.event!.result!.text.startsWith('［源さんにまかせた：成功］');
      const text = c.events.find((e) => e.id === 'ev_hurt_trap')!.nodes['start']!.choices.find((x) => x.id === 'cross')!.mates!['gen']!;
      expect(t.event!.result!.text).toContain(ok ? text.success : text.failure);
      expect(after.fear).toBe(st.fear + ENTRUST_FEAR[ok ? 'success' : 'failure']);
      expect(after.trust).toBe(st.trust + (ok ? ENTRUST_TRUST : 0));
      expect((t.materials['food'] ?? 0) - (s.materials['food'] ?? 0)).toBe(ok ? 3 : 0);
      expect(t.player.conditions).toEqual(s.player.conditions);
      expect([t.player.hp, t.player.mind]).toEqual([s.player.hp, s.player.mind]);
      expect(t.lastRoll).toBeUndefined();
      seen[ok ? 'success' : 'failure']++;
    }
    expect(seen.success).toBeGreaterThan(20);
    expect(seen.failure).toBeGreaterThan(8);
  });
  it('得意な判定は戦闘で頼む時と同じ成功率。ほかの判定は低い', () => {
    const s = event('ev_hurt_trap', 1, 'gen');
    const st = s.companions[0]!;
    expect(entrustPercent(st, true)).toBe(Math.min(90, st.trust + 30));
    expect(entrustPercent(st, false)).toBe(Math.min(70, st.trust + 10));
    expect(entrustOptions(s, c, visibleChoices(s, c))[0]!.percent).toBe(entrustPercent(st, true));
    const o = event('ev_hurt_trap', 1, 'otsuka');
    expect(entrustOptions(o, c, visibleChoices(o, c))[0]!.percent).toBe(entrustPercent(o.companions[0]!, false));
  });
  it('1人1回。拠点に戻ると、また頼める', () => {
    let s = step(event('ev_hurt_trap', 1, 'gen'), { type: 'choose', choiceId: 'cross', mateId: 'gen' }, c);
    expect(s.companions[0]!.entrusted).toBe(true);
    s = step(s, { type: 'continue' }, c);
    startEvent(ctxOf(s), c.events.find((e) => e.id === 'ev_riv_bridge')!);
    expect(entrustOptions(s, c, visibleChoices(s, c))[0]!.ok).toBe(false);
    expect(() => step(s, { type: 'choose', choiceId: 'listen', mateId: 'gen' }, c)).toThrow();
    const home = structuredClone(s);
    Object.assign(home, { phase: 'hub', locationId: 'base', event: null });
    expect(step(home, { type: 'talk', companionId: 'gen' }, c).companions[0]!.entrusted).toBeUndefined();
  });
  it(`恐怖${ASK_REFUSE_FEAR}以上なら、首を横にふる。傷を負った仲間には頼まない`, () => {
    const s = event('ev_hurt_trap', 1, 'gen');
    s.companions[0]!.fear = ASK_REFUSE_FEAR;
    expect(choiceTiles(s, c).find((t) => t.who === 'gen')).toMatchObject({ disabled: true, sub: ['怖がって、首を横にふる'] });
    s.companions[0]!.status = 'bitten';
    expect(choiceTiles(s, c).some((t) => t.who)).toBe(false);
  });
  it('どの出来事でも、仲間が2人いても、タイルは5つまで。文は空にならない', () => {
    const texts: string[] = [];
    for (const ev of c.events.filter((e) => e.kind === 'random' && !e.companion)) {
      const s = event(ev.id, 3, 'gen');
      applyEffect(ctxOf(s), { type: 'recruit', companionId: 'kato' });
      for (const nodeId of Object.keys(ev.nodes)) {
        s.event!.nodeId = nodeId;
        const opts = entrustOptions(s, c, visibleChoices(s, c));
        expect(choiceTiles(s, c).length, `${ev.id}/${nodeId}`).toBeLessThanOrEqual(5);
        for (const x of opts) {
          expect(x.text.success.length * x.text.failure.length, ev.id).toBeGreaterThan(0);
          texts.push(x.text.success);
        }
        if (visibleChoices(s, c).some((x) => x.alone)) expect(opts.every((x) => !x.ch.alone)).toBe(true);
      }
    }
    expect(texts.length).toBeGreaterThan(60);
  });
  it('活路と、仲間が加わる場面には出ない', () => {
    for (const ev of c.events.filter((e) => e.kind !== 'random' || e.companion)) {
      const s = event(ev.id, 2, ev.companion === 'gen' ? 'kato' : 'gen');
      expect(entrustOptions(s, c, visibleChoices(s, c)), ev.id).toEqual([]);
    }
  });
});

describe('仲間の一言（GDD C101）', () => {
  it('仲間と来るのが初めての場所で、1回だけ話す', () => {
    let s = area('residential', 5, 'gen');
    s.clock = 10 * 60;
    s.arrivals = c.locations.flatMap((l) => (l.arrivals ?? []).map((a) => a.id));
    let said = 0;
    for (let i = 0; i < 8 && s.phase !== 'result'; i++) {
      s.phase = 'area';
      s.combat = null;
      s.event = null;
      s.notices = [];
      s = step(s, { type: 'travel', to: s.locationId === 'shopping' ? 'residential' : 'shopping' }, c);
      if (s.notices.some((n) => n.who === 'gen' && n.text === c.voices['gen']!.arrive['shopping'])) said++;
    }
    expect(said).toBe(1);
  });
  it('着いた時の場面があれば、読み終わってから話す。話した後は、探索の画面に戻る', () => {
    let s = area('residential', 1, 'chizuru');
    s.clock = 10 * 60;
    for (let seed = 1; ; seed++) {
      const t = step({ ...s, rng: new Rng(seed).toState() }, { type: 'travel', to: 'shopping' }, c);
      if (t.phase === 'area' && t.arriving) {
        s = t;
        break;
      }
    }
    expect(s.notices).toEqual([]);
    s = step(s, { type: 'arrive' }, c);
    expect(s.phase).toBe('notice');
    expect(s.notices[0]).toMatchObject({ who: 'chizuru', text: c.voices['chizuru']!.arrive['shopping'] });
    s = step(s, { type: 'ackNotice' }, c);
    expect(s.phase).toBe('area');
    expect(s.lastResult?.text).toBeTruthy();
  });
  it('けがをした出来事のあとは、けがの一言。まかせた時と、恐怖が高い時は話さない', () => {
    const run = (fear: number, mateId?: string): string[] => {
      const out: string[] = [];
      for (let seed = 1; seed <= 40; seed++) {
        const s = event('ev_hurt_trap', seed, 'gen');
        s.clock = 10 * 60;
        s.companions[0]!.fear = fear;
        const t = step(step(s, { type: 'choose', choiceId: 'cross', ...(mateId ? { mateId } : {}) }, c), { type: 'continue' }, c);
        out.push(t.player.conditions.length > s.player.conditions.length ? 'けが' : '無事', t.notices.find((n) => n.who)?.text ?? '');
      }
      return out;
    };
    const v = c.voices['gen']!.after;
    const out = run(20);
    for (let i = 0; i < out.length; i += 2) expect(out[i + 1]).toBe(out[i] === 'けが' ? v.hurt : v.success);
    expect(out).toContain('けが');
    expect(run(80).filter((_, i) => i % 2).join('')).toBe('');
    expect(run(20, 'gen').filter((_, i) => i % 2).join('')).toBe('');
  });
});

describe('夜だけの出来事（GDD C102）', () => {
  const list = c.events.filter((e) => e.nightOnly);
  it('8か所に1本ずつ', () => {
    expect(list.map((e) => e.area).sort()).toEqual(c.locations.filter((l) => l.kind === 'area' && !l.deep).map((l) => l.id).sort());
  });
  it('夜の探索では先に出て、昼には出ない。1周に2回まで', () => {
    let hits = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = area('river', seed, 'gen');
      s.clock = night;
      expect(isNight(s.clock)).toBe(true);
      const t = step(s, { type: 'explore' }, c);
      const ev = c.events.find((e) => e.id === t.event?.eventId);
      if (!t.combat && ev?.kind !== 'shade') {
        expect(ev?.id).toBe('ev_night_light');
        hits++;
      }
      s.clock = 10 * 60;
      expect(step(s, { type: 'explore' }, c).event?.eventId ?? '').not.toContain('ev_night_');
      s.clock = night;
      for (const e of list.filter((x) => x.area !== 'river').slice(0, NIGHT_MAX)) s.eventCounts[e.id] = 1;
      expect(nightOpen(s, c)).toBe(false);
      expect(step(s, { type: 'explore' }, c).event?.eventId ?? '').not.toContain('ev_night_');
    }
    expect(hits).toBeGreaterThan(5);
  });
});
