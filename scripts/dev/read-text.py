#!/usr/bin/env python3
"""ゲームに入っている文を、場所ごとに、話の続きと出る条件が分かる短い形で書き出す（文章の通し読み用）。

使い方：python3 scripts/dev/read-text.py residential shopping      # 場所
        python3 scripts/dev/read-text.py --list                     # 場所と、話の数・字数
        python3 scripts/dev/read-text.py --file data/news/news.json # 1つのファイルの文を、そのまま順に

「／」は改行。[ ] は条件、{ } は結果（効果）、→ は次の場面、〈 〉は挿絵の名前。
"""
import glob
import json
import re
import sys

JP = re.compile(r'[ぁ-んァ-ヶ一-龠]')
# 正常か感染者か分からない人の話は、はじまりの場所で読む
DOUBT = {'bus': 'residential', 'barber': 'shopping', 'window': 'highway', 'letter': 'school', 'photo': 'station', 'fever': 'hospital', 'hand': 'industrial', 'echo': 'river'}


def load(f):
    with open(f, encoding='utf-8') as fp:
        return json.load(fp)


def nl(t):
    # 真相などで文が変わる所は、全部ならべる
    if isinstance(t, dict):
        return '《' + ' ｜ '.join(f'{k}: {nl(v)}' for k, v in t.items()) + '》'
    if isinstance(t, list):
        return ' ｜ '.join(nl(v) for v in t)
    return str(t).replace('\n', '／')


def short(x):
    """条件・効果を1行に"""
    if isinstance(x, list):
        return ' '.join(short(y) for y in x)
    if not isinstance(x, dict):
        return str(x)
    kind = x.get('type', '')
    rest = [f'{k}={short(v) if isinstance(v, (dict, list)) else v}' for k, v in x.items() if k != 'type']
    return f"{kind}({','.join(rest)})" if rest else kind


def cond(x, *keys):
    got = [short(x[k]) for k in keys if x.get(k)]
    return f" [{' '.join(got)}]" if got else ''


def pages(ps, out, pad=''):
    last = None
    for p in ps or []:
        art = p.get('illust') or p.get('view') or ''
        mark = f'〈{art}〉' if art and art != last else ''
        last = art or last
        out.append(f"{pad}{mark}{'（心）' if p.get('thought') else ''}{nl(p.get('text', ''))}{cond(p, 'if', 'conditions')}{' ▷' + p['next'] if p.get('next') else ''}{' 教:' + p['lesson'] if p.get('lesson') else ''}")


def result(name, r, out):
    if not r:
        return
    nxt = r.get('next')
    eff = short(r.get('effects', []))
    extra = {k: v for k, v in r.items() if k not in ('text', 'pages', 'next', 'effects', 'illust', 'fx', 'button', 'changes')}
    more = f' 〔{short(extra)}〕' if extra and JP.search(json.dumps(extra, ensure_ascii=False)) else ''
    out.append(f"    {name}: {nl(r.get('text', ''))}{' 〈' + r['illust'] + '〉' if r.get('illust') else ''}{' {' + eff + '}' if eff else ''}{' → ' + (nxt if isinstance(nxt, str) else short(nxt)) if nxt else ''}{' ▷' + r['button'] if r.get('button') else ''}{more}")
    pages(r.get('pages'), out, '      ')


