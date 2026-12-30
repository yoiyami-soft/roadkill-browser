import { describe, expect, it } from 'vitest';
import { rollOpening, startCombat } from '../../src/core/combat';
import { CONTENT as c } from '../../src/core/content';
import { canRest, exploreDespair, newRun, step } from '../../src/core/engine';
import { findCount } from '../../src/core/finds';
import { carryOf, emptyMeta, mergeRun, parseMeta } from '../../src/core/meta';
import { newsStage, pickNews } from '../../src/core/news';
import { raidChance } from '../../src/core/raid';
import { Rng } from '../../src/core/rng';
import { areaRisk, collapseCount, type Ctx, countItem } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import { shopStock } from '../../src/core/shop';
import { calamityPages } from '../../src/core/story';
import type { Content, RunState } from '../../src/core/types';
import { clinicCost } from '../../src/core/clinic';
import { simulate } from '../../src/devtools/sim';
import { chooseRain } from '../../src/ui/audio/choose';
import { CALM_CONTENT } from './fixtures';

const run = (seed = 1) => newRun(c, 'aoi', 'aoi_b', seed);

describe('雨は、いつもの天気（GDD C116）', () => {
  it('雨は災厄ではない。効果の数字は、前の「長雨」と同じ', () => {
    expect(c.calamities.some((x) => x.id === 'CA01')).toBe(false);
    expect(c.rain).toMatchObject({ noiseReduce: 1, ambushUp: 10 });
    expect(JSON.stringify([c.events, c.locations, c.companions, c.text])).not.toContain('CA01');
  });

  it('災厄がなくても、雨の音・騒音・不意打ちの効果がある', () => {
    // ［サバイバーの勘］（不意打ちを受けない）のない特性で測る
    const s = { ...newRun(c, 'aoi', 'aoi_a', 1), calamityId: null };
    expect(chooseRain(s, 'residential')).toBe('outdoor');
    const ambushes = (x: Content): number => {
      let n = 0;
      for (let seed = 0; seed < 4000; seed++) {
        const ctx: Ctx = { s, c: x, rng: new Rng(seed * 7919), changes: [] };
        if (rollOpening(ctx, 'random') === 'ambush') n++;
      }
      return n / 4000;
    };
    // 重みは、先制30・ふつう50・不意打ち20＋雨10
    expect(ambushes(c)).toBeCloseTo(30 / 110, 1);
    expect(ambushes(c)).toBeGreaterThan(ambushes({ ...c, rain: { ...c.rain, ambushUp: 0 } }) + 0.04);
  });

  it('大きな騒音は、雨で1減る', () => {
    const noiseAfter = (x: Content): number => {
      const s = structuredClone(run());
      s.phase = 'area';
      s.locationId = 'residential';
      s.inventory.push({ itemId: 't_molotov', qty: 1 });
      const ctx: Ctx = { s, c: x, rng: new Rng(5), changes: [] };
      startCombat(ctx, { enemies: ['EN01', 'EN01'], start: 'first' });
      s.phase = 'combat';
      return step(s, { type: 'combatExecute', actions: [{ action: 'throw' }] }, x).combat!.noise;
    };
    expect(noiseAfter({ ...c, rain: { ...c.rain, noiseReduce: 0 } }) - noiseAfter(c)).toBe(1);
  });

  it('前の版のセーブ（災厄が長雨）は、「災厄なし」として続けられる。知らない災厄は読み込まない', () => {
    const load = (calamityId: unknown) => parseSave(JSON.parse(JSON.stringify({ ...wrapRun(run()), run: { ...run(), calamityId } })), c);
    const old = load('CA01');
    expect(old.ok).toBe(true);
    if (old.ok) {
      expect(old.save.run.calamityId).toBeNull();
      expect(old.save.run).toEqual({ ...run(), calamityId: null });
      expect(step(old.save.run, { type: 'begin' }, c).notices.map((n) => n.view)).toEqual(['notebook']);
    }
    expect(load(null).ok).toBe(true);
    expect(load('CA99').ok).toBe(false);
    expect(load(undefined).ok).toBe(false);
  });

  it('始めに見せる知らせが1つもなくても、拠点から始められる', () => {
    const s = { ...run(), calamityId: null };
    s.quests = s.quests.map(({ lead: _lead, ...q }) => q);
    expect(step(s, { type: 'begin' }, c)).toMatchObject({ phase: 'hub', notices: [] });
  });
});

