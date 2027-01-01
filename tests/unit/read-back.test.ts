import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/core/content';
import { addRead, READ_KEEP, type ReadEntry, readHtml } from '../../src/ui/readBack';
import { metFirst } from '../../src/ui/record';

const page = (text: string, more: Partial<ReadEntry> = {}): ReadEntry => ({ place: '駅前', head: '', text, who: '', changes: [], pick: false, ...more });
const fill = (...list: ReadEntry[]): readonly ReadEntry[] => list.reduce<readonly ReadEntry[]>(addRead, []);

describe('文章の読み返し（GDD C156）', () => {
  it('読んだ順に足す。描き直しで同じ文がもう一度来ても、増やさない', () => {
    const list = fill(page('一'), page('一'), page('二'), page('一'));
    expect(list.map((x) => x.text)).toEqual(['一', '二', '一']);
  });

  it('文が同じでも、変わったこと・場所・選んだことが違えば、別の物として足す', () => {
    expect(fill(page('一'), page('一', { changes: ['体力 −1'] }), page('一', { place: '商店街' }), page('一', { place: '商店街', pick: true }))).toHaveLength(4);
  });

  it('空の文は足さない（驚かせる場面の、一拍の間など）。変わったことだけの知らせは足す', () => {
    expect(fill(page(''))).toHaveLength(0);
    expect(fill(page('', { changes: ['絶望値 +2'] }))).toHaveLength(1);
  });

  it(`新しい${READ_KEEP}ページだけを残す`, () => {
    const list = fill(...Array.from({ length: READ_KEEP + 5 }, (_, i) => page(String(i))));
    expect(list).toHaveLength(READ_KEEP);
    expect(list[0]?.text).toBe('5');
    expect(list.at(-1)?.text).toBe(String(READ_KEEP + 4));
  });

  it('場所の名前は、続くあいだは1回だけ。選んだことと、心の声の名前も出す', () => {
    const html = readHtml(fill(page('一'), page('柱を見る', { pick: true }), page('（二）', { who: '早瀬 葵' }), page('三', { place: '商店街' })));
    expect(html.match(/rb-place/g)).toHaveLength(2);
    expect(html).toContain('<p class="rb-pick">▶ 柱を見る</p>');
    expect(html).toContain('<b>早瀬 葵</b>');
  });

  it('文の中の記号は、字のまま出す。何も読んでいない時は、そう書く', () => {
    expect(readHtml([page('<b>&')])).toContain('&lt;b&gt;&amp;');
    expect(readHtml([])).toContain('まだ、読み返す文はない。');
  });
});

describe('図鑑の並び', () => {
  it('出会った相手が先。どちらの中も、もとの順番のまま。数は変わらない', () => {
    const ids = CONTENT.enemies.map((e) => e.id);
    const met = new Set([ids[9], ids[2]]);
    const out = metFirst(CONTENT.enemies, (id) => met.has(id)).map((e) => e.id);
    expect(out.slice(0, 2)).toEqual([ids[2], ids[9]]);
    expect(out.slice(2)).toEqual(ids.filter((id) => !met.has(id)));
  });
});
