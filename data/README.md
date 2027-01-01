# data/

ゲームのコンテンツ（キャラクター、エコーズ、イベント、クエスト、アイテム、レシピなど）をJSONで置く場所。
エンジンのコードとは分離し、コードを触らずに文章や数値を追加・修正できるようにする（GDD 15.2、16章）。

P3で使っているフォルダ：

```
characters/ companions/ conditions/ endings/ enemies/ escape/ events/ fragments/ items/
locations/ materials/ quests/ recipes/ text/ traits/ world_changes/
```

- `companions/`：仲間（バフ、専用コマンド、信頼・恐怖の初期値、会話、気配・別れ・脱出の台詞、「呼ぶ者」の敵と遺品）。加入は `events/companions.json` のイベントで `{"type":"recruit"}`。書けるのは、判定の成功か、素材を1つ減らす鍵付きの選択肢だけ（GDD C111）。
- `companions/companions.json` の `strayText`：恐怖で去った仲間が「呼ぶ者」として現れた時に足す文（GDD C103）。去る時の台詞 `farewell` につなげる。26字×3行まで、`{who}`・`{me}`。
- `events/companions.json` の `mood`：仲間が「協力しない」（`no`）・「感染している」（`sick`）時の場面（GDD C141）。題名と場所は、いつもの場面と同じにする。`sick` は、選択肢の文字・判定・渡す物も同じにし（`validate:data` が見つける）、誘った結果は「呼ぶ者」との戦い。文の中の `{player}` は主人公の名前。結果の `face`（敵の絵のid）は、顔の大写し。戦いの始まりの文は `open` に書く
- `companions/voices.json`：仲間が外で話す一言と、「まかせる」の文（GDD C101）。`stat` は得意な能力、`arrive` は8か所に着いた時、`after` は `success`・`failure`・`hurt`・`fight`・`night`・`blackout`、`entrust` はまかせた時のいつもの文（`success` は書き出し。あとに、その場面の成功の文が続く）。1行19字・4行まで。
- `characters/`：操作キャラ。`kana` はカタカナ（名前の下の行に出す）、`quote` はひと言を改行してよい所で区切った並び（1つ7文字、全部で30文字まで。「」は画面で付ける）、`profile` は背景（80〜200文字、改行で段落）。
- `traits/perks.json`：部品を手に入れるたびに選べる特性（GDD C128。`characterId` があればキャラ専用、なければ共通）。`learn` は身につけた時の文（19文字×4行まで）。読む用は `docs/perks.md`（`scripts/perk-doc.py` で作る）。効果はエンジンが用意した種類だけ（`src/core/types.ts` の TraitEffect）。
- `traits/scars.json`：狂痕（GDD C132）。`scenes` は絶望値50用と75用の入口の文（`pages`）と、受け入れない時の文（`refuse`）、`choose` は選ぶ時の文、`list` は8つの狂痕（`good`・`bad` は選ぶ前に見せる効果、`sign` は兆し、`label` は選択肢の文字、`text` は選んだあとの文）。文は19文字×4行まで。効果は特性と同じ種類（TraitEffect）。出来事の形には `src/core/scars.ts` が直すので、`events/` には書かない。
- 特性・狂痕を足す時は、16×16の絵も `src/ui/art/traitIcons.ts` に足す（名前は `id` と同じ。足りないとテストが見つける）。
- `fragments/`：真相の断片。見つかる場所は、イベントの `fragment` 欄か効果 `{"type":"fragment"}`（病院の依頼の結末など）。`extra: true` は雨の真相（GDD C134）で、結末「記録者」の条件には数えず、別の枠で先に出る。

