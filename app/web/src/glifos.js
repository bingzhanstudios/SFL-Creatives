// glifos.js — a imagem vira quadradinhos com números ou símbolos, para foto e vídeo, em WebGL2 (gl.js).
// Para cada célula de `cell` pixels da fonte:
//   1. presença: tom médio da célula (níveis automáticos), contado no escuro ou no claro;
//   2. muita presença → quadrado cheio, de canto arredondado, com um símbolo vazado dentro;
//      presença média → símbolo solto, sem quadrado, em sequências curtas (2345, 6789…);
//      pouca → fundo. Um sorteio fixo por célula mexe um pouco nos limites, então a borda
//      da forma sai com quadrados soltos, orgânica;
//   3. o símbolo é sorteado da lista do usuário (e troca com o tempo, se pedido) ou escolhido
//      pelo tom (como ascii: do mais cheio ao mais vazio, na ordem digitada).
// Os símbolos vêm de um atlas: uma tira com cada símbolo desenhado num quadrado de 64 px.
import { hex01 } from './gl.js';

export const GLYPH_SETS = { numeros: '0123456789', binario: '01', hex: '0123456789ABCDEF', sinais: '#$%&@*+=?!' };
const MAX = 40, SIDE = 64;

/* fica só o que dá para desenhar: sem espaços, sem emoji (colorido, não vira máscara), sem repetidos */
export function cleanGlyphs(text) {
  const out = [];
  for (const ch of text || '') {
    if (/\s/.test(ch) || /\p{Extended_Pictographic}|\p{M}|[‍️]/u.test(ch) || out.includes(ch)) continue;
    out.push(ch);
    if (out.length >= MAX) break;
  }
  return out.length ? out : ['0'];
}

/* atlas: tira N×64 px com os símbolos em branco sobre transparente (guardado por lista) */
let cache = { key: '', canvas: null };
export function glyphAtlas(glyphs) {
  const key = glyphs.join('');
  if (cache.key === key) return cache.canvas;
  const c = new OffscreenCanvas(SIDE * glyphs.length, SIDE), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `700 ${SIDE * 0.78}px "Space Mono", ui-monospace, monospace`;
  glyphs.forEach((g, i) => {
    const w = x.measureText(g).width, k = Math.min(1, SIDE * 0.86 / Math.max(1, w));   /* símbolo largo encolhe para caber */
    x.save(); x.translate(SIDE * (i + 0.5), SIDE * 0.53); x.scale(k, k); x.fillText(g, 0, 0); x.restore();
  });
  cache = { key, canvas: c };
  return c;
}
export const resetAtlas = () => { cache = { key: '', canvas: null }; };

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uAtlas, uCurve;
uniform vec2 uRes;
uniform float uCell, uLod, uLo, uHi, uDark, uSquares, uLoose, uRound, uRate, uTime, uN, uByTone, uClear, uOrig;
uniform vec3 uBg, uInk, uSym;
in vec2 vUv; out vec4 o;

float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

/* símbolo idx na posição local (0–1 na célula), ocupando "size" da célula */
float glyph(vec2 local, float idx, float size){
  vec2 g = (local - 0.5) / size + 0.5;
  if (any(lessThan(g, vec2(0.0))) || any(greaterThan(g, vec2(1.0)))) return 0.0;
  return texture(uAtlas, vec2((idx + g.x) / uN, g.y)).a;
}

void main(){
  vec2 cell = floor(gl_FragCoord.xy / uCell), local = fract(gl_FragCoord.xy / uCell);
  vec4 c = textureLod(uSrc, (cell + 0.5) * uCell / uRes, uLod);
  float t = clamp((luma(c.rgb * c.a + (1.0 - c.a)) - uLo) / max(uHi - uLo, 0.004), 0.0, 1.0);
  t = texture(uCurve, vec2(t * 0.99609 + 0.00195, 0.5)).r;
  float p = mix(t, 1.0 - t, uDark);                                   // presença: 1 = cheio
  float edge = (hash(cell * 1.7 + 3.1) - 0.5) * 0.2;
  float sqTh = 1.0 - uSquares, loTh = sqTh - uLoose * 0.6;
  bool sq = uSquares > 0.0 && p + edge > sqTh;
  float run = floor(cell.x / 4.0);
  bool lo = !sq && uLoose > 0.0 && p + edge > loTh && hash(vec2(run, cell.y) + 7.0) < 0.6;

  /* qual símbolo: pelo tom, ou sorteado (trocando com o tempo, cada célula no seu ritmo) */
  float slot = floor(uTime * uRate * 8.0 + hash(cell) * 9.0);
  float idx = uByTone > 0.5 ? floor(clamp(1.0 - p, 0.0, 0.999) * uN) : floor(hash(cell + slot * 0.137) * uN);
  if (lo && uByTone < 0.5) idx = mod(floor(hash(vec2(run, cell.y) + slot * 0.29) * uN) + mod(cell.x, 4.0), uN);   // sequências: 2345

  vec3 ink = mix(uInk, c.rgb * c.a + (1.0 - c.a), uOrig);              // cor da imagem: quadrado na cor da célula
  vec3 col = uBg; float a = 1.0 - uClear;
  if (sq) {
    float gap = 0.07, r = uRound * (0.5 - gap);
    vec2 q = abs(local - 0.5) - (0.5 - gap - r);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r, box = 1.0 - smoothstep(-1.0 / uCell, 1.0 / uCell, d);
    float g = glyph(local, idx, 0.62) * box;
    col = mix(mix(uBg, ink, box), uSym, g);
    a = max(a, box);
  } else if (lo) {
    float g = glyph(local, idx, 0.85);
    col = mix(uBg, ink, g);
    a = max(a, g);
  }
  o = vec4(col * a, a);
}`;

/* s: { cell, squares, loose, round, rate (0–100, menos cell e round 0–50), glyphs, cols: [fundo, quadrado, símbolo],
   pick ('sorteio'|'tom'), up ('escuro'|'claro'), lo, hi (0–255), clear, atlas } */
export const GLIFOS = {
  frag: FRAG,
  uniforms: (s, { w, h, srcW, t }) => ({
    uRes: [w, h], uCell: Math.max(3, s.cell * w / srcW), uLod: Math.max(0, Math.log2(s.cell)),
    uLo: s.lo / 255, uHi: s.hi / 255, uDark: s.up === 'escuro' ? 1 : 0,
    uSquares: s.squares / 100, uLoose: s.loose / 100, uRound: s.round / 50, uRate: s.rate / 100, uTime: t,
    uN: s.glyphs.length, uByTone: s.pick === 'tom' ? 1 : 0, uClear: s.clear ? 1 : 0, uOrig: s.orig ? 1 : 0,
    uBg: hex01(s.cols[0]), uInk: hex01(s.cols[1]), uSym: hex01(s.cols[2]),
  }),
  textures: (s) => ({ uAtlas: s.atlas, uCurve: s.curve }),
};
