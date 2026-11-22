// app.js — o safelayer marca: modelos animados para assets de marca. Escolha um modelo na galeria (carrossel de
// criativos, logo em 3D…), troque o conteúdo pelo da marca (fotos, textos, cores, o logo) e exporte em vídeo
// (laço perfeito) ou PNG. Cada modelo diz o que tem no painel (GROUPS) e como desenha um instante (render);
// a prévia e a exportação usam o mesmo desenho, então o vídeo sai igual ao que se vê.
// Os ajustes ficam no localStorage; as fotos, no IndexedDB "safelayer-marca".
// O kit da marca (kit.js: logo, cores, fontes, frase, site, @) preenche todos os modelos; fotos e imagens dos
// mockups são de cada kit.
import { Logo3D, PROFILES, MATERIALS, TEXTURES, MOTIONS, DEFAULTS as LOGO_DEFAULTS } from './logo3d.js';
import { CARROSSEL, STYLES, CARDS, render as renderCarrossel } from './carrossel.js';
import { CENAS_DEFAULTS, DURATION, renderCena } from './cenas.js';
import { VITRINES, VITRINES_DEFAULTS, renderVitrine } from './vitrines.js';
import { PECAS, renderPeca, setBrandLogo } from './pecas.js';
import { MOCKUPS, renderMockup } from './mockups.js';
import { setCardLogo } from './carteirinha.js';
import { FONT, SAMPLE_KIT, kitsAll, kitPut, kitDel, registerKitFonts, editKit } from './kit.js';
import { popupMenu } from '../menubar.js';
import { initMenubar } from '../menubar.js';
import { initMenu, openMenu } from '../menu.js';
import { initWindowControls } from '../controles.js';
import { initExit } from '../sair.js';
import { initMotion } from '../movimento.js';
import { saveBlob, showExported } from '../exportado.js';
import { canEncodeMp4, encodeMp4 } from '../mp4.js';
import { initTips, helpBtn } from '../dicas.js';
import { startTour } from '../tour.js';
import { initProjects } from '../projetos.js';
initTips();

