// mockups.js — a aba Mockups do safelayer marca: a marca do cliente aplicada em telas conhecidas, animada.
// Cada mockup tem a ESTRUTURA travada (posições, proporções, raios: medidas tiradas da referência e guardadas aqui,
// sem ajuste no painel, para ninguém quebrar o mockup) e o CONTEÚDO todo editável (imagens, textos, números,
// cores, tema). Puro: desenha o instante t num contexto 2D; `slots` são as imagens escolhidas (capa, logo…).
import { renderCarteirinha, PLACES } from './carteirinha.js';
import { FONT } from './kit.js';   /* a fonte de título do kit da marca (o resto do perfil é a letra da própria rede) */
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
const spring = (x) => { x = clamp(x); return x === 0 ? 0 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 8.5); };
const seg = (t, a, b) => clamp((t - a) / (b - a));
const iw = (img) => img?.naturalWidth || img?.width || 1, ih = (img) => img?.naturalHeight || img?.height || 1;
function cover(g, img, x, y, w, h, z = 1) { const k = Math.max(w / iw(img), h / ih(img)) * z, sw = w / k, sh = h / k; g.drawImage(img, (iw(img) - sw) / 2, (ih(img) - sh) / 2, sw, sh, x, y, w, h); }
function contain(g, img, cx, cy, w, h) { const k = Math.min(w / iw(img), h / ih(img)); g.drawImage(img, cx - iw(img) * k / 2, cy - ih(img) * k / 2, iw(img) * k, ih(img) * k); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
const SANS = 'Inter, sans-serif';
/* um número que conta do zero, mantendo o que vem antes e depois ("3,2 mil", "120") */
function counting(text, k) {
  const m = String(text).match(/^([^\d]*)([\d.,]+)(.*)$/); if (!m) return text;
  const raw = m[2].replace(/\./g, '').replace(',', '.'), n = parseFloat(raw) || 0, dec = (raw.split('.')[1] || '').length;
  return `${m[1]}${(n * k).toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[3]}`;
}
/* selo de verificado: estrela de 12 pontas arredondada com o visto */
function badge(g, cx, cy, r, color, outline) {
  g.beginPath();
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2 - Math.PI / 2, rad = i % 2 ? r * 0.84 : r; g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
  g.closePath(); g.lineJoin = 'round';
  if (outline) { g.strokeStyle = color; g.lineWidth = r * 0.16; g.stroke(); } else { g.fillStyle = color; g.fill(); }
  g.strokeStyle = outline ? color : '#ffffff'; g.lineWidth = r * 0.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - r * 0.38, cy + r * 0.02); g.lineTo(cx - r * 0.1, cy + r * 0.3); g.lineTo(cx + r * 0.4, cy - r * 0.28); g.stroke();
}
function pin(g, x, y, s, c) { g.strokeStyle = c; g.lineWidth = s * 0.12; g.beginPath(); g.arc(x, y - s * 0.12, s * 0.32, Math.PI * 0.82, Math.PI * 2.18); g.lineTo(x, y + s * 0.45); g.closePath(); g.stroke(); g.beginPath(); g.arc(x, y - s * 0.12, s * 0.11, 0, Math.PI * 2); g.stroke(); }
function chain(g, x, y, s, c) { g.strokeStyle = c; g.lineWidth = s * 0.12; g.lineCap = 'round'; for (const d of [-1, 1]) { g.save(); g.translate(x + d * s * 0.16, y - d * s * 0.16); g.rotate(-Math.PI / 4); rr(g, -s * 0.28, -s * 0.15, s * 0.56, s * 0.3, s * 0.15); g.stroke(); g.restore(); } }

function calendar(g, x, y, s, c) { g.strokeStyle = c; g.lineWidth = s * 0.11; g.lineJoin = 'round'; rr(g, x - s * 0.36, y - s * 0.3, s * 0.72, s * 0.66, s * 0.1); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.08); g.lineTo(x + s * 0.36, y - s * 0.08); g.moveTo(x - s * 0.17, y - s * 0.42); g.lineTo(x - s * 0.17, y - s * 0.24); g.moveTo(x + s * 0.17, y - s * 0.42); g.lineTo(x + s * 0.17, y - s * 0.24); g.stroke(); }

