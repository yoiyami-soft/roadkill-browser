/**
 * 主人公ごとの専用の話と、ごほうび（GDD C135・C136）。純粋な関数。
 * 話は3場面。その主人公の時だけ、決まった場所を探索すると、順番に出る（敵より先）。
 * 最後の場面まで見ると、ごほうびの道具が解放される。次の周からは、だれで遊んでも街で見つかる。
 */
import type { Content, EventDef, RosterDef, RunState, TaleDef, TaleStep, VehicleDef } from './types';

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

/** ごほうびの、名前・説明・出てくる所 */
export function rewardOf(t: TaleDef, c: Content): { name: string; description: string; where: string } | null {
  const car = c.vehicles.find((v) => v.id === t.rewardVehicle);
  if (car) return { name: car.name, description: car.description, where: '拠点のガレージで選べる' };
  if (t.rewardRoster) return { name: t.rewardRoster.name, description: t.rewardRoster.description, where: '手帳に出る' };
  const item = c.items.find((x) => x.id === t.rewardItem);
  return item ? { name: item.name, description: item.description, where: '次の周から、街で見つかる' } : null;
}

/** 取材の名簿（GDD C142）。まだ使えなければ null。話を最後まで見たその周から使える */
export function rosterOf(s: RunState, c: Content): RosterDef | null {
  const t = c.tales.find((x) => x.rewardRoster);
  return t?.rewardRoster && (s.carry.tales?.includes(t.id) || (s.player.characterId === t.id && taleDone(s))) ? t.rewardRoster : null;
}

/** 直す車として選べるか。話を最後まで見たその周から選べる（道具のごほうびは次の周から） */
export function vehicleOpen(s: RunState, v: VehicleDef): boolean {
  return !v.unlock || !!s.carry.tales?.includes(v.unlock) || (s.player.characterId === v.unlock && taleDone(s));
}
