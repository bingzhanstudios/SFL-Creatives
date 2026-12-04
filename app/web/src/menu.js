// menu.js: o menu do Esc (como o de pausa dos games) com as configurações da Safelayer Creatives©.
// Esc abre e fecha, em qualquer janela (launcher e os três softwares), quando a página não usou o Esc para
// outra coisa (fechar uma lista, sair do pincel…: essas chamam preventDefault). Dentro:
//   - ações: continuar, as do software (ex.: projetos), voltar ao início, sair;
//   - configurações: geral (idioma, tamanho, animações, início, abertura), atualizações, padrões do vídeo,
//     imagem e motion, atalhos (editáveis: clique e aperte a tecla nova), mapa de teclas, sobre.
// Tudo desenhado pelo app (nada de caixa do Windows). As mudanças valem na hora, em todas as janelas.
import * as C from './config.js';
import { setLang, LANGS, t } from './i18n.js';

const fx = window.effectsApp;
const APP_NAMES = { video: 'Safelayer Cut', imagem: 'Safelayer Stroke e Motion' };
let opts = { app: 'launcher', extra: [], onConfig: null }, root = null, section = 'geral', keysApp = 'video', capture = null, scope = null;

export function initMenu(o = {}) {
  opts = { ...opts, ...o };
  keysApp = opts.app === 'launcher' ? 'video' : opts.app === 'motion' || opts.app === 'marca' ? 'imagem' : opts.app;
  apply(C.get());
  C.onChange((c) => { apply(c); if (root && !root.hidden) render(); });
  addEventListener('keydown', onKey, true);   /* captura: o menu aberto vem antes dos atalhos da página */
  return { open: openMenu, close: closeMenu, toggle: () => (root && !root.hidden ? closeMenu() : openMenu()) };
}
function apply(c) { C.applyLook(c); setLang(c.lang); opts.onConfig?.(c); }

function onKey(e) {
  if (capture) { e.preventDefault(); e.stopImmediatePropagation(); takeKey(e); return; }
  const open = root && !root.hidden;
  if (open) {
    e.stopPropagation();   /* com o menu aberto, os atalhos da página não rodam (Tab, Enter e espaço seguem nos botões do menu) */
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
    return;
  }
  if (e.key !== 'Escape' || opts.escOpens === false || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  /* depois de todos: se ninguém usou o Esc, abre o menu (no editor de vídeo não: lá o Esc tira a seleção) */
  setTimeout(() => { if (!e.defaultPrevented && !document.querySelector('.emenu-block:not([hidden])')) openMenu(); }, 0);
}

function build() {
  root = Object.assign(document.createElement('div'), { className: 'emenu', hidden: true });
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'menu');
  root.innerHTML = '<div class="emenu__box"><nav class="emenu__side" aria-label="Menu"></nav><section class="emenu__main"></section></div>';
  root.addEventListener('pointerdown', (e) => { if (e.target === root) closeMenu(); });
  document.body.append(root);
}
/* escopo: no início, as Configurações só têm o que vale para o app todo; a engrenagem de cada software abre só as dele
   (openMenu(seção, 'video')). No editor, que já é o software, aparece tudo */
const ESCOPOS = { launcher: ['geral', 'atualizacoes', 'exportar', 'armazenamento', 'sobre'], video: ['video', 'atalhos', 'mapa'] };
export function openMenu(sec, sc) {
  if (!root) build();
  scope = sc || (opts.app === 'launcher' ? 'launcher' : null);
  if (sec) section = sec;
  if (scope && !ESCOPOS[scope].includes(section)) section = ESCOPOS[scope][0];
  if (scope && scope !== 'launcher') keysApp = scope;
  root.hidden = false; render();
  root.querySelector(`[data-sec="${section}"]`)?.focus();
}
export function closeMenu() { if (root) root.hidden = true; capture = null; }

