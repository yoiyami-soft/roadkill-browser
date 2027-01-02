// 全部の画面を開いて、はみ出し・押しにくさ・キーボードで動けるかを測る（確認用。公開する物には入らない）。
// 使い方は screen-walk.mjs を見る。
import '@fontsource/dotgothic16/japanese-400.css';
import '../../src/style.css';
import { CONTENT as c, TUTORIAL } from '../../src/core/content';
import { newRun, newTutorial, startEvent, step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { type SaveFile, wrapRun } from '../../src/core/save';
import { tutorialRound } from '../../src/core/tutorial';
import type { Command, RunState } from '../../src/core/types';
import { legalCommands, pickCommand } from '../../src/devtools/sim';
import { mountGame } from '../../src/ui/game';
import { settings } from '../../src/ui/settings';

settings.fastText = true;
settings.dice = false;
settings.fx = 'off';
settings.jump = 'off';
settings.bgm = 0;
settings.sfx = 0;

// 「次へ」の押しすぎ止め（時刻で見る）を待たずに済むように、時計を進められるようにする
let skew = 0;
const realNow = performance.now.bind(performance);
performance.now = () => realNow() + skew;

export interface Found {
  kind: string;
  at: string;
  what: string;
  case: string;
  n: number;
  /** ひどさ（あふれた高さなど）と、いちばんひどい例の画面の中身（あとで写真にする） */
  worst: number;
  /** 大きさごとの回数（「ひどさ 例」→回数） */
  spread: Record<string, number>;
  html: string;
}
const found = new Map<string, Found>();
const seenViews = new Map<string, number>();
const app = document.getElementById('app')!;
let screen = new AbortController();
let errors: string[] = [];
window.addEventListener('error', (e) => errors.push(e.message));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));

const nameOf = (el: Element): string => `${el.tagName.toLowerCase()}${[...el.classList].filter((x) => !/^(selected|active|primary|disabled)$/.test(x)).slice(0, 3).map((x) => '.' + x).join('')}`;
const note = (kind: string, view: string, el: Element | null, what: string, where: string, bad = 0): void => {
  const at = `${view} ${el ? nameOf(el) : ''}`;
  const key = `${kind}|${at}`;
  const f = found.get(key);
  const spread = f?.spread ?? {};
  const mark = `${bad} ${where.replace(/^周\d+ \S+ \d+手 /, '').slice(0, 46)}`;
  if (bad && (mark in spread || Object.keys(spread).length < 400)) spread[mark] = (spread[mark] ?? 0) + 1;
  const one = { spread, kind, at, what: what.replace(/\s+/g, ' ').slice(0, 90), case: where, worst: bad };
  if (!f) found.set(key, { ...one, n: 1, html: app.innerHTML });
  else if (bad > f.worst) found.set(key, { ...one, n: f.n + 1, html: app.innerHTML });
  else f.n++;
};
const main = (): HTMLElement => app.querySelector<HTMLElement>('main')!;
const viewName = (): string => {
  const m = main();
  return [m.dataset.view, ...[...m.classList].filter((x) => /^in-/.test(x))].join('.');
};
/** 送って読める親（欄の中だけを送る所）があるか */
const scroller = (el: Element, axis: 'x' | 'y'): Element | null => {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const st = getComputedStyle(p);
    const o = axis === 'x' ? st.overflowX : st.overflowY;
    if ((o === 'auto' || o === 'scroll') && (axis === 'x' ? p.scrollWidth > p.clientWidth : p.scrollHeight > p.clientHeight)) return p;
  }
  return null;
};
const shown = (el: Element): boolean => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};

