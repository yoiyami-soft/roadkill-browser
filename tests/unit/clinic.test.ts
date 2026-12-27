import { describe, expect, it } from 'vitest';
import { clinicCost, cureCheck, inClinic } from '../../src/core/clinic';
import { CONTENT as c } from '../../src/core/content';
import { step } from '../../src/core/engine';
import { parseSave, wrapRun } from '../../src/core/save';
import type { RunState } from '../../src/core/types';
import { clinicTiles } from '../../src/ui/tiles';
import { foundRun } from './fixtures';

function at(edit?: (s: RunState) => void): RunState {
  let s = step(foundRun(c, 'aoi', 'aoi_a', 3), { type: 'begin' }, c);
  while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
  s.locationId = 'hospital';
  s.phase = 'area';
  s.despair = 10;
  s.materials = { food: 5, water: 5 };
  s.player.conditions = ['finger_fracture', 'burn', 'bleeding'].map((id) => ({ id, rests: 0 }));
  edit?.(s);
  return s;
}
const enter = (s: RunState): RunState => step(s, { type: 'clinic', action: 'enter' }, c);
const cure = (s: RunState, conditionId: string, pay = 'food'): RunState => step(s, { type: 'clinicCure', conditionId, pay }, c);

describe('診療所（GDD C100）', () => {
  it('病院地区だけで入れる。入るだけなら、時間も絶望値も乱数も変わらない', () => {
    const s = at();
    const t = enter(s);
    expect(inClinic(t)).toBe(true);
    expect([t.clock, t.despair, t.rng]).toEqual([s.clock, s.despair, s.rng]);
    expect(t.lastResult?.text).toBe(c.clinic.texts.enter);
    expect(() => enter(at((x) => void (x.locationId = 'residential')))).toThrow();
  });

  it('食材か水を1つ渡すと、状態を1つだけ治し、絶望値が3上がる。体力・精神力・時間は変わらない', () => {
    const s = enter(at((x) => { x.player.hp = 5; x.player.mind = 5; }));
    const t = cure(s, 'burn', 'water');
    expect(t.player.conditions.map((x) => x.id)).toEqual(['finger_fracture', 'bleeding']);
    expect(t.materials).toMatchObject({ food: 5, water: 4 });
    expect([t.despair, t.player.hp, t.player.mind, t.clock]).toEqual([13, 5, 5, s.clock]);
    expect(t.lastResult?.changes).toEqual(['「やけど」が治った', '水 −1', '絶望値 +3']);
  });

  it('感染は治らない。噛まれていれば、先生の言葉が変わる', () => {
    const s = enter(at((x) => void (x.player.infection = 20)));
    expect(s.lastResult?.text).toContain(c.clinic.texts.infected);
    expect(cure(s, 'burn').player.infection).toBe(20);
  });

  it('街の崩壊が3つになると、2つ渡す', () => {
    const wc = c.worldChanges.map((w) => w.id);
    expect(clinicCost(at((x) => void (x.worldChanges = wc.slice(0, 2))), c)).toBe(1);
    const s = enter(at((x) => { x.worldChanges = wc.slice(0, 3); x.materials = { food: 1, water: 2 }; }));
    expect(cureCheck(s, c, 'burn', 'food').ok).toBe(false);
    expect(() => cure(s, 'burn', 'food')).toThrow();
    expect(cure(s, 'burn', 'water').materials['water']).toBe(0);
  });

  it('ない状態・足りない素材・受け取らない物では、治せない', () => {
    const s = enter(at((x) => void (x.materials = { food: 0, water: 1, medicine: 5 })));
    for (const [id, pay] of [['burn', 'food'], ['sprain', 'water'], ['burn', 'medicine']] as const) expect(() => cure(s, id, pay)).toThrow();
    expect(() => cure(at(), 'burn')).toThrow();
  });

  it('治すたびに待合室の人が減り、最後は誰もいなくなる', () => {
    let s = enter(at());
    const seen: string[] = [];
    for (let i = 0; i < 7; i++) {
      s.player.conditions = [{ id: 'burn', rests: 0 }];
      s.materials['food'] = 5;
      s.despair = 10;
      s = cure(s, 'burn');
      seen.push(s.lastResult?.text.split('\n\n')[1] ?? '');
    }
    expect(seen).toEqual([...c.clinic.after, c.clinic.after.at(-1)]);
    s = step(s, { type: 'clinic', action: 'leave' }, c);
    expect(s.lastResult?.text).toBe(c.clinic.texts.leaveEmpty);
    expect(enter(s).lastResult?.text).toBe(c.clinic.waiting.at(-1));
  });

  it('絶望値が100になれば、そこで終わる', () => {
    const s = cure(enter(at((x) => void (x.despair = 98))), 'burn');
    expect(s.phase).toBe('result');
  });

  it('ほかの操作をすると外に出たことになる。セーブして読んでも同じ', () => {
    const s = cure(enter(at()), 'burn');
    const r = parseSave(JSON.parse(JSON.stringify(wrapRun(s))), c);
    expect(r.ok && r.save.run.clinic).toEqual({ inside: true, visited: true, treated: 1 });
    expect(step(s, { type: 'explore' }, c).clinic?.inside).toBe(false);
  });

  it('治す所がなければ「診てもらう」は押せない', () => {
    expect(clinicTiles(at((x) => void (x.player.conditions = [])))[0]?.disabled).toBe(true);
    expect(clinicTiles(at())[0]).toMatchObject({ disabled: false, sub: ['状態異常 3つ'] });
  });
});
