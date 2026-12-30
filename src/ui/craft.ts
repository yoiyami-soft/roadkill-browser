/**
 * 作業台・料理・車の改造の画面の中身（純粋な関数。状態は変えない。GDD C126）：
 * 上に並べるマスと、選んだ物のくわしい中身（素材の数・見つかりやすい場所・かかる時間）。
 */
import { byId } from '../core/content';
import { canCraft, craftCost, craftMinutes } from '../core/engine';
import { whereToFind } from '../core/finds';
import { activeMeal } from '../core/rules';
import type { Content, RunState } from '../core/types';
import { swapText } from './meal';
import { isModRecipe } from './tiles';

export type CraftKind = 'craft' | 'kitchen' | 'modify';

/** 上に並べる1マス。key は「make:レシピ」か「eat:持ち物の番号」 */
export interface CraftCell {
  key: string;
  itemId: string;
  name: string;
  /** 右上の札（作れる・食べる・×2 など） */
  badge: string;
  /** いま、作れるか・食べられるか */
  ready: boolean;
}

const recipesOf = (s: RunState, c: Content, kind: CraftKind): string[] => s.knownRecipes.filter((id) => isModRecipe(c, id) === (kind === 'modify') && !!byId(c.recipes, id).kitchen === (kind === 'kitchen'));

/** もう付いている物（車の改造・拠点のしかけ）は、2つは作れない */
const doneBadge = (s: RunState, itemId: string): string => (s.vehicle.upgrades.includes(itemId) ? '取付ずみ' : (s.base.installed ?? []).includes(itemId) ? '仕掛けた' : '');

/** 作り方を知っている物。順番はいつも同じ（作れるようになっても、場所が動かない） */
export function craftCells(s: RunState, c: Content, kind: CraftKind): CraftCell[] {
  return recipesOf(s, c, kind).map((id) => {
    const r = byId(c.recipes, id);
    const ready = canCraft(s, c, id).ok;
    return { key: `make:${id}`, itemId: r.resultItemId, name: r.name, badge: ready ? '作れる' : doneBadge(s, r.resultItemId), ready };
  });
}

/** 台所：持っている料理 */
export function dishCells(s: RunState, c: Content): CraftCell[] {
  return s.inventory.flatMap((e, i) => {
    const def = byId(c.items, e.itemId);
    return def.dish ? [{ key: `eat:${i}`, itemId: def.id, name: def.name, badge: e.qty > 1 ? `×${e.qty}` : '食べる', ready: true }] : [];
  });
}

/** その画面で使う素材と、持っている数。素材の並びは、素材袋と同じ */
export function craftBag(s: RunState, c: Content, kind: CraftKind): { name: string; have: number }[] {
  const used = new Set(recipesOf(s, c, kind).flatMap((id) => byId(c.recipes, id).materials.map((m) => m.materialId)));
  return c.materials.filter((m) => used.has(m.id)).map((m) => ({ name: m.name, have: s.materials[m.id] ?? 0 }));
}

export interface CraftInfo {
  itemId: string;
  name: string;
  tag: string;
  desc: string;
  needs: { id: string; name: string; have: number; qty: number }[];
  hints: string[];
  /** 決定ボタンの字と、右の小さな字 */
  label: string;
  cost: string;
  ready: boolean;
}

/** 選んだマスのくわしい中身。なくなった物（食べ終わった料理など）は null */
export function craftInfo(s: RunState, c: Content, key: string): CraftInfo | null {
  const [mode, id = ''] = key.split(':');
  const now = activeMeal(s, c);
  if (mode === 'eat') {
    const e = s.inventory[Number(id)];
    const def = e ? c.items.find((x) => x.id === e.itemId) : undefined;
    if (!def?.dish) return null;
    const swap = swapText(now, def.use?.meal);
    return { itemId: def.id, name: def.name, tag: '持っている料理', desc: def.description, needs: [], hints: swap ? [swap] : [], label: '食べる', cost: '', ready: true };
  }
  if (!s.knownRecipes.includes(id)) return null;
  const r = byId(c.recipes, id);
  const item = byId(c.items, r.resultItemId);
  const ok = canCraft(s, c, id);
  const needs = craftCost(s, c, id).map((m) => ({ id: m.materialId, name: byId(c.materials, m.materialId).name, have: s.materials[m.materialId] ?? 0, qty: m.qty }));
  const short = needs.filter((m) => m.have < m.qty);
  const minutes = craftMinutes(s, c, id);
  // 絶望値は30分ごとに1。前の端数（craftMinutesBank）も数える
  const despair = Math.floor((s.craftMinutesBank + minutes) / 30);
  const verb = item.category === 'vehicle' ? '取り付ける' : item.category === 'base' ? '仕掛ける' : '作る';
  const done = doneBadge(s, item.id);
  return {
    itemId: item.id,
    name: r.name,
    tag: r.category,
    desc: r.description,
    needs,
    // 足りない時は見つかりやすい場所、そろっている時は食べ方の注意（どちらか1つ。欄に収めるため）
    hints: done ? [] : short.length ? [`見つかりやすい場所：${short.map((m) => `${m.name}は${whereToFind(s, c, m.id).join('・')}`).join('、')}`] : item.use?.meal ? [c.text.safehouse.screens.kitchen] : [],
    label: ok.ok ? verb : done ? `もう${done}` : (ok.reason ?? ''),
    cost: ok.ok ? (minutes ? `${minutes}分${despair ? `・絶望+${despair}` : ''}` : '0分') : '',
    ready: ok.ok,
  };
}

/** 開いた時に選んでおくマス：作れる物、なければ最初の物 */
export function firstCell(cells: CraftCell[]): string | null {
  return (cells.find((x) => x.ready) ?? cells[0])?.key ?? null;
}

/** 名前を2行に分ける時に、切ってよい所（「の」のあと、「る」と漢字の間、カタカナの前） */
export function nameParts(name: string): string[] {
  return name.split(/(?<=の)(?=.)|(?<=る)(?=[一-龠])|(?<=[ぁ-ん一-龠])(?=[ァ-ヴ])/);
}
