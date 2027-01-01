// data/ 以下のJSONを検証する（GDD 16.1、テストT13・T19）。
// - JSONとして読めること、idの重複がないこと
// - 参照先（アイテム、素材、敵、状態、イベント、場面）が存在すること
// - イベントの形式：選択肢2〜3個、判定なしが最低1つ、効果は2つまで（進む時間は数えない）、数値が基準内
// - 場面がすべて入口からたどり着けること
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 戦闘の語り：1文は26字まで・3行まで。使えない {…} がないか、感染者を「冷たい」と書いていないか */
function checkNarration(o, where, vars, errors) {
  if (o === undefined) return;
  if (typeof o === 'string') {
    if (where.endsWith('.who')) return;
    if (!o) errors.push(`${where}: 文が空`);
    if (o.split('\n').length > 3) errors.push(`${where}: 3行まで（${o}）`);
    for (const l of o.split('\n')) if (l.replace(/\{\w+\}/g, '〇〇').length > 26) errors.push(`${where}: 1行は26字まで（${l}）`);
    for (const m of o.matchAll(/\{(\w+)\}/g)) if (!vars.includes(m[1])) errors.push(`${where}: 使えない印 {${m[1]}}`);
    if (o.includes('雨') && !where.includes('flee.rain')) errors.push(`${where}: 屋内の戦いでも出る文なので、雨は書かない（${o}）`);
    if (o.includes('冷た')) errors.push(`${where}: 感染者は熱があるので「冷たい」と書かない（${o}）`);
  } else if (Array.isArray(o)) {
    if (!o.length) errors.push(`${where}: 文が1つもない`);
    for (const x of o) checkNarration(x, where, vars, errors);
  } else for (const [k, v] of Object.entries(o)) checkNarration(v, `${where}.${k}`, vars, errors);
}

/**
 * エコーズの台詞（GDD 13.3）：漢字とカタカナだけ。正しく応えられたとき（right）だけ、ひらがなに戻る。
 * 記号・文字化けは1つに3文字まで、長さは22文字まで（スマホで2行）。{player} は2文字と数える
 */
