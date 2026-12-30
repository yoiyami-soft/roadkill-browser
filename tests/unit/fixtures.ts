import { CONTENT } from '../../src/core/content';
import { newRun, step, visibleChoices } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { Content, PlayerState, RunState } from '../../src/core/types';

/** P2の基本の5本（部品ごとに1本）。クエストが増えても、基本の流れを決まった依頼で確かめるため */
export const BASE_QUEST_IDS = ['q_garage', 'q_hospital', 'q_delivery', 'q_bus', 'q_gas'];

/** 災厄のない周だけになるデータ。災厄に関係のない、基本のきまりを確かめるため（災厄は calamity.test.ts） */
export const CALM_CONTENT: Content = { ...CONTENT, calamities: [] };

export const BASE_CONTENT: Content = { ...CALM_CONTENT, quests: CONTENT.quests.filter((q) => BASE_QUEST_IDS.includes(q.id)) };

/** 影の場面で、選ぶところか */
export const atShade = (s: RunState): boolean => s.phase === 'event' && !s.event?.result && CONTENT.events.some((e) => e.id === s.event?.eventId && e.kind === 'shade');
/** その場所の影は、もう全部見た（このあとの遭遇は、いきなり戦闘になる） */
export const shadesSeen = (area: string): Record<string, number> => Object.fromEntries(CONTENT.events.filter((e) => e.kind === 'shade' && e.area === area).map((e) => [e.id, 1]));
/** 影をやりすごす（判定のない、いちばん下の選択肢を選ぶ）。依頼の流れを確かめるテストで、途中の遭遇を片づける */
export const passShade = (s: RunState): RunState => step(s, { type: 'choose', choiceId: visibleChoices(s, CONTENT).filter((x) => x.kind === 'auto').at(-1)!.id }, CONTENT);

/** 形6までのセーブの、操作キャラの形（レベルと経験値があった） */
export const levelPlayer = ({ perks, pendingPerks: _, ...p }: PlayerState): Record<string, unknown> => ({ ...p, level: 1, xp: 0, pendingLevelUps: 0, levelTraits: perks });

/** 5本とも、もう見つけた状態にする（前の版のセーブと同じ形） */
export const foundAll = (s: RunState): RunState => ({ ...s, quests: s.quests.map(({ lead: _, ...q }) => q) });
/** 5本とも見つけたところから始まる周。見つけたあとの流れを確かめるテストで使う */
export const foundRun = (...a: Parameters<typeof newRun>): RunState => foundAll(newRun(...a));

/** 判定のある選択肢を、望んだ結果（ok）になるように選ぶ。判定がなければ、そのまま */
export function chooseUntil(s: RunState, choiceId: string, ok = true): RunState {
  for (let i = 1; i < 400; i++) {
    const t = step({ ...structuredClone(s), rng: new Rng(i).toState() }, { type: 'choose', choiceId }, CONTENT);
    if (!t.lastRoll || (t.lastRoll.dice.at(-1)!.result !== 'failure') === ok) return t;
  }
  throw new Error('望んだ結果が出ない');
}
