# Safelayer Creatives© — app para computador

Software da **Bingzhan Studio®**, feito pela equipe **AUREA Studio**, que faz softwares para melhorar as edições e criar features de software para dentro dos games da Bingzhan (dono: Renato Sousa). No `.exe`, a empresa aparece como fabricante (`author`), no copyright e no menu ajuda → sobre.

O editor numa janela própria, empacotado como `.exe` para Windows e como AppImage e `.deb` para Linux, com **Electron**. Não há versão web: o editor mora em **`app/web`** (`index.html`, `src/`, `assets/`).

**Visual 100% do app:** a janela não tem moldura nativa (`titleBarStyle: hidden`; o topo do editor é a barra de título, e minimizar/maximizar/fechar ficam na cor do app pelo `titleBarOverlay`), nem barra de menu (os atalhos do menu continuam valendo). Rolagem, listas, dicas e o "sobre" são desenhados pelo editor.

## Para rodar

Precisa do Node (18 ou mais novo).

```
cd app
npm install          # uma vez: baixa o Electron e o empacotador (~200 MB, ficam em app/node_modules)
npm start            # copia a biblioteca da legenda para app/web/vendor e abre o app lendo app/web (recarregar: ctrl+r, ferramentas: ctrl+shift+i)
npm run dist         # gera os .exe em app/dist
npm run dist:linux   # gera o AppImage e o .deb em app/dist
```

O `npm run dist` gera em `app/dist/` (com a versão do `package.json` no nome):
- `sfl-creatives-<versão>-windows-10-e-11-instalador.exe`: instalador, com atalho no menu iniciar e opção de escolher a pasta; **se atualiza sozinho**;
- `sfl-creatives-<versão>-windows-10-e-11-portatil.exe`: roda direto, sem instalar (bom para pendrive); avisa do patch e manda baixar;
- `latest.yml` e `*.blockmap`: o que o app consulta para saber se há versão nova.

Só o portátil: `npm run dist:portatil`.

O `npm run dist:linux` (rodar no Linux) gera:
- `sfl-creatives-<versão>-linux.AppImage`: roda direto (`chmod +x` e abrir); **se atualiza sozinho**;
- `sfl-creatives-<versão>-linux-ubuntu-e-debian.deb`: instalador para Ubuntu, Debian e derivados (`sudo apt install ./arquivo.deb`); avisa do patch, mas a versão nova é baixada e instalada à mão;
- `latest-linux.yml`: o que o AppImage consulta para saber se há versão nova.

### Se o `npm run dist` falhar com "Cannot create symbolic link"

Na primeira vez, o empacotador baixa um pacote de ferramentas (`winCodeSign`) que traz dois atalhos de bibliotecas do macOS; criar atalhos no Windows exige administrador ou o **Modo de Desenvolvedor** (Configurações → Sistema → Para desenvolvedores). Duas saídas:
- ligar o Modo de Desenvolvedor e rodar de novo; ou
- extrair o pacote uma vez à mão, ignorando os dois atalhos (não fazem falta para o Windows):
  ```
  node_modules\7zip-bin\win\x64\7za.exe x -y %LOCALAPPDATA%\electron-builder\Cache\winCodeSign\<número>.7z -o%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\winCodeSign-2.6.0
  ```
  (o `<número>.7z` é o arquivo que ficou nessa pasta; o 7-Zip termina com erro 2, é esperado). Depois, `npm run dist` de novo.

### Se o app abrir sem janela

Se a variável `ELECTRON_RUN_AS_NODE` estiver ligada (acontece em tarefas abertas de dentro do VS Code), o Electron roda como Node puro. O `npm start` já a desliga (`scripts/iniciar.js`); no `npm run dist` não faz diferença.

## Patches: atualizações e avisos

O app procura atualização 4 s depois de abrir e a cada 6 horas (ou em ajuda → procurar atualização):
- **instalado:** baixa em segundo plano (notificação com a porcentagem e a **central de atualizações**, no ícone da barra da esquerda) e avisa "patch pronto · reiniciar e atualizar" (também no topo). Reiniciar instala **em silêncio**, sem assistente, e abre o app de novo; se a pessoa não reiniciar, instala ao fechar. Com a janela em segundo plano, também sai a notificação do sistema. No Linux, o AppImage funciona do mesmo jeito;
- **portátil:** avisa "patch disponível" com o botão **baixar** (a versão portátil não se instala sozinha).

Depois de instalar, a primeira abertura mostra **o que mudou** (as notas de `web/src/patches.js`); ajuda → novidades mostra todas as versões.

