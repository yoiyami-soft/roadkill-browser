/**
 * ゲームエンジンの入口。
 * step(状態, コマンド) → 次の状態。元の状態は書き換えない（純粋な関数）。
 * 同じシード・同じコマンド列なら、必ず同じ結果になる。
 */
import { doubtOpen, nextDoubt } from './doubt';
import { newReward, rewardOf, TALE_STEPS, taleOf, taleOpen, vehicleOpen } from './tales';
import { dueScar, scarHidden } from './scars';
import { nextOdd, ODD_CHANCE } from './odd';
import { incidentOf, marchStep, nextMarch, pickIncident } from './march';
import { byId } from './content';
import { executeRound, startCombat, useItemEffect, useUpItem } from './combat';
import {
  activeSkill,
  biteCompanion,
  companionBuffs,
  companionDef,
  changeFear,
  changeTrust,
  companionTick,
  ENTRUST_FEAR,
  ENTRUST_TRUST,
  entrustOptions,
  fearAll,
  infectionCheck,
  infectionTick,
  onQuestComplete,
  onWorldChange,
  marchSpeak,
  mateSpeak,
  onCallerDefeated,
  presentCompanions,
  RECRUIT_CHA_BONUS,
  recruit,
  rollCaller,
  seats,
  talk,
  trustAll,
} from './companions';
import { clueFlag, hasClue, isKeyClue, keyClueFlag, missFlag } from './mystery';
import { Rng } from './rng';
import { activeLead, assignLeads, callOf, questFound } from './leads';
import { calamityMate, meetOpen } from './moods';
import { pickNews } from './news';
import { deepAt, rollFinds } from './finds';
import { checkTarget, forcedRaid, hpHalf, raidChance, raidEvents, raidFight, raidWeights, raidWhen, sleepsAtNight } from './raid';
import { INDOOR_SCENES } from './scenes';
import {
  addAreaNoise,
  addCondition,
  addItem,
  addMaterial,
  addTime,
  areaRisk,
  encounterChance,
  ENCOUNTER,
  hasCondition,
  canAddItem,
  changeDespair,
  changeHp,
  changeMind,
  checkDefeat,
  checkParts,
  type ModPart,
  sumParts,
  conditionMoveMinutes,
  type Ctx,
  decode,
  growthOf,
  evalCondition,
  hasTrait,
  knownFragments,
  isNight,
  traitsOf,
  traitSum,
  countItem,
  neededForQuest,
  removeCondition,
  removeItem,
  rollCheck,
  rollLoot,
  learnRecipe,
  tally,
  calamityEffects,
  changeMax,
  collapseCount,
} from './rules';
import { cure, enterClinic, leaveClinic } from './clinic';
import { buy, emptyShop, enterShop, leaveShop, sell } from './shop';
import { arrivalOf, endingTitle, fillMate, pickArrival } from './story';
import { CONTENT_VERSION } from './version';
import type {
  BaseActionId,
  ChoiceDef,
  Command,
  Content,
  Effect,
  EventDef,
  PerkDef,
  EscapeRouteDef,
  Find,
  MateCue,
  NextRef,
  Notice,
  OutcomeDef,
  QuestEndingId,
  QuestStageDef,
  QuestState,
  RaidSlot,
  RollView,
  RunState,
  Stat,
  VehicleDef,
} from './types';
import { tutorialAllows, tutorialRng } from './tutorial';

export const START_CLOCK = 15 * 60; // 1日目 15:00
export const START_DESPAIR = 10;

// ---------------------------------------------------------------- ラン生成

/** 前のランから引き継ぐもの（周回の記録、GDD 14.2）。なければ何も引き継がない */
export type Carry = RunState['carry'] & {
  /** 前の周の災厄（続けて同じ物は出さない） */
  calamity?: string | null;
  /** 前の周の事件（続けて同じ物は出さない） */
  incident?: string | null;
};

/** 災厄を1つ選ぶ。前の周と同じ物は出さない。最初から仲間のいるキャラには「ふたりの家」を出さない。乱数は、いつも1回だけ使う */
function rollCalamity(c: Content, rng: Rng, last: string | null | undefined, hasMate: boolean): string | null {
  const pool = c.calamities.filter((x) => x.id !== last && !(hasMate && x.effects.mate));
  return pool[Math.floor(rng.next() * pool.length)]?.id ?? null;
}

/** 災厄で変わる、始まりの状態 */
function applyCalamity(ctx: Ctx): void {
  const { s, c } = ctx;
  const x = calamityEffects(s, c);
  if (x.worldChange) s.worldChanges.push(x.worldChange);
  if (x.condition) addCondition(ctx, x.condition);
  if (x.item) addItem(ctx, x.item, 1);
  if (x.noFood) for (const id of ['food', 'water']) delete s.materials[id];
  const mate = calamityMate(s, c);
  if (mate) recruit(ctx, mate);
  if (x.despair) {
    s.despair += x.despair;
    s.stats.despairMax = s.despair;
  }
  if (x.perk) s.player.pendingPerks.push({ parts: 0, route: 'normal' });
}

export function newRun(c: Content, characterId: string, traitSetId: string, seed: number, carry?: Carry): RunState {
  const ch = byId(c.characters, characterId);
  const set = ch.traitSets.find((t) => t.id === traitSetId);
  if (!set) throw new Error(`特性セットが見つかりません: ${traitSetId}`);
  const rng = new Rng(seed);
  // ラン生成：災厄 → 脱出車両 → クエスト5件（GDD 2.1）
  const calamityId = rollCalamity(c, rng, carry?.calamity, !!ch.companion);
  // 始めは、いつもハッチバック。軽トラックは、ガレージで入れ替える（GDD C140）
  const vehicleId = rng.weighted(c.vehicles.filter((v) => !v.unlock).map((v) => ({ value: v.id, weight: 1 }))) ?? 'wagon';
  const questIds = pickQuests(c, rng, calamityId);
  const leads = assignLeads(c, questIds, seed);
  const s: RunState = {
    runId: `run-${seed.toString(36)}`,
    contentVersion: CONTENT_VERSION,
    seed,
    rng: rng.toState(),
    phase: 'prologue',
    clock: START_CLOCK,
    calamityId,
    incident: pickIncident(c, seed, carry?.incident),
    vehicleId,
    locationId: 'base',
    despair: START_DESPAIR,
    despairReductionTotal: 0,
    craftMinutesBank: 0,
    player: {
      characterId,
      traitSetId,
      stats: { ...ch.stats },
      hp: 20,
      hpMax: 20,
      mind: 20,
      mindMax: 20,
      conditions: [],
      fatigue: 0,
      awakeMinutes: 0,
      pendingPerks: [],
      perks: [],
      infection: null,
      infectionBank: 0,
      suppressedUntil: 0,
      biteCareUsed: false,
    },
    inventory: [],
    equipment: { weapon: null, armor: null, accessory: null },
    materials: {},
    knownRecipes: c.recipes.filter((r) => r.basic).map((r) => r.id),
    decoded: [],
    echoKnown: {},
    base: { used: [], barricade: 0, storage: [] },
    parts: [],
    quests: questIds.map((id, i) => {
      const q = byId(c.quests, id);
      return { questId: id, stageId: q.stages[0]?.id ?? null, sub: 'hidden' as const, subStageId: null, done: false, endingId: null, ...(leads[i] ? { lead: leads[i] } : {}) };
    }),
    currentQuestId: null,
    vehicle: { repaired: false, upgrades: [], repairTries: 0 },
    worldChanges: [],
    nextWorldChange: null,
    flags: {},
    areaNoise: {},
    eventCounts: {},
    event: null,
    combat: null,
    notices: [],
    log: [],
    lastResult: null,
    outcome: null,
    pendingQuestStage: null,
    stats: {
      explores: 0,
      battles: 0,
      kills: 0,
      fled: 0,
      crafted: 0,
      despairMax: START_DESPAIR,
      echoes: 0,
      humans: 0,
      dishes: 0,
      shades: 0,
      shadesPassed: 0,
    },
    revision: 0,
    companions: [],
    shop: emptyShop(),
    fragments: [],
    carry: {
      fragments: (carry?.fragments ?? []).filter((id) => c.fragments.some((f) => f.id === id)),
      decoded: (carry?.decoded ?? []).filter((id) => c.enemies.some((e) => e.id === id)),
      tales: (carry?.tales ?? []).filter((id) => c.tales.some((t) => t.id === id)),
      companions: (carry?.companions ?? []).filter((id) => c.companions.some((x) => x.id === id)),
    },
    seenEnemies: [],
  };
  const ctx: Ctx = { s, c, rng, changes: [] };
  // 共通の初期品（GDD外の試作用：水1・食材1、車のトランクの木材1・釘1）＋特性セットの初期品
  addMaterial(ctx, 'water', 1);
  addMaterial(ctx, 'food', 1);
  addMaterial(ctx, 'wood', 1);
  addMaterial(ctx, 'nails', 1);
  for (const it of set.startingItems) {
    if (it.equip) {
      const def = byId(c.items, it.itemId);
      const entry = { itemId: it.itemId, qty: 1, ...(def.durability !== undefined ? { durability: def.durability } : {}) };
      if (def.category === 'weapon') s.equipment.weapon = entry;
      else if (def.category === 'armor') s.equipment.armor = entry;
      else s.equipment.accessory = entry;
    } else addItem(ctx, it.itemId, it.qty);
  }
  for (const m of set.startingMaterials) addMaterial(ctx, m.materialId, m.qty);
  if (ch.companion) recruit(ctx, ch.companion);
  // 図鑑で正体の分かっているエコーズは、最初から解読済み（GDD 8.2-5）
  for (const id of s.carry.decoded) decode(ctx, id);
  for (const t of set.effects) {
    if (t.type === 'predecoded') decode(ctx, t.enemyId);
    if (t.type === 'recipes') for (const id of t.ids) if (!s.knownRecipes.includes(id)) s.knownRecipes.push(id);
  }
  applyCalamity(ctx);
  s.nextWorldChange = rollNextWorldChange(ctx);
  s.rng = rng.toState();
  return s;
}

/** 1周に出る、大きな依頼（謎を解く依頼）の数。残りの部品は小さな依頼になる */
export const BIG_QUESTS = 2;

/**
 * クエストの制約付き抽選（GDD 9.2）：部品5種それぞれに1件ずつ。
 * 大きな依頼になる部品を2つ選び、残りは小さな依頼から選ぶ（どちらかがなければ、ある方から）。
 * 災厄の専用クエストがあれば、その部品の枠に優先して入れる。
 * 候補のない部品があれば、検証済みの固定構成（各部品の最初の1件）に戻す。
 */
export function pickQuests(c: Content, rng: Rng, calamityId: string | null): string[] {
  const left = c.parts.filter((p) => c.quests.some((q) => q.partId === p.id && !q.calamity && q.mystery)).map((p) => p.id);
  const big = new Set<string>();
  while (big.size < BIG_QUESTS && left.length) big.add(left.splice(rng.int(0, left.length - 1), 1)[0]!);
  const picked: string[] = [];
  for (const part of c.parts) {
    const all = c.quests.filter((q) => q.partId === part.id && (!q.calamity || q.calamity === calamityId));
    const special = all.filter((q) => q.calamity === calamityId);
    const sized = all.filter((q) => !!q.mystery === big.has(part.id));
    const pool = special.length ? special : sized.length ? sized : all;
    const id = rng.weighted(pool.map((q) => ({ value: q.id, weight: 1 })));
    if (!id) return fixedQuests(c);
    picked.push(id);
  }
  return picked;
}

export function fixedQuests(c: Content): string[] {
  return c.parts.map((p) => {
    const q = c.quests.find((x) => x.partId === p.id && !x.calamity);
    if (!q) throw new Error(`部品「${p.name}」のクエストがない`);
    return q.id;
  });
}

// ---------------------------------------------------------------- 入口

export function step(state: RunState, cmd: Command, c: Content): RunState {
  const s = structuredClone(state);
  const rng = c.tutorial ? tutorialRng(s.rng) : Rng.fromState(s.rng);
  const ctx: Ctx = { s, c, rng, changes: [] };
  const before = s.clock;
  delete s.lastRoll;
  dispatch(ctx, cmd);
  afterStep(ctx, before, cmd);
  s.rng = rng.toState();
  s.revision++;
  if (s.log.length > 60) s.log = s.log.slice(-60);
  return s;
}

/**
 * 毎ステップの終わり：時間の経過で進むもの（感染、噛まれた仲間、末期の信頼）と、
 * 拠点での「去る前の気配」。知らせがあれば、拠点・探索の画面で先に見せる。
 */
function afterStep(ctx: Ctx, before: number, cmd: Command): void {
  const { s } = ctx;
  // 拠点に戻ったら、また仲間にまかせられる
  if (s.phase === 'hub') for (const x of s.companions) delete x.entrusted;
  if (s.outcome) return;
  const outer = ctx.changes;
  ctx.changes = [];
  infectionTick(ctx, before);
  companionTick(ctx, before);
  ctx.changes = outer;
  if (checkDefeat(ctx)) return;
  // 特性を選んでいるあいだは待つ（選んだ知らせで、消えてしまうため）
  if (s.player.pendingPerks.length === 0) {
    showPendingFinds(ctx);
    showPendingOmen(ctx);
    showFollowed(ctx);
    letMateSpeak(ctx, cmd);
  }
  tutorialStep(ctx);
  if (s.notices.length > 0 && (s.phase === 'hub' || s.phase === 'area')) s.phase = 'notice';
}

