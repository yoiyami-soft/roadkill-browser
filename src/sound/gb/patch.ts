/**
 * ゲームボーイの音源を、決まった細かさ（tick）で直接動かす曲の形。純粋なデータと関数だけ。
 * ディレクターがゲームボーイ用に作った曲（GBS）を、もとの音色・音量・すべり落ちる太鼓のまま鳴らすために使う。
 * 行の進み方・くり返し・速さは、ふつうの曲と同じく SongData の speed と rows が決める。
 */
import type { Duty } from '../apu';
import type { Envelope, WaveLevel } from './apu';

/** 行の頭から tick 後に、そのチャンネルへ書きこむこと */
export interface PatchEvent {
  tick: number;
  /** 音の高さ（MIDIの音番号）。パルス2は絶望値のゆらぎがかかる */
  midi?: number;
  /** 音の高さ（11ビットの値をそのまま）。太鼓のすべり落ちる音に使う */
  x?: number;
  duty?: Duty;
  /** これがあると、その音量から鳴らし直す（パルス波・ノイズ） */
  env?: Envelope;
  /** 波形メモリの音量 */
  level?: WaveLevel;
  /** ノイズの進む速さ（クロック数） */
  clock?: number;
  /** 音を切る */
  off?: true;
}

export type PatchChannel = 'p1' | 'p2' | 'tri' | 'noise';
export const PATCH_CHANNELS: readonly PatchChannel[] = ['p1', 'p2', 'tri', 'noise'];

export interface GbPatch {
  /** 1秒あたりの tick 数 */
  tickHz: number;
  /** 波形メモリの中身（4ビット×32個） */
  wave: readonly number[];
  /** 1行ごとに鳴らすこと。空の行は、前の音のまま */
  rows: Record<PatchChannel, readonly (readonly PatchEvent[])[]>;
}
