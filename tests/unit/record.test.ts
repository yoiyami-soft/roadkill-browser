/** 記録画面の中身：いまの街・出来事・真相の断片・エコーズの正体（GDD C121） */
import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { newRun, step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { RunState } from '../../src/core/types';
import { legalCommands, pickCommand } from '../../src/devtools/sim';
import { cityRows, echoRows, logRows, truthRows } from '../../src/ui/record';

const run = (patch: (s: RunState) => void = () => {}): RunState => {
  const s = structuredClone(newRun(c, 'aoi', 'aoi_a', 5));
  patch(s);
  return s;
};

describe('記録画面', () => {
  it('街：新しい崩壊が上。まだ起きていない崩壊の名前は出さない', () => {
    const [a, b] = c.worldChanges;
    if (!a || !b) throw new Error('崩壊がない');
    const rows = cityRows(run((s) => {
      s.worldChanges = [a.id, b.id];
      s.calamityId = 'cal_late';
    }), c);
    expect(rows.map((r) => r.tag)).toEqual(['崩壊', '崩壊', '災厄', '天気']);
    expect(rows.slice(0, 2).map((r) => r.name)).toEqual([b.name, a.name]);
    expect(cityRows(run((s) => { s.worldChanges = []; s.calamityId = null; }), c).map((r) => r.tag)).toEqual(['天気']);
  });
  it('出来事：新しい順。大事な出来事だけ太い字', () => {
    const rows = logRows(run((s) => {
      s.log = ['商店街に着いた。', '小百合が仲間になった', '街の崩壊：断水', '部品「バッテリー」を手に入れた', '熱いお茶を使った。'];
    }));
    expect(rows[0]?.text).toBe('熱いお茶を使った。');
    expect(rows.map((r) => r.big)).toEqual([false, true, true, true, false]);
  });
  it('街が崩れたことは、出来事にも残る', () => {
    let found = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s = newRun(c, 'aoi', 'aoi_a', seed);
      const rng = new Rng(seed);
      const first = s.worldChanges.length;
      for (let i = 0; i < 700 && s.phase !== 'result' && s.worldChanges.length === first; i++) {
        const cmd = pickCommand(s, c, legalCommands(s, c, rng, 'quest'), rng, 'quest');
        if (!cmd) break;
        s = step(s, cmd, c);
      }
      const last = s.worldChanges.at(-1);
      if (s.worldChanges.length === first || !last) continue;
      found++;
      expect(s.log).toContain(`街の崩壊：${c.worldChanges.find((w) => w.id === last)?.name}`);
    }
    expect(found).toBeGreaterThan(0);
  });
  it('真相：前の周で見つけた物も読める。まだの物は数だけ', () => {
    const [a, b] = c.fragments;
    if (!a || !b) throw new Error('断片がない');
    const t = truthRows(run((s) => {
      s.carry.fragments = [a.id];
      s.fragments = [b.id];
    }), c);
    expect(t.found.map((f) => [f.title, f.before])).toEqual([[a.title, true], [b.title, false]]);
    expect(t.missing).toBe(c.fragments.length - 2);
  });
  it('正体：新しい順。どのエコーも、名前・正体・暮らしが空ではない', () => {
    const ids = c.enemies.filter((e) => e.echo).map((e) => e.id);
    const rows = echoRows(run((s) => { s.decoded = ids; }), c);
    expect(rows.map((r) => r.id)).toEqual([...ids].reverse());
    for (const r of rows) expect([r.who, r.title, r.line, r.reveal, r.life].every((x) => x.length > 0 && !x.includes('{')), r.id).toBe(true);
  });
});
