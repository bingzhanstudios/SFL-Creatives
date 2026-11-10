// cenas.js — três cenas de apresentação de criativos do safelayer marca, e o reel que encadeia as três:
//   · pilha: as fotos trocam rápido no centro, empilhadas (as anteriores aparecem atrás);
//   · clique: um cursor seleciona a foto principal, um botão com o texto da marca aparece, o cursor clica e a
//     imagem se transforma (luz passando e um leve zoom), como numa demonstração de produto;
//   · colagem: a foto principal encolhe e as outras voam de fora para formar uma colagem espalhada, que se afasta.
// Puro: desenha o instante t num contexto 2D (prévia e exportação usam a mesma função). A primeira foto é a
// principal (a que a pilha mostra por último, a que o cursor escolhe e o centro da colagem).
import { FONT } from './kit.js';   /* a fonte de texto do kit da marca */
export const CENAS_DEFAULTS = { bg: '#ffffff', accent: '#8b5cf6', label: 'Gerar vídeo', per: 0.16, size: 70, cursor: true };
const CLICK = 2.4, COLLAGE = 2.6;
export const pilhaDur = (o, n) => Math.max(1, n) * o.per + 0.35;
export const DURATION = {
  pilha: (o, n) => pilhaDur(o, n),
  clique: () => CLICK,
  colagem: () => COLLAGE,
  reel: (o, n) => pilhaDur(o, n) + CLICK + COLLAGE,
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
const spring = (x) => { x = clamp(x); return x === 0 ? 0 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 9); };   /* passa do ponto e volta */
const seg = (t, a, b) => clamp((t - a) / (b - a));
const aspect = (img) => (img && (img.naturalWidth || img.width) && (img.naturalHeight || img.height) ? (img.naturalWidth || img.width) / (img.naturalHeight || img.height) : 0.75);
function photo(g, img, cx, cy, h, { scale = 1, alpha = 1, radius = 0, maxW = Infinity } = {}) {   /* a foto inteira (sem cortar), centrada, altura h (e no máximo maxW de largura) */
  if (!img) return null;
  h = Math.min(h, maxW / aspect(img));
  const w = h * aspect(img) * scale, hh = h * scale, x = cx - w / 2, y = cy - hh / 2;
  g.save(); g.globalAlpha = alpha;
  if (radius) { g.beginPath(); g.roundRect(x, y, w, hh, radius); g.clip(); }
  g.drawImage(img, x, y, w, hh); g.restore();
  return { x, y, w, h: hh };
}
/* a ordem da pilha: as outras fotos e, por último, a principal */
const stackOrder = (imgs) => (imgs.length > 1 ? [...imgs.slice(1), imgs[0]] : imgs);

/* ---------- pilha ---------- */
function pilha(g, W, H, t, o, imgs) {
  const list = stackOrder(imgs), n = list.length, h = H * (o.size / 100);
  const i = Math.min(n - 1, Math.floor(t / o.per)), f = (t - i * o.per) / o.per;
  for (let d = Math.min(2, i); d >= 1; d--) {   /* as anteriores, atrás, um pouco maiores e esmaecidas: o rastro da pilha */
    photo(g, list.at(i - d), W / 2, H / 2, h, { scale: 1 + d * 0.035, alpha: 0.55 - d * 0.15 });
  }
  photo(g, list.at(i), W / 2, H / 2, h, { scale: 1.05 - 0.05 * out(f / 0.5) });
}

