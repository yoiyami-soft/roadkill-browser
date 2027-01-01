/**
 * 地図の背景：山に囲まれた灰見市を、上から見たドット絵（純粋な関数。GDD C114）。
 * 1マスに、緑の4段階の番号（0＝いちばん明るい〜3＝いちばん暗い）を入れて返す。
 * 場所と道の位置は、場所のデータ（map の x・y と edges）からもらう。
 */
import { Rng } from '../../core/rng';
import type { CmdIcon } from './cmdIcons';

export const MAP_W = 200;
export const MAP_H = 160;
export type Point = readonly [number, number];
/** open＝通れる、closed＝封鎖・崩壊で通れない、route＝選んだ場所までの道すじ */
export interface Road {
  a: Point;
  b: Point;
  state: 'open' | 'closed' | 'route';
}

/** 場所の絵。封鎖中の場所は、データの1文字のまま */
export const PLACE_ICON: Partial<Record<string, CmdIcon>> = {
  base: 'home',
  residential: 'houses',
  hospital: 'hospital',
  shopping: 'shop',
  highway: 'car',
  industrial: 'factory',
  school: 'school',
  station: 'train',
  river: 'wave',
  home: 'cart',
};

/** 点から線分までの近さ */
function distance([x, y]: Point, { a, b }: Road): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}

/** places は、線路が通る駅前（station）と、川ぞいの河川・郊外（river）の位置に使う */
export function cityMap(places: Partial<Record<string, Point>>, roads: readonly Road[]): Uint8Array {
  const px = new Uint8Array(MAP_W * MAP_H);
  const rng = new Rng(7); // 絵だけの乱数。いつも同じ街になる
  const fill = (shade: number, x: number, y: number, w = 1, h = 1): void => {
    for (let j = Math.max(0, Math.round(y)); j < Math.min(MAP_H, Math.round(y) + h); j++)
      for (let i = Math.max(0, Math.round(x)); i < Math.min(MAP_W, Math.round(x) + w); i++) px[j * MAP_W + i] = shade;
  };
  const along = ({ a, b }: Road, put: (x: number, y: number, i: number) => void): void => {
    const n = Math.max(1, Math.round(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))));
    for (let i = 0; i <= n; i++) put(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, i);
  };
  const drivable = roads.filter((r) => r.state !== 'closed');
  const riverY = (x: number): number => (places.river?.[1] ?? MAP_H) + 5 + Math.round(Math.sin(x / 17) * 3) - Math.max(0, Math.round((x - 140) * 0.35));
  const railY = places.station ? places.station[1] + 13 : null;

  // 街並み。道・線路・川のそばは空けておく（道が読みやすいように）
  for (let y = 12; y < MAP_H - 6; y += 8)
    for (let x = 12; x < MAP_W - 14; x += 9) {
      const w = 3 + rng.int(0, 3);
      const h = 3 + rng.int(0, 2);
      const mid: Point = [x + w / 2, y + h / 2];
      if (rng.next() < 0.2 || y + h > riverY(x) - 3 || (railY !== null && Math.abs(mid[1] - railY - 1) < 6) || drivable.some((r) => distance(mid, r) < 7)) continue;
      fill(1, x, y, w, h);
    }

  // 山（盆地のふち）。右の半分を暗くする
  const mountain = (cx: number, top: number, size: number): void => {
    for (let i = 0; i < size; i++) {
      fill(1, cx - i, top + i, i * 2 + 1);
      fill(2, cx + Math.floor(i / 2), top + i, Math.ceil(i / 2) + 1);
      fill(2, cx - i, top + i);
    }
  };
  for (let x = 4; x < MAP_W + 6; x += 8) mountain(x + rng.int(0, 2), rng.int(0, 2), 6 + rng.int(0, 2));
  for (let y = 18; y < 122; y += 16) mountain(2, y, 6);
  for (let y = 20; y < 90; y += 14) mountain(MAP_W - 3, y, 6);

  if (places.river)
    for (let x = 0; x < MAP_W; x++) {
      const y = riverY(x);
      fill(1, x, y, 1, 11);
      fill(2, x, y);
      fill(2, x, y + 10);
      if ((x + 3) % 13 < 5) fill(0, x, y + 4 + (Math.floor(x / 16) % 2) * 2);
    }

  if (railY !== null) {
    for (let x = 0; x < MAP_W; x += 4) fill(2, x, railY - 1, 1, 5);
    fill(2, 0, railY, MAP_W);
    fill(2, 0, railY + 2, MAP_W);
  }

  // 道：ふちを先に全部引いてから、中を明るくぬる（交差点がつながるように）
  for (const r of drivable) along(r, (x, y) => fill(1, x - 3, y - 3, 7, 7));
  for (const r of drivable) along(r, (x, y) => fill(0, x - 2, y - 2, 5, 5));
  for (const r of roads) if (r.state === 'closed') along(r, (x, y, i) => i % 6 < 3 && fill(2, x, y));
  for (const r of roads) if (r.state === 'route') along(r, (x, y) => fill(3, x - 1, y - 1, 3, 3));
  return px;
}
