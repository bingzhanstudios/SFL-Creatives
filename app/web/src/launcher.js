// launcher.js — o início: abre os softwares (safelayer imagem, vídeo e motion) e mostra a atualização, com a
// porcentagem do download e as notas do que mudou (da versão nova, quando há; senão, da instalada).
import { PATCHES } from './patches.js';
import { initMenu } from './menu.js';
import { initWindowControls } from './controles.js';

const $ = (id) => document.getElementById(id);
const app = window.effectsApp;
initWindowControls(document.querySelector('.hub__top'));

/* abrir: botão, ou as teclas 1, 2, 3 */
const open = (kind) => (app ? app.openApp(kind) : location.assign(`index.html?app=${kind}`));
document.querySelectorAll('[data-app]').forEach((b) => b.addEventListener('click', () => open(b.dataset.app)));
addEventListener('keydown', (e) => { const k = { 1: 'imagem', 2: 'video', 3: 'motion' }[e.key]; if (k && !e.ctrlKey && !e.altKey) open(k); });

/* notas: as da versão instalada (patches.js) ou as da versão nova (vêm do servidor, uma por linha com "- ") */
let installed = PATCHES[0].version;
function notes(title, list) {
  $('notesTitle').innerHTML = title;
  $('newsList').replaceChildren(...list.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
}
const installedNotes = () => { const p = PATCHES.find((x) => x.version === installed) || PATCHES[0]; notes(`O que mudou na <span>${p.version}</span>`, p.notes); };
const serverNotes = (v, text) => { const list = String(text || '').split(/\r?\n/).map((l) => l.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean); if (list.length) notes(`O que vem na <span>${v}</span>`, list); };

/* estado da atualização */
let act = () => app?.check();
function bar(k) {
  const b = $('updBar'); b.hidden = k == null;
  if (k == null) return;
  b.classList.toggle('is-wait', k < 0);
  b.style.setProperty('--k', `${Math.max(0, k)}%`);
}
function state(title, sub, label, run, k = null, cls = '') {
  $('updTitle').textContent = title; $('updSub').textContent = sub;
  $('updMain').textContent = label; $('updMain').hidden = !run; act = run;   /* sem ação (procurando, baixando): o botão some, a barra mostra */
  $('updMain').className = `btn${cls === 'is-ready' ? ' btn--lime' : ''}`;
  $('upd').className = `hubupd ${cls}`; bar(k);
}
let newV = null;
function onUpdate(d) {
  if (d.type === 'checking') state(`Versão ${installed}`, 'Procurando atualização…', 'Procurando…', null, -1);
  else if (d.type === 'available') { newV = d.version; serverNotes(d.version, d.notes); state(`Baixando a versão ${d.version}`, 'Baixa sozinha, em segundo plano: você pode seguir usando', 'Baixando…', null, 0); }
  else if (d.type === 'progress') state(`Baixando a versão ${newV || 'nova'}`, `${d.percent}% · baixa sozinha, você pode seguir usando`, `${d.percent}%`, null, d.percent);
  else if (d.type === 'ready') { serverNotes(d.version, d.notes); state(`Versão ${d.version} pronta`, 'Reinicie para atualizar: o app fecha e já abre na versão nova', 'Reiniciar e atualizar', () => app?.install(), 100, 'is-ready'); }
  else if (d.type === 'manual') state(`Versão ${d.version} disponível`, 'Versão portátil: baixe a nova e troque o arquivo', 'Baixar a versão nova', () => app?.open(d.url), null, 'is-ready');
  else if (d.type === 'current') { installedNotes(); state(`Versão ${installed}`, 'Você está na versão mais nova', 'Procurar de novo', () => app?.check()); }
  else if (d.type === 'off') state(`Versão ${installed}`, 'A busca de atualizações está desligada', 'Procurar agora', () => app?.check());
  else if (d.type === 'error') state(`Versão ${installed}`, 'Sem conexão com o servidor de atualizações', 'Tentar de novo', () => app?.check());
}
$('updMain').addEventListener('click', () => act?.());
installedNotes();
if (app) {
  app.onUpdate(onUpdate);
  app.info().then((i) => { installed = i.version; $('ver').textContent = i.version; installedNotes(); if (!i.updates) onUpdate({ type: 'off' }); });
  app.updateState().then((d) => d && onUpdate(d));
} else { $('ver').textContent = installed; onUpdate({ type: 'off' }); }

/* menu do Esc com as configurações (idioma, tamanho, início, atalhos…) */
initMenu({ app: 'launcher' });
