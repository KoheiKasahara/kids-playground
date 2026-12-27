# クレジット / ライセンス表記

> この文書は長期的な設計・運用方針を扱う。個別機能の最新仕様は GitHub Issue、現在の詳細挙動・パラメータは実装コードとテストを正とする。ただし本書が扱う出典・ライセンス表記そのものは、素材を差し替えない限り陳腐化しない前提で維持する。

新しい画像・音源を追加、または既存素材を差し替えたときは、このファイルを必ず更新してください。

## ホームのゲームアイコン

- `public/game-icons/` のSVGは本プロジェクト用にコードで描いたオリジナルイラストです。外部の画像素材は使用していません。
- 「まほうのすなば 3D」の砂山と水辺のアイコンも、SVGの図形とグラデーションで描きました。
- 「くるくる ソフトクリーム」のホームアイコン（`public/game-icons/soft-cream.svg`）、Three.jsによるソフトクリームマシン・コーン・星型クリーム・トッピングの立体造形とワッフル柄テクスチャ、およびWeb Audio APIによる効果音はすべて本プロジェクト用にコードで制作したオリジナルで、外部の画像・音源は使用していません。

## リズム ぽんぽん

- 曲はすべて作曲者の没後70年以上たったパブリックドメインのクラシック曲・伝承曲（モーツァルト編曲の「きらきらぼし」、ベートーヴェン、ドヴォルザーク、ブラームス、ヴィヴァルディ、オッフェンバック）の旋律を、本プロジェクトで独自に単旋律化した曲データです。曲データは「ピアノであそぼう」と共有しています（`src/games/shared/music/pianoSongs.ts`）。
- メロディの音は「ピアノであそぼう」と同じピアノ音源（下記「楽器音源」を参照）を使っています。
- 打楽器・カウント・効果音は共有Web Audio基盤で合成しています。ステージ・ノーツ・太鼓の絵は、Canvas・CSSによるオリジナルのコード描画です。外部画像や追加の音源ファイルは使用していません。

## ぱたぱた おりがみ

- 折り紙のきつね・チューリップ・ふね・いぬ・コップ・せみ・かぶと・つる（正方形から一折りずつ畳む簡易シミュレーション）、紙の質感、折り目と背景は、本プロジェクトで制作したSVG・CSSによるオリジナルのコード描画です。
- 紙を折る音と完成音は共有Web Audio基盤で合成しています。外部画像・音源や追加ライブラリは使用していません。

## おえかきコロコロのもよう・ローラー・台紙

`src/games/oekaki-korokoro/` の花・星・足あと・ハート・しま模様、ローラー本体と台紙は、本アプリ用に作成したSVGパス・Canvas・CSSによるオリジナル図形です。外部の画像・音源は使用していません。

## ドットの ぼうけんのドット絵・効果音・BGM

`src/games/dot-adventure/` の主人公・いきもの・木・いわ・地面・水面・たからものなどのドット絵は、本アプリ用に手で打ったドットデータと、Canvasで実行時に生成するオリジナル図形です。効果音とBGMもWeb Audio APIで実行時に合成するオリジナル曲で、外部の画像・音源は使用していません。

## ドットの どうぶつえんのドット絵・効果音・BGM

`src/games/dot-zoo/` のどうぶつ・木・いけ・えさ・おきゃくさん・地面などのドット絵は、本アプリ用に作成した立体モデル（だえんたいの組み合わせ）をCanvasで実行時にドット絵へ焼き付けたオリジナル図形です。効果音・なきごえ・BGMもWeb Audio APIで実行時に合成するオリジナル曲で、外部の画像・音源は使用していません。

## ドットの すいぞくかんのドット絵・効果音・BGM

`src/games/dot-aquarium/` のさかな・カメ・サメ・イルカ・ペンギン・ヒトデ・クラゲ・かいそう・いわ・りゅうぼく・サンゴ・おしろ・たからばこ・水・すな・あわなどのドット絵は、本アプリ用に作成したパーツの組み合わせ（だえん・カプセル・ひれ）とノイズを、Canvasで実行時にドット絵へ焼き付けたオリジナル図形です。効果音・BGMもWeb Audio APIで実行時に合成するオリジナル曲で、外部の画像・音源は使用していません。

