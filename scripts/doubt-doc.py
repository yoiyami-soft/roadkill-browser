#!/usr/bin/env python3
"""「正常か感染者か分からない人」（GDD C107）の、読む用の文書 docs/doubt.md を作る。

使い方：python3 scripts/doubt-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
sign = lambda v: f'＋{v}' if v > 0 else f'−{-v}'
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
WHO = {'calm': 'A 動揺しているだけ', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'}
WHO_OF = {'ev_doubt_barber': {'calm': 'A 正常', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'},
          'ev_doubt_window': {'calm': 'A 二人とも正常', 'early': 'B 姉が感染の初期', 'gone': 'C 妹が感染'},
          'ev_doubt_letter': {'calm': 'A 正常', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'},
          'ev_doubt_photo': {'calm': 'A 正常', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'},
          'ev_doubt_fever': {'calm': 'A 正常', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'},
          'ev_doubt_hand': {'calm': 'A 正常', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'},
          'ev_doubt_echo': {'calm': 'A 正常', 'early': 'B 感染の初期', 'gone': 'C 襲ってこない感染者'}}
NODE = {'start': 'はじまり（1つ目を確かめる）', 'shake': '確信がゆらぐ（2つ目を確かめる）', 'decide': 'どうするか決める', 'pull': '手を引いたあと', 'water': '水を渡したあと', 'trust': '剃らせたあと', 'pay': 'お代を渡したあと', 'break': '窓を割ったあと', 'bind': '傷を縛ったあと', 'grab': '手をつかんだあと', 'wait': '終わるまで待ったあと', 'open': '中を見たあと', 'plug': '電源を抜いたあと', 'again': '測りなおしたあと', 'room': '部屋に入ったあと', 'tie': '鎖を結んだあと', 'haul': '強く引いたあと', 'dive': '門をくぐったあと', 'raise': '上げてもらったあと'}
mates = {x['id']: x['name'] for x in load('companions/companions.json')}
people = {x['id']: x['name'] for x in load('characters/characters.json')}
conds = {x['id']: x['name'] for x in load('conditions/conditions.json')}
mats = {x['id']: x['name'] for x in load('materials/materials.json')}
areas = {x['id']: x['name'] for x in load('locations/locations.json')['locations']}
events = load('events/doubt.json')
titles = {e['id'].replace('ev_', ''): e['title'] for e in events}


def effect(e):
    t = e['type']
    if t == 'material': return mats[e['materialId']] + sign(e['qty'])
    if t == 'infect': return f"感染のおそれ{round(e['chance'] * 100)}%"
    if t == 'time': return f"{e['minutes']}分たつ"
    if t == 'addCondition': return conds[e['conditionId']]
    if t == 'flag': return f"続きは「{titles[e['key']]}」" if e['key'] in titles else None
    return {'despair': '絶望値', 'mind': '精神力', 'hp': '体力'}[t] + sign(e['value'])


def result(o, word):
    if not o.get('text'): return []
    fx = '・'.join(x for x in map(effect, o['effects']) if x) or '変化なし'
    return ['', f"{f'**{word}** ' if word else ''}→ {fx}{'（つづく）' if 'next' in o else ''}", '', quote(o['text'])]


def outcome(o, word):
    if 'byHidden' not in o: return result(o, word)
    m = o['byHidden']['map']
    if len({x['text'] for x in m.values()}) == 1:
        x = m['calm']
        return ['', f"（どの状態でも同じ文）→ {'・'.join(v for v in (effect(q) for q in x['effects'] if q['type'] != 'flag') if v)}", '', quote(x['text']), ''] + [f"- {WHO[k]}：{'・'.join(v for v in (effect(q) for q in y['effects'] if q['type'] == 'flag') if v)}" for k, y in m.items()]
    return [l for k, x in m.items() for l in result(x, WHO[k] + (f'・{word}' if word else ''))]


L = ['# 正常か感染者か分からない人：全部の文章（読む用）', '',
     '- `scripts/doubt-doc.py` で作る。文章を直す時は `data/events/doubt.json` を直す。**ネタバレがあります。**',
     '- はじまりは、その場所を探索して敵に会わなかった時に出る（1周に2本まで。2本目は、1本目の続きのあと。河川・郊外の「こだま」だけは、2本に数えない）。続きは、2時間後から、場所を移った時か拠点に戻った時に出る（GDD C107）。',
     '- 相手の状態は、出会った時に決まっている。［　］はページをめくるボタン、▶は選択肢。案と、測った結果は `docs/doubt-plan.md`・`docs/doubt-barber-plan.md`・`docs/doubt-window-plan.md`・`docs/doubt-letter-plan.md`・`docs/doubt-photo-plan.md`・`docs/doubt-fever-plan.md`・`docs/doubt-hand-plan.md`・`docs/doubt-echo-plan.md`。']
for e in events:
    WHO.update(WHO_OF.get(e['id'], {}))
    L += ['', '---', '', f"# {'はじまり' if e['doubt'] == 1 else '続き'}「{e['title']}」" + (f"（{areas[e['area']]}）" if e['doubt'] == 1 else '')]
    if 'hiddenStateRoll' in e:
        n = sum(t['weight'] for t in e['hiddenStateRoll']['table'])
        L += ['', '| 状態 | 割合 |', '|---|---:|'] + [f"| {WHO[t['value']]} | {round(t['weight'] / n * 100)}% |" for t in e['hiddenStateRoll']['table']]
    for nid, n in e['nodes'].items():
        head = nid.split('_')
        if e['doubt'] == 1: L += ['', f"## {NODE[head[0]]}{f'：{WHO[head[1]]}' if len(head) > 1 else ''}"]
        for p in n.get('pages', []):
            w = [q['is'] for q in p.get('if', []) if q['type'] == 'hidden']
            if w: L += ['', f'（{WHO[w[0]]}）']
            for q in p.get('if', []):
                if q['type'] == 'character': L += ['', f"（{people[q['id']]}の時）"]
                if q['type'] == 'companionWith': L += ['', f"（{mates[q['id']]}を連れている時）"]
            L += ['', quote(p['text'])]
            if 'next' in p: L += ['', f"［{p['next']}］"]
        L += ['', quote(n['text'])]
        if nid == 'shake':
            L += ['', '（はじめに選ばなかった2つから、もう1つ選ぶ。文は同じ）']
            continue
        for ch in n['choices']:
            chk = ch.get('check')
            note = f"判定：{STAT[chk['stat']]}" if chk else ch['lock']['label'].strip('［］') if ch.get('lock') else '判定なし'
            L += ['', f"### ▶ {ch['label']}（{note}）"] + outcome(ch['success'], '成功' if chk else '')
            if 'failure' in ch: L += outcome(ch['failure'], '失敗')
            for who, t in ch.get('mates', {}).items():
                L += ['', f'**{mates[who]}にまかせた：成功**', '', quote(t['success']), '', f'**{mates[who]}にまかせた：失敗**', '', quote(t['failure'])]
(ROOT / 'docs/doubt.md').write_text('\n'.join(L) + '\n', 'utf8')
