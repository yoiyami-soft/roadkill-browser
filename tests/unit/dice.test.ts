import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { choiceCheckMod, choiceCheckParts, repairMod, repairParts, startEvent, step, vehicleDef, visibleChoices } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { chancePercent, checkMod, checkParts, type Ctx, judgeRoll, sumParts } from '../../src/core/rules';
import { CONTENT_VERSION } from '../../src/core/version';
import { parseSave, wrapRun } from '../../src/core/save';
import type { RunState } from '../../src/core/types';
import { faceResults, needText, partsText, RESULT_LABEL, sumText } from '../../src/ui/dice';
import { foundRun } from './fixtures';

const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const run = (seed: number): RunState => step(foundRun(c, 'aoi', c.characters.find((x) => x.id === 'aoi')!.traitSets[0]!.id, seed), { type: 'begin' }, c);

describe('サイコロのウィンドウの文字', () => {
  it('必要な目の数は、選択肢に出ている成功率と必ず合う', () => {
    for (let mod = -10; mod <= 20; mod++)
      for (const target of [11, 13, 14, 17]) {
        const ok = faceResults(mod, target).filter((x) => x === 'success').length;
        expect(ok * 10).toBe(chancePercent(mod, target));
      }
  });

  it('必要な目を言葉にする', () => {
    expect(needText(5, 11)).toBe('6以上で成功');
    expect(needText(1, 11)).toBe('10だけで成功');
    // 能力がどれだけ高くても、1は失敗
    expect(needText(20, 11)).toBe('2以上で成功');
    expect(needText(-1, 11)).toBe('10だけで、かろうじて成功');
    expect(needText(0, 11)).toBe('9以上で、かろうじて成功');
    expect(needText(-5, 11)).toBe('成功する目はない');
  });

  it('足し算を見せる。1の目は、足し算ではなく必ず失敗と書く', () => {
    expect(sumText(7, 5, 11)).toBe('7 ＋ 5 ＝ 12（目標 11）');
    expect(sumText(7, -2, 11)).toBe('7 − 2 ＝ 5（目標 11）');
    expect(sumText(1, 20, 11)).toBe('1の目は、必ず失敗');
  });
});

/** 判定のある選択肢を、いろいろなイベントとシードで選んでみる */
const checks = c.events.flatMap((ev) => Object.entries(ev.nodes).flatMap(([nodeId, n]) => n.choices.filter((x) => x.kind === 'check' && x.check).map((ch) => ({ ev, nodeId, ch }))));

describe('振ったサイコロの記録（画面で見せるため）', () => {

  it('イベントの判定：出目と結果が、結果の文章と合う', () => {
    let seen = 0;
    for (const [i, { ev, nodeId, ch }] of checks.entries()) {
      const s = run(i + 1);
      const ctx = ctxOf(s);
      startEvent(ctx, ev);
      s.rng = ctx.rng.toState();
      s.phase = 'event';
      if (!s.event) continue;
      s.event.nodeId = nodeId;
      let t: RunState;
      try {
        t = step(s, { type: 'choose', choiceId: ch.id }, c);
      } catch {
        continue; // この状況では出ない選択肢
      }
      const r = t.lastRoll!;
      expect(r.stat).toBe(ch.check!.stat);
      expect(r.dice).toHaveLength(1);
      const d = r.dice[0]!;
      expect(d.result).toBe(judgeRoll(d.roll, r.mod, r.target));
      if (t.event?.result) {
        expect(t.event.result.text).toContain(`の判定：${RESULT_LABEL[d.result]}］`);
        // 次の操作で消える（前のサイコロをもう一度見せない）
        expect(step(t, { type: 'continue' }, c).lastRoll).toBeUndefined();
      }
      seen++;
    }
    expect(seen).toBeGreaterThan(50);
  });

  it('車の修理でも記録する。記録つきの状態も保存して読み込める', () => {
    let s = run(3);
    while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
    s.parts = c.parts.map((p) => p.id);
    const t = step(s, { type: 'repair' }, c);
    expect(t.lastRoll).toMatchObject({ stat: 'INT', target: vehicleDef(s, c).repairTarget });
    expect(t.vehicle.repaired).toBe(t.lastRoll!.dice[0]!.result !== 'failure');
    expect(t.contentVersion).toBe(CONTENT_VERSION);
    const back = parseSave(JSON.parse(JSON.stringify(wrapRun(t))), c);
    expect(back.ok).toBe(true);
  });
});

describe('足す値の内訳', () => {
  it('葵が軍手を着けると、筋力は「筋力6・装備+1」で、合計7（プレイテストの指摘）', () => {
    const s = run(3);
    s.player.conditions = [];
    expect(partsText('筋力', checkParts(s, c, 'STR'), 6)).toBe('内訳：筋力6');
    s.equipment.accessory = { itemId: 'x_grip', qty: 1 };
    expect(checkMod(s, c, 'STR')).toBe(7);
    expect(partsText('筋力', checkParts(s, c, 'STR'), 7)).toBe('内訳：筋力6・装備+1');
  });

  it('悪い状態は引き算で出す。同じ名前はまとめ、0の物は出さない。合計が合わなければ出さない', () => {
    const parts = [{ label: '', value: 5 }, { label: '特性', value: 1 }, { label: '夜', value: -1 }, { label: '特性', value: 1 }, { label: '感染', value: 0 }];
    expect(partsText('知力', parts, 6)).toBe('内訳：知力5・特性+2・夜−1');
    expect(partsText('知力', parts, 7)).toBe('');
    expect(partsText('知力', [], 0)).toBe('');
  });

  it('どの判定でも、内訳の合計は、実際に足す値と合う（疲労・夜・動揺・感染・仲間がいる時も）', () => {
    let seen = 0;
    for (const [i, { ev, nodeId, ch }] of checks.entries()) {
      const s = run(i + 1);
      const ctx = ctxOf(s);
      startEvent(ctx, ev);
      if (!s.event) continue;
      s.event.nodeId = nodeId;
      s.player.fatigue = i % 3;
      s.player.mind = 1 + (i % 15);
      s.clock += (i % 24) * 60;
      if (i % 4 === 0) s.player.infection = 30 + (i % 60);
      const found = visibleChoices(s, c).find((x) => x.id === ch.id);
      if (!found?.check) continue;
      s.phase = 'event';
      const parts = choiceCheckParts(s, c, found);
      let t: RunState;
      try {
        t = step(s, { type: 'choose', choiceId: found.id }, c);
      } catch {
        continue; // 活路の途中からは始められない場面
      }
      if (!t.lastRoll) continue;
      expect(sumParts(parts)).toBe(t.lastRoll.mod);
      expect(choiceCheckMod(s, c, found)).toBe(t.lastRoll.mod);
      expect(partsText('力', parts, t.lastRoll.mod)).toMatch(/^内訳：力\d/);
      seen++;
    }
    expect(seen).toBeGreaterThan(50);
    const s = run(9);
    expect(sumParts(repairParts(s, c))).toBe(repairMod(s, c));
  });
});
