import { describe, expect, it } from 'vitest';
import { startCombat, useItemEffect } from '../../src/core/combat';
import { byId, CONTENT } from '../../src/core/content';
import { step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { addCondition, type Ctx, hasCondition } from '../../src/core/rules';
import type { RunState } from '../../src/core/types';
import { foundRun } from './fixtures';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: new Rng(1), changes: [] });

function inHub(seed = 1, char = 'aoi', trait = 'aoi_a'): RunState {
  let s = step(foundRun(c, char, trait, seed), { type: 'begin' }, c);
  while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
  return s;
}
/** その敵が声を出す番を、1ターン進める */
function voiceTurn(id: string, seed: number, edit?: (s: RunState) => void): RunState {
  const s = inHub(seed);
  startCombat({ s, c, rng: new Rng(seed), changes: [] }, { enemies: [id], start: 'normal' });
  s.phase = 'combat';
  s.player.hp = 99;
  s.player.mind = s.player.mindMax = 20;
  s.combat!.enemies[0]!.intent = 'echo';
  s.combat!.enemies[0]!.stun = 0;
  edit?.(s);
  return step(s, { type: 'combatExecute', actions: [] }, c);
}
const count = (id: string, n: number, edit?: (s: RunState) => void): number => {
  let k = 0;
  for (let seed = 1; seed <= n; seed++) if (hasCondition(voiceTurn(id, seed, edit), 'nightmare')) k++;
  return k;
};

describe('声で悪夢になる（GDD C98）', () => {
  it('精神力を削る声の持ち主は全員付ける。ほかの敵は付けない', () => {
    const ids = c.enemies.filter((e) => e.nightmare).map((e) => e.id).sort();
    expect(ids).toEqual(c.enemies.filter((e) => e.damageType !== 'hp').map((e) => e.id).sort());
    expect(ids).toHaveLength(20);
  });

  it('声で精神力が減った時に、決めた確率で悪夢になる。その敵の語りと、効き目の知らせが出る', () => {
    const n = count('EN15_MIO', 300);
    expect(n / 300).toBeGreaterThan(0.3);
    expect(n / 300).toBeLessThan(0.5);
    for (let seed = 1; seed < 40; seed++) {
      const s = voiceTurn('EN15_MIO', seed);
      const log = s.combat!.roundLog.join('\n');
      expect(log.includes('服のすそをつかんだ')).toBe(hasCondition(s, 'nightmare'));
      expect(log.includes('（悪夢：休んでも、精神力の回復が半分）')).toBe(hasCondition(s, 'nightmare'));
      // 同じ知らせを2回出さない
      expect(log).not.toContain('状態「悪夢」');
    }
  });

  it('ほかの敵の声・喉を打たれた叫び手・状態が4つある時は、悪夢にならない', () => {
    expect(count('EN01', 60)).toBe(0);
    expect(count('EN11', 60)).toBeGreaterThan(0);
    expect(count('EN11', 60, (s) => (s.combat!.enemies[0]!.silenced = true))).toBe(0);
    const full = voiceTurn('EN15_GEN', 1, (s) => {
      for (const id of ['leg_cut', 'arm_bruise', 'sprain', 'tinnitus']) addCondition(ctxOf(s), id);
    });
    expect(full.player.conditions).toHaveLength(4);
    expect(count('EN15_GEN', 40, (s) => { for (const id of ['leg_cut', 'arm_bruise', 'sprain', 'tinnitus']) addCondition(ctxOf(s), id); })).toBe(0);
  });

  it('みそ汁で精神力が減らなければ、叫び手の声では悪夢にならない', () => {
    const soup = c.items.find((i) => i.use?.meal?.effect === 'mindGuard')!;
    // 叫び手は噛みつく番でも、近くにいるだけで1減らす。みそ汁はそれを0にする
    const bite = (s: RunState): void => void (s.combat!.enemies[0]!.intent = 'bite');
    expect(count('EN11', 120, bite)).toBeGreaterThan(0);
    expect(count('EN11', 120, (s) => { bite(s); useItemEffect(ctxOf(s), soup.id); })).toBe(0);
  });

  it('悪夢で休むと、専用の文が出て、精神力の回復は半分。2回休むと治る', () => {
    const night = c.text.safehouse.rest.nightmare;
    let seen = false;
    for (let seed = 1; seed < 40 && !seen; seed++) {
      let s = inHub(seed);
      s.player.mind = 1;
      s.player.mindMax = 30;
      addCondition(ctxOf(s), 'nightmare');
      s = step(s, { type: 'rest' }, c);
      if (s.event) continue;
      expect(s.lastResult?.text).toBe(night[0]);
      expect(s.lastResult?.changes).toContain('「悪夢」で、精神力の回復が半分');
      expect(s.player.mind).toBe(4);
      s = step(s, { type: 'rest' }, c);
      if (s.event) continue;
      expect(s.lastResult?.text).toBe(night[1]);
      expect(hasCondition(s, 'nightmare')).toBe(false);
      seen = true;
    }
    expect(seen).toBe(true);
    // 本文の欄に、折り返さずに入る
    for (const t of night) {
      expect(t.split('\n')).toHaveLength(4);
      for (const l of t.split('\n')) expect(l.length).toBeLessThanOrEqual(19);
    }
  });

  it('料理を食べると治る', () => {
    const s = inHub();
    addCondition(ctxOf(s), 'nightmare');
    useItemEffect(ctxOf(s), c.items.find((i) => i.dish && !i.use?.meal)!.id);
    expect(hasCondition(s, 'nightmare')).toBe(false);
    expect(byId(c.conditions, 'nightmare').cure.rests).toBe(2);
  });
});
