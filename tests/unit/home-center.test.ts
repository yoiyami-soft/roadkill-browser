import { describe, expect, it } from 'vitest';
import { actionAp, startCombat, waiting, weaponOf, weaponRange } from '../../src/core/combat';
import { byId, CONTENT } from '../../src/core/content';
import { findPath, newRun, step } from '../../src/core/engine';
import { deepAt, findCount, rollFinds } from '../../src/core/finds';
import { Rng } from '../../src/core/rng';
import type { CombatAction, Content, EnemyDef, IntentKind, ItemDef, LocationDef, RunState } from '../../src/core/types';
import { gearCompare, gearOf } from '../../src/ui/equip';
import { areaTiles } from '../../src/ui/tiles';

// 段階5の順番1「ホームセンター（郊外）」の仕組み（GDD C143）。仕組みは仮のデータで、場所・敵・物は本物のデータで確かめる
const base = CONTENT;
const gear = (id: string, category: ItemDef['category'], x: Partial<ItemDef>): ItemDef => ({ id, name: id, category, description: '', stackLimit: 1, ...x });
const foe = (id: string, x: Partial<EnemyDef>): EnemyDef => {
  const from = structuredClone(byId(base.enemies, 'EN08'));
  return { ...from, id, name: id, ...x, narration: { ...from.narration, who: id, ...(x.waits ? { provoked: ['{who}の手が止まった。'] } : {}) } };
};
const DEPTH: LocationDef = {
  ...structuredClone(byId(base.locations, 'highway')),
  id: 't_home',
  name: '仮の店',
  risk: 5,
  edges: ['highway'],
  lines: [],
  arrivals: [],
  encounterPool: [{ enemyId: 'EN03', weight: 1 }],
  lootPool: 'find_highway',
  deep: { finds: 3, rarePool: 't_rare', pair: [0, 0.5, 1], signs: ['一', '二', '三'] },
};
const c: Content = {
  ...base,
  items: [
    ...base.items,
    gear('t_saw', 'weapon', { durability: 20, weapon: { weight: 'heavy', damage: { n: 4, s: 6, plus: 3 }, accuracy: 0, pushBonus: 0, noise: 4, fuel: 'fuel', sweep: true } }),
    gear('t_pick', 'weapon', { durability: 20, weapon: { weight: 'heavy', damage: { n: 2, s: 8, plus: 4 }, accuracy: -2, pushBonus: 0, noise: 2, guard: 8 } }),
    gear('t_mask', 'accessory', { accessory: { biteReduce: 1, grabResist: 3, observePenalty: 3 } }),
    gear('t_vest', 'armor', { durability: 8, armor: { biteReduce: 3, fleePenalty: 2 } }),
  ],
  enemies: [...base.enemies, foe('t_seller', { waits: true }), foe('t_carpenter', { fleeBlock: 4, hp: 200 })],
  lootPools: [...base.lootPools, { id: 't_rare', rolls: 1, entries: [{ kind: 'item', id: 't_saw', qty: 1, weight: 1 }, { kind: 'item', id: 't_pick', qty: 1, weight: 1 }] }],
  locations: [...base.locations, DEPTH],
};

function fight(enemies: string[], seed: number, edit?: (s: RunState) => void, start: 'normal' | 'ambush' = 'normal'): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  Object.assign(s, { locationId: 'residential', companions: [], notices: [] });
  s.player.hp = s.player.hpMax = 99;
  edit?.(s);
  const ctx = { s, c, rng: new Rng(seed), changes: [] };
  startCombat(ctx, { enemies, start });
  s.rng = ctx.rng.toState();
  s.phase = 'combat';
  return s;
}
const act = (s: RunState, actions: CombatAction[]): RunState => step(s, { type: 'combatExecute', actions }, c);
const arm = (weapon: string, fuel = 2) => (s: RunState): void => {
  s.equipment.weapon = { itemId: weapon, qty: 1, durability: 99 };
  s.materials['fuel'] = fuel;
};
const intend = (s: RunState, intent: IntentKind): RunState => {
  for (const e of s.combat!.enemies) Object.assign(e, { intent, stun: 0, heavy: false });
  return s;
};
const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1);

