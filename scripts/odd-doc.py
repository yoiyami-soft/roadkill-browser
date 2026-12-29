#!/usr/bin/env python3
"""感染者のおかしな行動（GDD C109）の、読む用の文書 docs/odd.md を作る。

使い方：python3 scripts/odd-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
sign = lambda v: f'＋{v}' if v > 0 else f'−{-v}'
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
NODE = {'again': '失敗したあと（残りの2つから選び直す）', 'out': '男が出てきたあと', 'done': '紙をわたしたあと', 'top': '返事をしたあと', 'class': '返事をしたあと', 'close': '当たりが出たあと', 'sit': '字を読んだあと'}
mates = {x['id']: x['name'] for x in load('companions/companions.json')}
mats = {x['id']: x['name'] for x in load('materials/materials.json')}
foes = {x['id']: x['name'] for x in load('enemies/enemies.json')}
areas = {x['id']: x['name'] for x in load('locations/locations.json')['locations']}


def effect(e):
    t = e['type']
    if t == 'material': return f"{mats[e['materialId']]}{sign(e['qty'])}"
    if t == 'time': return f"{e['minutes']}分たつ"
    if t == 'loot': return '物が見つかる'
    if t == 'decode': return f"「{foes[e['enemyId']]}」の残響が分かる"
    return {'despair': '絶望値', 'mind': '精神力', 'noise': '気配'}[t] + sign(e['value'])


def when(p):
    out = [('夜' if q['value'] else '朝から夕方') if q['type'] == 'night' else f"{mates[q['id']]}を連れている時" for q in p.get('if', [])]
    return ['', f"（{'・'.join(out)}）"] if out else []


events = load('events/odd.json')
L = ['# 感染者のおかしな行動：全部の文章（読む用）', '',
     '- `scripts/odd-doc.py` で作る。文章を直す時は `data/events/odd.json` を直す。**ネタバレがあります。**',
     '- 探索で敵に会うはずの時の70%で、代わりに出る。1周に2本まで、同じ話は1度だけ（GDD C109）。戦いは起きない。',
     '- ［　］はページをめくるボタン、▶は選択肢。案と、測った結果は `docs/odd-plan.md`。', '', '| | 題 | 場所 |', '|---|---|---|']
L += [f"| {i} | {e['title']} | {areas[e['area']]} |" for i, e in enumerate(events, 1)]
for i, e in enumerate(events, 1):
    L += ['', '---', '', f"# {i}. {e['title']}（{areas[e['area']]}）"]
    for nid, n in e['nodes'].items():
        if nid != 'start': L += ['', f'## {NODE[nid]}']
        for p in n.get('pages', []):
            L += [*when(p), '', quote(p['text'])]
            if 'next' in p: L += ['', f"［{p['next']}］"]
        L += ['', quote(n['text'])]
        if nid == 'again': continue
        for ch in n['choices']:
            chk = ch.get('check')
            L += ['', f"### ▶ {ch['label']}（{f'判定：' + STAT[chk['stat']] if chk else '判定なし'}）"]
            for k, w in (('success', '成功'), ('failure', '失敗')):
                o = ch.get(k)
                if o: L += ['', f"{f'**{w}** ' if chk else ''}→ {'・'.join(effect(x) for x in o['effects']) or '変化なし'}{'（つづく）' if 'next' in o else ''}", '', quote(o['text'])]
            for who, t in ch.get('mates', {}).items():
                L += ['', f'**{mates[who]}にまかせた：成功**', '', quote(t['success']), '', f'**{mates[who]}にまかせた：失敗**', '', quote(t['failure'])]
(ROOT / 'docs/odd.md').write_text('\n'.join(L) + '\n', 'utf8')
