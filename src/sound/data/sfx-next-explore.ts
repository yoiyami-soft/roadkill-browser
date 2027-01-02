/**
 * 探索・出来事の効果音21種の案（2027-01-02、ディレクターの試聴待ち。ゲームではまだ鳴らない）。
 * ディレクターの「要望はいったん忘れて、このゲームにふさわしい音に」を受けて、前の決めごと（低い音だけ・金属音なし）を外して作った。
 *
 * 考え方：
 *   ・物の音は、何の音かすぐ分かること。本文に書いてある音（コン、コン、コン／ピンポーン／かちゃり／かあん／ポーン）のとおりに鳴らす
 *   ・高い音も使う。ただし明るくするためではなく、静けさの中で目立つ冷たい音（ガラスの破片・耳鳴り・古いスピーカー）として使う
 *   ・知らせの音は、同じ節「レ・ラ・シ♭」の変形にそろえる。達成では落ちつき、仲間が加わると2つの声が寄りそい、
 *     去ると片方の声がとぎれ、倒れると沈んでいく
 *   ・広い街の静けさを出すため、やまびこ（パルス1）を使う。BGMは別の音源で鳴るので、曲の音は消えない
 */
import type { SfxData } from '../driver';
import { hold, looped, ramp, stretch } from './macros';
import { fx } from './sfx';

const fade = (from: number, frames: number): number[] => ramp(from, 0, frames);

/** パルス2の音を、rows コマ遅れて小さくくり返す（最後の音は、やまびこが消えるまでの長さをとる） */
const echo = (s: SfxData, rows: number, quieter: number, inst: string): SfxData => ({ ...s, tracks: [...s.tracks, { ch: 'p1', inst, echoOf: { ch: 'p2', rows, quieter } }] });

/** 鳴らしたまま、wait コマあとから音程がすべる（every コマごとに by ずつ。負の数で下がる）。ポルタメントは鳴り直すので使わない */
const slide = (wait: number, by: number, every = 1) => looped([...stretch([0], wait + every - 1), by], Math.max(0, wait));

/** 三角波：鳴らすコマ数だけ鳴らし、音の高さを arp で動かす */
const low = (frames: number, arp: number[] = [0]) => ({ vol: hold(...stretch([15], frames), 0), arp: hold(...arp) });