describe('ホームセンター（郊外）のデータ', () => {
  const home = byId(base.locations, 'home');
  it('幹線道路だけにつながる、危険度5の場所。部品の活路はない', () => {
    expect([home.risk, home.edges]).toEqual([5, ['highway']]);
    expect(byId(base.locations, 'highway').edges).toContain('home');
    expect(findPath(base, 'base', 'home')).toEqual(['base', 'shopping', 'highway', 'home']);
    expect(base.quests.flatMap((q) => q.stages).some((st) => st.area === 'home')).toBe(false);
  });
  it('ふつうの物の表は合計100。最初に必ず見つかる珍しい物は4つで、どれも同じ割合', () => {
    const pool = (id: string) => base.lootPools.find((p) => p.id === id)!.entries;
    expect(pool('find_home').reduce((n, e) => n + e.weight, 0)).toBe(100);
    expect(pool(home.deep!.rarePool).map((e) => [e.id, e.weight])).toEqual([['w_chainsaw', 1], ['w_pickaxe', 1], ['x_weld_mask', 1], ['a_vest', 1]]);
  });
  it('珍しい物は、ほかの場所の探索では見つからない', () => {
    for (const l of base.locations.filter((x) => x.kind === 'area' && x.id !== 'home'))
      for (const e of base.lootPools.find((p) => p.id === l.lootPool)!.entries) expect(['w_chainsaw', 'w_pickaxe', 'x_weld_mask', 'a_vest'], l.id).not.toContain(e.id);
  });
  it('実演販売員は手を出すまで襲わず、日曜大工は逃げ道をふさぐ。どちらも、ここにだけいる', () => {
    expect([byId(base.enemies, 'EN18').waits, byId(base.enemies, 'EN19').fleeBlock]).toEqual([true, 4]);
    for (const l of base.locations.filter((x) => x.id !== 'home')) expect(l.encounterPool.some((p) => p.enemyId === 'EN18' || p.enemyId === 'EN19'), l.id).toBe(false);
  });
});

describe('長くいるほど危なくなる場所', () => {
  const at = (seed: number): RunState => {
    const s = newRun(c, 'aoi', 'aoi_b', seed);
    Object.assign(s, { phase: 'area', locationId: 't_home', notices: [], calamityId: null, companions: [] });
    for (const q of s.quests) delete q.lead;
    return s;
  };

  it('最初の探索では、珍しい物が必ず1つと、ふつうの物が3つ見つかる。2回目からは、珍しい物は約束されない', () => {
    let later = 0;
    for (const seed of SEEDS) {
      const s = at(seed);
      expect(findCount(s, c, 't_home')).toBe(3);
      const first = rollFinds(s, c, 't_home', 1);
      const rare = first.filter((x) => x.id.startsWith('t_'));
      expect(rare.reduce((n, x) => n + x.qty, 0)).toBeGreaterThanOrEqual(1);
      expect(first.reduce((n, x) => n + x.qty, 0)).toBeGreaterThanOrEqual(4);
      if (rollFinds(s, c, 't_home', 2).some((x) => x.id === 't_saw' || x.id === 't_pick')) later++;
    }
    expect(later).toBe(0);
  });

  it('2体で来る割合は、1回目0・2回目は半分・3回目から必ず。ボタンに、次の探索の様子が出る', () => {
    expect([1, 2, 3, 9].map((n) => deepAt(c, 't_home', n)?.pair)).toEqual([0, 0.5, 1, 1]);
    expect(deepAt(c, 'highway', 1)).toBeNull();
    for (const [done, sign] of [[0, '一'], [1, '二'], [2, '三'], [7, '三']] as const) {
      const s = at(1);
      s.areaExplores = { t_home: done };
      expect(areaTiles(s, c)[0]?.sub).toContain(sign);
    }
    for (const [done, lo, hi] of [[0, 0, 0], [1, 0.25, 0.75], [2, 1, 1]] as const) {
      let met = 0;
      let two = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const s = at(seed);
        s.areaExplores = { t_home: done };
        const x = step(s, { type: 'explore' }, c);
        if (x.phase !== 'combat') continue;
        met++;
        if (x.combat!.enemies.length === 2) two++;
      }
      expect(met).toBeGreaterThan(20);
      expect(two / met).toBeGreaterThanOrEqual(lo);
      expect(two / met).toBeLessThanOrEqual(hi);
    }
  });
});