const $ = (id) => document.getElementById(id);
const KEY = 'safelayer:marca';
let projects = null;   /* projetos.js (criado lá embaixo, depois de tudo pronto) */
const announce = (t) => { $('status').textContent = t; };
const PALETTE = ['', '#ffffff', '#0b0b0c', '#c6ff00', '#8b5cf6', '#ff3d9a', '#4fd8ff', '#ffb000', '#ff6b5e', '#3fd17a', '#e8c547'];
const BGS = ['#0b0b0c', '#000000', '#16161a', '#f2f2f2', '#c6ff00', '#8b5cf6', '#ff3d9a', '#1d3b8a'];
const INKS = ['#ffffff', '#0b0b0c', '#c6ff00', '#8b5cf6', '#ff3d9a', '#e8c547'];
/* formatos de saída: proporção da prévia e tamanho do arquivo */
const RATIOS = { '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350], '9:16': [1080, 1920] };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { /* começa do padrão */ }
const st = { model: saved.model || 'carrossel', ratio: saved.ratio || '16:9', car: { ...CARROSSEL.defaults, ...saved.car }, cena: { ...CENAS_DEFAULTS, ...saved.cena }, pc: Object.fromEntries(Object.entries(PECAS).map(([k, P]) => [k, { ...P.defaults, ...saved.pc?.[k] }])), mk: Object.fromEntries(Object.entries(MOCKUPS).map(([k, M]) => { const ed = new Set(M.items.map((it) => it.k).filter(Boolean)); return [k, { ...M.defaults, ...Object.fromEntries(Object.entries(saved.mk?.[k] || {}).filter(([key]) => ed.has(key))) }]; })), vt: Object.fromEntries(Object.entries(VITRINES_DEFAULTS).map(([k, d]) => [k, { ...d, ...saved.vt?.[k] }])), cat: saved.cat || 'modelos', secs3d: saved.secs3d || 6, playing: true, t: 0 };
const photos = [];   /* { id, name, blob, img } na ordem do carrossel */
let logo = null;     /* o 3D só nasce quando o modelo é aberto (economiza a placa de vídeo) */
function store() { projects?.changed(); try { localStorage.setItem(KEY, JSON.stringify({ kit: kit.id, model: st.model, ratio: st.ratio, car: st.car, cena: st.cena, pc: st.pc, mk: st.mk, vt: st.vt, cat: st.cat, secs3d: st.secs3d, o: logo?.o || saved.o, svg: saved.svg, name: saved.name })); } catch (e) { /* sem armazenamento: vale só nesta janela */ } }

/* ---------- fotos: guardadas no IndexedDB para voltarem na próxima vez ---------- */
const db = new Promise((ok) => {   /* v2: + "slots", as imagens próprias de cada mockup (capa, logo…); v3: + "kits", o kit da marca de cada cliente */
  const r = indexedDB.open('safelayer-marca', 3);
  r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('fotos')) d.createObjectStore('fotos', { keyPath: 'id' }); if (!d.objectStoreNames.contains('slots')) d.createObjectStore('slots', { keyPath: 'key' }); if (!d.objectStoreNames.contains('kits')) d.createObjectStore('kits', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ok(null);
});
const slots = {};   /* "perfil:banner" → imagem */
async function loadSlots() { const d = await db; if (!d) return; const all = await new Promise((ok) => { const q = d.transaction('slots').objectStore('slots').getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); }); for (const r of all) slots[r.key] = await imgOf(r.blob); }
async function setSlot(key, blob) {
  const d = await db; if (slots[key]) URL.revokeObjectURL(slots[key].src);
  if (blob) slots[key] = await imgOf(blob); else delete slots[key];
  if (d) { const s = d.transaction('slots', 'readwrite').objectStore('slots'); if (blob) s.put({ key, blob }); else s.delete(key); }
  renderPanel();
}
const slotKey = (kind, key) => `${kit.id === 'safelayer' ? '' : `${kit.id}|`}${MOCKUPS[kind].slotsOf || kind}:${key}`;   /* os dois perfis (imagem e animado) dividem o logo e o banner; cada kit tem as suas */
/* a marca da safelayer por padrão: todo modelo abre com o nosso logo, o nosso banner e as nossas artes, nunca vazio */
const BRAND = { logo: null, banner: null, photos: [], ours: null };   /* ours: o logo da safelayer, quando o kit não tem logo */
async function loadBrand() {
  const svg = document.querySelector('.brand__logo').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/currentColor/g, '#c6ff00');
  BRAND.logo = BRAND.ours = await imgOf(new Blob([svg], { type: 'image/svg+xml' }));
  BRAND.photos = await Promise.all(['imagem', 'video', 'motion', 'marca'].map(async (k) => { const im = new Image(); im.src = `assets/launcher/${k}.webp`; await im.decode().catch(() => {}); return im; }));
  BRAND.banner = BRAND.photos[0];
  setBrandLogo(BRAND.logo); setCardLogo(BRAND.logo);
}
const slotsOf = (kind) => Object.fromEntries(MOCKUPS[kind].slots.map((s) => [s.key, slots[slotKey(kind, s.key)] || (s.fallback === 'none' ? null : s.key === 'avatar' ? BRAND.logo : BRAND.banner)]));
const imgsNow = () => (photos.length ? photos.map((p) => p.img) : BRAND.photos);   /* sem fotos: as artes da safelayer */
async function dbAll() { const d = await db; if (!d) return []; return new Promise((ok) => { const q = d.transaction('fotos').objectStore('fotos').getAll(); q.onsuccess = () => ok((q.result || []).filter((r) => (r.kit || 'safelayer') === kit.id).sort((a, b) => a.order - b.order)); q.onerror = () => ok([]); }); }
async function dbSync() {
  projects?.changed();   /* as fotos são do projeto */
  const d = await db; if (!d) return;
  const tx = d.transaction('fotos', 'readwrite'), s = tx.objectStore('fotos'), id = kit.id;   /* só as fotos deste kit: as dos outros clientes ficam */
  s.openCursor().onsuccess = (e) => {
    const c = e.target.result;
    if (c) { if ((c.value.kit || 'safelayer') === id) c.delete(); c.continue(); return; }
    photos.forEach((p, order) => s.put({ id: p.id, name: p.name, blob: p.blob, order, kit: id }));
  };
}
async function imgOf(blob) { const img = new Image(); img.src = URL.createObjectURL(blob); await img.decode().catch(() => {}); return img; }
async function addPhotos(files) {
  const list = [...files].filter((f) => /^image\//.test(f.type) && !/svg/.test(f.type) && f.size < 60e6).slice(0, 40 - photos.length);
  if (!list.length) { notice('Escolha fotos (JPG, PNG, WebP ou GIF), até 40 no carrossel'); return; }
  for (const f of list) photos.push({ id: crypto.randomUUID(), name: f.name, blob: f, img: await imgOf(f) });
  dbSync(); renderPanel(); announce(`${list.length} foto(s) no carrossel`);
}

/* ---------- kit da marca: um por cliente; o ativo preenche todos os modelos ---------- */
let kits = [], kit = { ...SAMPLE_KIT };
const kitColors = () => [...new Set([kit.main, kit.second, kit.bg, kit.ink].filter(Boolean))];
/* o que cada campo do kit preenche nos modelos (só onde o modelo tem aquele ajuste) */
function fillModels() {
  const map = { brand: kit.name, tagline: kit.slogan, accent: kit.main, ink: kit.ink, bg: kit.bg };
  const put = (o, defs, skip = []) => { for (const [key, v] of Object.entries(map)) if (key in defs && !skip.includes(key) && v) o[key] = v; };
  put(st.car, CARROSSEL.defaults); put(st.cena, CENAS_DEFAULTS);
  for (const [k, P] of Object.entries(PECAS)) put(st.pc[k], P.defaults);
  for (const [k, M] of Object.entries(MOCKUPS)) {
    if (M.slotsOf === 'perfil') {   /* o perfil: nome, @, descrição e site; o fundo da página e a rede ficam como estão */
      Object.assign(st.mk[k], { name: kit.name || st.mk[k].name, handle: kit.handle || st.mk[k].handle, bio: kit.slogan || st.mk[k].bio, link: kit.site || st.mk[k].link, accent: kit.main, avatarBg: kit.bg });
    }
  }
  if (logo) logo.set({ bg: kit.bg });
  if (kit.logoSvg) { saved.svg = kit.logoSvg; saved.name = kit.name; if (logo) loadSVG(kit.logoSvg, kit.name); }
}
/* troca o kit ativo: fontes, logo, fotos e imagens dele; fill = preencher os modelos (ao escolher ou salvar) */
async function useKit(k, fill) {
  kit = k; FONT.title = k.title || SAMPLE_KIT.title; FONT.text = k.text || SAMPLE_KIT.text;
  await registerKitFonts(k); await document.fonts.ready;
  BRAND.logo = k.logo ? await imgOf(k.logo) : BRAND.ours;
  setBrandLogo(BRAND.logo); setCardLogo(BRAND.logo);
  if (!projects?.open) {   /* dentro de um projeto as fotos são dele: trocar de kit não troca as fotos */
    for (const p of photos.splice(0)) URL.revokeObjectURL(p.img.src);
    for (const r of await dbAll()) photos.push({ id: r.id, name: r.name, blob: r.blob, img: await imgOf(r.blob) });
  }
  if (fill) fillModels();
  $('kitName').textContent = k.name; $('kitDots').innerHTML = kitColors().map((c) => `<i style="background:${c}"></i>`).join('');
  store(); renderPanel();
}
async function loadKits() {
  const d = await db; kits = await kitsAll(d);
  if (!kits.length) { kits = [{ ...SAMPLE_KIT }]; await kitPut(d, kits[0]); }
  await useKit(kits.find((k) => k.id === saved.kit) || kits[0], false);
}
function kitMenu() {
  const r = $('kitBtn').getBoundingClientRect();
  popupMenu(r.left, r.bottom + 4, [
    ...kits.map((k) => ({ label: k.name, checked: () => k.id === kit.id, run: () => { if (k.id !== kit.id) useKit(k, true).then(() => notice(`Kit ${k.name}: os modelos usam a marca dele`)); } })),
    { sep: true },
    { label: 'Editar o kit…', run: () => openKit(kit) },
    { label: 'Novo kit…', run: () => openKit({ ...SAMPLE_KIT, id: crypto.randomUUID(), name: '', slogan: '', site: '', handle: '', logo: null, logoSvg: '', fontFiles: {} }) },
  ]);
}
function openKit(k) {
  editKit(k, {
    imgOf,
    onSave: async (nk) => { const d = await db; await kitPut(d, nk); kits = await kitsAll(d); await useKit(nk, true); notice(`Kit ${nk.name} salvo: os modelos já usam a marca`); },
    onDelete: kits.length > 1 && kits.some((x) => x.id === k.id) ? async () => {
      const d = await db; await kitDel(d, k.id); kits = await kitsAll(d);
      if (kit.id === k.id) await useKit(kits[0], true);
      notice(`Kit ${k.name} excluído`);
    } : null,
  });
}
$('kitBtn').addEventListener('click', kitMenu);

/* ---------- os modelos: o que cada um tem no painel e como desenha ---------- */
const seg = (k, opts) => ({ k, kind: 'seg', opts });
const range = (k, label, min, max, unit = '%', step = 1) => ({ k, kind: 'range', label, min, max, unit, step });
/* as cenas de apresentação (cenas.js) dividem as fotos e os ajustes; cada uma mostra só o que usa */
function cena(kind, name, desc, icon) {
  const has = (...k) => k.includes(kind);
  return {
    name, desc, icon, hint: 'Solte fotos em qualquer lugar · a primeira foto é a principal', drop: 'Solte as fotos',
    get: (k) => st.cena[k], set: (o) => { Object.assign(st.cena, o); },
    duration: () => DURATION[kind](st.cena, imgsNow().length),
    draw: (g, W, H, t) => renderCena(kind, g, W, H, t, st.cena, imgsNow()),
    groups: [
      { title: 'Fotos', items: [{ kind: 'photos' }] },
      { title: 'Cena', reset: ['per', 'size', 'label', 'accent', 'cursor', 'bg'], items: [
        ...(has('pilha', 'reel') ? [range('per', 'Tempo de cada foto na pilha', 0.08, 0.6, ' s', 0.02)] : []),
        range('size', 'Tamanho da foto principal', 40, 90),
        ...(has('clique', 'reel') ? [{ k: 'label', kind: 'text', label: 'Texto do botão', ph: 'Ex.: Gerar vídeo' }, { k: 'accent', kind: 'swatches', label: 'Cor do botão e da seleção', list: INKS.concat(['#1d3b8a', '#ff6b5e']) }, { k: 'cursor', kind: 'toggle', label: 'Mostrar o cursor' }] : []),
        { k: 'bg', kind: 'swatches', label: 'Fundo', list: ['#ffffff', '#f2f2f2', ...BGS.filter((c) => c !== '#f2f2f2')] },
      ] },
    ],
  };
}
/* os oito modelos de pecas.js: o painel vem da descrição de cada um; as fotos (quando usa) são as mesmas de todos */
const LISTS = { dim: ['#4a4a4a', '#333338', '#6b6b70', '#8b5cf6', '#1d3b8a', '#c8c8c8'], badge: ['#1d9bf0', '#c6ff00', '#8b5cf6', '#e8c547', '#3fd17a', '#ff3d9a', '#71767b', '#0f1419'], ink2: ['#0f1419', '#1d9bf0', '#c6ff00', '#8b5cf6', '#ff3d9a', '#3fd17a'], avatar: ['#f5f5f5', '#ffffff', '#0b0b0c', '#c6ff00', '#8b5cf6', '#ff3d9a', '#1d3b8a', '#e9e4da'], bg: ['#0b0b0c', '#000000', '#16161a', '#ffffff', '#f2f2f2', '#e9e4da', '#c6ff00', '#8b5cf6', '#ff3d9a', '#1d3b8a'], accent: ['#c6ff00', '#8b5cf6', '#ff3d9a', '#4fd8ff', '#ffb000', '#ff6b5e', '#3fd17a', '#ffffff', '#0b0b0c'], ink: INKS };
function peca(kind) {
  const P = PECAS[kind];
  return {
    name: P.name, desc: P.desc, icon: P.icon, fixed: P.fixed,
    hint: P.photos ? 'Solte fotos em qualquer lugar · a primeira foto é a principal' : 'Escreva no painel à direita', drop: 'Solte as fotos',
    get: (k) => st.pc[kind][k], set: (o) => { Object.assign(st.pc[kind], o); },
    duration: () => P.duration(st.pc[kind], imgsNow().length),
    draw: (g, W, H, t) => renderPeca(kind, g, W, H, t, st.pc[kind], P.photos ? imgsNow() : photos.map((p) => p.img)),
    groups: [...(P.photos ? [{ title: P.photos === 'opcional' ? 'Fotos (opcional)' : 'Fotos', items: [{ kind: 'photos' }] }] : []), { title: 'Conteúdo e estilo', reset: P.items.map((it) => it.k).filter(Boolean), items: P.items }],
  };
}
/* os mockups (mockups.js): estrutura travada, conteúdo editável; imagens próprias (slots), não as fotos */
function mockup(kind) {
  const M = MOCKUPS[kind];
  return {
    cat: 'mockups', still: !!M.still, name: M.name, desc: M.desc, icon: M.icon, hint: M.hint || 'Troque o conteúdo no painel · a estrutura do mockup fica travada', drop: 'Use o painel para as imagens',
    get: (k) => st.mk[kind][k], set: (o) => { Object.assign(st.mk[kind], o); },
    duration: () => M.duration(st.mk[kind]),
    draw: (g, W, H, t) => renderMockup(kind, g, W, H, t, st.mk[kind], slotsOf(kind)),
    groups: [{ title: 'Conteúdo do mockup', reset: M.items.map((it) => it.k).filter(Boolean), items: M.items }],
  };
}
/* as vitrines (vitrines.js): o portfólio passando em sequência; a duração sai de quantas peças há */
function vitrine(kind) {
  const V = VITRINES[kind];
  return {
    cat: 'vitrines', name: V.name, desc: V.desc, icon: V.icon,
    hint: 'Solte prints, fotos e vídeos em qualquer lugar · a ordem das fotos é a ordem da vitrine', drop: 'Solte as peças',
    get: (k) => st.vt[kind][k], set: (o) => { Object.assign(st.vt[kind], o); },
    duration: () => V.duration(st.vt[kind], imgsNow().length),
    draw: (g, W, H, t) => renderVitrine(kind, g, W, H, t, st.vt[kind], imgsNow()),
    groups: [
      { title: 'Peças', items: [{ kind: 'photos' }] },
      { title: 'Mídia', reset: ['media', 'fit'], items: [seg('media', { '16:9': '16:9', '4:3': '4:3', '3:2': '3:2', '1:1': '1:1', '4:5': '4:5', '9:16': '9:16' }), seg('fit', { cortar: 'Cortar', caber: 'Caber' })] },
      { title: 'Aparência', reset: ['size', 'gap', 'radius', 'bg'], items: [range('size', 'Tamanho da peça', 40, 90, '%', 0.5), range('gap', 'Espaço entre as peças', 0, 15, '%', 0.5), range('radius', 'Canto arredondado', 0, 4, '%', 0.1), { k: 'bg', kind: 'swatches', label: 'Fundo', list: ['#0e0e0f', '#ffffff', ...BGS] }] },
      { title: 'Tempo', reset: ['hold'], items: [range('hold', 'Tempo parado em cada peça', 0.4, 4, ' s', 0.05)] },
    ],
  };
}
const MODELS = {
  carrossel: {
    name: CARROSSEL.name, desc: CARROSSEL.desc, icon: '<rect x="2" y="7" width="5" height="10" rx="1.5"/><rect x="8.5" y="5" width="7" height="14" rx="1.5"/><rect x="17" y="7" width="5" height="10" rx="1.5"/>',
    hint: 'Solte fotos em qualquer lugar para pôr no carrossel', drop: 'Solte as fotos',
    get: (k) => st.car[k], set: (o) => { Object.assign(st.car, o); },
    duration: () => CARROSSEL.duration(st.car, imgsNow().length),
    draw: (g, W, H, t) => renderCarrossel(g, W, H, t, st.car, imgsNow()),
    groups: [
      { title: 'Fotos', items: [{ kind: 'photos' }] },
      { title: 'Movimento', reset: ['style', 'per'], items: [seg('style', STYLES), range('per', 'Tempo por foto', 0.6, 4, ' s', 0.1)] },
      { title: 'Cartões', reset: ['card', 'size', 'gap', 'radius', 'dim'], items: [seg('card', Object.fromEntries(Object.entries(CARDS).map(([k, v]) => [k, v[0]]))), range('size', 'Tamanho', 30, 100), range('gap', 'Espaço entre eles', 0, 20), range('radius', 'Cantos', 0, 100), range('dim', 'Escurecer os de fora', 0, 90)] },
      { title: 'Texto e fundo', reset: ['title', 'sub', 'ink', 'bg'], items: [{ k: 'title', kind: 'text', label: 'Título', ph: 'Ex.: Coleção verão' }, { k: 'sub', kind: 'text', label: 'Subtítulo', ph: 'Ex.: marca · 2026' }, { k: 'ink', kind: 'swatches', label: 'Cor do texto', list: INKS }, { k: 'bg', kind: 'swatches', label: 'Fundo', list: BGS }] },
    ],
  },
  reel: cena('reel', 'Reel de criativos', 'Pilha rápida, clique que transforma e explosão em colagem, em sequência', '<rect x="3" y="5" width="7" height="9" rx="1.2"/><rect x="14" y="5" width="7" height="6" rx="1.2"/><rect x="14" y="13" width="7" height="6" rx="1.2"/><path d="M5 18h5"/>'),
  pilha: cena('pilha', 'Pilha rápida', 'As fotos trocando rápido no centro, empilhadas', '<rect x="7" y="4" width="10" height="14" rx="1.5"/><path d="M5 7v12a1 1 0 0 0 1 1h10"/>'),
  clique: cena('clique', 'Clique que transforma', 'Um cursor seleciona a foto, clica no botão da marca e ela se transforma', '<rect x="4" y="4" width="11" height="13" rx="1.5"/><path d="M14 13l6 6M14 13v6l2-2"/>'),
  colagem: cena('colagem', 'Explosão em colagem', 'A foto principal encolhe e as outras voam para formar uma colagem', '<rect x="9" y="9" width="6" height="6" rx="1"/><rect x="2" y="3" width="5" height="5" rx="1"/><rect x="17" y="3" width="5" height="5" rx="1"/><rect x="2" y="16" width="5" height="5" rx="1"/><rect x="17" y="16" width="5" height="5" rx="1"/>'),
  ...Object.fromEntries(Object.keys(PECAS).map((k) => [k, peca(k)])),
  ...Object.fromEntries(Object.keys(MOCKUPS).map((k) => [k, mockup(k)])),
  ...Object.fromEntries(Object.keys(VITRINES).map((k) => [k, vitrine(k)])),
  logo3d: {
    name: 'Logo em 3D', desc: 'O logo da marca em peça de cromo, ouro ou vidro, girando em laço', icon: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    hint: 'Solte um SVG em qualquer lugar ou cole com Ctrl+V · arraste para girar, role para aproximar', drop: 'Solte o SVG',
    get: (k) => logo.o[k], set: (o) => { logo.set(o); },
    duration: () => st.secs3d,
    groups: [
      { title: 'Forma', reset: ['profile', 'depth', 'bevel', 'wall', 'swell', 'layer'], items: [
        seg('profile', PROFILES), range('depth', 'Profundidade', 0, 200), range('bevel', 'Chanfro', 0, 200), range('wall', 'Parede lateral', 0, 100),
        { ...range('swell', 'Face estufada', 0, 200), only: (g) => g('profile') === 'almofada' }, { ...range('layer', 'Altura da camada', 0, 200), only: (g) => g('profile') === 'degrau' },
      ] },
      { title: 'Material', reset: ['material', 'color', 'texture', 'texAmount'], items: [
        seg('material', Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [k, m.name]))),
        { k: 'color', kind: 'swatches', label: 'Cor', list: PALETTE },
        seg('texture', TEXTURES), { ...range('texAmount', 'Intensidade', 0, 100), only: (g) => g('texture') !== 'liso' },
      ] },
      { title: 'Luz e fundo', reset: ['env', 'light', 'sparkles', 'bg', 'transparent'], items: [
        range('env', 'Reflexo', 0, 200), range('light', 'Direção da luz', 0, 360, '°'), range('sparkles', 'Brilhos', 0, 12, ''),
        { k: 'bg', kind: 'swatches', label: 'Fundo', list: BGS }, { k: 'transparent', kind: 'toggle', label: 'Fundo transparente' },
      ] },
      { title: 'Movimento', reset: ['motion', 'speed'], items: [seg('motion', MOTIONS), range('speed', 'Velocidade', 0, 100), { kind: 'secs3d' }] },
    ],
  },
};
const cur = () => MODELS[st.model];
const ratio = () => cur().fixed || st.ratio;   /* alguns modelos têm resolução fixa: a animação foi feita para ela */
const DEF = (k) => (st.model === 'carrossel' ? CARROSSEL.defaults[k] : st.model === 'logo3d' ? LOGO_DEFAULTS[k] : PECAS[st.model] ? PECAS[st.model].defaults[k] : MOCKUPS[st.model] ? MOCKUPS[st.model].defaults[k] : CENAS_DEFAULTS[k]);