- `tales/tales.json` と `events/tales.json`：主人公ごとの専用の話（GDD C135）。`tales.json` は題・ごほうび（道具の `rewardItem`・車の `rewardVehicle`・取材の名簿 `rewardRoster` のどれか1つ。その道具・車の側にも `unlock: "（主人公のid）"`）・場面ごとの場所と手帳の文（19字×2行）。場面は、イベントの `tale: { who, step }`（1〜3）で、見終わる結果に効果 `{"type":"tale","step":n}` を書く。判定には `alone: true`、上乗せは `check.bonus`（値とわけ。条件 `if` を書くと、合う時だけ付く）。話の結果で渡す道具は、持ち物がいっぱいでも必ず持つ。話のあとは、仲間の一言は出ない。読む用は `docs/tales.md`（`scripts/tale-doc.py` で作る）。
- `escape/escape.json` の `vehicles`：脱出の車（GDD C140）。始めに使う車には `unlock` を書かない（1台だけ）。`escapeBonus` は脱出の途中の判定への上乗せ、`chosen` は入れ替えた時の文、`garage` は部品がそろう前のガレージの文、`art` はその車の時だけ差しかえる絵（いつもの絵のid → その車の絵のid）。
- 銃（`category: "gun"`）は `gun` に、`action`（どの行動で撃つか。`shoot` 拳銃・`blast` 猟銃）・`damage`・`accuracy`・`noise`・`guard`（動いている主に通る上限）・`ammo`（弾の道具）・`loaded`（探索で見つけた時に入っている弾）を書く。弾（`ammo`）は、その銃を持っている時だけ見つかる。八木質店に並ぶ弾は `shop.json` の `ammo`（道具と枠の数の並び。足す時は後ろに足す）。撃てなくなる状態には `noShoot`。
- `quests/`：1ファイル1クエスト（部品1種につき1本、P2は5本）。結末はイベントの効果 `{"type":"quest","action":"complete","ending":"normal|special|cost"}` で指定する（A=special、B=normal、C=cost）。
- `endings/`：結末。`illust` は結末の絵のid（`assets/scenes/scene_ev_（id）.png`、`ed_○○`）、`characterIllust` はキャラごとの絵（あれば `closing` の前まで出し、`closing` で `illust` に切りかえる）。**絵がなければ、いまの場所の絵のまま。あとからファイルを置くだけで、1枚ずつ出る。** `truth` は、断片が全部そろっている時だけ最後に足すページ。`linesFirst: true` は、仲間の脱出の台詞を結末の文より先に読ませる。仲間の脱出の台詞には、座っている場所を書かない（ひとりなら助手席、ふたりなら後部座席にいる）。
- 料理は `items/` に `dish: true` と `use`（回復は `hp`・`mind`、仲間の恐怖は `fear`、しばらく効く物は `meal`：短い名前 `label`、効果 `effect` は `endure` こらえる・`ap`・`mindGuard` 精神力の減り・`power` ダメージ、`value`、匂い `smell`）で、作り方は `recipes/` に `kitchen: true` と `cookText`（作った時の文）で書く。食材と水は素材（`food`・`water`）。
- 進む時間（イベントの `time`、レシピと修理の `minutes`）は **30か60だけ**。小さな動作では時間を進めない（GDD C81）。`validate:data` が確かめる。
- `locations.json` の `lootPools`：`find_（場所）` は、探索1回で見つかる物の表（GDD C83）。重みの合計を100にする（`tests/unit/finds.test.ts` が確かめる）。ほかの表は、出来事の中で使う。
- 長くいるほど危なくなる場所（GDD C143）は、場所に `deep` を書く：`finds`（1回に見つかる数）、`rarePool`（最初の探索で必ず1つ出る珍しい物の表）、`pair`（1・2・3回目から、2体で来る確率）、`join`（影の場面から始まった戦いに2体目が来た時の1行。GDD C144）、`signs`（「探索」のボタンに出す次の様子。8字まで）。
- `text/story.json` の `explore`：探索で物を見つけた時の文。`safehouse.rest` の `bleeding`・`infected`：休めないわけ（ボタンに出る）。
- `world_changes/`：街の崩壊。`not` は、同じ周に起きない崩壊（お互いに書く。脱出の道を全部ふさがないため。GDD C147）、`from` は何番目から起きるか、`effects.shopStock` は八木質店の品物の数に足す数。足す時は、知らせの挿絵（`illust`）、ニュースのヒント（`story.json` の `safehouse.news.hints`）、全部の場所の着いた時の場面が要る。条件 `worldChanges`（`any`・`value`）は、どれか1つでも起きているか。
- `escape/`：脱出車両（修理の時間と判定）、脱出ルート（ふさぐ崩壊・危険にする崩壊・危険時に加わる敵）、拠点の襲撃の数字と前後の文（`raid`）、最後の危機のイベント。
- `events/raids.json`：拠点の襲撃の場面（`kind: "raid"`、GDD C96）。`raid` に `who`（`echo` 感染者・`human` 略奪者・`owner` 持ち主・`caller` 去った仲間）、`when`（`back` 戻った時・`rest` 休んだ時。昼でも夜でも読める文にする）、`quiet`（戦いにならない回の `hidden` の値。体力が半分以下の時に使う）。戦わない選択肢には判定が要る。戦闘の `open` は始まり方3つ全部を書く。結果の効果は3つまで。去った仲間の場面では `{mate}`（名前）`{call}` `{calm}`（声）`{keep}`（遺品）が使える。
- 襲撃の場面の条件：`barricade`（`min`・`max` 段階）、`hidden`（その場面のくじの値）、`eventSeen`（その場面をこの周で見たか）。効果：`loseStored`（物置の物を1つ失う）、`breakBarricade`（1段階こわれる）、`farewell`（去った仲間と別れ、遺品をもらう）、`followed`（略奪者につけられる）。
- `events/` の `area` と `sceneId` に `"*"` を書くと、どこでも起きるイベント（絵は今いる場所）。

