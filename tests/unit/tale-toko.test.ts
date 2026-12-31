import { describe, expect, it } from 'vitest';
import { recruit } from '../../src/core/companions';
import { CONTENT as c } from '../../src/core/content';
import { choiceCheckMod, newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { emptyMeta, mergeRun } from '../../src/core/meta';
import { meetOpen, moodOf, rolledMood, rosterIds } from '../../src/core/moods';
import { Rng } from '../../src/core/rng';
import { checkMod } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import { nextTale, rewardOf, TALE_STEPS } from '../../src/core/tales';
import type { EventDef, RunState } from '../../src/core/types';
import { rosterRows } from '../../src/ui/plan';
import { recordMain } from '../../src/ui/result';
import { chooseUntil } from './fixtures';

/** 透子の話「十三行目」と、取材の名簿（GDD C142） */
const at = (area: string, tale = 0): RunState => ({ ...newRun(c, 'toko', 'toko_a', 7), phase: area === 'base' ? 'hub' : 'area', locationId: area, notices: [], ...(tale ? { tale } : {}) });
const evOf = (n: number): EventDef => c.events.find((e) => e.tale?.who === 'toko' && e.tale.step === n)!;
const open = (n: number, base?: RunState): RunState => {
  const s = base ?? at(evOf(n).area, n - 1);
  startEvent({ s, c, rng: new Rng(1), changes: [] }, evOf(n));
  return s;
};
const node = (s: RunState) => c.events.find((e) => e.id === s.event!.eventId)!.nodes[s.event!.nodeId]!;
const readOut = (s: RunState): RunState => {
  for (let i = 0; i < 8 && s.event; i++) s = step(s, s.event.result ? { type: 'continue' } : { type: 'choose', choiceId: visibleChoices(s, c)[0]!.id }, c);
  return s;
};
const pick = (n: number, choiceId: string): RunState => readOut(step(open(n), { type: 'choose', choiceId }, c));
/** 「かろうじて成功」で減る精神力を、もどす */
const won = (n: number, id: string): RunState => {
  const s = chooseUntil(open(n), id);
  return readOut({ ...s, player: { ...s.player, mind: open(n).player.mind } });
};

describe('透子の話「十三行目」', () => {
  it('駅前 → 住宅街 → 河川・郊外の順に進む。束を抜かなければ、また会える', () => {
    expect([0, 1, 2].map((n) => nextTale(at('base', n), c)?.area)).toEqual(['station', 'residential', 'river']);
    expect(pick(1, 'take').tale).toBe(1);
    const left = pick(1, 'leave');
    expect([left.tale, nextTale(left, c)?.area]).toEqual([undefined, 'station']);
  });
  it('2つ目は、どう終わっても続きが出る。受話器を受け取った時だけ、最後の判定に+2が付く', () => {
    const b = open(2);
    const runs = [won(2, 'take'), readOut(chooseUntil(open(2), 'take', false)), pick(2, 'hear')];
    expect(runs.map((s) => [s.tale, s.player.mind - b.player.mind, s.despair - b.despair])).toEqual([
      [2, 0, 0],
      [2, -2, 0],
      [2, 0, 1],
    ]);
    const plus = runs.map((x) => {
      const s = open(3, { ...x, phase: 'area', locationId: 'river' });
      return choiceCheckMod(s, c, node(s).choices.find((y) => y.id === 'read')!) - checkMod(s, c, 'WIL');
    });
    expect(plus).toEqual([2, 0, 0]);
  });
  it('3つ目は、どう終わっても名簿が解放される。成功で精神力+3・絶望値−3', () => {
    const base = open(3, { ...at('river', 2), player: { ...at('river', 2).player, mind: 9 } });
    const from = (): RunState => open(3, { ...at('river', 2), player: { ...at('river', 2).player, mind: 9 } });
    const s1 = chooseUntil(from(), 'read');
    const good = readOut({ ...s1, player: { ...s1.player, mind: 9 } });
    const bad = readOut(chooseUntil(from(), 'read', false));
    const pass = readOut(step(from(), { type: 'choose', choiceId: 'mother' }, c));
    expect([good, bad, pass].map((s) => [s.player.mind - 9, s.despair - base.despair, s.tale])).toEqual([
      [3, -3, TALE_STEPS],
      [-2, 0, TALE_STEPS],
      [0, 2, TALE_STEPS],
    ]);
    for (const s of [good, bad, pass]) {
      expect(mergeRun(emptyMeta(), s, c).meta.tales).toEqual(['toko']);
      expect(rosterRows(s, c)).toHaveLength(2);
      expect(recordMain(s, c).find((r) => r.label === '新しく解放')?.value).toBe('取材の名簿（手帳に出る）');
      expect(parseSave(JSON.parse(JSON.stringify(wrapRun(s))), c).ok).toBe(true);
    }
    expect(rewardOf(c.tales.find((t) => t.id === 'toko')!, c)?.name).toBe('取材の名簿');
  });
  it('5人全員に話がある', () => expect(c.characters.map((x) => c.tales.some((t) => t.id === x.id))).toEqual(c.characters.map(() => true)));
});

describe('取材の名簿', () => {
  const ALL = c.companions.map((x) => x.id);
  const run = (seed: number, who = 'aoi', tales = ['toko'], companions = ALL): RunState => newRun(c, who, `${who}_a`, seed, { fragments: [], decoded: [], tales, companions });
  const line = c.tales.find((t) => t.id === 'toko')!.rewardRoster!.lines;
  it('解放するまでは出ない。解放すると、だれで遊んでも、周の始めから2人が出る。美穂の時の千鶴は出ない', () => {
    expect(rosterRows(run(1, 'aoi', []), c)).toEqual([]);
    // 透子で話の途中・ほかの主人公で話を見終わった時も、まだ出ない
    expect(rosterRows(at('base', 2), c)).toEqual([]);
    expect(rosterRows({ ...run(1, 'aoi', []), tale: TALE_STEPS }, c)).toEqual([]);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const ids = rosterIds(run(i * 7919 + 13), c);
      expect(new Set(ids).size).toBe(2);
      ids.forEach((x) => seen.add(x));
      expect(rosterIds(run(i * 7919 + 13, 'miho'), c)).not.toContain('chizuru');
      // 災厄で、始めからいっしょにいる仲間も出ない
      expect(rosterRows(run(i * 7919 + 13), c).some((r) => r.done)).toBe(false);
    }
    expect([...seen].sort()).toEqual([...ALL].sort());
  });
  it('書いてあることは、必ず当たる：ほかの人に会っても、席がいっぱいになっても、出る場面は同じ', () => {
    for (let i = 0; i < 400; i++) {
      const s = run(i * 7919 + 13);
      const before = new Map(rosterRows(s, c).map((r) => [r.name, r.lines[0]]));
      const ids = rosterIds(s, c);
      // 名簿にない人に、出てくる場面で全員会う
      for (const id of ALL.filter((x) => !ids.includes(x) && !s.companions.some((y) => y.id === x))) {
        const ev = c.events.find((e) => e.companion === id && meetOpen(s, c, e))!;
        s.eventCounts[ev.id] = 1;
      }
      recruit({ s, c, rng: new Rng(1), changes: [] }, ALL.find((x) => !ids.includes(x))!);
      recruit({ s, c, rng: new Rng(1), changes: [] }, ALL.filter((x) => !ids.includes(x))[1]!);
      const met = c.events.filter((e) => e.mood && s.eventCounts[e.id]).map((e) => e.mood!);
      for (const id of ids) {
        const ev = c.events.find((e) => e.companion === id && meetOpen(s, c, e))!;
        expect(before.get(c.companions.find((x) => x.id === id)!.fullName)).toBe(line[ev.mood ?? 'yes']);
        if (ev.mood) met.push(ev.mood);
        s.eventCounts[ev.id] = 1;
      }
      // 名簿があっても「1周に1人まで」は変わらない
      expect(new Set(met).size, String(met)).toBe(met.length);
      expect(rosterRows(s, c).every((r) => r.done)).toBe(true);
    }
  });
  it('一度も仲間にしたことのない人は、名簿でも「協力する」', () => {
    for (let i = 0; i < 50; i++) expect(rosterRows(run(i, 'aoi', ['toko'], []), c).map((r) => r.lines[0])).toEqual([line.yes, line.yes]);
  });
  it('席がいっぱいでも、感染している人の場面は、離れて終われる', () => {
    let seed = 1;
    const hit = (): string | undefined => rosterIds(run(seed), c).find((id) => rolledMood(seed, c, id) === 'sick' && moodOf(run(seed), c, id) === 'sick');
    while (!hit()) seed++;
    const id = hit()!;
    const s = run(seed);
    for (const x of ALL.filter((y) => y !== id).slice(0, 2)) recruit({ s, c, rng: new Rng(1), changes: [] }, x);
    const ev = c.events.find((e) => e.companion === id && meetOpen(s, c, e))!;
    expect(ev.mood).toBe('sick');
    s.phase = 'area';
    s.locationId = ev.area;
    startEvent({ s, c, rng: new Rng(1), changes: [] }, ev);
    expect(visibleChoices(s, c)).toHaveLength(1);
    expect(readOut(s).phase).toBe('area');
  });
});
