# effects-dae

Editor de imagens, vídeos e motion feito de efeitos, para os studios parceiros. É um **software para Windows** (`.exe`), em `app/`; o editor mora em `app/web`. Não há versão web. Os instaladores e patches ficam em [github.com/myangdae/effects-dae-atualizacoes](https://github.com/myangdae/effects-dae-atualizacoes/releases).

Software da **Bingzhan Studios**, feito pela equipe **Aurea Sub Studio**, que faz softwares para melhorar as edições e criar features de software para dentro dos games da Bingzhan. **Dono:** Renato Sousa.

**Status:** ativo · **Site:** — · **Stack:** HTML, CSS e JavaScript sem framework (Canvas 2D e WebGL2) · **App:** Electron (`app/`)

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
    npm run publicar  # publica o patch (ver app/README.md)

## Estrutura
- `app/` — o software (Electron): `main.js` (janela, protocolo `app://`, menu, atualizações), `preload.js` (ponte com o editor), `scripts/` (iniciar, publicar), `build/` (ícone)
- `app/web/index.html` — interface; `app/web/src/styles.css` — visual; `app/web/src/fonts.css` + `app/web/assets/fonts` — fontes (OFL)
- `app/web/src/main.js` — liga a interface aos efeitos: modos, menu, painel, janelas, ferramentas, transporte, histórico, motion, avisos de patch
- Efeitos de CPU: `threshold.js`, `bitmap.js`, `halftone.js` (vetor, SVG), `relevo.js`; de GPU: `gl.js` (base e acabamento), `neon.js`, `tubo.js`, `crt.js`, `vhs.js`, `glifos.js`, `termico.js`, `halftone-gpu.js`
- Sub-efeitos e controles: `warp.js` (desmanchar e giro), `rastro.js`, `tons.js`, `curve.js`, `dial.js`; apoio: `text.js`, `fundo.js`, `regua.js`, `png.js`; notas de versão: `patches.js`
- `PRD.md` — estado atual, como cada efeito funciona, sistema visual e próximos passos

## Decisões
- 2026-10-24 — linha de volume no clipe de áudio (`volLine` em `nle/app.js`, SVG por cima da onda): escala linear 0–200% (100% no meio, mais fácil de entender que dB na tela; a dica mostra % e dB), gruda em 100% (Shift solta), com quadros-chave a curva inteira anda junto (multiplica as chaves), Ctrl+clique cria chave; a onda é desenhada com o ganho do clipe. Clipe de áudio com o nome em cima e a onda embaixo. Versão 1.0.9.
- 2026-10-24 — exportações salvas direto em Downloads (`will-download` em `main.js`, nome repetido ganha (2), (3)…), sem a caixa "Salvar como" do Windows (regra de nada nativo); "Mostrar na pasta" só abre arquivo que o app salvou. Aviso de exportado comum aos editores (`src/exportado.js`) e caixa de progresso comum (`src/progresso.js`, CSS `.busy`/`.pbar` em styles.css), agora também no editor de imagem e motion. `EFFECTS_DOWNLOADS` troca a pasta nos testes. Versão 1.0.9.
- 2026-10-24 — revisão de design depois das funções novas: abas da biblioteca do vídeo numa linha (havia três regras de CSS brigando), linhas do gerador no inspetor com o mesmo desenho das outras, topo só com o nome do projeto (a marca e a barra de menus já dizem onde se está), nomes "Cor sólida" e "Degradê" com maiúscula (inclusive nos projetos salvos), Esc no nome do arquivo fecha a exportação, novidades do launcher sem item partido entre colunas e com rolagem, idiomas escritos no próprio idioma. Janelas menores: o botão Importar mídia sai abaixo de 1280 px (segue no menu, na biblioteca e no Ctrl+I), as ferramentas do visor ficam só com ícone quando ele estreita (container query), e a barra da linha do tempo rola de lado em vez de quebrar. Versão 1.0.8.
- 2026-10-24 — saiu o limite de 20 s do vídeo no editor de efeitos (`VIDEO_LIMIT`): era do projeto inicial, para a gravação em tempo real ficar curta; hoje o vídeo vai inteiro. O safelayer vídeo (linha do tempo) nunca teve limite. Versão 1.0.8.
- 2026-10-24 — caixa de progresso nova (segundo desenho do dono, corrigido): barra verde sobre um trilho com listras andando (um fundo só no trilho inteiro, em ladrilho de 24 px × √2, para o padrão não quebrar onde o verde termina, que era o defeito do desenho), e embaixo o verbo com o percentual grande à esquerda (Baixando, Ouvindo, Gravando; antes repetia o título) e os números à direita; sem percentual, só as listras. No download do modelo, o total é o tamanho conhecido (o desenho mostrava 26 MB porque o total crescia arquivo a arquivo) e o tempo restante. Vale para gravar o vídeo e para a legenda automática. Versão 1.0.7.
- 2026-10-24 — legenda automática com Whisper rodando no computador (transformers.js 4.3.1 + ONNX Runtime WebAssembly, num Worker: `app/web/src/nle/ouvir.js`); o modelo (onnx-community/whisper-base q8, ~77 MB, ou whisper-small, ~249 MB) é baixado do Hugging Face só na primeira legenda e guardado no IndexedDB (`modelos.js`), porque o Cache API não funciona no protocolo `app://`. É a primeira exceção ao "sem dependências": a biblioteca fica em `devDependencies` e o `scripts/vendor.js` copia só os 3 arquivos que o editor usa para `app/web/vendor/` (fora do Git), para o onnxruntime-node e o sharp não irem para o instalador (+~28 MB no instalador). A nota de privacidade passou a contar as duas conexões. Versão 1.0.6.
- 2026-10-24 — estudamos o FilmCraft (github.com/storytold/filmcraft, Rust, MIT ou Apache-2.0) e reescrevemos em JS, do nosso jeito, o que cabia no nosso editor: transições (do branco, cortina, empurrar, deslizar, zoom, íris), J/K/L, Q/W (aparar com ripple até o cursor), Ctrl+K, Alt+setas, leitura tolerante de SRT/WebVTT (com os mesmos casos de teste deles) e o CSV de marcadores (com a proteção contra fórmula). Créditos em "Código de terceiros". Codecs próprios, cor em espaço linear, intercâmbio (XML, EDL, AAF) e comandos para agentes ficaram de fora: não cabem no editor feito em Canvas/WebGL. Próximos: correção de cor (temperatura, matiz, exposição, realces, sombras) e medidor de loudness (EBU R128). Versão 1.0.6.
- 2026-10-24 — o safelayer vídeo ganhou barra de menus desenhada pelo app (`app/web/src/menubar.js`, que também faz os menus do botão direito), tela ajustável (divisórias arrastáveis, lados trocáveis e painéis escondíveis, guardados em `safelayer:janela-video`), texto manipulado na tela do visor (mover, escala pelos cantos, giro; respeita quadros-chave) e puxadores de fade nos cantos de cima do clipe. Transição se aplica arrastando até o clipe. Seleção múltipla, copiar/recortar/colar e clipe desativado (`c.off`, não aparece nem toca) entram no modelo. Versão 1.0.5.
- 2026-10-24 — decidimos conferir todo arquivo antes de abrir (`app/web/src/arquivos.js`): tipo pelo conteúdo (primeiros bytes), tamanho máximo (imagem 300 MB, áudio 4 GB, vídeo 16 GB) e imagem até 16.384 px no maior lado / 150 MP; vale nos três softwares e nas mídias dentro de um .effvideo. Colocamos a nota de privacidade em Menu → Sobre (não coletamos dados; só a busca de atualização fala com a internet). Versão 1.0.4.
- 2026-10-24 — Electron 33 → 44.9.3 (o 33 não recebia mais correções; o 44.9.1+ corrige a falha dos certificados eMudhra), electron-builder 26.17.0 e electron-updater 6.8.10, versões com pelo menos semanas de uso (o 45.0.0 tinha 3 dias). Fuses ligados no executável: sem modo Node, sem NODE_OPTIONS nem depurador por linha de comando, app só do asar com integridade conferida, cookies criptografados. Os testes automáticos com Playwright continuam no modo de desenvolvimento (o executável final não aceita depurador). Versão 1.0.4.
- 2026-10-24 — revisão de segurança: links externos só http(s) (`openWeb`), permissões do navegador negadas (só área de transferência e tela cheia), checagem exata da pasta servida em app://, e `.effvideo` importado higienizado (miniaturas só data:image base64, tipos e números conferidos, efeito desconhecido descartado). Pendentes: atualizar o Electron 33, assinatura de código e fuses. Versão 1.0.3.
- 2026-10-24 — a cópia do app que perde a trava de instância única sai na hora (`app.exit`), sem inicializar; antes ela seguia com `app.quit` pendente, criava a abertura e o launcher no meio do fechamento e ficava presa na abertura (acontecia no fim da atualização). A abertura ganhou tempo máximo de 12 s e o launcher recarrega se falhar. Versão 1.0.2.
- 2026-10-24 — o software passa a se chamar **safelayer editor** (marca da Safelayer Inc., do dono do projeto): safelayer imagem, safelayer vídeo e safelayer motion. "effects dae" usava o nome do dono; "aurea" já é marca registrada de software de outra empresa. Por baixo nada muda (appId, repositório de atualizações, chaves de dados e a pasta de dados "effects dae"), para quem tem o app instalado receber a atualização e manter projetos e configurações. Versão 1.0.1.
- 2026-10-24 — o histórico foi zerado: esta é a primeira versão publicada, 1.0.0 (um commit só). Número 1.0.0, e não 0.1.0, porque o app instalado só aceita versão maior que a dele; daqui para frente as versões sobem a partir dela.
- 2026-10-24 — textos da interface passam a ter a primeira letra maiúscula, siglas e teclas em maiúsculas (padrão das ferramentas profissionais no Windows); só a marca segue em minúsculas. O dicionário de idiomas trata "texto" e "Texto" como a mesma entrada. Versão 0.8.1.
- 2026-10-24 — safelayer vídeo com as ferramentas centrais de um editor profissional (referência: telas do DaVinci Resolve): títulos e geradores como clipes sem mídia, quadros-chave por propriedade, marcadores e entrada/saída, exportação com opções, faixas travadas, seleção ligada, modo inserir, EQ e compressor no mixer, projeto exportável num arquivo único (.effvideo). Versão 0.8.0.
- 2026-10-24 — configurações e menu no Esc (estilo games) para o launcher e os três softwares; idiomas por dicionário com tradutor da página (o app continua escrito em português, sem chaves de tradução no código); atalhos editáveis num mapa de teclas único (`config.js`). Projetos do safelayer vídeo num banco IndexedDB do app em vez de arquivos em pasta, para não usar caixa de diálogo do Windows; mixer por faixa no WebAudio. Versão 0.7.0.
- 2026-10-24 — safelayer vídeo vira um editor não linear (como a página Edit do DaVinci) em `video.html` + `src/nle/`, com os efeitos dentro (cada clipe leva um efeito com todos os ajustes; os looks são predefinições deles): modelo puro (projeto.js) com histórico por instantâneos, compositor em Canvas 2D com os looks na GPU, um elemento de mídia por clipe sincronizado com o tempo da montagem e o áudio mixado no WebAudio; exportação em tempo real (MediaRecorder) em H.264 High, com queda para WebM. Versão 0.6.0.
- 2026-10-24 — tela de abertura e launcher com três softwares (safelayer imagem, vídeo e motion) sobre o mesmo motor: cada um é o editor travado num modo, numa janela própria; o mesmo .exe e os mesmos patches para os três. Corrigido: a 1ª passada com acabamento lia a textura vazia (exportação só com o efeito sobre o preto). Versão 0.5.0.
- 2026-10-24 — atualizar é só reiniciar: instalação silenciosa do patch e instalador de um clique (o assistente aparecia a cada atualização); central de atualizações no app com as notas da versão nova vindas do `latest.yml`. Explicações dos blocos num "?" com dica. Versão 0.4.2.
- 2026-10-24 — modo vídeo como pack de looks (efeito + predefinição num clique), sem réguas: vídeo aqui é escolher um look e exportar, não medir para impressão. Versão 0.4.1, a primeira a chegar pelo próprio app.
- 2026-10-24 — sem versão web: o site da raiz saiu (fica no histórico); só o software. Patches nas Releases de um repositório público só de instaladores (`myangdae/effects-dae-atualizacoes`), publicados com `npm run publicar`; o Supabase ficou de fora pelo limite de 50 MB por arquivo do plano gratuito. Nada de visual nativo: sem moldura nem menu do Windows, rolagem, listas, dicas e "sobre" do próprio app. Barra de ferramentas à esquerda, valores editáveis e transporte embaixo do palco. Versão 0.4.0.
- 2026-10-23 — app 0.3.0 com estética de ferramenta profissional escura (cartões grafite, segmentados, sliders de bolinha, régua, Inter, linha do tempo do motion), a partir das referências; verde-limão segue como destaque e violeta marca o tempo. O site congelado fica no Y2K.
- 2026-10-23 — patches do app com electron-updater num servidor genérico (qualquer https estático), não no GitHub: o repositório é privado e os parceiros não têm acesso. O instalado se atualiza sozinho; o portátil só avisa. As notas de cada versão ficam em `app/web/src/patches.js` e aparecem depois do patch. Versão do app: 0.2.0.
- 2026-10-23 — o editor passa a ser só o app: código em `app/web`, site da raiz congelado. Modos de edição (imagem, vídeo, motion), janelas soltas e arranjos, desfazer/refazer, acabamento em todos os efeitos. Login com e-mail de empresa fica para a próxima etapa.
- 2026-10-23 — o editor é da Bingzhan Studios, feito pela equipe Aurea Sub Studio (softwares para melhorar as edições e criar features dentro dos games da empresa); dono: Renato Sousa. A empresa aparece no .exe (fabricante, copyright, ajuda → sobre), nos metadados do site e no pé do painel.
- 2026-10-23 — fontes guardadas no projeto (`assets/fonts`, licença OFL): o site e o app funcionam sem internet; só latim e latim estendido (~106 KB).
- 2026-10-23 — projeto criado.
- 2026-10-23 — sem framework nem build: o efeito é Canvas 2D puro e roda servido como arquivo estático.
- 2026-10-23 — níveis e curva viram uma única tabela de 256 valores: arrastar um controle redesenha na hora.
- 2026-10-23 — curva monotônica (Fritsch–Carlson): passa pelos pontos sem criar ondas que invertem o tom.
- 2026-10-23 — bitmap como segundo efeito: reaproveita níveis, curva, suavizar e cores, e troca só o corte pelo pontilhado. Sem nível de corte, porque a difusão compensa o limiar.
- 2026-10-23 — seletor de efeitos no topo; ajustes salvos em `effects-dae:ajustes`.
- 2026-10-23 — texto como origem: é desenhado com o degradê de opacidade e entra no mesmo caminho da imagem, sem código de efeito novo.
- 2026-10-23 — menu de efeitos com miniaturas feitas pelos próprios efeitos; os próximos aparecem como "em breve".
- 2026-10-23 — vídeo até 20 s (ou um trecho de 20 s): mantém a gravação em tempo real curta e o arquivo leve. (Revogada em 24/10/2026: o vídeo vai inteiro.)
- 2026-10-23 — tubo em WebGL2, não em Canvas 2D: um shader por quadro aguenta 1080p a 30 fps; em JS puro não daria.
- 2026-10-23 — exportar vídeo tenta MP4 e cai para WebM: há navegadores que dizem aceitar MP4 sem ter o codificador.
- 2026-10-23 — fundo ganha seção própria e o botão diz "sem fundo"; texto liga o transparente sozinho.
- 2026-10-23 — neon (pontilhado em paleta com luz na borda) em WebGL, para servir a foto e a vídeo com o mesmo código; a base WebGL saiu do tubo para `gl.js`, e o tubo passou a aceitar foto.
- 2026-10-23 — painel enxuto por efeito: níveis e corte viram um gráfico só, ajustado sozinho ao abrir a imagem (pontas do histograma + Otsu); curva e suavizar vão para "mais ajustes"; o neon acerta o contraste sozinho.
- 2026-10-23 — logo em SVG (do Figma) no topo e como favicon.
- 2026-10-23 — app de computador com Electron em `app/` (instalador e portátil .exe): abre os mesmos arquivos do site por um protocolo próprio (`app://`), sem cópia de código. Electron em vez de Tauri porque roda com o Node já instalado e tem o mesmo motor (Chromium) em que os efeitos foram testados; Tauri fica como opção para um .exe menor.
- 2026-10-23 — edição leve como nos editores tipo Affinity: halftone desenhado na GPU (prévia e PNG; vetor só no SVG), rascunho em meia resolução durante o arrasto nos efeitos de CPU, cache por etapa.
- 2026-10-23 — giro (spin blur) como sub-efeito no passo do desmanchar, e separação cmyk no halftone. O botão do giro só liga o giro e abre o halftone, sem impor estilo: impor cmyk fino + grão pesava e tirava liberdade.
- 2026-10-23 — crt como efeito à parte do tubo: o tubo imita a física da TV; o crt é o visual de display (pixel à mostra, gradient map, onda e falha), pensado para texto e imagem.
- 2026-10-23 — rastro como sub-efeito do térmico, com seta editável na prévia (Bézier) e sliders equivalentes para teclado.
- 2026-10-23 — menu de efeitos compacto (cartões deitados, "em breve" numa linha) e preso à altura da tela; nomes com acento (térmico).
- 2026-10-23 — painel em grupos (efeito, ajustes da imagem, origem e fundo, vídeo, camadas, arquivo) com cabeçalho do efeito; exemplo embutido; palco preso no alto no celular; atalho de teclado, avisos para leitor de tela e alvos de 24 px. Topo sem "✦ dae".
- 2026-10-23 — curva volta a ser bloco próprio e chega aos efeitos de GPU; "mais ajustes" sai: no lugar, todo bloco recolhe pelo título.
- 2026-10-23 — desmanchar como sub-efeito (campo de deslocamento pintado com pincel, antes de qualquer efeito), em vez de um efeito à parte: assim combina com térmico, halftone, neon etc.
- 2026-10-23 — "cor da imagem" como modo de tinta comum (threshold, bitmap, halftone, glifos, neon): quem só quer a textura do efeito mantém as cores da foto.
- 2026-10-23 — glifos e térmico em WebGL (foto e vídeo); a base ganha texturas extras por efeito (atlas de símbolos, escala de cores).
- 2026-10-23 — halftone em CPU e vetor (como o relevo), para sair em SVG; pontos com a área da cobertura, linha como faixa contínua, "fundir" por desfoque e corte do alfa.
- 2026-10-23 — vhs como efeito de GPU; acabamento (brilho, grão, cromático, linhas, vinheta) numa segunda passada comum a neon, tubo e vhs; velocidade e png do quadro no vídeo.
- 2026-10-23 — micro interações só com movimento, contorno e cor (sem sombras): CSS para estados, Web Animations para eventos (valor, salvar, varredura); todas somem com `prefers-reduced-motion`.
- 2026-10-23 — retirar fundo por cor (conta-gotas + tolerância), não por IA: segue sem dependências e funciona bem em fundo liso.
- 2026-10-23 — no pontilhado, branco e preto puros absorvem o erro: fundo sem pontos soltos.
- 2026-10-23 — réguas medem o arquivo final, não a prévia; mudar o tamanho renderiza direto no tamanho novo (o threshold e o bitmap continuam nítidos, sem esticar).
- 2026-10-23 — ppi gravado no PNG (bloco pHYs), feito à mão: segue sem dependências.
- 2026-10-23 — repositório no GitHub, privado; o site vai para a Vercel pelo GitHub (cada envio publica).
- 2026-10-23 — grupo "dados" no menu (data art); primeiro efeito: relevo. ASCII e código de barras do vídeo ficam como "em breve".
- 2026-10-23 — relevo em vetor e com SVG: serve para plotter, corte e Illustrator; cada linha lê a média da sua faixa (sem degraus).

## Código de terceiros
- **transformers.js** 4.3.1 (Hugging Face, Apache-2.0) e **ONNX Runtime Web** (Microsoft, MIT): a legenda automática. Copiados por `app/scripts/vendor.js` para `app/web/vendor/transformers/`, com as licenças ao lado.
- **Whisper** (OpenAI, MIT), na conversão ONNX da onnx-community: o modelo de voz, baixado na primeira legenda.
- **FilmCraft** (ArtCraft / storytold, MIT ou Apache-2.0): ideias e regras portadas para JS em `app/web/src/nle/legendas.js` (leitura de SRT e WebVTT), `projeto.js` (transições e aparar com ripple) e `app.js` (CSV de marcadores). Não há código Rust copiado; os comentários indicam a origem.
