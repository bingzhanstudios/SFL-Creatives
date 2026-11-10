// kit.js — o kit da marca do safelayer marca: o logo, as cores, as fontes e os textos de um cliente, guardados por
// kit (vários clientes). Todo modelo e mockup se preenche com o kit ativo (app.js → applyKit), então trocar de
// cliente troca tudo de uma vez, coerente. Aqui ficam o banco (loja "kits" do IndexedDB safelayer-marca), a janela
// de edição (desenhada pelo app) e a leitura das cores do logo.

/* as fontes que o kit oferece (as do app e as comuns do sistema); a pessoa também carrega a fonte da marca */
export const KIT_FONTS = [
  ['"Space Grotesk", Inter, sans-serif', 'Space Grotesk'], ['Inter, sans-serif', 'Inter'], ['"Space Mono", monospace', 'Space Mono'],
  ['Georgia, serif', 'Georgia'], ['"Times New Roman", serif', 'Times New Roman'], ['Impact, sans-serif', 'Impact'],
  ['"Trebuchet MS", sans-serif', 'Trebuchet MS'], ['"Courier New", monospace', 'Courier New'],
];
/* a fonte que os desenhos usam agora (pecas, cenas, carrossel, mockups leem daqui) */
export const FONT = { title: KIT_FONTS[0][0], text: KIT_FONTS[1][0] };
/* o kit de exemplo: a própria safelayer (é o que os modelos mostram antes de a pessoa montar o dela) */
export const SAMPLE_KIT = { id: 'safelayer', name: 'safelayer', main: '#c6ff00', second: '#8b5cf6', bg: '#0b0b0c', ink: '#ffffff',
  title: KIT_FONTS[0][0], text: KIT_FONTS[1][0], slogan: 'Feito para criar', site: 'safelayer.com', handle: '@safelayer', logo: null, logoSvg: '', fontFiles: {} };

/* ---------- banco ---------- */
const tx = (d, mode, fn) => new Promise((ok) => { const t = d.transaction('kits', mode), q = fn(t.objectStore('kits')); t.oncomplete = () => ok(q?.result); t.onerror = () => ok(null); });
export const kitsAll = async (d) => (d ? (await tx(d, 'readonly', (s) => s.getAll())) || [] : []);
export const kitPut = (d, k) => d && tx(d, 'readwrite', (s) => s.put(k));
export const kitDel = (d, id) => d && tx(d, 'readwrite', (s) => s.delete(id));

/* fonte carregada pelo usuário (TTF, OTF, WOFF, WOFF2): vira uma família do documento, com nome próprio do kit */
export async function loadFontFile(blob, family) {
  try { const f = new FontFace(family, await blob.arrayBuffer()); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; }
}
export async function registerKitFonts(k) {
  for (const [role, blob] of Object.entries(k.fontFiles || {})) if (blob) await loadFontFile(blob, `kit-${k.id}-${role}`);
}

/* as cores do logo, para o kit começar certo: as mais presentes, sem as quase iguais */
export async function logoColors(img, max = 6) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d', { willReadFrequently: true });
  const w = img.naturalWidth || img.width || 64, h = img.naturalHeight || img.height || 64, k = Math.min(64 / w, 64 / h);
  g.drawImage(img, 0, 0, w * k, h * k);
  const d = g.getImageData(0, 0, 64, 64).data, n = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 160) continue;
    const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
    n.set(key, (n.get(key) || 0) + 1);
  }
  const hex = (key) => '#' + [key >> 10, (key >> 5) & 31, key & 31].map((v) => ((v << 3) | 4).toString(16).padStart(2, '0')).join('');
  const out = [];
  for (const [key] of [...n].sort((a, b) => b[1] - a[1])) {
    const rgb = [key >> 10, (key >> 5) & 31, key & 31];
    if (out.some((o) => Math.hypot(o.rgb[0] - rgb[0], o.rgb[1] - rgb[1], o.rgb[2] - rgb[2]) < 5)) continue;
    out.push({ rgb, hex: hex(key) }); if (out.length >= max) break;
  }
  return out.map((o) => o.hex);
}

