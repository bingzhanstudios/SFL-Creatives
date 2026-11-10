// pecas.js — os modelos de marca do safelayer marca, criados por nós (texto cinético, letreiro, antes e depois, números,
// sanfona, órbita, lista de palavras). Cada modelo diz o nome, os ajustes (items: o painel monta em app.js), a duração e
// como desenha o instante t num contexto 2D. Puro: a prévia e a exportação usam o mesmo desenho, e tudo fecha em laço.
// Saíram em 10/11/2026 os que ficaram com cara de modelo pronto (revelação de logo, mockup de celular desenhado, grade
// bento, polaroides): ver o README → Decisões, para não repetir aquele estilo.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
const spring = (x) => { x = clamp(x); return x === 0 ? 0 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 8.5); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
const iw = (img) => img?.naturalWidth || img?.width || 1, ih = (img) => img?.naturalHeight || img?.height || 1;
import { FONT } from './kit.js';   /* as fontes do kit da marca: título e texto */
let brandLogo = null;   /* o logo da safelayer: o padrão quando o modelo pede um logo e ninguém escolheu outro */
export const setBrandLogo = (img) => { brandLogo = img; };
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }   /* número "sorteado" fixo por índice */
/* a imagem cobrindo a caixa (corta o excesso), com zoom z em torno do centro */
function cover(g, img, x, y, w, h, z = 1) {
  if (!img) return;
  const k = Math.max(w / iw(img), h / ih(img)) * z, sw = w / k, sh = h / k;
  g.drawImage(img, (iw(img) - sw) / 2, (ih(img) - sh) / 2, sw, sh, x, y, w, h);
}
/* a imagem inteira dentro da caixa */
function contain(g, img, cx, cy, w, h) {
  const k = Math.min(w / iw(img), h / ih(img)), dw = iw(img) * k, dh = ih(img) * k;
  g.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh); return { w: dw, h: dh };
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
const font = (g, weight, px, fam = FONT.title) => { g.font = `${weight} ${Math.round(px)}px ${fam}`; };

/* ---------- 2. texto cinético ---------- */
function cinetico(g, W, H, t, o) {
  const words = o.text.trim().split(/\s+/).filter(Boolean).map((w) => ({ txt: w.replace(/\*/g, ''), hi: /^\*.*\*$/.test(w) || /\*/.test(w) }));
  if (!words.length) return;
  const u = Math.min(W, H), maxW = W * 0.84;
  /* o maior tamanho em que a frase cabe em até 5 linhas */
  let px = u * 0.2, lines;
  for (; px > u * 0.04; px *= 0.92) {
    font(g, 700, px); lines = [[]]; let lw = 0; const gap = px * 0.28;
    for (const w of words) { const ww = g.measureText(w.txt).width + px * (w.hi ? 0.36 : 0); if (lw && lw + gap + ww > maxW) { lines.push([]); lw = 0; } lines.at(-1).push({ ...w, ww }); lw += (lw ? gap : 0) + ww; }
    if (lines.length * px * 1.12 < H * 0.78 && lines.length <= 5) break;
  }
  font(g, 700, px); g.textBaseline = 'middle'; g.textAlign = 'left';
  const per = 0.32 / (o.pace / 100), lh = px * 1.12, top = H / 2 - (lines.length * lh) / 2 + lh / 2, gap = px * 0.28;
  const end = words.length * per, leave = ease(seg(t, end + 1.1, end + 1.5));
  let i = 0;
  lines.forEach((ln, li) => {
    const total = ln.reduce((s, w) => s + w.ww, 0) + gap * (ln.length - 1); let x = W / 2 - total / 2;
    for (const w of ln) {
      const k = spring(seg(t, i * per, i * per + 0.45)), y = top + li * lh - leave * H * 0.08;
      if (k > 0) {
        g.save(); g.globalAlpha = clamp(k * 1.5) * (1 - leave); g.translate(x + w.ww / 2, y); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
        if (w.hi) { g.fillStyle = o.accent; rr(g, -w.ww / 2, -px * 0.56, w.ww, px * 1.08, px * 0.16); g.fill(); }
        g.fillStyle = w.hi ? o.bg : o.ink; g.fillText(w.txt, -w.ww / 2 + (w.hi ? px * 0.18 : 0), px * 0.04); g.restore();
      }
      x += w.ww + gap; i++;
    }
  });
}

