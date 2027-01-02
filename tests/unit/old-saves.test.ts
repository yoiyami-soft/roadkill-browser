/**
 * 前の版のセーブで、続きが遊べるか（GDD 16.3）。
 * 見本は、公開した前の版のゲームを実際に動かして作った途中データ（tests/fixtures/old-saves.json・old-metas.json）。
 * 書きかえない。セーブの形を変えた時は、その時の版の見本を足す。
 */
import { describe, expect, it } from 'vitest';
import metas from '../fixtures/old-metas.json';
import saves from '../fixtures/old-saves.json';
import { CONTENT as c } from '../../src/core/content';
import { step } from '../../src/core/engine';
import { parseMeta } from '../../src/core/meta';
import { Rng } from '../../src/core/rng';
import { parseSave, wrapRun } from '../../src/core/save';
import { SAVE_SCHEMA_VERSION } from '../../src/core/version';
import { legalCommands, pickCommand } from '../../src/devtools/sim';

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const playable = saves.filter((x) => x.save.schemaVersion >= 2);
const nameOf = (x: (typeof saves)[number]): string => `${x.made}・形${x.save.schemaVersion}・${x.save.run.phase}`;

describe('前の版のセーブ', () => {
  it('いまの形まで、全部の形の見本がある', () => {
    const have = new Set(playable.map((x) => x.save.schemaVersion));
    for (let v = 2; v <= SAVE_SCHEMA_VERSION; v++) expect(have, `形${v}`).toContain(v);
  });

  it.each(playable.map((x, i) => [nameOf(x), x, i] as const))('%s：読めて、結末まで遊べる', (_, x, i) => {
    const r = parseSave(copy(x.save), c);
    expect(r.ok, r.ok ? '' : r.reason).toBe(true);
    if (!r.ok) return;
    const old = x.save.run;
    let s = r.save.run;
    // 進みぐあいは変わらない
    expect([s.clock, s.despair, s.player.hp, s.parts, s.worldChanges]).toEqual([old.clock, old.despair, old.player.hp, old.parts, old.worldChanges]);
    // いまの形で保存し直しても、同じ
    const again = parseSave(copy(wrapRun(s)), c);
    expect(again.ok && again.save.run).toEqual(s);
    const rng = new Rng(i + 1);
    for (let n = 0; n < 3000 && s.phase !== 'result'; n++) {
      const cmd = pickCommand(s, c, legalCommands(s, c, rng, 'questSub'), rng, 'questSub');
      expect(cmd, `止まった：${s.phase} ${s.event?.eventId ?? ''}`).toBeDefined();
      if (!cmd) return;
      s = step(s, cmd, c);
    }
    expect(s.phase).toBe('result');
  });

  it('P1の試作（形1）だけは引き継がない。わけを言って断る', () => {
    const p1 = saves.filter((x) => x.save.schemaVersion === 1);
    expect(p1.length).toBe(1);
    for (const x of p1) {
      const r = parseSave(copy(x.save), c);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toContain('版');
    }
  });

  it.each(metas.map((x) => [x.made, x] as const))('%s の記録（結末・図鑑・解放・断片・周の数）は、消えない', (_, x) => {
    const m = parseMeta(copy(x.meta), c);
    expect(m.runs).toBe(x.meta.runs);
    for (const k of ['endings', 'seen', 'unlocked', 'fragments'] as const) {
      for (const v of x.meta[k] as string[]) expect(m[k] as string[], `${k} ${v}`).toContain(v);
    }
  });
});
