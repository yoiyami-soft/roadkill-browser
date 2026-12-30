#!/usr/bin/env python3
"""大きな活路5本の「調べる判定」（GDD C130）と「向かう途中」（GDD C131）の、読む用の文書 docs/search-checks.md を作る。

使い方：python3 scripts/search-doc.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / 'data' / p).read_text('utf8'))
quote = lambda t: '\n'.join(f'> {l}  ' for l in t.split('\n'))
STAT = {'STR': '筋力', 'AGI': '敏捷', 'INT': '知力', 'PER': '感覚', 'WIL': '意志', 'CHA': '魅力'}
way = load('text/story.json')['onTheWay']
L = ['# 調べる判定と、向かう途中の知らせ：全部の文章（読む用）', '',
     '- `scripts/search-doc.py` で作る。文章を直す時は `data/quests/`・`data/text/story.json` を直す。**ネタバレがあります。**',
     '- 決まりは GDD の C130・C131。判定に成功すると、この文のあとに、前からある手がかりの場面が続く。', '',
     '# 1. 向かう途中', '', f"**何かに会う前**（見出し「{way['title']}」）", '', quote(way['meet'].replace('{dest}', '住宅街')), '',
     '**片づいたあと**（見出しは、活路の題名）', '', quote(way['resume']), '', '# 2. 調べる場面', '']
for k in ['garage', 'hospital', 'school', 'father', 'river']:
    d = load(f'quests/q_{k}.json')
    q = d['quest']
    nodes = next(e['nodes'] for e in d['events'] if 'search' in e['nodes'])
    places = {x['id']: x['place'] for x in q['mystery']['clues']}
    L += [f"## {q['title']}", '']
    for ch in nodes['search']['choices']:
        if ch['kind'] != 'check':
            continue
        L += [f"**{ch['label']}**（{STAT[ch['check']['stat']]}・目標{ch['check']['difficulty']}）", '', '成功', '', quote(ch['success']['text']), '', '失敗', '', quote(ch['failure']['text']), '']
    out = nodes['out']['text']
    for x in out['cases'][1:]:
        L += [f"**調べ終わり：{places[x['if'][0]['id']]}だけ分かった**", '', quote(x['text']), '']
    L += ['**調べ終わり：行き先が分からない**', '', quote(out['else']), '']
(ROOT / 'docs/search-checks.md').write_text('\n'.join(L).rstrip() + '\n', 'utf8')
