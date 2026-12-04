// gl.js: base dos efeitos de GPU (tubo, neon), em WebGL2: um contexto por canvas, um programa por efeito.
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
/* correção de cor (Safelayer Cut): temperatura, matiz, exposição, realces, sombras, vibração e rodas de cor */
uniform float uGrade, uTemp, uTint, uExpo, uHigh, uShad, uVib; uniform vec3 uLift, uGamma, uGain;
/* LUT 3D (.cube): o look do Resolve/Premiere/câmera, misturado pela força */
uniform highp sampler3D uLut; uniform float uLutMix, uLutSize; uniform vec3 uLutMin, uLutMax;
in vec2 vUv; out vec4 o;
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = vUv - 0.5, k = uRes.y / 720.0 / uRes;
  vec4 c = texture(uSrc, vUv);
  if (uGrade > 0.5 && c.a > 0.0) {
    vec3 col = c.rgb / c.a;   /* sem a multiplicação pelo alfa, para a conta de cor */
    col *= exp2(uExpo);
    col *= vec3(1.0 + uTemp * 0.22, 1.0 - uTint * 0.16, 1.0 - uTemp * 0.22);   /* quente: mais vermelho, menos azul; matiz: verde ↔ magenta */
    float l = luma(col);
    col += uShad * 0.32 * (1.0 - smoothstep(0.0, 0.55, l));
    col += uHigh * 0.32 * smoothstep(0.45, 1.0, l);
    col = col * uGain + uLift * (1.0 - col);   /* rodas: realces multiplicam, sombras somam no escuro */
    col = pow(max(col, 0.0), 1.0 / max(uGamma, vec3(0.05)));   /* meios-tons */
    float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b));
    col = mix(vec3(luma(col)), col, 1.0 + uVib * (1.0 - clamp(mx - mn, 0.0, 1.0)));   /* vibração: satura mais o que tem pouca cor */
    c.rgb = clamp(col, 0.0, 1.0) * c.a;
  }
  if (uLutMix > 0.0 && c.a > 0.0) {
    vec3 col = c.rgb / c.a, t = clamp((col - uLutMin) / (uLutMax - uLutMin), 0.0, 1.0);
    vec3 l = texture(uLut, t * (uLutSize - 1.0) / uLutSize + 0.5 / uLutSize).rgb;   /* no centro dos texels: sem borrar as pontas */
    c.rgb = clamp(mix(col, l, uLutMix), 0.0, 1.0) * c.a;
  }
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
/* a correção de cor está mexendo em alguma coisa? */
export const gradeOn = (g) => !!g && !!(g.temp || g.tint || g.expo || g.high || g.shad || g.vib || ['lift', 'gamma', 'gain'].some((k) => g.wheels?.[k] && (g.wheels[k][0] || g.wheels[k][1])));
export const postOn = (p) => !!p && !!(p.bloom || p.grain || p.chroma || p.lines || p.vig || gradeOn(p.grade) || (p.lutData && p.lut?.mix > 0));
/* roda de cor: o ponto (x, y) no círculo vira um deslocamento de cor (o ângulo é o matiz, a distância é a força) */
function wheelColor(w) {
  if (!w) return [0, 0, 0];
  const [x, y] = w, r = Math.min(1, Math.hypot(x, y)), h = Math.atan2(-y, x);
  const rgb = [0, 2.0944, 4.18879].map((o) => Math.cos(h - o));   /* vermelho a 0°, verde a 120°, azul a 240° */
  return rgb.map((v) => v * r);
}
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

  /* compila de antemão (ao abrir o projeto): compilar na hora em que o clipe entra travava a prévia por ~100 ms */
  warm(frags = []) { for (const f of [COPY, POST, ...frags]) { try { if (f) this.program(f); } catch (e) { /* o efeito mostra o erro quando for usado */ } } }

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
    const g = post.grade, on = gradeOn(g), wl = wheelColor(g?.wheels?.lift), wm = wheelColor(g?.wheels?.gamma), wg = wheelColor(g?.wheels?.gain);
    this.uniforms(q, { uRes: [cv.width, cv.height], uBloom: (post.bloom || 0) / 100, uGrain: (post.grain || 0) / 100, uChroma: (post.chroma || 0) / 100, uLines: (post.lines || 0) / 100, uVig: (post.vig || 0) / 100, uTime: t,
      uGrade: on ? 1 : 0, uTemp: (g?.temp || 0) / 100, uTint: (g?.tint || 0) / 100, uExpo: g?.expo || 0, uHigh: (g?.high || 0) / 100, uShad: (g?.shad || 0) / 100, uVib: (g?.vib || 0) / 100,
      uLift: wl.map((v) => v * 0.16), uGamma: wm.map((v) => 1 + v * 0.35), uGain: wg.map((v) => 1 + v * 0.4) });
    this.lut(q, post);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /* a LUT 3D na unidade 7 (uma textura por LUT, guardada); sem LUT, uma 1×1×1 vazia e a força em zero */
  lut(q, post) {
    const { gl } = this, L = post.lutData, on = !!L && post.lut?.mix > 0;
    this.luts ??= new WeakMap();
    let tex = on ? this.luts.get(L) : this.noLut;
    if (!tex) {
      tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (on) gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, L.size, L.size, L.size, 0, gl.RGB, gl.FLOAT, L.data);
      else gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, 1, 1, 1, 0, gl.RGB, gl.FLOAT, new Float32Array(3));
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      if (on) this.luts.set(L, tex); else this.noLut = tex;
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, tex); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(q.loc('uLut'), 7);
    this.uniforms(q, { uLutMix: on ? Math.min(1, post.lut.mix / 100) : 0, uLutSize: on ? L.size : 1, uLutMin: on ? L.dmin : [0, 0, 0], uLutMax: on ? L.dmax : [1, 1, 1] });
  }
}
