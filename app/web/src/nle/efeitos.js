// efeitos.js — os efeitos do safelayer vídeo: os mesmos shaders do editor de efeitos (tubo, crt, vhs, neon,
// térmico, glifos, retícula), agora dentro de cada clipe, com todos os ajustes.
// No clipe fica só o que é dado (c.fx = { id, p: ajustes, look }), para caber no histórico (JSON);
// settings() monta na hora o objeto que o shader espera (tiras, atlas, paletas), guardado por ajustes.
// Os looks do pack são predefinições destes efeitos: aplicar um look = escolher o efeito com esses ajustes.
import { TUBO, PRESETS, MASKS } from '../tubo.js';
import { CRT, CRT_PRESETS, CRT_COLORS, CRT_COLOR_NAMES, CRT_PATTERNS } from '../crt.js';
import { VHS, VHS_PRESETS } from '../vhs.js';
import { NEON, PALETTES } from '../neon.js';
import { TERMICO, THERMAL, THERMAL_NAMES, thermalRamp } from '../termico.js';
import { GLIFOS, GLYPH_SETS, cleanGlyphs, glyphAtlas } from '../glifos.js';
import { HALFTONE_GPU } from '../halftone-gpu.js';
import { SHAPES, HT_PRESETS } from '../halftone.js';

/* curva neutra (tira de 256 px em degradê) para os efeitos que leem a curva ou os tons do painel */
const IDENT = (() => {
  const c = new OffscreenCanvas(256, 1), x = c.getContext('2d'), img = x.createImageData(256, 1);
  for (let i = 0; i < 256; i++) img.data.set([i, i, i, 255], i * 4);
  x.putImageData(img, 0, 0);
  return c;
})();

/* controles: range (k, label, min, max, step, unit), choice (k, label, opts: [[valor, nome]]), toggle (k, label) */
const r = (k, label, min = 0, max = 100, step = 1, unit = '') => ({ type: 'range', k, label, min, max, step, unit });
const ch = (k, label, opts) => ({ type: 'choice', k, label, opts });
const tg = (k, label) => ({ type: 'toggle', k, label });
const UP = ch('up', 'Acende no', [['claro', 'Claro'], ['escuro', 'Escuro']]);
const TINTS = [['#c6ff00', 'Limão'], ['#33ff66', 'Verde'], ['#ffb000', 'Âmbar'], ['#4fd8ff', 'Ciano'], ['#e8eef5', 'Branco']];
const SYMS = [['#f5f5f5', 'Branco'], ['#c6ff00', 'Limão'], ['#ff3d9a', 'Rosa'], ['#4fd8ff', 'Ciano']];
const INKS = { preto: ['#111111', '#f2efe6'], branco: ['#f2efe6', '#0b0b0c'], limao: ['#c6ff00', '#0b0b0c'], violeta: ['#8b5cf6', '#f2efe6'] };
const names = (o) => Object.keys(o).map((k) => [k, k]);

