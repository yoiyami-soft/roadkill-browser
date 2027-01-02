/** 部品ごとに選ぶ特性と、感染者の強くなり方（GDD C128） */
import { describe, expect, it } from 'vitest';
import { actionAp, executeRound, startCombat, traitAccuracy, weaponRange } from '../../src/core/combat';
import { askPercent, entrustPercent, healBonusPercent, infectionTick } from '../../src/core/companions';
import { CONTENT } from '../../src/core/content';
import { applyEffect, choiceCheckMod, exploreDespair, forEscape, perkOffer, repairMod, step, visibleChoices } from '../../src/core/engine';
import { nextFinds, rollFinds } from '../../src/core/finds';
import { raidChance } from '../../src/core/raid';
import { Rng } from '../../src/core/rng';
import { addAreaNoise, checkMod, type Ctx, encounterChance, growthOf, shaken } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import { takeInValue } from '../../src/core/shop';
import { perkCard } from '../../src/core/story';
import type { CombatActionId, CompanionState, EnemyState, QuestEndingId, RunState } from '../../src/core/types';
import { statSheet } from '../../src/ui/person';
import { CALM_CONTENT, foundRun, shadesSeen } from './fixtures';

const c = CALM_CONTENT;

function ctxOf(s: RunState): Ctx {
  return { s, c, rng: Rng.fromState(s.rng), changes: [] };
}

function inHub(seed = 1, ch = 'aoi', set = 'aoi_a'): RunState {
  let s = foundRun(c, ch, set, seed);
  s = step(s, { type: 'begin' }, c);
  while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
  return s;
}

/** 部品を1つ手に入れて、特性を選べるところ */
function ready(s: RunState, parts = 1, route: QuestEndingId = 'normal'): RunState {
  s.player.pendingPerks.push({ parts, route });
  return s;
}
const ids = (s: RunState): string[] => perkOffer(s, c).map((x) => x.id);
const kind = (id: string): string | undefined => c.perks.find((x) => x.id === id)?.characterId;
const withPerks = (s: RunState, ...perks: string[]): RunState => ((s.player.perks = perks), s);

describe('特性を選ぶ前の1枚（GDD C76・C128）', () => {
  it('部品の数で文が変わる。選べる特性がなければ出ない', () => {
    for (let n = 0; n <= 5; n++) expect(perkCard(ready(inHub(5), n), c)).toEqual({ nth: 1, text: c.text.perkCards.find((x) => x.parts === n)!.text });
    expect(perkCard(inHub(5), c)).toBeNull();
  });

  it('戦闘やイベントの結果を読んでいるあいだは、出さない', () => {
    const s = ready(inHub(5));
    for (const phase of ['combat', 'event', 'notice', 'result'] as const) expect(perkCard({ ...s, phase }, c)).toBeNull();
    expect(perkCard({ ...s, phase: 'area' }, c)).not.toBeNull();
  });
});