/* ---------- galeria de modelos ---------- */
function renderModels() {
  $('libTabs').querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === st.cat)));
  $('models').innerHTML = Object.entries(MODELS).filter(([, m]) => (m.cat || 'modelos') === st.cat).map(([id, m]) => `<button class="mk__model" type="button" role="listitem" data-model="${id}" aria-pressed="${id === st.model}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${m.icon}</svg><b>${m.name}</b><span>${m.desc}</span></button>`).join('')
    + (st.cat === 'mockups' ? '<p class="mk__soon">Em breve: mais mockups (post, story, site, celular)</p>' : st.cat === 'vitrines' ? '<p class="mk__soon">Em breve: mais vitrines</p>' : '<p class="mk__soon">Em breve: mais modelos em 3D</p>');
}
function setCat(c) { st.cat = c; store(); renderModels(); const first = Object.entries(MODELS).find(([, m]) => (m.cat || 'modelos') === c); if (first && (MODELS[st.model].cat || 'modelos') !== c) pick(first[0]);
}
$('libTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) setCat(b.dataset.cat); });
$('models').addEventListener('click', (e) => { const b = e.target.closest('[data-model]'); if (b && b.dataset.model !== st.model) pick(b.dataset.model); });
async function pick(id) {
  st.model = id; st.t = 0; st.cat = MODELS[id].cat || 'modelos';
  const is3d = id === 'logo3d';
  $('c2d').hidden = is3d; $('c3d').hidden = !is3d;
  if (is3d && !logo) {
    logo = new Logo3D($('c3d')); logo.set({ ...LOGO_DEFAULTS, ...saved.o });
    if (!(saved.svg && loadSVG(saved.svg, saved.name || 'Logo'))) loadSVG(SAMPLE(), 'Logo safelayer');
  }
  if (logo) logo.paused = !is3d || !st.playing;
  $('videoBtn').disabled = !!cur().still; $('videoBtn').dataset.title = cur().still ? 'Este mockup é só imagem: use Exportar PNG' : 'Exportar o movimento em vídeo, em laço';
  $('modelName').textContent = cur().name; $('hint').dataset.title = cur().hint; $('dropText').textContent = cur().drop;
  renderModels(); renderPanel(); fit(); store();
}

/* ---------- logo 3D: abrir o SVG ---------- */
const SAMPLE = () => document.querySelector('.brand__logo').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/currentColor/g, '#000');
function loadSVG(text, name) {
  try { const n = logo.setSVG(text); saved.svg = text.length < 400000 ? text : undefined; saved.name = name; store(); announce(`${name}: ${n} forma(s) em 3D`); return true; } catch (e) { notice(e.message || 'Não deu para ler este SVG'); return false; }
}
async function openFiles(files) {
  const list = [...files]; if (!list.length) return;
  const svg = list.find((f) => /svg/.test(f.type) || /\.svg$/i.test(f.name));
  if (svg) {   /* SVG vai para o logo 3D (abre o modelo, se precisar) */
    if (svg.size > 8e6) { notice('O SVG tem mais de 8 MB; um logo costuma ter poucos KB'); return; }
    const text = await svg.text(); if (!/<svg[\s>]/i.test(text)) { notice('Este arquivo não é um SVG'); return; }
    if (st.model !== 'logo3d') await pick('logo3d');
    loadSVG(text, svg.name.replace(/\.svg$/i, '')); return;
  }
  if (st.model === 'logo3d') await pick('carrossel');   /* fotos vão para o modelo de fotos aberto */
  addPhotos(list);
}
$('openBtn').addEventListener('click', () => (st.model === 'logo3d' ? $('fileInput') : $('photoInput')).click());
$('fileInput').addEventListener('change', () => { openFiles($('fileInput').files); $('fileInput').value = ''; });
$('photoInput').addEventListener('change', () => { addPhotos($('photoInput').files); $('photoInput').value = ''; });
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); $('drop').hidden = false; } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); $('drop').hidden = true; openFiles(e.dataTransfer.files); });
addEventListener('paste', (e) => {
  if (e.target.closest?.('input, textarea')) return;
  const files = [...(e.clipboardData?.files || [])]; if (files.length) { openFiles(files); return; }
  const t = e.clipboardData?.getData('text/plain') || '';
  if (/<svg[\s>]/i.test(t)) { (st.model === 'logo3d' ? Promise.resolve() : pick('logo3d')).then(() => loadSVG(t, 'Logo colado')); }
});
let toastTimer = 0;
function notice(t) { announce(t); document.querySelector('.mk__toast')?.remove(); const el = Object.assign(document.createElement('div'), { className: 'mk__toast', textContent: t }); document.body.append(el); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), 4500); }

