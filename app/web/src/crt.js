// crt.js — tela de monitor estilizada, com os pixels à mostra, para imagem, texto e vídeo (WebGL2, gl.js).
// O tubo (tubo.js) imita a física de uma TV; o crt é o visual "display": cada célula da tela vira um
// pixel de verdade, com forma (ponto, quadrado, listras RGB ou linha contínua), e a cor vem de um
// mapa de degradê (como os gradient maps dos pacotes de CRT). Para cada pixel da saída:
//   1. curvatura em barril e cantos arredondados (fora da tela: preto);
//   2. onda (a imagem ondula na horizontal) e falha (faixas que escorregam de lado);
//   3. célula: a imagem é lida no centro dela (pixelada) — na linha, só na horizontal;
//      o RGB separado lê vermelho e azul um pouco para os lados;
//   4. cor: luminância no mapa de três cores (sombra, meio, luz) ou a cor original;
//   5. forma do pixel; na linha, o feixe engorda onde é claro;
//   6. brilho: mipmaps baixas somadas, na mesma cor, por cima de tudo.
import { hex01 } from './gl.js';

export const CRT_PATTERNS = ['pontos', 'grade', 'listras', 'linhas'];
export const CRT_COLORS = {
  ciano: ['#02090b', '#0fb3c4', '#e9ffff'],
  azul: ['#01040d', '#1f7fe0', '#e8f6ff'],
  fosforo: ['#010801', '#29d14a', '#e6ffe0'],
  ambar: ['#0a0400', '#ff9a1a', '#fff1d0'],
  rosa: ['#0a0207', '#ff3d9a', '#ffe6f4'],
  original: null,
};
export const CRT_COLOR_NAMES = { ciano: 'ciano', azul: 'azul', fosforo: 'fósforo', ambar: 'âmbar', rosa: 'rosa', original: 'cor original' };
export const CRT_PRESETS = {
  matriz: { pattern: 'pontos', color: 'azul', rows: 110, glow: 55, shift: 25, wave: 25, glitch: 15, bend: 20 },
  tv: { pattern: 'listras', color: 'ciano', rows: 90, glow: 35, shift: 15, wave: 0, glitch: 0, bend: 70 },
  neon: { pattern: 'linhas', color: 'ciano', rows: 140, glow: 80, shift: 20, wave: 60, glitch: 5, bend: 0 },
};

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uCurve;
uniform vec2 uRes;
uniform float uRows, uLod, uGlow, uShift, uWave, uGlitch, uBend, uTime, uInvert, uOrig, uPat;
uniform vec3 uC0, uC1, uC2;
in vec2 vUv; out vec4 o;

float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 src(vec2 uv, float lod){ vec4 c = textureLod(uSrc, uv, lod); vec3 v = c.rgb * c.a + (1.0 - c.a); return mix(v, 1.0 - v, uInvert); }
float tone(float l){ return texture(uCurve, vec2(l * 0.99609 + 0.00195, 0.5)).r; }
/* cor final de um ponto: mapa de três cores, ou a original (com a curva aplicada no brilho) */
vec3 paint(vec3 c){
  float l = tone(luma(c));
  if (uOrig > 0.5) return c * (l / max(luma(c), 0.001));
  return l < 0.5 ? mix(uC0, uC1, l * 2.0) : mix(uC1, uC2, l * 2.0 - 1.0);
}

