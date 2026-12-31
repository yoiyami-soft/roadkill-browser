import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { firstEvent, FRAGMENT_FROM, newRun, startEvent, step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { endingPages } from '../../src/core/story';
import type { EventDef, RunState } from '../../src/core/types';

/** 雨の真相（GDD C134）：断片2つと、結末「記録者」の続き */
const CORE = c.fragments.filter((f) => !f.extra).map((f) => f.id);
const RAIN = c.fragments.filter((f) => f.extra).map((f) => f.id);
const events = c.events.filter((e) => e.fragment && RAIN.includes(e.fragment));

const FILES = Object.keys(import.meta.glob('../../assets/scenes/scene_ev_*.png')).map((x) => x.replace(/^.*scene_ev_(.+)\.png$/, '$1'));

const inArea = (area: string): RunState => ({ ...newRun(c, 'aoi', 'aoi_b', 7), phase: 'area', locationId: area, notices: [] });
const pieces = (area: string): EventDef[] => c.events.filter((e) => e.fragment && e.area === area);

describe('雨の真相の断片', () => {
  it('2つで、河川・郊外と工業地帯に1つずつ。記録の並びでは、元の5つのうしろ', () => {
    expect(CORE).toHaveLength(5);
    expect(c.fragments.slice(5).map((f) => f.id)).toEqual(RAIN);
    expect(events.map((e) => e.area).sort()).toEqual(['industrial', 'river']);
  });

  it('どちらを選んでも、断片が手に入る。戦いにはならない', () => {
    for (const ev of events)
      for (const ch of ev.nodes[ev.entryNode]!.choices) {
        const s = inArea(ev.area);
        startEvent({ s, c, rng: new Rng(1), changes: [] }, ev);
        const t = step(s, { type: 'choose', choiceId: ch.id }, c);
        expect(t.fragments, `${ev.id}/${ch.id}`).toEqual([ev.fragment]);
        expect(t.combat, ev.id).toBeNull();
        // 雨に濡れても、水をすすめられても、感染度は上がらない
        expect(t.player.infection, ev.id).toBeNull();
      }
  });

  it('元の5つとは別の枠で、1周に1つずつ先に出る（元の5つの集まり方を変えない）', () => {
    const s = inArea('river');
    s.stats.explores = FRAGMENT_FROM;
    s.eventCounts['ev_tf_records'] = 1;
    expect(firstEvent(s, c, pieces('river'))?.id).toBe('ev_tf_water');
    expect(firstEvent(s, c, pieces('shopping'))).toBeUndefined();
    s.eventCounts = { ev_tf_water: 1 };
    expect(firstEvent(s, c, pieces('industrial'))).toBeUndefined();
    expect(firstEvent(s, c, pieces('shopping'))?.id).toBe('ev_tf_order');
    s.stats.explores = FRAGMENT_FROM - 1;
    expect(firstEvent(s, c, pieces('shopping'))).toBeUndefined();
  });
});

describe('結末「記録者」の続き', () => {
  const ed = c.endings.find((e) => e.id === 'ED05')!;
  const read = (known: string[]): ReturnType<typeof endingPages> => {
    const s = inArea('highway');
    s.carry.fragments = known;
    s.phase = 'result';
    s.outcome = { kind: 'clear', endingId: 'ED05', routeId: 'north' };
    return endingPages(s, c, () => true);
  };

  it('7つそろった時だけ、最後に付く', () => {
    const short = read(CORE);
    expect(read([...CORE, RAIN[0]!])).toEqual(short);
    const long = read([...CORE, ...RAIN]);
    expect(long.slice(0, short.length)).toEqual(short);
    expect(long.slice(short.length).map((p) => p.text)).toEqual(ed.truth!.map((p) => p.text));
    expect(long.at(-1)!.text).toContain('「あら、雨」');
  });

  it('ほかの結末には付かない。5つの時に「全部ここにある」と言い切らない', () => {
    expect(c.endings.filter((e) => e.truth).map((e) => e.id)).toEqual(['ED05']);
    expect(ed.text).not.toContain('全部');
  });

  it('挿絵が、全部ある', () => {
    const ids = [...ed.truth!.map((p) => p.illust), ...events.flatMap((e) => Object.values(e.nodes).flatMap((n) => [n.illust, ...(n.pages ?? []).map((p) => p.illust), ...n.choices.map((x) => x.success?.illust)]))];
    for (const id of new Set(ids.filter((x) => x !== undefined))) expect(FILES, id).toContain(id);
    expect(new Set(ids.filter((x) => x?.startsWith('tf_') || x?.startsWith('ed_truth'))).size).toBe(6);
  });
});
