import { describe, expect, it } from 'vitest';
import { recruit } from '../../src/core/companions';
import { CONTENT as c } from '../../src/core/content';
import { choiceAvailable, newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { carryOf, emptyMeta, mergeRun, parseMeta } from '../../src/core/meta';
import { meetOpen, moodOf, rolledMood } from '../../src/core/moods';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import { nodeText, shownPages } from '../../src/core/story';
import type { Command, Mood, RunState } from '../../src/core/types';

/** 仲間が周ごとに変わる（GDD C137・C141） */
const ALL = c.companions.map((x) => x.id);
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const run = (seed: number, known: string[] = ALL, who = 'aoi'): RunState =>
  newRun(c, who, c.characters.find((x) => x.id === who)!.traitSets[0]!.id, seed, { fragments: [], decoded: [], companions: known });
const seedOf = (id: string, mood: Mood): number => {
  for (let i = 1; i < 999; i++) if (rolledMood(i, c, id) === mood) return i;
  throw new Error('見つからない');
};
const scene = (id: string, mood?: 'no' | 'sick') => c.events.find((e) => e.companion === id && e.mood === mood)!;
/** その人の、その様子の場面を始めた状態 */
function meet(id: string, mood: 'no' | 'sick', known = ALL): RunState {
  const s = run(seedOf(id, mood), known);
  const ev = scene(id, mood);
  s.locationId = ev.area;
  s.notices = [];
  for (const m of ['food', 'water', 'cloth', 'battery']) s.materials[m] = 2;
  startEvent(ctxOf(s), ev);
  return s;
}
const choose = (s: RunState, choiceId: string): RunState => step(s, { type: 'choose', choiceId } as Command, c);

describe('だれが、どの様子か', () => {
  it('一度も仲間にしたことのない人は、必ず協力する（前の版のセーブも）', () => {
    for (let i = 0; i < 200; i++) for (const id of ALL) expect(moodOf(run(i, []), c, id)).toBe('yes');
    const old = run(seedOf('gen', 'sick'));
    expect(moodOf(old, c, 'gen')).toBe('sick');
    delete old.carry.companions;
    expect(moodOf(old, c, 'gen')).toBe('yes');
  });
  it('割合は、協力する60・協力しない20・感染している20。ミオは感染しない', () => {
    const n: Record<string, Record<Mood, number>> = {};
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const s = run(1);
      s.seed = i * 7919 + 13;
      for (const id of ALL) (n[id] ??= { yes: 0, no: 0, sick: 0 })[moodOf(s, c, id)]++;
    }
    for (const id of ALL) {
      expect(n[id]!.no / N, id).toBeGreaterThan(0.16);
      expect(n[id]!.no / N, id).toBeLessThan(0.24);
      if (id === 'mio') expect(n[id]!.sick).toBe(0);
      else {
        expect(n[id]!.sick / N, id).toBeGreaterThan(0.16);
        expect(n[id]!.sick / N, id).toBeLessThan(0.24);
      }
    }
  });
  it('1周に会うのは、協力しない人が1人、感染している人が1人まで。同じ人には1周に1回だけ', () => {
    let seed = 1;
    while (rolledMood(seed, c, 'gen') !== 'sick' || rolledMood(seed, c, 'kato') !== 'sick' || rolledMood(seed, c, 'ritsu') !== 'no') seed++;
    const s = run(seed);
    expect([moodOf(s, c, 'gen'), moodOf(s, c, 'kato'), moodOf(s, c, 'ritsu')]).toEqual(['sick', 'sick', 'no']);
    startEvent(ctxOf(s), scene('gen', 'sick'));
    expect([moodOf(s, c, 'kato'), moodOf(s, c, 'ritsu')]).toEqual(['yes', 'no']);
    for (const m of [undefined, 'no', 'sick'] as const) expect(meetOpen(s, c, scene('gen', m))).toBe(false);
  });
  it('席がいっぱいの時は、いつもの場面が出る。どの時も、1人に出る場面は1つだけ', () => {
    const s = run(seedOf('gen', 'sick'));
    const open = () => c.events.filter((e) => e.companion === 'gen' && meetOpen(s, c, e)).map((e) => e.mood ?? 'yes');
    expect(open()).toEqual(['sick']);
    recruit(ctxOf(s), 'mio');
    recruit(ctxOf(s), 'ritsu');
    expect(open()).toEqual(['yes']);
  });
  it('美穂の時の千鶴は、いつも最初から仲間', () => {
    const s = run(seedOf('chizuru', 'sick'), ALL, 'miho');
    expect(s.companions.map((x) => x.id)).toEqual(['chizuru']);
    expect(c.events.filter((e) => e.companion === 'chizuru' && meetOpen(s, c, e))).toEqual([]);
  });
  it('仲間にした人は、次の周へ引き継ぐ', () => {
    const s = run(3, []);
    recruit(ctxOf(s), 'gen');
    const meta = parseMeta(JSON.parse(JSON.stringify(mergeRun(emptyMeta(), s, c).meta)), c);
    expect(carryOf(meta).companions).toEqual(['gen']);
    expect(newRun(c, 'aoi', 'aoi_b', 4, carryOf(meta)).carry.companions).toEqual(['gen']);
  });
});

