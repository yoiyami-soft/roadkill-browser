# CLAUDE.md — ROADKILL-狂人街-

このリポジトリで作業するAI（Claude Code）への指示書。作業を始める前に必ず読むこと。

**次に何をするかは `docs/handoff.md`（引き継ぎ書）を読む。** いまの状態、おすすめの順番、作る時の注意をまとめてある。

## プロジェクト

- ゲームボーイ風の、一人用サバイバルホラー／ローグライト。ブラウザで動き、GitHub Pagesで公開する。
- 「恐怖の世界」の構造（短い周回、ランダムイベント、ポイント制戦闘、進行する破滅）を、地方都市からの車での脱出劇に置き換えた作品。
- **仕様の正本は `docs/gdd/` の最新版GDD**。決定事項は `docs/decisions.md`。**文章を書く前に `docs/writing-guide.md`（文章表現ガイドライン）と、手本の `docs/garage-rewrite.md`（「閉ざされたガレージ」の全文）を読む。これから書く文章は、この手本と同じ質にする（ディレクター決定。「次のボタンを押したくない」怖さ。ガイド8.1）。**P4の順番と案は `docs/p4-plan.md`。V1.0までの計画は `docs/v1.0-plan.md`（決定は6章だけ。ほかは提案）。
- ディレクター（ユーザー）はプログラミング初心者。説明は日本語で、専門用語を避けて短く。

## 現在の段階

