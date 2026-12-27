#!/usr/bin/env python3
"""街のニュース（data/news/news.json）の読む用の文書 docs/news-text.md を作る。使い方：python3 scripts/news-doc.py"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
news = json.loads((ROOT / 'data/news/news.json').read_text('utf8'))
STAGE = {1: ('崩壊0', 'まだ、よその話のように伝える'), 2: ('崩壊1', 'おかしな行動が増えていく'), 3: ('崩壊2', '緊急特番'), 4: ('崩壊3', '中継が切れ、話が食いちがう'),
         5: ('崩壊4', '局の中の人が、おかしくなる'), 6: ('崩壊5', '同じ放送がくり返される'), 7: ('報道停止', '放送が止まる')}
KNOWN = {'tv': 'いつものテレビの絵', 'radio': 'ラジオの絵', 'static': '砂嵐のテレビの絵', 'room': '拠点の部屋', 'bars': '色の帯', 'city': '空から見た灰見市'}


def screen(v):
    if v.startswith('card:'): return f"字だけの画面『{v[5:].replace('|', '')}』"
    return KNOWN.get(v) or f'挿絵 `scene_ev_{v}.png`'


def block(n):
    L = [f"### {n['id']}　{n['title']}", '', '- ' + (f"**{n['tone']}**。" if n.get('tone') else '') + n['aim']]
    if n['stage'] == 7: L += ['- 出る時：' + {'lit': '停電の前だけ', 'dark': '停電のあとだけ'}.get(n.get('when'), 'いつでも')]
    if n.get('not'): L += ['- ' + '・'.join(n['not']) + ' を見た周では出ない']
    for p in n['pages']:
        L += ['']
        if p.get('view'): L += [f"（{screen(p['view'])}）", '']
        L += [f'> {l}  ' for l in p['text'].split('\n')]
        if p.get('next'): L += ['', f"［{p['next']}］"]
    return L + ['']


tv = [n for n in news if not n['id'].startswith('R')]
radio = [n for n in news if n['id'].startswith('R')]
L = [f'# 街のニュース（全{len(tv)}本とラジオ{len(radio)}本）：全部の文章（読む用）', '',
     '- `scripts/news-doc.py` で作る。文章を直す時は `data/news/news.json` を直す。ネタバレがあります。',
     '- ［　］は、ページをめくるボタンの文字。書いていない所は「次へ」。（　）は、そのページから映るもの。挿絵の頼み方は `docs/news-illustrations.md`。', '',
     '## 決まり', '',
     '- 「ニュース」は何回でも見られる。30分進み、絶望値は上がらない。新しい話がある時は、ボタンに「新しい放送」と出て、まず話を読み、そのあとに街の様子（場所ごとの危険度と、次に起きる崩壊のヒント）が出る。2回目からは、街の様子だけ。',
     '- 段階は、街の崩壊の数で決まる。報道停止が起きたら、7段階目になる。1つの周で、1つの段階から1本だけ出る。',
     '- 停電のあと、2〜6段階目はラジオの話になる。',
     '- 報道停止は、3つ目の崩壊から起こる。早く止まると、途中の段階が見られないため。',
     '- 停電・報道停止のあとは、街の様子は分からない。新しい話を聞き終えたら、次の話が出るまで押せない（「いまは雑音だけ」「もう何も映らない」）。',
     '- 5A（ラジオのR5も）を見た周では、6Dを出さない。部屋に鍵をかけて一人にしたので、カメラの老人が同じ部屋にいるのはおかしいため。',
     '- 設定：市の中に小さな放送局がある。同じ女性アナウンサー（名前は出さない）が通しで出て、5段階目から6段階目のあいだに感染する。「市民会館」は、行ける場所にはしない。', '']
for st, (when, name) in STAGE.items():
    L += ['---', '', f'## 段階{st}　{name}', '', f'見られる時：{when}', '']
    for n in tv:
        if n['stage'] == st: L += block(n)
L += ['---', '', '## 停電のあとのラジオ', '']
for n in radio: L += block(n)
(ROOT / 'docs/news-text.md').write_text('\n'.join(L).rstrip() + '\n', 'utf8')
