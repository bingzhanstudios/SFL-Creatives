// launcher.js: o início: abre os softwares (Safelayer Stroke, vídeo e motion) e mostra a atualização, com a
// porcentagem do download e as notas do que mudou (da versão nova, quando há; senão, da instalada).
import { PATCHES } from './patches.js';
import { initMenu, openMenu } from './menu.js';
import { listProjects } from './nle/banco.js';
import * as C from './config.js';
import { popupMenu } from './menubar.js';
import { initMotion } from './movimento.js';
import { initWindowControls } from './controles.js';

const $ = (id) => document.getElementById(id);
const app = window.effectsApp;
initWindowControls(document.querySelector('.hub__top'), { max: false });   /* o início tem tamanho fixo */

/* abrir: botão, ou as teclas 1, 2, 3 */
const open = (kind) => { if (!C.DISPONIVEIS.includes(kind)) return; if (app) app.openApp(kind); else location.assign(`index.html?app=${kind}`); };
document.querySelectorAll('[data-app]').forEach((b) => b.addEventListener('click', () => (b.closest('.appcard__play') && b.dataset.app === 'video' ? openCut() : open(b.dataset.app))));
/* ---------- meus softwares: cada pessoa escolhe quais aparecem no início (config "apps"; sem escolha, todos) ----------
   O código dos quatro já vem no app (é pequeno: o peso do instalador é o motor, que todos usam igual), então
   adicionar e tirar é na hora, sem baixar nada. As teclas 1 a 4 seguem a ordem dos que estão no início */
const ALL = ['imagem', 'video', 'motion', 'marca'];
const NAMES = { imagem: 'Safelayer Stroke', video: 'Safelayer Cut', motion: 'Safelayer Motion', marca: 'Safelayer Mark' };
const ON = ALL.filter((k) => C.DISPONIVEIS.includes(k));   /* só os que estão no ar */
const mine = () => { const a = C.get().apps; const m = Array.isArray(a) && a.length ? ON.filter((k) => a.includes(k)) : ON; return m.length ? m : ON; };
const cardOf = (k) => document.querySelector(`.appcard [data-app="${k}"]`)?.closest('.appcard');
function renderApps() {
  const on = mine(), off = ON.filter((k) => !on.includes(k));
  ALL.forEach((k) => { const c = cardOf(k); if (!c) return; c.hidden = !on.includes(k); const kb = c.querySelector('.appcard__open kbd'); if (kb) kb.textContent = String(on.indexOf(k) + 1); });
  $('addApp').hidden = !off.length;
  $('addAppList').textContent = off.map((k) => NAMES[k].replace('safelayer ', '')).join(', ');
  document.querySelector('.apps').style.setProperty('--n', String(Math.min(4, on.length + (off.length ? 1 : 0))));
  document.querySelector('.apps').classList.toggle('is-one', on.length === 1 && !off.length);   /* um software só: vira o destaque grande */
}
function setApps(list) { C.set('apps', ALL.filter((k) => list.includes(k))); renderApps(); }
/* "⋯" em cada cartão: tirar do início (sempre fica pelo menos um) */
for (const k of ALL) {
  const art = cardOf(k)?.querySelector('.appcard__art'); if (!art) continue;
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'appcard__more', textContent: '⋯' });
  b.setAttribute('aria-label', `Opções do ${NAMES[k]}`);
  b.addEventListener('click', (e) => { e.stopPropagation(); const r = b.getBoundingClientRect(); popupMenu(r.left, r.bottom + 4, [{ label: `Abrir o ${NAMES[k]}`, run: () => open(k) }, { sep: true }, { label: 'Tirar do início', enabled: () => mine().length > 1, run: () => setApps(mine().filter((x) => x !== k)) }]); });
  art.append(b);
}
$('addAppBtn').addEventListener('click', () => {
  const r = $('addAppBtn').getBoundingClientRect(), off = ON.filter((k) => !mine().includes(k));
  popupMenu(r.left + 12, r.top + 12, off.map((k) => ({ label: `Adicionar o ${NAMES[k]}`, run: () => setApps([...mine(), k]) })));
});
C.onChange(renderApps);
renderApps();
addEventListener('keydown', (e) => { const k = mine()[+e.key - 1]; if (k && /^[1-4]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.target.closest?.('input, textarea')) (k === 'video' ? openCut() : open(k)); });

