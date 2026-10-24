// publicar.js — lança um patch: cria a release da versão atual no repositório público de atualizações
// (myangdae/effects-dae-atualizacoes) com o instalador, o portátil, o .blockmap e o latest.yml.
// O app instalado lê o latest.yml dali e se atualiza; as notas vêm de web/src/patches.js.
// Uso: npm run dist && npm run publicar   (precisa do GitHub CLI, gh, logado numa conta com acesso ao repositório)
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const REPO = 'myangdae/effects-dae-atualizacoes';
const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));
const dist = path.join(root, 'dist');
const files = [`safelayer-editor-${version}-instalador.exe`, `safelayer-editor-${version}-instalador.exe.blockmap`, `safelayer-editor-${version}-portatil.exe`, 'latest.yml'].map((f) => path.join(dist, f));

(async () => {
  const missing = files.filter((f) => !fs.existsSync(f));
  if (missing.length) { console.error(`faltam arquivos (rode npm run dist):\n${missing.join('\n')}`); process.exit(1); }
  const yml = fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8');
  if (!yml.includes(`version: ${version}`)) { console.error(`o latest.yml não é da versão ${version}: rode npm run dist de novo`); process.exit(1); }
  const { PATCHES } = await import(pathToFileURL(path.join(root, 'web', 'src', 'patches.js')).href);
  const p = PATCHES.find((x) => x.version === version);
  if (!p) { console.error(`escreva as notas da versão ${version} em web/src/patches.js antes de publicar`); process.exit(1); }
  const notes = `${p.notes.map((n) => `- ${n}`).join('\n')}\n\n**Instalador:** se atualiza sozinho. **Portátil:** baixe e troque o arquivo.`;
  execFileSync('gh', ['release', 'create', `v${version}`, ...files, '--repo', REPO, '--title', `safelayer editor ${version}`, '--notes', notes, '--latest'], { stdio: 'inherit' });
  console.log(`\npublicado: https://github.com/${REPO}/releases/tag/v${version}`);
})();