/** その災厄だけが出るデータ */
const only = (id: string): Content => ({ ...c, calamities: c.calamities.filter((x) => x.id === id) });
const start = (id: string, ch = 'aoi', set = 'aoi_a', seed = 1): RunState => newRun(only(id), ch, set, seed);
const calm = (ch = 'aoi', set = 'aoi_a', seed = 1): RunState => newRun(CALM_CONTENT, ch, set, seed);

describe('災厄8つ（GDD C117）', () => {
  it('周の始めに1つ決まる。8つとも出る。前の周と同じ物は出ない', () => {
    const seen: Record<string, number> = {};
    for (let seed = 1; seed <= 1600; seed++) {
      const id = newRun(c, 'aoi', 'aoi_a', seed * 7919).calamityId!;
      seen[id] = (seen[id] ?? 0) + 1;
      expect(newRun(c, 'aoi', 'aoi_a', seed * 7919, { fragments: [], decoded: [], calamity: id }).calamityId).not.toBe(id);
    }
    expect(Object.keys(seen).sort()).toEqual(c.calamities.map((x) => x.id).sort());
    expect(c.calamities).toHaveLength(8);
    for (const n of Object.values(seen)) expect(Math.abs(n - 200)).toBeLessThan(60);
  });

  it('前の周の災厄は、周回の記録が覚えている。前の版の記録では、まだない', () => {
    const s = start('cal_dry');
    const m = mergeRun(emptyMeta(), s, c).meta;
    expect(carryOf(m).calamity).toBe('cal_dry');
    expect(parseMeta(JSON.parse(JSON.stringify(m)), c).calamity).toBe('cal_dry');
    const { calamity: _calamity, ...old } = m;
    expect(parseMeta(old, c)).toEqual({ ...m, calamity: null });
    // 「災厄なし」の周（前の版のセーブ）では、覚えている物を消さない
    expect(mergeRun(m, { ...s, calamityId: null }, c).meta.calamity).toBe('cal_dry');
  });

  it('災厄で変わる所のほかは、「災厄なし」の周と同じ始まりになる', () => {
    for (const x of c.calamities) {
      const a = start(x.id);
      const b = calm();
      expect(a.quests, x.id).toEqual(b.quests);
      expect(a.vehicleId, x.id).toBe(b.vehicleId);
      expect(a.equipment, x.id).toEqual(b.equipment);
    }
  });

  it('知らせは、話のページ → 説明 → 手帳の順。話は承認ずみの文章のまま（{name} は残らない）', () => {
    for (const x of c.calamities) {
      const s = step(start(x.id), { type: 'begin' }, only(x.id));
      expect(s.notices.map((n) => n.view), x.id).toEqual(['calamity', 'notebook']);
      expect(s.notices[0]!.title).toBe(`災厄：${x.name}`);
      const pages = calamityPages(s, only(x.id))!.pages;
      expect(pages.length).toBe(x.pages.length);
      expect(pages.map((p) => p.text).join('')).not.toContain('{');
      const next = step(s, { type: 'ackNotice' }, only(x.id));
      expect(calamityPages(next, only(x.id))).toBeNull();
    }
    const two = step(start('cal_two'), { type: 'begin' }, only('cal_two'));
    const mate = c.companions.find((x) => x.id === two.companions[0]!.id)!;
    expect(calamityPages(two, only('cal_two'))!.pages[1]!.text).toMatch(new RegExp(`^${mate.name}だった。`));
  });

  it('挿絵は1つの災厄に1枚で、8枚とも用意されている', () => {
    const files = Object.keys(import.meta.glob('../../assets/scenes/scene_ev_cal_*.png')).map((x) => x.replace(/^.*scene_ev_(.+)\.png$/, '$1'));
    const used = c.calamities.map((x) => [...new Set(x.pages.flatMap((p) => p.illust ?? []))]);
    expect(used.map((x) => x.length)).toEqual(Array(8).fill(1));
    expect(used.flat().sort()).toEqual(files.sort());
  });

  it('災厄のある周は、保存して読み込める', () => {
    for (const x of c.calamities) {
      const s = start(x.id);
      const r = parseSave(JSON.parse(JSON.stringify(wrapRun(s))), c);
      expect(r.ok && r.save.run, x.id).toEqual(JSON.parse(JSON.stringify(s)));
    }
  });

  it('最初から起きている崩壊は、数えない：探索の絶望値・ニュース・あとの抽選・襲撃・桐野医院', () => {
    const base = calm();
    for (const x of c.calamities.filter((y) => y.effects.worldChange)) {
      const k = only(x.id);
      const s = start(x.id);
      expect(s.worldChanges, x.id).toEqual([x.effects.worldChange]);
      expect(collapseCount(s, k)).toBe(0);
      expect(exploreDespair(s, k)).toBe(exploreDespair(base, CALM_CONTENT));
      expect(raidChance(s, k, 'night')).toBe(raidChance(base, CALM_CONTENT, 'night'));
      // 「報道停止」は3つ目から。最初からの1つは数えないので、次の崩壊にはならない。同じ崩壊も、もう出ない
      for (let seed = 1; seed <= 200; seed++) expect([x.effects.worldChange, 'WC04']).not.toContain(start(x.id, 'aoi', 'aoi_a', seed).nextWorldChange);
      // 崩壊が2つ起きても、桐野医院で渡す数は1つのまま。3つで2つになる
      const others = c.worldChanges.map((w) => w.id).filter((id) => id !== x.effects.worldChange);
      const at = (n: number): RunState => ({ ...s, worldChanges: [x.effects.worldChange!, ...others.slice(0, n)] });
      expect([clinicCost(at(2), k), clinicCost(at(3), k)]).toEqual([1, 2]);
    }
    // 同じ崩壊でも、災厄なしの周にあとから起きたら、数える
    expect(collapseCount({ ...base, worldChanges: ['WC01'] }, c)).toBe(1);
  });

  it('灯の消えた街：不意打ちされにくい。ラジオの話は、最初から聞ける', () => {
    const k = only('cal_dark');
    const rate = (s: RunState, x: Content): number => {
      let n = 0;
      for (let seed = 0; seed < 4000; seed++) if (rollOpening({ s, c: x, rng: new Rng(seed * 7919), changes: [] }, 'random') === 'ambush') n++;
      return n / 4000;
    };
    const s = start('cal_dark');
    expect(rate(s, k)).toBeLessThan(rate(calm(), CALM_CONTENT) - 0.05);
    expect(newsStage(s, k)).toBe(2);
    expect(pickNews(s, k)?.when).toBe('dark');
  });

  it('涸れた街：八木質店の品物が6つ。始めの4つは「災厄なし」と同じ', () => {
    const s = shopStock(start('cal_dry'), only('cal_dry'));
    expect(s).toHaveLength(6);
    expect(s.slice(0, 4)).toEqual(shopStock(calm(), CALM_CONTENT));
  });

  it('無法の街：話して退かせた人間が、荷物を置いていく。ほかの周では置いていかない', () => {
    const talk = (k: Content, run0: RunState): RunState => {
      const s = structuredClone(run0);
      Object.assign(s, { phase: 'area', locationId: 'station' });
      s.player.stats.CHA = 20;
      const ctx: Ctx = { s, c: k, rng: Rng.fromState(s.rng), changes: [] };
      startCombat(ctx, { enemies: ['HU01'], start: 'first' });
      s.phase = 'combat';
      const e = s.combat!.enemies[0]!;
      return step(s, { type: 'combatExecute', actions: [{ action: 'talk', target: e.uid }] }, k);
    };
    const k = only('cal_lawless');
    let left = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const a = talk(k, { ...start('cal_lawless', 'aoi', 'aoi_a', seed), rng: new Rng(seed).toState() });
      if (a.combat?.over !== 'win') continue;
      expect(a.combat.enemies[0]!.persuaded).toBe(true);
      expect(a.combat.result!.loot.length).toBeGreaterThan(0);
      const b = talk(CALM_CONTENT, { ...calm('aoi', 'aoi_a', seed), rng: new Rng(seed).toState() });
      if (b.combat?.over === 'win') expect(b.combat.result!.loot).toEqual([]);
      left++;
    }
    expect(left).toBeGreaterThan(5);
  });

  it('群れの街：駅前は危険度が1下がり、商店街は上がる。油の切れた街：幹線道路で見つかる物が1つ増える', () => {
    const risk = (id: string, area: string): number => areaRisk(start(id), only(id), area) - areaRisk(calm(), CALM_CONTENT, area);
    expect([risk('cal_horde', 'station'), risk('cal_horde', 'shopping'), risk('cal_horde', 'school')]).toEqual([-1, 2, 0]);
    expect(findCount(start('cal_fuel'), only('cal_fuel'), 'highway')).toBe(3);
    expect(findCount(start('cal_fuel'), only('cal_fuel'), 'industrial')).toBe(2);
  });

  it('傷を負った日：脚の裂傷と医療キット。医療キットで治せる', () => {
    const s = start('cal_wound');
    expect(s.player.conditions.map((x) => x.id)).toEqual(['leg_cut']);
    expect(countItem(s, 'm_medkit')).toBe(countItem(calm(), 'm_medkit') + 1);
    const healed = step({ ...s, phase: 'hub' }, { type: 'useItem', index: s.inventory.findIndex((e) => e.itemId === 'm_medkit') }, only('cal_wound'));
    expect(healed.player.conditions).toEqual([]);
    expect(canRest(healed, only('cal_wound')).ok).toBe(true);
  });

  it('ふたりの家：食材と水はなく、仲間が1人いる。8人の誰にもなる。美穂の時は出ない', () => {
    const mates = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = start('cal_two', 'nanami', 'nanami_a', seed * 7919);
      expect([s.materials['food'] ?? 0, s.materials['water'] ?? 0]).toEqual([0, 0]);
      expect(s.companions.map((x) => x.status)).toEqual(['with']);
      mates.add(s.companions[0]!.id);
      expect(newRun(c, 'miho', 'miho_a', seed * 7919).calamityId).not.toBe('cal_two');
    }
    expect(mates.size).toBe(c.companions.length);
  });

  it('逃げ遅れた日：絶望値が10高く、レベル2（特性を1つ選べる）', () => {
    const s = start('cal_late');
    expect(s.despair).toBe(calm().despair + 10);
    expect(s.stats.despairMax).toBe(s.despair);
    expect(s.player).toMatchObject({ level: 2, xp: 100, pendingLevelUps: 1 });
  });

  it('どの災厄でも、最後まで遊べる', () => {
    for (const x of c.calamities)
      for (const [ch, set] of [['aoi', 'aoi_b'], ['takuya', 'takuya_a']] as const)
        for (let seed = 1; seed <= 4; seed++) {
          const r = simulate(only(x.id), seed * 7919, 'questSub', ch, set, 8000);
          expect(['clear', 'defeat'], `${x.id} ${ch} ${seed} ${r.error ?? ''}`).toContain(r.outcome);
        }
  }, 60000);
});
