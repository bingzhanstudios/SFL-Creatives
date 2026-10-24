// gl.js — base dos efeitos de GPU (tubo, neon), em WebGL2: um contexto por canvas, um programa por efeito.
// Cada efeito entrega { frag, uniforms(s, ctx), textures?(s) } e a base cuida do resto: sobe a fonte (vídeo, imagem
// ou canvas) como textura com mipmaps, escolhe o programa e desenha um quadro. "Antes" usa um programa
// que só copia a fonte. Com acabamento ligado, o efeito vai para uma textura e uma segunda passada
// (POST) põe brilho, grão, cromático, linhas e vinheta por cima. Não toca no DOM: recebe um canvas (da página ou OffscreenCanvas, para exportar).

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const COPY = `#version 300 es
precision highp float;
uniform sampler2D uSrc; in vec2 vUv; out vec4 o;
void main(){ vec4 c = texture(uSrc, vUv); o = vec4(c.rgb * c.a + (1.0 - c.a), 1.0); }`;

/* acabamento, sobre o resultado do efeito (cor pré-multiplicada, então o fundo transparente continua vazio).
   As medidas acompanham a altura do canvas, para a prévia e o arquivo final ficarem iguais */
const POST = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uRes;
uniform float uBloom, uGrain, uChroma, uLines, uVig, uTime;
in vec2 vUv; out vec4 o;
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = vUv - 0.5, k = uRes.y / 720.0 / uRes;
  vec4 c = texture(uSrc, vUv);
  if (uChroma > 0.0) {   /* cromático: vermelho e azul se afastam para as bordas */
    vec2 off = q * 2.0 * uChroma * 6.0 * k;
    c.r = texture(uSrc, vUv + off).r; c.b = texture(uSrc, vUv - off).b;
  }
  /* brilho: mipmaps baixas somadas, só das partes claras */
  vec3 b = textureLod(uSrc, vUv, 2.0).rgb * 0.5 + textureLod(uSrc, vUv, 3.5).rgb * 0.3 + textureLod(uSrc, vUv, 5.0).rgb * 0.2;
  c.rgb += b * smoothstep(0.35, 0.85, luma(b)) * uBloom * 1.6;
  /* linhas: uma a cada 3 px a 720 de altura */
  c.rgb *= 1.0 - uLines * 0.55 * (0.5 + 0.5 * cos(gl_FragCoord.y / (uRes.y / 240.0) * 6.2832));
  c.rgb *= 1.0 - uVig * dot(q, q) * 2.4;
  c.rgb += (hash(floor(gl_FragCoord.xy / max(1.0, uRes.y / 720.0)) + fract(uTime * 7.0) * 97.0) - 0.5) * uGrain * 0.4 * c.a;
  o = vec4(min(max(c.rgb, 0.0), vec3(c.a)), c.a);
}`;
export const postOn = (p) => !!p && !!(p.bloom || p.grain || p.chroma || p.lines || p.vig);
/* passada que só copia a fonte: com ela, o acabamento (POST) vale também para os efeitos de CPU (threshold, bitmap, relevo) */
export const PASS = {
  frag: `#version 300 es
