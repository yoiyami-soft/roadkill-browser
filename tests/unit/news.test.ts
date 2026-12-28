import { describe, expect, it } from 'vitest';
import { CONTENT as c } from '../../src/core/content';
import { canBaseAction, newRun, step } from '../../src/core/engine';
import { newsStage, newsView, pickNews } from '../../src/core/news';
import type { RunState } from '../../src/core/types';
import { barTone, TV_H, TV_W, tvMask } from '../../src/ui/art/newsArt';
import { actScreen, newsArtId, newsScreen } from '../../src/ui/rooms';

const hub = (edit: (s: RunState) => void = () => undefined, seed = 1): RunState => {
  const s = structuredClone(step(newRun(c, 'aoi', 'aoi_a', seed), { type: 'begin' }, c));
  s.phase = 'hub';
  s.locationId = 'base';
  s.notices = [];
  s.despair = 0;
  edit(s);
  return s;
};
const LIT = ['WC02', 'WC07', 'WC08', 'WC10', 'WC11'];
const watch = (s: RunState) => {
  const after = step(s, { type: 'baseAction', action: 'news' }, c);
  return { after, screen: actScreen({ type: 'baseAction', action: 'news' }, after, c)! };
};
const seeds = Array.from({ length: 60 }, (_, i) => i + 1);

describe('街のニュース', () => {
  it('段階は、街の崩壊の数で進み、報道停止で7になる', () => {
    for (let n = 0; n <= 5; n++) expect(newsStage(hub((s) => (s.worldChanges = LIT.slice(0, n))), c)).toBe(n + 1);
    expect(newsStage(hub((s) => (s.worldChanges = ['WC01', ...LIT])), c)).toBe(6);
    expect(newsStage(hub((s) => (s.worldChanges = ['WC02', 'WC07', 'WC04'])), c)).toBe(7);
  });

  it('どの話も、どこかの周で出る。停電の前とあとで分かれる', () => {
    const got = new Set<string>();
    for (const seed of seeds)
      for (let n = 0; n <= 5; n++)
        for (const wc of [LIT.slice(0, n), ['WC01', ...LIT.slice(0, n - 1)], ['WC02', 'WC07', 'WC04'], ['WC01', 'WC07', 'WC04']]) {
          const s = hub((x) => (x.worldChanges = wc), seed);
          const d = pickNews(s, c)!;
          expect(d.when).not.toBe(wc.includes('WC01') ? 'lit' : 'dark');
          got.add(d.id);
        }
    expect([...got].sort()).toEqual(c.news.map((n) => n.id).sort());
  });

  it('1つの段階では1本だけ。食いちがう話は、同じ周で出さない', () => {
    const s = hub();
    const { after } = watch(s);
    expect(after.newsSeen).toHaveLength(1);
    expect(s.newsSeen).toBeUndefined();
    const again = watch(after);
    expect(again.after.newsSeen).toEqual(after.newsSeen);
    expect(again.screen.news).toBeUndefined();
    expect(again.after.lastResult?.text).toContain(c.text.safehouse.news.tv);
    for (const seed of seeds) for (const id of ['5A', 'R5']) expect(pickNews(hub((x) => ((x.worldChanges = LIT), (x.newsSeen = [id])), seed), c)?.id).not.toBe('6D');
  });

  it('話を読んだあとに、街の様子と次の崩壊のヒントが出る', () => {
    // 「行進」に会う前の1回目だけは、駅前の列が映る（march.test.ts）。ここでは、もう見たあとにする
    const { after, screen } = watch(hub((s) => (s.flags['march_news'] = true)));
    const t = c.text.safehouse.news;
    expect(screen.news?.read).toBe(screen.news?.story.pages.length);
    expect(after.lastResult?.text).toContain(t.tvAfter);
    expect(after.lastResult?.text).toContain(t.hints[after.nextWorldChange!]);
    expect(newsScreen(screen, 0)).toBe(screen.news?.story.pages[0]?.view);
    expect(newsScreen(screen, screen.news!.read)).toBeNull();
    expect(screen.art).toBe('act_news_tv');
    const dark = watch(hub((s) => (s.worldChanges = ['WC01'])));
    expect(dark.after.lastResult?.text).toBe(t.radioAfter);
    expect(dark.screen.art).toBe('act_news_radio');
    expect(canBaseAction(dark.after, c, 'news')).toEqual({ ok: false, reason: 'いまは雑音だけ' });
    // 次の崩壊が起きれば、また新しい話が聞ける
    dark.after.worldChanges.push('WC02');
    expect(canBaseAction(dark.after, c, 'news').ok).toBe(true);
  });

  it('放送が止まったあとの話は、最後のページで終わり、もう見られない', () => {
    const { after, screen } = watch(hub((s) => (s.worldChanges = ['WC02', 'WC07', 'WC04'])));
    const story = screen.news!.story;
    expect(after.lastResult?.text).toBe(story.pages.at(-1)?.text);
    expect(screen.news?.read).toBe(story.pages.length - 1);
    expect(newsScreen(screen, screen.news!.read)).toBe(newsView(story, story.pages.length - 1));
    expect(canBaseAction(after, c, 'news')).toEqual({ ok: false, reason: 'もう何も映らない' });
  });

  it('報道停止は、3つ目の崩壊からしか選ばれない', () => {
    for (const seed of seeds) expect(newRun(c, 'aoi', 'aoi_a', seed).nextWorldChange).not.toBe('WC04');
    expect(c.worldChanges.find((w) => w.id === 'WC04')?.from).toBe(3);
  });

  it('挿絵がまだないページは、いつものテレビ・ラジオの絵になる', () => {
    const tv = { news: { story: c.news.find((n) => n.id === '1A')!, read: 4 } } as Parameters<typeof newsArtId>[0];
    const radio = { news: { story: c.news.find((n) => n.id === 'R2')!, read: 5 } } as Parameters<typeof newsArtId>[0];
    expect(newsArtId(tv, 'news_zoo')).toBe('act_news_tv');
    expect(newsArtId(tv, 'room')).toBe('safehouse_01');
    expect(newsArtId(tv, 'static')).toBe('act_news_static');
    expect(newsArtId(radio, 'news_nameplate')).toBe('act_news_radio');
  });

  it('用意されたニュースの挿絵は、どれもどこかのページで使っている', () => {
    const used = new Set(c.news.flatMap((n) => n.pages.map((p) => p.view)));
    for (const f of Object.keys(import.meta.glob('../../assets/scenes/scene_ev_news_*.png'))) expect(used, f).toContain(/scene_ev_(news_[a-z]+)\.png$/.exec(f)?.[1]);
  });

  it('テレビの枠は、角が丸く、まん中は絵が見える。色の帯は7本で、左から右へ暗くなる', () => {
    expect(tvMask(0, 0)).toBe(0);
    expect(tvMask(TV_W - 1, TV_H - 1)).toBe(0);
    let seen = 0;
    for (let y = 0; y < TV_H; y++) for (let x = 0; x < TV_W; x++) if (tvMask(x, y) === 2) seen++;
    expect(seen / (TV_W * TV_H)).toBeGreaterThan(0.85);
    expect([barTone(0, 0), barTone(TV_W - 1, 0)]).toEqual([0, 3]);
    const mean = (n: number): number => [0, 1].reduce((a, dx) => a + barTone(Math.ceil((n * TV_W) / 7) + 4 + dx, 0), 0);
    for (let n = 1; n < 7; n++) expect(mean(n)).toBeGreaterThan(mean(n - 1));
  });
});
