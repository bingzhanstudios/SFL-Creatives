// main.js: o app de computador (Electron). Ao abrir: a tela de abertura (splash.html), depois o launcher
// (launcher.html), de onde se abrem os quatro softwares: Safelayer Stroke, vídeo, motion e marca. Cada um é
// o editor numa janela própria (index.html?app=… para imagem e motion; video.html, a linha do tempo, para o vídeo); dá para ter os três abertos. Fechando
// todos, o launcher volta; fechando o launcher, o app sai.
// Os arquivos vêm de um protocolo próprio, app://effects/…, e não de file://: módulos ES (o editor é feito
// deles) não carregam de file://, e assim o localStorage também fica num endereço fixo.
//   - no desenvolvimento (npm start), lê de app/web; no .exe, o electron-builder copia app/web para resources/web.
// Segurança: sem Node na página (contextIsolation, sandbox); a página só fala com o app pelo preload.js.
// Patches: busca atualização (electron-updater, servidor genérico) e avisa todas as janelas.
// Safelayer Creatives©, a marca própria do projeto: software da Bingzhan Studio®, feito pela equipe AUREA Studio. Gratuito, sem assinatura, mantido por doações e sem coletar dados.
const { app, BrowserWindow, protocol, net, shell, Menu, ipcMain, Notification, session, screen, dialog, Tray, nativeImage } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pkg = require('./package.json');

const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, 'web');
/* endereço das atualizações: variável de ambiente (para testes) ou package.json → atualizacoes.url; vazio = desligado */
const FEED = (process.env.EFFECTS_UPDATE_URL || pkg.atualizacoes?.url || '').replace(/\/+$/, '');
/* a versão portátil não se instala sozinha: avisa e manda para o download */
const PORTABLE = !!process.env.PORTABLE_EXECUTABLE_DIR;
/* Mac: versão de teste, sem assinatura da Apple; o macOS não deixa um app sem assinatura se atualizar sozinho, então
   ele só avisa da versão nova (como o portátil) e leva para a página da release */
const MAC = process.platform === 'darwin';
const ICON = path.join(__dirname, 'build', 'icon.png');
const APPS = { imagem: 'Safelayer Stroke', video: 'Safelayer Cut', motion: 'Safelayer Motion', marca: 'Safelayer Mark' };
/* os softwares no ar. Em 30/11/2026 decidimos focar só no Safelayer Cut: o Stroke, o Motion e o Mark saíram do ar
   (o código deles continua aqui). Para voltarem, é só pôr os nomes de volta nesta lista (e na de web/src/config.js) */
const DISPONIVEIS = new Set(['video']);
/* os nomes de antes de 30/11/2026: os atalhos com esses nomes saem, e quem tinha um na área de trabalho ganha o novo */
const OLD_APPS = { imagem: 'safelayer imagem', video: 'safelayer vídeo', motion: 'safelayer motion', marca: 'safelayer marca' };
/* um atalho por software (menu Iniciar e área de trabalho) abre direto nele: --app=video. O motor é um só para os
   quatro (é ele que pesa); assim cada software parece um app à parte sem quatro cópias do Chromium no computador */
const appArg = (argv) => { const a = (argv || []).find((x) => x.startsWith('--app=')); const k = a && a.slice(6); return APPS[k] ? k : null; };

/* ---------- o pacote de IA (transformers.js e o motor WebAssembly, 27,5 MB) ----------
   Não vem no instalador: baixa na primeira vez que alguém usa legenda, tradução ou Remover fundo, da release
   "pacote-ia-<versão>" do repositório de atualizações, para a pasta de dados. ia.json (no asar) diz o sha256 de cada
   arquivo: o que não bater é apagado e não é usado. No desenvolvimento (npm start) os arquivos estão em web/vendor */
