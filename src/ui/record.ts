/**
 * 記録画面の中身（純粋な関数。状態は変えない）：いまの街・出来事・真相の断片・正体の分かったエコーズ（GDD C121）。
 */
import { byId } from '../core/content';
import { knownFragments } from '../core/engine';
import { titleOf } from '../core/narrate';
import { calamityEffects, collapseCount, echoText, GROWTH, growthOf } from '../core/rules';
import type { Content, EnemyDef, RunState } from '../core/types';

export interface CityRow {
  tag: '崩壊' | '感染者' | '災厄' | '天気';
  name: string;
  text: string;
}

/** 街の崩壊の数と、この周で起きる数の上限。災厄で最初から起きている分は、拠点の表示と同じで数えない（GDD C117） */
export function fallCount(s: RunState, c: Content): { now: number; max: number } {
  return { now: collapseCount(s, c), max: c.worldChanges.length - (calamityEffects(s, c).worldChange ? 1 : 0) };
}

/** いまの街：新しい崩壊から順に、感染者の変化、災厄（最初から起きている崩壊も）、天気 */
export function cityRows(s: RunState, c: Content): CityRow[] {
  const cal = s.calamityId ? byId(c.calamities, s.calamityId) : null;
  const first = calamityEffects(s, c).worldChange;
  const fall = (id: string, tag: CityRow['tag']): CityRow => ({ tag, name: byId(c.worldChanges, id).name, text: byId(c.worldChanges, id).description });
  // 部品が増えて、感染者が強くなった分（GDD C128）
  const g = growthOf(s);
  const grown = [
    g.heavy > GROWTH.heavy[0] ? `大きな一撃 ${Math.round(GROWTH.heavy[0] * 100)}→${Math.round(g.heavy * 100)}%` : '',
    g.pair ? `二人で現れる ${Math.round(g.pair * 100)}%` : '',
    g.power ? `攻撃力+${g.power}` : '',
  ].filter(Boolean).join('、');
  return [
    ...s.worldChanges.filter((id) => id !== first).reverse().map((id) => fall(id, '崩壊')),
    ...(grown ? [{ tag: '感染者' as const, name: c.text.growth.title, text: grown }] : []),
    ...(cal ? [{ tag: '災厄' as const, name: cal.name, text: cal.summary }] : []),
    ...(first && s.worldChanges.includes(first) ? [fall(first, '災厄')] : []),
    { tag: '天気', name: c.rain.name, text: c.rain.summary },
  ];
}

/** 太い字にする、大事な出来事（エンジンが書く決まった文だけ） */
const MILESTONES = [/^街の崩壊：/, /^部品「/, /^真相の断片「/, /が仲間になった$/, /が、噛まれた。$/, /が去った$/, /が、感染していた$/, /の遺品を手に入れた$/, /^感染した$/, /が直った$/, /^拠点に、誰かが来た$/, /^特性「/];

/** 出来事：新しい順 */
export function logRows(s: RunState): { text: string; big: boolean }[] {
  return [...s.log].reverse().map((text) => ({ text, big: MILESTONES.some((x) => x.test(text)) }));
}

export interface TruthRow {
  title: string;
  text: string;
  /** この周ではなく、前の周で見つけた */
  before: boolean;
}

/** 真相の断片：見つけた物と、まだの数（どこにあるかは書かない） */
export function truthRows(s: RunState, c: Content): { found: TruthRow[]; missing: number } {
  const known = knownFragments(s);
  const found = c.fragments.filter((f) => known.includes(f.id)).map((f) => ({ title: f.title, text: f.text, before: !s.fragments.includes(f.id) }));
  return { found, missing: c.fragments.length - found.length };
}

/** 図鑑の並び：出会った相手を先に。どちらの中も、もとの順番のまま */
export const metFirst = <T extends { id: string }>(list: readonly T[], met: (id: string) => boolean): T[] => [...list.filter((x) => met(x.id)), ...list.filter((x) => !met(x.id))];

/** 図鑑にのせるエコーズ。去った仲間（呼ぶ者）は別の欄。もう出てこない敵は、前に会った人にだけ見せる（図鑑が埋まらなくなるため） */
export const codexEnemies = (c: Content, met: (id: string) => boolean): (EnemyDef & { echo: NonNullable<EnemyDef['echo']> })[] =>
  c.enemies.flatMap((e) => (e.echo && (!e.retired || met(e.id)) && !c.companions.some((cp) => cp.callerEnemyId === e.id) ? [{ ...e, echo: e.echo }] : []));

export interface EchoRow {
  id: string;
  spriteId: string;
  /** 短い名前（帰宅者・看護婦） */
  who: string;
  /** 二つ名（なければ短い名前と同じ） */
  title: string;
  boss: boolean;
  line: string;
  reveal: string;
  life: string;
}

/** この周で正体の分かったエコーズ：新しい順 */
export function echoRows(s: RunState, c: Content): EchoRow[] {
  return [...s.decoded].reverse().flatMap((id) => {
    const e = byId(c.enemies, id);
    if (!e.echo) return [];
    return [{ id, spriteId: e.spriteId, who: e.narration.who, title: titleOf(e), boss: !!e.isBoss, line: echoText(s, c, e.echo.speech.meet[0] ?? ''), reveal: e.echo.revealText, life: e.echo.lifeRecord }];
  });
}