- 「〇〇にまかせる」は、ランダムイベントの判定に自動で出る。選択肢の `mates` に `{ "gen": { "success": "…", "failure": "…" } }` と書くと、その場面だけの文になる（その仲間の得意な判定だけ）。つかまれた時など、自分にしかできない判定には `alone: true` を書く。
- 夜だけの出来事（GDD C102）は `events/night.json`。`nightOnly: true` と条件 `night`、`maxPerRun: 1` が必ず要る。1つの場所に1本。
- どこでも起きる街の出来事（GDD C105）は `events/street.json`。`onTheWay: true`、`area` と `sceneId` は `"*"`、`maxPerRun: 1`。探索では出ず、場所を移った時に出る（確率と回数は `engine.ts` の `STREET_CHANCE`・`STREET_MAX`）。どの場所でも合う文にする。条件のある話は `weight` を大きくして、出やすくする。読む用の文書 `docs/everywhere.md` は `python3 scripts/street-doc.py` で作り直す。
- 事件は、「行進」（GDD C106）が `events/march.json`、「さがしています」（GDD C145）が `events/posters.json`、「戸口の印」（GDD C146）が `events/marks.json`。`incident` が事件の名前（`walk`・`posters`・`marks`）、`march: 1`〜`3` が何回目か。1周に出るのは1件だけで、くじは `src/core/march.ts` の `pickIncident`。拠点へ帰る道で、順番に会う（始まる時刻と間は `src/core/march.ts`）。同じ回が2つあれば、条件に合うほうが出る。目印の効果（`flag`）は、効果の数に入れない：`march_helped`＝子どもを助けた、`march_done`＝終わらせた、`posters_helped`＝兄弟を助けた、`posters_done`＝二人を会わせた、`marks_helped`＝字を隠させた、`marks_done`＝配達員の顔を上げさせた。場所の描写に足す1行は `text/story.json` の `march`、ニュースの文は `safehouse.news.march`、仲間の一言は `companions/voices.json` の `march`（どちらも、事件の名前ごと）。事件の場面だけは、続きのある選択肢も仲間にまかせられる。読む用の文書 `docs/march.md`・`docs/posters.md`・`docs/marks.md` は `python3 scripts/march-doc.py` で作り直す。
- 正常か感染者か分からない人（GDD C107）は `events/doubt.json`。`doubt: 1` がはじまり（1つの場所に1本。相手の状態を `hiddenStateRoll` で決める）、`doubt: 2` が続き（`area` は `"*"`。目印の `flag` の条件で選ぶ）。目印の名前は、続きの `id` から `ev_` を取ったもの（`doubt_bus_bag` など）。どの選択と状態でも、続きが1つだけ決まるようにする。状態で変わる文は `byHidden`、ページは条件 `hidden`。目印は効果の数に入れない。続きのある1つだけの選択肢（読み進めるボタン）も書ける。`doubtExtra: true` を付けたはじまりは、「1周に2本まで」の数に入れない。決まりは `src/core/doubt.ts`。読む用の文書 `docs/doubt.md` は `python3 scripts/doubt-doc.py` で作り直す。
- 感染者のおかしな行動（GDD C109）は `events/odd.json`。`odd: true`、1つの場所に1本、`maxPerRun: 1`、`combat` の効果は使わない。探索で敵に会うはずの時に、代わりに出る（確率と回数は `src/core/odd.ts` の `ODD_CHANCE`・`ODD_MAX`）。読み進めるだけの続き（選択肢が1つの場面）を書ける。その前の選択肢に `mates` があれば、まかせた文で話が終わり、続きの場面の効果もいっしょに受けとる。読む用の文書 `docs/odd.md` は `python3 scripts/odd-doc.py` で作り直す。
- イベントの選択肢は2〜3個、判定なし（auto）を最低1つ、結果の効果は2つまで（GDD 11.5）。
- 次の場面は `next`。`"@quest"` はクエストの次の段階へそのまま進む。
- 鍵付き（locked）の選択肢は、条件を満たしていなくても「［要：〇〇］」と表示される。

