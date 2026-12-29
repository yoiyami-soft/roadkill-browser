/**
 * 感染者のおかしな行動（GDD C109）。純粋な関数。
 * 何かに夢中で、襲ってこない感染者の場面。探索で敵に会うはずの時に、一部がこの場面に代わる（決めるのは engine.ts の explore）。
 * 1つの場所に1本、1周に2本まで。
 */
import { evalCondition } from './rules';
import type { Content, EventDef, RunState } from './types';

/** 敵に会うはずの探索が、この場面に代わる確率 */
export const ODD_CHANCE = 0.7;
/** 1周に会う数の上限 */
export const ODD_MAX = 2;

/** いまの場所で会えるおかしな行動の場面。なければ null */
export function nextOdd(s: RunState, c: Content): EventDef | null {
  const all = c.events.filter((e) => e.odd);
  if (all.reduce((n, e) => n + (s.eventCounts[e.id] ?? 0), 0) >= ODD_MAX) return null;
  return all.find((e) => e.area === s.locationId && !s.eventCounts[e.id] && e.conditions.every((x) => evalCondition(s, c, x))) ?? null;
}