/** いちばん上に出ている窓（なければ画面全体） */
const topOf = (): Element => document.querySelector('dialog[open]') ?? main().querySelector('.cb-tell:not([hidden]), .cb-logfull:not([hidden])') ?? main();
/** 実際に反応する広さ（見た目より広く反応するように作ったボタンがあるので、まん中から外へ数える） */
const touch = (b: Element, r: DOMRect): [number, number] => {
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const run = (dx: number, dy: number): number => {
    let n = 0;
    while (n < 30 && b.contains(document.elementFromPoint(x + dx * (n + 1), y + dy * (n + 1)))) n++;
    return n;
  };
  return [Math.max(r.width, run(1, 0) + run(-1, 0) + 1), run(0, 1) + run(0, -1) + 1];
};

export function measure(where: string): void {
  const view = viewName();
  seenViews.set(view, (seenViews.get(view) ?? 0) + 1);
  const de = document.documentElement;
  const W = de.clientWidth;
  const H = window.innerHeight;
  if (de.scrollWidth > W + 1) note('横にはみ出す', view, null, `${de.scrollWidth}/${W}`, where);
  const tall = de.scrollHeight > H + 1;
  if (tall) note('縦に送る', view, null, `+${de.scrollHeight - H}`, where, de.scrollHeight - H);
  const top = topOf();
  const modal = top !== main();
  for (const b of top.querySelectorAll('button')) {
    if (!shown(b)) continue;
    const r = b.getBoundingClientRect();
    const label = b.textContent?.trim() || b.getAttribute('aria-label') || '';
    const sy = scroller(b, 'y');
    const sx = scroller(b, 'x');
    if (!sx && (r.left < -1 || r.right > W + 1)) note('ボタンが横に切れる', view, b, label, where);
    if (!sy && !tall && (r.top < -1 || r.bottom > H + 1)) note('ボタンが下に切れる', view, b, `${Math.round(r.bottom)}/${H} ${label}`, where);
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (cx > 0 && cx < W && cy > 0 && cy < H) {
      const box = (sy ?? sx)?.getBoundingClientRect();
      if (!box || (cy > box.top && cy < box.bottom && cx > box.left && cx < box.right)) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && !b.contains(hit)) note('ボタンに何か重なる', view, b, `${label} ← ${nameOf(hit)}`, where);
        else if (r.height < 43.5 || r.width < 43.5) {
          const [w, h] = touch(b, r);
          if (w < 40 || h < 40) note('小さいボタン', view, b, `見た目${Math.round(r.width)}x${Math.round(r.height)} 反応${Math.round(w)}x${h} ${label}`, where, 60 - Math.min(w, h));
        }
      }
    }
  }
  // 文字：はみ出しを隠す親で切れていないか、画面の外に出ていないか、ボタンの外に出ていないか
  const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent?.trim();
    const el = n.parentElement;
    if (!text || !el || !shown(el) || el.closest('[aria-hidden="true"], .sr-only, .visually-hidden, .cm-mark')) continue;
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if ((r.left < -1 || r.right > W + 1) && !scroller(el, 'x')) note('文字が横に切れる', view, el, text, where);
    const st0 = getComputedStyle(el);
    const fs = parseFloat(st0.fontSize);
    if (fs < 11.5) note('字が小さい', view, el, `${fs}px ${text}`, where);
    // 行の高さの分の余白は数えない（字の大きさより余った所は切れてもよい）
    const lh = parseFloat(st0.lineHeight) || fs * 1.2;
    const slack = Math.max(0, (lh - fs) / 2) + 2;
    for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) {
      if (p.classList.contains('text-body') || p.classList.contains('text-window')) break;
      const st = getComputedStyle(p);
      const pr = p.getBoundingClientRect();
      if (/hidden|clip/.test(st.overflowX) && (r.right > pr.right + 2 || r.left < pr.left - 2)) {
        note(st.textOverflow === 'ellipsis' ? '文字が…になる' : '文字が欄で切れる（横）', view, p, text, where);
        break;
      }
      if (/hidden|clip/.test(st.overflowY) && (r.bottom - slack > pr.bottom + 1 || r.top + slack < pr.top - 1)) {
        note('文字が欄で切れる（縦）', view, p, text, where);
        break;
      }
      if (/auto|scroll/.test(st.overflowY)) break;
      if (p.tagName === 'BUTTON' && (r.right > pr.right + 2 || r.left < pr.left - 2 || r.bottom - slack > pr.bottom + 1 || r.top + slack < pr.top - 1)) {
        note('文字がボタンからはみ出す', view, p, text, where);
        break;
      }
    }
  }
  // 本文の欄：1行も読めない高さになっていないか、続きがあるのに印がないか
  const body = top.querySelector<HTMLElement>('.text-body');
  const msg = top.querySelector<HTMLElement>('.message');
  if (body && msg && shown(body) && msg.textContent) {
    const lh = parseFloat(getComputedStyle(msg).lineHeight) || 28;
    const lines = body.clientHeight / lh;
    if (lines < 1.9) note('本文が2行も見えない', view, body, `${lines.toFixed(1)}行 ${msg.textContent}`, where);
    const pages = /\d+\/(\d+)/.exec(top.querySelector('.text-next:not([hidden])')?.textContent ?? '')?.[1];
    if (pages && Number(pages) >= 4) note('本文が4回以上に分かれる', view, body, `${pages}回 ${msg.textContent}`, where);
  }
  const act = document.activeElement;
  if (!modal && (!act || act === document.body)) note('選んだ所がない', view, null, '', where);
}

const arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const key = (k: string): void => {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
};
const cmdSel = '.cmd-info button.cm-node, .cmd-info button.slot, .cmd-info button.pv-btn, .cmd-info button.cmd, .cmds button.cmd, .cmd-foot button.cmd, .map-head button.cmd, .room-tabs button';
/** 矢印だけで、全部のボタンへ行けるか（画面の種類と並びごとに1回） */
const keyed = new Set<string>();
function reach(where: string): void {
  if (document.querySelector('dialog[open]') || main().querySelector('.cb-tell:not([hidden])')) return;
  const all = [...main().querySelectorAll<HTMLButtonElement>(cmdSel)].filter((b) => !b.disabled && b.getClientRects().length > 0);
  const sig = `${viewName()}|${all.length}|${all.map((b) => b.className.slice(0, 12)).join(',')}`;
  if (all.length < 2 || keyed.has(sig)) return;
  keyed.add(sig);
  const first = all.includes(document.activeElement as HTMLButtonElement) ? (document.activeElement as HTMLButtonElement) : all[0]!;
  const got = new Set<Element>([first]);
  const queue = [first];
  while (queue.length) {
    const b = queue.shift()!;
    for (const k of arrows) {
      b.focus({ preventScroll: true });
      key(k);
      const to = document.activeElement as HTMLButtonElement;
      if (to && all.includes(to) && !got.has(to)) {
        got.add(to);
        queue.push(to);
      }
    }
  }
  first.focus({ preventScroll: true });
  for (const b of all) if (!got.has(b)) note('矢印で行けない', viewName(), b, b.textContent ?? '', where);
}

