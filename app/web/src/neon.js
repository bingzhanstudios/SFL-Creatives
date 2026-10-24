// neon.js — pontilhado colorido com luz na borda, para foto e vídeo, em WebGL2 (gl.js).
// Para cada célula de `px` pixels da fonte:
//   1. tom: luminância média da célula (mipmap), esticada pelos níveis automáticos (lo–hi)
//      e, se pedido, invertida (acende no escuro); a exposição empurra tudo para cima ou para baixo;
//   2. paleta: o tom cai entre duas das quatro cores (fundo → sombra → cor → luz), e o pontilhado
//      (bayer 8×8 fixo, ou ruído que muda a cada quadro) decide qual das duas a célula ganha;
//   3. borda: o gradiente do tom aponta para o claro; onde a borda encara a luz (direção do disco),
//      a célula ganha a quinta cor, também pontilhada. É o brilho ciano da referência.
// Fundo transparente: as células que ficaram com a cor de fundo saem com alfa 0.
import { hex01 } from './gl.js';

export const PALETTES = {
  rosa: ['#0e0e0e', '#5c0f3e', '#ff2d6f', '#ffc4d8', '#8ff7e6'],
  acido: ['#0e0e0e', '#2c4600', '#c6ff00', '#f3ffd1', '#ff4fd8'],
  gelo: ['#080d17', '#14386b', '#3fa9ff', '#e4f5ff', '#ffe14d'],
  fogo: ['#120806', '#6b1300', '#ff5a1f', '#ffe0a0', '#6fe3ff'],
};
export const PATTERNS = ['bayer', 'ruido'];
export const STOPS = ['fundo', 'sombra', 'cor', 'luz', 'borda'];

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uCurve;      // uCurve: curva do painel (256 × 1)
uniform vec2 uRes;                 // tamanho da saída em px
uniform float uCell, uLod;         // célula em px da saída e a mipmap que corresponde a ela
uniform float uLo, uHi, uExpo, uDark, uNoise, uTime, uClear, uOrig;
uniform vec2 uLight;               // de onde vem a luz (y para cima) × força
uniform vec3 uPal[5];              // fundo, sombra, cor, luz, borda
in vec2 vUv; out vec4 o;

float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/* matriz de bayer montada de 2×2 em 2×2 */
float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5 * a) * 0.25 + bayer2(a); }

/* tom de 0 a 1 num ponto (transparente conta como branco) */
float tone(vec2 uv){
  vec4 c = textureLod(uSrc, uv, uLod);
  float l = luma(c.rgb * c.a + (1.0 - c.a));
  l = clamp((l - uLo) / max(uHi - uLo, 0.004), 0.0, 1.0);
  l = texture(uCurve, vec2(l * 0.99609 + 0.00195, 0.5)).r;
  return clamp(mix(l, 1.0 - l, uDark) + uExpo, 0.0, 1.0);
}

void main(){
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  vec2 uv = (cell + 0.5) * uCell / uRes, d = 1.5 * uCell / uRes;   // passo do gradiente: a borda fica com 2 a 3 células
  float t = tone(uv);
  vec2 g = vec2(tone(uv + vec2(d.x, 0.0)) - tone(uv - vec2(d.x, 0.0)),
                tone(uv + vec2(0.0, d.y)) - tone(uv - vec2(0.0, d.y)));

  float th = uNoise > 0.5 ? hash(cell + floor(uTime * 12.0) * 7.31) : bayer8(cell) + 0.5 / 64.0;
  float x = t * 3.0, i = min(floor(x), 2.0);
  int k = int(i) + (x - i > th ? 1 : 0);

  /* borda: -g é a normal para fora; acende onde ela encara a luz, só dentro da forma */
  float rim = clamp(dot(-g, uLight) * 2.5, 0.0, 1.0) * smoothstep(0.06, 0.3, t);
  if (rim > fract(th + 0.5)) k = 4;

  /* cor da imagem: no lugar da paleta, a cor da célula em 4 níveis por canal, com o mesmo pontilhado */
  vec3 col = uPal[k];
  if (uOrig > 0.5 && k > 0 && k < 4) { vec4 sc = textureLod(uSrc, uv, uLod); col = floor((sc.rgb * sc.a + (1.0 - sc.a)) * 3.0 + th) / 3.0; }
  float a = (uClear > 0.5 && k == 0) ? 0.0 : 1.0;
  o = vec4(col * a, a);
}`;

/* s: { pal[5], px, light: {x, y} (tela, -1–1), pattern, up, expo (-50–50), lo, hi (0–255), clear } */
export const NEON = {
  frag: FRAG,
  uniforms: (s, { w, h, srcW, t }) => {
    const cell = Math.max(1, s.px * w / srcW);
    return {
      uRes: [w, h], uCell: cell, uLod: Math.max(0, Math.log2(s.px)),
      uLo: s.lo / 255, uHi: s.hi / 255, uExpo: s.expo / 100, uDark: s.up === 'escuro' ? 1 : 0,
      uNoise: s.pattern === 'ruido' ? 1 : 0, uTime: t, uClear: s.clear ? 1 : 0,
      uLight: [s.light.x, -s.light.y], uPal: s.pal.flatMap(hex01), uOrig: s.orig ? 1 : 0,
    };
  },
  textures: (s) => ({ uCurve: s.curve }),
};

/* miniatura do menu, sem GPU: só paleta e bayer (a mesma conta do shader), sem a borda. lum: Uint8Array w×h → ImageData */
const b2 = (x, y) => { x = Math.floor(x); y = Math.floor(y); return (x * 0.5 + y * y * 0.75) % 1; };
const b4 = (x, y) => b2(x / 2, y / 2) * 0.25 + b2(x, y);
const BAYER = Array.from({ length: 64 }, (_, n) => b4((n % 8) / 2, (n >> 3) / 2) * 0.25 + b2(n % 8, n >> 3) + 0.5 / 64);
export function neonThumb(lum, w, h, pal, out) {
  const cols = pal.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))), d = out.data;
  for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) {
    const v = lum[n] / 255 * 3, i = Math.min(2, Math.floor(v)), k = i + (v - i > BAYER[(y % 8) * 8 + (x % 8)] ? 1 : 0);
    d.set([...cols[k], 255], n * 4);
  }
  return out;
}
