/**
 * 人物画面の中身（純粋な関数。状態は変えない）：能力値と判定の補正、状態の影響と治し方（GDD C120）。
 */
import { byId } from '../core/content';
import { activeMeal, checkMod, clockText, cureText, effectiveStat, infectionCheckMod, infectionStage, lowHpBonus, nightPenalty, shaken, SHAKEN_AT, traitsOf } from '../core/rules';
import { type Content, type RunState, type Stat, STATS } from '../core/types';
import { mealEffectText, mealText } from './meal';

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');

export interface StatRow {
  stat: Stat;
  /** 装備を足した値 */
  value: number;
  gear: number;
  /** 全部にかかる分（common）とは別に、この能力の判定だけにかかる分 */
  extra: number;
}

/** 能力値と、判定にかかっている増減。全部の判定にかかる分は、1つにまとめる */
export function statSheet(s: RunState, c: Content): { rows: StatRow[]; common: number; why: string[] } {
  const mods = STATS.map((st) => checkMod(s, c, st) - effectiveStat(s, c, st));
  const common = mods.every((m) => m < 0) ? Math.max(...mods) : mods.every((m) => m > 0) ? Math.min(...mods) : 0;
  const rows = STATS.map((stat, i): StatRow => {
    const value = effectiveStat(s, c, stat);
    return { stat, value, gear: value - s.player.stats[stat] - traitsOf(s, c, 'statUp').reduce((n, x) => n + (x.stat === stat ? x.value : 0), 0), extra: (mods[i] ?? 0) - common };
  });
  const night = nightPenalty(s, c);
  const infected = infectionCheckMod(s);
  const sense = lowHpBonus(s, c);
  const why = [
    sense ? `勘${signed(sense)}` : '',
    s.player.fatigue > 0 ? `疲労${signed(-s.player.fatigue)}` : '',
    night > 0 ? `夜${signed(-night)}` : '',
    shaken(s, c) ? `動揺${signed(-shaken(s, c))}` : '',
    infected ? `感染${signed(infected)}` : '',
  ].filter(Boolean);
  return { rows, common, why };
}

export interface StateRow {
  /** infect：感染（赤）、bad：悪い状態、good：食事の効き目 */
  kind: 'infect' | 'bad' | 'good';
  name: string;
  /** 見出しのとなりの短い文字 */
  tag?: string;
  /** 「影響：…」「治し方：…」のように、名前と中身の組 */
  lines: [string, string][];
}

/** いまの状態を、急ぐ物から順に。影響と治し方を付ける */
export function stateRows(s: RunState, c: Content): StateRow[] {
  const p = s.player;
  const rows: StateRow[] = [];
  if (p.infection !== null) {
    const stage = infectionStage(s);
    const stopped = p.suppressedUntil > s.clock;
    const effect = { none: '', latent: 'まだない', fever: '判定−1・残響の解読+1', late: '判定−2・不意打ちを受けにくい・仲間の信頼が1時間ごとに下がる' }[stage];
    rows.push({
      kind: 'infect',
      name: `感染 ${p.infection}%`,
      tag: `${{ none: '', latent: '潜伏', fever: '発熱', late: '末期' }[stage]}${stopped ? '・抑制中' : ''}`,
      lines: [
        ['影響', effect],
        ['この先', '1時間ごとに+5。60%で発熱、80%で末期、100%で発症する（敗北）'],
        ['手当て', stopped ? `抑制薬が効いている。${clockText(p.suppressedUntil)} まで進まない` : '抑制薬で6時間止められる。効いていないあいだは、拠点で休めない'],
      ],
    });
  }
  for (const x of p.conditions) rows.push({ kind: 'bad', name: byId(c.conditions, x.id).name, lines: [['影響', byId(c.conditions, x.id).description], ['治し方', cureText(c, x.id)]] });
  if (p.fatigue > 0) rows.push({ kind: 'bad', name: `疲労${p.fatigue}`, lines: [['影響', `すべての判定−${p.fatigue}`], ['治し方', '休む']] });
  if (shaken(s, c)) rows.push({ kind: 'bad', name: '動揺', lines: [['影響', `判定−${shaken(s, c)}（精神力${SHAKEN_AT[0]}以下で−1、${SHAKEN_AT[1]}以下で−2）`], ['治し方', `精神力を${SHAKEN_AT[0] + 1}以上に戻す`]] });
  const sense = lowHpBonus(s, c);
  if (sense) rows.push({ kind: 'good', name: `勘${signed(sense)}`, lines: [['効き目', `すべての判定${signed(sense)}`], ['決まり', '体力が半分以下のあいだだけ']] });
  const meal = activeMeal(s, c);
  if (meal && p.meal) rows.push({ kind: 'good', name: mealText(meal), lines: [['効き目', mealEffectText(meal)], ['決まり', 'しばらく効く料理は、1つだけ効く']] });
  return rows;
}

/** 「状態」のボタンに付ける数（悪い物だけ） */
export const troubleCount = (s: RunState, c: Content): number => stateRows(s, c).filter((r) => r.kind !== 'good').length;