/* ---------- a janela do kit ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HEX = /^#[0-9a-f]{6}$/i;
const COLORS = [['main', 'Cor principal'], ['second', 'Cor de apoio'], ['bg', 'Fundo'], ['ink', 'Texto']];
/* abre a janela com uma cópia do kit; onSave(kit) recebe o kit pronto; onDelete só aparece se der para excluir */
export function editKit(k0, { onSave, onDelete, imgOf }) {
  const k = { ...k0, fontFiles: { ...(k0.fontFiles || {}) } };
  document.querySelector('.kitdlg')?.remove();
  const root = Object.assign(document.createElement('div'), { className: 'kitdlg', role: 'dialog' });
  root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Kit da marca');
  let lastColor = 'main', logoImg = null, suggest = [];
  const fontRow = (role, label) => {
    const custom = k.fontFiles[role] ? `kit-${k.id}-${role}` : null;
    const opts = [...KIT_FONTS, ...(custom ? [[`"${custom}", sans-serif`, 'Fonte carregada']] : [])];
    return `<div class="kitdlg__row"><span>${label}</span><div class="kitdlg__fonts" data-font="${role}">${opts.map(([v, n]) => `<button type="button" class="chip" data-v="${esc(v)}" aria-pressed="${k[role] === v}" style="font-family:${esc(v)}">${n}</button>`).join('')}<button type="button" class="chip" data-load="${role}">Carregar fonte…</button></div></div>`;
  };
  const paint = () => {
    root.innerHTML = `<form class="kitdlg__box" autocomplete="off">
      <div class="kitdlg__head"><h2>Kit da marca</h2><button class="iconbtn" type="button" data-close aria-label="Fechar">×</button></div>
      <p class="kitdlg__lead">Tudo o que você pôr aqui preenche sozinho todos os modelos e mockups</p>
      <label class="kitdlg__row"><span>Nome da marca</span><input class="text" data-f="name" maxlength="60" value="${esc(k.name)}" placeholder="Ex.: Vanta"></label>
      <div class="kitdlg__row"><span>Logo</span><div class="kitdlg__logo"><button type="button" class="kitdlg__logopic" data-logo>${logoImg ? `<img src="${logoImg.src}" alt="">` : '<b>+</b>'}</button><div><p>PNG sem fundo ou SVG. O SVG também vira o logo em 3D</p>${k.logo ? '<button type="button" class="link" data-logodel>Tirar o logo</button>' : ''}</div></div></div>
      <div class="kitdlg__row kitdlg__row--top"><span>Cores</span><div class="kitdlg__colors">${COLORS.map(([f, l]) => `<label class="kitdlg__color"><i style="background:${esc(k[f])}" data-sw="${f}"></i><b>${l}</b><input class="text" data-c="${f}" maxlength="7" value="${esc(k[f])}" spellcheck="false"></label>`).join('')}
        ${suggest.length ? `<div class="kitdlg__sug"><small>Do logo · clique para pôr na cor escolhida</small>${suggest.map((c) => `<button type="button" data-sug="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>` : ''}</div></div>
      ${fontRow('title', 'Fonte do título')}${fontRow('text', 'Fonte do texto')}
      <label class="kitdlg__row"><span>Frase</span><input class="text" data-f="slogan" maxlength="90" value="${esc(k.slogan)}" placeholder="Ex.: Feito para criar"></label>
      <label class="kitdlg__row"><span>Site</span><input class="text" data-f="site" maxlength="60" value="${esc(k.site)}" placeholder="Ex.: marca.com"></label>
      <label class="kitdlg__row"><span>Usuário</span><input class="text" data-f="handle" maxlength="40" value="${esc(k.handle)}" placeholder="Ex.: @marca"></label>
      <div class="kitdlg__acts">${onDelete ? '<button class="btn btn--danger" type="button" data-del>Excluir o kit</button>' : ''}<span></span><button class="btn" type="button" data-close>Cancelar</button><button class="btn btn--lime" type="submit">Salvar o kit</button></div>
    </form>`;
    root.querySelector(`[data-c="${lastColor}"]`)?.closest('.kitdlg__color')?.classList.add('is-on');
  };
  const refreshLogo = async () => { logoImg = k.logo ? await imgOf(k.logo) : null; suggest = logoImg ? await logoColors(logoImg) : []; paint(); };
  root.addEventListener('input', (e) => {
    const f = e.target.dataset.f; if (f) { k[f] = e.target.value; return; }
    const c = e.target.dataset.c; if (c) { const v = e.target.value.trim(); if (HEX.test(v)) { k[c] = v.toLowerCase(); root.querySelector(`[data-sw="${c}"]`).style.background = v; } }
  });
  root.addEventListener('focusin', (e) => { const c = e.target.dataset?.c; if (c) { lastColor = c; root.querySelectorAll('.kitdlg__color').forEach((el) => el.classList.toggle('is-on', el.contains(e.target))); } });
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) { if (e.target === root) close(); return; }
    if (t.hasAttribute('data-close')) { close(); return; }
    if (t.hasAttribute('data-del')) { if (t.dataset.sure) { close(); onDelete(); } else { t.dataset.sure = '1'; t.textContent = 'Excluir mesmo?'; } return; }
    if (t.hasAttribute('data-logo')) {
      pick('image/png,image/jpeg,image/webp,image/svg+xml,.svg', async (f) => {
        if (f.size > 20e6) return;
        k.logo = f; k.logoSvg = /svg/.test(f.type) || /\.svg$/i.test(f.name) ? (await f.text()).slice(0, 400000) : '';
        await refreshLogo();
      });
      return;
    }
    if (t.hasAttribute('data-logodel')) { k.logo = null; k.logoSvg = ''; await refreshLogo(); return; }
    if (t.dataset.sug) { k[lastColor] = t.dataset.sug; paint(); return; }
    const load = t.dataset.load;
    if (load) {
      pick('.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2', async (f) => {
        if (f.size > 15e6) return;
        const fam = `kit-${k.id}-${load}`;
        if (await loadFontFile(f, fam)) { k.fontFiles[load] = f; k[load] = `"${fam}", sans-serif`; paint(); }
      });
      return;
    }
    const host = t.closest('[data-font]'); if (host && t.dataset.v) { k[host.dataset.font] = t.dataset.v; paint(); }
  });
  root.addEventListener('submit', (e) => { e.preventDefault(); k.name = (k.name || '').trim() || 'Minha marca'; close(); onSave(k); });
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } }, true);
  function close() { root.remove(); document.body.classList.remove('has-kitdlg'); }
  function pick(accept, fn) { const inp = Object.assign(document.createElement('input'), { type: 'file', accept }); inp.addEventListener('change', () => { if (inp.files[0]) fn(inp.files[0]); }); inp.click(); }
  document.body.append(root); document.body.classList.add('has-kitdlg');   /* a prévia (canvas redesenhado a cada quadro) vazava por cima da janela */
  refreshLogo().then(() => root.querySelector('[data-f="name"]')?.focus());
}
