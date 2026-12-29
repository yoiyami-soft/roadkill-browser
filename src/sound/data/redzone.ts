/**
 * boss「RedZone」：主との戦い。ディレクターの自作曲（2026-12-29受け取り。ゲームボーイ用のファイル RedZone.gbs）。
 * 受け取ったファイルを動かして、音源への書きこみを1周ぶん読み取り、同じ音の並び・音色・太鼓をここに書いた。
 * ホ短調、約135BPM、24小節をくり返す（約43秒）。
 *   パルス1   太鼓の胴（すべり落ちる音）。K＝大太鼓、S＝小太鼓、H＝高い太鼓。数字は高さちがい
 *   パルス2   刻み。「!」は強く、「^」は太い音色（デューティ比50%）
 *   波形メモリ 低音。「-」は半分の音量
 *   ノイズ    k＝大太鼓、s＝小太鼓、h・H＝シンバル（弱・強）
 */
import type { SongData } from '../driver';
import type { GbPatch, PatchEvent } from '../gb/patch';
import { midiOf } from '../mml';
import { hold, stretch } from './macros';

/** 小節の種類（1小節16行）と、並べる順番から、1周ぶんの行を作る */
function bars(kinds: Record<string, string>, order: string): string[] {
  return [...order.replaceAll(' ', '')].flatMap((k) => (kinds[k] ?? '').split(' '));
}

const P1 = bars(
  {
    A: 'K . . . . S . K . . . S K . . .',
    B: 'K . . . . S . K S4 . . S4 K . S2 S3',
    C: 'K H . K . S . . K H S . . K . S',
    D: 'K H . S . K . S K H . K . . S .',
    E: 'K H . S . K . S K2 H . K2 . . S2 S3',
    F: 'K . . S . . K . K . . S . . K .',
    G: 'K H . S . K . S K2 . . K2 S5 S6 S2 S3',
  },
  'AAABAAAB CDCECDCE FFCEFFCG',
);
const P2 = bars(
  {
    A: 'd3! e3! b3 e3 e3! b3! e3 b3 b3! e3! b3 e3 e3! b3 e3 b3',
    B: 'g3! e3! b3 e3 e3! g3! e3 b3 g3! e3! b3 e3 g3! b3 e3 b3',
    C: 'g3! e3! b3 e3 e3! g3! e3 b3 g3! d4 d4 c#4! g3! c#4 c4! c4',
    D: 'g3! e3! b3 e3 e3! g3! e3 b3 g3! a3 a3 a3 g3! a3 a#3! a#3',
    E: 'g3! e3! b3 e3 e3! g3! e3 b3 g3! b3 b3 a#3! g3! a#3 a3! a3',
    F: 'b2!^ c3!^ g3^ g3^ c3!^ c3^ g3^ g3^ c3!^ c3^ g3^ g3^ c3!^ c3^ g3^ g#3!^',
    G: 'c#3!^ d3!^ a3^ a3^ d3!^ d3^ a3^ a3^ d3!^ b2!^ f#3^ f#3^ b2!^ b2^ a#3!^ a#3^',
    H: 'd3!^ b3!^ b3^ b3^ g3!^ d4!^ b3!^ b3^ e3!^ b3^ b3^ b3^ a#3!^ f4^ e4!^ e4^',
    I: 'e3!^ b3^ b3^ b3^ d3!^ a3!^ a#3!^ e3!^ e3!^ e3^ e3^ e3^ e3!^ e3^ e3^ e3^',
  },
  'ABACABAD ABACABAE FGHHFGHI',
);
const WAVE = bars(
  {
    A: 'd2 e2 e2 e2- e2 e2 e2 e2- g2 e2 e2 e2- e2 e2- e2 e2-',
    B: 'd2 e2 e2 e2- e2 e2 e2 e2- g2 g2- g2 f#2 f#2 f#2- f2 f2-',
    C: 'd2 e2 e2 e2- e2 e2 e2 e2- d2 d2- d2 d2- d2 d2- d#2 d#2-',
    D: 'd2 e2 e2 e2- e2 e2 e2 e2- e2 e2- e2 d#2 d#2 d#2- d2 d2-',
    E: 'b1 c2 c2 c2- c2 c2- c2 c2- c2 c2- c2 c2- c2 c2- c2 c#2',
    F: 'c#2 d2 d2 d2- d2 d2- d2 d2- d2 b1 b1 b1- b1 b1- d#2 d#2-',
    G: 'd2 e2 e2 e2- g2 g2 e2 e2- e2 e2- e2 e2- a#2 a#2- a2 a2-',
    H: 'e2 e2- e2 e2- d2 d2 d#2 e1 e1 e1- e1 e1- e1 e1- e1 e1-',
  },
  'AAABAAAC AAABAAAD EFGGEFGH',
);
const NOISE = bars(
  {
    A: 'k h s h k k s h k h s h k h s h',
    B: 'k h s h k k s h s h H s k h s h',
    C: 'k h s h k h s h k h s h k h s h',
    D: 'k h s h k k s h k s H h s s H s',
  },
  'AAABAAAB AAABAAAB CCABCCAD',
);

