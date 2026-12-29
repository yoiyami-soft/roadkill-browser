/**
 * battle「Battle Underpulse 140」：通常戦闘。ディレクターの曲（2026-12-29受け取り。ゲームボーイ用のファイル Battle-Underpulse-140.gbs）。
 * 受け取ったファイルを動かして、音源への書きこみを1周ぶん読み取り、同じ音の並び・音色・太鼓をここに書いた。
 * 140BPM、24小節をくり返す（約41秒）。1〜16小節は低いド・ミ♭・レ・ド♯の上で3つずつの刻み、17小節目からいちばん低いソに落ちる。
 *   パルス1   太鼓の胴（すべり落ちる音）。K＝大太鼓、S＝小太鼓、H＝高い太鼓。数字は高さちがい
 *   パルス2   刻み。「!」「+」は強く（+ は長めに残る）、「^」は太い音色（デューティ比50%）
 *   波形メモリ 低音。「-」は半分の音量、「'」は早めに小さくなる
 *   ノイズ    k＝大太鼓、s＝小太鼓、h・H＝シンバル（弱・強）
 */
import type { SongData } from '../driver';
import type { GbPatch, PatchEvent } from '../gb/patch';
import { bars, bass, BASS_WAVE, hit, NES_HIT, NES_KIT, nesLine, nesPulse, pulse, slide } from './gbsong';

const P1 = bars(
  {
    A: 'K . . K . S . . K . . K . . S .',
    B: 'K H . K . S . . K H . K . . S .',
    C: 'K H . K . S . . K H . K S2 S4 S5 S3',
    D: 'K . . S . S K . K . . S . . K S',
    E: 'K H . S . S K . K H . S . . K S',
    F: 'K H . S . S K . K H . S S2 S4 K2 S3',
    G: '. K S . K . . K . . K S . K . S',
    H: '. K S . K . . K . . K S S2 K3 S5 S3',
  },
  'ABACABAC DEDFDEDF GGGHGGGH',
);
const P2 = bars(
  {
    A: 'c3! . c3 c3! . c3 c3! . d#3! . d#3 d#3! . d#3 d#3! .',
    B: 'd3! . d3 d3! . d3 d3! . c#3! . c#3 c#3! . c#3 c#3! .',
    C: 'c3+^ . . c3+^ . . c3+^ . d#3+^ . . d#3+^ . . d#3+^ .',
    D: 'd3+^ . . d3+^ . . d3+^ . c#3+^ . . c#3+^ . . c#3+^ .',
    E: 'd3!^ . d3^ d3!^ . d3^ d3!^ . d3!^ d3!^ . d3^ g#2!^ . g#2!^ .',
    F: 'd3!^ . d3^ d3!^ . d3^ d3!^ . d3!^ d3!^ . d3^ a#2!^ . a#2!^ .',
    G: 'd3!^ . d3^ d3!^ . d3^ d3!^ . d3!^ d3!^ . d3^ b2!^ . b2!^ .',
    H: 'd3!^ . d3^ d3!^ . d3^ d3!^ . f2!^ . . f2!^ . . f#2!^ .',
    I: 'd3!^ . d3^ d3!^ . d3^ d3!^ . g#2!^ g#2!^ a2!^ a2!^ a#2!^ a#2!^ b2!^ b2!^',
  },
  'ABABABAB CDCDCDCD EFGHEFGI',
);
const WAVE = bars(
  {
    A: "c2 c2' c2- c2 c2' c2- c2 c2- d#2 d#2' d#2- d#2 d#2' d#2- d#2 d#2-",
    B: "d2 d2' d2- d2 d2' d2- d2 d2- c#2 c#2' c#2- c#2 c#2' c#2- c#2 c#2-",
    C: 'g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g#1 g#1 g#1 g#1',
    D: 'g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 a#1 a#1 a#1 a#1',
    E: 'g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 g1 b1 b1 b1 b1',
    F: 'g1 g1 g1 g1 g1 g1 g1 g1 f1 f1 f1 f1 f1 f1 f#1 f#1',
    G: 'g1 g1 g1 g1 g1 g1 g1 g1 g#1 g#1 a1 a1 a#1 a#1 b1 b1',
  },
  'ABABABAB ABABABAB CDEFCDEG',
);
const NOISE = bars(
  {
    A: 'k H s k H H s H k H s k H H s H',
    B: 'k H s k H H s H k s s k s H s H',
    C: 'k h s k h h s h k h s k h h s h',
    D: 'k h s k h h s h k s s k s s s s',
    E: 's k H s k H s k k s k H s k s H',
    F: 's k H s k H s k s H k s H k s H',
    G: 's k H s k H s k k s s s s s s s',
  },
  'AAAAAAAB CCCCCCCD EEEFEEEG',
);