let IA = null; try { IA = require('./ia.json'); } catch (e) { /* sem a lista: o pacote só vale se estiver em web/vendor */ }
const IA_REPO = 'sfl-creatives/atualizacoes';
const iaDir = () => path.join(app.getPath('userData'), 'pacotes', 'ia', IA?.version || '0');
const iaLocal = (name) => path.join(WEB, 'vendor', 'transformers', name);
function iaReady() {
  const fs = require('node:fs');
  if (!IA) return fs.existsSync(iaLocal('transformers.min.js'));
  return IA.files.every((f) => fs.existsSync(iaLocal(f.name)) || (fs.existsSync(path.join(iaDir(), f.name)) && fs.statSync(path.join(iaDir(), f.name)).size === f.size));
}
let iaJob = null;
async function iaDownload(wc) {
  if (iaReady()) return { ok: true };
  if (!IA) return { ok: false, error: 'O pacote de IA não está disponível nesta versão' };
  if (iaJob) return iaJob.promise;
  const fs = require('node:fs'), crypto = require('node:crypto');
  const job = iaJob = { abort: new AbortController() };
  job.promise = (async () => {
    const dir = iaDir(); fs.mkdirSync(dir, { recursive: true });
    const total = IA.files.reduce((a, f) => a + f.size, 0); let done = 0;
    try {
      for (const f of IA.files) {
        const dst = path.join(dir, f.name);
        if (fs.existsSync(iaLocal(f.name)) || (fs.existsSync(dst) && fs.statSync(dst).size === f.size)) { done += f.size; continue; }
        const base = process.env.EFFECTS_IA_URL || `https://github.com/${IA_REPO}/releases/download/${IA.tag}`;   /* a variável é só para os testes */
        const res = await net.fetch(`${base}/${f.name}`, { signal: job.abort.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const hash = crypto.createHash('sha256'), tmp = `${dst}.baixando`, out = fs.createWriteStream(tmp), rd = res.body.getReader();
        let last = 0;
        for (;;) {
          const { done: end, value } = await rd.read(); if (end) break;
          hash.update(value); done += value.length;
          if (!out.write(value)) await new Promise((r) => out.once('drain', r));
          const now = Date.now(); if (now - last > 120) { last = now; if (!wc.isDestroyed()) wc.send('ia:progresso', { loaded: done, total }); }
        }
        await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
        if (hash.digest('hex') !== f.sha256) { fs.rmSync(tmp, { force: true }); throw new Error('o arquivo baixado não confere (sha256)'); }
        fs.renameSync(tmp, dst);
      }
      if (!wc.isDestroyed()) wc.send('ia:progresso', { loaded: total, total });
      return { ok: true };
    } catch (e) {
      return { ok: false, cancelled: job.abort.signal.aborted, error: String(e?.message || e) };
    } finally { iaJob = null; }
  })();
  return job.promise;
}
/* ---------- fontes do Google Fonts, sob demanda ----------
   A lista vem no app (web/assets/fontes-google.json). Quando alguém escolhe uma fonte, ela baixa daqui (a página
   não fala com a internet: a política de segurança dela não deixa) só nos alfabetos latino e latino estendido e nos
   pesos que o editor usa, e fica em <dados>/fontes/<família>/. Depois funciona sem internet, inclusive ao exportar */
const fontsDir = () => path.join(app.getPath('userData'), 'fontes');
const fontSlug = (f) => String(f).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FONT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';   /* sem um navegador moderno, o Google não manda woff2 */
const fontsBusy = new Map();
/* os pesos mais perto de Normal (400), Médio (600) e Forte (800) que a família tem */
const nearest = (have, want) => [...new Set(want.map((w) => have.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a))))].sort((a, b) => a - b);
async function fontGet(family, up, it) {
  const fs = require('node:fs'), dir = path.join(fontsDir(), fontSlug(family)), man = path.join(dir, 'fontes.json');
  if (!fs.existsSync(man)) {
    const U = nearest(up.length ? up : [400], [400, 600, 800]), I = it.length ? nearest(it, [400, 800]) : [];
    const spec = up.length > 1 || it.length ? `:ital,wght@${[...U.map((w) => `0,${w}`), ...I.map((w) => `1,${w}`)].join(';')}` : '';
    const css = await (await net.fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}${spec}&display=swap`, { headers: { 'User-Agent': FONT_UA } })).text();
    const faces = [], seen = new Set();
    for (const m of css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)) {
      if (!['latin', 'latin-ext'].includes(m[1])) continue;
      const b = m[2], url = b.match(/url\((https:[^)]+\.woff2)\)/)?.[1]; if (!url) continue;
      const face = { style: b.match(/font-style:\s*(\w+)/)?.[1] || 'normal', weight: b.match(/font-weight:\s*([\d ]+)/)?.[1].trim() || '400', range: b.match(/unicode-range:\s*([^;]+)/)?.[1].trim() || '', url };
      const k = `${face.style}|${face.weight}|${face.range}`; if (seen.has(k)) continue; seen.add(k); faces.push(face);
    }
    if (!faces.length) throw new Error('a fonte não veio do Google Fonts');
    fs.mkdirSync(dir, { recursive: true });
    const files = new Map();
    for (const f of faces) {
      if (!files.has(f.url)) {
        const buf = Buffer.from(await (await net.fetch(f.url, { headers: { 'User-Agent': FONT_UA } })).arrayBuffer());
        if (buf.length < 100 || buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('arquivo de fonte inválido');
        const name = `${files.size}.woff2`; fs.writeFileSync(path.join(dir, name), buf); files.set(f.url, name);
      }
      f.file = files.get(f.url); delete f.url;
    }
    fs.writeFileSync(man, JSON.stringify({ family, faces }));
  }
  const { faces } = JSON.parse(fs.readFileSync(man, 'utf8'));
  return faces.map((f) => ({ ...f, data: fs.readFileSync(path.join(dir, f.file)) }));
}
ipcMain.handle('fonts:get', async (_e, family, up = [], it = []) => {
  if (typeof family !== 'string' || !family || family.length > 80) return { ok: false, error: 'nome inválido' };
  try {
    if (!fontsBusy.has(family)) fontsBusy.set(family, fontGet(family, up.map(Number).filter(Boolean), it.map(Number).filter(Boolean)).finally(() => fontsBusy.delete(family)));
    return { ok: true, faces: await fontsBusy.get(family) };
  } catch (e) { return { ok: false, error: String(e?.message || e) }; }
});
/* as famílias que já estão no computador */
ipcMain.handle('fonts:have', () => {
  const fs = require('node:fs'), d = fontsDir(); if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).map((s) => { try { return JSON.parse(fs.readFileSync(path.join(d, s, 'fontes.json'), 'utf8')).family; } catch (e) { return null; } }).filter(Boolean);
});
ipcMain.handle('ia:status', () => ({ ready: iaReady(), size: IA ? IA.files.reduce((a, f) => a + f.size, 0) : 0 }));
ipcMain.handle('ia:baixar', (e) => iaDownload(e.sender));
ipcMain.on('ia:cancelar', () => { iaJob?.abort.abort(); });

/* app:// se comporta como https (módulos, localStorage, fetch) */
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/* perfil separado (testes): outra pasta de dados, sem disputar a trava nem os projetos do app de verdade */
if (process.env.EFFECTS_PERFIL) app.setPath('userData', process.env.EFFECTS_PERFIL);
/* o app se chamava "effects dae": os dados (projetos, configurações) continuam na pasta desse nome */
else app.setPath('userData', path.join(app.getPath('appData'), 'effects dae'));

/* configurações que valem antes de abrir janela (as outras ficam nas páginas, web/src/config.js) */
const CONFIG = () => path.join(app.getPath('userData'), 'config.json');
let conf = { start: 'launcher', splash: true, updates: { auto: true } };
try { conf = { ...conf, ...JSON.parse(require('node:fs').readFileSync(CONFIG(), 'utf8')) }; } catch (e) { /* primeira vez: padrão */ }
ipcMain.on('config:save', (_e, c) => {
  const before = JSON.stringify(conf.apps ?? null);
  conf = { ...conf, ...c }; require('node:fs').promises.writeFile(CONFIG(), JSON.stringify(conf)).catch(() => {});
  if (JSON.stringify(conf.apps ?? null) !== before) syncShortcuts(true);   /* mudou a escolha de softwares: os atalhos seguem */
});
/* ---------- atalhos por software ----------
   Menu Iniciar: um atalho para cada software que a pessoa usa (os que ela marcou no início; sem escolha, todos).
   Área de trabalho: só quando ela escolheu alguns (quem usa só o vídeo ganha o "Safelayer Cut" ali). Os que ela
   tirou somem dos dois lugares. Só no app instalado do Windows (a versão portátil e o código não mexem em atalho).
   No menu Iniciar sincroniza ao abrir; na área de trabalho só quando a escolha muda, para não recriar um atalho que a
   pessoa apagou de propósito. A desinstalação apaga todos (build/installer.nsh) */
function syncShortcuts(choiceChanged) {
  const T = process.env.EFFECTS_ATALHOS;   /* testes: os atalhos vão para esta pasta, nunca para o computador de quem testa */
  if (!T && (process.platform !== 'win32' || !app.isPackaged || PORTABLE || process.env.EFFECTS_PERFIL)) return;
  const fs = require('node:fs');
  const chosen = (Array.isArray(conf.apps) && conf.apps.length ? conf.apps.filter((k) => APPS[k]) : Object.keys(APPS)).filter((k) => DISPONIVEIS.has(k));   /* atalho só dos que estão no ar */
  const some = chosen.length < Object.keys(APPS).length;
  const menu = T ? path.join(T, 'menu') : path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), desk = T ? path.join(T, 'mesa') : app.getPath('desktop');
  if (T) { fs.mkdirSync(menu, { recursive: true }); fs.mkdirSync(desk, { recursive: true }); }
  const link = (file, k) => { try { shell.writeShortcutLink(file, fs.existsSync(file) ? 'replace' : 'create', { target: process.execPath, args: `--app=${k}`, description: `${APPS[k]}, Safelayer Creatives©`, icon: process.execPath, iconIndex: 0, appUserModelId: pkg.build?.appId }); } catch (e) { /* sem permissão: segue sem o atalho */ } };
  const drop = (file) => { try { fs.rmSync(file, { force: true }); } catch (e) { /* já não estava lá */ } };
  for (const k of Object.keys(APPS)) {
    const m = path.join(menu, `${APPS[k]}.lnk`), d = path.join(desk, `${APPS[k]}.lnk`);
    const om = path.join(menu, `${OLD_APPS[k]}.lnk`), od = path.join(desk, `${OLD_APPS[k]}.lnk`);
    const hadDesk = OLD_APPS[k] !== APPS[k] && fs.existsSync(od);
    if (OLD_APPS[k] !== APPS[k]) { drop(om); drop(od); }   /* antes de criar: no Windows "safelayer motion" e "Safelayer Motion" são o mesmo arquivo */
    if (chosen.includes(k)) link(m, k); else drop(m);
    if (choiceChanged) { if (some && chosen.includes(k)) link(d, k); else drop(d); } else if (hadDesk && chosen.includes(k)) link(d, k);
  }
}
/* aviso do launcher: um JSON no repositório das atualizações (aviso.json), editado direto no GitHub, sem versão nova:
   correção a caminho, manutenção ou novidade. Sem rede, sem arquivo ou com o aviso desligado: null */
ipcMain.handle('aviso:get', async () => {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
    const res = await net.fetch(`https://raw.githubusercontent.com/sfl-creatives/atualizacoes/main/aviso.json?t=${Date.now()}`, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) return null;
    const a = await res.json();
    if (!a || a.ativo === false || !a.titulo) return null;
    const pick = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    return { id: pick(a.id, 80) || pick(a.titulo, 80), tipo: ['correcao', 'manutencao', 'info'].includes(a.tipo) ? a.tipo : 'info', titulo: pick(a.titulo, 120), texto: pick(a.texto, 400), ate: pick(a.ate, 10), link: /^https:\/\/github\.com\/sfl-creatives\//.test(a.link || '') ? a.link : '' };
  } catch (e) { return null; }
});
/* ferramentas do início (a engrenagem do Abrir): a pasta das exportações, o atalho na área de trabalho e o reparo */
const exportFolder = () => {
  const own = conf.exportDir === 'pasta' && typeof conf.exportPath === 'string' && conf.exportPath && require('node:fs').existsSync(conf.exportPath) ? conf.exportPath : null;
  return own || app.getPath({ downloads: 'downloads', videos: 'videos', imagens: 'pictures', mesa: 'desktop' }[conf.exportDir] || 'downloads');
};
ipcMain.handle('tool:exports', () => shell.openPath(exportFolder()).then((err) => !err));
ipcMain.handle('tool:shortcut', (_e, k) => {
  if (!APPS[k] || !DISPONIVEIS.has(k)) return { ok: false };
  const T = process.env.EFFECTS_ATALHOS;
  if (!T && (process.platform !== 'win32' || !app.isPackaged || PORTABLE)) return { ok: false, why: 'só no app instalado do Windows' };
  const file = path.join(T ? path.join(T, 'mesa') : app.getPath('desktop'), `${APPS[k]}.lnk`);
  if (T) require('node:fs').mkdirSync(path.dirname(file), { recursive: true });
  const ok = shell.writeShortcutLink(file, require('node:fs').existsSync(file) ? 'replace' : 'create', { target: process.execPath, args: `--app=${k}`, description: `${APPS[k]}, Safelayer Creatives©`, icon: process.execPath, iconIndex: 0 });
  return { ok };
});
/* verificar e reparar: limpa os caches do Chromium (vídeo, shaders, código), que às vezes corrompem e travam a prévia,
   e confere o pacote de IA. Os projetos e as mídias não são tocados */
