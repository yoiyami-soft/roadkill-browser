import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { choiceCheckMod, escapeEndings, newRun, otherVehicle, repairMinutes, startEvent, step, vehicleDef } from '../../src/core/engine';
import { seatFree } from '../../src/core/companions';
import { emptyMeta, mergeRun } from '../../src/core/meta';
import { Rng } from '../../src/core/rng';
import { checkMod } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import { nextTale, rewardOf, TALE_STEPS } from '../../src/core/tales';
import type { CompanionState, EventDef, RunState } from '../../src/core/types';
import { recordMain } from '../../src/ui/result';
import { carArt, roomText } from '../../src/ui/rooms';
import { choiceTiles, roomTiles } from '../../src/ui/tiles';
import { chooseUntil } from './fixtures';

const SCENE_FILES = import.meta.glob<string>('../../assets/scenes/*.png', { eager: true, query: '?url', import: 'default' });

/** 拓也の話「急がないから」と、軽トラック（GDD C140） */
const at = (area: string, tale = 0, who = 'takuya'): RunState => ({ ...newRun(c, who, `${who}_a`, 7), phase: area === 'base' ? 'hub' : 'area', locationId: area, notices: [], ...(tale ? { tale } : {}) });
const evOf = (n: number): EventDef => c.events.find((e) => e.tale?.who === 'takuya' && e.tale.step === n)!;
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
const mate = (i: number): CompanionState => ({ id: c.companions[i]!.id, status: 'with', trust: 30, fear: 0, warned: false, talked: false, spoken: [], shortCount: 0, bittenAt: null, uses: 0, callerDone: false });
/** 軽トラックを選べる、だれかの周 */
const unlocked = (who = 'aoi'): RunState => {
  const s = at('base', 0, who);
  s.carry = { ...s.carry, tales: ['takuya'] };
  return s;
};
const truck = (s: RunState): RunState => step(s, { type: 'chooseVehicle', vehicleId: 'truck' }, c);

describe('拓也の話「急がないから」', () => {
  it('住宅街 → 学校地区 → 商店街の順に進む。離れると、また会える', () => {
    expect([0, 1, 2].map((n) => nextTale(at('base', n), c)?.area)).toEqual(['residential', 'school', 'shopping']);
    expect(readOut(step(open(1), { type: 'choose', choiceId: 'follow' }, c)).tale).toBe(1);
    const left = readOut(step(open(1), { type: 'choose', choiceId: 'leave' }, c));
    expect(left.tale).toBeUndefined();
    expect(nextTale(left, c)?.area).toBe('residential');
  });

  it('2つ目は、どう終わっても続きが出る。音を聞き分けた時だけ、最後の判定に+2が付く', () => {
    const before = open(2);
    const runs = [chooseUntil(open(2), 'listen'), chooseUntil(open(2), 'listen', false), step(open(2), { type: 'choose', choiceId: 'hide' }, c)].map(readOut);
    expect(runs.map((s) => [s.tale, s.player.mind - before.player.mind, s.despair - before.despair])).toEqual([
      [2, 0, 0],
      [2, -2, 0],
      [2, 0, 1],
    ]);
    const plus = runs.map((x) => {
      const s = open(3, { ...x, phase: 'area', locationId: 'shopping' });
      return [choiceCheckMod(s, c, node(s).choices.find((y) => y.id === 'brake')!) - checkMod(s, c, 'INT'), choiceTiles(s, c).some((t) => t.sub?.includes('音を聞き分けた +2'))];
    });
    expect(plus).toEqual([[2, true], [0, false], [0, false]]);
  });

  it('3つ目は、どう終わっても軽トラックが選べるようになる。成功で燃料2・絶望値−3、ほかは燃料1', () => {
    const base = open(3);
    const fuel = (s: RunState): number => (s.materials['fuel'] ?? 0) - (base.materials['fuel'] ?? 0);
    // 「かろうじて成功」は、いつもの決まりで精神力が1減る
    const near = open(3).player.mind;
    const won = chooseUntil(open(3), 'brake');
    const good = readOut({ ...won, player: { ...won.player, mind: near } });
    const bad = readOut(chooseUntil(open(3), 'brake', false));
    const pass = readOut(step(open(3), { type: 'choose', choiceId: 'pass' }, c));
    expect([good, bad, pass].map((s) => [fuel(s), s.despair - base.despair, s.player.mind - base.player.mind, s.tale])).toEqual([
      [2, -3, 0, TALE_STEPS],
      [1, 0, -2, TALE_STEPS],
      [1, 2, 0, TALE_STEPS],
    ]);
    for (const s of [good, bad, pass]) {
      expect(mergeRun(emptyMeta(), s, c).meta.tales).toEqual(['takuya']);
      // 道具のごほうびとちがい、その周から使える
      expect(otherVehicle(s, c)?.def.id).toBe('truck');
      expect(recordMain(s, c).find((r) => r.label === '新しく解放')?.value).toBe('軽トラック（拠点のガレージで選べる）');
    }
  });
});

