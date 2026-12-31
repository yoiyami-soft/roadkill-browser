import { describe, expect, it } from 'vitest';
import { ammoLeft, canReserve, startCombat } from '../../src/core/combat';
import { CONTENT as c } from '../../src/core/content';
import { choiceCheckMod, newRun, startEvent, step } from '../../src/core/engine';
import { rollFinds } from '../../src/core/finds';
import { emptyMeta, mergeRun } from '../../src/core/meta';
import { Rng } from '../../src/core/rng';
import { addCondition, checkMod, lootWeights } from '../../src/core/rules';
import { shopLineup, shopStock } from '../../src/core/shop';
import { shownPages } from '../../src/core/story';
import { nextTale, TALE_STEPS } from '../../src/core/tales';
import type { CombatAction, EventDef, RunState } from '../../src/core/types';
import { soundCues } from '../../src/ui/audio/cues';
import { chooseUntil } from './fixtures';

/** 美穂の話「もうすぐだね」と、拳銃・弾（GDD C138） */
const at = (area: string, tale = 0, who = 'miho', seed = 7): RunState => ({ ...newRun(c, who, `${who}_a`, seed), phase: 'area', locationId: area, notices: [], ...(tale ? { tale } : {}) });
const evOf = (n: number): EventDef => c.events.find((e) => e.tale?.who === 'miho' && e.tale.step === n)!;
const open = (n: number, base?: RunState): RunState => {
  const s = base ?? at(evOf(n).area, n - 1);
  startEvent({ s, c, rng: new Rng(1), changes: [] }, evOf(n));
  return s;
};
const node = (s: RunState) => c.events.find((e) => e.id === s.event!.eventId)!.nodes[s.event!.nodeId]!;
const readOut = (s: RunState): RunState => {
  for (let i = 0; i < 8 && s.event; i++) s = step(s, s.event.result ? { type: 'continue' } : { type: 'choose', choiceId: node(s).choices[0]!.id }, c);
  return s;
};
const count = (s: RunState, id: string): number => s.inventory.reduce((n, x) => n + (x.itemId === id ? x.qty : 0), 0);
const armed = (s: RunState, bullets = 5): RunState => {
  s.inventory = [{ itemId: 't_pistol', qty: 1 }, ...(bullets ? [{ itemId: 't_bullet', qty: bullets }] : [])];
  return s;
};

describe('美穂の話「もうすぐだね」', () => {
  it('住宅街 → 駅前 → 商店街の順に進む。紙を戻すと、また会える', () => {
    expect([0, 1, 2].map((n) => nextTale(at('base', n), c)?.area)).toEqual(['residential', 'station', 'shopping']);
    expect(readOut(step(open(1), { type: 'choose', choiceId: 'take' }, c)).tale).toBe(1);
    const left = readOut(step(open(1), { type: 'choose', choiceId: 'leave' }, c));
    expect(left.tale).toBeUndefined();
    expect(nextTale(left, c)?.area).toBe('residential');
  });

  it('2つ目は、どう終わっても続きが出る', () => {
    const before = open(2);
    const good = readOut(chooseUntil(open(2), 'tell'));
    expect([good.tale, good.player.mind]).toEqual([2, before.player.mind]);
    const bad = readOut(chooseUntil(open(2), 'tell', false));
    expect([bad.tale, bad.player.mind]).toEqual([2, before.player.mind - 2]);
    const hid = readOut(step(open(2), { type: 'choose', choiceId: 'hide' }, c));
    expect([hid.tale, hid.despair]).toEqual([2, before.despair + 1]);
  });

  it('3つ目は、どう終わっても拳銃が手に入る。成功で弾5発・絶望値−3、ほかは2発', () => {
    const base = open(3).despair;
    const good = readOut(chooseUntil(open(3), 'ask'));
    const bad = readOut(chooseUntil(open(3), 'ask', false));
    const took = readOut(step(open(3), { type: 'choose', choiceId: 'reach' }, c));
    expect([good, bad, took].map((s) => [count(s, 't_pistol'), count(s, 't_bullet'), s.despair - base, s.tale])).toEqual([[1, 5, -3, TALE_STEPS], [1, 2, 0, TALE_STEPS], [1, 2, 2, TALE_STEPS]]);
    for (const s of [good, bad, took]) expect(mergeRun(emptyMeta(), s, c).meta.tales).toEqual(['miho']);
  });

  it('話の場面のあとは、仲間が一言を言わない（余韻をこわさない）', () => {
    const s = readOut(chooseUntil(open(2), 'tell'));
    expect(s.companions.some((x) => x.id === 'chizuru')).toBe(true);
    expect(s.notices).toEqual([]);
  });

  it('持ち物がいっぱいでも、拳銃と弾は置いていかない', () => {
    const full = at('shopping', 2);
    full.inventory = Array.from({ length: 8 }, () => ({ itemId: 'w_iron_pipe', qty: 1 }));
    const s = readOut(chooseUntil(open(3, full), 'ask'));
    expect([count(s, 't_pistol'), count(s, 't_bullet')]).toEqual([1, 5]);
  });

  it('紙を持っている分は、判定に+2。千鶴がいる時だけ、千鶴も列に並ぶ', () => {
    const s = open(3);
    expect(choiceCheckMod(s, c, node(s).choices.find((x) => x.id === 'ask')!)).toBe(checkMod(s, c, 'CHA') + 2);
    const queue = (x: RunState): number => shownPages(x, c, node(x).pages ?? []).filter((p) => p.text.includes('千鶴さん')).length;
    s.companions = s.companions.filter((x) => x.id !== 'chizuru');
    expect(queue(s)).toBe(0);
    expect(queue({ ...s, companions: newRun(c, 'miho', 'miho_a', 1).companions })).toBe(1);
  });
});

