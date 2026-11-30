// halftone.js — retícula de impressão: a imagem vira pontos numa grade inclinada, maiores onde é escuro.
// halftoneDots é pura: luminância → pontos em px da grade. drawHalftone e halftoneSVG desenham esses
// pontos num contexto 2D ou num texto SVG, em qualquer tamanho (é vetor, como o relevo).
//   · cobertura de cada célula = média do tom (níveis + curva) num quadrado do tamanho da célula;
//   · o ponto tem a ÁREA dessa cobertura (é assim que a retícula engana o olho), com um reforço
//     no fim para o preto fechar sem buracos entre os pontos;
//   · irregular: cada ponto anda e muda de tamanho um pouco (sorteio fixo por célula, não pisca);
//   · linha: cada fileira da grade vira uma faixa contínua que engrossa no escuro (gravura);
//   · fundir: desfoca os pontos e corta de novo, então os vizinhos grudam em gotas (só no PNG);
//   · cor da imagem: cada ponto leva a cor média da sua célula, em vez da tinta;
//   · cmyk: quatro retículas (ciano, magenta, amarelo e preto) em ângulos diferentes, multiplicadas
//     sobre o papel, como impressão colorida de revista.

export const SHAPES = ['circulo', 'quadrado', 'losango', 'linha'];
export const HT_PRESETS = {
  jornal: { shape: 'circulo', cell: 8, angle: 45, merge: 0, jitter: 0, grain: 0 },
  pop: { shape: 'circulo', cell: 20, angle: 15, merge: 0, jitter: 0, grain: 12 },
  gota: { shape: 'circulo', cell: 16, angle: 0, merge: 45, jitter: 35, grain: 35 },
  gravura: { shape: 'linha', cell: 7, angle: 30, merge: 0, jitter: 0, grain: 0 },
};

const hash = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };

/* tamanho do ponto (meia medida, em px da grade) para cobertura c (0–1) numa célula de lado s */
function size(shape, c, s) {
  if (shape === 'circulo') return s * Math.sqrt(c / Math.PI) * (1 + 0.26 * c * c);   /* em c = 1, r ≈ 0,71 s: fecha o canto */
  if (shape === 'losango') return s * Math.sqrt(c) * (1 + 0.41 * c * c) / 2;
  if (shape === 'linha') return s * c / 2;
  return s * Math.sqrt(c) / 2;   /* quadrado */
}

/* grade inclinada de células de lado `cell` (px da grade); em cada célula, cover(px, py, half) devolve
   [cobertura 0–1, cor ou null]. → [[x, y, r, i, j, cor], …] (i, j: célula, para emendar as linhas) */
function screen(w, h, { cell = 10, angle = 45, shape = 'circulo', jitter = 0 }, cover) {
  const s = Math.max(2, cell), a = angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const cx = w / 2, cy = h / 2, n = Math.ceil(Math.hypot(w, h) / s / 2) + 1, half = Math.max(1, Math.round(s / 2)), jit = jitter / 100;
  const dots = [];
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    /* centro da célula na grade inclinada */
    const u = (i + 0.5) * s, v = (j + 0.5) * s;
    const x = cx + u * ca - v * sa, y = cy + u * sa + v * ca;
    if (x < -s || y < -s || x > w + s || y > h + s) continue;
    const got = cover(Math.round(x), Math.round(y), half);
    if (!got || got[0] < 0.02) continue;
    let r = size(shape, got[0], s), dx = 0, dy = 0;
    if (jit) { dx = (hash(i, j, 1) - 0.5) * jit * s; dy = (hash(i, j, 2) - 0.5) * jit * s; r *= 1 + (hash(i, j, 3) - 0.5) * jit * 0.7; }
    dots.push([x + dx, y + dy, r, i, j, got[1]]);
  }
  return dots;
}
/* percorre um quadrado de lado 2·half em volta de (px, py); fn(q) recebe o índice do pixel; devolve quantos */
function around(w, h, px, py, half, fn) {
  let cnt = 0;
  for (let yy = Math.max(0, py - half); yy < Math.min(h, py + half); yy++)
    for (let xx = Math.max(0, px - half); xx < Math.min(w, px + half); xx++) { fn(yy * w + xx); cnt++; }
  return cnt;
}

/* lum: luminância w×h; tone: níveis+curva; { cell, angle (graus), shape, jitter (0–100) };
   rgb (opcional): cores da imagem w×h×4 → cada ponto ganha a cor média da célula
   → { dots, cell, angle, shape } */
export function halftoneDots(lum, tone, w, h, o, rgb = null) {
  const opts = { cell: 10, angle: 45, shape: 'circulo', jitter: 0, ...o };
  const dots = screen(w, h, opts, (px, py, half) => {
    let sum = 0, r0 = 0, g0 = 0, b0 = 0;   /* média do tom (e da cor) num quadrado do tamanho da célula */
    const cnt = around(w, h, px, py, half, (q) => { sum += tone[lum[q]]; if (rgb) { r0 += rgb[q * 4]; g0 += rgb[q * 4 + 1]; b0 += rgb[q * 4 + 2]; } });
    if (!cnt) return null;
    return [1 - sum / cnt / 255, rgb ? `rgb(${Math.round(r0 / cnt)},${Math.round(g0 / cnt)},${Math.round(b0 / cnt)})` : null];
  });
  return { dots, cell: Math.max(2, opts.cell), angle: opts.angle, shape: opts.shape };
}

