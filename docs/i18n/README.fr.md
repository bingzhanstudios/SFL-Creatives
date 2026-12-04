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
  <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.ko.md">한국어</a> | <a href="README.es.md">Español</a> | <b>Français</b> | <a href="README.it.md">Italiano</a> | <a href="README.vi.md">Tiếng Việt</a> | <a href="../../README.md">Português</a> | <a href="README.th.md">ไทย</a> | <a href="README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

Suite gratuite et open source pour les créatifs, faite d'effets : Safelayer Cut (vidéo), Stroke (image), Motion et Mark (kit de marque). Sans abonnement, financée par les dons. Aujourd'hui, **Safelayer Cut** est disponible ; les trois autres sont en préparation. C'est un **logiciel pour Windows** (`.exe`) **et Linux** (AppImage et `.deb`), avec le Mac en test, dans `app/`. Il n'y a pas de version web. Les installateurs et les notes de version se trouvent sur [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases).

Safelayer est la marque propre du projet. Logiciel de **Bingzhan Studio®**, réalisé par l'équipe **AUREA Studio**, qui crée des logiciels pour améliorer le montage et des fonctionnalités logicielles pour les jeux de Bingzhan. **Propriétaire :** Renato Sousa.

**Statut :** actif  
**Stack :** HTML, CSS et JavaScript sans framework (Canvas 2D, WebGL2 et WebCodecs)  
**App :** Electron (`app/`)

<details>
<summary><b>Sommaire</b></summary>

- [Ce que c'est](#ce-que-cest)
- [Lancer le projet](#lancer-le-projet)
- [Structure](#structure)
- [Code tiers](#code-tiers)
- [Licence](#licence)

</details>

> [!NOTE]
> Ceci est le dépôt du **code**. Pour télécharger l'application, signaler un problème ou suggérer une fonctionnalité, allez sur le [dépôt des installateurs](https://github.com/sfl-creatives/atualizacoes). Pour coder avec nous, lisez le [contexte de l'outil](../../CONTEXTO.md) et le [guide de contribution](../../CONTRIBUTING.md). Les commentaires du code, les commits et les documents internes sont en portugais.

## Ce que c'est

Un écran d'accueil (le launcher) ouvre chaque logiciel dans sa propre fenêtre. Tout fonctionne sur l'ordinateur de l'utilisateur : l'aperçu est dessiné par la carte graphique, et l'IA tourne aussi en local.

- **Safelayer Cut (vidéo) :** timeline avec pistes, effets et looks sur chaque clip (néon, tube, CRT, VHS, glyphes, thermique, demi-teintes), transitions, images clés, détourage au lasso et détourage d'objets par IA, sous-titres automatiques et traduction, montage par le texte, fond vert, Supprimer l'arrière-plan, modes de fusion, LUT `.cube` et export MP4 (H.264, H.265, AV1) avec le son
- **Versions légères (proxies) :** chaque vidéo reçoit une copie légère, créée sur l'ordinateur, pour que l'aperçu se lise et saute sans saccades ; l'export utilise l'original
- **Safelayer Stroke, Motion et Mark (en préparation) :** effets d'image avec sortie PNG et SVG, animation des effets par images clés et kit de marque avec logo en 3D
- Sans compte, sans cloud, sans publicité et sans télémétrie ; en portugais, anglais et espagnol

## Lancer le projet

    cd app
    npm install         # une fois
    npm start           # ouvre l'application
    npm run dist        # génère les .exe dans app/dist
    npm run dist:linux  # génère l'AppImage et le .deb dans app/dist
    npm run publicar    # publie la version (voir app/README.md)

## Structure

- `app/main.js` : fenêtres, protocole `app://`, menu, zone de notification et mises à jour ; `app/preload.js` : le pont avec les écrans
- `app/scripts/` : lancer, copier les bibliothèques tierces (`vendor.js`), notes et publication
- `app/web/launcher.html` et `src/launcher.js` : l'écran d'accueil, avec la bannière, les actualités et les mises à jour
- `app/web/video.html` et `src/nle/` : Safelayer Cut (`app.js` interface et lecture, `projeto.js` modèle et images clés, `render.js` composition, `objeto.js` détourage par IA, `quadros.js` lecture des images)
- `app/web/src/` : effets GPU sur la base de `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), effets CPU (`threshold.js`, `halftone.js`, `relevo.js`…), enregistrement MP4 (`mp4.js`), menus (`menu.js`, `menubar.js`) et textes (`i18n.js`) ; notes de version dans `patches.js`
- `app/web/assets/` : polices (OFL), icônes et artwork
- `CONTEXTO.md` : ce qu'est l'outil, comment fonctionne le code, les règles visuelles et ce qui ne doit pas changer

## Code tiers

- **transformers.js** (Hugging Face, Apache-2.0) et **ONNX Runtime Web** (Microsoft, MIT) : font tourner l'IA. Copiés par `app/scripts/vendor.js` dans `app/web/vendor/transformers/`, avec leurs licences à côté.
- Modèles d'IA, téléchargés seulement la première fois qu'on les utilise : **Whisper** (OpenAI, MIT, dans la conversion ONNX d'onnx-community) pour les sous-titres, **NLLB-200** (Meta, dans la conversion de Xenova) pour la traduction, **MODNet** (Xenova) pour Supprimer l'arrière-plan et **EdgeTAM** (Meta, Apache-2.0, dans la conversion d'onnx-community) pour le détourage d'objets.
- **Motion** (motion.dev, MIT) : l'animation de la bannière de l'écran d'accueil, dans `app/web/vendor/motion/`.
- **Three.js** (MIT) : la 3D de Mark, dans `app/web/vendor/three/`.
- **FilmCraft** (ArtCraft / storytold, MIT ou Apache-2.0) : idées et règles portées en JS dans `app/web/src/nle/legendas.js` (lecture SRT et WebVTT), `projeto.js` (transitions et rognage en ripple) et `app.js` (CSV de marqueurs). Aucun code Rust n'a été copié ; les commentaires indiquent l'origine.

## Licence

Le code est open source, sous [GPL-3.0](../../LICENSE). Le nom, les logos et l'artwork ne font pas partie de la licence : voir [MARCAS.md](../../MARCAS.md). Le code tiers suit la licence de chacun (ci-dessus).
