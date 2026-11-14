// chave.js — fundo verde (chroma key) do safelayer vídeo, na placa de vídeo (WebGL2), num canvas próprio.
// Como os keyers profissionais: a separação é pela CROMINÂNCIA (Cb e Cr, a cor sem o brilho), então a parte escura
// e a parte clara do pano verde saem iguais, e a pele, que tem outra cor, fica. A borda olha os vizinhos (média de 9
// amostras para não serrilhar, e o mínimo para encolher a borda), e o "spill" tira o verde que reflete do pano no
// cabelo e na pele (o canal da cor-chave fica no máximo igual ao maior dos outros dois).
// Sai com transparência (alfa pré-multiplicado): o que está nas faixas de baixo aparece no lugar do fundo.

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uPx;          /* tamanho de 1 pixel em UV */
uniform vec3 uKey; uniform vec3 uMask;             /* cor-chave e o canal dominante dela (verde: 0,1,0) */
uniform float uSim, uSmooth, uSpill, uChoke, uView, uEdge;
in vec2 vUv; out vec4 o;
vec2 cbcr(vec3 c){ return vec2(-0.1687 * c.r - 0.3313 * c.g + 0.5 * c.b, 0.5 * c.r - 0.4187 * c.g - 0.0813 * c.b); }
float alphaAt(vec2 uv){
  vec3 c = texture(uSrc, uv).rgb;
  float d = distance(cbcr(c), cbcr(uKey));
  /* pixel muito escuro ou muito claro tem pouca cor: confia menos na distância de cor (evita furar sombra preta) */
  float l = dot(c, vec3(0.299, 0.587, 0.114)), conf = smoothstep(0.02, 0.12, l) * (1.0 - smoothstep(0.92, 1.0, l));
  d = mix(1.0, d, conf);
  return smoothstep(uSim, uSim + uSmooth, d);
}
void main(){
  vec2 r = uPx * max(1.0, uEdge);
  float a = 0.0, mn = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    float s = alphaAt(vUv + vec2(float(x), float(y)) * r);
    a += s; mn = min(mn, s);
  }
  a /= 9.0;
  a = mix(a, mn, uChoke);                          /* encolher: puxa a borda para dentro */
  vec3 c = texture(uSrc, vUv).rgb;
  /* tira o reflexo verde (spill): o canal da cor-chave não passa do maior dos outros dois */
  float kv = dot(c, uMask), oth = max(max(c.r * (1.0 - uMask.r), c.g * (1.0 - uMask.g)), c.b * (1.0 - uMask.b));
  float cut = max(0.0, kv - oth) * uSpill;
  c -= uMask * cut; c += cut * 0.33;               /* devolve um pouco de brilho para a pele não escurecer */
  c = clamp(c, 0.0, 1.0);
  if (uView > 0.5) { o = vec4(vec3(a), 1.0); return; }   /* ver a máscara: branco fica, preto sai */
  o = vec4(c * a, a);
}`;

/* recorte por máscara (Remover fundo com IA): a máscara (0 a 255) vem pronta; aqui ela vira o alfa, com a borda
   ajustável (encolher e suavidade) */
const MATTE = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uMatte; uniform float uLo, uHi, uView;
in vec2 vUv; out vec4 o;
void main(){
  vec3 c = texture(uSrc, vUv).rgb;
  float a = smoothstep(uLo, uHi, texture(uMatte, vUv).r);
  if (uView > 0.5) { o = vec4(vec3(a), 1.0); return; }
  o = vec4(c * a, a);
}`;
export const CUT_DEFAULT = { on: false, choke: 30, soft: 30, view: false };
export const KEY_DEFAULT = { on: false, color: '#00b140', sim: 30, smooth: 30, spill: 70, choke: 20, view: false };

