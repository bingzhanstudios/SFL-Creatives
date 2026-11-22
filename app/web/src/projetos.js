// projetos.js — os projetos do safelayer imagem, motion e marca, do mesmo jeito que o safelayer vídeo tem os dele:
// ao abrir, a tela de Projetos (buscar, ordenar, grade ou lista, novo, duplicar, excluir); dentro do editor o projeto
// se grava sozinho meio segundo depois de cada mudança, e o ponto "salvo" (o da abertura ou o do Ctrl+S) é o que
// vale no aviso ao sair (sair.js): Não salvar volta o projeto para ele.
// Guardados num banco IndexedDB dentro do app (nada de pasta ou caixa de diálogo do Windows):
//   · projetos: { id, app, name, created, updated, thumb, data (JSON do software), files: [ids] }
//   · arquivos: { id, blob, name, type } (a imagem aberta, as fotos do carrossel…), apontados pelos projetos
// Cada software diz como tirar e devolver o trabalho dele:
//   initProjects({ app, appName, top, snapshot(), apply(data, files), blank(), thumb() })
//   · snapshot(): { data, files: [{ id, blob, name }] } o trabalho de agora;  · apply(data, getFile): abre;
//   · blank(): começa vazio;  · thumb(): miniatura (canvas) para o cartão.
// O software avisa cada mudança com projects.changed() e o Ctrl+S com projects.saveMark().
const DB = 'safelayer-projetos', VER = 1;
let dbp = null;
const db = () => (dbp ??= new Promise((ok, fail) => {
  const r = indexedDB.open(DB, VER);
  r.onupgradeneeded = () => {
    const d = r.result;
    if (!d.objectStoreNames.contains('projetos')) d.createObjectStore('projetos', { keyPath: 'id' }).createIndex('app', 'app');
    if (!d.objectStoreNames.contains('arquivos')) d.createObjectStore('arquivos', { keyPath: 'id' });
  };
  r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
}));
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    let out; const req = fn(s);
    if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => ok(out); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error);
  });
}
const list = (app) => tx('projetos', 'readonly', (s) => s.index('app').getAll(app)).then((r) => (r || []).sort((a, b) => b.updated - a.updated));
const getP = (id) => tx('projetos', 'readonly', (s) => s.get(id));
const putP = (p) => tx('projetos', 'readwrite', (s) => s.put(p));
const getF = (id) => tx('arquivos', 'readonly', (s) => s.get(id));
const putF = (f) => tx('arquivos', 'readwrite', (s) => s.put(f));
/* apaga o projeto e os arquivos que nenhum outro projeto usa */
async function delP(id) {
  const p = await getP(id); if (!p) return;
  await tx('projetos', 'readwrite', (s) => s.delete(id));
  const others = await tx('projetos', 'readonly', (s) => s.getAll());
  const used = new Set(others.flatMap((o) => o.files || []));
  for (const f of p.files || []) if (!used.has(f)) await tx('arquivos', 'readwrite', (s) => s.delete(f));
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtWhen = (t) => { const d = (Date.now() - t) / 1000; return d < 60 ? 'Agora' : d < 3600 ? `Há ${Math.floor(d / 60)} min` : d < 86400 ? `Há ${Math.floor(d / 3600)} h` : new Date(t).toLocaleDateString('pt-BR'); };
const ICON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="m7 15 3.5-3.5 2.5 2.5 2-2 2.5 3"/></svg>';

/* bar: { btn, name, edit, save } os elementos da barra do projeto: Projetos, o nome (clique renomeia) e Salvo/Não salvo */
export function initProjects({ app, appName, top, snapshot, apply, blank, thumb, notice, bar = {}, onState: userState = () => {} }) {
  const onState = (s) => {
    if (bar.name) bar.name.textContent = s.list ? 'Projetos' : s.name;
    if (bar.save) { bar.save.textContent = s.list || !s.open ? '' : s.saving ? 'Salvando…' : s.dirty ? 'Não salvo · Ctrl+S' : 'Salvo'; bar.save.className = `savestate${s.saving ? ' is-saving' : s.dirty ? ' is-unsaved' : ''}`; }
    userState(s);
  };
  const P = { open: null, checkpoint: '', created: 0, timer: 0, discard: false, q: '', sort: 'recentes', view: 'grade', files: new Set() };
  /* a tela de projetos, sobre o editor, logo abaixo da barra de cima */
  const el = document.createElement('main');
  el.className = 'pm pm--over'; el.setAttribute('aria-label', 'Projetos'); el.hidden = true;
  el.innerHTML = `<div class="pm__head">
      <div><h1>Projetos</h1><p>Tudo fica salvo dentro do app, sozinho, a cada mudança</p></div>
      <div class="pm__tools">
        <input class="pm__search" type="search" placeholder="Buscar projeto" aria-label="Buscar projeto" data-pm="q">
        <div class="seg" role="group" aria-label="Ordem"><button class="chip" type="button" data-sort="recentes" aria-pressed="true">Recentes</button><button class="chip" type="button" data-sort="nome" aria-pressed="false">Nome</button></div>
        <div class="seg" role="group" aria-label="Vista"><button class="chip" type="button" data-view="grade" aria-pressed="true">Grade</button><button class="chip" type="button" data-view="lista" aria-pressed="false">Lista</button></div>
      </div>
    </div>
    <div class="pm__grid" data-pm="grid">
      <form class="pmnew" autocomplete="off" data-pm="new">
        <b>Novo projeto</b>
        <input class="text" type="text" maxlength="60" placeholder="Nome do projeto" aria-label="Nome do novo projeto" data-pm="name">
        <button class="btn btn--lime" type="submit">Criar e abrir</button>
      </form>
    </div>`;
  document.body.append(el);
  const q = (k) => el.querySelector(`[data-pm="${k}"]`);
  const place = () => { const t = typeof top === 'function' ? top() : top || 0; el.style.top = `${t}px`; };
  addEventListener('resize', place);

  async function render() {
    const all = await list(app).catch(() => []), term = P.q.trim().toLowerCase();
    const shown = all.filter((p) => !term || p.name.toLowerCase().includes(term));
    if (P.sort === 'nome') shown.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    const grid = q('grid'); grid.classList.toggle('is-list', P.view === 'lista');
    const cards = shown.map((p) => {
      const c = Object.assign(document.createElement('div'), { className: 'pmcard', tabIndex: 0 });
      c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Abrir ${p.name}`);
      c.innerHTML = `<span class="pmcard__thumb" ${/^data:image\//.test(p.thumb || '') ? `style="background-image:url(${esc(p.thumb)})"` : ''}>${p.thumb ? '' : ICON}</span>`
        + `<span class="pmcard__name">${esc(p.name)}</span><span class="pmcard__meta"><span>${fmtWhen(p.updated)}</span></span>`
        + '<span class="pmcard__acts"><button class="chip" type="button" data-act="dup">Duplicar</button><button class="chip chip--danger" type="button" data-act="del">Excluir</button></span>';
      c.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) { openId(p.id); return; }
        e.stopPropagation();
        if (b.dataset.act === 'dup') putP({ ...p, id: crypto.randomUUID(), name: `${p.name} (cópia)`, created: Date.now(), updated: Date.now() }).then(render);
        /* excluir pergunta no próprio cartão: o projeto e os arquivos que só ele usa saem do app, sem desfazer */
        else if (b.dataset.act === 'del') { c.querySelector('.pmcard__acts').innerHTML = '<span class="pmcard__ask">Excluir de vez?</span><button class="chip chip--danger" type="button" data-act="yes">Excluir</button><button class="chip" type="button" data-act="no">Cancelar</button>'; c.classList.add('is-asking'); }
        else if (b.dataset.act === 'yes') delP(p.id).then(render);
        else render();
      });
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === c) openId(p.id); });
      return c;
    });
    grid.replaceChildren(q('new'), ...cards);
    if (!shown.length) grid.append(Object.assign(document.createElement('p'), { className: 'pm__empty', textContent: all.length ? 'Nenhum projeto com esse nome' : 'Nenhum projeto ainda: dê um nome e crie o primeiro' }));
  }
  q('q').addEventListener('input', () => { P.q = q('q').value; render(); });
  q('q').addEventListener('keydown', (e) => e.stopPropagation());
  q('name').addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  el.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => { P.sort = b.dataset.sort; el.querySelectorAll('[data-sort]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); }));
  el.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { P.view = b.dataset.view; el.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); }));
  q('new').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = q('name').value.trim() || `Projeto ${new Date().toLocaleDateString('pt-BR')}`; q('name').value = '';
    await blank();
    P.open = { id: crypto.randomUUID(), name }; P.created = Date.now(); P.files = new Set(); P.discard = false;
    enter(); await saveNow(); mark();
  });

  /* ---------- abrir, entrar, sair do projeto ---------- */
  async function openId(id) {
    const p = await getP(id); if (!p) return;
    await apply(JSON.parse(p.data), async (fid) => (await getF(fid).catch(() => null))?.blob || null);
    P.open = { id: p.id, name: p.name }; P.created = p.created; P.files = new Set(p.files || []); P.discard = false;
    enter(); mark();
  }
  function enter() { el.hidden = true; document.body.classList.remove('pm-on'); onState(api.state()); }
  async function show() {
    if (P.open) { await saveNow(); P.open = null; }
    place(); el.hidden = false; document.body.classList.add('pm-on'); onState(api.state());
    await render(); setTimeout(() => q('name').focus(), 50);
  }

  /* ---------- salvar ---------- */
  function snap() { const s = snapshot(); return { s, key: JSON.stringify(s.data) }; }
  async function saveNow(quiet = false) {
    if (!P.open || P.discard) return false;
    clearTimeout(P.timer);
    const { s, key } = snap();
    for (const f of s.files || []) if (!P.files.has(f.id)) { await putF({ id: f.id, blob: f.blob, name: f.name || '', type: f.blob?.type || '' }); P.files.add(f.id); }
    let th = '';
    try { const cv = thumb(); if (cv && cv.width) { const k = 320 / Math.max(cv.width, cv.height), t = document.createElement('canvas'); t.width = Math.max(1, Math.round(cv.width * k)); t.height = Math.max(1, Math.round(cv.height * k)); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height); th = t.toDataURL('image/jpeg', 0.7); } } catch (e) { /* sem miniatura */ }
    try {
      await putP({ id: P.open.id, app, name: P.open.name, created: P.created || Date.now(), updated: Date.now(), thumb: th, data: key, files: [...P.files] });
      if (!quiet) onState(api.state());
      return true;
    } catch (e) { notice({ title: 'Não deu para salvar o projeto', text: 'Falta espaço no disco?', timeout: 6000 }); return false; }
  }
  function mark() { if (!P.open) return; P.checkpoint = snap().key; P.checkpointName = P.open.name; onState(api.state()); }
  const dirty = () => !!P.open && !!P.checkpoint && snap().key !== P.checkpoint;
  addEventListener('pagehide', () => { saveNow(); });
  addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  const api = {
    show, render,
    get open() { return !!P.open; },
    get name() { return P.open?.name || ''; },
    rename(n) { if (!P.open || !n.trim()) return; P.open.name = n.trim(); api.changed(); },
    /* cada mudança: grava sozinho meio segundo depois (proteção contra queda); o ponto salvo não muda */
    changed() { if (!P.open) return; onState({ ...api.state(), saving: true }); clearTimeout(P.timer); P.timer = setTimeout(saveNow, 500); },
    saveMark: () => saveNow().then((ok) => { if (ok) mark(); return ok; }),
    dirty,
    state: () => ({ open: !!P.open, name: P.open?.name || '', dirty: dirty(), list: !el.hidden }),
    /* o aviso ao sair (sair.js): Não salvar volta o projeto gravado ao ponto salvo */
    async discard() {
      clearTimeout(P.timer); P.discard = true;
      if (!P.open || !P.checkpoint) return;
      const p = await getP(P.open.id); if (!p) return;
      await putP({ ...p, name: P.checkpointName || p.name, data: P.checkpoint, updated: Date.now() });
    },
    /* o trabalho que já estava aberto antes de existir projeto vira o primeiro, uma vez só */
    async adopt(name) {
      try { if (localStorage.getItem(`effects:projetos:${app}`)) return false; localStorage.setItem(`effects:projetos:${app}`, '1'); } catch (e) { return false; }
      if ((await list(app).catch(() => [])).length) return false;
      P.open = { id: crypto.randomUUID(), name }; P.created = Date.now(); P.files = new Set(); P.discard = false;
      await saveNow(true); P.open = null; return true;   /* quieto: não é um projeto aberto na tela */
    },
  };
  /* a barra: Projetos volta à lista; clique no nome renomeia */
  bar.btn?.addEventListener('click', () => show());
  bar.name?.addEventListener('click', () => {
    if (!P.open || !bar.edit) return;
    bar.edit.value = P.open.name; bar.edit.hidden = false; bar.name.hidden = true; bar.edit.focus(); bar.edit.select();
  });
  const endRename = (ok) => { if (!bar.edit || bar.edit.hidden) return; bar.edit.hidden = true; bar.name.hidden = false; if (ok) api.rename(bar.edit.value); onState(api.state()); };
  bar.edit?.addEventListener('keydown', (e) => { if (e.key === 'Enter') endRename(true); if (e.key === 'Escape') endRename(false); e.stopPropagation(); });
  bar.edit?.addEventListener('blur', () => endRename(true));
  return api;
}
