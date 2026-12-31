/**
 * 脱出計画の中身（純粋な関数）。拠点で最初に見せる手帳と、「脱出計画」の画面で、同じ行を使う（GDD C122・C127）。
 * まだ見つけていない活路は、題名を出さず、場所の名前と手帳の文（どんな部品が、なぜそこにありそうか）を出す。
 */
import { byId } from '../core/content';
import { availableQuestStages, partsCount, vehicleDef, type QuestStageRef } from '../core/engine';
import { openLeads, questFound } from '../core/leads';
import { moodOf, rosterIds } from '../core/moods';
import { nextTale, rosterOf } from '../core/tales';
import type { Content, QuestState, RunState } from '../core/types';

export const PLAN_NAME = '脱出計画';

/** 見出しの右に出す数：「部品 2／5」。車が直っていれば「・車○」 */
export function planCount(s: RunState, c: Content): string {
  return `部品 ${partsCount(s, c)}${s.vehicle.repaired ? '・車○' : ''}`;
}

/** 地図と同じ、短い場所の名前 */
export function areaName(c: Content, id: string): string {
  return byId(c.locations, id).name.replace(/（.*）/, '');
}

/** 手帳の文を1行につなげる（地図の下の欄と、記録の表） */
export const noteLine = (note: string): string => note.replace(/\n　*/g, '');

export interface NotebookRow {
  area: string;
  /** 部品の名前（主人公の話の行は空） */
  part: string;
  /** 手帳の文。『　』と字下げをはずして、1行ずつ */
  lines: string[];
  art: string;
}

const noteRow = (qs: QuestState, c: Content): NotebookRow => {
  const q = byId(c.quests, qs.questId);
  return { area: areaName(c, q.area), part: byId(c.parts, q.partId).name, lines: q.note.replace(/[『』]/g, '').split(/\n　*/), art: q.noteArt };
};

/** 拠点で最初に見せる手帳：まだ見つけていない活路の、場所・部品・文・場所の絵（GDD C122） */
export function notebookRows(s: RunState, c: Content): NotebookRow[] {
  return s.quests.filter((qs) => !questFound(qs)).map((qs) => noteRow(qs, c));
}

export interface PlanRow extends NotebookRow {
  quest: QuestState;
  /** 題名。まだ見つけていなければ null（画面には手帳の文を出す） */
  title: string | null;
  done: boolean;
}

/** 「脱出計画」の画面：見つけて進めている活路、まだ見つけていない活路、終わった活路の順（GDD C127） */
export function planRows(s: RunState, c: Content): PlanRow[] {
  const rows = s.quests.map((qs): PlanRow => ({ ...noteRow(qs, c), quest: qs, title: foundTitle(s, c, qs.questId), done: qs.done }));
  // 終わっても、寄り道が残っているあいだは上に置く（向かうボタンが出るため）
  const rank = (r: PlanRow): number => (r.title === null ? 1 : r.done && r.quest.sub !== 'active' ? 2 : 0);
  return rows.sort((a, b) => rank(a) - rank(b));
}

/** 主人公の専用の話で、次に行く場所（GDD C135）。話がないか、終わっていれば null */
export function taleRow(s: RunState, c: Content): NotebookRow | null {
  const t = nextTale(s, c);
  return t && { area: areaName(c, t.area), part: '', lines: t.note.replace(/[『』]/g, '').split('\n'), art: t.art };
}

export interface RosterRow extends NotebookRow {
  name: string;
  /** もう会った（線を引いて消す） */
  done: boolean;
}

/** 取材の名簿（GDD C142）：仲間の名前・いる場所・いまの様子。名簿がなければ空 */
export function rosterRows(s: RunState, c: Content): RosterRow[] {
  const roster = rosterOf(s, c);
  if (!roster) return [];
  return rosterIds(s, c).flatMap((id): RosterRow[] => {
    const scenes = c.events.filter((e) => e.companion === id);
    const ev = scenes.find((e) => !e.mood);
    if (!ev) return [];
    const done = s.companions.some((x) => x.id === id) || scenes.some((e) => !!s.eventCounts[e.id]);
    return [{ name: byId(c.companions, id).fullName, area: areaName(c, ev.area), part: '', lines: [roster.lines[moodOf(s, c, id)]], art: ev.sceneId, done }];
  });
}

/** 最後の行：車を直す */
export function carRow(s: RunState, c: Content): { text: string; done: boolean } {
  return { text: `${vehicleDef(s, c).name}を直す`, done: s.vehicle.repaired };
}

export type AreaMark = '！' | '？' | '…';
/** 地図の印：進める活路があれば「！」、まだ見つけていない活路があれば「？」。両方あれば「！」。ほかに何もなければ、主人公の話の次の場所に「…」 */
export function areaMarks(s: RunState, c: Content): Map<string, AreaMark> {
  const marks = new Map<string, AreaMark>();
  const tale = nextTale(s, c);
  if (tale) marks.set(tale.area, '…');
  for (const q of openLeads(s)) marks.set(byId(c.quests, q.questId).area, '？');
  for (const st of availableQuestStages(s, c)) marks.set(st.stage.area, '！');
  return marks;
}

/** 場所の名前の横に出す札。見つけていない活路も「活路あり」。寄り道だけなら「寄り道あり」（GDD C114）。ほかに何もなければ、主人公の話の次の場所に「気がかり」 */
export function areaTag(s: RunState, c: Content, id: string): '活路あり' | '寄り道あり' | '気がかり' | null {
  const stages = availableQuestStages(s, c).filter((st) => st.stage.area === id);
  if (stages.some((st) => !st.sub) || openLeads(s).some((q) => byId(c.quests, q.questId).area === id)) return '活路あり';
  if (stages.length) return '寄り道あり';
  return nextTale(s, c)?.area === id ? '気がかり' : null;
}

/** 見つけた活路の題名。まだなら null（ボタンや印には、行き先だけを出す） */
export function foundTitle(s: RunState, c: Content, questId: string): string | null {
  const qs = s.quests.find((x) => x.questId === questId);
  return qs && questFound(qs) ? byId(c.quests, questId).title : null;
}

/** 向かう先を選ぶボタンの下に出す文。行き先がなくなるのは、部品がそろったときだけ */
export function pathsLabel(s: RunState, c: Content, stages: readonly QuestStageRef[], what: string): string {
  if (stages.length) return `行き先 ${stages.length}つ・${what}`;
  return s.parts.length >= c.parts.length ? '部品はそろった' : 'まだ活路は見えない';
}

/** 現地へ向かう・その場で進めるボタンの文字（探索と地図で同じ） */
export function pathCommand(st: QuestStageRef, here: boolean): string {
  const verb = here ? '先へ進む' : st.sub ? '寄り道へ向かう' : '活路へ向かう';
  return `${here && st.sub ? '［寄り道］' : ''}${verb}：${st.stage.label}`;
}
