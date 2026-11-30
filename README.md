<p align="center">
  <img src="app/web/assets/abertura.webp" alt="Safelayer Creatives©: a arte de abertura" width="100%">
</p>

<p align="center">
  <a href="https://github.com/sfl-creatives/effects-dae-atualizacoes/releases/latest"><img alt="Versão" src="https://img.shields.io/github/v/release/sfl-creatives/effects-dae-atualizacoes?label=vers%C3%A3o&style=flat-square&labelColor=0b0b0c&color=c6ff00"></a>
  <a href="LICENSE"><img alt="Licença GPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-8b5cf6?style=flat-square&labelColor=0b0b0c"></a>
  <a href="https://github.com/sfl-creatives/SFL-Creatives/actions/workflows/instaladores.yml"><img alt="Instaladores" src="https://img.shields.io/github/actions/workflow/status/sfl-creatives/SFL-Creatives/instaladores.yml?label=instaladores&style=flat-square&labelColor=0b0b0c"></a>
  <img alt="Electron" src="https://img.shields.io/badge/Electron-44-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="JavaScript sem framework" src="https://img.shields.io/badge/JavaScript-sem%20framework-informational?style=flat-square&labelColor=0b0b0c">
  <img alt="Gratuito" src="https://img.shields.io/badge/pre%C3%A7o-gratuito-8b5cf6?style=flat-square&labelColor=0b0b0c">
</p>

# Safelayer Creatives©

Suíte gratuita para criativos, feita de efeitos: Safelayer Cut (vídeo), Stroke (imagem), Motion e Mark (brand kit). Sem assinatura, mantida por doações. É um **software para Windows** (`.exe`) **e Linux** (AppImage e `.deb`), em `app/`; o editor mora em `app/web`. Não há versão web. Os instaladores e patches ficam em [github.com/sfl-creatives/effects-dae-atualizacoes](https://github.com/sfl-creatives/effects-dae-atualizacoes/releases).

A Safelayer é a marca própria do projeto. Software da **Bingzhan Studio®**, feito pela equipe **AUREA Studio**, que faz softwares para melhorar as edições e criar features de software para dentro dos games da Bingzhan. **Dono:** Renato Sousa.

**Status:** ativo  
**Stack:** HTML, CSS e JavaScript sem framework (Canvas 2D e WebGL2) 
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
> Este é o repositório do **código**. Para baixar o app, contar um problema ou sugerir uma função, vá ao [repositório dos instaladores](https://github.com/sfl-creatives/effects-dae-atualizacoes). Para programar com a gente, leia o [contexto da ferramenta](CONTEXTO.md) e o [guia de contribuição](CONTRIBUTING.md).

## O que é
Cada efeito pega uma imagem (ou vídeo, ou texto), oferece controles finos e exporta o resultado. A prévia é desenhada na GPU sempre que dá, para a edição não pesar.

- **Imagem:** threshold (duas cores), bitmap (1 bit em pontos), halftone (retícula de impressão, com cmyk, e saída em SVG)
- **Foto e vídeo:** neon (pontilhado em paleta com luz na borda), tubo (TV de tubo), crt (monitor com os pixels à mostra), vhs (fita gasta), glifos (quadrados com números e símbolos), térmico (mapa de calor, com rastro editável)
- **Dados:** relevo (linhas de relevo, com SVG)
- **Sub-efeitos** embaixo de qualquer efeito: desmanchar (pincel que puxa os pixels, derreter), giro (spin blur) e acabamento (brilho, grão, cromático, linhas, vinheta)
- Tons automáticos ao abrir a imagem, curva, cor da imagem como tinta, fundo transparente, retirar uma cor do fundo
- Réguas com medida real e tamanho do arquivo com ppi gravado no PNG; vídeo inteiro, com velocidade, quadro a quadro e gravação com som
- Imagem de exemplo embutida, ajustes guardados no navegador, painel em grupos que recolhem

## Como rodar
    cd app
    npm install       # uma vez
    npm start         # abre o app
    npm run dist      # gera os .exe em app/dist
    npm run dist:linux  # gera o AppImage e o .deb em app/dist
    npm run publicar  # publica o patch (ver app/README.md)

## Estrutura
- `app/`: o software (Electron): `main.js` (janela, protocolo `app://`, menu, atualizações), `preload.js` (ponte com o editor), `scripts/` (iniciar, publicar), `build/` (ícone)
- `app/web/index.html`: interface; `app/web/src/styles.css`: visual; `app/web/src/fonts.css` + `app/web/assets/fonts`: fontes (OFL)
- `app/web/src/main.js`: liga a interface aos efeitos: modos, menu, painel, janelas, ferramentas, transporte, histórico, motion, avisos de patch
- Efeitos de CPU: `threshold.js`, `bitmap.js`, `halftone.js` (vetor, SVG), `relevo.js`; de GPU: `gl.js` (base e acabamento), `neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`, `halftone-gpu.js`
- Sub-efeitos e controles: `warp.js` (desmanchar e giro), `rastro.js`, `tons.js`, `curve.js`, `dial.js`; apoio: `text.js`, `fundo.js`, `regua.js`, `png.js`; notas de versão: `patches.js`
- `CONTEXTO.md`: o que a ferramenta é, o que tem, como o código funciona e as regras do visual

## Código de terceiros
- **transformers.js** 4.3.1 (Hugging Face, Apache-2.0) e **ONNX Runtime Web** (Microsoft, MIT): a legenda automática. Copiados por `app/scripts/vendor.js` para `app/web/vendor/transformers/`, com as licenças ao lado.
- **Whisper** (OpenAI, MIT), na conversão ONNX da onnx-community: o modelo de voz, baixado na primeira legenda.
- **FilmCraft** (ArtCraft / storytold, MIT ou Apache-2.0): ideias e regras portadas para JS em `app/web/src/nle/legendas.js` (leitura de SRT e WebVTT), `projeto.js` (transições e aparar com ripple) e `app.js` (CSV de marcadores). Não há código Rust copiado; os comentários indicam a origem.

## Licença

O código é aberto, sob a [GPL-3.0](LICENSE). O nome, os logos e a arte não fazem parte da licença: veja [MARCAS.md](MARCAS.md). O código de terceiros segue a licença de cada um (acima).
