import { describe, expect, it } from 'vitest';
import { changeFear, recruit } from '../../src/core/companions';
import { apMax, rollOpening, startCombat, useItemEffect, weaponRange } from '../../src/core/combat';
import { applyEffect, choiceCheckMod, exploreDespair, step, visibleChoices } from '../../src/core/engine';
import { type Ctx, checkMod, encounterChance, traitSum } from '../../src/core/rules';
import { Rng } from '../../src/core/rng';
import { parseSave, wrapRun } from '../../src/core/save';
import { dueScar, scarOffer, scarsOf } from '../../src/core/scars';
import { shownPages } from '../../src/core/story';
import type { RunState } from '../../src/core/types';
import { recordMore } from '../../src/ui/result';
import { choiceTiles } from '../../src/ui/tiles';
import { CALM_CONTENT as c, foundRun } from './fixtures';

const ID50 = 'ev_scar_50';
const ID75 = 'ev_scar_75';
/** 住宅街にいて、絶望値が despair の周 */
const out = (despair: number, seed = 7, ch = 'miho'): RunState => {
  const s = structuredClone(foundRun(c, ch, `${ch}_a`, seed));
  Object.assign(s, { phase: 'area', locationId: 'residential', notices: [], despair, arrivals: ['x'], companions: [] });
  return s;
};
const home = (s: RunState): RunState => step(s, { type: 'travel', to: 'base' }, c);
const pick = (s: RunState, id: string): RunState => step(step(s, { type: 'choose', choiceId: id }, c), { type: 'continue' }, c);
const ctx = (s: RunState, seed = 1): Ctx => ({ s, c, rng: new Rng(seed), changes: [] });
const withScar = (id: string, s = out(20)): RunState => {
  applyEffect(ctx(s), { type: 'scar', id });
  return s;
};
const ids = (s: RunState): string[] => visibleChoices(s, c).map((x) => x.id);

describe('狂痕の場面（GDD C132）', () => {
  it('絶望値が50に届いたあと、拠点に戻った時に起きる。届いていなければ起きない', () => {
    expect(dueScar(out(48), c)).toBeNull();
    expect(home(out(48)).event?.eventId).not.toBe(ID50);
    const s = home(out(50));
    expect(s.phase).toBe('event');
    expect(s.event?.eventId).toBe(ID50);
    // 入口の文3枚と、見せる2つの兆し
    const ev = c.events.find((e) => e.id === ID50)!;
    const pages = shownPages(s, c, ev.nodes['start']!.pages!);
    expect(pages).toHaveLength(5);
    const offer = scarOffer(s, c, 50);
    expect(pages.slice(3).map((p) => p.text).sort()).toEqual(offer.map((x) => x.sign).sort());
    expect(ids(s)).toHaveLength(3);
    expect(new Set(ids(s))).toEqual(new Set([...offer.map((x) => x.id), 'refuse']));
  });

  it('一度超えていれば、下がったあとに戻っても起きる。1回ずつで、両方超えた時は、戻るたびに1つずつ', () => {
    const low = out(40);
    low.stats.despairMax = 52;
    expect(dueScar(low, c)?.id).toBe(ID50);
    let s = home(out(80));
    expect(s.event?.eventId).toBe(ID50);
    s = pick(s, 'refuse');
    expect(s.phase).toBe('hub');
    Object.assign(s, { phase: 'area', locationId: 'residential' });
    s = home(s);
    expect(s.event?.eventId).toBe(ID75);
    s = pick(s, ids(s)[0]!);
    expect(dueScar(s, c)).toBeNull();
  });

  it('見せる2つは周ごとに決まっていて、付いた狂痕は、もう出ない。葵には「眠らない目」が出ない', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const s = out(50, seed);
      const a = scarOffer(s, c, 50).map((x) => x.id);
      expect(scarOffer(s, c, 50).map((x) => x.id)).toEqual(a);
      expect(new Set(a).size).toBe(2);
      a.forEach((x) => seen.add(x));
      s.player.scars = [a[0]!];
      for (const at of [50, 75]) expect(scarOffer(s, c, at).map((x) => x.id)).not.toContain(a[0]);
      const aoi = structuredClone(out(50, seed, 'aoi'));
      aoi.player.traitSetId = c.characters.find((x) => x.id === 'aoi')!.traitSets.find((t) => t.effects.some((e) => e.type === 'dangerSense'))!.id;
      expect(scarOffer(aoi, c, 50).map((x) => x.id)).not.toContain('sc_eye');
    }
    expect(seen.size).toBe(8);
  });

  it('選ぶ前に、よい効果と悪い効果が両方見える。受け入れない時の代償も見える', () => {
    const s = home(out(50));
    const tiles = choiceTiles(s, c);
    for (const x of scarOffer(s, c, 50)) expect(tiles.find((t) => t.key === `choice:${x.id}`)?.sub).toEqual([`○ ${x.good}`, `× ${x.bad}`]);
    expect(tiles.at(-1)?.sub.join()).toContain('精神力−3');
  });

  it('受け入れないと精神力−3。これだけでは倒れない', () => {
    for (const [mind, after] of [[12, 9], [3, 1], [1, 1]] as const) {
      const s = home(out(50));
      s.player.mind = mind;
      const t = pick(s, 'refuse');
      expect(t.player.mind).toBe(after);
      expect(t.outcome).toBeNull();
      expect(t.player.scars).toBeUndefined();
    }
  });

  it('付いた狂痕は、リザルトとセーブに残る。知らない狂痕のセーブは開かない', () => {
    let s = home(out(50));
    const id = ids(s)[0]!;
    s = pick(s, id);
    expect(s.player.scars).toEqual([id]);
    expect(recordMore(s, c).rows.find((r) => r.label === '狂痕')?.value).toBe(scarsOf(s, c)[0]!.name);
    const load = (x: RunState): boolean => parseSave(JSON.parse(JSON.stringify(wrapRun(x))), c).ok;
    expect(load(s)).toBe(true);
    expect(load({ ...s, player: { ...s.player, scars: ['sc_unknown'] } })).toBe(false);
  });
});

