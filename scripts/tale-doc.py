#!/usr/bin/env python3
"""主人公ごとの専用の話（GDD C135）の、読む用の文書 docs/tales.md を作る。

使い方：python3 scripts/tale-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
sign = lambda v: f'＋{v}' if v > 0 else f'−{-v}'
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
people = {x['id']: x['name'] for x in load('characters/characters.json')}
items = {x['id']: x for x in load('items/items.json')}
areas = {x['id']: x['name'] for x in load('locations/locations.json')['locations']}
events = load('events/tales.json')
cars = {x['id']: x for x in load('escape/escape.json')['vehicles']}
materials = {x['id']: x['name'] for x in load('materials/materials.json')}


def effect(e):
    if e['type'] == 'item': return f"{items[e['itemId']]['name']}{sign(e['qty'])}"
    if e['type'] == 'material': return f"{materials[e['materialId']]}{sign(e['qty'])}"
    if e['type'] == 'tale': return 'ごほうびが解放される' if e['step'] == 3 else '続きが出るようになる'
    if e['type'] == 'flag': return '最後の判定が+2になる'
    return {'despair': '絶望値', 'mind': '精神力', 'hp': '体力'}[e['type']] + sign(e['value'])


def result(o, word):
    fx = '・'.join(effect(e) for e in o['effects']) or ('つづく' if 'next' in o else '変化なし')
    return ['', f"{f'**{word}** ' if word else ''}→ {fx}"] + (['', quote(o['text'])] if 'text' in o else [])


L = ['# 主人公ごとの専用の話：全部の文章（読む用）', '',
     '- `scripts/tale-doc.py` で作る。文章を直す時は `data/events/tales.json` を直す。**ネタバレがあります。**',
     '- その主人公の時だけ、決まった場所を探索すると、順番に出る（敵より先）。最後まで見ると、ごほうびの道具は次の周から見つかり、軽トラックと取材の名簿はすぐに使える（GDD C135・C140・C142）。',
     '- ［　］はページをめくるボタン、▶は選択肢。手帳の文は「脱出計画」に出る。']
for t in load('tales/tales.json'):
    it = t.get('rewardRoster') or (items[t['rewardItem']] if 'rewardItem' in t else cars[t['rewardVehicle']])
    L += ['', '---', '', f"# {people[t['id']]}「{t['title']}」", '', f"ごほうび：**{it['name']}**。{it['description']}{t['rewardText']}"]
    for ev in sorted((e for e in events if e['tale']['who'] == t['id']), key=lambda e: e['tale']['step']):
        L += ['', f"## 場面{ev['tale']['step']}「{ev['title']}」（{areas[ev['area']]}）", '', '手帳の文：', '', quote(t['steps'][ev['tale']['step'] - 1]['note'])]
        for nid, n in ev['nodes'].items():
            if nid != 'start': L += ['', '（つづき）']
            for p in n.get('pages', []):
                L += ['', quote(p['text'])] + (['', f"［{p['next']}］"] if 'next' in p else [])
            L += ['', quote(n['text'])]
            for ch in n['choices']:
                k = ch.get('check')
                b = k.get('bonus') if k else None
                L += ['', f"▶ **{ch['label']}**" + (f"（{STAT[k['stat']]}の判定、目標{k['difficulty']}{'。' + b['label'] + '+' + str(b['value']) + ('（その時だけ）' if 'if' in b else '') if b else ''}）" if k else '')]
                L += result(ch['success'], '成功' if k else '')
                if 'failure' in ch: L += result(ch['failure'], '失敗')
(ROOT / 'docs/tales.md').write_text('\n'.join(L) + '\n', 'utf8')
print('docs/tales.md')
