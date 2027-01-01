/** 拠点とエリアのタイル：短い名前と、選ぶ前に知りたいこと（時間・絶望値・必要な物・できないわけ） */
import { describe, expect, it } from 'vitest';
import { byId, CONTENT as c } from '../../src/core/content';
import { availableQuestStages, BARRICADE_MAX, exploreDespair, newRun, restDespair, startEvent, step, travelCost } from '../../src/core/engine';
import { clueFlag, missFlag } from '../../src/core/mystery';
import { parseSave, wrapRun } from '../../src/core/save';
import type { RunState } from '../../src/core/types';
import { CMD_ICONS, iconRows, iconSvg } from '../../src/ui/art/cmdIcons';
import { TRAIT_ICONS, traitIconSvg, traitRows } from '../../src/ui/art/traitIcons';
import { planRows } from '../../src/ui/plan';
import { ROOMS } from '../../src/ui/rooms';
import { legalCommands, pickCommand } from '../../src/devtools/sim';
import { Rng } from '../../src/core/rng';
import { areaTiles, choiceTiles, homeButton, perkTiles, roomMark, roomTiles, searchNote, shopTiles, type Tile } from '../../src/ui/tiles';
import { foundRun } from './fixtures';

function base(patch: (s: RunState) => void = () => {}): RunState {
  const s = structuredClone(step(foundRun(c, 'aoi', 'aoi_a', 11), { type: 'begin' }, c));
  s.notices = [];
  s.phase = 'hub';
  s.locationId = 'base';
  patch(s);
  return s;
}
const area = (id: string, patch: (s: RunState) => void = () => {}): RunState =>
  base((s) => {
    s.phase = 'area';
    s.locationId = id;
    patch(s);
  });
const tile = (ts: Tile[], label: string): Tile => {
  const t = ts.find((x) => x.label.startsWith(label));
  if (!t) throw new Error(`${label}がない：${ts.map((x) => x.label).join('・')}`);
  return t;
};
const bleed = (s: RunState): void => {
  s.player.conditions.push({ id: 'bleeding', rests: 0 });
};