- **P0（環境・タイトル画面）**：完了（2026-12-19、https://yoiyami-soft.github.io/roadkill-browser/ で公開）
- **P1（縦切り試作）**：実装済み（2エリア、1クエスト＋サブ1、イベント8＋キャラ固有1、エコーズ3種＋ボス、戦闘、絶望値、崩壊3種、基本レシピ6）。範囲と判断は `docs/decisions.md`
- **P1の手直し（GDD v0.5〜v0.7）**：完了（ディレクター試遊済み）
- **P2（一周）**：実装済み。部品5種の5クエスト（各2〜3ルート、サブ付き）、病院・幹線道路、車の修理、脱出ルート2本（郊外道路・北橋）と最後の危機、敗北3種、崩壊7種、拠点襲撃（簡易）、IndexedDBのセーブ（予備・書き出し・読み込み）、拓也・七海。範囲と判断は `docs/decisions.md`。ディレクター試遊済み
- **P3（骨格の完成）**：実装済み（GDD v0.8）。仲間3人（小百合・源さん・千鶴：加入、信頼・恐怖、会話、離脱、呼ぶ者）、感染度（抑制薬、発症）、真相の断片5つと真エンド、記者（三枝 透子）の解放、記録画面（図鑑・真相・結末・解放）、周回で持ち越すメタ進行。ディレクター試遊済み
- **P3の手直し（GDD v0.9）**：実装済み。経験値と「◆依頼中」の表示、エリア・地図から依頼へ直接向かう、レベルアップの特性（共通10・専用各3）。ディレクター試遊済み（2026-12-20）
- **P4前半①（GDD v0.10）**：実装済み・試遊待ち。武器の重さで攻撃のAPが変わる（軽い3・ふつう4・重い5、強攻撃は+2）、強攻撃と守りは同じターンに組めない
- **P4前半②（GDD v0.10）**：実装済み・試遊待ち。戦闘で「〇〇に頼む」（4AP、1人1戦闘1回、成功率は信頼+30%、恐怖+5、頼んだ仲間は噛まれることがある）
- **P4前半③（GDD v0.10）**：実装済み・試遊待ち。商店街の物々交換の店「八木質店」（帳面の貸し、引き取り7割・欲しがる種類は満額、品物は依頼ごとに入れ替わる、崩壊で値段が変わる）
- **P4後半①**：実装済み・試遊待ち。駅前・学校地区を開く（探索・イベント各6）、クエスト「駅前の最後の明かり」「屋上からのSOS」、エコーズ（生徒・警備員・叫び手）と主2体
- **P4後半②**：実装済み・試遊待ち。工業地帯・河川・郊外を開く（エリア8つ）、クエスト3本（修理工の約束・川沿いの農機具小屋・帰らない父親）でクエスト10本、エコーズ（消防士・巨体・釣り人）と主3体、特注の大型レンチ
- **P4後半③**：実装済み・試遊待ち。人間の敵（略奪者・自警団・怯えた生存者・給油所のリーダー）。「話しかける」（3AP・魅力）で退かせる、追い詰めると逃げる、噛まない、殺すと精神力−2・絶望値+2。「最後の給油」を立てこもる男たちの話に作り直し、人間のイベント6本（警察機能の崩壊で2倍）
- **P4後半④**：実装済み・試遊待ち。仲間を8人に（大塚＝暴力団の組員・誠＝旋盤工の見習い・ミオ・加藤・律を追加、小百合は薬剤師に変更）。それぞれバフ・信頼40の専用の力・戦闘で頼むこと・加入イベント・呼ぶ者・遺品つき
- **P4後半⑤**：実装済み・試遊待ち。アイテムを51個に（武器4・防具3・火炎瓶・回復2・道具2・拠点のしかけ1を追加）、素材10種（ゴム・空き瓶・燃料）、レシピ16種。戦闘で「火炎瓶を投げる」（屋内では使えない）、設計メモはイベントと仲間の加入で覚える、崩壊「燃料の枯渇」で燃料が半分・店で2倍
- **UIリニューアル v1.0**：公開済み・試遊待ち（2026-12-20）。画面の種類（探索・戦闘・地図）でレイアウトを切り替える。HUDは顔96px・バー・能力値の3カラム、戦闘は専用の並び（ターン→自分→敵→騒音・状態→結果→予約→コマンド3列→実行）、地図は専用の画面。改修前はコミット ecdb1ce、比較の画像は `shots/ui-renewal/`
- **用意された絵（⑥の先取り）**：公開済み・試遊待ち（2026-12-20）。AI生成。顔14枚（96×96、`assets/faces/`）と帰宅者の絵（256×384×2コマ、`assets/enemies/`）。読み込みは `src/ui/art/images.ts`。敵の絵は4倍のキャンバスに1倍で重ねる
- **装備画面の改修**：公開済み・試遊待ち（2026-12-21）。専用の画面（装備中3列・所持品8マス・素材袋・下に詳しい欄）。アイテムの絵は種類ごとの仮の絵（`src/ui/art/icons.ts`）、`assets/items/` の絵で差し替わる
- **人物画面の改修**：公開済み・試遊待ち（2026-12-21）。専用の画面（本人／仲間のタブ。本人は顔・Lv・体力精神絶望・能力値2列×3段・特性・状態と折りたたみ、仲間は人物カード）。年齢と職業はデータ（`age`・`job`）
- **戦闘画面の改修（2回目）**：公開済み・試遊待ち（2026-12-21）。上の欄からAPを外す、敵の絵（128×192）と情報を1枚のパネルに、複数の敵は切り替え（Q・E）、騒音は戦闘全体、残響は折りたたみ（R）、APのゲージは行動予約の欄に。比較の画像は `shots/ui-renewal/combat2-390-before-after.png`
- **敵の絵の差し替え**：公開済み・試遊待ち（2026-12-21）。全21種を1枚ずつ（`assets/enemies/enemy_（絵のid）.png`、256×384）。立つ・襲いかかるの2コマはやめた
- **場面・アイテムの絵の組み込み**：公開済み・試遊待ち（2026-12-22）。場面66枚（33か所の昼と夜。夜は `scene_○○_night.png`、停電の夜は描くときに明かりを消す）と重ね絵2枚（`assets/scenes/`、512×288、組み立ては `src/ui/art/sceneArt.ts`）、アイテム51・素材10（`assets/items/`）。プロローグは灰見市の全景
- **拠点の部屋・コマンドの専用の画面・記録の画面**：公開済み・試遊待ち（2026-12-22）。拠点はセーフハウス1・2・ガレージを切り替える。部屋と専用の画面の決め方は `src/ui/rooms.ts`、文章は `data/text/story.json` の `safehouse`。専用の絵10枚（`scene_act_○○.png`）は組み込み済み。人物の胸から上の絵14枚（`assets/busts/bust_○○.png`、256×288）はキャラ選択・仲間と話す画面・八木質店で使い、顔14枚も同じ絵柄に差し替え済み（2026-12-22に網点の細かい絵へもう一度差し替え。老人の敵の絵も）
- **P4後半⑥の音**（BGM・環境音・効果音・音量）：案はディレクター承認済み（BGMは9曲に。`docs/decisions.md`）。手順1（曲9つ。「仮の灯り」と戦闘は試聴を受けて書き直し）・手順2（BGMと効果音の音量、場面ごとの曲の組み込み）・手順3（雨音・ラジオのノイズ、効果音9つ）は版0.4.1として公開済み・試遊待ち（2026-12-20）。案は `docs/p4-plan.md` の「4. ⑥ 音」。絵はディレクターがAIで作って随時わたす（`docs/art-list.md`、`docs/characters-visual.md`、`docs/companions-visual.md`）
- **8bitサウンドシステム（指示書）**：版0.4.2として公開済み・試遊待ち（2026-12-21）。2A03をまねた新しい音源 `src/sound/`、BGM 12曲（指示書の一覧すべて＋主との戦い。戦闘・脱出・主との戦いはディレクターの参考音源の作りをもとに作った）と効果音33種（指示書の一覧すべて）、試聴ページ `soundtest.html`。割り当て案（`docs/sound-integration-plan.md`）のとおりにゲームの曲と効果音を新しい音源に切りかえた（雨音・ラジオは前のまま）。iPhoneの実機で鳴ることを確認済み。前の音源のファイルは消した（2026-12-22）。戦闘曲とボス曲はディレクターの決定で作り直した曲に入れ替え済み（2026-12-22公開・試遊待ち）。効果音40種も暗いホラー調に作り直し、1回の操作で起きた音を順番に鳴らすようにした（2026-12-22公開・試遊待ち。前の音は `sfx-v1.ts`）。BGMはゲームボーイ（DMG）風の4チャンネル音源 `src/sound/gb/` に切りかえた（2026-12-23公開・試遊待ち。切りかえは `output.ts` の `GAME_CHIP`）。通常戦闘の曲は「追いつかれる」、主との戦いの曲は「のしかかる」に入れ替え、戦闘の効果音10種は高めでキレのよい音に直した（2026-12-23公開・試遊待ち。前の音は `sfx-v2.ts`、試聴待ちの案は `sfx-next.ts`）。主との戦いの曲は「RedZone」に、通常戦闘の曲は「Underpulse」に入れ替えた（どちらもディレクターの自作曲。2026-12-29公開・試遊待ち。`src/sound/data/redzone.ts`・`underpulse.ts`、鳴らす仕組みは `src/sound/gb/patch.ts`）。報告は `docs/sound-8bit.md`
- **模擬テスト**（2026-12-22）：ディレクターの試遊の前に、自動周回と画面の自動操作で精査した。直した不具合は公開済み・試遊待ち。バランスの指摘（殴るだけが強い・キャラの差・寄り道の見返り）は `docs/p4-plan.md` の「6.」。数値は試遊を受けて決める
- **操作キャラのプロフィール**：公開済み・試遊待ち（2026-12-22）。フリガナを別の行に、全員に「ひと言」（`quote`）、背景を約150字に。見せ方は `src/ui/profile.ts`
- **戦闘画面の改修（3回目）と結果の画面**：公開済み・試遊待ち（2026-12-22）。行動予約とログの2列、大きく開くログ（全ターン）、残響は手順の表だけ、戦闘の結果の画面（描写は敵データの `fallText`、倒さずに終わったときの文は `story.json` の `combatEnd`）、効果音「とどめ」。倒れた敵の絵21枚も組み込み済み（`assets/enemies/enemy_down_（絵のid）.png`、512×288。一覧は `docs/art-list.md`）。残響の仕組みの説明は、あとで作るヘルプにまとめる
- **感染者の台詞の改修**（2026-12-22、指示書）：公開済み・試遊待ち。34種類（`echo.speech`）、漢字とカタカナだけで、残響に正しく応えた時だけひらがなに戻る。選び方は `src/core/speech.ts`、演出（一文字表示・差し色・揺れ）は `game.ts` の `showVoice`。2026-12-24に、のばしてとぎれる話し方を全種類に広げた（公開済み・試遊待ち）。一覧は `docs/echo-lines.md`（`scripts/echo-doc.py` で作る）
- **1989年の設定に合わせる**（2026-12-22）：公開済み・試遊待ち。葵は山岳ガイド（特性「山で鍛えた体」「サバイバーの勘」）、看護婦・スタンプカードなどの言い換え。`validate:data` が新しすぎる言葉を見つける
- **物語・ホラー演出の見本**（2026-12-22、指示書）：公開済み・仕組みは試遊で確認済み（文章と内容は作り直す）。「閉ざされたガレージ」だけに、ページ・後日談（A・B・C）・血しぶき・驚かせる場面を入れ、住宅街の描写を状況で変える。仕組みは `src/core/story.ts`、書き方は `data/README.md`。次の形は `docs/quest-adventure-plan.md`
- **クエストのアドベンチャー化**（2026-12-22）：最初の1本「閉ざされたガレージ」を公開済み・試遊済み（2026-12-23、問題なし）。真相3つ・手がかりのメモ・病院と写真館への寄り道・途中の出来事6つ。文章は試遊を受けて、文章ガイドVer.1.2に沿ってもう一度全部書き直し済み（ディレクターが文章の質を承認し、今後の手本に決定）。挿絵18枚（`scene_ev_garage_○○.png`、ページの `illust`。`docs/garage-illustrations.md`）も組み込み済み。文章と挿絵の分も公開済み・試遊待ち（2026-12-23。読む用の一覧は `docs/garage-rewrite.md`）。仕組みは `src/core/mystery.ts`、書き方は `data/README.md`。案は `docs/quest-adventure-plan.md`
- **残りの依頼9本**（2026-12-23）：挿絵がそろったので公開済み・試遊待ち。大きな依頼4本（23時の院内放送・屋上からのSOS・帰らない父親・川沿いの農機具小屋）をガレージと同じ形で作り直し、小さな依頼5本は仕組みを変えずに文章を書き直した。1周は大2本＋小3本（`pickQuests`）。読む用の文章は `docs/quest-（hospital・school・father・river・small）.md`、挿絵の案は `docs/quest-○○-illustrations.md`（52枚と持ち物10枚。全部組み込み済み）。共通のテストは `tests/unit/mystery.test.ts`
- **フォントを M+ 12ドットに変更**：公開済み・試遊待ち（2026-12-23）
- **携帯ゲーム機風の見た目**（GDD C62、2026-12-23）：公開済み・試遊待ち。緑の4段階、赤は異常なときだけ。色と絵の変換は `src/ui/art/ink.ts`・`sceneArt.ts` の `blockTones`、画面の部品は `src/style.css` の最後のまとまり
- **サイコロのウィンドウ**（GDD C63、2026-12-23）：公開済み・試遊待ち。イベントの判定と車の修理だけ（戦闘は出さない）。出目はエンジンが `lastRoll` に記録し、画面は `src/ui/dice.ts`
- **起動画面**（GDD C64、2026-12-23）：公開済み・試遊待ち。開いたときに1回だけ、タイトルの前に出す。流れとドット絵は `src/ui/bootTimeline.ts`（純粋な関数）、画面は `src/ui/boot.ts`、音は `sfx.ts` の `powerOn`・`boot`
- **本文の欄の見出しとタイトルに戻るボタン**（2026-12-23）：公開済み・試遊待ち。地名・依頼名・出来事の名前は絵の上の黒い帯だけに出す（`game.ts` の `sceneName`。本文の欄の見出しは、帯に出ない知らせだけ）。「≡」はドアの絵（`EXIT_ICON`）
- **着いた時の場面と場所の描写**（GDD C65、2026-12-23）：全8か所の文章と挿絵57枚（`scene_ev_（場所）_○○.png`、2026-12-24）を公開済み・試遊待ち。最後の文の挿絵は `arrivals` の `illust`（`arrivalIllust`）。データは `locations.json` の `arrivals`・`lines`、選び方は `src/core/story.ts`（`pickArrival`・`areaText`）、書き方は `data/README.md`、読む用の文章は `docs/area-（shopping・residential・hospital・station・school・highway・industrial・river）.md`（`scripts/area-doc.py` で作る）。挿絵の案は `docs/area-illustrations.md`（商店街の頼み方だけ `docs/area-shopping-illustrations.md`）
- **小さな依頼5本と［サブ］の文章の書き直し**（GDD C66、2026-12-23）：公開済み・試遊待ち。読む用の文章は `docs/quest-small.md`（`scripts/quest-doc.py` で作る）。挿絵30枚（各本編5枚・サブ1枚）（`scene_ev_（factory・station・delivery・bus・gas）_○○.png`、`docs/quest-small-illustrations.md`）は公開済み・試遊待ち（2026-12-25）。選択肢といっしょの文の挿絵は場面の `illust`、選んだ結果の文の挿絵は結果の `illust`（どちらも `story.ts` の `nodeIllust`）。寄り道「帰らない見張り」の挿絵5枚とコンビニ店内（`scene_convenience.png`）も組み込み済み（2026-12-25）
- **戦闘の文章をGMの語りに直す**（GDD C67、2026-12-23）：全38種の敵・仲間に頼む時・勝敗の文を公開済み・試遊待ち。文章は `data/text/combat.json`・敵の `narration`、選び方は `src/core/narrate.ts`、帰宅者だけの見本のページは `npm run build:combatsample`。どの文にも「誰が」を入れる（`{me}`・`{who}`）、自分の行は左に線、敵の行は右に寄せて薄い緑の下地・激昂は赤（`asFoe`）、ターンごとに大きな欄で1行ずつ出す（`game.ts` の `openTell`）。敵を足すときは `narration` が必須（足りない文と26字をこえる行は `validate:data`、主語のない文は `npm test` が見つける）
- **導入の話と、絶望値100の結末**（GDD C68、2026-12-24）：5人全員の話を公開済み・試遊待ち。文章は `data/text/prologue.json`、並べ方は `src/core/story.ts` の `prologueScenes`、画面は `game.ts` の `renderPrologue`、読んだ記録は `src/ui/prologue.ts`。読む用は `docs/prologue.md`（`scripts/prologue-doc.py` で作る）、見本のページは `npm run build:prologuesample`。結末のまん中の文は5人それぞれ（`endings.json` の `characterText`、組み立ては `endingText`）。挿絵19枚（`scene_ev_pro_○○.png`、`docs/prologue-illustrations.md`）も組み込み済み
- **感染者の二つ名**（GDD C69、2026-12-24）：25種を公開済み・試遊待ち。敵データの `epithet`。出す名前は `narrate.ts` の `titleOf`（二つ名）と `whoOf`（文の中の短い名前）で使い分ける。遭遇の名乗りは `game.ts` の `meetHtml`
- **遭遇の前置き「影」**（GDD C70、2026-12-24）：全8か所の27個（住宅街6・ほかは3つずつ）を公開済み・試遊待ち。探索中と移動中の遭遇で、まず正体の分からない人影を見せて1回選ばせる（襲ってこない人が約3割）。データは `data/events/shades.json`、書き方は `data/README.md`、読む用の文章は `docs/encounter-（場所）.md`（住宅街以外は `scripts/encounter-doc.py` で作る）。選び方は `engine.ts` の `pickShade`、その戦闘だけの効果は `combat.ts` の `EDGE_LABEL`。絵27枚（`scene_ev_shade_○○.png`）も組み込み済み（新しい影で絵がない時は、`src/ui/art/shade.ts` の仮の影が出る）。見本のページは `npm run build:shadesample`
- **リザルト画面**（GDD C71、2026-12-24）：公開済み・試遊待ち。結末の絵と文 → 記録の表 →「くわしく」。点数・ランクは付けない。数えるものは `RunStats`（`types.ts`）、足すのは `rules.ts` の `tally`（前の版のセーブにない項目は数えず「記録なし」）、結末の文と絵の並びは `story.ts` の `endingPages`、表の中身は `src/ui/result.ts`、画面は `game.ts` の `renderResult`。結末の絵14枚（`scene_ev_ed_○○.png`、`docs/result-screen-plan.md`）も組み込み済み
- **顔のアップ**（2026-12-24）：上の欄と人物画面（本人・仲間）を公開済み・試遊待ち。胸から上の絵から切り出す（切り出す場所は `src/ui/art/faceCrop.ts`、絵を作るのは `images.ts` の `closeFaceUrl`）
- **画面での呼び名「脱出計画」「活路」**（GDD C72、2026-12-24）：公開済み・試遊待ち。並べ方と文字は `src/ui/plan.ts`
- **活路を街で見つける**（GDD C73、2026-12-24）：公開済み・試遊待ち。手帳 → 地図の「？」→ 前ぶれ → 発生の場面。きまりと文章の正本は `docs/quest-trigger-plan.md`、数え方は `src/core/leads.ts`、発生の場面と前ぶれは `data/events/calls.json`。部品を手に入れると絶望値が下がり、探索で上がる量は崩壊の数で増える（`engine.ts` の `QUEST_DESPAIR`・`EXPLORE_DESPAIR`）。発生の挿絵10枚（`scene_ev_call_○○.png`）も組み込み済み
- **試遊で見つかった直し・組A**（GDD C74〜C78、2026-12-25）：公開済み・試遊待ち。指示書は `docs/playtest-fixes-1.md`。戦闘ログの閉じるボタン、心の声の（　）と名前の札、手帳の文、レベルアップの演出（`story.ts` の `levelCard`）、敵「母親」（EN17）、新しい場面6つと整備工場の差し替え・挿絵5枚・主の専用の絵（全部組み込み済み。倒れた工場長も描き直し済み。夜の絵8枚（`docs/night-places-illustrations.md`）も公開済み・試遊待ち。一覧は `docs/art-list.md`。前の整備工場の絵は、拓也の仕事場 `workshop` に残した）。組C2（5.5）はまだ作っていない
- **試遊で見つかった直し・組B**（GDD C79、2026-12-25）：公開済み・試遊待ち。学校と堤防の2本に、「始まり」「名前が出る所」「分かったことの整理」のページを足した。整理は、見つけた手がかりの分だけ出る（条件 `clues`、書き方は `data/README.md`）。直した文の一覧は `docs/quest-text-fixes.md`
- **試遊で見つかった直し・組C1**（GDD C80〜C83、2026-12-25）：公開済み・試遊待ち。空腹と渇きをなくして料理を5つに（食材・水は素材）、進む時間は30分か60分、休息は6時間で失血中・感染中は休めない（`engine.ts` の `canRest`、「傷口を縛る」）、エリアごとに見つかる物（`src/core/finds.ts`、表は `locations.json` の `find_○○`）。料理4つの絵も組み込み済み
- **拠点・エリア・地図の画面の作り直し**（GDD C84、2026-12-26）：公開済み・試遊待ち。タイルの中身は `src/ui/tiles.ts`（純粋な関数）、アイコンは `src/ui/art/cmdIcons.ts`（16×16の文字の地図）、並びは `src/style.css` の最後のまとまり（`fit`＝1画面に収める、`tiled`＝タイルの画面、`compact`＝縮めた上の欄）、本文のページ送りは `game.ts` の `markOverflow`・`pageText`
- **拠点の部屋の切り替えを本文の欄の下へ**（2026-12-26）：公開済み・試遊待ち。部屋を替えてもボタンが上下に動かないように、タイルの場所を同じ高さで取る（`src/style.css` の `.room-tabs` の前のまとまり）
- **出来事・活路などの画面も同じ並びに**（GDD C85、2026-12-26）：公開済み・試遊待ち。選択肢とレベルアップのタイルは `tiles.ts` の `choiceTiles`・`levelTiles`、並びを付ける場所は `game.ts` の `renderInner`（`framed`＝1画面の並び、`listed`＝一覧の画面）、「次へ」は `readOn`、上の欄の「▼ 詳細」は `toggleHud`・`src/ui/hints.ts`
- **八木質店の取引の専用の画面**（GDD C86、2026-12-26）：公開済み・試遊待ち。入ったところは `tiles.ts` の `shopTiles`、取引は `game.ts` の `renderTrade`（`panel === 'trade'`、「もらう」「渡す」のタブ）
- **試遊2回目の感想**（2026-12-26）：空白の欄・装備画面の「×」・入浴（GDD C87）は公開済み・試遊待ち。文章3か所の書き直し（三階の教室・レコード店・動かないバス）は公開済み・試遊待ち（2026-12-26）。調べる場所25か所の挿絵（`scene_ev_search_○○.png`）と、バス2枚・廊下1枚も公開済み・試遊待ち（`docs/search-illustrations.md`）。ほか（難しさ・襲撃・仲間・判定・夜）は提案で、`docs/playtest-fixes-2.md` にある。決まるまで作らない
- **難しさの見直し**（GDD C88〜C92、2026-12-26）：公開済み・試遊待ち。数字・自動周回の結果・文章の見本は `docs/difficulty-review.md`。数字の置き場所は `combat.ts` の `BALANCE`、`rules.ts` の `ENCOUNTER`・`SHAKEN_AT`、主の動きは敵データの `bossMove`。能力値は合計35（ディレクター決定の数字）、拓也は車の修理+2、能力値+1の装身具5つ（`x_grip` など。絵も組み込み済み）。文章の見本は承認ずみで、主ごとの文（敵の `narration` の `known`・`heavySign`・`guarded`・`move`）、寄り道の手がかり、判定8か所の書き直し、活路の途中の戦い7つも作った。途中の戦いの挿絵10枚（`docs/midway-illustrations.md`）も組み込みずみ
- **敵の体力を全員+10**（GDD C94、2026-12-26）：公開済み・試遊済み（戦闘のバランスは問題なし）。主もふくむ。火炎瓶10・千鶴の包丁12・誠の工具10・「先に殴った」8（`combat.ts` の `STRUCK_DAMAGE`）。自動周回の脱出率は寄り道21%・急ぐ12%（前は44%・30%）で、目標より低いが、試遊でこのままに決定。これからの変更は、この数字とくらべる
- **タイトル画面の「オプション」**（GDD C95、2026-12-26）：公開済み・試遊待ち。音量・演出・サイコロ・文字送りを1画面に。項目は `src/ui/title.ts` の `optionItems`
- **拠点の襲撃**（GDD C96、2026-12-26）：公開済み・試遊待ち。休んだ時と、拠点に戻った時。11場面（持ち主3・感染者5・略奪者2・去った仲間1。相手は場面ごとに固定）、強制発生は1周に1回、「休む時の危なさ」。決まりは `docs/raid-plan.md`、文章は `data/events/raids.json`（読む用は `docs/raids.md`、`scripts/raid-doc.py` で作る）、数字は `data/escape/escape.json` の `raid`。挿絵22枚（`scene_ev_raid_○○.png`、`docs/raid-illustrations.md`）も組み込み済み。昼に休んでも起きるようにし、確率を昼5〜20%・夜10〜40%にした分も公開済み・試遊待ち
- **文章の監査の直し**（2026-12-26）：公開済み・試遊待ち。採否・前後の文・残りの予定は `docs/text-audit-1.md`。同じ矛盾が戻らないように `tests/unit/text-audit.test.ts` で見る（「誰も傷つけず」「噛まれていない」と言い切らない、停電後の「商店街の歌」）
- **料理の見直し**（GDD C97、2026-12-26）：公開済み・試遊待ち。料理は7つ。回復は小さく、雑炊・弁当・みそ汁・カレーは6時間のバフ（`player.meal`、`rules.ts` の `activeMeal`・`mealValue`、画面の文は `src/ui/meal.ts`）。絵2枚（`docs/dish-illustrations.md`）も組み込み済み。いっしょに、作業台・料理・車の改造・物置を「絵・名前・効果・素材」の行の一覧に作り直し、選ぶ物の字を左にそろえた（`game.ts` の `cmdButton` の `img`・`tag`・`lines`、`src/style.css` の最後のまとまり）
- **街の崩壊と「駅前の最後の明かり」の挿絵**（2026-12-27）：19枚を公開済み・試遊待ち（`docs/fall-station-illustrations.md`）。街の崩壊の知らせの絵は、`world_changes.json` の `illust`（`fall_○○`）→ 知らせ（`Notice` の `illust`）→ `story.ts` の `nodeIllust`。知らせのあいだ、絵の上の帯は「灰見市」
- **悪夢を付ける敵**（GDD C98、2026-12-27）：公開済み・試遊待ち。精神力を削る敵20種の声で、悪夢になることがある。確率は敵データの `nightmare`、語りは `narration.nightmare`、決め方は `combat.ts` の `haunt`、休んだ時の文は `story.json` の `rest.nightmare`。読む用は `docs/nightmare.md`
- **呼ぶ者（去った仲間）の専用の絵**（2026-12-27）：8人の立っている絵と倒れた絵を公開済み・試遊待ち。絵に合わせて文も直した。操作キャラ5人と八木さんの感染した絵12枚は `assets/pending/` に置いてあり、使い道は未決定
- **敵のけがと、状態が付くイベント**（GDD C99、2026-12-27）：公開済み・試遊待ち。敵12種が、決まったけがを負わせることがある（敵データの `wound`、語りは `narration.wound`、決め方は `combat.ts` の `wound`・`afflict`、敵の欄の「おそれ」は `threats`）。状態を治す道具は、道具データの `use.cures` に書く。イベント8本は `data/events/hurt.json`（各エリア1本。挿絵14枚（`scene_ev_hurt_○○.png`、`docs/hurt-illustrations.md`）も公開済み・試遊待ち）。読む用は `docs/wounds.md`
- **診療所「桐野医院」**（GDD C100、2026-12-27）：公開済み・試遊待ち。病院地区。食材か水を渡して、状態異常を1つずつ治す（絶望値+3）。決まりは `src/core/clinic.ts`、数字と文は `data/clinic/clinic.json`（読む用は `docs/clinic.md`）、画面は `game.ts` の `renderClinic`・`renderCare`。絵2枚（`scene_clinic.png`・`bust_kirino.png`、`docs/clinic-illustrations.md`）も組み込み済み
- **正式タイトル「ROADKILL-狂人街-」**（2026-12-27）：公開済み・試遊待ち。タブの名前・読み上げ用の題字・GDD・README。URL・リポジトリ・セーブの名前は変えない
- **仲間の役割と、夜だけの出来事**（GDD C101・C102、2026-12-27）：公開済み・試遊待ち。3回目の探索から仲間に会える（`engine.ts` の `MEET_FROM`）、判定を「〇〇にまかせる」（`companions.ts` の `entrustOptions`、画面は `tiles.ts` の `choiceTiles`。まかせられない判定は選択肢の `alone`）、一言（`data/companions/voices.json`、`mateSpeak`）、上の欄の仲間の顔（`.hud-mates`）、戦闘の「頼む」は恐怖+10。夜の8本は `data/events/night.json`（`nightOnly`、1周2回まで）。読む用は `docs/mates-night.md`（`scripts/mates-doc.py` で作る）、案と理由は `docs/mates-night-plan.md`。挿絵9枚（`scene_ev_night_○○.png`、`docs/night-illustrations.md`）も組み込み済み
- **恐怖で去った仲間も「呼ぶ者」に**（GDD C103、2026-12-27）：公開済み・試遊待ち。去って12時間たつと、遭遇のたびに10%（`companions.ts` の `rollCaller`・`STRAY_CHANCE`）。去った時の言葉につながる文は、仲間データの `strayText`
- **地図を街の絵に**（GDD C114、2026-12-29）：公開済み・試遊待ち。背景と場所の絵の対応は `src/ui/art/cityMap.ts`（純粋な関数）、場所の絵は `cmdIcons.ts`、「活路あり」の札は `plan.ts` の `areaTag`、画面は `game.ts` の `renderMap`。黒くぬるのは選んだ場所だけ
- **場所ごとの危険度**（GDD C115、2026-12-30）：公開済み・試遊待ち。住宅街★1、商店街・学校地区★2、病院地区・駅前・河川・郊外★3、幹線道路・工業地帯★4。「燃料の枯渇」は+1。2つ見つかる場所は、地図の「見つかる物」に「2つ」と出す（`finds.ts` の `findCount`）。数字は `locations.json` の `risk` と `world_changes.json` の `WC11`、測った結果は `docs/handoff.md` の5章
- **雨を「いつもの天気」に**（GDD C116、2026-12-30）：災厄の準備の1つ目。公開済み・試遊待ち。雨の数字は `world_changes.json` の `rain`、災厄は `calamityId`（前の版のセーブだけ null＝災厄なし）。前の版と同じ周になることを、1800周で確かめた。テストは `tests/unit/calamity.test.ts`
- **災厄8つ**（GDD C117、2026-12-30）：挿絵8枚（`scene_ev_cal_○○.png`、`docs/calamity-rain-illustrations.md`）もふくめて公開済み・試遊待ち。データは `world_changes.json` の `calamities`、選び方は `engine.ts` の `rollCalamity`・`applyCalamity`、効果は `rules.ts` の `calamityEffects`、崩壊の数え方は `collapseCount`（`worldChanges.length` を直接数えない）、話のページは `story.ts` の `calamityPages`。測った結果は `docs/handoff.md` の6章
- **戦闘画面の改修（4回目）**（GDD C118、2026-12-30）：公開済み・試遊待ち（2026-12-30）。敵が2体からは絵を横に並べて押して狙う（`game.ts` の `renderEnemyPanel`・`foeCanvas`）、予約の帯は `renderCombat` の `qBox`（下の `cmd-foot` の中）、「その他」は同じ場所で入れかえ、並びは `src/style.css` の「戦闘専用」のまとまり。敵の顔の高さは `faceCrop.ts` の `foeFaceY`（新しい敵の絵の顔が低い時だけ書く）
- **装備画面の改修（2回目）**（GDD C119、2026-12-30）：公開済み・試遊待ち（2026-12-30）。左に装備中・右に所持品、素材、下に詳しい欄で1画面。いまの装備とくらべる数字は `src/ui/equip.ts`（純粋な関数。`gearCompare`・`gearSummary`）、画面は `game.ts` の `renderEquip`、並びは `src/style.css` の「装備画面」のまとまり（マスの高さは `--row`）
- **人物画面の改修（2回目）**（GDD C120、2026-12-30）：公開済み・試遊待ち（2026-12-30）。能力・状態・過去・仲間の4ページで1画面。中身は `src/ui/person.ts`（純粋な関数。`statSheet`・`stateRows`）、画面は `game.ts` の `renderPerson`、並びは `src/style.css` の「人物画面」のまとまり。欄の中だけを送る仕組み（`.eq-detail`・`.eq-scroll`・`watchMore`）は装備画面と共通
- **記録画面の改修**（GDD C121、2026-12-30）：公開済み・試遊待ち（2026-12-30）。街・出来事・真相・正体の4ページで1画面。中身は `src/ui/record.ts`（純粋な関数。太い字にする出来事は `MILESTONES`）、画面は `game.ts` の `renderRecord`（4つのボタンは人物画面と共通の `pageTabs`）、敵の顔は `images.ts` の `foeFaceUrl`
- **手帳の画面の改修**（GDD C122、2026-12-30）：公開済み・試遊待ち（2026-12-30）。とじ穴のある1ページに、行き先を場所の絵といっしょに並べる。中身は `src/ui/plan.ts` の `notebookRows`、画面は `game.ts` の `renderNotebook`（`data-view="notebook"`）、小さな絵は `sceneArt.ts` の `sceneThumbUrl`、どの絵かはクエストのデータの `noteArt`
- **PRESS ANY BUTTON**（GDD C123、2026-12-30）：公開済み・試遊待ち（2026-12-30）。開いたときに1回だけ、メニューの前に出す。`src/ui/title.ts` の `gated`・`pass`、並びと点滅は `src/style.css` の `.press-any`
- **スタートメニューの作り直し**（GDD C124、2026-12-30）：公開済み・試遊待ち（2026-12-30）。項目は `src/ui/title.ts` の `mainItems`・`optionItems`、「つづきから」の中身は `src/ui/saveCard.ts`（純粋な関数）、確認のウィンドウは `src/ui/ask.ts`。ゲームの途中の2つ（タイトルに戻る・脱出する）の確認も、2027-01-01に同じウィンドウにした
- **付近を探索中…**（GDD C125、2026-12-30）：公開済み・試遊待ち（2026-12-30）。見え方と長さは `src/ui/search.ts`（純粋な関数）、出すのは `game.ts` の `startSearch`・`showSearch`、文は `story.json` の `explore.searching`
- **PCで字がかすれる直し**（2026-12-30）：公開済み・試遊待ち（2026-12-30）。拡大率200%未満の画面でだけ、細字の線を少し太らせる（`src/style.css` の `--fat`）。`font-weight` を書く時は `-webkit-text-stroke-width` も書く（`tests/unit/font-weight.test.ts` が見つける）
- **上の欄の名前**（2026-12-30）：公開済み・試遊待ち（2026-12-30）。開いた時の「ROADKILL」を操作キャラの名前とフリガナに（`game.ts` の `renderHud`、`.hud-kana`）
- **作業台・料理・車の改造の画面**（GDD C126、2026-12-30）：公開済み・試遊待ち（2026-12-30）。絵を並べて選ぶ1画面。中身は `src/ui/craft.ts`（純粋な関数）、画面は `game.ts` の `renderCraft`、並びは `src/style.css` の `.in-craft` のまとまり。物置は前の一覧のまま
- **背の低いスマホの直しと、崩壊の数え方**（2026-12-30）：公開済み・試遊待ち。高さ700までの画面で、状態の札が出ている拠点・地図・敵が3体の戦闘を1画面に収める（`src/style.css` の最後のまとまり）。記録画面の崩壊の数は `record.ts` の `fallCount`（災厄の分は数えない。`collapseCount` と同じ）
- **脱出計画を手帳と同じページに**（GDD C127、2026-12-30）：公開済み・試遊待ち。中身は `src/ui/plan.ts` の `planRows`・`carRow`、画面は `game.ts` の `renderQuest`（手帳と共通の `notebookPage`・`notebookRow`、`data-view="notebook"`）、閉じるのは `closePlan`（地図から開いたかは `planFromMap`）
- **レベルをなくして特性だけに**（GDD C128、2026-12-30）：公開済み・試遊待ち（2026-12-30）。部品1つごとに特性を1つ選ぶ（候補はA4・B3・C2）。特性52個は `data/traits/perks.json`（読む用は `docs/perks.md`、`scripts/perk-doc.py` で作る）、候補は `engine.ts` の `perkOffer`、感染者の強くなり方は `rules.ts` の `GROWTH`、案と測った結果は `docs/perk-plan.md`。セーブの版は7。上のほうにある「経験値」「レベルアップ」の説明は、前の決まり
- **タイトルの絵を4:3に**（GDD C129、2026-12-30）：公開済み・試遊待ち（2026-12-30）。`assets/title/title.png`（512×384、題字入り）、描くのは `src/ui/titleScene.ts`、枠の比率は `src/style.css` の `.title-screen .scene-frame`
- **調べる場面を判定に・向かう途中の区切り**（GDD C130・C131、2026-12-30）：公開済み・試遊済み（2026-12-31）。大きな活路5本の調べる場所25か所を能力判定（目標14）に。見つけた手がかりの数で、寄り道の行き先が決まる（`src/core/mystery.ts` の `knownLeads`、条件 `lead`、効果 `searchMiss`、データの `points`）。途中の遭遇の前後の知らせは `engine.ts` の `questDepart`・`resumeQuest`・`afterNotices`（`pendingQuestStage.step`）、文は `story.json` の `onTheWay`。読む用は `docs/search-checks.md`（`scripts/search-doc.py` で作る）
- **狂痕8つ**（GDD C132、2026-12-31）：公開済み・試遊待ち（2026-12-31）。絶望値が50と75に初めて届いたあと、拠点に戻った時に、2つから1つ選ぶ（断ると精神力−3）。データは `data/traits/scars.json`、決まりは `src/core/scars.ts`（ふつうの出来事の形に直す `scarEvents`・見せる2つ `scarOffer`）、始まる所は `engine.ts` の `maybeScar`、効果は特性と同じ仕組み（`rules.ts` の `traitEffects`）、付いた物は `player.scars`。文章・測った結果は `docs/kyokon-plan.md`
- **特性と狂痕の絵**（GDD C133、2026-12-31）：公開済み・試遊待ち（2026-12-31）。1つずつ違う16×16のドット絵60個。絵は `src/ui/art/traitIcons.ts`（名前はデータの id。特性や狂痕を足す時は、ここにも絵を足す）、出す所は `tiles.ts` の `mark` と `game.ts` の `renderPerson`
- **雨の真相**（GDD C134、2026-12-31）：公開済み・試遊待ち（2026-12-31）。真相の断片2つ（「沢の水」「飛行の記録」。`fragments.json` の `extra`、場面は `data/events/truth.json`）と、7つそろった時の結末「記録者」の続き（`endings.json` の `truth`、`story.ts` の `endingPages`）。「記録者」は元の5つで決まる。雨の断片は別の枠で先に出る（`engine.ts` の `firstEvent`）。挿絵6枚も組み込み済み。文章は `docs/calamity-rain-plan.md` の2章、測った結果は `docs/handoff.md` の8章
- **主人公ごとの専用の話と、葵の話「五人目」・発煙筒**（GDD C135・C136、2026-12-31）：公開済み・試遊待ち（2026-12-31。挿絵7枚は組み込みずみ。`docs/tale-aoi-illustrations.md`）。V1.0計画の段階4の順番1（案と順番は `docs/stage4-plan.md`、承認ずみ）。データは `data/tales/tales.json`・`data/events/tales.json`、決まりは `src/core/tales.ts`、読む用は `docs/tales.md`（`scripts/tale-doc.py` で作る）。最後まで見ると、ごほうびが次の周から見つかる（道具の `unlock`、`rules.ts` の `itemOpen`、周回の記録の `tales`）
- **美穂の話「もうすぐだね」と、拳銃・弾**（GDD C138、2026-12-31）：公開済み・試遊待ち（2026-12-31。挿絵8枚は組み込みずみ。`docs/tale-miho-illustrations.md`）。段階4の順番2。文章は `docs/tale-miho-plan.md`、測った結果は `docs/handoff.md` の9.6章。拳銃は装備せず、戦闘の「拳銃を撃つ」で使う（`combat.ts` の `shoot`、道具の `gun`、`rules.ts` の `gunOf`）。弾は、拳銃を持っている時だけ見つかる
- **七海の話「また今夜ね」と、猟銃・弾**（GDD C139、2026-12-31）：公開済み・試遊待ち（2026-12-31。挿絵9枚は組み込みずみ。`docs/tale-nanami-illustrations.md`）。段階4の順番3。文章は `docs/tale-nanami-plan.md`、測った結果は `docs/handoff.md` の9.7章。銃は2種類で、どの行動で撃つかは道具の `gun.action`（`shoot` 拳銃・`blast` 猟銃）、弾は別々。判定の上乗せ `check.bonus` には条件 `if` を書ける
- **拓也の話「急がないから」と、軽トラック**（GDD C140、2026-12-31）：公開済み・試遊待ち（2026-12-31。挿絵8枚は組み込みずみ。`docs/tale-takuya-illustrations.md`）。段階4の順番4。文章は `docs/tale-takuya-plan.md`、測った結果は `docs/handoff.md` の9.8章。車は2台になり、ガレージで修理する前に入れ替える（`engine.ts` の `otherVehicle`・`chooseVehicle`、車のデータの `unlock`・`escapeBonus`・`art`）。車によって変わる絵は `rooms.ts` の `carArt`
- **仲間が周ごとに変わる**（GDD C137・C141、2026-12-31）：公開済み・試遊待ち（2026-12-31）。段階4の順番5。協力する60%・協力しない20%・感染している20%（一度も仲間にしたことのない人は必ず協力。1周にそれぞれ1人まで）。決まりは `src/core/moods.ts`、場面は `data/events/companions.json` の `mood`、文章と測った結果は `docs/mates-vary-plan.md`
- **透子の話「十三行目」と、取材の名簿**（GDD C142、2026-12-31）：公開済み・試遊待ち（2026-12-31。挿絵7枚は組み込みずみ。`docs/tale-toko-illustrations.md`）。段階4の順番6。文章は `docs/tale-toko-plan.md`、測った結果は `docs/handoff.md` の9.10章。名簿は `tales.json` の `rewardRoster`、だれが出るかは `src/core/moods.ts` の `rosterIds`、画面は `plan.ts` の `rosterRows`
- **第三者プレイテストの直し**（2027-01-01）：照合と計画は `docs/playtest-fixes-3.md`。A1「連打・長押しの誤決定」（GDD C152。`src/ui/confirm.ts`。読み進めるだけのボタンを足す時は、`game.ts` の `Cmd` に `read: true` を付ける）と、A2「活路」のボタンの文（GDD C153。`tiles.ts` の `pathNotes`）、判定の内訳と残り回数（GDD C154。足す値を増やす時は `rules.ts` の `checkParts`・`engine.ts` の `choiceCheckParts`・`repairParts` に1行足す）、「構える」の文と台詞の重複（GDD C155）は公開ずみ・試遊ずみ（2027-01-02、問題なし）。順番4（文章の読み返し GDD C156。`src/ui/readBack.ts`。読み返しに残す文は `game.ts` の `tellText`、残さない文は `typeText` で出す。図鑑の並びと背の低い窓の地図 GDD C157）も、公開ずみ・試遊待ち（2027-01-01）
- **葵の初期武器「ロックハンマー」**（GDD C158、2027-01-02）：公開ずみ・試遊待ち（絵も組み込みずみ。`docs/rock-hammer-illustration.md`）。プログラムの中の名前は、前の「頑丈な工具」の `w_sturdy_tool` のまま（途中のセーブのため）
- **葵［サバイバーの勘］の新しい効果**（GDD C159、2027-01-02）：公開ずみ・試遊待ち。体力が半分以下の時、判定+1（`rules.ts` の `lowHpBonus`。特性の効果の種類も同じ名前）。「気配が数値で見える」（`showNoiseNumber`）はなくした
- P4の分（前半の仕組み3つと後半①〜⑤）は版0.4.0として公開済み（2026-12-20、試遊待ち）
- **2026-12-31までに公開した分は、段階4もふくめて、ディレクター試遊済み（特に問題なし。2027-01-01に返事）**。上と下の「試遊待ち」は、試遊済みと読む
- 次は **V1.0計画の段階5**。案と見本は `docs/stage5-plan.md`（承認ずみ）。順番1「ホームセンター（郊外）」（GDD C143）は、文章（`docs/home-center-plan.md`）も承認ずみで、ゲームに組み込んだ（挿絵15枚 `docs/home-illustrations.md` も組み込みずみ。公開ずみ・試遊待ち（2027-01-01））。データの `deep`（長くいるほど危ない）・`waits`・`fleeBlock`・`fuel`・`sweep` など、書き方は `data/README.md`、読む用は `docs/area-home.md`、テストは `tests/unit/home-center.test.ts`。順番2「出来事6本と影3つ」（GDD C144）も、文章（`docs/home-events-plan.md`）が承認ずみで、ゲームに組み込んだ（挿絵15枚 `docs/home-events-illustrations.md` も組み込みずみ。公開ずみ・試遊待ち（2027-01-01））。データは `data/events/home.json` と `shades.json`、読む用は `docs/encounter-home.md`・`docs/event-rewrite.md`、影からの戦いの2体目は `engine.ts` の `event.pair`。順番3「事件『さがしています』と、1周に1件のくじ」（GDD C145）は、文章（`docs/search-posters-plan.md`）が承認ずみで、ゲームに組み込んだ（挿絵7枚 `docs/posters-illustrations.md` も組み込みずみ。公開ずみ・試遊待ち（2027-01-01））。データは `data/events/posters.json`、くじは `src/core/march.ts` の `pickIncident`（前の周と同じ事件は出ない）、読む用は `docs/posters.md`、テストは `tests/unit/posters.test.ts`。順番4「事件『戸口の印』」（GDD C146）も、文章（`docs/door-marks-plan.md`）が承認ずみで、ゲームに組み込んだ（挿絵6枚 `docs/marks-illustrations.md` も組み込みずみ。公開ずみ・試遊待ち（2027-01-01））。データは `data/events/marks.json`、読む用は `docs/marks.md`、テストは `tests/unit/marks.test.ts`。順番5「崩壊2つ」（橋の閉鎖・市民の暴徒化。GDD C147）も、文章（`docs/collapse-two-plan.md`）が承認ずみで、挿絵2枚もふくめて、公開ずみ・試遊待ち（2027-01-01）（`docs/collapse-illustrations.md`）。同じ周に起きない崩壊は `world_changes.json` の `not`、テストは `tests/unit/collapse-two.test.ts`。続きの手順は `docs/handoff.md` の9.11章。**段階6「仕上げ」**（案は `docs/stage6-plan.md`）の順番1「ヘルプ（GDD C148）とチュートリアル（GDD C149）」は、文章（`docs/help-plan.md`・`docs/tutorial-plan.md`）が承認ずみで、公開ずみ・試遊待ち（2027-01-01。挿絵6枚 `docs/tutorial-illustrations.md` も組み込みずみ）。ヘルプは `data/text/help.json` と `src/ui/help.ts`、チュートリアルは `data/tutorial/tutorial.json` と `src/core/tutorial.ts`（専用のコンテンツは `content.ts` の `TUTORIAL`）、くわしくは `docs/handoff.md` の9.12章。順番3「文章の通し読み」は、6回とも読み終え、承認ずみの64件もふくめて直した（公開ずみ・試遊待ち。2027-01-02）。分け方・直した物は `docs/read-through.md`、書き出しは `scripts/dev/read-text.py`。順番4「画面の確認」は、測って直した（公開ずみ・試遊待ち。2027-01-02。`docs/handoff.md` の9.14章、iPhoneで見てほしい所は `docs/iphone-check.md`）。順番5「セーブ・素材・文書の確認」と版の番号「v1.0.0」は、終わった（公開ずみ。2027-01-02。`docs/handoff.md` の9.15章）。順番6の「最終確認」も終わった（直した物は2つ。`docs/handoff.md` の9.16章）。**V1.0を公開した（2027-01-02。試遊待ち）。** 次は、試遊の感想とiPhoneの確認の直し。そのあとの案（V1.1）は、ディレクターと決めるまで作らない。順番2「弱い特性5つの底上げ」（GDD C150。`docs/trait-boost-plan.md`）と、キャラクター選択を1画面に（GDD C151。`src/ui/select.ts`、並びは `src/style.css` の `.pick-screen`）は、公開ずみ・試遊待ち（2027-01-01。`docs/handoff.md` の9.13章）。下は、段階2と3の記録
- **V1.0計画の段階2「街が壊れていく」**（`docs/v1.0-plan.md`）。街のニュース（GDD C104）は、28本＋ラジオ5本の文章と仕組み、挿絵30枚（`scene_ev_news_○○.png`、`docs/news-illustrations.md`）を公開済み・試遊待ち（2026-12-28）。何回でも見られて30分進むだけ、2回目からは街の様子だけ。データは `data/news/news.json`、選び方は `src/core/news.ts`、テレビの枠・字だけの画面・色の帯は `src/ui/art/newsArt.ts`、読む用は `docs/news-text.md`（`scripts/news-doc.py` で作る）。「どこでも起きる街の出来事」8本（GDD C105）は、文章・仕組み・挿絵12枚（`scene_ev_any_○○.png`、`docs/everywhere-illustrations.md`）を公開済み・試遊待ち（2026-12-28）。場所を移った時の50%、1周2回まで（`engine.ts` の `maybeStreet`・`STREET_CHANCE`）。データは `data/events/street.json`（`onTheWay`）、読む用は `docs/everywhere.md`（`scripts/street-doc.py` で作る）、案と測った結果は `docs/everywhere-plan.md`。事件「行進」（GDD C106）は、挿絵7枚（`scene_ev_march_○○.png`、`docs/march-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。拠点へ帰る道で、1周に3回、順番に会う。助けたかどうかで3回目が変わる。データは `data/events/march.json`、始まる時と間は `src/core/march.ts`、読む用は `docs/march.md`（`scripts/march-doc.py` で作る）、案と測った結果は `docs/march-plan.md`。これで段階2は終わり（次は段階3「誰が正気なのか」。「正常か感染者か分からない人」（GDD C107）の1本目「バスを待つ女」は、公開済み・試遊待ち（2026-12-28）。データは `data/events/doubt.json`、決まりは `src/core/doubt.ts`、読む用は `docs/doubt.md`（`scripts/doubt-doc.py` で作る）、案と測った結果は `docs/doubt-plan.md`。挿絵7枚（`scene_ev_doubt_bus_○○.png`、`docs/doubt-illustrations.md`）も組み込み済み。2本目「床屋の椅子」（商店街。案と測った結果は `docs/doubt-barber-plan.md`）は、挿絵11枚（`scene_ev_doubt_barber_○○.png`、`docs/doubt-barber-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。3本目「曇った窓」（幹線道路。案と測った結果は `docs/doubt-window-plan.md`）は、挿絵12枚（`scene_ev_doubt_window_○○.png`、`docs/doubt-window-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。4本目「回ってきた手紙」（学校地区。案と測った結果は `docs/doubt-letter-plan.md`）は、挿絵12枚（`scene_ev_doubt_letter_○○.png`、`docs/doubt-letter-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。5本目「証明写真」（駅前。案と測った結果は `docs/doubt-photo-plan.md`）と、1周に2本まで会える決まり（2本目は、1本目の続きのあと。`doubt.ts` の `doubtOpen`）は、挿絵14枚（`scene_ev_doubt_photo_○○.png`、`docs/doubt-photo-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。6本目「三十九度五分」（病院地区。案と測った結果は `docs/doubt-fever-plan.md`）と、その場所での最初の探索では敵より先に会う決まり（`engine.ts` の `explore`）は、挿絵17枚（`scene_ev_doubt_fever_○○.png`、`docs/doubt-fever-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。7本目「赤い手」（工業地帯。案と測った結果は `docs/doubt-hand-plan.md`）は、挿絵17枚（`scene_ev_doubt_hand_○○.png`、`docs/doubt-hand-illustrations.md`。この話だけ、塗料も赤で出す）もふくめて公開済み・試遊待ち（2026-12-28）。最後の8本目「こだま」（河川・郊外。案と測った結果は `docs/doubt-echo-plan.md`）と、この1本だけ「1周に2本まで」に数えない決まり（データの `doubtExtra`）は、挿絵18枚（`scene_ev_doubt_echo_○○.png`、`docs/doubt-echo-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-28）。これで8つの場所に1本ずつそろう。「感染者のおかしな行動」6本（GDD C109）は、挿絵12枚（`scene_ev_odd_○○.png`）もふくめて公開済み・試遊待ち（2026-12-29）。探索で敵に会うはずの時の70%で代わりに出る、1周2本まで。データは `data/events/odd.json`、決まりは `src/core/odd.ts`、読む用は `docs/odd.md`（`scripts/odd-doc.py` で作る）、案と測った結果は `docs/odd-plan.md`、挿絵の指示は `docs/odd-illustrations.md`）。**初期の出来事70本の作り直し**（GDD C110〜C112、2026-12-29）：1回目の分（脱出2・仲間9・真相4・「ナースコール」の文章、仲間の勧誘のきまり、探索で先に出る順番 `engine.ts` の `firstEvent`、決まりに合わない言葉の直し）は、挿絵36枚（`scene_ev_（esc・comp・tf・hosp_call）_○○.png`、`docs/event-rewrite-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。残りの探索54本は、場所ごとに話の案から作り、数もしぼる（GDD C113）。2回目の分（住宅街4本。「放置された軽自動車」はなくした）は、挿絵11枚（`scene_ev_res_（door・slip・can・note）_○○.png`、`docs/event-residential-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。3回目の分（商店街5本。「薬局のシャッター」はなくした）は、挿絵12枚（`scene_ev_shop_（super・song・tent・tool・back）_○○.png`、`docs/event-shopping-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。4回目の分（病院地区3本。「院内薬局」は別の話「お食事です」にした）は、挿絵10枚（`scene_ev_hosp_（kids・round・meal）_○○.png`、`docs/event-hospital-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。5回目の分（学校地区4本。「給食室」はなくした）は、挿絵11枚（`scene_ev_sch_（music・yard・nurse・note）_○○.png`、`docs/event-school-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。6回目の分（駅前4本。「客待ちのタクシー」「持ち場の警備員」はなくした）は、挿絵12枚（`scene_ev_sta_（board・scream・locker・park）_○○.png`、`docs/event-station-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。7回目の分（幹線道路4本。「乗り捨てられた車列」はなくした）は、挿絵13枚（`scene_ev_hw_（taxi・roof・run・fire）_○○.png`、`docs/event-highway-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。8回目の分（工業地帯4本。「倉庫のフォークリフト」「更衣室のロッカー」「薬品倉庫」はなくした）は、挿絵14枚（`scene_ev_ind_（meal・fire・gate・glove）_○○.png`、`docs/event-industrial-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。9回目の分（河川・郊外4本。「ビニールハウス」「増水」はなくした）は、挿絵14枚（`scene_ev_riv_（fish・bridge・shrine・crow）_○○.png`、`docs/event-river-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。10回目の分（人間の出来事7本。`data/events/humans.json`）は、挿絵20枚（`scene_ev_hum_（check・trap・cat・loot・office・gate・tag）_○○.png`、`docs/event-human-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。11回目の分（雨の日の出来事3本。`data/events/rain.json`。「水たまり」はなくした）は、挿絵10枚（`scene_ev_rain_（pipe・umb・flood）_○○.png`、`docs/event-rain-illustrations.md`）もふくめて公開済み・試遊待ち（2026-12-29）。これで、70本の作り直しは終わり（58本になった）。読む用は `docs/event-rewrite.md`（`scripts/event-doc.py` で作る）、70本の見立て・測った結果・残り54本の順番は `docs/event-review.md`、テストは `tests/unit/event-rewrite.test.ts`。そのあと、GDDのv1.0の目標数に届いていない分（操作キャラ・災厄の型・崩壊・脱出の車など）を**P4の続き**として作る（P5ではない）。表と順番の案は `docs/p4-plan.md` の「5.」。場面の絵とアイテムの絵は、ディレクターが用意したら随時組み込む

段階が終わるたびに、ディレクターが実際に遊んで次へ進むかを決める。勝手に次の段階の大きな機能に進まない。

## コマンド

```
npm ci                 # 依存関係のインストール
npm run dev            # 開発サーバー
npm test               # ユニットテスト（Vitest）
npm run typecheck      # 型チェック
npm run validate:data  # data/ のJSON検証
npm run build          # 本番ビルド（dist/）
npm run sim            # 自動周回シミュレーションの集計（方針・キャラ別のクリア率）
npm run soundtest      # 新しい音源の試聴ページ（soundtest.html）を開く
npm run sound:wav      # 曲・効果音・雨・ラジオを試聴用のWAVに書き出す（out/sound/）
npm run build:soundtest # 試聴ページだけを共有用に書き出す（out/soundtest/）
python3 -I scripts/dev/check-art.py 絵のフォルダ out/一覧.png      # 届いた挿絵の大きさと赤い所を調べる
python3 scripts/dev/event-shots.py data/events/○○.json out/shots   # 出来事の全場面を幅320pxで撮り、はみ出しを調べる
node scripts/dev/screen-walk.mjs out/walk.json 375x553,1280x640 runs,events 20000  # 全部の画面の、あふれと押しにくさを測る
node scripts/dev/key-play.cjs 1280x720 58 1   # キーボードだけで遊べるかを確かめる（先に npm run build）
```

pushする前に `npm run validate:data && npm test && npm run build` が通ることを確認する。

## 設計の原則（GDD 15章）

- **エンジンとデータを分ける。** コンテンツ（イベント、敵、クエスト、アイテム、台詞）は `data/` のJSON。コードに文章を書き込まない（UIの固定文言は例外）。
- **ゲームロジックは純粋な関数で書く。** `src/core/` などのロジックはDOMや現在時刻に依存しない。UIは状態を読み、入力を「コマンド」としてエンジンに渡すだけ。UIが体力などを直接書き換えない。
- **乱数は `src/core/rng.ts` の `Rng` だけを使う。** `Math.random` は禁止（タイトル画面などの純粋な演出でも固定シードの `Rng` を使う）。同じシード＋同じ入力列なら同じ結果になること。画面を見るだけの操作で乱数を消費しない。
- **JSONに任意のコードを入れない。** 条件と効果は、エンジンが用意した種類だけを使う。
- 報酬・崩壊・絶望値の変化は一度だけ反映する（連打・再読込で重複させない）。
- TypeScriptは strict。`any` を使わない。

## 表現のルール

- 画面はゲームボーイ風のADV：場面のドット絵（256×144基準、整数倍で拡大、ぼかさない）＋本文ウィンドウ＋コマンド。
- 見た目は緑の4段階（`src/style.css` の `--g0`〜`--g3`、`src/ui/art/ink.ts` の `INK`。同じ色にそろえる）。絵は `ink.ts` の `inkLineArt`（用意された絵）・`inkify`（コードで描いた絵）で4段階に変換する。赤（`--red`・`INK.accent`）は「異常なとき」（激昂・流血・感染と失血・絶望値75以上・火災・驚かせる場面）だけに使い（例外は「赤い手」の挿絵の塗料だけ）、ふだんの危険は白黒の反転で示す（`--accent` はインクの色）。
- 文字は M+ BITMAP FONTS の12ドット（`assets/fonts/mplus-12.woff2`、変換は `scripts/mplus-to-woff2.py`。M+にない字だけ DotGothic16）。スマホ（幅320px以上、ボタン44px以上）とキーボード操作の両方に対応する。
- 点滅や揺れは `prefers-reduced-motion` と設定で弱められるようにする。
- 素材を追加したら `assets/LICENSES.md` に出典と、ファイルの名前・枚数を記録する（`tests/unit/ledger.test.ts` が見つける）。**第三者作品（恐怖の世界、アイアムアヒーローなど）の文章・絵・音・固有名称は使わない。**

## コードの地図（P4）

- `src/core/engine.ts`：入口。`step(状態, コマンド) → 次の状態`。探索、イベント、クエスト（5本の選び方・ルート別の結末）、拠点と襲撃、持ち物、車の修理、脱出
- `src/core/combat.ts`：AP戦闘（予約の検証、実行、予兆、騒音、増援、残響）
- `src/core/rules.ts`：時間、絶望値、体力・精神力、状態、所持品、判定、条件
- `src/core/companions.ts`：仲間（加入、信頼・恐怖、会話、気配と離脱、噛まれた仲間、呼ぶ者）と感染度（判定、進行、抑制、段階）
- `src/core/speech.ts`：エコーズの台詞を状況から選ぶ（純粋な関数。ゲームの乱数は使わない）
- `src/core/story.ts`：場面のページ、クエストの後日談、状況で変わる場所の描写（純粋な関数。状態は変えない）
- `src/core/mystery.ts`：謎を解く依頼（周回ごとの真相、調べられる場所、手がかりのメモ。シードから決まる純粋な関数）
- `src/core/leads.ts`：活路を街で見つける数え方（何回目で見つかるか、同じエリアの順番。シードから決まる純粋な関数）
- `src/core/finds.ts`：探索で見つかる物（シード・場所・探索の回数から決まる純粋な関数）と、見つかりやすい物・場所の一覧
- `src/core/march.ts`：事件（1周に1件のくじ、いま何回目か、次に会う場面。純粋な関数）
- `src/core/doubt.ts`：正常か感染者か分からない人（はじまりが出てもよいか、いま会う続き。純粋な関数）
- `src/core/odd.ts`：感染者のおかしな行動（いまの場所で会える場面、確率と回数。純粋な関数）
- `src/core/raid.ts`：拠点の襲撃（確率・相手の割合・強制発生・休む時の危なさ・判定の目標・敵の数。純粋な関数）
- `src/core/scars.ts`：狂痕（起きる時、見せる2つ、場面の組み立て。シードから決まる純粋な関数）
- `src/core/tales.ts`：主人公ごとの専用の話（いま出てよい場面、次の場所、新しく解放したごほうび。純粋な関数）
- `src/core/tutorial.ts`：チュートリアル（押せる操作、戦いの台本、説明の文、決まった出目。`c.tutorial` がある時だけ働く純粋な関数）
- `src/core/moods.ts`：仲間の、この周の様子（協力する・協力しない・感染している。シードから決まる純粋な関数）
- `src/core/scenes.ts`：屋内の場面の一覧（火炎瓶を投げられない場面。絵と共有）
- `src/core/shop.ts`：物々交換の店（価値・引き取り・値動き、シードから決まる品ぞろえ、渡す・もらう）
- `src/core/clinic.ts`：診療所（渡す数、治す、待合室の様子。乱数は使わない）
- `src/core/meta.ts`：周回で持ち越す記録（図鑑・断片・結末・知人・解放）。ランの状態から1回だけ反映する
- `src/core/types.ts`：データとラン状態の型。`src/core/content.ts`：data/ の読み込み
- `src/core/save.ts`：セーブの入れ物と検証（純粋な関数）。`src/ui/store.ts`：IndexedDBへの保存（ランと記録は別々）、1つ前の予備、書き出し・読み込み
- `src/ui/audio/`：音。`choose.ts` 場面の曲と演出（夜・絶望値・速さ・心音）を選ぶ（純粋な関数）。`cues.ts` 操作の前後の状態から効果音と鳴らす順番を決める（純粋な関数）。`music.ts` 曲を鳴らす（倒れたときの間も）。`sound.ts` 効果音を鳴らす。`output.ts` 音の出口とBGM・効果音の音量（0〜5、新しい音源には2倍でわたす）、最初の操作で音を出す、新しい音源 `player`。`noise.ts` 雨・ラジオの波形（純粋な関数）。`ambience.ts` 雨音とラジオを鳴らす
- `src/sound/`：新しい8bit音源（ゲームの曲と効果音を鳴らす）。`apu.ts` 2A03のまね（純粋）、`driver.ts` 楽譜を読み進めるドライバ・BGMと効果音のチャンネルの取り合い（純粋）、`mml.ts` 楽譜の書き方、`dpcm.ts` DPCMの録音をコードで作る、`gb/` ゲームボーイ風の音源（ゲームのBGM。`songs.ts` に曲ごとの音色と太鼓）、`data/` 曲と効果音、`render.ts`・`stream.ts` 波形にする、`worklet.ts`・`player.ts` ブラウザで鳴らす。試聴ページは `src/soundtest/`
- `src/devtools/sim.ts`：自動周回（テストと `npm run sim` で使う。脱出率・部品の数・ルートを集計）
- `src/ui/`：画面（`game.ts` 本編：探索・戦闘・都市マップ・依頼・脱出・装備・人物・記録、`boot.ts`・`bootTimeline.ts` 起動画面、`select.ts` キャラ選択、`combatLog.ts` 戦闘ログの色分けと結果の表（純粋な関数）、`plan.ts` 脱出計画の一覧と活路のボタンの文字（純粋な関数）、`rooms.ts` 拠点の部屋とコマンドの専用の画面（純粋な関数）、`equip.ts` 装備画面のくらべる数字（純粋な関数）、`craft.ts` 作業台・料理・車の改造の画面の中身（純粋な関数）、`person.ts` 人物画面の能力値と状態の一覧（純粋な関数）、`record.ts` 記録画面の中身（純粋な関数）、`saveCard.ts` 「つづきから」に出す保存の中身（純粋な関数）、`ask.ts` はい・いいえを聞くウィンドウ、`confirm.ts` 決定の押しすぎを止める（純粋な関数）、`readBack.ts` 文章の読み返し、`search.ts` 「付近を探索中…」の見え方（純粋な関数）、`tiles.ts` 拠点・エリア・選択肢・レベルアップのタイルと、地図の「拠点へ帰る」（純粋な関数）、`result.ts` リザルトの記録の表（純粋な関数）、`dice.ts` サイコロのウィンドウ、`pages.ts` ページの演出を設定に合わせる、`title.ts` タイトルと書き出し・読み込み、`records.ts` 記録画面）、`art/` ドット絵（`scenes.ts` 場面、`sprites.ts` エコーズ、`sceneArt.ts` 用意された場面の絵の組み立て、`cityMap.ts` 地図の背景の街（純粋な関数）、`blood.ts` 血しぶき、`shade.ts` 仮の黒い影、`ink.ts` 白黒変換と顔の絵、`standin.ts` 絵がまだない場面・敵の代わりの一覧）
- `scripts/validate-data.mjs`：データ検証（参照先、選択肢の数、効果の数、数値の基準、到達可能性）

## 用語

- **画面での呼び名（GDD C72）**：全体の目的は「**脱出計画**」、1つ1つの行き先（部品1つにつき1本）は「**活路**」、サブは「**寄り道**」、クエストの主は「活路をふさぐ者」。「依頼」「クエスト」「サブ」「本編」は**画面に出さない**（`tests/unit/plan.test.ts` が見つける）。プログラム・データ・文書の中の名前（`quest` など）と、この指示書の「依頼」「クエスト」はそのまま。
- **手帳の文**：まだ見つけていない活路の代わりに、場所の名前といっしょに出す短い文（クエストのデータの `note`）。どんな部品が、なぜそこにありそうかを書く（GDD C75）。題名は書かない。**前ぶれ**：見つかる前の探索の最後に足す文。**発生の場面**：見つかる時に出る場面（`kind: "call"`）。
- 感染者：**エコーズ**（1体は「エコー」）。死体ではなく生きた人間（「生前」と書かない）。元の暮らしの言葉と習慣（残響）を繰り返し、全員が全力疾走する。
- 舞台：**1989年**の灰見市（盆地の地方都市）。携帯電話・インターネット・カーナビなどは出さない。看護師は「看護婦」と書く。
- 初期キャラ：早瀬 葵、高梨 美穂、久我 拓也、白石 七海。

## 作業の進め方

1. 小さな単位で実装し、ロジックにはテストを書く。
2. 仕様を変えたり、GDDにない判断をしたりしたら `docs/decisions.md` に1行追記する。GDDの[保留]項目を勝手に確定しない。
3. 段階の終わりに、公開URLと「変わったこと」の短い一覧をディレクターに伝える。
