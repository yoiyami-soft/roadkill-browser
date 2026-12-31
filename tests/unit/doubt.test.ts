import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { DOUBT_GAP, doubtOpen, nextDoubt } from '../../src/core/doubt';
import { newRun, startEvent, step, visibleChoices } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { shownPages } from '../../src/core/story';
import type { RunState } from '../../src/core/types';

const c = CONTENT;
const ctxOf = (s: RunState): Ctx => ({ s, c, rng: Rng.fromState(s.rng), changes: [] });
const firsts = c.events.filter((e) => e.doubt === 1);
const afters = c.events.filter((e) => e.doubt === 2);
const STATES = ['calm', 'early', 'gone'] as const;
type Who = (typeof STATES)[number];

/** 住宅街にいる状態 */
function walker(seed: number): RunState {
  const s = newRun(c, 'aoi', 'aoi_b', seed);
  s.phase = 'area';
  s.locationId = 'residential';
  s.notices = [];
  s.clock = 12 * 60;
  s.arrivals = ['res_first'];
  s.materials['water'] = 2;
  for (const q of s.quests) delete q.lead;
  return s;
}
/** 女に会ったところ（状態を決めておく） */
function met(who: Who, seed = 1): RunState {
  const s = walker(seed);
  startEvent(ctxOf(s), firsts[0]!);
  s.event!.hidden['who'] = who;
  return s;
}
const choose = (s: RunState, id: string): RunState => step(s, { type: 'choose', choiceId: id }, c);
const on = (s: RunState): RunState => step(s, { type: 'continue' }, c);
const shown = (s: RunState): string[] => visibleChoices(s, c).map((x) => x.id);
/** 2つ確かめて、決める場面まで進む */
const decide = (who: Who): RunState => on(choose(on(choose(met(who), 'who')), 'time'));

