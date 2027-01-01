/** キャラクター選択（GDD 5.2・5.3・C150）。キャラを選び、特性セットを1つ選ぶ。1画面に収める */
import { CONTENT } from '../core/content';
import { isUnlocked, type MetaState, unlockProgress } from '../core/meta';
import { STATS } from '../core/types';
import { artReady, bustReady, bustUrl, closeFaceUrl, faceUrl } from './art/images';
import { setRain } from './audio/ambience';
import { playMusic } from './audio/music';
import { confirmGuard, heldConfirm } from './confirm';
import { sfx } from './audio/sound';
import { esc, kanaHtml, profileHtml, quoteHtml, traitText } from './profile';
import { STAT_NAME } from './tiles';

export function mountSelect(
  root: HTMLElement,
  opts: { meta: MetaState; onStart: (characterId: string, traitSetId: string) => void; onBack: () => void },
  signal: AbortSignal,
): void {
  const chars = CONTENT.characters.filter((ch) => ch.available);
  playMusic('title');
  setRain('off');
  let ci = 0;
  let si = 0;
  // タイトルで続けて押した分で、そのまま始まらないように（GDD C152）
  const guard = confirmGuard();
  guard.arm(performance.now());
  /** 背の低い画面で、特性の代わりに生い立ちを出しているか（高い画面では、いつも両方出る） */
  let past = false;

  root.innerHTML = `
    <main class="screen select-screen pick-screen">
      <h2 class="pk-title">だれで逃げる？<small>能力値は1〜10。ふつうの大人は5</small></h2>
      <div class="pk-faces" role="tablist" style="--n: ${chars.length}"></div>
      <section class="window pk-card"></section>
      <section class="pk-stats"></section>
      <section class="pk-sets"></section>
      <section class="window pk-past"></section>
      <div class="pk-foot"></div>
    </main>`;
  const screen = root.querySelector<HTMLElement>('.pick-screen');
  const part = (cls: string): HTMLElement => {
    const el = root.querySelector<HTMLElement>(`.${cls}`);
    if (!el) throw new Error(`選択画面の要素がありません: ${cls}`);
    return el;
  };
  const facesEl = part('pk-faces');
  const cardEl = part('pk-card');
  const statsEl = part('pk-stats');
  const setsEl = part('pk-sets');
  const pastEl = part('pk-past');
  const footEl = part('pk-foot');

  const button = (key: string, html: string, cls: string, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.dataset.key = key;
    b.innerHTML = html;
    b.addEventListener('click', () => {
      if (guard.blocks(performance.now())) return;
      sfx.decide();
      run();
    });
    return b;
  };

  const open = (i: number): boolean => {
    const ch = chars[i];
    return !!ch && isUnlocked(opts.meta, ch);
  };
  const choose = (i: number): void => {
    if (i !== ci) si = 0;
    ci = i;
    render();
  };

  /** 絵が読めたら、絵だけ差し替える（ボタンとフォーカスはそのまま）。胸から上の絵がまだなら、顔の絵 */
  const setArt = (): void => {
    if (signal.aborted) return;
    for (const img of root.querySelectorAll<HTMLImageElement>('img[data-art]')) {
      const id = img.dataset.id ?? '';
      const src = img.dataset.art === 'face' ? closeFaceUrl(id) : bustUrl(id) || faceUrl(id);
      img.hidden = !src;
      if (src && img.getAttribute('src') !== src) img.src = src;
    }
  };
  const art = (kind: 'face' | 'bust', id: string): string => `<img data-art="${kind}" data-id="${id}" alt="" hidden>`;

  const render = (): void => {
    const ch = chars[ci];
    if (!ch) return;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.key;
    const ok = open(ci);

    facesEl.replaceChildren(
      ...chars.map((x, i) => {
        const b = button(`face:${i}`, open(i) ? `${art('face', x.id)}<span>${esc(x.name.split(' ')[1] ?? x.name)}</span>` : '<i>？</i><span>？？？</span>', `pk-face${i === ci ? ' on' : ''}`, () => choose(i));
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', i === ci ? 'true' : 'false');
        b.setAttribute('aria-label', open(i) ? x.name : 'まだ選べない人物');
        return b;
      }),
    );

    screen?.classList.toggle('locked', !ok);
    screen?.classList.toggle('show-past', ok && past);
    if (ok) {
      cardEl.innerHTML = `<div class="pk-bust">${art('bust', ch.id)}</div><div class="pk-id">
          <h3 class="pk-name">${esc(ch.name)}</h3>${kanaHtml(ch)}
          <div class="pk-job">${ch.age}歳／${esc(ch.job)}</div>
          ${quoteHtml(ch)}
        </div>`;
      statsEl.innerHTML = STATS.map((s) => `<div class="pk-stat"><span>${STAT_NAME[s]}</span><b>${ch.stats[s]}</b></div>`).join('');
      pastEl.innerHTML = profileHtml(ch);
    } else {
      // 解放されていないキャラ：条件と進み具合だけを見せる（GDD 14.1）
      const prog = unlockProgress(opts.meta, ch);
      const have = prog?.have ?? 0;
      const need = prog?.need ?? 0;
      cardEl.innerHTML = `<div class="pk-bust"><i>？</i></div><div class="pk-id">
          <h3 class="pk-name">？？？</h3><div class="pk-job">まだ選べない人物</div>
          <p class="pk-cond">解放の条件：<br>${esc(ch.unlock?.text ?? '')}</p>
          <div class="pk-prog"><div class="bar"><i style="width:${need ? Math.min(100, (have / need) * 100) : 0}%"></i></div><span>${have} / ${need}</span></div>
        </div>`;
      statsEl.innerHTML = '';
      pastEl.innerHTML = '<p>集めた真相の断片は、タイトルの「記録」で確かめられる。</p>';
    }

    setsEl.replaceChildren(
      ...(ok ? ch.traitSets : []).map((set, i) => {
        const t = traitText(set);
        const b = button(
          `set:${i}`,
          `<span class="pk-set-name"><i aria-hidden="true"></i>${esc(set.name)}</span><span class="pk-set-text">${esc(t.effect).replace(/判定[+−]\d。?/g, '<span>$&</span>')}</span>${t.items ? `<span class="pk-set-items"><em>初期品</em>${esc(t.items)}</span>` : ''}`,
          `pk-set${i === si ? ' on' : ''}`,
          () => ((si = i), render()),
        );
        b.setAttribute('aria-pressed', i === si ? 'true' : 'false');
        return b;
      }),
    );

    const start = button('start', 'この人ではじめる', 'cmd primary', () => {
      const set = ch.traitSets[si];
      if (set) opts.onStart(ch.id, set.id);
    });
    start.disabled = !ok;
    const swap = button('past', past ? '特性' : '生い立ち', 'cmd pk-swap', () => ((past = !past), render()));
    swap.disabled = !ok;
    footEl.replaceChildren(button('back', 'もどる', 'cmd', opts.onBack), swap, start);

    setArt();
    if (focused) root.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  };

  window.addEventListener(
    'keydown',
    (e) => {
      if (heldConfirm(e)) {
        e.preventDefault();
        return;
      }
      if (e.key === 'Escape' || e.key === 'x' || e.key === 'X') opts.onBack();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        sfx.move();
        choose((ci + (e.key === 'ArrowRight' ? 1 : chars.length - 1)) % chars.length);
      }
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && open(ci)) {
        e.preventDefault();
        si = 1 - si;
        // 生い立ちを出している時は、選んでいる特性が見えるように戻す
        past = false;
        sfx.move();
        render();
      }
      if ((e.key === 'z' || e.key === 'Z') && open(ci) && !guard.blocks(performance.now())) {
        const ch = chars[ci];
        const set = ch?.traitSets[si];
        if (ch && set) opts.onStart(ch.id, set.id);
      }
    },
    { signal },
  );
  render();
  footEl.querySelector<HTMLElement>('[data-key="start"]')?.focus({ preventScroll: true });
  void artReady.then(setArt);
  for (const ch of chars) if (isUnlocked(opts.meta, ch)) void bustReady(ch.id).then(setArt);
}
