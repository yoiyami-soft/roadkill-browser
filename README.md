# ROADKILL-狂人街-

盆地の街・灰見市で、原因不明の発症が同時多発した。
元の暮らしの言葉を繰り返し、人を見つけると全力で走ってくる感染者——**エコーズ**。
走行不能の車を直すため、部品を求めて壊れていく街を巡り、脱出せよ。

ゲームボーイ風のサバイバルホラー／ローグライト（ブラウザゲーム）。

- **遊ぶ**：https://yoiyami-soft.github.io/roadkill-browser/
- **版**：v1.0.0（公開前の最終確認中）。1周40〜70分。進み具合は自動で保存される
- **対応**：スマホ（縦画面）とパソコンのブラウザ。無料、ログイン不要
- **注意**：流血・驚かせる場面がある。揺れ・点滅・驚かせる場面は、タイトルの「オプション」で弱くできる

はじめての時は、タイトルの「チュートリアル」から。ゲーム中は、右上の「？」でヘルプが開く。

## 操作

画面を押すだけで、全部できる。キーボードだけでも遊べる。

| 操作 | キーボード |
|---|---|
| 選ぶ | 矢印（ボタンや地図の場所へ動く）、W・S |
| 決める・次へ | Enter / Space / Z |
| 戻る・予約を1つ取り消す | Esc / X |
| ヘルプ | ? |
| 前の文を読み返す／戦闘のログを開く | L |
| 上の欄のくわしい中身 | H |
| 切り替える（拠点の部屋、戦闘で狙う敵など） | Q・E |
| 残響のくわしい欄（戦闘） | R |

## 開発

Node.js 22 以上が必要。

```
npm ci
npm run dev            # http://localhost:5173/roadkill-browser/
npm run validate:data  # data/ の検査
npm test
npm run build
```

`main` ブランチへのpushで、テスト後に GitHub Pages へ自動で公開される。

## 文書

- 仕様書（GDD）：[docs/gdd/](docs/gdd/)
- 決定ログ：[docs/decisions.md](docs/decisions.md)
- 引き継ぎ書（いまの状態と、次にやること）：[docs/handoff.md](docs/handoff.md)
- 素材台帳：[assets/LICENSES.md](assets/LICENSES.md)
- 開発AIへの指示：[CLAUDE.md](CLAUDE.md)

## 素材

1つずつの出典は[素材台帳](assets/LICENSES.md)にある。

- 絵：本作のために作った物（おもにAI生成。ディレクターが作成）。アイコンや地図など、一部はコードで描いている。
- 曲と効果音：本作オリジナル。自作の8bit音源で鳴らす。主との戦いと通常戦闘の曲は、ディレクターの自作曲。
- フォント：M+ BITMAP FONTS 12ドット（自由に利用・改変・再配布できる独自のライセンス）、予備に DotGothic16（SIL Open Font License 1.1）。全文は [public/licenses.txt](public/licenses.txt)。
