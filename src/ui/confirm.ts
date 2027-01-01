/**
 * 決定の押しすぎを止める（純粋な関数。GDD C152）。
 * 文章を読み進める「次へ」の連打が、次の画面の選択肢を選んでしまわないようにする。時刻は呼ぶ側がわたす。
 */

/** 選ぶ画面に変わってから、決定を受け付けるまでの間（ミリ秒）。そのあいだに押されたら、そこから数え直す */
export const CONFIRM_QUIET = 350;

const CONFIRM_KEYS: ReadonlySet<string> = new Set(['Enter', ' ', 'z', 'Z']);

/** 押しっぱなしで続けて届いた、決定のキーか（決定として数えない） */
export const heldConfirm = (e: { key: string; repeat: boolean }): boolean => e.repeat && CONFIRM_KEYS.has(e.key);

export interface ConfirmGuard {
  /** 選ぶ画面に変わった */
  arm(now: number): void;
  /** 自分で選んだ（矢印で動かした・部屋を替えた）か、読む画面になった。すぐに決定できる */
  clear(): void;
  /** この決定を止めるか。止めた時は、そこから数え直す */
  blocks(now: number): boolean;
  /** 選ぶ画面に変わってから、まだ何も選んでいないか（文が出ている途中の決定は、文を出し切るだけにする） */
  fresh(): boolean;
}

export function confirmGuard(): ConfirmGuard {
  let until: number | null = null;
  return {
    arm: (now) => (until = now + CONFIRM_QUIET),
    clear: () => (until = null),
    blocks: (now) => {
      if (until === null || now >= until) return false;
      until = now + CONFIRM_QUIET;
      return true;
    },
    fresh: () => until !== null,
  };
}

/** いまの画面：read＝読んで「次へ」を押すだけ、free＝いつでも選べる、ほか＝やり直せない選択（場面や回ごとの名前） */
export type Screen = 'read' | 'free' | `pick:${string}`;

/** 画面が変わった時に、決定を少し待つか。読む画面のあとと、新しい選択が出た時 */
export const needsPause = (before: Screen, after: Screen): boolean => after !== 'read' && (before === 'read' || (after !== 'free' && after !== before));