def event(e, out):
    skip = ('id', 'title', 'nodes', 'entryNode', 'sceneId', 'weight', 'repeatPolicy', 'kind', 'area')
    meta = {k: v for k, v in e.items() if k not in skip and v not in ([], None)}
    out.append(f"\n## {e['id']}「{e.get('title', '')}」{e.get('area', '')} {e.get('kind', '')} {short(meta)}")
    for nid, n in e['nodes'].items():
        out.append(f" @{nid}")
        pages(n.get('pages'), out, '  ')
        if n.get('text'):
            out.append(f"  {nl(n['text'])}{' 〈' + n['illust'] + '〉' if n.get('illust') else ''}{' 教:' + n['lesson'] if n.get('lesson') else ''}")
        for k, v in n.items():
            if k not in ('pages', 'text', 'choices', 'illust', 'lesson', 'sceneId') and JP.search(json.dumps(v, ensure_ascii=False)):
                out.append(f'  {k}: {nl(short(v))}')
        for ch in n.get('choices', []):
            ck = ch.get('check')
            lock = ch.get('lock')
            out.append(f"  - {ch['label']}{' (' + ck['stat'] + str(ck['difficulty']) + ')' if ck else ''}{' ' + lock['label'] + short(lock['condition']) if lock else ''}{cond(ch, 'visibleIf')}{' {' + short(ch['cost']) + '}' if ch.get('cost') else ''}")
            for k, name in (('success', '○'), ('partial', '△'), ('costSuccess', '△'), ('failure', '×')):
                result(name, ch.get(k), out)
            # 仲間にまかせた時の文
            for who, m in ch.get('mates', {}).items():
                for k, name in (('success', '○'), ('failure', '×')):
                    if m.get(k):
                        out.append(f'    {who}{name}: {nl(short(m[k]))}')
            for b in [ck['bonus']] if ck and isinstance(ck.get('bonus'), dict) else (ck or {}).get('bonus') or []:
                out.append(f'    上乗せ: {nl(short(b))}')


def texts(x, out, path=''):
    """決まった形のないデータ：日本語の文だけを、場所の名前といっしょに"""
    if isinstance(x, str):
        if JP.search(x):
            out.append(f'{path}: {nl(x)}')
    elif isinstance(x, list):
        for i, v in enumerate(x):
            name = v.get('id') if isinstance(v, dict) else None
            texts(v, out, f'{path}/{name or i}')
    elif isinstance(x, dict):
        if 'text' in x and isinstance(x['text'], str) and ('if' in x or 'conditions' in x):
            out.append(f"{path}: {nl(x['text'])}{cond(x, 'if', 'conditions')}")
            x = {k: v for k, v in x.items() if k not in ('text', 'if', 'conditions')}
        for k, v in x.items():
            texts(v, out, f'{path}.{k}' if path else k)


def location(l, out):
    out.append(f"\n# 場所 {l['id']} {l['name']}（危険度{l.get('risk')}）：{l.get('description', '')}")
    for x in l.get('lines', []):
        out.append(f"{x['slot']}{' +' if x.get('mix') else ''}: {nl(x['text'])}{cond(x, 'if')}")
    texts(l.get('deep', {}), out, '奥へ進む')
    for a in l.get('arrivals', []):
        out.append(f"\n## 着いた時 {a['id']}{cond(a, 'if', 'conditions')}")
        pages(a['pages'], out, '  ')
        rest = {k: v for k, v in a.items() if k not in ('id', 'pages', 'if', 'conditions')}
        texts(rest, out, '  ')


def quest(f, d, out):
    out.append(f"\n# 活路 {f}")
    texts(d['quest'], out)
    for e in d['events']:
        event(e, out)


def events():
    for f in sorted(glob.glob('data/events/*.json')):
        for e in load(f):
            part = e['id'].split('_')[2] if e['id'].startswith('ev_doubt_') else ''
            yield f, e, DOUBT.get(part) or e.get('area') or 'なし'


def area(a):
    out = []
    for l in load('data/locations/locations.json')['locations']:
        if l['id'] == a:
            location(l, out)
    for f in sorted(glob.glob('data/quests/*.json')):
        d = load(f)
        if d['quest'].get('area', d['events'][0].get('area')) == a:
            quest(f, d, out)
    last = ''
    for f, e, where in events():
        if where == a:
            if f != last:
                out.append(f'\n# {f}')
                last = f
            event(e, out)
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['--list']:
        names = {where for _, _, where in events()}
        for a in sorted(names):
            t = area(a)
            print(a, sum(1 for _, _, w in events() if w == a), len('\n'.join(t)))
    elif args[:1] == ['--file']:
        for f in args[1:]:
            d = load(f)
            out = [f'# {f}']
            if isinstance(d, list) and d and 'nodes' in d[0]:
                for e in d:
                    event(e, out)
            else:
                texts(d, out)
            print('\n'.join(out))
    else:
        print('\n'.join(x for a in args for x in area(a)))
