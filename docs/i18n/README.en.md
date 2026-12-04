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
  <b>English</b> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

A free and open-source suite for creatives, made of effects: Safelayer Cut (video), Stroke (image), Motion and Mark (brand kit). No subscription, supported by donations. Available today is **Safelayer Cut**; the other three are in the works. It is **desktop software for Windows** (`.exe`) **and Linux** (AppImage and `.deb`), with the Mac in testing, in `app/`. There is no web version. Installers and release notes are at [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases).

Safelayer is the project's own brand. Software by **Bingzhan Studio®**, made by the **AUREA Studio** team, which builds software to improve editing and to create software features inside Bingzhan's games. **Owner:** Renato Sousa.

**Status:** active  
**Stack:** HTML, CSS and JavaScript with no framework (Canvas 2D, WebGL2 and WebCodecs)  
**App:** Electron (`app/`)

<details>
<summary><b>Contents</b></summary>

- [What it is](#what-it-is)
- [How to run](#how-to-run)
- [Structure](#structure)
- [Third-party code](#third-party-code)
- [License](#license)

</details>

> [!NOTE]
> This is the **code** repository. To download the app, report a problem or suggest a feature, go to the [installers repository](https://github.com/sfl-creatives/atualizacoes). To code with us, read the [tool context](../../CONTEXTO.md) and the [contributing guide](../../CONTRIBUTING.md). Code comments, commits and internal documents are in Portuguese.

## What it is

A start screen (the launcher) opens each app in its own window. Everything runs on the user's computer: the preview is drawn on the graphics card, and the AI runs locally too.

- **Safelayer Cut (video):** a timeline with tracks, effects and looks on every clip (neon, tube, CRT, VHS, glyphs, thermal, halftone), transitions, keyframes, lasso cutouts and AI object cutouts, automatic subtitles and translation, text-based editing, green screen, Remove background, blend modes, `.cube` LUTs and MP4 export (H.264, H.265, AV1) with sound
- **Light copies (proxies):** every video gets a light copy, made on the computer, so the preview plays and jumps without stuttering; the export uses the original
- **Safelayer Stroke, Motion and Mark (in the works):** image effects with PNG and SVG output, effect animation with keyframes, and a brand kit with a 3D logo
- No account, no cloud, no ads and no telemetry; in Portuguese, English and Spanish

## How to run

    cd app
    npm install         # once
    npm start           # opens the app
    npm run dist        # builds the .exe files in app/dist
    npm run dist:linux  # builds the AppImage and the .deb in app/dist
    npm run publicar    # publishes the version (see app/README.md)

## Structure

- `app/main.js`: windows, `app://` protocol, menu, system tray and updates; `app/preload.js`: the bridge to the screens
- `app/scripts/`: start, copy third-party libraries (`vendor.js`), notes and publish
- `app/web/launcher.html` and `src/launcher.js`: the start screen, with the banner, the news and the updates
- `app/web/video.html` and `src/nle/`: Safelayer Cut (`app.js` interface and playback, `projeto.js` model and keyframes, `render.js` compositing, `objeto.js` AI cutout, `quadros.js` frame reading)
- `app/web/src/`: GPU effects built on `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), CPU effects (`threshold.js`, `halftone.js`, `relevo.js`…), MP4 recording (`mp4.js`), menus (`menu.js`, `menubar.js`) and strings (`i18n.js`); release notes in `patches.js`
- `app/web/assets/`: fonts (OFL), icons and artwork
- `CONTEXTO.md`: what the tool is, how the code works, the visual rules and what must not change

## Third-party code

- **transformers.js** (Hugging Face, Apache-2.0) and **ONNX Runtime Web** (Microsoft, MIT): run the AI. Copied by `app/scripts/vendor.js` to `app/web/vendor/transformers/`, with their licenses alongside.
- AI models, downloaded only the first time someone uses them: **Whisper** (OpenAI, MIT, in the onnx-community ONNX conversion) for subtitles, **NLLB-200** (Meta, in the Xenova conversion) for translation, **MODNet** (Xenova) for Remove background and **EdgeTAM** (Meta, Apache-2.0, in the onnx-community conversion) for object cutouts.
- **Motion** (motion.dev, MIT): the start screen banner animation, in `app/web/vendor/motion/`.
- **Three.js** (MIT): Mark's 3D, in `app/web/vendor/three/`.
- **FilmCraft** (ArtCraft / storytold, MIT or Apache-2.0): ideas and rules ported to JS in `app/web/src/nle/legendas.js` (SRT and WebVTT reading), `projeto.js` (transitions and ripple trim) and `app.js` (marker CSV). No Rust code was copied; the comments point to the source.

## License

The code is open source, under the [GPL-3.0](../../LICENSE). The name, the logos and the artwork are not part of the license: see [MARCAS.md](../../MARCAS.md). Third-party code follows each one's license (above).