const LIST: readonly SfxData[] = [
  // ── 物の音 ──
  fx('door', 'ドア開閉', 3, '「ガチャッ」と取っ手が回って留め金が外れ、戸がわずかにきしんで開く。閉まる音は入れない', {
    grip: { vol: hold(11, 6, 3, 1, 0), duty: hold(1), arp: hold(-1, 0, -1) },
    latch: { vol: hold(15, 11, 6, 8, 4, 2, 1, 0), duty: hold(1, 1, 0), arp: hold(1, 0, -2, -1, -3) },
    swing: { vol: hold(1, 2, 4, 5, 5, 4, 3, 2, 1, 0), arp: hold(0, 0, 1, 1, 0, -1, -2) },
    knob: { vol: hold(8, 5, 2, 0), duty: hold(1), arp: hold(0, 3, 4) },
    clack: { vol: hold(13, 9, 5, 3, 1, 0), duty: hold(2), arp: hold(0, -5, -9, -12) },
    hinge: { vol: hold(2, 3, 3, 4, 3, 4, 3, 2, 2, 1, 1, 0), duty: hold(0), arp: hold(0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 6) },
    body: low(5, ramp(0, -12, 5)),
  }, { p2: '@knob e4:7 @clack a4:9 @hinge e5:16', tri: 'r:7 @body a3:25', noise: '@grip n11:7 @latch n13:9 @swing n5:16', dpcm: 'r:7 $iron:25' }),
  fx('locked', '施錠されたドア', 3, '「ガチャ、ガチャッ」と取っ手を回すが、中で何かに当たって止まる', {
    metal: { vol: hold(12, 7, 3, 1, 0), duty: hold(1), arp: hold(0, -1, -2) },
    stop: { vol: hold(13, 8, 4, 2, 0), arp: hold(2, 0, -2) },
    knob: { vol: hold(9, 6, 3, 1, 0), duty: hold(1), arp: hold(0, -5, -9) },
    thud: low(4, [0, -5, -9, -12]),
  }, { p2: '@knob e4:5 a3:10 e4:5 a3:22', tri: 'r:5 @thud a2:10 r:5 a2:22', noise: '@metal n12:5 @stop n8:10 @metal n12:5 @stop n8:22', dpcm: 'r:5 $rap:10 r:5 $iron:22' }),
  fx('unlock', '鍵の解除', 3, '「かち、かちゃり」。鍵が回り、金具が外れる小さくはっきりした音', {
    pin: { vol: hold(9, 4, 1, 0), duty: hold(1), arp: hold(0, -2) },
    turn: { vol: hold(13, 8, 4, 2, 1, 0), duty: hold(1), arp: hold(0, -1, -3, -4) },
    tick: { vol: hold(7, 4, 2, 1, 0), duty: hold(0), arp: hold(0, -3, -5) },
    bolt: { vol: hold(10, 7, 4, 2, 1, 0), duty: hold(2), arp: hold(0, -5, -9, -12) },
    drop: low(4, [0, -4, -8, -11]),
  }, { p2: '@tick g6:9 e6:5 @bolt e4:12', tri: 'r:14 @drop e3:12', noise: '@pin n14:9 @turn n13:5 n11:12', dpcm: 'r:14 $rap:12' }),
  fx('step', '足音', 2, '「ザッ…ザッ」。人のいない街の砂利を、2歩ふむ', {
    heel: { vol: hold(14, 9, 5, 7, 9, 6, 4, 2, 1, 0), arp: hold(-2, 0, 1, 3, 2, 2, 1, 0) },
    toe: { vol: hold(9, 6, 3, 5, 6, 4, 2, 1, 0), arp: hold(-2, 0, 1, 3, 2, 2, 1) },
    sole: low(3, [0, -5, -9]),
  }, { tri: '@sole c3:15 a2:11', noise: '@heel n8:15 @toe n8:11' }),
  fx('glass', 'ガラス破損', 5, '「ガシャーン」と割れ、とがった破片が「チャリ、チャリン」と床に散る', {
    shard: { vol: hold(0, 0, 9, 5, 2, 8, 4, 2, 7, 4, 2, 1, 6, 3, 1, 0, 5, 3, 1, 0, 0, 5, 2, 1, 0, 0, 0, 4, 2, 1, 0), duty: hold(0), arp: hold(0, 0, 0, 0, 0, 7, 7, 7, 3, 3, 3, 3, 10, 10, 10, 10, 5, 5, 5, 5, 5, 12, 12, 12, 12, 12, 12, 8) },
    shard2: { vol: hold(0, 9, 5, 2, 0, 0, 7, 4, 1, 0, 6, 3, 1, 0, 0, 0, 0, 0, 5, 2, 1, 0, 0, 0, 4, 2, 1, 0), duty: hold(1), arp: hold(0, 0, 0, 0, 0, 0, 6, 6, 6, 6, -3, -3, -3, -3, -3, -3, -3, -3, 9, 9, 9, 9, 9, 9, 2) },
    crash: { vol: hold(15, 15, 11, 7, 12, 8, 10, 6, 8, 5, 7, 4, 5, 3, 5, 2, 4, 2, 3, 1, 2, 1, 2, 1, 1, 0), arp: hold(0, 0, -1, -3, 0, -2, 0, -3, 0, -2, 0, -3, 0, -2) },
    frame: low(5, ramp(0, -14, 5)),
  }, { p1: '@shard2 d7:36', p2: '@shard f6:36', tri: '@frame a3:36', noise: '@crash n14:36', dpcm: '$gash:36' }),
  fx('found', '物資発見', 3, '引き出しを「ガサゴソ」とさぐり、「コトッ」と指に当たる。小さく2つ、灯がともるように鳴る', {
    rustle: { vol: hold(4, 8, 5, 9, 4, 7, 3, 0, 5, 9, 5, 2, 0), arp: hold(0, 2, 1, 3, 0, 2, 1, 1, 0, 2, 1) },
    tok: { vol: hold(11, 7, 3, 1, 0), duty: hold(2), arp: hold(0, -4, -7) },
    glint: { vol: hold(7, 7, 6, 5, 4, 3, 2, 2, 1, 1, 0), duty: hold(1) },
    touch: low(3, [0, -4, -7]),
  }, { p2: 'r:12 @tok a3:4 @glint d5:5 a5:9', tri: 'r:12 @touch a3:18', noise: '@rustle n8:30', dpcm: 'r:12 $rap:18' }),
  fx('knock', '戸を叩く音', 4, '「コン、コン、コン」。木の戸を、同じ間で3回。返事を待つ間があく', {
    wood: { vol: hold(13, 9, 5, 3, 1, 0), duty: hold(2), arp: hold(0, -2, -4, -5) },
    skin: { vol: hold(10, 4, 1, 0), arp: hold(0, -3) },
    hollow: low(5, [0, -2, -3, -4, -5]),
  }, { p2: '@wood f#4:23 f#4:23 f4:16', tri: '@hollow f#3:23 f#3:23 f3:16', noise: '@skin n9:23 n9:23 n9:16', dpcm: '$rap:23 $rap:23 $rap:16' }),

  // ── 街の音（古いスピーカー・呼び鈴・鐘） ──
  echo(fx('chime', '院内放送のチャイム', 4, '「ポーン…」。だれもいない建物に1つだけ鳴り、音が古いテープのようにゆがむ', {
    tone: { vol: hold(12, 13, 12, 11, 11, 10, 10, 9, 9, 8, 8, ...fade(8, 48)), duty: hold(2), pitch: slide(28, -1, 3) },
    under: low(40),
  }, { p2: 'v11 ~10,4 @tone c5:70', tri: '@under c3:70' }), 9, 7, 'tone'),
  echo(fx('doorbell', '呼び鈴', 4, '「ピン、ポーン」。電池が切れかけて、2つめの音が少しずつ下がる', {
    bell: { vol: hold(13, 12, 11, 10, 9, 8, 8, 7, 7, 6, 6, ...fade(6, 36)), duty: hold(2) },
    worn: { vol: hold(13, 12, 11, 10, 9, 8, 8, 7, 7, 6, 6, ...fade(6, 34)), duty: hold(2), pitch: slide(14, -1, 3) },
  }, { p2: 'v10 @bell g#5:20 ~12,7 @worn e5:50' }), 4, 7, 'bell'),
  echo(fx('schoolbell', '学校のチャイム', 4, '「キン、コン、カン、コン」。校庭の向こうのスピーカーから、少しずつ間のびして届く', {
    bell: { vol: hold(13, 12, 11, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, ...fade(5, 14)), duty: hold(2) },
    under: low(12),
  }, { p2: 'v11 ~9,3 @bell a4:18 f4:19 g4:21 c4:40', tri: '@under a2:18 f2:19 g2:21 c2:40' }), 11, 7, 'bell'),
  fx('firebell', '半鐘', 5, '「かあん、かあん、かあん」。鉄をたたく硬い音と、にごって長く残る響き', {
    ring: { vol: hold(15, 13, 11, 10, 9, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 0), duty: hold(1, 0) },
    over: { vol: hold(13, 9, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 0), duty: hold(0) },
    strike: { vol: hold(14, 7, 3, 1, 0), duty: hold(1), arp: hold(0, -1, -2) },
    body: low(7),
  }, { p1: 'v11 @over ~20,9 f#6:26 f#6:26 f#6:30', p2: 'v12 @ring ~8,9 c5:26 c5:26 c5:30', tri: '@body c4:26 c4:26 c4:30', noise: '@strike n14:26 n14:26 n14:30', dpcm: '$iron:26 $iron:26 $iron:30' }),
  fx('warning', '危険警告', 6, '手回しのサイレンが「ウゥゥーー」と立ち上がる。2つの音がうなり合い、体がこわばる', {
    siren: { vol: hold(...ramp(5, 12, 8), ...stretch([12], 30), ...fade(11, 14)), duty: hold(1), arp: hold(...ramp(0, 13, 22), ...stretch([13], 14), ...ramp(13, 8, 16)) },
    under: { vol: hold(...ramp(4, 9, 8), ...stretch([9], 30), ...fade(8, 14)), duty: hold(0), arp: hold(...ramp(0, 13, 22), ...stretch([13], 14), ...ramp(13, 8, 16)) },
    motor: { vol: hold(...ramp(1, 6, 20), ...fade(5, 30)), arp: hold(...ramp(-3, 2, 22)) },
  }, { p1: 'v12 @under ~45,6 g3:52', p2: 'v12 @siren ~30,6 a3:52', noise: '@motor n5:52' }),

  // ── 体と心の音 ──
  fx('heartbeat', '心臓の鼓動', 1, '「ドッ、クン」。耳の奥で打つ、太くてはっきりした鼓動', {
    lub: low(5, [0, -5, -9, -12, -14]),
    dub: low(4, [0, -4, -8, -11]),
    chest: { vol: hold(9, 8, 5, 3, 1, 0), duty: hold(2), arp: hold(0, -3, -6, -9, -11) },
    chest2: { vol: hold(6, 5, 3, 1, 0), duty: hold(2), arp: hold(0, -3, -6, -8) },
    skin: { vol: hold(7, 3, 1, 0), arp: hold(0, -1) },
    skin2: { vol: hold(4, 2, 0), arp: hold(0, -1) },
  }, { p2: '@chest c4:11 @chest2 d4:15', tri: '@lub e3:11 @dub g3:15', noise: '@skin n3:11 @skin2 n3:15', dpcm: '$pulse:26' }),
  fx('infection', '感染進行', 6, '鼓動が1つ跳ね、2つの声がずれながらせり上がる。血の中を何かが進む', {
    crawl: { vol: hold(...ramp(3, 12, 20), ...stretch([12], 10), ...fade(11, 24)), duty: looped([0, 0, 1, 1, 2, 2, 1, 1], 0), arp: looped([0, 0, 1, 0, 0, -1], 0), pitch: slide(8, 9) },
    other: { vol: hold(...ramp(0, 10, 22), ...stretch([10], 8), ...fade(9, 24)), duty: hold(0), arp: looped([0, 1, 0, 0, 6, 0], 0), pitch: slide(8, 7) },
    thump: low(6, ramp(0, -14, 6)),
    wet: { vol: hold(0, 2, 5, 3, 0, 0, 3, 6, 4, 1, 0, 0, 4, 7, 4, 1, 0, 0, 0, 5, 8, 5, 2, 0, 0, 3, 5, 2, 0), arp: hold(0, 1, 2, 0, 0, 0, 0, 2, 3, 0, 0, 0, 1, 3, 4, 0) },
  }, { p1: '@other ~70,5 g#2:54', p2: '@crawl ~60,4 g2:54', tri: '@thump f3:12 d3:42', noise: '@wet n6:54', dpcm: '$gurgle:54' }),
  fx('despairUp', '絶望値上昇', 4, '周りの音が遠のいて、かすかな耳鳴りだけが残る。足もとが、ゆっくり抜けていく', {
    ring: { vol: hold(...ramp(1, 5, 16), ...stretch([5], 14), 4, 4, 4, ...fade(4, 26)), duty: hold(2) },
    sigh: { vol: hold(...ramp(2, 9, 10), ...stretch([9], 10), ...fade(8, 38)), duty: hold(0), pitch: slide(12, -1, 1) },
    sink: { vol: hold(...stretch([15], 40), 0), pitch: slide(4, -11) },
    wind: { vol: hold(...ramp(6, 1, 12), ...ramp(1, 4, 20), ...fade(4, 26)), arp: hold(...ramp(4, -2, 14), ...ramp(-2, 0, 30)) },
  }, { p1: '@sigh ~20,3 f3:60', p2: '@ring ~5,6 e7:60', tri: '@sink a3:60', noise: '@wind n4:60' }),
  fx('death', 'プレイヤー死亡', 9, '鼓動が3つ、間をあけて弱まる。「レ・ラ・シ♭」が、止まりかけの機械のように沈んで消える', {
    voice: { vol: hold(13, 13, 12, 12, 11, 11, 10, 10, 9, 9, 8, 8, ...fade(8, 30)), duty: hold(1) },
    shade: { vol: hold(7, 7, 7, 6, 6, 6, 5, 5, 5, ...fade(5, 30)), duty: hold(0) },
    sink: { vol: hold(13, 13, 12, 12, 11, 11, 10, 10, 9, ...fade(9, 34)), duty: hold(1), pitch: slide(8, -22) },
    sinkShade: { vol: hold(7, 7, 7, 7, 6, 6, 6, 6, 6, ...fade(6, 33)), duty: hold(0), pitch: slide(8, -24) },
    beat: low(6, ramp(0, -13, 6)),
    breath: { vol: hold(9, 7, 5, 4, 3, 2, 1, 0), arp: hold(1, 0, -1, -2) },
  }, { p1: '@shade ~30,3 c#4:16 g#3:16 @sinkShade a3:44', p2: '@voice ~25,3 d4:16 a3:16 @sink bb3:44', tri: '@beat e3:20 d3:26 c3:30', noise: '@breath n5:20 n4:26 n3:30', dpcm: '$collapse:76' }),
  fx('jump', '驚かせる音', 9, '耳もとで「ギャンッ」。とがった高い音のかたまりと、床が抜ける低音が同時に来る', {
    sting: { vol: hold(...stretch([15], 10), ...fade(14, 46)), duty: hold(1), arp: hold(0, 0, 1, 1, ...stretch([0, 1], 12), ...ramp(0, -4, 26)) },
    sting2: { vol: hold(...stretch([15], 10), ...fade(13, 46)), duty: hold(0), arp: hold(0, 0, -1, -1, ...stretch([0, -1], 12), ...ramp(0, -5, 26)) },
    burst: { vol: hold(15, 15, 15, 13, 12, 10, 9, 8, ...fade(7, 40)), arp: hold(0, 0, 0, -1, -2, -3, ...ramp(-3, -9, 30)) },
    floor: low(26, ramp(0, -24, 24)),
  }, { p1: '@sting2 f5:60', p2: '@sting b5:60', tri: '@floor c4:60', noise: '@burst n14:60', dpcm: '$shock:60' }),

  // ── 知らせの音（節「レ・ラ・シ♭」の変形） ──
  echo(fx('questDone', 'クエスト達成', 4, '「レ・ラ・シ♭…ラ」。夕暮れの街に流れる放送のような、さびしい節。やりとげたが、喜びきれない', {
    bell: { vol: hold(12, 12, 11, 10, 10, 9, 9, 8, 8, 7, 7, ...fade(7, 12)), duty: hold(2) },
    root: low(56),
  }, { p2: 'v11 @bell d5:12 a4:12 bb4:14 ~8,4 a4:30', tri: '@root d3:68' }), 7, 7, 'bell'),
  echo(fx('levelUp', 'レベルアップ', 4, '強い鼓動から「レ・ラ・レ・ファ」とかけ上がる。明るくはないが、力がわく', {
    up: { vol: hold(13, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0), duty: hold(1) },
    top: { vol: hold(14, 14, 13, 12, 12, 11, 10, 10, 9, 8, ...fade(8, 16)), duty: hold(1, 1, 2) },
    root: low(6, ramp(0, -10, 6)),
    stay: low(26),
    hit: { vol: hold(11, 6, 3, 1, 0), arp: hold(2, 0, -2) },
  }, { p2: 'v11 r:6 @up d4:6 a4:6 d5:6 @top ~8,5 f5:32', tri: '@root d3:6 @stay d3:18 f3:32', noise: '@hit n5:24 n7:32', dpcm: '$pulse:56' }), 5, 7, 'up'),
  fx('recruit', '仲間が加わる', 4, 'ひとりの節「レ・ラ」に、もう1つの声が寄りそい、3度で重なって落ちつく', {
    one: { vol: hold(...ramp(6, 12, 4), 11, 11, 10, 10, 9, 9, ...fade(8, 19)), duty: hold(2) },
    two: { vol: hold(...ramp(3, 10, 6), 10, 9, 9, 8, 8, ...fade(7, 18)), duty: hold(2) },
    root: low(20),
  }, { p1: 'v12 r:24 @two ~8,4 f4:12 d4:30', p2: 'v12 @one d4:12 a4:12 bb4:12 ~8,4 a4:30', tri: 'r:24 @root bb2:12 d3:30' }),
  fx('companionLost', '仲間が去る・亡くなる', 5, '2つの声で始まるが、途中で片方がとぎれる。残った声は、終わりまで歌いきれない', {
    one: { vol: hold(...ramp(6, 12, 4), 11, 11, 10, 9, 9, 8, ...fade(8, 26)), duty: hold(2) },
    two: { vol: hold(...ramp(5, 10, 4), 10, 9, 9, 8, 7, 5, 2, 0), duty: hold(2) },
    last: { vol: hold(...ramp(7, 12, 3), 11, 10, 10, 9, 9, 8, ...fade(8, 28)), duty: hold(2), pitch: slide(10, -1, 2) },
    root: low(22),
  }, { p1: 'v11 @two f4:14 f4:16 r:38', p2: 'v11 @one a4:14 bb4:16 ~18,4 @last a4:38', tri: '@root d3:14 bb2:16 r:38', dpcm: 'r:30 $far:38' }),
];

export const EXPLORE_NEXT: Record<string, SfxData> = Object.fromEntries(LIST.map((s) => [s.id, s]));

/** ゲームの今の間（cues.ts）から変えるもの（ミリ秒） */
export const EXPLORE_TIMING: Readonly<Record<string, number>> = { step: 470, door: 600 };
