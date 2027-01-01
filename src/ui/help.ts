/**
 * ヘルプ（GDD C148）。タイトルと、ゲーム中の上の欄の「？」から開く。
 * いまの画面の上に重ねて出し、閉じれば元の画面にそのまま戻る（時間は進まず、乱数も使わない）。
 * 文章は data/text/help.json。数字がゲームと同じかは tests/unit/help.test.ts で確かめる
 */
import type { HelpBlock, HelpGroup, HelpItem } from '../core/types';
import { sfx } from './audio/sound';

const esc = (t: string): string => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);

/** 上の欄の「？」（14×14のドット絵、本作オリジナル） */
export const HELP_ICON =
  '<svg class="help-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" d="M0 0h14v14H0zM2 2v10h10V2z"/><path d="M5 3h4v1H5zM4 4h2v2H4zM8 4h2v3H8zM6 7h3v1H6zM6 8h2v1H6zM6 10h2v1H6z"/></svg>';

/** 項目の中身のHTML（純粋な関数） */
export function helpBody(item: HelpItem): string {
  const block = (x: HelpBlock): string =>
    'list' in x
      ? `<ul class="help-list">${x.list.map((r) => `<li>${r.b ? `<b>${esc(r.b)}</b>` : ''}${esc(r.text)}</li>`).join('')}</ul>`
      : `<table class="help-table cols${x.table.head.length}"><thead><tr>${x.table.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${x.table.rows
          .map((r) => `<tr>${r.map((t, i) => (i ? `<td>${esc(t)}</td>` : `<th scope="row">${esc(t)}</th>`)).join('')}</tr>`)
          .join('')}</tbody></table>`;
  return `<p class="help-lead">${esc(item.lead)}</p>${item.body.map(block).join('')}`;
}

/** 開いているヘルプ（2枚重ねない） */
let opened: HTMLDialogElement | null = null;
export const helpOpen = (): boolean => opened !== null;

