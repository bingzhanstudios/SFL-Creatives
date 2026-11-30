// fundo.js — retirar uma cor do fundo da imagem (parede branca, tela verde...).
// Gera uma máscara por pixel: 1 = fica, 0 = sai (transparente na saída).
// A distância é no RGB, de 0 (cor idêntica) a 100 (preto ↔ branco). Pixel já transparente também sai.
import { hex } from './threshold.js';

const MAX = Math.sqrt(3 * 255 * 255);

export function keyMask(img, keyHex, tolerance) {
  const d = img.data, n = d.length / 4, keep = new Uint8Array(n), [kr, kg, kb] = hex(keyHex), lim = tolerance / 100 * MAX;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const dr = d[j] - kr, dg = d[j + 1] - kg, db = d[j + 2] - kb;
    keep[i] = d[j + 3] >= 128 && Math.sqrt(dr * dr + dg * dg + db * db) > lim ? 1 : 0;
  }
  return keep;
}