const show = (s: RunState, tut = false): void => {
  screen.abort();
  screen = new AbortController();
  // 前の画面の絵の下地を、すぐに捨てる（ためると、メモリが足りなくなる）
  app.querySelectorAll('canvas').forEach((x) => (x.width = x.height = 0));
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  mountGame(app, structuredClone(s), () => undefined, screen.signal, undefined, tut ? TUTORIAL : undefined);
};
/** ブラウザに片づけの時間をわたす */
const breathe = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
const look = (where: string): void => {
  measure(where);
  reach(where);
};
const press = (b: HTMLButtonElement): void => {
  skew += 1000;
  b.click();
  skew += 1000;
};
/** 読むだけのページを、選ぶ所まで送りながら測る */
function readThrough(where: string, max = 14): void {
  look(where);
  for (let i = 0; i < max; i++) {
    const tell = main().querySelector<HTMLButtonElement>('.cb-tell:not([hidden]) .cbt-next');
    const next = tell ?? [...main().querySelectorAll<HTMLButtonElement>('.cmds button.cmd')].filter((b) => shown(b))[0];
    if (!next || next.disabled) return;
    if (!tell) {
      const many = [...main().querySelectorAll<HTMLButtonElement>('.cmds button.cmd')].filter((b) => shown(b)).length > 1;
      if (many || !/次へ|▶|読む|続ける|めくる/.test(next.textContent ?? '')) return;
    }
    const was = main().textContent;
    press(next);
    if (main().textContent === was) return;
    look(`${where} ${i + 2}頁`);
  }
}
/** 下のタブと拠点の部屋を開いて、中のマスを1つずつ選びながら測る */
function panels(where: string): void {
  const tabs = main().querySelectorAll('.tabbar button').length;
  for (let i = 1; i < tabs; i++) {
    const t = main().querySelectorAll<HTMLButtonElement>('.tabbar button')[i]!;
    if (t.disabled || !shown(t)) continue;
    press(t);
    each(`${where}>${t.textContent}`, 2);
  }
  const home = main().querySelector<HTMLButtonElement>('.tabbar button');
  if (home && shown(home)) press(home);
}
/** 選ぶだけのマス（押しても状態が進まない物）を順に押す */
function each(where: string, depth: number): void {
  look(where);
  const pick = (): HTMLButtonElement[] => [...main().querySelectorAll<HTMLButtonElement>('.cmd-info button.slot, .cmd-info button.pv-btn, .cmd-info button.cmd[aria-pressed], .cmds button.cmd[aria-pressed]')].filter((b) => !b.disabled && shown(b));
  const n = Math.min(pick().length, 60);
  for (let i = 0; i < n; i++) {
    const b = pick()[i];
    if (!b) break;
    const label = (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 20);
    press(b);
    measure(`${where}>${label}`);
    if (depth > 1 && i < 4 && /pv-btn/.test(b.className)) {
      const m = Math.min(pick().length, 12);
      for (let j = n; j < m; j++) {
        const d = pick()[j];
        if (d) {
          press(d);
          measure(`${where}>${label}>${j}`);
        }
      }
    }
  }
}
const ROOM_WORDS = ['作業台', '料理', '車の改造', '物置', '仲間', '脱出計画', '取引', '治', 'テレビ', 'ラジオ', 'ニュース', '話す', '休'];
/** 拠点・店のタイルから開く専用の画面 */
function rooms(s: RunState, where: string): void {
  show(s);
  const tabs = main().querySelectorAll('.room-tabs button').length;
  for (let r = 0; r < Math.max(1, tabs); r++) {
    show(s);
    const rt = main().querySelectorAll<HTMLButtonElement>('.room-tabs button')[r];
    if (rt) press(rt);
    look(`${where} 部屋${r}`);
    const n = main().querySelectorAll('.cmds button.cmd').length;
    for (let i = 0; i < n; i++) {
      show(s);
      const t = main().querySelectorAll<HTMLButtonElement>('.room-tabs button')[r];
      if (t) press(t);
      const b = main().querySelectorAll<HTMLButtonElement>('.cmds button.cmd')[i];
      const label = b?.textContent?.trim().slice(0, 16) ?? '';
      if (!b || b.disabled || !shown(b) || !ROOM_WORDS.some((w) => label.includes(w))) continue;
      press(b);
      each(`${where} 部屋${r}>${label}`, 1);
      const extra = main().querySelectorAll<HTMLButtonElement>('.cmd-foot button, .cmd-info [role="tab"]');
      extra.forEach((x) => shown(x) && undefined);
    }
  }
}

