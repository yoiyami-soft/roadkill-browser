#!/usr/bin/env python3
"""出来事のファイル1つの、全部のページと結果を幅320pxで撮り、はみ出しとエラーを調べる。
使い方: python3 scripts/dev/event-shots.py data/events/rain.json out/shots
着いた時の場面: python3 scripts/dev/event-shots.py arrivals:_riot,_bridge out/shots （idの終わりの字で選ぶ）
要る物: npm ci、pip install playwright pillow、Chrome（場所は環境変数 CHROME でも指定できる）
運で変わる結果は1通りだけ写る。別の結果は、_shot.html?ev=…&pick=…&seed=数 の seed を変えて開く。"""
import json
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
if src.startswith('arrivals:'):
    ends = tuple(src.split(':')[1].split(','))
    places = json.load(open(os.path.join(ROOT, 'data/locations/locations.json'), encoding='utf-8'))['locations']
    events = [{'id': a['id'], 'arrive': True, 'nodes': {'page': {'pages': a['pages'], 'choices': []}}} for x in places for a in x.get('arrivals', []) if a['id'].endswith(ends)]
else:
    data = json.load(open(src, encoding='utf-8'))
    events = data if isinstance(data, list) else data['events']
PORT = '5231'
URL = f'http://localhost:{PORT}/roadkill-browser/scripts/dev/_shot.html?ev='
server = subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', '--port', PORT, '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL)


def take(job):
    """場面1つ分を撮る（ブラウザは1つずつ別）"""
    e, key, node = job
    shots, over, errors = [], [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 320, 'height': 640})
        page.on('pageerror', lambda x: errors.append(str(x)))
        page.on('requestfailed', lambda r: errors.append(r.url) if 'localhost' in r.url else None)

        def shoot(name):
            f = os.path.join(out, name + '.png')
            page.screenshot(path=f)
            shots.append(f)
            if page.evaluate('()=>document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1'):
                over.append(f)

        page.goto(f"{URL.replace('?ev=', '?arrive=')}{e['id']}" if e.get('arrive') else f"{URL}{e['id']}&node={key}")
        # 主人公ごとの一言は、写真の主人公（葵）の分だけ出る。目印（flag）は、まだ何も付いていない
        shown = {'character': lambda t: t['id'] == 'aoi', 'flag': lambda t: not t['value']}
        pages = [x for x in node.get('pages', []) if all(shown.get(t['type'], lambda _: True)(t) for t in x.get('if', []))]
        for i in range(len(pages) + 1):
            page.wait_for_timeout(1500)
            shoot(f"{e['id']}_{key}_{i}")
            if i < len(pages):
                word = pages[i].get('next', '次へ')
                hit = [b for b in page.query_selector_all('button') if b.is_visible() and word in b.inner_text()]
                if not hit:
                    errors.append(f"めくるボタンがない: {e['id']} {key} {i}")
                    break
                hit[0].click()
        for c in node['choices']:
            if 'lock' in c or any(x['type'] == 'combat' for x in c['success'].get('effects', [])) or not c['success'].get('text'):
                continue
            page.goto(f"{URL}{e['id']}&node={key}&pick={c['id']}")
            page.wait_for_timeout(2600)
            shoot(f"{e['id']}_{key}_pick_{c['id']}")
        browser.close()
    return shots, over, errors


try:
    time.sleep(4)
    jobs = [(e, key, node) for e in events for key, node in e['nodes'].items()]
    with ThreadPoolExecutor(4) as pool:
        done = list(pool.map(take, jobs))
finally:
    server.terminate()
shots, over, errors = (sum((d[k] for d in done), []) for k in range(3))
for n in range(0, len(shots), 18):
    sheet = Image.new('RGB', (256 * 9, 512 * 2), 'white')
    for i, f in enumerate(shots[n:n + 18]):
        sheet.paste(Image.open(f).resize((256, 512)), (i % 9 * 256, i // 9 * 512))
    sheet.save(os.path.join(out, f'_sheet{n // 18}.png'))
print(len(shots), '画面　はみ出し:', over or 'なし', '　エラー:', errors[:5] or 'なし')