## バトエンのドット絵・効果音

- キャラクター、変身後の姿、月夜の天文台は、本アプリ用に OpenAI ImageGen で生成したオリジナルの確認用イラストを WebP に加工したものです。
- 影写し（`shadow.webp`）は、上記の燈騎士のイラストを本アプリ内で影色に塗り替え・左右反転し、ふちの光と目を描き足したものです。
- えんぴつは Canvas で立体形状と文字を描画し、効果音は共有 Web Audio 基盤で合成しています。

## ドットカートのドット絵・効果音・BGM

`src/games/pixel-kart/` のカート・どうぶつ・森・花・波・サンゴ・結晶・お城・路面などは、本アプリ用に作成したオリジナルのドット絵です。`sprites.ts` と `render.ts` で Canvas に描画し、`courses.ts` で4コースの形状を定義しています。`ItemGlyph.tsx` のアイテムもオリジナルの SVG 図形です。`audio.ts` のコース別BGMと効果音は Web Audio API で実行時に合成し、外部の画像・音源は使用していません。

## ドットの ぴょんぴょんランのドット絵・効果音・BGM

`src/games/dot-run/` のうさぎ・いきもの・にんじん・はてなブロック・ばね・いわのドット絵は、本アプリ用に手で打ったドットデータ（`sprites.ts`）です。そら・やま・うみ・おか・き・じめん・あしば・ほしメダル・あわなどは、`art.ts` と `render.ts` が Canvas で実行時に生成するオリジナル図形です。効果音とステージ別BGMも Web Audio API で実行時に合成するオリジナル曲で、外部の画像・音源は使用していません。

## ドットの ボンボンぼうけんのドット絵・おはなし・効果音・BGM

`src/games/dot-bomb/` のポン・ピョンタ・たまご・てき・アイテムのドット絵は、本アプリ用に手で打ったドットデータ（`sprites.ts`）です。ゆか・ブロック・はしら・かべ・ボン・とびら・ワープつぼ・ベルトコンベアは `art.ts`、ボスは `bossArt.ts`、おはなしの ぶたいは `storyArt.ts` が Canvas で実行時に描くオリジナル図形です。キャラクター・ストーリー（`story.ts`）・効果音とワールド別BGM（`sounds.ts`、Web Audio API で実行時に合成）もすべて本アプリ用のオリジナルで、外部の画像・音源は使用していません。

## ドットの モンスターぼくじょうのドット絵・効果音・BGM

`src/games/dot-monster-farm/` のモンスター6しゅ（いろちがいを ふくむ）・ふしぎな いし・おやつ・とっくんの どうぐなどのドット絵は、本アプリ用に手で打ったドットデータ（`sprites.ts`）に、Canvas で実行時に かげ・ふちどりを つけた オリジナルです。ぼくじょう・とっくん場・たいかいの かいじょう・いしの まつりの けしきと つぶの こうかは、`render.ts` が Canvas で実行時に描く オリジナル図形です。効果音と BGM も `sounds.ts` が Web Audio API で実行時に合成する オリジナル曲で、外部の画像・音源は使用していません。

## ぴたっと じしゃくの絵・効果音・BGM

`src/games/jishaku-pitatto/` のじしゃく・クリップ・くぎ・ねじ・さかな・えんぴつなどの もの、つくえ・すなば・うみ・こうじょう・こうえんの けしき、ベルトコンベア・ふうせん・あつめる はこ、さてつ・じりょくせん・かみふぶきなどの こうかは、本アプリ用に `art.ts` と `render.ts` が Canvas で実行時に描くオリジナル図形です。効果音とステージ別BGMも `sounds.ts` が Web Audio API で実行時に合成するオリジナルで、外部の画像・音源は使用していません。

## 3Dつみきのテクスチャ・効果音