/* ---------- 4. letreiro infinito ---------- */
function letreiro(g, W, H, t, o, imgs) {
  const u = Math.min(W, H), D = Math.hypot(W, H), rowH = u * 0.27, tilt = (o.tilt * Math.PI) / 180, p = t / o.secs;   /* p de 0 a 1: uma volta exata */
  g.save(); g.translate(W / 2, H / 2); g.rotate(tilt);
  const strip = (y, h, dir, drawItem, itemW, count) => {   /* uma faixa que anda um ciclo inteiro durante o laço */
    const L = itemW * count, off = (dir > 0 ? p : -p) * L;
    for (let x = -D / 2 - L + (((off % L) + L) % L); x < D / 2 + L; x += L) for (let i = 0; i < count; i++) drawItem(x + i * itemW, y, i);
  };
  const n = Math.max(1, imgs.length), tileW = rowH * 0.8 + u * 0.02;
  const photoRow = (y, dir, shift) => strip(y, rowH, dir, (x, yy, i) => { const img = imgs[(i + shift) % n]; g.save(); rr(g, x, yy - rowH / 2, rowH * 0.8, rowH, u * 0.02); g.clip(); cover(g, img, x, yy - rowH / 2, rowH * 0.8, rowH); g.restore(); }, tileW, n);
  if (!o.band) {   /* só as fotos: as duas fileiras juntas no meio, andando em sentidos opostos */
    photoRow(-rowH / 2 - u * 0.02, -1, 0); photoRow(rowH / 2 + u * 0.02, 1, Math.floor(n / 2));
    g.restore(); return;
  }
  photoRow(-rowH * 0.62 - u * 0.11, -1, 0);
  font(g, 800, u * 0.11); g.textBaseline = 'middle'; g.textAlign = 'left';
  const word = `${o.brand}  ·  `, ww = g.measureText(word).width;
  g.fillStyle = o.accent; g.fillRect(-D, -u * 0.075, D * 2, u * 0.15);
  strip(0, u * 0.15, 1, (x) => { g.fillStyle = o.bg; g.fillText(word, x, u * 0.006); }, ww, 1);
  photoRow(rowH * 0.62 + u * 0.11, -1, Math.floor(n / 2));
  g.restore();
}