describe('手を出すまで襲ってこない敵', () => {
  it('手を出さないあいだは、体力も精神力も減らない。不意打ちにもならず、必ず離れられる', () => {
    for (const seed of SEEDS.slice(0, 30)) {
      let s = fight(['t_seller'], seed, undefined, 'ambush');
      const { hp, mind } = s.player;
      expect(s.combat!.opening).toBe('normal');
      for (let i = 0; i < 3; i++) s = act(s, [{ action: 'aim', target: 1 }]);
      expect([s.player.hp, s.player.mind]).toEqual([hp, mind]);
      expect(act(s, [{ action: 'flee' }]).combat?.over ?? 'fled').toBe('fled');
    }
  });

  it('殴る・突き飛ばすと、次のターンから襲ってくる。外れた攻撃では気づかない', () => {
    let hit = 0;
    let missed = 0;
    for (const seed of SEEDS) {
      const s = act(fight(['t_seller'], seed, arm('w_wrench')), [{ action: 'attack', target: 1 }]);
      const e = s.combat!.enemies[0]!;
      const hurt = e.hp < byId(c.enemies, 't_seller').hp;
      expect(waiting(c, e)).toBe(!hurt);
      if (hurt) hit++;
      else {
        missed++;
        expect(e.intent).toBe('echo');
      }
    }
    expect(hit).toBeGreaterThan(10);
    expect(missed).toBeGreaterThan(3);
  });
});

describe('逃げ道をふさぐ敵', () => {
  const fled = (edit: (s: RunState) => void): number => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const s = fight(['t_carpenter'], seed, (x) => void (x.player.stats.AGI = 7));
      edit(s);
      if (act(s, [{ action: 'flee' }]).combat?.over === 'fled') n++;
    }
    return n / 300;
  };
  it('動けるあいだは逃げにくい。止めれば、ふつうに逃げられる', () => {
    const open = fled((s) => void intend(s, 'bite'));
    const shut = fled((s) => void Object.assign(s.combat!.enemies[0]!, { intent: 'stunned', stun: 1 }));
    expect(open).toBeLessThan(0.3);
    expect(shut).toBeGreaterThan(0.6);
  });
  it('防護ベストを着ていると、逃げにくい', () => {
    const stop = (s: RunState): void => void Object.assign(s.combat!.enemies[0]!, { intent: 'stunned', stun: 1 });
    expect(fled((s) => (stop(s), void (s.equipment.armor = { itemId: 't_vest', qty: 1, durability: 8 })))).toBeLessThan(fled(stop));
  });
});