/** チュートリアル：拠点の画面に戻るたびに、次の1つを起こす（GDD C149） */
function tutorialStep(ctx: Ctx): void {
  const { s, c } = ctx;
  if (!c.tutorial || s.phase !== 'hub') return;
  const x = c.tutorial.steps.find((st) => !s.flags[`step:${st.id}`]);
  if (!x?.if.every((cond) => evalCondition(s, c, cond))) return;
  s.flags[`step:${x.id}`] = true;
  if (x.notebook) s.notices.push({ ...c.text.notebook, changes: [], view: 'notebook' });
  else s.lastResult = { text: x.text ?? '', changes: [] };
}

/** チュートリアルを、最初の場面から始める（保存も、周回の記録もしない） */
export function newTutorial(c: Content): RunState {
  const t = c.tutorial;
  if (!t) throw new Error('チュートリアルのコンテンツではない');
  const s = newRun(c, t.character.id, t.character.traitSets[0]?.id ?? '', t.start.seed);
  s.clock = t.start.clock;
  const ctx: Ctx = { s, c, rng: Rng.fromState(s.rng), changes: [] };
  startEvent(ctx, byId(c.events, t.start.eventId));
  s.rng = ctx.rng.toState();
  return s;
}

/** 探索の画面に戻ったら、仲間が一言だけ話す（GDD C101）。着いた時の場面が残っていれば、そのあとで */
function letMateSpeak(ctx: Ctx, cmd: Command): void {
  const { s } = ctx;
  if (s.phase !== 'area' && s.phase !== 'hub') return;
  if (s.phase === 'area' && s.arriving) return;
  const cue = s.mateCue;
  delete s.mateCue;
  if (s.phase === 'hub' || s.notices.length > 0) return;
  // 事件に初めて会ったあとは、見おぼえのある仲間が先に話す
  if (s.march && marchStep(s, ctx.c) === 1 && marchSpeak(ctx, s.march.with, incidentOf(s))) return;
  const cues: (MateCue | 'arrive')[] = cue ? [cue] : [];
  if (['travel', 'arrive', 'explore', 'continue'].includes(cmd.type) && isNight(s.clock)) cues.push(...(s.flags['blackout'] ? (['blackout'] as const) : []), 'night');
  mateSpeak(ctx, cues);
}

export { knownFragments };

function rollNextWorldChange(ctx: Ctx): string | null {
  const has = (id: string): boolean => ctx.s.worldChanges.includes(id);
  const pool = ctx.c.worldChanges.filter((w) => !has(w.id) && !w.not?.some(has) && collapseCount(ctx.s, ctx.c) + 1 >= (w.from ?? 1));
  return ctx.rng.weighted(pool.map((w) => ({ value: w.id, weight: 1 }))) ?? null;
}

/** 店や診療所の中でもできる操作（それ以外の操作をすると、店を出たことになる） */
const INSIDE_OK: Command['type'][] = ['equip', 'unequip', 'useItem', 'dropItem', 'dropMaterial', 'ackNotice', 'takePerk'];
const SHOP_OK: Command['type'][] = ['shop', 'shopSell', 'shopBuy', ...INSIDE_OK];
const CLINIC_OK: Command['type'][] = ['clinic', 'clinicCure', ...INSIDE_OK];

function dispatch(ctx: Ctx, cmd: Command): void {
  const { s } = ctx;
  if (s.phase === 'result') throw new Error('ランは終了している');
  if (ctx.c.tutorial && !tutorialAllows(s, ctx.c, cmd)) throw new Error('いまは選べない');
  if (s.shop.inside && !SHOP_OK.includes(cmd.type)) s.shop.inside = false;
  if (s.clinic?.inside && !CLINIC_OK.includes(cmd.type)) s.clinic.inside = false;
  switch (cmd.type) {
    case 'begin':
      expectPhase(s, ['prologue']);
      if (s.calamityId) {
        const cal = byId(ctx.c.calamities, s.calamityId);
        const wc = cal.effects.worldChange;
        s.notices.push({ title: `災厄：${cal.name}`, text: wc ? `${cal.summary}\n\n${byId(ctx.c.worldChanges, wc).description}` : cal.summary, changes: [], view: 'calamity' });
      }
      // 拠点で最初に、街で見聞きしたことを書いた手帳を見せる（GDD C73）
      if (s.quests.some((q) => q.lead)) s.notices.push({ title: ctx.c.text.notebook.title, text: ctx.c.text.notebook.text, changes: [], view: 'notebook' });
      s.phase = 'notice';
      if (!s.notices.length) afterNotices(ctx);
      return;
    case 'ackNotice':
      expectPhase(s, ['notice']);
      s.notices.shift();
      if (s.notices.length === 0) afterNotices(ctx);
      return;
    case 'travel':
      expectPhase(s, ['hub', 'area']);
      travel(ctx, cmd.to);
      return;
    case 'arrive':
      expectPhase(s, ['area']);
      finishArrival(ctx);
      return;
    case 'explore':
      expectPhase(s, ['area']);
      explore(ctx);
      return;
    case 'questDepart':
      expectPhase(s, ['hub', 'area']);
      questDepart(ctx, cmd.questId, cmd.stageId);
      return;
    case 'repair':
      expectPhase(s, ['hub']);
      repair(ctx);
      return;
    case 'chooseVehicle':
      expectPhase(s, ['hub']);
      chooseVehicle(ctx, cmd.vehicleId);
      return;
    case 'escape':
      expectPhase(s, ['hub']);
      startEscape(ctx, cmd.routeId);
      return;
    case 'choose':
      expectPhase(s, ['event']);
      choose(ctx, cmd.choiceId, cmd.mateId);
      return;
    case 'continue':
      expectPhase(s, ['event', 'combat']);
      if (s.phase === 'combat') finishCombat(ctx);
      else continueEvent(ctx);
      return;
    case 'rest':
      expectPhase(s, ['hub']);
      rest(ctx);
      return;
    case 'craft':
      expectPhase(s, ['hub']);
      craft(ctx, cmd.recipeId);
      return;
    case 'equip':
    case 'unequip':
    case 'useItem':
    case 'dropItem':
    case 'dropMaterial':
      expectPhase(s, ['hub', 'area']);
      inventoryCommand(ctx, cmd);
      return;
    case 'combatExecute':
      expectPhase(s, ['combat']);
      executeRound(ctx, cmd.actions);
      return;
    case 'takePerk':
      expectPhase(s, ['hub', 'area']);
      takePerk(ctx, cmd.id);
      return;
    case 'baseAction':
      expectPhase(s, ['hub']);
      baseAction(ctx, cmd.action);
      return;
    case 'deposit':
    case 'withdraw':
      expectPhase(s, ['hub']);
      storageCommand(ctx, cmd);
      return;
    case 'talk':
      expectPhase(s, ['hub']);
      s.lastResult = null;
      setResult(ctx, talk(ctx, cmd.companionId));
      return;
    case 'shop':
      expectPhase(s, ['area']);
      s.lastResult = null;
      setResult(ctx, cmd.action === 'enter' ? enterShop(ctx) : leaveShop(ctx));
      return;
    case 'shopSell':
      expectPhase(s, ['area']);
      s.lastResult = null;
      setResult(ctx, sell(ctx, cmd.kind === 'item' ? { kind: 'item', index: cmd.index } : { kind: 'material', id: cmd.id }));
      return;
    case 'shopBuy':
      expectPhase(s, ['area']);
      s.lastResult = null;
      setResult(ctx, buy(ctx, cmd.slot));
      return;
    case 'clinic':
      expectPhase(s, ['area']);
      s.lastResult = null;
      setResult(ctx, cmd.action === 'enter' ? enterClinic(ctx) : leaveClinic(ctx));
      return;
    case 'clinicCure':
      expectPhase(s, ['area']);
      s.lastResult = null;
      setResult(ctx, cure(ctx, cmd.conditionId, cmd.pay));
      return;
  }
}

function expectPhase(s: RunState, phases: RunState['phase'][]): void {
  if (!phases.includes(s.phase)) throw new Error(`今はできない操作です（${s.phase}）`);
}

function setResult(ctx: Ctx, text: string, newsId?: string): void {
  ctx.s.lastResult = { text, changes: ctx.changes.slice(), ...(newsId ? { newsId } : {}) };
  if (text) ctx.s.log.push(text.split('\n')[0] ?? text);
}

function returnToLocation(s: RunState, c: Content): void {
  s.phase = byId(c.locations, s.locationId).kind === 'base' ? 'hub' : 'area';
}

function afterNotices(ctx: Ctx): void {
  const { s, c } = ctx;
  if (s.outcome) {
    s.phase = 'result';
    return;
  }
  // 活路へ向かう途中の知らせのあと（GDD C131）
  const p = s.pendingQuestStage;
  if (p?.step === 'meet') {
    delete p.step;
    startEncounter(ctx, false, metLine(c, s.locationId));
    return;
  }
  if (p?.step === 'ready') {
    const found = availableQuestStages(s, c).find((x) => x.questId === p.questId && x.stage.id === p.stageId);
    s.pendingQuestStage = null;
    if (found) {
      beginQuestScene(ctx, found.questId, found.stage);
      return;
    }
  }
  returnToLocation(s, c);
}

// ---------------------------------------------------------------- 移動と探索


/** この場所でまだ出ていない「影」を1つ選ぶ。なければ null（影のない場所か、もう全部出た） */
function pickShade(ctx: Ctx): EventDef | null {
  const { s, c, rng } = ctx;
  const left = c.events.filter(
    (e) =>
      e.kind === 'shade' && e.area === s.locationId && (s.eventCounts[e.id] ?? 0) < e.repeatPolicy.maxPerRun && e.conditions.every((cond) => evalCondition(s, c, cond)),
  );
  return left.length ? rng.weighted(left.map((e) => ({ value: e, weight: e.weight }))) ?? null : null;
}

/** 2体目といっしょに来ることがある種類か（人間と群れは来ない） */
const loner = (c: Content, id: string): boolean => !byId(c.enemies, id).human && !byId(c.enemies, id).swarm;
/** いっしょに来る2体目（いまの場所にいる感染者から選ぶ） */
const partner = ({ s, c, rng }: Ctx): string | undefined =>
  rng.weighted(byId(c.locations, s.locationId).encounterPool.filter((p) => loner(c, p.enemyId)).map((p) => ({ value: p.enemyId, weight: p.weight })));
/** いまの場所が「長くいるほど危ない場所」なら、いまの探索での決まり */
const deepHere = (s: RunState, c: Content): ReturnType<typeof deepAt> => deepAt(c, s.locationId, s.areaExplores?.[s.locationId] ?? 1);

/** 探索中と移動中の遭遇。line は、いきなり戦闘になるときの知らせの文 */
function startEncounter(ctx: Ctx, exploring: boolean, line: string): void {
  const { s, c, rng } = ctx;
  const loc = byId(c.locations, s.locationId);
  // 去った仲間が「呼ぶ者」として現れることがある（GDD 12.4）
  const caller = rollCaller(ctx);
  // 影のある場所では、まず正体の分からない影を見せる（GDD C70）。戦闘になるかは、正体と選び方で決まる
  // ときどき、前置きなしで襲われる
  const shade = caller || rng.next() < ENCOUNTER.noShade ? null : pickShade(ctx);
  if (shade) {
    setResult(ctx, '');
    startEvent(ctx, shade);
    // 影から始まる戦いでも、長くいるほど2体目が来やすい（ボタンの「必ず2体で来る」と同じ。GDD C144）
    const more = exploring ? (deepHere(s, c)?.pair ?? 0) : 0;
    if (more > 0 && s.event) s.event.pair = more;
    return;
  }
  setResult(ctx, line);
  const id = caller?.enemyId ?? rng.weighted(loc.encounterPool.map((p) => ({ value: p.enemyId, weight: p.weight })));
  if (!id) return;
  // 集団で現れやすい種類は、もう1体いっしょに来ることがある（GDD 8.4）
  const group = byId(c.enemies, id).groupChance ?? 0;
  const enemies = group > 0 && rng.next() < group ? [id, id] : [id];
  // 部品が増えると、ほかの感染者とも連れ立って来る（GDD C128）。人間・群れ・去った仲間には、2体目を足さない
  // 長くいるほど危なくなる場所では、探索の回数でも決まる（高いほう）
  const pair = Math.max(growthOf(s).pair, exploring ? (deepHere(s, c)?.pair ?? 0) : 0);
  if (pair > 0 && !caller && enemies.length === 1 && loner(c, id) && rng.next() < pair) enemies.push(partner(ctx) ?? id);
  // 先制・不意打ちは開始時に抽選する（探索中は、移動中より先手を取りやすい）
  startCombat(ctx, { enemies, start: 'random', exploring, ...(caller?.text ? { note: caller.text } : {}) });
  s.phase = 'combat';
}

