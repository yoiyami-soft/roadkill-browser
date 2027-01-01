/** チュートリアル「二人分の茶わん」（GDD C149）：だれが遊んでも、同じ順で最後まで進み、負けない */
import { describe, expect, it } from 'vitest';
import { canReserve } from '../../src/core/combat';
import { CONTENT, TUTORIAL } from '../../src/core/content';
import { newTutorial, step, visibleChoices } from '../../src/core/engine';
import { tutorialAllows, tutorialLesson } from '../../src/core/tutorial';
import type { CombatAction, CombatActionId, Command, RunState } from '../../src/core/types';

const c = TUTORIAL;
const T = c.tutorial!;
const go = (s: RunState, ...cmds: Command[]): RunState => cmds.reduce((x, cmd) => step(x, cmd, c), s);
const choose = (id: string): Command => ({ type: 'choose', choiceId: id });
const acts = (s: RunState, ids: CombatActionId[]): CombatAction[] => {
  const e = s.combat!.enemies[0]!;
  return ids.map((action) => ({ action, ...(action === 'guard' || action === 'aim' || action === 'flee' ? {} : { target: e.uid }), ...(action === 'answer' ? { sequence: e.answer } : {}) }));
};
/** ガレージに入るところまで */
const toGarage = (): RunState => go(newTutorial(c), choose('garage'), choose('note'), { type: 'ackNotice' }, { type: 'travel', to: 'residential' }, { type: 'explore' }, choose('go'), { type: 'continue' });
const toFight = (first: 'grope' | 'lighter'): RunState => go(toGarage(), choose(first), { type: 'continue' }, choose('back'));

