/** 文章の監査（docs/text-audit-1.md）で直した矛盾が、戻っていないかを見る */
import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { step } from '../../src/core/engine';
import { evalCondition } from '../../src/core/rules';
import type { RunState } from '../../src/core/types';
import { foundRun } from './fixtures';

function hub(): RunState {
  let s = step(foundRun(c, 'aoi', 'aoi_a', 1), { type: 'begin' }, c);
  while (s.phase === 'notice') s = step(s, { type: 'ackNotice' }, c);
  return s;
}

describe('状態や、それまでの行動と食い違う文を出さない', () => {
  it('結末で「誰も傷つけずに済んだ」と言い切らない（途中で戦っていることがある）', () => {
    for (const q of c.quests)
      for (const e of q.endings)
        for (const t of [e.text, ...(e.epilogue ?? []).map((p) => p.text)]) expect(t, `${q.id}/${e.id}`).not.toMatch(/誰も、?傷つけずに/);
  });
  it('選択肢で、噛まれていないと言い切らない（感染していることがある）', () => {
    for (const ev of c.events)
      for (const n of Object.values(ev.nodes)) for (const ch of n.choices) expect(ch.label, `${ev.id}/${ch.id}`).not.toMatch(/噛まれていない|噛み跡がない/);
  });
  it('「商店街の歌」は、停電のあとは出ない', () => {
    const ev = c.events.find((e) => e.id === 'ev_shop_speaker')!;
    const s = hub();
    const ok = (x: RunState): boolean => ev.conditions.every((k) => evalCondition(x, c, k));
    expect(ok({ ...s, worldChanges: [] })).toBe(true);
    expect(ok({ ...s, worldChanges: ['WC01'] })).toBe(false);
  });
  it('待合室のテレビは、報道停止のあともあるので、ニュースを流さない', () => {
    expect(JSON.stringify(c.events.find((e) => e.id === 'ev_hosp_waiting')!.nodes)).not.toContain('ニュース');
  });
});

describe('表記をそろえる（docs/read-through.md）', () => {
  const files = import.meta.glob<string>('../../data/**/*.json', { query: '?raw', import: 'default', eager: true });
  // 子どもの台詞・子どもの字・貼り紙の字は、ひらがなのまま
  const KEEP = /だれか、いるの？|だれかが答えると|だれにも　いわないで|だれか　いますか|かくれる』/g;
  const NG = /(?<![なよ])だれ(?![るたてりらろ])|[一二三四五六七八九十][つ軒人枚歩度回本列]め|まっ[赤黒白暗青]|真ん中|寝間着|ラウンド|ひとりで(?!に)|前かけ|大ぜい|だまって|味噌汁|裸足|こんど[はも、]|かくれ[てるた]|普通[のは]/g;
  it('だれ→誰、○つめ→○つ目、まっ赤・まっ黒など→真っ赤・真っ黒、真ん中→まん中、寝間着→寝巻き、ラウンド→ターン、ひとりで→一人で、前かけ→前掛け、大ぜい→大勢、だまって→黙って、かくれて→隠れて など', () => {
    expect(Object.keys(files).length).toBeGreaterThan(50);
    for (const [f, text] of Object.entries(files)) expect(text.replace(KEEP, '').match(NG) ?? [], f).toEqual([]);
  });
});
