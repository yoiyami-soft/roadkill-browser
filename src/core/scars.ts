/**
 * 狂痕（GDD C132）：絶望値が50と75を初めて超えたあと、次に拠点へ戻った時に、2つのうち1つを選ぶ（受け入れなくてもよい）。
 * どれも純粋な関数。見せる2つは、周のシードと絶望値の段階だけで決まる（ゲームの乱数は使わない）。
 */
import { traitEffects } from './rules';
import { Rng } from './rng';
import type { Content, EventDef, RunState, ScarData, ScarDef } from './types';

export const SCAR_OFFER = 2;
const sceneId = (at: number): string => `ev_scar_${at}`;

/** 狂痕の場面を、ふつうの出来事の形にする。兆しと選択肢は、見せる2つの分だけ出る（隠し状態に、見せる狂痕のidが入る） */
export function scarEvents(d: ScarData): EventDef[] {
  return d.scenes.map((x) => ({
    id: sceneId(x.at),
    title: x.title,
    area: 'base',
    kind: 'scar',
    weight: 1,
    repeatPolicy: { maxPerRun: 1 },
    conditions: [],
    sceneId: 'safehouse',
    entryNode: 'start',
    nodes: {
      start: {
        pages: [...x.pages, ...d.list.map((y) => ({ text: y.sign, if: [{ type: 'hidden' as const, key: y.id, is: 'on' }] }))],
        text: d.choose,
        choices: [
          ...d.list.map((y) => ({
            id: y.id,
            label: y.label,
            kind: 'auto' as const,
            sub: [`○ ${y.good}`, `× ${y.bad}`],
            visibleIf: [{ type: 'hidden' as const, key: y.id, is: 'on' }],
            success: { text: y.text, effects: [{ type: 'scar' as const, id: y.id }] },
          })),
          { id: 'refuse', label: d.refuse.label, kind: 'auto', sub: [d.refuse.sub], success: { text: x.refuse, effects: [{ type: 'mind', value: d.refuse.mind, min: 1 }] } },
        ],
      },
    },
  }));
}

/** いま起きる狂痕の場面（絶望値の低い順）。まだ超えていないか、もう起きていれば null */
export function dueScar(s: RunState, c: Content): EventDef | null {
  const top = Math.max(s.despair, s.stats.despairMax ?? 0);
  const next = c.scars.scenes.filter((x) => top >= x.at && !s.eventCounts[sceneId(x.at)]).sort((a, b) => a.at - b.at)[0];
  return (next && c.events.find((e) => e.id === sceneId(next.at))) ?? null;
}

/** 見せる2つ。もう付いているものと、よい効果をもう持っているもの（不意打ちを受けない葵の「眠らない目」）は出ない */
export function scarOffer(s: RunState, c: Content, at: number): ScarDef[] {
  const safe = traitEffects(s, c).some((e) => e.type === 'dangerSense');
  const left = c.scars.list.filter((x) => !s.player.scars?.includes(x.id) && !(safe && x.effects.some((e) => e.type === 'dangerSense')));
  const rng = new Rng((s.seed ^ Math.imul(at, 0x9e3779b1)) >>> 0);
  // 1つ目の数は、シードの近いもの同士で似るので使わない
  rng.next();
  const out: ScarDef[] = [];
  while (out.length < SCAR_OFFER && left.length > 0) out.push(...left.splice(rng.int(0, left.length - 1), 1));
  return out;
}

/** 場面が始まる時に、見せる2つを決める */
export const scarHidden = (s: RunState, c: Content, ev: EventDef): Record<string, string> =>
  Object.fromEntries(scarOffer(s, c, c.scars.scenes.find((x) => sceneId(x.at) === ev.id)?.at ?? 0).map((x) => [x.id, 'on']));

/** 付いている狂痕 */
export const scarsOf = (s: RunState, c: Content): ScarDef[] => (s.player.scars ?? []).flatMap((id) => c.scars.list.find((x) => x.id === id) ?? []);
