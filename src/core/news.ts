/**
 * 街のニュース（V1.0計画の段階2）。純粋な関数。
 * 街の崩壊の数で段階（1〜7）が決まり、1つの周では、1つの段階から1本だけ見られる。
 * どれが出るかはシードから決まり、ゲームの乱数は使わない。
 */
import { byId } from './content';
import { Rng } from './rng';
import { collapseCount } from './rules';
import type { Content, NewsDef, RunState } from './types';

/** 報道停止のあとの段階 */
export const LAST_NEWS_STAGE = 7;
/** ラジオの話（停電のあと）がある、最初の段階 */
const FIRST_RADIO_STAGE = 2;
const NEWS_SALT = 0x2e35a11;

const has = (s: RunState, c: Content, key: 'blackout' | 'noNews'): boolean => s.worldChanges.some((id) => byId(c.worldChanges, id).effects[key]);

export const newsStage = (s: RunState, c: Content): number => {
  if (has(s, c, 'noNews')) return LAST_NEWS_STAGE;
  const stage = Math.min(LAST_NEWS_STAGE - 1, collapseCount(s, c) + 1);
  // ラジオの話は2段階目から。災厄で最初から停電していたら、2段階目の話を先に出す
  return has(s, c, 'blackout') ? Math.max(FIRST_RADIO_STAGE, stage) : stage;
};

/** いま見られる話。その段階の話をもう見ていれば null */
export function pickNews(s: RunState, c: Content): NewsDef | null {
  const stage = newsStage(s, c);
  const seen = s.newsSeen ?? [];
  const all = c.news.filter((n) => n.stage === stage);
  if (all.some((n) => seen.includes(n.id))) return null;
  const other = has(s, c, 'blackout') ? 'lit' : 'dark';
  const pool = all.filter((n) => n.when !== other && !n.not?.some((id) => seen.includes(id)));
  const rng = new Rng((s.seed ^ NEWS_SALT ^ Math.imul(stage, 2654435761)) >>> 0);
  return pool[rng.int(0, pool.length - 1)] ?? null;
}

/** at枚目のページで映るもの。書いていないページは、前のページのまま */
export const newsView = (n: NewsDef, at: number): string => n.pages.slice(0, at + 1).reduce((v, p) => p.view ?? v, 'tv');
