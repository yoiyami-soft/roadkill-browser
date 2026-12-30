/** はい・いいえを聞くウィンドウ。ブラウザの確認の窓の代わり（GDD C124） */
import { sfx } from './audio/sound';

export interface AskView {
  title: string;
  text: string;
  yes: string;
  no: string;
}

/** 選ぶまで待つ。最初は「いいえ」を選んでおく（続けて押しても、消えないように）。画面が変わったら false */
export function ask(host: HTMLElement, view: AskView, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const el = document.createElement('dialog');
    el.className = 'dice ask';
    el.setAttribute('aria-labelledby', 'ask-title');
    el.setAttribute('aria-describedby', 'ask-text');
    const title = document.createElement('p');
    title.id = 'ask-title';
    title.className = 'ask-title';
    title.textContent = view.title;
    const text = document.createElement('p');
    text.id = 'ask-text';
    text.className = 'ask-text';
    text.textContent = view.text;
    const row = document.createElement('div');
    row.className = 'ask-row';
    const close = (answer: boolean): void => {
      signal.removeEventListener('abort', onAbort);
      if (el.open) el.close();
      el.remove();
      resolve(answer);
    };
    const onAbort = (): void => close(false);
    const choose = (answer: boolean): void => {
      if (answer) sfx.decide();
      else sfx.cancel();
      close(answer);
    };
    const button = (label: string, answer: boolean): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => choose(answer));
      row.appendChild(b);
      return b;
    };
    const no = button(view.no, false);
    const yes = button(view.yes, true);
    el.append(title, text, row);
    // うしろの画面のキー操作へは渡さない
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (/^([xX]|Escape)$/.test(e.key)) {
        e.preventDefault();
        choose(false);
      } else if (/^[zZ]$/.test(e.key)) {
        e.preventDefault();
        choose(document.activeElement === yes);
      } else if (/^(Arrow.*|[wasdWASD])$/.test(e.key)) {
        e.preventDefault();
        (document.activeElement === no ? yes : no).focus();
        sfx.move();
      }
    });
    // 端末の「戻る」で閉じた時
    el.addEventListener('cancel', (e) => {
      e.preventDefault();
      choose(false);
    });
    signal.addEventListener('abort', onAbort);
    host.appendChild(el);
    el.showModal();
    no.focus({ preventScroll: true });
  });
}
