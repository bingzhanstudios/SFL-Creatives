// patches.js — notas de cada versão do app, da mais nova para a mais velha.
// Ao subir a versão em app/package.json, acrescente aqui o que mudou. As notas são escritas pela equipe, para
// quem usa: na primeira pessoa do plural, contando o que fizemos, por quê, e o que ainda está em andamento
// ("Decidimos…", "Corrigimos…", "Já estamos trabalhando em…"). Depois que o patch é instalado, o editor mostra
// essas notas na primeira abertura, e ajuda → novidades mostra a lista inteira.
export const PATCHES = [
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
