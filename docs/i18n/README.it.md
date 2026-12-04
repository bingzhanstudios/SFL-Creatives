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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <b>Italiano</b> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

Suite gratuita e open source per creativi, fatta di effetti: Safelayer Cut (video), Stroke (immagine), Motion e Mark (brand kit). Senza abbonamento, sostenuta dalle donazioni. Oggi è disponibile **Safelayer Cut**; gli altri tre sono in preparazione. È un **software per Windows** (`.exe`) **e Linux** (AppImage e `.deb`), con il Mac in prova, in `app/`. Non esiste una versione web. Gli installer e le note di versione si trovano in [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases).

Safelayer è il marchio proprio del progetto. Software di **Bingzhan Studio®**, realizzato dal team **AUREA Studio**, che crea software per migliorare il montaggio e funzionalità software per i giochi di Bingzhan. **Proprietario:** Renato Sousa.

**Stato:** attivo  
**Stack:** HTML, CSS e JavaScript senza framework (Canvas 2D, WebGL2 e WebCodecs)  
**App:** Electron (`app/`)

<details>
<summary><b>Indice</b></summary>

- [Cos'è](#cosè)
- [Come avviarlo](#come-avviarlo)
- [Struttura](#struttura)
- [Codice di terze parti](#codice-di-terze-parti)
- [Licenza](#licenza)

</details>

> [!NOTE]
> Questo è il repository del **codice**. Per scaricare l'app, segnalare un problema o suggerire una funzione, vai al [repository degli installer](https://github.com/sfl-creatives/atualizacoes). Per programmare con noi, leggi il [contesto dello strumento](../../CONTEXTO.md) e la [guida per contribuire](../../CONTRIBUTING.md). I commenti del codice, i commit e i documenti interni sono in portoghese.

## Cos'è

Una schermata iniziale (il launcher) apre ogni programma nella sua finestra. Tutto funziona sul computer di chi lo usa: l'anteprima è disegnata dalla scheda video, e anche l'IA gira in locale.

- **Safelayer Cut (video):** timeline con tracce, effetti e look su ogni clip (neon, tubo, CRT, VHS, glifi, termico, retino), transizioni, fotogrammi chiave, scontorno con lazo e scontorno di oggetti con IA, sottotitoli automatici e traduzione, montaggio dal testo, green screen, Rimuovi sfondo, metodi di fusione, LUT `.cube` ed esportazione MP4 (H.264, H.265, AV1) con audio
- **Versioni leggere (proxy):** ogni video riceve una copia leggera, creata sul computer, perché l'anteprima scorra e salti senza scatti; l'esportazione usa l'originale
- **Safelayer Stroke, Motion e Mark (in preparazione):** effetti per immagini con uscita PNG e SVG, animazione degli effetti con fotogrammi chiave e brand kit con logo in 3D
- Senza account, senza cloud, senza pubblicità e senza telemetria; in portoghese, inglese e spagnolo

## Come avviarlo

    cd app
    npm install         # una volta
    npm start           # apre l'app
    npm run dist        # genera gli .exe in app/dist
    npm run dist:linux  # genera l'AppImage e il .deb in app/dist
    npm run publicar    # pubblica la versione (vedi app/README.md)

## Struttura

- `app/main.js`: finestre, protocollo `app://`, menu, area di notifica e aggiornamenti; `app/preload.js`: il ponte con le schermate
- `app/scripts/`: avvio, copia delle librerie di terze parti (`vendor.js`), note e pubblicazione
- `app/web/launcher.html` e `src/launcher.js`: la schermata iniziale, con il banner, le notizie e gli aggiornamenti
- `app/web/video.html` e `src/nle/`: Safelayer Cut (`app.js` interfaccia e riproduzione, `projeto.js` modello e fotogrammi chiave, `render.js` composizione, `objeto.js` scontorno con IA, `quadros.js` lettura dei fotogrammi)
- `app/web/src/`: effetti GPU sulla base di `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), effetti CPU (`threshold.js`, `halftone.js`, `relevo.js`…), registrazione MP4 (`mp4.js`), menu (`menu.js`, `menubar.js`) e testi (`i18n.js`); note di versione in `patches.js`
- `app/web/assets/`: font (OFL), icone e grafica
- `CONTEXTO.md`: cos'è lo strumento, come funziona il codice, le regole visive e cosa non deve cambiare

## Codice di terze parti

- **transformers.js** (Hugging Face, Apache-2.0) e **ONNX Runtime Web** (Microsoft, MIT): eseguono l'IA. Copiati da `app/scripts/vendor.js` in `app/web/vendor/transformers/`, con le licenze accanto.
- Modelli di IA, scaricati solo la prima volta che qualcuno li usa: **Whisper** (OpenAI, MIT, nella conversione ONNX di onnx-community) per i sottotitoli, **NLLB-200** (Meta, nella conversione di Xenova) per la traduzione, **MODNet** (Xenova) per Rimuovi sfondo ed **EdgeTAM** (Meta, Apache-2.0, nella conversione di onnx-community) per lo scontorno degli oggetti.
- **Motion** (motion.dev, MIT): l'animazione del banner della schermata iniziale, in `app/web/vendor/motion/`.
- **Three.js** (MIT): il 3D di Mark, in `app/web/vendor/three/`.
- **FilmCraft** (ArtCraft / storytold, MIT o Apache-2.0): idee e regole portate in JS in `app/web/src/nle/legendas.js` (lettura di SRT e WebVTT), `projeto.js` (transizioni e rifilatura ripple) e `app.js` (CSV dei marcatori). Non è stato copiato codice Rust; i commenti indicano l'origine.

## Licenza

Il codice è open source, con licenza [GPL-3.0](../../LICENSE). Il nome, i loghi e la grafica non fanno parte della licenza: vedi [MARCAS.md](../../MARCAS.md). Il codice di terze parti segue la licenza di ciascuno (sopra).