/* ---------- 6. antes e depois ---------- */
function antes(g, W, H, t, o, imgs) {
  const u = Math.min(W, H), a = imgs[1] || imgs[0], b = imgs[0];
  const x = W * (0.5 + 0.36 * Math.sin((t / o.secs) * Math.PI * 2));   /* a divisória vai e volta, um ciclo por laço */
  if (!imgs[1]) g.filter = 'grayscale(1)';   /* sem a segunda foto: o "antes" é a mesma em preto e branco */
  cover(g, a, 0, 0, W, H); g.filter = 'none';
  g.save(); g.beginPath(); g.rect(x, 0, W - x, H); g.clip(); cover(g, b, 0, 0, W, H); g.restore();
  g.fillStyle = '#ffffff'; g.fillRect(x - u * 0.004, 0, u * 0.008, H);
  g.beginPath(); g.arc(x, H / 2, u * 0.04, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0b0b0c'; font(g, 700, u * 0.035, FONT.text); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('‹ ›', x, H / 2 + 1);
  const chip = (txt, cx, align) => { font(g, 600, u * 0.03, FONT.text); const w = g.measureText(txt).width + u * 0.04, cx0 = align === 'l' ? cx : cx - w; g.fillStyle = 'rgba(11,11,12,.7)'; rr(g, cx0, u * 0.04, w, u * 0.06, u * 0.03); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(txt, cx0 + w / 2, u * 0.07); };
  chip(o.before, u * 0.04, 'l'); chip(o.after, W - u * 0.04, 'r');
}

/* ---------- 7. números de impacto ---------- */
function numeros(g, W, H, t, o) {
  const stats = [o.s1, o.s2, o.s3].map((s) => String(s || '').trim()).filter(Boolean).map((s) => {
    const m = s.match(/^([^\d]*)([\d.,]+)(\S*)\s*(.*)$/); if (!m) return { pre: '', n: 0, dec: 0, suf: '', label: s };
    const raw = m[2].replace(/\./g, '').replace(',', '.');
    return { pre: m[1], n: parseFloat(raw) || 0, dec: (raw.split('.')[1] || '').length, suf: m[3], label: m[4] };
  });
  if (!stats.length) return;
  const u = Math.min(W, H), wide = W / H > 1.1, n = stats.length;
  stats.forEach((s, i) => {
    const k = seg(t, 0.3 + i * 0.45, 1.6 + i * 0.45), v = s.n * ease(k), appear = out(seg(t, 0.2 + i * 0.45, 0.6 + i * 0.45));
    const cx = wide ? W * ((i + 0.5) / n) : W / 2, cy = wide ? H / 2 : H * ((i + 0.5) / n);
    g.globalAlpha = appear; g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    font(g, 700, u * (wide ? 0.16 : 0.12) * (n === 1 ? 1.4 : 1));
    g.fillText(`${s.pre}${v.toLocaleString('pt-BR', { minimumFractionDigits: s.dec, maximumFractionDigits: s.dec })}${s.suf}`, cx, cy + (1 - appear) * u * 0.04, wide ? W / n * 0.92 : W * 0.9);
    const bw = u * 0.14 * out(seg(t, 0.5 + i * 0.45, 1.3 + i * 0.45));
    g.fillStyle = o.accent; g.fillRect(cx - bw / 2, cy + u * 0.03, bw, u * 0.012);
    g.fillStyle = o.ink; g.globalAlpha = appear * 0.75; font(g, 500, u * 0.034, FONT.text); g.textBaseline = 'top'; g.fillText(s.label, cx, cy + u * 0.07, wide ? W / n * 0.9 : W * 0.9);
    g.globalAlpha = 1;
  });
}

/* ---------- 9. sanfona ---------- */
/* uma fila de cartões verticais: um de cada vez se abre e os outros se espremem em fatias. O conteúdo de cada
   cartão fica parado enquanto a janela dele abre e fecha; a bolinha embaixo marca a vez */
function sanfona(g, W, H, t, o, imgs) {
  const n = Math.max(2, Math.min(8, imgs.length)), u = Math.min(W, H), gap = u * 0.018;
  const tw = W * 0.9, ch = Math.min(H * 0.66, u * 0.95), x0 = (W - tw) / 2, y0 = (H - ch) / 2 - u * 0.03;
  const k = t / o.per, i = Math.floor(k), f = ease(seg(k - i, 0, 0.45)), p = i + f;   /* desliza 45% do tempo e para */
  const open = (j) => { let d = Math.abs(((j - p) % n + n) % n); d = Math.min(d, n - d); return clamp(1 - d); };   /* 1 = aberto */
  const big = o.focus / 100, small = (1 - big) / (n - 1), ws = [];
  for (let j = 0; j < n; j++) ws.push(small + (big - small) * ease(open(j)));
  const sum = ws.reduce((a, b) => a + b, 0), free = tw - gap * (n - 1);
  let x = x0;
  for (let j = 0; j < n; j++) {
    const w = (ws[j] / sum) * free, img = imgs[j % imgs.length];
    g.save(); rr(g, x, y0, w, ch, u * (o.radius / 100) * 0.06); g.clip();
    const k2 = Math.max(free * big / iw(img), ch / ih(img)), sw = iw(img) * k2, sh = ih(img) * k2;   /* a imagem no tamanho do cartão aberto, presa no centro da janela */
    g.drawImage(img, x + w / 2 - sw / 2, y0 + ch / 2 - sh / 2, sw, sh);
    g.restore();
    x += w + gap;
  }
  const dy = y0 + ch + u * 0.06, dr = u * 0.008, act = ((Math.round(p) % n) + n) % n;   /* a paginação: a da vez vira uma pílula */
  for (let j = 0; j < n; j++) {
    const wpill = j === act ? dr * 5 : dr * 2, cx = W / 2 + (j - (n - 1) / 2) * dr * 4.2;
    g.fillStyle = j === act ? o.accent : 'rgba(128,128,128,.45)'; rr(g, cx - wpill / 2, dy - dr, wpill, dr * 2, dr); g.fill();
  }
}

/* ---------- 10. órbita de fotos ---------- */
/* um anel de fotos quadradas; a foto cresce quando passa pelo lado escolhido do anel (o tamanho depende do lugar
   na tela, não da foto). Gira em passos com bounce: arranca rápido e assenta devagar */
function orbita(g, W, H, t, o, imgs) {
  const n = Math.max(6, Math.min(16, imgs.length < 6 ? imgs.length * 2 : imgs.length)), u = Math.min(W, H), R = u * 0.36;
  const step = (Math.PI * 2) / n, k = t / o.per, i = Math.floor(k), f = k - i;
  const b = o.bounce / 100, prog = f < 0.55 ? 1 - Math.pow(1 - f / 0.55, 4) : 1;   /* arranca rápido e desacelera em 55% do passo */
  const over = f > 0.35 && f < 0.75 ? b * 0.12 * Math.sin(((f - 0.35) / 0.4) * Math.PI) : 0;   /* o bounce: passa do ponto e volta */
  const rot = (i + prog + over) * step - Math.PI / 2;
  const cx = W / 2, cy = H / 2, max = u * (o.size / 100) * 0.085, min = max * 0.36;
  const items = [];
  for (let s = 0; s < n; s++) {
    const a = rot + (s / n) * Math.PI * 2, side = 0.5 + 0.5 * Math.cos(a - (o.side * Math.PI) / 180);
    items.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * (o.oval / 100), r: min + (max - min) * Math.pow(side, 1.6), img: imgs[s % Math.max(1, imgs.length)] });
  }
  items.sort((a, b) => a.r - b.r);   /* as maiores por cima */
  for (const it of items) {
    const sz = it.r * 2;
    g.save(); rr(g, it.x - it.r, it.y - it.r, sz, sz, sz * (o.radius / 100) * 0.25); g.clip();
    if (it.img) cover(g, it.img, it.x - it.r, it.y - it.r, sz, sz); else { g.fillStyle = '#2a2a2a'; g.fillRect(it.x - it.r, it.y - it.r, sz, sz); }
    g.restore();
  }
  if (o.title) { g.fillStyle = o.ink; font(g, 700, u * 0.06); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.title, cx, cy, R * 1.3); }
}

