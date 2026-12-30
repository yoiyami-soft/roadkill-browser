import { describe, expect, it } from 'vitest';
import { rollOpening, startCombat } from '../../src/core/combat';
import { CONTENT as c } from '../../src/core/content';
import { newRun, step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import type { Ctx } from '../../src/core/rules';
import { parseSave, wrapRun } from '../../src/core/save';
import type { Content } from '../../src/core/types';
import { chooseRain } from '../../src/ui/audio/choose';

const run = (seed = 1) => newRun(c, 'aoi', 'aoi_b', seed);

describe('雨は、いつもの天気（GDD C116）', () => {
  it('雨は災厄ではない。効果の数字は、前の「長雨」と同じ', () => {
    expect(c.calamities.some((x) => x.id === 'CA01')).toBe(false);
    expect(c.rain).toMatchObject({ noiseReduce: 1, ambushUp: 10 });
    expect(JSON.stringify([c.events, c.locations, c.companions, c.text])).not.toContain('CA01');
  });

  it('災厄がなくても、雨の音・騒音・不意打ちの効果がある', () => {
    // ［サバイバーの勘］（不意打ちを受けない）のない特性で測る
    const s = { ...newRun(c, 'aoi', 'aoi_a', 1), calamityId: null };
    expect(chooseRain(s, 'residential')).toBe('outdoor');
    const ambushes = (x: Content): number => {
      let n = 0;
      for (let seed = 0; seed < 4000; seed++) {
        const ctx: Ctx = { s, c: x, rng: new Rng(seed * 7919), changes: [] };
        if (rollOpening(ctx, 'random') === 'ambush') n++;
      }
      return n / 4000;
    };
    // 重みは、先制30・ふつう50・不意打ち20＋雨10
    expect(ambushes(c)).toBeCloseTo(30 / 110, 1);
    expect(ambushes(c)).toBeGreaterThan(ambushes({ ...c, rain: { ...c.rain, ambushUp: 0 } }) + 0.04);
  });

  it('大きな騒音は、雨で1減る', () => {
    const noiseAfter = (x: Content): number => {
      const s = structuredClone(run());
      s.phase = 'area';
      s.locationId = 'residential';
      s.inventory.push({ itemId: 't_molotov', qty: 1 });
      const ctx: Ctx = { s, c: x, rng: new Rng(5), changes: [] };
      startCombat(ctx, { enemies: ['EN01', 'EN01'], start: 'first' });
      s.phase = 'combat';
      return step(s, { type: 'combatExecute', actions: [{ action: 'throw' }] }, x).combat!.noise;
    };
    expect(noiseAfter({ ...c, rain: { ...c.rain, noiseReduce: 0 } }) - noiseAfter(c)).toBe(1);
  });

  it('前の版のセーブ（災厄が長雨）は、「災厄なし」として続けられる。知らない災厄は読み込まない', () => {
    const load = (calamityId: unknown) => parseSave(JSON.parse(JSON.stringify({ ...wrapRun(run()), run: { ...run(), calamityId } })), c);
    const old = load('CA01');
    expect(old.ok).toBe(true);
    if (old.ok) {
      expect(old.save.run.calamityId).toBeNull();
      expect(old.save.run).toEqual({ ...run(), calamityId: null });
      expect(step(old.save.run, { type: 'begin' }, c).notices.map((n) => n.view)).toEqual(['notebook']);
    }
    expect(load(null).ok).toBe(true);
    expect(load('CA99').ok).toBe(false);
    expect(load(undefined).ok).toBe(false);
  });

  it('始めに見せる知らせが1つもなくても、拠点から始められる', () => {
    const s = { ...run(), calamityId: null };
    s.quests = s.quests.map(({ lead: _lead, ...q }) => q);
    expect(step(s, { type: 'begin' }, c)).toMatchObject({ phase: 'hub', notices: [] });
  });
});
