#!/usr/bin/env python3
"""届いた挿絵を確かめる。大きさと、赤い所（感染者の目など）の場所を書き出し、一覧の画像を作る。
使い方: python3 -I scripts/dev/check-art.py 絵のフォルダ 一覧の保存先.png
要る物: Pillow（pip install pillow）"""
import glob
import os
import sys

from PIL import Image, ImageDraw


def spots(px, w, h):
    red = {(x, y) for y in range(h) for x in range(w) if px[x, y][0] > px[x, y][1] + 60 and px[x, y][0] > px[x, y][2] + 60}
    seen, out = set(), []
    for start in sorted(red):
        if start in seen:
            continue
        seen.add(start)
        stack, group = [start], []
        while stack:
            x, y = stack.pop()
            group.append((x, y))
            for dx in range(-2, 3):
                for dy in range(-2, 3):
                    q = (x + dx, y + dy)
                    if q in red and q not in seen:
                        seen.add(q)
                        stack.append(q)
        out.append((min(x for x, _ in group), min(y for _, y in group), len(group)))
    return out


folder, sheet_path = sys.argv[1], sys.argv[2]
files = sorted(f for f in glob.glob(os.path.join(folder, '**', '*.png'), recursive=True) if '__MACOSX' not in f)
rows = (len(files) + 2) // 3
sheet = Image.new('RGB', (512 * 3, 310 * max(rows, 1)), 'white')
draw = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB')
    note = '' if im.size == (512, 288) else '　★512×288ではない'
    print(os.path.basename(f), im.size, '赤い所（左, 上, 点の数）:', spots(im.load(), *im.size) or 'なし', note)
    x, y = i % 3 * 512, i // 3 * 310
    sheet.paste(im.resize((512, 288)), (x, y + 20))
    draw.text((x + 4, y + 4), os.path.basename(f), fill='black')
sheet.save(sheet_path)
print(len(files), '枚。一覧:', sheet_path)
