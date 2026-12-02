// tremor.js: os efeitos do texto na placa de vídeo, em WebGL2, num contexto só (o navegador derruba contextos
// demais). A ordem é fixa e é a hierarquia dos efeitos do texto, para um não brigar com o outro:
//   1. o texto desenhado (com brilho, contorno, caixa e sombra), no render.js;
//   2. o efeito principal, que muda a forma do bloco (um só por vez): olho de peixe;
//   3. os extras por cima: tremido.
// Na CPU, o tremido custava até 60 ms por passo num título grande e derrubava os quadros da prévia; aqui sai em
// menos de 1 ms.

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

/* tremido: uma grade de pontos com deslocamento sorteado a cada passo, interpolada suave, empurra cada pixel */
const TREMOR = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uRes; uniform float uCell, uAmp, uSeed;
out vec4 o;
/* um número estável por ponto da grade e por passo (o mesmo passo repete igual) */
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
vec2 jit(vec2 c){ return vec2(hash(c), hash(c + 19.19)) * 2.0 - 1.0; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);   /* em pixels, com y para baixo como no canvas */
  vec2 f = px / uCell, i = floor(f), t = f - i, s = t * t * (3.0 - 2.0 * t);
  vec2 d = mix(mix(jit(i), jit(i + vec2(1, 0)), s.x), mix(jit(i + vec2(0, 1)), jit(i + vec2(1, 1)), s.x), s.y) * uAmp;
  o = texture(uSrc, (px + d) / uRes);   /* a textura sobe com a 1ª linha em cima, como o canvas; bilinear: borda lisa */
}`;

/* olho de peixe: dentro do círculo, o meio do bloco cresce e as bordas encolhem (lente convexa). Na borda do
   círculo a imagem fica igual à original, então não há emenda. uK: força (0 a 0,65, o meio cresce até 2,9x) */
const LENS = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uRes, uC; uniform float uR, uK;
out vec4 o;
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), d = px - uC;
  float r = length(d) / uR;
  vec2 q = r < 1.0 ? uC + d * (1.0 - uK * (1.0 - r * r)) : px;
  o = texture(uSrc, q / uRes);
}`;

export class Tremor {
  constructor() {
    this.cv = new OffscreenCanvas(1, 1);
    const gl = this.cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('sem WebGL2');
    this.gl = gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const prog = (frag, names) => {
      const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      return { pr, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(pr, n)])) };
    };
    this.tremorP = prog(TREMOR, ['uSrc', 'uRes', 'uCell', 'uAmp', 'uSeed']);
    this.lensP = prog(LENS, ['uSrc', 'uRes', 'uC', 'uR', 'uK']);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  /* sobe o canvas do texto e roda um programa; devolve o canvas WebGL (válido até a próxima chamada) */
  run({ pr, u }, base, set) {
    const { gl } = this, W = base.width, H = base.height;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    gl.viewport(0, 0, W, H); gl.useProgram(pr);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, base);
    gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, W, H); set(u);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.cv;
  }
  render(base, W, H, cell, amp, seed) {
    const { gl } = this;
    return this.run(this.tremorP, base, (u) => { gl.uniform1f(u.uCell, cell); gl.uniform1f(u.uAmp, amp); gl.uniform1f(u.uSeed, seed); });
  }
  /* olho de peixe no círculo de centro (cx, cy) e raio r; k: força de 0 a 0,65 */
  lens(base, cx, cy, r, k) {
    const { gl } = this;
    return this.run(this.lensP, base, (u) => { gl.uniform2f(u.uC, cx, cy); gl.uniform1f(u.uR, r); gl.uniform1f(u.uK, k); });
  }
}
