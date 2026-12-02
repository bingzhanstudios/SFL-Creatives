// fluxo.js: câmera lenta com fluxo óptico (como o Optical Flow do Premiere e o Speed Warp do DaVinci), em WebGL2.
// Em vez de só misturar dois quadros (o fantasma da mistura), descobre para onde cada pedaço da imagem andou entre o
// quadro A e o B e cria o quadro do meio do caminho, de verdade.
//   1. as duas imagens viram brilho (luma) em quatro tamanhos: 1/16, 1/8, 1/4 e 1/2;
//   2. busca por blocos, do menor para o maior: no menor, procura longe (movimento rápido); nos outros, só ajusta o
//      que veio de baixo. A busca é simétrica (A em p - d/2, B em p + d/2), então o fluxo já vale no meio do caminho;
//   3. o fluxo é alisado, com peso pela qualidade do encaixe de cada bloco;
//   4. a montagem final, no tamanho cheio: A puxado para trás e B para a frente, na fração k do caminho, e misturados.
//      Onde A e B não batem (algo que aparece ou some atrás de outra coisa), vale o quadro mais perto no tempo.
// O fluxo é calculado uma vez por par de quadros; cada quadro intermediário só refaz a montagem (passo 4).

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

/* brilho, reduzido pelos mipmaps da imagem */
const LUMA = `#version 300 es
precision highp float;
uniform sampler2D uSrc; in vec2 vUv; out vec4 o;
void main(){ vec3 c = texture(uSrc, vUv).rgb; o = vec4(dot(c, vec3(0.299, 0.587, 0.114)), 0.0, 0.0, 1.0); }`;

/* busca simétrica por blocos 5x5: d em pixels deste tamanho; uPrev traz o fluxo do tamanho de baixo (metade) */
const SEARCH = `#version 300 es
precision highp float;
uniform sampler2D uA, uB, uPrev; uniform vec2 uSize; uniform int uR; uniform float uHasPrev, uStep, uUp;
in vec2 vUv; out vec4 o;
float A(vec2 p){ return texture(uA, p / uSize).r; }
float B(vec2 p){ return texture(uB, p / uSize).r; }
void main(){
  vec2 p = vUv * uSize, d0 = uHasPrev > 0.5 ? texture(uPrev, vUv).rg * uUp : vec2(0.0);
  vec2 best = d0; float bc = 1e9;
  for (int dy = -uR; dy <= uR; dy++) for (int dx = -uR; dx <= uR; dx++) {
    vec2 d = d0 + vec2(dx, dy) * uStep; float c = 0.0;
    for (int qy = -2; qy <= 2; qy++) for (int qx = -2; qx <= 2; qx++) {
      vec2 q = p + vec2(qx, qy);
      c += abs(A(q - d * 0.5) - B(q + d * 0.5));
    }
    c += length(d - d0) * 0.004 + length(d) * 0.0015;   /* empate: fica com o que já se sabia, e com o parado */
    if (c < bc) { bc = c; best = d; }
  }
  o = vec4(best, bc / 25.0, 1.0);
}`;

/* alisa o fluxo respeitando as bordas da imagem: só mistura com vizinhos de brilho parecido (o braço não puxa o
   fundo junto, a distorção em volta de quem se mexe some) e pesa pela qualidade do encaixe de cada um */
const SMOOTH = `#version 300 es
precision highp float;
uniform sampler2D uF, uL; uniform vec2 uSize; in vec2 vUv; out vec4 o;
void main(){
  vec2 s = vec2(0.0); float ws = 0.0; float c0 = texture(uF, vUv).b, l0 = texture(uL, vUv).r;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) {
    vec2 q = vUv + vec2(x, y) / uSize;
    vec4 f = texture(uF, q); float dl = texture(uL, q).r - l0;
    float w = exp(-dl * dl * 180.0) * exp(-float(x * x + y * y) * 0.12) / (0.02 + f.b);
    s += f.rg * w; ws += w;
  }
  o = vec4(s / ws, c0, 1.0);
}`;

/* a montagem: A puxado para trás (k) e B para a frente (1 - k); onde não batem, o quadro mais perto */
const WARP = `#version 300 es
precision highp float;
uniform sampler2D uA, uB, uF; uniform float uK; uniform vec2 uScale;
in vec2 vUv; out vec4 o;
void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);   /* a tela do WebGL desenha de baixo para cima; as texturas têm a 1ª linha em cima */
  vec2 d = texture(uF, uv).rg * uScale;   /* fluxo em fração da imagem */
  vec4 a = texture(uA, uv - d * uK), b = texture(uB, uv + d * (1.0 - uK));
  float e = abs(dot(a.rgb - b.rgb, vec3(0.299, 0.587, 0.114)));
  vec4 m = mix(a, b, uK), near = mix(a, b, smoothstep(0.3, 0.7, uK));   /* onde não batem: passa de A para B aos poucos, sem pulo */
  o = mix(m, near, smoothstep(0.08, 0.25, e));
}`;

