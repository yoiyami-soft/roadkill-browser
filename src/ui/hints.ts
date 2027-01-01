/** 一度使ってもらえば、もう出さなくていい案内の記録（ゲームの保存とは別）。上の欄の「詳細」と、チュートリアルのすすめ */
const done = (key: string): boolean => {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
const mark = (key: string): void => {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // 覚えられなくても遊べる（次に開いたときも、同じ案内を出す）
  }
};

const HUD = 'roadkill.hints.hud.v1';
export const hudHintDone = (): boolean => done(HUD);
export const markHudHint = (): void => mark(HUD);

/** チュートリアルを、もうすすめたか（自分で始めた時も、記録する） */
const TUTORIAL = 'roadkill.hints.tutorial.v1';
export const tutorialAsked = (): boolean => done(TUTORIAL);
export const markTutorialAsked = (): void => mark(TUTORIAL);
