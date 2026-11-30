// publicar.js — lança um patch: cria a release da versão atual no repositório público de atualizações
// (bingzhanstudios/effects-dae-atualizacoes) com o instalador, o portátil, o .blockmap e o latest.yml.
// Vai também uma cópia do instalador com nome fixo (safelayer-editor-instalador.exe): assim o link
// …/releases/latest/download/safelayer-editor-instalador.exe sempre baixa a versão mais nova, para mandar a quem
// ainda não tem o app sem passar pela página do GitHub.
// O app instalado lê o latest.yml dali e se atualiza; as notas vêm de web/src/patches.js.
// Uso: npm run dist && npm run publicar   (precisa do GitHub CLI, gh, logado numa conta com acesso ao repositório)
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const REPO = 'bingzhanstudios/effects-dae-atualizacoes';
const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));
const dist = path.join(root, 'dist');
const files = [`sfl-creatives-${version}-windows-10-e-11-instalador.exe`, `sfl-creatives-${version}-windows-10-e-11-instalador.exe.blockmap`, `sfl-creatives-${version}-windows-10-e-11-portatil.exe`, 'latest.yml'].map((f) => path.join(dist, f));
/* Linux (npm run dist:linux): vai junto só se foi gerado; o AppImage se atualiza pelo latest-linux.yml */
const linux = [`sfl-creatives-${version}-linux.AppImage`, `sfl-creatives-${version}-linux-ubuntu-e-debian.deb`, 'latest-linux.yml'].map((f) => path.join(dist, f));

