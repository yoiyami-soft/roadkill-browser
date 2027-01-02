import { CONTENT } from '../core/content';
import type { RunState } from '../core/types';
import { GAME_VERSION, PHASE } from '../core/version';
import { LEVEL_MAX } from './audio/output';
import { setRain } from './audio/ambience';
import { playMusic } from './audio/music';
import { FX_LABEL, type FxLevel, JUMP_LABEL, saveSettings, settings } from './settings';
import { sfx } from './audio/sound';
import { exportRun, type LoadResult, pickImportFile, saveRun } from './store';
import { ask } from './ask';
import { openHelp } from './help';
import { markTutorialAsked, tutorialAsked } from './hints';
import { IGNORED_KEYS } from './boot';
import { saveCard } from './saveCard';
import { artReady, bustReady, closeFaceUrl, HAS_TITLE_IMAGE, titleImage } from './art/images';
import { TitleScene } from './titleScene';

interface MenuItem {
  id: string;
  label: string;
  enabled: () => boolean;
  run: () => void;
  /** 左右キーで値を変えられる項目（音量） */
  adjust?: (delta: number) => void;
  /** 横に2つ並べる項目 */
  half?: boolean;
}

/** 「PRESS ANY BUTTON」を押した2回目のタップで、出たばかりのメニューを押さないようにする（ミリ秒） */
const TAP_GUARD = 350;

/** 音量の表示：■■■□□。0は「なし」 */
function levelText(level: number): string {
  return level === 0 ? 'なし' : '■'.repeat(level) + '□'.repeat(LEVEL_MAX - level);
}