describe('協力しない', () => {
  for (const id of ALL)
    it(`${id}：何かをもらって別れる。仲間にはならず、戦いにもならない`, () => {
      const s = meet(id, 'no');
      for (const ch of visibleChoices(s, c)) {
        const t = choose(s, ch.id);
        expect(t.combat).toBeNull();
        expect(t.companions).toEqual([]);
        expect(ch.success.effects!.length).toBeGreaterThan(0);
        expect(step(t, { type: 'continue' }, c).phase).toBe('area');
      }
    });
});

describe('感染している', () => {
  for (const id of ALL.filter((x) => x !== 'mio'))
    it(`${id}：誘うと戦い、物を渡すか離れれば戦わない。倒すと遺品`, () => {
      const s = meet(id, 'sick');
      const last = scene(id).nodes['start']!.choices[2]!.id;
      expect(visibleChoices(s, c).map((x) => x.id)).toEqual(['invite', 'give', last]);
      expect(visibleChoices(s, c).every((x) => choiceAvailable(s, c, x))).toBe(true);
      for (const x of ['give', last]) {
        const t = choose(s, x);
        expect(t.combat).toBeNull();
        expect(t.companions).toEqual([]);
        expect(step(t, { type: 'continue' }, c).phase).toBe('area');
      }
      const def = c.companions.find((x) => x.id === id)!;
      let t = choose(s, 'invite');
      expect(t.event!.result!.face).toBe(id);
      expect(t.combat!.enemies.map((x) => x.enemyId)).toEqual([def.callerEnemyId]);
      t = step(t, { type: 'continue' }, c);
      expect(t.phase).toBe('combat');
      expect(parseSave(JSON.parse(JSON.stringify(wrapRun(t))), c).ok).toBe(true);
      t.player.hp = 99;
      for (let i = 0; i < 40 && t.phase === 'combat' && !t.combat!.over; i++) {
        t.combat!.enemies[0]!.hp = 1;
        t.player.hp = 30;
        t.player.mind = 20;
        t = step(t, { type: 'combatExecute', actions: [{ action: 'attack', target: t.combat!.enemies[0]!.uid }] }, c);
      }
      expect(t.combat!.over).toBeTruthy();
      expect([...t.inventory.map((x) => x.itemId), ...t.notices.map((x) => x.title)]).toContain(def.keepsakeItemId);
      expect(t.companions).toEqual([]);
    });
  it('名前は、主人公の名前になる。どの文にも { } が残らない', () => {
    for (const ev of c.events.filter((e) => e.mood)) {
      const s = meet(ev.companion!, ev.mood!);
      const outs = visibleChoices(s, c).map((ch) => choose(s, ch.id).event?.result?.text ?? '');
      const all = [...shownPages(s, c, ev.nodes['start']!.pages!).map((p) => p.text), nodeText(s, c), ...outs].join('');
      expect(all, ev.id).not.toMatch(/[{}]/);
      expect(all.includes('葵'), ev.id).toBe(ev.mood === 'sick');
    }
  });
});
