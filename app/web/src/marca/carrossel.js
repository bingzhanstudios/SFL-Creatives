// carrossel.js — modelo "Carrossel de criativos" do safelayer marca: as artes da marca passando em fila, uma de
// cada vez em destaque, com título e subtítulo. Puro: desenha o quadro do instante t num contexto 2D (a prévia e a
// exportação usam a mesma função, então o vídeo sai igual ao que se vê). O tempo fecha em laço: depois da última
// foto vem a primeira, sem emenda.
import { FONT } from './kit.js';   /* as fontes do kit da marca */
export const CARROSSEL = {
  id: 'carrossel', name: 'Carrossel de criativos', desc: 'As artes passando em fila, uma de cada vez em destaque',
  defaults: { style: 'passo', per: 1.6, size: 64, gap: 5, radius: 16, card: 'retrato', bg: '#0b0b0c', title: '', sub: '', ink: '#ffffff', dim: 45 },
  duration: (o, n) => Math.max(1, n) * o.per,
};
export const STYLES = { passo: 'Passo', deslizar: 'Deslizar', leque: 'Leque' };
export const CARDS = { retrato: ['Retrato', 4 / 5], quadrado: ['Quadrado', 1], paisagem: ['Paisagem', 16 / 9], story: ['Story', 9 / 16] };

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/* onde a fila está (em cartões): no Passo desliza em 40% do tempo de cada foto e para no resto */
function progress(o, t) {
  const k = t / o.per;
  if (o.style === 'deslizar') return k;
  const i = Math.floor(k), f = k - i;
  return i + ease(Math.min(1, f / 0.4));
}
function rounded(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
/* a imagem cobrindo o cartão (corta o que sobra, como object-fit: cover) */
function cover(g, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; if (!iw || !ih) return;
  const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
  g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

export function render(g, W, H, t, o, imgs) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = o.bg; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), hasText = !!(o.title || o.sub);
  const ch = Math.min(H * (hasText ? 0.62 : 0.8), u * (o.size / 100) * 1.25), cw = ch * CARDS[o.card][1], step = cw + (u * o.gap) / 100;
  const cy = H * (hasText ? 0.44 : 0.5), n = imgs.length;
  if (!n) {   /* sem fotos: o lugar delas, para mostrar o que o modelo espera */
    for (let d = -2; d <= 2; d++) {
      const s = 1 - Math.min(1, Math.abs(d)) * 0.16, w = cw * s, h = ch * s;
      g.globalAlpha = 1 - Math.min(0.75, Math.abs(d) * 0.3); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, u / 400); g.setLineDash([u / 90, u / 110]);
      rounded(g, W / 2 + d * step - w / 2, cy - h / 2, w, h, (o.radius / 100) * u * 0.2); g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = `500 ${Math.round(u * 0.03)}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Escolha as fotos no painel', W / 2, cy);
  } else {
    const p = progress(o, t), base = Math.floor(p), frac = p - base, reach = Math.ceil(W / 2 / step) + 2;
    const cards = [];
    for (let d = -reach; d <= reach; d++) cards.push({ rel: d - frac, img: imgs[(((base + d) % n) + n) % n] });
    cards.sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel));   /* o do meio por cima */
    for (const { rel, img } of cards) {
      const a = Math.min(1, Math.abs(rel)), s = 1 - a * 0.16, w = cw * s, h = ch * s, x = W / 2 + rel * step;
      if (x + w < 0 || x - w > W) continue;
      g.save();
      g.translate(x, cy);
      if (o.style === 'leque') {   /* perspectiva: os de fora giram para trás, como um leque */
        const ang = Math.max(-1, Math.min(1, rel)) * 0.9;
        g.transform(Math.cos(ang), Math.sin(ang) * 0.12, 0, 1, 0, 0);
      }
      rounded(g, -w / 2, -h / 2, w, h, (o.radius / 100) * u * 0.2); g.clip();
      cover(g, img, -w / 2, -h / 2, w, h);
      if (a > 0.01 && o.dim) { g.fillStyle = o.bg; g.globalAlpha = a * (o.dim / 100); g.fillRect(-w / 2, -h / 2, w, h); }
      g.restore();
    }
  }
  if (hasText) {   /* título e subtítulo embaixo, na fonte da marca */
    g.globalAlpha = 1; g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const ty = cy + ch / 2 + u * 0.11;
    if (o.title) { g.font = `700 ${Math.round(u * 0.058)}px ${FONT.title}`; g.fillText(o.title, W / 2, ty, W * 0.9); }
    if (o.sub) { g.globalAlpha = 0.72; g.font = `500 ${Math.round(u * 0.028)}px ${FONT.text}`; g.fillText(o.sub, W / 2, ty + u * (o.title ? 0.055 : 0), W * 0.9); g.globalAlpha = 1; }
  }
}