const SECS = [['geral', 'Geral'], ['atualizacoes', 'Atualizações'], ['exportar', 'Exportações'], ['armazenamento', 'Armazenamento'], ['video', 'Padrões do vídeo'], ['imagem', 'Imagem e motion'], ['atalhos', 'Atalhos'], ['mapa', 'Mapa de teclas'], ['sobre', 'Sobre']];
function render() {
  const side = root.querySelector('.emenu__side');
  /* no editor com barra de menus (escOpens: false), esta janela é só a das configurações: projetos, início e sair já
     estão no Arquivo, e nada aparece em dois lugares */
  const only = opts.escOpens === false;
  const acts = only ? [] : [['Continuar', closeMenu], ...opts.extra.map((x) => [x.label, () => { closeMenu(); x.run(); }])];
  if (!only && opts.app !== 'launcher' && fx) acts.push(['Voltar ao início', () => { closeMenu(); fx.home(); }]);
  if (!only && fx) acts.push(['Sair da Safelayer Creatives©', () => fx.quit()]);
  const title = scope && APP_NAMES[scope] ? APP_NAMES[scope] : only ? 'Configurações' : 'Menu';
  side.innerHTML = `<p class="emenu__title">${title} <small>${only ? 'Esc fecha' : 'Esc abre e fecha este menu'}</small></p><div class="emenu__acts"${acts.length ? '' : ' hidden'}>${acts.map(([l], i) => `<button class="emenu__act${i ? '' : ' is-main'}" type="button" data-act="${i}">${l}</button>`).join('')}</div>`
    + `${only ? '' : '<p class="emenu__label">Configurações</p>'}${SECS.filter(([id]) => !scope || ESCOPOS[scope].includes(id)).filter(([id]) => id !== 'imagem' || ['imagem', 'motion', 'marca'].some((k) => C.DISPONIVEIS.includes(k))).map(([id, l]) => `<button class="emenu__sec" type="button" data-sec="${id}" aria-pressed="${id === section}">${l}</button>`).join('')}`;
  side.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => acts[+b.dataset.act][1]()));
  side.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => { section = b.dataset.sec; capture = null; render(); }));
  const main = root.querySelector('.emenu__main');
  main.replaceChildren(); ({ geral, atualizacoes, exportar, armazenamento, video, imagem, atalhos, mapa, sobre })[section](main);
}

