// text.js — texto como origem: desenha o texto com um degradê de opacidade sobre branco.
// O resultado entra no mesmo caminho de uma imagem aberta, então a opacidade vira tom
// e, no bitmap, densidade de pontos. Usa OffscreenCanvas, sem tocar no DOM.

export const FONTS = { grotesk: '"Space Grotesk", system-ui, sans-serif', mono: '"Space Mono", ui-monospace, monospace' };
export const DIRS = ['baixo', 'cima', 'direita', 'esquerda'];
const MAX = 8000;

/* { text, font, size, dir, from, to } → tela com o texto em preto, opacidade de `from` a `to` (0–1) */
export function textCanvas({ text, font = 'grotesk', size = 160, dir = 'baixo', from = 1, to = 0 }) {
  const lines = (text || ' ').split('\n'), css = `700 ${size}px ${FONTS[font] || FONTS.grotesk}`;
  const m = new OffscreenCanvas(1, 1).getContext('2d'); m.font = css;
  const lineH = Math.round(size * 1.1), pad = Math.round(size * 0.3);
  const tw = Math.max(1, ...lines.map((l) => Math.ceil(m.measureText(l).width)));
  const W = Math.min(MAX, tw + pad * 2), H = Math.min(MAX, lineH * lines.length + pad * 2);
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  /* o degradê cobre só a área do texto, não o respiro em volta */
  const [x0, y0, x1, y1] = { baixo: [0, pad, 0, H - pad], cima: [0, H - pad, 0, pad], direita: [pad, 0, W - pad, 0], esquerda: [W - pad, 0, pad, 0] }[dir] || [0, pad, 0, H - pad];
  const g = x.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, `rgba(0,0,0,${from})`); g.addColorStop(1, `rgba(0,0,0,${to})`);
  x.font = css; x.fillStyle = g; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, pad, pad + lineH * (i + 0.5)));
  return c;
}