describe('チュートリアル', () => {
  it('家：手帳 → 出かける → 探索で活路が見つかる', () => {
    let s = newTutorial(c);
    expect(s.phase).toBe('event');
    s = go(s, choose('garage'), choose('note'));
    expect(s.notices[0]?.view).toBe('notebook');
    s = go(s, { type: 'ackNotice' });
    expect([s.phase, s.lastResult?.text.startsWith('会社の背広のまま')]).toEqual(['hub', true]);
    expect(tutorialLesson(s, c)).toBe(T.lessons.travel);
    // ほかの場所・ほかの行動は選べない
    for (const cmd of [{ type: 'travel', to: 'shopping' }, { type: 'rest' }, { type: 'repair' }, { type: 'unequip', slot: 'weapon' }] as Command[]) {
      expect(tutorialAllows(s, c, cmd)).toBe(false);
      expect(() => step(s, cmd, c)).toThrow('いまは選べない');
    }
    s = go(s, { type: 'travel', to: 'residential' });
    expect([s.phase, s.clock]).toEqual(['area', 19 * 60]);
    s = go(s, { type: 'explore' });
    expect([s.event?.eventId, s.clock]).toEqual(['tut_call', 19 * 60 + 30]);
  });

  it('最初の選択は、どちらも必ず成功する', () => {
    const a = go(toGarage(), choose('grope'));
    expect(a.lastRoll?.dice[0]?.result).toBe('success');
    expect(a.event?.result?.button).toBe('布をさわる');
    const b = go(toGarage(), choose('lighter'));
    expect(b.player.mind).toBe(19);
  });

  const ENDS: Record<string, CombatActionId[]> = { 狙って強攻撃: ['answer', 'aim', 'strong'], 強攻撃: ['answer', 'strong'], 逃げる: ['answer', 'flee'] };
  for (const first of ['grope', 'lighter'] as const)
    for (const last of Object.keys(ENDS))
      it(`最後まで進む：${first}・${last}`, () => {
        const win = last !== '逃げる';
        let s = toFight(first);
        expect([s.phase, s.combat?.opening, s.combat?.enemies[0]?.intent]).toEqual(['combat', 'first', 'stunned']);
        const e = (): NonNullable<RunState['combat']>['enemies'][0] => s.combat!.enemies[0]!;
        expect(canReserve(s, c, [], { action: 'strong', target: e().uid })).toEqual({ ok: false, reason: 'いまは選べない' });
        expect(() => step(s, { type: 'combatExecute', actions: acts(s, ['attack']) }, c)).toThrow();
        // 1ターン目：2回とも当たる。2ターン目：噛みつきを構えて受ける
        s = go(s, { type: 'combatExecute', actions: acts(s, ['attack', 'attack']) });
        expect([e().hp, e().intent, s.player.hp]).toEqual([9, 'bite', 20]);
        s = go(s, { type: 'combatExecute', actions: acts(s, ['guard', 'attack']) });
        expect([e().hp, e().intent, s.player.hp, s.player.infection, s.player.conditions.length]).toEqual([2, 'echo', 19, null, 0]);
        s = go(s, { type: 'combatExecute', actions: acts(s, ['observe', 'observe']) });
        expect([e().known, e().intent]).toEqual([2, 'echo']);
        expect(e().answer.map((i) => c.enemies.find((x) => x.id === 'EN01')!.echo!.answer.options[i])).toEqual(['「おかえり」', '「お風呂、わいてるよ」']);
        // 4ターン目：ちがう順番では応えられない
        const wrong: CombatAction = { action: 'answer', target: e().uid, sequence: [2, 0] };
        expect(canReserve(s, c, [], wrong).ok).toBe(false);
        const plan = acts(s, ENDS[last]!);
        expect(tutorialLesson(s, c, plan.slice(0, 1))).toBe(T.rounds[3]!.answered);
        s = go(s, { type: 'combatExecute', actions: plan });
        expect(s.combat?.over).toBe(win ? 'win' : 'fled');
        s = go(s, { type: 'continue' });
        expect(s.event?.nodeId).toBe(win ? 'won' : 'fled');
        s = win ? go(s, choose('look'), choose('run')) : go(s, choose('run'));
        expect(s.event?.result?.changes).toEqual(['部品「バッテリー」を手に入れた']);
        s = go(s, { type: 'continue' });
        expect([s.phase, s.notices.length, s.player.pendingPerks.length, tutorialLesson(s, c)]).toEqual(['area', 0, 0, T.lessons.home]);
        s = go(s, { type: 'travel', to: 'base' });
        expect([s.phase, s.lastResult?.text.startsWith('「ただいま」'), tutorialLesson(s, c)]).toEqual(['hub', true, T.lessons.repair]);
        s = go(s, { type: 'repair' }, choose('morning'));
        expect([s.event?.nodeId, s.event?.result, s.outcome]).toEqual(['morning', null, null]);
        expect(visibleChoices(s, c).map((x) => x.id)).toEqual(['exit:start', 'exit:title']);
      });

  it('前ぶれの文は、説明と食いちがわない', () => {
    let s = toFight('grope');
    s = go(s, { type: 'combatExecute', actions: acts(s, ['attack', 'attack']) });
    expect(s.combat!.roundLog.join('')).toContain('口を大きく開けた');
    s = go(s, { type: 'combatExecute', actions: acts(s, ['attack', 'guard']) });
    expect(s.combat!.roundLog.join('')).toContain('足を止めた');
  });

  it('本編には混ざらない（人・出来事・活路）。文は1ページ19字×4行まで', () => {
    expect(CONTENT.tutorial).toBeUndefined();
    expect(CONTENT.characters.some((x) => x.id === 'yasuo')).toBe(false);
    const ids = new Set(CONTENT.events.map((x) => x.id));
    expect(T.events.filter((x) => ids.has(x.id))).toEqual([]);
    const texts = T.events.flatMap((ev) => Object.values(ev.nodes).flatMap((n) => [...(n.pages ?? []).map((p) => p.text), n.text as string, ...n.choices.flatMap((x) => x.success.text ?? [])]));
    for (const t of [...texts, ...T.steps.flatMap((x) => x.text ?? [])]) {
      expect(t.split('\n').length, t).toBeLessThanOrEqual(4);
      for (const line of t.split('\n')) expect(line.length, line).toBeLessThanOrEqual(19);
    }
  });

  it('説明に出てくるボタンの名前は、画面のとおり', () => {
    const all = JSON.stringify([T.lessons, T.rounds.map((r) => [r.lesson, r.answered])]);
    for (const name of ['探索', '車を直す', '拠点へ帰る', '攻撃', 'ターン実行', '構える', '観察する', '残響に応える', 'おかえり']) expect(all).toContain(`「${name}」`);
  });
});
