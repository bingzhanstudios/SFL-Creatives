# PRD — effects-dae

Documento de produto do effects-dae. Diz o que o projeto é, o que já existe, como foi construído e o que vem a seguir. Leia antes de mexer no código.

Atualizado em 23/10/2026.

> **Só o software** (`app/`, código em `app/web`): não há mais versão web (o site antigo saiu do repositório em 24/10/2026). Patches em github.com/bingzhanstudios/effects-dae-atualizacoes. Versão atual: 1.0.0.

## 1. Visão

O effects-dae é um editor de imagens e vídeos feito de **efeitos**. Cada efeito pega uma imagem, oferece controles finos e exporta o resultado. Não é preciso instalar nada nem criar conta.

Hoje são onze efeitos: de imagem (threshold, bitmap, halftone), de foto e vídeo (neon, tubo, crt, vhs, glifos, térmico) e de dados (relevo), mais sub-efeitos que valem embaixo de qualquer um (desmanchar, giro, acabamento, rastro no térmico). Roda no navegador e como app de computador (`app/`, .exe).

**De quem:** software da **Bingzhan Studios**, feito pela equipe **Aurea Sub Studio**, que faz softwares para melhorar as edições e criar features de software para dentro dos games da Bingzhan: os efeitos daqui podem virar features dentro dos jogos (os de GPU já são shaders, que um motor de jogo aproveita). Dono: Renato Sousa.

**Plano do app:** edição de imagem, vídeo e motion simplificada para os **studios parceiros**. Próxima etapa: **login com e-mail de empresa** (e senha), dentro do próprio app, para liberar o uso. Dentro do app, troca-se de **modo de edição** como em outros editores.

**Para quem:** os studios parceiros, a equipe e os projetos de games da Bingzhan Studios (artes, capas, telas, texturas e vídeos), e quem quiser gerar imagens gráficas de alto contraste para pôsteres, capas e redes.

**Princípios:**
- **Controle fino:** o usuário decide quais tons caem de cada lado, em vez de um slider único.
- **Resposta na hora:** todo controle redesenha a prévia imediatamente.
- **Sem atrito:** abrir, ajustar, exportar. Sem cadastro, sem servidor.
- **Qualidade na saída:** a prévia pode ser reduzida, mas a exportação sai sempre na resolução original.

## 2. Estado atual

O que já funciona, commit `f66f7bf` mais as mudanças de 23/10/2026 (neon, tons, logo):

