import { describe, expect, it } from 'vitest';
import { CONFIRM_QUIET, confirmGuard, heldConfirm, needsPause } from '../../src/ui/confirm';

describe('決定の押しすぎを止める（GDD C150）', () => {
  it('選ぶ画面に変わった直後の決定は止め、間があいたら1回で通す', () => {
    const g = confirmGuard();
    expect(g.blocks(0)).toBe(false);
    g.arm(1000);
    expect(g.blocks(1000 + CONFIRM_QUIET - 1)).toBe(true);
    g.arm(1000);
    expect(g.blocks(1000 + CONFIRM_QUIET)).toBe(false);
  });

  it('続けて押しているあいだは、ずっと止める（押すたびに数え直す）', () => {
    const g = confirmGuard();
    g.arm(0);
    for (let t = 120; t <= 2400; t += 120) expect(g.blocks(t)).toBe(true);
    expect(g.blocks(2400 + CONFIRM_QUIET)).toBe(false);
  });

  it('自分で動かして選んだら、待たずに決められる', () => {
    const g = confirmGuard();
    g.arm(0);
    expect(g.fresh()).toBe(true);
    g.clear();
    expect(g.fresh()).toBe(false);
    expect(g.blocks(1)).toBe(false);
  });

  it('待つのは、読む画面のあとと、新しい選択が出た時だけ。文章送りと、いつもの操作は待たない', () => {
    expect(needsPause('read', 'read')).toBe(false);
    expect(needsPause('read', 'free')).toBe(true);
    expect(needsPause('read', 'pick:a')).toBe(true);
    expect(needsPause('pick:a', 'pick:b')).toBe(true);
    expect(needsPause('pick:a', 'pick:a')).toBe(false);
    expect(needsPause('free', 'free')).toBe(false);
    expect(needsPause('pick:a', 'read')).toBe(false);
  });

  it('押しっぱなしの決定だけを見分ける（矢印の押しっぱなしは、今までどおり）', () => {
    for (const key of ['Enter', ' ', 'z', 'Z']) {
      expect(heldConfirm({ key, repeat: true })).toBe(true);
      expect(heldConfirm({ key, repeat: false })).toBe(false);
    }
    expect(heldConfirm({ key: 'ArrowDown', repeat: true })).toBe(false);
  });
});
