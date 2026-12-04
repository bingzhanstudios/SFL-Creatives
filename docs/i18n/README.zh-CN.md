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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <b>简体中文</b> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

一套面向创作者、由效果构成的免费开源软件:Safelayer Cut(视频)、Stroke(图像)、Motion 和 Mark(品牌套件)。无需订阅,依靠捐赠维持。目前已上线的是 **Safelayer Cut**;另外三款正在准备中。它是 **Windows**(`.exe`)**和 Linux**(AppImage 和 `.deb`)上的**桌面软件**,Mac 版测试中,代码在 `app/`。没有网页版。安装包和版本说明位于 [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases)。

Safelayer 是本项目的自有品牌。**Bingzhan Studio®** 的软件,由 **AUREA Studio** 团队制作,该团队开发提升剪辑体验的软件,并为 Bingzhan 的游戏开发软件功能。**所有者:** Renato Sousa。

**状态:** 活跃  
**技术栈:** 不使用框架的 HTML、CSS 和 JavaScript(Canvas 2D、WebGL2 和 WebCodecs)  
**应用:** Electron(`app/`)

<details>
<summary><b>目录</b></summary>

- [简介](#简介)
- [如何运行](#如何运行)
- [结构](#结构)
- [第三方代码](#第三方代码)
- [许可证](#许可证)

</details>

> [!NOTE]
> 这是**代码**仓库。要下载应用、报告问题或建议功能,请前往[安装包仓库](https://github.com/sfl-creatives/atualizacoes)。想和我们一起写代码,请阅读[工具说明](../../CONTEXTO.md)和[贡献指南](../../CONTRIBUTING.md)。代码注释、提交记录和内部文档均为葡萄牙语。

## 简介

开始界面(启动器)会在各自的窗口中打开每款软件。一切都在使用者的电脑上运行:预览由显卡绘制,AI 也在本地运行。

- **Safelayer Cut(视频):** 带轨道的时间线,每个片段可加效果和调色风格(霓虹、显像管、CRT、VHS、字形、热成像、网点),转场、关键帧、套索抠像和 AI 对象抠像,自动字幕和翻译,基于文本的剪辑,绿幕,移除背景,混合模式,`.cube` LUT,以及带声音的 MP4 导出(H.264、H.265、AV1)
- **轻量副本(代理):** 每段视频都会在电脑上生成轻量副本,让预览播放和跳转都不卡;导出使用原始文件
- **Safelayer Stroke、Motion 和 Mark(准备中):** 输出 PNG 和 SVG 的图像效果、用关键帧制作效果动画,以及带 3D 标志的品牌套件
- 无需账号,没有云端,没有广告,也没有遥测;支持葡萄牙语、英语和西班牙语

## 如何运行

    cd app
    npm install         # 只需一次
    npm start           # 打开应用
    npm run dist        # 在 app/dist 生成 .exe
    npm run dist:linux  # 在 app/dist 生成 AppImage 和 .deb
    npm run publicar    # 发布版本(见 app/README.md)

## 结构

- `app/main.js`:窗口、`app://` 协议、菜单、系统托盘和更新;`app/preload.js`:与各界面之间的桥梁
- `app/scripts/`:启动、复制第三方库(`vendor.js`)、说明和发布
- `app/web/launcher.html` 和 `src/launcher.js`:开始界面,包括横幅、新闻和更新
- `app/web/video.html` 和 `src/nle/`:Safelayer Cut(`app.js` 界面和播放,`projeto.js` 数据模型和关键帧,`render.js` 合成,`objeto.js` AI 抠像,`quadros.js` 读取视频帧)
- `app/web/src/`:基于 `gl.js` 的 GPU 效果(`neon.js`、`tubo.js`、`crt.js`、`vhs.js`、`glifos.js`、`termico.js` 等),CPU 效果(`threshold.js`、`halftone.js`、`relevo.js` 等),MP4 录制(`mp4.js`),菜单(`menu.js`、`menubar.js`)和界面文字(`i18n.js`);版本说明在 `patches.js`
- `app/web/assets/`:字体(OFL)、图标和美术
- `CONTEXTO.md`:工具是什么、代码如何工作、视觉规范以及不能改动的内容

## 第三方代码

- **transformers.js**(Hugging Face,Apache-2.0)和 **ONNX Runtime Web**(Microsoft,MIT):运行 AI。由 `app/scripts/vendor.js` 复制到 `app/web/vendor/transformers/`,许可证放在旁边。
- AI 模型,只在第一次有人使用时下载:用于字幕的 **Whisper**(OpenAI,MIT,onnx-community 的 ONNX 转换版),用于翻译的 **NLLB-200**(Meta,Xenova 的转换版),用于移除背景的 **MODNet**(Xenova),以及用于对象抠像的 **EdgeTAM**(Meta,Apache-2.0,onnx-community 的转换版)。
- **Motion**(motion.dev,MIT):开始界面横幅的动画,位于 `app/web/vendor/motion/`。
- **Three.js**(MIT):Mark 的 3D,位于 `app/web/vendor/three/`。
- **FilmCraft**(ArtCraft / storytold,MIT 或 Apache-2.0):移植到 JS 的思路和规则,位于 `app/web/src/nle/legendas.js`(读取 SRT 和 WebVTT)、`projeto.js`(转场和波纹修剪)和 `app.js`(标记的 CSV)。没有复制任何 Rust 代码;注释中标明了出处。

## 许可证

代码以 [GPL-3.0](../../LICENSE) 开源。名称、标志和美术不在许可证范围内:见 [MARCAS.md](../../MARCAS.md)。第三方代码遵循各自的许可证(见上文)。