export class Fluxo {
  constructor() {
    this.cv = new OffscreenCanvas(2, 2);
    const gl = this.cv.getContext('webgl2', { premultipliedAlpha: false, alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('sem WebGL2 com float');
    this.gl = gl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const prog = (f) => { const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = new Map(); return { p, u: (n) => (u.has(n) ? u.get(n) : (u.set(n, gl.getUniformLocation(p, n)), u.get(n))) }; };
    this.P = { luma: prog(LUMA), search: prog(SEARCH), smooth: prog(SMOOTH), warp: prog(WARP) };
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.srcA = this.tex(); this.srcB = this.tex();
    this.key = null; this.levels = null;
  }
  tex() { const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  /* um alvo de desenho (textura + framebuffer) de w×h, em float (fluxo) ou byte (brilho) */
  target(w, h, float) {
    const { gl } = this, t = this.tex();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  upload(t, img) {
    const { gl } = this; gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  draw(prog, to, bind) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : this.cv.width, to ? to.h : this.cv.height);
    gl.useProgram(prog.p); bind(prog.u); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  bindTex(u, name, unit, t) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(name), unit); }
  /* os alvos de cada tamanho, refeitos quando a imagem muda de tamanho */
  ensure(w, h) {
    if (this.levels && this.levels.w === w && this.levels.h === h) return;
    const L = [16, 8, 4, 2].map((s) => {
      const lw = Math.max(8, Math.round(w / s)), lh = Math.max(8, Math.round(h / s));
      return { w: lw, h: lh, a: this.target(lw, lh, false), b: this.target(lw, lh, false), f: this.target(lw, lh, true), g: this.target(lw, lh, true) };
    });
    this.levels = { w, h, L };
  }
  /* o fluxo entre A e B (uma vez por par) */
  flow(a, b) {
    const { gl } = this, w = a.width, h = a.height;
    this.ensure(w, h);
    this.upload(this.srcA, a); this.upload(this.srcB, b);
    let prev = null;
    for (const [i, lv] of this.levels.L.entries()) {
      for (const [src, dst] of [[this.srcA, lv.a], [this.srcB, lv.b]]) this.draw(this.P.luma, dst, (u) => this.bindTex(u, 'uSrc', 0, src));
      this.draw(this.P.search, lv.f, (u) => {
        this.bindTex(u, 'uA', 0, lv.a.t); this.bindTex(u, 'uB', 1, lv.b.t); this.bindTex(u, 'uPrev', 2, prev ? prev.g.t : lv.g.t);   /* sem nível de baixo: qualquer textura que não seja a do desenho (uHasPrev = 0) */
        gl.uniform2f(u('uSize'), lv.w, lv.h); gl.uniform1f(u('uHasPrev'), prev ? 1 : 0);
        /* no menor, procura longe (8 px a 1/16 = 128 px na imagem cheia); no último, ajuste fino de meio em meio pixel */
        const last = i === this.levels.L.length - 1;
        gl.uniform1i(u('uR'), i === 0 ? 8 : 2); gl.uniform1f(u('uStep'), last ? 0.5 : 1); gl.uniform1f(u('uUp'), prev ? lv.w / prev.w : 1);
      });
      this.draw(this.P.smooth, lv.g, (u) => { this.bindTex(u, 'uF', 0, lv.f.t); this.bindTex(u, 'uL', 1, lv.a.t); gl.uniform2f(u('uSize'), lv.w, lv.h); });
      if (i === this.levels.L.length - 1) {   /* mais uma volta no último: parte do fluxo já alisado */
        this.draw(this.P.search, lv.f, (u) => {
          this.bindTex(u, 'uA', 0, lv.a.t); this.bindTex(u, 'uB', 1, lv.b.t); this.bindTex(u, 'uPrev', 2, lv.g.t);
          gl.uniform2f(u('uSize'), lv.w, lv.h); gl.uniform1f(u('uHasPrev'), 1); gl.uniform1i(u('uR'), 1); gl.uniform1f(u('uStep'), 0.5); gl.uniform1f(u('uUp'), 1);
        });
        this.draw(this.P.smooth, lv.g, (u) => { this.bindTex(u, 'uF', 0, lv.f.t); this.bindTex(u, 'uL', 1, lv.a.t); gl.uniform2f(u('uSize'), lv.w, lv.h); });
      }
      prev = lv;
    }
    this.fine = prev;
  }
  /* o quadro na fração k entre A e B. key: identifica o par (o fluxo só é refeito quando o par muda) */
  interp(a, b, k, key) {
    const { gl } = this;
    if (key !== this.key || !this.fine) { this.flow(a, b); this.key = key; }
    if (this.cv.width !== a.width || this.cv.height !== a.height) { this.cv.width = a.width; this.cv.height = a.height; }
    const fine = this.fine;
    this.draw(this.P.warp, null, (u) => {
      this.bindTex(u, 'uA', 0, this.srcA); this.bindTex(u, 'uB', 1, this.srcB); this.bindTex(u, 'uF', 2, fine.g.t);
      gl.uniform1f(u('uK'), k); gl.uniform2f(u('uScale'), 1 / fine.w, 1 / fine.h);
    });
    return this.cv;
  }
}
