/**
 * 「付近を探索中…」：探索を選んでから、何が起きたかを出すまでの一呼吸（純粋な関数。GDD C125）。
 * いまいる場所の絵に近づいて、左・右・正面と見回す。何が起きても、長さと見え方は変えない（先が読めないように）。
 */
import { ART_H, ART_W } from './art/sceneArt';

/** 見回す向きの数と、1つの向きを見ている長さ（ミリ秒） */
const LOOKS = 3;
const LOOK = 500;
export const SEARCH_MS = LOOKS * LOOK;
/** 「探索」を2回続けて押しても、すぐには飛ばさない（ミリ秒） */
export const SEARCH_GUARD = 250;

/** 切り出す大きさ。絵の半分を、2倍に大きくして見せる */
export const VIEW_W = ART_W / 2;
export const VIEW_H = ART_H / 2;

export interface SearchFrame {
  /** 絵のどこを見せるか（左上）。絵のドットの大きさ（2）の倍数 */
  x: number;
  y: number;
  /** 「…」の数 */
  dots: number;
}

/** 始まってから t ミリ秒の見え方。nth（何回目の探索か）で、左右の順番を入れかえる。still なら、正面を見たまま動かさない */
export function searchFrame(t: number, nth: number, still: boolean): SearchFrame {
  const at = Math.max(0, Math.min(LOOKS - 1, Math.floor(t / LOOK)));
  const front = { x: (ART_W - VIEW_W) / 2, y: (ART_H - VIEW_H) / 2 };
  if (still) return { ...front, dots: at + 1 };
  // 1つの向きの中では、4ドットずつ3回動く（歩いている揺れ）
  const step = Math.min(3, Math.floor((Math.max(0, t) - at * LOOK) / 125));
  const left = (at === 0) === (nth % 2 === 0);
  if (at === LOOKS - 1) return { x: front.x, y: front.y + step * 4, dots: LOOKS };
  return { x: left ? step * 4 : ART_W - VIEW_W - step * 4, y: front.y + (left ? 28 : -8) + (step % 2) * 2, dots: at + 1 };
}
