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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <b>繁體中文</b> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

一套為創作者打造、由效果構成的免費開源軟體:Safelayer Cut(影片)、Stroke(圖像)、Motion 與 Mark(品牌套件)。不需訂閱,靠捐款維持。目前已上線的是 **Safelayer Cut**;另外三款正在準備中。它是 **Windows**(`.exe`)**與 Linux**(AppImage 與 `.deb`)上的**桌面軟體**,Mac 版測試中,程式碼在 `app/`。沒有網頁版。安裝檔與版本說明位於 [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases)。

Safelayer 是本專案的自有品牌。**Bingzhan Studio®** 的軟體,由 **AUREA Studio** 團隊製作,該團隊開發提升剪輯體驗的軟體,並為 Bingzhan 的遊戲開發軟體功能。**擁有者:** Renato Sousa。

**狀態:** 活躍  
**技術:** 不使用框架的 HTML、CSS 與 JavaScript(Canvas 2D、WebGL2 與 WebCodecs)  
**應用程式:** Electron(`app/`)

<details>
<summary><b>目錄</b></summary>

- [簡介](#簡介)
- [如何執行](#如何執行)
- [結構](#結構)
- [第三方程式碼](#第三方程式碼)
- [授權](#授權)

</details>

> [!NOTE]
> 這是**程式碼**儲存庫。要下載應用程式、回報問題或建議功能,請前往[安裝檔儲存庫](https://github.com/sfl-creatives/atualizacoes)。想和我們一起寫程式,請閱讀[工具說明](../../CONTEXTO.md)與[貢獻指南](../../CONTRIBUTING.md)。程式碼註解、提交紀錄與內部文件皆為葡萄牙文。

## 簡介

開始畫面(啟動器)會在各自的視窗中開啟每款軟體。一切都在使用者的電腦上執行:預覽由顯示卡繪製,AI 也在本機執行。

- **Safelayer Cut(影片):** 有軌道的時間軸,每個片段都能加上效果與風格(霓虹、映像管、CRT、VHS、字形、熱影像、網點),轉場、關鍵影格、套索去背與 AI 物件去背,自動字幕與翻譯,以文字剪輯,綠幕,移除背景,混合模式,`.cube` LUT,以及含聲音的 MP4 匯出(H.264、H.265、AV1)
- **輕量副本(代理):** 每段影片都會在電腦上產生輕量副本,讓預覽播放與跳轉都不卡;匯出使用原始檔案
- **Safelayer Stroke、Motion 與 Mark(準備中):** 輸出 PNG 與 SVG 的圖像效果、用關鍵影格製作效果動畫,以及有 3D 標誌的品牌套件
- 不需帳號、沒有雲端、沒有廣告,也沒有遙測;提供葡萄牙文、英文與西班牙文

## 如何執行

    cd app
    npm install         # 只需一次
    npm start           # 開啟應用程式
    npm run dist        # 在 app/dist 產生 .exe
    npm run dist:linux  # 在 app/dist 產生 AppImage 與 .deb
    npm run publicar    # 發布版本(見 app/README.md)

## 結構

- `app/main.js`:視窗、`app://` 協定、選單、系統匣與更新;`app/preload.js`:與各畫面之間的橋樑
- `app/scripts/`:啟動、複製第三方函式庫(`vendor.js`)、說明與發布
- `app/web/launcher.html` 與 `src/launcher.js`:開始畫面,包含橫幅、新聞與更新
- `app/web/video.html` 與 `src/nle/`:Safelayer Cut(`app.js` 介面與播放,`projeto.js` 資料模型與關鍵影格,`render.js` 合成,`objeto.js` AI 去背,`quadros.js` 讀取影格)
- `app/web/src/`:以 `gl.js` 為基礎的 GPU 效果(`neon.js`、`tubo.js`、`crt.js`、`vhs.js`、`glifos.js`、`termico.js` 等),CPU 效果(`threshold.js`、`halftone.js`、`relevo.js` 等),MP4 錄製(`mp4.js`),選單(`menu.js`、`menubar.js`)與介面文字(`i18n.js`);版本說明在 `patches.js`
- `app/web/assets/`:字型(OFL)、圖示與美術
- `CONTEXTO.md`:工具是什麼、程式碼如何運作、視覺規範,以及不能變更的內容

## 第三方程式碼

- **transformers.js**(Hugging Face,Apache-2.0)與 **ONNX Runtime Web**(Microsoft,MIT):執行 AI。由 `app/scripts/vendor.js` 複製到 `app/web/vendor/transformers/`,授權檔放在旁邊。
- AI 模型,只在第一次有人使用時下載:用於字幕的 **Whisper**(OpenAI,MIT,onnx-community 的 ONNX 轉換版),用於翻譯的 **NLLB-200**(Meta,Xenova 的轉換版),用於移除背景的 **MODNet**(Xenova),以及用於物件去背的 **EdgeTAM**(Meta,Apache-2.0,onnx-community 的轉換版)。
- **Motion**(motion.dev,MIT):開始畫面橫幅的動畫,位於 `app/web/vendor/motion/`。
- **Three.js**(MIT):Mark 的 3D,位於 `app/web/vendor/three/`。
- **FilmCraft**(ArtCraft / storytold,MIT 或 Apache-2.0):移植到 JS 的概念與規則,位於 `app/web/src/nle/legendas.js`(讀取 SRT 與 WebVTT)、`projeto.js`(轉場與漣漪修剪)與 `app.js`(標記的 CSV)。沒有複製任何 Rust 程式碼;註解中標明了出處。

## 授權

程式碼以 [GPL-3.0](../../LICENSE) 開源。名稱、標誌與美術不在授權範圍內:見 [MARCAS.md](../../MARCAS.md)。第三方程式碼遵循各自的授權(見上文)。