| Recurso | Como funciona |
| --- | --- |
| Abrir imagem | botão, arrastar e soltar no palco, ou colar (Ctrl+V). A área de soltar tem botões de verdade ("escolher arquivo", "usar um exemplo"), que funcionam no teclado |
| Exemplo | "usar um exemplo" desenha uma cena na hora (céu, sol, morros, uma pessoa), para experimentar qualquer efeito sem arquivo |
| Painel organizado | cabeçalho preso no topo ("ajustes · efeito" + recolher tudo / abrir tudo); blocos em grupos, nesta ordem: **efeito** (controles próprios), **ajustes da imagem** (tons, curva, cores, suavizar), **origem e fundo**, **vídeo**, **camadas** (desmanchar, acabamento), **arquivo**. Grupo vazio some. Na 1ª visita, desmanchar, suavizar e tamanho do arquivo vêm fechados. Sem imagem, um aviso no topo do painel diz o que fazer |
| Tons | um gráfico só (`src/tons.js`) no lugar dos sliders de níveis e de corte: histograma da imagem com marcadores em pílula para preto, meio-tom (gama) e branco e, no threshold, a linha do corte. Arrastar move o marcador mais perto; no threshold, clicar no vazio leva o corte até ali. Teclado: `n` troca de marcador, setas movem (Shift = 10). **Automático ao abrir a imagem**: preto e branco a 0,5% das pontas do histograma, gama 1, corte de Otsu. Links "auto" e "zerar" |
| Curva | bloco próprio de novo (tinha ido para "mais ajustes", fechado, e ficava escondido). Vale para threshold, bitmap, relevo, halftone e também neon, glifos e térmico (nos de GPU entra como tira de 256 px no shader, com o histograma da miniatura de 64 px ao fundo). Pontos arrastáveis sobre o histograma (já com os níveis aplicados) e uma linha mostrando o corte; clique cria, arrastar move, duplo clique apaga; teclado: setas movem (Shift = 10), `n` troca de ponto, Delete apaga |
| Suavizar | desfoque de 0 a 12 px antes do efeito, para bordas mais limpas (threshold, bitmap, relevo, halftone) |
| Recolher | o título de cada bloco abre e fecha (– / +); recolhido, sobra a linha do título com o valor e os links. "recolher tudo · abrir tudo" no topo do painel. Guardado em `effects-dae:recolhidos` |
| Desmanchar (sub-efeito) | embaixo de qualquer efeito, foto e vídeo (seção 3k). Pincel (liga e desliga; Esc desliga) com três modos: puxar, girar, voltar; tamanho, força; derreter (o claro escorre para baixo); limpar. Círculo do pincel seguindo o cursor. Imagem ou vídeo novo começa sem desmanchar |
| Cores | tinta e fundo (padrão `#0e0e0e` e `#c6ff00`), botão inverter |
| Ver o antes | segurar o botão ou a tecla B |
| Exportar | PNG na resolução original |
| Memória | ajustes salvos no `localStorage` (`effects-dae:ajustes`; lê a chave antiga `effects-dae:threshold` se a nova não existir) |
| Celular | topo em duas linhas (botões encurtam para "abrir" e "exportar"; o nome inteiro fica no `aria-label`); o palco fica **preso no alto** (46% da tela) enquanto o painel rola, para ver o efeito mudar ao mexer; réguas e medidas saem do palco |
| Acessibilidade | atalho "pular para os ajustes" no 1º Tab; avisos para leitor de tela (`aria-live`: imagem aberta, vídeo aberto, arquivo salvo); alvos de toque de pelo menos 24 px (links com área extra, sliders de 24 px); foco verde em tudo, inclusive nos títulos que recolhem |
| Menu de efeitos | pílula `efeito · nome ▾` no topo; abre um painel de até 720 px com cartões **deitados** (miniatura feita pelo próprio efeito, nas cores atuais, à esquerda; nome e descrição à direita), em 3 colunas e por grupo (imagem, foto e vídeo, dados). Os próximos ficam numa linha só, "em breve", no fim. Nunca passa da tela: se faltar altura, rola por dentro (no desktop a página não rola). Teclado: setas, Enter, Esc |
| Painel por efeito | cada bloco diz em quais efeitos aparece (`data-only="threshold bitmap relevo"`), em qual mídia (`data-media`) e em qual origem (`data-source`). Tons, cores e mais ajustes: threshold, bitmap e relevo. Neon tem paleta e luz próprias e acerta o contraste sozinho. Tubo não tem fundo |
| Origem texto | em vez de imagem: texto (várias linhas), fonte grotesk ou mono, tamanho, degradê de opacidade (direção ↓ ↑ → ←, início e fim de 0 a 100%). No bitmap, a opacidade vira densidade de pontos |
| Vídeo (neon e tubo) | abrir vídeo (botão, arrastar, colar); inteiro, sem limite de duração (o projeto inicial cortava em 20 s; o limite saiu em 24/10/2026); tocar/pausar; som ligado/desligado (só na caixa: a gravação sempre leva o som) |
| Tubo: ajustes | predefinições (trinitron, fósforo, tv de quarto); cor original ou fósforo de uma cor (seletor); inverter; gráfico (grade, sombra, fenda, só linhas); linhas (90 a 540), curva, halo, reação, ruído |
| Tubo: exportar | grava o trecho em tempo real: MP4 se o navegador codificar, senão WebM; com som |
| Fundo | seção própria no topo do painel: `manter · transparente`. Transparente = a cor de fundo sai com alfa 0 no PNG. Escolher a origem texto liga o transparente. O botão vira "exportar png sem fundo", e o arquivo ganha `-sem-fundo` no nome. A prévia mostra um xadrez claro atrás |
| Relevo (grupo dados) | linhas empilhadas que sobem com a imagem, estilo *Unknown Pleasures*: linhas (10 a 200), altura, traço (px do arquivo), sobe no claro ou no escuro, linhas de trás escondidas ou aparecendo. Usa níveis, curva, suavizar, cores, fundo, retirar cor e tamanho do arquivo. Exporta PNG e **SVG** com medida real (mm, cm, pol). Imagem e texto; vídeo ainda não |
| Réguas | em cima e à esquerda do palco, com o zero no canto da imagem (como no Photoshop); medem o **arquivo final**, não a prévia; px, mm, cm ou pol (o canto da régua troca a unidade); marcador verde e posição do cursor (`x · y`) no palco; botão "réguas" liga e desliga |
| Tamanho do arquivo | unidade, largura e altura (proporção travada ⛓ ou livre), resolução em ppi (72 · 150 · 300); "original" volta ao tamanho da imagem. O PNG sai nesse tamanho, renderizado direto nele (sem esticar o resultado), e com o ppi gravado no bloco `pHYs`. No vídeo, as réguas medem o canvas do tubo |
| Retirar cor | só para foto: conta-gotas na prévia pega a cor do fundo original (parede, céu, tela verde), com tolerância de 0 a 60 (0 = desligado). Esses pixels saem transparentes e contam como fundo no efeito |
| Neon (foto e vídeo) | pontilhado colorido com luz na borda (seção 3e). Paleta: quatro prontas (rosa, ácido, gelo, fogo) em pílulas com as cinco cores, e as cinco editáveis (fundo, sombra, cor, luz, borda). **Disco de luz**: um controle para direção e força da borda. Acende no claro ou no escuro; pontilhado em grade fixa (bayer) ou ruído vivo; exposição; tamanho do pixel (o mesmo controle do bitmap). Contraste automático, refeito a cada 0,4 s no vídeo. Fundo transparente na foto |
| Halftone (imagem) | retícula de impressão (seção 3h). Predefinições jornal, pop art, gotas e gravura; forma (círculo, quadrado, losango, linha); retícula (3 a 60 px da imagem), ângulo (0 a 90°), irregular, fundir (pontos grudam em gotas), grão do papel. Usa tons, cores, fundo, retirar cor, mais ajustes e tamanho do arquivo. Exporta PNG e **SVG** em vetor com medida real (sem fundir e sem grão) |
| Cor da imagem | um botão só (`state.inkMode`) que aparece em cores (threshold, bitmap, halftone), em quadrados (glifos) e na paleta (neon): a tinta deixa de ser uma cor e passa a ser a cor original. Threshold e bitmap: cada pixel de tinta com a cor dele; halftone: cada ponto com a cor média da célula (também no SVG, `fill` por elemento; a linha sai em pedaços, um por célula); glifos: o quadrado na cor da célula; neon: a cor da célula em 4 níveis por canal, com o mesmo pontilhado (cara de 8 bits). O fundo continua sendo a cor escolhida (ou transparente) e o seletor que deixou de valer fica apagado. Relevo, térmico, tubo e vhs ficam de fora: o relevo é desenho de linhas, e os outros já trabalham com cor |
| Glifos (foto e vídeo) | quadradinhos com números ou símbolos (seção 3i). Símbolos digitados pelo usuário (até 40; espaço, emoji e acento solto ficam de fora) ou conjuntos prontos (0–9, 01, hex, #$%&); três cores (fundo, quadrado, símbolo); célula, cheios, soltos, canto, troca (símbolos mudando no vídeo); aparece no escuro ou no claro; símbolo sorteado ou pelo tom. Fundo transparente na foto |
| Térmico (foto e vídeo) | mapa de calor de câmera térmica (seção 3j). Paletas clássico, ferro, arco-íris, branco quente, visão noturna, radioativo (verde até branco: com desmanchar, brilho e grão, dá o pôster "As time goes on" da referência) (pílulas com a própria escala); quente no escuro ou no claro; difusão, faixas (isotermas), ruído do sensor, exposição; contraste automático |
| Rastro (sub-efeito do térmico) | o calor escorre ao longo de uma **seta editável na prévia** (ponta = direção e tamanho, ponto do meio = curva, base = só muda a seta de lugar), como letra quente escorrendo. Sliders equivalentes no painel (tamanho, ângulo, curva) mais "some" e "abre"; seta e sliders andam juntos. "Seta na imagem" esconde a seta para ver limpo; ela não entra no PNG nem na gravação |
| CRT (imagem, texto e vídeo) | monitor estilizado com os pixels à mostra (seção 3m). Predefinições matriz de pontos, tv antiga, neon de linhas; pixel em pontos, grade, rgb (listras) ou linhas; cor por mapa de degradê (ciano, azul, fósforo, âmbar, rosa) ou cor original; pixels (40 a 300 na altura), brilho, rgb, onda, falha, curva; inverter (já vem ligado ao escolher texto). Usa curva e acabamento |
| Giro (sub-efeito) | desfoque girando em volta de um centro, embaixo de qualquer efeito (seção 3n): giro, zoom, foco; na prévia, bolinha do centro e anel tracejado do foco (arrastáveis). Botão **usar com o halftone**: liga o giro e abre o halftone **sem mexer no estilo dele** (forma, ponto, cmyk e grão ficam com a pessoa). Antes o botão impunha cmyk de 4 px + grão: ficava pesado (~500 ms por ajuste, quatro retículas finas empilhadas) e tirava a liberdade de estilo |
| Halftone cmyk | "separação cmyk" no halftone: quatro retículas (ciano, magenta, amarelo, preto) em ângulos diferentes, multiplicadas no papel, como impressão de revista. Também no SVG (um grupo por tinta, `mix-blend-mode: multiply`) |
| VHS (foto e vídeo) | fita gasta (seção 3f): distorção, ruído, vazamento de cor, desalinho; predefinições locadora, gravada da tv, quase limpa |
| Acabamento | para neon, tubo e vhs, numa segunda passada na GPU: brilho (bloom), grão (anda com o vídeo), cromático, linhas e vinheta; 0 = desligado, "zerar" volta tudo. Medidas pela altura do canvas, então a prévia e o arquivo saem iguais |
| Reprodução | velocidade 0,5× · 1× · 2× (vale para a gravação); quadro: arrastar pausa e percorre o trecho (tempo e nº do quadro a 30 fps); "png deste quadro" salva o canvas, com efeito e acabamento |
| Tubo em foto | o tubo agora também aceita imagem e texto, e exporta PNG |
| Modos de edição | abas no topo: **imagem** (efeitos de foto e texto), **vídeo** (os que rodam em vídeo, com reprodução e gravação), **motion** (os de GPU, sobre imagem ou texto: anima e grava vídeo). O menu de efeitos e o painel mostram só o que é do modo; abrir um vídeo leva ao modo vídeo. Ctrl+1/2/3 |
| Motion | marcar **início** e **fim** (fotografa os ajustes); o app anima entre os dois (números no meio do caminho; escolhas trocam na metade), **suave** ou **linear**, **vai e volta** ou **só ida**, duração de 1 a 12 s, 24/30/60 quadros por segundo. Ruído, onda e troca dos efeitos andam com o tempo. Exportar grava uma volta em MP4 ou WebM. Espaço toca e pausa |
| Janelas e arranjos | cada grupo do painel tem ⧉ para **virar janela solta** (arrasta pela barra, redimensiona pelo canto, ⤓ volta ao painel); arranjos: **painel à direita**, **à esquerda** ou **janelas soltas** (em colunas, cada uma da altura do conteúdo); ▤ ou `\` esconde/mostra os ajustes. Tudo guardado em `effects-dae:janelas` |
| Desfazer e refazer | ↶ ↷ no topo, Ctrl+Z e Ctrl+Shift+Z (Ctrl+Y). Cada pausa de 350 ms nos ajustes vira um passo (até 120). Nos campos de texto, o Ctrl+Z continua sendo o do campo |
| Patches | o app procura atualização (ao abrir e a cada 6 h; ajuda → procurar atualização): o instalado baixa sozinho e pede para reiniciar (ou instala ao fechar), o portátil avisa com link para baixar; notificação do Windows com a janela em segundo plano. Depois do patch, a 1ª abertura mostra o que mudou (`app/web/src/patches.js`); ajuda → novidades lista todas. Servidor: Releases de github.com/bingzhanstudios/effects-dae-atualizacoes; `npm run publicar` lança o patch |
| Pack de looks (vídeo) | o modo vídeo é um pack de efeitos: o 1º bloco traz 14 looks (efeito + predefinição: trinitron, monitor de fósforo, tv de quarto, matriz de pontos, tv antiga, neon de linhas, locadora, gravada da tv, neon rosa, neon gelo, câmera térmica, radioativo, números, binário), aplicados num clique; os ajustes finos ficam embaixo. Sem réguas no vídeo (medem impressão) |
| Abertura e launcher | ao abrir: **tela de abertura** (banner sem moldura, 600×340, arte em pontilhado verde e violeta, versão e crédito, mínimo 1,6 s) e o **launcher** (início): três softwares — **safelayer imagem** (foto e texto, estilo Photoshop), **safelayer vídeo** (editor de linha do tempo, estilo DaVinci: `video.html`) e **safelayer motion** (quadros-chave, estilo After Effects) —, imagem e motion numa janela (`index.html?app=…`) travada no seu modo, o vídeo no seu próprio editor (`video.html`), sem as abas; dá para abrir os três. O launcher mostra as novidades da versão e o estado das atualizações; fechar os editores volta ao launcher; o logo do editor (ou ctrl+shift+h) volta ao início. Arquivo do outro software avisa e oferece abrir no certo. Um só safelayer editor aberto (abrir de novo traz o launcher) |
| Central de atualizações | ícone na barra da esquerda (ponto verde quando há patch) abre a central: versão instalada, estado (procurando, baixando com %, pronto, em dia, erro), **o que vem na versão nova** (notas que o servidor manda no `latest.yml`) e **reiniciar e atualizar**; com o patch pronto, aparece "reiniciar para atualizar" no topo. A instalação é **silenciosa** (`quitAndInstall(true, true)`) e o instalador é de um clique (sem assistente): atualizar é só reiniciar |
| Ajuda "?" | as explicações saem de dentro dos blocos: cada bloco com explicação ganha um ? ao lado do título; passar o mouse mostra (dica do app), clicar fixa até clicar fora, Tab também abre; o leitor de tela lê pelo `aria-describedby` |
| Barra de ferramentas | à esquerda: mover (v), desmanchar (p), conta-gotas (i), texto como origem (t), réguas; embaixo, novidades e atalhos. A ferramenta ativa fica em verde cheio; liga/desliga (réguas, texto) só com o ícone verde. Dica ao passar o mouse |
| Valores editáveis | clicar no número de um ajuste abre um campo: digita, Enter confirma (limitado ao mínimo e máximo), Esc desiste. Nas linhas, o número vem antes do slider |
| safelayer vídeo (editor) | `video.html` + `src/nle/` (projeto.js: modelo e operações, puro; render.js: compositor; efeitos.js: os efeitos e o pack; app.js: interface). **Biblioteca** (abas mídia, efeitos, looks, transições): importar vídeo, foto e áudio (botão, arrastar, colar), cartões com miniatura arrastáveis até as faixas, duplo clique põe no fim. **Visualizador** com transporte (início, quadro, tocar, fim) e timecode `hh:mm:ss:qq`. **Linha do tempo** com V2, V1 e A1 (esconder ou silenciar a faixa), régua que se adapta ao zoom (ctrl+roda ou +/−), mover com ímã nas bordas e no cursor (shift solta o ímã), trocar de faixa, aparar pelas pontas, lâmina, cortar no cursor, excluir com ou sem fechar o buraco, duplicar. **Inspetor** do clipe: duração, velocidade (25–400%), volume, transformar (escala, posição, rotação, opacidade), cor (brilho, contraste, saturação, matiz), **efeito** do clipe com todos os ajustes — tubo, crt, vhs, neon, térmico, glifos e retícula, os mesmos shaders do editor de efeitos; os ajustes aparecem gerados da descrição de cada efeito (sliders, escolhas, liga/desliga, predefinições) e ficam no clipe como dados (`c.fx = { id, p, look }`); os 23 looks do pack são predefinições desses efeitos, acabamento (brilho, grão, cromático, vinheta) e transições (dissolver com o clipe anterior, mergulho no preto, fade de saída). Formato 16:9, 9:16, 1:1, 4:5 (o primeiro vídeo escolhe). Histórico de 100 passos. **Exportar**: quadro a quadro (WebCodecs): cada quadro desenhado no tempo exato, os vídeos lidos em sequência do arquivo (`quadros.js`), H.264 High + som AAC 48 kHz estéreo da mistura feita fora do tempo real, montados no MP4 (`mp4.js`); só o áudio sai em WAV; WebM (ou computador sem o codificador) ainda grava em tempo real |
| safelayer vídeo: projetos | o **gerenciador de projetos** abre primeiro (como no DaVinci): novo projeto com nome e formato, cartões com miniatura, duração e data, abrir, duplicar, excluir (com confirmação do app). Tudo fica num banco IndexedDB do app (`src/nle/banco.js`): o arquivo importado é guardado uma vez, o projeto aponta para ele; salva sozinho meio segundo depois de cada mudança, ao esconder a janela e no ctrl+s. Renomear clicando no nome no topo. Ctrl+O volta aos projetos |
| safelayer vídeo: áudio e fotos | **mixer** (aba ao lado do inspetor, ctrl+M): um canal por faixa (as de vídeo também têm som) com fader em dB (−∞ a +12, duplo clique volta a 0), pan, mudo, solo e medidor de pico; master com medidor L/R. Caminho: clipe → ganho do clipe → canal → master → caixa e exportação (`src/nle/audio.js`). **Forma de onda** nos clipes de áudio (100 picos/s, calculada na importação e guardada). Faixas novas de vídeo (por cima) e de áudio; faixa vazia sai no ×. **Separar o áudio** do vídeo: vira clipe de áudio ligado, numa faixa livre. **Fotos**: duração livre (0,5 a 60 s no inspetor, ou aparando), encaixar / preencher / esticar, movimento aproximar / afastar / panorâmica; foto solta no visualizador entra por cima, no cursor, em meia escala |
| safelayer vídeo: ferramentas de editor | o que importa num editor como o DaVinci, do nosso jeito: **títulos** (aba títulos: título, título grande, legenda, letreiro, digitado, contorno; no inspetor, texto, fonte Inter/Grotesk/Mono/serifa, peso, alinhamento, tamanho, cor, caixa, contorno e animação surgir/subir/zoom/digitar; ctrl+T põe no cursor numa faixa de vídeo livre) e **geradores** (cor sólida, degradê com ângulo), desenhados pelo compositor num canvas do tamanho do quadro; **quadros-chave** (losango ao lado de escala, posição, rotação, opacidade e volume; curva suave; [ ] navegam; aparar e cortar mantêm as chaves no lugar); **marcadores** (M; Shift+↑/↓; duplo clique troca a cor, botão direito apaga), **entrada/saída** (I, O, Alt+X) e **laço** (ctrl+L); **exportar** numa janela (nome, trecho, só áudio, resolução 720p–4K mantendo a proporção, qualidade, formato); **faixas** travadas, renomeadas e com altura P/M/G; **seleção ligada** (o par vídeo/áudio separado move, corta e sai junto) e **modo inserir** (soltar no meio corta e empurra o resto); **mixer** com EQ de 3 bandas e compressor por canal; biblioteca com busca, filtro e lista; gerenciador com busca, ordem, tamanho, lista e **exportar/importar projeto** (.effvideo: 1ª linha JSON + os arquivos das mídias) |
| safelayer vídeo: tela e interações | **barra de menus** do app no topo (`src/menubar.js`: Arquivo, Editar, Clipe, Linha do tempo, Marcar, Reprodução, Ver, Janela, Ajuda, com os atalhos do mapa de teclas; setas, Enter e Esc; os mesmos menus abrem no botão direito). **Tela ajustável**: divisórias arrastáveis entre biblioteca, visor, inspetor e linha do tempo (duplo clique volta ao padrão), trocar os lados, linha do tempo em cima, esconder biblioteca ou inspetor; fica guardado em `safelayer:janela-video`. **Texto na tela**: ferramenta texto (T) cria o título no ponto clicado e já abre para escrever; ferramenta mover arrasta qualquer clipe visual no visor (ímã no centro, Shift solta), aumenta pelos cantos e gira pela alça (Shift: passos de 15°), sempre respeitando os quadros-chave; duplo clique edita o texto. Texto com 12 fontes, itálico, maiúsculas, espaçamento, entrelinha, caixa com margem e canto, contorno e sombra (cor e desfoque). **Fade pelos cantos**: puxadores nos cantos de cima do clipe dão entrada e saída com fade (até metade do clipe). **Transições** arrastadas até o clipe. **Seleção múltipla** (Ctrl/Shift + clique, Ctrl+A), mover em grupo, copiar/recortar/colar no cursor, **desativar o clipe** (D: some da imagem e do som, fica cinza). Botão direito no clipe, no cabeçalho da faixa e no vazio da linha do tempo |
| safelayer marca: modelos e carrossel (1.0.28) | O safelayer marca é um editor de **modelos animados** para assets de marca: galeria de modelos à esquerda, palco com moldura no formato (16:9, 1:1, 4:5, 9:16) e barra de tempo (tocar, pausar, arrastar; espaço e Home) no meio, conteúdo e estilo do modelo à direita. Cada modelo em `MODELS` (`src/marca/app.js`) diz o painel (grupos de itens: segmento, slider, cores, liga/desliga, texto, fotos), a duração e como desenha um instante; a prévia e a exportação usam o mesmo desenho (vídeo quadro a quadro, no tempo certo, em laço). **Carrossel de criativos** (`src/marca/carrossel.js`, puro, Canvas 2D): até 40 fotos (GIF anima), arrastar a miniatura muda a ordem, × tira; estilos Passo (desliza em 40% do tempo e para), Deslizar (contínuo), Leque (perspectiva); cartão Retrato, Quadrado, Paisagem ou Story; tamanho, espaço, cantos, escurecer os de fora; título e subtítulo; cor do texto e fundo. Fotos no IndexedDB `safelayer-marca`. O **logo em 3D** virou um dos modelos (o 3D só nasce quando ele é aberto) e segue a mesma barra de tempo (laço de 3, 6 ou 10 s). SVG solto ou colado abre o logo 3D; fotos abrem o carrossel |
| safelayer marca: a marca por padrão e o mockup só imagem (1.0.31) | **A marca da safelayer por padrão** (`BRAND` em `app.js`): sem fotos escolhidas, os modelos usam as artes do início (`assets/launcher/*.webp`); o logo (o `brand__logo` da página, em limão) é o padrão do logo do mockup, da revelação de logo (acima do nome) e da lista de palavras (opção Logo da marca, 1ª foto ou Pixels); o banner padrão é a arte do safelayer imagem. **Perfil de rede social** em duas versões: só imagem (`still`: o quadro final, sem cursor nem clique, Exportar vídeo desligado) e animado; dividem o logo e o banner (`slotsOf: 'perfil'`). **Edição limitada**: logo, banner, tema e cores, selo, nome, usuário, descrição e seguidores; o resto (local, link, seguindo, botões, abas, textos da capa) é estrutura e fica no padrão; ao carregar, só os campos editáveis vêm do que estava salvo. Sem local e link, a linha dos números sobe para o lugar deles |
| safelayer marca: órbita e lista de palavras (1.0.30) | **Órbita de fotos** (`pecas.js`): anel só de fotos quadradas (cantos ajustáveis), as maiores por cima; o tamanho depende do lugar na tela (cresce no lado escolhido, 0–359°), não da foto; gira um passo por vez, arrancando rápido e assentando devagar, com bounce ajustável (passa do ponto e volta); uma volta inteira por laço; anel achatável; texto no meio. **Resolução fixa**: o modelo declara `fixed: '1:1'` e o formato trava (os outros botões ficam desligados; prévia e exportação em 1080 × 1080). **Lista de palavras**: palavras uma por linha rolando de uma em uma, a do meio acesa e as outras na cor apagada; à esquerda, a 1ª foto como logo ou uma marca de pixels (um quadrado e três grupos 2 × 3 que se rearranjam a cada palavra) |
| safelayer marca: aba Mockups e sanfona (1.0.30) | A galeria tem abas **Modelos** e **Mockups** (`cat` de cada modelo). Mockups em `src/marca/mockups.js`: a **estrutura** é travada (medidas tiradas da referência e guardadas no módulo, fração da largura do cartão; o painel não mexe nelas) e o **conteúdo** é todo editável; imagens próprias por mockup (`slots`: capa, logo) no IndexedDB `safelayer-marca` v2, loja `slots`. **Perfil de rede social**: capa (imagem com zoom lento ou degradê na cor da marca) com título e frase, logo em caixa com borda, nome, selo de verificado (cheio ou contorno, cor), usuário, bio, local e link com ícones, números que contam (aceita "3,2 mil"), botão Seguir → Seguindo com cursor, quatro abas com traço; tema claro ou escuro. **Sanfona** (`pecas.js`): fila de até 8 cartões, um abre por vez (largura ajustável) e os outros viram fatias; a imagem fica presa ao centro da janela; paginação em pílula. Movimento estudado num vídeo de divulgação de modelos pagos de outra empresa; desenhos dela não usados |
| safelayer marca: oito modelos (1.0.29) | `src/marca/pecas.js` (puro, Canvas 2D; cada modelo traz nome, ajustes, duração e desenho; o painel monta sozinho em `app.js` → `peca()`). Escolhidos pelas famílias mais usadas em motion de marca (pesquisa em Jitter, CapCut, Renderforest e blogs de tendências 2026): **Revelação de logo** (disco da marca abre, anel, logo com mola — nome ou a 1ª foto como PNG —, luz passando por cima, slogan sobe); **Texto cinético** (palavra por palavra com mola, maior tamanho que cabe em até 5 linhas, \*destaque\* com fundo na cor da marca); **Grade bento** (3 desenhos de grade: largo, alto, quadrado; montagem em cascata e zoom lento); **Letreiro infinito** (duas faixas de fotos e a faixa do nome, inclinadas, uma volta exata por laço); **Mockup de celular** (aparelho desenhado, ilha, reflexo, flutua; telas trocam deslizando); **Antes e depois** (divisória senoidal, rótulos; sem 2ª foto, o antes é a 1ª em preto e branco); **Números de impacto** (até 3, contam do zero com prefixo e sufixo — R$, %, + —, barra na cor da marca); **Polaroides** (caem girando numa pilha, legenda na última, grão de filme) |
| safelayer marca: cenas de apresentação (1.0.28) | `src/marca/cenas.js` (puro, Canvas 2D), com as mesmas fotos do carrossel; a primeira foto é a principal. **Pilha rápida**: troca a cada 0,08–0,6 s, as duas anteriores atrás, maiores e esmaecidas, a nova entra com um leve encolher. **Clique que transforma** (2,4 s): cursor desenhado entra, seleção com alças na cor da marca, botão em pílula com o texto da marca entra com mola, afunda no clique, some; a imagem ganha zoom lento e uma faixa de luz passando. **Explosão em colagem** (2,6 s): a principal encolhe ao centro e 14 lugares em colunas desencontradas recebem as outras, voando de fora com atraso em cascata; tudo se afasta 14%. **Reel de criativos**: as três em sequência. Movimentos inspirados num vídeo de referência de outra empresa; botão, mascote e imagens dela não foram usados |
| safelayer marca: logo em 3D (1.0.28) | Quarto software (`marca.html`, `src/marca/app.js`, `src/marca/logo3d.js`, `src/marca/marca.css`), aberto pelo início (tecla 4). SVG (botão, soltar ou colar o texto) → formas preenchidas (`SVGLoader`), centradas e com 200 unidades → `ExtrudeGeometry` com perfil arredondado (10 segmentos), chanfro (1), almofada (face estufada) ou degrau (segunda camada menor por cima, com `bevelOffset` negativo). Material físico (cromo, ouro, escovado, vidro com transmissão, plástico com verniz, néon emissivo) e cor da paleta; textura de superfície desenhada na hora (riscos, granulado, martelado) como mapa de aspereza e relevo. Reflexo num estúdio próprio (sala escura com softboxes, PMREM); luz-chave com direção; brilhos em estrela que piscam em pontos da face da frente. Movimento girar, balançar, flutuar, com velocidade; o tempo do vídeo fecha em laço. Arrastar gira a câmera, rolar aproxima. Exporta PNG 2048 px (fundo transparente opcional) e vídeo 3, 6 ou 10 s em 16:9, 1:1 ou 9:16 (quadro a quadro, MP4; WebM se não houver H.264). Ajustes e o último SVG ficam no localStorage (`safelayer:marca`) |
| Proteção ao sair (1.0.17) | Fechar um editor (× do app, Alt+F4, Sair do menu, fechar o início, instalar patch) não fecha na hora: `main.js` segura o `close`, manda `app:ask-close` e espera `app:close-reply` ('inicio', 'desktop' ou cancelar); página que não carregou ou caiu fecha direto. Sair do app (`before-quit`) pergunta em cada editor, um por vez; Cancelar em qualquer um para tudo. O aviso (`src/sair.js`, igual nos três) diz se há alterações não salvas e tem **Cancelar**, **Não salvar** e **Salvar e sair** (só **Sair** se está tudo salvo); o destino depende de como saiu (fechar o editor volta ao início, sair do app vai para a área de trabalho); Esc cancela, o foco fica dentro. **Vídeo**: a gravação automática continua (queda de luz), mas o **ponto salvo** é o projeto aberto ou o último Ctrl+S (`st.checkpoint`); o topo mostra "Não salvo · Ctrl+S"; Não salvar grava de volta o ponto salvo e para de gravar até fechar. **Imagem e motion**: salvo = exportado; abrir um arquivo começa salvo (os tons automáticos da abertura não contam); Salvar e sair exporta e espera |
| Três softwares com a mesma moldura, faixas e painéis (1.0.17) | **Faixas** no jeito do Premiere/DaVinci: alturas menores (vídeo 46, áudio 38, texto 26 px no M; P e G também), **faixas de texto** finas (`P.isTextTrack`: criadas para texto, `t.text`, ou só com títulos), sem mudo/solo, com um "T" no cabeçalho; texto novo vai para a faixa com o nome do lugar do layout ou uma faixa de texto livre (`textTrackFor`), em vez de criar uma faixa a cada texto; cabeçalho de 140 px com os botões apagados até o hover (o × de remover só no hover); Linha do tempo → **Remover faixas vazias** (`P.removeEmptyTracks`). **Painéis livres** (`nle/janela.js`, chave `safelayer:janela-video3`): três colunas (esquerda, meio, direita) para biblioteca, visualizador e inspetor, empilhados com divisórias quando dividem a coluna, ou janela solta; a coluna com o visualizador estica; a **linha do tempo fica sempre embaixo** (só a altura muda). **Interações**: linha com o tempo seguindo o mouse nas faixas (com ímã), dica ao mover (faixa e começo) e aparar (ponta e duração), **Esc cancela o arrasto** (volta o estado de antes), hover nos clipes e nos cabeçalhos. **Layouts do usuário**: × no botão, botão direito (renomear, atualizar com os textos escolhidos, excluir), Delete, sempre com confirmação. **safelayer imagem e motion** com a moldura do vídeo: topo de 40 px com a barra de menus (`initMenubar`; cada item aciona o botão da tela) e a barra do arquivo (`.projbar`: nome, desfazer/refazer, efeito, abrir, exportar); arranjo e mostrar ajustes saíram da barra para o menu Janela. Estilos da barra de menus, da barra do projeto e dos ícones `.ico` passaram para `styles.css` (os três usam) |
| safelayer vídeo: tradução e layouts de texto (1.0.17) | **Tradução de vídeo**: a legenda automática ganhou "Traduzir para" (39 idiomas, lista no menu do app) e "Legenda original" (manter junto ou só a tradução); **Traduzir legendas** (aba Títulos, Linha do tempo, botão direito no título) leva uma faixa de legendas para outro idioma, inclusive de volta ao original (`tr.lang` e `tr.orig` na faixa). Tradução no computador, num Worker (`nle/traduzir.js`) com o NLLB-200 da Meta (`Xenova/nllb-200-distilled-600M`, q8, ~912 MB, baixa uma vez para o IndexedDB `safelayer-modelos`), uma frase por vez (em lote, as frases curtas ganhavam repetições inventadas). Na legenda automática traduzimos a frase inteira do Whisper e só depois cortamos em legendas, no mesmo tempo. **Detectar de verdade**: o transformers.js ouvia tudo como inglês sem idioma; agora `ouvir.js` dá ao Whisper só o primeiro token e vota no idioma mais provável nos três primeiros trechos. O transformers.js configurado fica em `nle/motor.js`, usado pelos dois Workers. **Layouts de texto** (`nle/layouts.js`): lugares com nome, posição, escala e estilo (Padrão: Texto, Legenda, Tradução; Entrevista: Nome, Cargo, Legenda, Tradução); salvar o seu escolhendo os títulos no quadro (o nome do lugar vem do texto); ficam nas configurações (`layouts`, `video.layout`), valendo em todo projeto. O texto novo (Ctrl+T, ferramenta T, Título no cursor) cai no 1º lugar; a legenda e a tradução, nos lugares "Legenda" e "Tradução" (estilo "Do layout"). **Texto na faixa**: com a ferramenta T, clicar numa faixa de vídeo cria o texto ali (ou botão direito → Inserir texto aqui) |
| safelayer vídeo: texto, aparo, cor e voz (1.0.12) | **Edição pelo texto** (aba Texto): transcreve cada mídia com o tempo das palavras (no computador), mostra o texto por clipe, a palavra tocando acende; selecionar e Delete corta o trecho de todas as faixas e fecha o buraco; tirar pausas longas, virar legenda, legendar tudo, entrada e saída. **Aparo inteligente**: rolar o corte na junção (Alt = aparo normal) e deslizar a mídia com Alt+arrastar. **Correção de cor**: temperatura, verde/magenta, exposição, realces, sombras, vibração, três rodas e forma de onda. **Limpar voz** no mixer (botão Voz): filtros + portão de ruído que aprende o fundo. Também: marcadores com anotação e cartão, 21 transições em pastas com miniaturas reais, comandos do DaVinci e busca de comandos (Ctrl+Shift+P), régua de dB e clipe de mídia não encontrada |
| safelayer vídeo: layout, texto e câmera lenta (1.0.10) | **Painéis que se movem** (`nle/janela.js`): pegador (pontinhos) na biblioteca, no inspetor/mixer e na linha do tempo; arrastar desgruda (janela solta do app, que segue o mouse) e mostra as áreas de encaixe (esquerda/direita; em cima/embaixo para a linha do tempo); dois no mesmo lado ficam empilhados com divisória; janela solta move pela barra, muda de tamanho pelo canto, tem Encaixar e Esconder; clique no pegador abre o menu; Janela também tem as opções; tudo guardado. **Texto com largura**: quebra em linhas (alças laterais na tela, controle Largura). **Câmera lenta suave**: Câmera lenta → Suave mistura os quadros (velocidade até 10%) |
| safelayer vídeo: volume e exportação (1.0.9) | **Linha de volume** em cada clipe de áudio (0% embaixo, 100% no meio, 200% em cima): arrastar muda o volume com dica em % e dB, gruda em 100% (Shift solta), com quadros-chave move a curva inteira, Ctrl+clique cria chave; um passo do histórico por arrasto. Clipe de áudio: nome em cima, onda embaixo, do tamanho do volume. **Exportar** (vídeo, foto, animação, quadro, SVG, legendas, marcadores, projeto) salva direto em Downloads, com a caixa de progresso (`src/progresso.js`) e o aviso de exportado (`src/exportado.js`: arquivo, pasta, etiquetas e Mostrar na pasta) |
| safelayer vídeo: legendas, transições e cortes (1.0.6) | **Legenda automática** (Títulos → Legenda automática, ou Linha do tempo): mistura o áudio do trecho (faixas mudas e clipes desativados ficam de fora) a 16 kHz, corta em trechos de até 29 s no ponto mais quieto, pula os silenciosos e manda para o Whisper num Worker (`nle/ouvir.js`, transformers.js + ONNX WASM, 1 thread); idioma (português, inglês, espanhol, detectar), precisão normal (whisper-base, ~77 MB) ou alta (whisper-small, ~249 MB), trecho e estilo (com caixa, contorno, destaque). O modelo baixa do Hugging Face só na primeira vez e fica no IndexedDB `safelayer-modelos` (`nle/modelos.js`). As frases viram legendas de até 42 letras em até duas linhas (`nle/legendas.js`), numa faixa nova "Legendas", num passo do histórico. **SRT e WebVTT**: importar (leitura tolerante, portada do FilmCraft) e exportar a faixa de legendas. **Transições**: corte, dissolver, do preto, do branco, cortina, empurrar, deslizar (as três com direção), zoom e íris (`P.TRANS_IN`; as de dois lados mostram o clipe anterior por baixo). **Cortes**: J/K/L (para trás, parar, tocar; repetir acelera até 4×), Q/W (aparar começo/fim até o cursor com ripple), Ctrl+K (corta todas as faixas destravadas), Alt+←/→ (1 quadro; com Shift, 5). **Marcadores** com nome e cor no botão direito e relatório CSV (Marcar → Exportar marcadores) |
| Menu do Esc e configurações | Esc abre o menu em qualquer janela quando a página não usou o Esc para outra coisa (as que usam chamam `preventDefault`); com o menu aberto, os atalhos da página param. Ações (continuar, projetos no vídeo, voltar ao início, sair) e configurações (`src/config.js`, `src/menu.js`): **geral** (idioma pt/en/es, tamanho da interface 90–125% pelo zoom do Electron, animações reduzidas, o que abre com o app, tela de abertura, restaurar tudo), **atualizações** (procurar sozinho, versão, procurar agora), **padrões do vídeo** (formato, q/s, duração da foto, ímã, qualidade e formato da exportação), **imagem e motion** (lembrar os últimos ajustes, apagar os guardados, arranjo padrão), **atalhos** (clique e aperte a tecla nova; avisa conflito; restaurar), **mapa de teclas** (teclado desenhado com as teclas que têm atalho acesas), **sobre**. Ficam no localStorage (todas as janelas na hora) e o que vale antes de abrir janela vai para `config.json` do app |
| Idiomas | `src/i18n.js`: dicionário português → inglês e espanhol; um tradutor troca textos, dicas, rótulos e placeholders da página, também o que aparece depois (MutationObserver). Texto fora do dicionário fica em português (frases montadas na hora, como avisos com números) |
| Transporte | embaixo do palco, nos modos vídeo e motion: tocar/pausar, relógio `mm:ss:mmm` e duração, linha do tempo (vídeo: arrastar vai ao quadro e pausa; motion: mostra o ponto da animação), ◆ início / ◆ fim e limpar (motion), som (vídeo) |
| Visual sem nativo | janela sem moldura (o topo é a barra de título, controles da janela na cor do app), sem barra de menu; barras de rolagem, lista do arranjo, dicas e "sobre" desenhados pelo app |
| Atalhos | `?` ou F1 abre a lista; Ctrl+O abrir, Ctrl+E exportar, B antes, Esc fecha |
| App de computador | `app/` (Electron): `npm start` abre o app; `npm run dist` gera `effects-dae-0.1.0-instalador.exe` e `effects-dae-0.1.0-portatil.exe` (~80 MB cada). Lê o site da raiz (no desenvolvimento) ou de `resources/web` (no .exe) pelo protocolo `app://effects/`. Detalhes em `app/README.md` |
| Logo | `assets/logo.svg` (cor pelo `currentColor`), vinda do Figma (nó 2177:95); no topo, antes da pílula, e como favicon (`assets/favicon.svg`, verde) |
| Bitmap | método (difusão Floyd–Steinberg, Atkinson, ordenado Bayer 8×8) e tamanho do pixel (1 a 24 px da imagem original) |

**O que ainda não existe:**
- deploy (o repositório já existe: github.com/sfl-creatives/SFL-Creatives, público, da organização da Safelayer desde 30/11/2026 (antes bingzhanstudios/SFL-Creatives, privado); até 22/11/2026 se chamava myangdae/effects-dae);
- assinatura do .exe (certificado em nome da Bingzhan Studios);
- testes automatizados;
- efeitos além do threshold, do bitmap, do relevo, do neon e do tubo.

## 3. Como o threshold funciona

Para cada pixel, nesta ordem:

1. **Luminância** (Rec. 709): `0,2126 R + 0,7152 G + 0,0722 B`. Um pixel transparente conta como branco.
2. **Suavizar** (opcional): o desfoque é aplicado antes de calcular a luminância. A imagem nítida é desenhada por baixo, para as bordas não escurecerem.
3. **Níveis:** `t = (v − preto) / (branco − preto)`, limitado a 0–1, e depois `t^(1/gama) × 255`.
4. **Curva:** spline cúbica monotônica (Fritsch–Carlson) pelos pontos. Ela passa exatamente por eles e nunca inverte o tom entre dois pontos.
5. **Corte:** se o valor for maior ou igual ao nível de corte, o pixel vira fundo; senão, vira tinta.

Os passos 3 e 4 viram **uma única tabela de 256 valores**, e o corte vira outra tabela de 0/1. Cada pixel custa só duas consultas, e é isso que deixa os controles responderem na hora. Só o passo 2 recalcula a imagem inteira, e apenas quando o desfoque muda.

A prévia trabalha com até 1400 px no lado maior. A exportação refaz tudo na resolução original, com o desfoque na escala certa.

## 3b. Como o bitmap funciona

Usa os passos 1 a 4 do threshold (luminância, suavizar, níveis, curva) e troca o corte por um pontilhado:

1. **Grade:** a imagem é reduzida para um ponto a cada `tamanho do pixel` pixels (o navegador faz a média). O desfoque é aplicado na escala da grade.
2. **Pontilhado**, sobre o tom já com níveis e curva:
   - **difusão** (Floyd–Steinberg, em zigue-zague): cada ponto vira tinta ou fundo, e o erro passa aos vizinhos (7/16, 3/16, 5/16, 1/16);
   - **atkinson**: espalha só 6/8 do erro, o que dá mais contraste e estoura os extremos;
   - **ordenado** (Bayer 8×8): compara cada ponto com uma matriz fixa de limiares, sem passar erro adiante.
3. **Ampliação:** a grade é ampliada sem suavização, então cada ponto fica quadrado.

O nível de corte não aparece no bitmap: na difusão, o erro compensa qualquer deslocamento do limiar. O tom é controlado pelos níveis e pela curva.

A prévia é exata quando a grade cabe na prévia. Quando não cabe (pixel pequeno numa imagem grande), o pontilhado é feito na resolução da prévia, e só a exportação mostra o grão real.

## 3c. Texto com degradê

`src/text.js` desenha o texto em preto sobre branco, com a opacidade indo de `início` a `fim` só na área do texto (sem contar o respiro de 0,3 × o tamanho em volta). Essa tela entra no lugar da imagem aberta, então todo o resto (níveis, curva, pontilhado, exportação) funciona igual. A imagem aberta não se perde: voltar para a origem "imagem" mostra a mesma foto de antes.

## 3c-2. Fundo

- **Transparente:** os pixels que viram "fundo" saem com alfa 0 (`render` e `paint` recebem `clear`).
- **Retirar cor** (`src/fundo.js`, `keyMask`): distância RGB até a cor escolhida, de 0 a 100% da diagonal do cubo. O que fica abaixo da tolerância sai, assim como os pixels já transparentes da imagem original. Esses pixels viram luminância 255 antes do efeito, para não gerar pontos em volta, e alfa 0 na saída. A máscara é calculada na imagem nítida, antes do desfoque.
- **Pontilhado limpo:** branco ou preto puro na origem fica como está e absorve o erro da difusão. Sem isso, o erro das bordas espalhava pontos soltos pelo fundo vazio, o que aparecia muito no texto sem fundo.
- **Correção (23/10/2026):** a luminância do branco puro dava 254,999… e virava 254. Agora é arredondada, e o branco é 255.

## 3c-3. Como o relevo funciona

`src/relevo.js`. A partir da luminância da grade da prévia (com níveis e curva):

1. **Reserva em cima:** a altura máxima do pico (até 6 vãos entre linhas) é reservada no topo, para a primeira linha nunca sair do quadro.
2. **Faixas:** cada linha representa uma faixa horizontal da imagem e lê a **média** dela, em até 600 pontos. Ler uma fileira só dava degraus e serrilhado. Pixels retirados pela cor de fundo não entram na média; uma faixa toda retirada fica plana.
3. **Altura:** valor de 0 a 1 (claro sobe, ou escuro sobe) × altura máxima.
4. **Oclusão** (linhas de trás escondidas): de cima para baixo, cada linha fecha um polígono até o pé da imagem e apaga o que ficou atrás (`destination-out`), então o fundo transparente continua transparente. No SVG não dá para apagar: o polígono é pintado na cor do fundo.

As linhas são vetor (coordenadas de 0 a 1). O PNG é desenhado direto no tamanho do arquivo, com o traço em px do arquivo; o SVG leva `width`/`height` na unidade escolhida. Escolher a origem texto põe "sobe no" em escuro, para a letra subir. Custo: cerca de 30 ms com 200 linhas numa grade de 1400×800.

## 3d. Como o tubo funciona

WebGL2: um shader de fragmento desenha cada quadro do vídeo na GPU (`src/tubo.js`). Feito do zero, inspirado nas ideias do shader de domínio público de Timothy Lottes e do crt-geom (libretro). Para cada pixel da saída:

1. **Curvatura:** coordenadas em barril (`c *= 1 + k·c.yx²`); fora da tela é preto, e a borda é suavizada.
2. **Respiração:** a imagem incha um pouco nas cenas claras. O brilho médio do quadro vem da última mipmap, e é assim que um tubo de verdade reage à alta-tensão.
3. **Linhas:** o vídeo é lido na mipmap que corresponde ao número de linhas (resolução virtual). Cada pixel soma os dois feixes mais próximos.
4. **Feixe que reage:** gaussiana com largura de 0,16 linha no escuro a 0,5 no claro (com reação 0, fixa em 0,22), com energia constante. No claro as linhas somem; no escuro, marcam.
5. **Convergência:** R e B são lidos um pouco deslocados, como num tubo desalinhado.
6. **Máscara (gráfico):** grade de abertura (listras RGB), sombra (tríades deslocadas por linha), fenda (listras com cortes) ou só linhas. O passo acompanha a altura da linha, e o brilho é compensado.
7. **Halo:** duas mipmaps baixas somadas; cresce com o brilho médio quando a reação está alta.
8. **Ruído:** estática por pixel, tremida horizontal por linha e uma barra de interferência rolando.
9. **Vinheta** e conta em luz linear (gama 2,2).

Cor "fósforo" = luminância × cor escolhida; "inverter" acontece antes de tudo. O canvas do tubo tem de 1280 a 1920 px no lado maior, mesmo com vídeo ou foto menor: abaixo disso as linhas e a máscara não aparecem. Exportar grava o canvas (`captureStream`) e o som (WebAudio) com `MediaRecorder`, em tempo real. Alguns navegadores dizem aceitar MP4 sem ter o codificador; aí a gravação falha logo no início e o app tenta o próximo formato.

## 3i. Como os glifos funcionam

`src/glifos.js`, em WebGL. Os símbolos vão para um atlas (tira de N×64 px, branco sobre transparente, Space Mono 700; símbolo largo encolhe para caber), que entra no shader como segunda textura (`textures()` em `gl.js`). Por célula: presença = tom médio com níveis automáticos (no escuro ou no claro). Acima do limite de "cheios" → quadrado de canto arredondado (distância a uma caixa arredondada) com o símbolo vazado; numa faixa abaixo ("soltos") → símbolo sem quadrado, em sequências de 4 células (2345, 6789); um sorteio fixo por célula mexe ±0,1 nos limites, para a borda sair orgânica. Símbolo: sorteado por célula (trocando no tempo com "troca", cada célula num ritmo) ou pelo tom (o primeiro da lista no mais cheio, como ascii).

## 3j. Como o térmico funciona

`src/termico.js`, em WebGL. Calor = tom com níveis automáticos (escuro ou claro), mais exposição. Difusão = mistura de mipmaps mais baixas, para o calor vazar em volta do corpo como no sensor borrado. Ruído do sensor por pixel, que muda a cada quadro. Faixas = calor em degraus (isotermas). A cor sai de uma tira de 256 px feita da paleta (segunda textura).

## 3o. Desempenho na edição (a lógica dos editores tipo Affinity)

Quatro regras, para mexer nos ajustes sem travar:
1. **Prévia na GPU.** Efeitos de GPU (neon, tubo, crt, vhs, glifos, térmico) e o **halftone** (`src/halftone-gpu.js`) desenham a cada quadro. No halftone, cada pixel descobre sua célula na grade inclinada e testa o ponto dela e dos 8 vizinhos (irregular e fundir invadem a vizinha); cobertura pela mipmap do tamanho da célula; fundir = união suave (smooth min) das distâncias; linha = espessura interpolada na fileira; cmyk = quatro retículas multiplicadas.
2. **Custo pelos pixels da tela, não pelo desenho.** O halftone não depende mais da quantidade de pontos. O vetor (halftone.js) só roda no SVG, uma vez, ao exportar.
3. **Rascunho durante o arrasto.** Pedidos de desenho seguidos (menos de 140 ms) contam como arrasto: threshold, bitmap e relevo com grade grande desenham com metade da grade; 160 ms depois de soltar, vem o desenho caprichado. ≈ 20 ms por ajuste arrastando.
4. **Cache por etapa.** A fonte desmanchada/girada é refeita só quando campo, derreter ou giro mudam; a luminância da grade guarda as 3 últimas (rascunho e cheia), limpa quando a fonte muda; as tiras de tons e curva só mudam com eles.

A entrada do halftone na GPU são os mesmos pixels que a CPU usaria (grade da prévia, com desmanchar, giro, suavizar e cor retirada pintada de branco), então tons automáticos e histograma continuam iguais. O PNG usa o mesmo shader no tamanho do arquivo; sem WebGL2, tudo volta ao vetor.

## 3n. Como o giro funciona

No mesmo passo de GPU do desmanchar (`WARP`, em `src/warp.js`), depois do deslocamento e do derreter. A distância ao centro é medida em alturas (redonda em qualquer proporção); longe do foco (`smoothstep` de foco a foco + 0,2), cada ponto soma 40 leituras ao longo do arco em volta do centro (até ~90° no máximo) e, com zoom, também para dentro e para fora. Um sorteio por pixel desloca as leituras, para o arco não sair em degraus. Como o desmanchar, a fonte girada alimenta qualquer efeito; com o halftone (no estilo que a pessoa quiser), dá o "halftone spinning blur".

**Peso do halftone:** desenhado em vetor na CPU, o custo crescia com a quantidade de pontos (prévia de 1200×900: 10 px ≈ 30 ms; 4 px ≈ 150 ms; 4 px + cmyk ≈ 400 ms por ajuste). Hoje a prévia e o PNG são da GPU (seção 3o): ≈ 14 ms em qualquer combinação.

**Halftone cmyk** (`halftoneCMYK` em `src/halftone.js`): a grade inclinada virou uma função (`screen`) que recebe como medir a cobertura de cada célula. O cmyk chama ela quatro vezes, uma por tinta, nos ângulos clássicos relativos ao do painel (preto no ângulo do painel, ciano −30°, magenta +30°, amarelo −45°). A cor média da célula passa por níveis e curva canal a canal e vira C, M, Y e K (o preto tira o que as três têm em comum). No desenho, cada camada é multiplicada sobre o papel.

## 3m. Como o crt funciona

`src/crt.js`, em WebGL. Diferente do tubo (física de TV para vídeo), é o visual "display": a tela vira uma grade de células quadradas pela altura (`pixels`) e cada célula é um pixel visível. Por ponto: curvatura em barril com cantos arredondados (fora: preto); onda horizontal e faixas de falha que escorregam; leitura da imagem no centro da célula (na forma "linhas", contínua na vertical), com vermelho e azul deslocados (rgb); cor pelo mapa de três cores (sombra, meio, luz) sobre a luminância com a curva do painel, ou a cor original com o brilho da curva; forma do pixel (ponto que cresce no claro, quadrado com fresta, três subpixels R G B, ou feixe vertical que engorda no claro); brilho de mipmaps baixas na mesma cor, e vinheta. O canvas segue a regra do tubo (1280 a 1920 px no lado maior), senão os pixels da tela somem em imagens pequenas.

## 3l. Como o rastro funciona

No shader do térmico (`src/termico.js`), com o controle em `src/rastro.js`. A seta vira uma Bézier quadrática a partir de cada pixel: ponta `E` e controle `Q = 2M − E/2`, em que `M` é o ponto do meio que aparece na tela (assim o ponto arrastável fica em cima da curva). Os vetores vão para uv (x dividido pela proporção, y para cima). Cada pixel percorre 64 pontos da curva para trás e fica com o maior calor encontrado, enfraquecido por `(1 − t)^some` e lido numa mipmap que cresce com `t` ("abre"). Um sorteio por pixel desloca as amostras, para o rastro não sair em degraus. Como a cor vem do calor, o rastro passa sozinho do quente ao frio da paleta.

A seta é um SVG por cima do palco, na caixa do canvas (recalculada com as réguas); só as bolinhas recebem o mouse, e uma linha escura por baixo da verde a mantém visível em qualquer imagem.

## 3k. Como o desmanchar funciona

`src/warp.js`. Um campo de deslocamento (160 células no lado maior, na proporção da fonte) diz, para cada ponto, de onde o pixel é lido (em fração da imagem, y para baixo). O pincel muda o campo em volta do cursor, com queda suave `(1 − r²)²`: **puxar** soma o passo do arrasto e carrega o deslocamento que já estava atrás (`d_novo(x) = d_velho(x − passo) − passo`, advecção), por isso o rastro estica como tinta; **girar** faz o mesmo com um passo em volta do centro; **voltar** encolhe o deslocamento. Arrasto rápido é dividido em passos de ¼ do pincel.

O campo sobe como textura RG16F (dados em `textures()`, sem mipmap e sem inverter linhas) e o shader `WARP` desenha a fonte deslocada num canvas à parte (até 2048 px), com o derreter por cima: em colunas de comprimento sorteado, o ponto lê de mais acima onde o que está acima é claro. Esse canvas vira a fonte de qualquer efeito: os de CPU leem dele em `lumAt`; os de GPU recebem ele no lugar da foto ou do quadro do vídeo (refeito a cada quadro). "Antes" mostra a fonte sem desmanchar.

## 3h. Como o halftone funciona

`src/halftone.js`, em CPU e em vetor, como o relevo. A grade de células (lado `retícula` em px da imagem, convertido para px da grade da prévia) é girada pelo ângulo em volta do centro. Para cada célula:

1. **Cobertura:** média do tom (níveis + curva) num quadrado do tamanho da célula; `c = 1 − tom/255`.
2. **Tamanho:** o ponto tem a área da cobertura (círculo `r = s·√(c/π)`, quadrado `lado = s·√c`), com um reforço perto de `c = 1` para o preto fechar sem furos nos cantos. Linha: espessura `s·c`; as células de cada fileira viram uma faixa contínua (borda de cima indo, de baixo voltando), que é a gravura.
3. **Irregular:** desloca e muda o tamanho de cada ponto com um sorteio fixo por célula (não pisca ao redesenhar).
4. **Fundir:** os pontos vão para uma camada à parte, que é desfocada (até 0,3 célula) e cortada no alfa: vizinhos grudam em gotas.
5. **Grão:** ruído fino por cima, com sequência fixa, só no PNG.

Os pontos ficam em px da grade e são desenhados em qualquer tamanho; o SVG leva `<circle>`, `<rect>` girados ou `<path>` (linha).

## 3e. Como o neon funciona

WebGL2, no mesmo canvas e na mesma base do tubo (`src/gl.js`), então serve a foto, texto e vídeo. Inspirado numa estrela rosa pontilhada com brilho ciano na borda. Para cada célula de `px` pixels da fonte:

1. **Tom:** luminância média da célula, lida na mipmap do tamanho da célula. Os níveis são automáticos: `lo` e `hi` a 1% das pontas do histograma de uma miniatura de 64 px (no vídeo, medidos a cada 0,4 s e suavizados). Depois vêm a inversão ("acende no escuro") e a exposição.
2. **Paleta:** o tom cai entre duas das quatro cores (fundo → sombra → cor → luz). O pontilhado decide qual das duas a célula ganha: bayer 8×8 (grade fixa, estável no vídeo) ou ruído que muda 12 vezes por segundo (cintila).
3. **Borda:** o gradiente do tom, medido a 1,5 célula, aponta para o claro. Onde a normal da borda (`-gradiente`) encara a luz do disco, a célula ganha a quinta cor, também pontilhada (limiar deslocado em meio ciclo). Só dentro da forma (tom acima de ~0,06).
4. **Fundo transparente:** células com a cor de fundo saem com alfa 0 (só foto e texto).

A miniatura do menu usa a mesma paleta e a mesma conta de bayer, em JS (`neonThumb`), sem a borda.

## 3f. Como o vhs funciona

WebGL2 (`src/vhs.js`), como o neon e o tubo. Por pixel: a imagem ondula devagar e treme por linha (480 linhas virtuais); uma faixa de desalinho desce pela tela, empurra as linhas e traz chuvisco; as linhas de baixo entortam (troca de cabeça). A cor passa para YIQ: o brilho (Y) quase nítido, e I e Q borrados na horizontal (8 amostras) e atrasados para a direita, que é o vazamento de cor da fita. Por cima, chuvisco, riscos brancos curtos e um contraste de fita (preto levantado, branco quente).

## 3g. Acabamento

Segunda passada em `gl.js`: o efeito é desenhado numa textura do tamanho do canvas, com mipmaps, e o shader `POST` lê dela. Brilho = mipmaps 2, 3,5 e 5 somadas, só onde são claras. Cromático = vermelho e azul afastados do centro. Linhas = 240 por altura. Vinheta, e grão por pixel que muda com o tempo. Com tudo em 0, a segunda passada não roda.

## 3p. Lógica do editor do app (o que foi corrigido)

- **Uma função para aplicar ajustes** (`applySettings`): abrir o app, desfazer/refazer e os quadros-chave do motion passam por ela. As escolhas de dois lados (sobe no, linhas de trás, aparece no, escolha, quente no, acende no, cor da imagem, cmyk, origem) agora são aplicadas nos dois sentidos; antes só "escuro" (por exemplo) era restaurado, e "claro" não voltava.
- **Acabamento em todos os efeitos:** os de CPU (threshold, bitmap, relevo) passam o resultado por uma GPU à parte com uma passada de cópia (`PASS`) + POST; o halftone na GPU leva o POST junto. O halftone perdeu o grão próprio (o do acabamento faz o mesmo; as predefinições passam o grão para lá).
- **Blocos por modo** (`data-mode`): tamanho do arquivo e fundo só na imagem; origem na imagem e no motion; reprodução e trecho no vídeo; "saída" (tamanho do quadro) no vídeo e no motion.
- **Campos de texto:** só texto, número e caixas de texto contam como "digitando" (slider, cor e botões não), para atalhos como B e Ctrl+Z.
- **Menu acima das janelas soltas;** política de conteúdo (CSP) na página.

## 4. Arquitetura

HTML, CSS e JavaScript puro, com módulos ES e Canvas 2D. Sem framework e sem build. A única dependência é a da legenda automática (transformers.js + ONNX Runtime Web), copiada para `app/web/vendor/` pelo `app/scripts/vendor.js` antes do `npm start` e do `npm run dist`.

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | estrutura da interface |
| `src/styles.css` | sistema visual (seção 5) |
| `src/threshold.js` | funções puras: `luminance`, `histogram`, `levelsLUT`, `toneLUT`, `render` |
| `src/bitmap.js` | funções puras: `dither` (difusão, atkinson, ordenado) e `paint` |
| `src/text.js` | `textCanvas`: texto com degradê de opacidade como origem |
| `src/fundo.js` | `keyMask`: máscara da cor retirada do fundo |
| `src/relevo.js` | relevo: `ridgePaths` (pura), `drawRidges` (canvas), `ridgeSVG` (texto SVG) |
| `src/regua.js` | unidades (`toUnit`, `fromUnit`, `formatUnit`) e `drawRuler` |
| `src/png.js` | `withPPI`: grava o ppi no PNG (bloco pHYs, com CRC) |
| `src/gl.js` | `Gpu`: base WebGL2 dos efeitos de GPU (um programa por efeito, textura com mipmaps, texturas extras do efeito (`textures()`, sobem só quando mudam), "antes" por um programa de cópia). Foto aberta (`ImageBitmap`) passa por um canvas, porque o WebGL ignora a inversão de linhas nela |
| `src/tubo.js` | efeito tubo: `TUBO` (shader e uniforms), `MASKS`, `PRESETS` |
| `src/halftone-gpu.js` | halftone na GPU (prévia e PNG): `HALFTONE_GPU` |
| `src/halftone.js` | halftone: `halftoneDots` e `halftoneCMYK` (puras), `drawHalftone` (canvas), `halftoneSVG`, `SHAPES`, `HT_PRESETS`, `CMYK_INKS` |
| `src/glifos.js` | glifos: `GLIFOS`, `GLYPH_SETS`, `cleanGlyphs`, `glyphAtlas` |
| `src/termico.js` | térmico: `TERMICO`, `THERMAL` (paletas), `thermalRamp` |
| `src/crt.js` | crt: `CRT` (shader, uniforms, curva como textura), `CRT_PATTERNS`, `CRT_COLORS`, `CRT_PRESETS` |
| `src/rastro.js` | controles sobre a prévia: `RastroGizmo` (seta do rastro), `SpinGizmo` (centro e foco do giro), `rastroPoints`, `rastroVectors` |
| `src/warp.js` | desmanchar e giro: `newField`, `brush`, `clearField`, `WARP` (shader do passo antes do efeito) |
| `src/vhs.js` | efeito vhs: `VHS` (shader e uniforms), `VHS_PRESETS` |
| `src/neon.js` | efeito neon: `NEON` (shader e uniforms), `PALETTES`, `PATTERNS`, `STOPS`, `neonThumb` |
| `src/tons.js` | `TonesEditor` (níveis e corte sobre o histograma), `autoRange` e `otsu` (puras) |
| `src/dial.js` | `Dial`: disco de direção e força (luz do neon) |
| `src/curve.js` | `curveLUT` (spline) e `CurveEditor` (canvas interativo) |
| `src/main.js` | liga a interface: menu de efeitos, origem (imagem/texto), vídeo (laço, trecho, som, gravação), carregar, prévia, desenho, exportar, salvar ajustes |

**Para rodar:**
```
python3 -m http.server 5180
```
Depois abra `http://localhost:5180`. Precisa de HTTP por causa dos módulos ES; abrir o arquivo direto não funciona.

**Regras de código:**
- Funções de efeito são **puras**: recebem dados e devolvem dados, sem tocar no DOM. Isso vale para os próximos efeitos também.
- Comentários e textos da interface em **português**. Textos da interface com a **primeira letra maiúscula** (“Exportar vídeo”, “Tocar em laço”), siglas em maiúsculas (MP4, PNG, SVG, CMYK, RGB, CRT, VHS, EQ, 4K) e teclas como Ctrl+Z, Shift, Esc; a marca fica em minúsculas (“safelayer editor”, “safelayer vídeo”).
- Sem dependências até haver um motivo forte. Se um efeito precisar de GPU, avaliar WebGL antes de bibliotecas.

## 5. Sistema visual

> **App (desde 23/10/2026, versão 0.3.0):** estética de ferramenta profissional escura, no estilo de editores de motion e de foto atuais. Tokens em `app/web/src/styles.css`: `--bg` #0b0b0c (fundo e palco), `--panel` #121214 (painel, janelas, menus), `--card` #1a1a1d (cada bloco é um cartão de canto 14 px), `--well` #111113 (fundo rebaixado: segmentados, campos, gráficos, valores), `--raise` #26262b e `--raise-2` #303036 (botões e item escolhido). Fonte **Inter** (no projeto, OFL) com `tabular-nums`; Space Grotesk só na marca.
> - **Segmentado:** trilho rebaixado, item escolhido preenchido em `--raise` (modos com um ponto verde).
> - **Slider:** trilho de 4 px verde até a bolinha branca de 16 px (verde ao arrastar). **Régua** (`.range--ruler`) para ângulo e giro: marcações e um traço verde.
> - **Liga/desliga** (`.chip--lead`): caixinha que fica verde com um tique. **Tocar** (`.chip--play`): ícone ▶/❚❚.
> - **Valor:** número numa caixinha rebaixada. **Botões:** quadrados arredondados em `--raise`; o principal em verde.
> - **Motion:** linha do tempo com marcas por segundo, quadros-chave em losango violeta e cursor branco arrastável.
> - **Avisos e diálogos:** cartões com ponto verde; atalhos como teclas.
> - Sem sombras: a profundidade vem das camadas de cor. A seção abaixo descreve o site congelado.

**Estilo:** minimalista Y2K. Fundo quase preto, verde-limão como única cor de destaque, formas em pílula, contornos finos e a estrela ✦ como ornamento.

**Proibido:** sombras (`box-shadow`, `text-shadow`, `drop-shadow`), gradientes decorativos e cantos retos em botões.

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#0e0e0e` | fundo |
| `--panel` | `#141414` | painel lateral |
| `--line` | `#2b2b2b` | contornos e divisórias |
| `--line-2` | `#3a3a3a` | contornos de botões e controles |
| `--ink` | `#f2f2f2` | texto |
| `--muted` | `#8c8c8c` | texto secundário, dicas |
| `--lime` | `#c6ff00` | destaque: valores, sliders, botão principal, foco |
| `--lime-ink` | `#0e0e0e` | texto sobre o verde |

**Tipografia:** Space Grotesk para títulos e interface; Space Mono para valores, dicas e botões. As duas ficam no projeto (`assets/fonts`, `src/fonts.css`, licença OFL): o site e o app funcionam sem internet.

**Componentes:**
- **Botões:** pílula de 34 px de altura, contorno de 1 px; o principal é preenchido de verde. No hover, o contorno e o texto ficam verdes.
- **Sliders:** trilho de 2 px e marcador em pílula verde de 22×12 px.
- **Controles gráficos** (canvas, com teclado): tons (histograma com marcadores em pílula vertical: preto escuro, meio cinza, branco claro, corte verde com pílula no topo), disco de luz (círculo fino, ponto verde de 11 px ligado ao centro), curva. Sempre contorno verde no foco.
- **Paletas:** pílula com as cinco cores em bolinhas sobrepostas, que se afastam no hover.
- **Seções do painel:** título com a primeira letra maiúscula, com ✦ verde antes, valor em verde à direita e dica em mono cinza embaixo.
- **Foco:** contorno verde de 1,5 px.
- **Palco:** fundo com grade de pontos de 16 px. A imagem cabe sempre no espaço entre as réguas e a barra de baixo (grade de uma célula com `max-height: 100%`).
- **Painel:** 336 px. Cabeçalho preso com o efeito atual; grupos com rótulo mono pequeno e uma linha até a borda; blocos separados por linha fina, o 1º de cada grupo sem linha. Respiro de 16 px por bloco.
- **Marca:** só a logo e a pílula "effects" (sem "✦ dae").
- **Micro interações** (tokens `--ease`, `--fast` 0,14 s, `--mid` 0,26 s; com "menos movimento" ligado no sistema, nada se mexe):
  - apertar qualquer pílula a afunda (`scale(.95)`); cartões do menu sobem 2 px no hover;
  - slider: o trilho fica verde até o marcador (`--p`, posto pelo `main.js`); o marcador alarga no hover e fica branco ao arrastar; o valor dá um pulinho a cada mudança;
  - a ✦ do título da seção gira 45° no hover, 90° enquanto se mexe nela, e uma volta inteira ao clicar em zerar, inverter ou original;
  - o menu de efeitos abre com um leve pop, e os cartões entram em cascata; o nome do efeito troca deslizando;
  - imagem nova ou efeito novo: a prévia entra varrendo de cima para baixo (`clip-path`), como um tubo ligando;
  - "inverter" as cores: as duas pílulas trocam de lugar à vista;
  - exportar: o botão fica tracejado e respirando enquanto trabalha, e depois mostra "salvo ✦" por 1,4 s;
  - área de soltar: a ✦ gira no hover e roda sem parar enquanto um arquivo é arrastado por cima; seções que aparecem entram subindo.

## 6. Próximos passos (propostas, em ordem sugerida)

1. **Publicar:**
   - ~~criar o repositório `effects-dae` no GitHub~~ (feito em 23/10/2026, privado);
   - ~~publicar na Vercel como site estático~~ (cancelado: não há mais versão web; o site da Vercel já está fora do ar (22/11/2026)).
2. **Testes das funções puras:** `levelsLUT`, `curveLUT` (monotonia, pontas) e `render`, com `node --test`.
3. **Desfazer e refazer** os ajustes (Ctrl+Z / Ctrl+Shift+Z).
4. **Predefinições:** salvar e reabrir combinações de ajustes com um nome.
5. **Exportar SVG:** traçar o contorno do threshold, para logos e corte a laser.
6. **Mais efeitos**, com a mesma estrutura: um módulo puro em `src/` mais uma seção de controles. Candidatos:
   - **duotone**;
   - **posterizar** (3 a 8 tons).
7. **Vídeo:**
   - exportar GIF e JPEG;
   - relevo no vídeo (as linhas andando com o vídeo);
   - ~~exportar mais rápido que o tempo real (WebCodecs)~~ feito em 22/11/2026 no safelayer vídeo.
   - gravar a duração no WebM exportado: o `MediaRecorder` não grava, então alguns players não mostram a duração nem deixam pular;
   - **correção de cor** no clipe (temperatura, matiz, exposição, realces, sombras, vibração), como o Basic Correction do FilmCraft, no shader de acabamento;
   - **medidor de loudness** (LUFS, EBU R128 / ITU-R BS.1770) no mixer e normalizar o volume;
   - medir quadros por segundo da gravação em máquinas fracas (num Chromium sem GPU, a 1280×720, saiu a ~7 fps; com GPU deve ficar perto de 30).
8. **Bitmap:** exportação 1 bit menor (PNG com paleta). **Halftone:** separação CMYK (quatro retículas em ângulos diferentes).

**Decisões em aberto:**
- o nome público e o domínio;
- se o projeto continua 100% no navegador ou ganha conta e nuvem para guardar trabalhos.

## 6b. Roteiro do safelayer marca: entregas de marca rápidas e coerentes (10/11/2026)

**O produto:** o designer cria a marca; o safelayer marca é o meio rápido de **mostrar e entregar** essa marca com qualidade — mockups, aplicações e vídeos curtos, todos coerentes entre si. A estética é sempre do designer: os modelos dão a estrutura (forma, câmera, luz, movimento) e o conteúdo vem do kit da marca dele. Muita variedade (formatos, ângulos, variações) para a entrega não parecer repetida nem igual à de outro cliente.

**Referências que o Renato separou** (inspiração de função e de qualidade, nunca cópia: os modelos 3D, as artes, os nomes e o visual dessas ferramentas são delas; os nossos são feitos do zero):
- Morflax Studio (mockups 3D de roupa, embalagem e aparelho, com editor de câmera e animação): https://studio.morflax.com/clothing-mockups/create/oversized-sweatshirt e https://studio.morflax.com/devices-mockups/create/iphone-16
- galerias de componentes animados (Ticker Delta, Round Carousel, Scroll Bulge, Spiral Images, Image Grid);
- prévias de aplicação de uma marca de exemplo (story, post, celular na mão, slide de deck, topo de site, assinatura de e-mail).

**Regra para aparelhos:** sem nome nem desenho de marca de terceiros (nada de "iPhone", "MacBook", "Pixel" no nome nem as câmeras e ilhas idênticas): "Celular", "Celular com câmera tripla", "Tablet", "Notebook", "Monitor", "Tela". Forma genérica e reconhecível, feita por nós.

### Fase 1 — a fundação (o que todo o resto usa)
1. **Kit da marca** (feito em 10/11/2026: `src/marca/kit.js`; falta logo claro/escuro/símbolo separados e fotos importadas direto no kit): logo (claro, escuro e símbolo), cores (principal, apoio, fundo, texto), fontes (título e texto, com as instaladas ou um arquivo), frase/slogan, site e @, fotos da marca. Guardado por cliente (vários kits), escolhido no topo do safelayer marca. **Todo modelo e mockup se preenche sozinho com o kit** — é isso que dá a coerência e a rapidez. Hoje cada modelo tem os seus campos soltos; eles passam a ler do kit, e o painel fica só para o que muda naquela peça.
2. **Motor de mockup 3D** (sai do que a carteirinha já faz, `carteirinha.js`): cena Three.js com estúdio de luz (estúdio, janela, ao ar livre), câmera que se arrasta e se anima, chão com sombra de contato opcional, fundo da cor do kit, a arte do cliente aplicada como textura (decal) numa área marcada do modelo, e a mesma exportação de sempre (PNG e vídeo quadro a quadro). Abas **Design** (o que vai no objeto: arte, cor do material, acabamento) e **Efeitos** (luz, fundo, granulação, profundidade de campo).
3. **Animação de câmera com quadros-chave:** uma linha do tempo curta embaixo do palco (como a dos mockups de referência), com pontos de câmera; entre eles a câmera desliza com curva suave. Presets de movimento: girar 360°, aproximar, órbita lenta, balançar, revelar de baixo.
4. **Variações e "Embaralhar":** cada mockup com ângulos, luzes e composições prontas; um botão sorteia uma combinação nova (com semente, para voltar àquela). É o que evita a entrega repetida.
5. **Pacote de entrega:** escolher várias peças e exportar tudo de uma vez numa pasta (PNG e MP4 nos formatos de rede: 1:1, 4:5, 9:16, 16:9), com o nome do cliente.

### Fase 2 — embalagens e objetos (formas que dá para gerar por código, sem modelo pronto)
Geometria procedural no Three.js, com a arte enrolada no rótulo ou na face:
- **Lata longa** e **lata de cerveja** (cilindro com tampa e anel; rótulo enrolado; metal ou fosco);
- **Spray** (lata alta com tampa e bico);
- **Garrafa de vidro** (perfil girado, vidro com transmissão, rótulo) e **garrafa com etiqueta pendurada**;
- **Garrafa térmica** (cilindro com tampa e alça);
- **Barril** (cilindro com aros);
- **Livro de capa dura** e **de capa mole** (caixa com lombada, páginas, capa e contracapa);
- **Pulseira** (anel achatado com texto correndo em volta);
- **Sacola larga** e **sacola padrão** (caixa aberta com alças em curva, papel ou plástico);
- **Caixa de produto** e **caneca** (formas simples que completam o kit de embalagem).

### Fase 3 — aparelhos genéricos (a arte ou o vídeo na tela)
**Celular**, **celular com câmera tripla**, **tablet**, **notebook**, **monitor** e **tela plana** (um painel solto). A tela recebe imagem **ou vídeo** do cliente (o mesmo do safelayer vídeo, cortado na proporção da tela; o texto "solte o seu conteúdo" com a medida recomendada aparece quando está vazia). Vidro com reflexo, ângulos prontos e as mesmas animações de câmera.

### Fase 4 — aplicações da marca (2D, montadas a partir do kit)
Cada uma num quadro de fundo neutro, como nas prévias de referência, e todas preenchidas pelo kit ao mesmo tempo:
- **Story** (barra de progresso, logo e @ em cima, frase sobre a foto);
- **Post** (cabeçalho com logo e @, foto quadrada, frase, curtidas e legenda);
- **Celular na mão** (a mão é uma imagem nossa, licenciada ou feita por nós; a tela recebe o story ou o post);
- **Slide de abertura de apresentação** (logo, frase grande, rodapé com marca, "Brand deck" e data; foto ao lado);
- **Topo de site** (foto de fundo, caixa com título, frase e botão);
- **Assinatura de e-mail** (janela de mensagem com Para e Assunto, e a assinatura: símbolo, nome, frase, site e @).
Junto com o **perfil de rede social** que já existe, isso forma a "folha de aplicações" da marca, exportada inteira de uma vez.

### Fase 5 — animações de galeria (vídeos curtos para mostrar o trabalho)
- **Carrossel 3D em cilindro** (cartões de duas faces girando num cilindro, com inclinação, raio, perspectiva e escurecer os de dentro; arrastar com inércia) — o 3D do carrossel que já existe em 2D;
- **Espiral de imagens** (as fotos numa espiral que gira e encolhe para o centro; voltas, espaço, tamanho e queda de tamanho, entrada e saída);
- **Grade magnética** (grade de fotos em preto e branco; perto do ponto de foco elas crescem, vêm para a frente e ganham cor; no vídeo, o foco passeia pela grade);
- **Faixa curvada** (fotos passando numa faixa que se curva para quem olha, com a curva maior quanto mais rápido anda);
- **Forma com texto correndo** (um triângulo impossível ou outra forma em tubo, com três faixas de texto da marca correndo pelas faces; espessura, arredondado, velocidade, sentido).

### Fase 6 — roupas (precisam de modelos 3D próprios)
> Tentativa de 10/11/2026 (pausada): camiseta modelada por código no Blender (molde em almofada, ribana em faixa, costuras) ficou plana demais. Próximo passo quando voltar: partir de um modelo de camiseta com licença livre (Poly Haven/Sketchfab, ligando as bibliotecas do MCP) ou simular o tecido com moldes de corte reais. Pedido do Renato: frente e costas, arte grande na frente ou logo no peito (esquerda/direita), arte nas costas, cor e textura do tecido, camiseta em movimento.
**Moletom com capuz amplo**, **moletom careca amplo** e **camiseta**: modelos feitos por nós no Blender (o app já fala com o Blender pelo MCP), exportados em glTF, com a arte do cliente estampada na frente (e costas, manga), cor do tecido e caimento. Ficam por último porque cada peça é um trabalho de modelagem; depois vêm boné, ecobag e etiqueta.

### Como medir que ficou bom
- da escolha do kit à primeira entrega exportada em **menos de 2 minutos**;
- uma entrega de 10 peças não deve ter duas com o mesmo ângulo, luz e composição sem querer;
- tudo exporta em 1080p no mínimo e em vídeo liso (sem perder quadro), o que o gravador quadro a quadro (`mp4.js`) já garante.

## 6c. O que trazemos do OpenReel Video (21/11/2026)

O OpenReel Video (github.com/Augani/openreel-video, **licença MIT**, © 2024-2026 Augustus Otu e colaboradores) é um editor de vídeo de código aberto no estilo do CapCut. Pela MIT podemos adaptar o código, desde que a licença dele vá junto: o texto está em `app/web/src/nle/LICENSE-openreel.txt`, e cada arquivo adaptado diz no topo de onde veio. Ele é React/TypeScript com WebGPU; nós portamos a **lógica** (algoritmos e formatos) para o nosso JS puro, não a interface.

| Função do OpenReel | No safelayer vídeo | Lote |
|---|---|---|
| Linha do tempo multifaixa, cortar, aparar, ripple, ímã | já tínhamos | — |
| Transições (crossfade, preto/branco, cortina, deslizar) | já tínhamos (21) | — |
| Chroma key | já tínhamos (Fundo verde) + Remover fundo (IA) | — |
| Rodas de cor (lift, gamma, gain) | já tínhamos | — |
| Velocidade com o tom da voz preservado | já tínhamos (o Chromium preserva o tom) | — |
| Legenda automática e SRT, quadros-chave, EQ, compressor, fades, limpar voz | já tínhamos | — |
| **Modos de mesclagem** (multiplicar, tela, sobrepor…) | feito: 12 modos no Transformar | 1 |
| **LUT .cube** (Resolve, Premiere, câmera) | feito: na Cor, com força; parser adaptado de `cube-lut.ts` | 1 |
| **Detecção de batida → marcadores** | feito: Marcar → batidas da música (BPM, tempo forte); adaptado de `beat-detection-engine.ts`; o ímã agora gruda nos marcadores | 1 |
| Exportar quadro a quadro (WebCodecs) com som, H.265, AV1, ProRes | feito: H.264, H.265 (placa de vídeo) e AV1 (processador) + AAC no MP4, cada quadro exato, 12 s de 1080p em ~5 s; ProRes fora (o navegador não codifica) | 2 |
| Exportar só o áudio (WAV) e sequência de imagens (PNG) | feito: Só áudio em WAV 48 kHz estéreo; Formato PNG: um PNG por quadro num ZIP com o som em WAV, fundo preto ou transparente | 2 |
| **Ducking**: a música baixa sozinha quando alguém fala | feito: Clipe → Abaixar a música quando alguém fala (quadros-chave de volume nas falas) | 2 |
| Efeitos de áudio: reverb, delay | feito: Sala e Eco em cada faixa do mixer | 2 |
| Legenda karaokê (palavra por palavra acendendo) | feito: animação Karaokê no texto e estilo Karaokê na legenda automática | 2 |
| Mais animações de texto (máquina de escrever, deslizar, surgir por palavra…) | a fazer, no nível profissional (sem mola exagerada) | 3 |
| Formas (retângulo, círculo, seta, estrela) e fundos (degradê em malha, padrões) | a fazer | 3 |
| HSL por cor e curvas por canal | a fazer | 3 |
| Cortar (crop) e perspectiva 3D | a fazer | 3 |
| Curvas de suavização dos quadros-chave (20+) | a fazer | 3 |
| Gravação de tela e câmera | a fazer | 4 |
| Reenquadrar sozinho (auto-reframe 16:9 → 9:16 seguindo a pessoa) | a fazer: a IA do Remover fundo já acha a pessoa | 4 |
| Redução de ruído em 3 passes, ampliar resolução (IA) | a fazer | 4 |
| Agente de IA que edita conversando, colaboração em tempo real | fora do escopo por enquanto | — |

## 6d. Animações de vitrine no safelayer marca (referência: reelfolio.io, 22/11/2026)

O reelfolio (reelfolio.io) transforma prints e vídeos do portfólio em vídeos animados: 16 **Showreels** (sequências com começo, meio e fim) e 253 **Loops** (movimentos que se repetem), em categorias. Diferente do OpenReel, **não é código aberto**: não copiamos código, nomes nem visual deles. Usamos o catálogo como mapa dos **tipos de movimento** que o mercado espera e fazemos as nossas versões, com nomes nossos em português, no nosso motor (Three.js, já usado no logo 3D) e no nosso padrão profissional (ver "Estilo profissional": nada de mola exagerada, brilho passando ou flutuar à toa).

### Vitrines (os 16 Showreels): idênticas no movimento, medidas quadro a quadro
Pedido do Renato (22/11/2026): os Showreels têm de ter o **mesmo movimento** da referência; nomes, painel e identidade são nossos. Não lemos nem portamos o código deles (é fechado): cada vitrine é **medida na prévia em vídeo que eles publicam** e escrita no nosso código com esses números. O método, para todas:
1. Baixar a prévia e fazer as folhas de quadros (12 instantes e depois trechos a cada 0,2 s): entender a lógica (o que entra, por onde, quanto tempo para, como a duração cresce com as peças).
2. Medir com `mede.mjs` (testes): por quadro, deslocamento horizontal e vertical e quanto a imagem mudou; sai o período de cada peça, a duração de cada movimento, a distância e a curva de suavização (ajustada por mínimos quadrados).
3. Escrever a vitrine em `marca/vitrines.js`, exportar com 7 peças de teste, medir a nossa com a mesma ferramenta e comparar ponto a ponto. Só entra com o desvio dentro da precisão da medição.
Referências: Comet, Folio, Hover, Loupe, Orbit, Reveal, Riffle, Rig, Rise, Rolodex, Slide, Snap, Stack Carousel, Viscose, VFlip (`video_29`) e Unveil (`34e77c3a…`).

| Vitrine (nossa) | Referência | Medido | Estado |
|---|---|---|---|
| Deslize | Slide | período 1,633 s por peça; deslize de 0,62 s, `1 − (1 − u)³`; passo de 75% da largura; cartão 69,5%, 16:9, espaço 5,5% | feito: desvio máximo 1,7% do passo (a precisão do medidor) |

### Como eles são feitos, e como vamos fazer
Quase todos os loops são o **mesmo motor**: N cartões (as fotos do cliente, com canto arredondado) num espaço 3D, e uma **forma** que diz onde cada cartão fica no tempo t: `forma(i, n, t, ajustes) → posição, rotação, escala, opacidade`. Os "3D 01…12", "Orbit 01…" e parecidos são a mesma forma com ajustes diferentes (raio, inclinação, densidade). Então: **um motor de cartões (`marca/cartoes.js`) + uma biblioteca de formas**; cada forma nova custa uma função, e as variações saem de predefinições de ajustes.

### O que o usuário ajusta (o painel de cada vitrine)
- **Formato do vídeo**: 16:9, 9:16, 1:1, 4:5 (já temos). **Formato da mídia** dentro do cartão: 16:9, 9:16, 1:1, 4:5, com Cortar ou Caber.
- **Fundo**: cor, degradê, imagem (papel de parede) ou a cor do kit da marca.
- **Aparência**: tamanho da mídia, canto arredondado, espaçamento, inclinação, raio, densidade, profundidade (some ao longe), curvatura.
- **Animação**: suavização do movimento, duração de cada passo, tempo parado em cada peça.
- **Som**: música (com marcadores nas batidas, que já temos no vídeo) e efeitos sonoros discretos nas trocas.
- **Final**: a vitrine fecha na linha da marca (logo e frase do kit), com 5 jeitos de fechar: inundar de cor, absorver no centro, mosaico, espalhar, cortina.

### As famílias (o que eles têm → o que faremos)
| Família | Movimentos de referência (nome deles) | Nossa versão |
|---|---|---|
| Vitrines com começo e fim (Showreels, 16) | Lupa de vidro sobre folha de contato, cursor que levanta a peça, braços robóticos montando telas, herói fixo com imagens subindo, rolodex com inclinação, baralho em que a da frente atravessa, deslizar de borda a borda, virar página, abrir da linha do meio, entrar seco com escala, anel líquido, pasta que espalha em grade e letreiro, cometa em arco, anel 3D inclinado, máscara que abre, cartas caindo em pilha | Fase 2: 10 a 12 vitrines nossas (fora braço robótico e efeitos líquidos, que pedem um motor próprio: fase 5) |
| 3D e perspectiva (28) | página que se curva, escada, leque de pôsteres, arco, esfera, globo, cortina, tambor, miragem, hélice, mergulho, túnel, corredor, passeio de câmera | Fase 1: hélice, túnel, esfera, tambor, escada, leque, mergulho, corredor, cortina, arco |
| Órbita (26) | espiral fechada, círculo inclinado, anéis encaixados, raios, círculo distribuído, anel, coroa, halo, flor, giro, engrenagem | Fase 1: anel, círculo inclinado, anéis encaixados, raios, espiral, giro |
| Carrossel e fluxo | cover flow (deitado e em pé), faixa dobrada, esteira, diagonal, filme, rolo | Fase 2 |
| Grade | mosaico que revela, virar em grade, surgir em grade, letreiro corrido, colunas à deriva, grade em pilhas, cascata | Fase 2 |
| Pilha e espalhar | dar as cartas, cair, embaralhar, pasta que levanta, páginas caindo, rastro, explosão de pôsteres | Fase 3 (só os que ficam sóbrios: dar, embaralhar, pasta) |
| Revelar e cortina | diagonal, listras, persiana, íris, gota líquida | Fase 3 |
| Foco e palco | holofote, palco central, revezamento, descascar, deslizar com paralaxe | Fase 3 |
| Isométrico (3) | blocos, terraço, cascata isométrica | Fase 3 |
| Várias cenas (4) | uma tomada que passa por fileira, pilha, parede inclinada e tela cheia; cartão que sai e volta para trás; bento que se reorganiza; escada que vira filme | Fase 4 (encadear formas com transição entre elas) |
| Livro e globo | livro aberto virando páginas, globo de cartões | Fase 4 |

### Fases
1. **Motor de cartões + 16 formas** (3D e Órbita), com o painel de ajustes e predefinições (variações numeradas saem daqui). Exporta pelo que já temos (MP4 quadro a quadro, PNG).
2. **Vitrines com começo e fim** (10 a 12) + Carrossel e Grade.
3. Pilha, Revelar, Foco e Isométrico.
4. Várias cenas, livro e globo; finais na linha da marca; som (música nas batidas, efeitos nas trocas).
5. Os que pedem motor próprio: lupa de vidro, anel líquido, braços robóticos.

## 6e. Ideia guardada: escolher no launcher quais softwares baixar (22/11/2026, não implementar ainda)

Ideia do Renato: quem baixou o launcher pelo site escolhe quais softwares (imagem, vídeo, motion, marca) quer instalar, para não pesar tudo.

### O que pesa hoje (medido na 1.0.52)
| Parte | Instalado | De quem é |
|---|---|---|
| Motor Electron (Chromium, DLLs) | ~320 MB | de todos: não se divide |
| Idiomas do Chromium (`locales/`) | 49 MB | usamos 3 de ~55 |
| transformers.js (IA no computador) | 27 MB | só o vídeo (legenda automática, remover fundo) |
| Three.js | 2 MB | marca (e o motion, se usar) |
| Código dos quatro softwares | ~1,4 MB no total | cada um |
| Modelos de IA (Whisper, MODNet, tradutor) | já baixam sob demanda, no IndexedDB | vídeo |
Instalador: 127 MB comprimido, 402 MB instalado. **Separar só o código dos softwares economiza quase nada (~1,4 MB)**: o peso é o motor, que todos usam. A ideia vale pela **organização** (o usuário vê só o que usa, atalhos só do que instalou) e pelo **futuro**: o que vai pesar de verdade são os acervos de cada software (vitrines com fundos e músicas, packs de LUT, sons, modelos 3D, fontes), e esses sim devem ser por software e sob demanda.

### Ganhos rápidos, independentes da ideia
1. **Idiomas do Chromium**: `electronLanguages: ["pt-BR", "en-US", "es", "es-419"]` no `build` do `package.json` → −45 MB instalado, uma linha.
2. **Pacote de IA sob demanda**: o transformers.js (27 MB) sai do instalador e baixa na primeira vez que alguém usa legenda automática ou remover fundo, como os modelos já fazem.
Com os dois, o instalador cai perto de 30% e o instalado perde ~70 MB, sem mudar nada para o usuário.

### Como seria (quando for a hora)
- **Base + módulos.** A base é o launcher, o motor e o que é de todos (estilos, i18n, menus, tour, exportação). Cada software vira um módulo (`modulo-video-1.0.60.zip`: as páginas, o `src/` dele e os acervos), e acervos grandes viram pacotes à parte (IA, músicas, fundos) que mais de um software pode pedir.
- **Onde ficam.** Na mesma release do GitHub, ao lado do instalador, mais um `modulos.json` (id, versão, tamanho, sha256, versão mínima da base, de quais pacotes depende). Instalados em `dados/modulos/<id>/<versão>`; o protocolo `app://effects` serve o arquivo do módulo instalado.
- **Segurança.** O módulo é código que roda no app: o `modulos.json` vai assinado (chave ed25519 com a pública embutida na base) e cada zip é conferido pelo sha256 antes de abrir. Sem assinatura válida, não instala.
- **Launcher.** Cada software num cartão: Instalado · versão, Baixar (tamanho), Atualizar, Remover (os projetos ficam, perguntando antes). Barra de progresso desenhada pelo app, retomar se cair a internet, avisar quando não houver espaço. Na primeira abertura, junto com o tour: "Quais softwares você vai usar?" (dá para mudar depois).
- **Atualizações menores.** Hoje cada patch baixa o instalador inteiro (o blockmap ajuda, mas ainda é pesado). Com módulos, um patch só do vídeo baixa só o módulo do vídeo (centenas de KB); a base só atualiza quando o motor ou o compartilhado mudam.
- **Atalhos.** Os atalhos do menu Iniciar (`--app=…`) só existem para o que está instalado.
- **O site** continua com um instalador só (a base, já com o launcher), e o launcher baixa o resto.

### Cuidados
- Compatibilidade base ↔ módulo: cada módulo declara a base mínima; se a base estiver velha, o launcher atualiza a base primeiro.
- Sem internet na primeira abertura: a base sem módulo nenhum não faz nada. Ou o instalador do site já leva um software escolhido, ou o launcher explica e tenta de novo.
- Os testes passam a cobrir instalar, atualizar e remover módulos, e o app com só parte deles.
- O identificador `effects` (appId, pasta de dados, repositório de atualizações) não muda.

### Fases sugeridas
0. Ganhos rápidos (idiomas e pacote de IA sob demanda). **Feito em 22/11/2026**: instalado de 402 para 330 MB, instalador de 127 para 114 MB.
1. `modulos.json` assinado + carregar módulo do disco + launcher com os cartões.
2. Atualização por módulo.
3. Acervos pesados (vitrines, músicas, LUTs) como pacotes sob demanda.

## 7. Convenções do repositório

Segue o guia de organização da dae (nota "Como organizo meus projetos no GitHub", em hellodae.com.br).

- **Nome:** `effects-dae` (kebab-case), branch `main`.
- **Descrição sugerida:** "Plataforma de edição de imagens no navegador, efeito por efeito: começa pelo threshold."
- **Tópicos:**
  - categoria: `cat-produtos`;
  - status: `status-ativo`;
  - stack: `javascript`, `canvas`.
- **README:** no modelo do guia. Registrar cada decisão nova em "Decisões", com data.
- **Commits:** frase curta no presente, com a área primeiro quando ajuda (ex.: `Threshold: exportar SVG`).
- **Autoria:** commits como `Renato Sousa <170044799+myangdae@users.noreply.github.com>`. O git desta máquina não tem identidade global; use `git -c user.name=… -c user.email=…`.

## Segurança: o que já fazemos e o que vale para o que vem

**Hoje:** páginas isoladas (contextIsolation, sandbox, sem Node), CSP nas quatro telas, protocolo app:// preso à pasta web, links externos só http(s), permissões do navegador negadas, arquivos conferidos antes de abrir (`arquivos.js`), `.effvideo` higienizado na importação, Electron 44 com fuses (sem modo Node, sem depurador, asar com integridade), atualizações por HTTPS com sha512, nenhuma telemetria (nota de privacidade em Menu → Sobre).

**Pendente:** assinatura de código do instalador (certificado da Safelayer Inc. ou da Bingzhan) — sem ela o atualizador não confere quem publicou; até lá, verificação em duas etapas na conta do GitHub.

**Requisitos para quando chegar:**
- **Login:** pelo navegador do sistema, OAuth2 com PKCE; token guardado com `safeStorage` (proteção do Windows); nunca guardar senha.
- **Nuvem:** TLS no envio, criptografia no armazenamento (AES-256), consentimento explícito antes de enviar qualquer coisa; atualizar a nota de privacidade antes.
- **Telemetria / relatório de erro:** só com opção ligada pela pessoa, sem conteúdo de projeto nem dado pessoal (LGPD, GDPR).
- **Lojinha de packs:** presets e looks continuam sendo dados (nunca código); cada pack assinado com a chave da loja (Ed25519) e conferido antes de instalar; licença emitida e assinada pelo servidor, conferida no app; o valor (packs pagos) fica no servidor, ofuscação só como complemento.
- **Plugins de terceiros:** se existirem, rodam isolados (sem acesso a arquivos nem ao sistema), com permissões declaradas e pacote assinado.