/** タイトル画面。背景はCanvas、文字とメニューはDOM（可読性とキーボード操作のため）。 */
export function mountTitle(
  root: HTMLElement,
  opts: { loaded: LoadResult; /** メニューの前に「PRESS ANY BUTTON」を出す（GDD C123） */ gated: boolean; onNew: () => void; onContinue: (s: RunState) => void; onRecords: () => void; onTutorial: () => void; /** 一度も遊んでいない人か（チュートリアルを1回だけすすめる） */ suggest: boolean },
  signal: AbortSignal,
): void {
  const saved = opts.loaded.run;
  root.innerHTML = `
    <main class="screen title-screen${opts.gated ? ' gated' : ''}">
      <div class="scene-frame">
        <canvas class="scene" aria-hidden="true"></canvas>
        <div class="logo${HAS_TITLE_IMAGE ? ' visually-hidden' : ''}">
          <h1 class="logo-main">ROADKILL</h1>
          <p class="logo-sub">-狂人街-</p>
        </div>
      </div>
      <div class="title-body">
      ${opts.gated ? '<button type="button" class="press-any" aria-label="何かボタンを押すと始まる"><span lang="en">PRESS ANY BUTTON</span></button>' : ''}
      <div class="window menu-window">
        <h2 class="menu-head" hidden>オプション</h2>
        <ul class="menu" role="menu" aria-label="タイトルメニュー"></ul>
      </div>
      <div class="window message-window" hidden>
        <p class="message" aria-live="polite"></p>
        <span class="message-next" aria-hidden="true">▼</span>
      </div>
      </div>
      <footer class="title-footer">
        <span>v${GAME_VERSION} ${PHASE}</span>
        <span>© 2026 ROADKILL PROJECT</span>
      </footer>
    </main>
  `;

  const canvas = root.querySelector<HTMLCanvasElement>('canvas.scene');
  const menuEl = root.querySelector<HTMLUListElement>('ul.menu');
  const headEl = root.querySelector<HTMLHeadingElement>('.menu-head');
  const screenEl = root.querySelector<HTMLElement>('.title-screen');
  const messageWin = root.querySelector<HTMLDivElement>('.message-window');
  const messageEl = root.querySelector<HTMLParagraphElement>('.message');
  if (!canvas || !menuEl || !headEl || !screenEl || !messageWin || !messageEl) throw new Error('タイトル画面の要素が見つかりません');

  // 背景のアニメーション
  const scene = new TitleScene(canvas);
  // タイトルの絵が読めたら描き直す。読めなかったら、文字の題字を出す
  void artReady.then(() => {
    if (signal.aborted) return;
    if (!titleImage()) root.querySelector('.logo')?.classList.remove('visually-hidden');
    scene.draw(0);
  });
  const start = performance.now();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    // 動きを減らす設定（OSの「アニメーション効果オフ」など）では静止画を1枚だけ描く
    scene.draw(0);
  } else {
    let lastFrame = Number.NaN;
    const loop = (now: number): void => {
      if (signal.aborted) return;
      // requestAnimationFrame の時刻は start より少し前になることがあるので0未満にしない
      const t = Math.max(0, (now - start) / 1000);
      const frame = Math.floor(t * 12);
      if (frame !== lastFrame) {
        scene.draw(t);
        lastFrame = frame;
      }
      requestAnimationFrame(loop);
    };
    scene.draw(0);
    requestAnimationFrame(loop);
  }

  // メッセージウィンドウ（保存についてのお知らせ）
  let typing: number | undefined;
  let fullText = '';
  const showMessage = (text: string): void => {
    fullText = text;
    messageEl.textContent = text;
    messageWin.hidden = false;
    menuEl.closest('.menu-window')?.setAttribute('hidden', '');
    messageWin.focus?.();
  };
  const advanceMessage = (): void => {
    if (typing !== undefined) {
      window.clearInterval(typing);
      typing = undefined;
      messageEl.textContent = fullText;
      return;
    }
    messageWin.hidden = true;
    menuEl.closest('.menu-window')?.removeAttribute('hidden');
    focusItem(cursor);
  };
  messageWin.addEventListener('click', advanceMessage);

  const NEXT_LEVEL: Record<FxLevel, FxLevel> = { full: 'weak', weak: 'off', off: 'full' };
  /** 設定を変えて保存し、表示を書き直す */
  const change = (fn: () => void) => (): void => {
    fn();
    saveSettings();
    render();
    focusItem(cursor);
  };
  /** 一度も遊んでいない人には、始める前に1回だけ、チュートリアルをすすめる（GDD C149） */
  const startNew = async (): Promise<void> => {
    if (!opts.suggest || tutorialAsked()) {
      opts.onNew();
      return;
    }
    markTutorialAsked();
    const yes = await ask(root, { title: 'はじめから', text: '先にチュートリアルを遊びますか？\n10分くらいで、遊び方が分かります。', yes: '先に遊ぶ', no: 'すぐ始める' }, signal);
    if (signal.aborted) return;
    if (yes) opts.onTutorial();
    else opts.onNew();
  };
  const mainItems: MenuItem[] = [
    {
      id: 'new',
      label: 'はじめから',
      enabled: () => true,
      run: () => {
        if (!saved) void startNew();
        else void ask(root, { title: 'はじめから', text: '保存してある続きは、消えます。\nはじめから遊びますか？', yes: '消してはじめる', no: 'やめる' }, signal).then((yes) => (yes ? opts.onNew() : focusItem(cursor)));
      },
    },
    { id: 'tutorial', label: 'チュートリアル', half: true, enabled: () => true, run: () => (markTutorialAsked(), opts.onTutorial()) },
    { id: 'help', label: 'ヘルプ', half: true, enabled: () => true, run: () => openHelp(root, CONTENT.text.help, 'basics', signal, () => focusItem(cursor)) },
    { id: 'records', label: '記録', half: true, enabled: () => true, run: () => opts.onRecords() },
    { id: 'options', label: 'オプション', half: true, enabled: () => true, run: () => showItems(optionItems, 0) },
  ];
  // 保存がないときは「つづきから」を出さない（はじめての人に、押せない項目を見せない）
  if (saved) mainItems.unshift({ id: 'continue', label: 'つづきから', enabled: () => true, run: () => opts.onContinue(saved) });
  /** 「オプション」の中。音量・演出・文字送り・保存の書き出しと読み込み */
  const optionItems: MenuItem[] = [
    {
      id: 'bgm',
      label: '',
      enabled: () => true,
      run: () => setVolume('bgm', settings.bgm >= LEVEL_MAX ? -LEVEL_MAX : 1),
      adjust: (d) => setVolume('bgm', d),
    },
    {
      id: 'sfx',
      label: '',
      enabled: () => true,
      run: () => setVolume('sfx', settings.sfx >= LEVEL_MAX ? -LEVEL_MAX : 1),
      adjust: (d) => setVolume('sfx', d),
    },
    { id: 'fx', label: '', enabled: () => true, run: change(() => (settings.fx = NEXT_LEVEL[settings.fx])) },
    { id: 'jump', label: '', enabled: () => settings.fx !== 'off', run: change(() => (settings.jump = NEXT_LEVEL[settings.jump])) },
    { id: 'shake', label: '', enabled: () => settings.fx !== 'off', run: change(() => (settings.shake = !settings.shake)) },
    { id: 'blink', label: '', enabled: () => settings.fx !== 'off', run: change(() => (settings.blink = !settings.blink)) },
    { id: 'dice', label: '', enabled: () => true, run: change(() => (settings.dice = !settings.dice)) },
    { id: 'text', label: '', enabled: () => true, run: change(() => (settings.fastText = !settings.fastText)) },
    {
      id: 'export',
      label: '書き出す',
      half: true,
      enabled: () => saved !== null,
      run: () => {
        if (!saved) return;
        exportRun(saved);
        showMessage(SAVE_NOTE);
      },
    },
    {
      id: 'import',
      label: '読み込む',
      half: true,
      enabled: () => true,
      run: () => {
        void pickImportFile().then(async (r) => {
          if (signal.aborted || !r) return;
          if ('error' in r) {
            sfx.cancel();
            showMessage(`読み込めませんでした。\n${r.error}`);
            return;
          }
          if (saved && !(await ask(root, { title: '読み込む', text: 'いまの保存は消えて、\n読み込んだ続きに置きかわります。', yes: '置きかえる', no: 'やめる' }, signal))) {
            focusItem(cursor);
            return;
          }
          if (signal.aborted) return;
          if (!(await saveRun(r.run))) {
            showMessage('保存に失敗しました。ブラウザの容量や設定を確認してください。');
            return;
          }
          opts.onContinue(r.run);
        });
      },
    },
    { id: 'back', label: 'もどる', enabled: () => true, run: () => closeOptions() },
  ];
  let items = mainItems;
  const showItems = (list: MenuItem[], at: number): void => {
    items = list;
    cursor = at;
    render();
    focusItem(cursor);
  };
  const closeOptions = (): void => showItems(mainItems, mainItems.findIndex((x) => x.id === 'options'));

  /** 音量を変える（端で止まる）。効果音は、変えた大きさで1回鳴らして聞かせる */
  function setVolume(kind: 'bgm' | 'sfx', delta: number): void {
    const next = Math.max(0, Math.min(LEVEL_MAX, settings[kind] + delta));
    if (next === settings[kind]) return;
    settings[kind] = next;
    saveSettings();
    render();
    focusItem(cursor);
    if (kind === 'sfx') sfx.decide();
  }

  let cursor = 0;
  const buttons: HTMLButtonElement[] = [];

  const labelOf = (item: MenuItem): string => {
    if (item.id === 'bgm') return `BGM：${levelText(settings.bgm)}`;
    if (item.id === 'sfx') return `効果音：${levelText(settings.sfx)}`;
    if (item.id === 'fx') return `演出ぜんたい：${FX_LABEL[settings.fx]}`;
    if (item.id === 'jump') return `驚かせる演出：${JUMP_LABEL[settings.jump]}`;
    if (item.id === 'shake') return `画面の揺れ：${settings.shake ? 'あり' : 'なし'}`;
    if (item.id === 'blink') return `点滅・反転：${settings.blink ? 'あり' : 'なし'}`;
    if (item.id === 'dice') return `サイコロ：${settings.dice ? '自分で振る' : '自動'}`;
    if (item.id === 'text') return `文字送り：${settings.fastText ? '一瞬' : 'ふつう'}`;
    return item.label;
  };

  /** 「つづきから」：顔・名前・レベル・日時・部品の数 */
  const fillCard = (btn: HTMLButtonElement, run: RunState): void => {
    const card = saveCard(run, CONTENT);
    btn.classList.add('save-card');
    const img = document.createElement('img');
    img.alt = '';
    const show = (): void => {
      const src = closeFaceUrl(card.characterId);
      if (src) img.src = src;
    };
    show();
    void Promise.all([artReady, bustReady(card.characterId)]).then(show);
    const text = document.createElement('span');
    for (const [cls, line] of [['sc-title', 'つづきから'], ['', card.who], ['', `${card.when}　${card.parts}`]]) {
      const row = document.createElement('span');
      if (cls) row.className = cls;
      row.textContent = line ?? '';
      text.appendChild(row);
    }
    btn.replaceChildren(img, text);
  };

  const render = (): void => {
    menuEl.innerHTML = '';
    const inOptions = items === optionItems;
    menuEl.setAttribute('aria-label', inOptions ? 'オプション' : 'タイトルメニュー');
    headEl.hidden = !inOptions;
    // オプションでは絵をしまって、項目を1画面に収める
    screenEl.classList.toggle('in-options', inOptions);
    buttons.length = 0;
    items.forEach((item, index) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'none');
      if (item.half) li.className = 'half';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'menuitem');
      btn.className = 'menu-item';
      btn.textContent = labelOf(item);
      if (item.id === 'continue' && saved) fillCard(btn, saved);
      if (item.id === 'records') btn.setAttribute('aria-label', '記録（図鑑・結末・解放）');
      if (item.id === 'export' || item.id === 'import') btn.setAttribute('aria-label', item.id === 'export' ? '保存をファイルに書き出す' : 'ファイルから保存を読み込む');
      if (item.id === 'bgm' || item.id === 'sfx') {
        btn.setAttribute('aria-label', `${item.id === 'bgm' ? 'BGM' : '効果音'}の音量 ${settings[item.id]}／${LEVEL_MAX}（左右キーで変える）`);
      }
      btn.disabled = !item.enabled();
      btn.setAttribute('aria-current', index === cursor ? 'true' : 'false');
      // mouseenter は、止まっているマウスの下に項目が出ただけでも起きるので使わない
      btn.addEventListener('mousemove', () => {
        if (!btn.disabled && cursor !== index) {
          cursor = index;
          updateCursor();
          sfx.move();
        }
      });
      btn.addEventListener('focus', () => {
        cursor = index;
        updateCursor();
      });
      btn.addEventListener('click', () => select(index));
      li.appendChild(btn);
      menuEl.appendChild(li);
      buttons.push(btn);
    });
    updateCursor();
  };

  const updateCursor = (): void => {
    buttons.forEach((b, i) => b.setAttribute('aria-current', i === cursor ? 'true' : 'false'));
  };

  const focusItem = (index: number): void => {
    buttons[index]?.focus({ preventScroll: true });
  };

  let openedAt = Number.NEGATIVE_INFINITY;
  const select = (index: number): void => {
    if (performance.now() - openedAt < TAP_GUARD) return;
    const item = items[index];
    if (!item || !item.enabled()) {
      sfx.cancel();
      return;
    }
    if (!item.adjust) sfx.decide();
    item.run();
  };

  const move = (delta: number): void => {
    const n = items.length;
    let next = cursor;
    for (let step = 0; step < n; step++) {
      next = (next + delta + n) % n;
      if (items[next]?.enabled()) break;
    }
    if (next !== cursor) {
      cursor = next;
      updateCursor();
      focusItem(cursor);
      sfx.move();
    }
  };

  /** 上下：横に並んだ2つは、1段として動く */
  const moveRow = (d: number): void => {
    const pair = items[cursor]?.half && items[cursor + d]?.half && items[cursor + d]?.enabled();
    move(pair ? d * 2 : d);
  };

  window.addEventListener('keydown', (e) => {
    if (signal.aborted || pressEl) return;
    if (!messageWin.hidden) {
      if (['Enter', ' ', 'z', 'Z', 'Escape', 'x', 'X'].includes(e.key)) {
        e.preventDefault();
        advanceMessage();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        e.preventDefault();
        moveRow(-1);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        e.preventDefault();
        moveRow(1);
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'a':
      case 'A':
      case 'd':
      case 'D': {
        const item = items[cursor];
        const d = /^(ArrowLeft|a)$/i.test(e.key) ? -1 : 1;
        e.preventDefault();
        if (item?.adjust) item.adjust(d);
        else if (item?.half && items[cursor + d]?.half) move(d);
        break;
      }
      case 'Escape':
      case 'x':
      case 'X':
        if (items !== optionItems) break;
        e.preventDefault();
        sfx.cancel();
        closeOptions();
        break;
      case 'z':
      case 'Z':
        e.preventDefault();
        select(cursor);
        break;
      case 'Enter':
      case ' ':
        // ボタンにフォーカスがあるときはボタン自身のクリックに任せる（二重決定を防ぐ）
        if (!(document.activeElement instanceof HTMLButtonElement)) {
          e.preventDefault();
          select(cursor);
        }
        break;
    }
  }, { signal });

  /** メニューを出す。保存についてのお知らせがあれば、先に見せる */
  const openMenu = (): void => {
    focusItem(cursor);
    if (opts.loaded.fromBackup) showMessage('保存データが壊れていたため、1つ前の保存から戻しました。');
    else if (opts.loaded.problem) showMessage(`保存データを読めませんでした。\n${opts.loaded.problem}`);
  };

  // PRESS ANY BUTTON：どこを押しても、どのキーでも進む
  let pressEl = root.querySelector<HTMLButtonElement>('.press-any');
  const pass = (): void => {
    if (!pressEl) return;
    pressEl.remove();
    pressEl = null;
    openedAt = performance.now();
    screenEl.classList.remove('gated');
    sfx.decide();
    openMenu();
  };
  if (pressEl) {
    if (settings.fx === 'off' || !settings.blink) pressEl.classList.add('still');
    const gate = new AbortController();
    signal.addEventListener('abort', () => gate.abort(), { signal: gate.signal });
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void): void => window.addEventListener(type, fn, { signal: gate.signal });
    const done = (): void => {
      gate.abort();
      pass();
    };
    on('click', done);
    // キーは、押して離したところで進む（押しっぱなしのキーが、メニューの「決定」にならないように）
    let held: string | null = null;
    on('keydown', (e) => {
      if (IGNORED_KEYS.has(e.key) || /^F\d+$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) held = e.key;
    });
    on('keyup', (e) => {
      if (held === null || held !== e.key) return;
      e.preventDefault();
      done();
    });
  }

  render();
  if (pressEl) pressEl.focus({ preventScroll: true });
  else openMenu();
  playMusic('title');
  setRain('off');
}

const SAVE_NOTE =
  'この周の保存を、ファイルに書き出しました。\n保存はこのブラウザの中にあり、ブラウザのデータを消すと一緒に消えます。大事な周は、書き出したファイルを「読み込む」で戻せます。';
