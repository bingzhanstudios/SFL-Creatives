// modelos.js — onde ficam os modelos de voz baixados (legenda automática): um banco IndexedDB próprio,
// "safelayer-modelos", com cada arquivo do modelo pelo endereço de onde veio. O Cache API do navegador não
// funciona no protocolo app:// do app, por isso o transformers.js usa este cache (env.customCache, ouvir.js).
// Serve no Worker e na página.
const DB_NAME = 'safelayer-modelos', STORE = 'arquivos';
let db = null;
function open() {
  return (db ??= new Promise((ok, no) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
}
async function run(mode, fn) {
  const d = await open();
  return new Promise((ok, no) => {
    const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(q.result);
    t.onerror = () => no(t.error);
  });
}
const keyOf = (k) => (typeof k === 'string' ? k : k.url);

/* o formato que o transformers.js espera de um cache: match e put */
export const modelCache = {
  async match(k) {
    const b = await run('readonly', (s) => s.get(keyOf(k))).catch(() => null);
    return b ? new Response(b, { headers: { 'content-length': String(b.size) } }) : undefined;
  },
  async put(k, res) { const b = await res.blob(); await run('readwrite', (s) => s.put(b, keyOf(k))); },
};
/* o modelo já está no computador? (basta o decodificador, o maior arquivo, que é o último a chegar) */
export async function hasModel(repo) {
  const keys = await run('readonly', (s) => s.getAllKeys()).catch(() => []);
  return keys.some((k) => k.includes(repo) && k.includes('decoder_model_merged'));
}