describe('狂痕の効果', () => {
  const base = out(20);
  it('最大値：痛みを忘れた手・味のしない舌', () => {
    expect(withScar('sc_hand').player).toMatchObject({ hpMax: 25, hp: 25, mindMax: 15, mind: 15 });
    expect(withScar('sc_tongue').player).toMatchObject({ hpMax: 24, hp: 24, mindMax: 20 });
    const low = out(20);
    low.player.mind = 6;
    expect(withScar('sc_hand', low).player.mind).toBe(6);
  });

  it('休む：よく聞こえる耳は精神力、眠らない目は体力が半分', () => {
    const rested = (id?: string): [number, number] => {
      let s = out(20);
      if (id) s = withScar(id, s);
      Object.assign(s, { phase: 'hub', locationId: 'base' });
      s.player.hp = 2;
      s.player.mind = 2;
      for (let n = 1; ; n++) {
        const t = step({ ...structuredClone(s), rng: new Rng(n).toState() }, { type: 'rest' }, c);
        if (t.phase !== 'event') return [t.player.hp - 2, t.player.mind - 2];
      }
    };
    const [hp, mind] = rested();
    expect(rested('sc_ear')).toEqual([hp, Math.floor(mind / 2)]);
    expect(rested('sc_eye')).toEqual([Math.floor(hp / 2), mind]);
  });

  it('観察：耳は+2、赤い視界は−2。魅力：借りた声は+2', () => {
    expect(traitSum(withScar('sc_ear'), c, 'decodeBonus') - traitSum(base, c, 'decodeBonus')).toBe(2);
    expect(traitSum(withScar('sc_red'), c, 'decodeBonus') - traitSum(base, c, 'decodeBonus')).toBe(-2);
    expect(checkMod(withScar('sc_voice'), c, 'CHA') - checkMod(base, c, 'CHA')).toBe(2);
    expect(choiceCheckMod(withScar('sc_voice'), c, { id: 'x', label: '', kind: 'auto', success: {} })).toBe(0);
  });

  it('眠らない目：不意打ちを受けない', () => {
    expect(rollOpening(ctx(out(20)), 'ambush')).toBe('ambush');
    expect(rollOpening(ctx(withScar('sc_eye')), 'ambush')).toBe('normal');
  });

  it('数える癖：最初のターンだけAP+2、逃げる判定−2', () => {
    const fight = (s: RunState): RunState => {
      startCombat(ctx(s), { enemies: ['EN01'], start: 'normal' });
      return s;
    };
    const [a, b] = [fight(out(20)), fight(withScar('sc_count'))];
    expect(apMax(b, c) - apMax(a, c)).toBe(2);
    a.combat!.round = b.combat!.round = 2;
    expect(apMax(b, c)).toBe(apMax(a, c));
    expect(traitSum(b, c, 'fleeBonus')).toBe(traitSum(a, c, 'fleeBonus') - 2);
  });

  it('いつもの道：移動した先で襲われない。探索では襲われ、絶望値が1多く上がる', () => {
    const s = withScar('sc_road');
    s.areaNoise['residential'] = 10;
    expect(encounterChance(s, c, 'residential', 'move')).toBe(0);
    expect(encounterChance(s, c, 'residential', 'explore')).toBeGreaterThan(0);
    expect(exploreDespair(s, c)).toBe(exploreDespair(base, c) + 1);
  });

  it('借りた声：仲間の恐怖が1.5倍上がる（切り上げ）。下がる量は変わらない', () => {
    const fear = (id: string | null, d: number): number => {
      const s = out(20, 7, 'takuya');
      if (id) withScar(id, s);
      recruit(ctx(s), c.companions[0]!.id);
      const st = s.companions[0]!;
      st.fear = 40;
      changeFear(ctx(s), st, d);
      return st.fear - 40;
    };
    expect([fear(null, 10), fear('sc_voice', 10), fear('sc_voice', 5), fear('sc_voice', -5)]).toEqual([10, 15, 8, -5]);
  });

  it('赤い視界：強攻撃だけダメージ+3', () => {
    const s = withScar('sc_red');
    expect(weaponRange(s, c, true).map((x, i) => x - weaponRange(base, c, true)[i]!)).toEqual([3, 3]);
    expect(weaponRange(s, c, false)).toEqual(weaponRange(base, c, false));
  });

  it('味のしない舌：料理の回復が半分。薬は変わらない', () => {
    const gain = (scar: boolean, itemId: string): number => {
      const s = scar ? withScar('sc_tongue') : out(20);
      s.player.hp = 1;
      useItemEffect(ctx(s), itemId);
      return s.player.hp - 1;
    };
    const dish = c.items.find((x) => x.dish && (x.use?.hp ?? 0) >= 2)!;
    const med = c.items.find((x) => x.category === 'medical' && (x.use?.hp ?? 0) >= 2)!;
    expect(gain(true, dish.id)).toBe(Math.floor(gain(false, dish.id) / 2));
    expect(gain(true, med.id)).toBe(gain(false, med.id));
  });
});
