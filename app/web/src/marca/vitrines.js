// vitrines.js — as vitrines do safelayer marca: o portfólio do cliente (prints, fotos, vídeos) passando em
// sequência, com começo, meio e fim. Cada movimento foi medido quadro a quadro na referência (posição, tempo de
// cada passo, curva de suavização, tamanhos) e escrito aqui com esses números; nada no olho.
// A duração sai das peças: período de cada peça × quantas o usuário pôs (mais peças, vídeo mais longo).
// Puro: desenha o instante t num contexto 2D (prévia e exportação usam a mesma função).

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mod = (a, n) => ((a % n) + n) % n;
/* saída suave: começa na velocidade máxima e vai freando (o expoente sai da medição de cada vitrine) */
const outPow = (p) => (u) => 1 - Math.pow(1 - clamp(u), p);
const aspectOf = (img) => (img && (img.naturalWidth || img.videoWidth || img.width) ? (img.naturalWidth || img.videoWidth || img.width) / (img.naturalHeight || img.videoHeight || img.height) : 16 / 9);
const RATIOS = { '16:9': 16 / 9, '4:3': 4 / 3, '3:2': 3 / 2, '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16 };

/* a peça num cartão de proporção r: Cortar preenche o cartão, Caber mostra a peça inteira */
function card(g, img, x, y, w, h, radius, fit = 'cortar') {
  g.save();
  g.beginPath(); g.roundRect(x, y, w, h, radius); g.clip();
  if (img) {
    const a = aspectOf(img), r = w / h;
    let dw, dh;
    if ((fit === 'cortar') === (a > r)) { dh = h; dw = h * a; } else { dw = w; dh = w / a; }
    if (fit !== 'cortar') { g.fillStyle = '#000'; g.fillRect(x, y, w, h); }
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else { g.fillStyle = '#2a2a2e'; g.fillRect(x, y, w, h); }
  g.restore();
}
/* o tamanho do cartão: size% da largura na proporção da mídia, sem passar de 80% da altura */
function cardSize(W, H, o) {
  const r = RATIOS[o.media] || 16 / 9;
  let w = (o.size / 100) * W, h = w / r;
  if (h > H * 0.8) { h = H * 0.8; w = h * r; }
  return { w, h };
}
function background(g, W, H, o) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H); }

/* ---------- Deslize (referência: Slide) ----------
   Medido: uma troca a cada 1,633 s; o deslize leva 0,62 s e anda um passo inteiro (o cartão + o espaço = 75% da
   largura) da esquerda para a direita, começando rápido e freando (1 − (1 − u)³; desvio máximo de 1% da
   referência em 5 trocas); depois a peça fica 1,013 s parada no centro. Cartão de 69,5% da largura, 16:9, espaço de 5,5%; os vizinhos aparecem nas
   bordas. Em laço: depois da última peça volta a primeira. */
const DESLIZE = {
  name: 'Deslize', desc: 'Cada peça entra por uma borda, para no centro e sai pela outra', icon: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M2 9v6M22 9v6"/>',
  defaults: { hold: 1.013, size: 69.5, gap: 5.5, radius: 0.5, media: '16:9', fit: 'cortar', bg: '#0e0e0f' },
  move: 0.62, curve: outPow(3),
  period: (o) => DESLIZE.move + o.hold,
  duration: (o, n) => DESLIZE.period(o) * Math.max(1, n),
  render(g, W, H, t, o, imgs) {
    background(g, W, H, o);
    const n = Math.max(1, imgs.length), P = DESLIZE.period(o), k = Math.floor(t / P), u = (t - k * P) / DESLIZE.move;
    const p = k + DESLIZE.curve(u);   /* quantas peças já passaram (com a fração do deslize) */
    const { w, h } = cardSize(W, H, o), step = w + (o.gap / 100) * W, rad = (o.radius / 100) * W;
    for (let j = Math.floor(p) - 2; j <= Math.floor(p) + 3; j++) {
      const cx = W / 2 + (p - j) * step;   /* a peça j entra pela esquerda e sai pela direita */
      if (cx + w / 2 < 0 || cx - w / 2 > W) continue;
      card(g, imgs[mod(j, n)], cx - w / 2, H / 2 - h / 2, w, h, rad, o.fit);
    }
  },
};

export const VITRINES = { deslize: DESLIZE };
export const VITRINES_DEFAULTS = Object.fromEntries(Object.entries(VITRINES).map(([k, v]) => [k, v.defaults]));
export function renderVitrine(kind, g, W, H, t, o, imgs) { VITRINES[kind].render(g, W, H, t, o, imgs); }
