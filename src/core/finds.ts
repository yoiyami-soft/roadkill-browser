/**
 * 探索で見つかる物（GDD C83）。純粋な関数。
 * 何が見つかるかは、シード・場所・その場所での探索の回数だけで決まる。ゲームの乱数は使わないので、
 * 読み直しても、先にほかの行動をしても変わらない。
 */
import { byId } from './content';
import { Rng } from './rng';
import { areaRisk, calamityEffects, hasTrait, lootWeights, traitsOf, traitSum } from './rules';
import type { Content, DeepDef, Find, RunState } from './types';

/** 探索1回で、物が見つかる確率 */
export const FIND_CHANCE = 0.7;
/** この危険度から上の場所では、2つ見つかる */
export const RICH_RISK = 4;
const FIND_SALT = 0x0f1d5eed;

/** 1回に見つかる数（危険度は、崩壊で上がった分も数える。災厄で増えることもある）。地図の画面にも出す */
export function findCount(s: RunState, c: Content, area: string): number {
  const cal = calamityEffects(s, c).finds;
  return (byId(c.locations, area).deep?.finds ?? (areaRisk(s, c, area) >= RICH_RISK ? 2 : 1)) + (cal?.area === area ? cal.value : 0);
}

/** 長くいるほど危なくなる場所の、nth 回目（1から）の探索の様子。ふつうの場所なら null */
export function deepAt(c: Content, area: string, nth: number): { pair: number; sign: string; join: string } | null {
  const d: DeepDef | undefined = byId(c.locations, area).deep;
  if (!d) return null;
  const at = <T>(list: T[]): T | undefined => list[Math.min(Math.max(1, nth), list.length) - 1];
  return { pair: at(d.pair) ?? 0, sign: at(d.signs) ?? '', join: d.join };
}

/** ［足で書く］：その場所での最初の探索で増える数 */
export const firstFind = (s: RunState, c: Content, nth: number): number => (nth === 1 ? traitSum(s, c, 'firstFind') : 0);

/** この場所での、nth 回目（1から）の探索で見つかる物。何もなければ空 */
export function rollFinds(s: RunState, c: Content, area: string, nth: number): Find[] {
  const at = c.locations.findIndex((l) => l.id === area) + 1;
  const rng = new Rng((s.seed ^ FIND_SALT ^ Math.imul(at, 0x9e3779b1) ^ Math.imul(nth, 0x85ebca6b)) >>> 0);
  // 1つ目の数は、シードの近いもの同士で似るので使わない
  rng.next();
  // ［足で書く］：その場所での最初の探索では、必ず1つ多い
  // 長くいるほど危なくなる場所は、最初の探索だけ、必ず見つかる（珍しい物1つと、ふつうの物）
  const loc = byId(c.locations, area);
  const rare = nth === 1 ? loc.deep?.rarePool : undefined;
  const n = (rng.next() < FIND_CHANCE || rare ? findCount(s, c, area) : 0) + firstFind(s, c, nth);
  if (n <= 0) return [];
  const table = lootWeights(s, c, loc.lootPool);
  const out: Find[] = [];
  const add = (x: Find | undefined): void => {
    if (!x) return;
    // 銃は、弾が入ったまま見つかる。1回に2つ見つかる場所でも、2丁目は弾だけになる
    const gun = x.kind === 'item' ? byId(c.items, x.id).gun : undefined;
    if (gun) {
      if (!out.some((o) => o.id === x.id)) out.push({ kind: 'item', id: x.id, qty: 1 });
      return add({ kind: 'item', id: gun.ammo, qty: gun.loaded });
    }
    const same = out.find((o) => o.kind === x.kind && o.id === x.id);
    if (same) same.qty += x.qty;
    else out.push({ kind: x.kind, id: x.id, qty: x.qty });
  };
  if (rare) add(rng.weighted(lootWeights(s, c, rare)));
  for (let i = 0; i < n; i++) add(rng.weighted(table));
  // ［目ざとさ］［買い出し上手］［目利き］
  for (const x of traitsOf(s, c, 'lootExtra')) if (rng.next() < x.chance) add(rng.weighted(table));
  for (const x of traitsOf(s, c, 'findExtra')) if ((!x.area || x.area === area) && rng.next() < x.chance) add({ kind: x.kind, id: x.id, qty: 1 });
  return out;
}

/** ［情報網］：この場所の、次の探索で見つかる物。特性がなければ null。結果はもう決まっているので、見ても変わらない */
export function nextFinds(s: RunState, c: Content, area: string): string[] | null {
  if (!hasTrait(s, c, 'foresight')) return null;
  return rollFinds(s, c, area, (s.areaExplores?.[area] ?? 0) + 1).map((x) => `${findName(c, x)}${x.qty > 1 ? `×${x.qty}` : ''}`);
}

const findName = (c: Content, x: { kind: Find['kind']; id: string }): string => (x.kind === 'item' ? byId(c.items, x.id) : byId(c.materials, x.id)).name;

/** 地図に出す「見つかりやすい物」。崩壊で減った分も反映する */
export function easyFinds(s: RunState, c: Content, area: string, n = 3): string[] {
  return [...lootWeights(s, c, byId(c.locations, area).lootPool)]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n)
    .map((x) => findName(c, x.value));
}

/** 素材が見つかりやすい場所（見つかりやすい順に2つまで）。足りない素材の横に出す */
export function whereToFind(s: RunState, c: Content, materialId: string, n = 2): string[] {
  return c.locations
    .filter((l) => l.kind === 'area')
    .map((l) => ({ name: l.name.replace(/（.*）/, ''), weight: lootWeights(s, c, l.lootPool).find((x) => x.value.kind === 'material' && x.value.id === materialId)?.weight ?? 0 }))
    .filter((x) => x.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n)
    .map((x) => x.name);
}
