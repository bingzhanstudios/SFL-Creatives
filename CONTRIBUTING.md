# Como contribuir com o código da Safelayer Creatives©

Que bom que você quer ajudar. Este guia é para quem quer mexer no **código**. Para contar um problema ou sugerir uma função sem programar, use as [issues do repositório dos instaladores](https://github.com/bingzhanstudios/effects-dae-atualizacoes/issues/new/choose).

## Antes de começar

1. **Abra ou procure uma issue** antes de escrever código. Assim combinamos o que entra e ninguém perde trabalho.
2. Leia o [`PRD.md`](PRD.md): ele explica o estado atual, como os efeitos funcionam, o sistema visual e os próximos passos.
3. As decisões já tomadas ficam em [README.md → Decisões](README.md#decisões). Se a sua mudança contraria uma delas, fale com a gente antes.

## Rodar o app

```sh
cd app
npm install     # uma vez
npm start       # abre o app
```

Para gerar os instaladores: `npm run dist` (Windows), `npm run dist:linux` e `npm run dist:mac`. Detalhes em [`app/README.md`](app/README.md).

Ative os hooks do projeto uma vez, no seu clone:

```sh
git config core.hooksPath .githooks
```

## Como o código é organizado

- HTML, CSS e JavaScript puro (módulos ES, Canvas 2D e WebGL2), sem framework e sem etapa de build.
- O app é Electron, em `app/`. O editor fica em `app/web/`.
- Os efeitos são funções puras em `app/web/src/`, sem DOM. `app/web/src/main.js` liga a interface.

## Regras que valem para todo pull request

- **Textos e comentários em português.** Texto novo da interface entra também no dicionário de `app/web/src/i18n.js`, em inglês e espanhol.
- **Visual:** ferramenta profissional escura, verde-limão `#c6ff00` como destaque e violeta `#8b5cf6` para o tempo. **Nunca usar sombras** e **nada de visual nativo do sistema**: barra de título, rolagem, listas, dicas e caixas de diálogo são desenhadas pelo app.
- **Não mexer no que o atualizador usa:** o `appId`, o `productName`, o repositório de atualizações e as chaves de dados `effects-dae:*`. Quem já tem o app instalado perderia as atualizações e os dados.
- **Nome da marca:** "Safelayer", nunca "SafeLayer". Os softwares são Safelayer Stroke, Cut, Motion e Mark.
- **Commits:** uma frase curta no presente, em português (ex.: "Corrige o corte no fim do clipe").

## Fluxo do pull request

1. Faça um fork e crie um branch com um nome que diga o que ele faz (ex.: `corrige-exportacao-mp4`).
2. Faça a mudança, rode o app e teste.
3. Abra o pull request para o `main` e preencha o modelo.
4. Quem revisa é definido pelo [`CODEOWNERS`](.github/CODEOWNERS): os Mantenedores, e também o time de Tradução para os textos e o de Design para o visual.
5. O pull request entra com **1 aprovação**, com as conversas resolvidas. Se você mandar commit novo depois da aprovação, ela precisa ser refeita.

O `main` é protegido: ninguém envia direto, apaga o branch ou reescreve o histórico.

## Licença

Ao contribuir, você concorda que o seu código entra sob a mesma licença do projeto, a [GPL-3.0](LICENSE). O nome, os logos e a arte não fazem parte da licença: veja [`MARCAS.md`](MARCAS.md).

## Conduta e segurança

Seguimos o nosso [Código de Conduta](https://github.com/sfl-creatives/.github/blob/main/CODE_OF_CONDUCT.md). Achou uma falha de segurança? **Não abra uma issue pública**: avise em particular, em [Security → Report a vulnerability](https://github.com/sfl-creatives/SFL-Creatives/security/advisories/new).
