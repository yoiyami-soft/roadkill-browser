/**
 * 効果音の新しい案（ディレクターの試聴待ち。ゲームではまだ鳴らない）を置くところと、idから効果音を探す関数。
 * 案があるときは LIST に入れると、試聴ページに「新しい案」の組が出る。ない音は、ゲームの音のまま。
 */
import type { SfxData } from '../driver';
import { hold, ramp, stretch } from './macros';
import { fx, SFX } from './sfx';
import { EXPLORE_NEXT, EXPLORE_TIMING } from './sfx-next-explore';
import { UI_NEXT, UI_TIMING } from './sfx-next-ui';
import { earlierSfx } from './sfx-v1';
import { SFX_V2, V2_PREFIX } from './sfx-v2';

const fade = (from: number, frames: number): number[] => ramp(from, 0, frames);

/**
 * 芯になる低い音（三角波）：高いところから frames コマで落ちて、ぷつりと切れる。
 * BGMはゲームボーイ風の別の音源で鳴るので、三角波を使っても曲の低音は消えない。
 */
const core = (drop: number, frames: number) => ({ vol: hold(...stretch([15], frames), 0), arp: hold(...ramp(0, -drop, frames)) });

/**
 * 戦闘の13種の案（2027-01-02）：RPGの戦闘らしい手ごたえ。
 *   ・「振る → 一瞬の静けさ → 当たる → 余韻」。静けさ（1コマ）で、当たりを大きく感じさせる
 *   ・当たりは4つの層：はじける頭（ノイズ）・太い胴（録音）・落ちる音（パルス2）・低い芯（三角波）
 *   ・命中 ＜ クリティカル ＜ とどめ の順に、長く重くする。自分が受けた音は、小刻みにゆれる形にして聞き分ける
 *   ・金属的な短い周期のノイズと、上がる「ピッ」は使わない（ホラーの暗さは保つ）
 */
