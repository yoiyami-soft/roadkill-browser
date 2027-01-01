/**
 * チュートリアル「二人分の茶わん」（GDD C149）のきまり。純粋な関数。
 * 専用のコンテンツ（content.ts の TUTORIAL）で遊ぶ時だけ働く。ふつうのランでは c.tutorial がないので、何も変わらない。
 * 話・説明・戦いの台本は data/tutorial/tutorial.json にある。
 */
import { Rng, type RngState } from './rng';
import type { CombatAction, Command, Content, RunState, TutorialRound } from './types';

/** 出目：1〜10のサイコロは、いつも6（攻撃も判定も必ず成功し、与えるダメージも決まる） */
const FIXED_ROLL = 6;

/** チュートリアルのサイコロ。1〜10だけ目が決まっていて、ほかは、ふつうの乱数と同じ */
class TutorialRng extends Rng {
  override int(min: number, max: number): number {
    return min === 1 && max === 10 ? FIXED_ROLL : super.int(min, max);
  }
}
export const tutorialRng = (saved: RngState): Rng => new TutorialRng(saved.state);

/** 部品（バッテリー）を、もう手に入れたか */
const gotPart = (s: RunState, c: Content): boolean => s.parts.length >= c.parts.length;

/** いま、してよい操作か。話の順に、1つずつしか進めない */
export function tutorialAllows(s: RunState, c: Content, cmd: Command): boolean {
  switch (cmd.type) {
    case 'choose':
    case 'continue':
    case 'ackNotice':
    case 'combatExecute':
      return true;
    case 'travel':
      return cmd.to !== s.locationId && cmd.to === (gotPart(s, c) ? 'base' : c.quests[0]?.area);
    case 'explore':
      return !gotPart(s, c);
    case 'repair':
      return gotPart(s, c);
    default:
      return false;
  }
}

/** いまのターンの台本。チュートリアルでなければ undefined */
export function tutorialRound(s: RunState, c: Content): TutorialRound | undefined {
  const list = c.tutorial?.rounds;
  return list?.[Math.min(s.combat?.round ?? 1, list.length) - 1];
}

/** この予約の並びで、まだ台本の途中か（done なら、台本どおりにそろったか） */
export function onPlan(s: RunState, c: Content, queue: readonly CombatAction[], done = false): boolean {
  const round = tutorialRound(s, c);
  if (!round) return true;
  return round.plans.some((p) => (done ? p.length === queue.length : p.length >= queue.length) && queue.every((a, i) => a.action === p[i]));
}

/** このターンの台本に出てくる行動か（出てこない行動のボタンは、画面に出さない） */
export const inPlan = (s: RunState, c: Content, id: CombatAction['action']): boolean =>
  tutorialRound(s, c)?.plans.some((p) => p.includes(id)) ?? true;

/** 出来事・戦いのほかの画面と、戦いのターンに出す説明。出来事の説明は、場面とページのデータにある */
export function tutorialLesson(s: RunState, c: Content, queue: readonly CombatAction[] = []): string | null {
  const t = c.tutorial;
  if (!t) return null;
  if (s.phase === 'combat') {
    if (!s.combat || s.combat.over) return null;
    const round = tutorialRound(s, c);
    return (queue.some((a) => a.action === 'answer') ? round?.answered : undefined) ?? round?.lesson ?? null;
  }
  if (s.phase === 'hub') return gotPart(s, c) ? t.lessons.repair : t.lessons.travel;
  if (s.phase === 'area') return gotPart(s, c) ? t.lessons.home : t.lessons.explore;
  return null;
}
