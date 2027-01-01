/** 脱出計画と活路の見せ方：見つけるまでは、手帳の文だけ。見つけたら、題名と部品の名前 */
import { describe, expect, it } from 'vitest';
import { byId } from '../../src/core/content';
import { availableQuestStages, newRun } from '../../src/core/engine';
import type { RunState } from '../../src/core/types';
import { areaMarks, areaName, areaTag, carRow, foundTitle, notebookRows, noteLine, pathCommand, pathsLabel, planCount, planRows } from '../../src/ui/plan';
import { recordMore } from '../../src/ui/result';
import { BASE_CONTENT as c, foundRun } from './fixtures';

/** 葵の話は、もう終わっている（話の印と行は tale.test.ts） */
const fresh = (): RunState => ({ ...newRun(c, 'aoi', 'aoi_a', 1), tale: 3 });
const quest = (s: RunState, id: string) => s.quests.find((q) => q.questId === id)!;

describe('手帳', () => {
  it('まだ見つけていない活路だけを、場所・部品・場所の絵といっしょに出す。題名は出さない（GDD C122）', () => {
    const s = fresh();
    const rows = notebookRows(s, c);
    expect(rows).toHaveLength(5);
    expect(new Set(rows.map((r) => r.part)).size).toBe(5);
    for (const [i, r] of rows.entries()) {
      const q = byId(c.quests, s.quests[i]!.questId);
      expect(r).toEqual({ area: areaName(c, q.area), part: byId(c.parts, q.partId).name, lines: r.lines, art: q.noteArt });
      expect(`『${r.lines.join('\n　')}』`).toBe(q.note);
      expect(r.lines.join('')).not.toContain(q.title);
    }
    expect(notebookRows(foundRun(c, 'aoi', 'aoi_a', 1), c)).toEqual([]);
  });
  it('場所の絵は、10本とも違う', () => {
    expect(new Set(c.quests.map((q) => q.noteArt)).size).toBe(c.quests.length);
  });
});