(async () => {
  const missing = files.filter((f) => !fs.existsSync(f));
  if (missing.length) { console.error(`faltam arquivos (rode npm run dist):\n${missing.join('\n')}`); process.exit(1); }
  const yml = fs.readFileSync(path.join(dist, 'latest.yml'), 'utf8');
  if (!yml.includes(`version: ${version}`)) { console.error(`o latest.yml não é da versão ${version}: rode npm run dist de novo`); process.exit(1); }
  const linuxYml = path.join(dist, 'latest-linux.yml');
  if (fs.existsSync(linuxYml)) {
    if (!fs.readFileSync(linuxYml, 'utf8').includes(`version: ${version}`)) { console.error(`o latest-linux.yml não é da versão ${version}: rode npm run dist:linux de novo`); process.exit(1); }
    files.push(...linux.filter((f) => fs.existsSync(f)));
  }
  /* a cópia de nome fixo do instalador (o link que não muda) */
  const fixed = path.join(dist, 'safelayer-editor-instalador.exe');
  fs.copyFileSync(files[0], fixed); files.push(fixed);
  /* o pacote de IA (não vai no instalador): sobe uma vez por versão do transformers.js, numa release própria que
     nunca é a "mais nova" (o app procura atualização em releases/latest) */
  const IA = JSON.parse(fs.readFileSync(path.join(root, 'ia.json'), 'utf8'));
  let iaExists = true;
  try { execFileSync('gh', ['release', 'view', IA.tag, '--repo', REPO, '--json', 'tagName'], { stdio: 'ignore' }); } catch (e) { iaExists = false; }
  if (!iaExists) {
    const iaFiles = IA.files.map((f) => path.join(root, 'web', 'vendor', 'transformers', f.name));
    execFileSync('gh', ['release', 'create', IA.tag, ...iaFiles, '--repo', REPO, '--title', `Pacote de IA ${IA.version}`, '--latest=false',
      '--notes', `O pacote de IA da Safelayer Creatives© (transformers.js ${IA.version} e o motor WebAssembly do ONNX Runtime, licença MIT e Apache 2.0). O app baixa sozinho na primeira vez que alguém usa a legenda automática, a tradução ou o Remover fundo, e confere cada arquivo antes de usar. Não é para baixar à mão.`], { stdio: 'inherit' });
  }
  const { PATCHES } = await import(pathToFileURL(path.join(root, 'web', 'src', 'patches.js')).href);
  const p = PATCHES.find((x) => x.version === version);
  if (!p) { console.error(`escreva as notas da versão ${version} em web/src/patches.js antes de publicar`); process.exit(1); }
  /* título "SFL Creatives X.Y.Z" (SFL: a abreviação de Safelayer) (o modelo da v1.0.45) e o Full Changelog contra a versão anterior */
  /* a versão anterior do app (as releases do pacote de IA ficam de fora) */
  /* pelo número da versão (a maior abaixo desta), não pela data: uma release refeita depois não confunde */
  const num = (t) => t.slice(1).split('.').map(Number), lt = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  const tags = JSON.parse(execFileSync('gh', ['release', 'list', '--repo', REPO, '--limit', '100', '--json', 'tagName'], { encoding: 'utf8' })).map((x) => x.tagName).filter((t) => /^v\d+\.\d+\.\d+$/.test(t) && lt(num(t), num(`v${version}`)));
  const prev = tags.sort((a, b) => (lt(num(a), num(b)) ? 1 : -1))[0] || '';
  /* o texto da release no modelo do microsoft/terminal (notas-release.js): Novidades e Correções separadas, como a
     atualização chega e a tabela "Qual arquivo eu baixo?" com os arquivos que sobem agora */
  const { corpo } = await import(pathToFileURL(path.join(__dirname, 'notas-release.js')).href);
  const notes = corpo({ repo: REPO, version, notes: p.notes, destaque: p.destaque, conhecidos: p.conhecidos, prev, assets: files.map((f) => path.basename(f)) });
  /* em três passos, para um envio que trava não estragar nada: (1) a release nasce em rascunho, vazia (o gh apaga
     sozinho a release que ele mesmo criou com arquivos se um envio falhar: em 22/11/2026 isso apagou a 1.0.55 já
     publicada); (2) cada arquivo sobe sozinho, com até 3 tentativas de 15 min, e o tamanho no GitHub é conferido;
     (3) só com tudo conferido o rascunho vira a release mais nova. Até lá o app instalado continua na anterior */
  const tag = `v${version}`;
  let exists = true;
  try { execFileSync('gh', ['release', 'view', tag, '--repo', REPO, '--json', 'tagName'], { stdio: 'ignore' }); } catch (e) { exists = false; }
  if (!exists) execFileSync('gh', ['release', 'create', tag, '--repo', REPO, '--draft', '--title', `SFL Creatives ${version}`, '--notes', notes], { stdio: 'inherit' });
  const remote = () => Object.fromEntries(JSON.parse(execFileSync('gh', ['release', 'view', tag, '--repo', REPO, '--json', 'assets'], { encoding: 'utf8' })).assets.map((x) => [x.name, x.size]));
  for (const f of files) {
    const name = path.basename(f), size = fs.statSync(f).size;
    for (let tent = 1; remote()[name] !== size; tent++) {
      if (tent > 3) { console.error(`não deu para enviar ${name} (3 tentativas): a release ${tag} ficou em rascunho; rode npm run publicar de novo`); process.exit(1); }
      console.log(`enviando ${name} (${(size / 1e6).toFixed(1)} MB), tentativa ${tent}…`);
      try { execFileSync('gh', ['release', 'upload', tag, f, '--repo', REPO, '--clobber'], { stdio: 'inherit', timeout: 15 * 60 * 1000 }); } catch (e) { console.error(`  falhou: ${e.message.split('\n')[0]}`); }
    }
  }
  execFileSync('gh', ['release', 'edit', tag, '--repo', REPO, '--draft=false', '--latest'], { stdio: 'inherit' });
  console.log(`\npublicado: https://github.com/${REPO}/releases/tag/v${version}`);
  console.log(`instalador (link fixo, sempre a versão mais nova): https://github.com/${REPO}/releases/latest/download/safelayer-editor-instalador.exe`);
})();
