/**
 * 正常か感染者か分からない人（GDD C107）。純粋な関数。
 * はじまり（doubt: 1）は、その場所を探索して敵に会わなかった時に、ほかの出来事より先に出る。1周に1本まで。
 * 続き（doubt: 2）は、2時間後から、場所を移った時か拠点に戻った時の、何も起きなかった所で出る（乱数は使わない）。
 */
import { evalCondition } from './rules';
import type { Content, EventDef, RunState } from './types';

/** 1周に会う数の上限 */
export const DOUBT_MAX = 1;
/** 続きに会えるようになるまでの時間（分） */
export const DOUBT_GAP = 2 * 60;

/** はじまりの場面が、まだ出てもよいか */
export const doubtOpen = (s: RunState, c: Content): boolean => c.events.reduce((n, e) => n + (e.doubt === 1 ? (s.eventCounts[e.id] ?? 0) : 0), 0) < DOUBT_MAX;

/** いま会う続きの場面。まだなら null */
export function nextDoubt(s: RunState, c: Content): EventDef | null {
  if (!s.doubt || s.clock - s.doubt.at < DOUBT_GAP) return null;
  return c.events.find((e) => e.doubt === 2 && !s.eventCounts[e.id] && e.conditions.every((x) => evalCondition(s, c, x))) ?? null;
}
