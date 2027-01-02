# 素材台帳

本作で使う素材の出典と権利状態を記録する（GDD 4.2）。第三者のゲーム素材は使わない。

- `assets/` の絵と文字のファイルは、1つ残らず、下の表の「素材」の欄に名前を書く（`*`＝どんな字でも、`{a,b}`＝aかb）。1つのファイルが2つの行に当たる時は、くわしく書いてある行のもの。「○枚」「○個」は、その行のファイルの数。
- 書きもれと数のずれは、`tests/unit/ledger.test.ts` が見つける。
- フォントのライセンスの全文は `public/licenses.txt`（公開ページにも置く：https://yoiyami-soft.github.io/roadkill-browser/licenses.txt ）。

| 素材 | 用途 | 出典 | ライセンス | 備考 |
|---|---|---|---|---|
| M+ BITMAP FONTS 12ドット1個（`assets/fonts/mplus-12.woff2`） | 画面の文字 | 森下浩司（Ubuntu の xfonts-mplus から取得） | M+ のライセンス（改変の有無・商用を問わず、自由に利用・複製・再配布できる。無保証） | `scripts/mplus-to-woff2.py` で形式を変換。ドットの形は変えていない。▶ ☐ ☑ ✓ © の5つは本作で描き足した |
| DotGothic16 | 日本語・英字フォント | Fontworks（@fontsource/dotgothic16 経由） | SIL Open Font License 1.1 | npmパッケージから同梱 |
| タイトル背景 | タイトル画面のドット絵 | 本作オリジナル（`src/ui/titleScene.ts` でコード描画） | 本作 | いまは使っていない（2026-12-21から、用意された絵。下の「タイトル画面の絵」） |
| 効果音（前の音源） | カーソル・決定・文字送り・噛まれた・火炎瓶・叫び声・増援・レベルアップ・仲間・部品・脱出 | 本作オリジナル（`src/ui/sfx.ts` で生成） | 本作 | P4後半⑥で9つ追加。版0.4.2で新しい8bit音源に置きかえ、2026-12-22にファイルを消した |
| ファビコン | ブラウザのタブ | 本作オリジナル（`index.html` 内のSVG） | 本作 | |
| 場面のドット絵（拠点・住宅街・商店街・老人の家・居間・ガレージ・写真館） | 探索・イベント・戦闘の背景 | 本作オリジナル（`src/ui/art/scenes.ts` でコード描画） | 本作 | はじめの版の絵。用意された絵を読み込むまでのあいだと、読み込めない時だけ出る |
| エコーズのドット絵（帰宅者・店員・配達員・老人） | 戦闘の敵 | 本作オリジナル（`src/ui/art/sprites.ts` の文字マップ） | 本作 | はじめの版の絵。用意された絵を読み込むまでのあいだと、読み込めない時だけ出る |
| コマンドのアイコン（37個、16×16） | 拠点・エリア・選択肢・レベルアップのタイル、地図の場所と「拠点へ帰る」、下のメニュー | 本作オリジナル（`src/ui/art/cmdIcons.ts` の文字の地図） | 本作 | GDD C84〜C86・C100・C114で追加 |
| 地図の背景（灰見市の街、200×160） | 地図 | 本作オリジナル（`src/ui/art/cityMap.ts` がコードでかく） | 本作 | GDD C114で追加 |
| 特性・狂痕の絵60個（16×16） | 特性・狂痕を選ぶ画面、人物画面 | 本作オリジナル（`src/ui/art/traitIcons.ts` がコードでかく） | 本作 | GDD C133で追加 |
| 顔の絵（早瀬 葵・高梨 美穂） | 上の欄 | 本作オリジナル（`src/ui/art/ink.ts` の文字マップ） | 本作 | P1手直しで追加 |
| 場面のドット絵（病院・病棟・電源室・配送センター・横転したバス・幹線道路・ガソリンスタンド・郊外道路・北橋） | 探索・イベント・脱出の背景 | 本作オリジナル（`src/ui/art/scenes.ts` でコード描画） | 本作 | はじめの版の絵。用意された絵を読み込むまでのあいだと、読み込めない時だけ出る |
| エコーズのドット絵（通勤者・看護師・運転手・群れ・院長・所長） | 戦闘の敵 | 本作オリジナル（`src/ui/art/sprites.ts` の文字マップ） | 本作 | はじめの版の絵。用意された絵を読み込むまでのあいだと、読み込めない時だけ出る |
| 顔の絵（拓也・七海） | 上の欄・キャラ選択 | 本作オリジナル（`src/ui/art/ink.ts` の文字マップ） | 本作 | P2で追加 |
| 顔の絵（三枝 透子） | 上の欄・キャラ選択 | 本作オリジナル（`src/ui/art/ink.ts` の文字マップ） | 本作 | P3で追加 |
| 顔の絵14枚（主人公5人・仲間8人・八木 ふさえ）`assets/faces/face_{aoi,miho,takuya,nanami,toko,sayuri,gen,chizuru,otsuka,makoto,mio,kato,ritsu,yagi}.png` | 上の欄・人物・キャラ選択・八木質店 | ディレクター提供（2026-12-22に2回差し替え。今の絵は face-1bit-dither.zip。元のファイル名 char_01_hayase_aoi_face_96x96.png など） | 本作 | AI生成（ディレクターが作成） |
| 胸から上の絵14枚（同じ14人）`assets/busts/bust_{aoi,miho,takuya,nanami,toko,sayuri,gen,chizuru,otsuka,makoto,mio,kato,ritsu,yagi}.png` | キャラ選択・仲間と話す画面・八木質店 | ディレクター提供（2026-12-22。元のファイル名 char_01_hayase_aoi_bust_256x288.png など） | 本作 | AI生成（ディレクターが作成） |
| 敵の絵21枚（感染者17種・人間4種）`assets/enemies/enemy_{homecomer,commuter,clerk,courier,student,guard,fireman,nurse,driver,screamer,giant,swarm,fisher,oldman,director,broadcaster,foreman,looter,vigilante,survivor,leader}.png` | 戦闘の敵（全種） | ディレクター提供（2026-12-21。老人 enemy_oldman.png は2026-12-22、叫び手 enemy_screamer.png は2026-12-24に差し替え） | 本作 | AI生成（ディレクターが作成）。256×384、1bitの白黒 |
| 倒れた敵の絵 21枚 `assets/enemies/enemy_down_{homecomer,commuter,clerk,courier,student,guard,fireman,nurse,driver,screamer,giant,swarm,fisher,oldman,director,broadcaster,foreman,looter,vigilante,survivor,leader}.png` | 戦闘の結果の画面 | ディレクター提供（2026-12-22。叫び手 enemy_down_screamer.png は2026-12-24に差し替え） | 本作 | AI生成（ディレクターが作成）。512×288、白黒と赤 |
| 場面の絵66枚（昼33・夜33） `assets/scenes/scene_{city_panorama,residential,oldhouse,livingroom,garage,shopping,photoshop,pawnshop,depot,hospital,ward,corridor,powerroom,highway,bus,gasstation,koban,escape_road,escape_bridge,station,concourse,platform,building,school,gym,industrial,workshop,river,farm,library,safehouse_01,safehouse_02,safehouse_03}.png`・`scene_{city_panorama,residential,oldhouse,livingroom,garage,shopping,photoshop,pawnshop,depot,hospital,ward,corridor,powerroom,highway,bus,gasstation,koban,escape_road,escape_bridge,station,concourse,platform,building,school,gym,industrial,workshop,river,farm,library,safehouse_01,safehouse_02,safehouse_03}_night.png`、重ね絵2枚 `overlay_{blockade,fire}.png` | プロローグ・探索・イベント・拠点・店・脱出の背景、崩壊の重ね絵 | ディレクター提供（2026-12-22） | 本作 | AI生成（ディレクターが作成）。512×288、1bitの白黒（重ね絵は透明つき、炎は赤）。雑居ビルの夜は、ディレクターの昼と夜の絵から組み立てた。駅のコンコース・駅前・北橋・郊外道路の夜は、端の枠線などを消した |
| 拠点のコマンドの絵10枚 `assets/scenes/scene_act_*.png` | 休む・料理・入浴・ニュース3種・作業台・物置・バリケード・車の修理の画面 | ディレクター提供（2026-12-22） | 本作 | AI生成（ディレクターが作成）。512×288、1bitの白黒 |
| 物語の挿絵18枚 `assets/scenes/scene_ev_garage_*.png`、持ち物「退院祝いの写真」1枚 `assets/items/item_k_couple_photo.png` | 依頼「閉ざされたガレージ」 | ディレクター提供（2026-12-23）。持ち物の絵は、挿絵 photo から切り出して作った。closet の赤い目に瞳と白目を描き足した | 本作 | AI生成（ディレクターが作成）。512×288、白黒と赤 |
| 物語の挿絵16枚 `assets/scenes/scene_ev_hosp_*.png`、持ち物「さとみちゃんの薬」「革の帯の鍵」2枚 `assets/items/item_k_dose.png`・`item_k_strap_key.png` | 依頼「23時の院内放送」 | ディレクター提供（2026-12-23） | 本作 | AI生成（ディレクターが作成）。wait（薬局）の奥さんに髪を描き足した。挿絵は512×288、白黒と赤。持ち物は64×64、透明つきの白黒 |
| 物語の挿絵13枚 `assets/scenes/scene_ev_school_*.png`、持ち物「リクエストの葉書」「交換日記」「リボンのかかったレコード」3枚 `assets/items/item_k_request.png`・`item_k_exchange.png`・`item_k_gift.png` | 依頼「屋上からのSOS」 | ディレクター提供（2026-12-23） | 本作 | AI生成（ディレクターが作成）。yard_near（近づいた生徒たち）の目を赤く塗った。挿絵は512×288、白黒と赤。持ち物は64×64、透明つきの白黒 |
| 物語の挿絵11枚 `assets/scenes/scene_ev_father_*.png`、持ち物「黄色い帽子」「子どもの熱さまし」2枚 `assets/items/item_k_cap.png`・`item_k_fever.png` | 依頼「帰らない父親」 | ディレクター提供（2026-12-23） | 本作 | AI生成（ディレクターが作成）。closet（押し入れの目）の目を赤く塗った。挿絵は512×288、白黒と赤。持ち物は64×64、透明つきの白黒 |
| 物語の挿絵19枚 `assets/scenes/scene_ev_pro_*.png` | 導入の話 | ディレクター提供（2026-12-24） | 本作 | AI生成（ディレクターが作成）。512×288、白黒と赤 |
| 場所の挿絵57枚 `assets/scenes/scene_ev_（shop・res・hospout・sta・schout・hwy・ind・rivout）_*.png` | 着いた時の場面 | ディレクター提供（2026-12-24） | 本作 | AI生成（ディレクターが作成）。512×288、白黒と赤。駅前の2枚（`sta_back`・`sta_side`）は、台の上の銅像を2体から1体に直した |
| 結末の絵14枚 `assets/scenes/scene_ev_ed_*.png` | リザルト画面 | ディレクター提供（2026-12-24） | 本作 | AI生成（ディレクターが作成）。512×288、白黒と赤。`dawn`・`rain` は端に残った1ドットの白い線を消した |
| 影の絵27枚 `assets/scenes/scene_ev_shade_*.png` | 全8か所の遭遇の前置き「影」 | ディレクター提供（2026-12-24） | 本作 | AI生成（ディレクターが作成）。512×288、1bitの白黒 |
| 発生の挿絵10枚 `assets/scenes/scene_ev_call_*.png` | 活路が見つかる時の場面 | ディレクター提供（2026-12-24） | 本作 | AI生成（ディレクターが作成）。512×288、1bitの白黒 |
| 小さな依頼の挿絵30枚 `assets/scenes/scene_ev_factory_*.png`・`scene_ev_delivery_*.png`・`scene_ev_bus_*.png`・`scene_ev_gas_*.png`・`scene_ev_station_{cake,dark,fingers,platform,salute,window}.png` | 小さな依頼5本とサブクエスト | ディレクター提供（2026-12-25） | 本作 | AI生成（ディレクターが作成）。512×288、白黒と赤。赤の色をほかの挿絵とそろえ、7枚は文章に合わせて一部をかき直した（ディレクター承認） |
| 場面7枚 `assets/scenes/scene_{recordshop,firehouse,checkpoint,factory,partsroom,tireshop,yukiehouse}.png`、挿絵5枚 `scene_ev_school_{room,swing,sheet,chindon}.png`・`scene_ev_levelup.png` | 組Aの新しい場面、レベルアップの演出 | ディレクター提供（2026-12-25） | 本作 | AI生成（ディレクターが作成）。512×288、白黒（ちんどん屋の列の目だけ赤）。前の `scene_factory` は `scene_workshop` に名前を変えて残した |
| 敵の絵7枚と、差し替えた工場長 `assets/enemies/enemy_{mother,manager,father,busdriver,swarm_gas,swarm_platform,levee}.png`（`enemy_foreman.png` は差し替え）、倒れた絵7枚 `assets/enemies/enemy_down_{mother,manager,father,busdriver,swarm_gas,swarm_platform,levee}.png` | 戦闘、戦闘の結果の画面 | ディレクター提供（2026-12-25） | 本作 | AI生成（ディレクターが作成）。256×384と512×288、白黒と赤 |
| 物語の挿絵12枚 `assets/scenes/scene_ev_river_*.png`、持ち物「半鐘の木槌」「水門のハンドル」「『とめ』の手ぬぐい」3枚 `assets/items/item_k_mallet.png`・`item_k_gate_handle.png`・`item_k_tenugui.png` | 依頼「川沿いの農機具小屋」 | ディレクター提供（2026-12-23） | 本作 | AI生成（ディレクターが作成）。挿絵は512×288、白黒と赤。持ち物は64×64、透明つきの白黒 |
| 持ち物「風呂敷包み」1枚 `assets/items/item_k_bundle.png` | 装備画面 | ディレクター提供（2026-12-23） | 本作 | AI生成（ディレクターが作成）。64×64、透明つきの白黒 |
| 料理の絵4枚 `assets/items/item_c_onigiri.png`・`item_c_tea.png`・`item_c_zosui.png`・`item_c_bento.png` | 装備画面・料理 | ディレクター提供（2026-12-25） | 本作 | AI生成（ディレクターが作成）。64×64、透明つき |
| 料理の絵2枚 `assets/items/item_c_miso.png`・`item_c_curry.png` | 装備画面・料理 | ディレクター提供（2026-12-26） | 本作 | AI生成（ディレクターが作成）。64×64、透明つき |
| アイテムの絵6枚 `assets/items/item_w_home_knife.png`・`item_x_grip.png`・`item_x_shoes.png`・`item_x_dictionary.png`・`item_x_prayer.png`・`item_x_armband.png` | 装備画面・八木質店 | ディレクター提供（2026-12-26） | 本作 | AI生成（ディレクターが作成）。64×64、透明つきの白黒 |
| 調べる場面の挿絵25枚 `assets/scenes/scene_ev_search_○○.png`、書き直した場面の挿絵3枚 `scene_ev_bus_{straps,collar}.png`・`scene_ev_school_far.png` | 物語 | ディレクター提供（2026-12-26） | 本作 | AI生成（ディレクターが作成）。`search_school_script` の赤えんぴつだけ黒に直した |
| 活路の途中の戦いの挿絵10枚 `assets/scenes/scene_ev_{bus_queue,bus_drawing,delivery_cart,school_shoes,father_back,garage_neighbor,hosp_lift,hosp_flowers,river_angler,river_creel}.png` | 物語 | ディレクター提供（2026-12-26） | 本作 | AI生成（ディレクターが作成）。`hosp_lift` はボタン盤を描き直し、`bus_drawing` は子どもの字（IPAゴシックを崩したもの）、`hosp_flowers` はカードの字を足した |
| 拠点の襲撃の挿絵22枚と、数字を足した1枚 `assets/scenes/scene_ev_raid_*.png` | 物語 | ディレクター提供（2026-12-26） | 本作 | AI生成（ディレクターが作成）。字・赤い目・窓・地図の線など7枚に、こちらで手を入れた（`docs/raid-illustrations.md`） |
| 街の崩壊と「駅前の最後の明かり」の挿絵19枚 `assets/scenes/scene_ev_fall_{blackout,fire,fuel,horde,police,silence,water}.png`・`scene_ev_station_{battery,bell,bus,clerk,guard,kamiya,kamiya_floor,key,lastbell,silent,tickets,tunnel}.png` | 街の崩壊の知らせ・活路「駅前の最後の明かり」 | ディレクター提供（2026-12-27） | 本作 | AI生成（ディレクターが作成）。512×288。4枚は、時計の針・字・赤い点を手直し |
| 状態異常が付くイベント8本の挿絵14枚 `assets/scenes/scene_ev_hurt_○○.png` | イベント（GDD C99） | ディレクター提供（2026-12-27） | 本作 | AI生成（ディレクターが作成）。512×288。時計店の1枚は、時計の針を手直し |
| 夜だけの出来事8本の挿絵9枚 `assets/scenes/scene_ev_night_○○.png` | イベント（GDD C102） | ディレクター提供（2026-12-27） | 本作 | AI生成（ディレクターが作成）。512×288 |
| 夜の場所の絵8枚 `assets/scenes/scene_{checkpoint,yukiehouse,recordshop,firehouse,factory,partsroom,tireshop,convenience}_night.png` | 場面（夜） | ディレクター提供（2026-12-27） | 本作 | AI生成（ディレクターが作成）。512×288 |
| 寄り道「帰らない見張り」の挿絵5枚 `assets/scenes/scene_ev_gas_{shota,spill,bottles,smile,sleeve}.png`、場面1枚 `scene_convenience.png`、差し替え `assets/enemies/enemy_swarm_gas.png`・`enemy_down_foreman.png` | 物語・戦闘 | ディレクター提供（2026-12-25） | 本作 | AI生成（ディレクターが作成） |
| アイテムの絵47枚 `assets/items/item_a_{glove,kendo,leather,magazine}.png`・`item_b_chimes.png`・`item_c_{drink,hot_meal}.png`・`item_d_{alarm,can}.png`・`item_k_{carwash,chart,letter,logbook,parcel,photo,receipt,tunnel_key}.png`・`item_m_{bandage,disinfect,medkit,painkiller,suppressant}.png`・`item_t_{lantern,molotov,repair_kit,toolbox}.png`・`item_v_{bumper,mesh}.png`・`item_w_{big_wrench,crowbar,fire_axe,golf_club,iron_pipe,kitchen_knife,machete,nail_bat,pipe_spear,shovel,wrench}.png`・`item_x_{calipers,charm,flashlight,lighter,notebook,penlight,postmap,whistle}.png`、素材の絵12枚 `assets/items/material_{battery,bottle,cloth,food,fuel,medicine,metal,nails,rubber,tape,water,wood}.png` | 装備画面 | ディレクター提供（2026-12-22） | 本作 | AI生成（ディレクターが作成）。64×64、透明つきの白黒＋赤。届いたのは51枚と10枚で、食料と水の2枚は素材に移し（2026-12-25）、鍵の1枚は使わなくなったので消した（2026-12-23） |
| アイテムの絵1枚 `assets/items/item_w_sturdy_tool.png`（ロックハンマー。前のレンチの絵から差し替え） | 装備画面・八木質店 | ディレクター提供（2027-01-02） | 本作 | AI生成（ディレクターが作成）。64×64、透明つきの白黒 |
| アイテムの仮の絵（種類ごと12種と素材） | 装備画面 | 本作オリジナル（`src/ui/art/icons.ts` の文字マップ） | 本作 | 装備画面の改修で追加。`assets/items/` の絵が届いたものから差し替わる |
| BGM 9曲（前の音源） | タイトル・拠点・探索・戦闘・主・最後の危機・脱出・ゲームオーバー | 本作オリジナル（`src/ui/audio/songs.ts` の楽譜を `src/ui/audio/synth.ts` でコード生成） | 本作 | P4後半⑥で追加。版0.4.2で新しい8bit音源に置きかえ、2026-12-22にファイルを消した |
| 環境音（雨音・ラジオのノイズ） | 雨、拠点のニュース | 本作オリジナル（`src/ui/audio/noise.ts` で固定シードの乱数から生成） | 本作 | P4後半⑥で追加 |
| 主との戦いの曲「RedZone」 | ゲームの曲（`src/sound/data/redzone.ts`）、サウンドテスト | ディレクターの自作曲（ゲームボーイ用のファイルを受け取り、音の並び・音色・太鼓を読み取って書いた） | 本作 | 2026-12-29。自作であることはディレクターに確認した。受け取ったファイルは入れていない |
| 通常戦闘の曲「Underpulse」 | ゲームの曲（`src/sound/data/underpulse.ts`）、サウンドテスト | ディレクターの自作曲（ゲームボーイ用のファイルを受け取り、音の並び・音色・太鼓を読み取って書いた） | 本作 | 2026-12-29。自作であることはディレクターに確認した。これまでの参考曲4つとは重ならないことを数値で確かめた。受け取ったファイルは入れていない |
| 新しい8bit音源（BGM 10曲＋前の案10曲・効果音33種＋このゲームだけの7種・聴き比べ用の前の効果音50種・DPCMの録音24） | ゲームの曲と効果音（版0.4.2、2026-12-21）、サウンドテスト（`soundtest.html`） | 本作オリジナル（`src/sound/data/` の楽譜を `src/sound/` の2A03風の音源（ゲームのBGMは、`src/sound/gb/` のゲームボーイ風の音源で鳴らす）でコード生成。DPCMの録音も `src/sound/dpcm.ts` で生成） | 本作 | 2026-12-21 試作。脱出の曲・戦闘曲・主との戦いの曲はディレクターの参考音源（3つ）を解析して作りの手がかりにしたが、参考音源の音・音の並びは使っていない（リポジトリにも入れていない） |
| タイトル画面の絵（狂人街 ROADKILL、トンネルと止まった車、感染者とおびえる顔）1枚`assets/title/title.png` | タイトル画面の背景（題字も絵に入っている） | ディレクター提供（2026-12-30、512×384の白黒。前の絵は2026-12-21、256×144） | 本作 | AI生成（ディレクターが作成） |
| 呼ぶ者（去った仲間）の絵8枚 `assets/enemies/enemy_{sayuri,gen,chizuru,otsuka,makoto,mio,kato,ritsu}.png` と倒れた絵8枚 `assets/enemies/enemy_down_{sayuri,gen,chizuru,otsuka,makoto,mio,kato,ritsu}.png`、まだ使っていない12枚 `assets/pending/enemy_*.png` | 戦闘、戦闘の結果の画面 | ディレクター提供（2026-12-27） | 本作 | AI生成（ディレクターが作成）。256×384・512×288、白黒と赤 |
| 桐野医院の待合室1枚 `assets/scenes/scene_clinic.png`、桐野 正一の胸から上1枚 `assets/busts/bust_kirino.png` | 診療所の画面 | ディレクター提供（2026-12-27） | 本作 | AI生成（ディレクターが作成）。手は入れていない |
| 街のニュースの挿絵30枚 `assets/scenes/scene_ev_news_○○.png` | 拠点の「ニュースを見る」（GDD C104） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| どこでも起きる街の出来事8本の挿絵12枚 `assets/scenes/scene_ev_any_○○.png` | 場所を移った時の出来事（GDD C105） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 事件「行進」の挿絵7枚 `assets/scenes/scene_ev_march_○○.png` | 拠点へ帰る道の事件（GDD C106） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 「バスを待つ女」の挿絵7枚 `assets/scenes/scene_ev_doubt_bus_○○.png` | 正常か感染者か分からない人の1本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 「曇った窓」の挿絵12枚 `assets/scenes/scene_ev_doubt_window_○○.png` | 正常か感染者か分からない人の3本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 「回ってきた手紙」の挿絵12枚 `assets/scenes/scene_ev_doubt_letter_○○.png` | 正常か感染者か分からない人の4本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 「証明写真」の挿絵14枚 `assets/scenes/scene_ev_doubt_photo_○○.png` | 正常か感染者か分からない人の5本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 「三十九度五分」の挿絵17枚 `assets/scenes/scene_ev_doubt_fever_○○.png` | 正常か感染者か分からない人の6本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 「赤い手」の挿絵17枚 `assets/scenes/scene_ev_doubt_hand_○○.png` | 正常か感染者か分からない人の7本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない。赤は、さび止めの塗料と感染者の目 |
| 「こだま」の挿絵18枚 `assets/scenes/scene_ev_doubt_echo_○○.png` | 正常か感染者か分からない人の8本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない。赤は、感染者の目だけ |
| 「感染者のおかしな行動」の挿絵12枚 `assets/scenes/scene_ev_odd_○○.png` | 感染者のおかしな行動の6本（GDD C109） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない。赤は、感染者の目だけ |
| 作り直した出来事の挿絵36枚 `assets/scenes/scene_ev_{esc_bridge,esc_road,comp,hosp_call}_*.png`・`scene_ev_tf_{order,records,report_seat,report_window,voicemail_hall,voicemail_phone}.png` | 脱出・仲間・真相・「ナースコール」（GDD C112） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない。赤は、感染者の目だけ |
| 住宅街の出来事の挿絵11枚 `assets/scenes/scene_ev_res_（door・slip・can・note）_○○.png` | 住宅街のふつうの出来事4本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ（`res_slip_box` の鉛筆の先の赤い点3つを、黒に直した） |
| 商店街の出来事の挿絵12枚 `assets/scenes/scene_ev_shop_（super・song・tent・tool・back）_○○.png` | 商店街のふつうの出来事5本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ |
| 病院地区の出来事の挿絵10枚 `assets/scenes/scene_ev_hosp_（kids・round・meal）_○○.png` | 病院地区のふつうの出来事3本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ |
| 学校地区の出来事の挿絵11枚 `assets/scenes/scene_ev_sch_（music・yard・nurse・note）_○○.png` | 学校地区のふつうの出来事4本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ |
| 駅前の出来事の挿絵12枚 `assets/scenes/scene_ev_sta_（board・scream・locker・park）_○○.png` | 駅前のふつうの出来事4本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ（`sta_park_near` の手と肩の赤い点4つを、黒に直した） |
| 幹線道路の出来事の挿絵13枚 `assets/scenes/scene_ev_hw_（taxi・roof・run・fire）_○○.png` | 幹線道路のふつうの出来事4本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ |
| 工業地帯の出来事の挿絵14枚 `assets/scenes/scene_ev_ind_（meal・fire・gate・glove）_○○.png` | 工業地帯のふつうの出来事4本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ |
| 河川・郊外の出来事の挿絵14枚 `assets/scenes/scene_ev_riv_（fish・bridge・shrine・crow）_○○.png` | 河川・郊外のふつうの出来事4本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は、感染者の目だけ |
| 人間の出来事の挿絵20枚 `assets/scenes/scene_ev_hum_（check・trap・cat・loot・office・gate・tag）_○○.png` | 人間の出来事7本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は使っていない |
| 雨の日の出来事の挿絵10枚 `assets/scenes/scene_ev_rain_（pipe・umb・flood）_○○.png` | 雨の日の出来事3本（GDD C113） | ディレクター提供（2026-12-29） | 本作 | AI生成（ディレクターが作成）。512×288。赤は感染者の目だけ |
| 災厄の挿絵8枚 `assets/scenes/scene_ev_cal_○○.png` と、雨の真相の挿絵6枚 `assets/scenes/scene_ev_{tf_bottles,tf_dolls,tf_oldman,tf_pilot,ed_truth_cloud,ed_truth_stars}.png` | 災厄8つの始まりの話（GDD C117）、雨の真相（GDD C134） | ディレクター提供（2026-12-30） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない。赤は、感染者の目と「靴の中の血」だけ |
| 葵の話「五人目」の挿絵6枚 `assets/scenes/scene_ev_tale_aoi_○○.png` と、発煙筒の絵1枚 `assets/items/item_t_flare.png` | 主人公ごとの専用の話（GDD C135・C136） | ディレクター提供（2026-12-31） | 本作 | AI生成（ディレクターが作成）。512×288と64×64。`line` は、まぎれた赤い点2つ（8点）を黒に直した |
| 美穂の話「もうすぐだね」の挿絵6枚 `assets/scenes/scene_ev_tale_miho_*.png` と、持ち物の絵2枚 `assets/items/item_t_{pistol,bullet}.png` | 主人公ごとの専用の話（GDD C138） | ディレクター提供（2026-12-31） | 本作 | AI生成（ディレクターが作成）。512×288と64×64 |
| 七海の話「また今夜ね」の挿絵7枚 `assets/scenes/scene_ev_tale_nanami_*.png` と、持ち物の絵2枚 `assets/items/item_t_{shotgun,shell}.png` | 主人公ごとの専用の話（GDD C139） | ディレクター提供（2026-12-31） | 本作 | AI生成（ディレクターが作成）。512×288と64×64。`windows` は、右の人の目に赤い点を足した |
| 拓也の話「急がないから」の挿絵6枚 `assets/scenes/scene_ev_tale_takuya_*.png` と、軽トラックの絵2枚 `assets/scenes/scene_{safehouse_truck,ev_ed_dawn_truck}.png`、こちらで直した絵1枚 `scene_ev_esc_road_open_truck.png` | 主人公ごとの専用の話と、軽トラック（GDD C140） | ディレクター提供（2026-12-31） | 本作 | AI生成（ディレクターが作成）。512×288。`scene_ev_esc_road_open_truck.png` は、`scene_ev_esc_road_open.png` の下の端の車を外して作った物 |
| 透子の話「十三行目」の挿絵7枚 `assets/scenes/scene_ev_tale_toko_*.png` | 主人公ごとの専用の話（GDD C142） | ディレクター提供（2026-12-31） | 本作 | AI生成（ディレクターが作成）。512×288。`listen` は、目の外にずれていた母の左目の赤を、目の中に動かした |
| ホームセンターの絵15枚 `assets/scenes/scene_{homecenter,homecenter_night,ev_home_*}.png`、`assets/enemies/enemy_{,down_}{seller,carpenter}.png`、`assets/items/item_{w_chainsaw,w_pickaxe,x_weld_mask,a_vest}.png` | 段階5のホームセンター（GDD C143） | ディレクター提供（2027-01-01） | 本作 | AI生成（ディレクターが作成）。`ev_home_wait` だけ、目の赤い点の位置を直した |
| ホームセンターの出来事と影の挿絵15枚 `assets/scenes/scene_ev_home_{cut,room,key,open,fish,hold}_*.png`・`scene_ev_shade_{ladder,cart,mirror}.png` | 段階5の出来事6本と影3つ（GDD C144） | ディレクター提供（2027-01-01） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 事件「さがしています」の挿絵7枚 `assets/scenes/scene_ev_posters_*.png` | 段階5の事件（GDD C145） | ディレクター提供（2027-01-01） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| 事件「戸口の印」の挿絵6枚 `assets/scenes/scene_ev_marks_*.png` | 段階5の事件（GDD C146） | ディレクター提供（2027-01-01） | 本作 | AI生成（ディレクターが作成）。512×288、`three` だけ、戸の線と包みの柄をこちらで直した。ほかは手を入れていない |
| 崩壊「橋の閉鎖」「市民の暴徒化」の挿絵2枚 `assets/scenes/scene_ev_fall_bridge.png`・`scene_ev_fall_riot.png` | 段階5の街の崩壊の知らせ（GDD C147） | ディレクター提供（2027-01-01） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
| チュートリアルの挿絵5枚 `assets/scenes/scene_ev_tut_*.png`、片桐 康夫の胸から上1枚 `assets/busts/bust_yasuo.png` | チュートリアル「二人分の茶わん」（GDD C149） | ディレクター提供（2027-01-01） | 本作 | AI生成（ディレクターが作成）。手は入れていない |
| 「床屋の椅子」の挿絵11枚 `assets/scenes/scene_ev_doubt_barber_○○.png` | 正常か感染者か分からない人の2本目（GDD C107） | ディレクター提供（2026-12-28） | 本作 | AI生成（ディレクターが作成）。512×288、手は入れていない |