/* cmyk: as quatro tintas de impressão, cada uma na sua retícula. Ângulos clássicos relativos ao do
   painel (que vira o do preto): ciano −30°, magenta +30°, amarelo −45°. A cor média da célula passa
   pelos níveis e pela curva canal a canal e vira C, M, Y, K (o preto tira o que as três têm em comum) */
export const CMYK_INKS = [['#00aeef', -30, 0], ['#ec008c', 30, 1], ['#fff200', -45, 2], ['#1c1c1c', 0, 3]];
export function halftoneCMYK(rgb, tone, w, h, o) {
  const opts = { cell: 10, angle: 45, shape: 'circulo', jitter: 0, ...o };
  const layers = CMYK_INKS.map(([ink, da, ch]) => {
    const angle = opts.angle + da;
    const dots = screen(w, h, { ...opts, angle }, (px, py, half) => {
      let r0 = 0, g0 = 0, b0 = 0;
      const cnt = around(w, h, px, py, half, (q) => { r0 += tone[rgb[q * 4]]; g0 += tone[rgb[q * 4 + 1]]; b0 += tone[rgb[q * 4 + 2]]; });
      if (!cnt) return null;
      const r = r0 / cnt / 255, g = g0 / cnt / 255, b = b0 / cnt / 255, k = 1 - Math.max(r, g, b);
      const v = ch === 3 ? k : k >= 0.999 ? 0 : (1 - [r, g, b][ch] - k) / (1 - k);
      return [v, null];
    });
    return { ink, angle, dots };
  });
  return { layers, dots: [], cell: Math.max(2, opts.cell), angle: opts.angle, shape: opts.shape };
}

/* um ponto no contexto (já escalado para px de saída) */
function dot(ctx, shape, x, y, r, a) {
  if (shape === 'circulo') { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); return; }
  const turn = shape === 'losango' ? a + Math.PI / 4 : a, ca = Math.cos(turn), sa = Math.sin(turn);
  const pts = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca]);
  ctx.moveTo(...pts[0]); pts.slice(1).forEach((p) => ctx.lineTo(...p)); ctx.closePath();
}

/* linha: junta os pontos de cada fileira (j) em trechos de células seguidas e devolve o contorno de cada
   faixa (borda de cima indo, borda de baixo voltando), já em px de saída: [{ poly, col? }].
   Com cor da imagem, cada faixa sai em pedaços, um por célula */
function bands(ht, k) {
  const a = ht.angle * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, half = ht.cell * k / 2;
  const rows = new Map();
  for (const d of ht.dots) { if (!rows.has(d[4])) rows.set(d[4], []); rows.get(d[4]).push(d); }
  const out = [];
  for (const row of rows.values()) {
    row.sort((p, q) => p[3] - q[3]);
    let run = [];
    const flush = () => {
      if (!run.length) return;
      const top = [], bot = [], f = run[0], l = run[run.length - 1];
      const ends = [[f[0] * k - ux * half, f[1] * k - uy * half, f[2] * k, f[5]], ...run.map(([x, y, r, , , c]) => [x * k, y * k, r * k, c]), [l[0] * k + ux * half, l[1] * k + uy * half, l[2] * k, l[5]]];
      for (const [x, y, r] of ends) { top.push([x + nx * r, y + ny * r]); bot.push([x - nx * r, y - ny * r]); }
      if (!f[5]) { out.push({ poly: [...top, ...bot.reverse()] }); run = []; return; }
      /* com cor: um trecho por vão entre pontas, na cor do ponto daquele vão */
      for (let q = 0; q < ends.length - 1; q++) out.push({ poly: [top[q], top[q + 1], bot[q + 1], bot[q]], col: ends[q === 0 ? 1 : q][3] });
      run = [];
    };
    for (const d of row) { if (run.length && d[3] !== run[run.length - 1][3] + 1) flush(); run.push(d); }
    flush();
  }
  return out;
}