describe('特性の候補（GDD C128）', () => {
  it('A4・B3・C2で、1つはキャラ専用。何度見ても同じで、ゲームの乱数を使わない', () => {
    for (const [route, n] of [['special', 4], ['normal', 3], ['cost', 2]] as const) {
      const s = ready(inHub(5, 'miho', 'miho_a'), 1, route);
      const rng = JSON.stringify(s.rng);
      const a = ids(s);
      expect(ids(s)).toEqual(a);
      expect(new Set(a).size).toBe(n);
      expect(a.filter((id) => kind(id) === 'miho')).toHaveLength(1);
      expect(a.filter((id) => kind(id) && kind(id) !== 'miho')).toEqual([]);
      expect(JSON.stringify(s.rng)).toBe(rng);
    }
    expect(perkOffer(inHub(), c)).toEqual([]);
  });

  it('選ぶと身につき、次の候補には出ない。候補にない特性は選べない', () => {
    let s = ready(ready(inHub(3)), 2);
    const first = ids(s)[0]!;
    expect(() => step(s, { type: 'takePerk', id: 'lt_nanami_triage' }, c)).toThrow();
    s = step(s, { type: 'takePerk', id: first }, c);
    expect(s.player.perks).toEqual([first]);
    expect(s.player.pendingPerks).toEqual([{ parts: 2, route: 'normal' }]);
    expect(s.lastResult?.text).toBe(c.perks.find((x) => x.id === first)!.learn);
    expect(ids(s)).not.toContain(first);
  });

  it('専用の特性を取り尽くすと、共通だけで同じ数が出る', () => {
    const s = withPerks(ready(inHub()), ...c.perks.filter((x) => x.characterId === 'aoi').map((x) => x.id));
    expect(perkOffer(s, c)).toHaveLength(3);
    expect(ids(s).every((id) => !kind(id))).toBe(true);
  });

  it('5つ目は、脱出に効く特性が必ず混ざる（ルートCの2つでも）。全部持っていれば、ふつうの特性が出る', () => {
    const esc = c.perks.filter(forEscape).map((x) => x.id);
    for (let seed = 1; seed <= 40; seed++) expect(ids(ready(inHub(seed), 5, 'cost')).some((id) => esc.includes(id)), `${seed}`).toBe(true);
    const all = withPerks(ready(inHub(), 5, 'cost'), ...esc);
    expect(perkOffer(all, c)).toHaveLength(2);
  });

  it('シードが変われば、共通の特性はどれも出てくる', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) for (const id of ids(ready(inHub(seed), 1, 'special'))) seen.add(id);
    expect(c.perks.filter((x) => !x.characterId || x.characterId === 'aoi').filter((x) => !seen.has(x.id)).map((x) => x.name)).toEqual([]);
  });

  it('部品を手に入れると、ルートつきで1つ選べる。能力値も体力も上がらない。4つ目までは、感染者が強くなる知らせが出る', () => {
    const s = inHub();
    const stats = { ...s.player.stats };
    s.player.hp = 5;
    const [q] = s.quests;
    s.currentQuestId = q!.questId;
    applyEffect(ctxOf(s), { type: 'quest', action: 'complete', ending: 'cost' });
    expect(s.player.pendingPerks).toEqual([{ parts: 1, route: 'cost' }]);
    expect(s.player.stats).toEqual(stats);
    expect(s.player.hp).toBe(5);
    expect(s.notices.map((x) => x.title)).toContain(c.text.growth.title);
    // 崩壊の知らせより後に出る
    expect(s.notices.findIndex((x) => x.title === c.text.growth.title)).toBeGreaterThan(s.notices.findIndex((x) => x.title.startsWith('街の崩壊')));
  });
});

describe('感染者の強くなり方（GDD C128）', () => {
  const parts = (s: RunState, n: number): RunState => ((s.parts = c.parts.slice(0, n).map((x) => x.id)), s);
  it('3つ目から攻撃力+1。人間の敵は変わらない', () => {
    const lost = (enemy: string, n: number): number => {
      const s = parts(inHub(4), n);
      s.locationId = 'residential';
      s.equipment.armor = null;
      const ctx = ctxOf(s);
      startCombat(ctx, { enemies: [enemy], start: 'normal' });
      const e = s.combat!.enemies[0]!;
      e.intent = 'bite';
      delete e.heavy;
      s.phase = 'combat';
      const hp = s.player.hp;
      executeRound(ctx, []);
      return hp - s.player.hp;
    };
    expect(lost('EN01', 3)).toBe(lost('EN01', 2) + 1);
    expect(lost('HU01', 5)).toBe(lost('HU01', 0));
  });

  it('大きな一撃は25%から35%へ。2つ目から、2体で会うことがある', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => growthOf(parts(inHub(), n)))).toEqual([
      { heavy: 0.25, pair: 0, power: 0 },
      { heavy: 0.3, pair: 0, power: 0 },
      { heavy: 0.3, pair: 0.15, power: 0 },
      { heavy: 0.35, pair: 0.15, power: 1 },
      { heavy: 0.35, pair: 0.25, power: 1 },
      { heavy: 0.35, pair: 0.25, power: 1 },
    ]);
    const twos = (n: number): number => {
      let k = 0;
      for (let seed = 1; seed <= 250; seed++) {
        const s = parts(inHub(seed), n);
        s.locationId = 'residential';
        s.phase = 'area';
        s.areaNoise['residential'] = 10;
        s.eventCounts = { ...shadesSeen('residential'), ...Object.fromEntries(CONTENT.events.filter((e) => e.odd || e.doubt).map((e) => [e.id, 9])) };
        const x = step(s, { type: 'explore' }, c);
        if (x.phase === 'combat' && x.combat!.enemies.length === 2 && x.combat!.enemies.every((e) => !c.enemies.find((d) => d.id === e.enemyId)!.human)) k++;
      }
      return k;
    };
    expect(twos(4)).toBeGreaterThan(twos(0) + 10);
  });
});