describe('正常か感染者か分からない人（GDD C107）', () => {
  it('住宅街を探索して敵に会わなければ、ほかの出来事より先に出る。続きに会うまで、次は出ない', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = step(walker(seed), { type: 'explore' }, c);
      const ev = c.events.find((e) => e.id === s.event?.eventId);
      expect(ev?.doubt).not.toBe(2);
      if (ev?.doubt !== 1) {
        // 影・仲間の出来事のほかに、ふだんの出来事が先に出ることはない
        if (ev) expect(ev.kind === 'shade' || !!ev.companion).toBe(true);
        continue;
      }
      seen++;
      expect(s.doubt?.at).toBe(s.clock);
      expect(firsts.some((e) => doubtOpen(s, c, e))).toBe(false);
    }
    expect(seen).toBeGreaterThan(10);
    const again = walker(1);
    again.eventCounts['ev_doubt_bus'] = 1;
    for (let i = 1; i <= 40; i++) {
      again.rng = new Rng(i).toState();
      expect(step(again, { type: 'explore' }, c).event?.eventId).not.toBe('ev_doubt_bus');
    }
  });

  it('3つの状態が、どれも出る', () => {
    const got = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = walker(1);
      startEvent({ ...ctxOf(s), rng: new Rng(seed) }, firsts[0]!);
      got.add(s.event!.hidden['who']!);
    }
    expect([...got].sort()).toEqual([...STATES].sort());
  });

  it('はじまりのページと、別れる時の文は、どの状態でも同じ（分からないまま別れる）', () => {
    const intro = STATES.map((w) => { const s = met(w); return JSON.stringify(shownPages(s, c, firsts[0]!.nodes['start']!.pages!)); });
    expect(new Set(intro).size).toBe(1);
    const bye = STATES.map((w) => choose(decide(w), 'leave').event?.result?.text);
    expect(new Set(bye).size).toBe(1);
  });

  it('2つまで確かめられる。確かめたものは、2回目には出ない', () => {
    let s = met('early');
    expect(shown(s)).toEqual(['who', 'time', 'hand']);
    s = on(choose(s, 'time'));
    expect(shown(s)).toEqual(['who', 'hand']);
    s = on(choose(s, 'who'));
    expect(s.event?.nodeId).toBe('decide');
    expect(shown(s)).toEqual(['pull', 'water', 'leave']);
  });

  it('状態としたことで、続きが決まる', () => {
    const want: Record<Who, Record<string, string>> = {
      calm: { pull: 'meet', water: 'meet', leave: 'bag' },
      early: { pull: 'walk', water: 'told', leave: 'walk' },
      gone: { pull: 'walk', water: 'walk', leave: 'walk' },
    };
    for (const who of STATES)
      for (const [act, end] of Object.entries(want[who])) {
        let s = decide(who);
        s.player.hp = 20;
        s = choose(s, act);
        // 続きのページがあれば、終わりまで進む
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(nextDoubt(s, c)).toBeNull();
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_bus_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });

  it('続きは2時間後から、移動して何も起きなければ会う。1度だけ', () => {
    let area = 0;
    let home = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = walker(seed);
      s.eventCounts['ev_doubt_bus'] = 1;
      s.flags['doubt_bus_bag'] = true;
      s.doubt = { at: s.clock - DOUBT_GAP };
      const a = step(s, { type: 'travel', to: 'shopping' }, c);
      if (a.event?.eventId === 'ev_doubt_bus_bag') area++;
      const b = step(s, { type: 'travel', to: 'base' }, c);
      if (b.event?.eventId === 'ev_doubt_bus_bag') home++;
      const early = structuredClone(s);
      early.doubt = { at: s.clock };
      expect(step(early, { type: 'travel', to: 'base' }, c).event?.eventId).not.toBe('ev_doubt_bus_bag');
      const twice = structuredClone(s);
      twice.eventCounts['ev_doubt_bus_bag'] = 1;
      expect(nextDoubt(twice, c)).toBeNull();
    }
    expect(area).toBeGreaterThan(5);
    expect(home).toBeGreaterThan(20);
  });

  it('1周に2本まで。バスを待つ女に会ったら、続きに会うまで床屋には会わない。3本目は出ない', () => {
    const at = (seed: number, ...met: string[]): string | undefined => {
      const s = walker(seed);
      s.locationId = 'shopping';
      for (const id of met) s.eventCounts[id] = 1;
      return step(s, { type: 'explore' }, c).event?.eventId;
    };
    let seen = 0;
    let second = 0;
    for (let seed = 1; seed <= 60; seed++) {
      if (at(seed) === 'ev_doubt_barber') seen++;
      expect(at(seed, 'ev_doubt_bus')).not.toBe('ev_doubt_barber');
      if (at(seed, 'ev_doubt_bus', 'ev_doubt_bus_bag') === 'ev_doubt_barber') second++;
      expect(at(seed, 'ev_doubt_bus', 'ev_doubt_bus_bag', 'ev_doubt_window', 'ev_doubt_window_dog')).not.toBe('ev_doubt_barber');
    }
    expect(seen).toBeGreaterThan(10);
    expect(second).toBe(seen);
  });

  it('前の版のセーブ（doubt がない）でも、続きは出ない', () => {
    const s = walker(1);
    s.flags['doubt_bus_bag'] = true;
    expect(nextDoubt(s, c)).toBeNull();
  });
});