/** ヘルプを開く。at は最初に見せる組。画面が変わるか、閉じると onClose を呼ぶ */
export function openHelp(host: HTMLElement, groups: readonly HelpGroup[], at: string, signal: AbortSignal, onClose: () => void = () => {}): void {
  if (opened || signal.aborted) return;
  const el = document.createElement('dialog');
  opened = el;
  el.className = 'help';
  el.setAttribute('aria-label', 'ヘルプ');
  let group = groups.find((g) => g.id === at) ?? groups[0];
  /** 読んでいる項目。null なら一覧 */
  let item: HelpItem | null = null;

  const button = (key: string, cls: string, html: string, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.dataset.key = key;
    b.innerHTML = html;
    b.addEventListener('click', run);
    return b;
  };
  const close = (): void => {
    signal.removeEventListener('abort', close);
    if (el.open) el.close();
    el.remove();
    opened = null;
    if (!signal.aborted) onClose();
  };
  const leave = (): void => {
    sfx.cancel();
    close();
  };
  const focusOn = (key: string): void => el.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  const show = (next: HelpItem | null, key: string): void => {
    item = next;
    draw();
    focusOn(key);
  };
  const toList = (): void => {
    const from = item?.id ?? '';
    sfx.move();
    show(null, `item:${from}`);
  };
  const toGroup = (g: HelpGroup, key: string): void => {
    if (g === group && !item) return;
    sfx.move();
    group = g;
    show(null, key);
  };
  const scroller = (): HTMLElement | null => el.querySelector('.eq-scroll');
  /** 欄に入りきらない時は、続きの印（▼）を出す */
  const mark = (): void => {
    const s = scroller();
    s?.closest('.eq-detail')?.classList.toggle('more', s.scrollTop + s.clientHeight < s.scrollHeight - 8);
  };

  const draw = (): void => {
    if (!group) return;
    const g = group;
    const head = document.createElement('div');
    head.className = 'eq-head';
    head.innerHTML = '<span class="eh-brand">ROADKILL</span><span class="eh-title">ヘルプ</span>';
    const tabs = document.createElement('div');
    tabs.className = 'pv-tabs four';
    tabs.setAttribute('role', 'tablist');
    for (const x of groups) {
      const b = button(`tab:${x.id}`, `pv-btn pv-tab${x === g ? ' on' : ''}`, esc(x.label), () => toGroup(x, `tab:${x.id}`));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', x === g ? 'true' : 'false');
      tabs.appendChild(b);
    }
    const pane = document.createElement('section');
    pane.className = 'eq-detail';
    const nth = item ? g.items.indexOf(item) : -1;
    pane.innerHTML = `<h3 class="eq-bar">${esc(item ? item.title : g.label)}<small>${item ? `${nth + 1}/${g.items.length}` : `${g.items.length}項目`}</small></h3><div class="eq-scroll" tabindex="-1"></div>`;
    const body = pane.querySelector<HTMLElement>('.eq-scroll')!;
    if (item) body.innerHTML = helpBody(item);
    else
      for (const x of g.items)
        body.appendChild(
          button(`item:${x.id}`, 'help-item', `<b>${esc(x.title)}</b><span>${esc(x.lead)}</span>`, () => {
            sfx.decide();
            show(x, x === g.items.at(-1) ? 'list' : 'next');
          }),
        );
    body.addEventListener('scroll', mark, { passive: true });
    const foot = document.createElement('div');
    foot.className = 'help-foot';
    if (item) {
      const after = g.items[nth + 1];
      foot.append(
        button('list', 'pv-btn', '◀ 一覧へ', toList),
        after
          ? button('next', 'pv-btn', '次の項目 ▶', () => {
              sfx.move();
              show(after, g.items[nth + 2] ? 'next' : 'list');
            })
          : Object.assign(button('next', 'pv-btn', '次の項目 ▶', () => {}), { disabled: true }),
      );
    }
    foot.append(button('close', 'pv-btn', '閉じる ×', leave));
    el.replaceChildren(head, tabs, pane, foot);
    mark();
  };

  // うしろの画面のキー操作へは渡さない
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const buttons = [...el.querySelectorAll('button')].filter((b) => !b.disabled);
    const cur = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const row = (b: HTMLElement | undefined): number => b?.getBoundingClientRect().top ?? 0;
    if (k === 'x' || k === 'escape') {
      e.preventDefault();
      if (item) toList();
      else leave();
    } else if (k === '?') {
      e.preventDefault();
      leave();
    } else if (k === 'z') {
      e.preventDefault();
      buttons[cur]?.click();
    } else if (k === 'q' || k === 'e') {
      e.preventDefault();
      const i = groups.findIndex((g) => g === group);
      const to = groups[(i + (k === 'e' ? 1 : groups.length - 1)) % groups.length];
      if (to) toGroup(to, `tab:${to.id}`);
    } else if (/^(arrow(up|down)|w|s)$/.test(k)) {
      e.preventDefault();
      const d = k === 'arrowup' || k === 'w' ? -1 : 1;
      const s = scroller();
      // 読んでいるあいだは、文を送る。端まで来たら、ボタンへ動く
      if (item && s && (d < 0 ? s.scrollTop > 0 : s.scrollTop + s.clientHeight < s.scrollHeight - 2)) {
        s.scrollBy(0, d * 80);
        return;
      }
      const here = buttons[cur];
      const to = d > 0 ? buttons.slice(cur + 1).find((b) => row(b) > row(here) + 4) : buttons.slice(0, Math.max(0, cur)).reverse().find((b) => row(b) < row(here) - 4);
      if (!to) return;
      // 上の4つのボタンへは、いま開いている組のボタンに入る
      (to.dataset.key?.startsWith('tab:') ? el.querySelector<HTMLElement>('.pv-tab.on') : to)?.focus();
      sfx.move();
    } else if (/^arrow(left|right)$|^[ad]$/.test(k)) {
      e.preventDefault();
      const to = buttons[cur + (k === 'arrowleft' || k === 'a' ? -1 : 1)];
      if (!to || Math.abs(row(to) - row(buttons[cur])) > 4) return;
      to.focus();
      sfx.move();
    }
  });
  // 端末の「戻る」で閉じた時
  el.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (item) toList();
    else leave();
  });
  signal.addEventListener('abort', close);
  host.appendChild(el);
  el.showModal();
  draw();
  new ResizeObserver(mark).observe(el);
  focusOn(group?.items[0] ? `item:${group.items[0].id}` : 'close');
  sfx.menuOpen();
}