/** 行ける地点までの最短の道順（封鎖中の地点は通れない）。行けなければ null */
export function findPath(c: Content, from: string, to: string, blocked: [string, string][] = []): string[] | null {
  if (from === to) return [from];
  const isBlocked = (a: string, b: string): boolean => blocked.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const prev = new Map<string, string>([[from, from]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const nx of byId(c.locations, cur).edges) {
      if (prev.has(nx) || byId(c.locations, nx).kind === 'locked' || isBlocked(cur, nx)) continue;
      prev.set(nx, cur);
      if (nx === to) {
        const path = [to];
        let p = cur;
        while (p !== from) {
          path.unshift(p);
          p = prev.get(p) as string;
        }
        path.unshift(from);
        return path;
      }
      queue.push(nx);
    }
  }
  return null;
}

/** 移動にかかる時間と絶望値（通る区間の数だけかかる） */
/** 崩壊（大規模火災など）で通れなくなった道 */
export function blockedEdges(s: RunState, c: Content): [string, string][] {
  return s.worldChanges.flatMap((id) => byId(c.worldChanges, id).effects.blockEdges ?? []);
}

export function travelCost(s: RunState, c: Content, to: string): { path: string[]; minutes: number; despair: number } | null {
  const path = findPath(c, s.locationId, to, blockedEdges(s, c));
  if (!path || path.length < 2) return null;
  const legs = path.length - 1;
  let minutes = legs * (30 + conditionMoveMinutes(s, c));
  // 源さん：移動の絶望値が半分（2回に1回）、裏道で時間−10分
  const gen = presentCompanions(s).find((x) => companionDef(c, x.id).buff.type === 'moveDespairHalf');
  const despair = gen && companionBuffs(s, c, 'moveDespairHalf').length > 0 ? (gen.uses % 2 === 1 ? 1 : 0) : 1;
  // 源さんの裏道：1回の移動で時間が減る（1区間20分より短くはならない）
  const back = activeSkill(s, c, 'backstreet');
  const cut = back ? back.skill.minutes : 0;
  if (cut > 0) minutes = Math.max(legs * 20, minutes - cut);
  return { path, minutes, despair };
}

const metLine = (c: Content, to: string): string => `${byId(c.locations, to).name}に入ったところで、何かが動いた。`;

/** 移動する。目的地で遭遇したら true（影の場面か、戦闘が始まっている。hold なら、まだ始めない） */
function moveTo(ctx: Ctx, to: string, hold = false): boolean {
  const { s, c, rng } = ctx;
  const cost = travelCost(s, c, to);
  if (!cost) throw new Error(`そこへは行けない：${to}`);
  const dest = byId(c.locations, to);
  s.lastResult = null;
  s.arriving = null;
  addTime(ctx, cost.minutes);
  changeDespair(ctx, cost.despair);
  const gen = presentCompanions(s).find((x) => companionDef(c, x.id).buff.type === 'moveDespairHalf');
  if (gen) gen.uses++;
  s.locationId = to;
  if (checkDefeat(ctx)) return false;
  if (dest.kind === 'area') {
    if (!c.tutorial && rng.next() < encounterChance(s, c, to, 'move')) {
      if (!hold) startEncounter(ctx, false, metLine(c, to));
      return true;
    }
  }
  setResult(ctx, `${dest.name}に着いた。`);
  return false;
}

/** どこでも起きる街の出来事（GDD C105）：場所を移った時に起きる確率と、1周の回数の上限 */
export const STREET_CHANCE = 0.5;
export const STREET_MAX = 2;

/** いま起きてもよい街の出来事。その周の最初の移動（まだどこにも着いていない）と、上限のあとは空 */
export function streetEvents(s: RunState, c: Content): EventDef[] {
  const all = c.events.filter((e) => e.onTheWay);
  if (!s.arrivals?.length || all.reduce((n, e) => n + (s.eventCounts[e.id] ?? 0), 0) >= STREET_MAX) return [];
  return all.filter((e) => (s.eventCounts[e.id] ?? 0) < e.repeatPolicy.maxPerRun && e.conditions.every((x) => evalCondition(s, c, x)));
}

/** 拠点へ帰る道で、襲撃がなければ、この周の事件の次の場面に会う（GDD C106・C145） */
function maybeMarch(ctx: Ctx): boolean {
  const { s, c } = ctx;
  const ev = nextMarch(s, c);
  if (!ev || s.phase !== 'hub') return false;
  s.march = { at: s.clock, with: presentCompanions(s).map((x) => x.id) };
  startEvent(ctx, ev);
  return true;
}

/** 場所を移った時、敵に会わなければ、街の出来事が起きることがある。着いた時の場面は、そのあとに読む */
function maybeStreet(ctx: Ctx): boolean {
  const list = streetEvents(ctx.s, ctx.c);
  if (!list.length || ctx.rng.next() >= STREET_CHANCE) return false;
  const ev = ctx.rng.weighted(list.map((value) => ({ value, weight: value.weight })));
  if (!ev) return false;
  startEvent(ctx, ev);
  return true;
}

/** 絶望値が50と75を初めて超えたあと、拠点に戻った時の、狂痕の場面（GDD C132） */
function maybeScar(ctx: Ctx): boolean {
  const { s, c } = ctx;
  const ev = dueScar(s, c);
  if (!ev) return false;
  startEvent(ctx, ev);
  if (s.event) s.event.hidden = scarHidden(s, c, ev);
  return true;
}

/** 「正常か感染者か分からない人」の続き（GDD C107）。ほかに何も起きなかった移動のあとで、必ず会う */
function maybeDoubt(ctx: Ctx): boolean {
  const ev = nextDoubt(ctx.s, ctx.c);
  if (!ev) return false;
  startEvent(ctx, ev);
  return true;
}

function travel(ctx: Ctx, to: string): void {
  const { s, c } = ctx;
  const met = moveTo(ctx, to);
  if (s.phase === 'result') return;
  if (c.tutorial) {
    returnToLocation(s, c);
    return;
  }
  const loc = byId(c.locations, to);
  if (loc.arrivals) {
    // 着いた時の場面。遭遇したときは、それが片づいてから読む
    s.arriving = pickArrival(s, c, loc)?.id ?? null;
    // 「〇〇に着いた。」の代わりに、場所の描写を出す（変わったことの一覧は残す）
    if (!met && s.lastResult) s.lastResult.text = '';
  }
  if (met) return;
  if (loc.kind === 'area' && (maybeStreet(ctx) || maybeDoubt(ctx))) return;
  s.mateCue = 'arrive';
  returnToLocation(s, c);
  // 狂痕の場面は、ほかの何より先に起きる（その時は、襲撃も「行進」も起きない。GDD C132）
  if (loc.kind === 'base' && maybeScar(ctx)) return;
  if (loc.kind === 'base' && !maybeRaid(ctx, 'back') && !maybeMarch(ctx) && s.phase === 'hub') maybeDoubt(ctx);
}

/** 着いた時の場面を読み終わった：もう出さないようにして、結びの文を出す（時間は進まない） */
function finishArrival(ctx: Ctx): void {
  const { s, c } = ctx;
  const a = arrivalOf(s, c);
  s.arriving = null;
  if (!a) return;
  s.arrivals = [...(s.arrivals ?? []), a.id];
  s.mateCue = 'arrive';
  s.lastResult = { text: a.text, changes: s.lastResult?.changes ?? [] };
}

/** 探索1回で上がる絶望値。街が壊れるほど増える（起きた崩壊の数 0〜5。GDD C73） */
export const EXPLORE_DESPAIR = [2, 3, 4, 5, 6, 6] as const;
export function exploreDespair(s: RunState, c: Content): number {
  const n = EXPLORE_DESPAIR[Math.min(collapseCount(s, c), EXPLORE_DESPAIR.length - 1)] ?? 6;
  return Math.max(0, n - traitSum(s, c, 'exploreCalm'));
}

/** 発生の場面を始める。この時点で「見つけた」になる（途中で閉じても、消えない） */
function startCall(ctx: Ctx, qs: QuestState): void {
  delete qs.lead;
  startEvent(ctx, callOf(ctx.c, qs.questId));
}

/** 出来事や戦闘が片づいて、探索の画面に戻ったら、取っておいた前ぶれを出す */
/** 出来事や戦いが片づいて、探索の画面に戻ったら、見つけた物を拾う */
function showPendingFinds(ctx: Ctx): void {
  const { s, c } = ctx;
  const p = s.pendingFinds;
  if (!p || (s.phase !== 'area' && s.phase !== 'hub')) return;
  delete s.pendingFinds;
  const t = c.text.explore;
  const before = s.lastResult;
  const outer = ctx.changes;
  ctx.changes = [];
  const text = giveFinds(ctx, p.finds, p.area !== s.locationId ? t.moved : p.fled ? t.fled : t.after);
  s.lastResult = { text: [before?.text, text].filter((x) => x).join('\n'), changes: [...(before?.changes ?? []), ...ctx.changes] };
  ctx.changes = outer;
}

function showPendingOmen(ctx: Ctx): void {
  const { s, c } = ctx;
  const p = s.pendingOmen;
  if (!p || (s.phase !== 'area' && s.phase !== 'hub')) return;
  delete s.pendingOmen;
  const ev = callOf(c, p.questId);
  // 出来事の途中で、ほかの場所へ移っていたら出さない
  if (ev.area !== s.locationId || !ev.omens) return;
  const text = [s.lastResult?.text, ev.omens[p.index]].filter((x) => x).join('\n');
  s.lastResult = { text, changes: s.lastResult?.changes ?? [] };
}

/** 発生の場面で、この先を選ぶ。どちらを選んでも、時間と絶望値はかからない */
function chooseCall(ctx: Ctx, ev: EventDef, go: boolean): void {
  const { s, c } = ctx;
  const q = byId(c.quests, ev.questId ?? '');
  ctx.changes.push(`活路を見つけた：${byId(c.parts, q.partId).name}「${q.title}」`);
  if (go) {
    s.currentQuestId = q.id;
    return;
  }
  setResult(ctx, '');
  endEvent(ctx);
}

/** まだだれとも会っていなければ、この回の探索から、その場所の仲間の出来事が先に出る（GDD C101） */
export const MEET_FROM = 3;
/** 真相の断片が、この回の探索から先に出る。1周に1つだけ（GDD C110） */
export const FRAGMENT_FROM = 4;
/** 夜だけの出来事が、1周に出る回数の上限（GDD C102） */
export const NIGHT_MAX = 2;

/** 夜だけの出来事が、いま出てもよいか */
export function nightOpen(s: RunState, c: Content): boolean {
  return isNight(s.clock) && c.events.reduce((n, e) => n + (e.nightOnly ? (s.eventCounts[e.id] ?? 0) : 0), 0) < NIGHT_MAX;
}

/** 探索にかかる時間（分） */
export const EXPLORE_MINUTES = 30;

function explore(ctx: Ctx): void {
  const { s, c, rng } = ctx;
  s.lastResult = null;
  s.stats.explores++;
  addTime(ctx, EXPLORE_MINUTES);
  changeDespair(ctx, exploreDespair(s, c));
  if (checkDefeat(ctx)) return;

  // 何が見つかるかは、出来事より先に決めておく。出来事や戦いがあれば、片づいたあとに拾う（GDD C83）
  const area = s.locationId;
  const nth = (s.areaExplores?.[area] ?? 0) + 1;
  s.areaExplores = { ...s.areaExplores, [area]: nth };
  const finds = c.tutorial ? [] : rollFinds(s, c, area, nth);
  const keepFinds = (): void => {
    if (finds.length) s.pendingFinds = { area, finds };
  };

  // この場所にまだ見つけていない活路があれば、1回と数える。決めておいた回になったら、発生の場面が出る
  const qs = activeLead(s, c, s.locationId);
  let omen: NonNullable<RunState['pendingOmen']> | null = null;
  if (qs?.lead) {
    qs.lead.count++;
    if (qs.lead.count >= qs.lead.at) {
      keepFinds();
      startCall(ctx, qs);
      return;
    }
    omen = { questId: qs.questId, index: qs.lead.count === 1 ? 0 : 1 };
  }

  const known = knownFragments(s);
  const candidates = c.events.filter(
    (e) =>
      e.kind === 'random' &&
      !e.onTheWay &&
      !e.march &&
      !e.odd &&
      (!e.tale || taleOpen(s, e)) &&
      (!e.doubt || (e.doubt === 1 && doubtOpen(s, c, e))) &&
      (e.area === s.locationId || e.area === '*') &&
      (s.eventCounts[e.id] ?? 0) < e.repeatPolicy.maxPerRun &&
      // もう知っている真相の断片、もう会った仲間のイベントは出ない。仲間の場面は、この周の様子に合うものだけ（GDD C141）
      (!e.fragment || !known.includes(e.fragment)) &&
      meetOpen(s, c, e) &&
      (!e.nightOnly || nightOpen(s, c)) &&
      e.conditions.every((cond) => evalCondition(s, c, cond)),
  );
  const sense = !!hasTrait(s, c, 'fragmentSense');
  // 先に、敵に会うかを決める。会わなければ、出来事を引く
  // 主人公の専用の話は、いつも敵より先に出る（GDD C135）。
  // その場所での最初の探索では、「正常か感染者か分からない人」が敵より先に出る（乱数は、いつも同じだけ使う）
  const roll = rng.next() < encounterChance(s, c, s.locationId, 'explore');
  const met = roll && !candidates.some((e) => e.tale || (nth === 1 && e.doubt));
  type Pick = { kind: 'event'; ev: EventDef } | { kind: 'encounter' } | { kind: 'scavenge' };
  const table: { value: Pick; weight: number }[] = [
    ...candidates.map((ev) => ({ value: { kind: 'event' as const, ev }, weight: eventWeight(s, c, ev, sense) })),
    { value: { kind: 'scavenge' }, weight: candidates.length > 0 ? 6 : 14 },
  ];
  const first = firstEvent(s, c, candidates);
  const pick: Pick = met ? { kind: 'encounter' } : first ? { kind: 'event', ev: first } : (rng.weighted(table) ?? { kind: 'scavenge' });
  if (pick.kind !== 'scavenge') {
    if (omen) s.pendingOmen = omen;
    keepFinds();
  }
  if (pick.kind === 'event') {
    startEvent(ctx, pick.ev);
    return;
  }
  if (pick.kind === 'encounter') {
    // 敵ではなく、何かに夢中で襲ってこない感染者のことがある（GDD C109）
    const odd = nextOdd(s, c);
    if (odd && rng.next() < ODD_CHANCE) {
      startEvent(ctx, odd);
      return;
    }
    startEncounter(ctx, true, '角を曲がったところで、目が合った。');
    return;
  }
  const text = giveFinds(ctx, finds, finds.length ? c.text.explore.found : c.text.explore.none);
  setResult(ctx, omen ? `${text}\n${callOf(c, omen.questId).omens?.[omen.index] ?? ''}` : text);
  returnToLocation(s, c);
}

