// 出来事の画面を、場面を指定して直接開く（確認用。公開する物には入らない）。
// 使い方は event-shots.py を見る。?ev=出来事のid&node=場面&pick=選択肢&seed=数
import '@fontsource/dotgothic16/japanese-400.css';
import '../../src/style.css';
import { CONTENT as c } from '../../src/core/content';
import { newRun, startEvent, step } from '../../src/core/engine';
import { Rng } from '../../src/core/rng';
import { mountGame } from '../../src/ui/game';

const q = new URLSearchParams(location.search);
const ev = c.events.find((e) => e.id === q.get('ev'))!;
const seed = Number(q.get('seed') ?? 3);
let s = ev.id === 'ev_shop_regular' ? newRun(c, 'miho', 'miho_a', seed) : newRun(c, 'aoi', 'aoi_b', seed);
s.phase = 'area';
s.notices = [];
if (ev.area !== 'base') s.locationId = ev.area === '*' ? 'residential' : ev.area;
s.materials = { water: 2, food: 2, cloth: 2, battery: 2 };
s.decoded.push('EN01', 'EN03', 'EN04');
startEvent({ s, c, rng: Rng.fromState(s.rng), changes: [] }, ev);
if (q.get('node')) s.event!.nodeId = q.get('node')!;
if (q.get('pick')) s = step(s, { type: 'choose', choiceId: q.get('pick')! }, c);
mountGame(document.getElementById('app')!, s, () => {}, new AbortController().signal);