### Para lançar um patch
1. subir a versão em `package.json` (`"version": "0.4.1"`: correção no terceiro número, novidade no segundo);
2. escrever o que mudou no topo de `web/src/patches.js` (frases curtas, para quem usa);
3. `npm run dist` e, no Linux, `npm run dist:linux` (antes de gerar, `scripts/notas.js` põe as notas da versão no `latest.yml`, e o app mostra "o que vem na versão" antes de atualizar);
4. `npm run publicar`: cria a release `v<versão>` no repositório público **[bingzhanstudios/effects-dae-atualizacoes](https://github.com/bingzhanstudios/effects-dae-atualizacoes/releases)** com o instalador, o `.blockmap`, o portátil e o `latest.yml` (e, se foram gerados, o AppImage, o `.deb` e o `latest-linux.yml`), e as notas de `patches.js`. Sobe também uma cópia do instalador com nome fixo (`safelayer-editor-instalador.exe`), para o link que não muda: https://github.com/bingzhanstudios/effects-dae-atualizacoes/releases/latest/download/safelayer-editor-instalador.exe. Precisa do GitHub CLI (`gh`) logado numa conta com acesso a esse repositório.

Em poucos minutos, quem tem o app instalado recebe o aviso e o patch baixa sozinho.

### Os instaladores gerados pelo GitHub
O workflow **Instaladores** (`.github/workflows/instaladores.yml`) gera os instaladores nas máquinas do GitHub, um sistema por máquina: Windows (instalador e portátil), Linux (AppImage e `.deb`) e Mac (um `.zip` para chip Apple e outro para Intel). Roda sozinho quando sobe uma tag `v*` e também à mão, em **Actions → Instaladores → Run workflow**. Os arquivos ficam por 30 dias na execução, em **Artifacts**; o workflow não publica nada. Serve para conferir que os três sistemas continuam gerando e para pegar o Mac, que só sai assinado (ad-hoc) quando é gerado num Mac de verdade. Como o repositório é público, os minutos não custam nada.

### O servidor de atualizações
São as **Releases do GitHub** do repositório público `bingzhanstudios/effects-dae-atualizacoes` (só instaladores, sem código; o código fica no repositório privado). O app procura em `https://github.com/bingzhanstudios/effects-dae-atualizacoes/releases/latest/download` (`atualizacoes.url` no `package.json`), lendo o `latest.yml` (Windows) ou o `latest-linux.yml` (Linux) da última release. Grátis e sem servidor para manter. (O Supabase foi descartado: o plano gratuito limita arquivos a 50 MB, e o instalador tem ~82 MB.)

Para testar sem publicar: `EFFECTS_UPDATE_URL=http://localhost:5190` antes de abrir o app, com uma pasta servida nessa porta contendo um `latest.yml` de versão maior.

**Atenção:** as versões até a 0.3.0 não tinham o endereço do servidor (a 0.1.0 nem tinha a busca). Quem estiver nelas precisa instalar a **0.4.0 à mão uma vez** (baixando da página de releases); dali em diante, os patches chegam sozinhos.

## Como funciona

| Arquivo | O que faz |
| --- | --- |
| `web/` | o editor: `index.html`, `src/` (efeitos e interface), `assets/` (logo, fontes) |
| `main.js` | tela de abertura (`web/splash.html`), launcher (`web/launcher.html`) e os três softwares (`web/index.html?app=imagem|motion` e `web/video.html`, uma janela cada); serve `web/` pelo protocolo `app://effects/`, menu invisível só de atalhos e as atualizações (avisa todas as janelas) |
| `package.json` | versão, dependências e a receita do `.exe` (electron-builder: instalador NSIS + portátil) e do Linux (AppImage + `.deb`) |
| `preload.js` | a ponte com as páginas (`window.effectsApp`): versão, avisos e estado da atualização, instalar, procurar, abrir link, abrir um software (`openApp`), voltar ao início (`home`) |
| `web/splash.html`, `web/launcher.html` | abertura e início; artes desenhadas na hora (`web/src/arte.js`) |
| `web/video.html`, `web/src/nle/` | o safelayer vídeo: editor de linha do tempo (modelo, compositor, efeitos e looks, projetos em `banco.js`, mixer e onda em `audio.js`, interface) |
| `web/src/config.js`, `menu.js`, `i18n.js` | configurações, menu do Esc, atalhos e idiomas (valem nas quatro telas) |
| `web/src/patches.js` | as notas de cada versão (o editor mostra depois do patch) |
| `scripts/publicar.js` | o `npm run publicar`: cria a release da versão atual no repositório de atualizações |
| `scripts/iniciar.js` | o `npm start`: abre o Electron sem a variável `ELECTRON_RUN_AS_NODE` |
| `build/icon.svg`, `build/icon.png` | ícone do app (logo verde sobre quadrado escuro, 512 px); o PNG é a imagem do SVG |

- **Por que `app://` e não abrir o arquivo direto:** o site é feito de módulos ES, que o Chromium não carrega de `file://`. O protocolo próprio se comporta como https: módulos, `localStorage` (os ajustes ficam guardados entre as aberturas) e WebGL2 funcionam.
- **Segurança:** a página não tem acesso ao Node (`contextIsolation`, `sandbox`) e tem política de conteúdo (CSP: só arquivos do app, imagens e vídeos abertos pelo usuário); links para fora abrem no navegador do sistema; o protocolo não serve nada fora de `web/`.
- **Menu → editor:** o menu chama funções que o editor expõe em `window.effects` (`undo`, `redo`, `mode`, `arrange`, `keys`).
- **Salvar:** exportar PNG, SVG ou vídeo abre a janela de "salvar como" do Windows.

## O que falta

- **Assinatura do .exe:** sem certificado de assinatura de código, o Windows SmartScreen avisa "editor desconhecido" na primeira vez. Para distribuir, a **Bingzhan Studio®** precisa de um certificado em nome dela (OV ou EV, de uma autoridade como DigiCert, Sectigo ou SSL.com; EV tira o aviso logo de cara). Com o arquivo `.pfx`, basta definir `CSC_LINK` (caminho do .pfx) e `CSC_KEY_PASSWORD` antes do `npm run dist`; o electron-builder assina sozinho. Isso não dá para fazer daqui: o certificado é emitido para a empresa, com verificação de documentos.
- **Atualização automática** (electron-updater) e versão para macOS (`electron-builder --mac`, precisa de um Mac).