/** 太鼓の胴：始まりの音量と、1 tick ごとの音の高さ（11ビットの値） */
const DRUMS: Record<string, { init: number; x: readonly number[] }> = {
  K: { init: 12, x: [1255, 957, 682, 463, 368] },
  K2: { init: 12, x: [1417, 1180, 961, 786, 711] },
  K3: { init: 12, x: [1549, 1362, 1189, 1051, 991] },
  S: { init: 9, x: [1501, 1295, 1105, 954, 888] },
  S2: { init: 9, x: [1639, 1484, 1342, 1229, 1180] },
  S3: { init: 9, x: [1245, 943, 664, 442, 346] },
  S4: { init: 9, x: [1549, 1362, 1189, 1051, 991] },
  S5: { init: 9, x: [1417, 1180, 961, 786, 711] },
  H: { init: 4, x: [1680, 1541, 1414, 1312, 1268] },
};

const drum = (name: string): PatchEvent[] => {
  const d = DRUMS[name];
  if (!d) return [];
  return name === 'H' ? slide(d.init, d.x, 1, 4) : slide(d.init, d.x, 2, 10);
};
const stab = (n: string): PatchEvent[] => {
  if (n === '.') return [];
  const note = n.replace(/[!+^]/g, '');
  const duty = n.includes('^') ? 2 : 1;
  if (n.includes('!')) return pulse(note, duty, 6, 1, 9);
  return n.includes('+') ? pulse(note, duty, 4, 2, 9) : pulse(note, duty, 3, 1, 4);
};
/** ノイズ：大太鼓・小太鼓・シンバル（弱・強） */
const HITS: Record<string, PatchEvent[]> = {
  k: hit(10, 2048, 5, { tick: 2, clock: 4096 }),
  s: hit(11, 512, 9, { tick: 3, clock: 320 }),
  h: hit(2, 192, 5),
  H: hit(3, 192, 5),
};

const gb: GbPatch = {
  tickHz: 4096 / 30,
  wave: BASS_WAVE,
  rows: {
    p1: P1.map(drum),
    p2: P2.map(stab),
    tri: WAVE.map((n) => bass(n.replace(/['-]/g, ''), n.includes('-') ? 2 : 1, /['-]/.test(n) ? 8 : 11, 12)),
    noise: NOISE.map((n) => HITS[n] ?? []),
  },
};

// ── ファミコン風の音源で鳴らすときの太鼓（試聴ページの聴き比べ用） ──
const TOM: Record<string, string> = { K: '@kick e3', K2: '@kick g#3', K3: '@kick c4', S: '@snare b3', S2: '@snare e4', S3: '@snare e3', S4: '@snare c4', S5: '@snare g#3', H: '@high f4' };

export const underpulse: SongData = {
  id: 'battle',
  title: 'Battle Underpulse 140',
  note: '通常戦闘（ディレクターの曲）。140BPM、24小節。3つずつ刻む低音と、すべり落ちる太鼓。旋律はなく、17小節目からいちばん低いソに落ちて、小節の終わりだけ半音ずつせり上がる',
  speed: [7, 6, 7, 6, 7, 6, 6, 7, 6, 7, 6, 7, 6, 6, 7, 6],
  loop: true,
  instruments: NES_KIT,
  tracks: [
    { ch: 'p1', inst: 'kick', notes: nesLine(P1, (n) => TOM[n] ?? 'r') },
    { ch: 'p2', inst: 'ghost', notes: nesLine(P2, nesPulse) },
    { ch: 'tri', inst: 'bass', notes: nesLine(WAVE, (n) => n.replace(/['-]/g, '')) },
    { ch: 'noise', inst: 'hat', notes: nesLine(NOISE, (n) => NES_HIT[n] ?? 'r') },
  ],
  gb,
};