/* ---------- painel: montado a partir da descrição do modelo ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, unit) => `${unit === ' s' ? (+v).toFixed(1).replace('.', ',') : v}${unit}`;
const fill = (r) => r.style.setProperty('--p', `${((r.value - r.min) / (r.max - r.min || 1)) * 100}%`);
/* as cores do kit vêm primeiro em toda escolha de cor (o "Auto" do material continua na frente) */
function swatchList(it) { const base = typeof it.list === 'string' ? LISTS[it.list] : it.list; return [...new Set([...(base.includes('') ? [''] : []), ...kitColors(), ...base])]; }
function item(it, g) {
  if (it.only && !it.only(g)) return '';
  if (it.kind === 'seg') return `<div class="seg mk__seg${Object.keys(it.opts).length === 3 ? ' mk__seg--3' : ''}" data-k="${it.k}">${Object.entries(it.opts).map(([v, n]) => `<button class="chip" type="button" data-v="${v}" aria-pressed="${g(it.k) === v}">${n}</button>`).join('')}</div>`;
  if (it.kind === 'range') return `<label class="mk__row"><span>${it.label}</span><output>${fmt(g(it.k), it.unit)}</output><input class="range" type="range" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" value="${g(it.k)}" aria-label="${it.label}"></label>`;
  if (it.kind === 'swatches') return `<div class="mk__row mk__row--sw"><span>${it.label}</span><div class="mk__sw" data-k="${it.k}">${swatchList(it).map((c) => `<button type="button" data-v="${c}" aria-pressed="${g(it.k) === c}" aria-label="${c || 'Cor do material'}" style="${c ? `background:${c}` : ''}">${c ? '' : 'Auto'}</button>`).join('')}</div></div>`;
  if (it.kind === 'toggle') return `<button class="chip chip--lead mk__toggle" type="button" data-toggle="${it.k}" aria-pressed="${!!g(it.k)}">${it.label}</button>`;
  if (it.kind === 'text') return it.long ? `<label class="mk__row mk__row--txt"><span>${it.label}</span><textarea class="text mk__area" data-text="${it.k}" maxlength="200" rows="2" placeholder="${it.ph}">${esc(g(it.k))}</textarea></label>`
    : `<label class="mk__row mk__row--txt"><span>${it.label}</span><input class="text" type="text" data-text="${it.k}" maxlength="140" value="${esc(g(it.k))}" placeholder="${it.ph}"></label>`;
  if (it.kind === 'slots') return `<div class="mk__slots">${MOCKUPS[st.model].slots.map((sl) => { const im = slots[slotKey(st.model, sl.key)]; return `<div class="mk__slot"><button type="button" class="mk__slotpic" data-slot-pick="${sl.key}" aria-label="Escolher: ${sl.label}">${im ? `<img src="${im.src}" alt="">` : '<b>+</b>'}</button><span>${sl.label}</span>${im ? `<button type="button" class="link" data-slot-del="${sl.key}">Tirar</button>` : ''}</div>`; }).join('')}</div>`;
  if (it.kind === 'secs3d') return `<div class="mk__row mk__row--sw"><span>Duração do laço</span><div class="seg mk__seg mk__seg--3" data-secs>${[3, 6, 10].map((s) => `<button class="chip" type="button" data-v="${s}" aria-pressed="${st.secs3d === s}">${s} s</button>`).join('')}</div></div>`;
  /* fotos: miniaturas na ordem do carrossel (arrastar muda a ordem, × tira) e o botão de pôr mais */
  return `<div class="mk__photos" id="photoList">${photos.map((p, i) => `<figure class="mk__photo" draggable="true" data-i="${i}"><img src="${p.img.src}" alt=""><figcaption>${i + 1}</figcaption><button type="button" data-del="${i}" aria-label="Tirar ${esc(p.name)}">×</button></figure>`).join('')}
    <button class="mk__add" type="button" id="addPhotos"><b>+</b><span>${photos.length ? 'Mais fotos' : 'Escolher fotos'}</span></button></div>
`;
}
const PHOTO_HELP = 'JPG, PNG, WebP ou GIF, até 40. Arraste a miniatura para mudar a ordem; o × tira a foto. Também dá para soltar ou colar fotos em qualquer lugar da janela';
function renderPanel() {
  const m = cur(), g = m.get;
  $('panel').innerHTML = m.groups.map((gr, gi) => `<section class="mk__group"><div class="mk__ghead"><h3>${gr.title}</h3>${gr.items.some((it) => it.kind === 'photos') ? helpBtn(PHOTO_HELP) : gr.help ? helpBtn(gr.help) : ''}${gr.reset ? `<button class="link" type="button" data-reset="${gi}">Zerar</button>` : ''}</div>${gr.items.map((it) => item(it, g)).join('')}</section>`).join('');
  $('panel').querySelectorAll('.range').forEach(fill);
  $('ratio').innerHTML = Object.keys(RATIOS).map((r) => `<button class="chip" type="button" data-r="${r}" aria-pressed="${ratio() === r}"${cur().fixed && cur().fixed !== r ? ' disabled data-title="Este modelo tem resolução fixa"' : ''}>${r}</button>`).join('');
}
const unitOf = (k) => cur().groups.flatMap((g) => g.items).find((it) => it.k === k)?.unit ?? '';
$('panel').addEventListener('input', (e) => {
  const r = e.target.closest('.range');
  if (r) { cur().set({ [r.dataset.k]: +r.value }); r.previousElementSibling.textContent = fmt(r.value, unitOf(r.dataset.k)); fill(r); store(); return; }
  const tx = e.target.closest('[data-text]'); if (tx) { cur().set({ [tx.dataset.text]: tx.value }); store(); }
});
$('panel').addEventListener('keydown', (e) => e.stopPropagation(), true);   /* digitar no título não aciona atalhos */
$('panel').addEventListener('click', (e) => {
  if (e.target.closest('#addPhotos')) { $('photoInput').click(); return; }
  const sp = e.target.closest('[data-slot-pick]');
  if (sp) {   /* uma imagem própria do mockup (capa, logo): fica guardada no banco */
    const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    inp.addEventListener('change', () => { const f = inp.files[0]; if (f && /^image\//.test(f.type) && f.size < 60e6) setSlot(slotKey(st.model, sp.dataset.slotPick), f); });
    inp.click(); return;
  }
  const sd = e.target.closest('[data-slot-del]'); if (sd) { setSlot(slotKey(st.model, sd.dataset.slotDel), null); return; }
  const del = e.target.closest('[data-del]'); if (del) { const [p] = photos.splice(+del.dataset.del, 1); URL.revokeObjectURL(p.img.src); dbSync(); renderPanel(); return; }
  const b = e.target.closest('[data-v]'), host = b?.parentElement;
  if (b && host?.hasAttribute('data-secs')) { st.secs3d = +b.dataset.v; store(); renderPanel(); return; }
  if (b && host?.dataset.k) { cur().set({ [host.dataset.k]: b.dataset.v }); store(); renderPanel(); return; }
  const t = e.target.closest('[data-toggle]'); if (t) { cur().set({ [t.dataset.toggle]: !cur().get(t.dataset.toggle) }); store(); renderPanel(); return; }
  const z = e.target.closest('[data-reset]'); if (z) { cur().set(Object.fromEntries(cur().groups[z.dataset.reset].reset.map((k) => [k, DEF(k)]))); store(); renderPanel(); }
});
/* mudar a ordem das fotos arrastando a miniatura */
let dragFrom = -1;
$('panel').addEventListener('dragstart', (e) => { const f = e.target.closest('.mk__photo'); if (f) { dragFrom = +f.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.stopPropagation(); } });
$('panel').addEventListener('dragover', (e) => { if (dragFrom >= 0 && e.target.closest('.mk__photo')) { e.preventDefault(); e.stopPropagation(); } });
$('panel').addEventListener('drop', (e) => {
  const f = e.target.closest('.mk__photo'); if (dragFrom < 0 || !f) return;
  e.preventDefault(); e.stopPropagation();
  const [p] = photos.splice(dragFrom, 1); photos.splice(+f.dataset.i, 0, p); dragFrom = -1; dbSync(); renderPanel();
});
$('panel').addEventListener('dragend', () => { dragFrom = -1; });

/* ---------- palco: a moldura no formato escolhido, cabendo no espaço ---------- */
$('ratio').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { st.ratio = b.dataset.r; store(); renderPanel(); fit(); } });
function fit() {
  const [w, h] = RATIOS[ratio()], box = $('stage').getBoundingClientRect(), k = Math.min((box.width - 48) / w, (box.height - 48) / h);
  const fw = Math.max(80, Math.floor(w * k)), fh = Math.max(80, Math.floor(h * k));
  Object.assign($('frame').style, { width: `${fw}px`, height: `${fh}px` });
  const c = $('c2d'), dpr = Math.min(2, devicePixelRatio); c.width = Math.round(fw * dpr); c.height = Math.round(fh * dpr);
}
new ResizeObserver(fit).observe($('stage'));
/* mockups em 3D (carteirinha): arrastar na prévia gira o cartão; ao soltar, o painel mostra o ângulo novo */
let spinDrag = null;
const dragOn = () => !!MOCKUPS[st.model]?.drag;
$('c2d').addEventListener('pointerdown', (e) => {
  if (!dragOn() || e.button !== 0) return;
  const o = st.mk[st.model]; spinDrag = { x: e.clientX, y: e.clientY, yaw: o.yaw, pitch: o.pitch };
  $('c2d').setPointerCapture(e.pointerId); $('c2d').style.cursor = 'grabbing';
});
$('c2d').addEventListener('pointermove', (e) => {
  if (!spinDrag) { $('c2d').style.cursor = dragOn() ? 'grab' : ''; return; }
  const wrap = (v) => ((v + 540) % 360) - 180;
  cur().set({ yaw: Math.round(wrap(spinDrag.yaw + (e.clientX - spinDrag.x) * 0.5)), pitch: Math.round(Math.max(-60, Math.min(60, spinDrag.pitch + (e.clientY - spinDrag.y) * 0.35))) });
});
const endSpin = () => { if (!spinDrag) return; spinDrag = null; $('c2d').style.cursor = 'grab'; store(); renderPanel(); };
$('c2d').addEventListener('pointerup', endSpin); $('c2d').addEventListener('pointercancel', endSpin);

/* ---------- tempo: tocar, pausar, arrastar; o modelo 2D é desenhado aqui, o 3D se desenha sozinho ---------- */
const sec = (s) => `${s.toFixed(1).replace('.', ',')} s`;
function setPlaying(on) { st.playing = on; $('playBtn').setAttribute('aria-pressed', String(on)); $('playBtn').textContent = on ? 'Pausar' : 'Tocar'; if (logo) logo.paused = !on || st.model !== 'logo3d'; }
$('playBtn').addEventListener('click', () => setPlaying(!st.playing));
$('scrub').addEventListener('input', () => {
  setPlaying(false); const t = (+$('scrub').value / 1000) * cur().duration();
  if (st.model === 'logo3d') logo.t = t; else st.t = t;
});
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const dur = cur().duration();
  if (st.model === 'logo3d' && logo) { logo.len = dur; st.t = logo.t; }
  else {
    if (st.playing && !exporting) st.t = (st.t + dt) % dur;
    /* exportando, a prévia fica parada: o desenho do 3D é um só, e trocar de tamanho entre a prévia e o arquivo a cada quadro travava a gravação */
    if (!exporting) { const c = $('c2d'); cur().draw(c.getContext('2d'), c.width, c.height, st.t); }
  }
  if (document.activeElement !== $('scrub')) { $('scrub').value = String(Math.round((st.t / dur) * 1000)); fill($('scrub')); }
  $('timeNow').textContent = sec(st.t); $('timeDur').textContent = sec(dur);
  requestAnimationFrame(frame);
}

