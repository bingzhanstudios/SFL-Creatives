// bitmap.js — imagem em 1 bit: tinta ou fundo, com os meios-tons virando padrão de pontos.
// Recebe a luminância já na grade do bitmap (um valor por ponto) e a tabela de tons
// (níveis + curva, a mesma do threshold). Devolve um 0/1 por ponto: 1 = fundo, 0 = tinta.
import { hex } from './threshold.js';

export const METHODS = ['difusao', 'atkinson', 'ordenado'];

/* Bayer 8×8: limiares espalhados de forma regular, o padrão de grade clássico */
const BAYER = (() => {
  const m = new Uint8Array(64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    let v = 0, a = x, b = x ^ y;
    for (let bit = 0; bit < 3; bit++) { v = (v << 2) | ((b & 1) << 1) | (a & 1); a >>= 1; b >>= 1; }
    m[y * 8 + x] = v;
  }
  return m;
})();

export function dither(lum, tone, w, h, method) {
  const n = w * h, bits = new Uint8Array(n);
  if (method === 'ordenado') {
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      bits[i] = tone[lum[i]] >= (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) * 4 ? 1 : 0;
    }
    return bits;
  }
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = tone[lum[i]];
  /* difusão: o erro de cada ponto vai para os vizinhos ainda não visitados */
  const atk = method === 'atkinson';
  for (let y = 0; y < h; y++) {
    /* Floyd–Steinberg em zigue-zague (evita "minhocas" na mesma direção) */
    const rev = !atk && (y & 1), dir = rev ? -1 : 1;
    for (let k = 0; k < w; k++) {
      const x = rev ? w - 1 - k : k, i = y * w + x, t = tone[lum[i]];
      /* branco ou preto puro fica como está e absorve o erro: fundo limpo, sem pontos soltos */
      if (t === 255 || t === 0) { bits[i] = t ? 1 : 0; continue; }
      const v = g[i], on = v >= 128 ? 1 : 0;
      bits[i] = on;
      const e = v - (on ? 255 : 0);
      if (atk) {   /* Atkinson: espalha só 6/8 do erro, contraste mais seco */
        const f = e / 8;
        spread(g, w, h, x + 1, y, f); spread(g, w, h, x + 2, y, f);
        spread(g, w, h, x - 1, y + 1, f); spread(g, w, h, x, y + 1, f); spread(g, w, h, x + 1, y + 1, f);
        spread(g, w, h, x, y + 2, f);
      } else {
        spread(g, w, h, x + dir, y, e * 7 / 16);
        spread(g, w, h, x - dir, y + 1, e * 3 / 16); spread(g, w, h, x, y + 1, e * 5 / 16); spread(g, w, h, x + dir, y + 1, e / 16);
      }
    }
  }
  return bits;
}
function spread(g, w, h, x, y, e) { if (x >= 0 && x < w && y < h) g[y * w + x] += e; }

/* pinta os bits: 1 = fundo, 0 = tinta (clear = fundo transparente; keep = máscara da cor retirada;
   rgb = cores da imagem: a tinta usa a cor original) */
export function paint(bits, inkHex, paperHex, out, clear = false, keep = null, rgb = null) {
  const ink = hex(inkHex), paper = hex(paperHex), d = out.data;
  for (let i = 0, j = 0; i < bits.length; i++, j += 4) {
    const c = bits[i] ? paper : rgb ? [rgb[j], rgb[j + 1], rgb[j + 2]] : ink;
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = (bits[i] && clear) || (keep && !keep[i]) ? 0 : 255;
  }
  return out;
}
