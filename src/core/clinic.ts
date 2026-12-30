/**
 * 診療所（GDD C100）。食材か水を渡すと、状態異常を1つずつ治してもらえる。体力・精神力・感染は治らない。
 * 治すたびに絶望値が上がり、待合室の人が一人ずつ減っていく。乱数も時間も使わない。
 */
import { byId } from './content';
import { changeDespair, collapseCount, type Ctx, hasCondition, removeCondition } from './rules';
import type { ClinicState, Content, RunState } from './types';

export function clinicState(s: RunState): ClinicState {
  return s.clinic ?? { inside: false, visited: false, treated: 0 };
}

export function inClinic(s: RunState): boolean {
  return s.phase === 'area' && clinicState(s).inside;
}

export function canEnterClinic(s: RunState, c: Content): boolean {
  return s.phase === 'area' && s.locationId === c.clinic.location && !clinicState(s).inside;
}

/** 1つ治すのに渡す数。街の崩壊が進むと増える */
export function clinicCost(s: RunState, c: Content): number {
  return collapseCount(s, c) >= c.clinic.lateChanges ? c.clinic.lateCost : c.clinic.cost;
}

const nth = (list: string[], i: number): string => list[Math.min(i, list.length - 1)] ?? '';

/** 待合室の様子（治した数で変わる） */
export function waitingText(s: RunState, c: Content): string {
  return nth(c.clinic.waiting, clinicState(s).treated);
}

/** 医院に入る（時間も絶望値も変わらない）。返り値は本文 */
export function enterClinic(ctx: Ctx): string {
  const { s, c } = ctx;
  if (!canEnterClinic(s, c)) throw new Error('医院に入れない');
  const was = clinicState(s);
  s.clinic = { ...was, inside: true, visited: true };
  const text = was.visited ? waitingText(s, c) : c.clinic.texts.enter;
  return s.player.infection !== null ? `${text}\n\n${c.clinic.texts.infected}` : text;
}

export function leaveClinic(ctx: Ctx): string {
  const { s, c } = ctx;
  const was = clinicState(s);
  s.clinic = { ...was, inside: false };
  return was.treated >= c.clinic.waiting.length - 1 ? c.clinic.texts.leaveEmpty : c.clinic.texts.leave;
}

/** 治してもらえるか（理由つき） */
export function cureCheck(s: RunState, c: Content, conditionId: string, pay: string): { ok: boolean; reason?: string } {
  if (!inClinic(s)) return { ok: false, reason: '医院の中ではない' };
  if (!hasCondition(s, conditionId)) return { ok: false, reason: 'そのけがはない' };
  if (!c.clinic.pay.includes(pay)) return { ok: false, reason: '受け取ってもらえない' };
  if ((s.materials[pay] ?? 0) < clinicCost(s, c)) return { ok: false, reason: `${byId(c.materials, pay).name}が足りない` };
  return { ok: true };
}

/** 状態異常を1つ治す。返り値は本文 */
export function cure(ctx: Ctx, conditionId: string, pay: string): string {
  const { s, c } = ctx;
  const ck = cureCheck(s, c, conditionId, pay);
  if (!ck.ok) throw new Error(ck.reason ?? '治せない');
  const n = clinicCost(s, c);
  const was = clinicState(s);
  s.materials[pay] = (s.materials[pay] ?? 0) - n;
  removeCondition(ctx, conditionId);
  ctx.changes.push(`${byId(c.materials, pay).name} −${n}`);
  changeDespair(ctx, c.clinic.despair);
  s.clinic = { ...was, treated: was.treated + 1 };
  return `${c.clinic.cures[conditionId] ?? ''}\n\n${nth(c.clinic.after, was.treated)}`;
}
