// termico.js — mapa de calor, como tela de câmera térmica, para foto e vídeo, em WebGL2 (gl.js).
// Câmera térmica de verdade mede calor; aqui o "calor" é o tom da imagem (escuro ou claro, à escolha),
// e o visual vem do que a tela da câmera faz com ele:
//   1. calor: tom com níveis automáticos, contado no escuro ou no claro, mais a exposição;
//   2. difusão: o sensor é borrado e o calor se espalha em volta do corpo — mistura de mipmaps;
//   3. ruído do sensor: granulado fino que muda a cada quadro;
//   4. faixas (isotermas): o calor em degraus, se pedido;
//   5. escala de cores: o calor (0–1) lê uma tira de 256 cores feita da paleta;
//   6. rastro (sub-efeito, opcional): cada pixel olha para trás ao longo de uma curva e fica com o calor
//      mais forte que encontrar, enfraquecido pela distância. Como a cor vem do calor, o rastro sai sozinho
//      do branco ao roxo, como letra quente escorrendo. A curva vem da seta na prévia (rastro.js).
import { rastroVectors } from './rastro.js';

export const THERMAL = {
  classico: ['#000000', '#3a0000', '#9e0000', '#ff2a00', '#ff9a00', '#ffee00', '#7dff3a', '#22e39a', '#2a9bd8'],
  ferro: ['#000000', '#1e0a4a', '#6a0a8a', '#c4204f', '#f05a1e', '#ffa21a', '#ffe066', '#ffffff'],
  arco: ['#05006e', '#0050ff', '#00d0ff', '#00ff80', '#c0ff00', '#ffd000', '#ff4000', '#ff0040'],
  branco: ['#000000', '#ffffff'],
  noturno: ['#000a00', '#0b3d0b', '#36a336', '#b6ffb0'],
  radioativo: ['#030503', '#06240f', '#0b6b2a', '#16c94a', '#5dff5a', '#5cf2e0', '#ffffff'],
};
export const THERMAL_NAMES = { classico: 'clássico', ferro: 'ferro', arco: 'arco-íris', branco: 'branco quente', noturno: 'visão noturna', radioativo: 'radioativo' };

/* tira de 256×1 com a paleta em degradê (guardada por paleta) */
const ramps = {};
export function thermalRamp(name) {
  if (ramps[name]) return ramps[name];
  const cols = THERMAL[name] || THERMAL.classico, c = new OffscreenCanvas(256, 1), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
  x.fillStyle = g; x.fillRect(0, 0, 256, 1);
  return (ramps[name] = c);
}

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc, uRamp, uCurve;
uniform vec2 uRes;
uniform float uLod, uLo, uHi, uDark, uBlur, uExpo, uNoise, uBands, uTime;
uniform float uTrail, uFade, uSpread;
uniform vec2 uTrailEnd, uTrailCtl;    // rastro: ponta e controle da Bézier, em uv
in vec2 vUv; out vec4 o;

float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float heatAt(vec2 uv, float lod){
  vec4 c = textureLod(uSrc, uv, lod);
  float t = clamp((luma(c.rgb * c.a + (1.0 - c.a)) - uLo) / max(uHi - uLo, 0.004), 0.0, 1.0);
  t = texture(uCurve, vec2(t * 0.99609 + 0.00195, 0.5)).r;
  return mix(t, 1.0 - t, uDark);
}

void main(){
  float base = uLod + uBlur * 3.0;
  float h = mix(heatAt(vUv, base), heatAt(vUv, base + 2.0) * 0.6 + heatAt(vUv, base + 4.0) * 0.4, uBlur * 0.55);   // o calor vaza em volta
  if (uTrail > 0.5) {   /* rastro: o calor de quem está para trás na curva, sumindo e abrindo com a distância */
    float j = hash(gl_FragCoord.xy * 0.37 + 11.0);   // sorteio por pixel: sem ele, o rastro sai em degraus (cópias da forma)
    for (int i = 1; i <= 64; i++) {
      float t = (float(i) - j) / 64.0;
      vec2 uv = vUv - (2.0 * (1.0 - t) * t * uTrailCtl + t * t * uTrailEnd);
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
      h = max(h, heatAt(uv, base + t * uSpread * 4.0) * pow(1.0 - t, uFade));
    }
  }
  h = clamp(h + uExpo + (hash(gl_FragCoord.xy + fract(uTime) * 173.0) - 0.5) * uNoise * 0.18, 0.0, 1.0);
  if (uBands >= 2.0) h = (floor(h * uBands) + 0.5) / uBands;
  o = vec4(texture(uRamp, vec2(h * 0.996 + 0.002, 0.5)).rgb, 1.0);
}`;

/* s: { blur, noise (0–100), expo (-50–50), bands (0–12), up, lo, hi (0–255), ramp, curve,
   trail: { on, len, angle, bend, fade, spread (0–100) } } */
export const TERMICO = {
  frag: FRAG,
  uniforms: (s, { w, h, srcW, t }) => {
    const tr = s.trail || { on: false }, v = tr.on ? rastroVectors(tr, w / h) : { end: [0, 0], ctl: [0, 0] };
    return {
      uRes: [w, 1], uLod: Math.max(0, Math.log2(srcW / w)), uLo: s.lo / 255, uHi: s.hi / 255, uDark: s.up === 'escuro' ? 1 : 0,
      uBlur: s.blur / 100, uExpo: s.expo / 100, uNoise: s.noise / 100, uBands: s.bands, uTime: t,
      uTrail: tr.on ? 1 : 0, uTrailEnd: v.end, uTrailCtl: v.ctl, uFade: 0.4 + (tr.fade ?? 50) / 100 * 3, uSpread: (tr.spread ?? 30) / 100,
    };
  },
  textures: (s) => ({ uRamp: s.ramp, uCurve: s.curve }),
};