今後追加する予定のフォルダ：

```
calamities/ vehicles/ dialogue/ broadcasts/ schemas/
```

`npm run validate:data` で、JSONの読み込み、idの重複、参照先、イベントの形式、場面の到達可能性を検証する。

## 場面のページ・後日談・場所の描写

- **ページ**：イベントの場面（`nodes` の中）に `pages` を書くと、`text` と選択肢の前に1枚ずつ読ませる。クエストの結末には `epilogue`（後日談）として同じ形で書く。
- 1枚に書けるもの：`text`（必ず）、`art`（絵：場面のid、`enemy:oldman` のような顔の大写し、`scene`＝もとに戻す）、`music`（曲のid、`stop`＝止める、`scene`＝もとに戻す）、`sfx`（効果音のid）、`fx`（演出：`blood` 血しぶき・`jump` 驚かせる・`shake`・`dark`・`flash`・`noise`・`warp`）。
- 絵・音楽・血しぶきは、次に変えるまで続く。`sfx` と `fx` はそのページで1回だけ。
- ページのある場面の文章は、幅320のスマホで1行19文字・4行まで（`validate:data` が確かめる）。
- `jump` の前のページでは音楽を止めておく。文章だけで何が起きたか分かるように書く（テストで確かめる）。
- ページにも条件（`if`）を書ける。合わないページは飛ばす。
- 選択肢の結果（`success`・`failure`）にも `illust` を書ける。その結果の文を読むあいだだけ出る。
- `illust`：挿絵のid。**そのページだけ**、場面の絵の代わりに `assets/scenes/scene_ev_（id）.png`（512×288）を出す。雨・夜の暗さは重ねない。絵がまだなければ、場面の絵のまま（あとから絵を置くだけで出る）。 続くページでも同じ絵を出すときは、そのページにも書く。**選択肢といっしょの文**（場面の `text`）に挿絵を出すときは、場面（`nodes` の中）の `illust` に書く。その文が出ているあいだだけ出て、選んだ結果を読むときは場所の絵に戻る。
- `thought: true`：主人公が心の中で思ったページ。文の全体を（　）で囲み、`if` に `character` を書く。画面では、文の上に小さな顔と名前の札が付く。声に出した言葉は「　」、書いてある字は『　』（文章ガイド3.1.2）。
- `next`：めくるボタンの文字（10文字まで。「振り返る」「すき間をのぞく」など、主人公の動作）。書かなければ「次へ」。見たくない物の直前のページに使う。
- **場所の描写**：`locations.json` の `lines`。枠（`slot`）ごとに、条件（`if`）に合う最初の1つを使い、並んだ順に3つまでつなげる。`lines` がなければ `description` を出す。`mix: true` を付けると、同じ枠の条件に合う `mix` の文から1つを選ぶ（時間がたつと変わる）。
- **着いた時の場面**：`locations.json` の `arrivals`。上から見て、条件（`if`）に合う、まだ読んでいない最初の1つを、着いた時に1度だけ出す。`pages` はイベントと同じ形、`text` は読み終わったあと、行動を選ぶ画面に出る文。`illust` を書くと、その文を出しているあいだだけ、挿絵を出す。イベントのページと同じ長さの決まりがある。
- 描写と場面で使う条件：`period`（`is: ["朝", "夕"]`）、`day`（`min` 日目から。2以上）、`areaNoise`（今いる場所の気配が `min` 以上）、`arrived`（`ids` の場面のどれかを、このランで読んだか）。

