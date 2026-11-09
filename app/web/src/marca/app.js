// app.js — o safelayer marca: assets de marca. Primeira parte: o logo em 3D (logo3d.js). Abre um SVG (botão,
// soltar ou colar), mostra a peça girando com luz de estúdio, e o painel ajusta forma, material, textura, luz e
// movimento. Exporta PNG e vídeo em laço. Os ajustes e o último logo ficam guardados (localStorage).
import { Logo3D, PROFILES, MATERIALS, TEXTURES, MOTIONS, DEFAULTS } from './logo3d.js';
import { initMenubar } from '../menubar.js';
import { initMenu, openMenu } from '../menu.js';
import { initWindowControls } from '../controles.js';
import { initExit } from '../sair.js';
import { initMotion } from '../movimento.js';
import { saveBlob, showExported } from '../exportado.js';

const $ = (id) => document.getElementById(id);
const KEY = 'safelayer:marca';
const announce = (t) => { $('status').textContent = t; };
const PALETTE = ['', '#ffffff', '#0b0b0c', '#c6ff00', '#8b5cf6', '#ff3d9a', '#4fd8ff', '#ffb000', '#ff6b5e', '#3fd17a', '#e8c547'];
const BGS = ['#0b0b0c', '#000000', '#16161a', '#f2f2f2', '#c6ff00', '#8b5cf6', '#ff3d9a', '#1d3b8a'];

/* o logo de exemplo: a marca da Safelayer, que já está na barra de cima */
const SAMPLE = () => document.querySelector('.brand__logo').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace(/currentColor/g, '#000');
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { /* começa do padrão */ }
const logo = new Logo3D($('c3d'));
logo.set({ ...DEFAULTS, ...saved.o });
const exp = { secs: 6, ratio: '16:9', ...saved.exp };
function store() { try { localStorage.setItem(KEY, JSON.stringify({ o: logo.o, exp, svg: saved.svg, name: saved.name })); } catch (e) { /* SVG grande demais: guarda só os ajustes */ try { localStorage.setItem(KEY, JSON.stringify({ o: logo.o, exp })); } catch (er) { /* sem armazenamento */ } } }