export const EFFECTS = {
  tubo: {
    name: 'Tubo', desc: 'TV de tubo: linhas, máscara e brilho', fx: TUBO, big: true, sw: ['#141820', '#5a7fa8', '#e8eef5'],
    controls: [ch('color', 'Cor', [['original', 'Original'], ['fosforo', 'Fósforo']]), ch('tint', 'Fósforo', TINTS), ch('mask', 'Máscara', MASKS.map((m) => [m, m])),
      r('lines', 'Linhas', 120, 480, 10), r('curve', 'Curva'), r('glow', 'Brilho'), r('react', 'Reação'), r('noise', 'Ruído'), tg('invert', 'Inverter')],
    defaults: { color: 'original', tint: '#c6ff00', mask: 'grade', lines: 240, curve: 35, glow: 45, react: 60, noise: 15, invert: false },
    presets: { trinitron: ['trinitron', PRESETS.trinitron], fosforo: ['monitor de fósforo', PRESETS.fosforo], quarto: ['tv de quarto', PRESETS.quarto] },
    build: (p) => ({ ...p }),
  },
  crt: {
    name: 'CRT', desc: 'Monitor com os pixels à mostra', fx: CRT, big: true, sw: CRT_COLORS.ciano,
    controls: [ch('pattern', 'Pixel', CRT_PATTERNS.map((m) => [m, m])), ch('color', 'Cor', Object.entries(CRT_COLOR_NAMES)),
      r('rows', 'Pixels', 40, 300, 5), r('glow', 'Brilho'), r('shift', 'RGB'), r('wave', 'Onda'), r('glitch', 'Falha'), r('bend', 'Curva'), tg('invert', 'Inverter')],
    defaults: { ...CRT_PRESETS.matriz, invert: false },
    presets: { matriz: ['matriz de pontos', CRT_PRESETS.matriz], tv: ['tv antiga', CRT_PRESETS.tv], neon: ['neon de linhas', CRT_PRESETS.neon] },
    build: (p) => ({ ...p, lut: IDENT }),
  },
  vhs: {
    name: 'VHS', desc: 'Fita gasta: distorção, ruído, cor vazando', fx: VHS, sw: ['#2a1a3a', '#c43a6a', '#f0c8a0'],
    controls: [r('warp', 'Distorção'), r('noise', 'Ruído'), r('bleed', 'Vazamento'), r('track', 'Desalinho')],
    defaults: { ...VHS_PRESETS.locadora },
    presets: { locadora: ['locadora', VHS_PRESETS.locadora], gravada: ['gravada da tv', VHS_PRESETS.gravada], limpa: ['fita quase limpa', VHS_PRESETS.limpa] },
    build: (p) => ({ ...p }),
  },
  neon: {
    name: 'Neon', desc: 'Pontilhado colorido com luz na borda', fx: NEON, sw: PALETTES.rosa,
    controls: [ch('pal', 'Paleta', names(PALETTES)), r('px', 'Pixel', 2, 16, 1, ' px'), r('angle', 'Luz', 0, 360, 5, '°'), r('force', 'Força da luz'),
      ch('pattern', 'Pontilhado', [['bayer', 'Grade'], ['ruido', 'Ruído']]), UP, r('expo', 'Exposição', -100, 100)],
    defaults: { pal: 'rosa', px: 3, angle: 135, force: 85, pattern: 'bayer', up: 'claro', expo: 0 },
    presets: { rosa: ['neon rosa', { pal: 'rosa' }], gelo: ['neon gelo', { pal: 'gelo' }], acido: ['neon ácido', { pal: 'acido' }], fogo: ['neon fogo', { pal: 'fogo' }] },
    build: (p) => {
      const a = p.angle * Math.PI / 180, f = p.force / 100;
      return { pal: PALETTES[p.pal] || PALETTES.rosa, px: p.px, light: { x: Math.cos(a) * f, y: Math.sin(a) * f }, pattern: p.pattern, up: p.up, expo: p.expo, curve: IDENT, orig: false, clear: false, lo: 8, hi: 247 };
    },
  },
  termico: {
    name: 'Térmico', desc: 'Mapa de calor de câmera térmica', fx: TERMICO, sw: THERMAL.classico,
    controls: [ch('ramp', 'Paleta', Object.entries(THERMAL_NAMES)), r('blur', 'Difusão'), r('bands', 'Faixas', 0, 12), r('noise', 'Ruído'), r('expo', 'Exposição', -100, 100), UP],
    defaults: { ramp: 'classico', blur: 45, bands: 0, noise: 20, expo: 0, up: 'claro' },
    presets: { classico: ['câmera térmica', { ramp: 'classico' }], radioativo: ['radioativo', { ramp: 'radioativo' }], noturno: ['visão noturna', { ramp: 'noturno' }], ferro: ['ferro', { ramp: 'ferro' }] },
    build: (p) => ({ ...p, lo: 8, hi: 247, ramp: thermalRamp(p.ramp), curve: IDENT, trail: { on: false } }),
  },
  glifos: {
    name: 'Glifos', desc: 'Quadradinhos com números ou símbolos', fx: GLIFOS, sw: ['#ececec', '#111111', '#f5f5f5'],
    controls: [ch('set', 'Símbolos', [['numeros', '0–9'], ['binario', '01'], ['hex', 'Hex'], ['sinais', '#$%&']]), ch('sym', 'Cor', SYMS),
      r('cell', 'Célula', 6, 40, 1, ' px'), r('squares', 'Cheios'), r('loose', 'Soltos'), r('round', 'Canto', 0, 50), r('rate', 'Troca'),
      ch('pick', 'Símbolo', [['sorteio', 'Sorteado'], ['tom', 'Pelo tom']]), ch('up', 'Aparece no', [['escuro', 'Escuro'], ['claro', 'Claro']])],
    defaults: { set: 'numeros', sym: '#f5f5f5', cell: 14, squares: 45, loose: 35, round: 22, rate: 30, pick: 'sorteio', up: 'escuro' },
    presets: { numeros: ['números', { set: 'numeros' }], binario: ['binário', { set: 'binario', sym: '#c6ff00' }] },
    build: (p) => {
      const glyphs = cleanGlyphs(GLYPH_SETS[p.set] || GLYPH_SETS.numeros);
      return { ...p, glyphs, atlas: glyphAtlas(glyphs), cols: ['#ececec', '#111111', p.sym], curve: IDENT, orig: false, lo: 8, hi: 247, clear: false };
    },
  },
  reticula: {
    name: 'Retícula', desc: 'Halftone: pontos ou linhas de impressão', fx: HALFTONE_GPU, sw: ['#f2efe6', '#111111', '#f2efe6'],
    controls: [ch('shape', 'Forma', SHAPES.map((m) => [m, m])), ch('mode', 'Tinta', [['tinta', 'Uma cor'], ['imagem', 'Da imagem'], ['cmyk', 'CMYK']]), ch('ink', 'Cores', [['preto', 'Preto'], ['branco', 'Branco'], ['limao', 'Limão'], ['violeta', 'Violeta']]),
      r('cell', 'Célula', 4, 40, 1, ' px'), r('angle', 'Ângulo', 0, 90, 1, '°'), r('merge', 'Fundir'), r('jitter', 'Irregular')],
    defaults: { ...HT_PRESETS.jornal, mode: 'tinta', ink: 'preto' },
    presets: { jornal: ['jornal', HT_PRESETS.jornal], pop: ['pop', HT_PRESETS.pop], gota: ['gotas', HT_PRESETS.gota], gravura: ['gravura', HT_PRESETS.gravura] },
    /* imgW (largura da fonte) entra na hora do desenho */
    build: (p) => ({ ...p, grain: 0, cmyk: p.mode === 'cmyk', fromImage: p.mode === 'imagem', ink: INKS[p.ink][0], paper: INKS[p.ink][1], clear: false, tone: IDENT }),
  },
};

