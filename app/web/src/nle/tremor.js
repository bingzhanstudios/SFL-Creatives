// tremor.js: o tremido (wiggle) do texto na placa de vídeo, em WebGL2. Mesma ideia do cálculo na CPU (render.js,
// wiggle): uma grade de pontos com deslocamento sorteado a cada passo, interpolada suave, empurra cada pixel do texto.
// Na CPU isso custava até 60 ms por passo num título grande e derrubava os quadros da prévia; aqui sai em menos de 1 ms.

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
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
  vec2 q = px + d;
  o = texture(uSrc, q / uRes);   /* a textura sobe com a 1ª linha em cima, como o canvas; bilinear pela própria textura: borda lisa */
}`;

export class Tremor {
  constructor() {
    this.cv = new OffscreenCanvas(1, 1);
    const gl = this.cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('sem WebGL2');
    this.gl = gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    this.pr = pr; this.u = Object.fromEntries(['uSrc', 'uRes', 'uCell', 'uAmp', 'uSeed'].map((n) => [n, gl.getUniformLocation(pr, n)]));
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  /* base: o canvas com o texto já desenhado; devolve o canvas WebGL com o texto tremido (válido até a próxima chamada) */
  render(base, W, H, cell, amp, seed) {
    const { gl, u } = this;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    gl.viewport(0, 0, W, H); gl.useProgram(this.pr);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, base);
    gl.uniform1i(u.uSrc, 0); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uCell, cell); gl.uniform1f(u.uAmp, amp); gl.uniform1f(u.uSeed, seed);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.cv;
  }
}