describe('床屋の椅子（2本目）', () => {
  const barber = c.events.find((e) => e.id === 'ev_doubt_barber')!;
  const sit = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'shopping';
    s.materials['food'] = 2;
    startEvent(ctxOf(s), barber);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(sit(who), 'talk')), 'blade'));

  it('はじまりのページと、逃げた時の文は、どの状態でも同じ', () => {
    const intro = STATES.map((w) => JSON.stringify(shownPages(sit(w), c, barber.nodes['start']!.pages!)));
    expect(new Set(intro).size).toBe(1);
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('椅子から転げ落ちた');
    expect(new Set(bye).size).toBe(1);
  });

  it('状態としたことで続きが決まり、結果の数字も合う', () => {
    const want: Record<Who, Record<string, string>> = {
      calm: { trust: 'kid', pay: 'kid', leave: 'lost' },
      early: { trust: 'son', pay: 'son', leave: 'son' },
      gone: { trust: 'napes', pay: 'napes', leave: 'napes' },
    };
    for (const who of STATES)
      for (const [act, end] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['trust', 'pay', 'leave']);
        s.player.hp = 15;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        // 切られるのは、感染した店主に任せた時だけ。前の客が払った店主は、缶詰を受けとらない
        expect(s.player.hp, `${who}/${act}`).toBe(act === 'leave' ? 14 : who === 'gone' && act === 'trust' ? 12 : 15);
        expect(s.player.conditions.some((x) => x.id === 'bleeding')).toBe(who === 'gone' && act === 'trust');
        expect(s.materials['food']).toBe(act === 'pay' && who !== 'early' ? 1 : 2);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_barber_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });

  it('食材がなければ、お代は渡せない', () => {
    const s = chosen('calm');
    s.materials['food'] = 0;
    expect(() => choose(s, 'pay')).toThrow('条件を満たしていない');
  });
});

describe('曇った窓（3本目）', () => {
  const car = c.events.find((e) => e.id === 'ev_doubt_window')!;
  const stand = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'highway';
    s.materials['cloth'] = 2;
    startEvent(ctxOf(s), car);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(stand(who), 'wound')), 'where'));

  it('幹線道路を探索すると出る。はじまりのページと、逃げた時の文は、どの状態でも同じ', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = walker(seed);
      s.locationId = 'highway';
      if (step(s, { type: 'explore' }, c).event?.eventId === 'ev_doubt_window') seen++;
    }
    expect(seen).toBeGreaterThan(10);
    const intro = STATES.map((w) => JSON.stringify(shownPages(stand(w), c, car.nodes['start']!.pages!)));
    expect(new Set(intro).size).toBe(1);
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('走りだした');
    expect(new Set(bye).size).toBe(1);
  });

  it('姉の傷は、犬に噛まれた2つの状態で「穴が四つ」、人に噛まれた状態だけ「丸い」', () => {
    const wound = STATES.map((w) => choose(stand(w), 'wound').event?.result?.text ?? '');
    expect(wound.map((x) => x.includes('穴が、四つ'))).toEqual([true, false, true]);
    expect(wound.map((x) => x.includes('丸く並んで'))).toEqual([false, true, false]);
  });

  it('状態としたことで続きが決まり、結果の数字も合う', () => {
    const want: Record<Who, Record<string, string>> = {
      calm: { break: 'name', bind: 'name', leave: 'four' },
      early: { break: 'open', bind: 'open', leave: 'open' },
      gone: { break: 'horn', bind: 'horn', leave: 'horn' },
    };
    for (const who of STATES)
      for (const [act, end] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['break', 'bind', 'leave']);
        s.player.hp = 15;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        // 噛まれるのは、妹が感染している時に窓を割った場合だけ
        expect(s.player.hp, `${who}/${act}`).toBe(who === 'gone' && act === 'break' ? 12 : 15);
        expect(s.materials['cloth']).toBe(act === 'bind' ? 1 : 2);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_window_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });

  it('布がなければ、傷は縛れない', () => {
    const s = chosen('calm');
    s.materials['cloth'] = 0;
    expect(() => choose(s, 'bind')).toThrow('条件を満たしていない');
  });
});

