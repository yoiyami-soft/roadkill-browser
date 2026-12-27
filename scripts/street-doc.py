#!/usr/bin/env python3
"""どこでも起きる街の出来事（GDD C105）の、読む用の文書 docs/everywhere.md を作る。

使い方：python3 scripts/street-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
sign = lambda v: f'＋{v}' if v > 0 else f'−{-v}'
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
mates = {x['id']: x['name'] for x in load('companions/companions.json')}
mats = {x['id']: x['name'] for x in load('materials/materials.json')}
foes = {x['id']: x['name'] for x in load('enemies/enemies.json')}
fall = {x['id']: x['name'] for x in load('world_changes/world_changes.json')['worldChanges']}


def effect(e):
    t = e['type']
    if t == 'material': return f"{mats[e['materialId']]}{sign(e['qty'])}"
    if t == 'time': return f"{e['minutes']}分たつ"
    if t == 'combat': return '・'.join(foes[x] for x in e['enemies']) + 'と戦う'
    return {'despair': '絶望値', 'mind': '精神力', 'hp': '体力', 'noise': '気配'}[t] + sign(e['value'])


def when(e):
    out = []
    for q in e['conditions']:
        if q['type'] == 'night': out.append('夜' if q['value'] else '朝から夕方')
        if q['type'] == 'period': out.append('・'.join(q['is']))
        if q['type'] == 'worldChange': out.append(f"「{fall[q['id']]}」の{'あと' if q['value'] else '前'}")
    return '、'.join(out) or 'いつでも'


events = load('events/street.json')
L = ['# どこでも起きる街の出来事：全部の文章（読む用）', '',
     '- `scripts/street-doc.py` で作る。文章を直す時は `data/events/street.json` を直す。ネタバレがあります。',
     '- 場所を移った時の50%で出る（敵に会った時と、その周の最初の移動では出ない）。1周に2回まで、同じ話は1度だけ（GDD C105）。',
     '- ［　］はページをめくるボタン、▶は選択肢。', '', '| | 題 | 出る時 |', '|---|---|---|']
L += [f"| {i} | {e['title']} | {when(e)} |" for i, e in enumerate(events, 1)]
for i, e in enumerate(events, 1):
    n = e['nodes']['start']
    L += ['', '---', '', f"# {i}. {e['title']}"]
    for p in n['pages']:
        L += ['', quote(p['text'])]
        if 'next' in p: L += ['', f"［{p['next']}］"]
    L += ['', quote(n['text'])]
    for ch in n['choices']:
        chk = ch.get('check')
        note = f"判定：{STAT[chk['stat']]}" if chk else ch['lock']['label'].strip('［］') if ch.get('lock') else '判定なし'
        L += ['', f"### ▶ {ch['label']}（{note}）"]
        for k, w in (('success', '成功'), ('failure', '失敗')):
            o = ch.get(k)
            if o: L += ['', f"{f'**{w}** ' if chk else ''}→ {'・'.join(effect(x) for x in o['effects']) or '変化なし'}", '', quote(o['text'])]
        for who, t in ch.get('mates', {}).items():
            L += ['', f'**{mates[who]}にまかせた：成功**', '', quote(t['success']), '', f'**{mates[who]}にまかせた：失敗**', '', quote(t['failure'])]
(ROOT / 'docs/everywhere.md').write_text('\n'.join(L) + '\n', 'utf8')