/**
 * 抽選より先に出る出来事。なければ undefined（重みの抽選になる）
 * 0. 主人公の専用の話（GDD C135）　1. 仲間にまだ会っていなければ、仲間の出来事　2. この周でまだ出ていなければ、真相の断片（元の5つから1つ・雨の真相から1つ）
 * 3. 夜だけの出来事　4. 「正常か感染者か分からない人」のはじまり
 * 3と4は、探索の回数が偶数の時は先に出ない（ふつうの出来事の番も残す。GDD C110）
 */
export function firstEvent(s: RunState, c: Content, candidates: readonly EventDef[]): EventDef | undefined {
  const nth = s.stats.explores;
  const tale = candidates.find((e) => e.tale);
  if (tale) return tale;
  if (s.companions.length === 0 && nth >= MEET_FROM) {
    const mate = candidates.find((e) => e.companion);
    if (mate) return mate;
  }
  if (nth >= FRAGMENT_FROM) {
    // 雨の真相（extra）は、元の5つとは別に、1周に1つ。元の5つの集まり方を変えない（GDD C134）
    const extra = (e: EventDef): boolean => !!c.fragments.find((f) => f.id === e.fragment)?.extra;
    const piece = candidates.find((e) => e.fragment && !c.events.some((x) => x.fragment && extra(x) === extra(e) && s.eventCounts[x.id]));
    if (piece) return piece;
  }
  if (nth % 2 === 0) return undefined;
  return candidates.find((e) => e.nightOnly) ?? candidates.find((e) => e.doubt);
}

/** 見つけた物を渡して、出す文を返す。持ちきれない物があれば、そう知らせる */
function giveFinds(ctx: Ctx, finds: readonly Find[], text: string): string {
  const { s, c } = ctx;
  let left = false;
  for (const x of finds) {
    if (x.kind === 'item') left = !addItem(ctx, x.id, x.qty) || left;
    else {
      const have = s.materials[x.id] ?? 0;
      addMaterial(ctx, x.id, x.qty);
      left = (s.materials[x.id] ?? 0) < have + x.qty || left;
    }
  }
  return left ? `${text}\n${c.text.explore.full}` : text;
}

/** ランダムイベントの出やすさ：断片の勘で断片は2倍、boost の条件を満たせば factor 倍 */
export function eventWeight(s: RunState, c: Content, ev: EventDef, sense: boolean): number {
  let w = ev.fragment && sense ? ev.weight * 2 : ev.weight;
  if (ev.boost && evalCondition(s, c, ev.boost.condition)) w *= ev.boost.factor;
  return w;
}

// ---------------------------------------------------------------- イベント

export function startEvent(ctx: Ctx, ev: EventDef): void {
  const { s, rng } = ctx;
  const hidden: Record<string, string> = {};
  // 遭遇の中身は、この時点で確定する（GDD 11.3）
  if (ev.hiddenStateRoll) {
    const v = rng.weighted(ev.hiddenStateRoll.table.map((t) => ({ value: t.value, weight: t.weight })));
    if (v) hidden[ev.hiddenStateRoll.key] = v;
  }
  s.eventCounts[ev.id] = (s.eventCounts[ev.id] ?? 0) + 1;
  if (ev.kind === 'shade') tally(s, 'shades');
  if (ev.doubt === 1) s.doubt = { at: s.clock };
  s.event = { eventId: ev.id, nodeId: ev.entryNode, hidden, revealed: [], result: null, next: null, resolvedChoices: [] };
  s.phase = 'event';
  s.log.push(`［${ev.title}］`);
}

/** 今の場面で表示する選択肢（visibleIf を満たすもの） */
export function visibleChoices(s: RunState, c: Content): ChoiceDef[] {
  if (!s.event) return [];
  const ev = byId(c.events, s.event.eventId);
  const node = ev.nodes[s.event.nodeId];
  if (!node) return [];
  return node.choices.filter((ch) => (ch.visibleIf ?? []).every((cond) => evalCondition(s, c, cond)));
}

/** 選択肢の判定に足す値（記者［聞き込み］は仲間に誘う魅力の判定+2） */
/** 判定の上乗せ。条件（if）があれば、合う時だけ */
export function choiceBonus(s: RunState, c: Content, ch: ChoiceDef): { value: number; label: string } | null {
  const b = ch.check?.bonus;
  return b && (b.if ?? []).every((x) => evalCondition(s, c, x)) ? b : null;
}

export const choiceCheckMod = (s: RunState, c: Content, ch: ChoiceDef): number => sumParts(choiceCheckParts(s, c, ch));

/** 選択肢の判定に足す値の内訳 */
export function choiceCheckParts(s: RunState, c: Content, ch: ChoiceDef): ModPart[] {
  if (!ch.check) return [];
  const parts = checkParts(s, c, ch.check.stat);
  const bonus = choiceBonus(s, c, ch);
  if (bonus) parts.push({ label: bonus.label, value: bonus.value });
  const ev = s.event ? byId(c.events, s.event.eventId) : null;
  if (ev?.companion && ch.check.stat === 'CHA' && hasTrait(s, c, 'trustBonus')) parts.push({ label: '特性', value: RECRUIT_CHA_BONUS });
  // 加藤の「顔が利く」：人間が相手のイベント
  if (ev?.human) parts.push({ label: '仲間', value: activeSkill(s, c, 'humanEventBonus')?.skill.value ?? 0 });
  // ［運転の勘］
  if (ev?.kind === 'escape') parts.push({ label: '特性', value: traitSum(s, c, 'escapeBonus') }, { label: '車', value: vehicleDef(s, c).escapeBonus ?? 0 });
  return parts;
}

export function choiceAvailable(s: RunState, c: Content, ch: ChoiceDef): boolean {
  if (ch.kind !== 'locked') return true;
  return ch.lock ? evalCondition(s, c, ch.lock.condition) : false;
}

function resolveNext(s: RunState, c: Content, next: NextRef | undefined): string | null {
  if (next === undefined) return null;
  if (typeof next === 'string') return next;
  if ('cases' in next) return next.cases.find((x) => x.if.every((cond) => evalCondition(s, c, cond)))?.next ?? next.else;
  const v = s.event?.hidden[next.byHidden];
  return v ? (next.map[v] ?? null) : null;
}

/** 判定を仲間にまかせる（GDD C101）：成功すれば自分で成功した時と同じ物、失敗しても自分はけがをしない */
function entrust(ctx: Ctx, ch: ChoiceDef, mateId: string): { ok: boolean; prefix: string; outcome: OutcomeDef } {
  const { s, c, rng } = ctx;
  const x = entrustOptions(s, c, visibleChoices(s, c)).find((o) => o.st.id === mateId && o.ch.id === ch.id);
  if (!x?.ok) throw new Error(`まかせられない：${mateId}`);
  x.st.entrusted = true;
  const ok = rng.int(1, 100) <= x.percent;
  // 専用の文は、そこで話が終わる。読み進めるだけの続き（選択肢が1つ）があれば、その分の物も受けとる
  // 事件の場面だけは、まかせた時も、自分で成功した時と同じ続きを読む（GDD C145）
  const ends = !!ch.mates?.[mateId] && !byId(c.events, s.event?.eventId ?? '').incident;
  const next = ends ? ch.success.next : undefined;
  const tail = typeof next === 'string' ? (byId(c.events, s.event?.eventId ?? '').nodes[next]?.choices[0]?.success.effects ?? []) : [];
  if (ok) changeTrust(ctx, x.st, ENTRUST_TRUST);
  changeFear(ctx, x.st, ENTRUST_FEAR[ok ? 'success' : 'failure']);
  return { ok, prefix: `［${x.def.name}にまかせた：${ok ? '成功' : '失敗'}］\n`, outcome: ok ? { effects: [...(ch.success.effects ?? []), ...tail], text: x.text.success, ...(ch.success.illust ? { illust: ch.success.illust } : {}), ...(ch.success.next !== undefined && !ends ? { next: ch.success.next } : {}) } : { text: x.text.failure } };
}

function choose(ctx: Ctx, choiceId: string, mateId?: string): void {
  const { s, c } = ctx;
  const ae = s.event;
  if (!ae || ae.result) throw new Error('選択できる場面ではない');
  const ch = visibleChoices(s, c).find((x) => x.id === choiceId);
  if (!ch) throw new Error(`選択肢がない：${choiceId}`);
  if (!choiceAvailable(s, c, ch)) throw new Error('条件を満たしていない');
  const key = `${ae.nodeId}:${ch.id}`;
  ae.resolvedChoices.push(key);
  const here = byId(c.events, ae.eventId);
  if (here.kind === 'call') {
    const go = ch.success.next !== undefined;
    chooseCall(ctx, here, go);
    if (!go) return;
  }

  let outcome: OutcomeDef = ch.success;
  let prefix = '';
  // 仲間の一言は、ふだんの出来事のあとだけ（影・活路・加入の場面では言わない）
  // 主人公の専用の話では、場面の余韻をこわさないように、仲間は話さない
  const cueing = here.kind === 'random' && !here.companion && !here.tale;
  if (mateId !== undefined) {
    const x = entrust(ctx, ch, mateId);
    ({ prefix, outcome } = x);
    // まかせた時は、その文の中で話している
    delete s.mateCue;
  } else if (ch.kind === 'check' && ch.check) {
    const mod = choiceCheckMod(s, c, ch);
    const target = checkTarget(s, c, ch);
    let r = rollCheck(ctx, mod, target);
    const view: RollView = { stat: ch.check.stat, mod, target, dice: [{ roll: r.roll, result: r.result }] };
    const statName: Record<Stat, string> = { STR: '筋力', AGI: '敏捷', INT: '知力', PER: '感覚', WIL: '意志', CHA: '魅力' };
    // 律の「調べもの」：1依頼に1回、失敗したらもう一度だけ振り直す
    let helper = '';
    const sage = r.result === 'failure' ? activeSkill(s, c, 'reroll') : null;
    if (sage && !sage.st.usedThisQuest) {
      sage.st.usedThisQuest = true;
      helper = `［${sage.def.name}の助言で、もう一度］\n`;
      r = rollCheck(ctx, mod, target);
      view.dice.push({ roll: r.roll, result: r.result });
      view.helper = sage.def.name;
    }
    s.lastRoll = view;
    const label = r.result === 'success' ? '成功' : r.result === 'partial' ? 'かろうじて成功' : '失敗';
    prefix = `${helper}［${statName[ch.check.stat]}の判定：${label}］\n`;
    if (r.result === 'failure' && ch.failure) outcome = ch.failure;
    if (cueing) s.mateCue = r.result === 'failure' ? 'failure' : 'success';
    if (r.result === 'partial') {
      // 代償付き成功：成功の結果に、小さな消耗が加わる
      changeMind(ctx, -1);
    }
  }

  // 正体で結果が変わる選択（影）。正体は、影が出た時に決まっている
  if (outcome.byHidden) outcome = outcome.byHidden.map[ae.hidden[outcome.byHidden.key] ?? ''] ?? {};

  if (cueing && (outcome.effects ?? []).some((e) => e.type === 'addCondition' || (e.type === 'hp' && e.value < 0))) s.mateCue = 'hurt';
  if (outcome.struck) tally(s, 'humans');
  for (const eff of outcome.effects ?? []) applyEffect(ctx, eff);
  const next = resolveNext(s, c, outcome.next);
  if (checkDefeat(ctx)) return;
  // 影が、戦闘にならずに片づいた（殴ってしまったときは入れない）
  if (byId(c.events, ae.eventId).kind === 'shade' && !s.combat && !next && !outcome.struck) tally(s, 'shadesPassed');

  const told = fillMate(s, c, outcome.text ?? '');
  const text = prefix + told;
  if (!outcome.text && !prefix && ctx.changes.length === 0 && next && next !== '@quest' && !s.combat) {
    // 文章のない分岐は、そのまま次の場面へ
    ae.nodeId = next;
    return;
  }
  ae.result = { text, changes: ctx.changes.slice(), ...(outcome.fx ? { fx: outcome.fx } : {}), ...(outcome.illust ? { illust: outcome.illust } : {}), ...(outcome.button ? { button: outcome.button } : {}), ...(outcome.face ? { face: outcome.face } : {}) };
  ae.next = next;
  if (told) s.log.push(told.split('\n')[0] ?? '');
  // 読むものが何もない結果は、空白の欄を出さずに先へ進む（「家を出る」「このまま向かう」など）
  if (!text && !ae.result.changes.length && !s.combat?.over) continueEvent(ctx);
}