describe('回ってきた手紙（4本目）', () => {
  const room = c.events.find((e) => e.id === 'ev_doubt_letter')!;
  const crawl = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'school';
    startEvent(ctxOf(s), room);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(crawl(who), 'note')), 'sheet'));

  it('学校を探索すると出る。はじまりのページと、離れた時の文は、どの状態でも同じ', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = walker(seed);
      s.locationId = 'school';
      if (step(s, { type: 'explore' }, c).event?.eventId === 'ev_doubt_letter') seen++;
    }
    expect(seen).toBeGreaterThan(10);
    const intro = STATES.map((w) => JSON.stringify(shownPages(crawl(w), c, room.nodes['start']!.pages!)));
    expect(new Set(intro).size).toBe(1);
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('戸を閉めた');
    expect(new Set(bye).size).toBe(1);
  });

  it('状態としたことで続きが決まり、結果の数字も合う。待つ時だけ、30分たつ', () => {
    const want: Record<Who, Record<string, [string, number]>> = {
      calm: { grab: ['hungry', -4], wait: ['hungry', -3], leave: ['row', 2] },
      early: { grab: ['locker', 1], wait: ['locker', 1], leave: ['locker', 2] },
      gone: { grab: ['third', 0], wait: ['third', -1], leave: ['third', 2] },
    };
    for (const who of STATES)
      for (const [act, [end, despair]] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['grab', 'wait', 'leave']);
        s.player.hp = 15;
        s.despair = 40;
        const at = s.clock;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(s.clock - at, `${who}/${act}`).toBe(act === 'wait' ? 30 : 0);
        expect(s.despair - 40, `${who}/${act}`).toBe(despair);
        // 噛まれるのは、感染した子の手をつかんだ場合だけ
        expect(s.player.hp, `${who}/${act}`).toBe(who === 'gone' && act === 'grab' ? 12 : 15);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_letter_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });

  it('ミオを連れている時だけ、ミオの一言が出る', () => {
    const s = crawl('calm');
    const pages = (): string => shownPages(s, c, room.nodes['start']!.pages!).map((p) => p.text).join();
    expect(pages()).not.toContain('ミオ');
    s.companions = [{ id: 'mio', status: 'with', trust: 50, fear: 0 } as RunState['companions'][number]];
    expect(pages()).toContain('先輩たち');
  });
});

describe('証明写真（5本目）', () => {
  const booth = c.events.find((e) => e.id === 'ev_doubt_photo')!;
  const sit = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'station';
    startEvent(ctxOf(s), booth);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(sit(who), 'voice')), 'coin'));

  it('駅前を探索すると出る。はじまりのページと、離れた時の文は、どの状態でも同じ', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = walker(seed);
      s.locationId = 'station';
      // 葵の話（駅前から始まる）は、もう終わっている
      s.tale = 3;
      if (step(s, { type: 'explore' }, c).event?.eventId === 'ev_doubt_photo') seen++;
    }
    expect(seen).toBeGreaterThan(10);
    const intro = STATES.map((w) => JSON.stringify(shownPages(sit(w), c, booth.nodes['start']!.pages!)));
    expect(new Set(intro).size).toBe(1);
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('通路を離れた');
    expect(new Set(bye).size).toBe(1);
  });

  it('選ぶ前に、正常な人の目も赤く写ることを、必ず教える', () => {
    const text = shownPages(sit('calm'), c, booth.nodes['start']!.pages!).map((p) => p.text);
    expect(text.join().replaceAll('\n', '')).toContain('この機械では正常な人の目も、赤く写る');
  });

  it('心の声は、どの主人公でも1つだけ出る', () => {
    for (const ch of c.characters) {
      const s = sit('calm');
      s.player.characterId = ch.id;
      expect(shownPages(s, c, booth.nodes['start']!.pages!).filter((p) => p.thought), ch.id).toHaveLength(1);
    }
  });

  it('状態としたことで続きが決まり、結果の数字も合う。電源を抜くと、精神力が1減る', () => {
    // [続き, 絶望値, 精神力]
    const want: Record<Who, Record<string, [string, number, number]>> = {
      calm: { open: ['wall', -4, 0], plug: ['wall', -3, 0], leave: ['row', 2, 0] },
      early: { open: ['mother', 1, -1], plug: ['mother', 1, -1], leave: ['mother', 2, 0] },
      gone: { open: ['chair', 0, 0], plug: ['chair', -1, -1], leave: ['chair', 2, 0] },
    };
    for (const who of STATES)
      for (const [act, [end, despair, mind]] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['open', 'plug', 'leave']);
        s.player.hp = 15;
        s.player.mind = 12;
        s.despair = 40;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(s.despair - 40, `${who}/${act}`).toBe(despair);
        expect(s.player.mind - 12, `${who}/${act}`).toBe(mind);
        // 噛まれるのは、感染した男のカーテンを開けた場合だけ
        expect(s.player.hp, `${who}/${act}`).toBe(who === 'gone' && act === 'open' ? 12 : 15);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_photo_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });
});

