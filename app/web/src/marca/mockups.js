// mockups.js — a aba Mockups do safelayer marca: a marca do cliente aplicada em telas conhecidas, animada.
// Cada mockup tem a ESTRUTURA travada (posições, proporções, raios: medidas tiradas da referência e guardadas aqui,
// sem ajuste no painel, para ninguém quebrar o mockup) e o CONTEÚDO todo editável (imagens, textos, números,
// cores, tema). Puro: desenha o instante t num contexto 2D; `slots` são as imagens escolhidas (capa, logo…).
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

/* ---------- perfil de rede social ---------- */
/* medidas da referência, em fração da largura do cartão (fixas: é a estrutura) */
const PF = { aspect: 0.841, banner: 0.334, av: { x: 0.028, y: 0.195, s: 0.227, r: 0.026, border: 0.007 }, pad: 0.029, name: 0.456, handle: 0.5, bio: 0.552, meta: 0.634, counts: 0.69, tabs: 0.79, fs: { name: 0.034, body: 0.025 } };
function perfil(g, W, H, t, o, slots) {
  const dark = o.theme === 'escuro', bg = dark ? '#000000' : '#ffffff', ink = dark ? '#e7e9ea' : '#0f1419', mute = dark ? '#71767b' : '#536471', line = dark ? '#2f3336' : '#cfd9de';
  const cw = Math.min(W * 0.8, (H * 0.9) / PF.aspect), chh = cw * PF.aspect, cx = (W - cw) / 2, cy = (H - chh) / 2, F = (v) => v * cw;
  const tin = out(seg(t, 0, 0.7)), tout = ease(seg(t, o.secs - 0.5, o.secs));   /* o cartão sobe e entra; no fim sai para o laço */
  g.save(); g.globalAlpha = tin * (1 - tout); g.translate(0, (1 - tin) * F(0.06) - tout * F(0.03));
  rr(g, cx, cy, cw, chh, F(0.02)); g.fillStyle = bg; g.fill(); g.strokeStyle = line; g.lineWidth = Math.max(1, F(0.0015)); g.stroke();
  /* capa: a imagem escolhida (ou um degradê na cor da marca), com zoom lento; o texto da capa por cima */
  g.save(); rr(g, cx, cy, cw, F(PF.banner), F(0.02)); g.rect(cx, cy + F(0.04), cw, F(PF.banner) - F(0.04)); g.clip();
  if (slots.banner) cover(g, slots.banner, cx, cy, cw, F(PF.banner), 1.08 - 0.08 * ease(seg(t, 0, o.secs)));
  else { const gr = g.createLinearGradient(cx, cy, cx + cw, cy + F(PF.banner)); gr.addColorStop(0, o.accent); gr.addColorStop(1, dark ? '#16161a' : '#e9e9e9'); g.fillStyle = gr; g.fillRect(cx, cy, cw, F(PF.banner)); }
  const bt = out(seg(t, 0.5, 1.2));
  if (o.bannerTitle || o.bannerText) {
    g.globalAlpha = tin * (1 - tout) * bt; g.fillStyle = o.bannerInk; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = `700 ${Math.round(F(0.05))}px "Space Grotesk", ${SANS}`; g.fillText(o.bannerTitle, cx + F(0.5), cy + F(0.125) + (1 - bt) * F(0.02), F(0.46));
    g.font = `500 ${Math.round(F(0.03))}px Georgia, serif`;
    String(o.bannerText).split('\n').slice(0, 2).forEach((l, i) => g.fillText(l, cx + F(0.5), cy + F(0.19) + i * F(0.034) + (1 - bt) * F(0.02), F(0.46)));
    g.globalAlpha = tin * (1 - tout);
  }
  g.restore();
  /* logo: caixa com borda, salta com mola */
  const av = PF.av, as = spring(seg(t, 0.35, 1.0)), ax = cx + F(av.x), ay = cy + F(av.y), s = F(av.s);
  g.save(); g.translate(ax + s / 2, ay + s / 2); g.scale(as, as);
  rr(g, -s / 2, -s / 2, s, s, F(av.r)); g.fillStyle = bg; g.fill();
  const b = F(av.border); rr(g, -s / 2 + b, -s / 2 + b, s - b * 2, s - b * 2, F(av.r) - b); g.fillStyle = o.avatarBg; g.fill(); g.clip();
  if (slots.avatar) contain(g, slots.avatar, 0, 0, (s - b * 2) * 0.72, (s - b * 2) * 0.72);
  else { g.fillStyle = o.accent; g.font = `700 ${Math.round(s * 0.42)}px "Space Grotesk", ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((o.name || '?').trim().charAt(0).toUpperCase(), 0, s * 0.02); }
  g.restore();
  /* botões: "…" e Seguir; o clique troca para Seguindo */
  const bh = F(0.062), by = cy + F(0.37), followed = t > 3.1, press = t > 2.95 && t < 3.15, bk = out(seg(t, 0.9, 1.4));
  g.globalAlpha = tin * (1 - tout) * bk;
  g.strokeStyle = line; g.lineWidth = Math.max(1, F(0.002)); g.beginPath(); g.arc(cx + F(0.775), by + bh / 2, bh / 2, 0, Math.PI * 2); g.stroke();
  g.fillStyle = ink; for (const d of [-1, 0, 1]) { g.beginPath(); g.arc(cx + F(0.775) + d * F(0.012), by + bh / 2, F(0.0035), 0, Math.PI * 2); g.fill(); }
  const label = followed ? o.followingLabel : o.followLabel, fw = F(0.15), fx = cx + F(0.82);
  g.save(); g.translate(fx + fw / 2, by + bh / 2); const ps = press ? 0.94 : 1; g.scale(ps, ps);
  rr(g, -fw / 2, -bh / 2, fw, bh, bh / 2);
  if (followed) { g.fillStyle = o.buttonColor; g.fill(); } else { g.strokeStyle = line; g.lineWidth = Math.max(1.5, F(0.003)); g.stroke(); }
  g.fillStyle = followed ? '#ffffff' : ink; g.font = `700 ${Math.round(F(0.024))}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, F(0.001), fw * 0.86); g.restore();
  /* textos: entram em cascata */
  const tx = cx + F(PF.pad), line1 = (i) => out(seg(t, 0.8 + i * 0.12, 1.3 + i * 0.12)), at = (y, i) => cy + F(y) + (1 - line1(i)) * F(0.015);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.globalAlpha = tin * (1 - tout) * line1(0); g.fillStyle = ink; g.font = `800 ${Math.round(F(PF.fs.name))}px ${SANS}`; g.fillText(o.name, tx, at(PF.name, 0), F(0.6));
  const nw = Math.min(F(0.6), g.measureText(o.name).width);
  if (o.verified) badge(g, tx + nw + F(0.026), at(PF.name, 0) - F(0.012), F(0.015), o.badgeColor, o.badgeStyle === 'contorno');
  g.font = `400 ${Math.round(F(PF.fs.body))}px ${SANS}`;
  g.globalAlpha = tin * (1 - tout) * line1(1); g.fillStyle = mute; g.fillText(o.handle, tx, at(PF.handle, 1), F(0.9));
  g.globalAlpha = tin * (1 - tout) * line1(2); g.fillStyle = ink; g.fillText(o.bio, tx, at(PF.bio, 2), F(0.94));
  g.globalAlpha = tin * (1 - tout) * line1(3); g.fillStyle = mute;
  let mx = tx;
  if (o.location) { pin(g, mx + F(0.012), at(PF.meta, 3) - F(0.009), F(0.03), mute); mx += F(0.04); g.fillText(o.location, mx, at(PF.meta, 3), F(0.4)); mx += Math.min(F(0.4), g.measureText(o.location).width) + F(0.03); }
  if (o.link) { chain(g, mx + F(0.012), at(PF.meta, 3) - F(0.009), F(0.03), mute); mx += F(0.04); g.fillText(o.link, mx, at(PF.meta, 3), F(0.4)); }
  g.globalAlpha = tin * (1 - tout) * line1(4);
  const ck = ease(seg(t, 1.3, 2.5));   /* os números contam */
  let nx = tx;
  for (const [num, lab] of [[o.following, o.followingText], [o.followers, o.followersText]]) {
    g.fillStyle = ink; g.font = `700 ${Math.round(F(PF.fs.body))}px ${SANS}`; const nt = counting(num, ck); g.fillText(nt, nx, at(PF.counts, 4)); nx += g.measureText(nt).width + F(0.008);
    g.fillStyle = mute; g.font = `400 ${Math.round(F(PF.fs.body))}px ${SANS}`; g.fillText(lab, nx, at(PF.counts, 4)); nx += g.measureText(lab).width + F(0.035);
  }
  /* abas: quatro, a primeira escolhida, com o traço */
  g.globalAlpha = tin * (1 - tout) * line1(5);
  const tabs = [o.tab1, o.tab2, o.tab3, o.tab4], tw = cw / 4;
  tabs.forEach((label, i) => {
    g.fillStyle = i === 0 ? ink : mute; g.font = `${i === 0 ? 700 : 500} ${Math.round(F(PF.fs.body))}px ${SANS}`; g.textAlign = 'center';
    g.fillText(label, cx + tw * (i + 0.5), cy + F(PF.tabs), tw * 0.9);
    if (i === 0) { const lw = Math.min(tw * 0.9, g.measureText(label).width) * 1.1 * ease(seg(t, 1.6, 2.1)); g.fillStyle = o.buttonColor; rr(g, cx + tw * 0.5 - lw / 2, cy + chh - F(0.005), lw, F(0.005), F(0.003)); g.fill(); }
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
export const MOCKUPS = {
  perfil: {
    name: 'Perfil de rede social', desc: 'A marca num perfil de rede social: capa, logo, bio e números, animados', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><rect x="5.5" y="7.5" width="4.5" height="4.5" rx="1"/><path d="M6 15h8M6 17.5h5"/>',
    render: perfil, duration: (o) => o.secs,
    slots: [{ key: 'banner', label: 'Capa' }, { key: 'avatar', label: 'Logo (PNG sem fundo de preferência)' }],
    defaults: {
      theme: 'claro', name: 'safelayer', verified: true, badgeColor: '#1d9bf0', badgeStyle: 'cheio', handle: '@safelayer', bio: 'Ferramentas criativas para marcas que se movem',
      location: 'São Paulo, SP', link: 'safelayer.com.br', following: '97', followingText: 'Seguindo', followers: '3,2 mil', followersText: 'Seguidores',
      followLabel: 'Seguir', followingLabel: 'Seguindo', buttonColor: '#0f1419', tab1: 'Posts', tab2: 'Respostas', tab3: 'Destaques', tab4: 'Mídia',
      bannerTitle: 'safelayer', bannerText: 'Ferramentas para criar\nmarcas que se movem', bannerInk: '#ffffff', avatarBg: '#f5f5f5', accent: '#3fd17a', cursor: true, secs: 6, bg: '#ebeae6',
    },
    items: [
      { k: 'theme', kind: 'seg', opts: { claro: 'Claro', escuro: 'Escuro' } },
      { kind: 'slots' },
      text('bannerTitle', 'Título na capa', 'Ex.: nome da marca'), { ...text('bannerText', 'Frase na capa (Enter quebra a linha)', 'Ex.: slogan'), long: true }, { k: 'bannerInk', kind: 'swatches', label: 'Cor do texto da capa', list: 'ink' },
      text('name', 'Nome', 'Ex.: safelayer'), { k: 'verified', kind: 'toggle', label: 'Selo de verificado' }, { k: 'badgeStyle', kind: 'seg', opts: { cheio: 'Selo cheio', contorno: 'Selo em contorno' } }, { k: 'badgeColor', kind: 'swatches', label: 'Cor do selo', list: 'badge' },
      text('handle', 'Usuário', 'Ex.: @marca'), text('bio', 'Bio', 'Ex.: o que a marca faz'), text('location', 'Local', 'Ex.: São Paulo, SP'), text('link', 'Link', 'Ex.: marca.com.br'),
      text('following', 'Número de seguindo', 'Ex.: 97'), text('followingText', 'Texto de seguindo', 'Seguindo'), text('followers', 'Número de seguidores', 'Ex.: 3,2 mil'), text('followersText', 'Texto de seguidores', 'Seguidores'),
      text('followLabel', 'Botão antes do clique', 'Seguir'), text('followingLabel', 'Botão depois do clique', 'Seguindo'), { k: 'buttonColor', kind: 'swatches', label: 'Cor do botão clicado e da aba', list: 'ink2' },
      text('tab1', 'Aba 1', 'Posts'), text('tab2', 'Aba 2', 'Respostas'), text('tab3', 'Aba 3', 'Destaques'), text('tab4', 'Aba 4', 'Mídia'),
      { k: 'avatarBg', kind: 'swatches', label: 'Fundo do logo', list: 'avatar' }, { k: 'accent', kind: 'swatches', label: 'Cor da capa sem imagem', list: 'accent' },
      { k: 'cursor', kind: 'toggle', label: 'Cursor clicando em Seguir' }, { k: 'secs', kind: 'range', label: 'Duração', min: 4, max: 12, unit: ' s', step: 0.5 }, { k: 'bg', kind: 'swatches', label: 'Fundo', list: 'bg' },
    ],
  },
};
export function renderMockup(kind, g, W, H, t, o, slots) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
  g.fillStyle = o.bg; g.fillRect(0, 0, W, H);
  MOCKUPS[kind].render(g, W, H, t, o, slots);
}
