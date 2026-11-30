// fontes.js: monta o catálogo do Google Fonts que vai dentro do app (web/assets/fontes-google.json).
// Só a lista (nome, categoria, pesos, itálico), uns 60 KB: os arquivos de cada fonte baixam na primeira vez que
// alguém escolhe a fonte (main.js, fonts:get) e ficam no computador. Ficam de fora as famílias que não são de
// código aberto, as "fontes de marca" do Google, as sem alfabeto latino, as coloridas (emoji) e as Noto de outros
// alfabetos. Todas as que ficam são OFL, Apache 2.0 ou UFL: dá para distribuir junto de um app de código aberto.
// Uso: node scripts/fontes.js   (rodar de vez em quando, para entrar fonte nova; o arquivo vai no commit)
const fs = require('node:fs');
const path = require('node:path');

const CATS = { 'Sans Serif': 's', Serif: 'r', Display: 'd', Handwriting: 'h', Monospace: 'm' };
(async () => {
  const txt = (await (await fetch('https://fonts.google.com/metadata/fonts')).text()).replace(/^\)\]\}'\n?/, '');
  const all = JSON.parse(txt).familyMetadataList;
  const ok = all.filter((a) => a.isOpenSource !== false && !a.isBrandFont && a.subsets.includes('latin') && CATS[a.category]
    && (!a.isNoto || /^Noto (Sans|Serif)( Mono| Display)?$/.test(a.family)) && !(a.colorCapabilities || []).length);
  ok.sort((a, b) => a.popularity - b.popularity);
  /* cada família: [nome, categoria, pesos retos ("400,700"), pesos itálicos] — a ordem é a da popularidade */
  const list = ok.map((a) => {
    const up = Object.keys(a.fonts).filter((k) => !k.endsWith('i')).map(Number).sort((x, y) => x - y);
    const it = Object.keys(a.fonts).filter((k) => k.endsWith('i')).map((k) => parseInt(k, 10)).sort((x, y) => x - y);
    return [a.family, CATS[a.category], up.join(','), it.join(',')];
  });
  const out = path.join(__dirname, '..', 'web', 'assets', 'fontes-google.json');
  fs.writeFileSync(out, JSON.stringify({ gerado: new Date().toISOString().slice(0, 10), familias: list }));
  console.log(`${list.length} famílias em ${path.relative(process.cwd(), out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
})();
