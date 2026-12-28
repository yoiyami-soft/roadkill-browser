#!/usr/bin/env python3
"""事件「行進」（GDD C106）の、読む用の文書 docs/march.md を作る。

使い方：python3 scripts/march-doc.py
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
items = {x['id']: x['name'] for x in load('items/items.json')}
people = {x['id']: x['name'] for x in load('characters/characters.json')}
story = load('text/story.json')
WHEN = {'ev_march_1': '1回目', 'ev_march_2': '2回目', 'ev_march_3': '3回目：1回目か2回目に助けていた時', 'ev_march_3b': '3回目：助けていなかった時'}
LINE = {'march_done': '終わらせたあと', 'ev_march_3': '終わらなかった時', 'ev_march_3b': None, 'ev_march_2': '2回目のあと', 'ev_march_1': '1回目のあと'}


def effect(e):
    t = e['type']
    if t == 'material': return f"{mats[e['materialId']]}{sign(e['qty'])}"
    if t == 'item': return f"{items[e['itemId']]}{sign(e['qty'])}"
    if t == 'flag': return {'march_helped': '**助けた**', 'march_done': '**終わらせた**'}[e['key']]
    return {'despair': '絶望値', 'mind': '精神力', 'noise': '気配'}[t] + sign(e['value'])


def result(o, chk, word):
    more = '（つづく）' if 'next' in o else ''
    return ['', f"{f'**{word}** ' if chk else ''}→ {'・'.join(effect(x) for x in o['effects']) or '変化なし'}{more}", '', quote(o['text'])]


events = load('events/march.json')
L = ['# 事件「行進」：全部の文章（読む用）', '',
     '- `scripts/march-doc.py` で作る。文章を直す時は `data/events/march.json` を直す。**ネタバレがあります。**',
     '- 1日目の17時から、拠点へ帰る道で会う（襲撃された時は会わない）。次に会うまで、3時間以上あく。1周に3回で終わる（GDD C106）。',
     '- ［　］はページをめくるボタン、▶は選択肢。案と、測った結果は `docs/march-plan.md`。']
for e in events:
    L += ['', '---', '', f"# {WHEN[e['id']]}「{e['title']}」"]
    for nid, n in e['nodes'].items():
        if nid != 'start': L += ['', '## 終わりの線を引けた時の、つづき']
        for p in n['pages']:
            who = [q['id'] for q in p.get('if', []) if q['type'] == 'character']
            if who: L += ['', f"（{people[who[0]]}で遊んだ時だけ）"]
            L += ['', quote(p['text'])]
            if 'next' in p: L += ['', f"［{p['next']}］"]
        L += ['', quote(n['text'])]
        for ch in n['choices']:
            chk = ch.get('check')
            note = f"判定：{STAT[chk['stat']]}" if chk else ch['lock']['label'].strip('［］') if ch.get('lock') else '判定なし'
            L += ['', f"### ▶ {ch['label']}（{note}）"] + result(ch['success'], chk, '成功')
            if 'failure' in ch: L += result(ch['failure'], chk, '失敗')
            for who, t in ch.get('mates', {}).items():
                L += ['', f'**{mates[who]}にまかせた：成功**', '', quote(t['success']), '', f'**{mates[who]}にまかせた：失敗**', '', quote(t['failure'])]
L += ['', '---', '', '# 街のほかの所', '', '## ニュースの「街の様子」（1回目に会う前に、1度だけ）', '', quote(story['safehouse']['news']['march']),
      '', '## 場所の描写に足す1行（3回に1回ほど）', '', '| いつ | 文 |', '|---|---|']
for x in story['march']:
    q = x['if'][0]
    w = LINE[q.get('key') or q['id']]
    if w: L.append(f"| {w} | {x['text']} |")
L += ['', '## 仲間の一言（いっしょに1回目に会ったあと）']
for k, v in load('companions/voices.json').items():
    if 'march' in v: L += ['', f'**{mates[k]}**', '', quote(v['march'])]
(ROOT / 'docs/march.md').write_text('\n'.join(L) + '\n', 'utf8')
