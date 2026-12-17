---
name: game-icon-creator
description: kids-playground に新しいミニゲームを追加するとき、またはホームのゲームカードの絵を新規作成・修正するときに使う。遊びの特徴を既存の立体ステッカー風SVGで描き、一覧と棚で見分けやすさを確かめる。ゲーム内の操作ボタンやPWAのアプリアイコンは対象外。
---

# ホームのゲームアイコンを描く

文字を読めない子どもが、同じ題材のゲームを絵だけで選べるようにする。

## 題材と保存先

1. [カタログ](../../../src/games/gameCatalog.ts)の `id`、遊び方、対象のゲーム画面を確認する。主役を大きく描き、遊びを示す道具や動きを添える。似たゲーム同士は輪郭から変える。例として[せんろづくり](../../../public/game-icons/rail-builder.svg)は煙突と車輪のある汽車、[でんしゃの旅](../../../public/game-icons/train-journey.svg)は山の前を走る横長の電車を使っている。
2. [既存アイコン](../../../public/game-icons/)から近い作例を開く。顔とつやは[スライム](../../../public/game-icons/puni-slime.svg)、動きと重なりは[ピンボール](../../../public/game-icons/flag-pinball.svg)、奥行きは[つみき](../../../public/game-icons/tsumiki-3d.svg)が参考になる。
3. リポジトリ直下から `public/game-icons/<id>.svg` に保存する。既存ゲームの描き直しでは同じファイルを更新する。[Home](../../../src/pages/Home.tsx) は一覧と両方の棚でこのパスを組み立てる。カタログに絵文字や画像パスを足す必要はない。

## 立体ステッカーの描き方

- 透過の正方形に、丸い角と太い輪郭で主役を描く。角丸の色面、背景のつや、落ち影は[ホームのCSS](../../../src/pages/Home.module.css)が担当する。画像内の文字、絵文字、外部参照、埋め込みビットマップは避ける。
- 100単位四方を基本に、主要な面は濃紺 `#19274b`、線幅 `2.6`、丸い線端と結合で縁取る。細部は線を省いてもよい。光は左上から。既存の配色を使い、明色・主色・下端の濃色を位置 `0 / .62 / 1` でつなぐ。白い短い線や楕円でつやを足す。
- 下の風船は書き出し可能なひな形。新しい題材に合わせて `art` の中身と色を置き換える。白縁は全パーツを合成した後のアルファを3単位広げて背面に敷く。部品の間に白い線が入らないよう、最後の2つの `use` の順序を保つ。

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round">
  <defs>
    <linearGradient id="red" x2="0.18" y2="1">
      <stop stop-color="#ff9581"/>
      <stop offset=".62" stop-color="#ff4853"/>
      <stop offset="1" stop-color="#e31649"/>
    </linearGradient>
    <filter id="rim" x="-15%" y="-15%" width="130%" height="130%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="edge"/>
      <feFlood flood-color="white"/>
      <feComposite in2="edge" operator="in"/>
    </filter>
    <g id="art">
      <path d="M48 71C29 80 61 83 39 92" fill="none" stroke="#19274b" stroke-width="3"/>
      <path d="M48 62L39 74L55 76Z" fill="url(#red)" stroke="#19274b" stroke-width="2.6"/>
      <path d="M48 68C30 65 16 41 24 23C34 0 73 4 78 29C82 49 61 69 48 68Z" fill="url(#red)" stroke="#19274b" stroke-width="2.6"/>
      <path d="M32 30Q35 19 46 18" fill="none" stroke="#fff" stroke-width="4"/>
    </g>
  </defs>
  <use href="#art" filter="url(#rim)"/>
  <use href="#art"/>
</svg>
```

## 実寸で仕上げる

- [Homeのテスト](../../../src/pages/Home.test.tsx)で参照先・ファイルの存在・空の代替テキストを確認する。ブラウザでも対象カードまでスクロールし、遅延読み込み後にSVGが描画されることを確認する。
- 狭い縦画面で一覧の隣のカードと見比べ、おきにいりに追加してからゲームを開き、戻って「さいきん」でも確認する。タイトルを隠しても見分けられるか、白縁が角や右上の☆に隠れないかを見る。小さい棚で線がつぶれたら細部を減らす。縁が切れたら絵を中央へ寄せるか、[レンチの例](../../../public/game-icons/car-builder.svg)のように `viewBox="-6 -6 112 112"` へ広げる。
- [開発規約](../../../docs/development-guidelines.md)に沿って[クレジット](../../../docs/credits.md)を更新し、[変更別の検証](../../../docs/setup.md#変更別の検証)を行う。ビルド後のプレビューではオフライン準備完了後に通信を切り、再読み込みして対象の絵が表示されることも確認する。