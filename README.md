<p align="center">
  <img src="app/web/assets/abertura.webp" alt="Safelayer Creatives©: a arte de abertura" width="100%">
</p>

<p align="center">
  <a href="https://github.com/sfl-creatives/atualizacoes/releases/latest"><img alt="Versão" src="https://img.shields.io/github/v/release/sfl-creatives/atualizacoes?label=vers%C3%A3o&style=flat-square&labelColor=0b0b0c&color=c6ff00"></a>
  <a href="LICENSE"><img alt="Licença GPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-8b5cf6?style=flat-square&labelColor=0b0b0c"></a>
  <a href="https://github.com/sfl-creatives/SFL-Creatives/actions/workflows/instaladores.yml"><img alt="Instaladores" src="https://img.shields.io/github/actions/workflow/status/sfl-creatives/SFL-Creatives/instaladores.yml?label=instaladores&style=flat-square&labelColor=0b0b0c"></a>
  <img alt="Electron" src="https://img.shields.io/badge/Electron-44-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="JavaScript sem framework" src="https://img.shields.io/badge/JavaScript-sem%20framework-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="Gratuito" src="https://img.shields.io/badge/pre%C3%A7o-gratuito-8b5cf6?style=flat-square&labelColor=0b0b0c">
</p>

<p align="center">
  <a href="docs/i18n/README.en.md">English</a> | <a href="docs/i18n/README.ja.md">日本語</a> | <a href="docs/i18n/README.zh-CN.md">简体中文</a> | <a href="docs/i18n/README.zh-TW.md">繁體中文</a> | <a href="docs/i18n/README.ko.md">한국어</a> | <a href="docs/i18n/README.es.md">Español</a> | <a href="docs/i18n/README.fr.md">Français</a> | <a href="docs/i18n/README.it.md">Italiano</a> | <a href="docs/i18n/README.vi.md">Tiếng Việt</a> | <b>Português</b> | <a href="docs/i18n/README.th.md">ไทย</a> | <a href="docs/i18n/README.tr.md">Türkçe</a>
</p>

# Safelayer Creatives©

Suíte gratuita e de código aberto para criativos, feita de efeitos: Safelayer Cut (vídeo), Stroke (imagem), Motion e Mark (brand kit). Sem assinatura, mantida por doações. Hoje está no ar o **Safelayer Cut**; os outros três estão em preparação. É um **software para Windows** (`.exe`) **e Linux** (AppImage e `.deb`), com o Mac em teste, em `app/`. Não há versão web. Os instaladores e as notas de versão ficam em [sfl-creatives/atualizacoes](https://github.com/sfl-creatives/atualizacoes/releases).

A Safelayer é a marca própria do projeto. Software da **Bingzhan Studio®**, feito pela equipe **AUREA Studio**, que faz softwares para melhorar as edições e criar features de software para dentro dos games da Bingzhan. **Dono:** Renato Sousa.

**Status:** ativo  
**Stack:** HTML, CSS e JavaScript sem framework (Canvas 2D, WebGL2 e WebCodecs)  
**App:** Electron (`app/`)

<details>
<summary><b>Índice</b></summary>

- [O que é](#o-que-é)
- [Como rodar](#como-rodar)
- [Estrutura](#estrutura)
- [Código de terceiros](#código-de-terceiros)
- [Licença](#licença)

</details>

> [!NOTE]
> Este é o repositório do **código**. Para baixar o app, contar um problema ou sugerir uma função, vá ao [repositório dos instaladores](https://github.com/sfl-creatives/atualizacoes). Para programar com a gente, leia o [contexto da ferramenta](CONTEXTO.md) e o [guia de contribuição](CONTRIBUTING.md).

## O que é

Uma tela de início (o launcher) abre cada software na sua janela. Tudo roda no computador de quem usa: a prévia é desenhada na placa de vídeo, e a IA também roda local.

- **Safelayer Cut (vídeo):** linha do tempo com faixas, efeitos e looks em cada clipe (neon, tubo, CRT, VHS, glifos, térmico, retícula), transições, quadros-chave, recorte com laço e recorte de objeto com IA, legenda automática e tradução, edição pelo texto, fundo verde, Remover fundo, mesclagem, LUT `.cube` e exportação em MP4 (H.264, H.265, AV1) com som
- **Versões leves (proxies):** cada vídeo ganha uma cópia leve, feita no computador, para a prévia tocar e pular sem travar; a exportação usa o original
- **Safelayer Stroke, Motion e Mark (em preparação):** efeitos de imagem com saída em PNG e SVG, animação dos efeitos com quadros-chave e brand kit com logo em 3D
- Sem conta, sem nuvem, sem anúncios e sem telemetria; em português, inglês e espanhol

## Como rodar

    cd app
    npm install         # uma vez
    npm start           # abre o app
    npm run dist        # gera os .exe em app/dist
    npm run dist:linux  # gera o AppImage e o .deb em app/dist
    npm run publicar    # publica a versão (ver app/README.md)

## Estrutura

- `app/main.js`: janelas, protocolo `app://`, menu, bandeja do sistema e atualizações; `app/preload.js`: a ponte com as telas
- `app/scripts/`: iniciar, copiar as bibliotecas de terceiros (`vendor.js`), notas e publicar
- `app/web/launcher.html` e `src/launcher.js`: a tela de início, com o banner, as notícias e as atualizações
- `app/web/video.html` e `src/nle/`: o Safelayer Cut (`app.js` interface e reprodução, `projeto.js` modelo e quadros-chave, `render.js` composição, `objeto.js` recorte com IA, `quadros.js` leitura de quadros)
- `app/web/src/`: efeitos de GPU sobre a base de `gl.js` (`neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`…), de CPU (`threshold.js`, `halftone.js`, `relevo.js`…), gravação em MP4 (`mp4.js`), menus (`menu.js`, `menubar.js`) e textos (`i18n.js`); notas de versão em `patches.js`
- `app/web/assets/`: fontes (OFL), ícones e arte
- `CONTEXTO.md`: o que a ferramenta é, como o código funciona, as regras do visual e o que não pode mudar

## Código de terceiros

- **transformers.js** (Hugging Face, Apache-2.0) e **ONNX Runtime Web** (Microsoft, MIT): rodam a IA. Copiados por `app/scripts/vendor.js` para `app/web/vendor/transformers/`, com as licenças ao lado.
- Modelos de IA, baixados só na primeira vez que alguém usa: **Whisper** (OpenAI, MIT, na conversão ONNX da onnx-community) para a legenda, **NLLB-200** (Meta, na conversão da Xenova) para a tradução, **MODNet** (Xenova) para o Remover fundo e **EdgeTAM** (Meta, Apache-2.0, na conversão da onnx-community) para o recorte de objeto.
- **Motion** (motion.dev, MIT): a animação do banner da tela de início, em `app/web/vendor/motion/`.
- **Three.js** (MIT): o 3D do Mark, em `app/web/vendor/three/`.
- **FilmCraft** (ArtCraft / storytold, MIT ou Apache-2.0): ideias e regras portadas para JS em `app/web/src/nle/legendas.js` (leitura de SRT e WebVTT), `projeto.js` (transições e aparar com ripple) e `app.js` (CSV de marcadores). Não há código Rust copiado; os comentários indicam a origem.

## Licença

O código é aberto, sob a [GPL-3.0](LICENSE). O nome, os logos e a arte não fazem parte da licença: veja [MARCAS.md](MARCAS.md). O código de terceiros segue a licença de cada um (acima).
