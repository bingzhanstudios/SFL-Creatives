// lut.js — lê LUTs .cube (o formato do Resolve, do Premiere e das câmeras) para o look do clipe. Puro.
// Adaptado do parser de cube-lut.ts do OpenReel Video (MIT, © 2024-2026 Augustus Otu e colaboradores; ver
// LICENSE-openreel.txt): TITLE, LUT_1D_SIZE / LUT_3D_SIZE, DOMAIN_MIN / DOMAIN_MAX, comentários; erros com a linha.
// A LUT 1D vira uma 3D de 17 (a placa de vídeo só usa a 3D). Os valores ficam em ponto flutuante.

export class LutError extends Error {}

export function parseCube(text) {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\r|\n/);
  let title = null, kind = null, size = 0, dmin = [0, 0, 0], dmax = [1, 1, 1], vals = null, n = 0;
  const num = (t, ln) => { const v = Number(t); if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) || !Number.isFinite(v)) throw new LutError(`Número inválido "${t}" (linha ${ln})`); return v; };
  for (let i = 0; i < lines.length; i++) {
    const ln = i + 1; let l = lines[i];
    if (/^\s*TITLE\b/.test(l)) { const q = /^\s*TITLE\s+"([^"]*)"/.exec(l); title = q ? q[1] : l.replace(/^\s*TITLE\s*/, '').replace(/#.*$/, '').trim(); continue; }
    const h = l.indexOf('#'); if (h >= 0) l = l.slice(0, h); l = l.trim(); if (!l) continue;
    const tk = l.split(/\s+/), kw = tk[0];
    if (/^[A-Za-z_]/.test(kw)) {
      if (kw === 'LUT_1D_SIZE' || kw === 'LUT_3D_SIZE') {
        if (kind) throw new LutError(`Tamanho declarado duas vezes (linha ${ln})`);
        kind = kw === 'LUT_1D_SIZE' ? '1d' : '3d'; size = Math.round(num(tk[1], ln));
        if (size < 2 || size > (kind === '1d' ? 65536 : 256)) throw new LutError(`Tamanho ${size} fora do limite (linha ${ln})`);
        vals = new Float32Array((kind === '1d' ? size : size ** 3) * 3);
      } else if (kw === 'DOMAIN_MIN') dmin = tk.slice(1, 4).map((t) => num(t, ln));
      else if (kw === 'DOMAIN_MAX') dmax = tk.slice(1, 4).map((t) => num(t, ln));
      continue;
    }
    if (tk.length !== 3) throw new LutError(`Esperava 3 números por linha, veio ${tk.length} (linha ${ln})`);
    if (!vals) throw new LutError(`Dados antes do tamanho da LUT (linha ${ln})`);
    if (n + 3 > vals.length) throw new LutError(`Linhas demais para o tamanho ${size} (linha ${ln})`);
    vals[n++] = num(tk[0], ln); vals[n++] = num(tk[1], ln); vals[n++] = num(tk[2], ln);
  }
  if (!vals) throw new LutError('O arquivo não diz o tamanho da LUT (LUT_3D_SIZE)');
  if (n !== vals.length) throw new LutError(`A LUT veio incompleta: ${n / 3} de ${vals.length / 3} linhas`);
  if (kind === '1d') {   /* 1D → 3D de 17: cada canal pela sua curva */
    const S = 17, out = new Float32Array(S ** 3 * 3), at = (c, t) => { const p = t * (size - 1), i0 = Math.floor(p), i1 = Math.min(size - 1, i0 + 1), f = p - i0; return vals[i0 * 3 + c] * (1 - f) + vals[i1 * 3 + c] * f; };
    for (let b = 0; b < S; b++) for (let g = 0; g < S; g++) for (let r = 0; r < S; r++) { const o = ((b * S + g) * S + r) * 3; out[o] = at(0, r / (S - 1)); out[o + 1] = at(1, g / (S - 1)); out[o + 2] = at(2, b / (S - 1)); }
    return { title, size: S, dmin, dmax, data: out };
  }
  return { title, size, dmin, dmax, data: vals };
}