describe('特性の効き目', () => {
  it('［打たれ強さ］は体力の最大値と体力を上げる', () => {
    let s = ready(inHub());
    // 候補に［打たれ強さ］が入るシードを探す
    for (let seed = 1; seed < 200 && !ids(s).includes('lt_tough'); seed++) s = ready(inHub(seed));
    const hp = s.player.hp;
    s = step(s, { type: 'takePerk', id: 'lt_tough' }, c);
    expect(s.player.hpMax).toBe(24);
    expect(s.player.hp).toBe(Math.min(24, hp + 4));
  });

  it('戦闘：［急ぎの手当て］で応急処置が3AP、［工具さばき］はレンチのときだけ命中+1', () => {
    const s = inHub(1, 'nanami', 'nanami_a');
    expect(actionAp(s, c, 'heal')).toBe(5);
    s.player.perks = ['lt_nanami_triage'];
    expect(actionAp(s, c, 'heal')).toBe(3);
    const t = inHub(1, 'takuya', 'takuya_a');
    t.player.perks = ['lt_takuya_tools'];
    expect(t.equipment.weapon?.itemId).toBe('w_wrench');
    expect(traitAccuracy(t, c)).toBe(1);
    t.equipment.weapon = null;
    expect(traitAccuracy(t, c)).toBe(0);
    t.player.perks.push('lt_steady_aim');
    expect(traitAccuracy(t, c)).toBe(1);
  });

  it('敏捷・修理・判定・治療の補正', () => {
    const s = inHub();
    const agi = checkMod(s, c, 'AGI');
    s.player.perks = ['lt_aoi_march'];
    expect(checkMod(s, c, 'AGI')).toBe(agi + 1);
    // 人物画面では、装備の分に数えない
    expect(statSheet(s, c).rows.find((r) => r.stat === 'AGI')?.gear).toBe(0);
    const t = inHub(1, 'toko', 'toko_a');
    const cha = checkMod(t, c, 'CHA');
    const rep = repairMod(t, c);
    t.player.perks = ['lt_toko_persist'];
    expect(checkMod(t, c, 'CHA')).toBe(cha + 1);
    t.player.perks.push('lt_takuya_engine');
    expect(repairMod(t, c)).toBe(rep + 2);
    const n = inHub(1, 'nanami', 'nanami_a');
    n.player.perks = ['lt_first_aid'];
    expect(healBonusPercent(n, c)).toBe(100);
  });

  it('［忍び足］で気配の増え方が1減る。［経過観察］で感染の進みが毎時+4', () => {
    const s = inHub();
    s.locationId = 'residential';
    s.player.perks = ['lt_soft_steps'];
    addAreaNoise(ctxOf(s), 3);
    expect(s.areaNoise['residential']).toBe(2);
    const n = inHub(1, 'nanami', 'nanami_b');
    n.player.infection = 30;
    n.player.perks = ['lt_nanami_watch'];
    const before = n.clock;
    n.clock += 120;
    infectionTick(ctxOf(n), before);
    expect(n.player.infection).toBe(38);
  });

  it('［打ち解け上手］［肝っ玉］で、仲間と話したときの信頼・恐怖の変化が大きくなる', () => {
    let s = inHub(1, 'miho', 'miho_a');
    s.companions = [];
    applyEffect(ctxOf(s), { type: 'recruit', companionId: 'gen' });
    s.player.perks = ['lt_easygoing', 'lt_miho_guts'];
    const st = s.companions[0]!;
    const trust = st.trust;
    const fear = st.fear;
    s = step(s, { type: 'talk', companionId: 'gen' }, c);
    expect(s.companions[0]!.trust).toBe(Math.min(100, trust + 7));
    expect(s.companions[0]!.fear).toBe(Math.max(0, fear - 7));
  });

  /** 1体と戦っているところ */
  const fight = (perks: string[], enemy = 'EN01', seed = 1, prep?: (s: RunState) => void): { s: RunState; ctx: Ctx; e: EnemyState } => {
    const s = withPerks(inHub(seed), ...perks);
    s.locationId = 'residential';
    s.player.hp = s.player.hpMax = 60;
    prep?.(s);
    const ctx = ctxOf(s);
    startCombat(ctx, { enemies: [enemy], start: 'normal' });
    s.phase = 'combat';
    return { s, ctx, e: s.combat!.enemies[0]! };
  };

  it('APの減る特性：構える・突き飛ばす・仲間に頼む・振りほどく・強攻撃・重い武器', () => {
    const s = inHub();
    const ap = (id: CombatActionId, ...perks: string[]): number => actionAp(withPerks(s, ...perks), c, id);
    expect([ap('guard'), ap('guard', 'lt_breakfall')]).toEqual([6, 4]);
    expect([ap('push'), ap('push', 'lt_aoi_distance')]).toEqual([6, 4]);
    expect([ap('ask'), ap('ask', 'lt_in_step')]).toEqual([4, 2]);
    expect([ap('shake'), ap('shake', 'lt_nanami_release')]).toEqual([4, 2]);
    s.equipment.weapon = { itemId: 'w_shovel', qty: 1, durability: 15 };
    expect([ap('attack'), ap('strong')]).toEqual([5, 7]);
    expect([ap('attack', 'lt_takuya_weight'), ap('strong', 'lt_takuya_weight', 'lt_step_in')]).toEqual([4, 5]);
    s.equipment.weapon = { itemId: 'w_wrench', qty: 1, durability: 21 };
    expect(ap('attack', 'lt_takuya_weight')).toBe(3);
  });

  it('［すきを突く］は止まっている敵にだけ+3、［まな板の手つき］は包丁だけ+2', () => {
    const { s, e } = fight(['lt_opening']);
    const base = weaponRange(withPerks(s), c, false);
    s.player.perks = ['lt_opening'];
    e.intent = 'bite';
    expect(weaponRange(s, c, false, e)).toEqual(base);
    e.intent = 'stunned';
    expect(weaponRange(s, c, false, e)).toEqual(base.map((n) => n + 3));
    s.player.perks = ['lt_miho_board'];
    expect(weaponRange(s, c, false)).toEqual(base);
    s.equipment.weapon = { itemId: 'w_home_knife', qty: 1, durability: 18 };
    const knife = weaponRange(withPerks(s), c, false);
    expect(weaponRange(withPerks(s, 'lt_miho_board'), c, false)).toEqual(knife.map((n) => n + 2));
  });

  it('［聞き耳］は最初の観察だけ必ず成功、［声の高さ］は2手分かる', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { s, ctx, e } = fight(['lt_listener'], 'EN01', seed, (r) => (r.player.stats.PER = -9));
      executeRound(ctx, [{ action: 'observe', target: e.uid }, { action: 'observe', target: e.uid }]);
      expect(e.known, `${seed}`).toBe(1);
      const two = fight(['lt_listener', 'lt_nanami_pitch'], 'EN01', seed);
      executeRound(two.ctx, [{ action: 'observe', target: two.e.uid }]);
      expect(two.e.known).toBe(2);
      expect(s.combat!.observed).toBe(true);
    }
  });

  it('［言い直し］は1戦闘に1回だけ、失敗しても激昂しない', () => {
    const { ctx, e, s } = fight(['lt_restate']);
    const wrong = e.answer.map(() => (e.answer[0]! + 1) % 3);
    expect(wrong).not.toEqual(e.answer);
    executeRound(ctx, [{ action: 'answer', target: e.uid, sequence: wrong }]);
    expect(e.rage).toBe(0);
    expect(s.combat!.roundLog.join('')).toContain('言い直し');
    executeRound(ctx, [{ action: 'answer', target: e.uid, sequence: wrong }]);
    expect(e.rage).toBe(2);
  });

  it('［あやす声］は精神力+2、［聞き出す順番］は止まるのが1ターン長い', () => {
    const plain = fight([], 'EN01', 1, (r) => (r.player.mind = 10));
    executeRound(plain.ctx, [{ action: 'answer', target: plain.e.uid, sequence: plain.e.answer }]);
    const good = fight(['lt_miho_soothe', 'lt_toko_order'], 'EN01', 1, (r) => (r.player.mind = 10));
    executeRound(good.ctx, [{ action: 'answer', target: good.e.uid, sequence: good.e.answer }]);
    expect(good.s.player.mind).toBe(plain.s.player.mind + 2);
    expect(good.e.stun).toBe(plain.e.stun + 1);
  });

  it('［逃げ足］は逃げても絶望値が上がらない。［引き返す勇気］は追い打ちを受けない', () => {
    const flee = (perks: string[], agi: number): RunState => {
      const x = fight(perks, 'EN01', 3, (r) => (r.player.stats.AGI = agi));
      x.e.intent = 'echo';
      for (let i = 0; i < 40 && !x.s.combat!.over; i++) executeRound(x.ctx, [{ action: 'flee' }]);
      return x.s;
    };
    const calm = flee(['lt_quick_feet'], 20);
    const usual = flee([], 20);
    expect([calm.combat!.over, usual.combat!.over]).toEqual(['fled', 'fled']);
    expect(usual.despair - calm.despair).toBe(3);
    const miss = (perks: string[]): number => {
      const { s, ctx, e } = fight(perks, 'EN01', 3, (r) => (r.player.stats.AGI = -20));
      e.intent = 'echo';
      executeRound(ctx, [{ action: 'flee' }]);
      return s.player.hp;
    };
    expect(miss([])).toBeLessThan(60);
    expect(miss(['lt_aoi_turn_back'])).toBe(60);
  });

  it('［踏みこみ］は、強攻撃を外しても体勢を崩さない', () => {
    const off = (perks: string[]): number => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const { s, ctx, e } = fight(perks, 'EN01', seed, (r) => (r.player.stats.PER = -20));
        executeRound(ctx, [{ action: 'strong', target: e.uid }]);
        if (s.combat!.offBalance) n++;
      }
      return n;
    };
    expect(off([])).toBeGreaterThan(10);
    expect(off(['lt_step_in'])).toBe(0);
  });

  it('［物持ち］［薬の配分］は、およそ決まった割合で減らない', () => {
    let worn = 0;
    let used = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { s, ctx, e } = fight(['lt_careful_use', 'lt_nanami_dose'], 'EN01', seed, (r) => {
        r.player.stats.PER = 20;
        r.equipment.weapon = { itemId: 'w_wrench', qty: 1, durability: 21 };
        r.inventory = [{ itemId: 'm_bandage', qty: 1 }];
      });
      executeRound(ctx, [{ action: 'heal' }, { action: 'attack', target: e.uid }]);
      if (s.equipment.weapon!.durability === 20) worn++;
      if (!s.inventory.some((x) => x.itemId === 'm_bandage')) used++;
    }
    expect(worn / 200).toBeGreaterThan(0.3);
    expect(worn / 200).toBeLessThan(0.65);
    expect(used / 200).toBeGreaterThan(0.58);
    expect(used / 200).toBeLessThan(0.82);
  });

  it('［手早い捜索］［風下］［戸締まり］［締め切り前］［息を合わせる］の数字', () => {
    const s = inHub();
    s.parts = [c.parts[0]!.id];
    const d = exploreDespair(s, c);
    expect(exploreDespair(withPerks(s, 'lt_quick_search'), c)).toBe(d - 1);
    withPerks(s);
    const out = encounterChance(s, c, 'hospital', 'explore');
    const move = encounterChance(s, c, 'hospital', 'move');
    withPerks(s, 'lt_aoi_downwind');
    expect(encounterChance(s, c, 'hospital', 'explore')).toBeCloseTo(out - 0.1);
    expect(encounterChance(s, c, 'hospital', 'move')).toBe(move);
    s.despair = 90;
    const raid = raidChance(withPerks(s), c, 'night');
    expect(raidChance(withPerks(s, 'lt_lock_up'), c, 'night')).toBe(raid - 10);
    s.player.mind = 5;
    expect([shaken(withPerks(s), c), shaken(withPerks(s, 'lt_toko_deadline'), c)]).toEqual([2, 0]);
  });

  it('［作り置き］は囮・包帯が2つ、［煮炊きの工夫］は3時間長く効く、［締め直し］は休むと耐久が5戻る', () => {
    let s = withPerks(inHub(), 'lt_takuya_batch', 'lt_slow_cook', 'lt_takuya_tighten');
    s.materials = { medicine: 5, cloth: 5, metal: 5, food: 5, water: 5, nails: 5, tape: 5 };
    s.inventory = [{ itemId: 'c_bento', qty: 1 }];
    s = step(s, { type: 'craft', recipeId: 'r_bandage' }, c);
    expect(s.inventory.find((x) => x.itemId === 'm_bandage')?.qty).toBe(2);
    s = step(s, { type: 'useItem', index: 0 }, c);
    expect(s.player.meal!.until - s.clock).toBe(360 + 180);
    s.equipment.weapon = { itemId: 'w_wrench', qty: 1, durability: 10 };
    s.base.barricade = 3;
    s = step(s, { type: 'rest' }, c);
    expect(s.equipment.weapon!.durability).toBe(15);
  });

  it('［値札を読む］は、欲しがっていない物も満額で引き取る', () => {
    const s = inHub(1, 'miho', 'miho_a');
    const refs = c.materials.map((m) => ({ kind: 'material' as const, id: m.id }));
    const usual = refs.map((r) => takeInValue(s, c, r));
    const full = refs.map((r) => takeInValue(withPerks(s, 'lt_miho_tags'), c, r));
    expect(full).toEqual(refs.map((r) => Math.max(1, Math.floor(c.materials.find((m) => m.id === r.id)!.value))));
    expect(full.reduce((a, b) => a + b)).toBeGreaterThan(usual.reduce((a, b) => a + b));
  });

  it('［足で書く］は最初の探索だけ1つ多い。［情報網］の表示は、本当に見つかる物と同じ', () => {
    const count = (s: RunState, nth: number): number => rollFinds(s, c, 'residential', nth).reduce((n, x) => n + x.qty, 0);
    for (let seed = 1; seed <= 40; seed++) {
      const s = inHub(seed, 'toko', 'toko_a');
      const [one, two] = [count(s, 1), count(s, 2)];
      withPerks(s, 'lt_toko_legwork');
      expect(count(s, 1)).toBeGreaterThan(one);
      expect(count(s, 2)).toBe(two);
      expect(nextFinds(s, c, 'residential')).toBeNull();
      withPerks(s, 'lt_toko_network');
      const told = nextFinds(s, c, 'residential')!;
      expect(told.length).toBe(rollFinds(s, c, 'residential', 1).length);
      s.areaExplores = { residential: 1 };
      expect(nextFinds(s, c, 'residential')!.length).toBe(rollFinds(s, c, 'residential', 2).length);
    }
  });

  it('［下見］で脱出の戦いは先制、［運転の勘］で脱出の判定+2', () => {
    for (const route of c.escapeRoutes) {
      const at = (...perks: string[]): RunState => {
        const s = withPerks(inHub(2), ...perks);
        s.vehicle.repaired = true;
        return step(s, { type: 'escape', routeId: route.id }, c);
      };
      const check = (s: RunState): number => choiceCheckMod(s, c, visibleChoices(s, c).find((x) => x.kind === 'check')!);
      expect(check(at('lt_road_sense'))).toBe(check(at()) + 2);
      const fightOf = (s: RunState): RunState => step(s, { type: 'choose', choiceId: visibleChoices(s, c).find((x) => x.kind === 'auto' && x.success.effects?.some((e) => e.type === 'combat'))!.id }, c);
      expect(fightOf(at('lt_scouting')).combat!.opening).toBe('first');
      expect(fightOf(at()).combat!.opening).toBe('normal');
    }
  });

  it('［受け流し］で、けがをする割合が下がる', () => {
    const def = c.enemies.find((x) => x.wound?.on === 'hit')!;
    const hurt = (perks: string[]): number => {
      let n = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const { s, ctx, e } = fight(perks, def.id, seed);
        e.intent = 'bite';
        executeRound(ctx, []);
        if (s.player.conditions.some((x) => x.id === def.wound!.conditionId)) n++;
      }
      return n;
    };
    const usual = hurt([]);
    expect(usual).toBeGreaterThan(20);
    expect(hurt(['lt_deflect'])).toBeLessThan(usual * 0.75);
  });

  it('［打ち解け上手］で、頼む・まかせるの成功率+10%（上限は同じ）', () => {
    const st = { trust: 40 } as CompanionState;
    expect(askPercent(st, 10)).toBe(80);
    expect(askPercent({ ...st, trust: 90 }, 10)).toBe(90);
    expect(entrustPercent(st, false, 10)).toBe(entrustPercent(st, false) + 10);
  });
});