/* ---------- perfil de rede social ---------- */
/* medidas da referência (perfil do X), em fração da largura do cartão — fixas: é a estrutura. As linhas de baixo
   (descrição, site e data, números, abas) seguem umas às outras: a descrição quebra em até 4 linhas e o cartão
   cresce junto, sem nada se sobrepor */
const PF = { banner: 0.334, av: { x: 0.028, y: 0.195, s: 0.227, r: 0.026, border: 0.007 }, pad: 0.029, name: 0.456, handle: 0.5, bio: 0.552,
  line: 0.036, gapMeta: 0.072, gapCounts: 0.056, gapTabs: 0.1, foot: 0.051, fs: { name: 0.034, body: 0.025 } };
/* @menção, #tag e endereços aparecem na cor de link, como na rede de verdade */
const isLink = (w) => /^[@#]\w/.test(w) || /^(https?:\/\/|www\.)/i.test(w) || /^[\w-]+\.(com|net|org|br|io|app|gg|tv|me)(\/|$|\.)/i.test(w);
/* quebra a descrição em linhas que cabem em `max` (medida no tamanho de fonte atual); respeita as quebras escritas */
function wrapLines(g, text, max, limit = 4) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    let cur = '';
    for (const w of para.split(' ')) { const t = cur ? `${cur} ${w}` : w; if (cur && g.measureText(t).width > max) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
  }
  if (lines.length > limit) { lines.length = limit; lines[limit - 1] = `${lines[limit - 1].replace(/\s*\S*$/, '')}…`; }
  return lines.filter((l, i) => l || i < lines.length - 1);
}
function perfil(g, W, H, t, o, slots) {
  if (o.still) { t = 2.6; o = { ...o, cursor: false }; }   /* só imagem: tudo no lugar, antes do clique */
  const dark = o.theme === 'escuro', bg = dark ? '#000000' : '#ffffff', ink = dark ? '#e7e9ea' : '#0f1419', mute = dark ? '#71767b' : '#536471', line = dark ? '#2f3336' : '#cfd9de';
  const link = o.linkColor || '#1d9bf0';
  /* a descrição define a altura: mede num tamanho de referência e monta as linhas antes de desenhar */
  g.font = `400 100px ${SANS}`;
  const bioLines = wrapLines(g, o.bio, (0.94 / PF.fs.body) * 100);
  const bioEnd = PF.bio + (Math.max(1, bioLines.length) - 1) * PF.line;
  const metaY = bioEnd + PF.gapMeta, countsY = metaY + PF.gapCounts, tabsY = countsY + PF.gapTabs, aspect = tabsY + PF.foot;
  const cw = Math.min(W * 0.8, (H * 0.9) / aspect), chh = cw * aspect, cx = (W - cw) / 2, cy = (H - chh) / 2, F = (v) => v * cw;
  const tin = o.still ? 1 : out(seg(t, 0, 0.7)), tout = o.still ? 0 : ease(seg(t, o.secs - 0.5, o.secs));   /* o cartão sobe e entra; no fim sai para o laço */
  g.save(); g.globalAlpha = tin * (1 - tout); g.translate(0, (1 - tin) * F(0.06) - tout * F(0.03));
  rr(g, cx, cy, cw, chh, F(0.02)); g.fillStyle = bg; g.fill(); g.strokeStyle = line; g.lineWidth = Math.max(1, F(0.0015)); g.stroke();
  /* capa: a imagem escolhida (ou um degradê na cor da marca), com zoom lento; o texto da capa por cima */
  g.save(); rr(g, cx, cy, cw, F(PF.banner), F(0.02)); g.rect(cx, cy + F(0.04), cw, F(PF.banner) - F(0.04)); g.clip();
  if (slots.banner) cover(g, slots.banner, cx, cy, cw, F(PF.banner), 1.08 - 0.08 * ease(seg(t, 0, o.secs)));
  else { const gr = g.createLinearGradient(cx, cy, cx + cw, cy + F(PF.banner)); gr.addColorStop(0, o.accent); gr.addColorStop(1, dark ? '#16161a' : '#e9e9e9'); g.fillStyle = gr; g.fillRect(cx, cy, cw, F(PF.banner)); }
  const bt = out(seg(t, 0.5, 1.2));
  if (o.bannerTitle || o.bannerText) {
    g.globalAlpha = tin * (1 - tout) * bt; g.fillStyle = o.bannerInk; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `700 ${Math.round(F(0.05))}px ${FONT.title}`; g.fillText(o.bannerTitle, cx + F(0.5), cy + F(0.125) + (1 - bt) * F(0.02), F(0.46));
    g.font = `500 ${Math.round(F(0.03))}px Georgia, serif`;
    String(o.bannerText).split('\n').slice(0, 2).forEach((l, i) => g.fillText(l, cx + F(0.5), cy + F(0.19) + i * F(0.034) + (1 - bt) * F(0.02), F(0.46)));
    g.globalAlpha = tin * (1 - tout);
  }
  g.restore();
  /* logo: caixa com borda na cor do fundo, salta com mola */
  const av = PF.av, as = spring(seg(t, 0.35, 1.0)), ax = cx + F(av.x), ay = cy + F(av.y), s = F(av.s);
  g.save(); g.translate(ax + s / 2, ay + s / 2); g.scale(as, as);
  rr(g, -s / 2, -s / 2, s, s, F(av.r)); g.fillStyle = bg; g.fill();
  const b = F(av.border); rr(g, -s / 2 + b, -s / 2 + b, s - b * 2, s - b * 2, F(av.r) - b); g.fillStyle = o.avatarBg; g.fill(); g.clip();
  if (slots.avatar) contain(g, slots.avatar, 0, 0, (s - b * 2) * 0.72, (s - b * 2) * 0.72);
  else { g.fillStyle = o.accent; g.font = `700 ${Math.round(s * 0.42)}px ${FONT.title}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((o.name || '?').trim().charAt(0).toUpperCase(), 0, s * 0.02); }
  g.restore();
  /* botões, como na rede: "Seguir" é o botão cheio (na cor do texto do tema); depois do clique vira "Seguindo",
     vazado, só com a borda */
  const bh = F(0.062), by = cy + F(0.37), followed = t > 3.1, press = t > 2.95 && t < 3.15, bk = out(seg(t, 0.9, 1.4));
  g.globalAlpha = tin * (1 - tout) * bk;
  g.strokeStyle = line; g.lineWidth = Math.max(1, F(0.002)); g.beginPath(); g.arc(cx + F(0.775), by + bh / 2, bh / 2, 0, Math.PI * 2); g.stroke();
  g.fillStyle = ink; for (const d of [-1, 0, 1]) { g.beginPath(); g.arc(cx + F(0.775) + d * F(0.012), by + bh / 2, F(0.0035), 0, Math.PI * 2); g.fill(); }
  const label = followed ? o.followingLabel : o.followLabel, fw = F(0.15), fx = cx + F(0.82);
  g.save(); g.translate(fx + fw / 2, by + bh / 2); const ps = press ? 0.94 : 1; g.scale(ps, ps);
  rr(g, -fw / 2, -bh / 2, fw, bh, bh / 2);
  if (followed) { g.strokeStyle = line; g.lineWidth = Math.max(1.5, F(0.003)); g.stroke(); } else { g.fillStyle = dark ? '#eff3f4' : '#0f1419'; g.fill(); }
  g.fillStyle = followed ? ink : bg; g.font = `700 ${Math.round(F(0.024))}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, F(0.001), fw * 0.86); g.restore();
  /* textos: entram em cascata */
  const tx = cx + F(PF.pad), line1 = (i) => out(seg(t, 0.8 + i * 0.12, 1.3 + i * 0.12)), at = (y, i) => cy + F(y) + (1 - line1(i)) * F(0.015);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.globalAlpha = tin * (1 - tout) * line1(0); g.fillStyle = ink; g.font = `800 ${Math.round(F(PF.fs.name))}px ${SANS}`; g.fillText(o.name, tx, at(PF.name, 0), F(0.6));
  const nw = Math.min(F(0.6), g.measureText(o.name).width);
  if (o.verified) badge(g, tx + nw + F(0.026), at(PF.name, 0) - F(0.012), F(0.015), o.badgeColor, o.badgeStyle === 'contorno');
  g.font = `400 ${Math.round(F(PF.fs.body))}px ${SANS}`;
  g.globalAlpha = tin * (1 - tout) * line1(1); g.fillStyle = mute; g.fillText(o.handle, tx, at(PF.handle, 1), F(0.9));
  /* descrição: palavra por palavra, com menções, tags e endereços na cor de link */
  g.globalAlpha = tin * (1 - tout) * line1(2);
  const space = g.measureText(' ').width;
  bioLines.forEach((l, i) => {
    let x = tx; const y = at(PF.bio + i * PF.line, 2);
    for (const w of l.split(' ')) {
      if (!w) continue;
      const core = w.replace(/[.,!?;:)…]+$/, ''), tail = w.slice(core.length);   /* a pontuação do fim não é parte do link */
      g.fillStyle = isLink(core) ? link : ink; g.fillText(core, x, y); x += g.measureText(core).width;
      if (tail) { g.fillStyle = ink; g.fillText(tail, x, y); x += g.measureText(tail).width; }
      x += space;
    }
  });
  /* local, site (na cor de link) e data de entrada, com os ícones */
  g.globalAlpha = tin * (1 - tout) * line1(3);
  let mx = tx; const my = at(metaY, 3), item = (draw, text, color) => { draw(mx + F(0.012), my - F(0.009)); mx += F(0.034); g.fillStyle = color; g.fillText(text, mx, my, F(0.4)); mx += Math.min(F(0.4), g.measureText(text).width) + F(0.03); };
  if (o.location) item((x, y) => pin(g, x, y, F(0.03), mute), o.location, mute);
  if (o.link) item((x, y) => chain(g, x, y, F(0.03), mute), o.link, link);
  if (o.joined) item((x, y) => calendar(g, x, y, F(0.03), mute), o.joined, mute);
  g.globalAlpha = tin * (1 - tout) * line1(4);
  const ck = ease(seg(t, 1.3, 2.5));   /* os números contam */
  let nx = tx;
  for (const [num, lab] of [[o.following, o.followingText], [o.followers, o.followersText]]) {
    g.fillStyle = ink; g.font = `700 ${Math.round(F(PF.fs.body))}px ${SANS}`; const nt = counting(num, o.still ? 1 : ck); g.fillText(nt, nx, at(countsY, 4)); nx += g.measureText(nt).width + F(0.008);
    g.fillStyle = mute; g.font = `400 ${Math.round(F(PF.fs.body))}px ${SANS}`; g.fillText(lab, nx, at(countsY, 4)); nx += g.measureText(lab).width + F(0.035);
  }
  /* abas: quatro, a primeira escolhida, com o traço na cor de link (como na rede) */
  g.globalAlpha = tin * (1 - tout) * line1(5);
  const tabs = [o.tab1, o.tab2, o.tab3, o.tab4], tw = cw / 4;
  tabs.forEach((label, i) => {
    g.fillStyle = i === 0 ? ink : mute; g.font = `${i === 0 ? 700 : 500} ${Math.round(F(PF.fs.body))}px ${SANS}`; g.textAlign = 'center';
    g.fillText(label, cx + tw * (i + 0.5), cy + F(tabsY), tw * 0.9);
    if (i === 0) { const lw = Math.min(tw * 0.9, g.measureText(label).width) * 1.1 * ease(seg(t, 1.6, 2.1)); g.fillStyle = link; rr(g, cx + tw * 0.5 - lw / 2, cy + chh - F(0.006), lw, F(0.006), F(0.003)); g.fill(); }
  });
  g.restore();
  /* o cursor que clica em Seguir */
  if (o.cursor && t > 2.2 && t < 4.1) {
    const k = ease(seg(t, 2.2, 2.9)), x = cx + cw * 1.02 + (fx + fw * 0.55 - cx - cw * 1.02) * k, y = cy + chh * 0.85 + (by + bh * 0.7 - cy - chh * 0.85) * k, sc = cw / 900 * (press ? 0.86 : 1);
    g.save(); g.globalAlpha = 1 - seg(t, 3.6, 4.1); g.translate(x, y); g.scale(sc, sc);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(6, 16.5); g.lineTo(10.5, 26); g.lineTo(14.5, 24.2); g.lineTo(10, 15); g.lineTo(17.5, 15); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#0b0b0c'; g.lineJoin = 'round'; g.stroke(); g.restore();
  }
}

