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
document.querySelectorAll('[data-app]').forEach((b) => b.addEventListener('click', () => (b.closest('.appcard__play') && b.dataset.app === 'video' ? (fase?.run ? fase.run() : !fase && openCut()) : open(b.dataset.app))));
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
  if (d.quiet && fase && (d.type === 'error' || d.type === 'current')) return;   /* busca automática no meio de uma fase (Atualizar, Atualizando, Reiniciar): não desfaz o botão */
  if (d.type === 'checking') state(`Versão ${installed}`, 'Procurando atualização…', 'Procurando…', null, -1);
  else if (d.type === 'available') { newV = d.version; serverNotes(d.version, d.notes); state(`Versão ${d.version} disponível`, 'Aperte Atualizar para baixar: você pode seguir usando enquanto baixa', 'Atualizar', () => { app?.download(); onUpdate({ type: 'progress', percent: 0 }); }, null, 'is-ready'); fasePara('atualizar'); }
  else if (d.type === 'progress') { state(`Baixando a versão ${newV || 'nova'}`, `${d.percent}%, você pode seguir usando`, `${d.percent}%`, null, d.percent); fasePara('atualizando', d.percent); }
  else if (d.type === 'ready') { serverNotes(d.version, d.notes); state(`Versão ${d.version} pronta`, 'Reinicie para atualizar: o app fecha e já abre na versão nova', 'Reiniciar e atualizar', () => app?.install(), 100, 'is-ready'); fasePara('reiniciar'); }
  else if (d.type === 'manual') state(`Versão ${d.version} disponível`, 'Versão portátil: baixe a nova e troque o arquivo', 'Baixar a versão nova', () => app?.open(d.url), null, 'is-ready');
  else if (d.type === 'current') { installedNotes(); state(`Versão ${installed}`, 'Você está na versão mais nova', 'Procurar de novo', () => app?.check()); }
  else if (d.type === 'off') state(`Versão ${installed}`, 'A busca de atualizações está desligada', 'Procurar agora', () => app?.check());
  else if (d.type === 'error') { state(`Versão ${installed}`, 'Sem conexão com o servidor de atualizações', 'Tentar de novo', () => app?.check()); if (fase?.id === 'atualizando') fasePara('atualizar'); }
}
/* o botão Abrir acompanha a atualização, como nos launchers de jogos: Atualizar (há versão nova) → Atualizando (baixando)
   → Reiniciar (pronta) → e, depois de reiniciar, Abrir de novo */
