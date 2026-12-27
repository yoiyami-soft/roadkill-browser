/**
 * テレビのニュースに映る絵。挿絵（scene_ev_news_○○.png）にブラウン管の枠を重ねる。
 * 字だけの画面と色の帯は、絵を用意せず、ここで描く。
 */
import { sceneArt, type ArtOpts } from './sceneArt';
import { hasScene } from './images';
import { INK, TONE_RGB } from './ink';

/** ゲームの1ドットを1マスとした大きさ */
export const TV_W = 256;
export const TV_H = 144;
const OPTS: ArtOpts = { period: '昼', blackout: false, fire: false, blockade: false, rainy: true };

/** 枠のどこか：0＝枠（黒）、1＝ふちの線、2＝画面の中。角の丸い、少しふくらんだ四角 */
export function tvMask(x: number, y: number): 0 | 1 | 2 {
  const u = Math.abs(x + 0.5 - TV_W / 2) / (TV_W / 2 - 5);
  const v = Math.abs(y + 0.5 - TV_H / 2) / (TV_H / 2 - 3);
  const r = u ** 9 + v ** 7;
  return r > 1 ? 0 : r > 0.86 ? 1 : 2;
}

/** 色の帯：左の明るい帯から、右の暗い帯へ7本。あいだの色は網点で作る。返すのは4段階の番号 */
export function barTone(x: number, y: number): 0 | 1 | 2 | 3 {
  const n = Math.min(6, Math.floor((x * 7) / TV_W));
  const lo = Math.floor(n / 2);
  return (n % 2 === 0 || (x + y) % 2 === 0 ? lo : lo + 1) as 0 | 1 | 2 | 3;
}

const small = (): [HTMLCanvasElement, CanvasRenderingContext2D] | null => {
  const cv = document.createElement('canvas');
  cv.width = TV_W;
  cv.height = TV_H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  return g ? [cv, g] : null;
};
const paint = (g: CanvasRenderingContext2D, tone: (x: number, y: number) => number | null): void => {
  const im = g.createImageData(TV_W, TV_H);
  for (let i = 0; i < TV_W * TV_H; i++) {
    const t = tone(i % TV_W, Math.floor(i / TV_W));
    const col = t === null ? null : (TONE_RGB[t] ?? TONE_RGB[3]);
    if (col) im.data.set([col[0], col[1], col[2], 255], i * 4);
  }
  g.putImageData(im, 0, 0);
};

const made = new Map<string, HTMLCanvasElement>();
function cached(key: string, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const hit = made.get(key);
  if (hit) return hit;
  const s = small();
  if (!s) return null;
  draw(s[1]);
  made.set(key, s[0]);
  return s[0];
}

/** 字だけの画面（「|」で改行。1行8文字・2行まで）。にじまないように2色で描く */
function card(g: CanvasRenderingContext2D, text: string, font: string): void {
  const rows = text.split('|');
  g.fillStyle = '#000';
  g.font = `24px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  rows.forEach((row, i) => g.fillText(row, TV_W / 2, TV_H / 2 + (i - (rows.length - 1) / 2) * 32));
  const d = g.getImageData(0, 0, TV_W, TV_H).data;
  const line = (x: number, y: number): boolean => x >= 20 && x < TV_W - 20 && [27, 28, 115, 116].includes(y);
  paint(g, (x, y) => ((d[(y * TV_W + x) * 4 + 3] ?? 0) >= 128 || line(x, y) ? 0 : 3));
}

/** その絵が、いま描けるか。挿絵がまだ届いていなければ false（いつものテレビ・ラジオの絵を出す） */
export const isNewsArt = (view: string): boolean => view === 'bars' || view === 'city' || view.startsWith('card:') || (view.startsWith('news_') && hasScene(`ev_${view}`));

/** ニュースに映る絵を描く。描けなければ false。framed＝テレビの枠を重ねる */
export function drawNews(ctx: CanvasRenderingContext2D, view: string, framed: boolean, font: string): boolean {
  if (!isNewsArt(view)) return false;
  const { width: w, height: h } = ctx.canvas;
  const art =
    view === 'bars'
      ? cached(view, (g) => paint(g, barTone))
      : view.startsWith('card:')
        ? cached(view, (g) => card(g, view.slice(5), font))
        : (sceneArt(view === 'city' ? 'city_panorama' : `ev_${view}`, OPTS)?.cv ?? null);
  // まだ読めていないあいだは、消えた画面にしておく
  if (art) ctx.drawImage(art, 0, 0, w, h);
  else {
    ctx.fillStyle = INK.ink;
    ctx.fillRect(0, 0, w, h);
  }
  const frame = framed ? cached('frame', (g) => paint(g, (x, y) => ([3, 1, null] as const)[tvMask(x, y)])) : null;
  if (frame) ctx.drawImage(frame, 0, 0, w, h);
  return true;
}
