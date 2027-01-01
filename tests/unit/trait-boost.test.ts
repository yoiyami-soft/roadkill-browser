import { describe, expect, it } from 'vitest';
import { byId, CONTENT as c } from '../../src/core/content';
import { newRun } from '../../src/core/engine';
import { checkMod, nightPenalty } from '../../src/core/rules';
import { STATS } from '../../src/core/types';
import { traitText } from '../../src/ui/profile';

/** 弱い特性5つの底上げ（GDD C150）と、キャラ選択の説明の見せ方（C151） */
const NIGHT = 22 * 60;
const run = (ch: string, set: string): ReturnType<typeof newRun> => newRun(c, ch, set, 1);

describe('弱い特性5つの底上げ', () => {
  it('葵［山で鍛えた体］は、懐中電灯がなくても夜の判定が下がらない', () => {
    const s = { ...run('aoi', 'aoi_a'), clock: NIGHT };
    expect(s.equipment.accessory).toBeNull();
    expect(nightPenalty(s, c)).toBe(0);
    expect(nightPenalty({ ...run('miho', 'miho_a'), clock: NIGHT }, c)).toBe(1);
  });
  it('美穂［常連の顔］と透子［聞き込み］は、感覚の判定だけ+1', () => {
    for (const [ch, set] of [['miho', 'miho_a'], ['toko', 'toko_b']] as const) {
      const s = { ...run(ch, set), clock: 12 * 60 };
      for (const st of STATS) expect(checkMod(s, c, st) - s.player.stats[st], `${set} ${st}`).toBe(st === 'PER' ? 1 : 0);
    }
  });
  it('拓也［機械いじり］は、レンチを装備して始まり、ランタンと補修キットの作り方を知っている', () => {
    const s = run('takuya', 'takuya_b');
    expect(s.equipment.weapon?.itemId).toBe('w_wrench');
    expect(s.knownRecipes).toEqual(expect.arrayContaining(['r_lantern', 'r_repair_kit', 'r_bumper', 'r_mesh']));
  });
  it('美穂［母の強さ］は、手製のランタンを2つ持って始まる', () => {
    expect(run('miho', 'miho_b').inventory.find((e) => e.itemId === 't_lantern')?.qty).toBe(2);
  });
  it('能力値の合計は、全員35のまま', () => {
    for (const ch of c.characters) expect(STATS.reduce((n, st) => n + ch.stats[st], 0), ch.name).toBe(35);
  });
});

describe('キャラ選択の説明', () => {
  it('効果と初期品に分かれ、初期品はデータの持ち物と同じ', () => {
    for (const ch of c.characters)
      for (const set of ch.traitSets) {
        const t = traitText(set);
        expect(t.effect.endsWith('。'), set.id).toBe(true);
        expect(t.items).not.toContain('初期品');
        const names = [
          ...set.startingItems.map((x) => [byId(c.items, x.itemId).name, x.qty] as const),
          ...set.startingMaterials.map((x) => [byId(c.materials, x.materialId).name, x.qty] as const),
        ];
        const listed = t.items.split('、');
        expect(listed, set.id).toHaveLength(names.length);
        for (const [name, qty] of names) expect(listed.some((l) => l === `${name}${qty}` || (qty === 1 && l === name)), `${set.id} ${name}${qty}`).toBe(true);
      }
  });
});