/* notas: as da versão instalada (patches.js) ou as da versão nova (vêm do servidor, uma por linha com "- ") */
let installed = PATCHES[0].version;
/* list: textos, ou [versão, texto] para marcar de que versão é cada novidade */
function notes(title, list) {
  $('notesTitle').innerHTML = title;
  $('newsList').replaceChildren(...list.map((t) => {
    const li = document.createElement('li');
    if (Array.isArray(t)) li.append(Object.assign(document.createElement('b'), { className: 'news__v', textContent: t[0] }), t[1]); else li.textContent = t;
    return li;
  }));
}
/* as novidades das últimas versões até a instalada (a lista rola por dentro) */
const installedNotes = () => {
  const i = Math.max(0, PATCHES.findIndex((x) => x.version === installed));
  notes('Novidades', PATCHES.slice(i, i + 6).flatMap((p) => p.notes.map((n) => [p.version, n])));
};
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
  $('updMain').className = `btn hubupd__btn${cls === 'is-ready' ? ' btn--lime' : ''}`;
  $('upd').className = `hubupd ${cls}`; bar(run ? null : k);   /* a barra só enquanto procura ou baixa: pronta, fica o botão */
  /* o botão de download na barra de cima conta o estado: a porcentagem baixando e o ponto verde quando está pronta */
  const busy = k != null && k >= 0 && k < 100 && !run;
  $('updBtn').classList.toggle('is-busy', busy); $('updBtn').classList.toggle('is-ready', cls === 'is-ready');
  $('updK').hidden = !busy; $('updK').textContent = busy ? `${Math.round(k)}%` : '';
  $('updBtn').style.setProperty('--k', String(busy ? Math.max(0, Math.min(100, k)) : 0));   /* o anel em volta da seta */
  $('updBtn').setAttribute('data-title', `${title}. ${sub}`);
  $('cutState').textContent = sub;
  $('updBtn').hidden = !(busy || cls === 'is-ready' || /disponível|conexão/.test(title + sub));   /* como nos launchers de jogos: aparece quando há algo a fazer */
  if ($('updBtn').hidden && typeof updPop === 'function' && !$('updPop').hidden) updPop(false);   /* o botão saiu: o painel dele fecha junto */
}
/* o painel da atualização: abre pelo botão de download, preso a ele */
function updPop(on) {
  $('updPop').hidden = !on; $('updBtn').setAttribute('aria-expanded', String(on));
  if (on) { const r = $('updBtn').getBoundingClientRect(); $('updPop').style.top = `${r.bottom + 6}px`; $('updPop').style.right = `${Math.max(8, innerWidth - r.right)}px`; }
}
$('updBtn').addEventListener('click', (e) => { e.stopPropagation(); updPop($('updPop').hidden); });
addEventListener('pointerdown', (e) => { if (!$('updPop').hidden && !e.target.closest('#updPop, #updBtn')) updPop(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('updPop').hidden) { e.preventDefault(); updPop(false); } });
addEventListener('resize', () => updPop(false));
let newV = null;
function onUpdate(d) {
  if (d.type === 'checking') state(`Versão ${installed}`, 'Procurando atualização…', 'Procurando…', null, -1);
  else if (d.type === 'available') { newV = d.version; serverNotes(d.version, d.notes); state(`Baixando a versão ${d.version}`, 'Baixa sozinha, em segundo plano: você pode seguir usando', 'Baixando…', null, 0); }
  else if (d.type === 'progress') state(`Baixando a versão ${newV || 'nova'}`, `${d.percent}%, baixa sozinha, você pode seguir usando`, `${d.percent}%`, null, d.percent);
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
  app.info().then((i) => { installed = i.version; $('ver').textContent = i.version; $('cutVer').textContent = i.version; installedNotes(); if (!i.updates) onUpdate({ type: 'off' }); });
  app.updateState().then((d) => d && onUpdate(d));
} else { $('ver').textContent = installed; $('cutVer').textContent = installed; onUpdate({ type: 'off' }); }

