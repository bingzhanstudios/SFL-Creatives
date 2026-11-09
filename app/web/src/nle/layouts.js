// layouts.js — layouts de texto (a parte pura, sem DOM): o lugar e o estilo de cada texto que se repete num vídeo,
// como numa revista que sempre põe o nome do entrevistado no mesmo canto, a legenda embaixo e a tradução acima.
// Um layout tem lugares (slots) com nome, posição (x e y em % do quadro, a partir do centro), escala e estilo do
// título (TITLE, projeto.js). O primeiro lugar é onde cai o texto novo; "Legenda" e "Tradução" recebem as legendas
// automáticas e as traduzidas. Os prontos ficam aqui; os do usuário, nas configurações (layouts), valendo em
// qualquer projeto.
import { TITLE } from './projeto.js';

const CAPTION = { size: 5, weight: 600, box: true, boxColor: '#0b0b0c', color: '#ffffff', anim: 'nenhuma' };
export const BUILTIN = [
  { id: 'padrao', name: 'Padrão', slots: [
    { name: 'Texto', x: 0, y: 0, scale: 1, o: { anim: 'fade' } },
    { name: 'Legenda', x: 0, y: 36, scale: 1, o: CAPTION },
    { name: 'Tradução', x: 0, y: 27, scale: 1, o: { ...CAPTION, boxColor: '#c6ff00', color: '#0b0b0c' } },
  ] },
  { id: 'entrevista', name: 'Entrevista', slots: [
    { name: 'Nome', x: -30, y: 22, scale: 1, o: { size: 5.5, weight: 800, box: true, align: 'esquerda', boxColor: '#c6ff00', color: '#0b0b0c', anim: 'subir' } },
    { name: 'Cargo', x: -30, y: 29, scale: 1, o: { size: 4, weight: 500, box: true, align: 'esquerda', anim: 'subir' } },
    { name: 'Legenda', x: 0, y: 38, scale: 1, o: { ...CAPTION, size: 4.5 } },
    { name: 'Tradução', x: 0, y: -38, scale: 1, o: { ...CAPTION, size: 4.5, boxColor: '#8b5cf6' } },
  ] },
];
export const isBuiltin = (id) => BUILTIN.some((l) => l.id === id);
/* o layout escolhido (os do usuário primeiro na busca; se sumiu, o Padrão) */
export const layoutOf = (id, mine = []) => [...mine, ...BUILTIN].find((l) => l.id === id) || BUILTIN[0];
/* o lugar pelo nome (Legenda, Tradução…), sem ligar para maiúsculas e acentos */
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
export const slotNamed = (l, name) => l.slots.find((s) => norm(s.name) === norm(name)) || null;

/* um título da linha do tempo vira um lugar do layout: o nome é a 1ª linha do texto */
export function slotFromClip(c) {
  const { text, ...o } = c.title;
  return { name: text.split('\n')[0].trim().slice(0, 24) || 'Texto', x: c.x, y: c.y, scale: c.scale, o };
}
/* as opções de título de um lugar (com o texto que ele vai ter) */
export const titleOf = (s, text) => ({ ...TITLE, ...s.o, text });
