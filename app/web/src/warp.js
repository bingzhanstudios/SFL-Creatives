// warp.js — desmanchar: sub-efeito que entorta a fonte ANTES do efeito escolhido (vale para todos).
// Um campo de deslocamento cobre a imagem (160 células no lado maior). Cada célula diz de onde o pixel
// dali é lido (em fração da imagem, y para baixo). O pincel muda o campo:
//   · puxar: leva o que está embaixo do pincel na direção do arrasto e carrega junto o que já tinha
//     sido puxado (advecção), por isso o rastro estica como tinta molhada;
//   · girar: o mesmo, em volta do pincel (redemoinho);
//   · voltar: encolhe o deslocamento, desfazendo onde passa.
// "Derreter" é automático, no shader: o claro escorre para baixo, em colunas de comprimento variado.
// O campo vira uma textura de dados (RG em ponto flutuante) e o shader WARP lê a fonte deslocada.
// Giro (outro sub-efeito, no mesmo passo): desfoque girando em volta de um centro, com um círculo de foco
// nítido no meio, e um pouco de zoom junto se pedido. Cada ponto soma 40 leituras ao longo do arco,
// com um sorteio por pixel para o arco não sair em degraus.

const LONG = 160;

/* campo vazio para uma imagem de proporção `aspect` (largura / altura) */
export function newField(aspect = 1) {
  const w = aspect >= 1 ? LONG : Math.max(8, Math.round(LONG * aspect)), h = aspect >= 1 ? Math.max(8, Math.round(LONG / aspect)) : LONG;
  return { w, h, aspect, data: new Float32Array(w * h * 2), ver: 0, used: false };
}

/* deslocamento no ponto (fração da imagem), bilinear */
function sample(f, x, y) {
  const fx = Math.min(f.w - 1.001, Math.max(0, x * f.w - 0.5)), fy = Math.min(f.h - 1.001, Math.max(0, y * f.h - 0.5));
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, d = f.data, w = f.w;
  const at = (xx, yy, k) => d[(yy * w + xx) * 2 + k];
  return [0, 1].map((k) => (at(x0, y0, k) * (1 - tx) + at(x0 + 1, y0, k) * tx) * (1 - ty) + (at(x0, y0 + 1, k) * (1 - tx) + at(x0 + 1, y0 + 1, k) * tx) * ty);
}

/* uma passada do pincel de (x0, y0) a (x1, y1), em fração da imagem. radius: fração da altura; force: 0–1 */
export function brush(f, mode, x0, y0, x1, y1, radius, force) {
  const old = f.data.slice(), src = { ...f, data: old }, A = f.aspect;
  const vx = x1 - x0, vy = y1 - y0;
  const cx0 = Math.floor((x1 - radius / A) * f.w), cx1 = Math.ceil((x1 + radius / A) * f.w);
  const cy0 = Math.floor((y1 - radius) * f.h), cy1 = Math.ceil((y1 + radius) * f.h);
  for (let cy = Math.max(0, cy0); cy < Math.min(f.h, cy1); cy++) for (let cx = Math.max(0, cx0); cx < Math.min(f.w, cx1); cx++) {
    const x = (cx + 0.5) / f.w, y = (cy + 0.5) / f.h, dx = (x - x1) * A, dy = y - y1, r = Math.hypot(dx, dy) / radius;
    if (r >= 1) continue;
    const k = force * (1 - r * r) ** 2, i = (cy * f.w + cx) * 2;
    if (mode === 'voltar') { f.data[i] = old[i] * (1 - k * 0.5); f.data[i + 1] = old[i + 1] * (1 - k * 0.5); continue; }
    /* passo deste ponto: o arrasto (puxar) ou a volta em torno do centro (girar) */
    const sx = mode === 'girar' ? -dy / A * 0.12 * k : vx * k, sy = mode === 'girar' ? dx * 0.12 * k : vy * k;
    const [ox, oy] = sample(src, x - sx, y - sy);   /* carrega o que já estava deslocado ali atrás */
    f.data[i] = ox - sx; f.data[i + 1] = oy - sy;
  }
  f.ver++; f.used = true;
}

export function clearField(f) { f.data.fill(0); f.ver++; f.used = false; }

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uField;
uniform float uMelt, uSpin, uZoom, uFocus, uAspect;
uniform vec2 uCenter;                                         // centro do giro (fração da imagem, y para baixo)
in vec2 vUv; out vec4 o;
float hash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec4 at(vec2 s){ return texture(uSrc, vec2(s.x, 1.0 - s.y)); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main(){
  vec2 f = vec2(vUv.x, 1.0 - vUv.y);                          // em cima = 0, como o campo
  vec2 s = f + texture(uField, f).rg;
  if (uMelt > 0.0) {   /* derreter: em cada coluna, o claro de cima escorre para baixo */
    float col = floor(f.x * 90.0), len = (0.35 + 0.65 * hash(col)) * (0.5 + 0.5 * hash(floor(f.x * 23.0) + 7.0));
    vec4 above = textureLod(uSrc, vec2(s.x, 1.0 - (s.y - 0.06)), 4.0);
    s.y -= uMelt * 0.22 * len * smoothstep(0.25, 0.9, luma(above.rgb));
  }
  vec4 c;
  if (uSpin > 0.0 || uZoom > 0.0) {   /* giro: média ao longo do arco em volta do centro, mais forte longe do foco */
    vec2 d = (s - uCenter) * vec2(uAspect, 1.0);            // em alturas, para o giro ser redondo
    float w = smoothstep(uFocus, uFocus + 0.2, length(d)), j = hash(dot(gl_FragCoord.xy, vec2(0.0713, 0.193)));
    c = vec4(0.0);
    for (int i = 0; i < 40; i++) {
      float t = (float(i) + j) / 40.0 - 0.5, a = t * uSpin * w, z = 1.0 + t * uZoom * w * 0.3;
      vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * d * z;
      c += at(uCenter + q / vec2(uAspect, 1.0));
    }
    c /= 40.0;
  } else c = at(s);
  o = vec4(c.rgb * c.a, c.a);
}`;

/* s: { field, melt (0–100), spin: { on, amount, zoom, focus (0–100), center: { x, y } } } */
export const WARP = {
  frag: FRAG,
  uniforms: (s, { w, h }) => {
    const sp = s.spin || {}, on = !!sp.on;
    return {
      uMelt: s.melt / 100, uAspect: w / h, uCenter: [sp.center?.x ?? 0.5, sp.center?.y ?? 0.5],
      uSpin: on ? sp.amount / 100 * 1.6 : 0, uZoom: on ? sp.zoom / 100 : 0, uFocus: (sp.focus ?? 25) / 100 * 0.8,
    };
  },
  textures: (s) => ({ uField: s.field }),
};