/* o pack de looks: as predefinições de todos os efeitos, numa lista só */
export const LOOKS = Object.entries(EFFECTS).flatMap(([id, e]) => Object.entries(e.presets).map(([k, [name, p]]) => ({ id: `${id}-${k}`, fx: id, name, p, sw: swatchOf(id, p) })));
function swatchOf(id, p) {
  if (id === 'neon') return PALETTES[p.pal];
  if (id === 'termico') return THERMAL[p.ramp];
  if (id === 'crt') return CRT_COLORS[p.color] || ['#222', '#888', '#eee'];
  if (id === 'tubo') return p.color === 'fosforo' ? ['#031203', p.tint, '#ffffff'] : EFFECTS.tubo.sw;
  if (id === 'glifos') return ['#ececec', '#111111', p.sym || '#f5f5f5'];
  return EFFECTS[id].sw;
}
export const lookById = (id) => LOOKS.find((l) => l.id === id) || null;

/* efeito novo num clipe: os padrões do efeito, por cima a predefinição */
export const makeFx = (id, preset = {}, look = null) => ({ id, p: { ...EFFECTS[id].defaults, ...preset }, look });
export const fxLabel = (fx) => (!fx ? 'sem efeito' : fx.look ? lookById(fx.look)?.name || EFFECTS[fx.id].name : EFFECTS[fx.id].name);

/* objeto de ajustes do shader, guardado por efeito + ajustes (montar tiras e atlas custa) */
const cache = new Map();
export function settings(fx) {
  const key = fx.id + JSON.stringify(fx.p);
  let s = cache.get(key);
  if (!s) {
    s = EFFECTS[fx.id].build(fx.p);
    cache.set(key, s);
    if (cache.size > 64) cache.delete(cache.keys().next().value);
  }
  return s;
}