/* desenha em W×H. { ink, paper (null = transparente), merge (0–100), grain (0–100) } */
export function drawHalftone(ctx, ht, gw, gh, W, H, { ink, paper, merge = 0, grain = 0 }) {
  const k = W / gw, s = ht.cell * k, grow = 1 + merge / 100 * 0.2;
  /* uma camada: um caminho por cor (sem cor da imagem, um só, na tinta da camada) */
  const paint = (c, L) => {
    const la = L.angle * Math.PI / 180;
    if (!L.dots.some((d) => d[5])) {   /* uma tinta só (ou uma camada do cmyk): tudo num caminho, sem guardar função por ponto */
      c.fillStyle = L.ink; c.beginPath();
      if (ht.shape === 'linha') for (const { poly } of bands({ ...ht, ...L }, k)) { c.moveTo(...poly[0]); for (let q = 1; q < poly.length; q++) c.lineTo(...poly[q]); c.closePath(); }
      else for (const [x, y, r] of L.dots) dot(c, ht.shape, x * k, y * k, r * k * grow, la);
      c.fill(); return;
    }
    const groups = new Map(), add = (col, fn) => { const key = col || L.ink; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(fn); };
    if (ht.shape === 'linha') for (const { poly, col } of bands({ ...ht, ...L }, k)) add(col, () => { c.moveTo(...poly[0]); poly.slice(1).forEach((pt) => c.lineTo(...pt)); c.closePath(); });
    else for (const [x, y, r, , , col] of L.dots) add(col, () => dot(c, ht.shape, x * k, y * k, r * k * grow, la));
    for (const [col, fns] of groups) { c.fillStyle = col; c.beginPath(); fns.forEach((f) => f()); c.fill(); }
  };
  const layers = ht.layers || [{ ink, angle: ht.angle, dots: ht.dots }], mix = ht.layers ? 'multiply' : 'source-over';
  const out = ctx;
  ctx.clearRect(0, 0, W, H);
  if (paper) { out.fillStyle = paper; out.fillRect(0, 0, W, H); }
  for (const L of layers) {
    out.globalCompositeOperation = mix;   /* cmyk: as tintas se multiplicam, como no papel */
    if (merge > 0) {   /* gotas: desfoca a camada dos pontos e corta o alfa no meio */
      const dots = new OffscreenCanvas(W, H), blur = new OffscreenCanvas(W, H), b = blur.getContext('2d', { willReadFrequently: true });
      paint(dots.getContext('2d'), L);
      b.filter = `blur(${Math.max(0.5, merge / 100 * s * 0.3)}px)`; b.drawImage(dots, 0, 0);
      const img = b.getImageData(0, 0, W, H), d = img.data;
      for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? Math.min(255, (d[i] - 110) * 8) : 0;   /* corte com 1 px de borda macia */
      b.putImageData(img, 0, 0);
      out.drawImage(blur, 0, 0);
    } else paint(out, L);
  }
  out.globalCompositeOperation = 'source-over';
  if (grain > 0) {   /* grão de papel: textura de ruído (feita uma vez por tamanho) em "overlay", recortada no alfa do desenho */
    const t = new OffscreenCanvas(W, H).getContext('2d');
    t.drawImage(ctx.canvas, 0, 0);
    t.globalAlpha = Math.min(1, grain / 100 * 0.75); t.globalCompositeOperation = 'overlay'; t.drawImage(grainTexture(W, H), 0, 0);
    t.globalAlpha = 1; t.globalCompositeOperation = 'destination-in'; t.drawImage(ctx.canvas, 0, 0);   /* fundo transparente continua vazio */
    ctx.clearRect(0, 0, W, H); ctx.drawImage(t.canvas, 0, 0);
  }
}

/* ruído cinza em volta do meio-tom (128 ± 64), sequência fixa: o papel não pisca a cada ajuste; guardado por tamanho */
let grainCache = { key: '', c: null };
function grainTexture(W, H) {
  if (grainCache.key === `${W}x${H}`) return grainCache.c;
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data;
  let seed = 7;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 128 + (seed / 4294967296 - 0.5) * 128;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  grainCache = { key: `${W}x${H}`, c };
  return c;
}

/* SVG em W×H px do arquivo; width/height com unidade (medida real). "fundir" e grão ficam de fora: são de raster */
export function halftoneSVG(ht, gw, gh, W, H, { ink, paper, clear, width, height }) {
  const k = W / gw, f = (v) => +v.toFixed(2);
  const fill = (col) => (col ? ` fill="${col}"` : '');   /* cor da imagem: cada elemento com a sua */
  const group = (L) => {
    const a = L.angle * Math.PI / 180;
    return ht.shape === 'linha'
      ? bands({ ...ht, ...L }, k).map(({ poly, col }) => `<path d="M${poly.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z"${fill(col)}/>`)
      : L.dots.map(([x, y, r, , , col]) => {
        if (ht.shape === 'circulo') return `<circle cx="${f(x * k)}" cy="${f(y * k)}" r="${f(r * k)}"${fill(col)}/>`;
        const deg = f((ht.shape === 'losango' ? a + Math.PI / 4 : a) * 180 / Math.PI);
        return `<rect x="${f(x * k - r * k)}" y="${f(y * k - r * k)}" width="${f(r * k * 2)}" height="${f(r * k * 2)}" transform="rotate(${deg} ${f(x * k)} ${f(y * k)})"${fill(col)}/>`;
      });
  };
  /* cmyk: um grupo por tinta, multiplicado (mix-blend-mode), como no papel */
  const layers = ht.layers || [{ ink, angle: ht.angle, dots: ht.dots }], blend = ht.layers ? ' style="mix-blend-mode:multiply"' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}">
${clear ? '' : `<rect width="${W}" height="${H}" fill="${paper}"/>\n`}${layers.map((L) => `<g fill="${L.ink}"${blend}>\n${group(L).join('\n')}\n</g>`).join('\n')}
</svg>
`;
}