/* ---------- peças dos painéis ---------- */
const h = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; };
function head(main, title, sub) { main.append(h(`<div class="emenu__head"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`)); }
/* linha com escolhas (segmentado) */
function choice(main, label, path, options, note) {
  const cur = path.split('.').reduce((o, k) => o?.[k], C.get());
  const row = h(`<div class="emenu__row"><span>${label}${note ? `<small>${note}</small>` : ''}</span><div class="seg" role="group" aria-label="${label}">${options.map(([v, l]) => `<button class="chip" type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div></div>`);
  row.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    const raw = b.dataset.v, v = raw === 'true' ? true : raw === 'false' ? false : /^-?\d+(\.\d+)?$/.test(raw) ? +raw : raw;
    C.set(path, v);
  });
  main.append(row);
}
const onOff = [['true', 'Ligado'], ['false', 'Desligado']];
function button(main, label, text, run) {
  const row = h(`<div class="emenu__row"><span>${label}</span><div><button class="btn" type="button">${text}</button></div></div>`);
  row.querySelector('button').addEventListener('click', run); main.append(row);
}
function foot(main, section) {
  const b = h('<button class="link emenu__reset" type="button">Restaurar os padrões</button>');
  b.addEventListener('click', () => C.reset(section)); main.append(b);
}

/* ---------- painéis ---------- */
function geral(main) {
  head(main, 'Geral', 'Vale para o início e os quatro softwares');
  choice(main, 'Idioma', 'lang', LANGS);
  choice(main, 'Tamanho da interface', 'zoom', [[90, '90%'], [100, '100%'], [110, '110%'], [125, '125%']]);
  choice(main, 'Animações', 'motion', [['normal', 'Normais'], ['reduzido', 'Reduzidas']]);
  choice(main, 'Ao abrir o app', 'start', [['launcher', 'Início'], ['imagem', 'Imagem'], ['video', 'Vídeo'], ['motion', 'Motion'], ['marca', 'Marca']].filter(([k]) => k === 'launcher' || C.DISPONIVEIS.includes(k)));
  choice(main, 'Tela de abertura', 'splash', [['true', 'Mostrar'], ['false', 'Pular']]);
  choice(main, 'Modo guia', 'guia', onOff, 'O tour guiado aparece na próxima vez que você abrir um projeto; no fim, ele se desliga sozinho');
  const all = h('<button class="btn emenu__resetall" type="button">Restaurar todas as configurações</button>');
  all.addEventListener('click', () => { C.reset(); flash(main, 'Configurações padrão restauradas'); });
  foot(main, null); main.lastChild.replaceWith(all);
}
function atualizacoes(main) {
  head(main, 'Atualizações');
  choice(main, 'Procurar sozinho', 'updates.auto', onOff, 'Ao abrir e a cada 6 h');
  main.append(h('<p class="emenu__note">A busca fala só com o GitHub, por HTTPS, e não envia nada sobre você. Mais em Sobre → Privacidade.</p>'));
  const row = h('<div class="emenu__row"><span>Versão instalada</span><div class="emenu__ver"><b>…</b><button class="btn" type="button">Procurar agora</button></div></div>');
  fx?.info().then((i) => { row.querySelector('b').textContent = i.version; });
  row.querySelector('button').addEventListener('click', () => fx?.check());
  main.append(row);
  foot(main, 'updates');
}
function exportar(main) {
  head(main, 'Exportações', 'Vale para os quatro softwares');
  saveIn(main);
  choice(main, 'Depois de exportar', 'openAfter', [[false, 'Só avisar'], [true, 'Abrir a pasta']]);
}
/* Salvar em: as pastas do sistema e "Outra pasta…" (o seletor de pastas); o caminho escolhido aparece embaixo */
function saveIn(main) {
  const c = C.get(), own = c.exportDir === 'pasta' && c.exportPath;
  const opts = [['downloads', 'Downloads'], ['videos', 'Vídeos'], ['imagens', 'Imagens'], ['mesa', 'Área de trabalho']];
  const row = h(`<div class="emenu__row"><span><span class="emenu__lbl">Salvar em<button class="help" type="button" aria-label="O que é isso?" data-title="Os arquivos vão direto para esta pasta, sem perguntar. Nome repetido ganha (2), (3)…">?</button></span>${own ? '<small class="emenu__path"></small>' : ''}<button class="link emenu__pick" type="button" data-pickdir>${own ? 'Trocar pasta…' : 'Outra pasta…'}</button></span><div class="seg" role="group" aria-label="Salvar em">${opts.map(([v, l]) => `<button class="chip" type="button" data-v="${v}" aria-pressed="${c.exportDir === v}">${l}</button>`).join('')}</div></div>`);
  if (own) { const s = row.querySelector('.emenu__path'); s.textContent = c.exportPath; s.dataset.title = c.exportPath; }
  row.addEventListener('click', async (e) => {
    if (e.target.closest('.help')) return;
    if (e.target.closest('[data-pickdir]')) {
      const dir = await window.effectsApp?.pickFolder?.(); if (!dir) return;
      C.set('exportPath', dir); C.set('exportDir', 'pasta'); return;
    }
    const b = e.target.closest('[data-v]'); if (b) C.set('exportDir', b.dataset.v);
  });
  main.append(row);
}
/* ---------- armazenamento: o que cada software guardou no computador, e o que dá para apagar ----------
   O código dos quatro softwares é pequeno; o que pesa é o que se baixa ao usar (modelos de voz, o tradutor) e o
   que a pessoa guarda (projetos e fotos). Tudo fica em bancos IndexedDB do app (mesmo endereço app://effects) */
const STORES = {
  voz: { db: 'safelayer-modelos', store: 'arquivos', of: (k) => /whisper/i.test(k) },
  tradutor: { db: 'safelayer-modelos', store: 'arquivos', of: (k) => /nllb/i.test(k) },
  projetos: { db: 'effects-video', store: ['projetos', 'midias'] },
  marca: { db: 'safelayer-marca', store: ['fotos', 'slots'] },
};
/* abre só se o banco existir (abrir um que não existe criaria um vazio, sem as tabelas, e quebraria o software dele) */
async function openIf(name) {
  const list = await indexedDB.databases?.().catch(() => []) || [];
  if (!list.some((d) => d.name === name)) return null;
  return new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); });
}
const blobBytes = (v) => (v instanceof Blob ? v.size : v && typeof v === 'object' ? Object.values(v).reduce((a, x) => a + (x instanceof Blob ? x.size : 0), 0) : 0);
async function measure(key) {
  const s = STORES[key], d = await openIf(s.db); if (!d) return 0;
  const names = [].concat(s.store).filter((n) => d.objectStoreNames.contains(n)); if (!names.length) { d.close(); return 0; }
  return new Promise((ok) => {
    let total = 0; const t = d.transaction(names, 'readonly');
    for (const n of names) t.objectStore(n).openCursor().onsuccess = (e) => { const c = e.target.result; if (!c) return; if (!s.of || s.of(String(c.key))) total += blobBytes(c.value); c.continue(); };
    t.oncomplete = () => { d.close(); ok(total); }; t.onerror = () => { d.close(); ok(total); };
  });
}
async function wipe(key) {
  const s = STORES[key], d = await openIf(s.db); if (!d) return;
  const names = [].concat(s.store).filter((n) => d.objectStoreNames.contains(n));
  await new Promise((ok) => {
    const t = d.transaction(names, 'readwrite');
    for (const n of names) {
      if (!s.of) { t.objectStore(n).clear(); continue; }
      t.objectStore(n).openCursor().onsuccess = (e) => { const c = e.target.result; if (!c) return; if (s.of(String(c.key))) c.delete(); c.continue(); };
    }
    t.oncomplete = ok; t.onerror = ok;
  });
  d.close();
}
const mb = (b) => (b < 1e6 ? (b ? '< 1 MB' : 'Nada') : `${(b / 1e6).toFixed(b < 1e8 ? 1 : 0).replace('.', ',')} MB`);
function armazenamento(main) {
  head(main, 'Armazenamento', 'O que cada software guardou no computador');
  const rows = [
    ['voz', 'Modelos de voz', 'Safelayer Cut, legenda automática. Baixam de novo na próxima legenda', true],
    ['tradutor', 'Tradutor', 'Safelayer Cut, tradução das legendas. Baixa de novo na próxima tradução', true],
    ['projetos', 'Projetos e mídias importadas', 'Safelayer Cut, para liberar, exclua projetos em Projetos', false],
    ['marca', 'Fotos e imagens dos modelos', 'Safelayer Mark, as fotos que você pôs nos modelos e mockups', true],
  ];
  for (const [key, label, note, can] of rows) {
    const row = h(`<div class="emenu__row"><span>${label}<small>${note}</small></span><div class="emenu__ver"><b>…</b>${can ? '<button class="btn" type="button" disabled>Apagar</button>' : ''}</div></div>`);
    const b = row.querySelector('b'), btn = row.querySelector('button');
    const show = () => measure(key).then((n) => { b.textContent = mb(n); if (btn) { btn.disabled = !n; btn.textContent = 'Apagar'; delete btn.dataset.sure; } });
    btn?.addEventListener('click', async () => {
      if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Apagar mesmo?'; return; }   /* dois cliques: nada some sem querer */
      btn.disabled = true; btn.textContent = 'Apagando…'; await wipe(key); show(); total();
      flash(main, `${label}: apagado`);
    });
    show(); main.append(row);
  }
  const sum = h('<div class="emenu__row"><span>Total guardado pelo app</span><div class="emenu__ver"><b>…</b></div></div>');
  const total = () => navigator.storage?.estimate?.().then((e) => { sum.querySelector('b').textContent = mb(e.usage || 0); }).catch(() => {});
  total(); main.append(sum);
  if (fx?.repair) {
    const fix = h('<div class="emenu__row"><span>Verificar e reparar<small>Limpa os caches do app. Nada dos seus projetos é apagado</small></span><div class="emenu__ver"><button class="btn" type="button">Verificar</button></div></div>');
    const b = fix.querySelector('button');
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Verificando…';
      const r = await fx.repair().catch(() => null); total();
      b.disabled = false; b.textContent = 'Verificar';
      flash(main, r?.ia === false ? 'Caches limpos. O pacote de IA será baixado de novo no próximo uso' : 'Tudo certo: caches limpos');
    });
    main.append(fix);
  }
  main.append(h('<p class="emenu__note">O motor do app (o que mais pesa no instalador) é um só para os quatro softwares. Os softwares que você não abre não gastam memória nem processador: cada um só roda com a janela dele aberta.</p>'));
}
function video(main) {
  head(main, 'Padrões do vídeo', 'Para os projetos novos do Safelayer Cut');
  choice(main, 'Formato do projeto novo', 'video.format', [['16:9', '16:9'], ['9:16', '9:16'], ['1:1', '1:1'], ['4:5', '4:5']]);
  choice(main, 'Quadros por segundo', 'video.fps', [[24, '24'], [25, '25'], [30, '30'], [60, '60']]);
  choice(main, 'Duração da foto nova', 'video.photo', [[3, '3 s'], [5, '5 s'], [8, '8 s'], [10, '10 s']]);
  choice(main, 'Ímã ao abrir', 'video.snap', onOff);
  choice(main, 'Qualidade da exportação', 'video.quality', [['maxima', 'Máxima'], ['alta', 'Alta'], ['media', 'Média'], ['leve', 'Leve']]);
  choice(main, 'Arquivo exportado', 'video.container', [['mp4', 'MP4'], ['webm', 'WebM']]);
  foot(main, 'video');
}
function imagem(main) {
  head(main, 'Imagem e motion');
  choice(main, 'Lembrar os últimos ajustes', 'image.remember', onOff);
  button(main, 'Apagar os ajustes guardados', 'Apagar', () => { try { localStorage.removeItem('effects-dae:ajustes'); localStorage.removeItem('effects-dae:recolhidos'); } catch (e) { /* tudo bem */ } flash(main, 'Feito'); });
  button(main, 'Arranjo padrão das janelas', 'Restaurar', () => { try { localStorage.removeItem('effects-dae:janelas'); } catch (e) { /* tudo bem */ } flash(main, 'Feito'); });
  foot(main, 'image');
}
function flash(main, text) { const p = h(`<p class="emenu__flash">${t(text)}</p>`); main.append(p); setTimeout(() => p.remove(), 2000); }

/* atalhos: lista por grupo; clique numa ação e aperte a tecla nova */
const cap = (combo) => combo.split('+').map((k) => `<kbd>${k === 'Space' ? 'Espaço' : k}</kbd>`).join('<i>+</i>');
function appTabs(main) {
  if (scope && scope !== 'launcher') return;   /* no painel de um software, as teclas são só as dele */
  const tabs = h(`<div class="seg emenu__apps" role="group">${Object.entries(APP_NAMES).map(([k, n]) => `<button class="chip" type="button" data-app="${k}" aria-pressed="${k === keysApp}">${n}</button>`).join('')}</div>`);
  tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-app]'); if (b) { keysApp = b.dataset.app; capture = null; render(); } });
  main.append(tabs);
}
function atalhos(main) {
  head(main, 'Atalhos', 'Clique numa ação e aperte a tecla nova');
  appTabs(main);
  const map = C.keymap(keysApp), groups = new Map();
  for (const [id, name, , g] of C.ACTIONS[keysApp]) { if (!groups.has(g)) groups.set(g, []); groups.get(g).push([id, name]); }
  const list = h('<div class="emenu__keys"></div>');
  for (const [g, items] of groups) {
    list.append(h(`<p class="emenu__label">${g}</p>`));
    for (const [id, name] of items) {
      const row = h(`<button class="emenu__key" type="button" data-id="${id}"><span>${name}</span><span class="emenu__caps">${capture?.id === id ? `<em>${t('Aperte a tecla…')}</em>` : map[id].map(cap).join('<b>ou</b>')}</span></button>`);
      if (capture?.id === id) row.classList.add('is-capturing');
      row.addEventListener('click', () => { capture = { id }; render(); });
      list.append(row);
    }
  }
  main.append(list);
  const r = h('<button class="link emenu__reset" type="button">Restaurar os atalhos</button>');
  r.addEventListener('click', () => { C.resetKeys(keysApp); render(); }); main.append(r);
}
function takeKey(e) {
  if (e.key === 'Escape') { capture = null; render(); return; }
  const combo = C.comboOf(e); if (!combo) return;
  const others = C.whoUses(keysApp, combo, capture.id);
  C.setKey(keysApp, capture.id, [combo]);
  const id = capture.id; capture = null; render();
  if (others.length) {
    const names = others.map((o) => C.ACTIONS[keysApp].find((a) => a[0] === o)?.[1]).join(', ');
    flash(root.querySelector('.emenu__main'), `${combo}, ${t('também usada por')} ${t(names)}`);
  }
  root.querySelector(`[data-id="${id}"]`)?.focus();
}

/* mapa de teclas: o teclado desenhado, com as teclas que têm atalho acesas */
const ROWS = [
  ['Esc', 'F1', '', '', '', '', '', '', '', '', '', '', ''],
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '+', 'Backspace'],
  ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ç', '\\', 'Enter'],
  ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '?', '↑', 'Delete'],
  ['Ctrl', 'Alt', 'Space', '←', '↓', '→', 'Home', 'End'],
];
function mapa(main) {
  head(main, 'Mapa de teclas', 'Teclas com atalho ficam acesas; passe o mouse para ver o que fazem');
  appTabs(main);
  const map = C.keymap(keysApp), byKey = new Map();
  for (const [id, combos] of Object.entries(map)) for (const c of combos) {
    const k = c.split('+').pop(), name = C.ACTIONS[keysApp].find((a) => a[0] === id)[1];
    if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(`${c}, ${t(name)}`);
  }
  byKey.set('Esc', [opts.escOpens === false ? 'Esc, Tirar a seleção' : 'Esc, Menu']); byKey.set('F1', [opts.escOpens === false ? 'F1, Mapa de teclas' : 'F1, Atalhos']);
  const kb = h('<div class="kb" data-noi18n></div>'), info = h('<p class="kb__info"></p>');
  for (const row of ROWS) {
    const r = h('<div class="kb__row"></div>');
    for (const k of row) {
      if (!k) { r.append(h('<span class="kb__gap"></span>')); continue; }
      const on = byKey.get(k), b = h(`<span class="kb__key${on ? ' is-on' : ''}${k === 'Space' ? ' kb__key--space' : ''}${k.length > 2 && k !== 'Space' ? ' kb__key--wide' : ''}">${k === 'Space' ? 'Espaço' : k}</span>`);
      if (on) { b.addEventListener('pointerenter', () => { info.textContent = on.join(', '); }); }
      r.append(b);
    }
    kb.append(r);
  }
  main.append(kb, info);
  info.textContent = t('Teclas com atalho ficam acesas; passe o mouse para ver o que fazem');
}
function sobre(main) {
  head(main, 'Sobre');
  const box = h('<div class="emenu__about"><p class="emenu__brand">Safelayer Creatives© <span>…</span></p><p>Feita pela <b>Bingzhan Studio®</b>, equipe AUREA Studio, Renato Sousa</p><p>Ferramentas criativas de nível profissional, gratuitas: sem assinatura, sem marca d\'água e sem coletar seus dados.</p></div>');
  fx?.info().then((i) => { box.querySelector('span').textContent = i.version; });
  /* nota de privacidade (LGPD / GDPR): o que o app faz e não faz com os dados de quem usa */
  const priv = h(`<div class="emenu__privacy"><h3>Privacidade</h3>
    <p>Não coletamos nenhum dado seu. Não temos conta, nuvem, anúncios nem telemetria: o que você cria (projetos, mídias, presets e configurações) fica só no seu computador.</p>
    <p>O app só se conecta à internet em dois casos: na busca de atualizações, no GitHub, e na primeira legenda automática, para baixar o modelo de voz do Hugging Face (uma vez só). As duas usam conexão segura (HTTPS) e nenhuma envia nada sobre você ou seus projetos: a fala é ouvida no seu computador. A busca de atualizações pode ser desligada em Atualizações.</p>
    <p>Se um dia tivermos login ou nuvem, vamos avisar antes e pedir a sua permissão.</p></div>`);
  /* créditos: o que é de terceiros no app, com a licença (os textos completos vão junto, ao lado dos arquivos) */
  const cred = h(`<div class="emenu__privacy emenu__credits"><h3>Créditos</h3>
    <p>A Safelayer Creatives© é nossa, com arquitetura própria. Ela também usa ferramentas abertas de terceiros, que agradecemos:</p>
    <ul>
      <li><b>Electron</b> (MIT): a base do app no Windows.</li>
      <li><b>transformers.js</b> (Apache-2.0, Hugging Face) e <b>ONNX Runtime</b> (MIT, Microsoft): rodam a legenda automática e a edição pelo texto no seu computador.</li>
      <li><b>Whisper</b> (MIT, OpenAI), na versão em ONNX da comunidade onnx-community: o modelo de voz.</li>
      <li><b>Three.js</b> (MIT, mrdoob e colaboradores): o 3D do Safelayer Mark.</li>
      <li><b>NLLB-200</b> (CC BY-NC 4.0, Meta), na versão em ONNX do Xenova: o modelo de tradução das legendas.</li>
      <li><b>FilmCraft</b> (MIT ou Apache-2.0): estudamos esse editor aberto e reescrevemos do nosso jeito algumas ideias, como transições, atalhos de corte e a leitura de legendas.</li>
      <li>Fontes <b>Inter</b>, <b>Space Grotesk</b> e <b>Space Mono</b> (SIL Open Font License).</li>
    </ul></div>`);
  /* licença: a GPL-3.0 pede que o app mostre a licença e o aviso de que não há garantia (seção 5d) */
  const lic = h(`<div class="emenu__privacy"><h3>Licença</h3>
    <p>O código é aberto, sob a licença GPL-3.0: você pode usar, estudar, mudar e compartilhar, desde que a sua versão também saia com o código aberto. O app vem sem garantia de nenhum tipo.</p>
    <p>O nome, os logos e a arte não fazem parte da licença: uma versão modificada precisa de nome e visual próprios.</p>
    <p><a href="https://github.com/sfl-creatives/SFL-Creatives">Ver o código-fonte</a> | <a href="https://www.gnu.org/licenses/gpl-3.0.html">Ler a GPL-3.0</a></p></div>`);
  main.append(box, priv, cred, lic);
}