`src/games/tsumiki-3d/` のつみきの もくめ・ゆかの フローリング・プレイマット・たかさの ものさしの えもじ札は、本アプリ用に Canvas で実行時に描いたオリジナル図形です。つみきの形は Three.js の標準ジオメトリ（RoundedBoxGeometry・ExtrudeGeometry・LatheGeometry）で作り、環境光は Three.js 付属の RoomEnvironment を使っています。選択ボタンのつみきアイコンもオリジナルの SVG 図形です。効果音は Web Audio API で実行時に合成し、外部の画像・音源は使用していません。

## 世界地図 (world-atlas / countries-50m.json)

世界地図の国境は [world-atlas](https://github.com/topojson/world-atlas) npmパッケージの [`countries-50m.json`](https://unpkg.com/world-atlas/countries-50m.json) を、ビルド時に静的importしてバンドルしています。実行時のCDN・地図API通信は行いません。

- 原典: Natural Earth の 1:50m Cultural Vectors（Admin 0 Countries）
- データ配布: world-atlas / Mike Bostock
- world-atlas のライセンス: ISC License
- Natural Earth の利用条件: [Public Domain](https://www.naturalearthdata.com/about/terms-of-use/)
- 本アプリでの加工: TopoJSONを一度GeoJSON Featureへ展開し、Web Mercator投影・SVGパス化、国別bboxによる表示範囲調整と旅行ルート描画を行います。国境データ自体は変更していません。

## 3D地球儀レンダリング (three-globe)

「ちきゅうぎ」（`src/games/earth-globe/`）の3D地球儀・国ポリゴン描画には [three-globe](https://github.com/vasturiano/three-globe) npmパッケージを使用しています。three.js上に国境ポリゴンを球面表示するためのライブラリで、npm経由でビルド時にバンドルし、実行時のCDN通信は行いません。表示する国境データは前述の world-atlas、国旗は flag-icons、国名は既存の国マスタを優先し、不足分を i18n-iso-countries の日本語名から生成しています。three-globe自体は地形データを持ちません。

- プロジェクト: three-globe
- リポジトリ: https://github.com/vasturiano/three-globe
- 作者: Vasco Asturiano
- ライセンス: MIT License

### MIT License 全文

```
MIT License

Copyright (c) 2019 Vasco Asturiano

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

（`node_modules/three-globe/LICENSE` の内容をそのまま転記しています。）

## 都道府県地図 (src/games/prefecture-quiz/data/prefectures.json)

都道府県境界は、[smartnews-smri/japan-topography](https://github.com/smartnews-smri/japan-topography) の `data/municipality/geojson/s0001/prefectures.json` を取得して同梱しています。外部通信には使用しません。

- 原典: 「国土数値情報（行政区域データ）」（国土交通省）
- 加工・配布: SmartNews Media Research Institute / smartnews-smri
- 本アプリでの加工: GeoJSONを静的バンドルし、SVGパスとして投影して表示。県の境界・属性は変更していません。

国土数値情報の利用条件に従い、出典を表記しています。詳細は元リポジトリおよび国土数値情報の利用規約を参照してください。

## 国旗画像 (public/flags/*.svg)

このアプリの国旗画像は [flag-icons](https://github.com/lipis/flag-icons)（`flags/4x3/<ISO 3166-1 alpha-2>.svg`）から取得しています。

- プロジェクト: flag-icons
- リポジトリ: https://github.com/lipis/flag-icons
- 作者: Panayiotis Lipiridis
- ライセンス: MIT License

flag-icons は開発依存に登録し、配布する国旗SVGと[上流ライセンス](../public/flags/LICENSE.txt)を `public/flags/` に同梱しています。一部のゲームでは、収録している国のマスタに含まれない国旗を、同じ配布物から個別に追加して再利用しています。

### MIT License 全文

```
The MIT License (MIT)

Copyright (c) 2013 Panayiotis Lipiridis

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

（`npm pack flag-icons` で取得した配布物に含まれる `LICENSE` ファイルの内容をそのまま転記しています。）

収録している国旗ファイルの一覧は `public/flags/` を、収録国の一覧は `src/games/shared/countries/countries.ts` を正としてください。

## 楽器の音源 (public/audio/)

「ピアノであそぼう」（`src/games/piano-play/`）と「リズム ぽんぽん」で使用する楽器の音源は、複数の配布元から取得したサンプルを加工して同梱しています。実行時の外部通信は行いません。

### ピアノ

- 音源名: University of Iowa Musical Instrument Samples (MIS) — Piano
- 配布元: University of Iowa Electronic Music Studios（[公式ページ](https://theremin.music.uiowa.edu/MIS.html)）
- 利用条件: 公式ページの記載により、プロジェクトでの利用に制限なし
- 加工: 元の録音から必要な音域を切り出し、無音区間を除去してMP3へ変換
- 詳細な加工記録: [`public/audio/piano/SOURCE.md`](../public/audio/piano/SOURCE.md)

### バイオリン・トランペット・フルート・木琴

- ライブラリ: [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE)（バイオリン・トランペット・フルート）、[Versilian Studios Chamber Orchestra Library (VCSL)](https://github.com/sgossner/VCSL)（木琴）
- 作者: Versilian Studios / Sam Gossner、Simon Dalzell (Ivy Audio)
- ライセンス: CC0 1.0 Universal
- 加工: 各配布物から必要なアンカー音のみを取得し、MP3へ変換
- 詳細な加工記録: [`public/audio/instruments/CREDITS.md`](../public/audio/instruments/CREDITS.md)、[`public/audio/instruments/SOURCE.md`](../public/audio/instruments/SOURCE.md)

## イラスト画像 (public/images/)

`public/images/working-vehicles/`（はたらくくるまクイズ）、`public/images/vegetables/`（おやさいクイズ）、`public/images/fruits/`（くだものクイズ）のイラストは、アプリ向けに用意したオリジナル素材です。外部の写真・イラスト素材そのものを配布画像として使用していません。はたらくくるまのイラストは「しんけいすいじゃく」の絵柄としても再利用しています（素材の追加はありません）。

2026-10-05に、はたらくくるま全30種と野菜全30種を、内蔵の画像生成ツールで個別に生成した承認済みのフラットイラストへ差し替えました。承認済みPNGの全体構図と縦横比を保ったまま最大辺768pxに縮小し、白背景のRGB WebP（quality 90、method 6）へ変換しています。切り抜きや被写体の描き直しなどの内容編集は行っていません。くだもの画像はこの差し替えの対象外です。

はたらくくるまは、日本で使われる実車についてメーカー・運営者・公的機関の写真を確認し、形状や装備の参考にしています。車名は参照元を示すもので、図面どおりの再現やメーカー公式のイラストを意味しません。車種別の参照元と型式・構成に関する留保は [かんたん](working-vehicles-easy-art.md)、[ふつう](working-vehicles-normal-art.md)、[むずかしい](working-vehicles-hard-art.md) に記録しています。

外部素材そのものを新たに採用する場合は、このセクションに素材ごとの出典・ライセンスを追記してください。

## 3D車体モデル (public/models/car-builder/*.glb)

「サーキットレース」（`src/games/circuit-racing/`）も、下記の `sports-car.glb`（SportsCar2）、`car.glb`（NormalCar2）、`suv.glb`（SUV）を再利用します。モデルの複製や新しいパックの追加は行っていません。2026-09-08に[公式Cars Pack](https://quaternius.com/packs/cars.html)と[作者の配布ページ](https://quaternius.itch.io/lowpoly-cars)でCC0を再確認しました。[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)は商用利用・改変・再配布を許可しています。既存GLBの車体形状を活かし、実行時にボディの色変更とタイヤの追加・回転を行います。

「3Dクルマづくり」（`src/games/car-builder/`）で表示する車体は、Quaternius が公開している CC0 のローポリ車両モデルを加工して同梱しています。実行時に外部サイトからモデルを取得することはありません。素材集は丸ごと取り込まず、採用した車種だけを配置しています。

- 作者: Quaternius
- 配布元: [Cars Pack](https://quaternius.com/packs/cars.html) / [Public Transport Pack](https://quaternius.com/packs/publictransport.html)
- ライセンス: CC0 1.0 Universal（Public Domain Dedication）
- 改変・商用利用: いずれも可。公式FAQで「自由に改変してよい」「クレジット不要」と明記されています

| 同梱ファイル | 元モデル名 | Pack |
| --- | --- | --- |
| `sports-car.glb` | SportsCar2 | Cars Pack |
| `car.glb` | NormalCar2 | Cars Pack |
| `suv.glb` | SUV | Cars Pack |
| `taxi.glb` | Taxi | Cars Pack |
| `police-car.glb` | Cop | Cars Pack |
| `school-bus.glb` | SchoolBus | Public Transport Pack |
| `bus.glb` | Bus | Public Transport Pack |
| `ambulance.glb` | Ambulance | Public Transport Pack |

### 本アプリでの加工

配布物に glTF 形式が含まれないため、公式の `.blend` を正として次の加工を行い、GLBへ書き出しています。変換手順は [`scripts/build-car-builder-models.py`](../scripts/build-car-builder-models.py) をそのまま正とし、同スクリプトを実行すれば同じGLBを再生成できます。

- 元のタイヤをオブジェクト単位で削除（ゲーム側の共通タイヤへ差し替えるため）
- 向き・接地・左右前後の中心を揃える。車種ごとの実寸差は、幼児が車種を見分ける手がかりなので残す
- マテリアルを Principled BSDF へ作り直し、役割の分かる名前（`Body` / `Glass` / `Trim` など）へ改名
- 面が割り当てられていないマテリアルスロットの削除

CC0のためクレジット表示の義務はありませんが、将来の出所確認のために記録しています。

### クイズ画像の配信形式

果物画像は透過と縦横比を維持し、長辺は最大768pxです。1254pxの画像はLanczosで縮小し、WebP（quality 82、method 5）で配信しています。以前のロスレス画像はGit履歴から復元できます。

野菜・はたらくくるまの画像は、2026-10-05の差し替えにより、承認済みPNGの全体構図と縦横比を保ち、最大辺768pxに縮小した白背景のRGB WebP（quality 90、method 6）で配信しています。これらはロスレス変換ではありません。以前の配布画像はGit履歴から復元できます。形式変更による素材の出典・権利の変更はありません。WebPも既存PWAのprecache対象です。

## 3Dおべんとうづくり

- 食材モデル: [Quaternius Ultimate Food Pack](https://quaternius.com/packs/ultimatefood.html)、作者 Quaternius。
- ライセンス: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。公式パックページおよびPoly Pizzaの各モデルページで確認。
- GLB取得元: [Poly Pizza版 Ultimate Food Pack](https://poly.pizza/bundle/Ultimate-Food-Pack-h3WC1gyRb4)（2026-09-08取得）。使用する5ファイルのみ `public/models/bento-builder/` に同梱。テクスチャ・外部通信は不要。

| ファイル | 元モデル・取得ページ |
| --- | --- |
| egg.glb | [Egg Fried](https://poly.pizza/m/NVrB2yd66v) |
| broccoli.glb | [Broccoli](https://poly.pizza/m/6exp0qAEVd) |
| tomato.glb | [Tomato](https://poly.pizza/m/ByggGxctjw) |
| sushi.glb | [Sushi Nigiri](https://poly.pizza/m/ea93ie9bKj) |
| carrot.glb | [Carrot](https://poly.pizza/m/l4YmYv8hFK) |

GLBは元ファイルのまま保存し、ゲーム内でサイズ・中心・底面を正規化。にんじんは横置きに調整。

上記以外のおかずと弁当箱は、本プロジェクトでThree.jsの形状から制作したオリジナルです。パックのHotdogはパン付き、Chicken Legは骨付きで、お弁当の単品おかずとしては使えないため、同じフラットシェーディングのローポリ調に合わせて自作しています（`src/games/bento-builder/bentoModels.ts` の `HANDMADE` を正とする）。外部素材の追加取得・他作者の食材パックの併用は行っていません。
SEはWeb Audioで合成（外部音源なし）。

## どうぶつのおふろ

- 犬・うさぎ・くま、汚れ・泡・しずくのSVGは本プロジェクトで作成したオリジナルのコード描画です。外部画像・音源は使用していません。
- 効果音は共有Web Audio基盤による合成音です。

## パターゴルフ

「パターゴルフ」（`src/games/putter-golf/`）のコース・壁・ふうしゃ・バンパー・木や家・おかしや きょうりゅうなどの景色、ボールの顔や星、ダッシュパネル、月や地球の模様は、Three.js の基本形状と Canvas による本プロジェクトのオリジナル描画です。効果音は共有 Web Audio 基盤による合成音です。外部の画像・3Dモデル・音源は使用していません。

## でんしゃの たび — Kenney Train Kit

「でんしゃの たび」（`src/games/train-journey/`）は [Kenney Train Kit 1.1](https://kenney.nl/assets/train-kit) の電車7モデルと枕木1モデル、共通カラーパレット、選択画面用プレビュー3点を使用します。作者は Kenney、追加クレジットは Guus Vermeulen / Tony Schaer。2026-09-10に公式配布のCC0表記と同梱ライセンスを確認しました。原本のライセンスは `public/models/train-journey/License.txt`、取得元と利用内容は同フォルダーの `SOURCE.md` に記録しています。モデルはそのまま収録し、実行時に車両の向き・配置・車輪回転を調整します。線路の連続形状、駅、橋、トンネル、周辺オブジェクト、UI、合成効果音はゲーム用に生成します。

## ざくざく たからほり

- ドット絵は `src/games/treasure-dig/` の落砂シミュレーションが1ますずつCanvasへ描くもので、画像ファイルは使いません。ステージの地形も同ディレクトリのテキストマップから生成しています。
- 砂・水・たからの動きは本プロジェクトで書いたセルオートマトンで、物理エンジンや外部コードは使用していません。
- 効果音は共有Web Audio基盤による合成音です。外部の画像・音源は使用していません。

## もりの おとどけやさん

`src/games/forest-delivery/` のきつね・どうぶつ・荷物・木・花・家・橋・畑・水面などは、本アプリ用に作成し、Canvas で描画するオリジナルのドット絵です。効果音は Web Audio API で実行時に合成しています。外部の画像・音源や追加ライブラリは使用していません。

## トントンずもう

`src/games/tonton-sumo/` の紙のおすもうさん（おもち・おにぎり・えんぴつ・ロボットなど）・箱の土俵・飾りは、本アプリ用に作成したオリジナルのSVG描画です。折った紙の立体感はSVGの変形で表現しています。効果音は共有Web Audio基盤で合成しています。外部の画像・キャラクター素材・音源は使用していません。

## どくの いきものラボ

`src/games/venom-lab/` の生き物は、本アプリ用に作成した立体モデルからプログラムで描き起こすオリジナルのドット絵（canvas、アニメーションの各コマも同じ方法で生成）、生息環境はオリジナルのドット絵（SVG）です。効果音は共有 Web Audio 基盤による合成音です。外部画像・音源は使用していません。

40種類・8エリアの生態・毒の説明は、オーストラリア博物館、オーストラリア海洋科学研究所、サンディエゴ動物園、太平洋水族館、アリゾナ・ソノラ砂漠博物館、米国国立公園局、ミシガン大学 Animal Diversity Web、沖縄県、環境省、神戸市、鹿児島県立博物館、到津の森公園、高尾599ミュージアム、トロント動物園、パフォス動物園、チェンマイ動物園、シンガポール国立公園局、アース製薬の資料を参照し、独自の短い日本語で記述しています。個別の参照先は `data.ts` とゲーム内の各解説から確認できます。和名・日本での分布は [環境省レッドリスト](https://ikilog.biodic.go.jp/rl_rdb/a/989.html)、[JAMSTEC BISMaL](https://www.godac.jamstec.go.jp/bismal/j/JODC_J-DOSS/view/9027366)、[環境省のアカハライモリ解説](https://kinki.env.go.jp/nature/odaigahara/fieldguide/raf/raf_07.html)も参照しています。「日本にもいる」は外来種を含む野外の生息を示し、日本固有種という意味ではありません。分類の細分化が進むキングコブラやマツゲハブ、オニヒトデなどは「なかま」として収録しています。

毒の段階はゲーム独自の学習用分類であり、異種間の実測値・LD50に基づく科学的ランキングではありません。エリアは地域や環境が近い生き物をまとめた架空の観察展示で、同じ場所での共存や実際の混合飼育を再現するものではありません。ドット絵の大きさ・色・模様・動きは観察用に単純化しています。

## のんびり さかなつり

`src/games/fishing-pond/` の魚（グラデーション・うろこ・ひれの描き込みを含む）・船と釣り人・島・浮き・針・海の風景は、本アプリ用のオリジナルSVG/CSS描画です。効果音は共有Web Audio基盤で合成しています。外部画像・音源は使用していません。

## にぎにぎ かいてんずし

`src/games/kaiten-sushi/` のおすし・おさら・おみせの風景・どうぶつのおきゃくさん・ねこの大将・しんかんせん・ガチャ・たからもののドット絵は、本アプリ用にコードで1ピクセルずつ描いたオリジナルです。効果音は共有Web Audio基盤で合成しています。外部画像・音源は使用していません。

## かっとばせ！ホームランダービー

`src/games/homerun-derby/` のピッチャー（ペンギン・カエル・タコ・ロボット・おばけ・ドラゴン）・ねこのバッター・きゅうじょうとスタンドの風景・ボールとバットは、本アプリ用にcanvasへコードで描いたオリジナルです。既存作品のキャラクターや絵柄は使っていません。効果音は共有Web Audio基盤で合成しています。外部画像・音源は使用していません。

## ぱくぱく ごちそうレース

`src/games/gochiso-race/` の12しゅるいの どうぶつ（いぬ・ねこ・うさぎ・パンダ・ペンギン・ライオン・コアラ・ハムスター・キリン・ぞう・くま・きつね）・ごちそう・はち・トンネル・ジャンプだい・かそくそうち・わかれみちの かんばん・コースの風景・すうじと「ゴール」の文字は、本アプリ用にコードで1ドットずつ描いたオリジナルのドット絵です。既存作品のキャラクターや絵柄は使っていません。BGM（メロディ・伴奏）と効果音も本アプリ用に作ったオリジナルで、共有Web Audio基盤で合成しています。外部画像・音源は使用していません。

## おうちづくり

`src/games/house-builder/` のまどりず（へやの ゆかの もよう・かぐ・かべ）、おうちの そとがわ（かべ・やね・まど・ドア）、くるま・いぬごやと いぬ・にわの き・はたけ・いけ・プール・くだもの・パラソルと テーブル・ふんすい・ブランコ・こいのぼり・テント・あずまや・すべりだい・すなば・ハンモックなどの絵は、本アプリ用にSVGでコードから描いたオリジナルです。かんせい画面の3D（おうちの そとがわ・にわ と、へやごとの ゆか・かべ・まど・かぐ）も、three.js の基本図形をコードで組み合わせたオリジナルのモデルで、ゆか・かべ・やね・まどの そとの けしきの もようは Canvas にコードで描いています。既存作品のキャラクターや絵柄は使っていません。BGM（オルゴールふうのメロディ・伴奏）と効果音も本アプリ用に作ったオリジナルで、共有Web Audio基盤で合成しています。外部画像・音源は使用していません。

## ドット ミニよんく

ミニ四駆のボディ・シャーシ・モーター・タイヤ・ローラー、作業台、立体感のあるコースと周囲の風景は、本アプリ用に Canvas へコードで描いたオリジナルのドット絵です。ガレージとレースの BGM・効果音もオリジナルで、共有 Web Audio 基盤で合成しています。外部画像・音源は使用していません。

## わくわく すごろく

`src/games/sugoroku/` のどうぶつのコマ（うさぎ・くま・ねこ・かえる）・サイコロ・もり／おかし／うみのすごろく盤とマスの絵、盤のまわりの木・池・おかしのおしろ・島・船・とうだいなどの景色は、本アプリ用のオリジナルSVG/CSS描画です。効果音は共有Web Audio基盤で合成しています。外部画像・音源は使用していません。

## ドットの おはなばたけ

`src/games/pixel-garden/` の花・芽・うさぎ・ちょうちょ・はち・ことり・木・花壇と風景は、本アプリ用に整数座標の四角で描いたオリジナルのドット絵（SVG/CSS）です。効果音は共有Web Audio基盤で合成しています。外部画像・音源・追加ライブラリは使用していません。

## どーん！はなび

`src/games/hanabi-don/` のよぞら・つき・ほし・はなびは、本アプリ用のオリジナルCSS描画と絵文字です。効果音とBGMは `sounds.ts` が共有Web Audio基盤で実行時に合成するオリジナルで、外部の画像・音源・追加ライブラリは使用していません。

## しましまラリー

水車小屋を巡る石畳のサーキットは、本ゲーム用に OpenAI の画像生成で制作しました。ラリーカーは車輪から屋根までの水平断面をドット絵で描き、Canvas で回転・積層しています。走行中の影、ダッシュの炎、水面の反射は Canvas で描画しています。

## かえるの がっしょういけ

池の風景、スイレンの葉、3匹のカエルは、本ゲーム用に OpenAI の画像生成で制作しました。カエルの歌声と操作音は Web Audio で合成しています。

## ぺたぺた ふくわらい

`src/games/fukuwarai/` のくま・うさぎ・ねこ・おたふくの顔と、目・まゆげ・はな・くち・ほっぺ・ひげの部品、てぬぐいの目かくしは、本アプリ用のオリジナルSVG/CSS描画です。効果音とBGMは `sounds.ts` が共有Web Audio基盤で実行時に合成するオリジナル曲で、外部の画像・音源・追加ライブラリは使用していません。

## しおかぜせんたい

船は本ゲーム用に描いた水平断面のドット絵を Canvas で回転・積層しています。島、灯台、海面、水しぶき、海域カードもコードで描画し、効果音は Web Audio で合成しています。描画技法と遊びの参考はビームマンＰ氏の[積層ピクセルの海戦ゲーム](https://x.com/beammanp/status/2123695711120420988)です。

## コロコロ・モンバトルのドット絵・効果音

`src/games/koro-mon-battle/` のモンスター8しゅと そのしんかご、ダイスの面の マークは、本アプリ用のオリジナルです。モンスターは `sprites.ts` の まるい パーツと いろの データから、`pixel.ts` が Canvas で実行時に 光と かげ・ふちどり・かおの ドットを つけて描き、マークは `icons.tsx` の SVG です。名前・すがた・ワザは既存作品のものを使っていません。効果音も `sounds.ts` が Web Audio API で実行時に合成するオリジナルで、外部の画像・音源は使用していません。

## 3Dどうぶつえん (public/models/zoo-3d/*.glb)

「3Dどうぶつえん」（`src/games/zoo-3d/`）の動物（ゾウ・キリン・ライオンなど、すべての動物）は、本プロジェクトの生成スクリプト（`scripts/zoo-3d/`）が Blender で作ったオリジナルのモデルです。形は符号付き距離関数で定義してメッシュ化し、骨格・ウェイト・モーションもスクリプトで生成しています。外部の3Dモデル・テクスチャは使用していません。生成元の `.blend` は `assets-src/zoo-3d/` に置いています。

モーションの一部は [Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) が配布する CC0 1.0 のアニメーション（馬の Eating / Sleep、キツネの Howl / Sit / Sleep）を、骨格の違う動物へリターゲットして使っています。CC0 のため表示義務はありませんが、出所確認のために記録します。取得したコミット・ファイル・加工内容は `scripts/zoo-3d/vendor/mesh2motion/SOURCE.md` を正とします。Mesh2Motion のアプリ本体（MIT）はゲームに組み込んでいません。

園の地面・柵・木・岩・池・看板・エサ・演出は Three.js のコードで描くオリジナル図形です。鳴き声と効果音は Web Audio API で実行時に合成し、音声ファイルは使用していません。
