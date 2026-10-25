// patches.js — notas de cada versão do app, da mais nova para a mais velha.
// Ao subir a versão em app/package.json, acrescente aqui o que mudou. As notas são escritas pela equipe, para
// quem usa: na primeira pessoa do plural, contando o que fizemos, por quê, e o que ainda está em andamento
// ("Decidimos…", "Corrigimos…", "Já estamos trabalhando em…"). Depois que o patch é instalado, o editor mostra
// essas notas na primeira abertura, e ajuda → novidades mostra a lista inteira.
export const PATCHES = [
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
