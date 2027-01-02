/**
 * ゲーム本編の画面。状態（RunState）を読んで描き、入力をコマンドとしてエンジンに渡すだけ。
 * 体力などの数値をUIが直接書き換えることはない（GDD 15.3）。
 * 見た目は「紙とインクのカード」＋差し色1色（GDD 4.1）。
 */
import { ACTION_DEFS, actionAp, ammoLeft, apMax, canReserve, combatTurns, diceRange, eatable, EDGE_LABEL, enemyLine, intentLabel, OPENING_LABEL, talkReady, weaponRange, weaponWeightText, biteCount, bossGuarded, threats, waiting } from '../core/combat';
import { clinicCost, cureCheck, inClinic, waitingText } from '../core/clinic';
import { buyCheck, goodsName, isWanted, shopPrice, shopStock, shopWanted, takeInValue, tradeable } from '../core/shop';
import { ASK_REFUSE_FEAR, askPercent, companionDef, presentCompanions } from '../core/companions';
import { letterOf, meOf, type Side, splitLog, titleOf, whoOf } from '../core/narrate';
import { byId, CONTENT } from '../core/content';
import {
  availableQuestStages,
  blockedEdges,
  broadcastText,
  currentMainStage,
  currentSideStages,
  currentSubStage,
  escapeRoutes,
  QUEST_SCENE_MINUTES,
  REST_MINUTES,
  step,
  STORAGE_SLOTS,
  travelCost,
  upgradeSlots,
  vehicleDef,
  visibleChoices,
  type QuestStageRef,
  choiceCheckParts,
  repairParts,
} from '../core/engine';
import { openLeads } from '../core/leads';
import { confirmGuard, heldConfirm, needsPause, type Screen } from './confirm';
import { type EquipSlot, gearCompare, gearOf, type GearRow, gearSummary, isSlot, SLOTS } from './equip';
import { mealText, swapText } from './meal';
import {
  dayOf,
  activeMeal,
  areaRisk,
  despairStage,
  effectiveStat,
  infectionStage,
  growthOf,
  gunOf,
  individualKnown,
  maxHp,
  periodOf,
  neededForQuest,
  shaken,
  traitSum,
  lowHpBonus,
} from '../core/rules';
import {
  Content,
  type CombatAction,
  type CombatActionId,
  type GunAction,
  type CombatState,
  type Command,
  type EnemyState,
  type InvEntry,
  type ItemDef,
  type LocationDef, Notice,
  type ResultView,
  type RunState,
  STATS,
  type PageDef,
  type PrologueScene,
} from '../core/types';
import { type ClueNote, clueNotes } from '../core/mystery';
import { areaText, arrivalIllust, arrivalOf, calamityPages, epilogueOf, type EndingPage, type PageView, endingPages, nodeIllust, nodeText, pageView, perkCard, prologueScenes, shownPages } from '../core/story';
import { signed, stateRows, statSheet, troubleCount } from './person';
import { type CraftCell, type CraftKind, craftBag, craftCells, craftInfo, dishCells, firstCell, nameParts } from './craft';
import { kanaHtml, profileHtml, quoteHtml } from './profile';
import { cityRows, echoRows, fallCount, logRows, truthRows } from './record';
import { inPlan, onPlan, tutorialAllows, tutorialLesson } from '../core/tutorial';
import { clockLabel } from './saveCard';
import { SEARCH_GUARD, SEARCH_MS, searchFrame } from './search';
import { endingTitleOf, lastPlace, type RecordRow, recordMain, recordMore, routeOf } from './result';
import { isNote, logParts, resultExtra, resultMain, type ResultRow, resultText, voiceParts, voiceShakes } from './combatLog';
import { INK, inkify, TONE_RGB } from './art/ink';
import { artReady, bustReady, bustUrl, closeFaceUrl, foeFaceUrl, enemySprite, faceUrl, fallenSprite, hasScene, itemIconUrl, materialIconUrl, sceneImage, sceneReady } from './art/images';
import { type ArtOpts, ART_W, drawArtRain, sceneArt, sceneThumbUrl } from './art/sceneArt';
import { drawShade } from './art/shade';
import { drawNews } from './art/newsArt';
import { drawScene, H as SCENE_H, W as SCENE_W } from './art/scenes';
import { BLOOD_H, BLOOD_W, drawBlood } from './art/blood';
import { foeFaceY } from './art/faceCrop';
import { drawSpriteBig, SPRITE_H, SPRITE_W } from './art/sprites';
import { setRain } from './audio/ambience';
import { chooseMusic, chooseRain } from './audio/choose';
import { type Cue, soundCues } from './audio/cues';
import { easyFinds, findCount, firstFind, nextFinds } from '../core/finds';
import { applyMusic } from './audio/music';
import { type ActScreen, actScreen, carArt, newsArtId, newsScreen, type Room, ROOM_ART, ROOMS, roomText } from './rooms';
import { scarsOf } from '../core/scars';
import { areaTiles, choiceTiles, clinicTiles, homeButton, perkTiles, ROOM_TABS, searchNote, roomMark, roomTiles, shopTiles, STAT_NAME, type Tile } from './tiles';
import { hudHintDone, markHudHint } from './hints';
import { cityMap, MAP_H, MAP_W, PLACE_ICON, type Point, type Road } from './art/cityMap';
import { type CmdIcon, iconSvg } from './art/cmdIcons';
import { hasTraitIcon, traitIconSvg } from './art/traitIcons';
import { openDice, partsText } from './dice';
import { fxClasses, jumpLevel, jumpSeen, markJump } from './pages';
import { markPrologue, prologueRead } from './prologue';
import { areaMarks, areaName, areaTag, carRow, foundTitle, type NotebookRow, notebookRows, pathCommand, PLAN_NAME, planCount, rosterRows, taleRow, type PlanRow, planRows } from './plan';
import { holdOthers, releaseAll } from './overlay';
import { ask } from './ask';
import { HELP_ICON, openHelp } from './help';
import { addRead, openReadBack, type ReadEntry } from './readBack';
import { settings } from './settings';
import { IGNORED_KEYS } from './boot';
import { clearRun, exportRun, saveRun } from './store';
import { playCues, playSound, sfx, stopCues } from './audio/sound';

/** 変化の一覧の色分け：悪い変化は差し色 */
function changeTone(text: string): string {
  if (/^(よい|悪い)効果：/.test(text)) return text.startsWith('よ') ? 'good' : 'bad';
  if (/^(絶望値|気配) \+/.test(text)) return 'bad';
  if (/感染した|噛まれた|恐怖 \+|信頼 −/.test(text)) return 'bad';
  if (/^仲間：|真相の断片|信頼 \+|恐怖 −|感染を防いだ|進行が止まった/.test(text)) return 'good';
  if (/^絶望値 −/.test(text)) return 'good';
  if (/−|がない|失|果たせなく|状態「|疲労|置いていった|入りきらなかった|これ以上/.test(text)) return 'bad';
  if (/\+|治った|達成|果たした|解読|手に入れた|見つけた|おさまった/.test(text)) return 'good';
  return '';
}

/** 上の欄の「タイトルに戻る」：開いたドアから外へ出る矢印（16×14のドット絵、本作オリジナル） */
const EXIT_ICON =
  '<svg class="exit-icon" viewBox="0 1 16 14" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" d="M1 1h5v14H1zM4 7v2h1V7zM6 1h4v4H9V2H6zM9 11h1v3H6v-1h3zM7 7h4V5h1v1h1v1h1v2h-1v1h-1v1h-1V9H7z"/></svg>';
const esc = (t: string): string => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);

/** アイテムの説明。武器には重さとAPを添える（P4） */
function itemDesc(def: ItemDef): string {
  return def.weapon ? `${def.description}［${weaponWeightText(def.weapon)}］` : def.description;
}

/** 装備・物置の画面で選んだもの：持ち物・装備中・素材・物置・空いた装備の欄 */
type PickKind = 'inv' | 'eq' | 'mat' | 'store' | 'slot';
const SLOT_NAME: Record<EquipSlot, string> = { weapon: '武器', armor: '防具', accessory: '装身具' };
/** 持ち物の枠の数 */
const INV_SLOTS = 8;

/** 人物画面のページ */
const PERSON_TABS = [
  ['stats', '能力'],
  ['conds', '状態'],
  ['past', '過去'],
  ['mates', '仲間'],
] as const;
type PersonTab = (typeof PERSON_TABS)[number][0];
/** 記録画面のページ */
const RECORD_TABS = [
  ['city', '街'],
  ['log', '出来事'],
  ['truth', '真相'],
  ['echo', '正体'],
] as const;
type RecordTab = (typeof RECORD_TABS)[number][0];

type Panel = null | 'map' | 'equip' | 'person' | 'record' | 'craft' | 'kitchen' | 'modify' | 'storage' | 'mates' | 'quest' | 'escape' | 'clues' | 'trade' | 'care';

interface Cmd {
  label: string;
  sub?: string;
  disabled?: boolean;
  primary?: boolean;
  /** 戦闘：消費APをボタンの右上に出す */
  ap?: number;
  /** グリッドで1行ぜんぶを使う */
  wide?: boolean;
  /** 開く・閉じるボタン（開いているか） */
  toggle?: boolean;
  /** 一覧の行（作業台・料理・物置）：左の絵、右はしの短い文字、下の行（素材・足りない物。HTML） */
  img?: string;
  tag?: string;
  lines?: string[];
  /** この行の前に出す見出し */
  head?: string;
  /** 描き直したあとも同じボタンを選ぶための目印。なければボタンの文字を使う */
  key?: string;
  /** 読み進めるだけのボタン（「次へ」など）。続けて押してよい */
  read?: boolean;
  run: () => void;
}

const ACTION_KIND: Record<CombatActionId, string> = {
  attack: '近接攻撃',
  strong: '高威力',
  push: '崩す',
  guard: '防御',
  decoy: '囮',
  aim: '狙いをつける',
  heal: '治療',
  eat: '食事',
  shake: '拘束を解く',
  observe: '解読',
  answer: '残響',
  flee: '逃走',
  ask: '仲間',
  talk: '説得',
  throw: '全体',
  flare: '全員を止める',
  shoot: '射撃',
  blast: '射撃',
};

