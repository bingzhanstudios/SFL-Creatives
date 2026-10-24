// banco.js — onde ficam os projetos do safelayer vídeo: um banco IndexedDB dentro do app (nada de pasta ou
// caixa de diálogo do Windows). Duas gavetas:
//   · projetos: { id, name, created, updated, format, dur, thumb, data (o projeto em JSON), media: [ids] }
//   · midias:   { id, blob (o arquivo importado), name, kind, duration, w, h, thumb, peaks }
// A mídia é guardada uma vez, na importação; o projeto só aponta para ela. `media` do projeto lista tudo o que
// já entrou nele (mesmo o que o desfazer tirou), para saber o que apagar junto com o projeto.
const DB = 'effects-video', VER = 1;
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((ok, fail) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('projetos')) d.createObjectStore('projetos', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('midias')) d.createObjectStore('midias', { keyPath: 'id' });
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    let out; const req = fn(s);
    if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => ok(out); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error);
  });
}

export const putMedia = (m) => tx('midias', 'readwrite', (s) => s.put(m));
export const getMedia = (id) => tx('midias', 'readonly', (s) => s.get(id));
export const putProject = (pr) => tx('projetos', 'readwrite', (s) => s.put(pr));
export const getProject = (id) => tx('projetos', 'readonly', (s) => s.get(id));
/* lista sem o JSON do projeto (só o que o gerenciador mostra), do mais recente para o mais antigo */
export async function listProjects() {
  const all = await tx('projetos', 'readonly', (s) => s.getAll());
  return (all || []).map(({ data, ...meta }) => meta).sort((a, b) => b.updated - a.updated);
}
/* apaga o projeto e as mídias que nenhum outro projeto usa */
export async function deleteProject(id) {
  const pr = await getProject(id); if (!pr) return;
  const others = (await tx('projetos', 'readonly', (s) => s.getAll())).filter((o) => o.id !== id);
  const used = new Set(others.flatMap((o) => o.media || []));
  await tx('projetos', 'readwrite', (s) => s.delete(id));
  for (const m of pr.media || []) if (!used.has(m)) await tx('midias', 'readwrite', (s) => s.delete(m));
}
/* duplicar: mesmo conteúdo, mídias compartilhadas */
export async function duplicateProject(id, name) {
  const pr = await getProject(id); if (!pr) return null;
  const now = Date.now(), nid = crypto.randomUUID(), data = JSON.parse(pr.data);
  data.id = nid; data.name = name;
  await putProject({ ...pr, id: nid, name, created: now, updated: now, data: JSON.stringify(data) });
  return nid;
}