describe('脱出計画', () => {
  it('始めたばかりなら、どの行にも題名が出ない。場所の名前と、部品のありそうな訳を書いた手帳の文だけ', () => {
    const s = fresh();
    const rows = planRows(s, c);
    expect(rows).toHaveLength(5);
    // 拠点で最初に見せる手帳と、同じ行（GDD C127）
    expect(rows.map(({ area, part, lines, art }) => ({ area, part, lines, art }))).toEqual(notebookRows(s, c));
    for (const r of rows) {
      const q = byId(c.quests, r.quest.questId);
      expect(r).toMatchObject({ title: null, area: areaName(c, q.area), done: false });
      expect(r.lines.join('')).not.toContain(q.title);
      expect(foundTitle(s, c, q.id)).toBeNull();
    }
    expect(carRow(s, c)).toMatchObject({ done: false });
    expect(carRow(s, c).text).toMatch(/を直す$/);
    expect(planCount(s, c)).toBe('部品 0／5');
  });

  it('見つけると、題名が出る。進めている活路は上、終わった活路は下', () => {
    const s = foundRun(c, 'aoi', 'aoi_a', 1);
    const row = planRows(s, c).find((r) => r.quest.questId === 'q_garage')!;
    expect(row).toMatchObject({ title: '閉ざされたガレージ', part: 'ファンベルト', done: false });
    // 1本目は終わり、2本目はまだ見つけていない、残りは進めている
    const ids = s.quests.map((q) => q.questId);
    const t = structuredClone(s);
    t.quests[0]!.done = true;
    t.quests[1]!.lead = structuredClone(fresh().quests.find((q) => q.lead)!.lead!);
    expect(planRows(t, c).map((r) => r.quest.questId)).toEqual([...ids.slice(2), ids[1], ids[0]]);
    // 終わっても、寄り道が残っていれば上
    t.quests[0]!.sub = 'active';
    expect(planRows(t, c)[0]!.quest.questId).toBe(ids[0]);
  });

  it('地図の印：見つけるまでは「？」、行けるようになったら「！」。両方あれば「！」', () => {
    const s = fresh();
    expect(new Set(areaMarks(s, c).values())).toEqual(new Set(['？']));
    expect(areaMarks(s, c).get('residential')).toBe('？');
    delete quest(s, 'q_garage').lead;
    expect(areaMarks(s, c).get('residential')).toBe('！');
    // 幹線道路には2本（動かないバス・最後の給油）。片方だけ見つけても「！」
    delete quest(s, 'q_bus').lead;
    expect(areaMarks(s, c).get('highway')).toBe('！');
  });

  it('場所の名前の横の札：見つける前も後も「活路あり」。寄り道だけなら「寄り道あり」。何もなければ出さない', () => {
    const s = fresh();
    for (const l of c.locations) expect(areaTag(s, c, l.id), l.name).toBe(areaMarks(s, c).has(l.id) ? '活路あり' : null);
    const f = foundRun(c, 'aoi', 'aoi_a', 1);
    expect(areaTag(f, c, 'residential')).toBe('活路あり');
    // 活路を終えて、寄り道だけが残った時
    let only = 0;
    for (const q of c.quests)
      for (const st of q.sub?.stages ?? []) {
        const one: RunState = { ...f, quests: [{ questId: q.id, stageId: null, sub: 'active', subStageId: st.id, done: true, endingId: null }] };
        expect(areaTag(one, c, st.area), st.label).toBe('寄り道あり');
        only++;
      }
    expect(only).toBeGreaterThan(0);
  });

  it('ボタンの文字：その場なら「先へ進む」、離れていれば「活路へ向かう」', () => {
    const s = foundRun(c, 'aoi', 'aoi_a', 1);
    const st = availableQuestStages(s, c).find((x) => x.questId === 'q_garage')!;
    expect(pathCommand(st, true)).toBe('先へ進む：老人の家へ向かう');
    expect(pathCommand(st, false)).toBe('活路へ向かう：老人の家へ向かう');
    expect(pathCommand({ ...st, sub: true }, true)).toMatch(/^［寄り道］先へ進む：/);
    expect(pathCommand({ ...st, sub: true }, false)).toMatch(/^寄り道へ向かう：/);
    expect(pathsLabel(s, c, [st], 'x')).toBe('行き先 1つ・x');
    expect(pathsLabel(s, c, [], 'x')).toBe('まだ活路は見えない');
    expect(pathsLabel({ ...s, parts: c.parts.map((p) => p.id) }, c, [], 'x')).toBe('部品はそろった');
  });

  it('記録の表でも、見つけていない活路は、場所の名前と手帳の文だけ', () => {
    const { quests } = recordMore(fresh(), c);
    for (const [i, q] of fresh().quests.entries()) expect(quests[i]).toMatchObject({ label: `？　${areaName(c, byId(c.quests, q.questId).area)}`, value: `${noteLine(byId(c.quests, q.questId).note)}見つけられなかった` });
  });
});

describe('画面に出る呼び名', () => {
  it('データとコードの文字列に、前の呼び名（依頼・クエスト・サブ）が残っていない', () => {
    const files = import.meta.glob(['../../data/**/*.json', '../../src/ui/**/*.ts', '../../src/core/**/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(50);
    const left: string[] = [];
    for (const [file, raw] of Object.entries(files)) {
      const code = raw.replace(/\/\*[\s\S]*?\*\//g, '');
      for (const line of code.split('\n')) {
        // 注釈と、画面に出ない作り手向けのエラーは数えない
        let t = line.replace(/(^|\s)\/\/.*$/, '').replaceAll('リクエスト', '');
        // チュートリアルの「本編」は、活路のことではなく「ふつうのゲーム」のこと（承認ずみの文。GDD C149）
        if (file.endsWith('/tutorial/tutorial.json')) t = t.replace(/本編(では、これを|は、次の日から|を始める)/g, '');
        if (/throw new Error\(/.test(t)) continue;
        if (/依頼|クエスト|サブ(?!タイトル)|本編/.test(t)) left.push(`${file}: ${t.trim()}`);
      }
    }
    expect(left).toEqual([]);
  });
});