const LIST: readonly SfxData[] = [
  fx('punch', '素手攻撃', 5, '「ブッ」と踏みこんで振り、「ドッ」と拳がめりこむ', {
    air: { vol: hold(5, 9, 0), arp: hold(-2, 0) },
    smack: { vol: hold(13, 9, 6, 7, 4, 2, 1, 0), arp: hold(4, 2, -1, 0, -3, -4) },
    pop: { vol: hold(10, 8, 6, 4, 2, 1, 0), duty: hold(2), arp: hold(0, -5, -10, -15, -19, -22) },
    core: core(22, 6),
  }, { p2: 'r:3 @pop e4:11', tri: 'r:3 @core g3:11', noise: '@air n8:3 @smack n9:11', dpcm: 'r:3 $thwack:11' }),
  fx('blade', '刃物攻撃', 5, '「シュバッ」と大きく振りぬき、「ズシャッ」と切り裂く', {
    swish: { vol: hold(4, 8, 13, 15, 0), arp: hold(-4, -2, 0, 2) },
    cut: { vol: hold(15, 13, 8, 12, 7, 10, 5, 7, 3, 4, 2, 1, 0), arp: hold(2, 1, -1, 1, -2, 0, -3, -1, -4, -4) },
    edge: { vol: hold(9, 8, 6, 4, 2, 1, 0), duty: hold(1), arp: hold(0, -4, -9, -14, -18, -21) },
    core: core(19, 5),
  }, { p2: 'r:5 @edge b4:14', tri: 'r:5 @core e3:14', noise: '@swish n11:5 @cut n12:14', dpcm: 'r:5 $gash:14' }),
  fx('blunt', '鈍器攻撃', 5, '「ブォン」と重く振り、「ゴガッ」と骨まで響く', {
    air: { vol: hold(3, 6, 9, 12, 11, 0), arp: hold(-3, -2, -1, 0, 1) },
    slam: { vol: hold(14, 11, 8, 5, 9, 7, 4, 5, 3, 2, 1, 0), arp: hold(5, 3, 0, -2, 1, -1, -3, -2, -4) },
    knock: { vol: hold(8, 7, 6, 4, 3, 2, 1, 0), duty: hold(2), arp: hold(0, -3, -7, -11, -14, -17, -19) },
    core: core(24, 9),
  }, { p2: 'r:6 @knock b3:16', tri: 'r:6 @core g3:16', noise: '@air n6:6 @slam n8:16', dpcm: 'r:6 $smash:16' }),
  fx('pistol', '拳銃', 6, '「ダァンッ」と腹に来る破裂。夜の街に短くこだまする', {
    shot: { vol: hold(15, 15, 13, 10, 8, 7, 6, 5, 4, 0, 7, 5, 4, 3, 3, 2, 2, 1, 1, 0), arp: hold(1, 1, 0, -2, -4, -5, -5, -6, -7, -7, -5, -6, -7) },
    crack: { vol: hold(11, 10, 8, 5, 3, 1, 0), duty: hold(2), arp: hold(0, -7, -14, -21, -27, -31) },
    core: core(26, 8),
  }, { p2: '@crack g5:21', tri: '@core c4:21', noise: '@shot n13:21', dpcm: '$blast:21' }),
  fx('shotgun', '散弾銃', 6, '「ドゴォンッ」と空気ごと吹きとばし、「ジャ・ゴンッ」と次の弾を送る', {
    shot: { vol: hold(...stretch([15], 4), 13, 11, 13, 10, 11, 8, 9, ...fade(7, 17)), arp: hold(2, 1, 0, -1, -2, -4, -2, -5, -3, -6, -5, -7) },
    boom: { vol: hold(15, 15, 13, 11, 9, 7, 5, 3, 2, 0), duty: hold(2), arp: hold(0, -6, -12, -17, -21, -24, -26) },
    pump: { vol: hold(13, 8, 4, 2, 0), arp: hold(1, 0, -1) },
    clack: { vol: hold(12, 8, 4, 1, 0), duty: hold(2), arp: hold(0, -4, -7) },
    core: core(28, 13),
    bolt: core(10, 3),
  }, { p2: '@boom d5:28 r:6 @clack e3:8', tri: '@core d4:28 r:6 @bolt c3:8', noise: '@shot n12:28 @pump n9:6 n7:8', dpcm: '$smash:28 $iron:6 $rap:8' }),
  fx('hit', '攻撃命中', 5, '「ズガッ」と食いこみ、相手の体がぐらつく', {
    burst: { vol: hold(14, 13, 9, 4, 12, 8, 4, 7, 4, 2, 3, 2, 1, 0), arp: hold(3, 3, 0, -2, 1, -1, -4, -1, -4, -5) },
    drop: { vol: hold(8, 7, 6, 3, 6, 5, 4, 3, 2, 1, 0), duty: hold(2), arp: hold(0, -5, -10, -14, -8, -13, -17, -20, -22) },
    core: core(24, 9),
  }, { p2: '@drop g4:19', tri: '@core a3:19', noise: '@burst n10:19', dpcm: '$smash:19' }),
  fx('miss', '攻撃失敗', 5, '「ブゥンッ」と、力をこめた一振りが空を切る', {
    air: { vol: hold(3, 6, 10, 14, 15, 12, 8, 5, 3, 2, 1, 0), arp: hold(-4, -3, -1, 1, 2, 1, -1, -2, -3, -4) },
    body: { vol: hold(0, 2, 5, 8, 7, 4, 2, 0), duty: hold(0), arp: hold(0, 2, 4, 5, 3, 0, -3) },
  }, { p2: '@body g2:15', noise: '@air n7:15' }),
  fx('critical', 'クリティカル', 7, '空気が吸いこまれ、一瞬の静けさ →「ズ、ガァンッ」と2段で砕ける。濁った余韻が長く残る', {
    draw: { vol: hold(2, 5, 9, 12, 0), arp: hold(-4, -2, 0, 2) },
    split: { vol: hold(15, 15, 12, 9), duty: hold(1), arp: hold(0, -7, -14, -20) },
    gnarl: { vol: hold(15, 15, 13, 12, 11, 10, 9, 8, 7, 6, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0), duty: hold(2, 1), arp: hold(12, 6, 0, 6, 1, 0, 6, 1, 0, 5, 0, -1, 5, 0, -1, 4, -1, -2) },
    crack: { vol: hold(15, 15, 12, 6), arp: hold(1, 1, 0, -3) },
    crush: { vol: hold(15, 15, 13, 9, 13, 10, 7, 10, 7, 5, 7, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0), arp: hold(3, 3, 1, -1, 2, 0, -2, 0, -2, -4, -2, -5, -5, -6) },
    core: core(16, 4),
    deep: core(26, 15),
  }, { p2: 'r:5 @split c5:4 @gnarl a2:27', tri: 'r:5 @core c4:4 @deep c4:27', noise: '@draw n9:5 @crack n13:4 @crush n11:27', dpcm: 'r:5 $thwack:4 $quake:27' }),
  fx('damage', '被ダメージ', 7, '「ガッ、ガ、ガ…」と視界がゆれるような、こちらが受けた衝撃', {
    hurt: { vol: hold(13, 12, 9, 2, 11, 9, 6, 2, 8, 6, 4, 1, 5, 3, 1, 0), duty: hold(1), arp: hold(0, -2, -4, -4, -5, -7, -9, -9, -10, -12, -14, -14, -15, -17, -19) },
    crunch: { vol: hold(15, 12, 7, 2, 12, 8, 4, 1, 8, 5, 3, 1, 4, 2, 1, 0), arp: hold(4, 2, -1, -4, 2, 0, -3, -4, 0, -2, -4, -5, -2, -4) },
    core: { vol: hold(15, 15, 15, 0, 15, 15, 15, 0, 15, 15, 0), arp: hold(0, -6, -12, -12, -5, -10, -15, -15, -10, -16) },
  }, { p2: '@hurt d4:22', tri: '@core e3:22', noise: '@crunch n9:22', dpcm: '$smash:22' }),
  fx('dodge', '回避', 5, '「ザッ」と床を蹴り、相手の一撃がすぐ横を「ブンッ」とかすめる', {
    kick: { vol: hold(13, 8, 4, 0), arp: hold(1, -1, -3) },
    foot: { vol: hold(12, 8, 4, 0), duty: hold(2), arp: hold(0, -5, -10) },
    pass: { vol: hold(3, 7, 12, 13, 9, 6, 4, 2, 1, 0), arp: hold(-2, 0, 2, 1, -1, -2, -3, -4) },
  }, { p2: '@foot e3:14', noise: '@kick n7:4 @pass n9:10' }),
  fx('kill', '敵撃破', 5, '決まった一撃のあと、「ズ、ズ、ズン…」とくずれ落ちる', {
    fall: { vol: hold(14, 12, 9, 4, 12, 10, 7, 3, 10, 8, 6, 3, ...fade(9, 16)), duty: hold(2), arp: hold(0, -2, -4, -4, -4, -6, -8, -8, -9, -11, -13, -13, -15, -17, -18, -19, -20, -21, -22, -23, -24) },
    dust: { vol: hold(14, 11, 6, 2, 11, 8, 5, 2, 9, 7, 4, 2, 13, 10, 8, 6, 5, 4, 3, 3, 2, 2, 1, 1, 0), arp: hold(3, 1, 0, 0, 2, 0, -1, -1, 1, -1, -2, -2, -1, -2, -3, -4) },
    thud: { vol: hold(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...stretch([15], 10), 0), arp: hold(...stretch([0], 12), ...ramp(0, -20, 10)) },
  }, { p2: '@fall e4:32', tri: '@thud e3:32', noise: '@dust n7:32', dpcm: '$thwack:12 $smash:20' }),
  fx('lastFall', 'とどめ（最後の敵が倒れる）', 6, '「ズ、ガァンッ」と止めの一撃 → 長く沈むうなり →「ズシン」と倒れて、静かになる', {
    blow: { vol: hold(15, 15, 13, 7, 14, 10, 7, 9, 6, 4, 5, 3, 2, 2, 1, 1, 0), arp: hold(3, 3, 1, -2, 2, 0, -2, 0, -3, -5) },
    sink: { vol: hold(15, 14, 13, 12, 11, 11, 10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0), duty: hold(2, 2, 1), arp: hold(12, 6, 0, 6, 0, -1, 5, -1, -2, 4, -2, -3, 3, -3, -4, 2, -4, -5, 1, -5, -6, 0, -6, -7) },
    dust: { vol: hold(13, 10, 8, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 0), arp: hold(1, 0, -1, -1, -2) },
    core: core(26, 14),
    land: core(14, 12),
  }, { p2: '@sink a2:66', tri: '@core c4:32 @land g2:34', noise: '@blow n11:32 @dust n5:34', dpcm: '$quake:32 $slam:34' }),
  fx('molotov', '火炎瓶', 5, '瓶が「ガシャッ」と砕け、「ボォンッ」と火がふくれ上がって燃えさかる', {
    smash: { vol: hold(15, 10, 13, 8, 11, 6, 3, 0), arp: hold(1, 0, 2, -1, 1, -1, -2) },
    fire: { vol: hold(15, 15, 14, 13, 12, 12, 11, ...stretch([11, 9, 12, 8, 10, 7], 3), ...fade(9, 28)), arp: hold(2, 1, 0, 0, -1, -1, 0, ...stretch([1, 0, -1, 0, 1, -1], 3), ...ramp(0, -3, 24)) },
    boom: { vol: hold(15, 14, 12, 10, 8, 7, 5, 4, 3, 2, 1, 0), duty: hold(2), arp: hold(...ramp(0, -19, 11)) },
    core: core(22, 14),
  }, { p2: 'r:8 @boom a3:54', tri: 'r:8 @core a3:54', noise: '@smash n10:8 @fire n5:54', dpcm: '$gash:8 $smash:10 $roar:44' }),
];

