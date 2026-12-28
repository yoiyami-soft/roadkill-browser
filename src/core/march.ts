/**
 * 事件「行進」（GDD C106）。1つの話が、1周のあいだに3回に分かれて進む。純粋な関数。
 * 時間ではなく、会った回数で進む。拠点へ帰る道で、間があいていれば必ず会う（乱数は使わない）。
 * 街を移る時に出すと、街の出来事（GDD C105）の場所を取ってしまうので、帰る道だけにしている。
 */
import { evalCondition } from './rules';
import type { Content, EventDef, RunState } from './types';

/** 1回目に会えるようになる時刻（1日目の17時。周の始まりから2時間） */
export const MARCH_FROM = 17 * 60;
/** 次の場面に会うまでに、あける時間（分） */
export const MARCH_GAP = 3 * 60;

/** この周で会った、いちばん新しい段階（まだなら0） */
export const marchStep = (s: RunState, c: Content): number =>
  c.events.reduce((n, e) => (e.march && (s.eventCounts[e.id] ?? 0) > 0 ? Math.max(n, e.march) : n), 0);

/** いま会う場面。まだどこにも出かけていない時と、間があいていない時は null */
export function nextMarch(s: RunState, c: Content): EventDef | null {
  if (!s.arrivals?.length || s.clock < MARCH_FROM || (s.march && s.clock - s.march.at < MARCH_GAP)) return null;
  const step = marchStep(s, c) + 1;
  return c.events.find((e) => e.march === step && e.conditions.every((x) => evalCondition(s, c, x))) ?? null;
}
