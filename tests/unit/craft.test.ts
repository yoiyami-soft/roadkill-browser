import { describe, expect, it } from 'vitest';
import { byId, CONTENT as c } from '../../src/core/content';
import { newRun, step } from '../../src/core/engine';
import type { RunState } from '../../src/core/types';
import { craftBag, craftCells, craftInfo, dishCells, firstCell, nameParts } from '../../src/ui/craft';

const run = (materials: Record<string, number> = {}): RunState => {
  const s = newRun(c, 'aoi', 'aoi_a', 7);
  return { ...s, phase: 'hub', notices: [], event: null, materials, inventory: [], craftMinutesBank: 0, knownRecipes: c.recipes.map((r) => r.id) };
};

describe('作業台・料理・車の改造の画面（GDD C126）', () => {
  it('知っている作り方が、3つの画面のどれか1つに出る', () => {
    const s = run();
    const keys = (['craft', 'kitchen', 'modify'] as const).flatMap((k) => craftCells(s, c, k).map((x) => x.key));
    expect(keys.sort()).toEqual(c.recipes.map((r) => `make:${r.id}`).sort());
  });

  it('素材がそろった物だけ「作れる」。開いた時は、作れる物を選んでおく', () => {
    const cells = craftCells(run({ metal: 1, cloth: 1 }), c, 'craft');
    expect(cells.filter((x) => x.ready).map((x) => x.key)).toEqual(['make:r_can_decoy']);
    expect(firstCell(cells)).toBe('make:r_can_decoy');
    expect(firstCell(craftCells(run(), c, 'craft'))).toBe(`make:${c.recipes[0]?.id}`);
    expect(firstCell([])).toBeNull();
  });

  it('足りない素材と、見つかりやすい場所が分かる', () => {
    const x = craftInfo(run({ metal: 1 }), c, 'make:r_pipe_spear');
    expect(x).toMatchObject({ ready: false, label: '素材が足りない', cost: '' });
    expect(x?.needs.map((m) => [m.name, m.have, m.qty])).toEqual([['金属片', 1, 2], ['テープ', 0, 1]]);
    expect(x?.hints).toHaveLength(1);
    expect(x?.hints[0]).toMatch(/^見つかりやすい場所：金属片は.+、テープは.+/);
  });

  it('ボタンに出す時間と絶望値は、作った結果と同じ', () => {
    for (const [id, bank] of [['r_bandage', 0], ['r_suppressant', 0], ['r_onigiri', 0], ['r_mesh', 0]] as const) {
      const s = { ...run({ cloth: 3, medicine: 3, food: 3, metal: 3, nails: 3 }), craftMinutesBank: bank };
      const x = craftInfo(s, c, `make:${id}`);
      const after = step(s, { type: 'craft', recipeId: id }, c);
      expect(x?.cost).toBe(`${after.clock - s.clock}分・絶望+${after.despair - s.despair}`);
    }
  });

  it('付け終わった改造と拠点のしかけは、もう作れないと分かる', () => {
    const s = run({ metal: 5, nails: 5, cloth: 5 });
    s.vehicle = { ...s.vehicle, upgrades: ['v_mesh'] };
    s.base = { ...s.base, installed: [byId(c.recipes, 'r_chimes').resultItemId] };
    expect(craftCells(s, c, 'modify').find((x) => x.key === 'make:r_mesh')).toMatchObject({ badge: '取付ずみ', ready: false });
    expect(craftInfo(s, c, 'make:r_mesh')).toMatchObject({ label: 'もう取付ずみ', ready: false, hints: [] });
    expect(craftCells(s, c, 'craft').find((x) => x.key === 'make:r_chimes')?.badge).toBe('仕掛けた');
  });

  it('持っている料理は食べられる。なくなったら null', () => {
    const s = run();
    s.inventory = [{ itemId: 'm_bandage', qty: 1 }, { itemId: 'c_onigiri', qty: 2 }];
    expect(dishCells(s, c)).toEqual([{ key: 'eat:1', itemId: 'c_onigiri', name: 'おにぎり', badge: '×2', ready: true }]);
    expect(craftInfo(s, c, 'eat:1')).toMatchObject({ label: '食べる', ready: true });
    expect(craftInfo(s, c, 'eat:0')).toBeNull();
    expect(craftInfo(s, c, 'eat:5')).toBeNull();
  });

  it('素材袋には、その画面で使う素材だけを出す', () => {
    expect(craftBag(run({ food: 2, wood: 1 }), c, 'kitchen')).toEqual([{ name: '食材', have: 2 }, { name: '水', have: 0 }, { name: '燃料', have: 0 }]);
    expect(craftBag(run(), c, 'craft').map((x) => x.name)).not.toContain('食材');
  });

  it('名前は、「の」のあとかカタカナの前で分ける', () => {
    expect(nameParts('手製のランタン')).toEqual(['手製の', 'ランタン']);
    expect(nameParts('雑誌アーマー')).toEqual(['雑誌', 'アーマー']);
    expect(nameParts('力の出る弁当')).toEqual(['力の', '出る', '弁当']);
    expect(nameParts('おにぎり')).toEqual(['おにぎり']);
  });
});