ipcMain.handle('tool:repair', async () => {
  const s = session.defaultSession;
  await s.clearCache().catch(() => {});
  await s.clearCodeCaches({}).catch(() => {});
  await s.clearStorageData({ storages: ['shadercache', 'cachestorage'] }).catch(() => {});
  return { ia: IA ? iaReady() : null };
});
ipcMain.on('app:quit', () => app.quit());
/* botões da janela desenhados pelo app (minimizar, maximizar ou restaurar, fechar): valem para a janela que pediu */
/* modo dois monitores (Safelayer Cut): a janela cresce e cobre o monitor onde está e o vizinho; a página põe a linha
   do tempo inteira no vizinho. Uma janela só: arrastar, atalhos e menus seguem funcionando como sempre.
   Desligar devolve o tamanho e o lugar de antes */
const dualPrev = new Map();
ipcMain.handle('win:dual', (e, on) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w) return { ok: false };
  if (!on) {
    const prev = dualPrev.get(w.id); dualPrev.delete(w.id);
    if (prev) { w.setBounds(prev.bounds); if (prev.max) w.maximize(); } else w.maximize();
    return { ok: true };
  }
  const ds = screen.getAllDisplays(); if (ds.length < 2) return { ok: false, why: 'um' };
  const here = screen.getDisplayMatching(w.getBounds());
  /* o vizinho: o monitor mais perto, de preferência ao lado (direita ou esquerda) */
  const other = ds.filter((d) => d.id !== here.id).sort((a, b) => Math.abs(a.workArea.y - here.workArea.y) - Math.abs(b.workArea.y - here.workArea.y) || Math.abs(a.workArea.x - here.workArea.x) - Math.abs(b.workArea.x - here.workArea.x))[0];
  const A = here.workArea, B = other.workArea, x = Math.min(A.x, B.x), y = Math.min(A.y, B.y);
  dualPrev.set(w.id, { bounds: w.getBounds(), max: w.isMaximized() });
  if (w.isMaximized()) w.unmaximize();
  w.setBounds({ x, y, width: Math.max(A.x + A.width, B.x + B.width) - x, height: Math.max(A.y + A.height, B.y + B.height) - y });
  return { ok: true, side: B.x >= A.x ? 'direita' : 'esquerda', width: B.width, scale: here.scaleFactor !== other.scaleFactor };
});
ipcMain.on('win:min', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('win:max', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) (w.isMaximized() ? w.unmaximize() : w.maximize()); });
ipcMain.on('win:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
/* janela que segue uma proporção (o preview solto do vídeo): r = largura/altura da imagem; extra = a barra de cima */
ipcMain.on('win:aspect', (e, r, extra = 0) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || !(r > 0.1 && r < 10)) return;
  /* trocou o formato: a mesma área de imagem na proporção nova (o 16:9 deitado vira o 9:16 em pé, sem encolher).
     Sem travar a proporção: assim o encaixe do Windows e do Linux (arrastar para o lado ou para o canto) funciona,
     e a imagem cabe dentro, centralizada. Maximizada ou em tela cheia, a janela fica como está */
  if (w.isMaximized() || w.isFullScreen()) return;
  const [cw, ch] = w.getContentSize(), area = cw * Math.max(1, ch - extra), wa = screen.getDisplayMatching(w.getBounds()).workArea;
  let nh = Math.sqrt(area / r), nw = nh * r;
  const k = Math.min(1, (wa.height * 0.9 - extra) / nh, (wa.width * 0.9) / nw);   /* nunca maior que 90% do monitor em que está */
  nh = Math.round(nh * k); nw = Math.round(nw * k);
  w.setContentSize(nw, nh + extra);
});

