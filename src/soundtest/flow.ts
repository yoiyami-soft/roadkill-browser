/**
 * 「流れで聴く」：1回の操作で起きる音を、ゲームと同じ順番・間で続けて鳴らすための表（純粋なデータと関数）。
 * ゲームの間は src/ui/audio/cues.ts の cueTimeline と同じ（テストで確かめる）。新しい案の間は sfx-next.ts の NEXT_TIMING。
 */
export interface Flow {
  group: '戦闘' | '探索・出来事';
  name: string;
  cues: readonly string[];
}

const fight = (name: string, ...cues: string[]): Flow => ({ group: '戦闘', name, cues });
const walk = (name: string, ...cues: string[]): Flow => ({ group: '探索・出来事', name, cues });

export const FLOWS: readonly Flow[] = [
  fight('素手 → 命中', 'punch', 'hit'),
  fight('刃物 → 命中', 'blade', 'hit'),
  fight('鈍器 → 命中', 'blunt', 'hit'),
  fight('拳銃 → 命中', 'pistol', 'hit'),
  fight('散弾銃 → 命中', 'shotgun', 'hit'),
  fight('鈍器 → クリティカル', 'blunt', 'critical'),
  fight('命中 → 反撃を受ける', 'blade', 'hit', 'damage'),
  fight('失敗 → 反撃を受ける', 'miss', 'damage'),
  fight('命中 → 敵撃破', 'blade', 'hit', 'kill'),
  fight('クリティカル → とどめ', 'blunt', 'critical', 'lastFall'),
  fight('攻撃が当たる → 敵が去る', 'blade', 'hit', 'battleEnd'),
  walk('歩く → 物を見つける', 'step', 'found'),
  walk('物を見つける → 絶望が増す', 'found', 'despairUp'),
  walk('噛まれる → 感染が進む', 'damage', 'infection'),
  walk('仲間が加わる → 街へ出る', 'recruit', 'door'),
  walk('部品を手に入れる → 活路をひらく', 'itemGet', 'questDone'),
  walk('拠点へ帰る → 物を使う', 'door', 'itemUse'),
];

/** ゲームの今の、次の音までの間（ミリ秒） */
const GAME_TIMING: Readonly<Record<string, number>> = { punch: 170, blade: 230, blunt: 260, pistol: 420, shotgun: 780, hit: 240, critical: 470, miss: 370, kill: 480, damage: 370, lastFall: 1170, step: 230, door: 1040, found: 540, infection: 970, despairUp: 1070, questDone: 1170, recruit: 1140, itemGet: 740 };

/** それぞれの音を、いつ鳴らすか（ミリ秒）。timing にない音は、ゲームの今の間 */
export function flowTimes(cues: readonly string[], timing: Readonly<Record<string, number>> = {}): { id: string; at: number }[] {
  let at = 0;
  return cues.map((id) => {
    const now = at;
    at += timing[id] ?? GAME_TIMING[id] ?? 0;
    return { id, at: now };
  });
}
