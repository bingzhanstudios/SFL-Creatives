// preload.js: a ponte entre o app (main.js) e as páginas (web/). A página continua sem Node: só enxerga
// window.effectsApp, com o mínimo:
//   - info(): versão do app e se a busca de atualização está ligada;
//   - onUpdate(fn) / updateState(): avisos da atualização e o último aviso (para a janela que abre depois);
//   - install(): reinicia e instala o patch já baixado; check(): procura atualização agora;
//   - open(url): abre um link no navegador;
//   - openApp(kind): abre um dos softwares (imagem, video, motion); home(): mostra o launcher;
//   - saveConfig(c): o que o app precisa saber antes de abrir janela; setZoom(f): tamanho da interface;
//   - quit(): fecha a Safelayer Creatives© (cada editor aberto pergunta antes);
//   - onAskClose(fn) / closeReply(go): o aviso ao sair (sair.js); go = 'inicio', 'desktop' ou null (cancelou).
//   - onDownload(fn): uma exportação terminou de salvar (pasta Downloads); showFile(file): mostra na pasta.
//   - ia: o pacote de IA (status, baixar, cancelar, onProgresso), que não vem no instalador.
//   - win: minimizar, maximizar/restaurar e fechar a janela (botões desenhados pelo app), aspect (a janela segue uma
//     proporção: o preview solto do vídeo) e onWin(fn) com { max }.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('effectsApp', {
  info: () => ipcRenderer.invoke('app:info'),
  sysInfo: () => ipcRenderer.invoke('sys:info'),
  showExports: () => ipcRenderer.invoke('tool:exports'),   /* a engrenagem do Abrir, no início */
  shortcut: (k) => ipcRenderer.invoke('tool:shortcut', k),
  repair: () => ipcRenderer.invoke('tool:repair'),
  aviso: () => ipcRenderer.invoke('aviso:get'),   /* o aviso da equipe no início (aviso.json no repositório das atualizações) */   /* suporte: o computador, sem nada pessoal (Ajuda → Suporte) */
  mail: (m) => ipcRenderer.send('support:mail', m),   /* abre o e-mail da pessoa, já para o suporte, com assunto e texto */
  onUpdate: (fn) => { ipcRenderer.on('update', (_e, data) => fn(data)); },
  updateState: () => ipcRenderer.invoke('update:state'),
  install: () => ipcRenderer.send('update:install'),
  download: () => ipcRenderer.send('update:download'),   /* baixa a versão nova (o Atualizar do início) */
  check: () => ipcRenderer.send('update:check'),
  open: (url) => ipcRenderer.send('open:external', url),
  openApp: (kind) => ipcRenderer.send('open:app', kind),
  home: () => ipcRenderer.send('show:launcher'),
  saveConfig: (c) => ipcRenderer.send('config:save', c),
  pickFolder: () => ipcRenderer.invoke('export:pick-dir'),
  setZoom: (f) => { if (f > 0.5 && f < 2) webFrame.setZoomFactor(f); },
  quit: () => ipcRenderer.send('app:quit'),
  onAskClose: (fn) => { ipcRenderer.on('app:ask-close', (_e, d) => fn(d)); },
  closeReply: (go) => ipcRenderer.send('app:close-reply', go),
  closeAck: () => ipcRenderer.send('app:close-ack'),
  onDownload: (fn) => { ipcRenderer.on('download:done', (_e, d) => fn(d)); },
  showFile: (file) => ipcRenderer.send('download:show', file),
  win: { dual: (on) => ipcRenderer.invoke('win:dual', on), min: () => ipcRenderer.send('win:min'), max: () => ipcRenderer.send('win:max'), close: () => ipcRenderer.send('win:close'), aspect: (r, extra) => ipcRenderer.send('win:aspect', r, extra) },
  onWin: (fn) => { ipcRenderer.on('win:state', (_e, d) => fn(d)); },
  /* fontes do Google Fonts: get(família, pesos retos, pesos itálicos) baixa na primeira vez e devolve os arquivos;
     have() lista as que já estão no computador */
  fonts: { get: (family, up, it) => ipcRenderer.invoke('fonts:get', family, up, it), have: () => ipcRenderer.invoke('fonts:have') },
  /* o pacote de IA (baixa na primeira vez que alguém usa legenda, tradução ou Remover fundo) */
  ia: {
    status: () => ipcRenderer.invoke('ia:status'),
    baixar: () => ipcRenderer.invoke('ia:baixar'),
    cancelar: () => ipcRenderer.send('ia:cancelar'),
    onProgresso: (fn) => { const h = (_e, d) => fn(d); ipcRenderer.on('ia:progresso', h); return () => ipcRenderer.removeListener('ia:progresso', h); },
  },
});