describe('軽トラック', () => {
  it('始めは、だれでもハッチバック。話を見終わるまで、選ぶボタンは出ない', () => {
    for (let seed = 0; seed < 60; seed++) expect(newRun(c, 'aoi', 'aoi_a', seed, { ...emptyMeta(), tales: ['takuya'] }).vehicleId).toBe('wagon');
    const s = at('base');
    expect(otherVehicle(s, c)).toBeNull();
    expect(roomTiles(s, c, 'garage')).toHaveLength(3);
    expect(() => truck(s)).toThrow();
    // ほかの主人公が3場面を見終わっても、軽トラックは選べない
    expect(otherVehicle(at('base', TALE_STEPS, 'nanami'), c)).toBeNull();
  });

  it('ガレージで入れ替えられ、何度でも戻せる。時間も絶望値も変わらず、改造は残る', () => {
    const s = unlocked();
    s.vehicle.upgrades = ['v_bumper'];
    const tile = roomTiles(s, c, 'garage').at(-1)!;
    expect(tile).toMatchObject({ icon: 'truck', label: '車を替える', sub: ['軽トラックに'], disabled: false });
    const t = truck(s);
    expect([t.vehicleId, t.clock, t.despair, t.vehicle.upgrades]).toEqual(['truck', s.clock, s.despair, ['v_bumper']]);
    expect(t.lastResult).toMatchObject({ text: vehicleDef(t, c).chosen, changes: ['乗れる仲間 1人', '修理 30分', '脱出の判定 +2'] });
    expect(roomTiles(t, c, 'garage').at(-1)).toMatchObject({ icon: 'car', label: '車を替える', sub: ['ハッチバックに'] });
    expect(step(t, { type: 'chooseVehicle', vehicleId: 'wagon' }, c).vehicleId).toBe('wagon');
  });

  it('直したあとは替えられない。仲間が2人いる時も選べず、わけが出る', () => {
    const fixed = unlocked();
    fixed.vehicle.repaired = true;
    expect(otherVehicle(fixed, c)).toBeNull();
    const two = unlocked();
    two.companions = [mate(0), mate(1)];
    expect(roomTiles(two, c, 'garage').at(-1)).toMatchObject({ disabled: true, sub: ['仲間2人は乗れない'] });
    expect(() => truck(two)).toThrow();
    // 噛まれて、まだ去っていない仲間も1人と数える。去った仲間は数えない
    two.companions[0]!.status = 'bitten';
    expect(otherVehicle(two, c)?.ok).toBe(false);
    two.companions[0]!.status = 'left';
    expect(otherVehicle(two, c)?.ok).toBe(true);
  });

  it('乗れる仲間は1人。修理は30分で、「整備の勘」でも30分より短くならない', () => {
    const t = truck(unlocked());
    expect(seatFree(t, c)).toBe(true);
    t.companions = [mate(0)];
    expect(seatFree(t, c)).toBe(false);
    expect(repairMinutes(t, c)).toBe(30);
    const mechanic = at('base', TALE_STEPS);
    expect([repairMinutes(mechanic, c), repairMinutes(truck(mechanic), c)]).toEqual([30, 30]);
  });

  it('脱出の途中の判定だけが+2になる', () => {
    const bonus = (s: RunState, id: string): number => {
      const ev = c.events.find((e) => e.id === id)!;
      startEvent({ s, c, rng: new Rng(1), changes: [] }, ev);
      const ch = ev.nodes[ev.entryNode]!.choices.find((x) => x.check)!;
      return choiceCheckMod(s, c, ch) - checkMod(s, c, ch.check!.stat);
    };
    for (const id of ['ev_escape_south', 'ev_escape_north']) expect([bonus(unlocked(), id), bonus(truck(unlocked()), id)]).toEqual([0, 2]);
    expect(bonus(truck(at('base', TALE_STEPS)), 'ev_tale_takuya_2')).toBe(0);
  });

  it('「全員で」は、ハッチバックに2人で乗った時だけ。軽トラックに1人なら「灰見を後にして」', () => {
    const t = truck(unlocked());
    t.companions = [mate(0)];
    expect(escapeEndings(t, c)).toEqual(['ED01']);
    expect(escapeEndings({ ...t, companions: [] }, c)[0]).toBe('ED03');
    expect(escapeEndings({ ...t, vehicleId: 'wagon', companions: [mate(0), mate(1)] }, c)[0]).toBe('ED02');
  });

  it('軽トラックの時だけ絵と文が変わり、差しかえる絵は全部ある。セーブも読める', () => {
    const s = unlocked();
    const t = truck(s);
    expect([carArt(s, c, 'safehouse_03'), carArt(t, c, 'safehouse_03'), carArt(t, c, 'safehouse_01')]).toEqual(['safehouse_03', 'safehouse_truck', 'safehouse_01']);
    expect([roomText(s, c, 'garage').includes('軽トラック'), roomText(t, c, 'garage').includes('軽トラック')]).toEqual([false, true]);
    const files = Object.keys(SCENE_FILES).map((p) => p.split('/').at(-1));
    for (const v of c.vehicles) for (const [from, to] of Object.entries(v.art ?? {})) for (const id of [from, to]) expect(files, id).toContain(`scene_${id}.png`);
    expect(rewardOf(c.tales.find((x) => x.id === 'takuya')!, c)?.name).toBe('軽トラック');
    const back = parseSave(JSON.parse(JSON.stringify(wrapRun(t))), c);
    expect(back.ok && back.save.run.vehicleId).toBe('truck');
  });
});
