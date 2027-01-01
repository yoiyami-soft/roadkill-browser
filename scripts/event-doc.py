#!/usr/bin/env python3
"""作り直した出来事（GDD C112）の、読む用の文書 docs/event-rewrite.md を作る。

使い方：python3 scripts/event-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load(p):
    d = json.loads((ROOT / 'data' / p).read_text('utf8'))
    return d


quote = lambda t: '\n'.join(f'> {l}  ' for l in t.replace('{player}', '〔名〕').split('\n'))
sign = lambda v: f'＋{v}' if v > 0 else f'−{-v}'
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
HIDDEN = {'shelves': '戦いのあと', 'silent': '失敗したあと', 'peek_survivor': '①妻がふさがれていた時（のぞいた）', 'open_survivor': '①妻がふさがれていた時（板をはがした）', 'peek_homecomer': '②感染した父親だった時（のぞいた）', 'open_homecomer': '②感染した父親だった時（いきなり板をはがした）', 'observed': '観察したあと', 'alive': '生きている患者だった時', 'echo': '感染した看護婦だった時（のぞいた）', 'echo_open': '感染した看護婦だった時（いきなり開けた）', 'tape': '伝言の続き', 'clear': '抜けたあと', 'beds': '伝票を読んだあと', 'truth': '本当のことを言ったあと', 'spare': '帳面に書き足したあと', 'sale': '戸を開けたあと', 'visit': '挨拶のあと', 'trade': '食べ物を渡したあと', 'brother': 'すき間をのぞいたあと'}
names = {x['id']: x['name'] for f in ('companions/companions.json', 'materials/materials.json', 'items/items.json', 'enemies/enemies.json') for x in load(f)}
conds = {x['id']: x['name'] for x in load('conditions/conditions.json')}
frags = {x['id']: x['title'] for x in load('fragments/fragments.json')}
areas = {x['id']: x['name'] for x in load('locations/locations.json')['locations']} | {'*': 'どこでも（仲間といる時）', 'base': '脱出'}
START = {'normal': '戦い', 'random': '戦い', 'ambush': '不意打ちされる', 'first': '先に攻撃できる'}


def effect(e):
    t = e['type']
    if t == 'recruit': return f"**{names[e['companionId']]}が仲間になる**"
    if t == 'material': return f"{names[e['materialId']]}{sign(e['qty'])}"
    if t == 'item': return f"{names[e['itemId']]}{sign(e['qty'])}"
    if t == 'fragment': return f"真相の断片「{frags[e['id']].strip('「」')}」"
    if t == 'combat': return f"{'・'.join(names[x] for x in e['enemies'])}と{START[e['start']]}"
    if t == 'time': return f"{e['minutes']}分たつ"
    if t == 'infect': return f"感染するかもしれない（{int(e['chance'] * 100)}%）"
    if t == 'addCondition': return conds[e['conditionId']]
    if t == 'loot': return '物が見つかる'
    if t == 'decode': return f"「{names[e['enemyId']]}」の残響が分かる"
    if t == 'learnRecipe': return '作り方を覚える'
    if t == 'revealHidden': return '中が見える'
    if t == 'companionBitten': return '仲間が噛まれる'
    if t == 'escape': return '脱出'
    if t == 'loseMaterials': return f"素材を{round(e['fraction'] * 10)}割失う"
    if t == 'followed': return 'あとをつけられる'
    return {'despair': '絶望値', 'mind': '精神力', 'noise': '気配', 'hp': '体力', 'trust': '信頼', 'fear': '恐怖'}[t] + sign(e['value'])


def pick(f, ids=None):
    d = load(f)
    return [e for e in (d if isinstance(d, list) else d['events']) if ids is None or e['id'] in ids]


GROUPS = [('脱出の最後の場面', pick('escape/escape.json', ('ev_escape_north', 'ev_escape_south'))),
          ('仲間に会う場面', [e for e in pick('events/companions.json') if e.get('companion') and not e.get('mood')]),
          ('仲間に会う場面：協力しない時', [e for e in pick('events/companions.json') if e.get('mood') == 'no']),
          ('仲間に会う場面：感染している時', [e for e in pick('events/companions.json') if e.get('mood') == 'sick']),
          ('仲間が危ない目にあう場面', pick('events/companions.json', ('ev_comp_danger',))),
          ('真相の断片', pick('events/truth.json')),
          ('病院地区の出来事', pick('events/hospital.json')),
          ('住宅街の出来事', pick('events/residential.json')),
          ('商店街の出来事', pick('events/shopping.json')),
          ('学校地区の出来事', pick('events/school.json')),
          ('駅前の出来事', pick('events/station.json')),
          ('幹線道路の出来事', pick('events/highway.json')),
          ('工業地帯の出来事', pick('events/industrial.json')),
          ('河川・郊外の出来事', pick('events/river.json')),
          ('ホームセンターの出来事', pick('events/home.json')),
          ('人間の出来事', pick('events/humans.json')),
          ('雨の日の出来事', pick('events/rain.json'))]
L = ['# 作り直した出来事：全部の文章（読む用）', '',
     '- `scripts/event-doc.py` で作る。文章を直す時は `data/` のほうを直す。**ネタバレがあります。**',
         '- ［　］はページをめくるボタン、▶は選択肢。案と、測った結果は `docs/event-review.md`。',
     '- 仲間になるのは、魅力の判定に成功した時か、物を渡した時だけ。失敗したら、その周はもう会えない（GDD C111）。',
     '- 前の周で仲間にした人は、周ごとに「協力しない」「感染している」ことがある（GDD C141）。〔名〕は主人公の名前。']
for title, evs in GROUPS:
    L += ['', '---', '', f'# {title}（{len(evs)}本）']
    for e in evs:
        L += ['', f"## {e['title']}（{areas[e['area']]}）"]
        for nid, n in e['nodes'].items():
            if nid != 'start': L += ['', f'### ◆ {HIDDEN[nid]}']
            for p in n.get('pages', []):
                L += ['', quote(p['text'])]
                if 'next' in p: L += ['', f"［{p['next']}］"]
            L += ['', quote(n['text'])]
            for ch in n['choices']:
                chk = ch.get('check')
                how = f"判定：{STAT[chk['stat']]}" if chk else ch['lock']['label'].strip('［］') if ch['kind'] == 'locked' else '判定なし'
                L += ['', f"**▶ {ch['label']}**（{how}）"]
                for k, w in (('success', '成功'), ('failure', '失敗')):
                    o = ch.get(k)
                    if not o: continue
                    L += ['', f"{f'{w} ' if chk else ''}→ {'・'.join(effect(x) for x in o.get('effects', [])) or '変化なし'}{'（つづく）' if 'next' in o else ''}"]
                    if o.get('text'): L += ['', quote(o['text'])]
(ROOT / 'docs/event-rewrite.md').write_text('\n'.join(L) + '\n', 'utf8')