/* ---------- exportar: PNG do instante e vídeo do laço inteiro, no formato escolhido ---------- */
let exporting = false;
const fileName = () => cur().name.replace(/[\\/:*?"<>|]+/g, '').trim();
async function exportPNG() {
  const [w, h] = RATIOS[ratio()]; let blob;
  if (st.model === 'logo3d') blob = await logo.png(w, h);
  else { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); cur().draw(c.getContext('2d'), w, h, st.t); blob = await new Promise((ok) => c.toBlob(ok, 'image/png')); }
  const name = `${fileName()}.png`;
  saveBlob(blob, name).then((s) => showExported({ title: 'Imagem exportada', saved: s, fallback: name, meta: [`${w} × ${h}`, 'PNG'] }));
}
/* grava quadro a quadro no tempo certo: o mesmo desenho da prévia, num canvas do tamanho do arquivo */
async function record2d(w, h, secs, fps, onProgress) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  if (await canEncodeMp4(w, h, fps)) {   /* quadro a quadro, sem tempo real: não perde quadro nem com a janela minimizada */
    const draw = cur().draw;
    try {
      const blob = await encodeMp4({ w, h, fps, frames: Math.round(secs * fps), draw: (i) => { draw(g, w, h, i / fps); return c; }, onProgress, cancelled: () => cancel });
      return { blob, ext: 'mp4' };
    } catch (e) { console.warn('codificador de vídeo falhou, gravando em tempo real:', e); }   /* segue para o gravador antigo */
  }
  const track = c.captureStream(0).getVideoTracks()[0], stream = new MediaStream([track]);
  const mime = ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16e6 }), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((ok) => { rec.onstop = ok; });
  rec.start();
  const n = Math.round(secs * fps), draw = cur().draw, t0 = performance.now() + 50;
  for (let i = 0; i < n && !cancel; i++) {
    /* cada quadro sai na hora exata dele, contada do começo da gravação: o gravador usa o tempo do relógio, e
       esperar 1/fps depois de desenhar somava os atrasos (o 3D pesa) e travava o vídeo */
    draw(g, w, h, i / fps);
    const wait = t0 + (i * 1000) / fps - performance.now(); if (wait > 1) await new Promise((r) => setTimeout(r, wait));
    track.requestFrame(); onProgress((i + 1) / n);
  }
  { const wait = t0 + (n * 1000) / fps - performance.now(); if (wait > 1) await new Promise((r) => setTimeout(r, wait)); }
  rec.stop(); await done;
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
}
let cancel = false;
async function exportVideo() {
  if (exporting) return;
  const needsPhotos = st.model !== 'logo3d' && !MOCKUPS[st.model] && (PECAS[st.model] ? PECAS[st.model].photos === true : true);
  if (cur().still) { notice('Este mockup é só imagem: use Exportar PNG'); return; }
  if (needsPhotos && !imgsNow().length) { notice('Escolha as fotos antes de exportar'); return; }
  const [w, h] = RATIOS[ratio()], secs = cur().duration(), bar = (k) => $('busyBar').style.setProperty('--k', `${Math.round(k * 100)}%`);
  exporting = true; cancel = false; $('busy').hidden = false; $('busyTitle').textContent = 'Gravando o vídeo…'; bar(0);
  const out = st.model === 'logo3d' ? await logo.video({ secs, w, h, onProgress: bar }) : await record2d(w, h, secs, 30, bar);
  exporting = false; $('busy').hidden = true;
  if (cancel || logo?.cancelled || !out.blob) { if (logo) logo.cancelled = false; cancel = false; announce('Exportação cancelada'); return; }
  const name = `${fileName()}.${out.ext}`;
  saveBlob(out.blob, name).then((s) => showExported({ title: 'Vídeo exportado', saved: s, fallback: name, meta: [`${sec(secs)} em laço`, `${w} × ${h}`, out.ext.toUpperCase()] }));
}
$('busyCancel').addEventListener('click', () => { cancel = true; if (logo) { logo.cancel = true; logo.cancelled = true; } });
$('pngBtn').addEventListener('click', exportPNG);
$('videoBtn').addEventListener('click', exportVideo);