function continueEvent(ctx: Ctx): void {
  const { s, c } = ctx;
  const ae = s.event;
  if (!ae || !ae.result) throw new Error('進める場面ではない');
  if (s.combat && !s.combat.over) {
    ae.result = null;
    s.phase = 'combat';
    return;
  }
  const next = ae.next;
  ae.result = null;
  ae.next = null;
  if (next === '@quest') {
    const qs = currentQuest(s);
    const stage = qs ? currentMainStage(c, qs) : null;
    s.event = null;
    if (stage) startEvent(ctx, byId(c.events, stage.eventId));
    else endEvent(ctx);
    return;
  }
  if (next) {
    ae.nodeId = next;
    return;
  }
  endEvent(ctx);
}

/** 依頼へ向かう途中の遭遇（影か戦闘）が片づいたら、活路に戻る知らせを出す（そのあと、依頼の場面が始まる）。出したら true */
function resumeQuest(ctx: Ctx): boolean {
  const { s, c } = ctx;
  const p = s.pendingQuestStage;
  if (!p) return false;
  const found = availableQuestStages(s, c).find((x) => x.questId === p.questId && x.stage.id === p.stageId);
  if (!found) {
    s.pendingQuestStage = null;
    return false;
  }
  s.pendingQuestStage = { questId: p.questId, stageId: p.stageId, step: 'ready' };
  s.lastResult = null;
  s.notices.push({ title: `活路「${byId(c.quests, p.questId).title}」`, text: c.text.onTheWay.resume, changes: [found.stage.label] });
  s.phase = 'notice';
  return true;
}

function endEvent(ctx: Ctx): void {
  const { s, c } = ctx;
  s.event = null;
  if (resumeQuest(ctx)) return;
  if (s.notices.length > 0) {
    s.phase = 'notice';
    return;
  }
  if (s.outcome) {
    s.phase = 'result';
    return;
  }
  returnToLocation(s, c);
}

const plainEcho = (c: Content, id: string): boolean => {
  const e = byId(c.enemies, id);
  return !e.isBoss && !e.human && !c.companions.some((x) => x.callerEnemyId === id);
};

function finishCombat(ctx: Ctx): void {
  const { s } = ctx;
  const cs = s.combat;
  if (!cs || !cs.over) throw new Error('戦闘は終わっていない');
  s.combat = null;
  // 戦いのあとの一言は、名前を知らない感染者に勝った時だけ（主・人間・去った仲間のあとには言わない）
  delete s.mateCue;
  if (cs.over === 'win' && !cs.raid && cs.enemies.every((e) => plainEcho(ctx.c, e.enemyId))) s.mateCue = 'fight';
  if (cs.over === 'fled' && s.pendingFinds) s.pendingFinds.fled = true;
  if (cs.over === 'lose') {
    s.phase = 'result';
    return;
  }
  // 拠点襲撃から逃げると、仲間のだれかが噛まれる
  if (cs.raid && cs.over === 'fled') {
    const outer = ctx.changes;
    ctx.changes = [];
    // 略奪者は噛まない。かわりに、物置の物を持っていく
    const human = cs.enemies.every((e) => byId(ctx.c.enemies, e.enemyId).human);
    if (human) loseStored(ctx);
    else biteCompanion(ctx);
    if (ctx.changes.length) setResult(ctx, `${human ? ctx.c.raid.text.robbed : ctx.c.raid.text.bitten}\n${ctx.changes.join('、')}。`);
    ctx.changes = outer;
  }
  // もめて逃げた相手（略奪者・自警団）は、あとをつけてくる
  if (!cs.raid && cs.over === 'fled' && cs.enemies.some((e) => !e.dead && !e.gone && ctx.c.raid.followers.includes(e.enemyId))) setFollowed(ctx);
  if (resumeQuest(ctx)) return;
  if (s.event) {
    const then = cs.over === 'win' ? cs.onWin : cs.onFlee;
    if (then) {
      s.event.nodeId = then;
      s.event.result = null;
      s.phase = 'event';
      return;
    }
    endEvent(ctx);
    return;
  }
  returnToLocation(s, ctx.c);
}

// ---------------------------------------------------------------- 効果

export function applyEffect(ctx: Ctx, eff: Effect): void {
  const { s, c } = ctx;
  switch (eff.type) {
    case 'despair':
      changeDespair(ctx, eff.value);
      return;
    case 'hp':
      changeHp(ctx, eff.value);
      return;
    case 'mind':
      changeMind(ctx, eff.min === undefined ? eff.value : Math.max(eff.value, Math.min(0, eff.min - ctx.s.player.mind)));
      return;
    case 'scar': {
      const def = byId(ctx.c.scars.list, eff.id);
      ctx.s.player.scars = [...(ctx.s.player.scars ?? []), def.id];
      ctx.changes.push(`狂痕「${def.name}」`, `よい効果：${def.good}`, `悪い効果：${def.bad}`);
      const outer = ctx.changes;
      // 最大値の増減は、上の効果の文に書いてある
      ctx.changes = [];
      for (const e of def.effects) if (e.type === 'maxUp') changeMax(ctx, e.hp, e.mind);
      ctx.changes = outer;
      return;
    }
    case 'time':
      addTime(ctx, eff.minutes);
      return;
    case 'noise':
      addAreaNoise(ctx, eff.value);
      return;
    case 'item':
      if (eff.qty >= 0) addItem(ctx, eff.itemId, eff.qty, !!(s.event && c.events.find((e) => e.id === s.event?.eventId)?.tale));
      else if (removeItem(ctx, eff.itemId, -eff.qty)) ctx.changes.push(`${byId(c.items, eff.itemId).name} −${-eff.qty}`);
      return;
    case 'material':
      addMaterial(ctx, eff.materialId, eff.qty);
      return;
    case 'loot':
      rollLoot(ctx, eff.pool);
      return;
    case 'addCondition':
      addCondition(ctx, eff.conditionId);
      return;
    case 'removeCondition':
      removeCondition(ctx, eff.conditionId);
      return;
    case 'decode':
      decode(ctx, eff.enemyId);
      return;
    case 'learnRecipe':
      learnRecipe(ctx, eff.recipeId);
      return;
    case 'flag':
      s.flags[eff.key] = eff.value;
      return;
    case 'revealHidden':
      if (s.event && !s.event.revealed.includes(eff.key)) s.event.revealed.push(eff.key);
      return;
    case 'combat': {
      // 呼ぶ者の場面の相手は、去った仲間（だれかは、場面を始めた時に決まっている）
      const mate = s.event?.hidden['mate'];
      let enemies = mate === undefined ? eff.enemies : eff.enemies.map((id) => (id === 'caller' ? companionDef(c, mate).callerEnemyId : id));
      if (eff.predecoded) for (const id of enemies) decode(ctx, id);
      // ボス戦を始めた時点で、未達成のサブクエストは消える（GDD 9.4）
      const isBoss = enemies.some((id) => byId(c.enemies, id).isBoss);
      const qs = currentQuest(s);
      const sub = qs ? byId(c.quests, qs.questId).sub : undefined;
      if (isBoss && qs && sub && qs.sub !== 'done' && qs.sub !== 'expired') {
        if (qs.sub === 'active') ctx.changes.push(`寄り道「${sub.title}」は果たせなくなった`);
        qs.sub = 'expired';
        qs.subStageId = null;
      }
      // 最後の危機：崩壊で危険になった脱出ルートでは、敵が1体増える
      const ev = s.event ? byId(c.events, s.event.eventId) : null;
      const danger = ev?.kind === 'escape' ? escapeRoutes(s, c).find((r) => r.route.eventId === ev.id && r.danger) : undefined;
      if (danger) enemies = [...enemies, danger.route.dangerEnemy];
      let start = eff.start;
      // ［下見］
      if (ev?.kind === 'escape' && hasTrait(s, c, 'escapeFirst')) start = 'first';
      if (ev?.raid) {
        ({ enemies, start } = raidFight(s, c, enemies, start));
        if (ev.raid.who === 'owner') s.flags['raidOwnerFought'] = true;
        for (const st of presentCompanions(s)) changeFear(ctx, st, c.raid.fear, false);
      }
      // 長くいるほど危ない場所の影：2体目が来ることがある
      let join = '';
      const first = enemies[0];
      if (s.event?.pair && ev?.kind === 'shade' && first !== undefined && loner(c, first) && ctx.rng.next() < s.event.pair) {
        enemies = [...enemies, partner(ctx) ?? first];
        join = deepHere(s, c)?.join ?? '';
      }
      startCombat(ctx, {
        enemies,
        start,
        ...(join ? { join } : {}),
        ...(ev?.raid ? { raid: true } : {}),
        // 屋内の場面では火炎瓶を投げられない
        ...(ev && INDOOR_SCENES.has(ev.sceneId) ? { indoor: true } : {}),
        ...(eff.stunRounds !== undefined ? { stunRounds: eff.stunRounds } : {}),
        onWin: eff.onWin ?? null,
        ...(eff.onFlee ? { onFlee: eff.onFlee } : {}),
        ...(bossHint(s) ? { hint: true } : {}),
        ...(eff.edge ? { edge: eff.edge } : {}),
        ...(eff.open ? { open: eff.open } : {}),
        ...(eff.voice ? { voice: eff.voice } : {}),
      });
      return;
    }
    case 'quest':
      questEffect(ctx, eff);
      return;
    case 'clue':
      findClue(ctx, eff.id);
      return;
    case 'searchMiss':
      if (!s.currentQuestId) throw new Error('謎を解く依頼の場面ではない');
      s.flags[missFlag(s.currentQuestId, eff.id)] = true;
      return;
    case 'loseMaterials': {
      let lost = 0;
      for (const key of Object.keys(s.materials)) {
        const have = s.materials[key] ?? 0;
        const drop = Math.ceil(have * eff.fraction);
        s.materials[key] = have - drop;
        lost += drop;
      }
      if (lost > 0) ctx.changes.push(`素材を${lost}個失った`);
      return;
    }
    case 'escape':
      if (!s.outcome) {
        const route = c.escapeRoutes.find((r) => r.eventId === s.event?.eventId);
        const [main, ...tags] = escapeEndings(s, c);
        s.outcome = { kind: 'clear', endingId: main ?? 'ED01', ...(route ? { routeId: route.id } : {}), ...(tags.length ? { tags } : {}) };
        s.log.push('灰見市を出た。');
      }
      return;
    case 'fragment':
      if (!s.fragments.includes(eff.id)) {
        s.fragments.push(eff.id);
        const f = byId(c.fragments, eff.id);
        const isNew = !s.carry.fragments.includes(eff.id);
        ctx.changes.push(`真相の断片「${f.title}」${isNew ? 'を見つけた' : '（もう知っている）'}（${knownFragments(s).length}/${c.fragments.length}）`);
        s.log.push(`真相の断片「${f.title}」`);
      }
      return;
    case 'tale': {
      if ((s.tale ?? 0) >= eff.step) return;
      s.tale = eff.step;
      const t = taleOf(s, c);
      if (eff.step < TALE_STEPS || !t) return;
      s.log.push(`「${t.title}」を、最後まで見届けた`);
      const reward = newReward(s, c) && rewardOf(t, c);
      if (reward) ctx.changes.push(`${reward.name}が解放された（${reward.where}）`);
      return;
    }
    case 'recruit':
      recruit(ctx, eff.companionId);
      return;
    case 'companionBitten':
      biteCompanion(ctx);
      return;
    case 'infect':
      infectionCheck(ctx, eff.chance);
      return;
    case 'trust':
      trustAll(ctx, eff.value);
      return;
    case 'fear':
      fearAll(ctx, eff.value);
      return;
    case 'loseStored':
      loseStored(ctx);
      return;
    case 'breakBarricade':
      if (s.base.barricade <= 0) return;
      s.base.barricade--;
      ctx.changes.push('バリケードが1段階こわれた');
      return;
    case 'followed':
      setFollowed(ctx);
      return;
    case 'farewell': {
      const mate = s.event?.hidden['mate'];
      if (mate === undefined) return;
      onCallerDefeated(ctx, companionDef(c, mate).callerEnemyId, (id) => addItem(ctx, id, 1));
      return;
    }
  }
}

/**
 * 脱出したときの結末（GDD 14.3）。優先順位の高い順に並べる。先頭が結末、残りは達成の記録（タグ）。
 * 記録者（元の断片5つ）＞残響を連れて（感染）＞全員で（同乗枠いっぱい）＞ひとりの夜明け（仲間なし）＞灰見を後にして
 */
