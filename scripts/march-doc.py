#!/usr/bin/env python3
"""事件の、読む用の文書を作る：「行進」（GDD C106）docs/march.md、「さがしています」（GDD C145）docs/posters.md、
「戸口の印」（GDD C146）docs/marks.md。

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
DOCS = [
    dict(id='walk', name='行進', gdd='C106', plan='march-plan', file='march', after='終わりの線を引けた時の、つづき',
         when={'ev_march_1': '1回目', 'ev_march_2': '2回目', 'ev_march_3': '3回目：1回目か2回目に助けていた時', 'ev_march_3b': '3回目：助けていなかった時'},
         line={'march_done': '終わらせたあと', 'ev_march_3': '終わらなかった時', 'ev_march_3b': None, 'ev_march_2': '2回目のあと', 'ev_march_1': '1回目のあと'}),
    dict(id='posters', name='さがしています', gdd='C145', plan='search-posters-plan', file='posters', after='つづき',
         when={'ev_posters_1': '1回目（弟の久志）', 'ev_posters_2': '2回目（兄の久雄）', 'ev_posters_3': '3回目：1回目か2回目に助けていた時', 'ev_posters_3b': '3回目：助けていなかった時'},
         line={'posters_done': '会わせたあと', 'ev_posters_3': '助けた3回目のあと', 'ev_posters_3b': '会わせられなかった時', 'ev_posters_2': '2回目のあと', 'ev_posters_1': '1回目のあと'}),
    dict(id='marks', name='戸口の印', gdd='C146', plan='door-marks-plan', file='marks', after='つづき',
         when={'ev_marks_1': '1回目', 'ev_marks_2': '2回目', 'ev_marks_3': '3回目：1回目か2回目に助けていた時', 'ev_marks_3b': '3回目：助けていなかった時'},
         line={'marks_done': '顔を見たあと', 'ev_marks_3': '助けた3回目のあと', 'ev_marks_3b': '顔を見なかった時', 'marks_helped': '1回目か2回目で助けたあと', 'ev_marks_2': '2回目のあと', 'ev_marks_1': '1回目のあと'}),
]


def effect(e):
    t = e['type']
    if t == 'material': return f"{mats[e['materialId']]}{sign(e['qty'])}"
    if t == 'item': return f"{items[e['itemId']]}{sign(e['qty'])}"
    if t == 'flag': return {'march_helped': '**助けた**', 'march_done': '**終わらせた**', 'posters_helped': '**助けた**', 'posters_done': '**会わせた**', 'marks_helped': '**助けた**', 'marks_done': '**顔を見た**'}[e['key']]
    if t == 'time': return f"{e['minutes']}分進む"
    return {'despair': '絶望値', 'mind': '精神力', 'noise': '気配'}[t] + sign(e['value'])


def result(o, chk, word):
    more = '（つづく）' if 'next' in o else ''
    return ['', f"{f'**{word}** ' if chk else ''}→ {'・'.join(effect(x) for x in o['effects']) or '変化なし'}{more}", '', quote(o['text'])]


for d in DOCS:
    events = load(f"events/{d['file']}.json")
    L = [f"# 事件「{d['name']}」：全部の文章（読む用）", '',
         f"- `scripts/march-doc.py` で作る。文章を直す時は `data/events/{d['file']}.json` を直す。**ネタバレがあります。**",
         f"- 1日目の17時から、拠点へ帰る道で会う（襲撃された時は会わない）。次に会うまで、3時間以上あく。1周に3回で終わる（GDD {d['gdd']}）。1周に出る事件は1件だけ。",
         f"- ［　］はページをめくるボタン、▶は選択肢。案と、測った結果は `docs/{d['plan']}.md`。"]
    for e in events:
        L += ['', '---', '', f"# {d['when'][e['id']]}「{e['title']}」"]
        for nid, n in e['nodes'].items():
            if nid != 'start': L += ['', f"## {d['after']}"]
            for p in n['pages']:
                who = [q['id'] for q in p.get('if', []) if q['type'] == 'character']
                flag = [q['value'] for q in p.get('if', []) if q['type'] == 'flag']
                if flag: L += ['', '（1回目で助けた時だけ）' if flag[0] else '（1回目で助けていない時だけ）']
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
    L += ['', '---', '', '# 街のほかの所', '', '## ニュースの「街の様子」（1回目に会う前に、1度だけ）', '', quote(story['safehouse']['news']['march'][d['id']]),
          '', '## 場所の描写に足す1行（3回に1回ほど）', '', '| いつ | 文 |', '|---|---|']
    for x in story['march']:
        q = x['if'][0]
        w = d['line'].get(q.get('key') or q['id'])
        if w: L.append(f"| {w} | {x['text']} |")
    L += ['', '## 仲間の一言（いっしょに1回目に会ったあと）']
    for k, v in load('companions/voices.json').items():
        if d['id'] in v.get('march', {}): L += ['', f'**{mates[k]}**', '', quote(v['march'][d['id']])]
    (ROOT / f"docs/{d['file']}.md").write_text('\n'.join(L) + '\n', 'utf8')
