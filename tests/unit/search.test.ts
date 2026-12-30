/** 「付近を探索中…」の見え方（GDD C125） */
import { describe, expect, it } from 'vitest';
import { ART_H, ART_W } from '../../src/ui/art/sceneArt';
import { SEARCH_MS, searchFrame, VIEW_H, VIEW_W } from '../../src/ui/search';

describe('付近を探索中', () => {
  it('いつも絵の中だけを、ドットの大きさにそろえて見せる。「…」は1つずつ3つまで増える', () => {
    for (const nth of [1, 2])
      for (let t = 0; t <= SEARCH_MS + 200; t += 20) {
        const f = searchFrame(t, nth, false);
        expect(f.x >= 0 && f.x + VIEW_W <= ART_W && f.y >= 0 && f.y + VIEW_H <= ART_H, `${nth} ${t}`).toBe(true);
        expect([f.x % 2, f.y % 2]).toEqual([0, 0]);
      }
    expect([0, 499, 500, 1000, 1499, 1700].map((t) => searchFrame(t, 1, false).dots)).toEqual([1, 1, 2, 3, 3, 3]);
  });
  it('左右の順番は、探索のたびに入れかわる', () => {
    expect(searchFrame(0, 2, false).x).toBeLessThan(searchFrame(500, 2, false).x);
    expect(searchFrame(0, 1, false).x).toBeGreaterThan(searchFrame(500, 1, false).x);
  });
  it('動きを減らす設定では、絵は動かない', () => {
    const seen = new Set([0, 200, 600, 1100, 1400].map((t) => `${searchFrame(t, 1, true).x},${searchFrame(t, 1, true).y}`));
    expect(seen.size).toBe(1);
  });
});