export function escapeEndings(s: RunState, c: Content): string[] {
  const out: string[] = [];
  const present = presentCompanions(s).length;
  // 「記録者」は、雨の真相（extra）をのぞいた元の5つで決まる
  const known = knownFragments(s);
  if (c.fragments.every((f) => f.extra || known.includes(f.id))) out.push('ED05');
  if (s.player.infection !== null) out.push('ED04');
  // 「全員で」は、文も絵も「二人」。1人しか乗れない車では見られない（GDD C140）
  if (present >= 2 && present >= seats(s, c)) out.push('ED02');
  if (present === 0) out.push('ED03');
  out.push('ED01');
  return out;
}

// ---------------------------------------------------------------- クエスト

export function questState(s: RunState, questId: string): QuestState {
  const q = s.quests.find((x) => x.questId === questId);
  if (!q) throw new Error(`このランにないクエスト：${questId}`);
  return q;
}

/** いま場面を進めているクエスト（なければ null） */
export function currentQuest(s: RunState): QuestState | null {
  return s.currentQuestId ? (s.quests.find((x) => x.questId === s.currentQuestId) ?? null) : null;
}

/** 主の応え方の手がかりを持っているか：寄り道を果たした、または謎の決め手をつかんだ */
export function bossHint(s: RunState): boolean {
  const qs = currentQuest(s);
  return !!qs && (qs.sub === 'done' || (s.flags[keyClueFlag(qs.questId)] ?? false));
}

/** 集めた部品の数の出し方（どの画面でも同じ） */
export function partsCount(s: RunState, c: Content): string {
  return `${s.parts.length}／${c.parts.length}`;
}

export function currentMainStage(c: Content, qs: QuestState): QuestStageDef | null {
  if (qs.done || !qs.stageId) return null;
  return byId(c.quests, qs.questId).stages.find((st) => st.id === qs.stageId) ?? null;
}

export function currentSubStage(c: Content, qs: QuestState): QuestStageDef | null {
  if (qs.sub !== 'active' || !qs.subStageId) return null;
  return byId(c.quests, qs.questId).sub?.stages.find((st) => st.id === qs.subStageId) ?? null;
}

/** 本編の今の段階といっしょに選べる、寄り道の段階（条件に合うものだけ） */
export function currentSideStages(s: RunState, c: Content, qs: QuestState): QuestStageDef[] {
  const main = currentMainStage(c, qs);
  if (!main?.side) return [];
  const stages = byId(c.quests, qs.questId).stages;
  return main.side.map((id) => byId(stages, id)).filter((st) => (st.if ?? []).every((cond) => evalCondition(s, c, cond)));
}

export interface QuestStageRef {
  questId: string;
  stage: QuestStageDef;
  sub: boolean;
  /** 謎を解く依頼の寄り道か */
  side?: boolean;
}

/** 拠点から向かえるクエストの場面（見つけたクエストの本編とサブ） */
export function availableQuestStages(s: RunState, c: Content): QuestStageRef[] {
  const out: QuestStageRef[] = [];
  for (const qs of s.quests) {
    if (!questFound(qs)) continue;
    for (const stage of currentSideStages(s, c, qs)) out.push({ questId: qs.questId, stage, sub: false, side: true });
    const main = currentMainStage(c, qs);
    if (main) out.push({ questId: qs.questId, stage: main, sub: false });
    const sub = currentSubStage(c, qs);
    if (sub) out.push({ questId: qs.questId, stage: sub, sub: true });
  }
  return out;
}

/** 拠点や地図から依頼の場所へ向かい、その場面を始める。すでにその場所にいれば、移動せずに始める */
function questDepart(ctx: Ctx, questId: string, stageId: string): void {
  const { s, c } = ctx;
  const found = availableQuestStages(s, c).find((x) => x.questId === questId && x.stage.id === stageId);
  if (!found) throw new Error(`進められる活路がない：${questId}/${stageId}`);
  if (found.stage.area === s.locationId) {
    s.lastResult = null;
    s.arriving = null;
    beginQuestScene(ctx, questId, found.stage);
    return;
  }
  if (moveTo(ctx, found.stage.area, true)) {
    // 活路の話とまちがえないように、「向かう途中」の知らせを先に出す（GDD C131）
    s.pendingQuestStage = { questId, stageId, step: 'meet' };
    const t = c.text.onTheWay;
    s.notices.push({ title: t.title, text: t.meet.replace('{dest}', byId(c.locations, found.stage.area).name.replace(/（.*）/, '')), changes: [] });
    s.phase = 'notice';
    return;
  }
  if (s.phase === 'result') return;
  beginQuestScene(ctx, questId, found.stage);
}

/** 活路の場面を始めるときにかかる時間（分） */
export const QUEST_SCENE_MINUTES = 30;

function beginQuestScene(ctx: Ctx, questId: string, stage: QuestStageDef): void {
  const { s, c } = ctx;
  s.pendingQuestStage = null;
  s.currentQuestId = questId;
  addTime(ctx, QUEST_SCENE_MINUTES);
  if (checkDefeat(ctx)) return;
  startEvent(ctx, byId(c.events, stage.eventId));
}

/** 手がかりをメモに残す。決め手をはじめて見つけたら、絶望値が少し下がる（1つの依頼で1回だけ） */
function findClue(ctx: Ctx, clueId: string): void {
  const { s, c } = ctx;
  const qs = currentQuest(s);
  const m = qs ? byId(c.quests, qs.questId).mystery : undefined;
  if (!qs || !m) throw new Error('謎を解く依頼の場面ではない');
  const clue = byId(m.clues, clueId);
  if (hasClue(s, qs.questId, clueId)) return;
  s.flags[clueFlag(qs.questId, clueId)] = true;
  // 調べる場面では、場面の文章そのものが手がかりなので、知らせは出さない
  if (!clue.spot) ctx.changes.push(`手がかり「${clue.place}」`);
  if (isKeyClue(s, c, qs.questId, clue) && !s.flags[keyClueFlag(qs.questId)]) {
    s.flags[keyClueFlag(qs.questId)] = true;
    changeDespair(ctx, m.keyDespair);
  }
}

function questEffect(ctx: Ctx, eff: Extract<Effect, { type: 'quest' }>): void {
  const { s, c } = ctx;
  const qs = currentQuest(s);
  if (!qs) throw new Error('クエストの場面ではない');
  const q = byId(c.quests, qs.questId);
  switch (eff.action) {
    case 'setStage':
      qs.stageId = eff.stageId;
      return;
    case 'subActivate':
      if (qs.sub === 'hidden' && q.sub) {
        qs.sub = 'active';
        qs.subStageId = q.sub.stages[0]?.id ?? null;
        ctx.changes.push(`寄り道「${q.sub.title}」を見つけた`);
      }
      return;
    case 'subComplete':
      if (qs.sub === 'active' && q.sub) {
        qs.sub = 'done';
        qs.subStageId = null;
        if (q.sub.rewardItemId) addItem(ctx, q.sub.rewardItemId, 1);
        ctx.changes.push(`寄り道「${q.sub.title}」を果たした`);
      }
      return;
    case 'complete':
      completeQuest(ctx, qs, eff.ending);
      return;
  }
}

/** 部品を手に入れた時の絶望値：必ず下がる（A・B・C。GDD C73） */
export const QUEST_DESPAIR: Record<QuestEndingId, number> = { special: -5, normal: -3, cost: -1 };

/** クエストの解決：部品、結末、街の崩壊、感染者の変化、特性。報酬と崩壊は一度だけ（GDD 9.2） */
function completeQuest(ctx: Ctx, qs: QuestState, endingId: QuestEndingId): void {
  const { s, c } = ctx;
  if (qs.done) return;
  const q = byId(c.quests, qs.questId);
  qs.done = true;
  qs.stageId = null;
  if (qs.sub === 'active') {
    qs.sub = 'expired';
    qs.subStageId = null;
  }
  qs.endingId = endingId;
  const ending = q.endings.find((e) => e.id === endingId);
  if (!s.parts.includes(q.partId)) s.parts.push(q.partId);
  // チュートリアル：部品だけ。特性・街の崩壊・結末の知らせは出さない
  if (c.tutorial) {
    ctx.changes.push(`部品「${byId(c.parts, q.partId).name}」を手に入れた`);
    s.currentQuestId = null;
    return;
  }
  s.player.pendingPerks.push({ parts: s.parts.length, route: endingId });
  const partName = byId(c.parts, q.partId).name;

  // 結末の通知
  const outer = ctx.changes;
  ctx.changes = [`部品「${partName}」を手に入れた（${partsCount(s, c)}）`];
  changeDespair(ctx, QUEST_DESPAIR[endingId], true);
  // セーフハウスの「1クエストに1回」の設備が、また使えるようになる
  s.base.used = [];
  for (const e of ending?.effects ?? []) applyEffect(ctx, e);
  // 仲間：結末で信頼・恐怖が動く。「仲間と話す」がまた使える
  onQuestComplete(ctx, ending?.route);
  s.notices.push({ title: ending ? endingTitle(ending) : '', text: ending?.text ?? '', changes: ctx.changes });

  // 街の崩壊（前もって決めておいた1件）
  ctx.changes = [];
  const wc = s.nextWorldChange ? byId(c.worldChanges, s.nextWorldChange) : null;
  if (wc) {
    // 崩壊そのものでは絶望値は動かない。かわりに、探索で上がる量が増える（GDD C73）
    const was = exploreDespair(s, c);
    s.worldChanges.push(wc.id);
    s.log.push(`街の崩壊：${wc.name}`);
    const now = exploreDespair(s, c);
    const cost = now > was ? `\n探索で上がる絶望値が＋${now}になった。` : '';
    const notice: Notice = { title: `街の崩壊：${wc.name}`, text: `${wc.noticeText}\n\n${wc.description}${cost}`, changes: ctx.changes, illust: wc.illust };
    s.notices.push(notice);
    // 崩壊で仲間が怖がる（変化はこの知らせに載る）。気配の出ていた仲間は、ここで去ることがある
    onWorldChange(ctx);
    s.nextWorldChange = rollNextWorldChange(ctx);
  }
  // 感染者が強くなる知らせ（GDD C128）
  const grown = c.text.growth.steps.find((x) => x.parts === s.parts.length);
  if (grown) s.notices.push({ title: c.text.growth.title, text: grown.text, changes: [grown.effect] });
  if (s.parts.length >= c.parts.length) {
    s.notices.push({ title: '部品が揃った', text: c.text.escape.partsReady, changes: [] });
  }
  ctx.changes = outer;
  s.currentQuestId = null;
  s.log.push(`部品「${partName}」を手に入れた`);
  checkDefeat(ctx);
}

// ---------------------------------------------------------------- 修理と脱出（GDD 9.6・9.7）

export function vehicleDef(s: RunState, c: Content): VehicleDef {
  return byId(c.vehicles, s.vehicleId);
}

/** 修理の時間（分）。時間は30分ごとなので、半分にしても30分より短くはならない */
export function repairMinutes(s: RunState, c: Content): number {
  const base = vehicleDef(s, c).repairMinutes;
  return hasTrait(s, c, 'repairHalf') ? Math.max(30, Math.ceil(base / 2)) : base;
}

/** ガレージで入れ替えられる、もう1台の車。まだなければ null。直したあとは替えられない */
export function otherVehicle(s: RunState, c: Content): { def: VehicleDef; ok: boolean; reason?: string } | null {
  const def = s.vehicle.repaired ? undefined : c.vehicles.find((v) => v.id !== s.vehicleId && vehicleOpen(s, v));
  if (!def) return null;
  const mates = presentCompanions(s).length;
  return mates > def.seats ? { def, ok: false, reason: `仲間${mates}人は乗れない` } : { def, ok: true };
}

/** 直す車を入れ替える。時間はかからない。取り付けた改造は、そのまま使える */
function chooseVehicle(ctx: Ctx, vehicleId: string): void {
  const { s, c } = ctx;
  const other = otherVehicle(s, c);
  if (other?.def.id !== vehicleId) throw new Error(`入れ替えられない車：${vehicleId}`);
  if (!other.ok) throw new Error(other.reason);
  s.vehicleId = vehicleId;
  s.lastResult = null;
  ctx.changes.push(`乗れる仲間 ${other.def.seats}人`, `修理 ${repairMinutes(s, c)}分`, ...(other.def.escapeBonus ? [`脱出の判定 +${other.def.escapeBonus}`] : []));
  setResult(ctx, other.def.chosen);
}

/** 修理の判定に足す値：知力＋工具 */
export const repairMod = (s: RunState, c: Content): number => sumParts(repairParts(s, c));

/** 修理の判定に足す値の内訳 */
export function repairParts(s: RunState, c: Content): ModPart[] {
  return [
    ...checkParts(s, c, 'INT'),
    { label: byId(c.items, 't_toolbox').name, value: countItem(s, 't_toolbox') > 0 ? TOOLBOX_BONUS : 0 },
    { label: '特性', value: traitSum(s, c, 'repairBonus') },
    { label: '仲間', value: activeSkill(s, c, 'repairBonus')?.skill.value ?? 0 },
  ];
}
export const TOOLBOX_BONUS = 2;