/* ---------- moldura do app: menus, janela, Esc, sair ---------- */
initMenubar($('menubar'), [
  { label: 'Arquivo', items: [
    { label: 'Abrir fotos…', run: () => { (st.model !== 'logo3d' ? Promise.resolve() : pick('carrossel')).then(() => $('photoInput').click()); } },
    { label: 'Abrir SVG do logo…', run: () => $('fileInput').click() },
    { label: 'Kit da marca…', run: () => openKit(kit) },
    { sep: true },
    { label: 'Exportar PNG', run: exportPNG },
    { label: 'Exportar vídeo', key: 'Ctrl+E', run: exportVideo },
    { sep: true },
    { label: 'Voltar ao início', key: 'Ctrl+Shift+H', enabled: () => !!window.effectsApp, run: () => window.effectsApp?.home() },
    { label: 'Configurações', key: 'Esc', run: () => openMenu() },
  ] },
  { label: 'Modelo', items: Object.entries(MODELS).map(([id, m]) => ({ label: m.name, checked: () => st.model === id, run: () => pick(id) })) },
  { label: 'Reprodução', items: [{ label: 'Tocar / pausar', key: 'Espaço', run: () => setPlaying(!st.playing) }, { label: 'Voltar ao começo', key: 'Home', run: () => { st.t = 0; if (logo) logo.t = 0; } }] },
  { label: 'Ver', items: [{ label: 'Centralizar a câmera do 3D', enabled: () => !!logo && st.model === 'logo3d', run: () => logo.controls.reset() }] },
  { label: 'Ajuda', items: [{ label: 'Fazer o tour', run: () => marcaTour(true) }] },
]);
/* o tour guiado da primeira vez (tour.js) */
function marcaTour(force = false) {
  startTour('marca', [
    { icon: 'ola', title: 'Boas-vindas ao safelayer marca', text: 'Um tour rápido pelos assets de marca, uns 20 segundos. Dá para pular quando quiser.' },
    { target: '.mk__lib', icon: 'modelo', title: 'Escolha um modelo', text: 'Cada modelo é uma peça da marca: logo em 3D, carrossel, perfil de rede social e outros.' },
    { target: '#stage', icon: 'play', title: 'Veja a peça', text: 'A prévia toca aqui, no formato escolhido logo abaixo.' },
    { target: '#panel', icon: 'ajuste', title: 'Troque o conteúdo', text: 'Textos, fotos, cores e o movimento do modelo ficam aqui.' },
    { target: '#kitBtn', icon: 'kit', title: 'Kit da marca', text: 'Guarde o logo, as cores, as fontes e os textos de cada cliente. Todos os modelos se preenchem sozinhos.' },
    { target: '#videoBtn', icon: 'exportar', title: 'Exporte quando ficar pronto', text: 'Em PNG o quadro atual, em vídeo o movimento em laço.' },
  ], { force });
}
/* o tour da primeira vez começa ao entrar num projeto (com o editor na tela, não sobre a lista) */
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'o') { e.preventDefault(); $('openBtn').click(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'e') { e.preventDefault(); exportVideo(); }
  else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); setPlaying(!st.playing); }
  else if (e.key === 'Home') { st.t = 0; if (logo) logo.t = 0; }
  else if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); projects.saveMark().then((ok) => ok && notice('Projeto salvo')); }
});
document.querySelector('.brand').addEventListener('click', (e) => { if (window.effectsApp) { e.preventDefault(); window.effectsApp.home(); } });
initMenu({ app: 'marca' });
initWindowControls(document.querySelector('.top'));
/* ---------- projetos (projetos.js): cada trabalho num projeto, como no safelayer vídeo ----------
   O projeto guarda o modelo, o formato, os ajustes de todos os modelos, o logo do 3D, o kit e as fotos dele. */