export class Keyer {
  constructor() {
    this.cv = new OffscreenCanvas(16, 16);
    const gl = this.gl = this.cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('sem WebGL2');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = this.prog = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    /* o segundo programa (máscara pronta) e a textura dela */
    const q = this.mprog = gl.createProgram();
    gl.attachShader(q, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(q, sh(gl.FRAGMENT_SHADER, MATTE)); gl.linkProgram(q);
    this.mloc = Object.fromEntries(['uSrc', 'uMatte', 'uLo', 'uHi', 'uView'].map((n) => [n, gl.getUniformLocation(q, n)]));
    this.mtex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.mtex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    this.loc = Object.fromEntries(['uSrc', 'uPx', 'uKey', 'uMask', 'uSim', 'uSmooth', 'uSpill', 'uChoke', 'uView', 'uEdge'].map((n) => [n, gl.getUniformLocation(p, n)]));
  }
  /* devolve um canvas com o fundo tirado, do tamanho da fonte (até 1920 no lado maior) */
  render(src, sw, sh, k) {
    const { gl, cv } = this, long = Math.max(sw, sh), s = Math.min(1, 1920 / long), w = Math.max(1, Math.round(sw * s)), h = Math.max(1, Math.round(sh * s));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const rgb = [1, 3, 5].map((i) => parseInt((k.color || '#00b140').slice(i, i + 2), 16) / 255), top = Math.max(...rgb);
    const mask = rgb.map((v) => (v === top ? 1 : 0)); if (mask.reduce((a, b) => a + b, 0) > 1) { mask.fill(0); mask[1] = 1; }
    gl.uniform1i(this.loc.uSrc, 0);
    gl.uniform2f(this.loc.uPx, 1 / w, 1 / h);
    gl.uniform3fv(this.loc.uKey, rgb); gl.uniform3fv(this.loc.uMask, mask);
    /* os ajustes do painel (0 a 100) viram as medidas do shader */
    gl.uniform1f(this.loc.uSim, (k.sim ?? 30) / 100 * 0.32);
    gl.uniform1f(this.loc.uSmooth, 0.01 + (k.smooth ?? 30) / 100 * 0.2);
    gl.uniform1f(this.loc.uSpill, (k.spill ?? 70) / 100);
    gl.uniform1f(this.loc.uChoke, (k.choke ?? 20) / 100);
    gl.uniform1f(this.loc.uEdge, h / 540);   /* a borda olha os vizinhos na mesma distância em qualquer resolução */
    gl.uniform1f(this.loc.uView, k.view ? 1 : 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  }
}

/* recorte pela máscara da IA: m = { w, h, data: Uint8Array } */
Keyer.prototype.matte = function matte(src, sw, sh, m, k) {
  const { gl, cv } = this, long = Math.max(sw, sh), s = Math.min(1, 1920 / long), w = Math.max(1, Math.round(sw * s)), h = Math.max(1, Math.round(sh * s));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h); gl.useProgram(this.mprog);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.mtex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.w, m.h, 0, gl.RED, gl.UNSIGNED_BYTE, m.data);
  gl.activeTexture(gl.TEXTURE0);
  const lo = (k.choke ?? 30) / 100 * 0.6, hi = Math.min(1, lo + 0.04 + (k.soft ?? 30) / 100 * 0.4);
  gl.uniform1i(this.mloc.uSrc, 0); gl.uniform1i(this.mloc.uMatte, 1);
  gl.uniform1f(this.mloc.uLo, lo); gl.uniform1f(this.mloc.uHi, hi); gl.uniform1f(this.mloc.uView, k.view ? 1 : 0);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return cv;
};

/* a cor do fundo, adivinhada pela borda do quadro (onde quase sempre está o pano): média dos pixels mais saturados */
export function guessKey(src, sw, sh) {
  const c = new OffscreenCanvas(64, 36), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0, 64, 36);
  const d = g.getImageData(0, 0, 64, 36).data, px = [];
  for (let y = 0; y < 36; y++) for (let x = 0; x < 64; x++) {
    if (x > 4 && x < 59 && y > 3) continue;   /* só as bordas de cima e dos lados */
    const i = (y * 64 + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    if (mx - mn > 40 && (gg === mx || b === mx)) px.push([r, gg, b]);
  }
  if (px.length < 20) return null;
  const avg = [0, 1, 2].map((j) => Math.round(px.reduce((a, p) => a + p[j], 0) / px.length));
  return '#' + avg.map((v) => v.toString(16).padStart(2, '0')).join('');
}
