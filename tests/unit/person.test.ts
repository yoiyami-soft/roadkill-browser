/** 人物画面の中身：判定の補正のまとめ方、状態の影響と治し方（GDD C120） */
import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { newRun } from '../../src/core/engine';
import { checkMod } from '../../src/core/rules';
import { STATS, type RunState } from '../../src/core/types';
import { stateRows, statSheet, troubleCount } from '../../src/ui/person';

function run(patch: (s: RunState) => void = () => {}): RunState {
  const s = structuredClone(newRun(c, 'aoi', 'aoi_a', 5));
  s.phase = 'hub';
  s.player.conditions = [];
  s.player.infection = null;
  s.player.fatigue = 0;
  s.player.mind = s.player.mindMax;
  patch(s);
  return s;
}

describe('能力値', () => {
  it('全部の判定にかかる分は1つにまとめ、足すと戦闘や判定と同じ数字になる', () => {
    const s = run((x) => {
      x.player.fatigue = 1;
      x.player.mind = 9;
      x.player.conditions = [{ id: 'sprain', rests: 0 }];
    });
    const sheet = statSheet(s, c);
    expect(sheet.common).toBe(-2);
    expect(sheet.why).toEqual(['疲労−1', '動揺−1']);
    expect(sheet.rows.find((r) => r.stat === 'AGI')?.extra).toBe(-1);
    expect(sheet.rows.filter((r) => r.extra).length).toBe(1);
    for (const st of STATS) {
      const r = sheet.rows.find((x) => x.stat === st);
      expect((r?.value ?? 0) + sheet.common + (r?.extra ?? 0), st).toBe(checkMod(s, c, st));
    }
  });
  it('何もなければ、増減は出さない。装備の分は能力値に入れて、分けても出す', () => {
    const sheet = statSheet(run((s) => void (s.equipment.accessory = { itemId: 'x_grip', qty: 1 })), c);
    expect([sheet.common, sheet.why.length]).toEqual([0, 0]);
    expect(sheet.rows.find((r) => r.stat === 'STR')?.gear).toBe(1); // 滑り止めの軍手
  });
});

describe('状態', () => {
  it('悪いところがなければ、数は0', () => {
    expect(stateRows(run(), c)).toEqual([]);
    expect(troubleCount(run(), c)).toBe(0);
  });
  it('感染がいちばん上。どの状態異常にも、影響と治し方がある', () => {
    for (const d of c.conditions) {
      const s = run((x) => {
        x.player.conditions = [{ id: d.id, rests: 0 }];
        x.player.infection = 35;
        x.player.fatigue = 2;
      });
      const rows = stateRows(s, c);
      expect(rows.map((r) => r.name)).toEqual(['感染 35%', d.name, '疲労2']);
      expect(rows[0]).toMatchObject({ kind: 'infect', tag: '潜伏' });
      expect(rows[1]?.lines.map(([k]) => k)).toEqual(['影響', '治し方']);
      expect(rows[1]?.lines.every(([, v]) => v.length > 0), d.name).toBe(true);
      expect(troubleCount(s, c)).toBe(3);
    }
  });
  it('抑制薬が効いているあいだは、いつまで止まるかを出す', () => {
    const row = stateRows(run((x) => {
      x.player.infection = 82;
      x.player.suppressedUntil = x.clock + 120;
    }), c)[0];
    expect(row?.tag).toBe('末期・抑制中');
    expect(row?.lines.at(-1)?.[1]).toContain('まで進まない');
  });
  it('料理の効き目は出すが、悪いところには数えない', () => {
    const dish = c.items.find((x) => x.use?.meal);
    if (!dish?.use?.meal) throw new Error('効き目のある料理がない');
    const s = run((x) => {
      x.player.meal = { itemId: dish.id, until: x.clock + 120 };
    });
    expect(stateRows(s, c).map((r) => r.kind)).toEqual(['good']);
    expect(troubleCount(s, c)).toBe(0);
  });
});