export function canRepair(s: RunState, c: Content): { ok: boolean; reason?: string } {
  if (s.vehicle.repaired) return { ok: false, reason: 'もう直っている' };
  if (s.parts.length < c.parts.length) return { ok: false, reason: `部品が足りない（${partsCount(s, c)}）` };
  return { ok: true };
}

function repair(ctx: Ctx): void {
  const { s, c } = ctx;
  const check = canRepair(s, c);
  if (!check.ok) throw new Error(check.reason);
  if (c.tutorial) {
    addTime(ctx, repairMinutes(s, c));
    s.lastResult = null;
    startEvent(ctx, byId(c.events, c.tutorial.repairEventId));
    return;
  }
  const v = vehicleDef(s, c);
  const t = c.text.escape.repair;
  s.lastResult = null;
  s.vehicle.repairTries++;
  const minutes = repairMinutes(s, c);
  addTime(ctx, minutes);
  changeDespair(ctx, Math.max(1, Math.round(minutes / 30)));
  if (checkDefeat(ctx)) return;
  const mod = repairMod(s, c);
  const r = rollCheck(ctx, mod, v.repairTarget);
  s.lastRoll = { stat: 'INT', mod, target: v.repairTarget, dice: [{ roll: r.roll, result: r.result }] };
  let text: string;
  if (r.result === 'failure') {
    text = `［知力の判定：失敗］\n${t.failure}`;
  } else {
    s.vehicle.repaired = true;
    text = r.result === 'success' ? `［知力の判定：成功］\n${t.success}` : `［知力の判定：かろうじて成功］\n${t.partial}`;
    if (r.result === 'partial') {
      addTime(ctx, 30);
      changeDespair(ctx, 1);
    }
    s.log.push(`${v.name}が直った`);
  }
  if (checkDefeat(ctx)) return;
  setResult(ctx, text);
}

/** 通れる脱出ルート。絶望値100未満なら、最低1本は必ず通れる（GDD 9.7） */
export function escapeRoutes(s: RunState, c: Content): { route: EscapeRouteDef; open: boolean; danger: boolean }[] {
  const list = c.escapeRoutes.map((route) => ({
    route,
    open: !route.blockedBy.some((id) => s.worldChanges.includes(id)),
    danger: route.dangerBy.some((id) => s.worldChanges.includes(id)),
  }));
  if (!list.some((x) => x.open) && list[0]) list[0].open = true;
  return list;
}

function startEscape(ctx: Ctx, routeId: string): void {
  const { s, c } = ctx;
  if (!s.vehicle.repaired) throw new Error('車がまだ直っていない');
  const r = escapeRoutes(s, c).find((x) => x.route.id === routeId);
  if (!r) throw new Error(`脱出ルートがない：${routeId}`);
  if (!r.open) throw new Error('その道は通れない');
  s.lastResult = null;
  s.currentQuestId = null;
  s.log.push(c.text.escape.departure.split('\n')[0] ?? '');
  addTime(ctx, 30);
  if (checkDefeat(ctx)) {
    // 走り出してから倒れた。記録の「最後の場所」が拠点にならないようにする
    if (s.outcome) s.outcome.routeId = r.route.id;
    return;
  }
  startEvent(ctx, byId(c.events, r.route.eventId));
}

// ---------------------------------------------------------------- 拠点

export const REST_MINUTES = 360;
export const REST_DESPAIR = 6;
export const REST_HP = 10;
export const REST_MIND = 7;

export function restDespair(s: RunState): number {
  return REST_DESPAIR - (s.base.barricade >= 1 ? 1 : 0);
}

/**
 * 休めるか（GDD C82）。失血中は休めない。感染中は、休み始める時に抑制薬が効いていれば休める。
 * 失血は拠点の「傷口を縛る」でいつでも止められるので、手詰まりにはならない
 */
export function canRest(s: RunState, c: Content): { ok: boolean; reason?: string } {
  const t = c.text.safehouse.rest;
  if (hasCondition(s, 'bleeding')) return { ok: false, reason: t.bleeding };
  if (s.player.infection !== null && s.player.suppressedUntil <= s.clock) return { ok: false, reason: t.infected };
  return { ok: true };
}

function rest(ctx: Ctx): void {
  const { s, c } = ctx;
  const check = canRest(s, c);
  if (!check.ok) throw new Error(check.reason);
  s.lastResult = null;
  const slot = sleepsAtNight(s, REST_MINUTES) ? 'night' : 'day';
  addTime(ctx, REST_MINUTES);
  changeDespair(ctx, restDespair(s));
  const dream = s.player.conditions.find((x) => byId(c.conditions, x.id).restMindHalf);
  // 1回目と2回目で、夢の文が変わる
  const night = dream?.rests ?? 0;
  const bonus = traitSum(s, c, 'restBonus');
  // ［眠らない目］［よく聞こえる耳］：戻る量が半分（悪夢と重なれば、さらに半分）
  const halves = traitsOf(s, c, 'restHalf').map((x) => x.what);
  const half = (what: 'hp' | 'mind', n: number): number => (halves.includes(what) ? Math.floor(n / 2) : n);
  changeHp(ctx, half('hp', REST_HP + bonus));
  if (dream) ctx.changes.push(`「${byId(c.conditions, dream.id).name}」で、精神力の回復が半分`);
  changeMind(ctx, half('mind', (dream ? Math.floor(REST_MIND / 2) : REST_MIND) + bonus));
  // 千鶴の炊き出し
  const soup = activeSkill(s, c, 'soupKitchen');
  if (soup) changeMind(ctx, soup.skill.mind);
  // 街が崩れかけると、休んでいても仲間は怖がる
  if (s.despair >= 75) fearAll(ctx, 3);
  s.player.fatigue = 0;
  s.player.awakeMinutes = 0;
  for (const cond of s.player.conditions.slice()) {
    cond.rests++;
    const need = byId(c.conditions, cond.id).cure.rests;
    if (need !== undefined && cond.rests >= need) removeCondition(ctx, cond.id);
  }
  // ［締め直し］
  const w = s.equipment.weapon;
  const tighten = traitSum(s, c, 'restWeapon');
  const full = w ? byId(c.items, w.itemId).durability : undefined;
  if (w && tighten > 0 && full !== undefined && (w.durability ?? full) < full) {
    const back = Math.min(tighten, full - (w.durability ?? full));
    w.durability = (w.durability ?? full) + back;
    ctx.changes.push(`${byId(c.items, w.itemId).name}の耐久 +${back}`);
  }
  // ［清潔な処置］：休むと、状態が1つ治ることがある
  for (const x of traitsOf(s, c, 'restCure')) {
    const first = s.player.conditions[0];
    if (first && ctx.rng.next() < x.chance) removeCondition(ctx, first.id);
  }
  if (checkDefeat(ctx)) return;
  const t = c.text.safehouse.rest;
  const raided = maybeRaid(ctx, slot);
  setResult(ctx, raided ? t.raided : dream ? (t.nightmare[Math.min(night, t.nightmare.length - 1)] ?? t.done) : s.base.barricade >= 1 ? t.barricaded : t.done);
}

/** 拠点の襲撃（GDD C96）が起きるかを引いて、起きるなら場面を始める。始めたら true */
function maybeRaid(ctx: Ctx, slot: RaidSlot): boolean {
  const { s, c, rng } = ctx;
  const when = raidWhen(slot);
  const forced = forcedRaid(s, c, when);
  const chance = forced ? 0 : raidChance(s, c, slot);
  if (!forced && (chance <= 0 || rng.next() * 100 >= chance)) return false;
  let events = forced?.events ?? raidEvents(s, c, when);
  if (forced?.cause !== 'caller') {
    // 相手を決めてから、その相手の場面を1つ選ぶ
    const w = raidWeights(s, c);
    const whos = [...new Set(events.flatMap((e) => (e.raid ? [e.raid.who] : [])))];
    const who = rng.weighted(whos.map((x) => ({ value: x, weight: w[x] })));
    events = events.filter((e) => e.raid?.who === who);
  }
  const ev = rng.weighted(events.map((e) => ({ value: e, weight: e.weight })));
  if (!ev?.raid) return false;
  // つけられていることは、略奪者が来た時に片づく
  s.flags['raidFollowed'] = s.base.followed !== undefined && ev.raid.who === 'human';
  if (ev.raid.who === 'human') delete s.base.followed;
  if (forced) s.base.forcedRaid = true;
  s.base.lastRaid = s.clock;
  startEvent(ctx, ev);
  if (s.event && forced?.mate) s.event.hidden['mate'] = forced.mate;
  // 体力が半分以下で戻った時は、戦いにならない形にする
  if (s.event && when === 'back' && ev.raid.quiet !== undefined && ev.hiddenStateRoll && hpHalf(s, c)) s.event.hidden[ev.hiddenStateRoll.key] = ev.raid.quiet;
  s.log.push('拠点に、誰かが来た');
  return true;
}

/** もめた相手に、あとをつけられる。もう必ず起きる襲撃が起きた周では、つけられない */
function setFollowed(ctx: Ctx): void {
  const b = ctx.s.base;
  if (!b.forcedRaid && !b.followed) b.followed = 'new';
}

/** つけられている知らせ：出来事や戦闘が片づいて、探索の画面に戻ったら、最後に足す */
function showFollowed(ctx: Ctx): void {
  const { s, c } = ctx;
  if (s.base.followed !== 'new' || (s.phase !== 'area' && s.phase !== 'hub')) return;
  s.base.followed = 'told';
  s.lastResult = { text: [s.lastResult?.text, c.raid.text.followed].filter((x) => x).join('\n'), changes: s.lastResult?.changes ?? [] };
}

/** 物置に預けた物が1つなくなる。依頼に要る大事な物は、なくならない */
function loseStored(ctx: Ctx): void {
  const { s, c, rng } = ctx;
  const at = s.base.storage.flatMap((e, i) => (neededForQuest(s, c, e.itemId) ? [] : [i]));
  if (!at.length) return;
  const [gone] = s.base.storage.splice(at[rng.int(0, at.length - 1)] ?? 0, 1);
  if (gone) ctx.changes.push(`物置の${byId(c.items, gone.itemId).name}がなくなった`);
}

export function craftMinutes(s: RunState, c: Content, recipeId: string): number {
  const r = byId(c.recipes, recipeId);
  // 半分にする時も、進む時間は30分きざみ：60分は30分に、30分の物は時間がかからない
  return hasTrait(s, c, 'craftTimeHalf') && !r.kitchen ? (r.minutes > 30 ? 30 : 0) : r.minutes;
}

/** 車両強化を取り付けられる数（拓也［機械いじり］は+1） */
export function upgradeSlots(s: RunState, c: Content): number {
  return vehicleDef(s, c).upgradeSlots + (hasTrait(s, c, 'upgradeSlots')?.value ?? 0);
}

/** 工作に使う素材。誠が同行していれば、いちばん多く使う素材が1つ少なくてすむ（2つ以上使うときだけ） */
export function craftCost(s: RunState, c: Content, recipeId: string): { materialId: string; qty: number }[] {
  const r = byId(c.recipes, recipeId);
  const list = r.materials.map((m) => ({ materialId: m.materialId, qty: m.qty }));
  if (r.kitchen || companionBuffs(s, c, 'craftSave').length === 0) return list;
  const top = list.reduce<{ materialId: string; qty: number } | null>((best, m) => (!best || m.qty > best.qty ? m : best), null);
  if (top && top.qty >= 2) top.qty -= 1;
  return list;
}

export function canCraft(s: RunState, c: Content, recipeId: string): { ok: boolean; reason?: string } {
  const r = byId(c.recipes, recipeId);
  if (!s.knownRecipes.includes(r.id)) return { ok: false, reason: '作り方を知らない' };
  for (const m of craftCost(s, c, recipeId)) if ((s.materials[m.materialId] ?? 0) < m.qty) return { ok: false, reason: '素材が足りない' };
  const item = byId(c.items, r.resultItemId);
  if (item.category === 'vehicle') {
    if (s.vehicle.upgrades.includes(item.id)) return { ok: false, reason: 'もう取り付けた' };
    if (s.vehicle.upgrades.length >= upgradeSlots(s, c)) return { ok: false, reason: 'これ以上は取り付けられない' };
    return { ok: true };
  }
  if (item.category === 'base') {
    if ((s.base.installed ?? []).includes(item.id)) return { ok: false, reason: 'もう仕掛けた' };
    return { ok: true };
  }
  if (!canAddItem(s, c, r.resultItemId)) return { ok: false, reason: '持ち物がいっぱい' };
  return { ok: true };
}

