/**
 * 記録画面の中身（純粋な関数。状態は変えない）：いまの街・出来事・真相の断片・正体の分かったエコーズ（GDD C121）。
 */
import { byId } from '../core/content';
import { knownFragments } from '../core/engine';
import { titleOf } from '../core/narrate';
import { echoText } from '../core/rules';
import type { Content, RunState } from '../core/types';

export interface CityRow {
  tag: '崩壊' | '災厄' | '天気';
  name: string;
  text: string;
}

/** いまの街：新しい崩壊から順に、災厄、天気 */
export function cityRows(s: RunState, c: Content): CityRow[] {
  const cal = s.calamityId ? byId(c.calamities, s.calamityId) : null;
  return [
    ...[...s.worldChanges].reverse().map((id): CityRow => ({ tag: '崩壊', name: byId(c.worldChanges, id).name, text: byId(c.worldChanges, id).description })),
    ...(cal ? [{ tag: '災厄' as const, name: cal.name, text: cal.summary }] : []),
    { tag: '天気', name: c.rain.name, text: c.rain.summary },
  ];
}

/** 太い字にする、大事な出来事（エンジンが書く決まった文だけ） */
const MILESTONES = [/^街の崩壊：/, /^部品「/, /^真相の断片「/, /が仲間になった$/, /が、噛まれた。$/, /が去った$/, /が、感染していた$/, /の遺品を手に入れた$/, /^感染した$/, /が直った$/, /^拠点に、誰かが来た$/, /^Lv\d/];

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