/* exportações: vão direto para a pasta Downloads, sem a caixa "Salvar como" do Windows (nada de visual nativo);
   nome repetido ganha (2), (3)… A página fica sabendo onde salvou (download:done) e pode pedir para mostrar o
   arquivo na pasta, mas só um arquivo que o próprio app salvou */
const saved = new Set();
function uniquePath(dir, name) {
  const fs = require('node:fs'), ext = path.extname(name), base = path.basename(name, ext).replace(/[\\/:*?"<>|]+/g, '').trim() || 'safelayer';
  let file = path.join(dir, `${base}${ext}`);
  for (let n = 2; fs.existsSync(file) && n < 1000; n++) file = path.join(dir, `${base} (${n})${ext}`);
  return file;
}
function handleDownloads() {
  session.defaultSession.on('will-download', (_e, item, wc) => {
    const where = { downloads: 'downloads', videos: 'videos', imagens: 'pictures', mesa: 'desktop' }[conf.exportDir] || 'downloads';   /* Configurações → pasta das exportações */
    /* "Outra pasta…": a que a pessoa escolheu; se ela sumiu (pendrive tirado, pasta apagada), volta para Downloads */
    const own = conf.exportDir === 'pasta' && typeof conf.exportPath === 'string' && conf.exportPath && require('node:fs').existsSync(conf.exportPath) ? conf.exportPath : null;
    const file = uniquePath(process.env.EFFECTS_DOWNLOADS || own || app.getPath(conf.exportDir === 'pasta' ? 'downloads' : where), item.getFilename());   /* a variável é só para os testes */
    item.setSavePath(file);
    item.once('done', (_ev, state) => {
      if (state === 'completed') { saved.add(file); if (conf.openAfter) shell.showItemInFolder(file); }
      if (!wc.isDestroyed()) wc.send('download:done', { name: item.getFilename(), file, folder: path.basename(path.dirname(file)), base: path.basename(file), ok: state === 'completed', size: item.getTotalBytes() });
    });
  });
}
/* Configurações → Exportações → Outra pasta…: o seletor de pastas do sistema (o mesmo tipo do Importar) */
ipcMain.handle('export:pick-dir', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const start = conf.exportPath && require('node:fs').existsSync(conf.exportPath) ? conf.exportPath : app.getPath('downloads');
  const r = await dialog.showOpenDialog(win, { title: 'Pasta das exportações', defaultPath: start, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled || !r.filePaths?.[0] ? null : r.filePaths[0];
});
ipcMain.on('download:show', (_e, file) => { if (typeof file === 'string' && saved.has(file)) shell.showItemInFolder(file); });

/* uma só Safelayer Creatives© aberta: abrir de novo traz a janela que já está aberta para a frente.
   A cópia que perde a trava sai na hora (app.exit, não app.quit): com app.quit ela ainda seguia a inicialização,
   criava a abertura e o launcher no meio do fechamento e ficava presa na abertura: acontecia ao fim da
   atualização, quando o instalador abre o app enquanto a versão antiga ainda está fechando */
const firstInstance = app.requestSingleInstanceLock();
if (!firstInstance) app.exit(0);
app.on('second-instance', (_e, argv) => {
  const want = appArg(argv);
  if (want && launcher) { openEditor(want); return; }   /* o atalho de um software com o app já aberto: abre (ou traz) ele */
  const w = [...editors].find((e) => e.isVisible()) || (launcher?.isVisible() ? launcher : null) || [...editors][0] || launcher;
  if (!w) return;
  if (w.isMinimized()) w.restore();
  w.show(); w.focus();
  if (!launcher?.isVisible() && !editors.size) showLauncher();
});

/* backgroundThrottling desligado: com a janela atrás de outra ou minimizada, o Chromium segurava os cronômetros e
   a exportação em tempo real (vídeo e marca) saía travada; a gravação tem que seguir igual sem ninguém olhando */
const prefs = { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') };
/* janela sem moldura nativa: o topo da página é a barra de título, e minimizar, maximizar e fechar são botões
   desenhados pelo app (controles.js), que pedem aqui pelo win:* */
function frameless(opts) {
  const w = new BrowserWindow({
    backgroundColor: '#0b0b0c', show: false, icon: ICON,
    titleBarStyle: 'hidden',
    webPreferences: prefs, ...opts,
  });
  w.setMenuBarVisibility(false);   /* nada de barra de menu nativa (os atalhos do menu continuam valendo) */
  if (MAC) w.setWindowButtonVisibility(false);   /* no Mac some o semáforo nativo: os botões são os do app */
  const state = () => { if (!w.isDestroyed()) w.webContents.send('win:state', { max: w.isMaximized() }); };
  w.on('maximize', state); w.on('unmaximize', state); w.webContents.on('did-finish-load', state);
  /* links para fora do app: no navegador do sistema */
  /* o preview solto do vídeo (preview.html): uma janela do sistema, sem moldura nativa, no tamanho do formato do
     projeto; ela fecha junto com o editor. Qualquer outro link vai para o navegador */
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('app://effects/preview.html')) {
      const q = new URL(url).searchParams, wa = screen.getDisplayMatching(w.getBounds()).workArea;
      let cw = Math.max(240, Math.min(3000, +q.get('w') || 960)), ch = Math.max(180, Math.min(3000, +q.get('h') || 577));
      const k = Math.min(1, (wa.height * 0.9) / ch, (wa.width * 0.9) / cw); cw = Math.round(cw * k); ch = Math.round(ch * k);   /* cabe no monitor do editor */
      return { action: 'allow', overrideBrowserWindowOptions: { width: cw, height: ch, useContentSize: true, minWidth: 240, minHeight: 180, backgroundColor: '#000000', titleBarStyle: 'hidden', icon: ICON, title: 'Preview, Safelayer Cut', webPreferences: prefs } };
    }
    openWeb(url); return { action: 'deny' };
  });
  w.webContents.on('did-create-window', (child) => {
    child.setMenuBarVisibility(false);
    if (MAC) child.setWindowButtonVisibility(false);
    const st = () => { if (!child.isDestroyed()) child.webContents.send('win:state', { max: child.isMaximized() }); };
    child.on('maximize', st); child.on('unmaximize', st);
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.once('closed', () => { if (!child.isDestroyed()) child.close(); });
  });
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); openWeb(url); } });
  return w;
}

