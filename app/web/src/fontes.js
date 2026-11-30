// fontes.js: as fontes que os textos podem usar. Três grupos: as da Safelayer (vêm no app), as do Windows e o
// catálogo do Google Fonts (assets/fontes-google.json, ~1.600 famílias livres). As do Google baixam na primeira vez
// que alguém escolhe (main.js, fonts:get), ficam no computador e são registradas aqui com a FontFace, para valerem
// na prévia e na exportação. Quem desenha texto escuta onFont() para redesenhar quando uma fonte termina de chegar.
export const OWN = ['Inter', 'Space Grotesk', 'Space Mono'];
export const SYSTEM = ['Arial', 'Georgia', 'Impact', 'Times New Roman', 'Courier New', 'Trebuchet MS', 'Verdana', 'Segoe UI', 'Comic Sans MS'];
export const CATS = [['', 'Todas'], ['s', 'Sem serifa'], ['r', 'Com serifa'], ['d', 'Display'], ['h', 'Manuscrita'], ['m', 'Mono']];

let catalog = null;
const loaded = new Set([...OWN, ...SYSTEM]), pending = new Map(), subs = new Set();

/* o catálogo: [{ family, cat, up: [pesos], it: [pesos itálicos], rank }] na ordem da popularidade */
export async function catalogFonts() {
  if (catalog) return catalog;
  try {
    const j = await (await fetch(new URL('../assets/fontes-google.json', import.meta.url))).json();
    const own = new Set(OWN);
    catalog = j.familias.filter((f) => !own.has(f[0])).map(([family, cat, up, it], rank) => ({ family, cat, rank, up: up ? up.split(',').map(Number) : [], it: it ? it.split(',').map(Number) : [] }));
  } catch (e) { catalog = []; }
  return catalog;
}
export const isLoaded = (family) => loaded.has(family);
export const isGoogle = (family) => !OWN.includes(family) && !SYSTEM.includes(family);
export function onFont(fn) { subs.add(fn); return () => subs.delete(fn); }

/* garante a fonte: se é do Google e ainda não está aqui, baixa (ou lê do computador) e registra. Devolve true se
   ficou pronta; false sem o app de computador ou sem internet na primeira vez */
export function ensureFont(family) {
  if (!family || loaded.has(family)) return Promise.resolve(true);
  if (pending.has(family)) return pending.get(family);
  const job = (async () => {
    const api = window.effectsApp?.fonts; if (!api) return false;
    const info = (await catalogFonts()).find((f) => f.family === family);
    const r = await api.get(family, info?.up || [], info?.it || []);
    if (!r?.ok) return false;
    for (const f of r.faces) {
      const face = new FontFace(family, f.data, { weight: f.weight, style: f.style, ...(f.range ? { unicodeRange: f.range } : {}) });
      await face.load(); document.fonts.add(face);
    }
    loaded.add(family);
    for (const fn of subs) fn(family);
    return true;
  })().finally(() => pending.delete(family));
  pending.set(family, job);
  return job;
}
/* ao abrir o app: as que já estão no computador ficam prontas sem esperar ninguém escolher */
export async function loadHaveFonts() {
  const have = (await window.effectsApp?.fonts?.have?.()) || [];
  await Promise.all(have.map((f) => ensureFont(f).catch(() => false)));
}
