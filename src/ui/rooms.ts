/**
 * 拠点の部屋（セーフハウス1・2・ガレージ）と、コマンドごとの専用の画面を決める（純粋な関数）。
 * どの部屋を見ているかは画面だけの状態。ゲームの状態・時間・乱数は変えない。
 */
import { companionDef } from '../core/companions';
import { canRest, REST_MINUTES, vehicleDef } from '../core/engine';
import { restDanger } from '../core/raid';
import { LAST_NEWS_STAGE, newsView } from '../core/news';
import type { Command, Content, NewsDef, ResultView, RunState } from '../core/types';

export type Room = 'living' | 'back' | 'garage';
export const ROOMS: Room[] = ['living', 'back', 'garage'];
/** 部屋の絵（assets/scenes/scene_○○.png） */
export const ROOM_ART: Record<Room, string> = { living: 'safehouse_01', back: 'safehouse_02', garage: 'safehouse_03' };

/** 選んでいる車に合わせた絵のid（軽トラックの時だけ、差しかえる絵がある。GDD C140） */
export const carArt = (s: RunState, c: Content, id: string): string => vehicleDef(s, c).art?.[id] ?? id;

/** 部屋の説明。ガレージは、部品がそろったとき・車が直ったときに変わる */
export function roomText(s: RunState, c: Content, room: Room): string {
  const g = c.text.safehouse.rooms.garage;
  if (room === 'living') {
    if (c.tutorial) return c.text.safehouse.rooms.living.text;
    // 休む前に、休む時の危なさと理由を見せる（GDD C96）
    const d = canRest(s, c).ok ? restDanger(s, c, REST_MINUTES) : null;
    return c.text.safehouse.rooms.living.text + (d ? `\n休む時の危なさ：${d.level}${d.reasons.length ? `（${d.reasons.join('・')}）` : ''}` : '');
  }
  if (room !== 'garage') return c.text.safehouse.rooms[room].text;
  if (s.vehicle.repaired) return g.repaired;
  return s.parts.length >= c.parts.length ? g.ready : (vehicleDef(s, c).garage ?? g.text);
}

export interface ActScreen {
  title: string;
  /** 専用の絵のid（assets/scenes/scene_○○.png）。まだ用意されていなければ、部屋の絵を使う */
  art: string;
  room: Room;
  /** 話している仲間 */
  companionId: string | null;
  result: ResultView;
  /** 先に読む街のニュースと、そのページ数（読み終わったら result の文を出す） */
  news?: { story: NewsDef; read: number };
  /** 閉じたあとに出るもの：部屋・知らせ・拠点の襲撃 */
  next: 'room' | 'notice' | 'raid';
}

/** 専用の画面の絵のid。絵の一覧（docs/art-list.md）と同じ */
export const ACT_ART = ['act_rest', 'act_cook', 'act_bath', 'act_news_tv', 'act_news_radio', 'act_news_static', 'act_workbench', 'act_storage', 'act_barricade', 'act_repair'] as const;

/** ニュースのat枚目に映るもの。話のあとの、街の様子を出すあいだは null（いつもの絵） */
export function newsScreen(v: ActScreen, at: number): string | null {
  if (!v.news) return null;
  const { story } = v.news;
  return at < story.pages.length ? newsView(story, at) : null;
}

/** 挿絵を使わないページと、挿絵がまだ届いていないページの、いつもの絵のid */
export const newsArtId = (v: ActScreen, view: string): string =>
  view === 'room' ? ROOM_ART.living : view === 'static' ? 'act_news_static' : view === 'radio' || v.news?.story.when === 'dark' ? 'act_news_radio' : 'act_news_tv';

/** 操作のあとに出す専用の画面。専用の画面がない操作や、倒れて終わったときは null */
export function actScreen(cmd: Command, after: RunState, c: Content): ActScreen | null {
  const result = after.lastResult;
  if (!result || after.outcome) return null;
  const next = after.phase === 'event' ? 'raid' : after.phase === 'notice' ? 'notice' : 'room';
  const make = (title: string, art: string, room: Room): ActScreen => ({ title, art, room, companionId: null, result, next });
  switch (cmd.type) {
    case 'rest':
      return make('休む', 'act_rest', 'living');
    case 'repair':
      return make('車の修理', 'act_repair', 'garage');
    case 'talk': {
      const name = companionDef(c, cmd.companionId).name;
      // 名前は見出しに出すので、本文の頭の「［名前］」は外す
      const text = result.text.startsWith(`［${name}］\n`) ? result.text.slice(name.length + 3) : result.text;
      return { ...make(name, ROOM_ART.living, 'living'), companionId: cmd.companionId, result: { ...result, text } };
    }
    case 'baseAction':
      switch (cmd.action) {
        case 'tend':
          return make('傷口を縛る', ROOM_ART.living, 'living');
        case 'bath':
          return make('入浴', 'act_bath', 'back');
        case 'barricade':
          return make('バリケード', 'act_barricade', 'back');
        case 'news': {
          // 停電・報道停止は操作の途中でも起きるので、出た文章のほうに合わせる
          const t = c.text.safehouse.news;
          const story = c.news.find((n) => n.id === result.newsId);
          const art = result.text === t.silent || story?.stage === LAST_NEWS_STAGE ? 'act_news_static' : result.text === t.radioAfter ? 'act_news_radio' : 'act_news_tv';
          if (!story) return make('ニュース', art, 'living');
          // 放送が止まったあとの話は、最後のページがそのまま結果の文になる
          return { ...make('ニュース', art, 'living'), news: { story, read: story.pages.length - (story.stage === LAST_NEWS_STAGE ? 1 : 0) } };
        }
      }
      return null;
    default:
      return null;
  }
}