describe('アイコン', () => {
  it('どれも16×16で、空ではなく、同じ絵はない', () => {
    for (const id of CMD_ICONS) {
      const rows = iconRows(id);
      expect(rows, id).toHaveLength(16);
      for (const r of rows) expect(r, id).toMatch(/^[#.]{16}$/);
      expect(iconSvg(id)).toContain('d="M');
    }
    expect(new Set(CMD_ICONS.map((id) => iconRows(id).join())).size).toBe(CMD_ICONS.length);
  });

  it('特性と狂痕には、1つずつ違う絵がある（コマンドの絵とも重ならない）', () => {
    expect([...TRAIT_ICONS].sort()).toEqual([...c.perks, ...c.scars.list].map((x) => x.id).sort());
    for (const id of TRAIT_ICONS) {
      expect(traitRows(id), id).toHaveLength(16);
      for (const r of traitRows(id)) expect(r, id).toMatch(/^[#.]{16}$/);
      expect(traitIconSvg(id).includes('scar-icon'), id).toBe(id.startsWith('sc_'));
    }
    const all = [...CMD_ICONS.map(iconRows), ...TRAIT_ICONS.map(traitRows)].map((r) => r.join());
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('拠点のタイル', () => {
  it('部屋ごとに中身が変わる', () => {
    const s = base();
    expect(roomTiles(s, c, 'living').map((t) => t.label)).toEqual(['脱出計画', '休む', 'ニュース', '仲間']);
    expect(roomTiles(s, c, 'back').map((t) => t.label)).toEqual(['作業台', '料理', '入浴', '物置', `補強 0/${BARRICADE_MAX}`]);
    expect(roomTiles(s, c, 'garage').map((t) => t.label)).toEqual(['車を直す', '車の改造', '脱出']);
  });

  it('時間と絶望値、必要な物が書いてある', () => {
    const s = base();
    expect(tile(roomTiles(s, c, 'living'), '休む').sub).toEqual([`6時間・絶望+${restDespair(s)}`, '危なさ：低い']);
    expect(tile(roomTiles(s, c, 'living'), 'ニュース').sub).toEqual(['30分', '新しい放送']);
    s.materials = { wood: 2, nails: 1 };
    const b = tile(roomTiles(s, c, 'back'), '補強');
    expect(b.sub[0]).toBe('60分・絶望+2');
    expect(b.sub[1]).toContain('木材2');
    expect(b.disabled).toBe(false);
    s.materials = {};
    expect(tile(roomTiles(s, c, 'back'), '補強')).toMatchObject({ disabled: true });
    expect(tile(roomTiles(s, c, 'back'), '補強').sub[0]).toMatch(/木材2.*が必要/);
  });

  it('失血していると「傷口を縛る」がいちばん上に出て、休めない', () => {
    const s = base(bleed);
    const ts = roomTiles(s, c, 'living');
    expect(ts[0]).toMatchObject({ label: '傷口を縛る', wide: true, primary: true, run: { cmd: { type: 'baseAction', action: 'tend' } } });
    expect(tile(ts, '休む')).toMatchObject({ disabled: true, sub: ['失血で眠れない'] });
    expect(ts.filter((t) => t.primary)).toHaveLength(1);
    expect(roomMark(s, c, 'living')).toBe(true);
  });

  it('脱出は、車が直るまで押せない目標として見えている', () => {
    const s = base();
    expect(tile(roomTiles(s, c, 'garage'), '脱出')).toMatchObject({ disabled: true, sub: ['修理が必要'] });
    expect(roomMark(s, c, 'garage')).toBe(false);
    s.parts = c.parts.map((p) => p.id);
    expect(tile(roomTiles(s, c, 'garage'), '車を直す')).toMatchObject({ primary: true, disabled: false });
    expect(roomMark(s, c, 'garage')).toBe(true);
    s.vehicle.repaired = true;
    expect(tile(roomTiles(s, c, 'garage'), '脱出')).toMatchObject({ disabled: false, primary: true });
  });

  it('ニュース：新しい話がある時は「新しい放送」。もう何も分からない時は押せない', () => {
    const news = (patch: (s: RunState) => void) => tile(roomTiles(base(patch), c, 'living'), 'ニュース');
    expect(news(() => {})).toMatchObject({ disabled: false, sub: ['30分', '新しい放送'] });
    expect(news((s) => (s.newsSeen = ['1A']))).toMatchObject({ disabled: false, sub: ['30分', '街の様子'] });
    expect(news((s) => ((s.worldChanges = ['WC01']), (s.newsSeen = ['R2'])))).toMatchObject({ disabled: true, sub: ['いまは雑音だけ'] });
    expect(news((s) => ((s.worldChanges = ['WC02', 'WC07', 'WC04']), (s.newsSeen = ['7A'])))).toMatchObject({ disabled: true, sub: ['もう何も映らない'] });
  });

  it('押せる・押せないが、実際にできることと合っている', () => {
    const states = [base(), base(bleed), base((s) => void (s.materials = { wood: 9, nails: 9 })), base((s) => void s.base.used.push('bath', 'news')), base((s) => void (s.parts = c.parts.map((p) => p.id)))];
    for (const s of states)
      for (const r of ROOMS)
        for (const t of roomTiles(s, c, r)) {
          if (!('cmd' in t.run)) continue;
          const { cmd } = t.run;
          if (t.disabled) expect(() => step(s, cmd, c), t.label).toThrow();
          else expect(() => step(s, cmd, c), t.label).not.toThrow();
        }
  });
});

describe('エリアのタイル', () => {
  it('探索と活路だけ。商店街には質店も出る。移動と拠点に戻るは出ない', () => {
    expect(areaTiles(area('residential'), c).map((t) => t.icon)).toEqual(['search', 'flag']);
    expect(areaTiles(area('shopping'), c).map((t) => t.icon)).toEqual(['search', 'flag', 'shop']);
    expect(areaTiles(area('hospital'), c).map((t) => t.icon)).toEqual(['search', 'flag', 'clinic']);
  });

  it('探索には、時間と絶望値が書いてある', () => {
    const s = area('residential');
    expect(areaTiles(s, c)[0]).toMatchObject({ sub: [`30分・絶望+${exploreDespair(s, c)}`], run: { cmd: { type: 'explore' } } });
  });

  it('ここに行き先が1つあれば直接向かい、なければ一覧を開く', () => {
    const all = area('residential');
    const stages = availableQuestStages(all, c);
    const count = (id: string): number => stages.filter((x) => x.stage.area === id).length;
    const one = stages.find((x) => count(x.stage.area) === 1)!;
    expect(areaTiles(area(one.stage.area), c)[1]).toMatchObject({ primary: true, run: { cmd: { type: 'questDepart', questId: one.questId, stageId: one.stage.id } } });
    const none = c.locations.find((l) => l.kind === 'area' && count(l.id) === 0)!;
    expect(areaTiles(area(none.id), c)[1]).toMatchObject({ label: '活路', run: { panel: 'quest' } });
  });

  /** 始めたばかりの周（どの活路も、まだ見つけていない）を、住宅街の活路の本数で選ぶ */
  const fresh = (n: number): RunState => {
    for (let seed = 1; seed < 500; seed++) {
      const s = structuredClone(newRun(c, 'aoi', 'aoi_a', seed));
      if (s.quests.filter((q) => byId(c.quests, q.questId).area === 'residential').length !== n) continue;
      s.phase = 'area';
      s.locationId = 'residential';
      return s;
    }
    throw new Error('合う周がない');
  };
  /** 住宅街の活路を、上から n 本終わらせる */
  const finish = (s: RunState, n: number): string[] =>
    s.quests
      .filter((q) => byId(c.quests, q.questId).area === 'residential')
      .slice(0, n)
      .map((q) => {
        delete q.lead;
        Object.assign(q, { done: true, stageId: null, endingId: 'normal' });
        const part = byId(c.quests, q.questId).partId;
        s.parts.push(part);
        return `✓ ${byId(c.parts, part).name}`;
      });
  const notes = (s: RunState): string[] => areaTiles(s, c)[1]!.sub;

  it('まだ見つけていない活路がある場所では、「まだ見えない」', () => {
    expect(areaTiles(fresh(1), c)[1]).toMatchObject({ sub: ['まだ見えない'], run: { panel: 'quest' } });
  });

  it('活路が終わった場所では、手に入れた部品を出す（GDD C153）。計画の印と合い、読み込み直しても同じ', () => {
    const s = fresh(1);
    const got = finish(s, 1);
    expect(notes(s)).toEqual(got);
    expect(planRows(s, c).filter((x) => x.done).map((x) => `✓ ${x.part}`)).toEqual(got);
    const back = parseSave(JSON.parse(JSON.stringify(wrapRun(s))), c);
    expect(back.ok && notes(back.save.run)).toEqual(got);
  });

  it('同じ場所に2本ある時は、終わった物と、まだの物を書き分ける', () => {
    const s = fresh(2);
    expect(notes(s)).toEqual(['まだ見えない']);
    const got = finish(s, 1);
    expect(notes(s)).toEqual([...got, 'ほかは、まだ見えない']);
    const both = fresh(2);
    expect(notes({ ...both })).toEqual(['まだ見えない']);
    const all = finish(both, 2);
    expect(notes(both)).toEqual(all);
    expect(all).toHaveLength(2);
  });

  it('もともと活路がない場所では「ここにはない」。部品がそろえば「部品はそろった」', () => {
    const s = fresh(0);
    expect(notes(s)).toEqual(['ここにはない']);
    s.parts = c.parts.map((p) => p.id);
    expect(notes(s)).toEqual(['部品はそろった']);
  });

  it('よその場所に進める活路があれば、手に入れた部品といっしょに、行き先の数を出す', () => {
    const s = fresh(1);
    const got = finish(s, 1);
    delete s.quests.find((q) => q.lead)!.lead;
    expect(notes(s)).toEqual([...got, '行き先1つ']);
  });
});

describe('調べる場面の、残りの回数', () => {
  const big = c.quests.filter((q) => q.mystery);
  it('大きな活路の5本とも出る。調べるたびに（失敗でも）1つ減り、読み込み直しても同じ。ほかの場面では出ない', () => {
    expect(big).toHaveLength(5);
    for (const q of big) {
      const ev = c.events.find((e) => q.stages.some((st) => st.eventId === e.id) && Object.values(e.nodes).some((n) => n.choices.some((x) => x.visibleIf?.some((y) => y.type === 'spot'))))!;
      const nodeId = Object.entries(ev.nodes).find(([, n]) => n.choices.some((x) => x.visibleIf?.some((y) => y.type === 'spot')))![0];
      const s = area(q.area);
      if (!s.quests.some((x) => x.questId === q.id)) s.quests[0] = { ...s.quests[0]!, questId: q.id, stageId: q.stages[0]!.id };
      s.currentQuestId = q.id;
      startEvent({ s, c, rng: Rng.fromState(s.rng), changes: [] }, ev);
      s.event!.nodeId = nodeId;
      expect(searchNote(s, c)).toBe('調べられるのは、あと3か所');
      const spots = q.mystery!.clues.filter((x) => x.spot).map((x) => x.id);
      s.flags[clueFlag(q.id, spots[0]!)] = true;
      expect(searchNote(s, c)).toBe('調べられるのは、あと2か所');
      s.flags[missFlag(q.id, spots[1]!)] = true;
      expect(searchNote(s, c)).toBe('調べられるのは、あと1か所');
      const back = parseSave(JSON.parse(JSON.stringify(wrapRun(s))), c);
      expect(back.ok && searchNote(back.save.run, c)).toBe('調べられるのは、あと1か所');
      const other = Object.entries(ev.nodes).find(([id, n]) => id !== nodeId && !n.choices.some((x) => x.visibleIf?.some((y) => y.type === 'spot')))![0];
      s.event!.nodeId = other;
      expect(searchNote(s, c)).toBeNull();
    }
  });
});

describe('地図の「拠点へ帰る」', () => {
  it('拠点では出ない。外では、時間と絶望値が出る', () => {
    expect(homeButton(base(), c)).toBeNull();
    const s = area('school');
    const cost = travelCost(s, c, 'base')!;
    expect(homeButton(s, c)).toEqual({ ok: true, sub: `${cost.minutes}分・絶望+${cost.despair}` });
  });
});

describe('画面での呼び名', () => {
  it('タイルに「依頼」「クエスト」「サブ」は出ない', () => {
    const ts = [...ROOMS.flatMap((r) => roomTiles(base(), c, r)), ...c.locations.filter((l) => l.kind === 'area').flatMap((l) => areaTiles(area(l.id), c))];
    for (const t of ts) expect([t.label, ...t.sub].join()).not.toMatch(/依頼|クエスト|サブ|本編/);
  });
});

describe('出来事・活路の選択肢のタイル', () => {
  it('遊んで出会う場面のどれでも、押せる・押せないが実際と合い、判定には成功率、いる物には名前が出る', () => {
    const icons = new Set<string>();
    let seen = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const r = new Rng(seed + 99);
      let s = newRun(c, 'aoi', 'aoi_a', seed);
      for (let i = 0; i < 500 && !s.outcome; i++) {
        const cmd = pickCommand(s, c, legalCommands(s, c, r, 'questSub'), r, 'questSub');
        if (!cmd) break;
        s = step(s, cmd, c);
        if (s.phase !== 'event' || s.event?.result) continue;
        const ts = choiceTiles(s, c);
        expect(new Set(ts.map((t) => t.key)).size).toBe(ts.length);
        for (const t of ts) {
          seen++;
          icons.add(t.icon!);
          if (t.icon === 'dice') expect(t.sub[0]).toMatch(/^(筋力|敏捷|知力|感覚|意志|魅力)・成功率\d+%$/);
          if (t.icon === 'key') expect(t.sub[0]).toMatch(t.disabled ? /^要：[^［］]+$/ : /^✓ [^［］]+$/);
          if ('cmd' in t.run && t.disabled) {
            const { cmd: choose } = t.run;
            expect(() => step(s, choose, c), t.label).toThrow();
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(50);
    expect([...icons]).toEqual(expect.arrayContaining(['dice', 'step']));
  });
});

describe('特性を選ぶタイル', () => {
  it('ルートで候補の数が変わる（A4・B3・C2）。能力値と回復は出ない。選ぶと1つ減る', () => {
    for (const [route, n] of [['special', 4], ['normal', 3], ['cost', 2]] as const) {
      const s = area('residential', (x) => {
        x.player.pendingPerks = [{ parts: 1, route }];
      });
      const ts = perkTiles(s, c);
      expect(ts).toHaveLength(n);
      for (const t of ts) if ('cmd' in t.run) expect(step(s, t.run.cmd, c).player.pendingPerks, t.label).toEqual([]);
    }
  });
});

describe('八木質店のタイル', () => {
  it('入ったところは「取引する」と「店を出る」だけ。貸しの数が出て、店を出られる', () => {
    const s = step(area('shopping', (x) => (x.shop.credit = 24)), { type: 'shop', action: 'enter' }, c);
    const ts = shopTiles(s);
    expect(ts.map((t) => t.label)).toEqual(['取引する', '店を出る']);
    expect(ts[0]).toMatchObject({ sub: ['帳面の貸し 24'], run: { panel: 'trade' } });
    const leave = ts[1]!.run;
    expect('cmd' in leave && step(s, leave.cmd, c).shop.inside).toBe(false);
  });
});
