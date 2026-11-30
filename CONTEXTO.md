# Contexto da Safelayer Creatives©

O que a ferramenta é, o que ela tem e como o código está organizado. Leia antes de mexer no código.

<details>
<summary><b>Índice</b></summary>

- [O que é](#o-que-é)
- [Os quatro softwares](#os-quatro-softwares)
- [Como o código funciona](#como-o-código-funciona)
- [Onde fica cada coisa](#onde-fica-cada-coisa)
- [Visual](#visual)
- [O que não pode mudar](#o-que-não-pode-mudar)
- [Atualizações](#atualizações)

</details>

---

## O que é

Uma suíte gratuita e de código aberto para criativos, feita de efeitos e mantida por doações. Por que ela existe está na [nossa visão](https://github.com/sfl-creatives). Cada efeito pega uma imagem, um vídeo ou um texto, oferece controles finos e exporta o resultado. Tudo roda no computador de quem usa: a prévia é desenhada na placa de vídeo, e a IA (legenda automática, tradução e Remover fundo) também roda local.

- App de computador para Windows, Linux e Mac (em teste).
- Em português, inglês e espanhol.
- Sem conta, sem nuvem, sem anúncios e sem telemetria.

---

## Os quatro softwares

Um instalador só, com um motor só. Cada software abre na sua janela.

| Software | O que tem |
| :--- | :--- |
| **Safelayer Stroke** (imagem) | Threshold, bitmap, halftone (com CMYK e SVG), neon, tubo, CRT, VHS, glifos, térmico e relevo. Sub-efeitos em qualquer efeito: desmanchar, giro e acabamento. Tons, curva, fundo transparente, réguas com medida real e PNG com ppi |
| **Safelayer Cut** (vídeo) | Linha do tempo com faixas, efeitos e looks em cada clipe, transições, legenda automática e tradução, edição pelo texto, fundo verde, Remover fundo, mesclagem, LUT `.cube` e exportação em MP4 (H.264, H.265, AV1) com som |
| **Safelayer Motion** | Quadros-chave nos ajustes dos efeitos, curvas e exportação em vídeo |
| **Safelayer Mark** (brand kit) | Kit da marca, logo em 3D, modelos animados, mockups e vitrines; exporta PNG e vídeo |

---

## Como o código funciona

- **HTML, CSS e JavaScript puro**, com módulos ES, Canvas 2D e WebGL2. Sem framework e sem etapa de build.
- **Electron** em `app/`. A janela carrega o editor pelo protocolo `app://`.
- **Efeitos são funções puras**: recebem dados e devolvem dados, sem tocar no DOM. Os de GPU são shaders sobre a base de `gl.js`.
- **Bibliotecas de terceiros** só onde não dá para evitar: transformers.js e ONNX Runtime (IA) e Three.js (3D do Mark). São copiadas para dentro do app por `app/scripts/vendor.js`. O pacote de IA baixa na primeira vez que alguém usa.

---

## Onde fica cada coisa

| Caminho | O que é |
| :--- | :--- |
| `app/main.js` | Janelas, protocolo `app://`, menu, atalhos e atualizações |
| `app/preload.js` | Ponte entre o app e o editor |
| `app/scripts/` | Iniciar, copiar as bibliotecas, notas e publicar |
| `app/web/*.html` | As telas: início, Stroke e Motion (`index.html`), Cut (`video.html`), Mark (`marca.html`) |
| `app/web/src/` | Efeitos (`threshold.js`, `halftone.js`, `neon.js`…), interface (`main.js`, `menu.js`) e textos (`i18n.js`) |
| `app/web/src/nle/` | O editor de vídeo |
| `app/web/src/marca/` | O brand kit |
| `app/web/assets/` | Fontes, ícones e arte |

Para rodar e gerar os instaladores, veja o [`app/README.md`](app/README.md).

---

## Visual

Ferramenta profissional escura. Quem contribui segue estas regras:

- Superfícies grafite em camadas (`--bg` `#0b0b0c`, `--panel`, `--card`, `--well`, `--raise`) e cantos de 10 a 14 px.
- Verde-limão `#c6ff00` é o destaque (escolhido, ligado, principal). Violeta `#8b5cf6` é o tempo (motion).
- Fonte Inter, com números alinhados. Space Grotesk só na marca.
- **Nunca usar sombras.**
- **Nada de visual nativo do sistema:** barra de título, rolagem, listas, dicas e caixas de diálogo são desenhadas pelo app.
- Textos em português, com a primeira letra maiúscula. Siglas e teclas em maiúsculas (MP4, PNG, Ctrl+Z). Todo texto novo entra também em `app/web/src/i18n.js`, em inglês e espanhol.

---

## O que não pode mudar

> [!IMPORTANT]
> O app instalado depende destes nomes para se atualizar e para achar os dados de quem usa. Trocar qualquer um deles deixa as pessoas sem atualização ou sem os projetos.

- O `appId` (`com.bingzhanstudios.effects`), o `name` (`effects-dae`) e o `productName` (`safelayer editor`) do `app/package.json`.
- O repositório de atualizações (`sfl-creatives/atualizacoes`) e o link fixo `safelayer-editor-instalador.exe`.
- As chaves de dados `effects-dae:*` e a pasta de dados `effects dae`.
- O identificador do projeto do vídeo (`app: 'safelayer vídeo'`).

---

## Atualizações

O app procura versão nova ao abrir e a cada 6 horas, nas releases de [`sfl-creatives/atualizacoes`](https://github.com/sfl-creatives/atualizacoes/releases). O instalado baixa sozinho; o portátil, o `.deb` e o Mac só avisam. As versões são publicadas pela equipe.
