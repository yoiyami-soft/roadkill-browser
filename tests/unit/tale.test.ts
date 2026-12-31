import { describe, expect, it } from 'vitest';
import { canReserve, startCombat } from '../../src/core/combat';
import { CONTENT as c } from '../../src/core/content';
import { choiceCheckMod, newRun, startEvent, step } from '../../src/core/engine';
import { rollFinds } from '../../src/core/finds';
import { carryOf, emptyMeta, mergeRun, parseMeta } from '../../src/core/meta';
import { Rng } from '../../src/core/rng';
import { checkMod, lootWeights } from '../../src/core/rules';
import { shopLineup } from '../../src/core/shop';
import { nextTale, TALE_STEPS } from '../../src/core/tales';
import type { EventDef, RunState } from '../../src/core/types';
import { areaMarks, areaTag, taleRow } from '../../src/ui/plan';
import { recordMain } from '../../src/ui/result';
import { chooseUntil } from './fixtures';

/** 主人公ごとの専用の話（GDD C135）と、葵の話「五人目」・発煙筒（C136） */
const at = (area: string, tale = 0, who = 'aoi', seed = 7): RunState => ({ ...newRun(c, who, `${who}_a`, seed), phase: 'area', locationId: area, notices: [], ...(tale ? { tale } : {}) });
const evOf = (n: number): EventDef => c.events.find((e) => e.tale?.who === 'aoi' && e.tale.step === n)!;
const open = (n: number): RunState => {
  const s = at(evOf(n).area, n - 1);
  startEvent({ s, c, rng: new Rng(1), changes: [] }, evOf(n));
  return s;
};
const flares = (s: RunState): number => s.inventory.filter((x) => x.itemId === 't_flare').reduce((n, x) => n + x.qty, 0);
/** 選んだあと、結果と、選択肢が1つだけの続きを、最後まで読む */
const readOut = (s: RunState): RunState => {
  for (let i = 0; i < 8 && s.event; i++) s = step(s, s.event.result ? { type: 'continue' } : { type: 'choose', choiceId: evNode(s).choices[0]!.id }, c);
  return s;
};
const evNode = (s: RunState) => c.events.find((e) => e.id === s.event!.eventId)!.nodes[s.event!.nodeId]!;

describe('主人公ごとの専用の話', () => {
  it('その主人公の時だけ、決まった場所の探索で、順番に、敵より先に出る', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const first = step({ ...at('station', 0, 'aoi', seed), areaNoise: { station: 10 } }, { type: 'explore' }, c);
      // 活路が見つかる回だけは、そちらが先
      if (!first.event || c.events.find((e) => e.id === first.event!.eventId)?.kind !== 'call') expect(first.event?.eventId).toBe('ev_tale_aoi_1');
      expect(step(at('station', 0, 'miho', seed), { type: 'explore' }, c).event?.eventId ?? '').not.toContain('ev_tale');
      expect(step(at('residential', 0, 'aoi', seed), { type: 'explore' }, c).event?.eventId ?? '').not.toContain('ev_tale');
      expect(step(at('station', 1, 'aoi', seed), { type: 'explore' }, c).event?.eventId ?? '').not.toContain('ev_tale');
    }
  });

  it('日程表を持っていくと先へ進む。触らずに離れると、また会える（3回まで）', () => {
    expect(readOut(step(open(1), { type: 'choose', choiceId: 'take' }, c)).tale).toBe(1);
    const left = readOut(step(open(1), { type: 'choose', choiceId: 'leave' }, c));
    expect(left.tale).toBeUndefined();
    expect(nextTale(left, c)?.area).toBe('station');
    left.eventCounts['ev_tale_aoi_1'] = 3;
    expect(nextTale(left, c)).toBeNull();
  });

  it('2つ目は、どう終わっても続きが出る。判定に失敗すると精神力−2', () => {
    for (const s of [chooseUntil(open(2), 'lead'), step(open(2), { type: 'choose', choiceId: 'hide' }, c)]) expect(readOut(s).tale).toBe(2);
    const bad = chooseUntil(open(2), 'lead', false);
    expect(bad.player.mind).toBe(open(2).player.mind - 2);
    expect(readOut(bad).tale).toBe(2);
  });

  it('3つ目は、成功で発煙筒3本・絶望値−3。失敗と、道をあけた時は1本。どれでも解放される', () => {
    const base = open(3).despair;
    const good = readOut(chooseUntil(open(3), 'call'));
    expect([flares(good), good.despair, good.tale]).toEqual([3, base - 3, TALE_STEPS]);
    const bad = readOut(chooseUntil(open(3), 'call', false));
    expect([flares(bad), bad.tale]).toEqual([1, TALE_STEPS]);
    const gave = readOut(step(open(3), { type: 'choose', choiceId: 'yield' }, c));
    expect([flares(gave), gave.despair, gave.tale]).toEqual([1, base + 2, TALE_STEPS]);
    for (const s of [good, bad, gave]) {
      expect(mergeRun(emptyMeta(), s, c).meta.tales).toEqual(['aoi']);
      expect(recordMain(s, c, []).find((r) => r.label === '新しく解放')?.value).toContain('発煙筒');
    }
  });

  it('日程表の裏を読んだ分は、判定に+2', () => {
    const s = open(3);
    const ch = evNode(s).choices.find((x) => x.id === 'call')!;
    expect(choiceCheckMod(s, c, ch)).toBe(checkMod(s, c, 'WIL') + 2);
  });

  it('脱出計画と地図で、次に行く場所が分かる。活路の印があれば、そちらを出す', () => {
    const s = { ...at('base'), quests: [] };
    expect([0, 1, 2, 3].map((n) => taleRow(n ? { ...s, tale: n } : s, c)?.area)).toEqual(['駅前', '住宅街', '幹線道路', undefined]);
    expect(areaMarks(s, c)).toEqual(new Map([['station', '…']]));
    expect(areaTag(s, c, 'station')).toBe('気がかり');
    // 駅前の活路（部品）をまだ見つけていない周では、「？」のまま
    const lead = { ...s, quests: [{ questId: 'q_station', stageId: null, sub: 'hidden' as const, subStageId: null, done: false, endingId: null, lead: { at: 3, count: 0, order: 0 } }] };
    expect(areaMarks(lead, c).get('station')).toBe('？');
    expect(areaTag(lead, c, 'station')).toBe('活路あり');
    expect(taleRow({ ...at('base', 0, 'toko'), quests: [] }, c)).toBeNull();
  });
});

