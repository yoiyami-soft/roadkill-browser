/**
 * 主人公ごとの専用の話と、ごほうび（GDD C135・C136）。純粋な関数。
 * 話は3場面。その主人公の時だけ、決まった場所を探索すると、順番に出る（敵より先）。
 * 最後の場面まで見ると、ごほうびの道具が解放される。次の周からは、だれで遊んでも街で見つかる。
 */
import type { Content, EventDef, RunState, TaleDef, TaleStep } from './types';

/** 話の場面の数 */
export const TALE_STEPS = 3;

/** いまの主人公の話。まだ作っていない主人公なら null */
export const taleOf = (s: RunState, c: Content): TaleDef | null => c.tales.find((t) => t.id === s.player.characterId) ?? null;

/** 場面 ev が、いま出てもよいか */
export function taleOpen(s: RunState, ev: EventDef): boolean {
  return !!ev.tale && ev.tale.who === s.player.characterId && ev.tale.step === (s.tale ?? 0) + 1;
}

/** 次の場面の場所と、手帳の文。話がないか、終わっていれば null */
export function nextTale(s: RunState, c: Content): TaleStep | null {
  const step = taleOf(s, c)?.steps[s.tale ?? 0];
  if (!step) return null;
  const ev = c.events.find((e) => taleOpen(s, e));
  return ev && (s.eventCounts[ev.id] ?? 0) < ev.repeatPolicy.maxPerRun ? step : null;
}

/** この周で、話を最後まで見たか */
export const taleDone = (s: RunState): boolean => (s.tale ?? 0) >= TALE_STEPS;

/** この周で新しく解放したごほうび（前の周までに解放していれば null） */
export function newReward(s: RunState, c: Content): TaleDef | null {
  const t = taleOf(s, c);
  return t && taleDone(s) && !s.carry.tales?.includes(t.id) ? t : null;
}