## 画面での呼び名と、手帳の文

画面には「依頼」「クエスト」「サブ」と書かない。全体は「脱出計画」、1本ごとは「活路」、サブは「寄り道」（GDD C72）。

- クエストの `note`：手帳の文。まだ見つけていないあいだ、題名の代わりに、場所の名前といっしょに出す。『　』で囲み、18文字×2行まで。**どんな部品が、なぜそこにありそうか**を書き、部品の名前を必ず入れる。題名は書かない（どちらも `validate:data` が見つける）。書き出しの文は `text/story.json` の `notebook`。
- クエストの `noteArt`：手帳の文の横に出す、場所の絵（`assets/scenes/scene_○○.png` の○○）。地区の絵ではなく、文に出てくる場所を選ぶ。ほかの活路と同じ絵は使わない。
- `text/story.json` の `perkCards`：特性を選ぶ前の1枚の文。`parts` は手に入れた部品の数（0は、災厄「逃げ遅れた日」の始まり）。`growth`：感染者が強くなる知らせ（部品1〜4つ目。`effect` は変わること。数字は `src/core/rules.ts` の `GROWTH`）。どちらも19文字×4行まで。

## チュートリアル（`tutorial/tutorial.json`。GDD C149）

本編には混ざらない、専用の1つの話。`events` の書き方は、ふつうの出来事と同じで、次の物を足せる。

- `lesson`：説明の文（ページと場面に書く）。話とは別の黒い枠で出る。70文字まで
- 戦いの台本 `rounds`：1ターンずつ、敵の動き（`intent`）、予約してよい行動の並び（`plans`。どれか1つのとおりなら実行できる）、説明（`lesson`、応えたあとは `answered`）
- `steps`：拠点に戻るたびに、上から1つずつ起こること。`lessons`：移動・探索・帰り道・修理の画面の説明
- 選択肢の id が `exit:start`・`exit:title` なら、チュートリアルを終える

ふつうの出来事でも使える物：結果の `button`（文をめくるボタンの文字。なければ「次へ」）、戦闘の効果の `onFlee`（逃げ切った時に続ける場面。なければ、そこで終わる）。

## 街のニュース

`news/news.json`（GDD C104）。「ニュースを見る」で、街の様子の前に読む話。読む用の文書 `docs/news-text.md` は、`python3 scripts/news-doc.py` で作り直す。

- `stage`：1〜6＝街の崩壊の数+1、7＝報道停止のあと。1つの周で、1つの段階から1本だけ出る（`src/core/news.ts`）。
- `when`：`lit`＝停電の前だけ、`dark`＝停電のあとだけ。なければ、いつでも。`not`：ここに書いた話を見た周では出さない。
- `aim`：何を感じさせる話か。`tone`：怖がらせない話の印。どちらも読む用の文書にだけ出る。
- `pages`：1〜9枚。19文字×4行、`next`（めくるボタン）は10文字まで。
- `view`：そのページから映るもの（書かなければ、前のページのまま）。`news_○○`＝挿絵 `assets/scenes/scene_ev_news_○○.png`（まだなければ、いつものテレビかラジオの絵）、`card:字`＝字だけの画面（`|` で改行、1行8文字・2行まで）、`bars`＝色の帯、`city`＝空から見た灰見市、`tv`・`radio`・`static`・`room`。`dark` の話のほかは、テレビの枠を自動で重ねる。
- 7段階目は、最後のページのあとに街の様子を出さない。

