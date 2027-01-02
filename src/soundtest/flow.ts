/**
 * 「戦闘の流れで聴く」：1回の攻撃で起きる音を、ゲームと同じ順番・間で続けて鳴らすための表（純粋なデータと関数）。
 * ゲームの間は src/ui/audio/cues.ts の cueTimeline と同じ（テストで確かめる）。新しい案の間は sfx-next.ts の NEXT_TIMING。
 */
export const FLOWS: readonly { name: string; cues: readonly string[] }[] = [
  { name: '素手 → 命中', cues: ['punch', 'hit'] },
  { name: '刃物 → 命中', cues: ['blade', 'hit'] },
  { name: '鈍器 → 命中', cues: ['blunt', 'hit'] },
  { name: '拳銃 → 命中', cues: ['pistol', 'hit'] },
  { name: '散弾銃 → 命中', cues: ['shotgun', 'hit'] },
  { name: '鈍器 → クリティカル', cues: ['blunt', 'critical'] },
  { name: '命中 → 反撃を受ける', cues: ['blade', 'hit', 'damage'] },
  { name: '失敗 → 反撃を受ける', cues: ['miss', 'damage'] },
  { name: '命中 → 敵撃破', cues: ['blade', 'hit', 'kill'] },
  { name: 'クリティカル → とどめ', cues: ['blunt', 'critical', 'lastFall'] },
];

/** ゲームの今の、次の音までの間（ミリ秒） */
const GAME_TIMING: Readonly<Record<string, number>> = { punch: 170, blade: 230, blunt: 260, pistol: 420, shotgun: 780, hit: 240, critical: 470, miss: 370, kill: 480, damage: 370, lastFall: 1170 };

/** それぞれの音を、いつ鳴らすか（ミリ秒）。timing にない音は、ゲームの今の間 */
export function flowTimes(cues: readonly string[], timing: Readonly<Record<string, number>> = {}): { id: string; at: number }[] {
  let at = 0;
  return cues.map((id) => {
    const now = at;
    at += timing[id] ?? GAME_TIMING[id] ?? 0;
    return { id, at: now };
  });
}
