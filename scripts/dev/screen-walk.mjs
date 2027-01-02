#!/usr/bin/env node
// 全部の画面を、いろいろな画面の大きさで開き、はみ出し・押しにくさ・キーボードで動けるかを調べる。
// 使い方：node scripts/dev/screen-walk.mjs out/walk.json [大きさ,大きさ] [events|runs|tutorial]
// 例：   node scripts/dev/screen-walk.mjs out/walk.json 320x568,390x664 events
// 同時に開くのは3つまで（それ以上は、メモリが足りなくなる）。動いているあいだは src/ と scripts/dev/ を直さない（画面が読み直される）。自動で遊ぶ分（runs）は、大きさ1つにつき約40秒で切り上げる。
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, sizes = '320x568,390x664,390x844,1280x720', kinds = 'events,runs,tutorial', budget = '40000'] = process.argv.slice(2);
const PORT = String(5240 + (process.pid % 50));
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--port', PORT, '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
const URL = `http://localhost:${PORT}/roadkill-browser/scripts/dev/_walk.html`;
let over = false;
server.on('exit', () => !over && (console.log('確認用のサーバーが立ち上がりません（ほかの vite が動いていないか見る）'), process.exit(1)));
const jobs = sizes.split(',').flatMap((size) =>
  kinds.split(',').map((kind) => ({ size, kind })),
);
const all = {};
const take = async ({ size, kind }) => {
  const [width, height] = size.split('x').map(Number);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(240000);
  const logs = [];
  page.on('pageerror', (e) => logs.push(e.message));
  await page.goto(URL);
  await page.waitForSelector('body[data-ready]', { state: 'attached', timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  const t0 = Date.now();
  const played = await page.evaluate(([k, b]) => (k === 'events' ? window.walk.events(0, 1) : k === 'runs' ? window.walk.runs(0, 1, b) : window.walk.tutorial()), [kind, Number(budget)]);
  const r = await page.evaluate(() => window.walk.report());
  (all[size] ??= {})[kind] = { ...r, played, errors: [...r.errors, ...logs] };
  writeFileSync(out, JSON.stringify(all, null, 1));
  console.log(`${size} ${kind} ${((Date.now() - t0) / 1000).toFixed(0)}秒 見た画面${r.views.reduce((n, v) => n + v[1], 0)} 気になる所${r.found.length} エラー${r.errors.length + logs.length}`);
  await browser.close();
};
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(URL).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let j = jobs.shift(); j; j = jobs.shift()) await take(j).catch((e) => console.log('NG', j, String(e).slice(0, 300)));
    }),
  );
} finally {
  over = true;
  server.kill();
}