let fase = null;
const ABRIR = $('cutCfg').previousElementSibling, ABRIR_HTML = ABRIR.innerHTML;
function fasePara(id, k) {
  const F = {
    atualizar: { label: 'Atualizar', run: () => { app?.download(); onUpdate({ type: 'progress', percent: 0 }); } },
    atualizando: { label: `Atualizando ${Math.round(k || 0)}%`, run: null },
    reiniciar: { label: 'Reiniciar', run: () => app?.install() },
  }[id];
  fase = F ? { id, ...F } : null;
  if (!fase) { ABRIR.innerHTML = ABRIR_HTML; ABRIR.disabled = false; ABRIR.classList.remove('is-fase'); return; }
  ABRIR.textContent = fase.label; ABRIR.disabled = !fase.run; ABRIR.classList.add('is-fase');
  ABRIR.style.setProperty('--k', `${Math.round(k || 0)}%`); ABRIR.classList.toggle('is-baixando', id === 'atualizando');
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
/* os formatos de projeto novo (como os presets de sequência dos editores grandes): aparecem no Abrir em */
const QUICK = [['9:16', 'Reels, TikTok', 9, 16], ['16:9', 'YouTube', 16, 9], ['1:1', 'Post', 1, 1], ['4:5', 'Feed', 4, 5]];
/* os projetos do Cut alimentam o Abrir em (o último projeto, os recentes no seletor) */
async function recents() { projs = await listProjects().catch(() => []); paintAlvo(); }
recents();
addEventListener('focus', recents);

/* ---------- notícias da marca (como nos launchers de jogos): o post e, ao lado, a etiqueta, o título e o resumo ----------
   Por enquanto a lista vem daqui; depois pode vir do servidor, como o aviso. A etiqueta usa uma cor da paleta */
const NOTICIAS = [
  { img: 'assets/noticias/open-source.webp', tag: 'Safelayer', cor: 'var(--m-magenta)', titulo: 'Softwares criativos grátis e open source', texto: 'Todos os softwares da Safelayer são gratuitos e de código aberto. Crie sem limites.', data: 'Dezembro de 2026', link: 'https://github.com/sfl-creatives/SFL-Creatives' },
  { img: 'assets/noticias/privacidade.webp', tag: 'Privacidade', cor: 'var(--m-azul)', titulo: 'Não espere ter seus dados vazados', texto: 'No Safelayer, seus vídeos e projetos ficam no seu computador. Nada vai para a nuvem, nem a IA.', data: 'Dezembro de 2026' },
];
$('noticias').innerHTML = NOTICIAS.map((n, i) => `<${n.link ? 'button type="button"' : 'div'} class="notcard" role="listitem" data-i="${i}" style="--c:${n.cor}"><img class="notcard__img" src="${n.img}" alt="" loading="lazy"><span class="notcard__txt"><span class="notcard__tag">${esc(n.tag)}</span><b class="notcard__tit">${esc(n.titulo)}</b><span class="notcard__res">${esc(n.texto)}</span><span class="notcard__data">${esc(n.data)}</span></span></${n.link ? 'button' : 'div'}>`).join('');
$('noticias').addEventListener('click', (e) => { const b = e.target.closest('button.notcard'); if (b) app?.open(NOTICIAS[+b.dataset.i].link); });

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

/* ---------- o billboard do Cut: o SVG do Figma entra na página para cada corda se animar ----------
   O arquivo é o do Figma, sem mudança; aqui só: a ordem de desenhar (a verde, do vídeo, por último), o degradê que
   corre (cada degradê passa a se repetir espelhado e anda ao longo da corda), o brilho leve da verde e a mão */
const BILL_MEU = 2;   /* a terceira corda (verde para amarelo) é a do Safelayer Cut */
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
document.querySelectorAll('.bill__in[data-svg]').forEach(async (el) => {
  try {
    el.innerHTML = await (await fetch(el.dataset.svg)).text();
    const svg = el.querySelector('svg'), defs = svg.querySelector('defs'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cordas = [...svg.querySelectorAll('g[id="Group 653"] > path')];
    /* a laranja é de uma cor só: ganha um degradê do próprio laranja, para correr como as outras */
    const lar = cordas.find((c) => !/url\(/.test(c.getAttribute('stroke') || ''));
    if (lar) {
      const g = svgEl('linearGradient', { id: 'bill_laranja', x1: '3000', y1: '2900', x2: '4700', y2: '1700', gradientUnits: 'userSpaceOnUse' });
      g.append(svgEl('stop', { 'stop-color': '#FF6200' }), svgEl('stop', { offset: '1', 'stop-color': '#FF9440' }));
      defs.append(g); lar.setAttribute('stroke', 'url(#bill_laranja)');
    }
    /* o brilho da verde: um halo desfocado e fraco por baixo dela */
    const f = svgEl('filter', { id: 'bill_brilho', x: '-10%', y: '-10%', width: '120%', height: '120%', filterUnits: 'objectBoundingBox' });
    f.append(svgEl('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '55', result: 'b' }));
    const ct = svgEl('feComponentTransfer', { in: 'b', result: 'h' }); ct.append(svgEl('feFuncA', { type: 'linear', slope: '0.4' })); f.append(ct);
    const mg = svgEl('feMerge', {}); mg.append(svgEl('feMergeNode', { in: 'h' }), svgEl('feMergeNode', { in: 'SourceGraphic' })); f.append(mg);
    defs.append(f);
    /* o motion, com o Motion (motion.dev, MIT): curvas e molas de verdade; sem ele (ou com o sistema pedindo menos
       movimento), tudo aparece parado, no lugar final */
    const M = window.Motion, mao = svg.querySelector('g[id="Vector 6"]'), RECUO = 205;   /* a mão recuada: o corte do pulso fica fora do banner */
    mao?.classList.add('bill__mao');
    const verde = cordas[BILL_MEU], brilho = f.querySelector('feFuncA');
    cordas.forEach((c) => { c.setAttribute('pathLength', '1'); c.classList.add('bill__corda'); });
    verde?.setAttribute('filter', 'url(#bill_brilho)'); verde?.classList.add('is-meu');
    if (!M || calm) { cordas.forEach((c) => c.style.setProperty('--off', '0')); if (mao) { mao.style.opacity = '1'; mao.style.transform = `translateX(${RECUO}px)`; } return; }
    const { animate, stagger } = M, ordem = [...cordas.filter((c) => c !== verde), verde];
    /* 1. as cordas se desenham, uma depois da outra; a verde, do Cut, por último */
    animate(ordem, { '--off': [1, 0] }, { duration: 1.5, delay: stagger(0.16), ease: [0.65, 0, 0.35, 1] });
    /* 2. o degradê de cada corda corre ao longo dela, sem parar (espelhado: volta ao começo sem emenda) */
    cordas.forEach((c, i) => {
      const id = (c.getAttribute('stroke').match(/url\(#([^)]+)\)/) || [])[1], g = id && svg.getElementById(id); if (!g) return;
      g.setAttribute('spreadMethod', 'reflect');
      const dx = (+g.getAttribute('x2') - +g.getAttribute('x1')) * 2, dy = (+g.getAttribute('y2') - +g.getAttribute('y1')) * 2;
      animate(0, 1, { duration: 9 + i * 1.3, repeat: Infinity, ease: 'linear', onUpdate: (u) => g.setAttribute('gradientTransform', `translate(${(dx * u).toFixed(1)} ${(dy * u).toFixed(1)})`) });
    });
    /* 2b. as cordas ondulam como fita no vento: cada ponto do desenho é empurrado por um campo suave que muda com o
       tempo (pontos vizinhos andam quase juntos, então as curvas não quebram); cada corda tem o seu ritmo. O balanço
       entra aos poucos, depois que as cordas terminam de se desenhar */
    const ondas = cordas.map((c, i) => ({ c, d0: c.getAttribute('d'), nums: (c.getAttribute('d').match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number), s: i * 1.7 }));
    const AMP = 110;   /* o quanto a corda se afasta do desenho original (em unidades do quadro de 6002) */
    let vento = 0;
    animate(0, 1, { duration: 2.4, delay: 2, ease: 'easeInOut', onUpdate: (v) => { vento = v; } });
    const ondula = (now) => {
      if (vento > 0) {
        const t = now / 1000;
        for (const o of ondas) {
          let n = 0;
          o.c.setAttribute('d', o.d0.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, () => {
            const k = n++, x = o.nums[k & ~1], y = o.nums[(k & ~1) + 1];
            const off = k & 1
              ? Math.sin(x / 1300 + t * 0.55 + o.s) * 0.7 + Math.sin(x / 520 - t * 0.9 + o.s * 2) * 0.3
              : Math.sin(y / 1100 + t * 0.45 + o.s) * 0.7 + Math.sin(y / 600 + t * 0.8 - o.s) * 0.3;
            return (o.nums[k] + off * AMP * vento).toFixed(1);
          }));
        }
      }
      requestAnimationFrame(ondula);
    };
    requestAnimationFrame(ondula);
    /* 3. a verde brilha de leve, respirando */
    if (brilho) animate(0.28, 0.48, { duration: 3.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut', delay: 1.6, onUpdate: (v) => brilho.setAttribute('slope', v.toFixed(3)) });
    /* 4. a mão chega com uma mola suave, já recuada, e depois balança girando no pulso */
    if (mao) {
      animate(mao, { opacity: [0, 1], x: [RECUO + 160, RECUO], y: [40, 0] }, { delay: 1.2, type: 'spring', bounce: 0.18, duration: 1.3 })
        .then(() => animate(mao, { y: [0, 28], rotate: [0, -1.4] }, { duration: 7, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }));
    }
  } catch (e) { /* sem o SVG, fica o fundo */ }
});