describe('その場所での最初の探索（GDD C107）', () => {
  it('敵より先に出る。2回目からは、敵に会うこともある', () => {
    const rate = (nth: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const s = walker(seed);
        s.areaExplores = { residential: nth - 1 };
        s.areaNoise['residential'] = 5;
        if (step(s, { type: 'explore' }, c).event?.eventId === 'ev_doubt_bus') n++;
      }
      return n;
    };
    expect(rate(1)).toBe(60);
    expect(rate(2)).toBeLessThan(55);
  });

  it('活路が見つかる場面は、いままでどおり先に出る', () => {
    const s = walker(1);
    const q = s.quests[0]!;
    q.lead = { at: 1, count: 0, order: 0 };
    s.locationId = c.quests.find((x) => x.id === q.questId)!.area ?? s.locationId;
    const ev = c.events.find((e) => e.id === step(s, { type: 'explore' }, c).event?.eventId);
    expect(ev?.kind).toBe('call');
  });
});

describe('三十九度五分（6本目）', () => {
  const ward = c.events.find((e) => e.id === 'ev_doubt_fever')!;
  const sit = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'hospital';
    startEvent(ctxOf(s), ward);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(sit(who), 'others')), 'cough'));

  it('病院地区を探索すると出る。本当に感染している周には、出ない', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const at = (sick: boolean): string | undefined => {
        const s = walker(seed);
        s.locationId = 'hospital';
        if (sick) s.player.infection = 10;
        return step(s, { type: 'explore' }, c).event?.eventId;
      };
      expect(at(false)).toBe('ev_doubt_fever');
      expect(at(true)).not.toBe('ev_doubt_fever');
    }
  });

  it('はじまりのページと、離れた時の文は、どの状態でも同じ。前の人の熱が残ることを、必ず教える', () => {
    const intro = STATES.map((w) => shownPages(sit(w), c, ward.nodes['start']!.pages!).map((p) => p.text).join());
    expect(new Set(intro).size).toBe(1);
    expect(intro[0]!.replaceAll('\n', '')).toContain('前の人の熱が残る');
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('廊下へ出た');
    expect(new Set(bye).size).toBe(1);
  });

  it('心の声は、どの主人公でも1つだけ出る', () => {
    for (const ch of c.characters) {
      const s = sit('calm');
      s.player.characterId = ch.id;
      expect(shownPages(s, c, ward.nodes['start']!.pages!).filter((p) => p.thought), ch.id).toHaveLength(1);
    }
  });

  it('状態としたことで続きが決まり、結果の数字も合う。部屋で待つと、60分進む', () => {
    // [続き, 絶望値, 精神力]
    const want: Record<Who, Record<string, [string, number, number]>> = {
      calm: { again: ['park', -4, 0], room: ['park', -3, 1], leave: ['call', 2, 0] },
      early: { again: ['write', 1, -1], room: ['write', 1, 0], leave: ['write', 2, 0] },
      gone: { again: ['next', 0, 0], room: ['next', -1, 0], leave: ['next', 2, 0] },
    };
    for (const who of STATES)
      for (const [act, [end, despair, mind]] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['again', 'room', 'leave']);
        s.player.hp = 15;
        s.player.mind = 12;
        s.despair = 40;
        const from = s.clock;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(s.clock - from, `${who}/${act}`).toBe(act === 'room' ? 60 : 0);
        expect(s.despair - 40, `${who}/${act}`).toBe(despair);
        expect(s.player.mind - 12, `${who}/${act}`).toBe(mind);
        // 噛まれるのは、感染した先生に体温計を返してもらおうとした時だけ
        expect(s.player.hp, `${who}/${act}`).toBe(who === 'gone' && act === 'again' ? 12 : 15);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_fever_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });
});

