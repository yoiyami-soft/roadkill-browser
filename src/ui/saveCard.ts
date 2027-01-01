/**
 * タイトルの「つづきから」に出す、保存の中身（純粋な関数。GDD C124）。
 */
import { byId } from '../core/content';
import { dayOf, hourOf, periodOf } from '../core/rules';
import type { Content, RunState } from '../core/types';
import { planCount } from './plan';

/** 「DAY 03 / 17:13 夕」。day は、日にちだけ変える時に書く（チュートリアルは、本編の前の日） */
export const clockLabel = (clock: number, day = dayOf(clock)): string =>
  `DAY ${String(day).padStart(2, '0')} / ${String(hourOf(clock)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')} ${periodOf(clock)}`;

export interface SaveCard {
  characterId: string;
  who: string;
  when: string;
  parts: string;
}

export function saveCard(s: RunState, c: Content): SaveCard {
  return {
    characterId: s.player.characterId,
    who: byId(c.characters, s.player.characterId).name,
    when: clockLabel(s.clock),
    parts: planCount(s, c),
  };
}
