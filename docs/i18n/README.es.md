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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <b>Español</b> | <a href="README.fr.md">Français</a> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

Suite gratuita y de código abierto para creativos, hecha de efectos: Safelayer Cut (video), Stroke (imagen), Motion y Mark (kit de marca). Sin suscripción, mantenida por donaciones. Hoy está disponible **Safelayer Cut**; los otros tres están en preparación. Es un **programa para Windows** (`.exe`) **y Linux** (AppImage y `.deb`), con Mac en pruebas, en `app/`. No hay versión web. Los instaladores y las notas de versión están en [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases).

Safelayer es la marca propia del proyecto. Software de **Bingzhan Studio®**, hecho por el equipo **AUREA Studio**, que crea programas para mejorar la edición y crear funciones de software dentro de los juegos de Bingzhan. **Dueño:** Renato Sousa.

**Estado:** activo  
**Stack:** HTML, CSS y JavaScript sin framework (Canvas 2D, WebGL2 y WebCodecs)  
**App:** Electron (`app/`)

<details>
<summary><b>Índice</b></summary>

- [Qué es](#qué-es)
- [Cómo ejecutar](#cómo-ejecutar)
- [Estructura](#estructura)
- [Código de terceros](#código-de-terceros)
- [Licencia](#licencia)

</details>

> [!NOTE]
> Este es el repositorio del **código**. Para descargar la app, reportar un problema o sugerir una función, ve al [repositorio de instaladores](https://github.com/sfl-creatives/atualizacoes). Para programar con nosotros, lee el [contexto de la herramienta](../../CONTEXTO.md) y la [guía de contribución](../../CONTRIBUTING.md). Los comentarios del código, los commits y los documentos internos están en portugués.

## Qué es

Una pantalla de inicio (el launcher) abre cada programa en su propia ventana. Todo funciona en la computadora de quien lo usa: la vista previa se dibuja en la tarjeta gráfica, y la IA también funciona en local.

- **Safelayer Cut (video):** línea de tiempo con pistas, efectos y looks en cada clip (neón, tubo, CRT, VHS, glifos, térmico, semitonos), transiciones, fotogramas clave, recorte con lazo y recorte de objetos con IA, subtítulos automáticos y traducción, edición por texto, pantalla verde, Quitar fondo, modos de fusión, LUT `.cube` y exportación en MP4 (H.264, H.265, AV1) con sonido
- **Versiones ligeras (proxies):** cada video recibe una copia ligera, hecha en la computadora, para que la vista previa se reproduzca y salte sin trabarse; la exportación usa el original
- **Safelayer Stroke, Motion y Mark (en preparación):** efectos de imagen con salida en PNG y SVG, animación de los efectos con fotogramas clave y kit de marca con logo en 3D
- Sin cuenta, sin nube, sin anuncios y sin telemetría; en portugués, inglés y español

## Cómo ejecutar

    cd app
    npm install         # una vez
    npm start           # abre la app
    npm run dist        # genera los .exe en app/dist
    npm run dist:linux  # genera el AppImage y el .deb en app/dist
    npm run publicar    # publica la versión (ver app/README.md)

## Estructura

- `app/main.js`: ventanas, protocolo `app://`, menú, bandeja del sistema y actualizaciones; `app/preload.js`: el puente con las pantallas
- `app/scripts/`: iniciar, copiar las bibliotecas de terceros (`vendor.js`), notas y publicar
- `app/web/launcher.html` y `src/launcher.js`: la pantalla de inicio, con el banner, las noticias y las actualizaciones
- `app/web/video.html` y `src/nle/`: Safelayer Cut (`app.js` interfaz y reproducción, `projeto.js` modelo y fotogramas clave, `render.js` composición, `objeto.js` recorte con IA, `quadros.js` lectura de fotogramas)
- `app/web/src/`: efectos de GPU sobre la base de `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), de CPU (`threshold.js`, `halftone.js`, `relevo.js`…), grabación en MP4 (`mp4.js`), menús (`menu.js`, `menubar.js`) y textos (`i18n.js`); notas de versión en `patches.js`
- `app/web/assets/`: fuentes (OFL), íconos y arte
- `CONTEXTO.md`: qué es la herramienta, cómo funciona el código, las reglas del visual y lo que no puede cambiar

## Código de terceros

- **transformers.js** (Hugging Face, Apache-2.0) y **ONNX Runtime Web** (Microsoft, MIT): ejecutan la IA. Copiados por `app/scripts/vendor.js` a `app/web/vendor/transformers/`, con las licencias al lado.
- Modelos de IA, descargados solo la primera vez que alguien los usa: **Whisper** (OpenAI, MIT, en la conversión ONNX de onnx-community) para los subtítulos, **NLLB-200** (Meta, en la conversión de Xenova) para la traducción, **MODNet** (Xenova) para Quitar fondo y **EdgeTAM** (Meta, Apache-2.0, en la conversión de onnx-community) para el recorte de objetos.
- **Motion** (motion.dev, MIT): la animación del banner de la pantalla de inicio, en `app/web/vendor/motion/`.
- **Three.js** (MIT): el 3D de Mark, en `app/web/vendor/three/`.
- **FilmCraft** (ArtCraft / storytold, MIT o Apache-2.0): ideas y reglas portadas a JS en `app/web/src/nle/legendas.js` (lectura de SRT y WebVTT), `projeto.js` (transiciones y recorte con ripple) y `app.js` (CSV de marcadores). No se copió código Rust; los comentarios indican el origen.

## Licencia

El código es abierto, bajo la [GPL-3.0](../../LICENSE). El nombre, los logos y el arte no forman parte de la licencia: mira [MARCAS.md](../../MARCAS.md). El código de terceros sigue la licencia de cada uno (arriba).