/* ---------- abrir o logo: botão, soltar ou colar ---------- */
function load(text, name) {
  try {
    const n = logo.setSVG(text);
    saved.svg = text.length < 400000 ? text : undefined; saved.name = name; store();
    $('logoName').textContent = name; announce(`${name}: ${n} forma(s) em 3D`);
    return true;
  } catch (e) { notice(e.message || 'Não deu para ler este SVG'); return false; }
}
async function loadFile(f) {
  if (!f) return;
  if (f.size > 8e6) { notice('O SVG tem mais de 8 MB; um logo costuma ter poucos KB'); return; }
  const text = await f.text();
  if (!/<svg[\s>]/i.test(text)) { notice('Este arquivo não é um SVG'); return; }
  load(text, f.name.replace(/\.svg$/i, ''));
}
$('openBtn').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', () => { loadFile($('fileInput').files[0]); $('fileInput').value = ''; });
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').hidden = false; });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', (e) => { e.preventDefault(); $('drop').hidden = true; loadFile(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => {   /* SVG colado como arquivo ou como texto (copiado do Figma, do Illustrator…) */
  if (e.target.closest?.('input, textarea')) return;
  const f = [...(e.clipboardData?.files || [])][0]; if (f) { loadFile(f); return; }
  const t = e.clipboardData?.getData('text/plain') || '';
  if (/<svg[\s>]/i.test(t)) load(t, 'Logo colado');
});
let toast = 0;
function notice(t) { const n = $('status'); n.textContent = t; const el = Object.assign(document.createElement('div'), { className: 'mk__toast', textContent: t }); document.body.append(el); clearTimeout(toast); toast = setTimeout(() => el.remove(), 4500); setTimeout(() => el.remove(), 4600); }

/* ---------- painel: montado a partir da descrição (como o inspetor de efeitos do vídeo) ---------- */
const seg = (k, opts) => ({ k, kind: 'seg', opts });
const range = (k, label, min, max, unit = '%') => ({ k, kind: 'range', label, min, max, unit });
const GROUPS = [
  { title: 'Forma', reset: ['profile', 'depth', 'bevel', 'wall', 'swell', 'layer'], items: [
    seg('profile', PROFILES), range('depth', 'Profundidade', 0, 200), range('bevel', 'Chanfro', 0, 200), range('wall', 'Parede lateral', 0, 100),
    { ...range('swell', 'Face estufada', 0, 200), only: (o) => o.profile === 'almofada' }, { ...range('layer', 'Altura da camada', 0, 200), only: (o) => o.profile === 'degrau' },
  ] },
  { title: 'Material', reset: ['material', 'color', 'texture', 'texAmount'], items: [
    seg('material', Object.fromEntries(Object.entries(MATERIALS).map(([k, m]) => [k, m.name]))),
    { k: 'color', kind: 'swatches', label: 'Cor', list: PALETTE },
    seg('texture', TEXTURES), { ...range('texAmount', 'Intensidade', 0, 100), only: (o) => o.texture !== 'liso' },
  ] },
  { title: 'Luz e fundo', reset: ['env', 'light', 'sparkles', 'bg', 'transparent'], items: [
    range('env', 'Reflexo', 0, 200), range('light', 'Direção da luz', 0, 360, '°'), range('sparkles', 'Brilhos', 0, 12, ''),
    { k: 'bg', kind: 'swatches', label: 'Fundo', list: BGS }, { k: 'transparent', kind: 'toggle', label: 'Fundo transparente' },
  ] },
  { title: 'Movimento', reset: ['motion', 'speed'], items: [seg('motion', MOTIONS), range('speed', 'Velocidade', 0, 100)] },
];
const fill = (r) => r.style.setProperty('--p', `${((r.value - r.min) / (r.max - r.min || 1)) * 100}%`);
function renderPanel() {
  const o = logo.o;
  $('panel').innerHTML = GROUPS.map((g, gi) => `<section class="mk__group"><div class="mk__ghead"><h3>${g.title}</h3><button class="link" type="button" data-reset="${gi}">Zerar</button></div>${g.items.map((it) => {
    if (it.only && !it.only(o)) return '';
    if (it.kind === 'seg') return `<div class="seg mk__seg" data-k="${it.k}">${Object.entries(it.opts).map(([v, n]) => `<button class="chip" type="button" data-v="${v}" aria-pressed="${o[it.k] === v}">${n}</button>`).join('')}</div>`;
    if (it.kind === 'range') return `<label class="mk__row"><span>${it.label}</span><output>${o[it.k]}${it.unit}</output><input class="range" type="range" data-k="${it.k}" min="${it.min}" max="${it.max}" value="${o[it.k]}" aria-label="${it.label}"></label>`;
    if (it.kind === 'swatches') return `<div class="mk__row mk__row--sw"><span>${it.label}</span><div class="mk__sw" data-k="${it.k}">${it.list.map((c) => `<button type="button" data-v="${c}" aria-pressed="${o[it.k] === c}" aria-label="${c || 'Cor do material'}" style="${c ? `background:${c}` : ''}">${c ? '' : 'Auto'}</button>`).join('')}</div></div>`;
    return `<button class="chip chip--lead mk__toggle" type="button" data-toggle="${it.k}" aria-pressed="${!!o[it.k]}">${it.label}</button>`;
  }).join('')}</section>`).join('')
    + `<section class="mk__group"><div class="mk__ghead"><h3>Exportar vídeo</h3></div>
      <div class="seg mk__seg" data-exp="secs">${[3, 6, 10].map((s) => `<button class="chip" type="button" data-v="${s}" aria-pressed="${exp.secs === s}">${s} s</button>`).join('')}</div>
      <div class="seg mk__seg" data-exp="ratio">${['16:9', '1:1', '9:16'].map((r) => `<button class="chip" type="button" data-v="${r}" aria-pressed="${exp.ratio === r}">${r}</button>`).join('')}</div>
      <p class="mk__note">O vídeo fecha em laço: o fim emenda no começo. PNG e vídeo respeitam o fundo transparente (o vídeo com fundo só no WebM).</p></section>`;
  $('panel').querySelectorAll('.range').forEach(fill);
}
const unitOf = (k) => GROUPS.flatMap((g) => g.items).find((it) => it.k === k)?.unit ?? '';
$('panel').addEventListener('input', (e) => {
  const r = e.target.closest('.range'); if (!r) return;
  logo.set({ [r.dataset.k]: +r.value }); r.previousElementSibling.textContent = `${r.value}${unitOf(r.dataset.k)}`; fill(r); store();
});
$('panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'), host = b?.parentElement;
  if (b && host?.dataset.k) { logo.set({ [host.dataset.k]: host.classList.contains('mk__seg') && !isNaN(+b.dataset.v) && b.dataset.v !== '' ? +b.dataset.v : b.dataset.v }); store(); renderPanel(); return; }
  if (b && host?.dataset.exp) { exp[host.dataset.exp] = host.dataset.exp === 'secs' ? +b.dataset.v : b.dataset.v; store(); renderPanel(); return; }
  const t = e.target.closest('[data-toggle]'); if (t) { logo.set({ [t.dataset.toggle]: !logo.o[t.dataset.toggle] }); store(); renderPanel(); return; }
  const z = e.target.closest('[data-reset]'); if (z) { logo.set(Object.fromEntries(GROUPS[z.dataset.reset].reset.map((k) => [k, DEFAULTS[k]]))); store(); renderPanel(); }
});

