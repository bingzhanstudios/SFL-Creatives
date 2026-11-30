// notas-release.js — monta o texto de uma release no repositório público, no modelo das releases do
// microsoft/terminal: destaques, Novidades e Correções separadas, o aviso de como a atualização chega,
// "Qual arquivo eu baixo?" feito a partir dos arquivos que a release tem de verdade, e o Full Changelog no rodapé.
// Usado pelo publicar.js (release nova) e pelo refazer-releases.js (as antigas).

/* correção é a nota que começa contando o conserto; o resto é novidade */
const FIX = /^(Corrigimos|Consertamos|Arrumamos|Correção:)/;

/* o que cada arquivo é, para a tabela; a ordem da tabela segue esta lista */
const KINDS = [
  [/^safelayer-editor-instalador\.exe$/, (novo) => (novo ? '**Recomendado** para Windows 10 e 11. O instalador da versão mais nova, com nome fixo: o link dele nunca muda. Instala e se atualiza sozinho' : 'O mesmo instalador desta versão, com nome fixo (é o que o link "baixar a versão mais nova" usava quando esta era a mais nova)')],
  [/-instalador\.exe$/, () => 'Windows 10 e 11: o instalador desta versão. Instala e se atualiza sozinho'],
  [/-portatil\.exe$/, () => 'Windows 10 e 11, para rodar sem instalar (pendrive, computador sem permissão). **Não se atualiza sozinho:** avisa quando sai versão nova'],
  [/\.AppImage$/, () => 'Linux, qualquer distribuição: dê permissão de execução e abra. Se atualiza sozinho'],
  [/\.deb$/, () => 'Linux (Debian, Ubuntu e derivados)'],
  [/^abertura-.*\.(png|webp|jpg)$/, () => 'A imagem desta release (não é para instalar)'],
  [/(\.blockmap|^latest(-linux)?\.yml)$/, () => 'Usado pelo app para se atualizar. Não precisa baixar'],
];

/* maisNova: esta release é (ou vai ser) a mais nova; muda só a descrição do instalador de nome fixo */
export function corpo({ repo, version, notes, destaque, conhecidos = [], prev, assets = [], topo = [], maisNova = true }) {
  const novidades = notes.filter((n) => !FIX.test(n)), correcoes = notes.filter((n) => FIX.test(n));
  const lista = (xs) => xs.map((n) => `* ${n}`).join('\n');
  const out = [];
  if (topo.length) out.push(topo.join('\n'));
  if (destaque) out.push(destaque);
  if (novidades.length) out.push(`## Novidades\n\n${lista(novidades)}`);
  if (correcoes.length) out.push(`## Correções\n\n${lista(correcoes)}`);
  if (conhecidos.length) out.push(`## Problemas conhecidos\n\n${lista(conhecidos)}`);
  out.push('> [!NOTE]\n> Quem usa o **instalador** não precisa baixar nada: o app procura atualização ao abrir e a cada 6 horas, baixa em segundo plano e avisa quando está pronta. A versão **portátil** só avisa e leva você para esta página.');
  /* agrupa os arquivos pelo tipo (o .blockmap e o latest.yml numa linha só) */
  const rows = [];
  for (const [re, desc] of KINDS) {
    const names = assets.filter((a) => re.test(a) && !rows.some((r) => r.names.includes(a)));
    if (names.length) rows.push({ names, desc: desc(maisNova) });
  }
  if (rows.length) out.push(`### Qual arquivo eu baixo?\n\n| Arquivo | Para quê |\n|---|---|\n${rows.map((r) => `| ${r.names.map((n) => `\`${n}\``).join('<br>')} | ${r.desc} |`).join('\n')}\n\nComo instalar, requisitos e perguntas frequentes: [README](https://github.com/${repo}#instalar-e-rodar).`);
  out.push('---');
  if (prev && prev !== `v${version}`) out.push(`**Full Changelog**: https://github.com/${repo}/compare/${prev}...v${version}`);
  return out.join('\n\n');
}