describe('前の版のセーブ', () => {
  it('P3の途中データは、特性なしとして読み込める', () => {
    const s = inHub();
    const file = JSON.parse(JSON.stringify(wrapRun(s))) as Record<string, unknown>;
    const run = file['run'] as Record<string, unknown>;
    delete (run['player'] as Record<string, unknown>)['perks'];
    delete (run['player'] as Record<string, unknown>)['pendingPerks'];
    run['contentVersion'] = 3;
    const r = parseSave({ ...file, schemaVersion: 3, contentVersion: 3 }, c);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.save.run.player.perks).toEqual([]);
  });

  it('レベルのあった版：取った特性と上げた能力値は残り、選んでいないレベルアップは特性の選択に替わる', () => {
    const s = inHub();
    s.parts = [c.parts[0]!.id, c.parts[1]!.id];
    s.player.stats.STR += 1;
    const file = JSON.parse(JSON.stringify(wrapRun(s))) as Record<string, unknown>;
    const run = file['run'] as Record<string, unknown>;
    const { perks: _p, pendingPerks: _n, ...player } = run['player'] as Record<string, unknown>;
    const old = { ...file, schemaVersion: 6, contentVersion: 6, run: { ...run, contentVersion: 6, player: { ...player, level: 3, xp: 230, pendingLevelUps: 1, levelTraits: ['lt_aoi_march'] } } };
    const r = parseSave(old, c);
    expect(r.ok, r.ok ? '' : r.reason).toBe(true);
    if (!r.ok) return;
    const p = r.save.run.player;
    expect(p.perks).toEqual(['lt_aoi_march']);
    expect(p.pendingPerks).toEqual([{ parts: 2, route: 'normal' }]);
    expect(p.stats).toEqual(s.player.stats);
    for (const k of ['level', 'xp', 'pendingLevelUps', 'levelTraits']) expect(p).not.toHaveProperty(k);
    expect(ids(r.save.run)).toHaveLength(3);
  });

  it('知らない特性のidがあるデータは読み込まない', () => {
    const s = inHub();
    s.player.perks = ['lt_unknown'];
    expect(parseSave(JSON.parse(JSON.stringify(wrapRun(s))), c).ok).toBe(false);
  });
});