/* ---------- 11. lista de palavras ---------- */
/* à direita, uma lista que rola de palavra em palavra (a do meio acesa, as outras apagadas); à esquerda o logo (a
   1ª foto) ou uma marca de pixels que se rearranja a cada palavra */
function pixelMark(g, x, y, s, seed, k, color) {   /* 4 blocos: um quadrado cheio e três grupos de pixels que trocam de desenho */
  g.fillStyle = color; g.fillRect(x, y - s / 2, s, s);
  const p = s / 3.4, gap = s * 0.35;
  for (let gI = 0; gI < 3; gI++) {
    const gx = x + s + gap + gI * (p * 2.6 + gap * 0.6);
    for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) {
      const on = hash(seed * 13 + gI * 7 + c * 3 + r) > 0.42, was = hash((seed - 1) * 13 + gI * 7 + c * 3 + r) > 0.42;
      const a = on && was ? 1 : on ? k : was ? 1 - k : 0;
      if (a > 0.01) { g.globalAlpha = a; g.fillRect(gx + c * p * 1.6, y - s / 2 + r * p * 1.2, p, p); }
    }
  }
  g.globalAlpha = 1;
}
function palavras(g, W, H, t, o, imgs) {
  const words = String(o.words).split(/\n|,/).map((w) => w.trim()).filter(Boolean); if (!words.length) return;
  const n = words.length, u = Math.min(W, H), lh = u * 0.115, px = u * 0.085, k = t / o.per, i = Math.floor(k), f = k - i;
  const move = ease(seg(f, 0, 0.35)), pos = i + move, lx = W * 0.46, cy = H / 2;
  font(g, 500, px, FONT.text); g.textAlign = 'left'; g.textBaseline = 'middle';
  for (let d = -6; d <= 6; d++) {
    const j = Math.floor(pos) + d, y = cy + (j - pos) * lh; if (y < -lh || y > H + lh) continue;
    const near = clamp(1 - Math.abs(j - pos)), w = words[((j % n) + n) % n];
    g.fillStyle = near > 0.5 ? o.ink : o.dim; g.globalAlpha = near > 0.5 ? 0.6 + 0.4 * near : 1;
    g.fillText(w, lx, y, W - lx - u * 0.04);
  }
  g.globalAlpha = 1;
  const ms = u * 0.075;   /* o logo, à esquerda, na linha da palavra acesa */
  if (o.mark === 'foto' && imgs[0]) contain(g, imgs[0], W * 0.2, cy, W * 0.3, u * 0.3);
  else if (o.mark === 'pixels' || !brandLogo) pixelMark(g, W * 0.05, cy, ms, ((i % n) + n) % n + 1, move, o.ink);
  else contain(g, brandLogo, W * 0.2, cy, W * 0.26, u * 0.26);
}