/* menu do Esc com as configurações (idioma, tamanho, início, atalhos…); também no item Configurações */
initMenu({ app: 'launcher', escOpens: false });   /* só as configurações: sair e o resto ficam no menu do logo */
/* o menu no logo (como nos launchers de jogos): configurações, notas, suporte e sair, num lugar só */
const GH = 'https://github.com/sfl-creatives/atualizacoes/issues/new';
$('brandMenu').addEventListener('click', (e) => {
  e.stopPropagation();
  const r = $('brandMenu').getBoundingClientRect(), q = (t) => `${GH}?${new URLSearchParams({ template: t, software: 'Safelayer Cut', ...(t === 'bug.yml' ? { versao: installed } : {}) })}`;
  popupMenu(r.left, r.bottom + 4, [
    { label: 'Configurações…', run: () => openMenu() },
    { label: 'Notas da versão', run: () => app?.open(`https://github.com/sfl-creatives/atualizacoes/releases/tag/v${installed}`) },
    { sep: true },
    { label: 'Falar com a equipe (e-mail)', enabled: () => !!app?.mail, run: () => app.mail({ subject: `Suporte: Safelayer Creatives© ${installed}`, body: '' }) },
    { label: 'Relatar um erro', run: () => app?.open(q('bug.yml')) },
    { label: 'Enviar uma sugestão', run: () => app?.open(q('sugestao.yml')) },
    { label: 'Comunidade no GitHub', run: () => app?.open('https://github.com/sfl-creatives/SFL-Creatives') },
    { sep: true },
    { label: 'Sair', enabled: () => !!app, run: () => app.quit() },
  ], { anchor: $('brandMenu') });
});

/* projetos recentes do Safelayer Cut (o mesmo banco do editor): clicar abre o vídeo direto nesse projeto. O pedido
   vai pelo localStorage, que o editor lê ao abrir ou, se já estiver aberto, pelo evento storage */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const when = (t) => { const d = (Date.now() - t) / 1000; return d < 60 ? 'Agora' : d < 3600 ? `Há ${Math.floor(d / 60)} min` : d < 86400 ? `Há ${Math.floor(d / 3600)} h` : new Date(t).toLocaleDateString('pt-BR'); };
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/* começar um vídeo já no formato (como os presets de sequência dos editores grandes): abre o vídeo direto no projeto novo */
const QUICK = [['9:16', 'Reels, TikTok', 9, 16], ['16:9', 'YouTube', 16, 9], ['1:1', 'Post', 1, 1], ['4:5', 'Feed', 4, 5]];
$('quick').innerHTML = QUICK.map(([k, use, w, h]) => { const s = 22 / Math.max(w, h); return `<button class="quickcard" type="button" role="listitem" data-fmt="${k}"><i class="quickcard__shape" style="width:${Math.round(w * s)}px;height:${Math.round(h * s)}px"></i><b>${use}</b><span>${k}</span></button>`; }).join('');
$('quick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-fmt]'); if (!b) return;
  try { localStorage.setItem('safelayer:abrir-projeto', JSON.stringify({ novo: b.dataset.fmt, at: Date.now() })); } catch (err) { /* sem armazenamento: abre o gerenciador */ }
  open('video');
});
async function recents() {
  const all = await listProjects().catch(() => []); projs = all; paintAlvo();
  const list = all.slice(0, 4);
  if (!list.length) {
    $('recents').innerHTML = '<div class="recents__empty"><span>Os projetos do Safelayer Cut aparecem aqui, para voltar a eles num clique</span></div>';
    return;
  }
  $('recents').innerHTML = list.map((pr) => `<button class="reccard" type="button" data-pid="${esc(pr.id)}"><span class="reccard__thumb" ${/^data:image\//.test(pr.thumb || '') ? `style="background-image:url(${esc(pr.thumb)})"` : ''}>${pr.thumb ? '' : '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M10.5 9.5v5l4-2.5z"/></svg>'}</span><span class="reccard__name">${esc(pr.name)}</span><span class="reccard__meta">${when(pr.updated)}, ${mmss(+pr.dur || 0)}, ${esc(pr.format)}</span></button>`).join('');
  $('recents').querySelectorAll('[data-pid]').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem('safelayer:abrir-projeto', JSON.stringify({ id: b.dataset.pid, at: Date.now() })); } catch (e) { /* sem armazenamento: abre o gerenciador */ }
    open('video');
  }));
}
recents();
addEventListener('focus', recents);

