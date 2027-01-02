/** 装備画面の数字：いまの装備の力と、着けかえたらどう変わるか（GDD C119） */
import { describe, expect, it } from 'vitest';
import { actionAp, weaponRange } from '../../src/core/combat';
import { CONTENT as c } from '../../src/core/content';
import { newRun, step } from '../../src/core/engine';
import type { InvEntry, RunState } from '../../src/core/types';
import { gearCompare, gearOf, gearSummary, isSlot, SLOTS } from '../../src/ui/equip';

const item = (itemId: string, durability?: number): InvEntry => ({ itemId, qty: 1, ...(durability === undefined ? {} : { durability }) });
function run(eq: Partial<RunState['equipment']> = {}): RunState {
  const s = structuredClone(newRun(c, 'aoi', 'aoi_b', 5));
  s.phase = 'hub';
  s.notices = [];
  s.equipment = { weapon: null, armor: null, accessory: null, ...eq };
  return s;
}
const row = (rows: ReturnType<typeof gearSummary>, label: string) => rows.find((r) => r.label === label);

describe('いまの装備の力', () => {
  it('ダメージとAPは、戦闘の画面と同じ数字', () => {
    const s = run({ weapon: item('w_sturdy_tool', 16) });
    const [lo, hi] = weaponRange(s, c, false);
    expect(row(gearSummary(s, c), 'ダメージ')?.value).toBe(`${lo}〜${hi}`);
    expect(row(gearSummary(s, c), '攻撃(強)')?.value).toBe(`${actionAp(s, c, 'attack')}(${actionAp(s, c, 'strong')})AP`);
  });
  it('装備の上乗せは足して出し、増えていない物は出さない', () => {
    const rows = gearSummary(run({ weapon: item('w_sturdy_tool', 16), armor: item('a_kendo', 5), accessory: item('x_shoes') }), c);
    // 剣道の防具（−1）と運動靴（+1）を足すと0。0になった物も出さない
    expect(row(rows, '敏捷')).toBeUndefined();
    expect(row(gearSummary(run({ armor: item('a_kendo', 5) }), c), '敏捷')?.value).toBe('−1');
    expect(row(gearSummary(run({ accessory: item('x_grip') }), c), '筋力')?.value).toBe('+1');
    expect(row(rows, '筋力')).toBeUndefined();
    expect(gearSummary(run(), c).map((r) => r.label)).toEqual(['ダメージ', '攻撃(強)', '受ける傷']);
  });
  it('装備中の物だけの力には、ほかの装備の分を混ぜない', () => {
    const s = run({ weapon: item('w_sturdy_tool', 16), accessory: item('x_flashlight') });
    expect(gearOf(s, c, 'accessory')).toEqual([{ label: '夜の不利', value: 'なし' }, { label: '感覚', value: '+1' }]);
    expect(row(gearOf(s, c, 'weapon'), '耐久')?.value).toBe('16');
    expect(row(gearOf(s, c, 'weapon'), '感覚')).toBeUndefined();
    expect(gearOf(s, c, 'armor')).toEqual([]);
  });
});

describe('着けかえのくらべ', () => {
  it('良くなる所と悪くなる所を分ける。騒音とAPは、小さいほうが良い', () => {
    const rows = gearCompare(run({ weapon: item('w_crowbar', 16) }), c, item('w_nail_bat', 12));
    expect(row(rows, 'ダメージ')?.trend).toBe('up');
    expect(row(rows, '騒音')).toEqual({ label: '騒音', from: '+1', value: '0', trend: 'up' });
    expect(row(gearCompare(run({ accessory: item('x_grip') }), c, item('x_shoes')), '筋力')).toEqual({ label: '筋力', from: '+1', value: '0', trend: 'down' });
    expect(row(rows, '耐久')).toEqual({ label: '耐久', from: '16', value: '12', trend: 'down' });
    expect(row(rows, '攻撃(強)')).toEqual({ label: '攻撃(強)', value: '4(6)AP' });
    expect(row(gearCompare(run({ weapon: item('w_wrench', 21) }), c, item('w_fire_axe', 15)), '攻撃(強)')).toEqual({ label: '攻撃(強)', from: '3(5)', value: '5(7)AP', trend: 'down' });
  });
  it('噛みつきを防ぐ防具は「良くなる」。動きにくさは「悪くなる」', () => {
    const rows = gearCompare(run(), c, item('a_kendo', 5));
    expect(row(rows, '受ける傷')).toEqual({ label: '受ける傷', from: '0', value: '−2', trend: 'up' });
    expect(row(rows, '敏捷')?.trend).toBe('down');
    expect(row(rows, '耐久')).toEqual({ label: '耐久', value: '5' });
  });
  it('同じ物どうしなら、変わる所はない', () => {
    const rows = gearCompare(run({ accessory: item('x_grip') }), c, item('x_grip'));
    expect(rows.filter((r) => r.from !== undefined)).toEqual([]);
  });
  it('どの装備でも、くらべた後の数字は、実際に装備した後と同じ。もとの状態は変えない', () => {
    for (const def of c.items.filter((x) => isSlot(x.category))) {
      const s = run({ weapon: item('w_sturdy_tool', 16), armor: item('a_leather', 6), accessory: item('x_flashlight') });
      s.inventory = [item(def.id, def.durability)];
      const before = structuredClone(s);
      const entry = s.inventory[0];
      if (!entry) throw new Error('持ち物がない');
      const rows = gearCompare(s, c, entry);
      expect(s, def.id).toEqual(before);
      const slot = SLOTS.find((x) => x === def.category);
      if (!slot) throw new Error(def.id);
      const now = gearSummary(step(s, { type: 'equip', index: 0 }, c), c);
      for (const r of rows.filter((x) => x.label !== '耐久')) {
        const real = row(now, r.label);
        if (real) expect(r.value, `${def.id} ${r.label}`).toBe(real.value);
        else expect(['0', 'あり'], `${def.id} ${r.label}`).toContain(r.value);
      }
    }
  });
});