function craft(ctx: Ctx, recipeId: string): void {
  const { s, c } = ctx;
  const check = canCraft(s, c, recipeId);
  if (!check.ok) throw new Error(check.reason);
  const r = byId(c.recipes, recipeId);
  s.lastResult = null;
  for (const m of craftCost(s, c, recipeId)) addMaterial(ctx, m.materialId, -m.qty);
  // ［やりくり］：料理の食材が、1つ減らずに済むことがある
  if (r.kitchen && r.materials.some((m) => m.materialId === 'food') && traitsOf(s, c, 'cookSave').some((x) => ctx.rng.next() < x.chance)) {
    addMaterial(ctx, 'food', 1);
  }
  const minutes = craftMinutes(s, c, recipeId);
  addTime(ctx, minutes);
  // 制作の時間30分ごとに絶望値+1（端数は持ち越す）
  s.craftMinutesBank += minutes;
  const plus = Math.floor(s.craftMinutesBank / 30);
  s.craftMinutesBank -= plus * 30;
  if (plus > 0) changeDespair(ctx, plus);
  const item = byId(c.items, r.resultItemId);
  if (item.category === 'vehicle') {
    s.vehicle.upgrades.push(item.id);
    ctx.changes.push(`車両強化「${item.name}」を取り付けた`);
  } else if (item.category === 'base') {
    s.base.installed = [...(s.base.installed ?? []), item.id];
    ctx.changes.push(`拠点に「${item.name}」を仕掛けた`);
  } else addItem(ctx, r.resultItemId, traitsOf(s, c, 'craftDouble').some((x) => x.itemIds.includes(r.resultItemId)) ? 2 : 1);
  // 料理は「食べた料理」で数える
  if (!r.kitchen) s.stats.crafted++;
  let text = r.cookText ?? '';
  // 湯気の立つ台所で、仲間も落ち着く（部品1つにつき1回）
  if (r.kitchen && !s.base.used.includes('cook') && s.companions.some((x) => x.status === 'with' || x.status === 'bitten')) {
    s.base.used.push('cook');
    fearAll(ctx, -3);
    text += `\n${c.text.safehouse.cook.fear}`;
  }
  if (checkDefeat(ctx)) return;
  setResult(ctx, text || `${r.name}を作った。${minutes ? `（${minutes}分）` : ''}`);
}

// ---------------------------------------------------------------- 持ち物

function inventoryCommand(ctx: Ctx, cmd: Extract<Command, { type: 'equip' | 'unequip' | 'useItem' | 'dropItem' | 'dropMaterial' }>): void {
  const { s, c } = ctx;
  s.lastResult = null;
  if (cmd.type === 'dropMaterial') {
    if ((s.materials[cmd.materialId] ?? 0) <= 0) throw new Error('素材がない');
    addMaterial(ctx, cmd.materialId, -1);
    setResult(ctx, `${byId(c.materials, cmd.materialId).name}を1つ捨てた。`);
    return;
  }
  if (cmd.type === 'unequip') {
    const entry = s.equipment[cmd.slot];
    if (!entry) throw new Error('装備していない');
    if (s.inventory.length >= 8) throw new Error('持ち物がいっぱい');
    s.inventory.push(entry);
    s.equipment[cmd.slot] = null;
    setResult(ctx, `${byId(c.items, entry.itemId).name}を外した。`);
    return;
  }
  const entry = s.inventory[cmd.index];
  if (!entry) throw new Error('その持ち物はない');
  const def = byId(c.items, entry.itemId);
  if (cmd.type === 'dropItem') {
    if (neededForQuest(s, c, entry.itemId)) throw new Error('脱出に関わる大事な物は捨てられない');
    s.inventory.splice(cmd.index, 1);
    setResult(ctx, `${def.name}を置いていった。`);
    return;
  }
  if (cmd.type === 'equip') {
    const slot = def.category === 'weapon' ? 'weapon' : def.category === 'armor' ? 'armor' : def.category === 'accessory' ? 'accessory' : null;
    if (!slot) throw new Error('装備できない');
    s.inventory.splice(cmd.index, 1);
    const old = s.equipment[slot];
    s.equipment[slot] = entry;
    if (old) s.inventory.push(old);
    setResult(ctx, `${def.name}を装備した。`);
    return;
  }
  // useItem
  if (!def.use) throw new Error('使えない');
  if (def.use.suppress && s.player.infection === null) throw new Error('感染していないので、使う必要はない');
  if (def.use.repairWeapon) {
    const w = s.equipment.weapon;
    const max = w ? byId(c.items, w.itemId).durability : undefined;
    if (!w || max === undefined) throw new Error('直す武器を装備していない');
    if ((w.durability ?? max) >= max) throw new Error('武器は傷んでいない');
  }
  useItemEffect(ctx, entry.itemId);
  if (useUpItem(ctx, def.id)) ctx.changes.push(`${def.name}は減らなかった`);
  if (checkDefeat(ctx)) return;
  setResult(ctx, `${def.name}を使った。`);
}

/** 拠点のラジオ（絶望値で内容が変わる） */
export function broadcastText(s: RunState, c: Content): string {
  if (hasWorldEffect(s, c, 'noNews')) return c.text.safehouse.news.silent;
  const list = c.text.broadcasts;
  const bc = list.find((b) => s.despair <= b.maxDespair) ?? list[list.length - 1];
  return bc?.text ?? '';
}

// ---------------------------------------------------------------- 特性（GDD C128）

/** 選べる特性の数。手間のかかるルートほど多い（A・B・C）。このうち1つがキャラ専用 */
export const PERK_CHOICES: Record<QuestEndingId, number> = { special: 4, normal: 3, cost: 2 };

/** 修理と脱出で役に立つ特性か（最後の1つは、必ず候補に入れる） */
export const forEscape = (x: PerkDef): boolean => x.effects.some((e) => e.type === 'escapeBonus' || e.type === 'escapeFirst');

/**
 * いま選べる特性の候補：キャラ専用1つと、残りは共通。身につけた特性は出ない。
 * 候補は、ランのシードと「何個目の部品か」だけで決まる。ゲームの乱数を使わないので、
 * 画面を開き直しても、再読み込みしても変わらない。
 */
export function perkOffer(s: RunState, c: Content): PerkDef[] {
  const p = s.player;
  const next = p.pendingPerks[0];
  if (!next) return [];
  const rng = new Rng((s.seed ^ Math.imul(next.parts + 1, 0x9e3779b1)) >>> 0);
  // 1つ目の数は、シードの近いもの同士で似るので使わない
  rng.next();
  const left = c.perks.filter((x) => !p.perks.includes(x.id));
  const pick = (pool: PerkDef[], n: number): PerkDef[] => {
    const rest = [...pool];
    const out: PerkDef[] = [];
    while (out.length < n && rest.length > 0) out.push(...rest.splice(rng.int(0, rest.length - 1), 1));
    return out;
  };
  const own = pick(left.filter((x) => x.characterId === p.characterId), 1);
  const common = left.filter((x) => !x.characterId);
  // 最後の部品のあとは、修理と脱出しか残っていない
  const sure = next.parts >= c.parts.length ? pick(common.filter(forEscape), 1) : [];
  const rest = pick(common.filter((x) => !sure.includes(x)), PERK_CHOICES[next.route] - own.length - sure.length);
  return [...sure, ...rest, ...own];
}

function takePerk(ctx: Ctx, id: string): void {
  const { s, c } = ctx;
  const def = perkOffer(s, c).find((x) => x.id === id);
  if (!def) throw new Error('その特性は選べない');
  s.lastResult = null;
  s.player.perks.push(def.id);
  s.player.pendingPerks.shift();
  ctx.changes.push(`特性「${def.name}」`);
  for (const e of def.effects) {
    if (e.type === 'maxUp') changeMax(ctx, e.hp, e.mind);
  }
  setResult(ctx, def.learn);
  s.log[s.log.length - 1] = `特性「${def.name}」を身につけた`;
}

// ---------------------------------------------------------------- セーフハウスの設備

export const BASE_ACTIONS: Record<BaseActionId, { label: string; minutes: number; despair: number; oncePerQuest: boolean }> = {
  bath: { label: '入浴', minutes: 30, despair: 3, oncePerQuest: true },
  news: { label: 'ニュースを見る', minutes: 30, despair: 0, oncePerQuest: false },
  tend: { label: '傷口を縛る', minutes: 30, despair: 0, oncePerQuest: false },
  barricade: { label: 'バリケード補強', minutes: 60, despair: 2, oncePerQuest: false },
};
export const BARRICADE_COST = [
  { materialId: 'wood', qty: 2 },
  { materialId: 'nails', qty: 1 },
];
export const BARRICADE_MAX = 3;
export const STORAGE_SLOTS = 20;

function hasWorldEffect(s: RunState, c: Content, key: 'blackout' | 'noWater' | 'noNews'): boolean {
  return s.worldChanges.some((id) => byId(c.worldChanges, id).effects[key]);
}

export function canBaseAction(s: RunState, c: Content, id: BaseActionId): { ok: boolean; reason?: string } {
  const def = BASE_ACTIONS[id];
  if (def.oncePerQuest && s.base.used.includes(id)) return { ok: false, reason: '次の部品を手に入れるまで使えない' };
  if (id === 'tend' && !hasCondition(s, 'bleeding')) return { ok: false, reason: '失血していない' };
  if (id === 'bath' && hasWorldEffect(s, c, 'noWater')) return { ok: false, reason: '断水で使えない' };
  // 停電・報道停止のあとは、新しい話がなければ何も分からない（時間だけを失わせない）
  if (id === 'news' && !pickNews(s, c)) {
    if (hasWorldEffect(s, c, 'noNews')) return { ok: false, reason: 'もう何も映らない' };
    if (hasWorldEffect(s, c, 'blackout')) return { ok: false, reason: 'いまは雑音だけ' };
  }
  if (id === 'barricade') {
    if (s.base.barricade >= BARRICADE_MAX) return { ok: false, reason: 'これ以上は補強できない' };
    for (const m of BARRICADE_COST) if ((s.materials[m.materialId] ?? 0) < m.qty) return { ok: false, reason: '木材2・釘1が必要' };
  }
  return { ok: true };
}

function baseAction(ctx: Ctx, id: BaseActionId): void {
  const { s, c } = ctx;
  const check = canBaseAction(s, c, id);
  if (!check.ok) throw new Error(check.reason);
  const def = BASE_ACTIONS[id];
  const t = c.text.safehouse;
  s.lastResult = null;
  if (def.oncePerQuest) s.base.used.push(id);
  // 傷口を縛る：先に血を止めてから時間を進める。布がなければ体力−1（1より下がらない）。だから、いつでもできる
  const cloth = (s.materials['cloth'] ?? 0) > 0;
  if (id === 'tend') {
    if (cloth) addMaterial(ctx, 'cloth', -1);
    else if (s.player.hp > 1) changeHp(ctx, -1);
    removeCondition(ctx, 'bleeding');
  }
  addTime(ctx, def.minutes);
  if (def.despair) changeDespair(ctx, def.despair);
  let text = '';
  let newsId: string | undefined;
  switch (id) {
    case 'tend':
      text = cloth ? t.tend.cloth : t.tend.bare;
      break;
    case 'bath':
      changeMind(ctx, 4);
      addMaterial(ctx, 'water', 1);
      text = t.bath.done;
      break;
    case 'news': {
      const story = pickNews(s, c);
      if (story) s.newsSeen = [...(s.newsSeen ?? []), story.id];
      newsId = story?.id;
      if (hasWorldEffect(s, c, 'noNews')) {
        // 放送が止まったあとの話は、街の様子を足さずに、最後のページで終わる
        text = story?.pages.at(-1)?.text ?? t.news.silent;
        break;
      }
      if (hasWorldEffect(s, c, 'blackout')) {
        text = t.news.radioAfter;
        break;
      }
      const lines = c.locations
        .filter((l) => l.kind === 'area')
        .map((l) => `・${l.name}：危険度${areaRisk(s, c, l.id)}、気配${s.areaNoise[l.id] ?? 0}`);
      const hint = s.nextWorldChange ? (t.news.hints[s.nextWorldChange] ?? t.news.noHint) : t.news.noHint;
      // 事件に会う前に1度だけ、その前ぶれが映る（GDD C106・C145）
      const march = marchStep(s, c) === 0 && !s.flags['march_news'];
      if (march) s.flags['march_news'] = true;
      text = `${march ? t.news.march[incidentOf(s)] : story ? t.news.tvAfter : t.news.tv}\n${lines.join('\n')}\n\n${hint}`;
      break;
    }
    case 'barricade':
      for (const m of BARRICADE_COST) addMaterial(ctx, m.materialId, -m.qty);
      s.base.barricade++;
      text = `${t.barricade.done}\n${t.barricade.levels[s.base.barricade - 1] ?? ''}`;
      break;
  }
  if (checkDefeat(ctx)) return;
  setResult(ctx, text, newsId);
}

function storageCommand(ctx: Ctx, cmd: Extract<Command, { type: 'deposit' | 'withdraw' }>): void {
  const { s, c } = ctx;
  s.lastResult = null;
  if (cmd.type === 'deposit') {
    const entry = s.inventory[cmd.index];
    if (!entry) throw new Error('その持ち物はない');
    if (byId(c.items, entry.itemId).category === 'key' && neededForQuest(s, c, entry.itemId)) throw new Error('大事な物は手放せない');
    if (s.base.storage.length >= STORAGE_SLOTS) throw new Error('物置がいっぱい');
    s.inventory.splice(cmd.index, 1);
    s.base.storage.push(entry);
    setResult(ctx, `${byId(c.items, entry.itemId).name}を物置にしまった。`);
    return;
  }
  const entry = s.base.storage[cmd.index];
  if (!entry) throw new Error('物置にない');
  if (s.inventory.length >= 8) throw new Error('持ち物がいっぱい');
  s.base.storage.splice(cmd.index, 1);
  s.inventory.push(entry);
  setResult(ctx, `${byId(c.items, entry.itemId).name}を物置から出した。`);
}
