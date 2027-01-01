/**
 * 装備画面の数字（純粋な関数。状態は変えない）：いまの装備の力と、着けかえたらどう変わるか（GDD C119）。
 * 数字は、戦闘と同じ計算（combat.ts・rules.ts）で出す。
 */
import { actionAp, traitAccuracy, weaponOf, weaponRange } from '../core/combat';
import { byId } from '../core/content';
import { hasTrait } from '../core/rules';
import { type Content, type InvEntry, type RunState, STATS } from '../core/types';
import { STAT_NAME } from './tiles';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';
export const SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];
export const isSlot = (category: string): category is EquipSlot => (SLOTS as string[]).includes(category);

/** 説明の欄の1行。from：いまの数字（くらべる時だけ）、trend：着けかえると良くなる・悪くなる */
export interface GearRow {
  label: string;
  value: string;
  from?: string;
  trend?: 'up' | 'down';
}

interface Meter {
  label: string;
  text: string;
  /** 大きいほど良い */
  score: number;
  /** この欄の装備を見る時は、いつも出す */
  main?: EquipSlot;
  /** 何も着けていない時と同じ */
  plain?: boolean;
}

const signed = (n: number): string => (n === 0 ? '0' : `${n > 0 ? '+' : '−'}${Math.abs(n)}`);

/** 装備で決まる数字。いつも同じ順番・同じ数だけ返す */
function meters(run: RunState, c: Content): Meter[] {
  // 燃料で動く武器は、動かした時の数字でくらべる（燃料がなければ素手と同じ、は、詳しい欄の「燃料」で知らせる）
  const fuel = run.equipment.weapon ? byId(c.items, run.equipment.weapon.itemId).weapon?.fuel : undefined;
  const s = fuel ? { ...run, materials: { ...run.materials, [fuel]: Math.max(1, run.materials[fuel] ?? 0) } } : run;
  const def = (slot: EquipSlot) => (s.equipment[slot] ? byId(c.items, s.equipment[slot].itemId) : undefined);
  const w = weaponOf(s, c);
  const [lo, hi] = weaponRange(s, c, false);
  const attack = actionAp(s, c, 'attack');
  const strong = actionAp(s, c, 'strong');
  const hit = w.accuracy + traitAccuracy(s, c);
  const push = w.pushBonus * 2;
  const worn = def('accessory')?.accessory;
  const bite = (def('armor')?.armor?.biteReduce ?? 0) + (worn?.biteReduce ?? 0);
  const flee = -(def('armor')?.armor?.fleePenalty ?? 0);
  const grab = worn?.grabResist ?? 0;
  const look = -(worn?.observePenalty ?? 0);
  const shake = def('armor')?.armor?.shakeBonus ?? 0;
  const sees = hasTrait(s, c, 'noNightPenalty') || !!def('accessory')?.accessory?.negatesNight;
  return [
    { label: 'ダメージ', text: `${lo}〜${hi}`, score: lo + hi, main: 'weapon' },
    { label: '攻撃(強)', text: `${attack}(${strong})AP`, score: -attack - strong, main: 'weapon' },
    { label: '命中', text: signed(hit), score: hit, plain: hit === 0 },
    { label: '突き飛ばし', text: signed(push), score: push, plain: push === 0 },
    { label: '騒音', text: signed(w.noise), score: -w.noise, plain: w.noise === 0 },
    { label: '当たる数', text: w.sweep ? '2体' : '1体', score: w.sweep ? 1 : 0, plain: !w.sweep },
    { label: '主に通る', text: w.guard ? `${w.guard}まで` : 'ふつう', score: w.guard ? 1 : 0, plain: !w.guard },
    { label: '燃料', text: w.fuel ? '1戦に1つ' : 'いらない', score: w.fuel ? -1 : 0, plain: !w.fuel },
    { label: '受ける傷', text: signed(-bite), score: bite, main: 'armor' },
    { label: '振りほどく', text: signed(shake), score: shake, plain: shake === 0 },
    { label: '掴みをかわす', text: signed(grab), score: grab, plain: grab === 0 },
    { label: '逃走', text: signed(flee), score: flee, plain: flee === 0 },
    { label: '観察', text: signed(look), score: look, plain: look === 0 },
    { label: '夜の不利', text: sees ? 'なし' : 'あり', score: sees ? 1 : 0, plain: !sees },
    ...STATS.map((st) => {
      const n = SLOTS.reduce((sum, slot) => sum + (def(slot)?.statBonus?.[st] ?? 0), 0);
      return { label: STAT_NAME[st], text: signed(n), score: n, plain: n === 0 };
    }),
  ];
}

/** いまの装備の力（何も選んでいない時に出す）：武器の数字と、装備で増えている物 */
export function gearSummary(s: RunState, c: Content): GearRow[] {
  return meters(s, c)
    .filter((m) => m.main || !m.plain)
    .map((m) => ({ label: m.label, value: m.text }));
}

/** この装備だけの力（装備中の物を選んだ時に出す） */
export function gearOf(s: RunState, c: Content, slot: EquipSlot): GearRow[] {
  const e = s.equipment[slot];
  if (!e) return [];
  const none = { weapon: null, armor: null, accessory: null };
  const rows = meters({ ...s, equipment: { ...none, [slot]: e } }, c)
    .filter((m) => m.main === slot || (!m.plain && (!m.main || (m.label === '受ける傷' && m.score > 0))))
    .map((m) => ({ label: m.label, value: m.text }));
  return e.durability === undefined ? rows : [...rows, { label: '耐久', value: `${e.durability}` }];
}

/** 持ち物の装備に着けかえると、どう変わるか：その欄の主な数字と、変わる数字だけ */
export function gearCompare(s: RunState, c: Content, entry: InvEntry): GearRow[] {
  const slot = byId(c.items, entry.itemId).category;
  if (!isSlot(slot)) return [];
  const old = s.equipment[slot];
  const before = meters(s, c);
  const after = meters({ ...s, equipment: { ...s.equipment, [slot]: entry } }, c);
  const row = (label: string, a: string, b: string, gain: number): GearRow =>
    a === b ? { label, value: b } : { label, value: b, from: a.replace('AP', ''), ...(gain ? { trend: gain > 0 ? ('up' as const) : ('down' as const) } : {}) };
  const rows = after.flatMap((m, i) => {
    const b = before[i];
    return b && (m.main === slot || m.text !== b.text) ? [row(m.label, b.text, m.text, m.score - b.score)] : [];
  });
  if (entry.durability !== undefined) {
    const n = entry.durability;
    rows.push(old?.durability === undefined ? { label: '耐久', value: `${n}` } : row('耐久', `${old.durability}`, `${n}`, n - old.durability));
  }
  return rows;
}