/** 案を鳴らすときの、次の音までの間（ミリ秒）。ここにない音は、ゲームの今の間（cues.ts）のまま。ゲームに入れるときに写す */
export const NEXT_TIMING: Readonly<Record<string, number>> = {
  punch: 130, blade: 170, blunt: 190, pistol: 390, shotgun: 750, ...EXPLORE_TIMING, ...UI_TIMING, hit: 330, critical: 650, miss: 270, kill: 580, damage: 410, dodge: 250, lastFall: 1150, molotov: 560,
};

/** 戦闘の案 */
export const COMBAT_NEXT: Record<string, SfxData> = Object.fromEntries(LIST.map((s) => [s.id, s]));
/** 新しい案のすべて（戦闘と、探索・出来事と、画面の操作） */
export const SFX_NEXT: Record<string, SfxData> = { ...COMBAT_NEXT, ...EXPLORE_NEXT, ...UI_NEXT };

export const NEXT_PREFIX = 'new_';

const from = (list: Record<string, SfxData>, prefix: string, id: string): SfxData | undefined => (id.startsWith(prefix) ? list[id.slice(prefix.length)] : undefined);

/** 鳴らす効果音を探す：ふつうの id はゲームの音、「v1_」「v2_」は前の音、「new_」は新しい案 */
export function findSfx(id: string): SfxData | undefined {
  return SFX[id] ?? earlierSfx(id) ?? from(SFX_V2, V2_PREFIX, id) ?? from(SFX_NEXT, NEXT_PREFIX, id);
}