void main(){
  /* 1. curvatura e cantos */
  vec2 c = vUv * 2.0 - 1.0;
  c *= 1.0 + uBend * 0.18 * (c.yx * c.yx);
  vec2 uv = c * 0.5 + 0.5;
  vec2 q = abs(c) - (1.0 - uBend * 0.12);
  float corner = uBend * 0.12 + 0.002;
  float screen = 1.0 - smoothstep(-0.004, 0.004, length(max(q + corner, 0.0)) - corner);
  if (screen <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }

  /* 2. onda e falha */
  uv.x += sin(uv.y * 38.0 + uTime * 2.2) * 0.004 * uWave + sin(uv.y * 7.0 - uTime) * 0.006 * uWave;
  float band = floor(uv.y * 26.0), slot = floor(uTime * 6.0);
  if (hash(vec2(band, slot)) < uGlitch * 0.25) uv.x += (hash(vec2(band, slot + 3.0)) - 0.5) * 0.06 * uGlitch;

  /* 3. célula (quadrada, pela altura); na linha, contínua na vertical */
  float cs = uRes.y / uRows;
  vec2 p = uv * uRes, cell = floor(p / cs), local = fract(p / cs);
  vec2 at = (cell + 0.5) * cs / uRes;
  if (uPat > 2.5) at.y = uv.y;
  float sh = uShift * 0.6 * cs / uRes.x;
  vec3 s = vec3(src(at + vec2(sh, 0.0), uLod).r, src(at, uLod).g, src(at - vec2(sh, 0.0), uLod).b);
  vec3 col = paint(s);
  float bright = luma(col);

  /* 5. forma do pixel */
  vec3 m;
  if (uPat < 0.5) {                                   // pontos: círculo que cresce um pouco no claro
    float r = 0.34 + 0.12 * bright;
    m = vec3(1.0 - smoothstep(r - 0.08, r + 0.04, length(local - 0.5)));
  } else if (uPat < 1.5) {                            // grade: quadrado com fresta
    vec2 d = abs(local - 0.5);
    m = vec3((1.0 - smoothstep(0.36, 0.44, d.x)) * (1.0 - smoothstep(0.36, 0.44, d.y)));
  } else if (uPat < 2.5) {                            // listras: três subpixels R, G, B
    float sx = local.x * 3.0, i = floor(sx), e = 1.0 - smoothstep(0.32, 0.48, abs(fract(sx) - 0.5));
    m = vec3(0.18) + vec3(i < 0.5 ? 1.0 : 0.0, (i > 0.5 && i < 1.5) ? 1.0 : 0.0, i > 1.5 ? 1.0 : 0.0) * e * 2.4;
    m *= 1.0 - smoothstep(0.42, 0.5, abs(local.y - 0.5)) * 0.35;
  } else {                                            // linhas: feixe vertical que engorda no claro
    float w = 0.12 + 0.32 * bright;
    m = vec3(1.0 - smoothstep(w - 0.06, w + 0.06, abs(local.x - 0.5)));
  }
  col *= m * 1.25;

  /* 6. brilho, na mesma cor do mapa */
  vec3 g = paint(src(uv, uLod + 2.0)) * 0.5 + paint(src(uv, uLod + 3.5)) * 0.3 + paint(src(uv, uLod + 5.0)) * 0.2;
  col += g * uGlow * 0.9 * smoothstep(0.08, 0.7, luma(g));
  col *= 1.0 - 0.35 * dot(c * 0.7, c * 0.7) * (0.4 + uBend);   // vinheta
  o = vec4(clamp(col, 0.0, 1.0) * screen, 1.0);
}`;

/* s: { pattern, color, rows (40–300), glow, shift, wave, glitch, bend (0–100), invert, lut (curva do painel) } */
export const CRT = {
  frag: FRAG,
  uniforms: (s, { w, h, srcH, t }) => {
    const cols = s.color in CRT_COLORS ? CRT_COLORS[s.color] : CRT_COLORS.ciano;   /* original = null: cor da imagem */
    return {
      uRes: [w, h], uRows: s.rows, uLod: Math.max(0, Math.log2(srcH / s.rows)),
      uGlow: s.glow / 100, uShift: s.shift / 100, uWave: s.wave / 100, uGlitch: s.glitch / 100, uBend: s.bend / 100, uTime: t,
      uInvert: s.invert ? 1 : 0, uOrig: cols ? 0 : 1, uPat: CRT_PATTERNS.indexOf(s.pattern),
      uC0: hex01((cols || CRT_COLORS.ciano)[0]), uC1: hex01((cols || CRT_COLORS.ciano)[1]), uC2: hex01((cols || CRT_COLORS.ciano)[2]),
    };
  },
  textures: (s) => ({ uCurve: s.lut }),
};