precision highp float;
uniform sampler2D uSrc; in vec2 vUv; out vec4 o;
void main(){ vec4 c = texture(uSrc, vUv); o = vec4(c.rgb * c.a, c.a); }`,
  uniforms: () => ({}),
};

export const hex01 = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

export class Gpu {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true });
    if (!gl) throw new Error('webgl2');
    this.gl = gl; this.cv = canvas; this.progs = new Map();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  }

  /* compila uma vez por shader; os locais dos uniforms ficam guardados */
  program(frag) {
    let p = this.progs.get(frag);
    if (p) return p;
    const { gl } = this, sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const locs = new Map();
    p = { prog, loc: (n) => (locs.has(n) ? locs.get(n) : locs.set(n, gl.getUniformLocation(prog, n)).get(n)) };
    this.progs.set(frag, p);
    return p;
  }

  /* aplica os uniforms: número → float; lista de 2/3/4 → vec; mais longa → vec3[] */
  uniforms(p, vals) {
    const { gl } = this;
    for (const [n, v] of Object.entries(vals)) {
      const l = p.loc(n);
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2fv(l, v);
      else if (v.length === 4) gl.uniform4fv(l, v);
      else gl.uniform3fv(l, v);
    }
  }

  /* textura do tamanho do canvas onde o efeito é desenhado antes do acabamento */
  target() {
    const { gl, cv } = this;
    if (this.fb && this.fb.w === cv.width && this.fb.h === cv.height) return this.fb;
    if (this.fb) { gl.deleteTexture(this.fb.tex); gl.deleteFramebuffer(this.fb.buf); }
    const tex = gl.createTexture(), buf = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cv.width, cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return (this.fb = { tex, buf, w: cv.width, h: cv.height });
  }

  /* texturas extras do efeito (atlas de símbolos, escala de cores): sobem só quando a fonte muda */
  extras(p, list) {
    const { gl } = this;
    this.extra ||= {};
    Object.entries(list).forEach(([name, src], i) => {
      gl.activeTexture(gl.TEXTURE1 + i);   /* antes de criar: senão a textura nova toma o lugar da fonte na unidade 0 */
      let e = this.extra[name];
      if (!e) {
        e = this.extra[name] = { tex: gl.createTexture(), src: null };
        gl.bindTexture(gl.TEXTURE_2D, e.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.bindTexture(gl.TEXTURE_2D, e.tex);
      if (src.data) {   /* dados ({ w, h, data: Float32Array RG, ver }): ponto flutuante, sem mipmap, sem inverter linhas */
        if (e.src !== src || e.ver !== src.ver) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, src.w, src.h, 0, gl.RG, gl.FLOAT, src.data);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          e.src = src; e.ver = src.ver;
        }
      } else if (e.src !== src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); e.src = src; }
      gl.uniform1i(p.loc(name), 1 + i);
    });
    gl.activeTexture(gl.TEXTURE0);
  }

  /* desenha um quadro. fx: { frag, uniforms, textures? }; src: vídeo/imagem/canvas; srcW/srcH: tamanho real da fonte;
     t: segundos (animação); bypass: mostra a fonte sem efeito; post: acabamento (0–100 cada) */
  render(fx, src, s, { srcW, srcH, t = 0, bypass = false, post = null }) {
    const { gl, cv } = this, p = this.program(bypass ? COPY : fx.frag);
    /* o WebGL ignora UNPACK_FLIP_Y em ImageBitmap (foto aberta): passa por um canvas, uma vez por foto */
    if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) {
      if (this.flat?.src !== src) {
        const c = new OffscreenCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0);
        this.flat = { src, c };
      }
      src = this.flat.c;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    const twoPass = !bypass && postOn(post), fb = twoPass ? this.target() : null;
    /* criar a textura do acabamento deixa ELA ligada na unidade 0: sem religar a fonte, o efeito lia uma tela
       vazia (a exportação saía só com o efeito sobre o preto, porque todo arquivo cria a textura do zero) */
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.buf : null);
    gl.useProgram(p.prog);
    gl.uniform1i(p.loc('uSrc'), 0);
    if (!bypass) {
      this.uniforms(p, fx.uniforms(s, { w: cv.width, h: cv.height, srcW, srcH, t }));
      if (fx.textures) this.extras(p, fx.textures(s));
    }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!twoPass) return;
    /* segunda passada: acabamento lendo o resultado (com mipmaps para o brilho) */
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, fb.tex); gl.generateMipmap(gl.TEXTURE_2D);
    const q = this.program(POST);
    gl.useProgram(q.prog);
    gl.uniform1i(q.loc('uSrc'), 0);
    this.uniforms(q, { uRes: [cv.width, cv.height], uBloom: post.bloom / 100, uGrain: post.grain / 100, uChroma: post.chroma / 100, uLines: post.lines / 100, uVig: post.vig / 100, uTime: t });
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