/* abre no navegador só endereços da web: outros protocolos (file:, ms-…:) podem iniciar programas no Windows */
const openWeb = (url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); };

/* ---------- tela de abertura: banner pequeno sem moldura, enquanto o launcher carrega ---------- */
let splash = null;
function createSplash() {
  splash = new BrowserWindow({
    width: 640, height: 378, frame: false,   /* a proporção da arte da abertura (1280 × 756) */ resizable: false, movable: false, transparent: true, hasShadow: false,
    alwaysOnTop: true, skipTaskbar: true, show: false, center: true, icon: ICON, webPreferences: prefs,
  });
  splash.loadURL('app://effects/splash.html');
  splash.once('ready-to-show', () => splash?.show());
  splash.on('closed', () => { splash = null; });
}

/* ---------- centralizar: o início e os softwares abrem no meio da tela, em qualquer monitor ----------
   O Linux (e às vezes o Windows) põe a janela onde quiser quando não dizemos o lugar, e o início, ao voltar de um
   editor, reaparecia onde estava antes, até fora da tela. Agora cada janela abre no centro da área útil da tela do
   editor que fechou (ref) ou, sem ele, da tela onde está o mouse; maior que a tela, encolhe para caber */
function centerOn(w, ref) {
  if (!w || w.isDestroyed() || w.isMaximized() || w.isFullScreen()) return;
  const rb = ref && (!ref.isDestroyed() ? ref.getBounds() : ref.lastBounds);   /* do editor que fechou, a posição guardada no close */
  const d = rb ? screen.getDisplayMatching(rb) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const a = d.workArea, [ww, wh] = w.getSize(), width = Math.min(ww, a.width), height = Math.min(wh, a.height);
  w.setBounds({ x: Math.round(a.x + (a.width - width) / 2), y: Math.round(a.y + (a.height - height) / 2), width, height });
}
/* mostra centralizada; no Linux o gerenciador de janelas decide o lugar da primeira vez que ela aparece, então
   centraliza de novo logo depois de mostrar */
function showCentered(w, ref) {
  if (!w || w.isDestroyed()) return;
  const was = w.isVisible();
  if (!was) centerOn(w, ref);
  w.show(); w.focus();
  if (!was) setTimeout(() => centerOn(w, ref), 60);
}
const showLauncher = (ref) => showCentered(launcher, ref);

