<p align="center">
  <img src="../../app/web/assets/abertura.webp" alt="Safelayer Creatives©" width="100%">
</p>

<p align="center">
  <a href="https://github.com/sfl-creatives/atualizacoes/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/sfl-creatives/atualizacoes?label=version&style=flat-square&labelColor=0b0b0c&color=c6ff00"></a>
  <a href="../../LICENSE"><img alt="GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-8b5cf6?style=flat-square&labelColor=0b0b0c"></a>
  <a href="https://github.com/sfl-creatives/SFL-Creatives/actions/workflows/instaladores.yml"><img alt="Installers" src="https://img.shields.io/github/actions/workflow/status/sfl-creatives/SFL-Creatives/instaladores.yml?label=installers&style=flat-square&labelColor=0b0b0c"></a>
  <img alt="Electron" src="https://img.shields.io/badge/Electron-44-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-no%20framework-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="Free" src="https://img.shields.io/badge/price-free-8b5cf6?style=flat-square&labelColor=0b0b0c">
</p>

<p align="center">
  <a href="README.en.md">English</a> | <b>日本語</b> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

エフェクトでできた、クリエイターのための無料でオープンソースのスイートです。Safelayer Cut(動画)、Stroke(画像)、Motion、Mark(ブランドキット)。サブスクリプションはなく、寄付で運営しています。現在公開中なのは **Safelayer Cut** で、ほかの 3 つは準備中です。`app/` にある **Windows**(`.exe`)**と Linux**(AppImage と `.deb`)向けの**デスクトップソフトウェア**で、Mac はテスト中です。Web 版はありません。インストーラーとリリースノートは [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases) にあります。

Safelayer はプロジェクト独自のブランドです。**Bingzhan Studio®** のソフトウェアで、編集をより良くするソフトウェアや、Bingzhan のゲーム内のソフトウェア機能を作る **AUREA Studio** チームが制作しています。**オーナー:** Renato Sousa。

**ステータス:** 開発中  
**技術:** フレームワークなしの HTML、CSS、JavaScript(Canvas 2D、WebGL2、WebCodecs)  
**アプリ:** Electron(`app/`)

<details>
<summary><b>目次</b></summary>

- [概要](#概要)
- [起動方法](#起動方法)
- [構成](#構成)
- [サードパーティのコード](#サードパーティのコード)
- [ライセンス](#ライセンス)

</details>

> [!NOTE]
> ここは**コード**のリポジトリです。アプリのダウンロード、問題の報告、機能の提案は[インストーラーのリポジトリ](https://github.com/sfl-creatives/atualizacoes)へどうぞ。一緒に開発する場合は、[ツールの概要](../../CONTEXTO.md)と[コントリビューションガイド](../../CONTRIBUTING.md)を読んでください。コードのコメント、コミット、内部ドキュメントはポルトガル語です。

## 概要

スタート画面(ランチャー)から、各ソフトウェアがそれぞれのウィンドウで開きます。すべて利用者のパソコン上で動き、プレビューはグラフィックカードで描画され、AI もローカルで動きます。

- **Safelayer Cut(動画):** トラックのあるタイムライン、クリップごとのエフェクトとルック(ネオン、ブラウン管、CRT、VHS、グリフ、サーモ、網点)、トランジション、キーフレーム、なげなわでの切り抜きと AI によるオブジェクトの切り抜き、自動字幕と翻訳、テキストベースの編集、グリーンバック、背景を削除、描画モード、`.cube` LUT、音声付き MP4 書き出し(H.264、H.265、AV1)
- **軽量版(プロキシ):** どの動画にもパソコン上で軽量なコピーが作られ、プレビューはカクつかずに再生やジャンプができます。書き出しには元のファイルを使います
- **Safelayer Stroke、Motion、Mark(準備中):** PNG と SVG を出力する画像エフェクト、キーフレームによるエフェクトのアニメーション、3D ロゴのあるブランドキット
- アカウント不要、クラウドなし、広告なし、テレメトリーなし。ポルトガル語、英語、スペイン語に対応

## 起動方法

    cd app
    npm install         # 初回のみ
    npm start           # アプリを開く
    npm run dist        # app/dist に .exe を作る
    npm run dist:linux  # app/dist に AppImage と .deb を作る
    npm run publicar    # バージョンを公開する(app/README.md を参照)

## 構成

- `app/main.js`: ウィンドウ、`app://` プロトコル、メニュー、システムトレイ、アップデート。`app/preload.js`: 画面とのブリッジ
- `app/scripts/`: 起動、サードパーティのライブラリのコピー(`vendor.js`)、ノート、公開
- `app/web/launcher.html` と `src/launcher.js`: バナー、ニュース、アップデートのあるスタート画面
- `app/web/video.html` と `src/nle/`: Safelayer Cut(`app.js` インターフェースと再生、`projeto.js` モデルとキーフレーム、`render.js` 合成、`objeto.js` AI による切り抜き、`quadros.js` フレームの読み込み)
- `app/web/src/`: `gl.js` を土台にした GPU エフェクト(`neon.js`、`tubo.js`、`crt.js`、`vhs.js`、`glifos.js`、`termico.js` など)、CPU エフェクト(`threshold.js`、`halftone.js`、`relevo.js` など)、MP4 の書き出し(`mp4.js`)、メニュー(`menu.js`、`menubar.js`)、テキスト(`i18n.js`)。リリースノートは `patches.js`
- `app/web/assets/`: フォント(OFL)、アイコン、アートワーク
- `CONTEXTO.md`: ツールの概要、コードのしくみ、ビジュアルのルール、変えてはいけないもの

## サードパーティのコード

- **transformers.js**(Hugging Face、Apache-2.0)と **ONNX Runtime Web**(Microsoft、MIT): AI を動かします。`app/scripts/vendor.js` によって `app/web/vendor/transformers/` にライセンスとともにコピーされます。
- 最初に使ったときにだけダウンロードされる AI モデル: 字幕用の **Whisper**(OpenAI、MIT、onnx-community による ONNX 変換)、翻訳用の **NLLB-200**(Meta、Xenova による変換)、背景を削除用の **MODNet**(Xenova)、オブジェクトの切り抜き用の **EdgeTAM**(Meta、Apache-2.0、onnx-community による変換)。
- **Motion**(motion.dev、MIT): スタート画面のバナーのアニメーション。`app/web/vendor/motion/` にあります。
- **Three.js**(MIT): Mark の 3D。`app/web/vendor/three/` にあります。
- **FilmCraft**(ArtCraft / storytold、MIT または Apache-2.0): アイデアとルールを JS に移植したものが `app/web/src/nle/legendas.js`(SRT と WebVTT の読み込み)、`projeto.js`(トランジションとリップルトリム)、`app.js`(マーカーの CSV)にあります。Rust のコードはコピーしておらず、コメントに出典を記しています。

## ライセンス

コードは [GPL-3.0](../../LICENSE) でオープンソースです。名前、ロゴ、アートワークはライセンスに含まれません。[MARCAS.md](../../MARCAS.md) をご覧ください。サードパーティのコードはそれぞれのライセンスに従います(上記)。
