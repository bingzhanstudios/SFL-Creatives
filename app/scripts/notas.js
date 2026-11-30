// notas.js — antes de gerar os .exe, escreve build/notas.md com as notas da versão atual (web/src/patches.js).
// O electron-builder põe esse texto no latest.yml; o app instalado mostra "o que vem na versão" antes de atualizar.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));
(async () => {
  const { PATCHES } = await import(pathToFileURL(path.join(root, 'web', 'src', 'patches.js')).href);
  const p = PATCHES.find((x) => x.version === version);
  if (!p) { console.error(`escreva as notas da versão ${version} em web/src/patches.js`); process.exit(1); }
  fs.writeFileSync(path.join(root, 'build', 'notas.md'), p.notes.map((n) => `- ${n}`).join('\n') + '\n');
  console.log(`notas da ${version}: ${p.notes.length} itens`);
})();
