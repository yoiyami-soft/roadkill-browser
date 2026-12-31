import { describe, expect, it } from 'vitest';
import { actionAp, ammoLeft, canReserve, startCombat } from '../../src/core/combat';
import { CONTENT as c } from '../../src/core/content';
import { choiceCheckMod, newRun, startEvent, step } from '../../src/core/engine';
import { emptyMeta, mergeRun } from '../../src/core/meta';
import { Rng } from '../../src/core/rng';
import { addCondition, checkMod, lootWeights } from '../../src/core/rules';
import { shopStock } from '../../src/core/shop';
import { nextTale, TALE_STEPS } from '../../src/core/tales';
import type { CombatAction, EventDef, RunState } from '../../src/core/types';
import { soundCues } from '../../src/ui/audio/cues';
import { choiceTiles } from '../../src/ui/tiles';
import { chooseUntil } from './fixtures';

/** 七海の話「また今夜ね」と、猟銃・弾（GDD C139） */
const at = (area: string, tale = 0): RunState => ({ ...newRun(c, 'nanami', 'nanami_a', 7), phase: 'area', locationId: area, notices: [], ...(tale ? { tale } : {}) });
const evOf = (n: number): EventDef => c.events.find((e) => e.tale?.who === 'nanami' && e.tale.step === n)!;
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
const sit = (s: RunState) => node(s).choices.find((x) => x.id === 'sit')!;
/** 2つの銃を、それぞれの弾の数だけ持つ */
const arm = (s: RunState, bullets: number, shells: number): RunState => {
  s.inventory = [
    { itemId: 't_pistol', qty: 1 },
    { itemId: 't_shotgun', qty: 1 },
    ...(bullets ? [{ itemId: 't_bullet', qty: bullets }] : []),
    ...(shells ? [{ itemId: 't_shell', qty: shells }] : []),
  ];
  return s;
};

describe('七海の話「また今夜ね」', () => {
  it('病院地区 → 商店街 → 住宅街の順に進む。表に触らないと、また会える', () => {
    expect([0, 1, 2].map((n) => nextTale(at('base', n), c)?.area)).toEqual(['hospital', 'shopping', 'residential']);
    expect(readOut(step(open(1), { type: 'choose', choiceId: 'take' }, c)).tale).toBe(1);
    const left = readOut(step(open(1), { type: 'choose', choiceId: 'leave' }, c));
    expect(left.tale).toBeUndefined();
    expect(nextTale(left, c)?.area).toBe('hospital');
  });

  it('2つ目は、どう終わっても続きが出る', () => {
    const before = open(2);
    const good = readOut(chooseUntil(open(2), 'read'));
    expect([good.tale, good.player.mind]).toEqual([2, before.player.mind]);
    const bad = readOut(chooseUntil(open(2), 'read', false));
    expect([bad.tale, bad.player.mind]).toEqual([2, before.player.mind - 2]);
    const hid = readOut(step(open(2), { type: 'choose', choiceId: 'hide' }, c));
    expect([hid.tale, hid.despair]).toEqual([2, before.despair + 1]);
  });

  it('椅子の紙を読めた時だけ、最後の判定に+2が付き、ボタンにも出る', () => {
    const plusOf = (s: RunState): [number, boolean] => [choiceCheckMod(s, c, sit(s)) - checkMod(s, c, 'INT'), choiceTiles(s, c).some((t) => t.sub?.some((x) => x.includes('椅子の紙を読んだ +2')))];
    const from = (s: RunState): RunState => open(3, { ...s, phase: 'area', locationId: 'residential' });
    expect(plusOf(from(readOut(chooseUntil(open(2), 'read'))))).toEqual([2, true]);
    expect(plusOf(from(readOut(chooseUntil(open(2), 'read', false))))).toEqual([0, false]);
    expect(plusOf(from(readOut(step(open(2), { type: 'choose', choiceId: 'hide' }, c))))).toEqual([0, false]);
  });

  it('3つ目は、どう終わっても猟銃が手に入る。成功で弾4発・絶望値−3、ほかは2発', () => {
    const base = open(3);
    const good = readOut(chooseUntil(open(3), 'sit'));
    const bad = readOut(chooseUntil(open(3), 'sit', false));
    const pass = readOut(step(open(3), { type: 'choose', choiceId: 'pass' }, c));
    expect([good, bad, pass].map((s) => [count(s, 't_shotgun'), count(s, 't_shell'), s.despair - base.despair, s.player.mind - base.player.mind, s.tale])).toEqual([
      [1, 4, -3, 0, TALE_STEPS],
      [1, 2, 0, -2, TALE_STEPS],
      [1, 2, 2, 0, TALE_STEPS],
    ]);
    for (const s of [good, bad, pass]) expect(mergeRun(emptyMeta(), s, c).meta.tales).toEqual(['nanami']);
  });
});

