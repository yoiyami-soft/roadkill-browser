import { defineConfig } from 'vitest/config';

// GitHub Pages のプロジェクトサイト（/roadkill-browser/）で配信するため base を指定する。
export default defineConfig({
  base: '/roadkill-browser/',
  build: { outDir: 'dist', assetsInlineLimit: 0 },
  // css：画面の並びの決まり（style.css）も、文字のまま読んで調べる
  test: { include: ['tests/**/*.test.ts'], css: true },
});