describe('珍しい物', () => {
  it('チェーンソーは、1回の戦いで燃料を1つだけ使い、2体に当たる', () => {
    let both = 0;
    for (const seed of SEEDS) {
      let s = fight(['EN01', 'EN03'], seed, arm('t_saw', 2));
      for (const e of s.combat!.enemies) e.hp = 300;
      const before = s.combat!.enemies.map((e) => e.hp);
      s = act(s, [{ action: 'attack', target: 1 }]);
      expect(s.materials['fuel']).toBe(1);
      const lost = s.combat!.enemies.slice(0, 2).map((e, i) => before[i]! - e.hp);
      expect(lost[0]! > 0).toBe(lost[1]! > 0);
      if (lost[0]! > 0) both++;
      s.combat!.restrained = false;
      expect(act(s, [{ action: 'attack', target: 1 }]).materials['fuel']).toBe(1);
    }
    expect(both).toBeGreaterThan(20);
  });

  it('燃料がなければ素手と同じで、刃も減らない。最後の1つで動かした戦いでは、動きつづける', () => {
    const dry = fight(['EN01'], 3, arm('t_saw', 0));
    expect(weaponRange(dry, c, false)[1]).toBeLessThan(10);
    expect(actionAp(dry, c, 'attack')).toBe(3);
    expect(act(dry, [{ action: 'attack', target: 1 }]).equipment.weapon?.durability).toBe(99);
    const last = fight(['EN12'], 3, arm('t_saw', 1));
    last.combat!.enemies[0]!.hp = 300;
    const on = act(last, [{ action: 'attack', target: 1 }]);
    expect(on.materials['fuel']).toBe(0);
    expect(weaponOf(on, c).sweep).toBe(true);
  });

  it('つるはしは、動いている主にも8まで通る（強攻撃でも8まで）', () => {
    for (const action of ['attack', 'strong'] as const) {
      let most = 0;
      for (const seed of SEEDS) {
        const s = intend(fight(['BOSS_MANAGER'], seed, arm('t_pick')), 'bite');
        s.combat!.enemies[0]!.hp = 300;
        most = Math.max(most, 300 - act(s, [{ action, target: 1 }]).combat!.enemies[0]!.hp);
      }
      expect(most).toBe(8);
    }
  });

  it('面をつけると、傷が軽く、掴まれにくい。防護ベストは、傷がもっと軽い', () => {
    const wear = (x: 'none' | 'mask' | 'vest') => (s: RunState): void => {
      if (x === 'mask') s.equipment.accessory = { itemId: 't_mask', qty: 1 };
      if (x === 'vest') s.equipment.armor = { itemId: 't_vest', qty: 1, durability: 99 };
    };
    const lost = (x: 'none' | 'mask' | 'vest'): number => 99 - act(intend(fight(['EN12'], 5, wear(x)), 'bite'), []).player.hp;
    expect(lost('mask')).toBeLessThan(lost('none'));
    expect(lost('vest')).toBeLessThan(lost('mask'));
    const held = (x: 'none' | 'mask'): number => SEEDS.filter((seed) => act(intend(fight(['EN12'], seed, wear(x)), 'grab'), []).combat?.restrained).length;
    expect(held('mask')).toBeLessThan(held('none'));
  });

  it('装備画面に、良い所と弱い所の両方が出る', () => {
    const s = newRun(c, 'aoi', 'aoi_b', 1);
    s.equipment = { weapon: null, armor: null, accessory: null };
    const labels = (id: string): string[] => gearCompare(s, c, { itemId: id, qty: 1 }).map((r) => `${r.label}${r.trend ?? ''}`);
    expect(labels('t_saw')).toEqual(expect.arrayContaining(['当たる数up', '騒音down', '燃料down']));
    expect(labels('t_pick')).toEqual(expect.arrayContaining(['主に通るup', '命中down']));
    expect(labels('t_mask')).toEqual(expect.arrayContaining(['受ける傷up', '掴みをかわすup', '観察down']));
    expect(labels('t_vest')).toEqual(expect.arrayContaining(['受ける傷up', '逃走down']));
    // 燃料を持っていなくても、動かした時の数字を見せる
    expect(gearCompare(s, c, { itemId: 't_saw', qty: 1 }).find((r) => r.label === 'ダメージ')?.value).toBe('7〜27');
    s.equipment.accessory = { itemId: 't_mask', qty: 1 };
    expect(gearOf(s, c, 'accessory').map((r) => r.label)).toContain('受ける傷');
  });
});
