#!/usr/bin/env python3
"""部品ごとに選ぶ特性（GDD C128）の、読む用の文書 docs/perks.md を作る。

使い方：python3 scripts/perk-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
perks, story = load('traits/perks.json'), load('text/story.json')
L = ['# 特性：全部の一覧と文章（読む用）', '',
     '- `scripts/perk-doc.py` で作る。文章を直す時は `data/traits/perks.json`・`data/text/story.json`・`data/text/combat.json` を直す。',
     f'- 決まりは GDD の5.4（C128）、案と理由は `docs/perk-plan.md`。特性は{len(perks)}個。', '',
     '# 1. 選ぶ前の1枚', '']
for x in story['perkCards']:
    L += [f"**{'災厄「逃げ遅れた日」の始まり' if x['parts'] == 0 else str(x['parts']) + 'つ目の部品'}**", '', quote(x['text']), '']
L += [f"# 2. 感染者が強くなる知らせ（見出し「{story['growth']['title']}」）", '']
for x in story['growth']['steps']:
    L += [f"**{x['parts']}つ目の部品**（{x['effect']}）", '', quote(x['text']), '']
L += ['# 3. 特性と、身につけた時の文', '']
for title, who in [('共通', None)] + [(x['name'], x['id']) for x in load('characters/characters.json')]:
    mine = [x for x in perks if x.get('characterId') == who]
    L += [f'## {title}（{len(mine)}個）', '']
    for x in mine:
        L += [f"**{x['name']}**：{x['description']}", '', quote(x['learn']), '']
L += ['# 4. ［言い直し］で、激昂させずに済んだ時の戦闘の文', '']
L += [quote(t) + '\n' for t in load('text/combat.json')['restate']]
(ROOT / 'docs/perks.md').write_text('\n'.join(L).rstrip() + '\n', 'utf8')
