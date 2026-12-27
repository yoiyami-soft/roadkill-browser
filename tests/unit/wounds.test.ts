import { describe, expect, it } from 'vitest';
import { actionAp, startCombat, threats, useItemEffect } from '../../src/core/combat';
import { byId, CONTENT } from '../../src/core/content';
import { step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { addCondition, cureText, type Ctx, hasCondition } from '../../src/core/rules';
import type { CombatAction, IntentKind, RunState } from '../../src/core/types';
import { foundRun } from './fixtures';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: new Rng(1), changes: [] });
const ALL = ['leg_cut', 'arm_bruise', 'rib_crack', 'finger_fracture', 'sprain', 'bleeding', 'burn', 'tinnitus', 'nightmare', 'trembling'];

function fight(id: string, seed: number, intent: IntentKind, edit?: (s: RunState) => void): RunState {
  let s = step(foundRun(c, 'aoi', 'aoi_a', seed), { type: 'begin' }, c);
  while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
  startCombat({ s, c, rng: new Rng(seed), changes: [] }, { enemies: [id], start: 'normal' });
  s.phase = 'combat';
  s.player.hp = 99;
  s.player.mind = s.player.mindMax = 40;
  s.player.conditions = [];
  s.combat!.restrained = false;
  const e = s.combat!.enemies[0]!;
  e.intent = intent;
  e.stun = 0;
  delete e.heavy;
  edit?.(s);
  return s;
}
const turn = (s: RunState, actions: CombatAction[] = []): RunState => step(s, { type: 'combatExecute', actions }, c);
const rate = (id: string, cond: string, intent: IntentKind, n: number, edit?: (s: RunState) => void, actions: CombatAction[] = []): number => {
  let k = 0;
  for (let seed = 1; seed <= n; seed++) if (hasCondition(turn(fight(id, seed, intent, edit), actions), cond)) k++;
  return k / n;
};

describe('戦いで負うけが（GDD C99）', () => {
  it('決めたきっかけで、語りと効き目の知らせといっしょに付く', () => {
    let hit = 0;
    for (let seed = 1; seed < 60; seed++) {
      const s = turn(fight('HU02', seed, 'bite'));
      const log = s.combat!.roundLog.join('\n');
      expect(log.includes('（腕の打撲：攻撃の命中−1）')).toBe(hasCondition(s, 'arm_bruise'));
      expect(log.includes('木刀のせいで')).toBe(hasCondition(s, 'arm_bruise'));
      if (hasCondition(s, 'arm_bruise')) hit++;
    }
    expect(hit).toBeGreaterThan(3);
    expect(hit).toBeLessThan(25);
  });

  it('構えていれば、攻撃と大きな一撃ではけがをしない', () => {
    const heavy = (s: RunState): void => void (s.combat!.enemies[0]!.heavy = true);
    expect(rate('EN12', 'rib_crack', 'bite', 60, heavy)).toBeGreaterThan(0.3);
    expect(rate('EN12', 'rib_crack', 'bite', 60)).toBe(0);
    expect(rate('EN12', 'rib_crack', 'bite', 60, heavy, [{ action: 'guard' }])).toBe(0);
    expect(rate('HU01', 'arm_bruise', 'bite', 60, undefined, [{ action: 'guard' }])).toBe(0);
  });

  it('叫び手の耳鳴りは、喉を打てば止まる', () => {
    expect(rate('EN11', 'tinnitus', 'echo', 80)).toBeGreaterThan(0);
    expect(rate('EN11', 'tinnitus', 'echo', 80, (s) => void (s.combat!.enemies[0]!.silenced = true))).toBe(0);
  });

  it('敵の欄に、受けるおそれのある状態を出す。もう付いているものは出さない', () => {
    const s = fight('EN11', 1, 'echo');
    const e = s.combat!.enemies[0]!;
    expect(threats(s, c, e)).toBe('悪夢（声）・耳鳴り（叫び）');
    addCondition(ctxOf(s), 'nightmare');
    expect(threats(s, c, e)).toBe('耳鳴り（叫び）');
    e.silenced = true;
    expect(threats(s, c, e)).toBe('');
    expect(threats(fight('EN01', 1, 'bite'), c, fight('EN01', 1, 'bite').combat!.enemies[0]!)).toBe('');
  });

  it('指の骨折：攻撃と強攻撃のAPが1多くかかる。ほかの行動は変わらない', () => {
    const s = fight('EN01', 1, 'bite');
    const before = (['attack', 'strong', 'guard', 'aim'] as const).map((a) => actionAp(s, c, a));
    addCondition(ctxOf(s), 'finger_fracture');
    expect((['attack', 'strong', 'guard', 'aim'] as const).map((a) => actionAp(s, c, a))).toEqual([before[0]! + 1, before[1]! + 1, before[2], before[3]]);
  });

  it('医療キットで骨のけがも治る。治し方の文は、道具のデータから出す', () => {
    const kit = c.items.find((i) => i.name === '医療キット')!;
    const s = fight('EN01', 1, 'bite');
    for (const id of ['rib_crack', 'finger_fracture', 'burn']) addCondition(ctxOf(s), id);
    useItemEffect(ctxOf(s), kit.id);
    expect(s.player.conditions).toEqual([]);
    expect(cureText(c, 'finger_fracture')).toBe('医療キット／休む×3');
    expect(cureText(c, 'burn')).toContain('消毒セット');
  });

  it('10種の状態のどれにも、付く場面と治し方がある', () => {
    expect(c.conditions.map((x) => x.id).sort()).toEqual([...ALL].sort());
    const events = JSON.stringify(c.events);
    for (const id of ALL) {
      expect(events, id).toContain(`"conditionId":"${id}"`);
      expect(cureText(c, id), id).not.toBe('なし');
    }
  });
});

describe('けがの出来事8本', () => {
  const mine = c.events.filter((e) => e.id.startsWith('ev_hurt_'));
  it('8つのエリアに1つずつ。失敗した時だけけがをし、けがをしない選び方がある', () => {
    expect(new Set(mine.map((e) => e.area)).size).toBe(8);
    expect(mine).toHaveLength(8);
    const given = mine.map((e) => {
      const ch = e.nodes['start']!.choices;
      for (const x of ch) expect(JSON.stringify(x.success ?? {}), `${e.title} ${x.label}`).not.toContain('addCondition');
      expect(ch.filter((x) => x.kind === 'auto').length).toBeGreaterThan(0);
      const bad = ch.flatMap((x) => x.failure?.effects ?? []).filter((x) => x.type === 'addCondition');
      expect(bad).toHaveLength(1);
      return (bad[0] as { conditionId: string }).conditionId;
    });
    expect(new Set(given).size).toBe(8);
  });

  it('文は1行19文字・4行まで。結果の文も同じ', () => {
    for (const e of mine) {
      const n = e.nodes['start']!;
      const out = n.choices.flatMap((x) => [x.success?.text, x.failure?.text]).filter((x): x is string => !!x);
      for (const t of [...n.pages!.map((p) => p.text as string), n.text as string, ...out]) {
        expect(t.split('\n').length, t).toBeLessThanOrEqual(4);
        for (const l of t.split('\n')) expect(l.length, l).toBeLessThanOrEqual(19);
      }
    }
    expect(byId(c.events, 'ev_hurt_lift').conditions).toEqual([{ type: 'worldChange', id: 'WC01', value: false }]);
  });
});
