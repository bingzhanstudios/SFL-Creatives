// contorno.js: de máscara a contorno, e contorno com poucos pontos. Usado pelo Laço (app.js) e pelo recorte de
// objeto com IA (objeto.js, no Worker). Pontos sempre em fração da imagem (0 a 1).

/* o contorno à mão (ou da IA) vira poucos pontos (Douglas-Peucker): o desenho usa uma curva suave entre eles, então
   bastam poucas alças. max: o máximo de pontos (a tolerância cresce até caber) */
export function simplify(pts, eps = 0.003, max = 24) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay);
    for (let i = a + 1; i < b; i++) {   /* laço fechado: começo e fim no mesmo ponto, então vale a distância até ele */
      const d = L < 1e-6 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  const out = pts.filter((_, i) => keep[i]);
  if (out.length > max && eps < 0.05) return simplify(pts, eps * 1.4, max);
  return out.length >= 3 ? out : pts;
}

/* abertura (afina e engrossa de volta, em quadrado de raio r): some o que for mais fino que 2r+1 px, como uma faixa
   do fundo grudada na borda do objeto, e o resto volta ao tamanho de antes */
function pass(m, w, h, r, keep) {   /* keep 1: mínimo (afina), 0: máximo (engrossa); horizontal e depois vertical */
  const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let n = 0; const row = y * w;
    for (let x = -r; x < w; x++) {
      const a = x + r; if (a < w && m[row + a]) n++;
      const b = x - r - 1; if (b >= 0 && m[row + b]) n--;
      if (x >= 0) { const span = Math.min(w - 1, x + r) - Math.max(0, x - r) + 1; t[row + x] = keep ? (n === span ? 1 : 0) : (n > 0 ? 1 : 0); }
    }
  }
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = -r; y < h; y++) {
      const a = y + r; if (a < h && t[a * w + x]) n++;
      const b = y - r - 1; if (b >= 0 && t[b * w + x]) n--;
      if (y >= 0) { const span = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1; o[y * w + x] = keep ? (n === span ? 1 : 0) : (n > 0 ? 1 : 0); }
    }
  }
  return o;
}
export const opening = (m, w, h, r) => (r > 0 ? pass(pass(m, w, h, r, 1), w, h, r, 0) : m);

/* o maior pedaço da máscara (m: 1 = objeto), sem os furos: devolve outra máscara só com ele */
export function biggest(m, w, h) {
  const lab = new Int32Array(w * h), q = new Int32Array(w * h);
  let best = 0, bestN = 0, id = 0;
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || lab[s]) continue;
    id++; let n = 0, qh = 0, qt = 0; q[qt++] = s; lab[s] = id;
    while (qh < qt) {
      const i = q[qh++], x = i % w; n++;
      if (x > 0 && m[i - 1] && !lab[i - 1]) { lab[i - 1] = id; q[qt++] = i - 1; }
      if (x < w - 1 && m[i + 1] && !lab[i + 1]) { lab[i + 1] = id; q[qt++] = i + 1; }
      if (i >= w && m[i - w] && !lab[i - w]) { lab[i - w] = id; q[qt++] = i - w; }
      if (i < w * (h - 1) && m[i + w] && !lab[i + w]) { lab[i + w] = id; q[qt++] = i + w; }
    }
    if (n > bestN) { bestN = n; best = id; }
  }
  const out = new Uint8Array(w * h);
  if (best) for (let i = 0; i < out.length; i++) out[i] = lab[i] === best ? 1 : 0;
  return { mask: out, area: bestN };
}

/* a borda de fora do pedaço (Moore: anda pela borda sempre virando para o lado de dentro), em fração da imagem */
export function maskContour(m, w, h, max = 40) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
  let s = -1; for (let i = 0; i < w * h; i++) if (m[i]) { s = i; break; }
  if (s < 0) return null;
  const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const sx = s % w, sy = (s / w) | 0, pts = [[sx, sy]];
  let x = sx, y = sy, dir = 6, guard = w * h * 2;
  do {
    let k = 0;
    for (; k < 8; k++) { const d = (dir + 6 + k) % 8, nx = x + D[d][0], ny = y + D[d][1]; if (at(nx, ny)) { x = nx; y = ny; dir = d; break; } }
    if (k === 8) break;   /* um pixel sozinho */
    pts.push([x, y]);
  } while ((x !== sx || y !== sy) && --guard > 0);
  if (pts.length < 3) return null;
  return simplify(pts.map(([px, py]) => [(px + 0.5) / w, (py + 0.5) / h]), 0.0012, max);
}
