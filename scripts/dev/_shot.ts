// 出来事の画面を、場面を指定して直接開く（確認用。公開する物には入らない）。
// 使い方は event-shots.py を見る。?ev=出来事のid&node=場面&pick=選択肢&seed=数
// ほかに、?arrive=着いた時の場面のid、?fall=崩壊のid（知らせ。&at=shop なら八木質店、&at=escape なら拠点）
import '@fontsource/dotgothic16/japanese-400.css';
import '../../src/style.css';
import { CONTENT as c } from '../../src/core/content';
import { newRun, startEvent, step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { mountGame } from '../../src/ui/game';

const q = new URLSearchParams(location.search);
const ev = c.events.find((e) => e.id === q.get('ev'));
const fall = c.worldChanges.find((w) => w.id === q.get('fall'));
const seed = Number(q.get('seed') ?? 3);
let s = ev?.id === 'ev_shop_regular' ? newRun(c, 'miho', 'miho_a', seed) : newRun(c, 'aoi', 'aoi_b', seed);
s.phase = 'area';
s.notices = [];
if (ev && ev.area !== 'base') s.locationId = ev.area === '*' ? 'residential' : ev.area;
s.materials = { water: 2, food: 2, cloth: 2, battery: 2 };
s.decoded.push('EN01', 'EN03', 'EN04');
if (ev) startEvent({ s, c, rng: Rng.fromState(s.rng), changes: [] }, ev);
const arrive = q.get('arrive');
if (arrive) {
  s.locationId = c.locations.find((l) => l.arrivals?.some((a) => a.id === arrive))!.id;
  s.arriving = arrive;
}
if (fall) {
  s.worldChanges = [fall.id];
  if (q.get('at') === 'shop') {
    s.locationId = c.shop.location;
    s.shop.visited = true;
    s = step(s, { type: 'shop', action: 'enter' }, c);
  } else if (q.get('at') === 'escape') {
    s.phase = 'hub';
    s.locationId = 'base';
    s.parts = c.parts.map((p) => p.id);
    s.vehicle.repaired = true;
  } else {
    s.phase = 'notice';
    s.notices = [{ title: `街の崩壊：${fall.name}`, text: `${fall.noticeText}\n\n${fall.description}\n探索で上がる絶望値が＋3になった。`, changes: [], illust: fall.illust }];
  }
}
if (q.get('node')) s.event!.nodeId = q.get('node')!;
if (q.get('pick')) s = step(s, { type: 'choose', choiceId: q.get('pick')! }, c);
mountGame(document.getElementById('app')!, s, () => {}, new AbortController().signal);
