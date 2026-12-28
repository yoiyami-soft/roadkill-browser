/**
 * 正常か感染者か分からない人（GDD C107）。純粋な関数。
 * はじまり（doubt: 1）は、その場所を探索して敵に会わなかった時に、ほかの出来事より先に出る。
 * 1周に2本まで。2本目は、1本目の続きに会ったあとで出る（同時に2本は進まない）。
 * 続き（doubt: 2）は、2時間後から、場所を移った時か拠点に戻った時の、何も起きなかった所で出る（乱数は使わない）。
 * その場所での最初の探索では、敵より先に出る（決めるのは engine.ts の explore）。
 */
import { evalCondition } from './rules';
import type { Content, EventDef, RunState } from './types';

/** 1周に会う数の上限 */
export const DOUBT_MAX = 2;
/** 続きに会えるようになるまでの時間（分） */
export const DOUBT_GAP = 2 * 60;

/** この周で会った数（1＝はじまり、2＝続き） */
const seen = (s: RunState, c: Content, step: 1 | 2): number => c.events.reduce((n, e) => n + (e.doubt === step ? (s.eventCounts[e.id] ?? 0) : 0), 0);

/** はじまりの場面が、いま出てもよいか。前の話の続きがまだなら、出ない */
export const doubtOpen = (s: RunState, c: Content): boolean => seen(s, c, 1) < DOUBT_MAX && seen(s, c, 2) >= seen(s, c, 1);

/** いま会う続きの場面。まだなら null */
export function nextDoubt(s: RunState, c: Content): EventDef | null {
  if (!s.doubt || s.clock - s.doubt.at < DOUBT_GAP) return null;
  return c.events.find((e) => e.doubt === 2 && !s.eventCounts[e.id] && e.conditions.every((x) => evalCondition(s, c, x))) ?? null;
}