/* ---------- launcher: escolher o software ---------- */
let launcher = null;
function createLauncher() {
  /* o início tem tamanho fixo: tudo cabe numa tela, sem sobrar espaço vazio nem rolar */
  launcher = frameless({ width: 1120, height: 700, resizable: false, maximizable: false, fullscreenable: false, title: 'Safelayer Creatives©' });
  launcher.loadURL('app://effects/launcher.html');
  const shown = Date.now();
  launcher.once('ready-to-show', () => {
    /* a abertura fica pelo menos 1,6 s, para não piscar; nas configurações dá para abrir direto num software */
    setTimeout(() => {
      const start = appArg(process.argv) || conf.start;   /* aberto pelo atalho de um software: vai direto nele */
      if (APPS[start] && DISPONIVEIS.has(start)) openEditor(start); else { showLauncher(); splash?.close(); }
    }, splash ? Math.max(0, 1600 - (Date.now() - shown)) : 0);
  });
  /* o X do início guarda a Safelayer na bandeja (como os launchers de jogos): ela segue aberta, procurando
     atualização. Sair de verdade é pelo Sair (menu do logo ou da bandeja) */
  launcher.on('close', (e) => { if (!saindo) { e.preventDefault(); launcher.hide(); guardar(); } });
  launcher.on('closed', () => { launcher = null; app.quit(); });
  /* se a página não carregar (ou o processo dela cair), carrega de novo */
  let tries = 0;
  launcher.webContents.on('did-fail-load', (_e, code, _d, _u, isMain) => { if (isMain && code !== -3 && tries++ < 3) setTimeout(() => launcher?.loadURL('app://effects/launcher.html'), 600); });
  launcher.webContents.on('render-process-gone', () => { if (tries++ < 3) launcher?.loadURL('app://effects/launcher.html'); });
  /* a abertura nunca fica para sempre: depois de 12 s ela fecha e o launcher aparece, pronto ou não */
  setTimeout(() => {
    if (!splash) return;
    splash.close();
    if (launcher && !launcher.isVisible() && !editors.size) showLauncher();
  }, 12000);
}

/* ---------- os softwares: o editor travado num modo ---------- */
const editors = new Set();
function openEditor(kind) {
  if (!APPS[kind] || !DISPONIVEIS.has(kind)) return;   /* fora do ar: não abre */
  const open = [...editors].find((w) => w.kind === kind);
  if (open) { open.show(); open.focus(); launcher?.hide(); return; }   /* já aberto: traz para a frente */
  /* o vídeo tem duas faixas no topo (barra do app com os menus + barra do projeto): a do app é mais baixa */
  const w = frameless({ width: 1440, height: 900, minWidth: 980, minHeight: 640, title: APPS[kind] });
  w.kind = kind;
  w.loadURL(kind === 'video' ? 'app://effects/video.html' : kind === 'marca' ? 'app://effects/marca.html' : `app://effects/index.html?app=${kind}`);   /* o marca é o software de assets de marca (logo 3D) */   /* o vídeo é o editor de linha do tempo */
  w.once('ready-to-show', () => { showCentered(w, launcher?.isVisible() ? launcher : null); launcher?.hide(); splash?.close(); });
  w.on('close', () => { if (!w.isDestroyed()) w.lastBounds = w.getBounds(); });
  w.on('closed', () => {
    editors.delete(w);
    if (quitting) { const next = [...editors][0]; if (next) next.close(); else app.quit(); return; }   /* saindo do app: o próximo editor pergunta */
    if (!editors.size && launcher) showLauncher(w);
  });
  guardExit(w);
  editors.add(w);
}

/* ---------- proteção ao sair ----------
   Fechar um editor (o × do app, Alt+F4, sair pelo menu ou pelo início) não fecha na hora: a página mostra o aviso
   "Sair do …?" (sair.js) com Salvar, Não salvar, Cancelar e para onde ir (voltar ao início ou sair para a área de
   trabalho) e responde aqui. A página confirma na hora que recebeu o pedido (app:close-ack); se não confirmar em 2 s
   (caiu, travou ou ainda está abrindo), a janela fecha direto, para nunca prender. Antes, "ainda carregando"
   (isLoading) fechava sem perguntar, e no app instalado isso valia enquanto um vídeo ou uma imagem carregava: a
   janela saía sem o aviso. Sair do app pergunta em cada editor aberto, um de cada vez; Cancelar em qualquer um para tudo. */
let quitting = false, quitOk = false, saindo = false;   /* saindo: o Sair foi pedido (aí o X do início fecha mesmo) */
/* ---------- a bandeja do sistema: o início guardado perto do relógio ----------
   Clique no ícone: o início volta. Botão direito: Abrir a Safelayer e Sair. Na primeira vez, um aviso conta onde ela foi */
let tray = null;
function guardar() {
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip('Safelayer Creatives©');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir a Safelayer', click: () => showLauncher() },
      { type: 'separator' },
      { label: 'Sair', click: () => app.quit() },
    ]));
    tray.on('click', () => showLauncher());
  }
  if (!conf.bandejaAvisou && Notification.isSupported()) {
    new Notification({ title: 'A Safelayer continua aberta', body: 'Ela fica guardada aqui na bandeja, perto do relógio. Clique no ícone para voltar; para fechar de vez, use Sair.', icon: ICON }).show();
    conf.bandejaAvisou = true; require('node:fs').promises.writeFile(CONFIG(), JSON.stringify(conf)).catch(() => {});
  }
}
function guardExit(w) {
  w.on('close', (e) => {
    const wc = w.webContents;
    if (w.okClose || wc.isDestroyed() || wc.isCrashed?.()) return;
    e.preventDefault();
    if (w.asking) return;   /* o aviso já está na tela */
    if (w.isMinimized()) w.restore();
    w.show(); w.focus();
    w.asking = true; w.acked = false;
    wc.send('app:ask-close', { to: quitting ? 'desktop' : 'inicio' });
    clearTimeout(w.askTimer);
    w.askTimer = setTimeout(() => { if (!w.acked && !w.isDestroyed()) { w.okClose = true; w.close(); } }, 2000);
  });
}
ipcMain.on('app:close-ack', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) { w.acked = true; clearTimeout(w.askTimer); } });
ipcMain.on('app:close-reply', (e, go) => {
  const w = BrowserWindow.fromWebContents(e.sender); if (!w || !editors.has(w)) return;
  w.asking = false;
  if (go !== 'inicio' && go !== 'desktop') { quitting = false; saindo = false; return; }   /* cancelou: nada fecha (e o X do início volta a guardar na bandeja) */
  if (go === 'desktop') quitting = true;
  w.okClose = true; w.close();
});
app.on('before-quit', (e) => {
  saindo = true;
  const open = [...editors].filter((w) => !w.okClose);
  if (!open.length) { quitOk = true; return; }
  e.preventDefault(); quitting = true; open[0].close();
});
ipcMain.on('open:app', (_e, kind) => openEditor(kind));
ipcMain.on('show:launcher', (e) => showLauncher(BrowserWindow.fromWebContents(e.sender)));

