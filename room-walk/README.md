# はつり亭居間ルームツアー

スマホの動画 2 本から作った部屋の 3D モデルの中を、ブラウザで歩き回るデモ。

## 操作

| | |
|---|---|
| W A S D / 矢印 | 歩く（Shift で速く） |
| マウス | 見回す（クリックで開始、Esc で解除） |
| C | 座る / 立つ（目の高さ 0.85m / 1.45m） |
| F | 自由に飛ぶ（当たり判定なし。Q / E で上下） |
| スマホ | 画面の左半分をドラッグで歩く、右半分で見回す |

`?q=8k` を付けるとテクスチャが 8192px になる（既定は 4096px）。

## 中身

- `index.html` / `main.js` — ビューア（three.js、ビルド不要）
- `assets/room_4k.glb`（9MB）/ `room_8k.glb`（21MB）— 部屋のモデル。約 37 万三角形、meshopt 圧縮
- `assets/collision.json` — 当たり判定用の床の見取り図（4cm の升目。高さ 0.3〜1.45m に物がある升は通れない）
- `pbr/` と `assets/pbr/` ほか — 材料の作り直し（M キーか左下のボタンで「写真のまま」と切り替え）。木・土壁・ガラス戸・書棚などを、写真の色を元に計算で描き直している
- `assets/shelf3d/` — 書棚の立体版（別に撮って作り直したもの）
- `labels/` と `assets/labels/labels.json` — 物の名札。物に近づいて画面の中央に入れると作者の X アカウントが出る（押すと開く）
- `matsynth/` と `fit/gen/` — 計算だけで出す材料の試作（切り替えの「Matsynth」「実物合わせ」）
- `lib/three/` — three.js r188（MIT）

## ライセンス・借りている物

- `matsynth/upstream/` と、そこから作った `matsynth/gen/*.frag` は [Matsynth](https://github.com/xirtus/Matsynth)（MPL-2.0、コミット `43de6b6ff9ce85756360b4a750c2d28e41ec39f0`）。ライセンスは `matsynth/upstream/LICENSE`。作り直しは `matsynth/build.sh`
- 名札の文字は美咲フォント（`assets/fonts/`、ライセンスは `assets/fonts/misaki_LICENSE.txt`）
- 部屋にある絵やグッズは、それぞれの作者のもの。名札から作者の X を開ける
- こたつの中のキャラクター（`assets/hatsuri/`）と部屋のモデルは、このデモで見るためのもの。取り出しての再利用・再配布はしないでください

## モデルについて

- 寸法は校正用の板から決めた実寸（約 3.5 × 3.5 m）。
- ガラス戸のガラスは写真から形を取れないので、平らな板に作り直してある。**ガラスの奥に見える空間は想像で作ったもので、実際の様子ではない。**

## 手元で動かす

```sh
python3 -m http.server 8791 --bind 127.0.0.1
# http://127.0.0.1:8791/
```