/** 出来事を1つずつ：全部の場面のページと、全部の選択の結果 */
export async function events(part: number, of: number): Promise<void> {
  for (const [i, ev] of c.events.entries()) {
    if (i % of !== part) continue;
    await breathe();
    const base = (): RunState => {
      const s = ev.id === 'ev_shop_regular' ? newRun(c, 'miho', 'miho_a', 3) : newRun(c, 'aoi', 'aoi_b', 3);
      s.phase = 'area';
      s.notices = [];
      s.locationId = ev.area === 'base' || ev.area === '*' ? 'residential' : ev.area;
      s.materials = { water: 2, food: 2, cloth: 2, battery: 2 };
      return s;
    };
    for (const [k, node] of Object.entries(ev.nodes)) {
      const at = `${ev.id}/${k}`;
      try {
        const s = base();
        startEvent({ s, c, rng: Rng.fromState(s.rng), changes: [] }, ev);
        if (!s.event) continue;
        s.event.nodeId = k;
        show(s);
        readThrough(at);
        for (const ch of node.choices) {
          try {
            const t = step(s, { type: 'choose', choiceId: ch.id }, c);
            if (t.phase === 'combat') continue;
            show(t);
            readThrough(`${at}>${ch.id}`, 6);
          } catch {
            // 条件が足りない選択は飛ばす
          }
        }
      } catch (e) {
        note('開けない', 'event', null, (e as Error).message, at);
      }
    }
  }
}