/** 太鼓の胴：始まりの音量と、1 tick ごとの音の高さ（11ビットの値） */
const DRUMS: Record<string, { init: number; x: readonly number[] }> = {
  K: { init: 11, x: [1253, 1013, 774, 607, 506] },
  K2: { init: 11, x: [1520, 1361, 1202, 1091, 1024] },
  S: { init: 9, x: [1471, 1296, 1122, 1001, 928] },
  S2: { init: 9, x: [1366, 1159, 954, 811, 724] },
  S3: { init: 9, x: [1224, 975, 727, 554, 450] },
  S4: { init: 9, x: [1520, 1361, 1202, 1091, 1024] },
  S5: { init: 9, x: [1562, 1415, 1269, 1167, 1105] },
  S6: { init: 9, x: [1475, 1303, 1130, 1010, 937] },
  H: { init: 4, x: [1612, 1480, 1349, 1258, 1202] },
};

const drum = (name: string): PatchEvent[] => {
  const d = DRUMS[name];
  if (!d) return [];
  const slide = d.x.map((x, tick): PatchEvent => ({ tick, x }));
  const high = name === 'H';
  return [{ tick: 0, duty: high ? 1 : 2, env: { init: d.init, up: false, pace: 1 } }, ...slide, { tick: high ? 4 : 9, off: true }];
};

const pulse = (n: string): PatchEvent[] => [
  { tick: 0, midi: midiOf(n.replace(/[!^]/g, '')), duty: n.includes('^') ? 2 : 1, env: n.includes('!') ? { init: 5, up: false, pace: 2 } : { init: 3, up: false, pace: 1 } },
  { tick: 7, off: true },
];

const bass = (n: string): PatchEvent[] => [
  { tick: 0, midi: midiOf(n.replace('-', '')), level: n.includes('-') ? 2 : 1 },
  { tick: 9, level: 3 },
  { tick: 10, off: true },
];

/** ノイズ：始まりの音量、進む速さ、途中で変わる速さ */
const HITS: Record<string, { init: number; clock: number; then?: PatchEvent }> = {
  k: { init: 12, clock: 2048, then: { tick: 2, clock: 4096 } },
  s: { init: 11, clock: 512, then: { tick: 3, clock: 320 } },
  h: { init: 2, clock: 192 },
  H: { init: 4, clock: 192 },
};
const hit = (n: string): PatchEvent[] => {
  const h = HITS[n];
  if (!h) return [];
  return [{ tick: 0, clock: h.clock, env: { init: h.init, up: false, pace: 1 } }, ...(h.then ? [h.then] : []), { tick: 7, off: true }];
};

const gb: GbPatch = {
  tickHz: 4096 / 38,
  wave: [8, 11, 14, 15, 15, 14, 13, 11, 10, 9, 8, 9, 10, 10, 10, 8, 7, 5, 4, 2, 0, 0, 1, 2, 3, 4, 5, 5, 6, 5, 5, 6],
  rows: { p1: P1.map(drum), p2: P2.map(pulse), tri: WAVE.map(bass), noise: NOISE.map(hit) },
};

// ── ファミコン風の音源で鳴らすときの楽譜（試聴ページの聴き比べ用）。上の行から作る ──
const TOM: Record<string, string> = { K: '@kick e3', K2: '@kick b3', S: '@snare a#3', S2: '@snare g3', S3: '@snare d#3', S4: '@snare b3', S5: '@snare c#4', S6: '@snare a#3', H: '@high d4' };
const NES_HIT: Record<string, string> = { k: '@boom n4', s: '@crack n8', h: '@hat n12', H: '@open n12' };
const SLIDE = [0, -7, -11, -12];
const line = (rows: readonly string[], f: (n: string) => string): string => rows.map((n) => `${f(n)}:1`).join(' ');

export const redZone: SongData = {
  id: 'boss',
  title: 'RedZone',
  note: '主との戦い（ディレクターの自作曲）。約135BPM、24小節。すべり落ちる太鼓と、ミを打ち続ける低音。17小節目から低音が動き、最後の小節でいちばん低いミまで落ちて頭に戻る',
  speed: [7, 7, 6],
  loop: true,
  instruments: {
    kick: { vol: hold(11, 10, 9, 7, 6, 0), duty: hold(2), arp: hold(...SLIDE) },
    snare: { vol: hold(9, 8, 7, 6, 4, 0), duty: hold(2), arp: hold(...SLIDE) },
    high: { vol: hold(4, 3, 0), duty: hold(1), arp: hold(...SLIDE) },
    accent: { vol: hold(...stretch([9], 2), 8, 7, 0), duty: hold(1) },
    ghost: { vol: hold(6, 5, 4, 3, 0), duty: hold(1) },
    fatAccent: { vol: hold(...stretch([9], 2), 8, 7, 0), duty: hold(2) },
    fat: { vol: hold(6, 5, 4, 3, 0), duty: hold(2) },
    bass: { vol: hold(...stretch([15], 5), 0) },
    boom: { vol: hold(12, 11, 10, 9, 0), arp: hold(0, -1) },
    crack: { vol: hold(11, 10, 9, 8, 0), arp: hold(0, 0, 1) },
    hat: { vol: hold(2, 1, 0) },
    open: { vol: hold(4, 3, 2, 1, 0) },
  },
  tracks: [
    { ch: 'p1', inst: 'kick', notes: line(P1, (n) => TOM[n] ?? 'r') },
    { ch: 'p2', inst: 'ghost', notes: line(P2, (n) => `@${n.includes('^') ? (n.includes('!') ? 'fatAccent' : 'fat') : n.includes('!') ? 'accent' : 'ghost'} ${n.replace(/[!^]/g, '')}`) },
    { ch: 'tri', inst: 'bass', notes: line(WAVE, (n) => n.replace('-', '')) },
    { ch: 'noise', inst: 'hat', notes: line(NOISE, (n) => NES_HIT[n] ?? 'r') },
  ],
  gb,
};
