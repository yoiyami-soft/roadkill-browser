/**
 * 画面の操作の音7種と、戦闘終了の音の案（2027-01-02、ディレクターの試聴待ち。ゲームではまだ鳴らない）。
 * ディレクターの指示「UIの音もRPGらしい音に」「戦闘終了の音も違う感じに」。
 *
 * 考え方：
 *   ・昔の携帯ゲーム機のRPGのように、短い電子音で、上がる＝進む、下がる＝戻る、にごる＝できない、と耳だけで分かるようにする
 *   ・使う音は、知らせの音（sfx-next-explore.ts）と同じ暗い調（レの短調）にそろえる。何度も鳴る音ほど、短く小さくする
 */
import type { Instrument, SfxData } from '../driver';
import { hold, ramp, stretch } from './macros';
import { fx } from './sfx';

const fade = (from: number, frames: number): number[] => ramp(from, 0, frames);

/** 短い電子音 */
const blip = (peak: number, frames: number, duty = 1): Instrument => ({ vol: hold(peak, ...fade(peak, frames)), duty: hold(duty) });
const low = (frames: number, arp: number[] = [0]): Instrument => ({ vol: hold(...stretch([15], frames), 0), arp: hold(...arp) });

const LIST: readonly SfxData[] = [
  fx('cursor', 'カーソル移動', 1, '「ピッ」。短く小さい、乾いた電子音', {
    pip: { vol: hold(7, 6, 3, 1, 0), duty: hold(1) },
  }, { p2: 'v10 @pip a5:5' }),
  fx('decide', '決定', 2, '「ピピッ」と4度上がる。選んだことがはっきり分かる', {
    a: { vol: hold(9, 8, 6), duty: hold(1) },
    b: blip(10, 9),
    tap: { vol: hold(5, 2, 0) },
  }, { p2: 'v10 @a a4:3 @b d5:11', noise: '@tap n10:14' }),
  fx('cancel', 'キャンセル', 2, '「ポポッ」と4度下がる。決定を逆さにした、戻る音', {
    a: { vol: hold(9, 8, 6), duty: hold(2) },
    b: blip(8, 8, 2),
  }, { p2: 'v10 @a d5:3 @b a4:10' }),
  fx('menuOpen', 'メニュー表示', 2, '「ピロロッ」と3つの音がすばやく開く', {
    a: { vol: hold(7, 6, 5), duty: hold(0) },
    b: blip(8, 10, 1),
    page: { vol: hold(2, 5, 4, 2, 1, 0), arp: hold(0, 2, 3, 2) },
  }, { p2: 'v11 @a d4:3 a4:3 @b d5:12', noise: '@page n9:18' }),
  fx('denied', '選択不可', 2, '「ブブッ」。低くにごった音が2回。できないことがすぐ分かる', {
    buzz: { vol: hold(10, 10, 9, 7, 0), duty: hold(1) },
    rub: { vol: hold(8, 8, 7, 5, 0), duty: hold(0) },
  }, { p1: '@rub d#3:6 d#3:9', p2: '@buzz d3:6 d3:9' }),
  fx('itemGet', 'アイテム取得', 3, '「レ・ファ・ラ・レー」とかけ上がり、2つの声で短くのびる。大事な部品を手に入れた合図', {
    run: { vol: hold(11, 10, 8, 6, 5, 4), duty: hold(1) },
    top: { vol: hold(13, 13, 12, 11, 10, 10, 9, 9, 8, ...fade(8, 22)), duty: hold(1, 1, 2) },
    under: { vol: hold(8, 8, 8, 7, 7, 7, 6, 6, 6, ...fade(6, 22)), duty: hold(2) },
    root: low(20),
    pick: { vol: hold(7, 3, 1, 0) },
  }, { p1: 'v11 r:18 @under a4:34', p2: 'v11 @run d4:6 f4:6 a4:6 ~8,6 @top d5:34', tri: 'r:18 @root d3:34', noise: '@pick n8:52' }),
  fx('itemUse', 'アイテム使用', 3, '「シュワァ」と下から上へ、細かい音の粒がのぼって消える。効いてくる感じ', {
    rise: { vol: hold(5, 6, 7, 8, 9, 9, 9, 9, 8, 8, 8, 7, 7, 7, 6, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 0), duty: hold(...stretch([0, 1], 12)), arp: hold(0, 0, 3, 3, 7, 7, 12, 12, 3, 3, 7, 7, 12, 12, 15, 15, 7, 7, 12, 12, 15, 15, 19, 19, 12, 12, 15, 15, 19, 19, 24, 24) },
    after: { vol: hold(3, 3, 4, 4, 5, 5, 5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0), duty: hold(0), arp: hold(0, 0, 3, 3, 7, 7, 12, 12, 3, 3, 7, 7, 12, 12, 15, 15, 7, 7, 12, 12, 15, 15, 19, 19, 12, 12, 15, 15, 19, 19, 24, 24) },
    mist: { vol: hold(1, 3, 5, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 0), arp: hold(...ramp(0, 5, 18)) },
  }, { p1: 'r:5 @after d4:37', p2: '@rise d4:42', noise: '@mist n8:42' }),
  fx('battleEnd', '戦闘終了', 3, '「ダ・ダ・ダーン…」。太鼓といっしょに3つの音で幕が下り、静けさが戻る。勝った喜びではなく、切りぬけた区切り', {
    lead: { vol: hold(12, 11, 9, 7, 5, 3), duty: hold(1) },
    under: { vol: hold(9, 8, 7, 5, 4, 2), duty: hold(0) },
    last: { vol: hold(14, 13, 12, 11, 10, 9, 9, 8, 8, 7, 7, ...fade(7, 28)), duty: hold(1, 1, 1, 2) },
    rest: { vol: hold(10, 10, 9, 8, 8, 7, 7, 6, 6, 5, 5, ...fade(5, 28)), duty: hold(2) },
    step: low(6),
    floor: low(24),
    drum: { vol: hold(11, 7, 4, 2, 1, 0), arp: hold(2, 0, -1, -2) },
    boom: { vol: hold(14, 11, 8, 6, 5, 4, 3, 2, 2, 1, 1, 0), arp: hold(3, 1, 0, -1, -2, -3) },
  }, { p1: 'v12 @under d4:7 c#4:7 ~10,4 @rest f3:46', p2: 'v12 @lead bb4:7 a4:7 ~10,4 @last d4:46', tri: '@step g3:7 a3:7 @floor d3:46', noise: '@drum n5:7 n5:7 @boom n4:46', dpcm: '$punch:7 $punch:7 $thud:46' }),
];

export const UI_NEXT: Record<string, SfxData> = Object.fromEntries(LIST.map((s) => [s.id, s]));

/** ゲームの今の間（cues.ts）から変えるもの（ミリ秒） */
export const UI_TIMING: Readonly<Record<string, number>> = { itemGet: 920 };
