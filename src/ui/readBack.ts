/**
 * 文章の読み返し（GDD C156）。読んだ文と、選んだことを、新しい方から数十ページ分だけ覚えておく。
 * 保存はしない（タイトルに戻るか、閉じたら消える）。見るだけで、時間は進まず、乱数も使わない。
 */
import { sfx } from './audio/sound';
import { heldConfirm } from './confirm';

/** 覚えておくページの数。古い物から消す */
export const READ_KEEP = 80;

export interface ReadEntry {
  /** 絵の上の帯に出ていた、場所や出来事の名前 */
  place: string;
  /** 知らせの見出し */
  head: string;
  text: string;
  /** 心の声・仲間の一言なら、その人の名前 */
  who: string;
  changes: readonly string[];
  /** 選んだこと */
  pick: boolean;
}

const same = (a: ReadEntry, b: ReadEntry): boolean =>
  a.place === b.place && a.head === b.head && a.text === b.text && a.who === b.who && a.pick === b.pick && a.changes.join('\n') === b.changes.join('\n');

/** 読んだ1ページを足す。空の文と、いちばん新しい物と同じ文（画面の描き直し）は足さない */
export function addRead(list: readonly ReadEntry[], e: ReadEntry): readonly ReadEntry[] {
  const last = list.at(-1);
  if ((!e.text && !e.changes.length) || (last && same(last, e))) return list;
  return [...list, e].slice(-READ_KEEP);
}

const esc = (t: string): string => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);

/** 読み返しの中身のHTML。同じ場所が続くあいだは、場所の名前を1回だけ出す（純粋な関数） */
export function readHtml(list: readonly ReadEntry[], tone: (change: string) => string = () => ''): string {
  if (!list.length) return '<p class="rb-none">まだ、読み返す文はない。</p>';
  return list
    .map((e, i) => {
      const place = e.place && e.place !== list[i - 1]?.place ? `<h4 class="rb-place">${esc(e.place)}</h4>` : '';
      if (e.pick) return `${place}<p class="rb-pick">▶ ${esc(e.text)}</p>`;
      const name = e.who || e.head;
      const changes = e.changes.length ? `<ul class="changes">${e.changes.map((x) => `<li class="${tone(x)}">${esc(x)}</li>`).join('')}</ul>` : '';
      return `${place}<div class="rb-page">${name ? `<b>${esc(name)}</b>` : ''}${e.text ? `<p>${esc(e.text)}</p>` : ''}${changes}</div>`;
    })
    .join('');
}

/** 読み返しを、いまの画面の上に重ねて開く。いちばん新しい文から見せる。画面が変わるか、閉じると onClose を呼ぶ */
export function openReadBack(host: HTMLElement, list: readonly ReadEntry[], tone: (change: string) => string, signal: AbortSignal, onClose: () => void): void {
  if (signal.aborted || host.querySelector('dialog.read-back')) return;
  const el = document.createElement('dialog');
  el.className = 'help read-back';
  el.setAttribute('aria-label', '読み返し');
  el.innerHTML = `<div class="eq-head"><span class="eh-brand">ROADKILL</span><span class="eh-title">読み返し</span></div>
    <section class="eq-detail"><div class="eq-scroll" tabindex="-1">${readHtml(list, tone)}</div></section>
    <div class="help-foot"><button type="button" class="pv-btn" data-page="-1">▲ 前へ</button><button type="button" class="pv-btn" data-page="1">▼ 後へ</button><button type="button" class="pv-btn rb-close">閉じる ×</button></div>`;
  const body = el.querySelector<HTMLElement>('.eq-scroll')!;
  const closeBtn = el.querySelector<HTMLElement>('.rb-close')!;
  /** 欄に入りきらない時は、続きの印（▼）を出す */
  const mark = (): void => void body.parentElement?.classList.toggle('more', body.scrollTop + body.clientHeight < body.scrollHeight - 8);
  /** 1画面ぶん送る。つながりが分かるように、2行くらい重ねる */
  const turn = (d: number): void => {
    body.scrollBy(0, d * Math.max(80, body.clientHeight - 56));
    sfx.move();
  };
  const close = (): void => {
    signal.removeEventListener('abort', close);
    sizes.disconnect();
    if (el.open) el.close();
    el.remove();
    if (!signal.aborted) onClose();
  };
  const leave = (): void => {
    sfx.cancel();
    close();
  };
  const sizes = new ResizeObserver(mark);
  body.addEventListener('scroll', mark, { passive: true });
  closeBtn.addEventListener('click', leave);
  for (const b of el.querySelectorAll<HTMLButtonElement>('[data-page]')) b.addEventListener('click', () => turn(Number(b.dataset.page)));
  // うしろの画面のキー操作へは渡さない
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (heldConfirm(e)) e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.altKey || heldConfirm(e)) return;
    const k = e.key.toLowerCase();
    if (/^(x|l|escape)$/.test(k)) leave();
    else if (/^(arrowup|w)$/.test(k)) body.scrollBy(0, -80);
    else if (/^(arrowdown|s)$/.test(k)) body.scrollBy(0, 80);
    else if (/^(pageup|q)$/.test(k)) turn(-1);
    else if (/^(pagedown|e)$/.test(k)) turn(1);
    else if (/^arrow(left|right)$/.test(k)) {
      const all = [...el.querySelectorAll('button')];
      all[Math.max(0, Math.min(all.length - 1, all.indexOf(document.activeElement as HTMLButtonElement) + (k === 'arrowleft' ? -1 : 1)))]?.focus();
    } else if (k === 'z') (document.activeElement instanceof HTMLButtonElement ? document.activeElement : closeBtn).click();
    else return;
    e.preventDefault();
  });
  // 端末の「戻る」で閉じた時
  el.addEventListener('cancel', (e) => {
    e.preventDefault();
    leave();
  });
  signal.addEventListener('abort', close);
  host.appendChild(el);
  el.showModal();
  closeBtn.focus({ preventScroll: true });
  body.scrollTop = body.scrollHeight;
  sizes.observe(body);
  mark();
  sfx.menuOpen();
}
