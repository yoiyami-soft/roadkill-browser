import { describe, expect, it } from 'vitest';
import ledger from '../../assets/LICENSES.md?raw';

// 素材台帳（assets/LICENSES.md）と、実際のファイルを照らし合わせる（GDD T16）
const FILES = Object.keys(import.meta.glob(['../../assets/**/*', '!**/*.md'], { query: '?url' })).map((p) => p.replace('../../', ''));

/** 台帳の書き方を、1つずつの名前にほどく（`{a,b}`・「（a・b）」・「○○」） */
function unfold(p: string): string[] {
  const m = /\{([^{}]*)\}/.exec(p);
  if (!m) return [p];
  return (m[1] ?? '').split(',').flatMap((x) => unfold(p.slice(0, m.index) + x.trim() + p.slice(m.index + m[0].length)));
}
const plain = (p: string): string => p.replaceAll('（', '{').replaceAll('）', '}').replaceAll('・', ',').replaceAll('○○', '*');
const matcher = (p: string): RegExp => new RegExp(`^${p.replace(/[.+?^$()|[\]\\]/g, '\\$&').replaceAll('*', '[^/]*')}$`);

interface Row {
  text: string;
  names: string[];
  count: number;
}
const rows: Row[] = ledger
  .split('\n')
  .filter((l) => l.startsWith('| '))
  .map((l) => {
    const text = (l.split('|')[1] ?? '').trim();
    let dir = '';
    const names = [...text.matchAll(/`([^`]+)`/g)]
      .map((m) => m[1] ?? '')
      .filter((p) => !p.startsWith('src/'))
      .flatMap((p) => unfold(plain(p)))
      .map((p) => {
        if (!p.includes('/')) return `${dir}/${p}`;
        dir = p.slice(0, p.lastIndexOf('/'));
        return p;
      });
    return { text, names, count: [...text.matchAll(/(\d+)[枚個]/g)].reduce((n, m) => n + Number(m[1]), 0) };
  })
  .filter((r) => r.names.length > 0);

/** そのファイルの行（2つ当たる時は、くわしく書いてあるほう） */
function rowOf(file: string): Row | null {
  let best: { row: Row; size: number } | null = null;
  for (const row of rows) {
    for (const n of row.names) {
      const size = n.replaceAll('*', '').length;
      if (size > (best?.size ?? 0) && (n === file || (n.includes('*') && matcher(n).test(file)))) best = { row, size };
    }
  }
  return best?.row ?? null;
}

describe('素材台帳', () => {
  it('assets/ のファイルは、1つ残らず台帳にある', () => {
    expect(FILES.length).toBeGreaterThan(1000);
    expect(FILES.filter((f) => !rowOf(f))).toEqual([]);
  });

  it('台帳に書いた名前のファイルは、全部ある', () => {
    expect(rows.flatMap((r) => r.names).filter((n) => !FILES.some((f) => f === n || matcher(n).test(f)))).toEqual([]);
  });

  it('台帳の「○枚」は、実際の数と同じ', () => {
    const have = new Map<Row, number>();
    for (const f of FILES) {
      const r = rowOf(f);
      if (r) have.set(r, (have.get(r) ?? 0) + 1);
    }
    expect(rows.filter((r) => (have.get(r) ?? 0) !== r.count).map((r) => `${r.text.slice(0, 40)}：台帳${r.count}・実際${have.get(r) ?? 0}`)).toEqual([]);
  });
});