/* ---------- a descrição de cada mockup: o painel tem só o conteúdo, nunca a estrutura ---------- */
const text = (k, label, ph) => ({ k, kind: 'text', label, ph });
/* o que é fixo (estrutura e textos do aparelho) fica nos padrões e não aparece no painel; editável é só a
   identidade da marca: logo, capa, cores, selo, nome, @, descrição e seguidores */
const PERFIL_DEFAULTS = {
  theme: 'claro', name: 'safelayer', verified: true, badgeColor: '#1d9bf0', badgeStyle: 'cheio', handle: '@safelayer', bio: 'Ferramentas criativas para marcas que se movem',
  location: '', link: 'safelayer.com', joined: 'Ingressou em março de 2026', following: '97', followingText: 'Seguindo', followers: '3,2 mil', followersText: 'Seguidores',
  followLabel: 'Seguir', followingLabel: 'Seguindo', linkColor: '#1d9bf0', tab1: 'Posts', tab2: 'Respostas', tab3: 'Destaques', tab4: 'Mídia',
  bannerTitle: '', bannerText: '', bannerInk: '#ffffff', avatarBg: '#0b0b0c', accent: '#c6ff00', cursor: true, secs: 6, bg: '#ebeae6',
};
const PERFIL_ITEMS = [
  { k: 'theme', kind: 'seg', opts: { claro: 'Claro', escuro: 'Escuro' } },
  { kind: 'slots' },
  text('name', 'Nome', 'Ex.: safelayer'), text('handle', 'Usuário', 'Ex.: @marca'), text('bio', 'Descrição', 'Ex.: o que a marca faz · @menções e #tags ficam azuis'),
  text('location', 'Local', 'Ex.: São Paulo'), text('link', 'Site', 'Ex.: marca.com'), text('joined', 'Data de entrada', 'Ex.: Ingressou em março de 2026'),
  text('following', 'Seguindo', 'Ex.: 97'), text('followers', 'Seguidores', 'Ex.: 3,2 mil'),
  { k: 'verified', kind: 'toggle', label: 'Selo de verificado' }, { k: 'badgeStyle', kind: 'seg', opts: { cheio: 'Selo cheio', contorno: 'Selo em contorno' } }, { k: 'badgeColor', kind: 'swatches', label: 'Cor do selo', list: 'badge' },
  { k: 'linkColor', kind: 'swatches', label: 'Cor dos links e da aba', list: 'badge' }, { k: 'avatarBg', kind: 'swatches', label: 'Fundo do logo', list: 'avatar' },
  { k: 'accent', kind: 'swatches', label: 'Cor da capa sem imagem', list: 'accent' }, { k: 'bg', kind: 'swatches', label: 'Fundo', list: 'bg' },
];
const PERFIL_SLOTS = [{ key: 'banner', label: 'Banner (capa)' }, { key: 'avatar', label: 'Logo' }];
const ICON = '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><rect x="5.5" y="7.5" width="4.5" height="4.5" rx="1"/><path d="M6 15h8M6 17.5h5"/>';
/* carteirinha no protetor de plástico (carteirinha.js, em 3D): o plástico é fixo, troca-se só a imagem do cartão */
const CART_DEFAULTS = { sleeve: 'cracha', finish: 'cristal', place: 'estudio', light: 30, yaw: -24, pitch: 14, roll: -4, zoom: 100, secs: 8, bg: '#16161a' };
const CART_ITEMS = [
  { kind: 'slots' },
  { k: 'sleeve', kind: 'seg', opts: { cracha: 'Crachá com furo', capa: 'Capa simples' } },
  { k: 'finish', kind: 'seg', opts: { cristal: 'Plástico cristal', fosco: 'Plástico fosco' } },
  { k: 'place', kind: 'seg', opts: PLACES },
  { k: 'light', kind: 'range', label: 'Direção da luz', min: 0, max: 360, step: 1, unit: '°' },
  { k: 'yaw', kind: 'range', label: 'Giro', min: -180, max: 180, step: 1, unit: '°' },
  { k: 'pitch', kind: 'range', label: 'Inclinação', min: -60, max: 60, step: 1, unit: '°' },
  { k: 'zoom', kind: 'range', label: 'Tamanho', min: 60, max: 130, step: 1, unit: '%' },
  { k: 'bg', kind: 'swatches', label: 'Fundo', list: 'bg' },
];
const CART_SLOTS = [{ key: 'front', label: 'Frente do cartão', fallback: 'none' }, { key: 'back', label: 'Verso do cartão', fallback: 'none' }];
const CART_ICON = '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M10 7.5h4"/><rect x="5.5" y="10" width="13" height="8" rx="1"/>';
const CART_HINT = 'Arraste o cartão para girar · a imagem entra inteira no cartão (85,6 × 54 mm, ex.: 1013 × 638 px), sem cortar';
export const MOCKUPS = {
  perfilImg: { name: 'Perfil de rede social', desc: 'Só imagem: a marca num perfil de rede social, pronto para PNG', icon: ICON, still: true, slotsOf: 'perfil',
    render: perfil, duration: () => 1, slots: PERFIL_SLOTS, defaults: { ...PERFIL_DEFAULTS, still: true }, items: PERFIL_ITEMS },
  perfil: { name: 'Perfil de rede social animado', desc: 'O mesmo perfil entrando animado, com os números contando e o clique em Seguir', icon: ICON, slotsOf: 'perfil',
    render: perfil, duration: (o) => o.secs, slots: PERFIL_SLOTS, defaults: PERFIL_DEFAULTS, items: PERFIL_ITEMS },
  carteirinhaImg: { name: 'Carteirinha no plástico', desc: 'Só imagem: o seu cartão dentro do protetor transparente, no ângulo que você escolher', icon: CART_ICON, still: true, slotsOf: 'carteirinha', drag: true, hint: CART_HINT,
    render: (g, W, H, t, o, s) => renderCarteirinha(g, W, H, o, s), duration: () => 1, slots: CART_SLOTS, defaults: { ...CART_DEFAULTS, still: true }, items: CART_ITEMS },
  carteirinha: { name: 'Carteirinha girando', desc: 'O mesmo cartão no plástico dando uma volta de 360°, com o reflexo correndo pela capa', icon: CART_ICON, slotsOf: 'carteirinha', drag: true, hint: CART_HINT,
    render: (g, W, H, t, o, s) => renderCarteirinha(g, W, H, o, s, t / o.secs), duration: (o) => o.secs, slots: CART_SLOTS, defaults: { ...CART_DEFAULTS, yaw: 0, pitch: 8, roll: 0 },
    items: [...CART_ITEMS.filter((it) => it.k !== 'yaw'), { k: 'secs', kind: 'range', label: 'Tempo da volta', min: 4, max: 16, step: 1, unit: ' s' }] },
};
export function renderMockup(kind, g, W, H, t, o, slots) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
  g.fillStyle = o.bg; g.fillRect(0, 0, W, H);
  MOCKUPS[kind].render(g, W, H, t, o, slots);
}
