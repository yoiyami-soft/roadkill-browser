/**
 * 仲間が周ごとに変わる（GDD C137・C141）。純粋な関数。
 * 初めて会う場面で、その人が「協力する」「協力しない」「感染している」のどれかになる。
 * どれになるかは、シードと人だけで決まる（ゲームの乱数は使わない）。画面には出さない。
 */
import { calamityEffects, evalCondition } from './rules';
import type { Content, EventDef, Mood, RunState } from './types';
import { Rng } from './rng';
import { rosterOf } from './tales';

/** 「協力しない」になる割合 */
export const MOOD_NO = 0.2;
/** 「感染している」になる割合 */
export const MOOD_SICK = 0.2;
const MOOD_SALT = 0x3a7e5c19;
const ROSTER_SALT = 0x5d21b7a3;
const CALAMITY_SALT = 0x2ca1a317;

/** シードと人から決まる様子（決まりで「協力する」に直す前） */
export function rolledMood(seed: number, c: Content, id: string): Mood {
  const at = c.companions.findIndex((x) => x.id === id) + 1;
  const rng = new Rng((seed ^ MOOD_SALT ^ Math.imul(at, 0x9e3779b1)) >>> 0);
  // 1つ目の数は、シードの近いもの同士で似るので使わない
  rng.next();
  const x = rng.next();
  return x < MOOD_NO ? 'no' : x < MOOD_NO + MOOD_SICK ? 'sick' : 'yes';
}

const metMood = (s: RunState, c: Content, mood: Mood, but: readonly string[] = []): boolean =>
  c.events.some((e) => e.mood === mood && !but.includes(e.companion ?? '') && !!s.eventCounts[e.id]);

/** シードから決まる様子を、その人の決まりに合わせる（一度も仲間にしたことがない人と、その様子の場面がない人は「協力する」。ミオは感染しない） */
function ownMood(s: RunState, c: Content, id: string): Mood {
  const mood = s.carry.companions?.includes(id) ? rolledMood(s.seed, c, id) : 'yes';
  return mood !== 'yes' && c.events.some((e) => e.companion === id && e.mood === mood) ? mood : 'yes';
}

/** 災厄で、始めからいっしょにいる仲間。ほかの抽選をずらさないように、別の乱数を使う */
export function calamityMate(s: RunState, c: Content): string | undefined {
  if (!calamityEffects(s, c).mate) return undefined;
  const rng = new Rng((s.seed ^ CALAMITY_SALT) >>> 0);
  // 1つ目の数は、シードの近いもの同士で似るので使わない
  rng.next();
  return c.companions[rng.int(0, c.companions.length - 1)]?.id;
}

/** 取材の名簿に出る仲間（GDD C142）。シードから決まり、周の途中で変わらない。最初から仲間の人は出ない。名簿がなければ空 */
export function rosterIds(s: RunState, c: Content): string[] {
  const roster = rosterOf(s, c);
  if (!roster) return [];
  const first = [c.characters.find((x) => x.id === s.player.characterId)?.companion, calamityMate(s, c)];
  const rest = c.companions.map((x) => x.id).filter((id) => !first.includes(id));
  const rng = new Rng((s.seed ^ ROSTER_SALT) >>> 0);
  rng.next();
  return Array.from({ length: Math.min(roster.count, rest.length) }, () => rest.splice(rng.int(0, rest.length - 1), 1)[0]!);
}

/** 名簿に出た人の様子：書いた通りになるように、席の数や、このあとに会う人では変わらない */
function listedMoods(s: RunState, c: Content, ids: readonly string[]): Map<string, Mood> {
  const out = new Map<string, Mood>();
  for (const id of ids) {
    const mood = ownMood(s, c, id);
    // 名簿の中でも「1周に1人まで」。名簿を手に入れる前に、もう会っていた時も同じ
    out.set(id, [...out.values()].includes(mood) || metMood(s, c, mood, ids) ? 'yes' : mood);
  }
  return out;
}

/**
 * いま会うと、どの様子か。次の時は、必ず「協力する」：
 * 一度も仲間にしたことがない人／その様子の場面がない人／席がいっぱいの時／この周で、同じ様子の人にもう会っているか、名簿に出ている時
 */
export function moodOf(s: RunState, c: Content, id: string): Mood {
  const listed = listedMoods(s, c, rosterIds(s, c));
  const sure = listed.get(id);
  if (sure) return sure;
  const mood = ownMood(s, c, id);
  if (mood === 'yes' || !evalCondition(s, c, { type: 'seatFree', value: true })) return 'yes';
  return metMood(s, c, mood) || [...listed.values()].includes(mood) ? 'yes' : mood;
}

/** 仲間に会う場面 ev が、いま出てもよいか。1人に会うのは、どの様子でも1周に1回だけ */
export function meetOpen(s: RunState, c: Content, ev: EventDef): boolean {
  const id = ev.companion;
  if (!id) return true;
  if (s.companions.some((x) => x.id === id) || c.events.some((e) => e.companion === id && s.eventCounts[e.id])) return false;
  return (ev.mood ?? 'yes') === moodOf(s, c, id);
}