/* ---------- a descrição de cada modelo (o painel e a galeria vêm daqui) ---------- */
const BG = { k: 'bg', kind: 'swatches', label: 'Fundo', list: 'bg' }, ACC = { k: 'accent', kind: 'swatches', label: 'Cor da marca', list: 'accent' }, INK = { k: 'ink', kind: 'swatches', label: 'Cor do texto', list: 'ink' };
const range = (k, label, min, max, unit = '%', step = 1) => ({ k, kind: 'range', label, min, max, unit, step });
const text = (k, label, ph) => ({ k, kind: 'text', label, ph });
export const PECAS = {
  cinetico: { name: 'Texto cinético', desc: 'A frase entra palavra por palavra; *destaque* com asterisco', icon: '<path d="M4 6h10M4 12h16M4 18h7"/>', photos: false, render: cinetico,
    duration: (o) => o.text.trim().split(/\s+/).filter(Boolean).length * (0.32 / (o.pace / 100)) + 1.6,
    defaults: { text: 'Feito para *criar* marcas que se *movem*', pace: 100, bg: '#0b0b0c', accent: '#c6ff00', ink: '#ffffff' },
    items: [{ ...text('text', 'Frase (marque o destaque com *asterisco*)', 'Ex.: Nova *coleção* chegou'), long: true }, range('pace', 'Ritmo', 50, 200), ACC, INK, BG] },
  letreiro: { name: 'Letreiro infinito', desc: 'Fileiras de fotos correndo em laço, com a faixa da marca se quiser', icon: '<path d="M3 7h18M3 12h18M3 17h18"/><path d="M17 4l3 3-3 3"/>', photos: true, render: letreiro, duration: (o) => o.secs,
    defaults: { band: false, brand: 'safelayer', secs: 8, tilt: -6, bg: '#0b0b0c', accent: '#c6ff00' },
    items: [{ k: 'band', kind: 'toggle', label: 'Faixa com o nome da marca' }, { ...text('brand', 'Texto da faixa', 'Ex.: Nova coleção'), only: (g) => g('band') }, range('secs', 'Uma volta em', 4, 16, ' s', 0.5), range('tilt', 'Inclinação', -15, 15, '°'), { ...ACC, only: (g) => g('band') }, BG] },
  antes: { name: 'Antes e depois', desc: 'Uma divisória passa revelando a mudança (2ª foto = antes)', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>', photos: true, render: antes, duration: (o) => o.secs,
    defaults: { before: 'Antes', after: 'Depois', secs: 4, bg: '#0b0b0c' },
    items: [text('before', 'Rótulo de antes', 'Antes'), text('after', 'Rótulo de depois', 'Depois'), range('secs', 'Um vai e volta em', 2, 10, ' s', 0.5)] },
  numeros: { name: 'Números de impacto', desc: 'Até 3 números contando do zero, com a cor da marca', icon: '<path d="M5 18V9M12 18V5M19 18v-6"/>', photos: false, render: numeros, duration: () => 4.5,
    defaults: { s1: '120+ clientes', s2: '98% de satisfação', s3: '4 anos de estrada', bg: '#0b0b0c', accent: '#c6ff00', ink: '#ffffff' },
    items: [text('s1', 'Número 1', 'Ex.: 120+ clientes'), text('s2', 'Número 2', 'Ex.: 98% de satisfação'), text('s3', 'Número 3', 'Ex.: R$ 2,5 mi vendidos'), ACC, INK, BG] },
  sanfona: { name: 'Sanfona', desc: 'Uma fila de cartões: um de cada vez se abre, os outros viram fatias', icon: '<rect x="2" y="5" width="3" height="14" rx="1"/><rect x="6.5" y="5" width="9" height="14" rx="1.2"/><rect x="17" y="5" width="2.2" height="14" rx="1"/><rect x="20.4" y="5" width="1.6" height="14" rx=".8"/>', photos: true, render: sanfona,
    duration: (o, n) => Math.max(2, Math.min(8, n)) * o.per,
    defaults: { per: 1.4, focus: 40, radius: 20, bg: '#e4e4e4', accent: '#1d3b8a' },
    items: [range('per', 'Tempo de cada cartão', 0.6, 3, ' s', 0.1), range('focus', 'Largura do aberto', 25, 70), range('radius', 'Cantos', 0, 100), ACC, BG] },
  orbita: { name: 'Órbita de fotos', desc: 'Um anel de fotos quadradas girando com bounce; resolução fixa 1:1', icon: '<circle cx="12" cy="12" r="8" stroke-dasharray="2 4"/><rect x="16.5" y="9.5" width="5" height="5" rx=".8"/><rect x="10.8" y="3" width="2.6" height="2.6" rx=".5"/>', photos: true, render: orbita, fixed: '1:1',
    duration: (o, n) => Math.max(6, Math.min(16, n < 6 ? n * 2 : n)) * o.per,
    defaults: { per: 1.1, bounce: 60, size: 100, radius: 12, oval: 100, side: 0, title: '', bg: '#0b0b0c', ink: '#f2f2f2' },
    items: [range('per', 'Tempo de cada passo', 0.4, 3, ' s', 0.1), range('bounce', 'Bounce', 0, 100), range('size', 'Tamanho das fotos', 50, 160), range('radius', 'Cantos', 0, 100), range('side', 'Lado das fotos maiores', 0, 359, '°'), range('oval', 'Achatar o anel', 50, 100), text('title', 'Texto no meio', 'Ex.: nome da marca'), INK, BG] },
  palavras: { name: 'Lista de palavras', desc: 'Palavras rolando com a do meio acesa: funções do app ou a cara da marca', icon: '<rect x="3" y="10" width="4" height="4"/><path d="M10 5h11M10 12h11M10 19h11"/>', photos: 'opcional', render: palavras,
    duration: (o) => Math.max(1, String(o.words).split(/\n|,/).filter((w) => w.trim()).length) * o.per,
    defaults: { words: 'Pesquisa\nTranscrições\nLegendas\nTradução\nEfeitos\nMotion\nLogo 3D\nMockups', per: 0.9, mark: 'logo', bg: '#000000', ink: '#ffffff', dim: '#4a4a4a' },
    items: [{ ...text('words', 'Palavras (uma por linha)', 'Ex.: Pesquisa'), long: true }, range('per', 'Tempo de cada palavra', 0.4, 3, ' s', 0.1), { k: 'mark', kind: 'seg', opts: { logo: 'Logo da marca', foto: '1ª foto', pixels: 'Pixels' } }, INK, { k: 'dim', kind: 'swatches', label: 'Cor das apagadas', list: 'dim' }, BG] },
};
export function renderPeca(kind, g, W, H, t, o, imgs) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
  g.fillStyle = o.bg; g.fillRect(0, 0, W, H);
  const P = PECAS[kind];
  if (P.photos === true && !imgs.length) {
    g.fillStyle = 'rgba(128,128,128,.85)'; font(g, 500, Math.min(W, H) * 0.03, 'Inter, sans-serif'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Escolha as fotos no painel', W / 2, H / 2); return;
  }
  P.render(g, W, H, t, o, imgs);
}