const STATE_KEYS = ['model', 'ratio', 'car', 'cena', 'pc', 'mk', 'vt', 'cat', 'secs3d'];
const fresh = () => ({ model: 'carrossel', ratio: '16:9', car: { ...CARROSSEL.defaults }, cena: { ...CENAS_DEFAULTS }, pc: Object.fromEntries(Object.entries(PECAS).map(([k, P]) => [k, { ...P.defaults }])), mk: Object.fromEntries(Object.entries(MOCKUPS).map(([k, M]) => [k, { ...M.defaults }])), vt: Object.fromEntries(Object.entries(VITRINES_DEFAULTS).map(([k, d]) => [k, { ...d }])), cat: 'modelos', secs3d: 6 });
async function setPhotos(list) {
  for (const p of photos.splice(0)) URL.revokeObjectURL(p.img.src);
  for (const p of list) photos.push({ ...p, img: await imgOf(p.blob) });
}
async function applyState(d) {
  const f = fresh();
  for (const k of STATE_KEYS) st[k] = d[k] && typeof f[k] === 'object' ? Object.fromEntries(Object.entries(f[k]).map(([m, def]) => [m, typeof def === 'object' ? { ...def, ...d[k][m] } : d[k][m] ?? def])) : d[k] ?? f[k];
  saved.o = d.o; saved.svg = d.svg; saved.name = d.name;
  if (logo) { logo.set({ ...LOGO_DEFAULTS, ...d.o }); if (!(d.svg && loadSVG(d.svg, d.name || 'Logo'))) loadSVG(SAMPLE(), 'Logo safelayer'); }
}
projects = initProjects({
  app: 'marca', appName: 'safelayer marca', notice: ({ title, text }) => notice(`${title}. ${text}`),
  top: () => document.querySelector('.top').getBoundingClientRect().bottom,
  bar: { btn: $('projectsBtn'), name: $('projName'), edit: $('projNameEdit'), save: $('saveState') },
  snapshot: () => ({
    data: { ...Object.fromEntries(STATE_KEYS.map((k) => [k, st[k]])), kit: kit.id, o: logo?.o || saved.o, svg: saved.svg, name: saved.name, photos: photos.map((p) => ({ id: p.id, name: p.name })) },
    files: photos.map((p) => ({ id: p.id, blob: p.blob, name: p.name })),
  }),
  async apply(d, getFile) {
    await applyState(d);
    const k = kits.find((x) => x.id === d.kit); if (k && k.id !== kit.id) await useKit(k, false);
    const list = []; for (const p of d.photos || []) { const blob = await getFile(p.id); if (blob) list.push({ id: p.id, name: p.name, blob }); }
    await setPhotos(list);
    await pick(MODELS[st.model] ? st.model : 'carrossel');
  },
  async blank() {   /* projeto novo: tudo do padrão, preenchido com o kit ativo, sem fotos */
    await applyState({ ...fresh(), svg: kit.logoSvg || undefined, name: kit.name });
    fillModels(); await setPhotos([]);
    await pick('carrossel');
  },
  thumb: () => (st.model === 'logo3d' ? $('c3d') : $('c2d')),
  onState: (s) => { if (s.open && !s.list) setTimeout(() => marcaTour(), 700); },
});
initExit({
  app: 'safelayer marca',
  state: () => ({ dirty: projects.dirty(), what: `O projeto "${projects.name}"` }),
  save: projects.saveMark,
  discard: projects.discard,
});

await loadBrand();
await loadSlots();
await loadKits();   /* o kit ativo traz as fontes, o logo e as fotos dele */
await pick(MODELS[st.model] ? st.model : 'carrossel');
await projects.adopt('Meu primeiro projeto');   /* o trabalho de antes dos projetos vira o primeiro */
projects.show();
requestAnimationFrame(frame);
initMotion();
