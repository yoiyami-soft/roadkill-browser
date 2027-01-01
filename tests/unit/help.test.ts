import { describe, expect, it } from 'vitest';
import { ACTION_DEFS, BALANCE, WEIGHT_AP } from '../../src/core/combat';
import { INFECTION_PER_HOUR, INFECTION_START } from '../../src/core/companions';
import { CONTENT as c } from '../../src/core/content';
import { EXPLORE_MINUTES, REST_DESPAIR, REST_MINUTES } from '../../src/core/engine';
import { BASE_AP, CONDITION_CAP, SHAKEN_AT } from '../../src/core/rules';
import type { HelpItem } from '../../src/core/types';
import { HELP_ICON, helpBody } from '../../src/ui/help';

const groups = c.text.help;
const all = groups.flatMap((g) => g.items);
const item = (id: string): HelpItem => {
  const x = all.find((i) => i.id === id);
  if (!x) throw new Error(`ヘルプにない：${id}`);
  return x;
};
/** 項目の全部の文 */
const words = (x: HelpItem): string => [x.title, x.lead, ...x.body.flatMap((b) => ('list' in b ? b.list.map((r) => `${r.b ?? ''}${r.text}`) : [b.table.head.join(' '), ...b.table.rows.map((r) => r.join(' '))]))].join('\n');

describe('ヘルプ（GDD C148）', () => {
  it('4つの組に18項目。idは重ならず、どれも中身がある', () => {
    expect(groups.map((g) => g.label)).toEqual(['はじめに', '戦い', '体と人', '街']);
    expect(all).toHaveLength(18);
    expect(new Set(all.map((x) => x.id)).size).toBe(18);
    for (const x of all) {
      expect(x.lead, x.title).toBeTruthy();
      expect(x.body.length, x.title).toBeGreaterThan(0);
      for (const b of x.body) if ('table' in b) for (const r of b.table.rows) expect(r).toHaveLength(b.table.head.length);
    }
  });

  it('画面に出さない呼び名を使わない', () => {
    for (const x of all) expect(words(x), x.title).not.toMatch(/クエスト|依頼|サブ|ボス|主人公|レベル|経験値|エコー/);
  });

  it('数字は、ゲームのきまりと同じ（数字を変えたら、ヘルプも直す）', () => {
    const t = (id: string): string => words(item(id));
    expect(t('time')).toContain(`どちらも${EXPLORE_MINUTES}分`);
    expect(t('flow')).toContain(`ふつう${BASE_AP}`);
    expect(t('flow')).toContain(`${BALANCE.crit}倍`);
    expect(t('signs')).toContain(`${BALANCE.heavy}倍`);
    for (const [id, a] of [['signs', 'guard'], ['signs', 'push'], ['signs', 'shake'], ['echo', 'observe'], ['noise', 'flee']] as const) expect(t(id)).toContain(`${ACTION_DEFS[a].label}（${ACTION_DEFS[a].ap}AP）`);
    expect(t('echo')).toContain(`応える（${ACTION_DEFS.answer.ap}AP）`);
    expect(t('noise')).toContain(`絶望値が${BALANCE.fleeDespair}上がる`);
    const weights = item('weapons').body.find((b) => 'table' in b);
    expect(weights && 'table' in weights ? weights.table.rows.map((r) => r.slice(1, 3)) : []).toEqual([WEIGHT_AP.light, WEIGHT_AP.normal, WEIGHT_AP.heavy].map((n) => [`${n}AP`, `${n + 2}AP`]));
    expect(t('vitals')).toContain(`精神力が${SHAKEN_AT[0]}以下`);
    expect(t('vitals')).toContain(`${SHAKEN_AT[1]}以下なら`);
    expect(CONDITION_CAP).toBe(4);
    expect(t('wounds')).toContain('四つまで');
    expect(t('infection')).toContain(`感染度は${INFECTION_START}から始まり、1時間に${INFECTION_PER_HOUR}ずつ`);
    expect(t('base')).toContain(`休むと${REST_MINUTES / 60}時間たち`);
    expect(t('base')).toContain(`絶望値も${REST_DESPAIR}上がる`);
    expect(Math.max(...c.vehicles.map((v) => v.seats))).toBe(2);
    expect(Math.min(...c.vehicles.map((v) => v.seats))).toBe(1);
    expect(c.parts).toHaveLength(5);
  });

  it('箇条書きと表を、字を変えずに出す', () => {
    const html = helpBody({ id: 'x', title: 't', lead: 'は<じ>め', body: [{ list: [{ b: '構える', text: 'A&B' }] }, { table: { head: ['重さ', '攻撃'], rows: [['軽い', '3AP']] } }] });
    expect(html).toContain('は&lt;じ&gt;め');
    expect(html).toContain('<li><b>構える</b>A&amp;B</li>');
    expect(html).toContain('<th scope="row">軽い</th><td>3AP</td>');
    expect(HELP_ICON).toContain('help-icon');
  });
});