/* ---------- aviso da equipe: correção a caminho, manutenção ou novidade, sem precisar de versão nova ----------
   Vem do aviso.json do repositório das atualizações; some depois da data "ate" e quando a pessoa dispensa (por id) */
const FECHADO = 'safelayer:aviso-fechado';
function avisoPop(on) {
  $('avisoPop').hidden = !on; $('aviso').setAttribute('aria-expanded', String(on));
  if (on) { const r = $('aviso').getBoundingClientRect(); $('avisoPop').style.left = `${r.left}px`; $('avisoPop').style.top = `${r.bottom + 8}px`; }
}
app?.aviso?.().then((a) => {
  if (!a) return;
  if (a.ate && new Date(`${a.ate}T23:59:59`) < new Date()) return;
  try { if (localStorage.getItem(FECHADO) === a.id) return; } catch (e) { /* sem armazenamento: mostra */ }
  $('aviso').className = `avisopill is-${a.tipo}`; $('avisoT').textContent = a.titulo.replace(/:\s*$/, '');
  $('avisoPT').textContent = a.titulo.replace(/:\s*$/, ''); $('avisoX').textContent = a.texto; $('avisoPop').className = `avisopop is-${a.tipo}`;
  $('avisoMais').hidden = !a.link; $('avisoMais').onclick = () => app.open(a.link);
  $('avisoFechar').onclick = () => { avisoPop(false); $('aviso').hidden = true; try { localStorage.setItem(FECHADO, a.id); } catch (e) { /* tudo bem */ } };
  $('aviso').onclick = (e) => { e.stopPropagation(); avisoPop($('avisoPop').hidden); };
  $('aviso').hidden = false;
}).catch(() => {});
addEventListener('pointerdown', (e) => { if (!$('avisoPop').hidden && !e.target.closest('#avisoPop, #aviso')) avisoPop(false); });
addEventListener('resize', () => avisoPop(false));

/* ---------- o que o Abrir abre: o último projeto, um projeto novo num formato ou a tela de projetos ----------
   Fica guardado (safelayer:alvo); sem escolha, vale o projeto mais recente */