describe('拳銃と弾', () => {
  const fight = (enemies: string[], bullets = 5): RunState => {
    const s = armed(at('highway'), bullets);
    const ctx = { s, c, rng: new Rng(3), changes: [] };
    startCombat(ctx, { enemies, start: 'normal' });
    s.rng = ctx.rng.toState();
    s.phase = 'combat';
    return s;
  };
  const shoot = (s: RunState): CombatAction => ({ action: 'shoot', target: s.combat!.enemies[0]!.uid });
  /** seed を変えて何度も撃ち、1発ごとの減った体力を集める */
  const shots = (enemy: string, stun: boolean): number[] =>
    Array.from({ length: 300 }, (_, i) => {
      const s = fight([enemy]);
      const e = s.combat!.enemies[0]!;
      e.hp = 500;
      if (stun) Object.assign(e, { stun: 1, intent: 'stunned' });
      s.rng = new Rng(i + 1).toState();
      return 500 - step(s, { type: 'combatExecute', actions: [shoot(s)] }, c).combat!.enemies[0]!.hp;
    });

  it('撃つたびに弾が1発減り、騒音が大きくなる。装備中の武器は傷まない', () => {
    const s = fight(['EN01']);
    s.equipment.weapon = { itemId: 'w_iron_pipe', qty: 1, durability: 10 };
    const t = step(s, { type: 'combatExecute', actions: [shoot(s)] }, c);
    expect(ammoLeft(t, c, 'shoot')).toBe(4);
    expect(t.combat!.noise).toBeGreaterThanOrEqual(2);
    expect(t.equipment.weapon?.durability).toBe(10);
    expect(soundCues(s, t, { type: 'combatExecute', actions: [shoot(s)] }, c)[0]).toBe('pistol');
  });

  it('当たれば8〜22（会心は1.5倍）。動いている主には12まで。止まっていれば全部通る', () => {
    const plain = shots('EN01', false).filter((x) => x > 0);
    expect(Math.min(...plain)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...plain)).toBeLessThanOrEqual(33);
    const boss = c.enemies.find((e) => e.isBoss && !e.human && e.echo)!.id;
    expect(Math.max(...shots(boss, false))).toBe(12);
    expect(Math.max(...shots(boss, true))).toBeGreaterThan(12);
  });

  it('弾の数までしか予約できない。拳銃か弾がない時・指が折れている時は撃てない', () => {
    const s = fight(['EN01'], 1);
    expect(canReserve(s, c, [], shoot(s)).ok).toBe(true);
    expect(canReserve(s, c, [shoot(s)], shoot(s)).ok).toBe(false);
    expect(canReserve({ ...s, inventory: [{ itemId: 't_bullet', qty: 3 }] }, c, [], shoot(s)).ok).toBe(false);
    expect(canReserve(fight(['EN01'], 0), c, [], shoot(s)).ok).toBe(false);
    addCondition({ s, c, rng: new Rng(1), changes: [] }, 'finger_fracture');
    expect(canReserve(s, c, [], shoot(s)).reason).toBe('指が折れて撃てない');
  });

  it('弾は、銃を持っている時だけ見つかる。拳銃は解放した次の周から見つかり、2丁目は出ない', () => {
    const ids = (s: RunState): string[] => lootWeights(s, c, 'find_station').map((x) => x.value.id).filter((x) => x === 't_pistol' || x === 't_bullet');
    const none = at('station');
    expect(ids(none)).toEqual([]);
    expect(ids({ ...none, carry: { ...none.carry, tales: ['miho'] } })).toEqual(['t_pistol']);
    const has = armed(at('station'));
    has.carry = { ...has.carry, tales: ['miho'] };
    expect(ids(has)).toEqual(['t_bullet']);
    // 物置に置いてある拳銃も、持っているうちに数える
    const stored = at('station');
    stored.base.storage = [{ itemId: 't_pistol', qty: 1 }];
    expect(ids(stored)).toEqual(['t_bullet']);
    expect(rollFinds(none, c, 'station', 1).some((x) => x.id === 't_bullet')).toBe(false);
  });

  it('銃を持っていると、八木質店に弾が2つ足される。ふだんの品ぞろえは変わらない', () => {
    const s = at('shopping');
    const plain = shopStock(s, c);
    const line = shopLineup(s, c);
    armed(s);
    expect(shopLineup(s, c)).toEqual(line);
    expect(shopStock(s, c).slice(0, plain.length)).toEqual(plain);
    expect(shopStock(s, c).slice(plain.length).map((x) => x.ref.id)).toEqual(['t_bullet', 't_bullet']);
    s.shop.inside = true;
    s.shop.credit = 100;
    const t = step(s, { type: 'shopBuy', slot: shopStock(s, c).at(-1)!.slot }, c);
    expect(ammoLeft(t, c, 'shoot')).toBe(6);
    expect(shopStock(t, c)).toHaveLength(plain.length + 1);
  });
});
