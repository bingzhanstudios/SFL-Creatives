// halftone-gpu.js — o halftone desenhado na GPU, para a prévia e o PNG (o SVG continua em halftone.js).
// Mesma lógica do desenho vetorial, mas pensada ao contrário: em vez de percorrer os pontos e desenhar
// cada um (o custo cresce com a quantidade de pontos), cada pixel da tela descobre em que célula da
// grade inclinada está e testa se cai dentro do ponto dela ou de um vizinho (o custo depende só dos
// pixels da tela). É o jeito dos editores como o Affinity: prévia na GPU, a cada quadro.
//   · cobertura da célula: cor média lida na mipmap do tamanho da célula, passada pelos tons (níveis +
//     curva, numa tira de 256 px); o tamanho do ponto usa as mesmas contas do vetor (área = cobertura);
//   · 3 × 3 vizinhos: ponto grande, irregular ou fundido pode invadir a célula ao lado;
//   · fundir: união suave das distâncias (smooth min), os pontos grudam em gotas;
//   · linha: a espessura vai de uma célula à outra ao longo da fileira, como as faixas do vetor;
//   · tinta única, cor da imagem (cor média da célula) ou cmyk (quatro retículas multiplicadas);
//   · grão: ruído fino por cima, só onde há desenho.
import { hex01 } from './gl.js';
import { SHAPES } from './halftone.js';

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uTone;
uniform vec2 uRes;
uniform float uCell, uLod, uAngle, uShape, uJitter, uMerge, uGrain, uMode, uClear;
uniform vec3 uInk, uPaper;
in vec2 vUv; out vec4 o;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float tone(float v){ return texture(uTone, vec2(v * 0.99609 + 0.00195, 0.5)).r; }
mat2 rot(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }

/* cor média (com transparência = branco) em volta de um ponto da imagem, em px de saída (y para baixo) */
vec3 avg(vec2 p){ vec4 c = textureLod(uSrc, vec2(p.x / uRes.x, 1.0 - p.y / uRes.y), uLod); return c.rgb * c.a + (1.0 - c.a); }
/* cobertura de uma tinta para a cor c: canal 0–2 = C, M, Y; 3 = K; -1 = tinta única pela luminância */
float cover(vec3 c, float ch){
  if (ch < 0.0) return 1.0 - tone(luma(c));
  vec3 t = vec3(tone(c.r), tone(c.g), tone(c.b));
  float k = 1.0 - max(t.r, max(t.g, t.b));
  if (ch > 2.5) return k;
  float v = ch < 0.5 ? t.r : ch < 1.5 ? t.g : t.b;
  return k > 0.999 ? 0.0 : (1.0 - v - k) / (1.0 - k);
}
/* meia medida do ponto, em células, para cobertura c (as mesmas contas de halftone.js) */
float dotSize(float c){
  if (uShape < 0.5) return sqrt(c / 3.14159) * (1.0 + 0.26 * c * c);
  if (uShape < 1.5) return sqrt(c) / 2.0;
  if (uShape < 2.5) return sqrt(c) * (1.0 + 0.41 * c * c) / 2.0;
  return c / 2.0;
}
float smin(float a, float b, float k){ if (k <= 0.0) return min(a, b); float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

/* uma retícula no ângulo ang: devolve (distância com sinal em células, e a cor do ponto mais perto) */
vec4 screenAt(vec2 p, float ang, float ch){
  vec2 c0 = uRes * 0.5, q = rot(-ang) * (p - c0) / uCell;     // q: posição na grade, em células
  if (uShape > 2.5) {                                        // linha: espessura interpolada ao longo da fileira
    float j = floor(q.y), u = q.x - 0.5, i = floor(u), t = u - i;
    vec2 a = c0 + rot(ang) * (vec2(i + 0.5, j + 0.5) * uCell), b = c0 + rot(ang) * (vec2(i + 1.5, j + 0.5) * uCell);
    vec3 ca = avg(a), cb = avg(b);
    float ka = cover(ca, ch), kb = cover(cb, ch);
    float h = mix(ka < 0.02 ? 0.0 : ka, kb < 0.02 ? 0.0 : kb, t) / 2.0;   // como no vetor: cobertura mínima some
    return vec4(abs(q.y - (j + 0.5)) - h, mix(ca, cb, t));
  }
  vec2 cell = floor(q);
  float best = 1e3; vec3 col = vec3(1.0);
  for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    vec2 ij = cell + vec2(float(dx), float(dy)), ctr = ij + 0.5;
    float r0 = 1.0;
    if (uJitter > 0.0) { ctr += (vec2(hash(ij + 1.3), hash(ij + 2.7)) - 0.5) * uJitter; r0 = 1.0 + (hash(ij + 4.1) - 0.5) * uJitter * 0.7; }
    vec3 cc = avg(c0 + rot(ang) * (ctr * uCell));
    float cv = cover(cc, ch);
    if (cv < 0.02) continue;
    float r = dotSize(cv) * r0 * (1.0 + uMerge * 0.2);
    vec2 d = q - ctr;
    float sd = uShape < 0.5 ? length(d) - r : uShape < 1.5 ? max(abs(d.x), abs(d.y)) - r : (abs(d.x) + abs(d.y)) * 0.7071 - r;
    if (sd < best) col = cc;
    best = smin(best, sd, uMerge * 0.35);
  }
  return vec4(best, col);
}
/* quanto de tinta no pixel (borda macia de 1 px de tela) */
float ink(float sd){ return clamp(0.5 - sd * uCell, 0.0, 1.0); }

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);     // px de saída, y para baixo (como o vetor)
  vec3 col; float a;
  if (uMode > 1.5) {                                          // cmyk: ciano −30°, magenta +30°, amarelo −45°, preto no ângulo
    vec3 inks[4] = vec3[4](vec3(0.0, 0.682, 0.937), vec3(0.925, 0.0, 0.549), vec3(1.0, 0.949, 0.0), vec3(0.11));
    float angs[4] = float[4](-0.5236, 0.5236, -0.7854, 0.0);
    col = vec3(1.0); a = 0.0;
    for (int i = 0; i < 4; i++) {
      float k = ink(screenAt(p, uAngle + angs[i], float(i)).x);
      col *= mix(vec3(1.0), inks[i], k); a = max(a, k);
    }
    col *= mix(vec3(1.0), uPaper, 1.0 - uClear);
    a = mix(1.0, a, uClear);
  } else {
    vec4 s = screenAt(p, uAngle, -1.0);
    a = ink(s.x);
    vec3 dotCol = uMode > 0.5 ? s.yzw : uInk;
    col = mix(uPaper, dotCol, a);
    if (uClear > 0.5) col = dotCol;
    a = mix(1.0, a, uClear);
  }
  col += (hash(gl_FragCoord.xy) - 0.5) * uGrain * 0.35;        // grão de papel
  o = vec4(clamp(col, 0.0, 1.0) * a, a);
}`;

/* s: { cell (px da imagem), angle, shape, jitter, merge, grain (0–100), cmyk, fromImage, ink, paper, clear,
   tone: tira de 256 px (níveis + curva), srcW: largura da imagem original (para converter a célula) } */
export const HALFTONE_GPU = {
  frag: FRAG,
  uniforms: (s, { w, h, srcW: texW }) => {
    const cellOut = Math.max(2, s.cell * w / s.imgW), cellTex = s.cell * texW / s.imgW;
    return {
      uRes: [w, h], uCell: cellOut, uLod: Math.max(0, Math.log2(cellTex)), uAngle: s.angle * Math.PI / 180,
      uShape: SHAPES.indexOf(s.shape), uJitter: s.jitter / 100, uMerge: s.merge / 100, uGrain: s.grain / 100,
      uMode: s.cmyk ? 2 : s.fromImage ? 1 : 0, uClear: s.clear ? 1 : 0, uInk: hex01(s.ink), uPaper: hex01(s.paper),
    };
  },
  textures: (s) => ({ uTone: s.tone }),
};
