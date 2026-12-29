/** 地図の背景の街と、場所の絵（GDD C114） */
import { describe, expect, it } from 'vitest';
import { cityMap, MAP_H, MAP_W, PLACE_ICON, type Road } from '../../src/ui/art/cityMap';
import { CMD_ICONS } from '../../src/ui/art/cmdIcons';
import { BASE_CONTENT as c } from './fixtures';

const places = { station: [125, 97], river: [125, 137] } as const;
const road = (state: Road['state']): Road => ({ a: [25, 57], b: [75, 57], state });
const at = (px: Uint8Array, x: number, y: number): number => px[y * MAP_W + x]!;

describe('地図の背景', () => {
  it('いつも同じ街になり、緑の4段階だけを使う', () => {
    const px = cityMap(places, [road('open')]);
    expect(px).toHaveLength(MAP_W * MAP_H);
    expect(cityMap(places, [road('open')])).toEqual(px);
    expect([...new Set(px)].sort()).toEqual([0, 1, 2]);
  });

  it('いちばん暗い色は、選んだ場所までの道すじだけ。通れない道は点線', () => {
    const open = cityMap(places, [road('open')]);
    const route = cityMap(places, [road('route')]);
    const closed = cityMap(places, [road('closed')]);
    expect(at(open, 50, 57)).toBe(0);
    expect(at(route, 50, 57)).toBe(3);
    expect(closed.includes(3)).toBe(false);
    const dots = Array.from({ length: 50 }, (_, i) => at(closed, 25 + i, 57) === 2);
    expect(dots.filter(Boolean).length).toBeGreaterThan(20);
    expect(dots.filter((x) => !x).length).toBeGreaterThan(15);
  });

  it('行ける場所には、どれも絵がある', () => {
    for (const l of c.locations.filter((x) => x.kind !== 'locked')) expect(CMD_ICONS, l.name).toContain(PLACE_ICON[l.id]);
  });
});