const SPEECH_KINDS = { meet: 1, murmur: 2, rage: 1, fall: 1, fallCalm: 1, right: 1 };
const SPEECH_OPTIONAL = ['hurt', 'wrong'];
function checkSpeech(e, errors) {
  const sp = e.echo?.speech;
  if (!sp) return void errors.push(`enemy ${e.id}: 残響の台詞（echo.speech）がありません`);
  for (const [k, min] of Object.entries(SPEECH_KINDS)) if (!(sp[k]?.length >= min)) errors.push(`enemy ${e.id}: 台詞 ${k} は${min}つ以上`);
  const seen = new Set();
  for (const [k, lines] of Object.entries(sp)) {
    if (!(k in SPEECH_KINDS) && !SPEECH_OPTIONAL.includes(k)) errors.push(`enemy ${e.id}: 知らない台詞の種類 "${k}"`);
    for (const line of lines) {
      const where = `enemy ${e.id}: 台詞「${line}」`;
      const text = line.replaceAll('{player}', '名前');
      if (/[ぁ-ゖ]/.test(text) !== (k === 'right')) errors.push(`${where}は、${k === 'right' ? 'ひらがなに戻す' : 'ひらがなを使わない'}`);
      if ((text.match(/[■□※〒×#縺繧譁謇]/g) ?? []).length > 3) errors.push(`${where}の記号が多い（3文字まで）`);
      if (text.length > 22) errors.push(`${where}が長い（22文字まで）`);
      if (seen.has(line)) errors.push(`${where}が重なっている`);
      seen.add(line);
    }
  }
}

/** 舞台は1989年（GDD 13.1）。この年にまだない・当時は使わない言葉を、画面に出る文章に入れない */
const TOO_NEW = ['スマホ', 'スマートフォン', '携帯電話', 'メール', 'インターネット', 'SNS', '動画', '配信', 'カーナビ', 'ドライブレコーダー', 'LED', 'ペットボトル', 'ポイントカード', '看護師', '保育士'];
function checkEra(value, file, errors) {
  if (typeof value === 'string') {
    for (const w of TOO_NEW) if (value.includes(w)) errors.push(`${file}: 1989年に合わない言葉「${w}」：${value.slice(0, 40)}`);
  } else if (value && typeof value === 'object') for (const v of Object.values(value)) checkEra(v, file, errors);
}

const STATS = ['STR', 'AGI', 'INT', 'PER', 'WIL', 'CHA'];

export function validate(root) {
  const errors = [];
  const ids = new Map();
  const files = {};
  let count = 0;

  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.json')) {
        count++;
        const rel = relative(root, path).replaceAll('\\', '/');
        try {
          files[rel] = JSON.parse(readFileSync(path, 'utf8'));
        } catch (e) {
          errors.push(`${rel}: JSONとして読めません (${e.message})`);
        }
      }
    }
  };
  walk(root);
  if (errors.length) return { errors, count, idCount: 0 };
  for (const [file, data] of Object.entries(files)) checkEra(data, file, errors);

  const get = (rel) => {
    if (!(rel in files)) {
      errors.push(`${rel} がありません`);
      return undefined;
    }
    return files[rel];
  };

  const characters = get('characters/characters.json') ?? [];
  const items = get('items/items.json') ?? [];
  const materials = get('materials/materials.json') ?? [];
  const recipes = get('recipes/recipes.json') ?? [];
  const conditions = get('conditions/conditions.json') ?? [];
  const enemies = get('enemies/enemies.json') ?? [];
  const locFile = get('locations/locations.json') ?? { locations: [], lootPools: [] };
  const world = get('world_changes/world_changes.json') ?? { worldChanges: [], calamities: [], parts: [] };
  const endings = get('endings/endings.json') ?? [];
  const escape = get('escape/escape.json') ?? { vehicles: [], routes: [], raid: null, events: [] };
  const companions = get('companions/companions.json') ?? [];
  const voices = get('companions/voices.json') ?? {};
  const fragments = get('fragments/fragments.json') ?? [];
  const tales = get('tales/tales.json') ?? [];
  const perks = get('traits/perks.json') ?? [];
  const scars = get('traits/scars.json') ?? { scenes: [], list: [] };
  const shop = get('shop/shop.json');
  const clinic = get('clinic/clinic.json');
  const news = get('news/news.json') ?? [];
  const questFiles = Object.keys(files).filter((k) => k.startsWith('quests/')).map((k) => files[k]);
  const questEventsOf = new Map(questFiles.map((q) => [q.quest?.id, q.events ?? []]));
  const events = [
    ...Object.keys(files).filter((k) => k.startsWith('events/')).flatMap((k) => files[k]),
    ...questFiles.flatMap((q) => q.events ?? []),
    ...(escape.events ?? []),
  ];
  const quests = questFiles.map((q) => q.quest);

  const register = (list, where) => {
    for (const x of list) {
      if (!x || typeof x.id !== 'string') {
        errors.push(`${where}: idのない項目があります`);
        continue;
      }
      const key = `${where}:${x.id}`;
      if (ids.has(key)) errors.push(`${where}: id "${x.id}" が重複しています`);
      ids.set(key, true);
    }
  };
  register(characters, 'character');
  // 主人公ごとの専用の話（GDD C135）
  for (const t of tales) {
    const w = `tale ${t.id}`;
    if (!characters.some((x) => x.id === t.id)) errors.push(`${w}: 主人公がいない`);
    const rewards = [...items.filter((x) => x.id === t.rewardItem), ...escape.vehicles.filter((x) => x.id === t.rewardVehicle)];
    const ro = t.rewardRoster;
    if (ro && (!ro.name || !ro.description || !(ro.count >= 1 && ro.count <= 3) || ['yes', 'no', 'sick'].some((k) => !ro.lines?.[k] || ro.lines[k].length > 19))) errors.push(`${w}: 名簿（rewardRoster）には、名前・説明・人数（1〜3）と、様子ごとの19文字までの文が要る`);
    if (ro ? rewards.length !== 0 : rewards.length !== 1 || rewards[0].unlock !== t.id) errors.push(`${w}: ごほうびは、道具（rewardItem）・車（rewardVehicle）・名簿（rewardRoster）のどれか1つ。道具と車は、その側に unlock: "${t.id}" が要る`);
    if (!t.title || !t.rewardText) errors.push(`${w}: 題とごほうびの説明が要る`);
    if (t.steps?.length !== 3) errors.push(`${w}: 場面は3つ`);
    for (const [i, x] of (t.steps ?? []).entries()) {
      if (!locFile.locations.some((l) => l.id === x.area && l.kind === 'area')) errors.push(`${w}: ${i + 1}番目の場所がない`);
      if (x.note.split('\n').length !== 2 || x.note.split('\n').some((l) => l.length > 19)) errors.push(`${w}: ${i + 1}番目の手帳の文は、19文字×2行まで`);
      if (events.filter((e) => e.tale?.who === t.id && e.tale.step === i + 1).length !== 1) errors.push(`${w}: ${i + 1}番目の場面は1つ`);
    }
  }
  register(items, 'item');
  register(materials, 'material');
  register(recipes, 'recipe');
  register(conditions, 'condition');
  register(enemies, 'enemy');
  register(locFile.locations, 'location');
  register(locFile.lootPools, 'lootPool');
  register(world.worldChanges, 'worldChange');
  register(world.calamities, 'calamity');
  // 雨は、いつもの天気（GDD C116）
  const rain = world.rain;
  if (!rain || !rain.name || !rain.summary) errors.push('world_changes: 雨（rain）の名前と説明が必要');
  else if (![rain.noiseReduce, rain.ambushUp].every((n) => Number.isInteger(n) && n >= 0)) errors.push('world_changes: 雨の数字は0以上の整数');
  register(world.parts, 'part');
  register(endings, 'ending');
  register(events, 'event');
  register(quests, 'quest');
  register(escape.vehicles ?? [], 'vehicle');
  register(escape.routes ?? [], 'route');
  register(companions, 'companion');
  register(fragments, 'fragment');
  register(perks, 'perk');

  // 武器の重さ（P4）：攻撃のAPが決まるので、付け忘れ・書き間違いを止める
  const WEIGHTS = ['light', 'normal', 'heavy'];
  for (const it of items) {
    if (it.category === 'weapon' && !it.weapon) errors.push(`item ${it.id}: 武器なのに weapon がない`);
    if (it.weapon && !WEIGHTS.includes(it.weapon.weight)) errors.push(`item ${it.id}: 武器の重さ（weight）は ${WEIGHTS.join('/')} のどれか`);
    if (it.weapon?.strongApCut !== undefined && !(Number.isInteger(it.weapon.strongApCut) && it.weapon.strongApCut >= 1 && it.weapon.strongApCut <= 2)) errors.push(`item ${it.id}: 強攻撃のAPの減り（strongApCut）は1〜2`);
  }

  // アイテムの種類と、種類ごとの数値（P4後半⑤）
  const CATEGORIES = ['weapon', 'armor', 'accessory', 'decoy', 'throw', 'flare', 'gun', 'ammo', 'medical', 'food', 'key', 'tool', 'vehicle', 'base'];
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  for (const it of items) {
    if (!CATEGORIES.includes(it.category)) errors.push(`item ${it.id}: 知らない種類 "${it.category}"`);
    if (it.category === 'throw' && !(it.throw && int(it.throw.damage, 1, 10) && int(it.throw.noise, 0, 10))) errors.push(`item ${it.id}: 投げる物には throw（damage 1〜10、noise 0〜10）が要る`);
    if ((it.category === 'flare') !== !!it.flare || (it.flare && !int(it.flare.rounds, 1, 2))) errors.push(`item ${it.id}: 発煙筒（flare）には flare（rounds 1〜2）が要る。ほかの物には付けない`);
    if ((it.category === 'gun') !== !!it.gun) errors.push(`item ${it.id}: 銃（gun）には gun が要る。ほかの物には付けない`);
    if (it.gun && !(['shoot', 'blast'].includes(it.gun.action) && items.filter((x) => x.gun?.action === it.gun.action).length === 1 && items.some((x) => x.id === it.gun.ammo && x.category === 'ammo') && int(it.gun.noise, 0, 10) && int(it.gun.guard, 1, 20) && int(it.gun.loaded, 1, 6) && it.gun.damage)) errors.push(`item ${it.id}: gun は action（shoot・blast、道具ごとに別）・damage・accuracy・noise（0〜10）・guard（1〜20）・ammo（弾の道具）・loaded（1〜6）`);
    if (it.unlock !== undefined && !tales.some((t) => t.id === it.unlock && t.rewardItem === it.id)) errors.push(`item ${it.id}: unlock は、その道具をごほうびにする話（tales）の id`);
    if (it.category !== 'throw' && it.throw) errors.push(`item ${it.id}: throw は投げる物（throw）にだけつける`);
    // リザルトの「口にした食料・水」に足す数。付け忘れると、食べても記録に残らない（どちらにも数えない物は {}）
    if (it.dish && it.category !== 'food') errors.push(`item ${it.id}: dish は食べ物・飲み物（food）にだけつける`);
    const meal = it.use?.meal;
    if (meal && !(it.dish && meal.label && ['endure', 'ap', 'mindGuard', 'power'].includes(meal.effect) && int(meal.value, 1, 3) && (meal.smell === undefined || int(meal.smell, 1, 2)) && !it.use.hp && !it.use.mind)) errors.push(`item ${it.id}: しばらく効く料理（meal）は、dish で、名前（label）・種類（effect：endure・ap・mindGuard・power）・値1〜3・匂い（smell）1〜2。回復とはいっしょにしない`);
    if (it.use?.fear !== undefined && !(it.dish && int(it.use.fear, -5, -1))) errors.push(`item ${it.id}: 仲間の恐怖（fear）は料理だけで、-5〜-1`);
    if (it.category === 'base' && !it.base) errors.push(`item ${it.id}: 拠点のしかけには base が要る`);
    if (it.armor?.shakeBonus !== undefined && !int(it.armor.shakeBonus, 1, 3)) errors.push(`item ${it.id}: 振りほどく補正（shakeBonus）は1〜3`);
    // 珍しい武器・防具・装身具（GDD C143）
    if (it.weapon?.fuel !== undefined && !materials.some((m) => m.id === it.weapon.fuel)) errors.push(`item ${it.id}: 燃料（fuel）"${it.weapon.fuel}" という素材がない`);
    if (it.weapon?.guard !== undefined && !int(it.weapon.guard, 1, 20)) errors.push(`item ${it.id}: 動いている主に通る上限（guard）は1〜20`);
    if (it.armor?.fleePenalty !== undefined && !int(it.armor.fleePenalty, 1, 5)) errors.push(`item ${it.id}: 逃走から引く数（fleePenalty）は1〜5`);
    for (const k of ['biteReduce', 'grabResist', 'observePenalty']) if (it.accessory?.[k] !== undefined && !int(it.accessory[k], 1, 5)) errors.push(`item ${it.id}: 装身具の ${k} は1〜5`);
    if (it.use?.light !== undefined && !(int(it.use.light, 60, 720) && it.use.light % 60 === 0)) errors.push(`item ${it.id}: 明かりの時間（light）は60〜720分、60分単位`);
  }

  const has = (kind, id) => ids.has(`${kind}:${id}`);
  const ref = (kind, id, where) => {
    if (!has(kind, id)) errors.push(`${where}: ${kind} "${id}" が見つかりません`);
  };

  for (const ch of characters) {
    if (!Number.isInteger(ch.age) || ch.age < 1) errors.push(`character ${ch.id}: 年齢（age）は1以上の整数`);
    if (!/^[ァ-ヶー]+ [ァ-ヶー]+$/.test(ch.kana ?? '')) errors.push(`character ${ch.id}: フリガナ（kana）はカタカナで、姓と名の間に空白を1つ`);
    if (!Array.isArray(ch.quote) || !ch.quote.length || ch.quote.some((t) => typeof t !== 'string' || !t || t.length > 7 || /[「」|]/.test(t)) || ch.quote.join('').length > 30) errors.push(`character ${ch.id}: ひと言（quote）は改行してよい所で区切る（1つ7文字、全部で30文字まで。「」は付けない）`);
    if (typeof ch.profile !== 'string' || ch.profile.length < 80 || ch.profile.length > 200) errors.push(`character ${ch.id}: プロフィール（profile）は80〜200文字`);
    if (typeof ch.job !== 'string' || !ch.job) errors.push(`character ${ch.id}: 職業（job）がない`);
    for (const s of STATS) if (typeof ch.stats?.[s] !== 'number' || ch.stats[s] < 1 || ch.stats[s] > 10) errors.push(`character ${ch.id}: ${s} は1〜10`);
    if (!Array.isArray(ch.traitSets) || ch.traitSets.length !== 2) errors.push(`character ${ch.id}: 特性セットは2つ`);
    for (const set of ch.traitSets ?? []) {
      for (const it of set.startingItems ?? []) ref('item', it.itemId, `character ${ch.id}/${set.id}`);
      for (const m of set.startingMaterials ?? []) ref('material', m.materialId, `character ${ch.id}/${set.id}`);
      for (const e of set.effects ?? []) {
        if (e.type === 'predecoded') ref('enemy', e.enemyId, `character ${ch.id}/${set.id}`);
        if (e.type === 'recipes') for (const id of e.ids) ref('recipe', id, `character ${ch.id}/${set.id}`);
      }
    }
  }
  // 解放キャラ（GDD 14.1）：条件は記録画面で確かめられ、勝利以外でも満たせる。断片の数は用意した数以下
  for (const ch of characters) {
    if (!ch.unlock) continue;
    if (ch.unlock.type !== 'fragments') errors.push(`character ${ch.id}: 解放条件の種類は fragments`);
    if (!(ch.unlock.count >= 1 && ch.unlock.count <= fragments.length)) errors.push(`character ${ch.id}: 解放に必要な断片の数は1〜${fragments.length}`);
    if (!ch.unlock.text) errors.push(`character ${ch.id}: 解放条件の説明（text）がない`);
  }
  if (!characters.some((ch) => ch.available && !ch.unlock)) errors.push('character: 最初から選べるキャラがいない');
  // 部品ごとに選ぶ特性（GDD C128）：1周で5〜6回選ぶので、共通は16以上、キャラ専用は各キャラ6つ。効果は知っている種類だけ
  const TRAIT_TYPES = ['apBonus', 'showNoiseNumber', 'dangerSense', 'predecoded', 'extraEvents', 'mindLossReduce', 'craftTimeHalf', 'healBonus', 'noNightPenalty', 'repairHalf', 'fatigueInterval', 'recipes', 'upgradeSlots', 'biteCare', 'fearHalf', 'fragmentSense', 'trustBonus', 'fleeBonus', 'maxUp', 'noiseReduce', 'lootExtra', 'findExtra', 'decodeBonus', 'accuracyBonus', 'pushBonus', 'restBonus', 'restCure', 'talkBonus', 'firstStrike', 'cookSave', 'repairBonus', 'apCost', 'infectionSlow', 'checkBonus', 'statUp', 'stunDamage', 'weaponDamage', 'weightAp', 'steadyStrong', 'softMiss', 'firstObserve', 'observeExtra', 'answerStun', 'answerMind', 'shakeBonus', 'woundHalf', 'durabilitySave', 'medSave', 'fleeCalm', 'fleeSafe', 'askBonus', 'exploreCalm', 'encounterLess', 'firstFind', 'foresight', 'mealLonger', 'raidReduce', 'craftDouble', 'restWeapon', 'fullTrade', 'unshaken', 'escapeBonus', 'escapeFirst', 'restHalf', 'firstTurnAp', 'moveSafe', 'fearMore', 'strongDamage', 'dishHalf'];
  const ACTIONS = ['attack', 'strong', 'push', 'guard', 'decoy', 'aim', 'heal', 'shake', 'observe', 'answer', 'flee', 'talk', 'ask'];
  for (const set of characters.flatMap((ch) => ch.traitSets ?? [])) for (const e of set.effects ?? []) if (!TRAIT_TYPES.includes(e.type)) errors.push(`traitSet ${set.id}: 知らない特性の効果 "${e.type}"`);
  if (perks.filter((x) => !x.characterId).length < 16) errors.push('perk: 共通の特性は16以上');
  if (perks.filter((x) => !x.characterId && x.effects?.some((e) => ['escapeBonus', 'escapeFirst'].includes(e.type))).length < 1) errors.push('perk: 脱出に効く共通の特性がない');
  for (const ch of characters) if (perks.filter((x) => x.characterId === ch.id).length < 6) errors.push(`perk: ${ch.id} の専用の特性は6つ`);
  for (const lt of perks) {
    const w = `perk ${lt.id}`;
    if (!lt.name || !lt.description) errors.push(`${w}: name と description が必要`);
    const learn = String(lt.learn ?? '').split('\n');
    if (!lt.learn || learn.length > 4 || learn.some((l) => l.length > 19)) errors.push(`${w}: 身につけた時の文（learn）は19文字×4行まで`);
    if (lt.characterId) ref('character', lt.characterId, w);
    if (!Array.isArray(lt.effects) || lt.effects.length === 0) errors.push(`${w}: 効果がない`);
    for (const e of lt.effects ?? []) {
      if (!TRAIT_TYPES.includes(e.type)) errors.push(`${w}: 知らない特性の効果 "${e.type}"`);
      if ('chance' in e && !(e.chance > 0 && e.chance <= 1)) errors.push(`${w}: chance は0より大きく1以下`);
      if (e.type === 'findExtra') {
        ref(e.kind === 'item' ? 'item' : 'material', e.id, w);
        if (e.area) ref('location', e.area, w);
      }
      if (e.type === 'accuracyBonus' || e.type === 'weaponDamage') for (const id of e.weaponIds ?? []) ref('item', id, w);
      if (e.type === 'craftDouble') for (const id of e.itemIds ?? []) ref('item', id, w);
      if (e.type === 'apCost' && !ACTIONS.includes(e.action)) errors.push(`${w}: 知らない行動 "${e.action}"`);
      if ((e.type === 'checkBonus' || e.type === 'statUp') && !STATS.includes(e.stat)) errors.push(`${w}: 知らない能力値 "${e.stat}"`);
      if (e.type === 'maxUp' && !(e.hp >= 0 && e.mind >= 0 && e.hp + e.mind > 0)) errors.push(`${w}: maxUp の値`);
    }
  }
  // 狂痕（GDD C132）：文は19文字×4行まで、よい効果と悪い効果を必ず書く。読む文は、入口3枚＋兆し2枚
  const scarText = (text, w) => {
    const rows = String(text ?? '').split('\n');
    if (!text || rows.length > 4 || rows.some((l) => l.length > 19)) errors.push(`${w}: 19文字×4行まで`);
  };
  if (scars.list.length < 3) errors.push('scar: 狂痕は3つ以上（2つ付いたあとでも選べるように）');
  if (scars.scenes.map((x) => x.at).join() !== '50,75') errors.push('scar: 場面は、絶望値50と75の2つ');
  if (!(scars.refuse?.mind < 0) || !scars.refuse?.label || !scars.refuse?.sub) errors.push('scar: 受け入れない時の文字と、精神力（マイナス）が要る');
  scarText(scars.choose, 'scar 選ぶ時の文');
  for (const x of scars.scenes) {
    if (!x.title || !(x.pages?.length >= 1 && x.pages.length <= 7)) errors.push(`scar ${x.at}: 題名と、入口の文（1〜7枚）が要る`);
    for (const p of x.pages ?? []) scarText(p.text, `scar ${x.at}`);
    scarText(x.refuse, `scar ${x.at} 受け入れない`);
  }
  for (const x of scars.list) {
    const w = `scar ${x.id}`;
    if (!/^sc_[a-z]+$/.test(x.id) || !x.name || !x.label || !x.good || !x.bad) errors.push(`${w}: id（sc_○○）・name・label・good・bad が要る`);
    scarText(x.sign, `${w} 兆し`);
    scarText(x.text, `${w} 選んだあと`);
    if (!x.effects?.length) errors.push(`${w}: 効果がない`);
    for (const e of x.effects ?? []) if (!TRAIT_TYPES.includes(e.type)) errors.push(`${w}: 知らない効果 "${e.type}"`);
  }
  for (const r of recipes) {
    for (const m of r.materials) ref('material', m.materialId, `recipe ${r.id}`);
    if (![30, 60].includes(r.minutes)) errors.push(`recipe ${r.id}: 作る時間は30分か60分`);
    if (r.kitchen ? !r.cookText || !items.find((i) => i.id === r.resultItemId)?.dish : items.find((i) => i.id === r.resultItemId)?.dish) errors.push(`recipe ${r.id}: 料理（dish）は台所のレシピ（kitchen）で、作ったときの文（cookText）が要る`);
    ref('item', r.resultItemId, `recipe ${r.id}`);
  }
  const combatText = get('text/combat.json') ?? {};
  for (const [id, style] of Object.entries(combatText.styles ?? {})) {
    ref('item', id, 'combat.json styles');
    if (!combatText.hit?.[style] || !combatText.strong?.[style]) errors.push(`combat.json: 武器の種類 ${style} の文（hit・strong）がない`);
  }
  for (const i of items) if (i.category === 'weapon' && !combatText.styles?.[i.id]) errors.push(`combat.json: 武器 ${i.id} の種類（styles）がない`);
  if (!combatText.endure?.length) errors.push('combat.json: 雑炊でこらえた時の文（endure）がない');
  checkNarration({ ...combatText, styles: undefined }, 'combat.json', ['me', 'who', 'weapon', 'item', 'enemy'], errors);
  for (const e of enemies) {
    if (e.groupChance !== undefined && !(e.groupChance > 0 && e.groupChance <= 1)) errors.push(`enemy ${e.id}: いっしょに現れる確率（groupChance）は0より大きく1以下`);
    if (e.groupChance !== undefined && e.isBoss) errors.push(`enemy ${e.id}: ボスに groupChance は使わない`);
    if (e.screamNoise !== undefined && !(Number.isInteger(e.screamNoise) && e.screamNoise >= 1 && e.screamNoise <= 3)) errors.push(`enemy ${e.id}: 叫びの騒音（screamNoise）は1〜3の整数`);
    if (typeof e.fallText !== 'string' || !e.fallText || e.fallText.length > 70) errors.push(`enemy ${e.id}: 倒れたときの描写（fallText）は1〜70字`);
    else if (e.fallText.includes('雨')) errors.push(`enemy ${e.id}: 倒れたときの描写に雨を書かない（屋内の戦いでも出る）`);
    // 二つ名：感染者は必須（呼ぶ者＝元の仲間は、本人の名前のまま）。スマホの敵の欄に入る8文字まで
    if (e.echo && !e.id.startsWith('EN15_') && !e.epithet) errors.push(`enemy ${e.id}: 二つ名（epithet）がない`);
    if (e.epithet && (e.epithet.length > 8 || enemies.some((x) => x !== e && x.epithet === e.epithet))) errors.push(`enemy ${e.id}: 二つ名は8文字まで・重複なし（${e.epithet}）`);
    // 戦闘の語り：する行動のぶんの文がそろっているか
    const n = e.narration;
    if (!n) errors.push(`enemy ${e.id}: 戦闘の語り（narration）がない`);
    else {
      checkNarration({ ...n, hints: n.hints?.filter((x) => x !== null) }, `enemy ${e.id} narration`, ['me', 'who', 'item'], errors);
      for (const p of e.contactPool) if (!n.sign?.[p.intent]?.length) errors.push(`enemy ${e.id} narration: 行動 ${p.intent} の予兆（sign）がない`);
      if (e.contactPool.some((p) => p.intent === 'knock') && !n.knock?.length) errors.push(`enemy ${e.id} narration: 叩く文（knock）がない`);
      // 主だけの文：大きな一撃の前ぶれ、深く入らない時、主の動き、手がかり（人間の主は、前ぶれだけ）
      const own = e.isBoss ? ['heavySign', ...(e.echo ? ['guarded', 'known'] : []), ...(['mending', 'double', 'growing', 'noisy'].includes(e.bossMove) ? ['move'] : [])] : [];
      for (const k of own) if (!n[k]?.length) errors.push(`enemy ${e.id} narration: 主には ${k} の文がいる`);
      // 声で悪夢を付ける敵（GDD C98）は、その語りと、精神力を削る声がいる
      if (!!e.nightmare !== !!n.nightmare?.length) errors.push(`enemy ${e.id}: 悪夢の確率（nightmare）と語り（narration.nightmare）は、両方いる`);
      if (e.nightmare && !(e.nightmare > 0 && e.nightmare < 1)) errors.push(`enemy ${e.id}: 悪夢の確率は0〜1の間`);
      if (!!e.nightmare !== (e.damageType !== 'hp')) errors.push(`enemy ${e.id}: 精神力を削る敵（damageType が mind・both）は、悪夢（nightmare）が必ずいる。ほかの敵には付けない`);
      // 戦いで負わせるけが（GDD C99）
      if (!!e.wound !== !!n.wound?.length) errors.push(`enemy ${e.id}: けが（wound）と語り（narration.wound）は、両方いる`);
      if (e.wound) {
        ref('condition', e.wound.conditionId, `enemy ${e.id} wound`);
        if (!(e.wound.chance > 0 && e.wound.chance < 1)) errors.push(`enemy ${e.id}: けがの確率は0〜1の間`);
        const can = { hit: e.contactPool.some((p) => p.intent === 'bite'), grab: e.contactPool.some((p) => p.intent === 'grab'), scream: !!e.screamNoise, heavy: !e.swarm && e.bossMove !== 'double' }[e.wound.on];
        if (!can) errors.push(`enemy ${e.id}: けがのきっかけ「${e.wound.on}」が、この敵には起きない`);
      }
      // 手を出すまで襲ってこない敵（GDD C143）は、残響があり、手を出した時の語りがいる
      if (!!e.waits !== !!n.provoked?.length) errors.push(`enemy ${e.id}: 手を出すまで襲わない（waits）と語り（narration.provoked）は、両方いる`);
      if (e.waits && (!e.echo || e.isBoss || !n.sign?.echo?.length)) errors.push(`enemy ${e.id}: waits は、残響（echo）の予兆がある、主ではない感染者だけ`);
      if (e.fleeBlock !== undefined && !(Number.isInteger(e.fleeBlock) && e.fleeBlock >= 1 && e.fleeBlock <= 6)) errors.push(`enemy ${e.id}: 逃げ道をふさぐ数（fleeBlock）は1〜6`);
      for (const k of ['heavySign', 'guarded', 'known', 'move']) if (n[k] && !own.includes(k)) errors.push(`enemy ${e.id} narration: ${k} は、この敵では使われない`);
      const ans = e.echo?.answer;
      if (ans) {
        if (n.hints?.length !== ans.options.length) errors.push(`enemy ${e.id} narration: hints は応え方（options）と同じ数`);
        for (const k of [...ans.fixed, ...ans.pool]) if (!n.hints?.[k]) errors.push(`enemy ${e.id} narration: ${k}番目の応え方の様子（hints）がない`);
        for (const k of ['answered', 'wrong', 'calm']) if (!n[k]?.length) errors.push(`enemy ${e.id} narration: ${k} がない`);
      }
    }
    for (const d of e.drop ?? []) ref('material', d.materialId, `enemy ${e.id}`);
    if (e.isBoss && e.canFlee) errors.push(`enemy ${e.id}: クエストの主からは逃走できない設定にする`);
    // 人間の敵（P4後半③）：残響はなく、説得の設定を持つ
    if (e.lineage === 'human') {
      const h = e.human;
      if (!h) errors.push(`enemy ${e.id}: 人間の敵には human（説得の設定）が必要`);
      else {
        if (!h.lines?.length) errors.push(`enemy ${e.id}: 人間の台詞（human.lines）がありません`);
        if (![7, 8, 9, 10, 11, 12, 13, 14, 15].includes(h.talkDifficulty)) errors.push(`enemy ${e.id}: 説得の目標値は7〜15`);
        if (!h.talkText || !h.talkFailText || !h.fleeText) errors.push(`enemy ${e.id}: 説得の成功・失敗と逃げる文が必要`);
        if (!(h.fleeBelow >= 0 && h.fleeBelow < 1)) errors.push(`enemy ${e.id}: 逃げ出す体力の割合（fleeBelow）は0以上1未満`);
        if (h.armor !== undefined && !(Number.isInteger(h.armor) && h.armor >= 1 && h.armor <= 2)) errors.push(`enemy ${e.id}: 守り（armor）は1〜2`);
      }
      if (e.echo) errors.push(`enemy ${e.id}: 人間の敵に残響（echo）は持たせない`);
      if (e.groupChance !== undefined || e.screamNoise !== undefined) errors.push(`enemy ${e.id}: 人間の敵に groupChance・screamNoise は使わない`);
      continue;
    }
    if (e.human) errors.push(`enemy ${e.id}: human は人間の敵（lineage human）だけ`);
    checkSpeech(e, errors);
    if (![7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].includes(e.echo?.decodeDifficulty)) errors.push(`enemy ${e.id}: 解読の目標値は7〜17（10面サイコロ）`);
    const ans = e.echo?.answer;
    if (!ans) errors.push(`enemy ${e.id}: 応え方（echo.answer）がありません`);
    else {
      const inRange = (i) => Number.isInteger(i) && i >= 0 && i < ans.options.length;
      if (ans.options.length < 3) errors.push(`enemy ${e.id}: 応え方の選択肢は3つ以上`);
      if (ans.length < 1 || ans.length > 3) errors.push(`enemy ${e.id}: 応え方の手数は1〜3`);
      if (ans.fixed.length < 1 || ans.fixed.length > ans.length) errors.push(`enemy ${e.id}: 決まった手は1手以上、手数以下`);
      if (![...ans.fixed, ...ans.pool].every(inRange)) errors.push(`enemy ${e.id}: 応え方の番号が選択肢の範囲外`);
      if (ans.pool.length < ans.length - ans.fixed.length) errors.push(`enemy ${e.id}: 1体ごとに選ぶ手の候補が足りない`);
    }
  }
  const cells = new Set();
  for (const l of locFile.locations) {
    for (const to of l.edges) {
      ref('location', to, `location ${l.id}`);
      const other = locFile.locations.find((x) => x.id === to);
      if (other && !other.edges.includes(l.id)) errors.push(`location ${l.id}: ${to} とのつながりが片道になっている`);
    }
    if (!l.map || !Number.isInteger(l.map.x) || !Number.isInteger(l.map.y) || !l.map.icon) errors.push(`location ${l.id}: 地図の位置（map）がない`);
    else {
      const cell = `${l.map.x},${l.map.y}`;
      if (cells.has(cell)) errors.push(`location ${l.id}: 地図の位置が重なっている`);
      cells.add(cell);
    }
    for (const p of l.encounterPool) ref('enemy', p.enemyId, `location ${l.id}`);
    ref('lootPool', l.lootPool, `location ${l.id}`);
    // 長くいるほど危なくなる場所（GDD C143）
    if (l.deep) {
      const d = l.deep;
      ref('lootPool', d.rarePool, `location ${l.id} deep`);
      if (!(Number.isInteger(d.finds) && d.finds >= 1 && d.finds <= 4)) errors.push(`location ${l.id}: deep.finds は1〜4`);
      if (!(d.pair?.length >= 1 && d.pair.every((p) => p >= 0 && p <= 1))) errors.push(`location ${l.id}: deep.pair は0〜1の数の並び`);
      if (!(d.signs?.length >= 1 && d.signs.every((t) => t && t.length <= 14))) errors.push(`location ${l.id}: deep.signs は1〜14字の文の並び`);
      if (!d.join) errors.push(`location ${l.id}: deep.join（影の戦いに2体目が来た時の文）が要る`);
      checkNarration(d.join, `location ${l.id} deep.join`, [], errors);
    }
  }
  for (const p of locFile.lootPools) for (const e of p.entries) ref(e.kind === 'item' ? 'item' : 'material', e.id, `lootPool ${p.id}`);

  // ---------------------------------------------------------------- イベント
  const arrivalIds = new Set(locFile.locations.flatMap((l) => (l.arrivals ?? []).map((a) => a.id)));
  const checkCondition = (cond, where) => {
    if (!cond) return;
    if (cond.type === 'hasItem') ref('item', cond.itemId, where);
    if (cond.type === 'hasMaterial') ref('material', cond.materialId, where);
    if (cond.type === 'decoded') ref('enemy', cond.enemyId, where);
    if (cond.type === 'worldChange') ref('worldChange', cond.id, where);
    if (cond.type === 'worldChanges') {
      if (!(cond.any?.length >= 2) || typeof cond.value !== 'boolean') errors.push(`${where}: worldChanges には、2つ以上の崩壊（any）と value が必要`);
      for (const id of cond.any ?? []) ref('worldChange', id, where);
    }
    if (cond.type === 'questState') {
      ref('quest', cond.questId, where);
      if (!['open', 'normal', 'special', 'cost'].includes(cond.state)) errors.push(`${where}: クエストのようす（state）は open・normal・special・cost`);
    }
    if (cond.type === 'calamity') ref('calamity', cond.id, where);
    if (cond.type === 'day' && !(Number.isInteger(cond.min) && cond.min >= 2)) errors.push(`${where}: 何日目からか（min）は2以上`);
    if (cond.type === 'period' && !(cond.is?.length && cond.is.every((x) => ['朝', '昼', '夕', '夜'].includes(x)))) errors.push(`${where}: 時間帯（is）は朝・昼・夕・夜`);
    if (cond.type === 'areaNoise' && !(cond.min >= 1 && cond.min <= 10)) errors.push(`${where}: 気配（min）は1〜10`);
    if (cond.type === 'arrived') {
      if (typeof cond.value !== 'boolean') errors.push(`${where}: arrived には value（true・false）が必要`);
      for (const id of cond.ids ?? []) if (!arrivalIds.has(id)) errors.push(`${where}: 着いた時の場面 "${id}" がありません`);
    }
    if (cond.type === 'character') ref('character', cond.id, where);
    if (cond.type === 'eventSeen') ref('event', cond.id, where);
    if (cond.type === 'barricade' && !((cond.min ?? 0) >= 0 && (cond.max ?? 3) <= 3 && (cond.min ?? 0) <= (cond.max ?? 3))) errors.push(`${where}: バリケードの段階は0〜3`);
    if (['truth', 'clue', 'clues', 'spot', 'searchLeft', 'lead'].includes(cond.type)) {
      const m = quests.find((q) => q.id === cond.questId)?.mystery;
      if (!m) errors.push(`${where}: "${cond.questId}" は謎を解く依頼ではありません`);
      else if (cond.type === 'truth' && !m.truths.some((t) => t.id === cond.id)) errors.push(`${where}: 真相 "${cond.id}" がありません`);
      else if (cond.type === 'clue' && !m.clues.some((x) => x.id === cond.id)) errors.push(`${where}: 手がかり "${cond.id}" がありません`);
      else if (cond.type === 'clues' && !(cond.any?.length && cond.any.every((id) => m.clues.some((x) => x.id === id)))) errors.push(`${where}: 手がかりの並び（any）が空か、ない手がかりが入っています`);
      else if (cond.type === 'spot' && !m.clues.some((x) => x.id === cond.id && x.spot)) errors.push(`${where}: 調べる場所 "${cond.id}" がありません`);
      else if (cond.type === 'lead' && !m.clues.some((x) => x.id === cond.id && !x.spot)) errors.push(`${where}: 行き先（lead）は、寄り道で見つかる手がかりにする`);
      if (['clue', 'clues', 'searchLeft', 'lead'].includes(cond.type) && typeof cond.value !== 'boolean') errors.push(`${where}: ${cond.type} には value（true・false）が必要`);
    }
    if (cond.type === 'companionWith' && cond.id !== undefined) ref('companion', cond.id, where);
    if (cond.type === 'hasVehicleUpgrade') {
      ref('item', cond.id, where);
      if (items.find((i) => i.id === cond.id)?.category !== 'vehicle') errors.push(`${where}: "${cond.id}" は車両強化ではありません`);
    }
  };
  // クエストの段階は、そのクエストの中で一意（setStage はイベントの属するクエストの段階を指す）
  const stageOwner = new Map();
  for (const q of quests) for (const ev of questEventsOf.get(q.id) ?? []) stageOwner.set(ev.id, q);
  const KNOWN_EFFECTS = ['despair', 'hp', 'mind', 'time', 'noise', 'item', 'material', 'loot', 'addCondition', 'removeCondition', 'decode', 'flag', 'revealHidden', 'combat', 'quest', 'loseMaterials', 'escape', 'fragment', 'recruit', 'companionBitten', 'infect', 'trust', 'fear', 'learnRecipe', 'clue', 'searchMiss', 'loseStored', 'breakBarricade', 'followed', 'farewell', 'tale'];
  const KNOWN_CONDS = ['despairRange', 'flag', 'hasItem', 'hasMaterial', 'decoded', 'trait', 'night', 'day', 'period', 'areaNoise', 'arrived', 'worldChange', 'worldChanges', 'calamity', 'hasVehicleUpgrade', 'companionWith', 'seatFree', 'infected', 'barricade', 'hidden', 'eventSeen', 'questState', 'character', 'truth', 'clue', 'clues', 'spot', 'searchLeft', 'lead'];
  const PAGE_FX = ['flash', 'noise', 'shake', 'dark', 'warp', 'blood', 'jump'];
  /** 本文の枠に、スクロールせずに入るか（スマホで幅320のスマホで1行19文字・4行まで） */
  const rowsOf = (text) => text.replaceAll('{player}', '名前').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 19)), 0);
  const INCIDENTS = [...new Set(events.flatMap((e) => (e.incident ? [e.incident] : [])))];
  const checkRows = (text, where) => {
    if (rowsOf(text) > 4) errors.push(`${where}: 長すぎる（19文字×4行まで。今は${rowsOf(text)}行）：${text.slice(0, 20)}`);
  };
  /** 場面のページ（読むだけの1枚）。絵・曲・効果音のidは tests/unit/story.test.ts で確かめる */
  const checkPages = (pages, where) => {
    if (pages === undefined) return;
    if (!Array.isArray(pages) || !pages.length) return void errors.push(`${where}: ページ（pages）は1枚以上`);
    pages.forEach((p, i) => {
      const w = `${where} ${i + 1}枚目`;
      for (const k of Object.keys(p)) if (!['text', 'if', 'art', 'illust', 'music', 'sfx', 'fx', 'next', 'thought'].includes(k)) errors.push(`${w}: ページに書けない項目 "${k}"`);
      if (typeof p.text !== 'string' || !p.text.trim()) errors.push(`${w}: 文章がない`);
      else {
        checkRows(p.text, w);
        // 心の声は（　）、書いてある字は『　』。人ごとの文は、必ず心の声にする（C74）
        const mine = (p.if ?? []).some((x) => x.type === 'character');
        if (p.thought !== undefined && p.thought !== true) errors.push(`${w}: thought は true だけ`);
        if (p.thought && !mine) errors.push(`${w}: 心の声（thought）には、だれの声か（条件 character）が必要`);
        if (mine !== !!p.thought || mine !== /^（[^（）『』]*）$/.test(p.text)) errors.push(`${w}: 主人公の心の声は、文の全体を（　）で囲み、thought: true を付ける：${p.text.slice(0, 20)}`);
      }
      for (const cond of p.if ?? []) {
        if (!KNOWN_CONDS.includes(cond.type)) errors.push(`${w}: 知らない条件 "${cond.type}"`);
        checkCondition(cond, w);
      }
      if (p.next !== undefined && (typeof p.next !== 'string' || !p.next.trim() || p.next.length > 10)) errors.push(`${w}: めくるボタン（next）は1〜10文字`);
      if (p.fx !== undefined && !PAGE_FX.includes(p.fx)) errors.push(`${w}: 知らない演出 "${p.fx}"`);
    });
  };
  // 特性を選ぶ前の1枚（部品0〜5個目）と、感染者が強くなる知らせ（1〜4個目）。19文字×4行まで
  const story = get('text/story.json') ?? {};
  // 事件ごとに、1〜3回目の場面と、ニュースの前ぶれがそろっているか（GDD C145）
  for (const id of INCIDENTS) {
    for (const n of [1, 2, 3]) if (!events.some((e) => e.incident === id && e.march === n)) errors.push(`事件 ${id}: ${n}回目の場面がない`);
    checkRows(story.safehouse?.news?.march?.[id] ?? '', `safehouse.news.march.${id}`);
  }
  // 事件に会ったあと、場所の描写に足す文は、1行だけ
  for (const l of get('text/story.json')?.march ?? []) {
    if (!l.text || l.text.length > 19) errors.push(`march: 描写に足す文は19文字まで（${l.text}）`);
    for (const x of l.if ?? []) checkCondition(x, 'march');
  }
  for (const [key, list, from, to] of [['perkCards', story.perkCards ?? [], 0, 5], ['growth', story.growth?.steps ?? [], 1, 4]]) {
    for (let n = from; n <= to; n++) if (list.filter((x) => x.parts === n).length !== 1) errors.push(`${key}: 部品${n}個の文は1つ`);
    for (const x of list) {
      const lines = String(x.text ?? '').split('\n');
      if (!x.text || lines.length > 4 || lines.some((l) => l.length > 19)) errors.push(`${key} 部品${x.parts}個: 文は19文字×4行まで`);
      if (key === 'growth' && !x.effect) errors.push(`growth 部品${x.parts}個: 変わること（effect）がない`);
    }
  }
  if (!story.growth?.title) errors.push('growth: 見出し（title）がない');
  // ヘルプ：4つの組。項目には、題名・はじめの1行・中身（箇条書きか表）がいる（GDD C148）
  const help = get('text/help.json') ?? [];
  if (help.length !== 4) errors.push('help: 組は4つ');
  for (const x of help.flatMap((g) => g.items ?? [])) {
    if (!x.id || !x.title || !x.lead || !x.body?.length) errors.push(`help ${x.id ?? x.title}: id・title・lead・body がいる`);
    for (const b of x.body ?? []) {
      if (b.list ? !b.list.length || b.list.some((r) => !r.text) : !b.table?.rows?.length || b.table.rows.some((r) => r.length !== b.table.head.length)) errors.push(`help ${x.id}: 箇条書きか表の形がおかしい`);
    }
  }
  // チュートリアル：場面のつながり、ページと説明の長さ、能力値の合計（GDD C149）
  const tut = get('tutorial/tutorial.json');
  if (!tut) errors.push('tutorial/tutorial.json がない');
  else {
    const sum = Object.values(tut.character.stats).reduce((a, b) => a + b, 0);
    if (sum !== 35) errors.push(`tutorial: 能力値の合計は35（いまは${sum}）`);
    const lesson = (text, w) => text !== undefined && (!text || text.length > 70) && errors.push(`${w}: 説明（lesson）は70文字まで`);
    for (const [k, v] of Object.entries(tut.lessons)) lesson(v, `tutorial/${k}`);
    tut.rounds.forEach((r, i) => [r.lesson, r.answered].forEach((x) => lesson(x, `tutorial ${i + 1}ターン目`)));
    for (const x of tut.steps) if (x.text) checkRows(x.text, `tutorial/${x.id}`);
    for (const id of [tut.start.eventId, tut.repairEventId]) if (!tut.events.some((e) => e.id === id)) errors.push(`tutorial: 知らない出来事 "${id}"`);
    for (const ev of tut.events) {
      const nodes = Object.keys(ev.nodes);
      const go = (id, w) => typeof id === 'string' && !id.startsWith('@') && !nodes.includes(id) && errors.push(`${w}: 知らない場面 "${id}"`);
      for (const [id, node] of Object.entries(ev.nodes)) {
        const w = `tutorial/${ev.id}/${id}`;
        checkPages(node.pages?.map(({ lesson: text, ...p }) => (lesson(text, w), p)), w);
        checkRows(node.text, w);
        lesson(node.lesson, w);
        if (!(node.choices?.length >= 1)) errors.push(`${w}: 選択肢がない`);
        for (const ch of node.choices ?? []) {
          if (!ch.label || ch.label.length > 15) errors.push(`${w}: 選択肢は15文字まで（${ch.label}）`);
          go(ch.success.next, w);
          for (const e of ch.success.effects ?? []) [e.onWin, e.onFlee].forEach((x) => go(x, w));
        }
      }
    }
  }
  // 導入：場面ごとに、読むページと時間帯。続けて読むのは9ページまで
  const pro = get('text/prologue.json') ?? {};
  const scenes = [['car', pro.car], ['short', pro.short], ...Object.entries(pro.why ?? {}).map(([k, x]) => [`why/${k}`, x])];
  for (const [k, list] of [...Object.entries(pro.stories ?? {}), ['omen', pro.omen], ['other', pro.other], ['night', pro.night]]) (list ?? []).forEach((x, i) => scenes.push([`${k}/${i}`, x]));
  for (const id of [...Object.keys(pro.stories ?? {}), ...Object.keys(pro.why ?? {})]) if (!characters.some((x) => x.id === id)) errors.push(`prologue: 知らないキャラ "${id}"`);
  for (const [k, x] of scenes) {
    const w = `prologue ${k}`;
    if (!x?.title || !['朝', '昼', '夕', '夜'].includes(x.period)) errors.push(`${w}: title と period（朝・昼・夕・夜）がいる`);
    if (!x?.pages) errors.push(`${w}: ページ（pages）がない`);
    if (x?.pages?.length > 9) errors.push(`${w}: 続けて読むのは9ページまで`);
    checkPages(x?.pages, w);
    if (x?.ask) {
      checkRows(x.ask.text, `${w} ask`);
      if (!(x.ask.choices?.length >= 2)) errors.push(`${w}: 選択肢は2つ以上`);
      for (const ch of x.ask.choices ?? []) {
        if (!ch.label || ch.label.length > 15) errors.push(`${w}: 選択肢は15文字まで（${ch.label}）`);
        checkPages(ch.pages, `${w}/${ch.label}`);
      }
    }
  }
  const usedFragments = new Set();
  const checkEffectRefs = (e, ew) => {
    if (e.type === 'fragment') {
      ref('fragment', e.id, ew);
      usedFragments.add(e.id);
    }
    if (e.type === 'recruit') ref('companion', e.companionId, ew);
    if (e.type === 'learnRecipe') ref('recipe', e.recipeId, ew);
    if (e.type === 'infect' && !(e.chance > 0 && e.chance <= 1)) errors.push(`${ew}: 感染の確率（chance）は0より大きく1以下`);
    if ((e.type === 'trust' || e.type === 'fear') && Math.abs(e.value) > 20) errors.push(`${ew}: 信頼・恐怖の変化は±20まで`);
  };

  const PART_WORDS = { battery: 'バッテリー', belt: 'ベルト', plug: 'プラグ', tire: 'タイヤ', fuel: '燃料' };
  for (const ev of events) {
    const where = `event ${ev.id}`;
    if (!ev.nodes?.[ev.entryNode]) errors.push(`${where}: 入口の場面 "${ev.entryNode}" がありません`);
    // 出る条件の欄がないと、その場所を探索した時に止まってしまう（条件がない時は、空の一覧を書く）
    if (!Array.isArray(ev.conditions)) errors.push(`${where}: conditions が無い（条件がない時は []）`);
    for (const c of ev.conditions ?? []) checkCondition(c, where);
    if (ev.boost !== undefined) {
      checkCondition(ev.boost.condition, `${where}/boost`);
      if (!(ev.boost.factor > 1 && ev.boost.factor <= 3)) errors.push(`${where}: 出やすさの倍率（boost.factor）は1より大きく3以下`);
      if (ev.kind !== 'random') errors.push(`${where}: boost はランダムイベントだけ`);
    }
    if (!['random', 'quest', 'escape', 'shade', 'call', 'raid'].includes(ev.kind)) errors.push(`${where}: 種類（kind）は random・quest・escape・shade・call・raid`);
    // 夜だけの出来事：1つの場所に1本、1周に1度（GDD C102）
    if (ev.nightOnly !== undefined) {
      if (ev.nightOnly !== true || ev.kind !== 'random') errors.push(`${where}: 夜だけの出来事（nightOnly: true）はランダムイベントだけ`);
      if (!(ev.conditions ?? []).some((c) => c.type === 'night' && c.value === true)) errors.push(`${where}: 夜だけの出来事には、夜の条件（night: true）が要る`);
      if (!has('location', ev.area) || events.some((x) => x !== ev && x.nightOnly && x.area === ev.area)) errors.push(`${where}: 夜だけの出来事は、1つの場所に1本`);
      if (ev.repeatPolicy?.maxPerRun !== 1) errors.push(`${where}: 夜だけの出来事は1周に1度だけ（maxPerRun: 1）`);
    }
    // どこでも起きる街の出来事：場所を移った時に出る。1周に1度（GDD C105）
    if (ev.onTheWay !== undefined) {
      if (ev.onTheWay !== true || ev.kind !== 'random' || ev.area !== '*' || ev.sceneId !== '*') errors.push(`${where}: 街の出来事（onTheWay: true）は、area と sceneId が '*' のランダムイベントだけ`);
      if (ev.repeatPolicy?.maxPerRun !== 1) errors.push(`${where}: 街の出来事は1周に1度だけ（maxPerRun: 1）`);
      const texts = Object.values(ev.nodes ?? {}).flatMap((n) => [...(n.pages ?? []).map((p) => p.text), n.text, ...n.choices.flatMap((ch) => [ch.success?.text, ch.failure?.text, ...Object.values(ch.mates ?? {}).flatMap((m) => [m.success, m.failure])])]);
      for (const t of texts.filter((x) => typeof x === 'string')) if (t.split('\n').length > 4 || t.split('\n').some((l) => l.length > 19)) errors.push(`${where}: 19文字×4行まで：${t.split('\n')[0]}`);
    }
    // 事件：拠点へ帰る道で、1回目から順番に会う（GDD C106・C145）
    if ((ev.march === undefined) !== (ev.incident === undefined)) errors.push(`${where}: 事件の場面には、incident（事件の名前）と march（何回目か）の両方を書く`);
    if (ev.march !== undefined) {
      if (![1, 2, 3].includes(ev.march) || ev.kind !== 'random' || ev.onTheWay) errors.push(`${where}: 事件（march: 1〜3）は、ランダムイベントだけ`);
      if (ev.repeatPolicy?.maxPerRun !== 1) errors.push(`${where}: 事件の場面は1周に1度だけ（maxPerRun: 1）`);
      const texts = Object.values(ev.nodes ?? {}).flatMap((n) => [...(n.pages ?? []).map((p) => p.text), n.text, ...n.choices.flatMap((ch) => [ch.success?.text, ch.failure?.text, ...Object.values(ch.mates ?? {}).flatMap((m) => [m.success, m.failure])])]);
      for (const t of texts.filter((x) => typeof x === 'string')) checkRows(t, where);
    }
    // 正常か感染者か分からない人（GDD C107）：はじまり（1）は場所を決めて、状態を抽選する。続き（2）はどこでも、目印で選ぶ
    if (ev.doubtExtra !== undefined && (ev.doubt !== 1 || ev.doubtExtra !== true)) errors.push(`${where}: doubtExtra は、はじまり（doubt: 1）にだけ true と書く`);
    if (ev.doubt !== undefined) {
      if (![1, 2].includes(ev.doubt) || ev.kind !== 'random' || ev.onTheWay || ev.march) errors.push(`${where}: doubt は 1（はじまり）か 2（続き）で、ランダムイベントだけ`);
      if (ev.repeatPolicy?.maxPerRun !== 1) errors.push(`${where}: doubt の場面は1周に1度だけ（maxPerRun: 1）`);
      if (ev.doubt === 1 && (!has('location', ev.area) || !ev.hiddenStateRoll)) errors.push(`${where}: はじまり（doubt: 1）には、場所と、相手の状態（hiddenStateRoll）が要る`);
      if (ev.doubt === 1 && events.some((x) => x !== ev && x.doubt === 1 && x.area === ev.area)) errors.push(`${where}: はじまり（doubt: 1）は、1つの場所に1本`);
      if (ev.doubt === 2 && (ev.area !== '*' || !(ev.conditions ?? []).some((x) => x.type === 'flag' && x.value === true))) errors.push(`${where}: 続き（doubt: 2）は、area が '*' で、目印（flag）の条件が要る`);
    }
    // 感染者のおかしな行動（GDD C109）：1つの場所に1本、1周に1度。戦いは起きない
    if (ev.odd !== undefined) {
      if (ev.odd !== true || ev.kind !== 'random' || ev.onTheWay || ev.march || ev.doubt || ev.nightOnly) errors.push(`${where}: おかしな行動（odd: true）は、ランダムイベントだけ`);
      if (!has('location', ev.area) || events.some((x) => x !== ev && x.odd && x.area === ev.area)) errors.push(`${where}: おかしな行動は、1つの場所に1本`);
      if (ev.repeatPolicy?.maxPerRun !== 1) errors.push(`${where}: おかしな行動は1周に1度だけ（maxPerRun: 1）`);
      if (Object.values(ev.nodes ?? {}).some((n) => n.choices.some((ch) => [ch.success, ch.failure].some((o) => (o?.effects ?? []).some((e) => e.type === 'combat'))))) errors.push(`${where}: おかしな行動では、戦いは起きない`);
    }
    // 主人公ごとの専用の話（GDD C135）：場所と順番は tales.json と同じ。戦いは起きない
    if (ev.tale !== undefined) {
      const step = tales.find((t) => t.id === ev.tale.who)?.steps[ev.tale.step - 1];
      if (!step) errors.push(`${where}: 話（tale）の ${ev.tale.who} の ${ev.tale.step}番目が tales.json にない`);
      else if (step.area !== ev.area) errors.push(`${where}: 場所が tales.json の ${step.area} とちがう`);
      if (ev.kind !== 'random' || ev.onTheWay || ev.march || ev.doubt || ev.odd || ev.nightOnly || ev.conditions.length) errors.push(`${where}: 専用の話は、条件のないランダムイベントだけ`);
      const outs = Object.values(ev.nodes).flatMap((n) => n.choices.flatMap((ch) => [ch.success, ch.failure])).filter((o) => o);
      const fx = outs.flatMap((o) => o.effects ?? []);
      if (fx.some((e) => e.type === 'combat')) errors.push(`${where}: 専用の話では、戦いは起きない`);
      if (!fx.some((e) => e.type === 'tale') || fx.some((e) => e.type === 'tale' && e.step !== ev.tale.step)) errors.push(`${where}: 見終わった印（tale）は、この場面の番号 ${ev.tale.step}`);
      // 判定は、その主人公にしかできない
      for (const n of Object.values(ev.nodes)) for (const ch of n.choices) if (ch.kind === 'check' && !ch.alone) errors.push(`${where}/${ch.id}: 専用の話の判定には alone: true が要る`);
      // 何度でも会える場面（maxPerRun が2以上）のほかは、どの終わり方でも先へ進む
      if (ev.repeatPolicy.maxPerRun === 1) for (const o of outs) if (!o.next && !(o.effects ?? []).some((e) => e.type === 'tale')) errors.push(`${where}: 話が先へ進まない終わり方がある：${(o.text ?? '').slice(0, 12)}`);
    }
    const isRaid = ev.kind === 'raid';
    if (isRaid !== !!ev.raid) errors.push(`${where}: 拠点の襲撃（kind: raid）には、相手と形（raid）が要る。ほかの種類には書かない`);
    if (ev.raid) {
      if (!['echo', 'human', 'owner', 'caller'].includes(ev.raid.who) || !['back', 'rest'].includes(ev.raid.when)) errors.push(`${where}: 襲撃の相手（who）は echo・human・owner・caller、形（when）は back・rest`);
      if (ev.raid.enemyId !== undefined) ref('enemy', ev.raid.enemyId, where);
      if (ev.raid.quiet !== undefined && !(ev.hiddenStateRoll?.table ?? []).some((t) => t.value === ev.raid.quiet)) errors.push(`${where}: 戦いにならない形（quiet）が、隠し状態にない`);
    }
    // 隠し状態の条件（hidden）は、その場面で抽選されるものだけ
    for (const n of Object.values(ev.nodes ?? {}))
      for (const x of [...(n.pages ?? []).flatMap((p) => p.if ?? []), ...n.choices.flatMap((ch) => ch.visibleIf ?? [])])
        if (x.type === 'hidden' && !(ev.hiddenStateRoll?.key === x.key && ev.hiddenStateRoll.table.some((t) => t.value === x.is))) errors.push(`${where}: 隠し状態 "${x.key}＝${x.is}" が抽選されません`);
    // 遭遇の前置き「影」：正体は出た時に決まり、1ランに1度。絵で正体が分からないように、ずっと同じ影の絵を出す
    if (ev.kind === 'shade') {
      if (!(ev.hiddenStateRoll?.table?.length >= 2)) errors.push(`${where}: 影には、正体（hiddenStateRoll）が2つ以上要る`);
      if (ev.repeatPolicy?.maxPerRun !== 1) errors.push(`${where}: 同じ影は1ランに1度だけ（maxPerRun: 1）`);
      if (!ev.illust?.startsWith('shade_')) errors.push(`${where}: 影の絵（illust）は shade_○○`);
      if (!has('location', ev.area)) errors.push(`${where}: 影の場所（area）は1つに決める`);
      if (ev.nodes?.[ev.entryNode]?.pages?.length !== 1) errors.push(`${where}: 影の最初の文は、ページ1枚（正体がだれでも同じ文）`);
    } else if (ev.kind === 'call') {
      // 発生の場面：活路が見つかる時に、ふだんの探索の代わりに出る。前ぶれは、見つかる前の探索で1つずつ足す
      const q = quests.find((x) => x.id === ev.questId);
      if (!q) errors.push(`${where}: 見つかるクエスト（questId）がない`);
      else if (q.area !== ev.area || q.title !== ev.title) errors.push(`${where}: 場所（area）と題名（title）は、クエスト ${q.id} と同じにする`);
      if (!/^call_[a-z]+$/.test(ev.illust ?? '')) errors.push(`${where}: 発生の絵（illust）は call_○○`);
      if (!Array.isArray(ev.omens) || ev.omens.length !== 2) errors.push(`${where}: 前ぶれ（omens）は2つ`);
      for (const [i, x] of (ev.omens ?? []).entries()) {
        checkRows(x, `${where} 前ぶれ${i + 1}`);
        if (q && [PART_WORDS[q.partId], q.title].some((w) => x.includes(w))) errors.push(`${where} 前ぶれ${i + 1}: 見つける前に出る文に、題名か部品の名前がある`);
      }
      const n = ev.nodes?.[ev.entryNode];
      if (Object.keys(ev.nodes ?? {}).length !== 1 || !n?.pages?.length || n.choices.map((ch) => ch.success?.next ?? '').join() !== '@quest,') errors.push(`${where}: 場面は1つ。選ぶのは「このまま向かう」（next: "@quest"）と「場所だけ覚えておく」`);
      // どちらを選んでも、時間と絶望値はかからない
      if (n?.choices.some((ch) => ch.kind !== 'auto' || ch.success?.effects?.length)) errors.push(`${where}: 発生の場面の選択肢に、判定と効果は付けない`);
    } else if (ev.illust !== undefined) errors.push(`${where}: ずっと出しておく挿絵（illust）は影と発生の場面だけ`);
    if (ev.kind !== 'call' && (ev.omens !== undefined || ev.questId !== undefined)) errors.push(`${where}: 前ぶれ（omens）と questId は、発生の場面だけ`);
    /** 隠し状態の値ごとの表に、過不足がないか */
    const hiddenValues = (ev.hiddenStateRoll?.table ?? []).map((x) => x.value);
    const checkHidden = (key, map, at) => {
      if (!key || key !== ev.hiddenStateRoll?.key) errors.push(`${at}: 隠し状態 "${key}" が抽選されません`);
      for (const v of hiddenValues) if (!(v in (map ?? {}))) errors.push(`${at}: 隠し状態 "${v}" のときの中身がない`);
      for (const k of Object.keys(map ?? {})) if (!hiddenValues.includes(k)) errors.push(`${at}: 知らない隠し状態 "${k}"`);
    };
    // 人を殴ってしまった結果（精神力−2・絶望値+2、GDD 11.7）には、リザルトに数えるための印（struck）が要る
    for (const n of Object.values(ev.nodes ?? {}))
      for (const ch of n.choices)
        for (const o of [ch.success, ch.failure])
          for (const [who, x] of Object.entries(o?.byHidden?.map ?? (o ? { '': o } : {}))) {
            const got = (type, value) => (x.effects ?? []).some((e) => e.type === type && e.value === value);
            const hit = ev.kind === 'shade' && who !== 'echo' && got('mind', -2) && got('despair', 2);
            if (hit !== (x.struck === true)) errors.push(`${where}/${ch.id}${who ? `・${who}` : ''}: 印（struck）は、影の場面で人を殴ってしまった結果にだけ、必ずつける`);
          }
    /** 選択の結果を、隠し状態で分かれるものは1つずつに開く */
    const spread = (label, out) => (out?.byHidden ? Object.entries(out.byHidden.map ?? {}).map(([k, x]) => [`${label}・${k}`, x]) : out ? [[label, out]] : []);
    if (ev.kind === 'quest' && !stageOwner.has(ev.id)) errors.push(`${where}: クエストのイベントがクエストのファイルにありません`);
    if (ev.kind === 'escape' && !(escape.events ?? []).includes(ev)) errors.push(`${where}: 脱出のイベントは escape/escape.json に置く`);
    if (ev.fragment !== undefined) {
      ref('fragment', ev.fragment, where);
      if (ev.kind !== 'random') errors.push(`${where}: 断片のイベント（fragment）はランダムイベントにする`);
    }
    if (ev.companion !== undefined) {
      ref('companion', ev.companion, where);
      if (ev.kind !== 'random') errors.push(`${where}: 仲間の加入イベント（companion）はランダムイベントにする`);
    }
    const evEffects = Object.values(ev.nodes ?? {}).flatMap((n) => n.choices.flatMap((ch) => [ch.success, ch.failure].flatMap((o) => spread('', o).flatMap(([, x]) => x.effects ?? []))));
    if (ev.fragment !== undefined && !evEffects.some((e) => e.type === 'fragment' && e.id === ev.fragment)) errors.push(`${where}: 断片 ${ev.fragment} を見つける選択肢がない`);
    if (ev.mood !== undefined) {
      // 仲間の様子（GDD C141）：協力しない人は、選べば必ず何かくれる。感染している人は、選択肢の見た目が「協力する」時とまったく同じ
      const base = events.find((x) => x.companion === ev.companion && x.mood === undefined);
      const looks = (x) => JSON.stringify(Object.values(x?.nodes ?? {}).flatMap((n) => n.choices.map((ch) => [ch.id, ch.label, ch.kind, ch.check, ch.lock])));
      const fights = evEffects.filter((e) => e.type === 'combat').flatMap((e) => e.enemies);
      if (!['no', 'sick'].includes(ev.mood) || !base) errors.push(`${where}: 様子（mood）は no・sick で、「協力する」時の場面がある仲間だけ`);
      if (base && (base.title !== ev.title || base.area !== ev.area)) errors.push(`${where}: 題名と場所は、「協力する」時と同じにする`);
      if (ev.mood === 'no' && (fights.length || evEffects.length === 0)) errors.push(`${where}: 協力しない人とは戦わない`);
      if (ev.mood === 'sick' && (looks(base) !== looks(ev) || fights.length !== 2 || fights.some((x) => x !== companions.find((y) => y.id === ev.companion)?.callerEnemyId))) errors.push(`${where}: 感染している時の選択肢は「協力する」時と同じ、戦う相手はその人の「呼ぶ者」`);
      if (ev.companion === 'mio' && ev.mood === 'sick') errors.push(`${where}: ミオは感染させない`);
    } else if (ev.companion !== undefined && !evEffects.some((e) => e.type === 'recruit' && e.companionId === ev.companion)) errors.push(`${where}: 仲間 ${ev.companion} が加わる選択肢がない`);
    for (const e of evEffects) if (e.type === 'recruit' && ev.companion !== e.companionId) errors.push(`${where}: 仲間が加わる効果は、その仲間の加入イベント（companion）でだけ使う`);
    const mystery = stageOwner.get(ev.id)?.mystery;
    let hasEscape = false;
    const allConds = [];
    const reach = new Set([ev.entryNode]);
    const edges = new Map();
    for (const [nodeId, node] of Object.entries(ev.nodes ?? {})) {
      const w = `${where}/${nodeId}`;
      const outs = [];
      checkPages(node.pages, w);
      if (node.illust !== undefined && (typeof node.illust !== 'string' || ev.illust !== undefined)) errors.push(`${w}: 選ぶあいだの挿絵（illust）は、ずっと出しておく挿絵のないイベントだけ`);
      const texts = typeof node.text === 'string' ? [node.text] : node.text?.cases ? [...node.text.cases.map((x) => x.text), node.text.else] : Object.values(node.text?.byHidden ? node.text.map : {});
      if (node.text?.cases) for (const x of node.text.cases) for (const y of x.if) checkCondition(y, w);
      else if (typeof node.text !== 'string') checkHidden(node.text?.byHidden, node.text?.map, w);
      if (node.pages || ev.kind === 'shade' || isRaid || ev.doubt || ev.odd || ev.tale) for (const x of texts) checkRows(x, w);
      // 選択肢は2〜3個。謎を解く依頼だけは5個まで（真相で出し分ける選択肢は、真相ごとに数える）。分かったことの整理（recap）は、出るだけなので1個でよい
      if (mystery) {
        for (const t of mystery.truths) {
          const shown = node.choices.filter((ch) => (ch.visibleIf ?? []).every((x) => x.type !== 'truth' || x.id === t.id));
          const spots = shown.filter((ch) => (ch.visibleIf ?? []).some((x) => x.type === 'spot')).length;
          const n = shown.length - spots + Math.min(spots, mystery.offerSpots);
          if (n < (nodeId === 'recap' ? 1 : 2) || n > 5) errors.push(`${w}: 選択肢は2〜5個（真相 ${t.id} のとき${n}個）`);
        }
      } else if (isRaid) {
        // 襲撃：バリケードと隠し状態で出る選択肢が変わる。どの組み合わせでも1〜5個（1個でよいのは、読み終わりのボタンだけ）
        const values = ev.hiddenStateRoll ? ev.hiddenStateRoll.table.map((t) => t.value) : [null];
        for (const v of values)
          for (let b = 0; b <= 3; b++) {
            const shown = node.choices.filter((ch) => (ch.visibleIf ?? []).every((x) => (x.type === 'hidden' ? x.is === v : x.type === 'barricade' ? b >= (x.min ?? 0) && b <= (x.max ?? 3) : x.type !== 'decoded')));
            const solo = shown.length === 1 && shown[0].kind === 'auto' && !(shown[0].success?.effects ?? []).some((e) => e.type === 'combat');
            if (!solo && shown.length < 2) errors.push(`${w}: 選択肢が足りない（隠し状態 ${v}・バリケード${b}）`);
            // 戦わずにすむ選択肢には、必ず能力判定を付ける（GDD C96）
            if (!solo) for (const ch of shown) if (ch.kind === 'auto' && !(ch.success?.effects ?? []).some((e) => e.type === 'combat')) errors.push(`${w}/${ch.id}: 戦わない選択肢には、能力判定が要る`);
          }
        if (node.choices.length > 6) errors.push(`${w}: 選択肢は6個まで`);
      // 選んだあとの続きの場面は、読み終えて受け取るだけなので1個でよい
      } else if (!((ev.doubt || ev.odd || ev.fragment || ev.tale || (ev.kind === 'random' && nodeId !== ev.entryNode && node.choices[0]?.kind === 'auto')) && node.choices.length === 1) && (node.choices.length < 2 || node.choices.length > 3)) errors.push(`${w}: 選択肢は2〜3個（今は${node.choices.length}個）`);
      if (!node.choices.some((c) => c.kind === 'auto')) errors.push(`${w}: 判定なしの選択肢が最低1つ必要`);
      for (const ch of node.choices) {
        const cw = `${w}/${ch.id}`;
        if (ch.kind === 'check') {
          if (!ch.check || !STATS.includes(ch.check.stat)) errors.push(`${cw}: 判定の能力がありません`);
          if (!ch.failure) errors.push(`${cw}: 判定ありの選択肢には失敗の結果が必要`);
          if (ch.check?.bonus && !([1, 2, 3].includes(ch.check.bonus.value) && ch.check.bonus.label && ch.check.bonus.label.length <= 12)) errors.push(`${cw}: 判定の上乗せ（bonus）は1〜3と、12文字までのわけ`);
          for (const x of ch.check?.bonus?.if ?? []) checkCondition(x, cw);
          if (ch.check && (ch.check.difficulty < 7 || ch.check.difficulty > 17)) errors.push(`${cw}: 目標値は7〜17（10面サイコロ）`);
        }
        // 仲間になるのは、判定に成功した時か、物を渡した時だけ（GDD C111）
        const joins = (o) => (o?.effects ?? []).some((e) => e.type === 'recruit');
        const pays = (ch.success?.effects ?? []).some((e) => e.type === 'material' && e.qty < 0);
        if (joins(ch.failure)) errors.push(`${cw}: 判定に失敗したら、仲間にしない`);
        if (joins(ch.success) && ch.kind !== 'check' && !(ch.kind === 'locked' && pays)) errors.push(`${cw}: 仲間になるのは、判定に成功した時か、物を渡した時だけ`);
        // 「〇〇にまかせる」（GDD C101）
        if (ch.alone !== undefined && (ch.alone !== true || ch.kind !== 'check')) errors.push(`${cw}: alone は、判定のある選択肢に true だけ`);
        for (const [id, t] of Object.entries(ch.mates ?? {})) {
          const mw = `${cw} まかせる・${id}`;
          ref('companion', id, mw);
          if (ch.kind !== 'check' || voices[id]?.stat !== ch.check?.stat) errors.push(`${mw}: まかせられるのは、その仲間の得意な能力の判定だけ`);
          if (ev.kind !== 'random' || ev.companion !== undefined) errors.push(`${mw}: まかせられるのは、ふだんの出来事だけ（活路・影・仲間の加入ではまかせない）`);
          const after = ev.odd ? ev.nodes[ch.success?.next]?.choices : undefined;
          if (ch.alone || (ch.success?.next !== undefined && !ev.incident && !(after?.length === 1 && after[0].kind === 'auto')) || ch.success?.byHidden || (ch.success?.effects ?? []).some((e) => e.type === 'combat')) errors.push(`${mw}: 続きのある選択肢は、まかせられない`);
          for (const k of ['success', 'failure']) if (typeof t?.[k] !== 'string' || !t[k]) errors.push(`${mw}: 文（${k}）がない`);
            else checkRows(t[k], mw);
        }
        if (ch.kind === 'locked') {
          if (!ch.lock?.label) errors.push(`${cw}: 鍵付きの選択肢には「［要：〇〇］」の表示が必要`);
          checkCondition(ch.lock?.condition, cw);
        }
        for (const c of ch.visibleIf ?? []) checkCondition(c, cw);
        for (const c of [...(ch.visibleIf ?? []), ...(ch.lock ? [ch.lock.condition] : [])]) allConds.push([c, cw]);
        for (const o of [ch.success, ch.failure]) if (o?.byHidden) checkHidden(o.byHidden.key, o.byHidden.map, cw);
        for (const [label, out] of [...spread('成功', ch.success), ...spread('失敗', ch.failure)]) {
          const effects = out.effects ?? [];
          // メモに残すだけの「手がかり（clue）」と、調べそこねた印は数えない
          if (effects.filter((e) => e.type !== 'time' && e.type !== 'clue' && e.type !== 'searchMiss' && e.type !== 'tale' && !((ev.march || ev.doubt) && e.type === 'flag')).length > (isRaid ? 3 : 2)) errors.push(`${cw}(${label}): 効果は${isRaid ? 3 : 2}つまで`);
          if (out.face !== undefined && (!enemies.some((x) => x.spriteId === out.face) || !out.text)) errors.push(`${cw}(${label}): 大写しの顔（face）は敵の絵のidで、文のある結果だけ`);
          if (out.illust !== undefined && (typeof out.illust !== 'string' || !out.text || ev.illust !== undefined)) errors.push(`${cw}(${label}): 結果の挿絵（illust）は、文のある結果と、ずっと出しておく挿絵のないイベントだけ`);
          if (ev.kind === 'shade' && !out.text) errors.push(`${cw}(${label}): 影の結果には文が要る`);
          if ((mystery || ev.kind === 'shade' || isRaid || ev.doubt || ev.odd || ev.tale) && out.text) checkRows(out.text, `${cw}(${label})`);
          for (const e of effects) {
            const ew = `${cw}(${label})`;
            if (!KNOWN_EFFECTS.includes(e.type)) errors.push(`${ew}: 知らない効果 "${e.type}"`);
            if (e.type === 'escape') {
              hasEscape = true;
              if (ev.kind !== 'escape') errors.push(`${ew}: 脱出（escape）は脱出のイベントでだけ使える`);
            }
            if (e.type === 'quest' && ev.kind !== 'quest') errors.push(`${ew}: クエストの効果はクエストのイベントでだけ使える`);
            if (e.type === 'quest' && e.action === 'complete') {
              const q = stageOwner.get(ev.id);
              if (!['normal', 'special', 'cost'].includes(e.ending)) errors.push(`${ew}: クエスト完了には結末（ending：normal・special・cost）が必要`);
              else if (q && !q.endings.some((x) => x.id === e.ending)) errors.push(`${ew}: クエスト ${q.id} に結末 ${e.ending} がありません`);
              if (q) (q.__usedEndings ??= new Set()).add(e.ending);
            }
            checkEffectRefs(e, ew);
            if (e.type === 'clue') {
              if (!mystery?.clues.some((x) => x.id === e.id)) errors.push(`${ew}: 手がかり "${e.id}" がありません`);
              else (mystery.__found ??= new Set()).add(e.id);
            }
            if (e.type === 'item') ref('item', e.itemId, ew);
            if (e.type === 'material') ref('material', e.materialId, ew);
            if (e.type === 'loot') ref('lootPool', e.pool, ew);
            if (e.type === 'addCondition' || e.type === 'removeCondition') ref('condition', e.conditionId, ew);
            if (e.type === 'decode') {
              ref('enemy', e.enemyId, ew);
              if (enemies.find((x) => x.id === e.enemyId)?.lineage === 'human') errors.push(`${ew}: 人間の敵は解読できない`);
            }
            if (e.type === 'combat') {
              // 'caller' は、去った仲間（呼ぶ者）。だれかは、場面を始めた時に決まる
              for (const id of e.enemies) if (!(id === 'caller' && ev.raid?.who === 'caller')) ref('enemy', id, ew);
              if (!['first', 'normal', 'ambush', 'random'].includes(e.start)) errors.push(`${ew}: 戦闘の始まり方（start）は first・normal・ambush・random`);
              if (e.edge !== undefined && !['heard', 'braced', 'sprained', 'loud', 'struck'].includes(e.edge)) errors.push(`${ew}: 知らない始まりの効果（edge） "${e.edge}"`);
              if (e.edge === 'heard' && !enemies.find((x) => x.id === e.enemies[0])?.echo) errors.push(`${ew}: 「声を聞いた」（heard）は、残響のある相手だけ`);
              // 襲撃は、バリケードと鳴子で始まり方が変わるので、3通りとも要る
              if (isRaid) for (const k of ['first', 'normal', 'ambush']) if (!e.open?.[k]) errors.push(`${ew}: 襲撃の戦闘には、登場文（open.${k}）が要る`);
              if (ev.kind === 'shade') {
                // いつもの登場文は、はじめて姿を見る文なので、影のあとでは話が食い違う。不意打ちは、防いだとき（normal）の文も要る
                for (const k of e.start === 'ambush' ? ['ambush', 'normal'] : [e.start]) if (!e.open?.[k]) errors.push(`${ew}: 影のあとの戦闘には、登場文（open.${k}）が要る`);
                if (e.enemies.length !== 1) errors.push(`${ew}: 影の相手は1体だけ`);
                if (e.enemies.some((id) => enemies.find((x) => x.id === id)?.isBoss)) errors.push(`${ew}: 影に主は出さない`);
              }
              if (e.open !== undefined) {
                for (const k of Object.keys(e.open)) if (!['first', 'normal', 'ambush'].includes(k)) errors.push(`${ew}: 知らない始まり方 "${k}"`);
                checkNarration(e.open, `${ew}.open`, ['me', 'who'], errors);
              }
              if (e.onWin) {
                if (!ev.nodes[e.onWin]) errors.push(`${ew}: 勝利後の場面 "${e.onWin}" がありません`);
                outs.push(e.onWin);
              }
            }
            if (e.type === 'quest' && e.action === 'setStage') {
              const q = stageOwner.get(ev.id);
              if (!q || !q.stages.some((st) => st.id === e.stageId)) errors.push(`${ew}: クエストの段階 "${e.stageId}" がありません`);
            }
            // 進む時間は30分か60分だけ。小さな動作では、時間を進めない（GDD C81）
            if (['loseStored', 'breakBarricade', 'farewell'].includes(e.type) && !isRaid) errors.push(`${ew}: ${e.type} は、拠点の襲撃でだけ使える`);
            if (e.type === 'time' && ![30, 60].includes(e.minutes)) errors.push(`${ew}: 進む時間は30分か60分だけ（今は${e.minutes}分）`);
            if (ev.kind === 'random' || ev.kind === 'shade' || isRaid) {
              if (e.type === 'despair' && Math.abs(e.value) > 4) errors.push(`${ew}: ランダムイベントの絶望値は±4まで`);
              if ((e.type === 'hp' || e.type === 'mind') && Math.abs(e.value) > 3) errors.push(`${ew}: 体力・精神力は±3まで`);
            }
          }
          const nexts = [];
          if (typeof out.next === 'string') nexts.push(out.next);
          else if (out.next?.cases) {
            nexts.push(...out.next.cases.map((x) => x.next), out.next.else);
            for (const x of out.next.cases) for (const cond of x.if) {
              checkCondition(cond, cw);
              allConds.push([cond, cw]);
            }
          } else if (out.next) nexts.push(...Object.values(out.next.map));
          for (const n of nexts) {
            if (n === '@quest') continue;
            if (!ev.nodes[n]) errors.push(`${cw}(${label}): 次の場面 "${n}" がありません`);
            outs.push(n);
          }
          if (out.next && typeof out.next === 'object' && !out.next.cases && ev.hiddenStateRoll?.key !== out.next.byHidden)
            errors.push(`${cw}(${label}): 隠し状態 "${out.next.byHidden}" が抽選されません`);
        }
      }
      edges.set(nodeId, outs);
    }
    // 到達可能性
    const stack = [ev.entryNode];
    while (stack.length) {
      const n = stack.pop();
      for (const m of edges.get(n) ?? []) if (!reach.has(m)) {
        reach.add(m);
        stack.push(m);
      }
    }
    for (const nodeId of Object.keys(ev.nodes ?? {})) if (!reach.has(nodeId)) errors.push(`${where}/${nodeId}: どこからもたどり着けない場面です`);
    if (ev.area !== '*' && !has('location', ev.area)) errors.push(`${where}: エリア "${ev.area}" がありません`);
    if (ev.kind === 'escape' && !hasEscape) errors.push(`${where}: 脱出のイベントに「脱出（escape）」の効果がありません`);
    for (const [c, cw] of allConds) if (c && !KNOWN_CONDS.includes(c.type)) errors.push(`${cw}: 知らない条件 "${c.type}"`);
  }

  const arrivalSeen = new Set();
  for (const l of locFile.locations) {
    for (const x of l.lines ?? []) {
      const w = `location ${l.id} の描写「${x.text}」`;
      if (!x.slot || !x.text) errors.push(`${w}: 枠（slot）と文章が必要`);
      for (const cond of x.if ?? []) {
        if (!KNOWN_CONDS.includes(cond.type)) errors.push(`${w}: 知らない条件 "${cond.type}"`);
        checkCondition(cond, w);
      }
    }
    for (const a of l.arrivals ?? []) {
      const w = `location ${l.id} の着いた時の場面 ${a.id}`;
      if (!a.id || arrivalSeen.has(a.id)) errors.push(`${w}: idがないか、重なっている`);
      arrivalSeen.add(a.id);
      checkPages(a.pages ?? [], w);
      if (!a.text) errors.push(`${w}: 結びの文（text）が必要`);
      else checkRows(a.text, w);
      for (const cond of a.if ?? []) {
        if (!KNOWN_CONDS.includes(cond.type)) errors.push(`${w}: 知らない条件 "${cond.type}"`);
        checkCondition(cond, w);
      }
    }
  }

  /** 謎を解く依頼：どの真相でも、手がかりがそろい、届けるものが手に入り、答えの選択肢がある */
  const checkMystery = (q) => {
    const m = q.mystery;
    const w = `quest ${q.id} の謎`;
    const evs = questEventsOf.get(q.id) ?? [];
    const sideIds = new Set(q.stages.flatMap((st) => st.side ?? []));
    const spots = m.clues.filter((x) => x.spot).map((x) => x.id);
    if (!(m.truths.length >= 2)) errors.push(`${w}: 真相は2つ以上`);
    if (!(m.searchLimit >= 1 && m.searchLimit < m.offerSpots && m.offerSpots <= spots.length)) errors.push(`${w}: 調べられる回数＜出す場所の数≦場所の数 にする`);
    for (const id of m.alwaysSpots) if (!spots.includes(id)) errors.push(`${w}: 必ず出す場所 "${id}" がありません`);
    if (!(m.keyDespair >= -5 && m.keyDespair <= 0)) errors.push(`${w}: 決め手の絶望値（keyDespair）は−5〜0`);
    for (const t of m.truths) {
      const tw = `${w}/${t.id}`;
      if (!(t.weight > 0)) errors.push(`${tw}: weight は0より大きく`);
      ref('item', t.itemId, tw);
      if (items.find((x) => x.id === t.itemId)?.category !== 'key') errors.push(`${tw}: 届けるものは大事な物（key）にする`);
      const st = q.stages.find((x) => x.id === t.stageId);
      if (!st || !sideIds.has(t.stageId)) errors.push(`${tw}: 届けるものの場所（stageId）は寄り道の段階にする`);
      const effectsIn = (list) => list.flatMap((e) => Object.values(e.nodes).flatMap((n) => n.choices.flatMap((ch) => [...(ch.success.effects ?? []), ...(ch.failure?.effects ?? [])])));
      if (!effectsIn(evs.filter((e) => e.id === st?.eventId)).some((e) => e.type === 'item' && e.itemId === t.itemId && e.qty > 0)) errors.push(`${tw}: 寄り道で ${t.itemId} が手に入らない`);
      if (!evs.some((e) => Object.values(e.nodes).some((n) => n.choices.some((ch) => ch.id === t.answer)))) errors.push(`${tw}: 答えの選択肢 "${t.answer}" がありません`);
      if (!m.clues.some((x) => (x.keyFor ?? []).includes(t.id))) errors.push(`${tw}: 決め手になる手がかりがない`);
    }
    for (const x of m.clues) {
      for (const t of m.truths) if (!x.texts?.[t.id]) errors.push(`${w}/${x.id}: 真相 ${t.id} のときの文がない`);
      for (const id of x.keyFor ?? []) if (!m.truths.some((t) => t.id === id)) errors.push(`${w}/${x.id}: 真相 "${id}" がありません`);
      // 調べる場面は、どこも能力判定（GDD C130）。成功なら手がかり、失敗なら1回分を使う
      if (x.spot) {
        for (const t of m.truths) if (!m.clues.some((y) => !y.spot && y.id === x.points?.[t.id])) errors.push(`${w}/${x.id}: 真相 ${t.id} のときに分かる行き先（points）がない`);
        const chs = evs.flatMap((e) => Object.values(e.nodes).flatMap((n) => n.choices)).filter((ch) => (ch.visibleIf ?? []).some((y) => y.type === 'spot' && y.id === x.id));
        const has = (o, type) => (o?.effects ?? []).some((e) => e.type === type && e.id === x.id);
        if (chs.length !== 1 || chs.some((ch) => ch.kind !== 'check' || !ch.success?.text || !has(ch.success, 'clue') || !ch.failure?.text || !has(ch.failure, 'searchMiss'))) errors.push(`${w}/${x.id}: 調べる選択肢は、判定にして、成功に clue、失敗に searchMiss と文を書く`);
      }
      if (!m.__found?.has(x.id)) errors.push(`${w}/${x.id}: 見つける場面がない`);
    }
  };
  for (const p of world.parts) {
    const own = quests.filter((q) => q.partId === p.id && !q.calamity);
    if (!own.some((q) => q.mystery) || !own.some((q) => !q.mystery)) errors.push(`part ${p.id}: 大きな依頼（mystery）と小さな依頼が、1本ずつは要る`);
  }

  // まだ見つけていない活路には、題名を出さない。手帳の文で、どんな部品がなぜそこにありそうかを知らせる（C75）
  for (const q of quests) {
    ref('part', q.partId, `quest ${q.id}`);
    if (!q.note) errors.push(`quest ${q.id}: 手帳の文（note）が必要です`);
    const word = PART_WORDS[q.partId];
    if (word && !(q.partId === 'fuel' ? ['燃料', 'ガソリン'] : [word]).some((x) => q.note?.includes(x))) errors.push(`quest ${q.id}: 手帳の文に、部品の名前「${word}」がない：${q.note}`);
    if (q.note?.includes(q.title)) errors.push(`quest ${q.id}: 手帳の文に、題名を書かない：${q.note}`);
    if (!/^『[^『』]*』$/.test(q.note ?? '') || q.note.split('\n').length > 2 || q.note.split('\n').some((l) => l.length > 18)) errors.push(`quest ${q.id}: 手帳の文は『　』で囲み、18文字×2行まで：${q.note}`);
    if (!q.noteArt || !existsSync(`assets/scenes/scene_${q.noteArt}.png`)) errors.push(`quest ${q.id}: 手帳に出す場所の絵（noteArt）がない：scene_${q.noteArt}.png`);
    if (events.filter((e) => e.kind === 'call' && e.questId === q.id).length !== 1) errors.push(`quest ${q.id}: 発生の場面（data/events/calls.json）は1つ`);
    // 絶望値は、部品を手に入れた時の−5・−3・−1だけ（engine.ts の QUEST_DESPAIR）
    if (q.endings.some((e) => e.effects?.some((x) => x.type === 'despair'))) errors.push(`quest ${q.id}: 結末に絶望値の効果は付けない`);
    const subStages = q.sub?.stages ?? [];
    const stageIds = [...q.stages, ...subStages].map((s) => s.id);
    if (new Set(stageIds).size !== stageIds.length) errors.push(`quest ${q.id}: 段階のidが重なっている`);
    for (const id of ['normal', 'special', 'cost']) {
      if (q.endings.some((e) => e.id === id) && !(q.__usedEndings ?? new Set()).has(id)) errors.push(`quest ${q.id}: 結末 ${id} にたどり着くイベントがない`);
    }
    if (q.calamity) ref('calamity', q.calamity, `quest ${q.id}`);
    for (const st of [...q.stages, ...subStages]) {
      for (const id of st.side ?? []) if (!q.stages.some((x) => x.id === id)) errors.push(`quest ${q.id}/${st.id}: 寄り道の段階 "${id}" がありません`);
      for (const cond of st.if ?? []) checkCondition(cond, `quest ${q.id}/${st.id}`);
      ref('event', st.eventId, `quest ${q.id}/${st.id}`);
      ref('location', st.area, `quest ${q.id}/${st.id}`);
    }
    // 謎を解く依頼では、寄り道がサブの代わりになる
    if (!q.mystery && !subStages.length) errors.push(`quest ${q.id}: サブクエストが必要です`);
    if (q.mystery) checkMystery(q);
    for (const id of ['normal', 'special', 'cost']) if (!q.endings.some((e) => e.id === id)) errors.push(`quest ${q.id}: 結末 ${id} がありません`);
    // 結末とルート：A（special）・B（normal）・C（cost）
    const ROUTE = { special: 'A', normal: 'B', cost: 'C' };
    for (const e of q.endings) {
      const want = ROUTE[e.id];
      if (want && e.route !== want) errors.push(`quest ${q.id}: 結末 ${e.id} は ${want}ルートにしてください`);
    }
    if (q.sub?.rewardItemId) ref('item', q.sub.rewardItemId, `quest ${q.id}`);
    for (const e of q.endings) {
      checkPages(e.epilogue, `quest ${q.id}/${e.id} の後日談`);
      if (e.epilogue) checkRows(e.text, `quest ${q.id}/${e.id}`);
      for (const x of e.effects ?? []) {
        checkEffectRefs(x, `quest ${q.id}/${e.id}`);
        if (!KNOWN_EFFECTS.includes(x.type)) errors.push(`quest ${q.id}/${e.id}: 知らない効果 "${x.type}"`);
      }
    }
  }
  // 部品の抽選の保証（GDD 9.2）：どの部品にも、災厄の型によらないクエストが1本以上
  for (const p of world.parts) {
    if (!quests.some((q) => q.partId === p.id && !q.calamity)) errors.push(`part ${p.id}: この部品を手に入れるクエストがない`);
  }

  // ---------------------------------------------------------------- 車両・脱出・拠点襲撃
  if ((escape.vehicles ?? []).filter((v) => !v.unlock).length !== 1) errors.push('escape: 始めから使える脱出車両は1台');
  for (const v of escape.vehicles ?? []) {
    if (!(v.repairTarget >= 7 && v.repairTarget <= 17)) errors.push(`vehicle ${v.id}: 修理の目標値は7〜17`);
    if (![30, 60].includes(v.repairMinutes)) errors.push(`vehicle ${v.id}: 修理の時間は30分か60分`);
    if (!v.chosen || !v.description) errors.push(`vehicle ${v.id}: 説明と、この車に決めた時の文が要る`);
    if (v.unlock !== undefined && !tales.some((t) => t.id === v.unlock && t.rewardVehicle === v.id)) errors.push(`vehicle ${v.id}: unlock は、その車をごほうびにする話（tales）の id`);
  }
  for (const r of escape.routes ?? []) {
    ref('event', r.eventId, `route ${r.id}`);
    const ev = events.find((e) => e.id === r.eventId);
    if (ev && ev.kind !== 'escape') errors.push(`route ${r.id}: 最後の危機のイベントは kind "escape"`);
    for (const id of [...r.blockedBy, ...r.dangerBy]) ref('worldChange', id, `route ${r.id}`);
    ref('enemy', r.dangerEnemy, `route ${r.id}`);
  }
  // 絶望値100未満なら、最低1つの通行可能なルートを保証する（GDD 9.7）：全部の道をふさぐ崩壊の組は、同じ周に起きない（not）
  const apart = (a, b) => [[a, b], [b, a]].some(([x, y]) => world.worldChanges.find((w) => w.id === x)?.not?.includes(y));
  const walls = (escape.routes ?? []).reduce((sets, r) => sets.flatMap((set) => r.blockedBy.map((id) => [...set, id])), [[]]);
  for (const set of walls) if (!set.some((a) => set.some((b) => a !== b && apart(a, b)))) errors.push(`escape: 崩壊 ${set.join('・')} で、通れる脱出ルートが1本もなくなる`);
  if (escape.raid) {
    for (const id of escape.raid.followers) ref('enemy', id, 'raid');
    for (const m of escape.raid.more) ref('enemy', m.enemyId, 'raid');
    for (const m of [...escape.raid.more, ...escape.raid.weightMods]) ref('worldChange', m.worldChange, 'raid');
    for (const k of ['back', 'day', 'night']) if (escape.raid.despair[k]?.length !== 4 || !(escape.raid.max[k] <= 100)) errors.push(`raid: ${k} の確率は、絶望値の4段階ぶん`);
  }
  for (const r of recipes) {
    const it = items.find((i) => i.id === r.resultItemId);
    if (it?.category === 'vehicle' && r.basic) errors.push(`recipe ${r.id}: 車両強化は基本レシピにしない`);
  }

  // 災厄（GDD C117）：名前・説明・話・効果。話は4ページまでで、挿絵は cal_○○
  const CAL_FX = ['worldChange', 'ambush', 'shopStock', 'talkLoot', 'risk', 'finds', 'condition', 'item', 'noFood', 'mate', 'despair', 'perk'];
  for (const x of world.calamities) {
    const w = `calamity ${x.id}`;
    if (x.id === 'CA01') errors.push(`${w}: CA01 は前の版の「長雨」（災厄なしとして読む）なので使わない`);
    if (!x.name || !x.summary) errors.push(`${w}: 名前と説明が必要`);
    checkPages(x.pages, w);
    if (!(x.pages?.length <= 4)) errors.push(`${w}: 話は1〜4ページ`);
    for (const p of x.pages ?? []) if (p.illust !== undefined && !/^cal_[a-z]+$/.test(p.illust)) errors.push(`${w}: 挿絵（illust）は cal_○○`);
    if (!x.effects?.mate && (x.pages ?? []).some((p) => p.text.includes('{'))) errors.push(`${w}: {name} は、仲間がいる災厄だけ`);
    for (const k of Object.keys(x.effects ?? {})) if (!CAL_FX.includes(k)) errors.push(`${w}: 知らない効果 "${k}"`);
    const e = x.effects ?? {};
    if (e.worldChange) ref('worldChange', e.worldChange, w);
    if (e.condition) ref('condition', e.condition, w);
    if (e.item) ref('item', e.item, w);
    for (const k of ['risk', 'finds']) if (e[k]) ref('location', e[k].area, w);
  }

  // 崩壊で見つかりにくくなる物（lootScarce）は、素材かアイテム
  for (const w of world.worldChanges) {
    if (w.despairDelta !== undefined) errors.push(`${w.id}: 街の崩壊では絶望値を動かさない`);
    if (!/^fall_[a-z]+$/.test(w.illust ?? '')) errors.push(`${w.id}: 知らせの挿絵（illust）は fall_○○`);
    for (const id of w.not ?? []) {
      ref('worldChange', id, w.id);
      if (!world.worldChanges.find((x) => x.id === id)?.not?.includes(w.id)) errors.push(`${w.id}: 同じ周に起きない崩壊（not）は、${id} にも書く`);
      if (world.calamities.some((x) => x.effects?.worldChange === w.id)) errors.push(`${w.id}: not のある崩壊は、災厄で最初から起こさない`);
    }
    for (const id of w.effects?.lootScarce ?? []) if (!has('material', id) && !has('item', id)) errors.push(`worldChange ${w.id}: lootScarce "${id}" が見つかりません`);
  }

  // ---------------------------------------------------------------- 物々交換の店（P4）
  // 交換できる物には、すべて価値が要る（付け忘れを止める）
  for (const it of items) {
    const tradeable = !it.noTrade && it.category !== 'key' && it.category !== 'vehicle' && it.category !== 'base';
    if (tradeable && !(Number.isInteger(it.value) && it.value >= 5 && it.value <= 100)) errors.push(`item ${it.id}: 交換の価値（value、5〜100の整数）がない`);
    if (!tradeable && it.value !== undefined) errors.push(`item ${it.id}: 交換できない物に価値がついている`);
  }
  for (const m of materials) if (!(Number.isInteger(m.value) && m.value >= 5 && m.value <= 100)) errors.push(`material ${m.id}: 交換の価値（value、5〜100の整数）がない`);
  // 診療所（GDD C100）
  if (!clinic) errors.push('clinic/clinic.json がない');
  else {
    const w = 'clinic';
    ref('location', clinic.location, w);
    for (const id of clinic.pay ?? []) ref('material', id, `${w}/pay`);
    if (!(clinic.pay?.length >= 1)) errors.push(`${w}: 受け取る素材（pay）がない`);
    if (!(clinic.cost >= 1 && clinic.lateCost >= clinic.cost && clinic.despair >= 1)) errors.push(`${w}: 渡す数・絶望値`);
    for (const k of ['enter', 'care', 'infected', 'leave', 'leaveEmpty']) if (!clinic.texts?.[k]) errors.push(`${w}: texts.${k} がない`);
    if (clinic.waiting?.length !== clinic.after?.length) errors.push(`${w}: waiting と after の数が合わない`);
    for (const x of conditions) if (!clinic.cures?.[x.id]) errors.push(`${w}: 「${x.name}」の治療の文（cures.${x.id}）がない`);
    for (const id of Object.keys(clinic.cures ?? {})) ref('condition', id, `${w}/cures`);
    for (const t of [...Object.values(clinic.texts ?? {}), ...(clinic.waiting ?? []), ...(clinic.after ?? []), ...Object.values(clinic.cures ?? {})])
      for (const l of t.split('\n')) if (l.length > 19) errors.push(`${w}: 1行は19文字まで「${l}」`);
  }
  // 街のニュース：どの段階にも、停電の前とあとの話がある（1段階目は停電の前だけ）。19文字×4行、めくるボタンは10文字まで
  register(news, 'news');
  if (!news.length) errors.push('news/news.json がない');
  for (const n of news) {
    const w = `news ${n.id}`;
    if (!(Number.isInteger(n.stage) && n.stage >= 1 && n.stage <= 7) || !n.title || !n.aim) errors.push(`${w}: 段階（1〜7）・題・ねらい`);
    if (n.when !== undefined && !['lit', 'dark'].includes(n.when)) errors.push(`${w}: when は lit か dark`);
    for (const id of n.not ?? []) ref('news', id, `${w}/not`);
    if (!(n.pages?.length >= 1 && n.pages.length <= 9) || !n.pages[0].view) errors.push(`${w}: ページは1〜9枚で、1枚目に view が要る`);
    for (const p of n.pages ?? []) {
      const ls = (p.text ?? '').split('\n');
      if (!p.text || ls.length > 4 || ls.some((l) => l.length > 19)) errors.push(`${w}: 19文字×4行まで：${ls[0]}`);
      if ((p.next ?? '').length > 10) errors.push(`${w}: ボタンは10文字まで：${p.next}`);
      if (p.view !== undefined && !/^(news_[a-z]+|card:[^|]{1,8}(\|[^|]{1,8})?|bars|city|tv|radio|static|room)$/.test(p.view)) errors.push(`${w}: 知らない view：${p.view}`);
    }
  }
  for (let st = 1; st <= 7; st++)
    for (const dark of st === 1 ? ['lit'] : ['lit', 'dark'])
      if (!news.some((n) => n.stage === st && !n.not && (n.when ?? dark) === dark)) errors.push(`news: 段階${st}に、${dark === 'lit' ? '停電の前' : '停電のあと'}の話がない`);
  if (!shop) errors.push('shop/shop.json がない');
  else {
    const w = 'shop';
    ref('location', shop.location, w);
    if (!(shop.buyRate > 0 && shop.buyRate < 1)) errors.push(`${w}: 引き取りの割合（buyRate）は0より大きく1より小さく`);
    if (!(shop.stockSize >= 1 && shop.stockSize <= shop.stock.length)) errors.push(`${w}: 品ぞろえの数（stockSize）が候補より多い`);
    for (const k of ['enter', 'again', 'trade', 'leave', 'sell', 'sellWanted', 'buy']) if (!shop.texts?.[k]) errors.push(`${w}: texts.${k} がない`);
    const goods = (g, where) => {
      ref(g.kind === 'item' ? 'item' : 'material', g.id, where);
      const it = g.kind === 'item' ? items.find((x) => x.id === g.id) : null;
      if (it && it.value === undefined) errors.push(`${where}: 価値のない物 "${g.id}" は品物にできない`);
    };
    for (const a of shop.ammo ?? []) if (items.find((x) => x.id === a.id)?.category !== 'ammo' || !(a.slots >= 1 && a.slots <= 3)) errors.push(`${w}: ammo は、弾の道具（id）と枠の数（slots、1〜3）`);
    for (const x of items) if (x.category === 'ammo' && !(shop.ammo ?? []).some((a) => a.id === x.id)) errors.push(`${w}: ammo に、弾「${x.id}」がない`);
    for (const g of shop.stock) {
      goods(g, `${w}/stock`);
      if (!(g.weight > 0)) errors.push(`${w}/stock ${g.id}: weight`);
    }
    if (!(shop.wanted?.length >= 1)) errors.push(`${w}: 欲しがる種類（wanted）がない`);
    for (const x of shop.wanted ?? []) {
      for (const id of x.items) ref('item', id, `${w}/wanted ${x.id}`);
      for (const id of x.materials) ref('material', id, `${w}/wanted ${x.id}`);
      if (!x.line || !x.label) errors.push(`${w}/wanted ${x.id}: 台詞・名前がない`);
    }
    for (const pm of shop.priceMods ?? []) {
      ref('worldChange', pm.worldChange, `${w}/priceMods`);
      if (!(pm.mult > 1 && pm.mult <= 3)) errors.push(`${w}/priceMods ${pm.worldChange}: 倍率は1より大きく3以下`);
      for (const id of pm.items ?? []) ref('item', id, `${w}/priceMods`);
      for (const id of pm.materials ?? []) ref('material', id, `${w}/priceMods`);
    }
  }

  // ---------------------------------------------------------------- 仲間・真相の断片・結末
  for (const id of Object.keys(voices)) ref('companion', id, `voices ${id}`);
  for (const cp of companions) {
    // 着いた時と、できごとのあとの一言（GDD C101）
    const vo = voices[cp.id];
    if (!STATS.includes(vo?.stat)) errors.push(`voices ${cp.id}: 得意な能力（stat）がない`);
    for (const k of ['success', 'failure']) {
      if (!(vo?.entrust?.[k]?.length >= 1)) errors.push(`voices ${cp.id}: まかせた時の文 entrust.${k} がない`);
      for (const t of vo?.entrust?.[k] ?? []) checkRows(t, `voices ${cp.id} entrust.${k}`);
    }
    const spots = locFile.locations.filter((l) => l.kind === 'area').map((l) => l.id);
    for (const [part, keys] of [['arrive', spots], ['after', ['success', 'failure', 'hurt', 'fight', 'night', 'blackout']]]) {
      for (const k of keys) if (!vo?.[part]?.[k]) errors.push(`voices ${cp.id}: 一言 ${part}.${k} がない`);
      for (const [k, t] of Object.entries(vo?.[part] ?? {})) {
        if (!keys.includes(k)) errors.push(`voices ${cp.id}: 知らない一言 ${part}.${k}`);
        checkRows(t, `voices ${cp.id} ${part}.${k}`);
      }
    }
    for (const [k, t] of Object.entries(vo?.march ?? {})) {
      if (!INCIDENTS.includes(k)) errors.push(`voices ${cp.id}: 知らない事件 ${k}`);
      checkRows(t, `voices ${cp.id} march.${k}`);
    }
    if (!Number.isInteger(cp.age) || cp.age < 1) errors.push(`companion ${cp.id}: 年齢（age）は1以上の整数`);
    if (cp.teachRecipe !== undefined) ref('recipe', cp.teachRecipe, `companion ${cp.id}`);
    const w = `companion ${cp.id}`;
    ref('enemy', cp.callerEnemyId, w);
    ref('item', cp.keepsakeItemId, w);
    const bf = cp.buff ?? {};
    if (!['healBonus', 'moveDespairHalf', 'foodDouble', 'apBonus', 'craftSave', 'mindLossReduce', 'checkBonus', 'decodeBonus'].includes(bf.type)) errors.push(`${w}: 知らないバフ "${bf.type}"`);
    if (bf.type === 'apBonus' && !(bf.value >= 1 && bf.value <= 2)) errors.push(`${w}: APのバフは1〜2`);
    if (bf.type === 'mindLossReduce' && !(bf.value >= 1 && bf.value <= 2 && (bf.braveValue ?? 1) <= 3)) errors.push(`${w}: 精神力のバフは1〜2（勇気の場面のあとは3まで）`);
    if (bf.type === 'checkBonus' && !(STATS.includes(bf.stat) && bf.value >= 1 && bf.value <= 2)) errors.push(`${w}: 判定のバフは能力の名前と1〜2`);
    if (bf.type === 'decodeBonus' && !(bf.value >= 1 && bf.value <= 2)) errors.push(`${w}: 解読のバフは1〜2`);
    if (!['biteCare', 'backstreet', 'soupKitchen', 'noAmbush', 'repairBonus', 'humanEventBonus', 'reroll', 'none'].includes(cp.skill?.type)) errors.push(`${w}: 知らない専用コマンド "${cp.skill?.type}"`);
    if (['repairBonus', 'humanEventBonus'].includes(cp.skill?.type) && !(cp.skill.value >= 1 && cp.skill.value <= 3)) errors.push(`${w}: 専用の力の上乗せは1〜3`);
    for (const k of ['startTrust', 'startFear', 'skillTrust']) if (!(cp[k] >= 0 && cp[k] <= 100)) errors.push(`${w}: ${k} は0〜100`);
    for (const k of ['warning', 'farewell', 'bittenFarewell', 'strayText', 'escapeLine']) if (!cp[k]) errors.push(`${w}: ${k} の台詞がない`);
    checkNarration(cp.strayText, `${w} strayText`, ['who', 'me'], errors);
    if (!(cp.short?.length >= 1)) errors.push(`${w}: 短い一言（short）がない`);
    // 戦闘で頼めること（P4）
    const rq = cp.request;
    if (!rq) {
      if (cp.skill?.type !== 'none') errors.push(`${w}: 戦闘で頼めること（request）がない（頼めないのは、専用の力のない「守る相手」だけ）`);
    } else {
      const ef = rq.effect ?? {};
      if (ef.type === 'attack' && !(ef.damage >= 1 && ef.damage <= 12)) errors.push(`${w}: 頼む攻撃のダメージは1〜12`);
      else if (ef.type === 'shout' && !(ef.stunRounds >= 1 && ef.stunRounds <= 2 && ef.noise >= 0)) errors.push(`${w}: 大声は1〜2ターン、騒音0以上`);
      else if (ef.type === 'heal' && !(ef.hp >= 1 && ef.hp <= 8)) errors.push(`${w}: 頼む手当ての回復は1〜8`);
      else if (ef.type === 'attack' && ef.noise !== undefined && !(ef.noise >= 0 && ef.noise <= 3)) errors.push(`${w}: 頼む攻撃の騒音は0〜3`);
      else if (!['attack', 'shout', 'heal', 'intimidate', 'listen'].includes(ef.type)) errors.push(`${w}: 知らない頼みごと "${ef.type}"`);
      if (!(rq.biteChance >= 0 && rq.biteChance <= 0.3)) errors.push(`${w}: 頼んだときに噛まれる確率は0〜0.3`);
      for (const k of ['label', 'short', 'successText', 'failText']) if (!rq[k]) errors.push(`${w}: request.${k} がない`);
      if (rq.short && rq.short.length > 3) errors.push(`${w}: request.short は3文字まで（ボタンで切れないように）`);
    }
    if (!(cp.talk?.length >= 5)) errors.push(`${w}: 会話は5行以上`);
    const lineIds = new Set();
    for (const l of cp.talk ?? []) {
      if (lineIds.has(l.id)) errors.push(`${w}: 会話のid "${l.id}" が重複`);
      lineIds.add(l.id);
      for (const cond of l.when ?? []) {
        checkCondition(cond, `${w}/${l.id}`);
        if (!KNOWN_CONDS.includes(cond.type)) errors.push(`${w}/${l.id}: 知らない条件 "${cond.type}"`);
      }
    }
    if (!(cp.talk ?? []).some((l) => !l.when && l.minTrust === undefined)) errors.push(`${w}: 条件のない会話が1行以上必要（最初の会話）`);
    if (!events.some((e) => e.companion === cp.id)) errors.push(`${w}: 加入イベントがない`);
  }
  for (const f of fragments) {
    if (!f.title || !f.text || !f.hint) errors.push(`fragment ${f.id}: 題・本文・ヒントが必要`);
    if (f.extra !== undefined && f.extra !== true) errors.push(`fragment ${f.id}: extra は true だけ`);
    if (!usedFragments.has(f.id)) errors.push(`fragment ${f.id}: 見つけられる場所（イベントかクエストの結末）がない`);
  }
  for (const id of ['ED01', 'ED02', 'ED03', 'ED04', 'ED05', 'ED06', 'ED07', 'ED08', 'ED08M']) if (!has('ending', id)) errors.push(`ending ${id} がない`);

  // 結末の絵（リザルト画面）：絵がまだなくても、題だけは決めておく
  for (const e of endings) {
    const w = `ending ${e.id}`;
    if (!/^ed_[a-z_]+$/.test(e.illust ?? '')) errors.push(`${w}: 結末の絵（illust）は ed_○○`);
    for (const [id, x] of Object.entries(e.characterIllust ?? {})) {
      ref('character', id, w);
      if (!e.characterText?.[id]) errors.push(`${w}: ${id} だけの絵には、${id} だけの文（characterText）が要る`);
      if (!/^ed_[a-z_]+$/.test(x)) errors.push(`${w}: キャラごとの絵（characterIllust）は ed_○○`);
    }
    // 断片が全部そろった時だけ足すページ（GDD C134）
    checkPages(e.truth, `${w} truth`);
    if (e.characterIllust && !e.closing) errors.push(`${w}: キャラごとの絵のあとで切りかえる、締めの文（closing）が要る`);
  }

  return { errors, count, idCount: ids.size };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL('../data/', import.meta.url));
  const { errors, count, idCount } = validate(root);
  if (errors.length) {
    console.error(`データ検証に失敗しました（${errors.length}件）`);
    for (const e of errors) console.error(' - ' + e);
    process.exit(1);
  }
  console.log(`データ検証OK：${count}ファイル、${idCount}件のid`);
}
