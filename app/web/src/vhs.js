// vhs.js — fita VHS gasta, para vídeo e foto, em WebGL2 (gl.js). Como uma fita de verdade:
//   · a cor (I e Q, no espaço YIQ da TV analógica) tem bem menos resolução que o brilho (Y):
//     é borrada na horizontal e chega atrasada, então vaza para a direita das formas;
//   · a imagem ondula devagar (fita esticada) e treme linha a linha;
//   · uma faixa de desalinho (tracking) desce pela tela, empurrando as linhas e trazendo chuvisco;
//   · as últimas linhas de baixo entortam (troca de cabeça); chuvisco e riscos brancos por cima;
//   · o preto não é preto nem o branco é branco: a fita tira o contraste das pontas.

export const VHS_PRESETS = {
  locadora: { warp: 35, noise: 25, bleed: 55, track: 15 },
  gravada: { warp: 60, noise: 45, bleed: 75, track: 45 },
  limpa: { warp: 12, noise: 10, bleed: 35, track: 0 },
};

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uWarp, uNoise, uBleed, uTrack, uTime;
in vec2 vUv; out vec4 o;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise1(float x){ float i = floor(x); return mix(hash(vec2(i, 0.0)), hash(vec2(i + 1.0, 0.0)), smoothstep(0.0, 1.0, fract(x))); }
const mat3 TO_YIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
const mat3 TO_RGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
vec3 yiq(vec2 uv, float lod){ vec4 c = textureLod(uSrc, uv, lod); return TO_YIQ * (c.rgb * c.a + (1.0 - c.a)); }

void main(){
  vec2 uv = vUv;
  float y = uv.y, line = floor(gl_FragCoord.y / max(1.0, uRes.y / 480.0)), frame = floor(uTime * 30.0);

  /* fita esticada: ondulação lenta + tremida por linha */
  uv.x += (noise1(y * 5.0 + uTime * 1.2) - 0.5) * 0.014 * uWarp + (hash(vec2(line, frame)) - 0.5) * 0.0025 * uWarp;
  /* desalinho: faixa que desce pela tela */
  float band = smoothstep(0.07, 0.0, abs(y - (1.0 - fract(uTime * 0.06 + 0.35)))) * uTrack;
  uv.x += band * (hash(vec2(line, frame)) - 0.3) * 0.07;
  /* troca de cabeça: as linhas de baixo entortam */
  float head = smoothstep(0.04, 0.0, y) * uWarp;
  uv.x += head * 0.05 * (0.5 + hash(vec2(line, frame)));

  /* brilho quase nítido; cor borrada na horizontal e atrasada para a direita */
  float px = 1.0 / uRes.x;
  float Y = (yiq(uv - vec2(px, 0.0), 0.0).x + yiq(uv, 0.0).x * 2.0 + yiq(uv + vec2(px, 0.0), 0.0).x) * 0.25;
  vec2 IQ = vec2(0.0);
  for (int i = 0; i < 8; i++) IQ += yiq(uv - vec2((float(i) / 7.0 - 0.25) * uBleed * 0.035, 0.0), 1.5).yz;
  IQ *= 1.12 / 8.0;
  vec3 col = TO_RGB * vec3(Y, IQ);

  /* chuvisco, riscos brancos curtos e o ruído da faixa */
  float n = hash(gl_FragCoord.xy + fract(uTime) * 311.0);
  col += (n - 0.5) * 0.22 * uNoise + band * (n - 0.3) * 0.6;
  float streak = step(0.997 - uNoise * 0.004, hash(vec2(line, frame))) * step(0.6, hash(vec2(floor(gl_FragCoord.x / 60.0), line + frame)));
  col = mix(col, vec3(1.0), streak * 0.75);
  col = mix(col, vec3(0.0), head * 0.4);
  /* contraste de fita: preto levantado, branco amolecido e quente */
  col = mix(vec3(0.035, 0.03, 0.045), vec3(0.96, 0.94, 0.9), clamp(col, 0.0, 1.0));
  o = vec4(col, 1.0);
}`;

/* s: { warp, noise, bleed, track } de 0 a 100 */
export const VHS = {
  frag: FRAG,
  uniforms: (s, { w, h, t }) => ({
    uRes: [w, h], uWarp: s.warp / 100, uNoise: s.noise / 100, uBleed: s.bleed / 100, uTrack: s.track / 100, uTime: t,
  }),
};