/* ---------- exportar ---------- */
const fileName = () => ($('logoName').textContent || 'logo').replace(/[\\/:*?"<>|]+/g, '').trim() || 'logo';
async function exportPNG() {
  const blob = await logo.png(2048, 2048), name = `${fileName()} 3d.png`;
  saveBlob(blob, name).then((s) => showExported({ title: 'Imagem exportada', saved: s, fallback: name, meta: ['2048 × 2048', logo.o.transparent ? 'Fundo transparente' : 'Com fundo', 'PNG'] }));
}
async function exportVideo() {
  const [w, h] = { '16:9': [1920, 1080], '1:1': [1080, 1080], '9:16': [1080, 1920] }[exp.ratio];
  $('busy').hidden = false; $('busyTitle').textContent = 'Gravando o vídeo…'; $('busyBar').style.setProperty('--k', '0%');
  const { blob, ext } = await logo.video({ secs: exp.secs, w, h, onProgress: (k) => $('busyBar').style.setProperty('--k', `${Math.round(k * 100)}%`) });
  $('busy').hidden = true;
  if (logo.cancelled) { logo.cancelled = false; announce('Exportação cancelada'); return; }
  const name = `${fileName()} 3d.${ext}`;
  saveBlob(blob, name).then((s) => showExported({ title: 'Vídeo exportado', saved: s, fallback: name, meta: [`${exp.secs} s em laço`, `${w} × ${h}`, ext.toUpperCase()] }));
}
$('busyCancel').addEventListener('click', () => { logo.cancel = true; logo.cancelled = true; });
$('pngBtn').addEventListener('click', exportPNG);
$('videoBtn').addEventListener('click', exportVideo);

/* ---------- moldura do app: menus, janela, Esc, sair ---------- */
initMenubar($('menubar'), [
  { label: 'Arquivo', items: [
    { label: 'Abrir SVG…', key: 'Ctrl+O', run: () => $('fileInput').click() },
    { label: 'Usar o logo de exemplo', run: () => load(SAMPLE(), 'Logo safelayer') },
    { sep: true },
    { label: 'Exportar PNG', run: exportPNG },
    { label: 'Exportar vídeo', key: 'Ctrl+E', run: exportVideo },
    { sep: true },
    { label: 'Voltar ao início', key: 'Ctrl+Shift+H', enabled: () => !!window.effectsApp, run: () => window.effectsApp?.home() },
    { label: 'Configurações', key: 'Esc', run: () => openMenu() },
  ] },
  { label: 'Movimento', items: Object.entries(MOTIONS).map(([k, n]) => ({ label: n, checked: () => logo.o.motion === k, run: () => { logo.set({ motion: k }); store(); renderPanel(); } })) },
  { label: 'Ver', items: [{ label: 'Centralizar a câmera', run: () => { logo.controls.reset(); } }] },
]);
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'o') { e.preventDefault(); $('fileInput').click(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'e') { e.preventDefault(); exportVideo(); }
});
document.querySelector('.brand').addEventListener('click', (e) => { if (window.effectsApp) { e.preventDefault(); window.effectsApp.home(); } });
initMenu({ app: 'marca' });
initWindowControls(document.querySelector('.top'));
initExit({ app: 'safelayer marca', state: () => ({ dirty: false }), save: async () => true });   /* os ajustes se guardam sozinhos */

if (!(saved.svg && load(saved.svg, saved.name || 'Logo'))) load(SAMPLE(), 'Logo safelayer');
renderPanel();
initMotion();
