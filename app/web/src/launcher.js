// launcher.js — o início: abre os softwares (safelayer imagem, vídeo e motion), mostra as novidades da versão
// instalada e o estado das atualizações (o botão do topo reinicia quando o patch está pronto).
import { drawImagem, drawVideo, drawMotion } from './arte.js';
import { PATCHES } from './patches.js';
import { initMenu } from './menu.js';

const $ = (id) => document.getElementById(id);
const app = window.effectsApp;
const ART = { imagem: drawImagem, video: drawVideo, motion: drawMotion };
const paint = () => document.querySelectorAll('[data-art]').forEach((c) => ART[c.dataset.art](c));
paint();
addEventListener('resize', paint);

/* abrir: botão, ou as teclas 1, 2, 3 */
const open = (kind) => (app ? app.openApp(kind) : location.assign(`index.html?app=${kind}`));
document.querySelectorAll('[data-app]').forEach((b) => b.addEventListener('click', () => open(b.dataset.app)));
addEventListener('keydown', (e) => { const k = { 1: 'imagem', 2: 'video', 3: 'motion' }[e.key]; if (k && !e.ctrlKey && !e.altKey) open(k); });

/* novidades da versão instalada */
function news(version) {
  const p = PATCHES.find((x) => x.version === version) || PATCHES[0];
  $('newsVer').textContent = p.version; $('ver').textContent = version;
  $('newsList').replaceChildren(...p.notes.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
}

/* estado das atualizações, num botão do topo */
let ready = false;
function onUpdate(d) {
  /* com patch: botão "atualizar"; sem: "atualizado" (clicar procura de novo) */
  const b = $('updBtn'), set = (label, cls, act = false, tip = '') => {
    $('updLabel').textContent = label; $('updAct').hidden = !act; b.className = `hub__upd ${cls || ''}`;
    b.title = ''; b.setAttribute('aria-label', act ? `${label}: atualizar` : label); b.dataset.tip = tip;
  };
  if (d.type === 'checking') set('Procurando…', 'is-busy');
  else if (d.type === 'available' || d.type === 'progress') set(d.percent != null ? `Baixando ${d.version || 'o patch'} · ${d.percent}%` : `Baixando ${d.version}`, 'is-busy');
  else if (d.type === 'ready') { ready = true; set(`Versão ${d.version}`, 'is-ready', true, 'Reinicia e já abre na versão nova'); }
  else if (d.type === 'manual') set(`Versão ${d.version}`, 'is-ready', true, 'Baixar a versão nova');
  else if (d.type === 'current') set('Atualizado', 'is-ok', false, 'Sem atualizações · clique para procurar de novo');
  else if (d.type === 'off') set('Atualizações desligadas', '');
  else if (d.type === 'error') set('Sem conexão · tentar de novo', '');
  if (d.type === 'manual') b.dataset.url = d.url;
}
$('updBtn').addEventListener('click', () => { if (ready) app?.install(); else if ($('updBtn').dataset.url) app?.open($('updBtn').dataset.url); else app?.check(); });
$('updCheck').addEventListener('click', () => app?.check());
if (app) {
  app.onUpdate(onUpdate);
  app.info().then((i) => { news(i.version); if (!i.updates) onUpdate({ type: 'off' }); });
  app.updateState().then((d) => d && onUpdate(d));
} else { news(PATCHES[0].version); onUpdate({ type: 'off' }); }

/* menu do Esc com as configurações (idioma, tamanho, início, atalhos…) */
initMenu({ app: 'launcher' });
