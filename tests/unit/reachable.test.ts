import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { codexEnemies } from '../../src/ui/record';

const FILES = import.meta.glob<string>('../../data/**/*.json', { query: '?raw', import: 'default', eager: true });

/** data/ の文字を全部つなげたもの。own のファイルは、自分の説明を数えないように外す */
const dataText = (own: string): string => Object.entries(FILES).filter(([f]) => !f.endsWith(`/${own}`)).map(([, text]) => text).join('\n');

describe('もう出てこないもの', () => {
  it('どこからも出てこない敵には、retired が付いている（付けないと、図鑑が埋まらない）', () => {
    const text = dataText('enemies.json');
    const lost = c.enemies.filter((e) => e.areas.length === 0 && !text.includes(`"${e.id}"`)).map((e) => e.id);
    expect(lost).toEqual(c.enemies.filter((e) => e.retired).map((e) => e.id));
  });

  it('手に入らない道具は、前の版のセーブのために残した3つだけ', () => {
    // combat.json は武器ごとの文、recipes などは手に入れ方なので数える
    const text = dataText('items.json').replace(/"w_[a-z_]+": "(light|normal|heavy)"/g, '');
    const lost = c.items.filter((x) => !text.includes(`"${x.id}"`)).map((x) => x.id);
    expect(lost.sort()).toEqual(['k_carwash', 'k_parcel', 'w_shovel']);
  });

  it('図鑑には、もう出てこない敵を、会ったことのある人にだけ見せる', () => {
    const has = (met: boolean): boolean => codexEnemies(c, () => met).some((e) => e.id === 'BOSS_SWARM');
    expect(has(false)).toBe(false);
    expect(has(true)).toBe(true);
    expect(codexEnemies(c, () => false).some((e) => e.id === 'BOSS_SWARM_HALF')).toBe(true);
  });
});