const ALVO = 'safelayer:alvo';
let projs = [];
const alvo = () => { try { const a = JSON.parse(localStorage.getItem(ALVO) || 'null'); if (a?.t === 'proj' && !projs.some((p) => p.id === a.id)) return null; return a; } catch (e) { return null; } };
const curAlvo = () => alvo() || (projs[0] ? { t: 'proj', id: projs[0].id } : { t: 'lista' });
function paintAlvo() {
  const a = curAlvo(), pr = a.t === 'proj' && projs.find((p) => p.id === a.id), q = a.t === 'novo' && QUICK.find(([k]) => k === a.fmt);
  $('cutPickName').textContent = pr ? pr.name : q ? `Novo projeto ${q[0]}` : 'Projetos';
  $('cutPickSub').textContent = pr ? `${pr.id === projs[0]?.id ? 'Último projeto' : 'Projeto'}, ${when(pr.updated || pr.created || Date.now())}` : q ? q[1] : 'Escolher na tela de projetos';
  $('cutPickArt').style.backgroundImage = pr && /^data:image\//.test(pr.thumb || '') ? `url(${pr.thumb})` : '';
  $('cutPickArt').classList.toggle('has-img', !!(pr && /^data:image\//.test(pr.thumb || '')));
}
function setAlvo(a) { try { localStorage.setItem(ALVO, JSON.stringify(a)); } catch (e) { /* sem armazenamento */ } paintAlvo(); }
function openCut() {
  const a = curAlvo(), req = a.t === 'proj' ? { id: a.id } : a.t === 'novo' ? { novo: a.fmt } : null;
  if (req) try { localStorage.setItem('safelayer:abrir-projeto', JSON.stringify({ ...req, at: Date.now() })); } catch (e) { /* abre a tela de projetos */ }
  open('video');
}
$('cutPick').addEventListener('click', (e) => {
  e.stopPropagation();
  const a = curAlvo(), r = $('cutPick').getBoundingClientRect();
  popupMenu(r.left, r.bottom + 4, [
    ...projs.slice(0, 6).map((p) => ({ label: p.name, checked: () => a.t === 'proj' && a.id === p.id, run: () => setAlvo({ t: 'proj', id: p.id }) })),
    ...(projs.length ? [{ sep: true }] : []),
    ...QUICK.map(([k, use]) => ({ label: `Novo projeto ${k}, ${use}`, checked: () => a.t === 'novo' && a.fmt === k, run: () => setAlvo({ t: 'novo', fmt: k }) })),
    { sep: true },
    { label: 'Todos os projetos', checked: () => a.t === 'lista', run: () => setAlvo({ t: 'lista' }) },
  ], { anchor: $('cutPick') });   /* a lista do tamanho do conteúdo: só o espaço da janela limita */
});

/* ---------- a engrenagem do Abrir: as opções do Safelayer Cut ---------- */
function cutTool(text) { $('cutState').textContent = text; }
$('cutCfg').addEventListener('click', (e) => {
  e.stopPropagation();
  /* só o que é do Cut: o que vale para o app todo (atualização, notas, reparar) fica no menu do logo e nas Configurações */
  const r = $('cutCfg').getBoundingClientRect();
  popupMenu(r.left, r.bottom + 4, [
    { label: 'Configurações do Safelayer Cut…', run: () => openMenu('video', 'video') },
    { label: 'Atalhos do teclado…', run: () => openMenu('atalhos', 'video') },
    { sep: true },
    { label: 'Mostrar a pasta das exportações', enabled: () => !!app, run: () => app.showExports() },
    { label: 'Criar atalho na área de trabalho', enabled: () => !!app, run: async () => { const r2 = await app.shortcut('video'); cutTool(r2?.ok ? 'Atalho criado na área de trabalho' : `Atalho: ${r2?.why || 'não deu para criar'}`); } },
  ], { anchor: $('cutCfg') });
});   /* voltou ao início: a lista pode ter mudado */
initMotion();   /* fundo deslizante nos segmentos (movimento.js) */

/* ---------- o billboard do Cut: as faixas entram como SVG na página, para cada uma se desenhar sozinha ----------
   O arquivo é o do Figma, sem mudança; aqui só marcamos a ordem (a verde, do vídeo, por último) */
const BILL_MEU = 2;   /* a terceira faixa (verde para amarelo) é a do Safelayer Cut */
document.querySelectorAll('.bill__faixas[data-svg]').forEach(async (el) => {
  try {
    el.innerHTML = await (await fetch(el.dataset.svg)).text();
    const ps = [...el.querySelectorAll('path')];
    let k = 0;
    ps.forEach((p, i) => {
      p.setAttribute('pathLength', '1');
      if (i === BILL_MEU) { p.classList.add('is-meu'); p.style.setProperty('--d', `${0.16 * (ps.length - 1) + 0.12}s`); }   /* a verde se desenha por último (a ordem das camadas é a do Figma) */
      else p.style.setProperty('--d', `${0.16 * k++}s`);
    });
  } catch (e) { /* sem as faixas, fica o fundo */ }
});