/* chama uma função do editor (window.effects) na janela da frente */
const page = (code) => (BrowserWindow.getFocusedWindow() || [...editors][0])?.webContents.executeJavaScript(`window.${code}`).catch(() => {});
/* manda um aviso de atualização para todas as janelas; com o app em segundo plano, também vira notificação do Windows.
   O último aviso fica guardado: a janela que abrir depois pergunta (update:state) */
let lastUpd = null;
function tell(type, data = {}, native = null) {
  const msg = { type, ...data };
  if (type !== 'checking') lastUpd = msg;
  for (const w of BrowserWindow.getAllWindows()) if (w !== splash) w.webContents.send('update', msg);
  if (native && Notification.isSupported() && !BrowserWindow.getFocusedWindow()) {
    const n = new Notification({ title: native.title, body: native.body, icon: ICON });
    n.on('click', () => { const w = [...editors][0] || launcher; w?.show(); w?.focus(); });
    n.show();
  }
}

/* ---------- patches ---------- */
const newer = (a, b) => {   /* a > b, em versões x.y.z */
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
};
let updater = null, asked = false;   /* asked: a busca foi pedida pela pessoa (aí "está em dia" também aparece) */
/* notas da versão nova (o latest.yml leva as de web/src/patches.js) */
const notesOf = (i) => (typeof i.releaseNotes === 'string' ? i.releaseNotes : Array.isArray(i.releaseNotes) ? i.releaseNotes.map((n) => n.note).join('\n') : '');
async function checkPortable() {   /* lê o latest.yml do servidor e, se houver versão nova, manda o link */
  try {
    const yml = await (await net.fetch(`${FEED}/latest.yml`)).text();
    const version = (yml.match(/^version:\s*(.+)$/m) || [])[1]?.trim(), file = (yml.match(/^path:\s*(.+)$/m) || [])[1]?.trim();
    if (version && newer(version, app.getVersion())) {
      tell('manual', { version, url: MAC ? FEED.replace(/\/download\/?$/, '') : `${FEED}/${(file || '').replace('instalador', 'portatil')}` }, { title: `Versão ${version} disponível`, body: 'Baixe a versão nova da Safelayer Creatives© e troque o arquivo portátil.' });
    } else tell('current', { version: app.getVersion(), quiet: !asked });
  } catch (e) { tell('error', { message: 'não deu para falar com o servidor de atualizações', quiet: !asked }); }
  asked = false;
}
const AUTO_MS = 10 * 60e3;   /* de quanto em quanto tempo procura atualização sozinho */
function setupUpdates() {
  if (!FEED) return;
  if (PORTABLE || MAC || !app.isPackaged) {   /* portátil, Mac (ou rodando do código): só avisa */
    const auto = () => { if (conf.updates?.auto !== false) checkPortable(); };
    setTimeout(auto, 4000); setInterval(auto, AUTO_MS);
    return;
  }
  ({ autoUpdater: updater } = require('electron-updater'));
  updater.setFeedURL({ provider: 'generic', url: FEED });
  updater.autoDownload = false; updater.autoInstallOnAppQuit = true;   /* baixa quando a pessoa aperta Atualizar; se não reiniciar, instala ao fechar */
  let baixando = false;   /* baixando ou já baixada: a busca automática para (senão o botão voltava para Atualizar) */
  updater.on('checking-for-update', () => { if (asked) tell('checking'); });   /* a busca automática é silenciosa: nada pisca na tela */
  updater.on('update-available', (i) => { asked = false; tell('available', { version: i.version, notes: notesOf(i) }); });
  updater.on('update-not-available', () => { tell('current', { version: app.getVersion(), quiet: !asked }); asked = false; });
  updater.on('download-progress', (p) => { baixando = true; tell('progress', { percent: Math.round(p.percent) }); });
  updater.on('update-downloaded', (i) => (baixando = true) && tell('ready', { version: i.version, notes: notesOf(i) }, { title: `Versão ${i.version} pronta para instalar`, body: 'Reinicie a Safelayer Creatives©: o app fecha e já abre na versão nova.' }));
  updater.on('error', (e) => { tell('error', { message: 'não deu para buscar a atualização', quiet: !asked }); asked = false; console.warn('atualização:', e.message); });
  /* procurar sozinho pode ser desligado nas configurações (o "procurar agora" continua) */
  /* a versão nova aparece pouco depois de publicada, sem fechar o app: procura a cada 10 min e quando a janela volta
     ao foco (no máximo a cada 2 min). O botão Abrir do início vira Atualizar sozinho */
  let ultima = 0;
  const auto = () => { if (conf.updates?.auto !== false && !baixando && Date.now() - ultima > 110e3) { ultima = Date.now(); updater.checkForUpdates().catch(() => {}); } };
  setTimeout(auto, 4000); setInterval(auto, AUTO_MS);
  app.on('browser-window-focus', auto);
}
function checkNow() {
  asked = true;
  if (!FEED) { tell('off'); asked = false; return; }
  tell('checking');
  if (updater) updater.checkForUpdates().catch(() => {}); else checkPortable();
}
ipcMain.handle('app:info', () => ({ version: app.getVersion(), updates: !!FEED, portable: PORTABLE }));
/* ---------- suporte (Ajuda → Suporte) ----------
   SUPORTE: o e-mail da equipe, num lugar só (vazio: o app não mostra o caminho por e-mail).
   sys:info: o computador para o relato, sem nada pessoal (sem nome de usuário nem pastas); a pessoa vê o texto e
   escolhe se manda. Nada sai sozinho: o app só abre o e-mail ou o formulário do GitHub já preenchidos */