/** 自動で遊んで、初めて見る並びの画面を全部開く */
export async function runs(part: number, of: number, budget: number): Promise<number> {
  const t0 = realNow();
  const seen = new Set<string>();
  let played = 0;
  for (let i = part; realNow() - t0 < budget; i += of) {
    const who = c.characters[i % c.characters.length]!;
    const set = who.traitSets[Math.floor(i / c.characters.length) % who.traitSets.length]!;
    let s = newRun(c, who.id, set.id, 1000 + i, { fragments: [], decoded: [], tales: c.characters.map((x) => x.id), companions: c.companions.map((x) => x.id), calamity: null, incident: null });
    const rng = new Rng(i + 77);
    const policy = i % 3 === 0 ? 'random' : 'questSub';
    let hubs = 0;
    for (let k = 0; k < 2500 && realNow() - t0 < budget; k++) {
      const ev = s.event;
      const sig =
        s.phase === 'event' && ev
          ? `e|${who.id}|${ev.eventId}|${ev.nodeId}|${ev.result ? ev.result.text.slice(0, 30) : ''}`
          : s.phase === 'combat' && s.combat
            ? `c|${s.combat.enemies.map((x) => x.enemyId).sort().join()}|${s.combat.over ?? ''}|${s.combat.round > 1 ? 2 : 1}|${s.combat.restrained}|${s.player.conditions.length}`
            : s.phase === 'notice'
              ? `n|${s.notices[0]?.title}`
              : s.phase === 'result'
                ? `r|${who.id}|${s.outcome?.endingId}|${s.outcome?.kind}`
                : `${s.phase}|${s.locationId}|${s.player.conditions.length}|${s.player.infection !== null}|${s.companions.length}|${s.player.pendingPerks.length}|${s.worldChanges.length}|${s.shop.inside}|${(s.lastResult?.text ?? '').slice(0, 12)}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        await breathe();
        const where = `周${i} ${who.id} ${k}手 ${sig.slice(0, 60)}`;
        show(s);
        readThrough(where, s.phase === 'prologue' || s.phase === 'result' ? 30 : 8);
        if (s.phase === 'combat' && s.combat && !s.combat.over) {
          show(s);
          fight(where);
        }
        if (s.phase === 'hub' && hubs++ % 4 === 0) {
          rooms(s, where);
          show(s);
          panels(where);
        } else if (s.phase === 'area' && (s.shop.inside || seen.size % 9 === 0)) {
          rooms(s, where);
          show(s);
          panels(where);
        }
      }
      if (s.phase === 'result') {
        played++;
        break;
      }
      const cmd = pickCommand(s, c, legalCommands(s, c, rng, policy), rng, policy);
      if (!cmd) break;
      s = step(s, cmd, c);
    }
  }
  return played;
}
/** 戦闘：予約を入れた所・「その他」・道具を選ぶ所・戦闘ログ */
function fight(where: string): void {
  const tell = main().querySelector<HTMLButtonElement>('.cb-tell:not([hidden]) .cbt-next');
  if (tell) {
    for (let i = 0; i < 20 && !main().querySelector<HTMLElement>('.cb-tell')!.hidden; i++) press(tell);
  }
  look(`${where} 戦闘`);
  const cmds = (): HTMLButtonElement[] => [...main().querySelectorAll<HTMLButtonElement>('.cmds button.cmd')].filter((b) => !b.disabled && shown(b));
  for (const word of ['攻撃', 'その他', '道具', '応える', '頼む']) {
    const b = cmds().find((x) => x.textContent?.includes(word));
    if (!b) continue;
    press(b);
    look(`${where} 戦闘>${word}`);
    const inner = cmds().find((x) => /道具|応える|頼む|アイテム/.test(x.textContent ?? ''));
    if (word === 'その他' && inner) {
      press(inner);
      look(`${where} 戦闘>その他>${inner.textContent?.slice(0, 8)}`);
    }
    key('Escape');
    key('Escape');
  }
  key('l');
  look(`${where} 戦闘ログ`);
  key('l');
}
/** チュートリアル */
export function tutorial(): void {
  let s = newTutorial(TUTORIAL);
  const rng = new Rng(5);
  for (let k = 0; k < 200 && s.phase !== 'result'; k++) {
    show(s, true);
    readThrough(`チュートリアル ${k}手 ${s.phase}`, 10);
    // 台本の手は、自動の遊び方（questSub）が選ばないこともあるので、できること全部（random）も試す
    const e = s.phase === 'combat' && !s.combat?.over ? s.combat?.enemies.find((x) => !x.dead) : undefined;
    const fight = (e ? tutorialRound(s, TUTORIAL)?.plans ?? [] : []).map((p): Command => ({ type: 'combatExecute', actions: p.map((action) => ({ action, ...(action === 'guard' || action === 'aim' || action === 'flee' ? {} : { target: e!.uid }), ...(action === 'answer' ? { sequence: e!.answer } : {}) })) }));
    const cmds = [...fight, ...legalCommands(s, TUTORIAL, rng, 'questSub'), ...legalCommands(s, TUTORIAL, rng, 'random')];
    let moved = false;
    for (const cmd of [pickCommand(s, TUTORIAL, cmds, rng, 'questSub'), ...cmds]) {
      if (!cmd) continue;
      try {
        const t = step(s, cmd, TUTORIAL);
        if (JSON.stringify(t) === JSON.stringify(s)) continue;
        s = t;
        moved = true;
        break;
      } catch {
        // 台本にない手は飛ばす
      }
    }
    if (!moved) {
      note('チュートリアルが進まない', s.phase, null, s.locationId, `${k}手`);
      break;
    }
  }
  show(s, true);
  readThrough('チュートリアルの終わり');
}
export function report(): { found: Found[]; views: [string, number][]; errors: string[] } {
  return { found: [...found.values()], views: [...seenViews], errors: [...new Set(errors)] };
}
/** 部品が5つそろって、まだ車を直していない拠点の状態（キーボードで最後まで遊べるかを確かめる始まりに使う） */
export function late(skip = 0): SaveFile | null {
  for (let i = 0; i < 400; i++) {
    let s = newRun(c, 'aoi', 'aoi_a', 5000 + i);
    const rng = new Rng(i);
    for (let k = 0; k < 2500 && s.phase !== 'result'; k++) {
      if (s.phase === 'hub' && s.parts.length === c.parts.length && !s.vehicle.repaired && s.player.hp > 18 && skip-- <= 0) return wrapRun(s);
      const cmd = pickCommand(s, c, legalCommands(s, c, rng, 'questSub'), rng, 'questSub');
      if (!cmd) break;
      s = step(s, cmd, c);
    }
  }
  return null;
}
Object.assign(window, { walk: { events, runs, tutorial, late, report, measure, show, c } });
document.body.dataset.ready = '1';