describe('猟銃と弾', () => {
  const fight = (enemies: string[], bullets: number, shells: number): RunState => {
    const s = arm(at('highway'), bullets, shells);
    const ctx = { s, c, rng: new Rng(3), changes: [] };
    startCombat(ctx, { enemies, start: 'normal' });
    s.rng = ctx.rng.toState();
    s.phase = 'combat';
    return s;
  };
  const fire = (s: RunState, action: 'shoot' | 'blast'): CombatAction => ({ action, target: s.combat!.enemies[0]!.uid });
  const shots = (enemy: string, stun: boolean): number[] =>
    Array.from({ length: 400 }, (_, i) => {
      const s = fight([enemy], 0, 2);
      const e = s.combat!.enemies[0]!;
      e.hp = 500;
      if (stun) Object.assign(e, { stun: 1, intent: 'stunned' });
      s.rng = new Rng(i + 1).toState();
      return 500 - step(s, { type: 'combatExecute', actions: [fire(s, 'blast')] }, c).combat!.enemies[0]!.hp;
    });

  it('2つの銃は、別々の弾を使う。猟銃は5AP、拳銃は4AP', () => {
    const s = fight(['EN01'], 3, 2);
    expect([actionAp(s, c, 'shoot'), actionAp(s, c, 'blast')]).toEqual([4, 5]);
    const cmd = { type: 'combatExecute' as const, actions: [fire(s, 'blast')] };
    const t = step(s, cmd, c);
    expect([ammoLeft(t, c, 'shoot'), ammoLeft(t, c, 'blast')]).toEqual([3, 1]);
    expect(soundCues(s, t, cmd, c)[0]).toBe('shotgun');
    const u = step(s, { type: 'combatExecute', actions: [fire(s, 'shoot')] }, c);
    expect([ammoLeft(u, c, 'shoot'), ammoLeft(u, c, 'blast')]).toEqual([2, 2]);
  });

  it('当たれば10〜38（会心は1.5倍）。動いている主には18まで。止まっていれば全部通る', () => {
    const plain = shots('EN01', false).filter((x) => x > 0);
    expect(Math.min(...plain)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...plain)).toBeLessThanOrEqual(57);
    const boss = c.enemies.find((e) => e.isBoss && !e.human && e.echo)!.id;
    expect(Math.max(...shots(boss, false))).toBe(18);
    expect(Math.max(...shots(boss, true))).toBeGreaterThan(18);
  });

  it('片方の弾がなくても、もう片方は撃てる。指が折れていると、どちらも撃てない', () => {
    const s = fight(['EN01'], 0, 1);
    expect(canReserve(s, c, [], fire(s, 'shoot')).ok).toBe(false);
    expect(canReserve(s, c, [], fire(s, 'blast')).ok).toBe(true);
    expect(canReserve(s, c, [fire(s, 'blast')], fire(s, 'blast')).ok).toBe(false);
    addCondition({ s, c, rng: new Rng(1), changes: [] }, 'finger_fracture');
    expect(canReserve(s, c, [], fire(s, 'blast')).reason).toBe('指が折れて撃てない');
  });

  it('解放した次の周から、住宅街と河川・郊外で見つかる。弾は、猟銃を持っている時だけ', () => {
    const ids = (s: RunState, pool: string): string[] => lootWeights(s, c, pool).map((x) => x.value.id).filter((x) => x === 't_shotgun' || x === 't_shell');
    for (const pool of ['find_residential', 'find_river']) {
      const none = at('residential');
      expect(ids(none, pool)).toEqual([]);
      const opened = { ...none, carry: { ...none.carry, tales: ['nanami'] } };
      expect(ids(opened, pool)).toEqual(['t_shotgun']);
      // 拳銃だけを持っていても、猟銃は見つかり、猟銃の弾は見つからない
      expect(ids({ ...opened, inventory: [{ itemId: 't_pistol', qty: 1 }] }, pool)).toEqual(['t_shotgun']);
      expect(ids({ ...opened, inventory: [{ itemId: 't_shotgun', qty: 1 }] }, pool)).toEqual(['t_shell']);
    }
  });

  it('八木質店には、持っている銃の弾だけが並ぶ。番号は、銃を増やしても変わらない', () => {
    const extra = (...ids: string[]): { slot: number; id: string }[] => {
      const s = at('shopping');
      s.inventory = ids.map((itemId) => ({ itemId, qty: 1 }));
      return shopStock(s, c).filter((x) => x.slot >= 100).map((x) => ({ slot: x.slot, id: x.ref.id }));
    };
    const pistol = extra('t_pistol');
    const both = extra('t_pistol', 't_shotgun');
    expect(pistol.map((x) => x.id)).toEqual(['t_bullet', 't_bullet']);
    expect(both.map((x) => x.id)).toEqual(['t_bullet', 't_bullet', 't_shell']);
    expect(both.slice(0, 2)).toEqual(pistol);
    expect(extra('t_shotgun')).toEqual(both.slice(2));
  });
});
