/**
 * ディレクターがゲームボーイ用に作った曲（redzone.ts・underpulse.ts）を書くための、共通の道具（純粋な関数）。
 * 曲は1行ごとの短い記号で書き、ゲームボーイの音源への書きこみ（gb/patch.ts）と、
 * ファミコン風の音源で鳴らすときの楽譜（試聴ページの聴き比べ用）の両方を、同じ記号から作る。
 */
import type { Duty } from '../apu';
import type { Instrument } from '../driver';
import type { PatchEvent } from '../gb/patch';
import { midiOf } from '../mml';
import { hold, stretch } from './macros';

/** 2曲とも同じ、低音の波形（4ビット×32個） */
export const BASS_WAVE: readonly number[] = [8, 11, 14, 15, 15, 14, 13, 11, 10, 9, 8, 9, 10, 10, 10, 8, 7, 5, 4, 2, 0, 0, 1, 2, 3, 4, 5, 5, 6, 5, 5, 6];

/** 小節の種類（1小節16行）と、並べる順番から、1周ぶんの行を作る */
export function bars(kinds: Record<string, string>, order: string): string[] {
  return [...order.replaceAll(' ', '')].flatMap((k) => (kinds[k] ?? '').split(' '));
}

/** 太鼓の胴：音量 init から減りながら、x（11ビットの値）を 1 tick ごとにたどってすべり落ち、off で切る */
export function slide(init: number, x: readonly number[], duty: Duty, off: number): PatchEvent[] {
  return [{ tick: 0, duty, env: { init, up: false, pace: 1 } }, ...x.map((v, tick): PatchEvent => ({ tick, x: v })), { tick: off, off: true }];
}

/** パルス波の1音 */
export function pulse(note: string, duty: Duty, init: number, pace: number, off: number): PatchEvent[] {
  return [{ tick: 0, midi: midiOf(note), duty, env: { init, up: false, pace } }, { tick: off, off: true }];
}

/** 低音の1音：level（1=100% 2=50%）で鳴らし、soft で25%に下げ、off で切る */
export function bass(note: string, level: 1 | 2, soft: number, off: number): PatchEvent[] {
  return [{ tick: 0, midi: midiOf(note), level }, { tick: soft, level: 3 }, { tick: off, off: true }];
}

/** ノイズの1打：進む速さ clock（クロック数）で始め、then があれば途中で変える */
export function hit(init: number, clock: number, off: number, then?: PatchEvent): PatchEvent[] {
  return [{ tick: 0, clock, env: { init, up: false, pace: 1 } }, ...(then ? [then] : []), { tick: off, off: true }];
}

/** ファミコン風の音源の楽譜：1行に1つずつ。「.」は休み */
export function nesLine(rows: readonly string[], f: (n: string) => string): string {
  return rows.map((n) => `${n === '.' ? 'r' : f(n)}:1`).join(' ');
}

const SLIDE = [0, -7, -11, -12];
/** ファミコン風の音源での音色 */
export const NES_KIT: Record<string, Instrument> = {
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
};
export const NES_HIT: Record<string, string> = { k: '@boom n4', s: '@crack n8', h: '@hat n12', H: '@open n12' };
/** パルス2の記号（! や + は強い音、^ は太い音色）を、ファミコン風の音源の書き方にする */
export function nesPulse(n: string): string {
  const strong = /[!+]/.test(n);
  return `@${n.includes('^') ? (strong ? 'fatAccent' : 'fat') : strong ? 'accent' : 'ghost'} ${n.replace(/[!+^]/g, '')}`;
}
