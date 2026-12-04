// patches.js: notas de cada versão do app, da mais nova para a mais velha.
// Ao subir a versão em app/package.json, acrescente aqui o que mudou. As notas são escritas pela equipe, para
// quem usa: na primeira pessoa do plural, contando o que fizemos, por quê, e o que ainda está em andamento
// ("Decidimos…", "Corrigimos…", "Já estamos trabalhando em…"). Depois que o patch é instalado, o editor mostra
// essas notas na primeira abertura, e ajuda → novidades mostra a lista inteira.
// Na release do GitHub (app/scripts/notas-release.js), a nota que começa com "Corrigimos" vai para Correções e as
// outras para Novidades. Campos opcionais: destaque (uma frase que abre a release, para versões grandes) e
// conhecidos (lista de problemas conhecidos que ainda estamos corrigindo).
export const PATCHES = [
  {
    version: '1.0.87', date: '2026-12-04',
    notes: [
      "No Linux com Wayland, as janelas da Safelayer agora abrem no centro da tela, e não mais no canto",
    ],
  },
  {
    version: '1.0.86', date: '2026-12-04',
    notes: [
      "Corrigimos a travada ao clicar em vários pontos da linha do tempo com o vídeo tocando, principalmente com vários vídeos empilhados: agora todo vídeo ganha a versão leve, que pula para o ponto clicado em poucos milissegundos. A exportação continua usando os arquivos originais",
    ],
  },
  {
    version: '1.0.85', date: '2026-12-04',
    notes: [
      "Criamos os proxies, como no Premiere e no DaVinci: vídeos 4K ganham uma versão leve, feita no seu computador, para a prévia tocar e pular sem travar. A exportação continua usando o arquivo original, em 4K",
      "Fechar a tela de início no X agora guarda a Safelayer na bandeja do sistema, perto do relógio, como nos launchers de jogos. Para fechar de vez, use Sair",
    ],
  },
  {
    version: '1.0.84', date: '2026-12-04',
    notes: [
      "Corrigimos as travadas ao clicar em vários pontos da linha do tempo com o vídeo tocando: agora cada clique novo cancela o pulo anterior e a prévia segue em menos de um segundo, mesmo com vídeo 4K",
    ],
  },
  {
    version: '1.0.83', date: '2026-12-04',
    notes: [
      "Criamos as Notícias na tela de início: as novidades da Safelayer aparecem em caixas com o post e um resumo, como nos launchers de jogos",
      "A tela de início ganhou as cores da marca, as mesmas das faixas do banner. O verde fica só no botão do Safelayer Cut, e o símbolo da Safelayer usa o degradê da marca",
      "Com o app aberto, a versão nova aparece sozinha pouco depois de sair: o botão vira Atualizar sem precisar fechar e abrir",
    ],
  },
  {
    version: '1.0.82', date: '2026-12-04',
    notes: [
      "As cordas do banner agora ondulam como fita no vento, cada uma no seu ritmo. Com o mouse no Abrir, só a verde, a do Safelayer Cut, fica em destaque",
      "Organizamos a tela de início: o Abrir em fica embaixo do banner, no lugar do Começar um vídeo, e os formatos de projeto novo estão dentro dele",
    ],
  },
  {
    version: '1.0.81', date: '2026-12-04',
    notes: [
      "O botão Abrir agora acompanha a atualização, como nos launchers de jogos: Atualizar quando há versão nova, Atualizando enquanto baixa, Reiniciar quando fica pronta e Abrir de novo depois. Decidimos que a versão nova só baixa quando você aperta Atualizar",
      "As cordas do banner do Safelayer Cut ganharam movimento: o degradê de cada uma corre ao longo dela, a verde, a do Cut, brilha de leve e a mão chega com suavidade",
    ],
  },
  {
    version: '1.0.80', date: '2026-12-04',
    notes: [
      "Corrigimos as travadas da prévia quando vários clipes entram juntos: a imagem congelava e a música dava um tranco, uma vez por clipe. Agora o próximo vídeo já espera pronto no quadro de entrada e os efeitos do projeto são preparados quando ele abre",
    ],
  },
  {
    version: '1.0.79', date: '2026-12-04',
    notes: [
      "Renovamos o banner do Safelayer Cut na tela de início com o billboard da marca: cada faixa colorida é um dos nossos softwares, e elas se desenham ao abrir. A verde, a do Cut, entra por último e fica em destaque quando você passa o mouse",
      "Corrigimos o botão Abrir, que saía para fora do banner quando havia uma atualização pronta para instalar",
      "Corrigimos os menus da tela de início, que mostravam uma barra de rolagem mesmo com tudo cabendo",
    ],
  },
  {
    version: '1.0.78', date: '2026-12-04',
    destaque: "Chegou a rotoscopia no Safelayer Cut: a IA recorta uma pessoa ou um objeto e acompanha pelo vídeo, direto no seu computador",
    notes: [
      "Criamos o Objeto, na ferramenta Cortar: arraste uma caixa em volta de uma pessoa ou de um objeto e a IA contorna sozinha. A IA é o EdgeTAM, da Meta, e roda no seu computador; o vídeo não sai da máquina. Baixa uma vez, cerca de 40 MB",
      "Criamos o Acompanhar: a IA segue o objeto pelo clipe, para a frente e para trás, e grava o recorte quadro a quadro. Se ela perder o objeto, avisamos o segundo exato: desenhe a caixa de novo ali e ela continua de onde parou",
      "O recorte agora tem quadros-chave, como a escala e a posição: mude o recorte em outro ponto do vídeo e ele anda entre os dois",
      "O Laço ficou ajustável: arraste os pontos para corrigir o contorno ou arraste por dentro para mover tudo, e a borda sai numa curva suave",
    ],
    conhecidos: [
      "Em movimentos muito rápidos, o Acompanhar pode deixar uma pontinha do fundo na borda em alguns quadros. Já estamos trabalhando para deixá-lo ainda mais preciso; por enquanto, dá para corrigir arrastando os pontos naquele quadro",
    ],
  },
  {
    version: '1.0.77', date: '2026-12-04',
    notes: [
      "Separamos as configurações: a engrenagem ao lado do Abrir agora abre só as do Safelayer Cut (padrões do vídeo e atalhos), e o logo abre as que valem para o app todo",
      "Criamos os avisos da equipe na tela de início: quando uma correção ou manutenção estiver a caminho, avisamos ali mesmo, sem precisar de uma versão nova",
      "A atualização na barra de cima mostra o progresso num anel em volta do ícone e abre num painel mais claro",
      "Corrigimos a engrenagem do Safelayer Cut, que abria as configurações gerais junto com o menu dela",
    ],
  },
  {
    version: '1.0.76', date: '2026-12-03',
    notes: [
      "Na tela de início, agora você escolhe o que o Abrir abre: o último projeto, um projeto novo num formato ou a lista de projetos",
      "A engrenagem ao lado do Abrir reúne as opções do Safelayer Cut: padrões do vídeo, pasta das exportações, atalho na área de trabalho e Verificar e reparar",
      "O logo da safelayer, no canto de cima, abre o menu do app com configurações, suporte e sair",
      "Corrigimos os botões das configurações, que vazavam com textos longos, e os cartões do início em janelas estreitas",
    ],
  },
  {
    version: '1.0.75', date: '2026-12-03',
    notes: [
      "Renovamos a tela de início: o Safelayer Cut em destaque com a arte da equipe da SFL, o botão Abrir grande e a atualização na barra de cima",
      "Corrigimos o editor em telas de notebook: os painéis agora se ajustam ao tamanho da janela, sem cortar o Inspetor nem esconder o visualizador",
    ],
  },
  {
    version: '1.0.74', date: '2026-12-02',
    notes: [
      "Criamos o Vai e volta, como o Boomerang: o trecho toca indo e voltando, liso nos dois sentidos, uma, duas ou três vezes (Inspetor → Clipe)",
      "Criamos o Suporte (Ajuda → Suporte): fale com a equipe por e-mail ou relate no GitHub, com os dados do computador se você quiser",
      "Organizamos os menus Ver e Janela: Ver mostra e esconde os painéis, Janela cuida de onde eles ficam",
      "Corrigimos a rolagem da linha do tempo, que descia sem fim depois da última faixa",
      "Corrigimos a Câmera lenta, que sumia do Inspetor nos vídeos com o áudio separado",
    ],
  },
  {
    version: '1.0.73', date: '2026-12-02',
    notes: [
      "Criamos o menu Visuais: efeitos, looks e transições numa biblioteca grande, com busca, para explorar e aplicar com um clique ou arrastando até o clipe",
      "Agora dá para copiar os ajustes de um clipe e colar em outros escolhendo o que vai: efeito, cor, acabamento, transformar, recorte, velocidade, transições, fundo verde e volume",
      "Os botões da transcrição agora parecem botões, como os outros do app",
    ],
  },
  {
    version: '1.0.72', date: '2026-12-02',
    notes: [
      "Agora abrimos os vídeos MOV das câmeras compactas (Kodak, Canon, Nikon e outras que gravam em Motion JPEG): o app prepara o vídeo uma vez ao importar, com o som junto",
      "A câmera lenta Suave ficou mais precisa: menos distorção em volta de quem se mexe e sem a travadinha na primeira vez que toca",
    ],
  },
  {
    version: '1.0.71', date: '2026-12-01',
    notes: [
      "Segure Ctrl e puxe a ponta de um clipe para mudar a velocidade: para fora fica em câmera lenta, para dentro fica mais rápido, com o áudio junto",
      "A câmera lenta Suave agora usa fluxo óptico: o app descobre para onde a imagem andou e cria os quadros do meio, sem o fantasma da mistura",
      "Simplificamos o Inspetor do clipe: aparar, cortar, duplicar e excluir ficam nos atalhos, no menu Clipe e no botão direito",
    ],
  },
  {
    version: '1.0.70', date: '2026-12-01',
    notes: [
      "Criamos a ferramenta Cortar no visualizador, ao lado de Mover e Texto: isole uma área do vídeo ou da foto em retângulo, elipse ou contornando à mão livre com o Laço, como um recorte de colagem",
      "Selecionar clipes arrastando uma caixa até a borda agora faz a linha do tempo correr junto",
    ],
  },
  {
    version: '1.0.69', date: '2026-12-01',
    notes: [
      "Agora dá para recortar vídeos e fotos: em Transformar, clique em Cortar e puxe as bordas no visualizador, como no Figma",
      "O Backspace agora toca e pausa, junto com o Espaço; para excluir, use o Delete",
      "No editor, o Esc tira a seleção; as configurações ficam no menu Configurações",
      "Organizamos os menus de cima: cada opção aparece num lugar só",
      "Arrastar um clipe até a borda faz a linha do tempo correr junto",
      "Corrigimos o fundo da linha do tempo, que acabava depois de alguns segundos",
      "Corrigimos o play, que travava ao segurar a tecla um pouco mais",
    ],
  },
  {
    version: '1.0.68', date: '2026-12-01',
    notes: [
      "Criamos o Olho de peixe para textos: o meio do bloco cresce como numa lente, o visual dos vídeos curtos e reels",
      "Os efeitos do texto agora têm ordem: um efeito principal, que muda a forma, e os extras por cima, como Brilho e Tremido",
      "A linha do tempo ficou livre: o cursor passa do fim do projeto, a tela acompanha e rola sozinha quando você arrasta até a borda",
      "Corrigimos os projetos com muitos clipes, que travavam a prévia e a música e faziam as mídias pararem de aparecer",
      "Corrigimos as transições no fim de um vídeo sem trecho sobrando, que travavam a prévia: agora o último quadro fica parado",
    ],
  },
  {
    version: '1.0.67', date: '2026-12-01',
    notes: [
      "Os textos agora têm largura fixa, como no Figma: puxe uma alça do lado e o texto quebra para baixo, com a caixa acompanhando a altura",
      "Clique na bolinha do canto de cima de um clipe para criar um fade; depois é só trocar o efeito em Transição",
      "Corrigimos os textos grandes ou sem espaços (como chinês e japonês), que eram cortados nas bordas do vídeo",
    ],
  },
  {
    version: '1.0.66', date: '2026-12-01',
    notes: [
      "Ao arrastar um texto, foto ou vídeo no visualizador, as linhas do centro aparecem quando ele encaixa no meio da tela",
      "Corrigimos a prévia, que perdia quadros quando entrava um texto com Tremido",
    ],
  },
  {
    version: '1.0.65', date: '2026-12-01',
    notes: [],   /* patch sem nota: o glitch volta a não travar a reprodução */
  },
  {
    version: '1.0.64', date: '2026-12-01',
    notes: [],   /* patch sem nota: glitch mais leve, VHS sem riscos e resoluções exatas na exportação */
  },
  {
    version: '1.0.63', date: '2026-11-30',
    destaque: "O vídeo agora também treme no jeito de desenho animado, e os efeitos de cada clipe abrem num clique no selo FX.",
    notes: [
      "Criamos o Tremido para clipes de vídeo e foto, em Transformar: a imagem pula e segura cada quadro, no ritmo de 8, 12 ou 24 quadros por segundo. É separado do Tremido dos textos",
      "Os clipes com efeito agora mostram o selo FX na linha do tempo: clique nele e os efeitos daquele clipe abrem no Inspetor",
      "Corrigimos a lista de fontes, que ficava cortada na borda do Inspetor",
    ],
  },
  {
    version: '1.0.62', date: '2026-11-30',
    destaque: "Por um tempo, a Safelayer Creatives© é só o Safelayer Cut: concentramos tudo no editor de vídeo, que ganhou mais de 1.600 fontes, oito transições novas e cores nas faixas.",
    notes: [
      "Decidimos concentrar o desenvolvimento no editor de vídeo: o Safelayer Stroke, o Motion e o Mark saem do ar por enquanto. Os projetos que você fez neles continuam guardados no seu computador e voltam a abrir quando eles voltarem",
      "Trouxemos mais de 1.600 fontes livres do Google Fonts para a lista de fontes dos textos: escolha uma e ela baixa na hora, e depois funciona sem internet",
      "Criamos oito transições novas: Chicote, Zoom com giro, Barras, Onda, Cantos, Quadrados, Pontos e Vazamento de luz",
      "Os textos ganharam Brilho e Tremido (o contorno treme como desenho à mão), com dois modelos prontos na aba Títulos",
      "Agora cada faixa pode ter uma cor, para organizar o projeto em voz, efeitos sonoros, música, textura e o que mais você quiser",
      "A linha do tempo agora pode ficar sozinha num segundo monitor: Janela → Linha do tempo no segundo monitor",
      "Corrigimos a transição Giro, que deixava o fundo preto no meio da troca",
      "Corrigimos as barras de cima, que encolhiam e iam para o meio da tela enquanto você arrastava a divisória da linha do tempo",
    ],
  },
  {
    version: '1.0.61', date: '2026-11-30',
    notes: [
      "Agora dá para escolher qualquer pasta para as exportações, em Configurações → Exportações → Outra pasta…",
      "Corrigimos a tela que piscava ao arrastar as divisórias entre os painéis do Safelayer Cut",
      "Arrumamos a janela da Legenda automática: as opções cabem numa linha só, a lista de idiomas abre presa ao botão e a explicação foi para o ?",
    ],
  },
  {
    version: '1.0.60', date: '2026-11-30',
    notes: [
      "Criamos a qualidade Máxima na exportação, para efeitos com grão, ruído e retícula não borrarem, e deixamos a Alta mais forte. A janela de exportar agora mostra o tamanho estimado do arquivo e avisa quando o projeto pede a Máxima",
      "Corrigimos o arrastar de músicas e vídeos direto da pasta para a linha do tempo: agora eles entram na faixa onde você soltou, e o áudio solto numa faixa de vídeo vai para a faixa de áudio mais perto",
    ],
  },
  {
    version: '1.0.59', date: '2026-11-30',
    notes: [
      "Atualizamos o motor da IA da legenda automática, da tradução e do Remover fundo para a versão mais nova. Na primeira vez que você usar, o app baixa o pacote novo (cerca de 27 MB) e confere cada arquivo antes de usar, como antes",
    ],
  },
  {
    version: '1.0.58', date: '2026-11-30',
    destaque: "O safelayer editor agora é a Safelayer Creatives©, com o código aberto.",
    notes: [
      "Mudamos de nome: agora somos a Safelayer Creatives©. Os softwares viraram Safelayer Stroke, Cut, Motion e Mark. Seus projetos e ajustes continuam iguais",
      "Abrimos o código, sob a licença GPL-3.0. O link está em Configurações → Sobre",
      "As atualizações agora vêm de github.com/sfl-creatives. Para você nada muda",
      "Os atalhos do Windows ganharam os nomes novos",
      "Os instaladores agora dizem o sistema no nome",
    ],
  },
  {
    version: '1.0.57', date: '2026-11-22',
    notes: [
      "Levamos os downloads e as atualizações do safelayer editor para o GitHub da Bingzhan Studios, a casa do projeto. Para você nada muda: o app continua se atualizando sozinho, agora direto do endereço novo, e o pacote de IA também passa a vir de lá",
    ],
  },
  {
    version: '1.0.56', date: '2026-11-22',
    notes: [
      "A tela de abertura ganhou a nova arte da safelayer",
    ],
  },
  {
    version: '1.0.55', date: '2026-11-22',
    notes: [
      "Corrigimos o tour guiado, que abria em cima da lista de Projetos. Agora ele aparece uma vez só, quando você abre o seu primeiro projeto, e para ver de novo é só ligar o Modo guia em Configurações → Geral",
    ],
  },
  {
    version: '1.0.54', date: '2026-11-22',
    notes: [
      "O safelayer imagem, o motion e o marca agora têm projetos, como o editor de vídeo: ao abrir aparece a tela de Projetos, e cada trabalho se salva sozinho, com a imagem, os ajustes, os quadros-chave e as fotos. No marca, o que você já tinha virou o seu primeiro projeto",
      "Corrigimos o aviso ao sair: em alguns casos a janela fechava sem perguntar se você queria salvar. Agora ela sempre pergunta",
    ],
  },
  {
    version: '1.0.53', date: '2026-11-22',
    notes: [
      "Deixamos o instalador mais leve: o app instalado ocupa uns 70 MB a menos. A inteligência artificial da legenda automática, da tradução e do Remover fundo agora baixa só na primeira vez que você usar, com a barra de progresso, e o app confere cada arquivo antes de usar",
    ],
  },
  {
    version: '1.0.52', date: '2026-11-22',
    notes: [
      "Criamos um tour guiado para a primeira vez em cada software: um cartão de cada vez mostra onde fica cada parte da ferramenta, com o resto da tela escurecido. Dá para pular quando quiser e refazer em Ajuda → Fazer o tour",
      "O safelayer marca ganhou a aba Vitrines, para transformar prints e fotos do portfólio em vídeo. A primeira é a Deslize, em que cada peça entra por uma borda, para no centro e sai pela outra, e a duração cresce com o número de peças. Já estamos trabalhando nas próximas vitrines",
    ],
  },
  {
    version: '1.0.51', date: '2026-11-22',
    notes: [
      "A exportação ganhou a escolha do codec no MP4: H.264, que abre em tudo, H.265, com o mesmo visual num arquivo bem menor, e AV1, o mais leve para a internet. O app só mostra os que o seu computador consegue gravar",
      "Criamos a exportação em sequência de imagens: escolha PNG no formato e cada quadro vira uma imagem, todas num ZIP com o som em WAV junto. Com o fundo transparente, o que estiver vazio nas faixas sai sem fundo, pronto para usar títulos e sobreposições em outro programa",
    ],
  },
  {
    version: '1.0.50', date: '2026-11-22',
    notes: [
      "Refizemos a exportação do editor de vídeo: agora ela grava quadro a quadro, com cada quadro no tempo exato e o som montado junto, em vez de gravar a montagem tocando. Não perde mais quadro quando o computador engasga, o som não escorrega e sai bem mais rápido que o tempo real (12 segundos em 1080p ficam prontos em uns 5 segundos). A janela pode até ficar minimizada",
      "Só áudio agora sai em WAV, que abre em qualquer programa. O formato WebM continua gravando em tempo real por enquanto",
    ],
  },
  {
    version: '1.0.49', date: '2026-11-21',
    notes: [
      "A música agora abaixa sozinha quando alguém fala: escolha a música e use Clipe → Abaixar a música quando alguém fala. Ela desce na fala e volta logo depois, e dá para ajustar pelos quadros-chave de volume",
      "Entraram a legenda karaokê, com as palavras acendendo no ritmo da fala, e os efeitos Sala e Eco em cada faixa do mixer",
    ],
  },
  {
    version: '1.0.48', date: '2026-11-21',
    notes: [
      "Trouxemos para o editor de vídeo três funções do OpenReel, um editor de código aberto: modos de mesclagem no clipe (Multiplicar, Tela, Sobrepor, Luz suave e outros), LUTs .cube na Cor, com controle de força, para usar o look do DaVinci, do Premiere ou da sua câmera, e marcadores nas batidas da música, para cortar no ritmo. Com o ímã ligado, os cortes agora grudam nos marcadores. Já estamos trabalhando no próximo lote",
    ],
  },
  {
    version: '1.0.47', date: '2026-11-14',
    notes: [
      "Chegou o Remover fundo (IA) no editor de vídeo: tira o fundo de qualquer vídeo de pessoa, mesmo sem pano verde. Uma inteligência artificial acha a pessoa em cada quadro, no seu computador, sem mandar nada para a internet. Na primeira vez o modelo baixa (cerca de 25 MB); a análise leva alguns segundos por segundo de vídeo e fica guardada no projeto. Com pano verde, o Fundo verde continua sendo o mais rápido e o mais preciso no cabelo",
    ],
  },
  {
    version: '1.0.46', date: '2026-11-14',
    notes: [
      "Chegou o fundo verde no editor de vídeo, um pedido de quem usa a ferramenta: escolha o clipe gravado no pano verde (ou azul) e ligue Tirar o fundo no inspetor. O app acha a cor do fundo sozinho e mostra no lugar o que estiver na faixa de baixo. Fizemos ele separar pela cor, e não pelo brilho, para a sombra no pano sair junto, com borda macia e sem o reflexo verde no cabelo e na pele. Tem conta-gotas, ajustes de tolerância e borda e o botão Ver a máscara, para conferir o recorte",
    ],
  },
  {
    version: '1.0.45', date: '2026-11-12',
    notes: [
      "Agora dá para começar um vídeo direto do início, já no formato certo: Reels e TikTok, YouTube, Post ou Feed. Um clique e o projeto novo abre",
      "Corrigimos o texto na tela do editor de vídeo: ele não some mais ao ser criado, não aparece duplicado enquanto você escreve, não sai do quadro perto da borda e dá para escolher e arrastar num gesto só. A ferramenta Texto também funciona no projeto vazio",
    ],
  },
  {
    version: '1.0.44', date: '2026-11-12',
    notes: [
      "Os botões principais e as barras de progresso ganharam o degradê da marca, do limão ao verde. A barra de download e de exportação ficou mais suave: avança sem pulos e mostra um brilho enquanto trabalha",
      "O editor de vídeo agora abre com as faixas altas, para as miniaturas e as ondas do som ficarem bem visíveis",
    ],
  },
  {
    version: '1.0.43', date: '2026-11-10',
    notes: [
      "Criamos o kit da marca no safelayer marca: guarde o logo, as cores, as fontes (também a fonte da própria marca), a frase, o site e o @ de cada cliente, e todos os modelos e mockups se preenchem sozinhos. Trocar de cliente troca tudo de uma vez, e as fotos ficam separadas por kit",
      "Tiramos os modelos Revelação de logo, Mockup de celular, Grade bento e Polaroides, porque não estavam no nível que queremos entregar. Estamos preparando modelos novos, mais elaborados, e mockups em 3D de verdade",
    ],
  },
  {
    version: '1.0.42', date: '2026-11-10',
    notes: [
      "Renovamos os cartões do início: a imagem de cada software agora ocupa o cartão inteiro e se mistura com o texto",
      "Corrigimos os controles do preview do vídeo, que ficavam cortados quando o preview estava estreito",
    ],
  },
  {
    version: '1.0.40', date: '2026-11-10',
    notes: [
      "Corrigimos a janela solta do preview quando você encaixa ela pelo Windows (arrastando para o lado ou para o canto): antes ela ficava presa na proporção do vídeo e a imagem aparecia numa caixa estranha. Agora a janela aceita o tamanho do encaixe e a imagem cabe inteira, centralizada",
      "Entrou o zoom no preview solto: role o mouse sobre a imagem para aproximar, arraste para mover e dê dois cliques (ou Caber) para ver a imagem inteira de novo",
      "Ajustamos a forma como o editor de vídeo espera o vídeo carregar durante a reprodução, para ele não engasgar em computadores mais ocupados. Se um vídeo seu foi exportado do safelayer marca antes da versão 1.0.35, exporte de novo: o gravador antigo deixava travadas dentro do próprio arquivo",
      "A nossa assinatura nas telas do app agora é SFL Creative",
    ],
  },
  {
    version: '1.0.39', date: '2026-11-10',
    notes: [
      "O preview do editor de vídeo agora pode ir para uma janela própria: o botão novo no fim do transporte solta a imagem numa janela no tamanho do formato do projeto, deitada no 16:9 e em pé no 9:16. Dá para levar para outro monitor ou maximizar, e as teclas continuam funcionando nela",
      "Trouxemos do editor de imagem para o de vídeo a setinha que recolhe cada bloco do inspetor, com Recolher tudo e Abrir tudo, e o clique no número de um ajuste para digitar o valor. Agora os dois softwares usam o mesmo código para isso",
      "Corrigimos a velocidade do clipe: mudar a velocidade de um vídeo deixava o áudio dele com o tamanho antigo, fora de sincronia. Agora os dois mudam juntos",
    ],
  },
  {
    version: '1.0.38', date: '2026-11-10',
    notes: [
      "Cada software agora tem o seu atalho: no menu Iniciar aparecem só os que você usa (os que você deixou no início), e cada um abre direto no software, sem passar pelo início. Se você escolheu só alguns, eles também ganham atalho na área de trabalho",
      "Estudamos fazer um instalador para cada software, mas decidimos manter um só: o que pesa é o motor do app, igual para todos, e com instaladores separados quem usa dois softwares teria o motor duas vezes no computador. Os softwares que você não abre não gastam memória nem processador",
      "Entrou a seção Armazenamento nas configurações: ela mostra o que cada software guardou no computador (modelos de voz, tradutor, projetos e fotos) e deixa apagar o que você não usa",
    ],
  },
  {
    version: '1.0.37', date: '2026-11-09',
    notes: [
      "Corrigimos o aparo pelas pontas do clipe: numa atualização anterior, puxar a ponta de uma foto, de um texto ou de um vídeo sem som também arrastava o clipe inteiro. Agora puxar a ponta só encurta ou alonga, como no Premiere e no DaVinci: o clipe fica no lugar e a ponta para no clipe vizinho. Para rolar o corte entre dois clipes encostados, segure Alt",
      "Arrastar um clipe para cima ou para baixo de todas as faixas agora cria uma faixa nova do tipo do arquivo: vídeo, foto e texto ganham faixa de vídeo, e áudio ganha faixa de áudio. Também vale ao soltar direto da biblioteca",
      "Corrigimos os retângulos de seleção e a etiqueta do arrasto que às vezes ficavam presos na linha do tempo depois de mudar um clipe de faixa",
    ],
  },
  {
    version: '1.0.36', date: '2026-11-09',
    notes: [
      "Corrigimos o preview do editor de vídeo que ficava preto e sem som depois de avançar no vídeo e dar play. Em vídeos que demoram para pular de um ponto a outro (como os de celular) e em computadores mais simples, o editor pedia um pulo atrás do outro e o vídeo nunca voltava a tocar. Agora ele espera o vídeo ficar pronto e segura a imagem enquanto isso",
      "Entraram os botões Parar e Laço ao lado do Tocar. Parar volta ao começo; o Laço toca só o trecho que você marcar, e o trecho agora tem alças na régua para arrastar o começo e o fim. Ligado sem trecho, ele marca sozinho só a parte que tem vídeo. Tiramos o Laço da barra da linha do tempo para ele ficar num lugar só",
      "Tiramos os textos de explicação que ficavam soltos no meio das ferramentas: agora as funções mais difíceis têm um ? ao lado do nome, e a explicação aparece quando você passa o mouse. No safelayer marca, as dicas dos botões também passaram a aparecer",
    ],
  },
  {
    version: '1.0.35', date: '2026-11-09',
    notes: [
      "Corrigimos o vídeo travado na exportação do safelayer marca: antes o vídeo era gravado em tempo real e perdia quadros quando a janela ficava atrás de outra ou minimizada. Agora cada quadro é gravado no tempo exato dele, então o vídeo sai liso mesmo sem você olhar o app, e em metade do tempo",
      "O Letreiro infinito agora vem só com as fotos, em duas fileiras correndo em sentidos opostos. A faixa com o nome da marca virou opção no painel, para quem quiser",
      "No editor de vídeo, a exportação também não desacelera mais com a janela fora de vista. Ainda estamos passando ela para a gravação quadro a quadro, junto com o som",
    ],
  },
  {
    version: '1.0.34', date: '2026-11-09',
    notes: [
      "Criamos um mockup novo no safelayer marca: a carteirinha no protetor de plástico, em 3D. Você troca a frente e o verso do cartão, escolhe crachá com furo ou capa simples, plástico cristal ou fosco e a luz do lugar, e o reflexo muda com o ângulo. Tem a versão só imagem, para print, e a versão girando 360°, em vídeo",
      "O cartão tem sempre o tamanho de cartão de identidade (85,6 × 54 mm, ex.: 1013 × 638 px) e a sua imagem entra inteira, nunca cortada. Arraste o cartão na prévia para girar",
      "Corrigimos a piscada do preview do vídeo ao pausar: agora a imagem fica parada no quadro em que você pausou, sem apagar por um instante",
      "Deixamos mais fácil encurtar o clipe pelas duas pontas: o começo e o fim agora aparecem como colchetes no clipe, e entraram os botões Aparar o começo e Aparar o fim no inspetor. Ao aparar um vídeo, o áudio vinculado apara junto",
    ],
  },
  {
    version: '1.0.33', date: '2026-11-09',
    notes: [
      "Trocamos o fundo pontilhado em volta da imagem e do vídeo pelas mesmas listras da barra de progresso, paradas e mais escuras. Assim os softwares ficam com a mesma cara e o vazio em volta do quadro não disputa com o que você está editando",
    ],
  },
  {
    version: '1.0.32', date: '2026-11-09',
    notes: [
      "Comparamos o mockup de perfil com um perfil de verdade e corrigimos o que estava diferente: a descrição longa agora quebra em linhas (antes ficava espremida numa só) e o cartão cresce junto",
      "Corrigimos o botão Seguir, que estava invertido: agora ele é o botão cheio e, depois do clique, vira Seguindo, só com a borda. No tema escuro, o botão e o traço da aba não somem mais",
      "Menções, #tags e o site aparecem em azul, e entrou a linha Ingressou em, com o calendário. Também dá para editar local, site, data de entrada e o número de Seguindo no painel",
    ],
  },
  {
    version: '1.0.31', date: '2026-11-09',
    notes: [
      'Todo modelo do safelayer marca agora abre com a nossa marca: o logo, o banner e as artes da safelayer aparecem até você trocar pelo conteúdo do cliente',
      'Criamos a versão só imagem do Perfil de rede social, pronta para PNG; a versão animada continua ao lado',
      'Limitamos o que muda no mockup: logo, banner, cores, selo, nome, usuário, descrição e seguidores. O resto é estrutura e fica travado, para o mockup nunca perder a cara de perfil de verdade',
    ],
  },
  {
    version: '1.0.30', date: '2026-11-09',
    notes: [
      'Criamos a aba Mockups no safelayer marca, para mostrar a marca do cliente em telas conhecidas. O primeiro é o Perfil de rede social: capa, logo, nome, selo de verificado, usuário, bio, local, link, números, botão e abas, tudo editável, em tema claro ou escuro. A estrutura fica travada, para o mockup nunca quebrar. Ele entra animado: o cartão sobe, o logo salta, os textos aparecem em cascata, os números contam e um cursor clica em Seguir',
      'Novo modelo, a Sanfona: uma fila de cartões em que um de cada vez se abre e os outros viram fatias, com a paginação embaixo, em laço',
      'Dois modelos novos: Órbita de fotos (um anel de fotos quadradas girando com bounce, rápido e depois devagar, com as fotos crescendo de um lado; resolução fixa 1:1 para a animação não quebrar) e Lista de palavras (palavras rolando com a do meio acesa, para mostrar funções de um app ou a cara da marca, com o logo ou uma marca de pixels à esquerda)',
      'Já estamos trabalhando nos próximos mockups: post, story, site e celular',
    ],
  },
  {
    version: '1.0.29', date: '2026-11-09',
    notes: [
      'Criamos oito modelos novos no safelayer marca, pensados a partir das animações de marca mais usadas hoje: Revelação de logo, Texto cinético (marque as palavras de destaque com *asterisco*), Grade bento, Letreiro infinito, Mockup de celular, Antes e depois, Números de impacto e Polaroides (com grão de filme). Todos trocam o conteúdo pelo da marca e exportam em vídeo em laço ou PNG',
      'Já estamos trabalhando no kit da marca: cores, fontes e logos guardados por cliente, para todo modelo já abrir com a cara dele',
    ],
  },
  {
    version: '1.0.28', date: '2026-11-09',
    notes: [
      'Nasceu o safelayer marca, o quarto software, para criar assets de marca para as nossas empresas e para clientes. Ele funciona com modelos animados: você escolhe um modelo na galeria, troca o conteúdo pelo da marca e exporta em vídeo (em laço perfeito) ou PNG, em 16:9, 1:1, 4:5 ou 9:16',
      'Primeiro modelo, o Carrossel de criativos: escolha até 40 fotos (GIF também), arraste para mudar a ordem, e elas passam em fila, uma de cada vez em destaque, nos estilos Passo, Deslizar ou Leque, com título, subtítulo, cantos, tamanho e fundo',
      'Mais quatro modelos para apresentar criativos, com as mesmas fotos: Pilha rápida (as fotos trocando rápido no centro, empilhadas), Clique que transforma (um cursor seleciona a foto, clica no botão com o texto e a cor da marca e a imagem se transforma), Explosão em colagem (a foto principal encolhe e as outras voam para formar uma colagem) e o Reel de criativos, que encadeia os três. A primeira foto é a principal',
      'Segundo modelo, o logo em 3D: solte ou cole um SVG e ele vira uma peça com chanfro (arredondado, chanfro, almofada ou degrau), material (cromo, ouro, escovado, vidro, plástico, néon), textura (riscos, granulado, martelado), luz de estúdio, brilhos piscando e movimento (girar, balançar, flutuar). Exporta PNG, com ou sem fundo, e vídeo em laço',
      'O início virou o seu hub: cada pessoa escolhe quais softwares aparecem. O ⋯ em cada cartão tira do início, e o cartão Adicionar software põe de volta os que faltam; as teclas 1 a 4 seguem a ordem de quem está lá',
      'Já estamos trabalhando nos próximos modelos: revelação de logo, grade de fotos, texto cinético e mockup de celular, e no kit da marca (cores, fontes e logos guardados por cliente)',
    ],
  },
  {
    version: '1.0.27', date: '2026-11-09',
    notes: [
      'Limpamos a barra da linha do tempo: Ímã, Vínculo e Inserir viraram ícones de liga/desliga ao lado das ferramentas, como no Premiere e no DaVinci (passe o mouse para ver o que cada um faz). Os botões de faixa nova saíram da barra e ficam no botão direito, no cabeçalho das faixas e no vazio da linha do tempo',
      'Mudo e solo agora ficam só onde há som: como o áudio do vídeo vai para uma faixa de áudio, as faixas de vídeo sem som não mostram mais mudo, solo, canal no mixer nem volume no inspetor',
    ],
  },
  {
    version: '1.0.26', date: '2026-11-09',
    notes: [
      'Corrigimos a posição das janelas: o início e os três softwares agora abrem sempre no centro da tela, em qualquer monitor. Antes, ao sair de um editor, o início podia voltar para fora da tela',
    ],
  },
  {
    version: '1.0.25', date: '2026-11-09',
    notes: [
      'Enxugamos o início: agora ele tem tamanho fixo e tudo cabe numa tela, sem rolar e sem espaços vazios. Tiramos a barra lateral e a navegação, que não levavam a lugar nenhum novo; as configurações ficaram no botão de engrenagem, em cima. Os projetos recentes ganharam miniaturas maiores e as novidades das últimas versões ficam ao lado, marcadas com a versão',
    ],
  },
  {
    version: '1.0.24', date: '2026-11-09',
    notes: [
      'Ao sair com Salvar e sair, o aviso agora mostra um check com "Salvo" antes de fechar, para você ter certeza de que o trabalho ficou guardado',
    ],
  },
  {
    version: '1.0.23', date: '2026-11-09',
    notes: [
      'Começamos o movimento dos três softwares: nos botões de escolha (abas, ferramentas, estilos), o fundo agora desliza até o item escolhido em vez de trocar seco; caixas, avisos e janelas soltas entram com um leve crescer; abas e painéis aparecem suavemente. Tudo usa o mesmo ritmo e some com Configurações → Animações reduzidas',
      'Já estamos trabalhando na próxima parte: movimento na linha do tempo (ímã, soltar o clipe, lâmina) e no início',
    ],
  },
  {
    version: '1.0.22', date: '2026-11-09',
    notes: [
      'Os clipes agora mostram sinais no canto de cima: vermelho quando algo tira o som ou a imagem (faixa muda, volume em 0%, fora do solo, imagem escondida, clipe desativado) e cinza para avisos (faixa travada, vídeo sem som, vídeo e áudio desvinculados). Assim dá para ver de longe por que um clipe não toca',
      'Vídeo com som agora entra como no Premiere e no DaVinci: a imagem na faixa de vídeo e o som na faixa de áudio logo abaixo, vinculados. Dá para desligar em Linha do tempo → Áudio do vídeo em faixa separada',
      'Agora dá para mudar a aparência de vários textos de uma vez: escolha os textos na linha do tempo (Ctrl ou Shift + clique, ou um retângulo) e mude fonte, tamanho, cor, caixa, contorno, sombra, alinhamento ou animação no inspetor; vale para todos os escolhidos, e o que está escrito em cada um não muda. Por enquanto só nos textos',
      'Clicar sem arrastar num clipe de um grupo escolhido agora deixa só ele escolhido, como no Premiere; arrastando, o grupo continua indo junto',
      'Criamos a ferramenta Desvincular (U): clique num clipe e o vídeo e o áudio se separam, cada um se movendo sozinho. Botão direito → Vincular de novo junta os dois. Cortar com a lâmina agora mantém as duas metades vinculadas',
    ],
  },
  {
    version: '1.0.21', date: '2026-11-09',
    notes: [
      'Simplificamos o aviso ao sair: ficaram só a mensagem e os botões (Cancelar, Não salvar, Salvar e sair). Fechar a janela do editor volta ao início; sair do app vai para a área de trabalho',
    ],
  },
  {
    version: '1.0.20', date: '2026-11-09',
    notes: [
      'No safelayer vídeo, o botão Importar agora mostra todos os arquivos: o Linux escondia do seletor os arquivos sem extensão, como um áudio baixado do YouTube. O app confere o conteúdo e abre como vídeo, foto ou áudio; os botões + Vídeo, + Foto e + Áudio continuam filtrando',
    ],
  },
  {
    version: '1.0.19', date: '2026-11-09',
    notes: [
      'Corrigimos a importação de áudio M4A no Linux: quando o sistema não informava o tipo do arquivo (comum ao arrastar ou colar), o app descartava o arquivo sem avisar, e um M4A gravado no celular podia virar vídeo. Agora quem decide é o conteúdo: o app confere se o arquivo tem imagem e, se não tiver, abre como áudio. Vale para os três softwares',
    ],
  },
  {
    version: '1.0.18', date: '2026-11-09',
    notes: [
      'Redesenhamos o início: uma barra lateral com a navegação e a atualização, os três softwares em cartões que não esticam em telas grandes, os Projetos recentes do safelayer vídeo (um clique abre direto no projeto) e a lista completa das novidades',
    ],
  },
  {
    version: '1.0.17', date: '2026-11-09',
    notes: [
      'Criamos a tradução de vídeo: a legenda automática agora traduz para mais de 30 idiomas (Traduzir para), e Traduzir legendas leva uma faixa de legendas para outro idioma, inclusive de volta ao original. Tudo roda no seu computador; o tradutor (cerca de 900 MB) baixa uma vez, no primeiro uso',
      'Corrigimos o Detectar da legenda automática: ele ouvia tudo como inglês. Agora identifica de verdade o idioma da fala, entre os 99 que o modelo de voz conhece',
      'Criamos os layouts de texto, na aba Títulos: o lugar e o estilo de cada texto que se repete, como o nome do entrevistado, a legenda e a tradução numa revista. Trazemos o Padrão e o Entrevista, e você salva o seu arrumando os textos no quadro, escolhendo todos e clicando em Salvar layout',
      'O texto novo agora cai no lugar padrão do layout, e com a ferramenta texto (T) dá para clicar direto numa faixa da linha do tempo para criar o texto ali (ou botão direito → Inserir texto aqui)',
      'Os layouts que você salva agora saem pelo × no próprio botão, ou pelo botão direito, que também renomeia e atualiza o layout com os textos escolhidos. Sempre pedimos confirmação antes de excluir',
      'Redesenhamos as faixas no jeito do Premiere e do DaVinci: mais baixas, com os textos em faixas finas e reaproveitadas (cada lugar do layout fica sempre na mesma faixa, em vez de nascer uma faixa a cada texto), cabeçalho mais enxuto e Linha do tempo → Remover faixas vazias',
      'Agora você monta a tela como quiser: biblioteca, visualizador e inspetor vão para a esquerda, para o meio, para a direita ou para uma janela solta (pelo pegador de cada painel). Decidimos deixar a linha do tempo sempre embaixo, para as faixas ficarem no mesmo lugar em qualquer layout',
      'Melhoramos as interações da linha do tempo: uma linha com o tempo segue o mouse, arrastar e aparar mostram onde o clipe começa e quanto dura, e o Esc cancela o arrasto no meio e volta tudo como estava',
      'Criamos a proteção ao sair nos três softwares: fechar o app agora pergunta se você tem certeza, mostra se há alterações não salvas e deixa escolher entre voltar ao início ou sair para a área de trabalho, com Salvar e sair, Não salvar e Cancelar. No safelayer vídeo, o projeto continua se gravando sozinho como proteção contra quedas, mas o ponto salvo agora é o que vale: o projeto aberto ou o último Ctrl+S, e Não salvar volta para ele. No imagem e no motion, salvar é exportar',
      'O safelayer imagem e o safelayer motion ganharam a mesma moldura do safelayer vídeo: barra de menus (Arquivo, Editar, Efeito, Ferramentas, Janela, Ajuda) e a barra do arquivo com desfazer, efeito e exportar. Os efeitos e ajustes continuam como estavam; já estamos trabalhando para levar a linha do tempo do vídeo ao motion',
    ],
  },
  {
    version: '1.0.16', date: '2026-10-25',
    notes: [
      "Atualizamos os textos do app para contar quem somos: o safelayer editor é uma ferramenta da Safelayer Inc., feita pela Bingzhan Studios (equipe Aurea Sub Studio), gratuita, sem assinatura, sem marca d'água e sem coletar seus dados",
      'Criamos a seção Créditos em Menu → Sobre, com as ferramentas abertas de terceiros que o app usa e a licença de cada uma, porque queremos ser transparentes sobre o que é nosso e o que vem de outros projetos',
    ],
  },
  {
    version: '1.0.15', date: '2026-10-25',
    notes: [
      'Redesenhamos o fade nos clipes: agora é uma curva suave e lisa, como nos editores profissionais, que mostra o som ou a imagem subindo devagar, acelerando e assentando',
      'Corrigimos os puxadores do fade, que podiam passar um por cima do outro. Agora a entrada e a saída nunca se cruzam: juntas, cabem no clipe, e sempre sobra um espaço entre elas',
    ],
  },
  {
    version: '1.0.14', date: '2026-10-25',
    notes: [
      'Agora os marcadores podem mudar de lugar: é só arrastar a bandeirinha pela linha do tempo. Clicar sem arrastar continua levando o cursor até ele',
      'Criamos a seleção por área: arraste no espaço vazio das faixas e um retângulo escolhe todos os clipes que ele toca. Com Ctrl ou Shift, soma à seleção que você já tinha',
      'Os fades ficaram visíveis: no lugar da sombra escura, uma rampa verde-limão mostra o volume (no áudio) ou a imagem (no vídeo) subindo e descendo',
    ],
  },
  {
    version: '1.0.13', date: '2026-10-25',
    notes: [
      'Redesenhamos o início: cada software ganhou um cartão com imagem de fundo, feita com os nossos próprios efeitos (retícula, TV de tubo e neon), e o texto por cima',
      'Criamos uma área só para a atualização no início: você vê a porcentagem do download, o que vem na versão nova antes de instalar e o botão para reiniciar quando ela fica pronta',
      'Trocamos os botões de minimizar, maximizar e fechar do Windows por botões desenhados por nós, iguais nos três softwares. A barra de cima do início ficou limpa, só para mover a janela',
    ],
  },
  {
    version: '1.0.12', date: '2026-10-25',
    notes: [
      'Criamos a edição pelo texto: na aba Texto, ao lado do Inspetor e do Mixer, a fala dos clipes vira texto. Selecione palavras e aperte Delete, e o vídeo é cortado ali, com vídeo, áudio e títulos juntos. Também dá para tirar as pausas longas de uma vez, transformar o texto em legenda e marcar entrada e saída num trecho. Tudo roda no seu computador',
      'Trocamos o modelo de voz por uma versão que sabe o tempo de cada palavra. Por isso, a primeira legenda ou transcrição depois desta atualização baixa o modelo de novo (cerca de 80 MB, uma vez só)',
      'O aparo ficou mais esperto: arrastando a ponta entre dois clipes encostados, o corte anda e os dois mudam juntos, sem abrir buraco (com Alt, volta o aparo normal). Com Alt e arrastando o meio de um clipe, você troca o trecho do vídeo que aparece, sem mudar o lugar nem a duração',
      'A cor ganhou a parte de correção: temperatura, verde e magenta, exposição, realces, sombras e vibração, três rodas de cor (sombras, meios-tons e realces) e a forma de onda para conferir o brilho. Tudo roda na placa de vídeo',
      'Colocamos o Limpar voz no mixer: o botão Voz em cada faixa tira o ronco e o chiado, abaixa o fundo nas pausas e deixa a voz mais clara. Ele aprende sozinho o barulho do ambiente, sem precisar regular nada',
      'Os marcadores agora guardam anotações: dê dois cliques num marcador (ou aperte Shift+M) e escreva o nome, o que vai ali e o que falta fazer. O nome aparece na linha do tempo, a anotação aparece ao passar o mouse, e as duas vão no relatório em CSV',
      'Trouxemos 12 transições novas, organizadas em pastas como no DaVinci: desfoque, clarão, mosaico, diagonal, porta, faixas, persiana, relógio, zoom rápido, giro, tremor e glitch. A íris ganhou oito formas, como estrela, coração e losango. Cada transição mostra uma miniatura de verdade, desenhada pelo próprio editor',
      'Estudamos os menus do DaVinci e trouxemos o que faz sentido para o nosso editor: Salvar como, Recortar e fechar o buraco, Colar os ajustes de um clipe em outro, Fade até o cursor, Estender a ponta até o cursor, Marcar o clipe, Limpar só a entrada ou só a saída, Tocar de novo, Parar e voltar e Cor automática',
      'Criamos a busca de comandos (Ctrl+Shift+P, ou Ajuda → Buscar comando): escreva o que quer fazer e escolha na lista',
      'Ao passar o mouse num marcador, aparece um cartão com o timecode, o nome e a anotação inteira, linha por linha',
      'Colocamos a régua de dB ao lado de cada fader do mixer, com o 0 em destaque, para você ver quanto aumentou ou abaixou',
      'Quando o arquivo de um clipe sai do app, o clipe agora fica vermelho com o aviso de mídia não encontrada. Dois cliques nele (ou o botão direito → Encontrar o arquivo) e o arquivo volta para todos os clipes que o usam',
    ],
  },
  {
    version: '1.0.11', date: '2026-10-24',
    notes: [
      'Separamos o topo do safelayer vídeo em duas faixas: em cima, a barra do aplicativo, só com os menus, como um programa instalado; logo abaixo, a barra do projeto, com o nome, desfazer e refazer, o formato, Importar e Exportar',
      'Criamos o menu Configurações na barra: idioma, para onde vão as exportações (Downloads, Vídeos, Imagens ou Área de trabalho), abrir a pasta depois de exportar e o formato do vídeo. No menu do Esc, a nova seção Exportações reúne tudo isso',
      'Decidimos que efeitos de vídeo, looks, acabamento e correção de cor valem só para vídeo, foto e gerador. Eles estavam sendo aplicados nos títulos e conflitavam com as opções de texto, que agora ficam sozinhas no título',
      'Arrumamos o mixer: os canais ficaram alinhados, o Master na mesma altura dos outros, os botões de baixo não são mais cortados e o nome de cada faixa cabe numa linha',
    ],
  },
  {
    version: '1.0.10', date: '2026-10-24',
    notes: [
      'Agora você monta a tela do safelayer vídeo do seu jeito: pegue a biblioteca, o inspetor ou a linha do tempo pelos pontinhos e arraste. O painel desgruda e vira uma janela solta, e ao chegar perto de uma borda aparece onde ele encaixa. Dá para deixar dois painéis no mesmo lado, um em cima do outro, e o layout fica guardado',
      'Texto longo não some mais: ele quebra em linhas sozinho dentro de uma largura que você escolhe, puxando as alças das laterais da caixa na tela ou pelo controle Largura no inspetor',
      'Criamos a câmera lenta suave: no clipe de vídeo, ligue Câmera lenta → Suave e baixe a velocidade (agora até 10%). Misturamos cada quadro com o próximo, então o movimento anda liso, sem os trancos de quadro repetido',
      'Corrigimos a divisória da linha do tempo, que tinha parado de mudar a altura',
    ],
  },
  {
    version: '1.0.9', date: '2026-10-24',
    notes: [
      'Colocamos a linha de volume nos clipes de áudio da linha do tempo: arraste para cima para aumentar e para baixo para abaixar, de 0 a 200%, vendo o valor em % e em dB. Ela gruda em 100%, acompanha os quadros-chave, e Ctrl+clique na linha cria um quadro-chave ali',
      'Redesenhamos o clipe de áudio: o nome fica numa faixa em cima e a forma de onda ocupa o resto, crescendo e encolhendo junto com o volume',
      'A caixa de progresso que criamos para a legenda agora aparece também ao exportar vídeo, foto, animação e quadro no safelayer imagem e no safelayer motion, com Cancelar',
      'Decidimos salvar as exportações direto na pasta Downloads, sem a janela de salvar do Windows. O aviso de exportado foi refeito: mostra o nome do arquivo, a pasta, a duração, o tamanho, o formato e o peso, e tem o botão Mostrar na pasta',
      'Arrumamos o início para as novidades caberem na tela sem empurrar nada para fora',
    ],
  },
  {
    version: '1.0.8', date: '2026-10-24',
    notes: [
      'Revisamos o visual do safelayer vídeo depois de tantas novidades: as abas da biblioteca voltaram para uma linha só, as opções do gerador ganharam espaço, o topo mostra só o nome do projeto e os nomes dos clipes seguem a mesma regra de maiúsculas do resto do app',
      'Em janelas menores nada mais fica de fora: o botão de exportar sempre aparece, as ferramentas do visor viram ícones quando o espaço aperta e a barra da linha do tempo não quebra mais em duas linhas',
      'Corrigimos o Esc no nome do arquivo da exportação, que não fechava a janela, e as novidades do início, que partiam um item entre as colunas',
      'Tiramos o limite de 20 segundos do vídeo no editor de efeitos. Ele vinha do nosso projeto inicial, e hoje o vídeo entra inteiro',
    ],
  },
  {
    version: '1.0.7', date: '2026-10-24',
    notes: [
      'Redesenhamos a caixa de progresso do safelayer vídeo: a barra verde avança sobre um trilho listrado com o que falta, e embaixo mostramos o que está acontecendo com o percentual (Baixando, Ouvindo, Gravando), quantos MB já vieram e quanto tempo falta. Enquanto ainda não dá para medir, a barra fica só com as listras andando',
      'Corrigimos o total do download do modelo de voz, que aparecia menor no começo e ia crescendo; agora ele já mostra o tamanho certo desde o início',
    ],
  },
  {
    version: '1.0.6', date: '2026-10-24',
    notes: [
      'Criamos a legenda automática no safelayer vídeo: em Títulos → Legenda automática, o app ouve a fala e escreve as legendas na linha do tempo, já com o tempo certo. Tudo roda no seu computador, e o áudio nunca vai para a internet. Na primeira vez, baixamos o modelo de voz (cerca de 80 MB) e, depois disso, funciona sem internet',
      'Agora dá para importar e exportar legendas em SRT e WebVTT, os formatos do YouTube, das redes e dos outros editores',
      'Trouxemos seis transições novas: mergulho no branco, cortina, empurrar, deslizar, zoom e íris. Cortina, empurrar e deslizar escolhem de que lado a imagem chega',
      'Colocamos os atalhos de corte dos editores profissionais: J, K e L para tocar para trás, parar e tocar (de novo, acelera), Q e W para aparar o começo ou o fim até o cursor sem deixar buraco, Ctrl+K para cortar todas as faixas e Alt+setas para empurrar o clipe quadro a quadro',
      'Os marcadores ganharam nome e cor pelo botão direito, e o relatório de marcadores sai em CSV para abrir na planilha',
      'Estudamos o FilmCraft, um editor de código aberto, e trouxemos para o nosso jeito algumas ideias dele: as transições, os atalhos de corte, a leitura de legendas e o relatório de marcadores. Já estamos trabalhando nos próximos: correção de cor completa e medidor de volume no padrão de TV',
    ],
  },
  {
    version: '1.0.5', date: '2026-10-24',
    notes: [
      'Demos ao safelayer vídeo uma barra de menus no topo, como nos editores profissionais: Arquivo, Editar, Clipe, Linha do tempo, Marcar, Reprodução, Ver, Janela e Ajuda, cada item com o seu atalho',
      'Agora você monta a tela do seu jeito: arraste as divisórias para mudar o tamanho da biblioteca, do inspetor e da linha do tempo, troque os lados ou esconda painéis em Janela. Dois cliques na divisória voltam ao tamanho padrão',
      'Colocamos o texto direto na tela: com a ferramenta texto (T), clique no vídeo e escreva. Depois é só arrastar, aumentar pelos cantos e girar pela alça de cima. Também trouxemos mais opções de texto: fontes, itálico, maiúsculas, espaçamento, entrelinha, caixa com borda arredondada e sombra',
      'Nos cantos de cima de cada clipe, puxe para dentro e o clipe ganha entrada ou saída com fade. As transições agora são arrastadas da biblioteca e soltas em cima do clipe',
      'Trouxemos as interações básicas de edição: botão direito nos clipes, nas faixas e na linha do tempo, escolher vários clipes com Ctrl ou Shift e mover todos juntos, copiar, recortar e colar no cursor, escolher todos com Ctrl+A e desativar um clipe com D',
      'Arrumamos os espaçamentos do editor de vídeo, que estavam apertados e cortavam os nomes do inspetor',
    ],
  },
  {
    version: '1.0.4', date: '2026-10-24',
    notes: [
      'Atualizamos o motor do app para o Electron 44, com as correções de segurança mais recentes do Chromium. A versão que usávamos não recebia mais correções, e decidimos não esperar',
      'Fechamos o executável com travas internas: ele não pode mais ser usado para rodar outros programas nem ser aberto em modo de depuração',
      'Passamos a conferir cada arquivo antes de abrir: o app checa se o conteúdo é mesmo uma imagem, um vídeo ou um áudio e recusa arquivos grandes demais, que poderiam travar o computador',
      'Colocamos em Menu → Sobre a nossa nota de privacidade: não coletamos nenhum dado seu, e tudo o que você cria fica só no seu computador',
    ],
  },
  {
    version: '1.0.3', date: '2026-10-24',
    notes: [
      'Fizemos uma revisão de segurança: os links agora só abrem no navegador se forem endereços da web, os projetos importados (.effvideo) são conferidos antes de abrir, e o app deixou de poder pedir câmera, microfone ou localização, porque não usamos nada disso',
    ],
  },
  {
    version: '1.0.2', date: '2026-10-24',
    notes: [
      'Corrigimos um travamento na tela de abertura: depois de atualizar, ou ao abrir o app duas vezes, ela podia ficar girando sem abrir. Agora a segunda cópia fecha na hora, e a abertura nunca passa de 12 segundos',
    ],
  },
  {
    version: '1.0.1', date: '2026-10-24',
    notes: [
      'Mudamos de nome: o app agora se chama safelayer editor, com safelayer imagem, safelayer vídeo e safelayer motion. Cuidamos para que seus projetos e configurações continuem aqui, do jeito que estavam',
    ],
  },
  {
    version: '1.0.0', date: '2026-10-24',
    notes: [
      'Esta é a nossa primeira versão: um launcher com três softwares (safelayer imagem, safelayer vídeo e safelayer motion) e a nossa tela de abertura',
      'No safelayer imagem, reunimos threshold, bitmap, retícula, neon, tubo, CRT, VHS, glifos, térmico e relevo, com tons, curva, cores, camadas e acabamento; tudo exporta em PNG e SVG na medida certa',
      'No safelayer motion, você marca o início e o fim e nós animamos o efeito entre os dois, com exportação em vídeo',
      'No safelayer vídeo, montamos uma linha do tempo de verdade: projetos salvos, faixas de vídeo e áudio, cortes, títulos, geradores, efeitos e looks em cada clipe, quadros-chave, marcadores e mixer com EQ',
      'A exportação de vídeo sai em MP4 até 4K, com som, e os projetos podem ser levados para outro computador (.effvideo)',
      'O Esc abre o nosso menu: configurações, idiomas (português, English, español), atalhos editáveis e mapa de teclas',
      'As atualizações chegam dentro do app: é só reiniciar',
    ],
  },
];

/* a > b, em versões x.y.z */
export function newer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
}
