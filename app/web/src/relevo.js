// relevo.js — linhas de relevo (ridgeline, à la Unknown Pleasures): a imagem vira linhas
// horizontais empilhadas que sobem onde ela é clara (ou escura).
// ridgePaths é pura: luminância → linhas em coordenadas 0–1. drawRidges e ridgeSVG desenham
// essas linhas num contexto 2D ou num texto SVG, em qualquer tamanho (é vetor).

const MAX_POINTS = 600;   /* pontos por linha: suave na tela, leve no SVG */

/* lum: luminância da grade (w×h); tone: tabela níveis+curva; keep: máscara da cor retirada (opcional).
   { lines, amp (0–100), up: 'claro'|'escuro' } → [{ base, pts: [[x, y], …] }] com x, y de 0 a 1 */
export function ridgePaths(lum, tone, w, h, { lines = 60, amp = 45, up = 'claro' }, keep = null) {
  /* altura máx. = até 6 vãos entre linhas; reserva esse espaço em cima para o pico da 1ª linha caber */
  const out = [], g = 6 * amp / 100 / (lines + 1), lift = g / (1 + g), gap = (1 - lift) / (lines + 1);
  const n = Math.min(MAX_POINTS, w), dark = up === 'escuro';
  for (let l = 0; l < lines; l++) {
    /* a linha fica deslocada pela reserva, mas lê a faixa dela na imagem inteira (média das fileiras:
       sem isso, uma fileira só dá degraus e serrilhado) */
    const base = lift + gap * (l + 1), pts = [];
    const r0 = Math.min(h - 1, Math.floor(l / lines * h)), r1 = Math.max(r0 + 1, Math.min(h, Math.floor((l + 1) / lines * h)));
    for (let k = 0; k < n; k++) {
      const c0 = Math.floor(k / n * w), c1 = Math.max(c0 + 1, Math.floor((k + 1) / n * w));
      let sum = 0, cnt = 0;
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
        const i = r * w + c;
        if (keep && !keep[i]) continue;   /* o que saiu do fundo não conta */
        sum += tone[lum[i]]; cnt++;
      }
      let v = cnt ? sum / cnt / 255 : 0;   /* faixa toda retirada: fica plana */
      if (dark && cnt) v = 1 - v;
      pts.push([k / (n - 1), base - v * lift]);
    }
    out.push({ base, pts });
  }
  return out;
}

/* desenha em W×H px. fill = linhas da frente escondem as de trás.
   Sem cor de fundo (paper = null), o que fica escondido é apagado: o fundo continua transparente. */
export function drawRidges(ctx, paths, W, H, { ink, paper, stroke, fill }) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = stroke; ctx.strokeStyle = ink;
  for (const { pts } of paths) {
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)));
    if (fill) {   /* fecha até o pé da imagem e cobre o que ficou atrás */
      ctx.save();
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
      ctx.globalCompositeOperation = 'destination-out'; ctx.fill();
      ctx.restore();
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)));
    }
    ctx.stroke();
  }
  if (paper) { ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

/* SVG em W×H px; width/height podem vir em unidade física (ex.: "210mm") para abrir no tamanho real.
   Com fill, cada linha é um polígono na cor do fundo (no SVG não dá para "apagar");
   clear = sem retângulo de fundo. */
export function ridgeSVG(paths, W, H, { ink, paper, clear, stroke, fill, width = `${W}`, height = `${H}` }) {
  const f = (v) => +v.toFixed(2);
  const body = paths.map(({ pts }) => {
    const d = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${f(x * W)} ${f(y * H)}`).join('');
    return fill
      ? `<path d="${d}L${W} ${H}L0 ${H}Z" fill="${paper}" stroke="none"/><path d="${d}"/>`
      : `<path d="${d}"/>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}">
${clear ? '' : `<rect width="${W}" height="${H}" fill="${paper}"/>`}
<g fill="none" stroke="${ink}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round">
${body}
</g>
</svg>
`;
}