describe('赤い手（7本目）', () => {
  const lift = c.events.find((e) => e.id === 'ev_doubt_hand')!;
  const ride = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'industrial';
    startEvent(ctxOf(s), lift);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(ride(who), 'talk')), 'stop'));

  it('工業地帯を、はじめて探索すると出る', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = walker(seed);
      s.locationId = 'industrial';
      expect(step(s, { type: 'explore' }, c).event?.eventId).toBe('ev_doubt_hand');
    }
  });

  it('はじまりのページと、飛んだ時の文は、どの状態でも同じ。血は乾くと黒くなること、調子が合えば声が戻ることを、必ず教える', () => {
    const intro = STATES.map((w) => shownPages(ride(w), c, lift.nodes['start']!.pages!).map((p) => p.text).join() + lift.nodes['start']!.text);
    expect(new Set(intro).size).toBe(1);
    expect(intro[0]).toContain('血は、乾くと黒くなる');
    expect(intro[0]!.replaceAll('\n', '')).toContain('調子が合えばきれいな声に戻る');
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('二階へ上がった');
    expect(new Set(bye).size).toBe(1);
  });

  it('心の声は、どの主人公でも1つだけ出る', () => {
    for (const ch of c.characters) {
      const s = ride('calm');
      s.player.characterId = ch.id;
      expect(shownPages(s, c, lift.nodes['start']!.pages!).filter((p) => p.thought), ch.id).toHaveLength(1);
    }
  });

  it('状態としたことで続きが決まり、結果の数字も合う。鎖をしばると、60分進む', () => {
    // [続き, 絶望値, 精神力]
    const want: Record<Who, Record<string, [string, number, number]>> = {
      calm: { haul: ['paint', -4, 0], tie: ['paint', -3, 1], leave: ['print', 2, 0] },
      early: { haul: ['voice', 1, -1], tie: ['voice', 1, 0], leave: ['voice', 2, 0] },
      gone: { haul: ['drag', 0, 0], tie: ['drag', -1, 0], leave: ['drag', 2, 0] },
    };
    for (const who of STATES)
      for (const [act, [end, despair, mind]] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['haul', 'tie', 'leave']);
        s.player.hp = 15;
        s.player.mind = 12;
        s.despair = 40;
        const from = s.clock;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(s.clock - from, `${who}/${act}`).toBe(act === 'tie' ? 60 : 0);
        expect(s.despair - 40, `${who}/${act}`).toBe(despair);
        expect(s.player.mind - 12, `${who}/${act}`).toBe(mind);
        // 噛まれるのは、感染した男と引ききって、両手があいた時だけ
        expect(s.player.hp, `${who}/${act}`).toBe(who === 'gone' && act === 'haul' ? 12 : 15);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_hand_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });
});