/* ---------- clique ---------- */
function cursor(g, x, y, s, press) {   /* a seta do mouse, desenhada (branca com contorno escuro) */
  g.save(); g.translate(x, y); g.scale(s * (press ? 0.86 : 1), s * (press ? 0.86 : 1));
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(6, 16.5); g.lineTo(10.5, 26); g.lineTo(14.5, 24.2); g.lineTo(10, 15); g.lineTo(17.5, 15); g.closePath();
  g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#0b0b0c'; g.lineJoin = 'round'; g.stroke(); g.restore();
}
function clique(g, W, H, t, o, imgs) {
  const img = imgs[0], h = H * (o.size / 100), u = Math.min(W, H);
  /* a imagem se transforma depois do clique: zoom lento e uma faixa de luz passando */
  const tf = seg(t, 1.45, CLICK), z = 1 + 0.06 * ease(tf);
  const r = photo(g, img, W / 2, H / 2, h, { scale: z });
  if (!r) return;
  if (tf > 0 && tf < 1) {
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    const sx = r.x - r.w + (r.w * 2.2) * ease(tf), gr = g.createLinearGradient(sx, r.y, sx + r.w * 0.6, r.y + r.h);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(r.x, r.y, r.w, r.h); g.restore();
  }
  /* seleção: contorno e alças na cor da marca */
  const sel = seg(t, 0.45, 0.6) * (1 - seg(t, 1.5, 1.7));
  if (sel > 0) {
    g.save(); g.globalAlpha = sel; g.strokeStyle = o.accent; g.lineWidth = Math.max(1.5, u / 360); g.strokeRect(r.x, r.y, r.w, r.h);
    const k = u / 90; g.fillStyle = '#ffffff';
    for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) { g.fillRect(x - k / 2, y - k / 2, k, k); g.strokeRect(x - k / 2, y - k / 2, k, k); }
    g.restore();
  }
  /* o botão: aparece com mola, afunda no clique e some */
  const bIn = spring(seg(t, 0.65, 1.1)), bOut = 1 - seg(t, 1.5, 1.7), press = t > 1.3 && t < 1.45;
  const bh = u * 0.085, by = r.y + r.h * 0.55;
  g.font = `600 ${Math.round(bh * 0.36)}px ${FONT.text}`;
  const tw = g.measureText(o.label).width, bw = tw + bh * 1.5, bx = r.x - bw * 0.12;
  if (bIn > 0 && bOut > 0) {
    g.save(); g.globalAlpha = bOut; g.translate(bx + bw / 2, by); const s = bIn * (press ? 0.95 : 1); g.scale(s, s);
    g.fillStyle = o.accent; g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 ${Math.round(bh * 0.4)}px ${FONT.text}`; g.fillText(o.label, 0, 1);
    if (press) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.roundRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8, bh / 2 + 4); g.stroke(); }
    g.restore();
  }
  /* o cursor: entra pelo canto, para na foto, vai até o botão, clica e sai */
  if (o.cursor) {
    const a = { x: W * 0.92, y: H * 1.05 }, b = { x: r.x + r.w * 0.7, y: r.y + r.h * 0.82 }, c = { x: bx + bw * 0.35, y: by + bh * 0.15 }, d = { x: W * 0.15, y: H * 0.95 };
    let p;
    if (t < 0.45) p = lerp(a, b, ease(t / 0.45));
    else if (t < 0.85) p = b;
    else if (t < 1.25) p = lerp(b, c, ease((t - 0.85) / 0.4));
    else if (t < 1.6) p = c;
    else p = lerp(c, d, ease((t - 1.6) / 0.6));
    if (t < 2.2) cursor(g, p.x, p.y, u / 420, press);
  }
}
const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/* ---------- colagem ---------- */
/* lugares da colagem: colunas desencontradas ao redor da principal; cada foto vem de fora do quadro */
function slots(W, H) {
  const cols = 5, rows = 3, cw = W / (cols + 0.4), rh = H / (rows + 0.2), list = [];
  slots.cw = cw;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    if (c === 2 && r === 1) continue;   /* o centro é da principal */
    const jit = ((c * 7 + r * 3) % 5) / 5 - 0.5;
    list.push({ x: W / 2 + (c - 2) * cw + jit * cw * 0.25, y: H / 2 + (r - 1) * rh + (c % 2 ? rh * 0.18 : -rh * 0.12), h: rh * (0.62 + ((c + r) % 3) * 0.1), c, r });
  }
  return list;   /* 14 lugares; com menos fotos, elas se repetem */
}
function colagem(g, W, H, t, o, imgs) {
  const n = imgs.length, zoom = 1 - 0.14 * ease(seg(t, 0.9, COLLAGE));
  g.save(); g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-W / 2, -H / 2);
  const ss = slots(W, H), hero = imgs[0], others = n > 1 ? imgs.slice(1) : imgs;
  ss.forEach((s, i) => {
    const k = out(seg(t, 0.15 + i * 0.035, 0.75 + i * 0.035));
    if (k <= 0) return;
    const fx = s.x + (s.c - 2) * W * 0.6, fy = s.y + (s.r - 1) * H * 0.7;   /* vem de fora, na direção do seu lugar */
    photo(g, others[i % others.length], fx + (s.x - fx) * k, fy + (s.y - fy) * k, s.h, { alpha: k, maxW: slots.cw * 0.78 });
  });
  const hk = ease(seg(t, 0, 0.7)), hh = H * (o.size / 100) * (1 - hk) + (H / 3.2) * 0.8 * hk;   /* a principal encolhe até o tamanho da colagem */
  photo(g, hero, W / 2, H / 2, hh, { maxW: W * (1 - hk) + slots.cw * 0.95 * hk });
  g.restore();
}

/* o instante t do modelo `kind`: fundo + a cena (o reel encadeia as três) */
export function renderCena(kind, g, W, H, t, o, imgs) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.fillStyle = o.bg; g.fillRect(0, 0, W, H);
  if (!imgs.length) {
    g.fillStyle = 'rgba(128,128,128,.8)'; g.font = `500 ${Math.round(Math.min(W, H) * 0.03)}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Escolha as fotos no painel (a primeira é a principal)', W / 2, H / 2); return;
  }
  if (kind === 'reel') {
    const a = pilhaDur(o, imgs.length);
    if (t < a) pilha(g, W, H, t, o, imgs); else if (t < a + CLICK) clique(g, W, H, t - a, o, imgs); else colagem(g, W, H, t - a - CLICK, o, imgs);
  } else ({ pilha, clique, colagem })[kind](g, W, H, t, o, imgs);
}
