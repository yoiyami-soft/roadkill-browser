// 予備の文字（M+ にない字が出たときだけ読み込まれる）
import '@fontsource/dotgothic16/japanese-400.css';
import './style.css';
import { CONTENT, TUTORIAL } from './core/content';
import { newRun, newTutorial } from './core/engine';
import { carryOf, emptyMeta, type MetaState, mergeRun } from './core/meta';
import type { RunState } from './core/types';
import { installAudio } from './ui/audio/output';
import { mountBoot } from './ui/boot';
import { mountGame } from './ui/game';
import { mountRecords } from './ui/records';
import { mountSelect } from './ui/select';
import { clearRun, forgetOldSave, loadMeta, loadRun, saveMeta, saveRun } from './ui/store';
import { mountTitle } from './ui/title';

const root = document.getElementById('app');
if (!root) throw new Error('#app が見つかりません');
const app = root;

// 画面を切り替えるたびに、前の画面のキー操作やアニメーションを止める
let screen = new AbortController();
const next = (): AbortSignal => {
  screen.abort();
  screen = new AbortController();
  window.scrollTo(0, 0);
  return screen.signal;
};

/** 新しいランのシード（ロジックではなく画面側で決める） */
function freshSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] ?? 1;
}

/** 周回の記録（図鑑・断片・解放）。起動時に読み、ランが進むたびにまとめて保存する */
let meta: MetaState = emptyMeta();
const metaReady = loadMeta().then((m) => {
  meta = m;
});

/** ランの進行を周回の記録にまとめる。新しく解放されたキャラのidを返す */
function recordProgress(run: RunState): string[] {
  const r = mergeRun(meta, run, CONTENT);
  if (JSON.stringify(r.meta) !== JSON.stringify(meta)) {
    meta = r.meta;
    void saveMeta(meta);
  }
  return r.newlyUnlocked;
}

/** 「PRESS ANY BUTTON」は、開いたときに1回だけ（途中でタイトルに戻ったときは、すぐメニューを出す） */
let gate = true;
function showTitle(): void {
  const signal = next();
  const gated = gate;
  gate = false;
  void Promise.all([loadRun(), metaReady]).then(([loaded]) => {
    if (!signal.aborted) mountTitle(app, { loaded, gated, onNew: showSelect, onContinue: showGame, onRecords: showRecords, onTutorial: showTutorial, suggest: meta.runs === 0 && !loaded.run && !loaded.problem }, signal);
  });
}

function showRecords(): void {
  mountRecords(app, { meta, onBack: showTitle }, next());
}

function showSelect(): void {
  mountSelect(
    app,
    {
      meta,
      onStart: (characterId, traitSetId) => {
        const s = newRun(CONTENT, characterId, traitSetId, freshSeed(), carryOf(meta));
        void clearRun()
          .then(() => saveRun(s))
          .then(() => showGame(s));
      },
      onBack: showTitle,
    },
    next(),
  );
}

function showGame(s: RunState): void {
  mountGame(app, s, () => showTitle(), next(), recordProgress);
}

/** チュートリアル（GDD C149）。保存も、周回の記録もしない */
function showTutorial(): void {
  mountGame(app, newTutorial(TUTORIAL), (start) => (start ? showSelect() : showTitle()), next(), undefined, TUTORIAL);
}

installAudio();
forgetOldSave();
// 起動画面は、開いたときに1回だけ（途中でタイトルに戻ったときは出さない）
mountBoot(app, freshSeed(), showTitle, next());