## 活路が見つかる「発生の場面」

`events/calls.json`。クエスト1本につき1つ（`kind: "call"`）。その場所の探索の1〜3回目に、ふだんの探索の代わりに出る（GDD C73）。

- `questId`・`area`・`title`：見つかるクエストと、同じ場所・同じ題名。
- `omens`：前ぶれ2つ。見つかる前の探索の最後に、1つずつ足す。題名と部品の名前は書かない。
- `illust`：`call_○○`。場面のあいだ、ずっと `assets/scenes/scene_ev_call_○○.png` を出す。絵がなければ、その場所の絵のまま（あとから絵を置くだけで出る）。
- 場面は1つだけ。選択肢は「このまま向かう」（`"next": "@quest"`）と「場所だけ覚えておく」（中身なし）。時間や絶望値の効果は付けない。
- クエストの結末（`endings`）と街の崩壊には、絶望値の効果を書かない。部品を手に入れた時の−5・−3・−1は、エンジンが付ける。

## 謎を解く依頼（アドベンチャー形式）

大きな依頼5本（`q_garage`・`q_hospital`・`q_school`・`q_father`・`q_river`）で使う。1周に2本出て、残りの部品は `mystery` のない小さな依頼になる。クエストに `mystery` を書くと、周回ごとに真相が1つ選ばれる（シードから決まる）。

- `truths`：真相。`itemId`＝届けるもの、`stageId`＝それが手に入る寄り道の段階、`answer`＝向き合う場面で正しい選択肢のid。
- `clues`：手がかり。`texts` に**すべての真相の文**を書く（1つだけ変えて、つじつまが合わなくなるのを防ぐ）。`spot`＝調べる場面の場所、`keyFor`＝決め手になる真相。
- 調べる場面の選択肢は、どこも能力判定にする（GDD C130）。成功に文と効果 `clue`、失敗に文と効果 `searchMiss`（手がかりなしで1回分を使う）と、`next` の `cases`（`searchLeft` があれば `search`、なければ `out`）を書く。`clues` の `points`＝それ1つしか見つからなかった時に分かる行き先（真相 → 寄り道の手がかりのid）。読む用は `docs/search-checks.md`（`scripts/search-doc.py` で作る）。
- 条件 `lead`：調べて行き先が分かったか。寄り道の段階の `if` と、調べ終わり（`out`）の文に使う。
- 場面の `text` に `{ "cases": [{ "if": [条件], "text": "文" }], "else": "文" }` と書くと、条件で文が変わる。
- `offerSpots`・`alwaysSpots`・`searchLimit`：出す場所の数、必ず出す場所、調べられる回数。`keyDespair`：はじめて決め手を見つけたときの絶望値。
- 段階の `side`：その段階のあいだ、いっしょに選べる寄り道。寄り道の段階には、選べる条件（`if`）を書く。
- 効果 `clue`：手がかりをメモに残す。条件：`truth`・`clue`・`spot`・`searchLeft`・`character`、`hasItem` の `value: false`。
- `next` に `{ "cases": [{ "if": [条件], "next": "場面" }], "else": "場面" }` と書くと、条件で次の場面が変わる。
- **分かったことの整理**（`q_school`・`q_river`、GDD C79）：答えを選ぶ場面（`gate`）の最初のページと、寄り道の最後の場面 `recap`（ボタンは1つでよい）に、同じページを書く。条件 `clues`（`any` の手がかりを1つでも見つけたか。`value: false` なら1つも見つけていないか）で、**見つけた手がかりの分だけ**出す。見出しの「分かったことを、整理する。」は、どの組み合わせでも最初に1回だけ。1か所直したら、3か所とも直す（どちらもテストが確かめる）。どう答えるかは書かない。
- 選択肢は5個まで。サブクエストは、なくてもよい。

