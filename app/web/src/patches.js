// patches.js — notas de cada versão do app, da mais nova para a mais velha.
// Ao subir a versão em app/package.json, acrescente aqui o que mudou (frases curtas, para quem usa):
// depois que o patch é instalado, o editor mostra essas notas na primeira abertura, e ajuda → novidades
// mostra a lista inteira.
export const PATCHES = [
  {
    version: '1.0.4', date: '2026-10-24',
    notes: [
      'Segurança: motor do app atualizado (Electron 44, com as correções mais recentes do Chromium) e travas internas que impedem usar o executável para outra coisa',
    ],
  },
  {
    version: '1.0.3', date: '2026-10-24',
    notes: [
      'Segurança: links abrem no navegador só se forem endereços da web; projetos importados (.effvideo) são conferidos antes de abrir; o app não pede câmera, microfone nem localização',
    ],
  },
  {
    version: '1.0.2', date: '2026-10-24',
    notes: [
      'Correção: depois de atualizar (ou ao abrir o app duas vezes), a tela de abertura podia ficar girando sem abrir. Agora a segunda cópia fecha na hora e a abertura nunca passa de 12 segundos',
    ],
  },
  {
    version: '1.0.1', date: '2026-10-24',
    notes: [
      'O app agora se chama safelayer editor: safelayer imagem, safelayer vídeo e safelayer motion. Seus projetos e configurações continuam aqui',
    ],
  },
  {
    version: '1.0.0', date: '2026-10-24',
    notes: [
      'Primeira versão do safelayer editor: launcher com três softwares (safelayer imagem, safelayer vídeo e safelayer motion) e tela de abertura',
      'safelayer imagem: threshold, bitmap, retícula, neon, tubo, CRT, VHS, glifos, térmico e relevo, com tons, curva, cores, camadas e acabamento; exporta PNG e SVG na medida certa',
      'safelayer motion: marque o início e o fim e o efeito anima sozinho; exporta vídeo',
      'safelayer vídeo: linha do tempo com projetos salvos, faixas de vídeo e áudio, cortes, títulos, geradores, efeitos e looks em cada clipe, quadros-chave, marcadores e mixer com EQ',
      'Exportação de vídeo em MP4 até 4K, com som; projetos exportáveis (.effvideo)',
      'Menu no Esc com configurações, idiomas (português, English, español), atalhos editáveis e mapa de teclas',
      'Atualizações dentro do app: é só reiniciar',
    ],
  },
];

/* a > b, em versões x.y.z */
export function newer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
}