describe('こだま（8本目）', () => {
  const pipe = c.events.find((e) => e.id === 'ev_doubt_echo')!;
  const call = (who: Who): RunState => {
    const s = walker(1);
    s.locationId = 'river';
    startEvent(ctxOf(s), pipe);
    s.event!.hidden['who'] = who;
    return s;
  };
  const chosen = (who: Who): RunState => on(choose(on(choose(call(who), 'name')), 'hush'));

  it('河川・郊外を、はじめて探索すると出る', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = walker(seed);
      s.locationId = 'river';
      expect(step(s, { type: 'explore' }, c).event?.eventId).toBe('ev_doubt_echo');
    }
  });

  it('はじまりのページと、引き返した時の文は、どの状態でも同じ。体が熱いこと、まともな人も名乗らないこと、合図を声に出して返す決まりを、必ず教える', () => {
    const intro = STATES.map((w) => shownPages(call(w), c, pipe.nodes['start']!.pages!).map((p) => p.text).join() + pipe.nodes['start']!.text);
    expect(new Set(intro).size).toBe(1);
    for (const x of ['感染した人は、体がひどく熱い', 'まともな人も、名乗らない', '必ず声に出して返すこと']) expect(intro[0]).toContain(x);
    const bye = STATES.map((w) => choose(chosen(w), 'leave').event?.result?.text);
    expect(bye[0]).toContain('入口へ戻った');
    expect(new Set(bye).size).toBe(1);
  });

  it('心の声は、どの主人公でも1つだけ出る', () => {
    for (const ch of c.characters) {
      const s = call('calm');
      s.player.characterId = ch.id;
      expect(shownPages(s, c, pipe.nodes['start']!.pages!).filter((p) => p.thought), ch.id).toHaveLength(1);
    }
  });

  it('状態としたことで続きが決まり、結果の数字も合う。門を上げると、60分進む', () => {
    // [続き, 絶望値, 精神力]
    const want: Record<Who, Record<string, [string, number, number]>> = {
      calm: { dive: ['hens', -4, 0], raise: ['hens', -3, 1], leave: ['call', 2, 0] },
      early: { dive: ['word', 1, -1], raise: ['word', 1, 0], leave: ['word', 2, 0] },
      gone: { dive: ['order', 0, 0], raise: ['order', -1, 0], leave: ['order', 2, 0] },
    };
    for (const who of STATES)
      for (const [act, [end, despair, mind]] of Object.entries(want[who])) {
        let s = chosen(who);
        expect(shown(s)).toEqual(['dive', 'raise', 'leave']);
        s.player.hp = 15;
        s.player.mind = 12;
        s.despair = 40;
        const from = s.clock;
        s = choose(s, act);
        for (let i = 0; i < 6 && s.event; i++) s = s.event.result ? on(s) : choose(s, shown(s)[0]!);
        expect(s.phase).toBe('area');
        expect(s.clock - from, `${who}/${act}`).toBe(act === 'raise' ? 60 : 0);
        expect(s.despair - 40, `${who}/${act}`).toBe(despair);
        expect(s.player.mind - 12, `${who}/${act}`).toBe(mind);
        // 噛まれるのは、感染した女のいる所へ、門をくぐった時だけ
        expect(s.player.hp, `${who}/${act}`).toBe(who === 'gone' && act === 'dive' ? 12 : 15);
        s.clock = s.doubt!.at + DOUBT_GAP;
        expect(nextDoubt(s, c)?.id, `${who}/${act}`).toBe(`ev_doubt_echo_${end}`);
        expect(afters.filter((e) => s.flags[e.id.replace('ev_', '')])).toHaveLength(1);
      }
  });

  it('先に2本会っていても出る。ただし、前の話の続きがまだなら出ない。ほかの話は、2本までのまま', () => {
    const firstOf = (over: (s: RunState) => void, at: string): string | undefined => {
      const s = walker(1);
      s.locationId = at;
      over(s);
      return step(s, { type: 'explore' }, c).event?.eventId;
    };
    const two = (s: RunState): void => {
      for (const id of ['ev_doubt_bus', 'ev_doubt_bus_bag', 'ev_doubt_barber', afters.find((e) => e.id.startsWith('ev_doubt_barber'))!.id]) s.eventCounts[id] = 1;
    };
    expect(firstOf(two, 'river')).toBe('ev_doubt_echo');
    expect(firstOf(two, 'industrial')).not.toBe('ev_doubt_hand');
    expect(firstOf((s) => { s.eventCounts['ev_doubt_bus'] = 1; }, 'river')).not.toBe('ev_doubt_echo');
    // こだまに会ったあとでも、ほかの話に2本まで会える
    const echo = { ev_doubt_echo: 1, ev_doubt_echo_call: 1 };
    expect(firstOf((s) => { Object.assign(s.eventCounts, echo, { ev_doubt_bus: 1, ev_doubt_bus_bag: 1 }); }, 'industrial')).toBe('ev_doubt_hand');
    expect(firstOf((s) => { two(s); Object.assign(s.eventCounts, echo); }, 'industrial')).not.toBe('ev_doubt_hand');
  });
});
