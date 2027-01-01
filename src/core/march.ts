/**
 * 事件（GDD C106・C145）。1つの話が、1周のあいだに3回に分かれて進む。純粋な関数。
 * 1周に出る事件は1つだけで、周の始めにシードから決まる（walk＝行進、posters＝さがしています、marks＝戸口の印）。
 * 時間ではなく、会った回数で進む。拠点へ帰る道で、間があいていれば必ず会う（乱数は使わない）。
 * 街を移る時に出すと、街の出来事（GDD C105）の場所を取ってしまうので、帰る道だけにしている。
 */
import { Rng } from './rng';
import { evalCondition } from './rules';
import type { Content, EventDef, RunState } from './types';

/** 1回目に会えるようになる時刻（1日目の17時。周の始まりから2時間） */
export const MARCH_FROM = 17 * 60;
/** 次の場面に会うまでに、あける時間（分） */
export const MARCH_GAP = 3 * 60;

/** 事件の一覧 */
export const incidents = (c: Content): string[] => [...new Set(c.events.flatMap((e) => (e.incident ? [e.incident] : [])))];

/** この周に出る事件を、シードから決める。前の周と同じ物は出さない。ゲームの乱数は使わない（ほかの抽選は変わらない） */
export function pickIncident(c: Content, seed: number, last?: string | null): string {
  const pool = incidents(c).filter((x) => x !== last);
  return pool[Math.floor(new Rng((seed ^ 0x3c6ef372) >>> 0).next() * pool.length)] ?? 'walk';
}

/** この周の事件。前の版のセーブは「行進」 */
export const incidentOf = (s: RunState): string => s.incident ?? 'walk';

/** この周で会った、いちばん新しい段階（まだなら0） */
export const marchStep = (s: RunState, c: Content): number =>
  c.events.reduce((n, e) => (e.march && e.incident === incidentOf(s) && (s.eventCounts[e.id] ?? 0) > 0 ? Math.max(n, e.march) : n), 0);

/** いま会う場面。まだどこにも出かけていない時と、間があいていない時は null */
export function nextMarch(s: RunState, c: Content): EventDef | null {
  if (!s.arrivals?.length || s.clock < MARCH_FROM || (s.march && s.clock - s.march.at < MARCH_GAP)) return null;
  const step = marchStep(s, c) + 1;
  return c.events.find((e) => e.incident === incidentOf(s) && e.march === step && e.conditions.every((x) => evalCondition(s, c, x))) ?? null;
}