## 遭遇の前置き「影」

`events/shades.json`。探索中と移動中の遭遇の代わりに出るイベント（`kind: "shade"`）。`area` に書いた場所だけで、1ランに1度ずつ出る。1つも残っていなければ、ふつうの遭遇になる。

- `hiddenStateRoll`：影の正体と割合。影が出た時に決まり、選択では変わらない。
- `illust`：`shade_○○`。イベントのあいだ、ずっと `assets/scenes/scene_ev_shade_○○.png` を出す。絵がなければ、仮の黒い影（`src/ui/art/shade.ts`。新しい影には形を足す）。
- 読む用の文書 `docs/encounter-（場所）.md` は、`python3 scripts/encounter-doc.py` で作り直す（住宅街だけは手で直す）。絵の頼み方も、このスクリプトに書く。
- 入口の場面の `pages` は1枚で、正体がだれでも同じ文。`text` は手がかりで、`{ "byHidden": "who", "map": { "echo": "…", "person": "…" } }` と正体ごとに書く。
- 選択の結果（`success`・`failure`）は、`{ "byHidden": { "key": "who", "map": { "echo": {結果}, "person": {結果} } } }` と書くと、正体ごとに変わる。すべての正体を書く（`validate:data` が確かめる）。
- 襲ってこない人を殴ってしまった結果（精神力−2・絶望値+2）には、`struck: true` を書く。リザルトの「手にかけた人間」に数える（付け忘れは `validate:data` が見つける）。
- 効果 `combat` に足せるもの：`edge`（その戦闘だけの効果。`heard` 声を聞いた・`braced` 身構えた・`sprained` 足をくじいた・`loud` 響いた音・`struck` 先に殴った）、`open`（いつもの代わりの登場文。始まり方ごとに26字×3行まで、`{who}`・`{me}`。不意打ちには、防いだ時の `normal` も書く）、`voice`（最初のターンの敵の台詞）。影の戦闘には `open` が必ず要る。
- 主（`isBoss`）の `narration` に足す文：`known`（手がかりで応え方が分かっている時、戦いの始まり）、`heavySign`（大きな一撃の前ぶれ）、`guarded`（攻撃が深く入らない時）、`move`（主の動き `bossMove` が mending・double・growing・noisy のとき）。残響のある主は前の3つが、人間の主は `heavySign` だけが必ず要る。1行26字まで。足りない文は `validate:data` が見つける。
- 精神力を削る敵（`damageType` が `both`・`mind`）には、`nightmare`（声で悪夢になる確率。0〜1）と、`narration.nightmare`（その声が頭から離れなくなる文。26字×3行まで）が必ず要る。ほかの敵には付けない。
- 戦いでけがをさせる敵には、`wound`（`conditionId` 状態、`on` きっかけ＝`hit` 攻撃・`heavy` 大きな一撃・`grab` 掴み・`scream` 叫び、`chance` 確率）と、`narration.wound`（けがをした時の文。26字×3行まで）を付ける。片方だけの時や、その敵には起きないきっかけの時は、`validate:data` が見つける。
- 敵の `waits: true` は「手を出すまで、襲ってこない」（手を出した時の文 `narration.provoked` が要る）。`fleeBlock` は、その敵が動けるあいだ、逃走の判定から引く数（GDD C143）。
- 武器に足せるもの：`fuel`（1回の戦いで1つ使う素材。ない時は素手と同じ）、`sweep`（敵が2体いれば両方に当たる）、`guard`（動いている主に通る上限）。防具は `fleePenalty`、装身具は `biteReduce`・`grabResist`・`observePenalty`。
- 状態を足すときは、診療所の治療の文（`clinic/clinic.json` の `cures`）も書く。診療所の文は、1行19文字まで。`waiting`（入った時の待合室）と `after`（治したあと）は、治した数の順に並べ、同じ数にする（どちらも `validate:data` が確かめる）。
