// threshold.js — luminância → níveis → curva → corte em duas cores.
// Níveis e curva viram UMA tabela de 256 valores; o corte vira uma tabela de 0/1.
// Assim cada pixel custa duas consultas, e arrastar um controle redesenha na hora.

/* luminância (Rec. 709) de cada pixel; transparente conta como branco */
export function luminance(img) {
  const d = img.data, n = d.length / 4, out = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const l = 0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2], a = d[j + 3] / 255;
    out[i] = Math.round(l * a + 255 * (1 - a));   /* arredonda: sem isso o branco puro dá 254,999… e vira 254 */
  }
  return out;
}

export function histogram(lum, map) {
  const h = new Uint32Array(256);
  if (map) for (let i = 0; i < lum.length; i++) h[map[lum[i]]]++;
  else for (let i = 0; i < lum.length; i++) h[lum[i]]++;
  return h;
}

/* níveis: preto e branco de entrada + gama (1 = neutro, >1 clareia os meios-tons) */
export function levelsLUT({ black = 0, white = 255, gamma = 1 }) {
  const lut = new Uint8Array(256), span = Math.max(1, white - black);
  for (let v = 0; v < 256; v++) {
    const t = Math.min(1, Math.max(0, (v - black) / span));
    lut[v] = Math.round(Math.pow(t, 1 / gamma) * 255);
  }
  return lut;
}

/* tabela final: níveis → curva → corte (1 = fundo, 0 = tinta) */
export function toneLUT(levels, curve) {
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) lut[v] = curve[levels[v]];
  return lut;
}

export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/* pinta o resultado: cada pixel vira tinta ou fundo (clear = fundo transparente;
   keep = máscara opcional da cor retirada, 0 = transparente; rgb = cores da imagem: a tinta usa a cor original) */
export function render(lum, tone, threshold, inkHex, paperHex, out, clear = false, keep = null, rgb = null) {
  const ink = hex(inkHex), paper = hex(paperHex), cut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) cut[v] = tone[v] >= threshold ? 1 : 0;
  const d = out.data;
  for (let i = 0, j = 0; i < lum.length; i++, j += 4) {
    const on = cut[lum[i]], c = on ? paper : rgb ? [rgb[j], rgb[j + 1], rgb[j + 2]] : ink;
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = (on && clear) || (keep && !keep[i]) ? 0 : 255;
  }
  return out;
}
