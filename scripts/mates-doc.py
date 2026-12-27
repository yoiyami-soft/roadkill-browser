#!/usr/bin/env python3
"""仲間の役割（GDD C101）と夜だけの出来事（GDD C102）の読む用の文書 docs/mates-night.md を作る。

使い方：python3 scripts/mates-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
sign = lambda v: f'＋{v}' if v > 0 else f'−{-v}'
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
CUE = {'success': '判定に成功したあと', 'failure': '判定に失敗したあと', 'hurt': 'けがをしたあと', 'fight': '感染者に勝ったあと', 'night': '夜の探索で', 'blackout': '停電の夜に'}
mates = {x['id']: x['name'] for x in load('companions/companions.json')}
voices = load('companions/voices.json')
locs = {x['id']: x['name'] for x in load('locations/locations.json')['locations'] if x['kind'] == 'area'}
mats = {x['id']: x['name'] for x in load('materials/materials.json')}
events = [e for p in sorted((ROOT / 'data/events').glob('*.json')) for e in json.loads(p.read_text('utf8'))]


def effect(e):
    t = e['type']
    if t == 'material': return f"{mats[e['materialId']]}{sign(e['qty'])}"
    if t == 'time': return f"{e['minutes']}分たつ"
    if t in ('despair', 'mind', 'hp'): return {'despair': '絶望値', 'mind': '精神力', 'hp': '体力'}[t] + sign(e['value'])
    raise ValueError(e)


def entrusted(ch):
    out = []
    for who, t in ch.get('mates', {}).items():
        out += ['', f'**{mates[who]}にまかせた：成功**', '', quote(t['success']), '', f'**{mates[who]}にまかせた：失敗**', '', quote(t['failure'])]
    return out


nights = [e for e in events if e.get('nightOnly')]
L = ['# 仲間の役割と、夜だけの出来事：全部の文章（読む用）', '',
     '- `scripts/mates-doc.py` で作る。文章を直す時は `data/companions/voices.json`・`data/events/` を直す。ネタバレがあります。',
     '- 決まりは GDD の C101・C102。夜の絵の頼み方は `docs/night-illustrations.md`。', '',
     '1. 夜だけの出来事（8本）', '2. 仲間の一言（8人×14）', '3. 「まかせる」の、いつもの文（8人×4）', '4. 「まかせる」の、その場面だけの文', '5. 恐怖で去った仲間が「呼ぶ者」になった時の文', '',
     '---', '', '# 1. 夜だけの出来事', '', '［　］はページをめくるボタン、▶は選択肢。']
for i, e in enumerate(nights, 1):
    L += ['', f"## 1.{i} {e['title']}（{locs[e['area']]}）"]
    for nid, n in e['nodes'].items():
        if nid != 'start':
            src = next(ch['label'] for ch in e['nodes']['start']['choices'] if ch['success'].get('next') == nid)
            L += ['', f'### 「{src}」のあと']
        for p in n.get('pages', []):
            L += ['', quote(p['text'])]
            if 'next' in p: L += ['', f"［{p['next']}］"]
        L += ['', quote(n['text'])]
        for ch in n['choices']:
            if ch['success'].get('next'):
                L += ['', f"### ▶ {ch['label']}（続く）"]
                continue
            chk = ch.get('check')
            L += ['', f"### ▶ {ch['label']}（{'判定：' + STAT[chk['stat']] if chk else '判定なし'}）"]
            for k, w in (('success', '成功'), ('failure', '失敗')):
                o = ch.get(k)
                if o: L += ['', f"{f'**{w}** ' if chk else ''}→ {'・'.join(effect(x) for x in o.get('effects', []))}", '', quote(o['text'])]
            L += entrusted(ch)
L += ['', '---', '', '# 2. 仲間の一言', '', '同じ一言は、1周に1回だけ。恐怖が70以上の仲間は、黙っている。']
for k, v in voices.items():
    L += ['', f'## {mates[k]}', '', '| いつ | 一言 |', '|---|---|']
    L += [f"| {locs[a]}に着いた時 | {t.replace(chr(10), '<br>')} |" for a, t in v['arrive'].items()]
    L += [f"| {CUE[a]} | {t.replace(chr(10), '<br>')} |" for a, t in v['after'].items()]
L += ['', '---', '', '# 3. 「まかせる」の、いつもの文', '',
      '4章に文がない場面で使う。成功の時は、書き出しのあとに、その場面のふつうの成功の文が続く。', '', '| 仲間 | 得意 | 成功の書き出し | 失敗 |', '|---|---|---|---|']
for k, v in voices.items():
    a, b = v['entrust']['success'], v['entrust']['failure']
    for i in range(max(len(a), len(b))):
        br = lambda x: x[i].replace('\n', '<br>') if i < len(x) else ''
        L.append(f"| {mates[k] if i == 0 else ''} | {STAT[v['stat']] if i == 0 else ''} | {br(a)} | {br(b)} |")
L += ['', '---', '', '# 4. 「まかせる」の、その場面だけの文', '', '得意な判定で、場面に合わせて書いた文。夜だけの出来事の分は1章にある。']
for e in events:
    if e.get('nightOnly'): continue
    for n in e['nodes'].values():
        for ch in n['choices']:
            if ch.get('mates'):
                L += ['', f"## {e['title']}（{locs.get(e['area'], 'どこでも')}）", '', f"▶ {ch['label']}（判定：{STAT[ch['check']['stat']]}）"] + entrusted(ch)
L += ['', '---', '', '# 5. 恐怖で去った仲間が「呼ぶ者」になった時の文', '',
      '去って12時間たつと、遭遇のたびに10%で現れる（GDD C103）。登場の文のあとに出る。{who} はその仲間、{me} は操作キャラの名前。']
for x in load('companions/companions.json'):
    L += ['', f"## {x['name']}", '', '**去った時（今までの文）**', '', quote(x['farewell']), '', '**再会した時（新しい文）**', '', quote(x['strayText'].replace('{who}', x['name']))]
(ROOT / 'docs/mates-night.md').write_text('\n'.join(L) + '\n', 'utf8')
