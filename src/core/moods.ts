/**
 * 仲間が周ごとに変わる（GDD C137・C141）。純粋な関数。
 * 初めて会う場面で、その人が「協力する」「協力しない」「感染している」のどれかになる。
 * どれになるかは、シードと人だけで決まる（ゲームの乱数は使わない）。画面には出さない。
 */
import { evalCondition } from './rules';
import type { Content, EventDef, Mood, RunState } from './types';
import { Rng } from './rng';

/** 「協力しない」になる割合 */
export const MOOD_NO = 0.2;
/** 「感染している」になる割合 */
export const MOOD_SICK = 0.2;
const MOOD_SALT = 0x3a7e5c19;

/** シードと人から決まる様子（決まりで「協力する」に直す前） */
export function rolledMood(seed: number, c: Content, id: string): Mood {
  const at = c.companions.findIndex((x) => x.id === id) + 1;
  const rng = new Rng((seed ^ MOOD_SALT ^ Math.imul(at, 0x9e3779b1)) >>> 0);
  // 1つ目の数は、シードの近いもの同士で似るので使わない
  rng.next();
  const x = rng.next();
  return x < MOOD_NO ? 'no' : x < MOOD_NO + MOOD_SICK ? 'sick' : 'yes';
}

/**
 * いま会うと、どの様子か。次の時は、必ず「協力する」：
 * 一度も仲間にしたことがない人／席がいっぱいの時／その様子の場面がない人（ミオは感染しない）／この周で、同じ様子の人にもう会っている時
 */
export function moodOf(s: RunState, c: Content, id: string): Mood {
  if (!s.carry.companions?.includes(id) || !evalCondition(s, c, { type: 'seatFree', value: true })) return 'yes';
  const mood = rolledMood(s.seed, c, id);
  const scenes = c.events.filter((e) => e.mood === mood);
  return mood !== 'yes' && scenes.some((e) => e.companion === id) && !scenes.some((e) => s.eventCounts[e.id]) ? mood : 'yes';
}

/** 仲間に会う場面 ev が、いま出てもよいか。1人に会うのは、どの様子でも1周に1回だけ */
export function meetOpen(s: RunState, c: Content, ev: EventDef): boolean {
  const id = ev.companion;
  if (!id) return true;
  if (s.companions.some((x) => x.id === id) || c.events.some((e) => e.companion === id && s.eventCounts[e.id])) return false;
  return (ev.mood ?? 'yes') === moodOf(s, c, id);
}