export function mountGame(
  root: HTMLElement,
  initial: RunState,
  /** タイトルへ戻る。start は、チュートリアルの最後で「本編を始める」を選んだ時 */
  onExit: (start?: boolean) => void,
  signal: AbortSignal,
  /** 周回の記録にまとめる。新しく解放されたキャラのidを返す */
  onProgress: (run: RunState) => string[] = () => [],
  /** チュートリアルでは、専用のコンテンツ（TUTORIAL）で遊ぶ。保存はしない */
  c: Content = CONTENT,
): void {
  let state = initial;
  /** このランのあいだに解放されたキャラ（結果画面で知らせる） */
  const unlockedNow: string[] = onProgress(initial);
  let panel: Panel = null;
  /** 導入：読んでいる場面と、選んだ続き。scenes が null なら、読み方をまだ選んでいない（前に読んだキャラ） */
  const pro: { scenes: PrologueScene[] | null; at: number; pick: number | null } = { scenes: null, at: 0, pick: null };
  if (initial.phase === 'prologue' && !prologueRead(initial.player.characterId)) pro.scenes = prologueScenes(initial, c);
  /** 場面のページ（画面だけの状態。開き直すと、その場面の1枚目から） */
  let pageKey: string | null = null;
  let pageAt = 0;
  /** 絵・音楽・血しぶき（ページのない場面では null） */
  let page: PageView | null = null;
  /** 効果音と演出を出し終えたページ（描き直してもくり返さない） */
  let pagePlayed = -1;
  /** 驚かせるページの前に、画面を暗くして待っているあいだのタイマー */
  let jumpWait: number | undefined;
  /** 特性を選ぶ前の1枚：「次へ」を押して選ぶ画面に進んだのは何個目か、もう光らせたのは何個目か */
  let perkRead = 0;
  let perkFlashed = 0;
  /** 後日談のあとの知らせで鳴らす音 */
  const END_CUES: ReadonlySet<Cue> = new Set<Cue>(['questDone', 'itemGet', 'found']);
  let heldCues: Cue[] = [];
  signal.addEventListener('abort', stopCues);
  let queue: CombatAction[] = [];
  let target: number | null = null;
  /** 戦闘：残響の詳しい欄を開いているか */
  let echoOpen = false;
  let toast = '';
  /** 残響に応える：入力中の応え方（null なら入力していない） */
  let answering: number[] | null = null;
  /** 装備画面でタップしたアイテム */
  let picked: { kind: PickKind; key: string | number } | null = null;
  /** 装備画面で、直前の操作（使う・装備するなど）の結果。画面の下の欄に出す */
  let equipNote: ResultView | null = null;
  /** 都市マップで選んでいる地点 */
  let mapSel: string | null = null;
  /** 戦闘の「その他」を開いているか（画面だけの状態。戦闘が終わると閉じる） */
  let combatMore = false;
  /** 都市マップの「脱出計画」を開いているか */
  /** 脱出計画を、地図から開いたか（閉じたら地図にもどる） */
  let planFromMap = false;
  /** 人物画面：見ているページ、選んでいる仲間 */
  let personTab: PersonTab = 'stats';
  let mateAt: string | null = null;
  /** 質店の取引：もらう・渡すのどちらを見ているか */
  let tradeTab: 'buy' | 'sell' = 'sell';
  /** 診療所で渡す素材 */
  let carePay = '';
  /** 記録画面：見ているページ、選んでいるエコー */
  let recordTab: RecordTab = 'city';
  let echoAt: string | null = null;
  /** 上の欄を、顔・能力値まで開いているか（ふだんは2行に縮める） */
  let hudOpen = false;
  /** 拠点で見ている部屋（画面だけの状態。拠点を出ると居間に戻る） */
  let room: Room = 'living';
  /** 拠点のコマンドの結果を出している専用の画面（休む・料理・ニュース・仲間と話すなど） */
  let actView: ActScreen | null = null;
  /** ニュースの、いま開いているページ */
  let newsAt = 0;
  /** 専用の画面を開いたボタンの名前（戻ったときに、同じボタンを選んでおく） */
  let actFrom: string | null = null;
  /** 作業台・車の改造・物置の画面で、直前の操作の結果 */
  let panelNote: ResultView | null = null;
  /** 専用の画面でもう見せた結果。部屋に戻ったとき、同じ文をくり返さない */
  let seenResult = '';
  const resultKey = (r: ResultView | null): string => (r ? JSON.stringify([r.text, r.changes]) : '');

  // 画面の種類（data-view）：explore＝探索・拠点・各パネル、combat＝戦闘専用、map＝都市マップ専用。
  // 並び順は戦闘の表示順（ターン→自分→敵→騒音・状態→結果→予約→コマンド→実行）に合わせ、
  // 画面の種類ごとに要らない欄をCSSで隠す。
  root.innerHTML = `
    <main class="screen game-screen" data-view="explore">
      <section class="card hud" aria-label="主人公の状態">
        <div class="hud-top"><span class="brand">ROADKILL</span><span class="hud-clock"></span><span class="hud-noise"></span><button type="button" class="menu-btn help-btn" aria-label="ヘルプ" title="ヘルプ">${HELP_ICON}</button><button type="button" class="menu-btn exit-btn" aria-label="タイトルに戻る" title="タイトルに戻る">${EXIT_ICON}</button></div>
        <div class="hud-body">
          <img class="portrait" alt="" width="96" height="96">
          <div class="hud-mates"></div>
          <div class="hud-bars"></div>
          <dl class="hud-stats" aria-label="能力値"></dl>
        </div>
        <div class="hud-foot"><span class="hud-alerts"></span><span class="hud-meta"></span></div>
        <button type="button" class="hud-more" hidden></button>
      </section>
      <section class="card cb-head" aria-label="戦闘の状況"></section>
      <section class="card map-head" aria-label="都市マップ"></section>
      <section class="eq-head" aria-label="装備"></section>
      <section class="card scene-card">
        <div class="scene-head"><span class="scene-label"></span><button type="button" class="quest-mark" hidden></button><span class="scene-right"></span></div>
        <div class="scene-frame"><canvas class="scene" aria-hidden="true"></canvas><canvas class="blood" aria-hidden="true" hidden></canvas><img class="act-mate" alt="" hidden></div>
        <button type="button" class="read-btn">▲ 読み返す</button>
      </section>
      <section class="cb-enemies" aria-label="敵"></section>
      <section class="cb-status" aria-label="騒音と状態"></section>
      <section class="card text-window" aria-live="polite">
        <div class="text-body">
          <h2 class="msg-head"></h2>
          <div class="thinker" hidden><img alt="" width="36" height="36"><span></span></div>
          <p class="message"></p>
          <ul class="changes"></ul>
          <div class="text-pad" aria-hidden="true"></div>
        </div>
        <button type="button" class="text-next" hidden></button>
      </section>
      <p class="lesson" role="note" aria-live="polite" hidden></p>
      <div class="room-tabs" role="group" aria-label="部屋を移る"></div>
      <section class="cmd-window">
        <div class="cmd-info"></div>
        <div class="cmds" role="menu"></div>
        <div class="cmd-foot"></div>
      </section>
      <nav class="tabbar"></nav>
      <section class="cb-logfull" role="dialog" aria-modal="true" aria-label="戦闘ログ" hidden>
        <div class="clf-head"><span>戦闘ログ</span><button type="button" class="clf-close">閉じる ×</button></div>
        <div class="clf-body" tabindex="0"></div>
      </section>
      <section class="cb-tell card" role="dialog" aria-modal="true" aria-label="このターンの出来事" hidden>
        <div class="cbt-body" role="log" aria-live="polite" tabindex="-1"></div>
        <button type="button" class="cbt-next">次へ ▶</button>
      </section>
    </main>
  `;
  const q = <T extends Element>(sel: string): T => {
    const el = root.querySelector<T>(sel);
    if (!el) throw new Error(`要素がありません: ${sel}`);
    return el;
  };
  const screenEl = q<HTMLElement>('.game-screen');
  const brandEl = q<HTMLElement>('.brand');
  const clockEl = q<HTMLElement>('.hud-clock');
  const barsEl = q<HTMLElement>('.hud-bars');
  const hudMatesEl = q<HTMLElement>('.hud-mates');
  const statsEl = q<HTMLElement>('.hud-stats');
  const metaEl = q<HTMLElement>('.hud-meta');
  const alertsEl = q<HTMLElement>('.hud-alerts');
  const cbHeadEl = q<HTMLElement>('.cb-head');
  const mapHeadEl = q<HTMLElement>('.map-head');
  const eqHeadEl = q<HTMLElement>('.eq-head');
  const cbEnemiesEl = q<HTMLElement>('.cb-enemies');
  const cbStatusEl = q<HTMLElement>('.cb-status');
  const logFullEl = q<HTMLElement>('.cb-logfull');
  const logFullBody = q<HTMLElement>('.clf-body');
  const portrait = q<HTMLImageElement>('img.portrait');
  const hudEl = q<HTMLElement>('.hud');
  const moreBtn = q<HTMLButtonElement>('.hud-more');
  const hudNoiseEl = q<HTMLElement>('.hud-noise');
  const roomTabsEl = q<HTMLElement>('.room-tabs');
  const textBody = q<HTMLElement>('.text-body');
  const textPad = q<HTMLElement>('.text-pad');
  const textNext = q<HTMLButtonElement>('.text-next');
  const frameEl = q<HTMLDivElement>('.scene-frame');
  const canvas = q<HTMLCanvasElement>('canvas.scene');
  const bloodEl = q<HTMLCanvasElement>('canvas.blood');
  bloodEl.width = BLOOD_W;
  bloodEl.height = BLOOD_H;
  const mateEl = q<HTMLImageElement>('img.act-mate');
  const labelEl = q<HTMLElement>('.scene-label');
  const rightEl = q<HTMLElement>('.scene-right');
  const questMarkEl = q<HTMLButtonElement>('button.quest-mark');
  const textWin = q<HTMLElement>('.text-window');
  const headEl = q<HTMLElement>('.msg-head');
  const thinkerEl = q<HTMLElement>('.thinker');
  const lessonEl = q<HTMLElement>('.lesson');
  const msgEl = q<HTMLParagraphElement>('.message');
  const changesEl = q<HTMLUListElement>('.changes');
  const cmdWin = q<HTMLElement>('.cmd-window');
  /** 「次へ」の連打が、次の画面の選択肢を選んでしまわないようにする（GDD C152） */
  const guard = confirmGuard();
  let lastScreen: Screen = 'read';
  cmdWin.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element) || !e.target.closest('button.cmd')) return;
      if (guard.blocks(performance.now())) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else guard.clear();
    },
    { capture: true },
  );
  const infoEl = q<HTMLDivElement>('.cmd-info');
  const cmdsEl = q<HTMLDivElement>('.cmds');
  const footEl = q<HTMLDivElement>('.cmd-foot');
  const tabsEl = q<HTMLElement>('.tabbar');

  q<HTMLButtonElement>('.exit-btn').addEventListener('click', () => {
    if (state.phase === 'result') onExit();
    else void ask(root, { ...(c.tutorial?.exit ?? { title: 'タイトルに戻る', text: '進み具合は、保存してあります。\nタイトルに戻りますか？' }), yes: '戻る', no: 'やめる' }, signal).then((yes) => (yes ? onExit() : undefined));
  });
  /** ヘルプを開く（GDD C148）。戦闘中は「戦い」を先に見せる */
  const showHelp = (): void => {
    const from = document.activeElement;
    openHelp(root, c.text.help, state.phase === 'combat' ? 'fight' : 'basics', signal, () => {
      if (from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true });
    });
  };
  q<HTMLButtonElement>('.help-btn').addEventListener('click', showHelp);
  /** 読んだ文の控え（GDD C156）。この画面を閉じるまでのあいだだけ覚えておく */
  let reads: readonly ReadEntry[] = [];
  const readBtn = q<HTMLButtonElement>('.read-btn');
  const showReads = (): void => {
    const from = document.activeElement;
    skipTyping();
    openReadBack(root, reads, changeTone, signal, () => {
      // 続けて決定しても、もう一度開かないように、読んでいた画面のボタンへ戻す
      if (from instanceof HTMLElement && from !== readBtn && from.isConnected) from.focus({ preventScroll: true });
      else focusFirst();
    });
  };
  readBtn.addEventListener('click', showReads);

  /** 上の欄のくわしい中身（顔・能力値・部品・同行）を、開く・たたむ */
  const toggleHud = (): void => {
    hudOpen = !hudOpen;
    markHudHint();
    sfx.move();
    render();
  };
  // 欄のどこを押しても開く（中のほかのボタンは、そのボタンの働きのまま）
  hudEl.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (moreBtn.hidden || (b && b !== moreBtn)) return;
    toggleHud();
  });

  // 用意された場面の絵（512×288）は2倍、コードで描いた場面（256×144）は網点にして4倍で、ぼかさずに写す
  const SCALE = 4;
  const small = document.createElement('canvas');
  small.width = SCENE_W;
  small.height = SCENE_H;
  const g = small.getContext('2d', { willReadFrequently: true });
  canvas.width = SCENE_W * SCALE;
  canvas.height = SCENE_H * SCALE;
  const big = canvas.getContext('2d');
  if (!g || !big) throw new Error('Canvas 2D が使えません');
  big.imageSmoothingEnabled = false;
  // 用意された絵（顔・敵）が読めたら描き直す
  void artReady.then(() => {
    if (!signal.aborted) render();
  });

  // ---------------------------------------------------------------- 文字送り
  let typingTimer: number | undefined;
  let shownText = '';
  let fullText = '';
  /** 拠点とエリアのタイルの画面か。本文は、欄の中だけをページ送りする */
  const tiled = (): boolean => screenEl.classList.contains('tiled');
  /** 本文の1ページの高さ（行の途中で切れないように、行の高さの倍数にする） */
  const pageStep = (): number => {
    const lh = parseFloat(getComputedStyle(msgEl).lineHeight) || 28;
    return Math.max(1, Math.floor((textBody.clientHeight + 1) / lh)) * lh;
  };
  const markOverflow = (): void => {
    textWin.classList.toggle('more', !tiled() && textWin.scrollHeight > textWin.clientHeight + 4 && textWin.scrollTop + textWin.clientHeight < textWin.scrollHeight - 4);
    if (!tiled()) {
      textNext.hidden = true;
      textBody.style.maxHeight = '';
      textPad.style.height = '';
      return;
    }
    // 「続き」の行を出すと本文の欄が1行ぶん低くなるので、要るかどうかを先に測ってから、もう一度数える
    const top = textBody.scrollTop;
    const count = (): number => Math.max(1, Math.ceil((textPad.offsetTop - textBody.offsetTop - 2) / pageStep()));
    textNext.hidden = true;
    textPad.style.height = '0';
    textBody.style.maxHeight = '';
    if (count() < 2) return;
    textNext.hidden = false;
    const step = pageStep();
    const pages = count();
    // 行の途中で切れた字が見えないように、欄の高さを行の倍数にそろえる
    textBody.style.maxHeight = `${step}px`;
    // 最後のページも、行の頭から始められるだけの余白を足す
    textPad.style.height = `${Math.max(0, (pages - 1) * step + textBody.clientHeight - (textPad.offsetTop - textBody.offsetTop))}px`;
    textBody.scrollTop = top;
    const at = Math.min(pages, Math.round(textBody.scrollTop / step) + 1);
    textNext.textContent = at < pages ? `続き ▼ ${at}/${pages}` : `はじめへ ▲ ${at}/${pages}`;
  };
  /** 本文の次のページへ。最後まで来たら、loop の時だけ、はじめのページへもどる */
  const pageText = (loop = true): boolean => {
    if (textNext.hidden) return false;
    const step = pageStep();
    const last = textBody.scrollTop + textBody.clientHeight >= textBody.scrollHeight - 4;
    if (last && !loop) return false;
    textBody.scrollTop = last ? 0 : (Math.round(textBody.scrollTop / step) + 1) * step;
    sfx.move();
    markOverflow();
    return true;
  };
  /** 「次へ」を押した時：出しかけの文や、まだ見せていない続きがあれば、先にそれを見せる（読まないまま進まない） */
  const readOn = (): boolean => skipTyping() || pageText(false);
  textWin.addEventListener('scroll', markOverflow);
  window.addEventListener('resize', markOverflow, { signal });
  void document.fonts?.ready.then(markOverflow);
  const personName = (id: string): string => (c.companions.find((x) => x.id === id) ?? byId(c.characters, id)).name;
  /** who＝文の上に、小さな顔と名前の札を出す人（主人公が心の中で思ったことと、仲間の一言） */
  const typeText = (head: string, text: string, changes: string[], who: string | null = null): void => {
    headEl.textContent = head;
    headEl.hidden = !head;
    if (who) {
      (thinkerEl.firstElementChild as HTMLImageElement).src = closeFaceUrl(who);
      (thinkerEl.lastElementChild as HTMLElement).textContent = personName(who);
    }
    thinkerEl.hidden = !who;
    changesEl.innerHTML = '';
    for (const ch of changes) {
      const li = document.createElement('li');
      li.textContent = ch;
      li.className = changeTone(ch);
      changesEl.appendChild(li);
    }
    if (text === shownText) {
      markOverflow();
      return;
    }
    shownText = text;
    fullText = text;
    textWin.scrollTop = 0;
    textBody.scrollTop = 0;
    window.clearInterval(typingTimer);
    if (settings.fastText || settings.fx === 'off') {
      msgEl.textContent = text;
      typingTimer = undefined;
      changesEl.hidden = false;
      markOverflow();
      return;
    }
    let i = 0;
    msgEl.textContent = '';
    changesEl.hidden = true;
    typingTimer = window.setInterval(() => {
      i += 2;
      msgEl.textContent = fullText.slice(0, i);
      if (i >= fullText.length) {
        window.clearInterval(typingTimer);
        typingTimer = undefined;
        changesEl.hidden = false;
      }
      markOverflow();
    }, 28);
  };
  /** 話の文を出して、読み返せるように控える。拠点やエリアのいつもの文・一覧の画面の説明は、typeText のまま（控えない） */
  const tellText = (head: string, text: string, changes: string[], who: string | null = null): void => {
    reads = addRead(reads, { place: labelEl.textContent ?? '', head, text, changes, who: who ? personName(who) : '', pick: false });
    typeText(head, text, changes, who);
  };
  /** 選んだことも、話の流れが分かるように控える */
  const notePick = (label: string): void => {
    reads = addRead(reads, { place: labelEl.textContent ?? '', head: '', text: label, changes: [], who: '', pick: true });
  };
  /** 心の声のページなら、主人公 */
  const thinker = (p: PageDef): string | null => (p.thought ? state.player.characterId : null);
  const skipTyping = (): boolean => {
    if (typingTimer === undefined) return false;
    window.clearInterval(typingTimer);
    typingTimer = undefined;
    msgEl.textContent = fullText;
    changesEl.hidden = false;
    markOverflow();
    return true;
  };
  // 押すと、文字送りを終わらせる。出し終わっていれば、次のページへ（「続き」のボタンも同じ）
  textWin.addEventListener('click', () => {
    if (!skipTyping()) pageText();
  });

  // ---------------------------------------------------------------- 敵の欄の台詞（一文字ずつ・激昂の差し色・叫びの短い揺れ）
  // 出しているあいだも操作は止めない。欄を作り直しても、続きから出す
  let voiceKey = '';
  let voiceAt = 0;
  let voiceTimer: number | undefined;
  let voiceShakeEnd = 0;
  let voicePaint = (): void => undefined;
  const voiceSeen = new Set<string>();
  const stopVoice = (): void => {
    window.clearInterval(voiceTimer);
    voiceTimer = undefined;
  };
  const skipVoice = (): void => {
    if (voiceTimer === undefined) return;
    stopVoice();
    voiceAt = Infinity;
    voicePaint();
  };
  const showVoice = (el: HTMLElement, key: string, text: string, enraged: boolean): void => {
    const line = `「${text}」`;
    const parts = voiceParts(line.slice(0, -1), enraged);
    const last = parts[parts.length - 1];
    if (last) last.text += '」';
    // まだ出していない文字も場所だけ取っておく（枠の高さと行の分かれ方が動かないように）
    voicePaint = () => {
      let left = voiceAt;
      const html = parts.map((p) => {
        const on = p.text.slice(0, Math.max(0, left));
        const off = p.text.slice(on.length);
        left -= p.text.length;
        // 「……」のあとで行を変える。ただし、閉じかっこだけが次の行に落ちないようにする
        const wrap = (t: string, rest = ''): string => esc(t).replace(/……/g, (m, at: number, all: string) => ((all.slice(at + 2) + rest).startsWith('」') ? m : `${m}<wbr>`));
        return `<span class="${p.hot ? 'hot' : ''}">${wrap(on, off)}${off ? `<span class="yet">${wrap(off)}</span>` : ''}</span>`;
      });
      el.innerHTML = `<span class="visually-hidden">${esc(line)}</span><span aria-hidden="true">${html.join('')}</span>`;
    };
    if (key !== voiceKey) {
      stopVoice();
      voiceKey = key;
      const fresh = !voiceSeen.has(key);
      voiceSeen.add(key);
      const type = fresh && !settings.fastText && settings.fx !== 'off';
      voiceAt = type ? 1 : Infinity;
      voiceShakeEnd = fresh && settings.fx !== 'off' && settings.shake && voiceShakes(text, enraged) ? performance.now() + 250 : 0;
      if (type) {
        voiceTimer = window.setInterval(
          () => {
            voiceAt++;
            voicePaint();
            if (voiceAt >= line.length) stopVoice();
          },
          enraged ? 22 : 45,
        );
      }
    }
    // 揺れているあいだに欄を作り直しても、揺れを付けなおす
    if (performance.now() < voiceShakeEnd) el.classList.add(settings.fx === 'weak' ? 'voice-shake-weak' : 'voice-shake');
    voicePaint();
  };
  cbEnemiesEl.addEventListener('click', skipVoice);
  signal.addEventListener('abort', stopVoice);

  // ---------------------------------------------------------------- 演出
  const playFx = (fx: string): void => {
    const cls = fxClasses(fx, settings);
    if (!cls.length) return;
    frameEl.classList.remove(...cls);
    void frameEl.offsetWidth;
    frameEl.classList.add(...cls);
    window.setTimeout(() => frameEl.classList.remove(...cls), 600);
  };

  // ---------------------------------------------------------------- 保存（GDD 16.3）
  /** 保存に失敗したら、次の操作を止めて、再試行か書き出しを出す */
  let saveFailed = false;
  const persist = (snapshot: RunState = state): void => {
    if (c.tutorial) return;
    if (snapshot.phase === 'result') {
      void clearRun();
      return;
    }
    void saveRun(snapshot).then((ok) => {
      if (signal.aborted || (snapshot !== state && snapshot !== rolled)) return;
      if (ok === saveFailed) {
        saveFailed = !ok;
        // サイコロを振っているあいだは、振り終わってから知らせる
        if (snapshot === state) render();
      }
    });
  };
  const renderSaveFailed = (): void => {
    typeText('保存に失敗しました', 'ブラウザの容量や設定のため、進行を保存できませんでした。\nもう一度保存するか、ファイルに書き出してから続けてください。', []);
    renderCmds([
      { label: 'もう一度保存する', primary: true, run: () => persist() },
      { label: 'ファイルに書き出す', run: () => exportRun(state) },
      { label: '保存せずに続ける', sub: 'ページを閉じると、ここまでの進行が消えることがあります', run: () => ((saveFailed = false), render()) },
    ]);
  };

  // ---------------------------------------------------------------- エンジン呼び出し
  /** サイコロを振っているあいだの、振ったあとの状態。止まって「次へ」を押すまで、画面は振る前のまま */
  let rolled: RunState | null = null;
  const act = (cmd: Command): void => {
    if (saveFailed || rolled) return;
    // チュートリアルの最後：本編を始めるか、タイトルへ
    if (c.tutorial && cmd.type === 'choose' && cmd.choiceId.startsWith('exit:')) {
      onExit(cmd.choiceId === 'exit:start');
      return;
    }
    const from = buttonKey(document.activeElement instanceof HTMLButtonElement ? document.activeElement : undefined);
    let next: RunState;
    try {
      next = step(state, cmd, c);
    } catch (e) {
      sfx.cancel();
      toast = (e as Error).message;
      render();
      return;
    }
    toast = '';
    if (cmd.type === 'explore' && settings.fx !== 'off') {
      startSearch(next, () => commit(cmd, next, from));
      return;
    }
    if (!next.lastRoll || !settings.dice) {
      persist(next);
      commit(cmd, next, from);
      return;
    }
    // 出目はもう決まっているので、先に保存する（閉じて開き直しても、振り直しにはならない）
    rolled = next;
    const over = next.phase === 'result';
    if (!over) persist(next);
    const ae = state.event;
    const ch = cmd.type === 'choose' && ae ? visibleChoices(state, c).find((x) => x.id === cmd.choiceId) : undefined;
    const title = cmd.type === 'choose' ? (ch?.label ?? '') : `${vehicleDef(state, c).name}を直す`;
    const statName = STAT_NAME[next.lastRoll.stat];
    const mod = next.lastRoll.mod;
    // 修理は、時間が進んでから振る。夜になるなどで合計が変わった時は、進んだあとの内訳を出す
    const parts = ch ? partsText(statName, choiceCheckParts(state, c, ch), mod) : partsText(statName, repairParts(state, c), mod) || partsText(statName, repairParts(next, c), mod);
    openDice(screenEl, { roll: next.lastRoll, title, statName, parts }, signal, () => {
      rolled = null;
      if (over) persist(next);
      commit(cmd, next, from);
    });
  };
  /** 「付近を探索中…」（GDD C125）。何が起きるかはもう決まっているので、先に保存する（閉じて開き直しても、やり直しにはならない） */
  let search: { at: number; nth: number; dots: number; end: () => void } | null = null;
  const startSearch = (next: RunState, done: () => void): void => {
    rolled = next;
    const over = next.phase === 'result';
    if (!over) persist(next);
    const timer = window.setTimeout(() => search?.end(), SEARCH_MS);
    const stop = (): void => window.clearTimeout(timer);
    signal.addEventListener('abort', stop);
    search = {
      at: performance.now(),
      nth: next.stats.explores,
      dots: 0,
      end: () => {
        stop();
        signal.removeEventListener('abort', stop);
        search = null;
        rolled = null;
        screenEl.classList.remove('searching');
        if (over) persist(next);
        done();
      },
    };
    showSearch();
    drawFrame();
  };
  const searchNow = (): ReturnType<typeof searchFrame> | null => (search ? searchFrame(performance.now() - search.at, search.nth, reduce || settings.fx === 'weak') : null);
  /** 本文を「付近を探索中…」にする。ボタンは、場所を空けたまま見えなくする（画面が上下に動かないように） */
  const showSearch = (): void => {
    const f = searchNow();
    if (!search || !f) return;
    screenEl.classList.add('searching');
    const text = `${c.text.explore.searching}${'…'.repeat(f.dots)}`;
    if (f.dots !== search.dots) {
      search.dots = f.dots;
      playSound('step');
    }
    if (msgEl.textContent === text) return;
    skipTyping();
    headEl.hidden = true;
    thinkerEl.hidden = true;
    changesEl.innerHTML = '';
    shownText = fullText = text;
    msgEl.textContent = text;
    textBody.scrollTop = 0;
    markOverflow();
  };
  /** 探索中は、どこを押しても・どのキーでも、すぐ結果へ進む。ほかの操作は受け付けない */
  const skipSearch = (e: Event): void => {
    if (!search) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (performance.now() - search.at > SEARCH_GUARD) search.end();
  };
  screenEl.addEventListener('click', skipSearch, { capture: true });
  window.addEventListener(
    'keydown',
    (e) => {
      if (!search || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.repeat || IGNORED_KEYS.has(e.key)) e.preventDefault();
      else skipSearch(e);
    },
    { signal, capture: true },
  );

  /** 操作のあとの状態に進めて、音と画面を出す */
  const commit = (cmd: Command, next: RunState, from: string | null): void => {
    const before = state;
    if (cmd.type === 'choose') {
      const label = visibleChoices(before, c).find((x) => x.id === cmd.choiceId)?.label;
      const mate = cmd.mateId ? `（${personName(cmd.mateId)}にまかせる）` : '';
      if (label) notePick(label + mate);
    }
    state = next;
    for (const id of onProgress(state)) if (!unlockedNow.includes(id)) unlockedNow.push(id);
    if (state.player.hp < before.player.hp) {
      playFx('shake');
    } else if (state.event?.result?.fx && state.event.result !== before.event?.result) {
      const fx = state.event.result.fx;
      playFx(fx === 'sfx' ? 'flash' : fx);
    }
    const cues = soundCues(before, state, cmd, c);
    // クエストの後日談は静かに読ませて、達成の音は、そのあとの知らせで鳴らす
    const hold = epilogueOf(state, c) !== null;
    if (hold) heldCues.push(...cues.filter((x) => END_CUES.has(x)));
    playCues(hold ? cues.filter((x) => !END_CUES.has(x)) : cues);
    if (state.phase !== 'combat') {
      queue = [];
      target = null;
      answering = null;
    }
    picked = null;
    // 装備画面での操作の結果（「包帯を使った・体力 +4」など）は、画面の下の欄に出す
    equipNote = panel === 'equip' && state.lastResult && state.lastResult !== before.lastResult ? state.lastResult : null;
    actView = actScreen(cmd, state, c);
    newsAt = 0;
    // めくった瞬間に出せるように、挿絵は先に読んでおく
    for (const x of actView?.news?.story.pages ?? []) if (x.view?.startsWith('news_')) sceneImage(ILLUST + x.view);
    if (actView) {
      actFrom = from;
      panel = null;
      seenResult = resultKey(state.lastResult);
    }
    // サイコロを振ったあと・時間が進んだあとは、同じボタンが続けて押されても、2回目とは数えない
    if (state.phase !== 'combat' && ((state.lastRoll && settings.dice) || state.clock !== before.clock)) lastScreen = 'read';
    panelNote = null;
    if (panel === 'craft' || panel === 'kitchen' || panel === 'modify' || panel === 'storage' || panel === 'trade' || panel === 'care') {
      panelNote = state.lastResult;
      seenResult = resultKey(state.lastResult);
    }
    if (state.locationId !== before.locationId || (state.phase !== 'hub' && state.phase !== 'notice' && !actView)) room = 'living';
    // 移動したら地図を閉じる
    if (panel === 'map' && state.locationId !== before.locationId) panel = null;
    if (panel === 'escape' && state.phase !== 'hub') panel = null;
    if (panel === 'quest' && (!canManage() || state.locationId !== before.locationId)) panel = null;
    render();
    if (!cmdWin.contains(document.activeElement)) focusFirst();
    // 1ターン進んだとき・戦闘が始まったときは、出来事を大きな欄で語る
    if (state.phase === 'combat' && state.combat && (cmd.type === 'combatExecute' || before.phase !== 'combat')) openTell(state.combat.roundLog, before.phase !== 'combat');
  };

  // ---------------------------------------------------------------- 上の欄（顔・体力・絶望・能力値）
  // accent＝市松模様（絶望値）、hot＝赤（絶望値が最後の段階まで上がったとき）
  const bar = (label: string, value: string, pct: number, accent = false, hot = false): string =>
    `<div class="bar-row"><span>${label}</span><span>${value}</span></div><div class="bar${accent ? ' accent' : ''}${hot ? ' hot' : ''}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;

  /** 体力・精神・絶望（現在値／最大値）。通常のHUDと戦闘の上の欄で使う */
  /** 気配（騒音の残り）の出し方：目盛り */
  const noiseText = (noise: number): string => {
    const n = Math.min(5, Math.ceil(noise / 2));
    return '■'.repeat(n) + '□'.repeat(5 - n);
  };
  const vitalBars = (): string => {
    const s = state;
    const p = s.player;
    const hpMax = maxHp(s, c);
    return (
      `<div class="vital">${bar('体力', `${p.hp}/${hpMax}`, (p.hp / hpMax) * 100)}</div>` +
      `<div class="vital">${bar('精神', `${p.mind}/${p.mindMax}`, (p.mind / p.mindMax) * 100)}</div>` +
      `<div class="vital${despairStage(s.despair) >= 3 ? ' hot' : ''}">${bar('絶望', `${s.despair}/100`, s.despair, true, despairStage(s.despair) >= 3)}</div>`
    );
  };

  /** 重要な状態（感染・疲労・動揺・負傷などの状態異常）。差し色と文字で強調し、タップで「人物」を開く */
  const alertChips = (short = false): string => {
    const s = state;
    const p = s.player;
    const chips: string[] = [];
    if (p.infection !== null) {
      const stopped = p.suppressedUntil > s.clock;
      const stage = { none: '', latent: '潜伏', fever: '発熱', late: '末期' }[infectionStage(s)];
      chips.push(`<button type="button" class="chip alert cond" data-cond="infection">感染${p.infection}%・${stage}${stopped ? '（抑制中）' : ''}</button>`);
    }
    if (p.fatigue > 0) chips.push(`<button type="button" class="chip alert cond">疲労${p.fatigue}</button>`);
    if (shaken(s, c)) chips.push('<button type="button" class="chip alert cond">動揺</button>');
    for (const x of p.conditions) chips.push(`<button type="button" class="chip alert cond" data-cond="${x.id}">${esc(byId(c.conditions, x.id).name)}</button>`);
    // ［サバイバーの勘］と、効いている料理（良いことなので、反転させない）
    if (lowHpBonus(s, c)) chips.push(`<button type="button" class="chip cond meal">勘+${lowHpBonus(s, c)}</button>`);
    const meal = activeMeal(s, c);
    if (meal) chips.push(`<button type="button" class="chip cond meal" aria-label="${mealText(meal)}">${short ? esc(meal.label) : mealText(meal)}</button>`);
    return chips.join('');
  };
  const bindAlerts = (el: HTMLElement): void => {
    el.querySelectorAll<HTMLButtonElement>('button.cond').forEach((b) =>
      b.addEventListener('click', () => {
        sfx.move();
        panel = 'person';
        personTab = 'conds';
        render();
        focusFirst();
      }),
    );
  };

  /** 上の欄を縮められる画面か（話を読む・選ぶ画面は全部。導入と結末は、もともと数字を隠している） */
  const canShrink = (): boolean => screenEl.dataset.view === 'explore' && state.phase !== 'prologue' && state.phase !== 'result' && !saveFailed;
  /** 恐怖がこの値から、上の欄の顔を暗くする */
  const MATE_AFRAID = 60;
  /** 日にちと時刻。チュートリアルは、本編の前の日 */
  const nowLabel = (): string => clockLabel(state.clock, dayOf(state.clock) - (c.tutorial ? 1 : 0));
  const renderHud = (): void => {
    const s = state;
    const p = s.player;
    // 上の欄の名前：遊んでいる間は操作キャラ（読みは横に小さく）。導入と結末は、題名のまま
    const me = byId(c.characters, p.characterId);
    brandEl.innerHTML = s.phase === 'prologue' || s.phase === 'result' ? 'ROADKILL' : `<span class="hud-name">${esc(me.name)}</span><small class="hud-kana">${esc(me.kana)}</small>`;
    clockEl.textContent = nowLabel();
    const face = closeFaceUrl(p.characterId);
    if (portrait.getAttribute('src') !== face) portrait.src = face;
    barsEl.innerHTML = vitalBars();
    statsEl.innerHTML = STATS.map((st) => `<div><dt>${STAT_NAME[st]}</dt><dd>${effectiveStat(s, c, st)}</dd></div>`).join('');
    const noise = s.areaNoise[s.locationId] ?? 0;
    const meta: string[] = [
      `<span class="meta-noise">気配 ${noiseText(noise)}</span>`,
      `<span>${planCount(s, c)}</span>`,
      ...(s.calamityId ? [`<span>${esc(byId(c.calamities, s.calamityId).name)}</span>`] : []),
    ];
    const comps = presentCompanions(s);
    if (comps.length) meta.push(`<span>同行 ${comps.map((x) => esc(companionDef(c, x.id).name) + (x.status === 'bitten' ? '（傷）' : '')).join('・')}</span>`);
    metaEl.innerHTML = meta.join('');
    // いっしょにいる仲間の顔。恐怖が高い人は、顔を暗くする
    hudMatesEl.innerHTML = comps
      .map((x) => `<img src="${closeFaceUrl(x.id)}" alt="${esc(companionDef(c, x.id).name)}${x.fear >= MATE_AFRAID ? '（怖がっている）' : ''}"${x.fear >= MATE_AFRAID ? ' class="afraid"' : ''}>`)
      .join('');
    hudNoiseEl.textContent = `気配 ${noiseText(noise)}`;
    // 上の欄は2行に縮めておく。押すと、能力値まで開く
    const small = canShrink();
    screenEl.classList.toggle('compact', small && !hudOpen);
    moreBtn.hidden = !small;
    moreBtn.textContent = hudOpen ? '▲ とじる' : '▼ 詳細';
    moreBtn.setAttribute('aria-expanded', hudOpen ? 'true' : 'false');
    moreBtn.setAttribute('aria-label', `${me.name}のくわしい状態を${hudOpen ? 'とじる' : '開く'}`);
    // 一度も開いたことがない間は、少し目立たせる
    moreBtn.classList.toggle('fresh', !hudHintDone());
    alertsEl.innerHTML = alertChips();
    bindAlerts(alertsEl);
  };

  // ---------------------------------------------------------------- 場面の絵
  const sceneId = (): string => {
    const s = state;
    // 結末の絵がまだない間：脱出の道に出ていたら、拠点ではなくその道の絵
    const road = s.phase === 'result' ? routeOf(s, c) : null;
    if (road) return byId(c.events, road.eventId).sceneId;
    const here = byId(c.locations, s.locationId).sceneId;
    if (s.event) {
      const id = byId(c.events, s.event.eventId).sceneId;
      // 「*」はどこでも起きるイベント：今いる場所の絵を使う
      return id === '*' ? here : id;
    }
    if (s.shop.inside && s.phase === 'area') return 'pawnshop';
    if (inClinic(s)) return c.clinic.sceneId;
    return here;
  };
  /** 絵の上の黒い帯に出す名前。地名と、依頼・出来事・店の名前はここだけに出し、本文の欄ではくり返さない */
  const sceneName = (): string => {
    const s = state;
    // 倒れた結末の絵（病んだあとの景色など）は、最後の場所とは限らない。地名は記録の表だけに出す
    if (s.phase === 'result') return s.outcome?.kind === 'defeat' && endingIllust() ? '' : lastPlace(s, c);
    const loc = byId(c.locations, s.locationId).name.replace(/（.*）/, '');
    // 活路へ向かう途中：まだ活路の話ではないと分かるようにする（GDD C131）
    if (s.pendingQuestStage && (s.phase === 'notice' || s.event)) {
      if (s.pendingQuestStage.step === 'ready') return `${loc} / ${byId(c.quests, s.pendingQuestStage.questId).title}`;
      return s.event ? `向かう途中 / ${byId(c.events, s.event.eventId).title}` : `${loc} / 向かう途中`;
    }
    if (s.event) {
      const ev = byId(c.events, s.event.eventId);
      // 「行進」と、拠点に戻った時の「続き」（GDD C107）は、拠点へ帰る道の途中で会う
      return `${ev.march || (ev.doubt === 2 && s.locationId === 'base') ? '帰り道' : loc} / ${ev.title}`;
    }
    if (s.shop.inside && s.phase === 'area') return `${loc} / ${c.shop.shopName}`;
    if (inClinic(s)) return `${loc} / ${c.clinic.name}`;
    // 後日談のあいだも、どの依頼の話かを帯に出す
    const ep = s.phase === 'notice' ? epilogueOf(s, c) : null;
    if (ep) return `${loc} / ${ep.title}`;
    // 街の崩壊は、いまいる場所ではなく街の出来事
    if (s.phase === 'notice' && s.notices[0]?.illust) return '灰見市';
    if (s.phase === 'hub') return c.text.safehouse.rooms[artRoom()].name;
    return byId(c.locations, s.locationId).name;
  };
  /** 絵に使う時間帯。導入は、その場面の時間帯 */
  const shownPeriod = (): ReturnType<typeof periodOf> => {
    // 休んだ時の襲撃は、眠っている途中の出来事（時計は、もう6時間進んでいる）
    if (state.event && byId(c.events, state.event.eventId).raid?.when === 'rest') return periodOf((state.base.lastRaid ?? state.clock) - REST_MINUTES / 2);
    return (state.phase === 'prologue' ? pro.scenes?.[pro.at]?.period : undefined) ?? periodOf(state.clock);
  };
  /** 雨が降っているか。導入では、雨の前の話だけ降らせない */
  const rainNow = (): boolean => !(state.phase === 'prologue' && pro.scenes?.[pro.at]?.dry);
  /** 絵に出す部屋（専用の画面では、そのコマンドの部屋） */
  const artRoom = (): Room => actView?.room ?? room;
  /** いま描く絵。拠点では部屋か専用の画面の絵、プロローグと記録では灰見市の全景 */
  const artId = (): string => {
    if (screenEl.dataset.view === 'record') return 'city_panorama';
    if (state.phase === 'prologue') return page?.art && !page.art.startsWith('enemy:') ? page.art : 'city_panorama';
    const shown = actView && newsScreen(actView, newsAt);
    const special = (actView && shown ? newsArtId(actView, shown) : actView?.art) ?? (panel === 'craft' ? 'act_workbench' : panel === 'kitchen' ? 'act_cook' : panel === 'modify' ? 'act_repair' : panel === 'storage' ? 'act_storage' : null);
    if (special && hasScene(special)) return carArt(state, c, special);
    if (page?.art && !page.art.startsWith('enemy:')) return page.art;
    const id = sceneId();
    // 狂痕の場面は、車のあるガレージで起きる（GDD C132）
    if (state.event && byId(c.events, state.event.eventId).kind === 'scar') return carArt(state, c, ROOM_ART.garage);
    return id === 'safehouse' && !state.event ? carArt(state, c, ROOM_ART[artRoom()]) : id;
  };

  /** 戦闘の結果の絵：倒れた敵の絵。まだ用意されていなければ、いまの場所の絵を暗くして代わりにする */
  let afterKey = '';
  const drawAfterArt = (): boolean => {
    const s = state;
    const r = s.combat?.result;
    if (r?.end !== 'felled') return false;
    const spriteId = c.enemies.find((e) => e.id === r.enemyId)?.spriteId ?? '';
    const down = fallenSprite(spriteId);
    const id = sceneId();
    const blackout = s.worldChanges.some((x) => byId(c.worldChanges, x).effects.blackout);
    const art = down ? null : sceneArt(id, { period: periodOf(s.clock), blackout, fire: false, rainy: true, blockade: false });
    const key = `${spriteId}|${down ? 'down' : art ? 'art' : 'code'}|${id}`;
    if (key === afterKey) return true;
    afterKey = key;
    if (down) {
      big.drawImage(down, 0, 0, canvas.width, canvas.height);
      return true;
    }
    if (art) big.drawImage(art.cv, 0, 0, canvas.width, canvas.height);
    else {
      drawScene(g, id, { period: periodOf(s.clock), blackout, rain: false, frame: 0 });
      inkify(g, SCENE_W, SCENE_H);
      big.drawImage(small, 0, 0, canvas.width, canvas.height);
    }
    // 4マスに1つだけ絵を残して、インクで塗りつぶす
    const px = canvas.width / ART_W;
    big.fillStyle = INK.ink;
    for (let y = 0; y < canvas.height / px; y++)
      for (let x = 0; x < ART_W; x++) if (y % 2 === 1 || x % 2 === 1) big.fillRect(x * px, y * px, px, px);
    return true;
  };

  /** 物語の挿絵のファイル名の頭（scene_ev_○○.png）。どの回でも同じ見せ方にする（雨の絵の月と太陽だけは隠す） */
  const ILLUST = 'ev_';
  const ILLUST_OPTS: ArtOpts = { period: '昼', blackout: false, fire: false, blockade: false, rainy: true };
  /** 顔の大写し：用意された敵の絵（256×384）の、上のほうだけを画面いっぱいに。顔の低い絵は、その分だけ下げる */
  const CLOSE_TOP = 6;
  const closeTop = (spriteId: string): number => (foeFaceY(spriteId) > 16 ? Math.round((foeFaceY(spriteId) / 100) * 384) - 46 : CLOSE_TOP);
  const drawCloseUp = (spriteId: string): boolean => {
    const img = enemySprite(spriteId, true);
    if (!img) return false;
    big.fillStyle = INK.ink;
    big.fillRect(0, 0, canvas.width, canvas.height);
    big.drawImage(img, 0, closeTop(spriteId), SCENE_W, SCENE_H, 0, 0, canvas.width, canvas.height);
    return true;
  };

  /** 特性を選ぶ前の1枚の挿絵 */
  const perkIllust = (): string | null => (perkShown() && hasScene(ILLUST + 'levelup') ? 'levelup' : null);

  /** 絵の中に字を描くときの書体 */
  const artFont = getComputedStyle(screenEl).fontFamily;
  let frame = 0;
  const paintFrame = (): void => {
    const s = state;
    // 戦闘の画面では場面の絵を隠し、敵の欄の絵だけを描く
    if (screenEl.dataset.view === 'combat') {
      drawEnemyArt();
      return;
    }
    if (screenEl.dataset.view === 'after' && drawAfterArt()) return;
    afterKey = '';
    if (jumpWait !== undefined) {
      big.fillStyle = INK.ink;
      big.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }
    // 挿絵：時間帯の暗さ・雨・火災は重ねない。用意されていなければ、場面の絵を出す
    // 影のイベントと発生の場面は、終わるまで同じ絵を出しておく
    const steady = screenEl.dataset.view === 'explore' && s.phase !== 'result' && s.event ? byId(c.events, s.event.eventId).illust : undefined;
    const shade = steady?.startsWith('shade_') ? steady : undefined;
    const illustId = search ? undefined : perkIllust() ?? endingIllust() ?? (screenEl.dataset.view === 'explore' ? (page?.illust ?? steady ?? (currentPages()?.pages[pageAt] ? null : nodeIllust(s, c)) ?? arrivalIllust(s, c)) : undefined);
    const illust = illustId ? sceneArt(carArt(s, c, ILLUST + illustId), ILLUST_OPTS) : null;
    if (illust) {
      big.drawImage(illust.cv, 0, 0, canvas.width, canvas.height);
      return;
    }
    if (screenEl.dataset.view === 'explore' && page?.art?.startsWith('enemy:') && drawCloseUp(page.art.slice(6))) return;
    // 感染していた仲間の顔（驚かせる演出を切っていれば、文章だけ）
    const face = screenEl.dataset.view === 'explore' && s.phase === 'event' ? s.event?.result?.face : undefined;
    if (face && jumpLevel(settings, false) !== 'off' && drawCloseUp(face)) return;
    const news = actView && screenEl.dataset.view === 'act' ? newsScreen(actView, newsAt) : null;
    if (news && drawNews(big, news, actView?.news?.story.when !== 'dark', artFont)) return;
    const id = artId();
    const period = shownPeriod();
    const blackout = s.worldChanges.some((x) => byId(c.worldChanges, x).effects.blackout);
    const art = sceneArt(id, {
      period,
      blackout,
      fire: s.worldChanges.includes('WC07'),
      rainy: rainNow(),
      // ふさがれた道のある場所（イベント中は別の場所にいるので出さない）
      blockade: id !== 'city_panorama' && !s.event && !page?.art && blockedEdges(s, c).some((x) => x.includes(s.locationId)),
    });
    if (art) {
      big.drawImage(art.cv, 0, 0, canvas.width, canvas.height);
      // 影の絵がまだ用意されていなければ、場所の絵に仮の黒い影を重ねる
      if (shade && !hasScene(ILLUST + shade)) drawShade(big, shade, canvas.width, canvas.height);
      if (rainNow()) drawArtRain(big, id, frame, canvas.width / ART_W);
      return;
    }
    // 用意された絵がまだ読めていないあいだは、コードで描いた場面を出す
    drawScene(g, s.phase === 'prologue' ? 'residential' : (page?.art?.startsWith('enemy:') ? null : page?.art) ?? sceneId(), { period, blackout, rain: true, frame });
    inkify(g, SCENE_W, SCENE_H, { lo: 0.06, hi: 0.42 });
    big.drawImage(small, 0, 0, canvas.width, canvas.height);
    if (shade && !hasScene(ILLUST + shade)) drawShade(big, shade, canvas.width, canvas.height);
  };
  const drawFrame = (): void => {
    const look = searchNow();
    if (look) {
      // 探索中：場所の絵の一部を、2倍に大きくして見せる
      const k = canvas.width / ART_W;
      big.setTransform(2, 0, 0, 2, -look.x * k * 2, -look.y * k * 2);
      paintFrame();
      big.setTransform(1, 0, 0, 1, 0, 0);
      showSearch();
      return;
    }
    paintFrame();
    // 記録画面の「街」：同じ絵を、欄の中に小さく出す
    const city = screenEl.dataset.view === 'record' ? infoEl.querySelector<HTMLCanvasElement>('.rec-city') : null;
    city?.getContext('2d')?.drawImage(canvas, 0, 0, city.width, city.height);
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = 0;
  const loop = (now: number): void => {
    if (signal.aborted) return;
    if (now - last > 120) {
      last = now;
      if (!(reduce || settings.fx === 'off')) frame++;
      drawFrame();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // ---------------------------------------------------------------- コマンド
  const cmdButton = (cmd: Cmd): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cmd${cmd.primary ? ' primary' : ''}${cmd.wide ? ' wide' : ''}${cmd.toggle !== undefined ? ' toggle' : ''}`;
    b.setAttribute('role', 'menuitem');
    if (cmd.toggle !== undefined) b.setAttribute('aria-expanded', cmd.toggle ? 'true' : 'false');
    b.disabled = !!cmd.disabled;
    const hasSub = !!cmd.sub || cmd.ap !== undefined;
    b.innerHTML = `<span class="cmd-body"><span class="cmd-label"></span>${hasSub ? `<span class="cmd-sub">${cmd.ap !== undefined ? `<b class="cmd-ap">${cmd.ap}AP</b>` : ''}</span>` : ''}</span>`;
    (b.querySelector('.cmd-label') as HTMLElement).textContent = cmd.label;
    if (cmd.sub) (b.querySelector('.cmd-sub') as HTMLElement).append(cmd.sub);
    if (cmd.key) b.dataset.key = cmd.key;
    if (cmd.read) b.dataset.read = '1';
    if (cmd.img) {
      b.classList.add('row');
      b.insertAdjacentHTML('afterbegin', `<img class="row-img" src="${cmd.img}" alt="">`);
      if (cmd.tag) b.querySelector('.cmd-label')?.insertAdjacentHTML('afterend', `<span class="row-tag">${esc(cmd.tag)}</span>`);
      b.querySelector('.cmd-body')?.insertAdjacentHTML('beforeend', (cmd.lines ?? []).map((x) => `<span class="row-line">${x}</span>`).join(''));
    }
    b.addEventListener('click', () => {
      if (b.disabled) return;
      sfx.decide();
      cmd.run();
    });
    b.addEventListener('mouseenter', () => {
      if (!b.disabled) b.focus({ preventScroll: true });
    });
    return b;
  };

  const renderCmds = (cmds: Cmd[], layout: 'grid' | 'grid3' | 'list' = 'grid'): void => {
    cmdsEl.innerHTML = '';
    cmdsEl.className = `cmds ${layout}`;
    for (const cmd of cmds) {
      if (cmd.head) cmdsEl.insertAdjacentHTML('beforeend', `<h3 class="list-head">${esc(cmd.head)}</h3>`);
      cmdsEl.appendChild(cmdButton(cmd));
    }
  };

  /** チュートリアルで、いまは選べないタイル */
  const shut = (t: Tile): boolean => !!c.tutorial && ('cmd' in t.run ? !tutorialAllows(state, c, t.run.cmd) : 'panel' in t.run);
  /** 選ぶものを、アイコン付きのタイルで並べる。cols を決めなければ、数に合わせて2列か3列 */
  const renderTiles = (tiles: Tile[], cols?: 2 | 3): void => {
    cmdsEl.innerHTML = '';
    const small = tiles.filter((t) => !t.wide);
    const n = cols ?? (small.length === 4 ? 2 : Math.min(3, small.length));
    // 2列で1つ余ったら、最後の1つを横いっぱいにする
    const odd = n === 2 && small.length % 2 ? small.at(-1) : undefined;
    cmdsEl.className = `cmds tiles tiles-${n}`;
    tiles.forEach((t, i) => {
      const b = cmdButton({
        label: t.label,
        ...(t.disabled || shut(t) ? { disabled: true } : {}),
        ...(t.primary && !shut(t) ? { primary: true } : {}),
        ...(t.wide || t === odd ? { wide: true } : {}),
        run: () => ('cmd' in t.run ? act(t.run.cmd) : 'panel' in t.run ? openPanel(t.run.panel) : t.run.do()),
      });
      b.classList.add('tile');
      b.dataset.key = t.key ?? t.icon ?? t.label;
      if (i < 9) b.dataset.num = String(i + 1);
      b.insertAdjacentHTML('afterbegin', t.who ? `<img class="tile-face" src="${closeFaceUrl(t.who)}" alt="">` : t.img ? `<img class="tile-img" src="${t.img}" alt="">` : t.mark ? traitIconSvg(t.mark) : t.icon ? iconSvg(t.icon) : '');
      if (t.sub.length) b.querySelector('.cmd-body')?.insertAdjacentHTML('beforeend', `<span class="cmd-sub">${t.sub.map((x) => `<span>${esc(x)}</span>`).join('')}</span>`);
      cmdsEl.appendChild(b);
    });
  };

  /** コマンド欄の下の操作領域（戦闘の「ターン実行」など）。キー操作ではコマンドの続きとして選べる */
  const renderFoot = (cmds: Cmd[], note = ''): void => {
    footEl.innerHTML = note;
    if (!cmds.length) return;
    const row = document.createElement('div');
    row.className = 'foot-cmds';
    for (const cmd of cmds) row.appendChild(cmdButton(cmd));
    footEl.appendChild(row);
  };
  /** キー操作とフォーカスの対象：コマンドと下の操作領域のボタン */
  const cmdButtons = (): HTMLButtonElement[] => [
    ...cmdWin.querySelectorAll<HTMLButtonElement>('.cmd-info button.slot, .cmd-info button.pv-btn, .cmd-info button.cmd, .cmds button.cmd, .cmd-foot button.cmd'),
    ...mapHeadEl.querySelectorAll<HTMLButtonElement>('button.cmd'),
    // 地図の場所（矢印で選べるように。行き先のボタンより後ろに置いて、開いた時に選ぶ所は変えない）
    ...infoEl.querySelectorAll<HTMLButtonElement>('button.cm-node'),
    // いまの部屋を先に（押せるタイルがない部屋では、ここに合わせる）
    ...roomTabsEl.querySelectorAll<HTMLButtonElement>('button.active'),
    ...roomTabsEl.querySelectorAll<HTMLButtonElement>('button:not(.active)'),
  ];
  const screenNow = (): Screen => {
    if (cmdButtons().some((b) => b.dataset.read)) return 'read';
    const ae = state.event;
    if (panel || actView || saveFailed) return 'free';
    if (state.phase === 'event' && ae) return `pick:${ae.eventId}:${ae.nodeId}:${ae.resolvedChoices.length}`;
    return canManage() && state.player.pendingPerks.length > 0 ? `pick:perk:${state.player.pendingPerks.length}` : 'free';
  };
  /** 画面を描き直したあと：選ぶ画面に変わっていたら、決定を少し待つ */
  const guardScreen = (): void => {
    const now = screenNow();
    if (needsPause(lastScreen, now)) guard.arm(performance.now());
    else if (now === 'read') guard.clear();
    lastScreen = now;
  };
  /** フォーカスを描き直しのあとも保つための目印（マスは data-key、コマンドは文字） */
  const buttonKey = (b: HTMLButtonElement | undefined): string | null => (b ? (b.dataset.key ?? b.querySelector('.cmd-label')?.textContent ?? null) : null);

  const showResultOr = (head: string, fallback: string, result: ResultView | null): void => {
    if (result) tellText(head, result.text || fallback, result.changes);
    else typeText(head, fallback, []);
  };
  /** 名前（data-key か文字）が同じボタンを選ぶ。なければ最初のボタン */
  const focusKey = (key: string | null): void => {
    const b = key ? cmdButtons().find((x) => !x.disabled && buttonKey(x) === key) : undefined;
    if (b) b.focus({ preventScroll: true });
    else focusFirst();
  };
  /** 拠点の部屋から開くパネル（閉じたら、開いたボタンを選んでおく） */
  const ROOM_PANELS: Panel[] = ['craft', 'kitchen', 'modify', 'storage', 'mates', 'quest', 'escape', 'trade', 'care'];
  /** 絵を並べて選ぶ、作る画面か */
  const crafting = (): boolean => panel === 'craft' || panel === 'kitchen' || panel === 'modify';
  const openPanel = (p: Panel): void => {
    // チュートリアルで開けるのは、地図だけ
    if (c.tutorial && p && p !== 'map') return;
    const was = panel;
    if (p && ROOM_PANELS.includes(p)) actFrom = buttonKey(document.activeElement instanceof HTMLButtonElement ? document.activeElement : undefined);
    panel = panel === p ? null : p;
    if (panel) sfx.menuOpen();
    planFromMap = panel === 'quest' && was === 'map';
    // 貸しがあれば品物から、なければ渡す物から見せる
    if (panel === 'trade') tradeTab = state.shop.credit > 0 ? 'buy' : 'sell';
    // 足りるほう、どちらも足りるなら多いほうを渡す
    if (panel === 'care') carePay = c.clinic.pay.slice().sort((a, b) => (state.materials[b] ?? 0) - (state.materials[a] ?? 0))[0] ?? '';
    picked = null;
    panelNote = null;
    craftAt = null;
    render();
    focusKey(crafting() ? craftAt : panel === 'care' ? `care:${carePay}` : panel === 'trade' ? `trade:${tradeTab}` : !panel && was && ROOM_PANELS.includes(was) ? actFrom : null);
  };
  /** 脱出計画を閉じる。地図から開いた時は、地図にもどる */
  const closePlan = (): void => {
    if (!planFromMap) {
      openPanel(null);
      return;
    }
    sfx.move();
    planFromMap = false;
    panel = 'map';
    render();
    focusKey('plan');
  };
  /** 専用の画面を閉じて、部屋（知らせ・戦闘があればそちら）へ */
  const closeAct = (): void => {
    if (skipTyping()) return;
    actView = null;
    render();
    focusKey(actFrom);
  };
  const enterRoom = (r: Room): void => {
    room = r;
    guard.clear();
    seenResult = resultKey(state.lastResult);
    render();
    window.scrollTo(0, 0);
    focusFirst();
  };
  const canManage = (): boolean => state.phase === 'hub' || state.phase === 'area';

  // ---------------------------------------------------------------- 各場面
  const renderPrologue = (): void => {
    const who = state.player.characterId;
    const go = (short: boolean): void => {
      pro.scenes = prologueScenes(state, c, short);
      render();
      focusFirst();
    };
    const done = (): void => {
      markPrologue(who);
      act({ type: 'begin' });
    };
    if (!pro.scenes) {
      typeText('', '街を出るまでの話は、前に読んでいる。', []);
      renderCmds([
        { label: '短く読む', primary: true, run: () => go(true) },
        { label: 'はじめから読む', run: () => go(false) },
        { label: '飛ばして始める', run: done },
      ]);
      return;
    }
    const scenes = pro.scenes;
    /** 次の場面へ。最後まで読んだら、ゲームを始める */
    const next = (): void => {
      if (pro.at >= scenes.length - 1) return done();
      pro.at++;
      pro.pick = null;
      render();
      focusFirst();
    };
    const scene = scenes[pro.at];
    const cur = currentPages();
    const p = cur?.pages[pageAt];
    if (scene && cur && p) {
      const last = pageAt >= cur.pages.length - 1 && (!scene.ask || pro.pick !== null);
      tellText('', p.text, [], thinker(p));
      renderCmds([
        {
          label: `${p.next ?? '次へ'} ▶`,
          read: true,
          primary: true,
          run: () => {
            if (readOn()) return;
            if (last) return next();
            pageAt++;
            render();
            focusFirst();
          },
        },
        // 押しまちがえて全部を飛ばさないように、1つの場面ずつ飛ばす
        ...(pro.at < scenes.length - 1 ? [{ label: 'この場面を飛ばす', run: next }] : []),
      ]);
      return;
    }
    if (!scene?.ask) return next();
    tellText('', scene.ask.text, []);
    renderTiles(
      scene.ask.choices.map((x, i): Tile => ({
        icon: x.label.startsWith('「') ? 'talk' : 'step',
        key: `ask:${i}`,
        label: x.label,
        sub: [],
        run: {
          do: () => {
            notePick(x.label);
            pro.pick = i;
            render();
            focusFirst();
          },
        },
      })),
      2,
    );
  };

  // ---------------------------------------------------------------- 場面のページ（めくるだけで、ゲームの状態は変えない）
  /** いまの場面のページ。なければ null */
  const currentPages = (): { key: string; pages: PageDef[] } | null => {
    if (state.phase === 'prologue') {
      const x = pro.scenes?.[pro.at];
      const pages = x && pro.pick !== null ? x.ask?.choices[pro.pick]?.pages : x?.pages;
      return pages ? { key: `prologue/${pro.at}/${pro.pick ?? ''}`, pages: shownPages(state, c, pages) } : null;
    }
    const ae = state.phase === 'event' ? state.event : null;
    if (ae && !ae.result) {
      const ev = byId(c.events, ae.eventId);
      const pages = shownPages(state, c, ev.nodes[ae.nodeId]?.pages ?? []);
      return pages.length ? { key: `${ev.id}/${ae.nodeId}`, pages } : null;
    }
    // 着いた時の場面（特性を選べる時は、選んだあとに出す）
    const ar = state.phase === 'area' && state.player.pendingPerks.length === 0 ? arrivalOf(state, c) : null;
    if (ar) return { key: `${state.locationId}/arrive/${ar.id}`, pages: shownPages(state, c, ar.pages) };
    const cal = state.phase === 'notice' ? calamityPages(state, c) : null;
    if (cal) return cal;
    const ep = state.phase === 'notice' ? epilogueOf(state, c) : null;
    return ep ? { key: `${ep.questId}/epilogue`, pages: ep.pages } : null;
  };
  /** 描く前に、いまのページの絵・音楽・血しぶきを決め、はじめて開いたページなら効果音と演出を出す */
  const updatePage = (): void => {
    const cur = currentPages();
    if ((cur?.key ?? null) !== pageKey) {
      pageKey = cur?.key ?? null;
      pageAt = 0;
      pagePlayed = -1;
      // めくった瞬間に出せるように、挿絵は先に読んでおく
      for (const x of cur?.pages ?? []) if (x.illust) sceneImage(ILLUST + x.illust);
      const end = arrivalOf(state, c)?.illust;
      if (end) sceneImage(ILLUST + end);
      const ask = nodeIllust(state, c);
      if (ask) sceneImage(ILLUST + ask);
      // 終えた活路の後日談と、そのあとに続く街の崩壊の知らせの分（結果の文を読んでいるあいだに）
      for (const x of epilogueOf(state, c)?.pages ?? []) if (x.illust) sceneImage(ILLUST + x.illust);
      for (const n of state.notices) if (n.illust) sceneImage(ILLUST + n.illust);
      // 選んだ結果と、その先の場面の挿絵も
      const node = state.phase === 'event' && state.event ? byId(c.events, state.event.eventId).nodes[state.event.nodeId] : undefined;
      for (const ch of node?.choices ?? []) for (const o of [ch.success, ch.failure]) {
        if (o?.illust) sceneImage(ILLUST + o.illust);
        if (o?.face) enemySprite(o.face, true);
        // 進んだ先の場面が、1枚目から挿絵のことがある
        const next = typeof o?.next === 'string' && state.event ? byId(c.events, state.event.eventId).nodes[o.next] : undefined;
        for (const x of next?.pages ?? []) if (x.illust) sceneImage(ILLUST + x.illust);
      }
      // 導入は、選んだ先と次の場面の分も読んでおく（1枚目から挿絵の場面があるため）
      if (state.phase === 'prologue')
        for (const sc of pro.scenes?.slice(pro.at, pro.at + 2) ?? [])
          for (const x of [...sc.pages, ...(sc.ask?.choices.flatMap((ch) => ch.pages) ?? [])]) if (x.illust) sceneImage(ILLUST + x.illust);
    }
    const p = cur?.pages[pageAt];
    const jumpKey = `${pageKey ?? ''}/${pageAt}`;
    const fresh = !!p && pagePlayed !== pageAt;
    // 見せたことのある「驚かせる演出」は、文章だけにする（いま開いているページは、描き直しても消さない）
    if (fresh || !p) jumpNow = p?.fx === 'jump' ? jumpLevel(settings, jumpSeen(state.runId, jumpKey)) : 'full';
    page = cur ? pageView(cur.pages, pageAt, jumpNow !== 'off') : null;
    // 導入で選ぶあいだも、挿絵を出しておく
    const ask = state.phase === 'prologue' && pro.pick === null ? pro.scenes?.[pro.at]?.ask : undefined;
    if (page && !p && ask?.illust) page.illust = ask.illust;
    if (page?.blood && settings.fx !== 'off') {
      if (bloodKey !== pageKey) drawBlood(bloodCtx, seedOf(pageKey ?? ''), settings.fx === 'weak', INK.accent);
      bloodKey = pageKey;
    } else bloodKey = null;
    bloodEl.hidden = bloodKey === null || screenEl.dataset.view !== 'explore';
    if (heldCues.length && (cur ? pageAt >= cur.pages.length : !epilogueOf(state, c))) {
      playCues(heldCues);
      heldCues = [];
    }
    if (!p || !fresh) return;
    pagePlayed = pageAt;
    if (p.fx !== 'jump') {
      if (p.sfx) playSound(p.sfx);
      if (p.fx) playFx(p.fx);
      return;
    }
    if (jumpNow === 'off') return;
    markJump(state.runId, jumpKey);
    if (jumpNow === 'weak') {
      playSound('heartbeat');
      return;
    }
    // 一拍、画面を暗くしてから、大写しと音を同時に出す
    jumpWait = window.setTimeout(() => {
      jumpWait = undefined;
      if (signal.aborted) return;
      render();
      focusFirst();
      if (p.sfx) playSound(p.sfx);
      playFx('jump');
    }, JUMP_WAIT_MS);
  };
  const JUMP_WAIT_MS = 420;
  let jumpNow: 'full' | 'weak' | 'off' = 'full';
  let bloodKey: string | null = null;
  const bloodCtx = bloodEl.getContext('2d') as CanvasRenderingContext2D;
  /** 文字から決まる数（同じ場面では同じ形の血しぶきになる） */
  const seedOf = (text: string): number => [...text].reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0, 7);
  /** ページを出す。最後まで読み終わっていたら false（選択肢や知らせを出す） */
  const renderPage = (): boolean => {
    const cur = currentPages();
    const p = cur?.pages[pageAt];
    if (!cur || !p) return false;
    tellText('', jumpWait === undefined ? p.text : '', [], thinker(p));
    renderCmds([
      {
        label: `${p.next ?? '次へ'} ▶`,
        read: true,
        primary: true,
        run: () => {
          if (jumpWait !== undefined || readOn()) return;
          // 着いた時の場面を読み終わったら、もう出さないように記録して、行動を選ぶ画面へ
          if (state.phase === 'area' && pageAt >= cur.pages.length - 1) {
            act({ type: 'arrive' });
            return;
          }
          pageAt++;
          render();
          focusFirst();
        },
      },
    ]);
    return true;
  };

  /** 手帳のページの枠。中の一覧（.nb-list）を返す（GDD C122・C127） */
  const notebookPage = (title: string, side: string, intro: string): { page: HTMLElement; list: HTMLElement } => {
    eqHeadEl.innerHTML = `<span class="eh-brand">ROADKILL</span><span class="eh-vitals">${side}</span><span class="eh-title">${esc(title)}</span>`;
    const page = document.createElement('section');
    page.className = 'nb-page';
    page.innerHTML = `<p class="nb-intro">${intro.split('\n').map((x) => `<span>${esc(x)}</span>`).join('')}</p><ul class="nb-list eq-scroll" tabindex="-1"></ul>`;
    infoEl.appendChild(page);
    return { page, list: page.querySelector<HTMLElement>('.nb-list')! };
  };
  /** 手帳の1行：場所の絵・見出し・部品の札・文 */
  const notebookRow = (r: NotebookRow, head: string, tag: string, body: string, done = false): HTMLElement => {
    const src = sceneThumbUrl(r.art);
    const li = document.createElement('li');
    if (done) li.className = 'done';
    li.innerHTML = `${src ? `<img src="${src}" alt="">` : '<i class="nb-blank"></i>'}<div><div class="nb-place"><b>${head}</b><span class="pv-tag${done ? ' full' : ''}">${tag}</span></div><div class="nb-note">${body}</div></div>`;
    // 絵がまだ読めていなければ、読めた時に入れる
    if (!src)
      void sceneReady(r.art).then(() => {
        const late = sceneThumbUrl(r.art);
        if (late && li.isConnected) li.querySelector('.nb-blank')?.replaceWith(Object.assign(document.createElement('img'), { src: late, alt: '' }));
      });
    return li;
  };
  /** 取材の名簿の行（GDD C142）。もう会った人は、線を引いて消す */
  const rosterList = (): HTMLElement[] => rosterRows(state, c).map((r) => notebookRow(r, esc(r.name), `${r.done ? '☑ ' : ''}${esc(r.area)}`, r.done ? '<span>もう会った</span>' : noteHtml(r), r.done));
  const noteHtml = (r: NotebookRow): string => r.lines.map((x) => `<span>${esc(x)}</span>`).join('');

  /** 手帳：画面いっぱいの1ページに、まだ見つけていない活路を、場所の絵といっしょに並べる（GDD C122） */
  const renderNotebook = (n: Notice): void => {
    const { page, list } = notebookPage(n.title, nowLabel(), n.text);
    list.append(...notebookRows(state, c).map((r) => notebookRow(r, esc(r.area), esc(r.part), noteHtml(r))), ...rosterList());
    watchMore(page);
    renderCmds([{ label: '手帳をしまう ▶', read: true, primary: true, run: () => act({ type: 'ackNotice' }) }]);
  };

  const renderNotice = (): void => {
    const n = state.notices[0];
    if (!n || renderPage()) return;
    if (n.view === 'notebook') {
      renderNotebook(n);
      return;
    }
    tellText(n.title, n.text, n.changes, n.who);
    renderCmds([{ label: '次へ ▶', read: true, primary: true, run: () => (readOn() ? undefined : act({ type: 'ackNotice' })) }]);
  };

  /** 仲間と話すコマンド（部屋のボタンと、2人いるときの相手選びで共通） */
  const talkCmd = (x: { id: string; talked: boolean }, label: string): Cmd => ({
    label,
    sub: x.talked ? 'もう話した（短い一言）' : '信頼が上がる',
    run: () => act({ type: 'talk', companionId: x.id }),
  });

  const renderHub = (): void => {
    const s = state;
    const text = roomText(s, c, room) + (room === 'living' && !c.tutorial ? `\nラジオ：${broadcastText(s, c)}` : '');
    // 部屋の名前は絵の上の帯に出ている
    showResultOr('', text, resultKey(s.lastResult) === seenResult ? null : s.lastResult);
    if (room === 'garage') renderGarageInfo();
    renderTiles(roomTiles(s, c, room));
    // 出かけるボタンはないので、はじめて外へ出るまでは、地図の場所を教える
    if (room === 'living' && s.stats.explores === 0 && !c.tutorial) footEl.innerHTML = '<p class="go-out">外へ出るときは、下の「地図」から。</p>';
    for (const r of ROOMS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `room-tab${r === room ? ' active' : ''}`;
      b.dataset.key = `room-${r}`;
      b.setAttribute('aria-pressed', r === room ? 'true' : 'false');
      b.innerHTML = `<span>${ROOM_TABS[r]}</span>${r !== room && roomMark(s, c, r) ? '<b class="room-mark">！</b>' : ''}`;
      b.addEventListener('click', () => {
        if (r === room) return;
        sfx.move();
        enterRoom(r);
      });
      roomTabsEl.appendChild(b);
    }
  };

  const modsHtml = (): string => {
    const ups = state.vehicle.upgrades.map((id) => byId(c.items, id).name);
    return `改造（${ups.length}/${upgradeSlots(state, c)}）：${ups.length ? esc(ups.join('・')) : '<span class="dim">まだない（脱出のとき役に立つ）</span>'}`;
  };
  /** ガレージ：集めた部品と、車の改造のようす */
  const renderGarageInfo = (): void => {
    const s = state;
    const box = document.createElement('div');
    box.className = 'panel card garage';
    box.innerHTML = `<ul class="part-list" aria-label="集めた部品">${c.parts
      .map((p) => {
        const has = s.parts.includes(p.id);
        return `<li class="${has ? 'has' : 'dim'}"><span aria-hidden="true">${has ? '■' : '□'}</span>${esc(p.name)}<span class="sr-only">${has ? '（ある）' : '（まだない）'}</span></li>`;
      })
      .join('')}</ul><p>${modsHtml()}</p>`;
    infoEl.appendChild(box);
  };

  /** 専用の画面：大きな絵、文章、変わったこと、下に「もどる」 */
  const renderAct = (v: ActScreen): void => {
    const story = v.news && newsAt < v.news.read ? v.news.story.pages[newsAt] : undefined;
    if (story) {
      tellText('', story.text, []);
      cmdsEl.innerHTML = '';
      cmdsEl.className = 'cmds list';
      const run = (): void => {
        if (readOn()) return;
        newsAt++;
        render();
        focusFirst();
      };
      renderFoot([{ label: `${story.next ?? '次へ'} ▶`, read: true, primary: true, run }]);
      return;
    }
    tellText('', v.result.text, v.result.changes);
    cmdsEl.innerHTML = '';
    cmdsEl.className = 'cmds list';
    renderFoot([{ label: v.next === 'raid' ? '耳をすます ▶' : v.next === 'notice' ? '次へ ▶' : 'もどる', read: true, primary: true, run: closeAct }]);
  };

  /** 仲間が2人いるとき：話す相手を選ぶ */
  const renderMateSelect = (): void => {
    typeText('', '誰と話す？', []);
    skipTyping();
    renderCmds(presentCompanions(state).map((x) => talkCmd(x, `${companionDef(c, x.id).name}と話す`)), 'list');
    renderFoot([{ label: 'もどる', primary: true, run: () => openPanel(null) }]);
  };

  /** 活路の場面へ向かうコマンド（拠点・エリア・地図で共通）。まだ見つけていなければ、題名は出さない */
  const questCmd = (st: QuestStageRef, label?: string): Cmd => {
    const s = state;
    const here = st.stage.area === s.locationId;
    const cost = here ? null : travelCost(s, c, st.stage.area);
    const title = foundTitle(s, c, st.questId);
    const lowHp = s.player.hp <= Math.floor(maxHp(s, c) * 0.3);
    const where = here ? `ここで始める・${QUEST_SCENE_MINUTES}分` : `${label ? '' : `${byId(c.locations, st.stage.area).name}・`}${(cost?.minutes ?? 0) + QUEST_SCENE_MINUTES}分・絶望+${cost?.despair ?? 0}`;
    return {
      label: label ?? `${st.sub ? '［寄り道］' : ''}${title ? `${title}：` : ''}${st.stage.label}`,
      sub: `${label && title ? `${title}・` : ''}${where}${st.stage.boss ? '・活路をふさぐ者' : ''}${lowHp ? '・体力が少ない' : ''}`,
      primary: !st.sub,
      disabled: !canManage() || (!here && !cost),
      run: () => act({ type: 'questDepart', questId: st.questId, stageId: st.stage.id }),
    };
  };

  /** 場面の帯の「◆活路を追う」：進めている活路があるときに出す。タップで脱出計画 */
  const renderQuestMark = (): void => {
    const s = state;
    const qid = s.currentQuestId;
    if (!qid || s.phase === 'prologue' || s.phase === 'combat' || s.phase === 'result') {
      questMarkEl.hidden = true;
      return;
    }
    const title = foundTitle(s, c, qid);
    const here = canManage() && availableQuestStages(s, c).some((x) => x.stage.area === s.locationId);
    questMarkEl.hidden = false;
    questMarkEl.textContent = here ? '◆ここに活路' : '◆活路を追う';
    questMarkEl.classList.toggle('here', here);
    questMarkEl.disabled = !canManage() || !!c.tutorial;
    const chasing = `活路を追っている${title ? `：${title}` : ''}`;
    questMarkEl.title = chasing;
    questMarkEl.setAttribute('aria-label', `${chasing}${here ? '（ここで先へ進める）' : ''}。${PLAN_NAME}を開く`);
  };
  questMarkEl.addEventListener('click', () => {
    if (!canManage()) return;
    sfx.move();
    openPanel('quest');
  });

  // 話している相手（仲間・八木質店の店主）を場面の絵に重ねる。胸から上の絵がまだなければ、顔の絵を額に入れて出す
  const mateNow = (): string | null => {
    const view = screenEl.dataset.view;
    if (view === 'act') return actView?.companionId ?? null;
    if (view !== 'explore' || panel || state.phase !== 'area') return null;
    return state.shop.inside ? c.shop.id : inClinic(state) ? c.clinic.id : null;
  };
  const renderMate = (): void => {
    const id = mateNow();
    mateEl.hidden = id === null;
    if (id === null) return;
    const full = bustUrl(id);
    const src = full || faceUrl(id);
    // どちらの絵もまだなければ、出さない
    mateEl.hidden = !src;
    mateEl.src = src;
    mateEl.classList.toggle('framed', !full);
    if (!full)
      void bustReady(id).then(() => {
        if (!signal.aborted && mateNow() === id && bustUrl(id)) renderMate();
      });
  };

  // 物々交換の店（P4）：渡した物の価値が帳面の「貸し」になり、その分だけ品物をもらえる
  const renderShop = (): void => {
    showResultOr('', c.shop.texts.again, resultKey(state.lastResult) === seenResult ? null : state.lastResult);
    renderTiles(shopTiles(state), 2);
  };
  const setTradeTab = (t: 'buy' | 'sell'): void => {
    if (tradeTab === t) return;
    sfx.move();
    tradeTab = t;
    panelNote = null;
    render();
    focusKey(`trade:${t}`);
  };
  /** 取引の専用の画面：もらう・渡すを切り替えて、品物を並べる */
  const renderTrade = (): void => {
    const s = state;
    const shop = c.shop;
    typeText('', panelNote?.text || shop.texts.trade, panelNote?.changes ?? []);
    skipTyping();
    const wanted = shopWanted(s, c);
    const row = document.createElement('div');
    row.className = 'pv-tabs';
    row.setAttribute('role', 'tablist');
    for (const [id, label] of [
      ['buy', 'もらう'],
      ['sell', '渡す'],
    ] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pv-btn pv-tab${tradeTab === id ? ' on' : ''}`;
      b.dataset.key = `trade:${id}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', tradeTab === id ? 'true' : 'false');
      b.textContent = label;
      b.addEventListener('click', () => setTradeTab(id));
      row.appendChild(b);
    }
    infoEl.appendChild(row);
    const notes =
      tradeTab === 'buy'
        ? ['貸しを使って、品物をもらう。品物は、部品を1つ手に入れるたびに入れ替わる。']
        : [`渡した物の価値の${Math.round(shop.buyRate * 100)}%が、貸しになる。${wanted ? `いまは「${wanted.label}」なら満額。` : ''}`, '装備している物は、先に「装備」で外す。'];
    for (const pm of shop.priceMods) if (pm.note && s.worldChanges.includes(pm.worldChange)) notes.push(pm.note);
    infoEl.insertAdjacentHTML('beforeend', `<div class="trade-note">${notes.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`);
    const buy = shopStock(s, c).map((g): Tile => {
      const ck = buyCheck(s, c, g.slot);
      const item = g.ref.kind === 'item' ? byId(c.items, g.ref.id) : null;
      return {
        img: item ? itemIconUrl(item.id, item.category) : materialIconUrl(g.ref.id),
        key: `buy:${g.slot}`,
        label: goodsName(c, g.ref),
        sub: [`貸し −${shopPrice(s, c, g.ref)}${ck.ok ? '' : `（${(ck.reason ?? '').replace('貸しが', '')}）`}`, item ? itemDesc(item) : '素材'],
        disabled: !ck.ok,
        wide: true, // 選ぶ前に、説明を全部読めるように
        run: { cmd: { type: 'shopBuy', slot: g.slot } },
      };
    });
    const sell: Tile[] = [];
    s.inventory.forEach((e, i) => {
      const ref = { kind: 'item' as const, id: e.itemId };
      if (!tradeable(c, ref)) return;
      const def = byId(c.items, e.itemId);
      sell.push({
        img: itemIconUrl(def.id, def.category),
        key: `sell:${i}`,
        label: `${def.name}${e.qty > 1 ? ` ×${e.qty}` : ''}`,
        sub: [`貸し +${takeInValue(s, c, ref, e)}${isWanted(c, wanted, ref) ? '（満額）' : ''}${e.durability !== undefined ? `・耐久${e.durability}` : ''}`],
        run: { cmd: { type: 'shopSell', kind: 'item', index: i } },
      });
    });
    for (const m of c.materials) {
      const n = s.materials[m.id] ?? 0;
      if (n <= 0) continue;
      const ref = { kind: 'material' as const, id: m.id };
      sell.push({
        img: materialIconUrl(m.id),
        key: `sell:${m.id}`,
        label: `${m.name} ×${n}`,
        sub: [`貸し +${takeInValue(s, c, ref)}${isWanted(c, wanted, ref) ? '（満額）' : ''}`],
        run: { cmd: { type: 'shopSell', kind: 'material', id: m.id } },
      });
    }
    const tiles = tradeTab === 'buy' ? buy : sell;
    renderTiles(tiles, 2);
    if (!tiles.length) infoEl.insertAdjacentHTML('beforeend', `<p class="trade-none">${tradeTab === 'buy' ? '品物は、もうない。' : '渡せる物は、持っていない。'}</p>`);
    renderFoot([{ label: 'もどる', primary: true, run: () => openPanel(null) }]);
  };

  // 診療所（GDD C100）：食材か水を渡して、状態異常を1つずつ治す
  const renderClinic = (): void => {
    showResultOr('', waitingText(state, c), resultKey(state.lastResult) === seenResult ? null : state.lastResult);
    renderTiles(clinicTiles(state), 2);
  };
  const setCarePay = (id: string): void => {
    if (carePay === id) return;
    sfx.move();
    carePay = id;
    render();
    focusKey(`care:${id}`);
  };
  /** 治療の専用の画面：渡す物を切り替えて、治す所を選ぶ */
  const renderCare = (): void => {
    const s = state;
    const def = c.clinic;
    const n = clinicCost(s, c);
    typeText('', panelNote?.text || def.texts.care, panelNote?.changes ?? []);
    skipTyping();
    const row = document.createElement('div');
    row.className = 'pv-tabs';
    row.setAttribute('role', 'tablist');
    for (const id of def.pay) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pv-btn pv-tab${carePay === id ? ' on' : ''}`;
      b.dataset.key = `care:${id}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', carePay === id ? 'true' : 'false');
      b.textContent = `${byId(c.materials, id).name} ×${s.materials[id] ?? 0}`;
      b.addEventListener('click', () => setCarePay(id));
      row.appendChild(b);
    }
    infoEl.appendChild(row);
    const notes = [`渡す物を、食材か水から選ぶ。1つ治すごとに${n}つ。体力・精神力・感染は、治らない。`];
    if (n > def.cost) notes.push('街の崩壊が進んで、渡す数が増えた。');
    if (s.despair + def.despair >= 100) notes.push('いま治すと、絶望値が100になる。');
    infoEl.insertAdjacentHTML('beforeend', `<div class="trade-note">${notes.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`);
    const tiles = s.player.conditions.map((x): Tile => {
      const cond = byId(c.conditions, x.id);
      const ck = cureCheck(s, c, x.id, carePay);
      return {
        icon: 'bandage',
        key: `cure:${x.id}`,
        label: cond.name,
        sub: [ck.ok ? `${byId(c.materials, carePay).name} −${n}・絶望+${def.despair}` : (ck.reason ?? ''), cond.description],
        disabled: !ck.ok,
        wide: true,
        run: { cmd: { type: 'clinicCure', conditionId: x.id, pay: carePay } },
      };
    });
    renderTiles(tiles, 2);
    if (!tiles.length) infoEl.insertAdjacentHTML('beforeend', '<p class="trade-none">治す所は、もうない。</p>');
    renderFoot([{ label: 'もどる', primary: true, run: () => openPanel(null) }]);
  };

  const renderArea = (): void => {
    if (renderPage()) return;
    if (state.shop.inside) {
      renderShop();
      return;
    }
    if (inClinic(state)) {
      renderClinic();
      return;
    }
    const loc = byId(c.locations, state.locationId);
    showResultOr('', areaText(state, c, loc), state.lastResult);
    renderTiles(areaTiles(state, c));
  };

  /** 選ぶ画面の前の1枚を出しているあいだだけ、その中身 */
  const perkShown = (): ReturnType<typeof perkCard> => {
    const x = panel || actView ? null : perkCard(state, c);
    return x && x.nth !== perkRead ? x : null;
  };

  const renderPerk = (): void => {
    const card = perkShown();
    if (card) {
      tellText('特性を身につける', card.text, []);
      renderCmds([{ label: '次へ ▶', read: true, primary: true, run: () => (readOn() ? undefined : ((perkRead = card.nth), render(), focusFirst())) }]);
      if (perkFlashed === card.nth) return;
      perkFlashed = card.nth;
      // 一度だけ白く光る。演出を弱める・止める設定では光らせない
      if (settings.fx === 'full' && settings.blink) {
        screenEl.classList.add('perk-flash');
        window.setTimeout(() => screenEl.classList.remove('perk-flash'), 700);
      }
      return;
    }
    const left = state.player.pendingPerks.length;
    typeText('特性を身につける', 'どれか1つを選ぶ。選んだ特性は、この周のあいだ、ずっと効く。', left > 1 ? [`あと${left}回選べる`] : []);
    renderTiles(perkTiles(state, c), 3);
  };

  const renderEvent = (): void => {
    const ae = state.event;
    if (!ae) return;
    if (ae.result) {
      tellText('', ae.result.text, ae.result.changes);
      renderCmds([{ label: `${ae.result.button ?? '次へ'} ▶`, read: true, primary: true, run: () => (readOn() ? undefined : act({ type: 'continue' })) }]);
      return;
    }
    if (renderPage()) return;
    typeText(searchNote(state, c) ?? '', nodeText(state, c), []);
    const notes = eventClues();
    renderTiles(
      [...choiceTiles(state, c), ...(notes.length ? [{ icon: 'book', label: `手がかりを見る（${notes.length}）`, sub: [], wide: true, run: { panel: 'clues' } } satisfies Tile] : [])],
      2,
    );
  };

  /** 謎を解く依頼の場面で読み返せる手がかり（選択肢の出ているときだけ） */
  const eventClues = (): ClueNote[] =>
    state.phase === 'event' && state.event && !state.event.result && state.currentQuestId ? clueNotes(state, c, state.currentQuestId) : [];
  const cluesHtml = (notes: ClueNote[]): string =>
    `<dl class="clues">${notes.map((n) => `<dt>${esc(n.place)}${n.key ? '<span class="chip">決め手</span>' : ''}</dt><dd>${esc(n.text)}</dd>`).join('')}</dl>`;
  const renderClues = (): void => {
    typeText('手がかり', '見つけたものを、読み返す。', []);
    skipTyping();
    const box = document.createElement('div');
    box.className = 'panel card';
    box.innerHTML = cluesHtml(eventClues());
    infoEl.appendChild(box);
    renderCmds([], 'list');
    renderFoot([{ label: '閉じる', primary: true, run: () => openPanel(null) }]);
  };

  // ---------------------------------------------------------------- 戦闘（ENCOUNTER）
  const echoStatus = (e: EnemyState): string => {
    const def = byId(c.enemies, e.enemyId);
    if (def.human) return talkReady(c, e) ? `人間（話しかける：魅力 ${def.human.talkDifficulty}以上）` : '人間（まだ聞く耳を持たない）';
    const ans = def.echo?.answer;
    if (!ans) return '';
    const known = individualKnown(state, c, e);
    const shown = e.answer.slice(0, known).map((i) => ans.options[i]).join('→');
    if (known >= e.answer.length) return `応え方が分かっている（${shown}）`;
    return known > 0 ? `${known}/${e.answer.length}手判明（${shown}→？）` : `未解読（${e.answer.length}手）`;
  };

  /** 戦闘の上の欄：ターン数と、自分の体力・精神・絶望を1行に（APは、下の行動予約の帯に出す） */
  const renderCombatHead = (): void => {
    const cs = state.combat;
    if (!cs) return;
    cbHeadEl.innerHTML = `<div class="cb-turn"><small>TURN</small> ${String(cs.round).padStart(2, '0')}</div><div class="cb-vitals">${vitalBars()}</div>`;
  };

  /** 重要な状態（掴まれている・命中の補正・感染や負傷など）と、戦闘全体の騒音、戦闘ログを開くボタン */
  const renderCombatStatus = (): void => {
    const cs = state.combat;
    if (!cs) return;
    const extra = [
      cs.restrained ? '<span class="chip alert">掴まれている</span>' : '',
      cs.aim > 0 ? `<span class="chip">命中+${cs.aim}</span>` : '',
      // 影の場面で付いた効果のうち、ほかの欄で分からないもの（声を聞いた・響いた音は、残響と騒音に出る）
      cs.edge === 'sprained' || (cs.edge === 'braced' && cs.round === 1) ? `<span class="chip">${EDGE_LABEL[cs.edge].name}</span>` : '',
    ].join('');
    cbStatusEl.innerHTML = `${extra}${alertChips(true)}<div class="cb-side">${noiseHtml(cs.noise)}<button type="button" class="cb-logbtn" aria-label="戦闘ログを開く">ログ</button><button type="button" class="cb-logbtn cb-help" aria-label="ヘルプを開く">？</button></div>`;
    bindAlerts(cbStatusEl);
    cbStatusEl.querySelector('.cb-logbtn')?.addEventListener('click', openLog);
    cbStatusEl.querySelector('.cb-help')?.addEventListener('click', showHelp);
  };

  /** 騒音（戦闘全体）：10マス。8以上で反転と「増援注意」 */
  const noiseHtml = (noise: number): string => {
    const loud = noise >= 8;
    return `<div class="cbp-noise${loud ? ' loud' : ''}" role="img" aria-label="騒音 ${noise}/10${loud ? '（増援が来やすい）' : ''}"><span class="cbp-noise-label">騒音</span><span class="noise-boxes" aria-hidden="true">${Array.from(
      { length: 10 },
      (_, i) => `<i class="${i < noise ? 'on' : ''}"></i>`,
    ).join('')}</span>${loud ? '<span class="cbp-noise-note">増援注意</span>' : ''}</div>`;
  };

  /** 残響のひとこと（たたんだ見出しに出す） */
  const echoShort = (e: EnemyState): string => {
    const ans = byId(c.enemies, e.enemyId).echo?.answer;
    if (!ans) return '';
    const known = individualKnown(state, c, e);
    if (known >= e.answer.length) return '応え方が分かっている';
    return known > 0 ? `${known}/${e.answer.length}手まで分かっている` : `未解読（${e.answer.length}手）`;
  };

  /** 残響の手順の表。分かっている手だけ中身を出す（仕組みの説明はヘルプにまとめる予定） */
  const echoDetail = (e: EnemyState): string => {
    const ans = byId(c.enemies, e.enemyId).echo?.answer;
    if (!ans) return '';
    const known = individualKnown(state, c, e);
    return `<ol class="cbp-steps">${e.answer
      .map((v, i) => `<li class="${i < known ? '' : 'unknown'}"><span>${i + 1}手目</span><span>${i < known ? esc(ans.options[v] ?? '') : '？？？'}</span></li>`)
      .join('')}</ol>`;
  };

  /** いま並んでいる敵の絵。用意された絵は256×384をそのまま、なければドット絵を4倍に */
  interface FoeArt {
    e: EnemyState;
    cv: HTMLCanvasElement;
    /** 狙っていない敵は、1段暗くする */
    dim: boolean;
    /** 用意された絵を描き終えたか（動かないので、1回だけ描く） */
    done: boolean;
  }
  let foeArts: FoeArt[] = [];
  const foeCanvas = (e: EnemyState, dim = false): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.width = SPRITE_W * 16;
    cv.height = SPRITE_H * 16;
    cv.className = 'foe-canvas';
    cv.style.objectPosition = `50% ${foeFaceY(byId(c.enemies, e.enemyId).spriteId)}%`;
    cv.setAttribute('aria-hidden', 'true');
    foeArts.push({ e, cv, dim, done: false });
    return cv;
  };
  const artSmall = document.createElement('canvas');
  artSmall.width = SPRITE_W * 4;
  artSmall.height = SPRITE_H * 4;
  const artSmallCtx = artSmall.getContext('2d', { willReadFrequently: true });
  const drawFoe = (x: FoeArt): void => {
    const g2 = x.cv.getContext('2d', { willReadFrequently: true });
    if (!g2 || !artSmallCtx) return;
    const { width: W, height: H } = x.cv;
    const { e } = x;
    g2.imageSmoothingEnabled = false;
    g2.globalCompositeOperation = 'source-over';
    const spriteId = byId(c.enemies, e.enemyId).spriteId;
    // 激昂した敵だけ、赤の混ざった絵にする
    const art = enemySprite(spriteId, e.rage > 0);
    const box = x.cv.parentElement;
    if (art) {
      // 用意された絵は1枚（動かさない）。欄の余白は、絵の上の端の色にそろえる（黒い背景の絵が浮かないように）
      g2.drawImage(art, 0, 0, W, H);
      const [r, gg, b] = g2.getImageData(1, 1, 1, 1).data;
      if (box) box.style.background = `rgb(${r ?? 0}, ${gg ?? 0}, ${b ?? 0})`;
      x.done = true;
    } else {
      const attacking = e.intent === 'bite' || e.intent === 'grab';
      const f: 0 | 1 = settings.fx === 'off' ? 0 : attacking ? (Math.floor(frame / 3) % 2 === 0 ? 1 : 0) : Math.floor(frame / 8) % 4 === 0 ? 1 : 0;
      if (box) box.style.background = '';
      artSmallCtx.fillStyle = '#ffffff';
      artSmallCtx.fillRect(0, 0, artSmall.width, artSmall.height);
      drawSpriteBig(artSmallCtx, spriteId, 0, 0, artSmall.width, artSmall.height, f);
      inkify(artSmallCtx, artSmall.width, artSmall.height, { lo: 0.06, hi: 0.42 });
      g2.drawImage(artSmall, 0, 0, W, H);
    }
    // いちばん明るい緑を1段暗い緑に置きかえる（緑の4段階からは外れない）。激昂の赤は残す
    if (x.dim && e.rage === 0) {
      g2.globalCompositeOperation = 'darken';
      g2.fillStyle = INK.light;
      g2.fillRect(0, 0, W, H);
    }
  };
  const drawEnemyArt = (): void => {
    for (const x of foeArts) if (!x.done && x.cv.isConnected) drawFoe(x);
  };

  /** 敵の次の動き。短い形では、かっこの中（「感染のおそれ」など）を省く */
  const nextMove = (cs: CombatState, e: EnemyState, short: boolean): string => {
    const action = intentLabel(c, e).action;
    const n = e.intent === 'bite' ? biteCount(c, cs, e) : 1;
    return `${short ? action.replace(/（.*?）/g, '') : action}${n > 1 ? `×${n}` : ''}`;
  };
  const dangerous = (e: EnemyState): boolean => e.intent === 'bite' || e.intent === 'grab';
  /** 敵の体力のバーと数字 */
  const foeHp = (e: EnemyState): string => {
    const max = byId(c.enemies, e.enemyId).hp;
    const hp = Math.max(0, e.hp);
    return `<span class="foe-hp"><span class="bar"><i style="width:${(hp / max) * 100}%"></i></span><span><b>${hp}</b><small>/${max}</small></span></span>`;
  };
  /** 敵ごとの注意（主の守り・激昂・叫び・けがのおそれ） */
  const foeNotes = (e: EnemyState): string => {
    const def = byId(c.enemies, e.enemyId);
    // 襲ってこないあいだは、けがのおそれも出さない
    const fear = waiting(c, e) ? '' : threats(state, c, e);
    // 部品が増えて、強くなった分（GDD C128）
    const grown = def.human ? 0 : growthOf(state).power;
    const waits = waiting(c, e) ? '<div class="cbp-row"><span>手を出すまで、襲ってこない</span></div>' : '';
    const blocks = def.fleeBlock && e.intent !== 'stunned' ? `<span class="bad">動ける間は逃走−${def.fleeBlock}</span> ` : '';
    return `${waits}${bossGuarded(c, e) ? '<div class="cbp-row"><span>動いているあいだは、深く入らない</span></div>' : ''}${
      e.rage || def.screamNoise
        ? `<div class="cbp-row">${e.rage ? `<span class="bad hot">激昂 攻撃+${e.rage}</span>` : ''}${def.screamNoise ? (e.silenced ? '<span>叫べない</span>' : `<span class="bad">叫ぶ 騒音+${def.screamNoise}（狙って当てると止まる）</span>`) : ''}</div>`
        : ''
    }${grown || fear || blocks ? `<div class="cbp-row"><span>${blocks}${grown ? `<span class="bad">攻撃力+${grown}</span> ` : ''}${fear ? `<span class="foe-fear">おそれ：${esc(fear)}</span>` : ''}</span></div>` : ''}`;
  };
  const BOSS_CHIP = '<span class="chip boss">主</span>';
  /** 残響の見出し（押すと、手順の表が開く） */
  const echoButton = (short: string): string =>
    `<button type="button" class="cbp-echo" aria-expanded="${echoOpen}"><span>残響：${esc(short)}</span><span aria-hidden="true">${echoOpen ? '▲' : '▼'}</span></button>`;

  /**
   * 敵の欄。1体なら、左に絵、右に情報。
   * 2体からは全員を横に並べ、絵を押して狙う相手を選ぶ。くわしい情報は、選んだ1体だけを下に出す（GDD C118）
   */
  const renderEnemyPanel = (living: EnemyState[]): void => {
    const cs = state.combat;
    cbEnemiesEl.innerHTML = '';
    foeArts = [];
    const sel = living.find((e) => e.uid === target);
    if (!cs || !sel) return;
    const def = byId(c.enemies, sel.enemyId);
    const intent = intentLabel(c, sel);
    const voice = enemyLine(state, c, sel);
    const short = def.human ? '' : echoShort(sel);
    const title = `<div class="cbp-name">${esc(def.epithet ?? def.name + letterOf(c, cs, sel))}${def.isBoss ? BOSS_CHIP : ''}</div>`;
    const human = def.human ? `<div class="cbp-echo-static">${esc(echoStatus(sel))}</div>` : '';
    const steps = short && echoOpen ? `<div class="cbp-echo-body">${echoDetail(sel)}</div>` : '';
    const line = `<span class="cbp-line${def.human ? '' : ' voice'}"></span>`;
    const panel = document.createElement('div');
    if (living.length === 1) {
      panel.className = `cb-panel card${sel.rage > 0 ? ' enraged' : ''}${steps ? ' open' : ''}`;
      panel.innerHTML = `<div class="cbp-art"></div><div class="cbp-info">${title}${def.epithet ? `<div class="cbp-who">${esc(whoOf(c, cs, sel))}</div>` : ''}${foeHp(sel)}
        <div class="cbp-intent"><b>${esc(intent.sign)}</b><span class="${dangerous(sel) ? 'danger' : ''}">→ ${esc(nextMove(cs, sel, false))}</span></div>
        ${foeNotes(sel)}${line}${human}${short ? echoButton(short) : ''}</div>${steps}`;
      panel.querySelector('.cbp-art')?.appendChild(foeCanvas(sel));
    } else {
      const stage = document.createElement('div');
      stage.className = `cb-stage n${Math.min(4, living.length)}`;
      stage.setAttribute('role', 'tablist');
      stage.setAttribute('aria-label', '狙う相手');
      for (const e of living) {
        const d = byId(c.enemies, e.enemyId);
        const on = e.uid === target;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `cb-foe${on ? ' selected' : ''}${e.rage > 0 ? ' enraged' : ''}`;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.setAttribute('aria-label', `${titleOf(d)}（${whoOf(c, cs, e)}）を狙う（HP ${Math.max(0, e.hp)}/${d.hp}・${nextMove(cs, e, false)}）`);
        const tags = `${e.rage > 0 ? '<span class="hot">激昂</span>' : ''}${d.screamNoise && !e.silenced ? '<span>叫ぶ</span>' : ''}`;
        b.innerHTML = `<span class="foe-art"><span class="foe-name">${on ? '▶' : ''}${esc(whoOf(c, cs, e))}</span>${tags ? `<span class="foe-tags">${tags}</span>` : ''}</span>
          <span class="foe-body">${foeHp(e)}<span class="foe-next${dangerous(e) ? ' danger' : ''}">${esc(nextMove(cs, e, true))}</span></span>`;
        b.querySelector('.foe-art')?.prepend(foeCanvas(e, !on));
        b.addEventListener('click', () => {
          if (target === e.uid) return;
          target = e.uid;
          sfx.move();
          render();
        });
        stage.appendChild(b);
      }
      cbEnemiesEl.appendChild(stage);
      // 絵の下では省いた、次の動きの注意（「感染のおそれ」など）
      const care = /（(.*?)）/.exec(intent.action)?.[1];
      panel.className = `cb-detail card${sel.rage > 0 ? ' enraged' : ''}`;
      panel.innerHTML = `<div class="cbd-head">${title}${short ? echoButton(short) : human}</div>
        <div class="cbd-line"><b class="cbd-sign">${esc(intent.sign)}${care ? `（${esc(care)}）` : ''}</b> ${line}</div>${foeNotes(sel)}${steps}`;
    }
    const lineEl = panel.querySelector<HTMLElement>('.cbp-line');
    if (lineEl && def.human) lineEl.textContent = `「${voice.text}」`;
    else if (lineEl) showVoice(lineEl, `${sel.uid}:${cs.round}:${voice.kind}`, voice.text, voice.kind === 'rage' && sel.rage > 0);
    panel.querySelector('.cbp-echo')?.addEventListener('click', () => {
      echoOpen = !echoOpen;
      sfx.move();
      render();
    });
    cbEnemiesEl.appendChild(panel);
    drawEnemyArt();
  };

  // ---------------------------------------------------------------- 戦闘ログ
  // ターンの出来事は語りの欄で読むので、画面には置かない。「ログ」で、これまでの全部を大きく開く。
  let shownQueue = 0;
  let queueScroll = 0;
  const turnLabel = (cs: CombatState, round: number): string => (round > 0 ? `TURN ${String(round).padStart(2, '0')}` : cs.opening !== 'normal' ? OPENING_LABEL[cs.opening] : 'ENCOUNTER');
  const lineHtml = ({ side, text }: { side: Side; text: string }, i: number): string =>
    `<p class="${side}${isNote(text) ? ' note' : ''}" style="--i:${i}">${logParts(text).map((p) => (p.tone ? `<b class="${p.tone}">${esc(p.text)}</b>` : esc(p.text))).join('')}</p>`;
  const turnsHtml = (cs: CombatState): string =>
    combatTurns(cs)
      .map(
        (t) =>
          `<section class="cbl-turn"><h3>${esc(turnLabel(cs, t.round))}</h3>${t.lines
            .flatMap(splitLog)
            .map(lineHtml)
            .join('')}</section>`,
      )
      .join('');
  const lastTurnTop = (box: HTMLElement): number => box.querySelector<HTMLElement>('.cbl-turn:last-child')?.offsetTop ?? 0;
  /** 大きく開いた戦闘ログ（結果の画面からも開く） */
  let logOpener: string | null = null;
  const openLog = (): void => {
    const cs = state.combat;
    if (!cs) return;
    const act = document.activeElement;
    logOpener = act instanceof HTMLButtonElement && cmdWin.contains(act) ? buttonKey(act) : null;
    logFullBody.innerHTML = turnsHtml(cs);
    logFullEl.hidden = false;
    holdOthers(screenEl, logFullEl);
    logFullBody.scrollTop = lastTurnTop(logFullBody);
    logFullBody.focus({ preventScroll: true });
    sfx.menuOpen();
  };
  const closeLog = (): void => {
    if (logFullEl.hidden) return;
    logFullEl.hidden = true;
    releaseAll(screenEl);
    sfx.cancel();
    if (logOpener !== null) focusKey(logOpener);
    else if (screenEl.dataset.view === 'combat') cbStatusEl.querySelector<HTMLElement>('.cb-logbtn')?.focus({ preventScroll: true });
    else focusFirst();
  };
  /**
   * 語りの欄：ターンの出来事を、敵の絵の下に大きく1行ずつ出す。
   * 途中で押すと全部出し、もう一度押すと閉じて行動を選ぶ画面に戻る
   */
  const tellEl = q<HTMLElement>('.cb-tell');
  const tellBody = q<HTMLElement>('.cbt-body');
  const tellNext = q<HTMLButtonElement>('.cbt-next');
  let tellTimer = 0;
  const closeTell = (): void => {
    window.clearTimeout(tellTimer);
    tellEl.hidden = true;
    releaseAll(screenEl);
    focusFirst();
    if (lastScreen !== 'read') guard.arm(performance.now());
  };
  /** 遭遇したときの名乗り：二つ名と、戦闘の文で使う短い名前（同じ敵は1つにまとめて数を出す） */
  const meetHtml = (cs: CombatState): string =>
    [...new Set(cs.enemies.map((e) => e.enemyId))]
      .map((id) => {
        const def = byId(c.enemies, id);
        const n = cs.enemies.filter((e) => e.enemyId === id).length;
        return `<div class="cbt-meet"><b>${esc(titleOf(def))}</b>${def.epithet || n > 1 ? `<span>${esc(def.epithet ? def.narration.who : '')}${n > 1 ? ` ×${n}` : ''}</span>` : ''}</div>`;
      })
      .join('');
  const openTell = (roundLog: string[], meet = false): void => {
    const lines = roundLog.flatMap(splitLog);
    tellBody.innerHTML = (meet && state.combat ? meetHtml(state.combat) : '') + lines.map(lineHtml).join('');
    const rows = Array.from(tellBody.children) as HTMLElement[];
    let shown = 0;
    const show = (n: number): void => {
      shown = Math.min(n, rows.length);
      rows.forEach((x, i) => (x.style.visibility = i < shown ? 'visible' : 'hidden'));
      const last = rows[shown - 1];
      if (last) tellBody.scrollTop = Math.max(0, last.offsetTop + last.offsetHeight - tellBody.clientHeight + 8);
      tellNext.textContent = shown < rows.length ? '全部出す' : '次へ ▶';
    };
    const tick = (): void => {
      show(shown + 1);
      // 数字の知らせは、その前の語りといっしょに出す
      while (rows[shown]?.classList.contains('note')) show(shown + 1);
      if (shown < rows.length) tellTimer = window.setTimeout(tick, 650);
    };
    window.scrollTo(0, 0); // 敵の絵と名前が見えるところに合わせる
    tellEl.style.top = `${Math.max(0, (cbEnemiesEl.lastElementChild?.getBoundingClientRect().bottom ?? 0) + 4)}px`;
    tellEl.hidden = false;
    holdOthers(screenEl, tellEl);
    if (settings.fastText || settings.fx === 'off') show(rows.length);
    else tick();
    tellEl.onclick = () => {
      window.clearTimeout(tellTimer);
      if (shown < rows.length) show(rows.length);
      else closeTell();
      sfx.move();
    };
    tellNext.focus({ preventScroll: true });
  };
  q<HTMLButtonElement>('.clf-close').addEventListener('click', closeLog);

  /** 戦闘の結果：絵・描写・変わったこと */
  const renderAfter = (): void => {
    const cs = state.combat;
    if (!cs) return;
    const next: Cmd = { label: '次へ ▶', read: true, primary: true, run: () => (readOn() ? undefined : act({ type: 'continue' })) };
    const r = cs.result;
    if (!r) {
      // 結果の記録がない（前の版で戦闘が終わったところのセーブ）
      typeText(cs.over === 'win' ? '切り抜けた' : cs.over === 'fled' ? '逃げ切った' : '……', cs.roundLog.flatMap(splitLog).map((x) => x.text).join('\n'), cs.summary);
      renderCmds([], 'list');
      renderFoot([next]);
      return;
    }
    const t = resultText(r, c, meOf(state, c));
    tellText(t.title, t.text, []);
    const row = (x: ResultRow): string =>
      `<div class="af-row"><dt>${esc(x.label)}</dt><dd class="${x.bad ? 'bad' : ''}">${esc(x.value)}${x.diff ? `<small>${esc(x.diff)}</small>` : ''}</dd></div>`;
    const box = document.createElement('div');
    box.className = 'card after-box';
    const extra = resultExtra(r, c);
    box.innerHTML = `<h3>戦闘結果</h3><dl class="af-main">${resultMain(r).map(row).join('')}</dl>${extra.length ? `<dl class="af-extra">${extra.map(row).join('')}</dl>` : ''}`;
    infoEl.appendChild(box);
    renderCmds([], 'list');
    renderFoot([next, { label: '戦闘ログ', run: openLog }]); // 見た目は「次へ」が右（style.css）。キー操作では「次へ」が先
  };

  /** 押せない理由（ボタンの2行目に入る長さにする） */
  const whyNot = (reason: string | undefined): string => (reason === 'APが足りない' ? 'AP不足' : reason === '掴まれていてできない' ? '掴まれている' : c.tutorial ? '' : (reason ?? ''));

  const renderCombat = (): void => {
    const cs = state.combat;
    if (!cs) return;
    const living = cs.enemies.filter((e) => !e.dead);
    rightEl.textContent = `TURN ${String(cs.round).padStart(2, '0')}`;
    if (target === null || !living.some((e) => e.uid === target)) target = living.find((e) => e.intent !== 'stunned')?.uid ?? living[0]?.uid ?? null;
    renderCombatHead();
    renderCombatStatus();
    screenEl.classList.toggle('answering', answering !== null);

    // 敵の欄（狙う相手の切り替えと、選んでいる敵のパネル）
    renderEnemyPanel(living);

    // 行動予約の帯：残りのAPと、予約した行動の札（押すと取り消す）。「ターン実行」といっしょに、いつも下に出す
    const used = queue.reduce((n, a) => n + actionAp(state, c, a.action), 0);
    const max = apMax(state, c);
    const left = max - used;
    const qBox = document.createElement('div');
    qBox.className = 'queue card';
    qBox.setAttribute('role', 'group');
    qBox.setAttribute('aria-label', '行動予約');
    qBox.innerHTML = `<div class="q-head"><span class="q-left">残り <b>${left}</b>/${max}AP</span><span class="ap-bar" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span></div>`;
    const qList = document.createElement('div');
    qList.className = 'q-list';
    if (!queue.length) qList.innerHTML = '<span class="q-empty">行動を選んで予約する</span>';
    queue.forEach((a, i) => {
      const en = a.target !== undefined ? cs.enemies.find((x) => x.uid === a.target) : undefined;
      const name =
        a.action === 'answer'
          ? `応える（${a.sequence?.length ?? 0}手）`
          : a.action === 'ask' && a.companionId
            ? `${companionDef(c, a.companionId).name}に頼む`
            : ACTION_DEFS[a.action].label;
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'q-chip';
      x.setAttribute('aria-label', `${name}を取り消す`);
      x.innerHTML = `<span>${i + 1} ${esc(name)}${en && living.length > 1 ? `→${esc(whoOf(c, cs, en))}` : ''}<b>×</b></span>`;
      x.addEventListener('click', () => {
        queue.splice(i, 1);
        sfx.cancel();
        render();
      });
      qList.appendChild(x);
    });
    qBox.appendChild(qList);
    const grew = queue.length > shownQueue;
    shownQueue = queue.length;
    const showQueue = (): void => {
      footEl.prepend(qBox);
      // 予約を足したら、足した札が見えるところまで送る
      qList.scrollLeft = grew ? qList.scrollWidth : queueScroll;
    };

    if (answering !== null) {
      renderAnswer();
      showQueue();
      return;
    }
    const order: CombatActionId[] = ['attack', 'strong', 'shoot', 'blast', 'push', 'guard', 'aim', 'flee', 'shake', 'talk', 'observe', 'answer', 'heal', 'eat', 'throw', 'flare', 'ask', 'decoy'];
    /** いつも出す基本の行動 */
    const BASIC: CombatActionId[] = ['attack', 'strong', 'push', 'guard', 'aim', 'flee'];
    const alive = living.map((x) => byId(c.enemies, x.enemyId));
    const anyHuman = alive.some((d) => !!d.human);
    const anyEcho = alive.some((d) => !!d.echo);
    const lowHp = state.player.hp <= Math.floor(maxHp(state, c) / 2);
    const main: Cmd[] = [];
    const more: Cmd[] = [];
    const guns: Cmd[] = [];
    /** 「8〜22・弾5」。予約した分は、弾から引いて見せる */
    const shootText = (by: GunAction): string => `${diceRange(gunOf(state, c, by)!.gun!.damage).join('〜')}・弾${ammoLeft(state, c, by) - queue.filter((x) => x.action === by).length}`;
    for (const id of order) {
      const def = ACTION_DEFS[id];
      const a: CombatAction = def.needsTarget && target !== null ? { action: id, target } : { action: id };
      const check = canReserve(state, c, queue, a);
      if (c.tutorial && !inPlan(state, c, id)) continue;
      if (id === 'shake' && !cs.restrained) continue;
      // 人間には「話しかける」、エコーズには「観察・応える」だけを出す
      if (id === 'talk' && !anyHuman) continue;
      if ((id === 'observe' || id === 'answer') && !anyEcho) continue;
      // 火炎瓶は持っているときだけ出す（屋内では理由つきで押せない）
      if (id === 'throw' && !state.inventory.some((x) => byId(c.items, x.itemId).category === 'throw')) continue;
      if (id === 'flare' && !state.inventory.some((x) => byId(c.items, x.itemId).category === 'flare')) continue;
      const gun = id === 'shoot' || id === 'blast' ? id : null;
      if (gun && !gunOf(state, c, gun)) continue;
      if (id === 'eat') {
        // 料理は、持っている種類ごとにボタンを出す
        for (const iid of new Set(state.inventory.map((x) => x.itemId).filter((x) => eatable(c, x)))) {
          const eat: CombatAction = { action: 'eat', itemId: iid };
          const ck = canReserve(state, c, queue, eat);
          const dish = byId(c.items, iid);
          (ck.ok && lowHp && dish.use?.hp ? main : more).push({
            label: `${dish.name}を食べる`,
            sub: ck.ok ? byId(c.recipes, `r_${iid.slice(2)}`).description.replace(/。$/, '') : whyNot(ck.reason),
            ap: actionAp(state, c, 'eat'),
            disabled: !ck.ok,
            run: () => {
              queue.push(eat);
              render();
            },
          });
        }
        continue;
      }
      if (id === 'ask') {
        // 仲間に頼む（P4）：同行している仲間ごとにボタンを出す。成功率と噛まれる確率は前もって見せる
        for (const st of state.companions.filter((x) => x.status === 'with')) {
          const cdef = companionDef(c, st.id);
          const req = cdef.request;
          if (!req) continue;
          // 威嚇は人間がいるときだけ、聞き取るはエコーズがいるときだけ出す
          if (req.effect.type === 'intimidate' && !anyHuman) continue;
          if (req.effect.type === 'listen' && !anyEcho) continue;
          const needsEnemy = req.effect.type !== 'heal';
          const ask: CombatAction = needsEnemy && target !== null ? { action: 'ask', target, companionId: st.id } : { action: 'ask', companionId: st.id };
          const ck = canReserve(state, c, queue, ask);
          const odds = req.biteChance > 0 ? `成功${askPercent(st, traitSum(state, c, 'askBonus'))}%・噛まれる${Math.round(req.biteChance * 100)}%` : `成功${askPercent(st, traitSum(state, c, 'askBonus'))}%`;
          more.push({
            label: `${cdef.name}に頼む（${req.short}）`,
            sub: ck.ok ? odds : whyNot(ck.reason),
            ap: actionAp(state, c, 'ask'),
            disabled: !ck.ok,
            run: () => {
              queue.push(ask);
              render();
            },
          });
        }
        continue;
      }
      if (id === 'flee' && cs.bossFight) continue;
      const cmd: Cmd = {
        label: def.label,
        sub: check.ok ? (id === 'attack' || id === 'strong' ? weaponRange(state, c, id === 'strong', living.find((e) => e.uid === target)).join('〜') : gun ? shootText(gun) : ACTION_KIND[id]) : whyNot(check.reason),
        ap: actionAp(state, c, id),
        disabled: !check.ok,
        run: () => {
          if (id === 'answer' && target !== null) {
            const en = state.combat?.enemies.find((x) => x.uid === target);
            // チュートリアルでは、分かった言葉も自分で選ばせる（選び方を覚えるため）
            answering = en && !c.tutorial ? en.answer.slice(0, individualKnown(state, c, en)) : [];
            render();
            return;
          }
          queue.push(a);
          render();
        },
      };
      // 敵や状態に応じて大事な行動は、たたまずに出す（掴まれたら振りほどく、人間には話しかける、
      // 残響を読める・応えられるとき、体力が半分以下の応急処置、群れへの火炎瓶、追いつめられた時の発煙筒）
      const important =
        !!c.tutorial ||
        id === 'shake' ||
        (check.ok && (id === 'talk' || id === 'observe' || id === 'answer' || (id === 'heal' && lowHp) || (id === 'throw' && living.length > 1) || (id === 'flare' && (lowHp || cs.restrained))));
      if (gun) guns.push(cmd);
      (BASIC.includes(id) || important || gun ? main : more).push(cmd);
    }
    // 銃は、ボタンが3段に収まる時だけ表に出す。4段になる時は、段が減るだけの数を「その他」の先頭へ（猟銃を先に残す）
    const rows = (n: number): number => Math.ceil((n + 1) / 3);
    const hide = rows(main.length) > 3 ? guns.findIndex((_, i) => rows(main.length - i - 1) < rows(main.length)) + 1 : 0;
    more.unshift(...guns.slice(0, hide).map((g) => main.splice(main.indexOf(g), 1)[0]!));
    // 「その他」は、同じ場所で中身を入れかえる（画面の高さが変わらないように）。1つ予約すると、もとに戻る
    if (!more.length) combatMore = false;
    const flip = (to: boolean) => (): void => {
      combatMore = to;
      render();
    };
    const cmds: Cmd[] = combatMore
      ? [...more.map((m) => ({ ...m, run: () => ((combatMore = false), m.run()) })), { label: 'もどる', sub: '攻撃・守りへ', key: 'more', toggle: true, run: flip(false) }]
      : [...main, ...(more.length ? [{ label: 'その他 ▼', sub: state.companions.some((x) => x.status === 'with') ? '道具・仲間など' : '道具など', key: 'more', toggle: false, run: flip(true) }] : [])];
    renderCmds(readyFirst(cmds), 'grid3');
    cmdsEl.style.setProperty('--rows', String(Math.ceil((main.length + (more.length ? 1 : 0)) / 3)));
    renderFoot([
      {
        label: '全取消',
        disabled: queue.length === 0,
        run: () => {
          queue = [];
          render();
        },
      },
      {
        label: 'ターン実行 ▶',
        sub: queue.length ? `予約${queue.length}件・${used}AP` : '行動を予約する',
        primary: true,
        disabled: queue.length === 0 || !onPlan(state, c, queue, true),
        run: () => {
          const actions = queue;
          queue = [];
          act({ type: 'combatExecute', actions });
        },
      },
    ]);
    showQueue();
  };

  /** 残響に応える：応え方を順番に選ぶ（お祓い型） */
  /** チュートリアルでは、いま押すボタンを先頭に（小さい画面でも、説明のすぐ下に見えるように） */
  const readyFirst = (cmds: Cmd[]): Cmd[] => (c.tutorial ? cmds.slice().sort((a, b) => Number(!!a.disabled) - Number(!!b.disabled)) : cmds);
  const renderAnswer = (): void => {
    const cs = state.combat;
    const en = cs?.enemies.find((x) => x.uid === target && !x.dead);
    if (!cs || !en || answering === null) {
      answering = null;
      return;
    }
    const def = byId(c.enemies, en.enemyId);
    if (!def.echo) {
      answering = null;
      return;
    }
    const echo = def.echo;
    const ans = echo.answer;
    const known = individualKnown(state, c, en);
    const seq = answering;
    const steps = en.answer.map((_, i) => {
      const v = seq[i];
      return `${i + 1}手目：${v === undefined ? '？' : `${ans.options[v] ?? ''}${i < known ? '✓' : ''}`}`;
    });
    const box = document.createElement('div');
    box.className = 'answer-box card';
    box.innerHTML = `<div>${esc(def.narration.who)}に応える<span class="answer-note">（間違えると激昂する）</span></div><div class="answer-steps"></div>`;
    (box.querySelector('.answer-steps') as HTMLElement).textContent = steps.join('　');
    infoEl.appendChild(box);
    const full = seq.length >= en.answer.length;
    const cmds: Cmd[] = [];
    if (!full)
      ans.options.forEach((opt, i) =>
        cmds.push({
          label: opt,
          sub: `${seq.length + 1}手目`,
          disabled: !!c.tutorial && i !== en.answer[seq.length],
          run: () => {
            answering = [...seq, i];
            render();
            if (answering.length >= en.answer.length) focusKey('answer-go');
          },
        }),
      );
    renderCmds(readyFirst(cmds));
    // 決める・戻すは、ふだんの「ターン実行」と同じ場所に出す（見た目は「この順で応える」が右。style.css）
    renderFoot([
      {
        label: `この順で応える（${actionAp(state, c, 'answer')}AP）`,
        key: 'answer-go',
        primary: true,
        disabled: !full || !canReserve(state, c, queue, { action: 'answer', target: en.uid, sequence: seq }).ok,
        run: () => {
          queue.push({ action: 'answer', target: en.uid, sequence: seq });
          answering = null;
          render();
        },
      },
      { label: '1手戻す', disabled: seq.length <= (c.tutorial ? 0 : known), run: () => ((answering = seq.slice(0, -1)), render()) },
      { label: 'やめる', run: () => ((answering = null), render()) },
    ]);
  };

  /** 結末の文の、読んでいるところ。全部読むと、文が記録の表に入れかわる（文と数字は同時に出さない。GDD C71） */
  let endAt = 0;
  let endPages: EndingPage[] | null = null;
  /** 記録の「くわしく」を開いているか */
  let recordOpen = false;
  const endingRead = (): EndingPage[] => {
    if (!endPages) {
      endPages = endingPages(state, c, (id) => hasScene(ILLUST + id));
      // めくった瞬間に出せるように、絵は先に読んでおく
      for (const x of endPages) if (x.illust) sceneImage(ILLUST + x.illust);
    }
    return endPages;
  };
  /** 結末の絵。表に入れかわったあとも、最後の絵を残す */
  const endingIllust = (): string | undefined => {
    if (state.phase !== 'result') return undefined;
    const pages = endingRead();
    return (pages[endAt] ?? pages.at(-1))?.illust ?? undefined;
  };
  const renderResult = (): void => {
    const p = endingRead()[endAt];
    if (p) {
      tellText(endingTitleOf(state, c), p.text, []);
      renderCmds([
        {
          label: `${p.next ?? '次へ'} ▶`,
          read: true,
          primary: true,
          run: () => {
            if (skipTyping()) return;
            endAt++;
            render();
            focusFirst();
          },
        },
      ]);
      return;
    }
    const row = (x: RecordRow): string => `<div class="rs-row${x.long ? ' long' : ''}"><dt>${esc(x.label)}</dt><dd>${esc(x.value).replace(/（[^）]*）/g, '<span class="rs-note">$&</span>')}</dd></div>`;
    const box = (cls: string, html: string): HTMLElement => {
      const el = document.createElement('section');
      el.className = `card rs-box ${cls}`;
      el.innerHTML = html;
      infoEl.appendChild(el);
      return el;
    };
    box('rs-main', `<h3>記録</h3><dl>${recordMain(state, c, unlockedNow).map(row).join('')}</dl>`);
    if (recordOpen) {
      const more = recordMore(state, c);
      box('rs-more', `<h3>くわしい記録</h3><dl>${more.rows.map(row).join('')}</dl><h3>活路の結末</h3><dl>${more.quests.map(row).join('')}</dl>`);
    }
    renderCmds([], 'list');
    // 「次へ」を続けて押しても終わらないように、先に選ばれるのは「くわしく」
    renderFoot([
      {
        label: recordOpen ? 'とじる' : 'くわしく',
        toggle: recordOpen,
        run: () => {
          recordOpen = !recordOpen;
          render();
          if (recordOpen) infoEl.querySelector('.rs-more')?.scrollIntoView({ block: 'start' });
          else window.scrollTo(0, 0);
        },
      },
      { label: 'タイトルへ', primary: true, run: onExit },
    ]);
  };

  // ---------------------------------------------------------------- 脱出（ルートを選ぶ）
  const renderEscape = (): void => {
    const s = state;
    const list = escapeRoutes(s, c);
    typeText(
      '脱出ルート',
      `${vehicleDef(s, c).name}は動く。灰見を出る道を選ぶ。\n出発すると、もう戻れない。\n\n${list
        .map((r) => `${r.route.name}：${r.open ? (r.danger ? '危険（最後の危機で敵が増える）' : '通れる') : '通れない'}\n${r.route.description}`)
        .join('\n\n')}`,
      [],
    );
    renderTiles(
      [
        ...list.map(
          (r): Tile => ({
            icon: 'road',
            key: `route:${r.route.id}`,
            label: `${r.route.name}で出る`,
            sub: [r.open ? (r.danger ? '30分・危険' : '30分') : '崩壊で通れない'],
            primary: r.open && !r.danger,
            disabled: !r.open || s.phase !== 'hub',
            run: {
              do: () =>
                void ask(root, { title: `${r.route.name}で出る`, text: 'もう、拠点には戻れません。\n出発しますか？', yes: '出発する', no: 'やめる' }, signal).then((yes) => (yes ? act({ type: 'escape', routeId: r.route.id }) : focusFirst())),
            },
          }),
        ),
        { label: '閉じる', sub: [], wide: true, run: { do: () => openPanel(null) } },
      ],
      2,
    );
  };

  // ---------------------------------------------------------------- 都市マップ（CITY MAP）
  // 探索の画面から切り離した専用の画面。上に日付・時刻・現在地、まん中に地図、
  // 地図のすぐ下に選んだ地点の詳しい情報と行き先のボタン、いちばん下に脱出計画のボタン。
  /** 街のドット絵（緑の4段階の番号）を、画面に出す絵にする */
  const cityCanvas = (px: Uint8Array): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.className = 'cm-city';
    cv.width = MAP_W;
    cv.height = MAP_H;
    cv.setAttribute('aria-hidden', 'true');
    const g = cv.getContext('2d');
    if (!g) return cv;
    const im = g.createImageData(MAP_W, MAP_H);
    px.forEach((v, i) => im.data.set([...(TONE_RGB[v] ?? TONE_RGB[0]), 255], i * 4));
    g.putImageData(im, 0, 0);
    return cv;
  };
  /** チュートリアルでは、話の順に合う操作だけ */
  const allowed = (cmd: Command): boolean => !c.tutorial || tutorialAllows(state, c, cmd);
  const renderMap = (): void => {
    const s = state;
    const locs = c.locations;
    const cols = Math.max(...locs.map((l) => l.map.x)) + 1;
    const rows = Math.max(...locs.map((l) => l.map.y)) + 1;
    const stages = availableQuestStages(s, c);
    const marks = areaMarks(s, c);
    const blocked = blockedEdges(s, c).map(([a, b]) => [a, b].sort().join('-'));
    if (!mapSel || mapSel === s.locationId)
      mapSel = stages.find((st) => st.stage.area !== s.locationId)?.stage.area ?? [...marks.keys()].find((id) => id !== s.locationId) ?? locs.find((l) => l.id !== s.locationId && l.kind !== 'locked')?.id ?? null;
    const sel = mapSel ? byId(c.locations, mapSel) : null;
    const cost = sel && sel.id !== s.locationId ? travelCost(s, c, sel.id) : null;
    const here = byId(c.locations, s.locationId);
    mapHeadEl.innerHTML = `<div class="mh-top"><span class="mh-title">CITY MAP</span><span>${nowLabel()}</span></div>
      <div class="mh-here"><span>現在地：<b>${esc(areaName(c, here.id))}</b></span></div>`;
    // 拠点へは、どこを選んでいても、ここから1回で帰れる
    const back = homeButton(s, c);
    if (back) {
      const b = cmdButton({ label: '拠点へ帰る', sub: back.sub, disabled: !back.ok || !allowed({ type: 'travel', to: 'base' }), run: () => act({ type: 'travel', to: 'base' }) });
      b.classList.add('mh-home');
      b.dataset.key = 'home';
      b.insertAdjacentHTML('afterbegin', iconSvg('home'));
      mapHeadEl.querySelector('.mh-here')?.appendChild(b);
    }

    const box = document.createElement('div');
    box.className = 'citymap card';
    const grid = document.createElement('div');
    grid.className = 'cm-grid';
    // 背景の街と道。選んだ地点までの道すじは、太く黒い線で強調する
    const route = new Set<string>();
    const path = cost?.path ?? [];
    for (let i = 0; i + 1 < path.length; i++) route.add([path[i], path[i + 1]].sort().join('-'));
    // 下に名前の札が付くので、まん中より少し上に置く
    const pos = (l: LocationDef): [number, number] => [((l.map.x + 0.5) / cols) * 100, ((l.map.y + 0.42) / rows) * 100];
    const dot = (l: LocationDef): Point => [(pos(l)[0] * MAP_W) / 100, (pos(l)[1] * MAP_H) / 100];
    const roads = new Map<string, Road>();
    for (const l of locs)
      for (const to of l.edges) {
        const key = [l.id, to].sort().join('-');
        const m = byId(c.locations, to);
        const open = l.kind !== 'locked' && m.kind !== 'locked' && !blocked.includes(key);
        roads.set(key, { a: dot(l), b: dot(m), state: route.has(key) ? 'route' : open ? 'open' : 'closed' });
      }
    grid.appendChild(cityCanvas(cityMap(Object.fromEntries(locs.map((l) => [l.id, dot(l)])), [...roads.values()])));
    for (const l of locs) {
      const [x, y] = pos(l);
      const b = document.createElement('button');
      b.type = 'button';
      const isHere = l.id === s.locationId;
      const icon = PLACE_ICON[l.id];
      b.className = `cm-node${l.kind === 'locked' ? ' locked' : l.kind === 'base' ? ' base' : ''}${isHere ? ' here' : ''}${l.id === mapSel ? ' sel' : ''}${l.map.y === 0 ? ' top' : ''}${path.includes(l.id) && !isHere && l.id !== mapSel ? ' via' : ''}`;
      b.dataset.key = `place:${l.id}`;
      b.style.left = `${x}%`;
      b.style.top = `${y}%`;
      b.setAttribute('aria-pressed', l.id === mapSel ? 'true' : 'false');
      b.innerHTML = `<span class="cm-icon">${l.kind !== 'locked' && icon ? iconSvg(icon) : esc(l.map.icon)}${marks.has(l.id) ? `<b class="cm-mark">${marks.get(l.id)}</b>` : ''}</span><span class="cm-name">${esc(l.name.replace(/（.*）/, ''))}${isHere ? '<span class="cm-here">（現在地）</span>' : ''}</span>`;
      b.addEventListener('click', () => {
        mapSel = l.id;
        sfx.move();
        render();
      });
      grid.appendChild(b);
    }
    box.appendChild(grid);
    infoEl.appendChild(box);

    // 選んだ地点の詳しい情報（地図のすぐ下）
    const cmds: Cmd[] = [];
    if (sel) {
      const info = document.createElement('div');
      info.className = 'sel card';
      const r = areaRisk(s, c, sel.id);
      const selStages = stages.filter((st) => st.stage.area === sel.id);
      const tag = areaTag(s, c, sel.id);
      const status = sel.kind === 'locked' ? '封鎖中' : sel.id === s.locationId ? 'ここにいる' : cost ? '' : '道がふさがれている';
      const rows: [string, string][] = [];
      if (sel.kind === 'area') {
        rows.push(['危険度', `${'★'.repeat(Math.min(5, r))}${'☆'.repeat(Math.max(0, 5 - r))}${r > sel.risk ? '<span class="bad">（崩壊で上昇）</span>' : ''}`]);
        rows.push(['気配', noiseText(s.areaNoise[sel.id] ?? 0)]);
      }
      if (cost) {
        const via = cost.path.slice(1, -1).map((id) => areaName(c, id));
        rows.push(['移動時間', `${cost.minutes}分・絶望+${cost.despair}${via.length ? `<span class="dim sel-via">（${esc(via.join('→'))} 経由）</span>` : ''}`]);
      }
      if (sel.kind === 'area') {
        const n = findCount(s, c, sel.id) + firstFind(s, c, (s.areaExplores?.[sel.id] ?? 0) + 1);
        const next = nextFinds(s, c, sel.id);
        rows.push(['見つかる物', `${esc(easyFinds(s, c, sel.id).join('・'))}など${n > 1 ? ` ${n}つ` : ''}`]);
        // ［情報網］：背の低い画面では、いつもの「見つかる物」の代わりに出す（style.css の sel-usual）
        if (next) rows.push(['次の探索', next.length ? esc(next.join('・')) : '何も見つからない']);
      }
      info.innerHTML = `<div class="sel-name">${esc(sel.name)}${tag ? `<span class="sel-tag">${tag}</span>` : ''}${status ? `<span class="dim small">${status}</span>` : ''}</div>
        ${rows.length ? `<dl class="sel-rows">${rows.map(([k, v], i) => `<div${k === '見つかる物' && i < rows.length - 1 ? ' class="sel-usual"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}`;
      infoEl.appendChild(info);
      const first = selStages.length > 0;
      for (const st of selStages) cmds.push(questCmd(st, pathCommand(st, sel.id === s.locationId)));
      if (sel.id !== s.locationId && sel.kind !== 'locked')
        cmds.push({
          label: first ? '移動だけする' : `${sel.name.replace(/（.*）/, '')}へ移動する ▶`,
          wide: !first,
          primary: !first,
          disabled: !cost || !canManage() || !allowed({ type: 'travel', to: sel.id }),
          run: () => act({ type: 'travel', to: sel.id }),
        });
    }
    // 行けるボタンは、下のメニューのすぐ上に貼りつく。閉じるのは、いちばん左のメニュー（またはEsc）
    renderCmds(cmds, 'grid');

    // 脱出計画：押すと、手帳のページに切り替わる（GDD C127）
    const plan = cmdButton({ label: `${PLAN_NAME} ▶`, sub: planCount(s, c), key: 'plan', run: () => openPanel('quest') });
    plan.classList.add('map-plan');
    if (!c.tutorial) footEl.appendChild(plan);
  };

  // ---------------------------------------------------------------- 脱出計画（どこからでも向かえる。手帳と同じ1ページ。GDD C127）
  /** 見つけた活路の、今やること（向かうボタンがない時だけ）・寄り道・手がかり */
  const planBody = (r: PlanRow, going: boolean): string => {
    const s = state;
    const qs = r.quest;
    const qd = byId(c.quests, qs.questId);
    const at = (st: { label: string; area: string }): string => `${esc(st.label)}（${esc(areaName(c, st.area))}）`;
    const main = currentMainStage(c, qs);
    const sub = currentSubStage(c, qs);
    const now = qs.done
      ? `結末：${esc(qd.endings.find((x) => x.id === qs.endingId)?.title ?? '')}`
      : going
        ? ''
        : `今やること：${main ? [...currentSideStages(s, c, qs), main].map(at).join('／') : '—'}`;
    const side =
      qs.sub === 'hidden' || !qd.sub
        ? ''
        : `寄り道「${esc(qd.sub.title)}」：${{ active: sub ? `${at(sub)}／見返り：${esc(qd.sub.rewardText)}` : '途中', done: '果たした', expired: '果たせなかった' }[qs.sub]}`;
    return [now, side].filter(Boolean).map((x) => `<div>${x}</div>`).join('');
  };
  const renderQuest = (): void => {
    const s = state;
    const stages = availableQuestStages(s, c);
    const next = stages.length ? '行き先を選ぶと、ここから現地へ向かう。' : openLeads(s).length ? '「？」の場所で、活路を探す。' : '';
    const { page, list } = notebookPage(PLAN_NAME, planCount(s, c), `部品を${c.parts.length}つ集めて、車を直す。\n${next}`.trim());
    for (const r of planRows(s, c)) {
      const mine = stages.filter((st) => st.questId === r.quest.questId);
      const li = r.title === null ? notebookRow(r, `？ ${esc(r.area)}`, esc(r.part), noteHtml(r)) : notebookRow(r, esc(r.title), `${r.done ? '☑ ' : ''}${esc(r.part)}`, planBody(r, mine.some((st) => !st.sub)), r.done);
      const more = document.createElement('div');
      more.className = 'nb-more';
      const notes = r.title === null || r.done ? [] : clueNotes(s, c, r.quest.questId);
      for (const st of mine) {
        const q = questCmd(st);
        more.appendChild(cmdButton({ ...q, label: `${st.sub ? '［寄り道］' : ''}${st.stage.label}`, key: `path:${st.questId}:${st.stage.id}` }));
      }
      if (notes.length) more.insertAdjacentHTML('beforeend', cluesHtml(notes));
      if (more.childElementCount) li.appendChild(more);
      list.appendChild(li);
    }
    const tale = taleRow(s, c);
    if (tale) list.appendChild(notebookRow(tale, esc(tale.area), '気がかり', noteHtml(tale)));
    list.append(...rosterList());
    const car = carRow(s, c);
    list.insertAdjacentHTML('beforeend', `<li class="nb-car${car.done ? ' done' : ''}"><div class="nb-place"><b>${car.done ? '☑' : '☐'} ${esc(car.text)}</b></div></li>`);
    watchMore(page);
    renderCmds([{ label: planFromMap ? '地図にもどる' : '閉じる', run: closePlan }]);
  };

  // ---------------------------------------------------------------- 人物（能力・状態・過去・仲間の4ページ。GDD C120）
  /** 矢印キーで、中を送る欄（なければ画面）を動かす。もう送る所がなければ false */
  const scrollOn = (dy: number): boolean => {
    const el = cmdWin.querySelector<HTMLElement>('.eq-scroll');
    const box = el && el.scrollHeight > el.clientHeight ? el : document.documentElement;
    const rest = dy > 0 ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop;
    if (rest <= 2) return false;
    box.scrollBy(0, dy * (box === el ? 80 : 160));
    return true;
  };
  /** 文が欄に入りきらない時は、続きの印（▼）を出す */
  const watchMore = (root: HTMLElement): void => {
    const scroll = root.querySelector<HTMLElement>('.eq-scroll');
    const box = scroll?.closest('.eq-detail, .nb-page');
    if (!scroll || !box) return;
    const mark = (): void => void box.classList.toggle('more', scroll.scrollTop + scroll.clientHeight < scroll.scrollHeight - 8);
    scroll.addEventListener('scroll', mark, { passive: true });
    new ResizeObserver(mark).observe(scroll);
  };
  /** 余った高さを全部使う欄。中身が入りきらない時は、中だけを送る（続きの印は watchMore） */
  const pane = (title: string, html: string, note = ''): HTMLElement => {
    const el = document.createElement('section');
    el.className = 'eq-detail pv-pane';
    el.innerHTML = `${title ? `<h3 class="eq-bar">${title}${note ? `<small>${note}</small>` : ''}</h3>` : ''}<div class="eq-scroll" tabindex="-1">${html}</div>`;
    return el;
  };
  const meter = (label: string, now: number, max: number, cls = ''): string =>
    `<div class="pv-line"><span>${label}</span><div class="bar${cls}"><i style="width:${Math.max(0, Math.min(100, (now / max) * 100))}%"></i></div><span class="pv-num"><b>${now}</b>/${max}</span></div>`;

  /** 人物・記録の画面：4つのページを切り替えるボタン */
  const pageTabs = <T extends string>(pages: readonly (readonly [T, string])[], at: T, go: (id: T) => void, notes: Partial<Record<T, string>>): void => {
    const tabs = document.createElement('div');
    tabs.className = 'pv-tabs four';
    tabs.setAttribute('role', 'tablist');
    for (const [id, label] of pages) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pv-btn pv-tab${at === id ? ' on' : ''}`;
      b.dataset.key = `tab:${id}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', at === id ? 'true' : 'false');
      b.innerHTML = `${label}${notes[id] ?? ''}`;
      b.addEventListener('click', () => {
        if (at === id) return;
        sfx.move();
        go(id);
        render();
      });
      tabs.appendChild(b);
    }
    infoEl.appendChild(tabs);
  };

  const renderPerson = (): void => {
    const s = state;
    const troubles = troubleCount(s, c);
    eqHeadEl.innerHTML = `<span class="eh-brand">ROADKILL</span><span class="eh-title">人物</span>`;
    pageTabs(PERSON_TABS, personTab, (id) => (personTab = id), {
      conds: troubles ? `<b class="pv-count${s.player.infection !== null ? ' red' : ''}" aria-label="${troubles}つ">${troubles}</b>` : '',
      mates: s.companions.length ? `<small>${presentCompanions(s).length}/${byId(c.vehicles, s.vehicleId).seats}</small>` : '',
    });
    if (personTab === 'mates') renderMates();
    else renderSelf(personTab);
    watchMore(infoEl);
    cmdsEl.innerHTML = '';
    cmdsEl.className = 'cmds list';
  };

  const renderSelf = (tab: Exclude<PersonTab, 'mates'>): void => {
    const s = state;
    const p = s.player;
    const ch = byId(c.characters, p.characterId);
    const face = closeFaceUrl(p.characterId);

    // どのページでも、上に同じ1枚：顔・名前・体力・精神・絶望
    const top = document.createElement('section');
    top.className = 'eq-box pv-card';
    top.innerHTML = `${face ? `<img class="pv-face" src="${face}" alt="" width="96" height="96">` : ''}<div class="pv-id">
        <div class="pv-name">${esc(ch.name)}<small>${p.pendingPerks.length ? '<span class="pv-up">↑ 特性を選べる</span>' : `${ch.age}歳・${esc(ch.job)}`}</small></div>
        ${meter('体力', p.hp, maxHp(s, c))}${meter('精神', p.mind, p.mindMax)}${meter('絶望', s.despair, 100, ` accent${despairStage(s.despair) >= 3 ? ' hot' : ''}`)}
      </div>`;
    infoEl.appendChild(top);

    if (tab === 'conds') {
      const rows = stateRows(s, c)
        .map((r) => `<div class="pv-row ${r.kind}"><b>${esc(r.name)}</b>${r.tag ? `<span class="pv-tag">${r.tag}</span>` : ''}${r.lines.map(([k, v], i) => `<div${i ? ' class="sub"' : ''}>${k}：${esc(v)}</div>`).join('')}</div>`)
        .join('');
      const well = troubleCount(s, c) ? '' : '<div class="pv-row"><b>悪いところはない</b><div>けがも、感染もしていない。</div></div>';
      infoEl.appendChild(pane('状態', well + rows, `状態異常 ${p.conditions.length}/4`));
      return;
    }
    if (tab === 'past') {
      infoEl.appendChild(pane('', `<div class="pv-past">${kanaHtml(ch)}<div class="pv-job">${ch.age}歳・${esc(ch.job)}</div>${quoteHtml(ch)}${profileHtml(ch)}</div>`));
      return;
    }

    // 能力値（2列×3段）。大きい数字は装備を足した値。全部の判定にかかる分は、見出しに1回だけ書く
    const sheet = statSheet(s, c);
    const stats = document.createElement('section');
    stats.className = 'eq-box';
    stats.innerHTML = `<h3 class="eq-bar">能力値<small>${sheet.common ? `いま、全部の判定に ${signed(sheet.common)}` : ''}</small></h3><div class="pv-stats">${sheet.rows
      .map((r) => {
        const notes = [r.gear ? `装備${signed(r.gear)}` : '', r.extra ? `判定${sheet.common ? 'さらに' : ''}${signed(r.extra)}` : ''].filter(Boolean).join('　');
        return `<div class="pv-stat"><span>${STAT_NAME[r.stat]}${notes ? `<small>${notes}</small>` : ''}</span><b>${r.value}</b></div>`;
      })
      .join('')}</div>`;
    infoEl.appendChild(stats);

    // 特性（はじめから持っている特性と、部品を手に入れるたびに身につけた特性）と、判定のしくみ
    const set = ch.traitSets.find((t) => t.id === p.traitSetId);
    const trait = (id: string, tag: string, name: string, ...desc: string[]): string => `<div class="pv-row${hasTraitIcon(id) ? ' marked' : ''}">${hasTraitIcon(id) ? traitIconSvg(id) : ''}<span class="pv-tag">${tag}</span><b>${esc(name)}</b>${desc.map((x) => `<div>${esc(x)}</div>`).join('')}</div>`;
    const traits = [
      set ? trait(set.id, '固有', set.name, set.description.split('\n')[0] ?? '') : '',
      ...p.perks.map((id) => trait(id, '習得', byId(c.perks, id).name, byId(c.perks, id).description)),
      ...scarsOf(s, c).map((x) => trait(x.id, '狂痕', x.name, `○ ${x.good}`, `× ${x.bad}`)),
      p.perks.length ? '' : '<div class="pv-row dim">部品を1つ手に入れるたびに、特性を1つ身につけられる。</div>',
    ].join('');
    const rules = `<div class="pv-row"><b>判定のしくみ</b>${sheet.why.length ? `<div>いまかかっているもの：${sheet.why.join('・')}</div>` : ''}<div class="sub">10面サイコロ＋能力値が、目標（ふつう11・難しい14・とても難しい17）以上で成功。出目1は必ず失敗。能力値は、装備の分もふくむ。</div></div>`;
    infoEl.appendChild(pane('特性', traits + rules));
  };

  const renderMates = (): void => {
    const s = state;
    if (s.companions.length === 0) {
      infoEl.appendChild(pane('仲間', '<div class="pv-row"><b>まだいない</b><div>街のどこかで、生き残った人に出会えるかもしれない。</div></div>', `同行 0/${byId(c.vehicles, s.vehicleId).seats}`));
      return;
    }
    const STATUS = { with: '同行中', bitten: '噛まれている', left: '去った', lost: '感染して去った' } as const;
    const isHere = (x: (typeof s.companions)[number]): boolean => x.status === 'with' || x.status === 'bitten';
    // いっしょにいる人を先に並べる
    const list = [...s.companions].sort((a, b) => Number(isHere(b)) - Number(isHere(a)));
    const x = list.find((m) => m.id === mateAt) ?? list[0];
    if (!x) return;
    const box = document.createElement('section');
    box.className = 'eq-box';
    box.innerHTML = `<h3 class="eq-bar">出会った人<small>同行 ${presentCompanions(s).length}/${byId(c.vehicles, s.vehicleId).seats}</small></h3>`;
    const row = document.createElement('div');
    row.className = 'pv-mates';
    for (const m of list) {
      const def = companionDef(c, m.id);
      const face = closeFaceUrl(m.id);
      row.appendChild(
        slotButton(
          `mate:${m.id}`,
          `pv-mate${isHere(m) ? '' : ' gone'}${m.id === x.id ? ' selected' : ''}`,
          `${face ? `<img src="${face}" alt="">` : ''}<span>${esc(def.name)}</span><small${m.status === 'bitten' ? ' class="danger"' : ''}>${{ ...STATUS, bitten: '噛まれた', lost: '感染した' }[m.status]}</small>`,
          `${def.fullName}、${STATUS[m.status]}`,
          () => {
            mateAt = m.id;
            render();
          },
        ),
      );
    }
    row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.key === `mate:${x.id}` ? 'true' : 'false'));
    box.appendChild(row);
    infoEl.appendChild(box);

    const def = companionDef(c, x.id);
    const here = isHere(x);
    const skillOn = here && x.trust >= def.skillTrust;
    const face = closeFaceUrl(x.id);
    const state2 = x.status === 'with' ? (x.warned ? '<span class="pv-state">去りそう</span>' : '') : `<span class="pv-state${x.status === 'bitten' ? ' danger' : ' off'}">${STATUS[x.status]}${x.status === 'bitten' ? '（数時間で去る）' : ''}</span>`;
    const ability = here
      ? `<dl class="pv-abil"><dt>同行の効果</dt><dd>${esc(def.buffText)}</dd><dt>専用の力</dt><dd${skillOn ? '' : ' class="dim"'}>${esc(def.skillText)}${skillOn ? '' : `（信頼${def.skillTrust}以上で働く）`}</dd><dt>戦闘で頼む</dt><dd>${
          def.request
            ? `${esc(def.request.label)}（${actionAp(s, c, 'ask')}AP・成功${askPercent(x, traitSum(s, c, 'askBonus'))}%${def.request.biteChance > 0 ? `・噛まれるおそれ${Math.round(def.request.biteChance * 100)}%` : ''}）${x.fear >= ASK_REFUSE_FEAR ? '<span class="bad">いまは怖がって動けない</span>' : ''}`
            : '<span class="dim">頼めない（守る相手）</span>'
        }</dd></dl>`
      : '';
    infoEl.appendChild(
      pane(
        '',
        `<div class="pv-card${here ? '' : ' gone'}">${face ? `<img class="pv-face" src="${face}" alt="" width="96" height="96">` : ''}<div class="pv-id"><div class="pv-name">${esc(def.fullName)}</div><div class="pv-job">${def.age}歳・${esc(def.role)}</div>${state2}${
          here ? meter('信頼', x.trust, 100) + meter('恐怖', x.fear, 100, ' accent') : ''
        }</div></div>${ability}<div class="pv-row">${esc(def.profile)}</div>`,
      ),
    );
  };

  // ---------------------------------------------------------------- 装備（持ち物・素材）
  const pick = (kind: PickKind, key: string | number): void => {
    // 装備画面では、選んでいるマスをもう一度押すと選ぶのをやめる
    picked = panel === 'equip' && picked?.kind === kind && picked.key === key ? null : { kind, key };
    equipNote = null;
    render();
  };

  /** 選んだものの説明と、できる操作（装備画面・物置で共通） */
  const pickedInfo = (): { title: string; desc: string; icon: string; cmds: Cmd[]; rows?: GearRow[]; compare?: boolean; keep?: string } | null => {
    const s = state;
    if (!picked) return null;
    const manage = canManage();
    const note = manage ? '' : '探索中・拠点でだけ使える';
    const cmds: Cmd[] = [];
    if (picked.kind === 'inv' || picked.kind === 'store') {
      const list = picked.kind === 'inv' ? s.inventory : s.base.storage;
      const idx = picked.key as number;
      const e = list[idx];
      if (!e) return null;
      const def = byId(c.items, e.itemId);
      // 装備画面では、武器の数字と耐久は、いまの装備とくらべる行に出す
      const gear = panel === 'equip' && isSlot(def.category);
      const title = `${def.name}${e.qty > 1 ? ` ×${e.qty}` : ''}${!gear && e.durability !== undefined ? `（耐久${e.durability}）` : ''}`;
      let keep = '';
      const desc = (gear ? def.description : itemDesc(def)) + swapText(activeMeal(s, c), def.use?.meal);
      if (picked.kind === 'store') cmds.push({ label: '持ち物に出す', sub: s.inventory.length >= INV_SLOTS ? '持ち物がいっぱい' : undefined, disabled: s.inventory.length >= INV_SLOTS, run: () => act({ type: 'withdraw', index: idx }) });
      else {
        if (isSlot(def.category)) cmds.push({ label: '装備する', sub: note, primary: true, disabled: !manage, run: () => act({ type: 'equip', index: idx }) });
        if (def.use) cmds.push({ label: '使う', sub: note, primary: true, disabled: !manage, run: () => act({ type: 'useItem', index: idx }) });
        // 活路の鍵になる物は、その部品を手に入れるまで手放せない（終わったら、捨てても預けてもよい）
        const needed = neededForQuest(s, c, def.id);
        if (s.phase === 'hub' && !(needed && def.category === 'key'))
          cmds.push({ label: '預ける', sub: s.base.storage.length >= STORAGE_SLOTS ? '物置がいっぱい' : undefined, disabled: s.base.storage.length >= STORAGE_SLOTS, run: () => act({ type: 'deposit', index: idx }) });
        if (!needed) cmds.push({ label: '捨てる', sub: note, disabled: !manage, run: () => act({ type: 'dropItem', index: idx }) });
        else keep = '（脱出に関わる大事な物。その部品を手に入れるまで捨てられない）';
        if (!needed && def.category === 'key') keep = '（もう役目は終えた。手放してもいい）';
      }
      // 数字の行があるときは、大事な物の断り書きを、その下に回す
      return { title, desc: gear ? desc : desc + keep, icon: itemIconUrl(def.id, def.category), cmds, ...(gear ? { rows: gearCompare(s, c, e), compare: true, keep } : {}) };
    }
    if (picked.kind === 'eq') {
      const slot = picked.key as EquipSlot;
      const e = s.equipment[slot];
      if (!e) return null;
      const def = byId(c.items, e.itemId);
      const full = s.inventory.length >= INV_SLOTS;
      cmds.push({ label: '外す', sub: !manage ? note : full ? '持ち物がいっぱい' : undefined, disabled: !manage || full, run: () => act({ type: 'unequip', slot }) });
      return { title: `［装備中］${def.name}`, desc: def.description, icon: itemIconUrl(def.id, def.category), cmds, rows: gearOf(s, c, slot) };
    }
    if (picked.kind === 'slot') {
      // 空いた装備の欄：装備できる持ち物を並べる（持ち物のマスにも印をつける）
      const slot = picked.key as EquipSlot;
      const fits = s.inventory.map((e, i) => ({ e, i, def: byId(c.items, e.itemId) })).filter((x) => x.def.category === slot);
      // 1つか2つなら、ここで装備できる。もっとあれば、印のついた物を押して見くらべる
      if (fits.length <= 2) for (const x of fits) cmds.push({ label: `${x.def.name}を装備`, key: `wear:${x.i}`, sub: note, primary: true, disabled: !manage, run: () => act({ type: 'equip', index: x.i }) });
      const only = fits.length === 1 ? fits[0] : undefined;
      return {
        title: `${SLOT_NAME[slot]}：なし`,
        desc: fits.length ? '点線の印がついた持ち物を、装備できる。' : `持ち物に、${SLOT_NAME[slot]}として装備できる物がない。`,
        icon: only ? itemIconUrl(only.def.id, only.def.category) : '',
        cmds,
        ...(only ? { rows: gearCompare(s, c, only.e), compare: true } : {}),
      };
    }
    const id = picked.key as string;
    return {
      title: `［素材］${byId(c.materials, id).name} ×${s.materials[id] ?? 0}`,
      desc: `素材袋（最大${byId(c.materials, id).stackLimit}）。作業台の工作に使う。`,
      icon: materialIconUrl(id),
      cmds: [{ label: '1つ捨てる', sub: note, disabled: !manage, run: () => act({ type: 'dropMaterial', materialId: id }) }],
    };
  };

  // ---------------------------------------------------------------- 装備（専用の画面：左に装備中・右に持ち物、素材、下に詳しい欄。GDD C119）
  const slotButton = (key: string, cls: string, inner: string, label: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `slot ${cls}${picked && `${picked.kind}:${picked.key}` === key ? ' selected' : ''}`;
    b.dataset.key = key;
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', picked && `${picked.kind}:${picked.key}` === key ? 'true' : 'false');
    b.innerHTML = inner;
    b.addEventListener('click', () => {
      sfx.move();
      onClick();
    });
    return b;
  };
  const renderEquip = (): void => {
    const s = state;
    const p = s.player;
    eqHeadEl.innerHTML = `<span class="eh-brand">ROADKILL</span><span class="eh-vitals">体力 ${p.hp}/${maxHp(s, c)}　精神 ${p.mind}/${p.mindMax}</span><span class="eh-title">装備</span>`;
    // 選んでいたものがなくなった（使い切った・捨てた）ら、選ぶのをやめる
    if (picked && picked.kind !== 'slot' && !pickedInfo()) picked = null;

    const box = (title: string, cls: string, note = ''): HTMLElement => {
      const el = document.createElement('section');
      el.className = `eq-box ${cls}`;
      el.innerHTML = `<h3 class="eq-bar">${title}${note ? `<small>${note}</small>` : ''}</h3>`;
      return el;
    };
    const shelf = document.createElement('div');
    shelf.className = 'eq-shelf';

    // 左：装備中（縦に3つ）
    const eqBox = box('装備中', 'eq-equipped');
    const col = document.createElement('div');
    col.className = 'eq-cells';
    for (const slot of SLOTS) {
      const e = s.equipment[slot];
      const def = e ? byId(c.items, e.itemId) : null;
      const inner = `<span class="slot-band">${SLOT_NAME[slot]}</span>${def ? `<img class="slot-icon" src="${itemIconUrl(def.id, def.category)}" alt="">` : ''}<span class="slot-name">${def ? esc(def.name) : 'なし'}</span>${
        e?.durability !== undefined ? `<span class="slot-num">${e.durability}</span>` : ''
      }`;
      col.appendChild(
        slotButton(
          e ? `eq:${slot}` : `slot:${slot}`,
          `eq-slot${def ? '' : ' none'}`,
          inner,
          `${SLOT_NAME[slot]}：${def?.name ?? 'なし'}${e?.durability !== undefined ? `、耐久${e.durability}` : ''}`,
          () => (e ? pick('eq', slot) : pick('slot', slot)),
        ),
      );
    }
    eqBox.appendChild(col);
    shelf.appendChild(eqBox);

    // 右：所持品（3列）。空いた装備の欄を選んでいるときは、装備できる物に印
    const want = picked?.kind === 'slot' ? (picked.key as string) : null;
    const invBox = box(`所持品 ${s.inventory.length}/${INV_SLOTS}`, 'eq-inv');
    const grid = document.createElement('div');
    // 大事な物は、いっぱいでも持つので、8マスを超えることがある。9つを超えたら、1段を低くして4段にする
    grid.className = `eq-cells three${s.inventory.length > 9 ? ' many' : ''}`;
    for (let i = 0; i < Math.max(INV_SLOTS, s.inventory.length); i++) {
      const e = s.inventory[i];
      if (!e) {
        grid.insertAdjacentHTML('beforeend', '<div class="slot inv-slot vacant" aria-hidden="true"><span class="slot-name">空き</span></div>');
        continue;
      }
      const def = byId(c.items, e.itemId);
      const num = e.durability !== undefined ? `${e.durability}` : e.qty > 1 ? `×${e.qty}` : def.category === 'key' ? '大事' : '';
      const fits = !!want && def.category === want;
      const inner = `<img class="slot-icon" src="${itemIconUrl(def.id, def.category)}" alt=""><span class="slot-name">${esc(def.name)}</span>${num ? `<span class="slot-num">${num}</span>` : ''}`;
      const label = `${def.name}${e.durability !== undefined ? `、耐久${e.durability}` : e.qty > 1 ? ` ${e.qty}個` : def.category === 'key' ? '、大事な物' : ''}${fits ? '、装備できる' : ''}`;
      grid.appendChild(slotButton(`inv:${i}`, `inv-slot${fits ? ' candidate' : ''}`, inner, label, () => pick('inv', i)));
    }
    invBox.appendChild(grid);
    shelf.appendChild(invBox);
    infoEl.appendChild(shelf);

    // 素材（所持品とは別。持っていない物は薄く）
    const matBox = box('素材', 'eq-mats', `1種類${Math.max(...c.materials.map((m) => m.stackLimit))}個まで`);
    const kinds = c.materials.filter((m) => (s.materials[m.id] ?? 0) > 0).length;
    // 背の低い画面で物を選んでいるあいだは、素材を1行にたたむ（style.css）。押すと、選ぶのをやめて素材を出す
    const unfold = slotButton('mat:open', 'eq-unfold', `<b>素材</b><span>${kinds}種類　▼</span>`, `素材 ${kinds}種類を見る`, () => {
      picked = null;
      render();
    });
    unfold.removeAttribute('aria-pressed');
    matBox.prepend(unfold);
    const mats = document.createElement('div');
    mats.className = 'mat-grid';
    for (const m of c.materials) {
      const n = s.materials[m.id] ?? 0;
      const b = slotButton(
        `mat:${m.id}`,
        `mat-slot${n ? '' : ' zero'}`,
        `<img class="mat-icon" src="${materialIconUrl(m.id)}" alt=""><b class="mat-qty">${n}</b><span class="slot-name">${esc(m.name)}</span>`,
        `${m.name} ${n}個`,
        () => pick('mat', m.id),
      );
      b.disabled = !n;
      mats.appendChild(b);
    }
    matBox.appendChild(mats);
    infoEl.appendChild(matBox);
    screenEl.classList.toggle('eq-picked', !!picked);

    // 下の詳しい欄（余った高さを全部使う。長い時は、文だけを中で送り、ボタンはいつも見える）
    const info = pickedInfo();
    const detail = document.createElement('div');
    detail.className = 'eq-detail';
    const noteHtml = equipNote
      ? `<div class="eq-note">${esc(equipNote.text)}${equipNote.changes.map((ch) => `<span class="${changeTone(ch)}">・${esc(ch)}</span>`).join('')}</div>`
      : '';
    const arrow = { up: '▲<span class="sr-only">良くなる</span>', down: '▼<span class="sr-only">悪くなる</span>' };
    const rowsHtml = (rows: GearRow[]): string =>
      `<dl class="gear-rows">${rows
        .map((r) => `<div><dt>${r.label}</dt><dd${r.trend === 'down' ? ' class="worse"' : ''}>${r.from !== undefined ? `${r.from}→` : ''}${r.value}${r.trend ? arrow[r.trend] : ''}</dd></div>`)
        .join('')}</dl>`;
    if (info) {
      const same = info.compare && !info.rows?.some((r) => r.from !== undefined);
      detail.innerHTML = `<div class="eq-scroll">${noteHtml}<div class="eq-detail-body">${info.icon ? `<img class="detail-icon" src="${info.icon}" alt="">` : ''}<div class="detail-text"><div class="detail-name">${esc(info.title)}</div><div class="detail-desc">${esc(info.desc)}</div></div></div>${
        info.compare ? `<div class="gear-head"><span>いまの装備とくらべて</span><small>${same ? '変わらない' : '▲良くなる　▼悪くなる'}</small></div>` : ''
      }${info.rows?.length ? rowsHtml(info.rows) : ''}${info.keep ? `<p class="detail-hint">${esc(info.keep)}</p>` : ''}${canManage() || !info.cmds.length ? '' : '<p class="detail-hint">いまは見るだけ。探索中か拠点で使える。</p>'}</div>`;
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'eq-close';
      x.setAttribute('aria-label', '説明を閉じる');
      x.textContent = '×';
      x.addEventListener('click', () => ((picked = null), (equipNote = null), render()));
      detail.appendChild(x);
      if (info.cmds.length) {
        const actions = document.createElement('div');
        actions.className = `foot-cmds eq-actions n${info.cmds.length}${info.cmds[0]?.primary && !info.cmds[1]?.primary ? ' lead' : ''}`;
        for (const cmd of info.cmds) actions.appendChild(cmdButton(canManage() ? cmd : { ...cmd, sub: undefined }));
        detail.appendChild(actions);
      }
    } else {
      detail.innerHTML = `<div class="eq-scroll">${noteHtml}<div class="detail-name">いまの装備の力</div>${rowsHtml(gearSummary(s, c))}<p class="detail-hint">物を押すと、説明と、できることが出る。</p></div>`;
    }
    footEl.appendChild(detail);
    watchMore(detail);
    cmdsEl.innerHTML = '';
    cmdsEl.className = 'cmds list';
  };

  /** 物置で選んだもの（リストの形のまま） */
  const renderPicked = (): void => {
    const info = pickedInfo();
    const back: Cmd = { label: 'やめる', primary: true, run: () => ((picked = null), render()) };
    if (!info) return back.run();
    const t = document.createElement('div');
    t.className = 'picked card';
    t.textContent = `${info.title}：${info.desc}`;
    infoEl.appendChild(t);
    renderCmds([...info.cmds.map((x) => ({ ...x, primary: false })), back], 'list');
  };

  const renderStorage = (): void => {
    const s = state;
    typeText('', panelNote?.text || c.text.safehouse.screens.storage, panelNote?.changes ?? []);
    skipTyping();
    if (picked) {
      renderPicked();
      return;
    }
    const cmds: Cmd[] = [];
    const rows = (list: InvEntry[], from: 'store' | 'inv', head: string): void =>
      list.forEach((e, i) => {
        const def = byId(c.items, e.itemId);
        cmds.push({
          label: `${def.name}${e.qty > 1 ? ` ×${e.qty}` : ''}`,
          key: `${from}:${i}`,
          img: itemIconUrl(def.id, def.category),
          tag: from === 'store' ? '出す' : '預ける',
          sub: itemDesc(def),
          ...(i ? {} : { head }),
          run: () => pick(from, i),
        });
      });
    rows(s.base.storage, 'store', `物置 ${s.base.storage.length}/${STORAGE_SLOTS}`);
    rows(s.inventory, 'inv', `持ち物 ${s.inventory.length}/${INV_SLOTS}`);
    renderCmds(cmds, 'list');
    renderFoot([{ label: 'もどる', primary: true, run: () => openPanel(null) }]);
  };

  /** 作業台・料理・車の改造で、選んでいるマスと、いま作った（食べた）物 */
  let craftAt: string | null = null;
  let craftMade: string | null = null;
  /** 作業台・台所の料理・ガレージの「車の改造」：絵を並べて選び、下に詳しい中身（GDD C126）。中身は craft.ts */
  const renderCraft = (kind: CraftKind): void => {
    const s = state;
    const cells = craftCells(s, c, kind);
    const dishes = kind === 'kitchen' ? dishCells(s, c) : [];
    let info = craftAt ? craftInfo(s, c, craftAt) : null;
    if (!info) {
      craftAt = firstCell(cells);
      info = craftAt ? craftInfo(s, c, craftAt) : null;
    }
    const choose = (key: string): void => {
      // 選んでいるマスをもう一度押すと、決定ボタンへ動く（まちがえて作らないように、ここでは作らない）
      if (craftAt === key && !panelNote) return void footEl.querySelector<HTMLElement>('[data-key="craft:go"]:not(:disabled)')?.focus({ preventScroll: true });
      craftAt = key;
      panelNote = null;
      render();
    };
    const grid = (list: CraftCell[]): HTMLElement => {
      const el = document.createElement('div');
      el.className = 'cr-grid';
      for (const x of list) {
        const on = x.key === craftAt;
        const b = slotButton(
          x.key,
          `cr-cell${x.ready ? '' : ' short'}${on ? ' selected' : ''}`,
          `<img class="slot-icon" src="${itemIconUrl(x.itemId, byId(c.items, x.itemId).category)}" alt=""><span class="slot-name">${nameParts(x.name).map(esc).join('<wbr>')}</span>${x.badge ? `<span class="slot-num${x.ready && !x.badge.startsWith('×') ? ' can' : ''}">${x.badge}</span>` : ''}`,
          `${x.name}、${x.badge || '作れない'}`,
          () => choose(x.key),
        );
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        el.appendChild(b);
      }
      return el;
    };
    const list = document.createElement('div');
    list.className = 'cr-list';
    if (kind === 'modify') list.insertAdjacentHTML('beforeend', `<p class="cr-mods">${modsHtml()}</p>`);
    list.appendChild(grid(cells));
    if (dishes.length) {
      list.insertAdjacentHTML('beforeend', '<h3 class="list-head">持っている料理</h3>');
      list.appendChild(grid(dishes));
    }
    if (!cells.length) list.insertAdjacentHTML('beforeend', '<p class="cr-mods">作り方を、まだ知らない。</p>');
    const bag = document.createElement('p');
    bag.className = 'cr-bag';
    bag.innerHTML = `<b>素材袋</b>${craftBag(s, c, kind)
      .map((m) => `<span${m.have ? '' : ' class="zero"'}>${esc(m.name)}${m.have}</span>`)
      .join('')}`;
    infoEl.append(list, bag);

    const detail = document.createElement('div');
    detail.className = 'eq-detail';
    const icon = (id: string): string => `<img class="detail-icon" src="${itemIconUrl(id, byId(c.items, id).category)}" alt="">`;
    if (panelNote) {
      const note = panelNote;
      detail.innerHTML = `<div class="eq-scroll" role="status"><div class="eq-detail-body">${craftMade ? icon(craftMade) : ''}<div class="detail-text"><div class="detail-desc cr-note">${esc(note.text)}</div></div></div>${note.changes.length ? `<p class="cr-changes">${note.changes.map((x) => `<span class="${changeTone(x)}">・${esc(x)}</span>`).join('')}</p>` : ''}</div>`;
    } else if (info)
      detail.innerHTML = `<div class="eq-scroll"><div class="eq-detail-body">${icon(info.itemId)}<div class="detail-text"><div class="detail-name">${esc(info.name)}<small>${esc(info.tag)}</small></div><div class="detail-desc">${esc(info.desc)}</div></div></div>${
        info.needs.length
          ? `<ul class="cr-needs">${info.needs
              .map((m) => `<li${m.have < m.qty ? ' class="lack"' : ''}><img src="${materialIconUrl(m.id)}" alt=""><span>${esc(m.name)}</span><b aria-label="${m.qty}ついる。${m.have}つある">${m.have}/${m.qty}</b></li>`)
              .join('')}</ul>`
          : ''
      }${info.hints.map((x) => `<p class="detail-hint">${esc(x)}</p>`).join('')}</div>`;
    else detail.innerHTML = '<div class="eq-scroll"></div>';
    footEl.appendChild(detail);
    watchMore(detail);

    const acts = document.createElement('div');
    acts.className = 'foot-cmds cr-acts';
    acts.appendChild(cmdButton({ label: 'もどる', run: () => openPanel(null) }));
    const at = craftAt;
    if (info && at) {
      const go = cmdButton({
        label: panelNote && info.ready && info.label === '作る' && craftMade === info.itemId ? 'もう1つ作る' : info.label,
        key: 'craft:go',
        primary: true,
        disabled: !info.ready || s.phase !== 'hub',
        run: () => {
          craftMade = info.itemId;
          act(at.startsWith('eat:') ? { type: 'useItem', index: Number(at.slice(4)) } : { type: 'craft', recipeId: at.slice(5) });
        },
      });
      if (info.cost) go.querySelector('.cmd-body')?.insertAdjacentHTML('beforeend', `<span class="cmd-sub">${info.cost}</span>`);
      acts.appendChild(go);
    }
    footEl.appendChild(acts);
    cmdsEl.innerHTML = '';
    cmdsEl.className = 'cmds list';
  };

  // ---------------------------------------------------------------- 記録（街・出来事・真相・正体の4ページ。GDD C121）
  const renderRecord = (): void => {
    const s = state;
    const br = (t: string): string => esc(t).replaceAll('\n', '<br>');
    const fall = fallCount(s, c);
    const falls = `${fall.now}/${fall.max}`;
    const truth = truthRows(s, c);
    const echoes = echoRows(s, c);
    eqHeadEl.innerHTML = `<span class="eh-brand">ROADKILL</span><span class="eh-vitals">${clockLabel(s.clock)}</span><span class="eh-title">記録</span>`;
    pageTabs(RECORD_TABS, recordTab, (id) => (recordTab = id), {
      city: `<small>${falls}</small>`,
      truth: `<small>${truth.found.length}/${c.fragments.length}</small>`,
      echo: `<small>${echoes.length}</small>`,
    });

    if (recordTab === 'city') {
      const view = document.createElement('canvas');
      view.className = 'rec-city';
      view.width = canvas.width;
      view.height = canvas.height;
      view.setAttribute('role', 'img');
      view.setAttribute('aria-label', '灰見市の全景');
      infoEl.appendChild(view);
      const gauge = document.createElement('section');
      gauge.className = 'eq-box';
      gauge.innerHTML = `<h3 class="eq-bar">街の崩壊<small>${falls}</small></h3><div class="rec-gauge" aria-hidden="true">${Array.from({ length: fall.max }, (_, i) => `<i${i < fall.now ? ' class="on"' : ''}></i>`).join('')}</div>`;
      infoEl.appendChild(gauge);
      const calm = s.worldChanges.length ? '' : '<div class="pv-row dim">まだ何も壊れていない。部品を1つ手に入れるたびに、街のどこかが壊れる。</div>';
      infoEl.appendChild(pane('いまの街', calm + cityRows(s, c).map((r) => `<div class="pv-row"><span class="pv-tag${r.tag === '崩壊' ? ' full' : ''}">${r.tag}</span><b>${esc(r.name)}</b><div>${br(r.text)}</div></div>`).join('')));
    } else if (recordTab === 'log') {
      const rows = logRows(s);
      infoEl.appendChild(pane('出来事', rows.length ? `<ul class="rec-lines">${rows.map((r) => `<li${r.big ? ' class="big"' : ''}>${esc(r.text)}</li>`).join('')}</ul>` : '<div class="pv-row dim">記録はまだない。</div>', '新しい順'));
    } else if (recordTab === 'truth') {
      const found = truth.found.map((f) => `<div class="pv-row"><b>${esc(f.title)}</b>${f.before ? '<span class="pv-tag">前の周で見つけた</span>' : ''}<div>${br(f.text)}</div></div>`).join('');
      infoEl.appendChild(pane('真相の断片', found + '<div class="rec-unknown">？　まだ見つけていない</div>'.repeat(truth.missing), `${truth.found.length}/${c.fragments.length}`));
    } else {
      const x = echoes.find((e) => e.id === echoAt) ?? echoes[0];
      if (!x) {
        infoEl.appendChild(pane('正体の分かったエコーズ', '<div class="pv-row"><b>まだいない</b><div>戦闘中の「観察する」や探索で、残響を解読できる。</div></div>', '0種'));
      } else {
        const foeImg = (id: string, cls = ''): string => {
          const src = foeFaceUrl(id);
          return src ? `<img${cls ? ` class="${cls}"` : ''} src="${src}" alt="">` : '';
        };
        const box = document.createElement('section');
        box.className = 'eq-box';
        box.innerHTML = `<h3 class="eq-bar">正体の分かったエコーズ<small>${echoes.length}種</small></h3>`;
        const row = document.createElement('div');
        row.className = 'pv-mates rec-foes';
        for (const e of echoes) {
          const b = slotButton(`echo:${e.id}`, `pv-mate${e.id === x.id ? ' selected' : ''}`, `${foeImg(e.spriteId)}<span>${esc(e.who)}</span>`, e.title === e.who ? e.who : `${e.title}、${e.who}`, () => {
            echoAt = e.id;
            render();
          });
          b.setAttribute('aria-pressed', e.id === x.id ? 'true' : 'false');
          row.appendChild(b);
        }
        box.appendChild(row);
        infoEl.appendChild(box);
        // 並びを送って選んだ時も、選んだ顔が見える所に置く
        const on = row.querySelector<HTMLElement>('.selected');
        if (on) row.scrollTop = Math.max(0, on.offsetTop - row.offsetTop - (row.clientHeight - on.offsetHeight) / 2);
        infoEl.appendChild(
          pane(
            '',
            `<div class="pv-card">${foeImg(x.spriteId, 'rec-foe')}<div class="pv-id"><div class="pv-name wrap">${esc(x.title)}</div>${x.title === x.who ? '' : `<div class="pv-job">${esc(x.who)}</div>`}${x.boss ? '<span class="pv-state">活路をふさぐ者</span>' : ''}<div class="rec-voice">「${esc(x.line)}」</div></div></div><div class="pv-row lined">${br(x.reveal)}</div><div class="pv-row"><span class="pv-tag">暮らし</span>${esc(x.life)}</div>`,
          ),
        );
      }
    }
    watchMore(infoEl);
    cmdsEl.innerHTML = '';
    cmdsEl.className = 'cmds list';
  };

  // ---------------------------------------------------------------- 下のタブ（拠点か現在地・地図・装備・人物・記録）
  const renderTabs = (): void => {
    tabsEl.innerHTML = '';
    const ingame = !['prologue', 'result'].includes(state.phase);
    // 専用の画面では「もどる」だけにする
    tabsEl.hidden = !ingame || screenEl.dataset.view === 'act';
    // いちばん左は、いまいる場所の画面。帰る操作ではないので、時間は進まない
    const atBase = state.locationId === 'base';
    const tabs: { id: Panel; icon: CmdIcon; label: string }[] = [
      { id: null, icon: atBase ? 'home' : 'pin', label: atBase ? '拠点' : '現在地' },
      { id: 'map', icon: 'map', label: '地図' },
      { id: 'equip', icon: 'bag', label: '装備' },
      { id: 'person', icon: 'person', label: '人物' },
      { id: 'record', icon: 'book', label: '記録' },
    ];
    const at = panel === 'quest' && planFromMap ? 'map' : panel;
    for (const t of tabs) {
      const b = document.createElement('button');
      b.type = 'button';
      // 地図から開いた脱出計画では、「地図」を選んだままにする
      const active = at === t.id || (t.id === null && (at === null || ROOM_PANELS.includes(at)));
      b.className = `tab${active ? ' active' : ''}`;
      b.innerHTML = `${iconSvg(t.icon)}<span>${t.label}</span>`;
      b.disabled = !!c.tutorial && t.id !== null && t.id !== 'map';
      b.addEventListener('click', () => {
        if (t.id !== null && panel !== t.id) sfx.menuOpen();
        else sfx.move();
        panel = t.id;
        picked = null;
        render();
        focusFirst();
      });
      tabsEl.appendChild(b);
    }
  };

  // ---------------------------------------------------------------- 全体
  /** 画面の種類。戦闘と都市マップは専用のレイアウトに切り替える */
  type View = 'explore' | 'notebook' | 'combat' | 'map' | 'equip' | 'person' | 'record' | 'act' | 'after' | 'result';
  const viewOf = (): View => {
    if (saveFailed) return 'explore';
    if (actView || panel === 'craft' || panel === 'kitchen' || panel === 'modify' || panel === 'storage' || panel === 'mates' || panel === 'trade' || panel === 'care') return 'act';
    if (panel === 'record') return 'record';
    if (panel === 'map') return 'map';
    if (panel === 'equip') return 'equip';
    if (panel === 'person') return 'person';
    if (panel === null && state.phase === 'combat' && state.combat) return state.combat.over ? 'after' : 'combat';
    if (panel === 'quest' || (panel === null && state.phase === 'notice' && state.notices[0]?.view === 'notebook')) return 'notebook';
    // 結末の文は探索と同じ画面で読み、読み終わると記録の表に変わる
    if (state.phase === 'result' && endAt >= endingRead().length) return 'result';
    return 'explore';
  };

  /** チュートリアルの説明の枠。話の文とは分けて出す */
  const renderLesson = (): void => {
    const ae = state.phase === 'event' && !state.event?.result ? state.event : null;
    const node = ae ? byId(c.events, ae.eventId).nodes[ae.nodeId] : undefined;
    const text = ae ? ((pageAt < (node?.pages?.length ?? 0) ? node?.pages?.[pageAt]?.lesson : node?.lesson) ?? null) : tutorialLesson(state, c, queue);
    lessonEl.hidden = !text;
    // 高さが変わらないように、ある場所を借りる：絵の下の端、地図では「脱出計画」の代わり。戦闘ではコマンドのすぐ上
    const view = screenEl.dataset.view;
    if (view === 'map') {
      // ふつうの周では、「脱出計画」のボタンを残す
      if (c.tutorial) footEl.replaceChildren(lessonEl);
    } else if (view === 'combat') screenEl.insertBefore(lessonEl, cmdWin);
    else frameEl.appendChild(lessonEl);
    if (text !== null && lessonEl.textContent !== text) lessonEl.textContent = text;
  };

  /** 描き直しても、ページの位置と選んでいたボタンの位置を保つ（GDD v0.7 4.1） */
  let keptKey = '';
  const screenKey = (): string => `${state.phase}${state.combat?.over ?? ''}|${panel ?? ''}|${state.shop.inside ? 'shop' : inClinic(state) ? 'clinic' : ''}|${panel === 'person' ? personTab : panel === 'record' ? recordTab : panel === 'trade' ? tradeTab : panel === 'care' ? carePay : ''}|${room}|${actView?.title ?? ''}|${perkShown()?.nth ?? ''}`;
  let keptHeight = 0;
  const render = (): void => {
    const y = window.scrollY;
    const buttonsBefore = cmdButtons();
    const activeIdx = buttonsBefore.indexOf(document.activeElement as HTMLButtonElement);
    const activeLabel = activeIdx >= 0 ? buttonKey(buttonsBefore[activeIdx]) : null;
    const viewBefore = screenEl.dataset.view;
    // 同じ画面にいる間は、コマンド欄の高さを縮めない。
    // 縮むとページの下端が上がって、画面が勝手に上へ動いてしまうため。
    const key = screenKey();
    // （タイルの画面と戦闘は1画面に収まるので、いらない）
    keptHeight = key === keptKey && !tiled() && !crafting() && screenEl.dataset.view !== 'combat' ? Math.max(keptHeight, cmdWin.offsetHeight) : 0;
    cmdWin.style.minHeight = keptHeight > 0 ? `${keptHeight}px` : '';
    renderInner();
    const keyAfter = screenKey();
    if (keyAfter !== key || tiled() || screenEl.dataset.view === 'combat') {
      keptHeight = 0;
      cmdWin.style.minHeight = '';
    }
    keptKey = keyAfter;
    // 画面の種類が変わったら（戦闘が始まった・地図を開いた・閉じた）、いちばん上から見せる
    if (viewBefore !== screenEl.dataset.view) window.scrollTo(0, 0);
    else window.scrollTo(0, keyAfter === key ? y : Math.min(y, window.scrollY));
    if (viewBefore === 'combat' && screenEl.dataset.view === 'after') focusFirst();
    else if (activeIdx >= 0) {
      const after = cmdButtons();
      const same = after.find((b) => buttonKey(b) === activeLabel && !b.disabled) ?? after[Math.min(activeIdx, after.length - 1)];
      (same && !same.disabled ? same : after.find((b) => !b.disabled))?.focus({ preventScroll: true });
    }
    guardScreen();
    // ボタンまで並べ終わってから、本文の欄の高さで「続き」を数えなおす
    markOverflow();
    showSearch();
  };

  const renderInner = (): void => {
    if ((panel === 'craft' || panel === 'kitchen' || panel === 'modify' || panel === 'storage' || panel === 'mates' || panel === 'escape') && state.phase !== 'hub') panel = null;
    // 地図から開いた時は、出来事や戦闘の途中でも読める
    if (panel === 'quest' && !canManage() && !planFromMap) panel = null;
    if (panel === 'trade' && !(state.phase === 'area' && state.shop.inside)) panel = null;
    if (panel === 'care' && !inClinic(state)) panel = null;
    if (panel === 'clues' && !eventClues().length) panel = null;
    if (state.phase !== 'combat') combatMore = false;
    const view = viewOf();
    screenEl.dataset.view = view;
    // 手がかり・特性の選択：場面の絵をしまって、一覧を1画面に収める
    const picking = panel === null && canManage() && state.player.pendingPerks.length > 0 && perkShown() === null;
    const listed = view === 'explore' && !saveFailed && (panel === 'clues' || picking);
    frameEl.hidden = listed;
    screenEl.classList.toggle('in-list', listed);
    // 導入のあいだは、能力値と時計を隠して、話だけを読ませる
    screenEl.classList.toggle('in-prologue', state.phase === 'prologue');
    // 結末でも隠す：読んでいる途中で、数字を見せない
    screenEl.classList.toggle('in-result', state.phase === 'result');
    screenEl.classList.toggle('in-perk', perkShown() !== null);
    // 狂痕を選ぶところ：3つとも大きなタイルなので、低い画面では本文の欄を縮める
    const scarEv = view === 'explore' && !panel && state.event && !state.event.result && byId(c.events, state.event.eventId).kind === 'scar';
    screenEl.classList.toggle('in-scar', !!scarEv && currentPages()?.pages[pageAt] === undefined);
    // 本文の欄を隠す画面では、文字送りを終わらせておく（隠れた文字送りでキー入力が消えないように）
    if (view === 'map' || view === 'equip' || view === 'person' || view === 'record' || view === 'notebook' || view === 'combat') skipTyping();
    updatePage();
    renderHud();
    labelEl.textContent = state.phase === 'prologue' ? (pro.scenes?.[pro.at]?.title ?? '灰見市') : view === 'after' ? '戦闘終了' : state.phase === 'combat' ? 'ENCOUNTER' : sceneName();
    rightEl.textContent = view === 'after' ? `TURN ${String(state.combat?.round ?? 0).padStart(2, '0')}` : state.phase === 'combat' || state.phase === 'result' ? '' : shownPeriod();
    renderQuestMark();
    cmdWin.classList.toggle('shaken', shaken(state, c) > 0 && settings.fx !== 'off' && settings.shake);
    queueScroll = footEl.querySelector('.q-list')?.scrollLeft ?? 0;
    footEl.innerHTML = '';
    if (view !== 'combat') {
      cbHeadEl.innerHTML = '';
      cbEnemiesEl.innerHTML = '';
      cbStatusEl.innerHTML = '';
      shownQueue = 0;
    }
    mapHeadEl.innerHTML = '';
    roomTabsEl.innerHTML = '';
    // 話を読む・選ぶ画面は、どれも同じ並びで1画面に収める（一覧を見せる画面だけは、縦に長くてよい）
    const framed = view === 'explore' && !saveFailed && !listed;
    screenEl.classList.toggle('fit', framed);
    screenEl.classList.toggle('tiled', framed);
    screenEl.classList.toggle('in-story', framed && (!canManage() || currentPages()?.pages[pageAt] !== undefined));
    // 質店の取引：絵をしまって、品物だけを広く並べる
    screenEl.classList.toggle('in-trade', view === 'act' && (panel === 'trade' || panel === 'care'));
    // 作る画面：本文の欄はしまい、絵・マス・詳しい欄を1画面に収める
    const making = view === 'act' && !actView && crafting();
    screenEl.classList.toggle('in-craft', making);
    if (making) skipTyping();
    eqHeadEl.innerHTML = '';
    if (view === 'act') {
      const p = state.player;
      const title = actView?.title ?? (panel === 'trade' ? c.shop.shopName : panel === 'care' ? c.clinic.name : panel === 'craft' ? '作業台' : panel === 'kitchen' ? '料理' : panel === 'modify' ? '車の改造' : panel === 'storage' ? '物置' : '仲間と話す');
      eqHeadEl.innerHTML = panel === 'trade' && !actView ? `<span class="eh-title">${esc(title)}</span><span class="eh-credit">帳面の貸し <b>${state.shop.credit}</b></span>` : `<span class="eh-title">${esc(title)}</span><span class="eh-vitals">${making ? clockLabel(state.clock) : `体力 ${p.hp}/${maxHp(state, c)}　精神 ${p.mind}/${p.mindMax}`}　絶望 ${state.despair}</span>`;
    }
    renderMate();
    if (view !== 'equip') equipNote = null;
    infoEl.innerHTML = '';
    if (saveFailed) renderSaveFailed();
    else if (actView) renderAct(actView);
    else if (panel === 'map') renderMap();
    else if (panel === 'equip') renderEquip();
    else if (panel === 'person') renderPerson();
    else if (panel === 'record') renderRecord();
    else if (panel === 'craft') renderCraft('craft');
    else if (panel === 'kitchen') renderCraft('kitchen');
    else if (panel === 'modify') renderCraft('modify');
    else if (panel === 'mates') renderMateSelect();
    else if (panel === 'storage') renderStorage();
    else if (panel === 'trade') renderTrade();
    else if (panel === 'care') renderCare();
    else if (panel === 'quest') renderQuest();
    else if (panel === 'escape') renderEscape();
    else if (panel === 'clues') renderClues();
    else {
      switch (state.phase) {
        case 'prologue':
          renderPrologue();
          break;
        case 'notice':
          renderNotice();
          break;
        case 'hub':
          if (state.player.pendingPerks.length > 0) renderPerk();
          else renderHub();
          break;
        case 'area':
          if (state.player.pendingPerks.length > 0) renderPerk();
          else renderArea();
          break;
        case 'event':
          renderEvent();
          break;
        case 'combat':
          if (view === 'after') renderAfter();
          else renderCombat();
          break;
        case 'result':
          renderResult();
          break;
      }
    }
    if (toast) {
      const t = document.createElement('div');
      t.className = 'toast';
      t.textContent = toast;
      infoEl.prepend(t);
    }
    renderTabs();
    renderLesson();
    drawFrame();
    // 大写しのあいだは、もとの場所の音のまま
    const place = state.phase === 'prologue' ? 'residential' : page?.art && !page.art.startsWith('enemy:') ? page.art : sceneId();
    const music = chooseMusic(state, c, place);
    if (page?.music === 'stop') applyMusic({ ...music, id: null, heartbeat: 0 });
    else applyMusic(page?.music ? { ...music, id: page.music } : music);
    setRain(rainNow() ? chooseRain(state, place) : 'off');
  };

  const focusFirst = (): void => {
    const b = cmdButtons().find((x) => !x.disabled);
    if (b) b.focus({ preventScroll: true });
    else focusTab();
  };
  /** 押せるボタンが1つもない画面（チュートリアルで、あとは地図へ行くだけの時）では、下のメニューの、次に押す所を選んでおく */
  const focusTab = (): void => tabsEl.querySelector<HTMLButtonElement>('button:not(:disabled):not(.active)')?.focus({ preventScroll: true });

  // ---------------------------------------------------------------- キーボード
  const isGrid = (): boolean => cmdsEl.classList.contains('grid') || cmdsEl.classList.contains('grid3');
  const onKey = (e: KeyboardEvent): void => {
    // 押しっぱなしでは、決定も文章送りもしない
    if (heldConfirm(e)) {
      e.preventDefault();
      return;
    }
    // サイコロのウィンドウが開いているあいだのキーは、dice.ts が受け取る
    if (rolled) return;
    const buttons = cmdButtons().filter((b) => !b.disabled && b.getClientRects().length > 0);
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    /** 文が出ている途中なら、出し切るだけにする。選ぶ画面に変わったばかりなら、続けて押された分も決定にしない */
    const finishText = (): boolean => {
      if (!skipTyping()) return false;
      if (guard.fresh()) guard.arm(performance.now());
      return true;
    };
    const move = (d: number): void => {
      e.preventDefault();
      const next = buttons[(idx + d + buttons.length) % buttons.length] ?? buttons[0];
      next?.focus();
      guard.clear();
      sfx.move();
    };
    // 語りの欄：決定キーはボタンが受け取る
    if (!tellEl.hidden) {
      if (/^([zx]|Escape)$/i.test(e.key)) {
        e.preventDefault();
        tellNext.click();
      }
      return;
    }
    // 大きく開いた戦闘ログ：矢印で送り、X・Esc・L・Zで閉じる
    if (!logFullEl.hidden) {
      const by: Record<string, number> = { ArrowDown: 80, s: 80, S: 80, ArrowUp: -80, w: -80, W: -80 };
      const dy = by[e.key];
      if (dy !== undefined) {
        e.preventDefault();
        logFullBody.scrollBy(0, dy);
      } else if (/^([xzl]|Escape)$/i.test(e.key)) {
        e.preventDefault();
        closeLog();
      }
      return;
    }
    // ?：ヘルプ
    if (e.key === '?' || e.key === '？') {
      e.preventDefault();
      showHelp();
      return;
    }
    // 戦闘と結果の画面：Lで戦闘ログを大きく開く
    if (/^l$/i.test(e.key) && (screenEl.dataset.view === 'combat' || screenEl.dataset.view === 'after') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openLog();
      return;
    }
    // 戦闘：Q・Eで狙う相手を切り替える（敵が複数のとき）。残響の詳しい欄はRで開く・閉じる
    if (screenEl.dataset.view === 'combat' && state.combat && !state.combat.over && answering === null && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLowerCase();
      const living = state.combat.enemies.filter((x) => !x.dead);
      if ((k === 'q' || k === 'e') && living.length > 1) {
        e.preventDefault();
        const i = Math.max(0, living.findIndex((x) => x.uid === target));
        target = living[(i + (k === 'e' ? 1 : -1) + living.length) % living.length]?.uid ?? target;
        sfx.move();
        render();
        return;
      }
      if (k === 'r' && cbEnemiesEl.querySelector('.cbp-echo')) {
        e.preventDefault();
        echoOpen = !echoOpen;
        sfx.move();
        render();
        return;
      }
    }
    // L：戦闘のほかでは、文章の読み返し（絵の下のボタンが出ている画面だけ）
    if (/^l$/i.test(e.key) && readBtn.getClientRects().length > 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      showReads();
      return;
    }
    // H：上の欄のくわしい中身を開く・たたむ
    if (e.key.toLowerCase() === 'h' && !moreBtn.hidden && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      toggleHud();
      return;
    }
    // 質店の取引：Q・Eで、もらう・渡すを切り替える
    if (panel === 'trade' && /^[qe]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      setTradeTab(tradeTab === 'buy' ? 'sell' : 'buy');
      return;
    }
    // 診療所：Q・Eで、渡す物を切り替える
    if (panel === 'care' && /^[qe]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const list = c.clinic.pay;
      setCarePay(list[(list.indexOf(carePay) + (e.key.toLowerCase() === 'q' ? list.length - 1 : 1)) % list.length] ?? carePay);
      return;
    }
    // 拠点：Q・Eで部屋を切り替える。タイルの画面では、Cで本文の続きを読む
    if (tiled() && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if ((k === 'q' || k === 'e') && roomTabsEl.childElementCount) {
        e.preventDefault();
        sfx.move();
        enterRoom(ROOMS[(ROOMS.indexOf(room) + (k === 'e' ? 1 : ROOMS.length - 1)) % ROOMS.length] ?? 'living');
        return;
      }
      if (k === 'c') {
        e.preventDefault();
        if (!skipTyping()) pageText();
        return;
      }
    }
    // タイル・装備・人物の画面：矢印で、見た目の上下左右にあるマスやボタンへ動く
    const dir: Record<string, [number, number]> = { ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const d2 = dir[e.key];
    if (d2 && (tiled() || crafting() || screenEl.dataset.view === 'map' || cmdsEl.classList.contains('tiles') || screenEl.dataset.view === 'equip' || screenEl.dataset.view === 'person' || screenEl.dataset.view === 'record' || screenEl.dataset.view === 'notebook')) {
      e.preventDefault();
      const cur = document.activeElement;
      // 下のメニュー：いちばん下のボタンから↓で移り、←→で選び、↑でもどる
      const tabs = Array.from(tabsEl.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')).filter((b) => b.getClientRects().length > 0);
      const onTab = cur instanceof HTMLButtonElement && tabs.includes(cur);
      if (!onTab && (!(cur instanceof HTMLButtonElement) || !buttons.includes(cur))) {
        if (buttons[0]) buttons[0].focus();
        else if (!d2[1] || !scrollOn(d2[1])) focusTab();
        return;
      }
      const center = (el: Element): [number, number] => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      };
      const [cx, cy] = center(cur);
      let best: HTMLButtonElement | null = null;
      let bestScore = Infinity;
      for (const b of onTab && d2[0] ? tabs : buttons) {
        if (b === cur) continue;
        const [bx, by] = center(b);
        const along = d2[0] ? (bx - cx) * d2[0] : (by - cy) * d2[1];
        if (along <= 4) continue;
        const score = along + 2 * (d2[0] ? Math.abs(by - cy) : Math.abs(bx - cx));
        if (score < bestScore) {
          bestScore = score;
          best = b;
        }
      }
      if (best) {
        guard.clear();
        best.focus({ preventScroll: true });
        best.scrollIntoView({ block: 'nearest' });
        sfx.move();
      } else if (d2[1] && !onTab && !scrollOn(d2[1]) && d2[1] > 0 && tabs.length) {
        // その先にボタンがなければ画面を送り、送る所もなければ、下のメニューへ
        (tabs.find((b) => b.classList.contains('active')) ?? tabs[0])?.focus({ preventScroll: true });
        sfx.move();
      }
      return;
    }
    // 数字キーで番号付きの選択肢を選ぶ
    if (/^[1-9]$/.test(e.key) && cmdsEl.classList.contains('tiles')) {
      const all = Array.from(cmdsEl.querySelectorAll<HTMLButtonElement>('button.cmd'));
      const b = all[Number(e.key) - 1];
      if (b && !b.disabled) b.click();
      else if (b) sfx.denied();
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
      case 's':
      case 'S':
        move(1);
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        move(-1);
        break;
      case 'ArrowRight':
        if (isGrid()) move(1);
        break;
      case 'ArrowLeft':
        if (isGrid()) move(-1);
        break;
      case 'z':
      case 'Z':
        e.preventDefault();
        skipVoice();
        if (finishText()) break;
        // 下のメニューや「◆活路を追う」などを選んでいる時は、そのボタンを押す
        (document.activeElement instanceof HTMLButtonElement && screenEl.contains(document.activeElement) ? document.activeElement : buttons[0])?.click();
        break;
      case 'x':
      case 'X':
      case 'Escape':
        if (skipTyping()) break;
        if (actView) closeAct();
        else if (answering !== null) {
          answering = null;
          render();
        } else if (picked) {
          picked = null;
          render();
        } else if (panel === 'quest') closePlan();
        else if (panel) openPanel(null);
        else if (state.phase === 'combat' && combatMore) {
          combatMore = false;
          render();
        } else if (state.phase === 'combat' && queue.length) {
          queue.pop();
          render();
        }
        break;
      case 'Enter':
      case ' ':
        skipVoice();
        if (!(document.activeElement instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (!finishText()) buttons[0]?.click();
        } else if (idx >= 0 && guard.fresh() && finishText()) e.preventDefault();
        break;
    }
  };
  window.addEventListener('keydown', onKey, { signal });

  render();
  focusFirst();
  if (state.phase === 'combat' && state.combat && !state.combat.history) openTell(state.combat.roundLog, true);
}
