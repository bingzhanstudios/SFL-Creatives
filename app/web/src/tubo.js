// tubo.js — efeito de TV de tubo (CRT) para vídeo e imagem, em WebGL2 (gl.js): roda por quadro na GPU.
// Feito do zero, seguindo a física de um tubo:
//   · o vídeo é lido em "linhas" (resolução virtual) pelas mipmaps;
//   · cada linha é um feixe gaussiano que ENGORDA onde a imagem é clara (as linhas somem
//     no branco e marcam no escuro) — é aqui que o efeito reage ao vídeo;
//   · a tela "respira": cenas claras incham a imagem, como na alta-tensão de um tubo real;
//   · halo (halation) vaza das luzes fortes; máscara de fósforo, curvatura e vinheta por cima.
// Só o shader e os uniforms; quem desenha é o Gpu de gl.js.
import { hex01 } from './gl.js';

export const MASKS = ['grade', 'sombra', 'fenda', 'linhas'];

/* predefinições sugeridas (valores de 0 a 100, exceto linhas) */
export const PRESETS = {
  trinitron: { color: 'original', mask: 'grade', lines: 300, curve: 20, glow: 40, react: 50, noise: 6 },
  fosforo: { color: 'fosforo', tint: '#c6ff00', mask: 'linhas', lines: 220, curve: 45, glow: 70, react: 75, noise: 18 },
  quarto: { color: 'original', mask: 'sombra', lines: 200, curve: 60, glow: 55, react: 60, noise: 45 },
};

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;                     // tamanho da saída em px
uniform float uLines, uLod;            // linhas do tubo e a mipmap que corresponde a elas
uniform float uCurve, uGlow, uReact, uNoise, uTime;
uniform float uInvert, uMono, uMask;
uniform vec3 uTint;
in vec2 vUv; out vec4 o;

float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

/* lê o vídeo já invertido/tingido e em luz linear (gama 2,2) */
vec3 fetch(vec2 uv, float lod){
  vec3 c = textureLod(uSrc, uv, lod).rgb;
  c = mix(c, 1.0 - c, uInvert);
  c = mix(c, luma(c) * uTint, uMono);
  return pow(c, vec3(2.2));
}

/* um feixe: gaussiana cuja largura cresce com o brilho, com energia mais ou menos constante */
vec3 beam(vec3 c, float d){
  vec3 w = mix(vec3(0.22), mix(vec3(0.16), vec3(0.50), sqrt(c)), uReact);   // σ em linhas: fino no escuro, largo no claro
  return c * exp(-0.5 * (d * d) / (w * w)) * (0.42 / w);
}

/* máscara de fósforo em px da saída; o passo acompanha a altura da linha */
vec3 mask(vec2 px){
  float lineH = uRes.y / uLines, stripe = max(1.0, lineH / 3.0), lo = 0.3;
  if (uMask > 2.5) return vec3(1.0);                                   // linhas: sem máscara
  float col = px.x / stripe;
  if (uMask > 1.5) {                                                   // fenda: colunas com cortes alternados
    if (fract(px.y / (lineH * 2.0) + mod(floor(col / 3.0), 2.0) * 0.5) < 0.12) return vec3(lo * 0.6);
  } else if (uMask > 0.5) {                                            // sombra: tríades deslocadas por linha
    col += mod(floor(px.y / lineH), 2.0) * 1.5;
  }
  vec3 m = vec3(lo);
  float i = mod(floor(col), 3.0);
  if (i < 0.5) m.r = 1.0; else if (i < 1.5) m.g = 1.0; else m.b = 1.0;
  return m;
}

void main(){
  float avg = luma(pow(textureLod(uSrc, vec2(0.5), 20.0).rgb, vec3(2.2)));   // brilho médio do quadro

  /* curvatura + respiração */
  vec2 c = vUv * 2.0 - 1.0;
  c *= 1.0 + uCurve * 0.12 * (c.yx * c.yx);
  c *= 1.0 - uReact * 0.035 * (avg - 0.25);
  vec2 uv = c * 0.5 + 0.5;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.004 + uCurve * 0.01), uv) * smoothstep(vec2(0.0), vec2(0.004 + uCurve * 0.01), 1.0 - uv);
  float inside = edge.x * edge.y;
  if (inside <= 0.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }

  /* linha atual, com tremida horizontal do ruído */
  float line = uv.y * uLines;
  float jitter = (hash(vec2(floor(line), floor(uTime * 30.0))) - 0.5) * uNoise * 0.0025;
  uv.x += jitter;

  /* dois feixes mais próximos (acima e abaixo); R e B levemente fora de convergência */
  float c0 = floor(line - 0.5) + 0.5, c1 = c0 + 1.0, conv = 0.35 / uLines;
  vec3 s0 = vec3(fetch(vec2(uv.x - conv, c0 / uLines), uLod).r, fetch(vec2(uv.x, c0 / uLines), uLod).g, fetch(vec2(uv.x + conv, c0 / uLines), uLod).b);
  vec3 s1 = vec3(fetch(vec2(uv.x - conv, c1 / uLines), uLod).r, fetch(vec2(uv.x, c1 / uLines), uLod).g, fetch(vec2(uv.x + conv, c1 / uLines), uLod).b);
  vec3 col = beam(s0, line - c0) + beam(s1, c1 - line);

  col *= mask(gl_FragCoord.xy) * mix(1.0, 1.7, step(uMask, 2.5));   // compensa o escurecimento da máscara

  /* halo: luz que vaza das partes claras (mipmaps baixas) */
  vec3 halo = fetch(uv, uLod + 2.5) * 0.6 + fetch(uv, uLod + 4.5) * 0.4;
  col += halo * uGlow * 0.4 * (0.35 + 0.65 * uReact * smoothstep(0.1, 0.7, avg + 0.2));

  /* estática e barra de interferência rolando */
  float bar = exp(-pow((fract(uv.y - uTime * 0.11) - 0.5) * 7.0, 2.0));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * uNoise * 0.18;
  col *= 1.0 + bar * uNoise * 0.18;

  /* vinheta */
  col *= mix(1.0, 1.0 - 0.45 * dot(c * 0.7, c * 0.7), uCurve);

  o = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)) * inside, 1.0);
}`;

/* s: ajustes do tubo; srcH: altura real da fonte (escolhe a mipmap das linhas); t: segundos */
export const TUBO = {
  frag: FRAG,
  uniforms: (s, { w, h, srcH, t }) => ({
    uRes: [w, h], uLines: s.lines, uLod: Math.max(0, Math.log2(srcH / s.lines)),
    uCurve: s.curve / 100, uGlow: s.glow / 100, uReact: s.react / 100, uNoise: s.noise / 100, uTime: t,
    uInvert: s.invert ? 1 : 0, uMono: s.color === 'fosforo' ? 1 : 0, uMask: MASKS.indexOf(s.mask), uTint: hex01(s.tint),
  }),
};