describe('ごほうびの引き継ぎ', () => {
  it('解放するまでは、街でも店でも出ない。前の周までに解放していれば、だれで遊んでも出る', () => {
    const run = (tales: string[], seed: number): RunState => newRun(c, 'miho', 'miho_a', seed, { fragments: [], decoded: [], tales });
    const found = (tales: string[]): number => {
      let n = 0;
      for (let i = 1; i <= 200; i++) {
        const s = run(tales, i);
        n += rollFinds(s, c, 'highway', 1).filter((x) => x.id === 't_flare').length + shopLineup(s, c).filter((x) => x.id === 't_flare').length;
      }
      return n;
    };
    expect(found([])).toBe(0);
    expect(found(['aoi'])).toBeGreaterThan(20);
    // 話を見終わった、その周ではまだ出ない
    expect(lootWeights({ ...at('highway'), tale: TALE_STEPS }, c, 'find_highway').some((x) => x.value.id === 't_flare')).toBe(false);
  });

  it('記録に残り、次の周へ渡る。前の版の記録（項目がない）も読める。知らない話は捨てる', () => {
    const meta = mergeRun(emptyMeta(), at('highway', TALE_STEPS), c).meta;
    expect(carryOf(meta).tales).toEqual(['aoi']);
    expect(newRun(c, 'toko', 'toko_a', 3, carryOf(meta)).carry.tales).toEqual(['aoi']);
    expect(parseMeta(JSON.parse(JSON.stringify(meta)), c).tales).toEqual(['aoi']);
    const { tales: _, ...old } = meta;
    expect(parseMeta(old, c).tales).toEqual([]);
    expect(parseMeta({ ...meta, tales: ['nobody'] }, c).tales).toEqual([]);
  });
});

describe('発煙筒', () => {
  const fight = (enemies: string[]): RunState => {
    const s = at('highway');
    s.inventory = [{ itemId: 't_flare', qty: 2 }];
    const ctx = { s, c, rng: new Rng(3), changes: [] };
    startCombat(ctx, { enemies, start: 'normal' });
    s.rng = ctx.rng.toState();
    s.phase = 'combat';
    return s;
  };
  it('敵全員が、そのターンは動けない。掴まれていても使える。騒音は増えない。1本減る', () => {
    const s = fight(['EN01', 'EN01']);
    s.combat!.restrained = true;
    const hp = s.player.hp;
    const t = step(s, { type: 'combatExecute', actions: [{ action: 'flare' }] }, c);
    expect(t.player.hp).toBe(hp);
    expect(t.combat!.restrained).toBe(false);
    expect(t.combat!.noise).toBeLessThanOrEqual(s.combat!.noise);
    expect(flares(t)).toBe(1);
  });
  it('1ターンに1本まで。持っていなければ使えない', () => {
    const s = fight(['EN01']);
    expect(canReserve(s, c, [], { action: 'flare' }).ok).toBe(true);
    expect(canReserve(s, c, [{ action: 'flare' }], { action: 'flare' }).ok).toBe(false);
    expect(canReserve({ ...s, inventory: [] }, c, [], { action: 'flare' }).ok).toBe(false);
  });
});
