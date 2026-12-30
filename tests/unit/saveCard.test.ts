/** タイトルの「つづきから」に出す、保存の中身（GDD C124） */
import { describe, expect, it } from 'vitest';
import { newRun } from '../../src/core/engine';
import { clockLabel, saveCard } from '../../src/ui/saveCard';
import { BASE_CONTENT as c } from './fixtures';

describe('つづきから', () => {
  it('名前・レベル・日時・部品の数を出す', () => {
    for (const ch of c.characters) {
      const s = newRun(c, ch.id, ch.traitSets[0]!.id, 1);
      s.player.level = 3;
      s.parts = [c.parts[0]!.id, c.parts[1]!.id];
      expect(saveCard(s, c)).toEqual({ characterId: ch.id, who: `${ch.name}　Lv3`, when: clockLabel(s.clock), parts: '部品 2／5' });
      s.vehicle.repaired = true;
      expect(saveCard(s, c).parts).toBe('部品 2／5・車○');
    }
  });
  it('日時は「DAY 02 / 03:05 夜」の形', () => {
    expect(clockLabel(24 * 60 + 3 * 60 + 5)).toBe('DAY 02 / 03:05 夜');
  });
});