const SUPORTE = 'sfl.creatives@pm.me';
ipcMain.handle('sys:info', async () => {
  const os = require('node:os'), cpus = os.cpus();
  let gpu = null; try { const g = await app.getGPUInfo('basic'); gpu = g?.gpuDevice?.find((d) => d.active) || g?.gpuDevice?.[0] || null; } catch (e) { /* sem informação da placa */ }
  return {
    app: app.getVersion(), portable: PORTABLE, platform: process.platform, system: process.getSystemVersion?.() || os.release(), arch: os.arch(),
    cpu: cpus[0]?.model?.trim() || '', cores: cpus.length, ram: Math.round(os.totalmem() / 1073741824),
    electron: process.versions.electron, chrome: process.versions.chrome, gpuIds: gpu ? `${gpu.vendorId}:${gpu.deviceId}` : '', support: SUPORTE,
  };
});
ipcMain.on('support:mail', (_e, m) => {
  if (!SUPORTE || !m) return;
  const q = new URLSearchParams({ subject: String(m.subject || '').slice(0, 200), body: String(m.body || '').slice(0, 6000) }).toString().replace(/\+/g, '%20');
  shell.openExternal(`mailto:${SUPORTE}?${q}`);
});
ipcMain.handle('update:state', () => lastUpd);
/* instala em silêncio (sem assistente) e abre o app de novo: para quem usa, é só reiniciar */
ipcMain.on('update:install', () => updater?.quitAndInstall(true, true));
ipcMain.on('update:download', () => { updater?.downloadUpdate().catch((e) => tell('error', { message: String(e?.message || e) })); });
ipcMain.on('update:check', checkNow);
ipcMain.on('open:external', (_e, url) => openWeb(url));

app.whenReady().then(() => {
  if (!firstInstance) return;   /* esta cópia está saindo: o app já está aberto */
  /* o app não usa câmera, microfone, localização etc.: as páginas não podem pedir */
  const ALLOWED = new Set(['clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_wc, perm, done) => done(ALLOWED.has(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => ALLOWED.has(perm));
  /* serve os arquivos do editor, sem deixar sair da pasta web */
  protocol.handle('app', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(WEB, rel));
    if (file !== WEB && !file.startsWith(WEB + path.sep)) return new Response('fora da pasta', { status: 403 });
    /* o pacote de IA: do instalador (desenvolvimento) ou da pasta de dados, se já foi baixado e conferido */
    if (rel.startsWith('vendor/transformers/') && IA && !require('node:fs').existsSync(file)) {
      const f = IA.files.find((x) => x.name === rel.slice('vendor/transformers/'.length));
      if (!f) return new Response('não encontrado', { status: 404 });
      return net.fetch(pathToFileURL(path.join(iaDir(), f.name)).toString());
    }
    return net.fetch(pathToFileURL(file).toString());
  });
  /* menu invisível: só atalhos (a barra de menu nativa nunca aparece) */
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'arquivo', submenu: [{ label: 'início', accelerator: 'CmdOrCtrl+Shift+H', click: () => showLauncher(BrowserWindow.getFocusedWindow()) }, { role: 'quit', label: 'sair' }] },
    /* desfazer/refazer: o histórico de ajustes do editor (o atalho fica com a página, para os campos de texto
       seguirem com o desfazer deles) */
    { label: 'editar', submenu: [
      { label: 'desfazer', accelerator: 'CmdOrCtrl+Z', registerAccelerator: false, click: () => page('effects.undo()') },
      { label: 'refazer', accelerator: 'CmdOrCtrl+Shift+Z', registerAccelerator: false, click: () => page('effects.redo()') },
      { type: 'separator' }, { role: 'cut', label: 'recortar' }, { role: 'copy', label: 'copiar' }, { role: 'paste', label: 'colar' }, ...(MAC ? [{ role: 'selectAll', label: 'selecionar tudo' }] : [])] },
    { label: 'janela', submenu: [
      { label: 'painel à direita', click: () => page("effects.arrange('direita')") },
      { label: 'painel à esquerda', click: () => page("effects.arrange('esquerda')") },
      { label: 'janelas soltas', click: () => page("effects.arrange('solto')") }] },
    { label: 'ver', submenu: [{ role: 'togglefullscreen', label: 'tela cheia' }, { role: 'resetZoom', label: 'tamanho normal' }, { role: 'zoomIn', label: 'aumentar' }, { role: 'zoomOut', label: 'diminuir' }, ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload', label: 'recarregar' }, { role: 'toggleDevTools', label: 'ferramentas' }])] },
    { label: 'ajuda', submenu: [
      { label: 'novidades', click: () => page('effects.patches()') },
      { label: 'procurar atualização', click: checkNow },
      { label: 'atalhos', accelerator: 'F1', click: () => page('effects.keys()') }] },
  ]));
  handleDownloads();
  syncShortcuts(conf.atalhos !== 1);   /* na primeira abertura desta versão, cria também os da área de trabalho */
  if (conf.atalhos !== 1) { conf.atalhos = 1; require('node:fs').promises.writeFile(CONFIG(), JSON.stringify(conf)).catch(() => {}); }
  if (conf.splash !== false) createSplash();
  createLauncher();
  setupUpdates();
  app.on('activate', () => { if (!launcher) createLauncher(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
