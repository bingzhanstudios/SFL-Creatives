// config.js: as configurações da Safelayer Creatives©, iguais para o launcher e os três softwares.
// Ficam no localStorage do app (app://effects, o mesmo para todas as janelas): mudar numa janela vale nas
// outras na hora (evento storage). O que o processo principal precisa antes de abrir janela (tela de abertura,
// software do início, buscar atualização) vai também para ele, num config.json (preload → config:save).
// Atalhos: cada ação tem uma ou mais combinações ('Ctrl+Z', 'Shift+Delete', 'Space'); o que a pessoa muda
// fica em keys[software][ação] e passa por cima do padrão.
const KEY = 'effects-dae:config';

/* os softwares no ar. Em 30/11/2026 decidimos focar só no Safelayer Cut: o Stroke, o Motion e o Mark saíram do ar
   (o código deles continua aqui). Para voltarem, é só pôr os nomes de volta nesta lista (e na do main.js) */
export const DISPONIVEIS = ['video'];
export const DEFAULTS = {
  lang: 'pt',                 /* pt, en, es */
  zoom: 100,                  /* tamanho da interface, % */
  motion: 'normal',           /* normal, reduzido (menos animação) */
  start: 'launcher',          /* o que abre com o app: launcher, imagem, video, motion */
  splash: true,               /* tela de abertura */
  updates: { auto: true },    /* procurar atualização sozinho */
  exportDir: 'downloads',     /* para onde vão as exportações: downloads, videos, imagens, mesa ou pasta (a escolhida) */
  exportPath: '',             /* exportDir 'pasta': o caminho dela */
  openAfter: false,           /* abrir a pasta depois de exportar */
  video: { format: '16:9', fps: 30, photo: 5, snap: true, quality: 'alta', container: 'mp4', layout: 'padrao', splitAudio: true },   /* splitAudio: vídeo com som entra com o áudio numa faixa de áudio, vinculado */
  layouts: [],                /* layouts de texto salvos pelo usuário (nle/layouts.js) */
  apps: null,                 /* softwares no início (launcher.js): lista de ids; null = todos */
  image: { remember: true },  /* lembrar os últimos ajustes ao abrir */
  guia: true,                 /* Modo guia: o tour aparece sozinho uma vez (e se desliga); ligar de novo mostra outra vez */
  keys: {},
};

const clone = (o) => JSON.parse(JSON.stringify(o));
/* junta o salvo com o padrão (chave nova que surgir numa versão nova já vem com o valor padrão) */
function merge(base, over) {
  const out = clone(base);
  for (const [k, v] of Object.entries(over || {})) out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? merge(base[k], v) : v;
  return out;
}
export function load() {
  try { return merge(DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return clone(DEFAULTS); }
}
let cfg = load();
const subs = new Set();
export const get = () => cfg;
export function set(path, value) {
  const parts = path.split('.'); let o = cfg;
  for (const k of parts.slice(0, -1)) o = o[k] ??= {};
  o[parts.at(-1)] = value;
  persist();
}
export function reset(section) {
  if (!section) cfg = clone(DEFAULTS);
  else cfg[section] = clone(DEFAULTS[section]);
  persist();
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* sem armazenamento: vale só nesta janela */ }
  window.effectsApp?.saveConfig?.({ start: cfg.start, splash: cfg.splash, updates: cfg.updates, lang: cfg.lang, exportDir: cfg.exportDir, exportPath: cfg.exportPath, openAfter: cfg.openAfter, apps: cfg.apps });
  for (const fn of subs) fn(cfg);
}
export const onChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };
/* ao abrir, o app (main.js) fica sabendo quais softwares a pessoa usa: os atalhos por software seguem essa escolha */
window.effectsApp?.saveConfig?.({ apps: cfg.apps });
/* outra janela mudou: lê de novo */
addEventListener('storage', (e) => { if (e.key === KEY) { cfg = load(); for (const fn of subs) fn(cfg); } });

/* tamanho da interface e animações valem em qualquer página */
export function applyLook(c = cfg) {
  window.effectsApp?.setZoom?.(c.zoom / 100);
  document.documentElement.classList.toggle('is-calm', c.motion === 'reduzido');
}

/* ---------- atalhos ---------- */
/* a combinação de um evento de teclado, no mesmo formato dos atalhos */
const NAMES = { ' ': 'Space', Escape: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
export function comboOf(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return '';
  let k = NAMES[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  if (k === '=') k = '+';
  const symbol = e.key.length === 1 && !/[a-z0-9 ]/i.test(e.key);   /* símbolo: o shift já faz parte da tecla */
  return [(e.ctrlKey || e.metaKey) && 'Ctrl', e.altKey && 'Alt', e.shiftKey && !symbol && 'Shift', k].filter(Boolean).join('+');
}
/* ações de cada software: [id, nome, combinações padrão, grupo] */
export const ACTIONS = {
  video: [
    ['play', 'Tocar / pausar', ['Space', 'Backspace'], 'Reprodução'], ['pause', 'Parar', ['K'], 'Reprodução'], ['fwd', 'Tocar (L de novo acelera)', ['L'], 'Reprodução'], ['back', 'Tocar para trás (J de novo acelera)', ['J'], 'Reprodução'],
    ['prev', 'Quadro anterior', ['←'], 'Reprodução'], ['next', 'Próximo quadro', ['→'], 'Reprodução'], ['prevSec', 'Voltar 1 s (passo)', ['Shift+←'], 'Reprodução'], ['nextSec', 'Avançar 1 s', ['Shift+→'], 'Reprodução'],
    ['start', 'Início', ['Home'], 'Reprodução'], ['end', 'Fim', ['End'], 'Reprodução'],
    ['markerEdit', 'Marcador com anotação', ['Shift+M'], 'Marcas'], ['clearIn', 'Limpar a entrada', ['Alt+I'], 'Marcas'], ['clearOut', 'Limpar a saída', ['Alt+O'], 'Marcas'], ['markClip', 'Marcar o clipe (entrada e saída)', ['X'], 'Marcas'], ['saveAs', 'Salvar como…', ['Ctrl+Shift+S'], 'Projeto'], ['rippleCut', 'Recortar e fechar o buraco', ['Ctrl+Shift+X'], 'Edição'], ['copyAttrs', 'Copiar os ajustes do clipe', ['Alt+C'], 'Edição'], ['pasteAttrs', 'Colar os ajustes (escolher o que vai)', ['Alt+V'], 'Edição'], ['fadeInHere', 'Fade de entrada até o cursor', ['Alt+Shift+D'], 'Edição'], ['fadeOutHere', 'Fade de saída até o cursor', ['Alt+Shift+G'], 'Edição'], ['extendEdit', 'Estender a ponta do clipe até o cursor', ['E'], 'Edição'], ['autoColor', 'Cor automática', ['Alt+Shift+C'], 'Edição'], ['playAgain', 'Tocar de novo de onde começou', ['Alt+L'], 'Reprodução'], ['palette', 'Buscar comando', ['Ctrl+Shift+P'], 'Ferramentas'], ['markerDel', 'Excluir o marcador no cursor', ['Alt+M'], 'Marcas'], ['split', 'Cortar no cursor', ['S', 'Ctrl+B'], 'Edição'], ['splitAll', 'Cortar todas as faixas no cursor', ['Ctrl+K'], 'Edição'], ['trimStart', 'Aparar o começo até o cursor (ripple)', ['Q'], 'Edição'], ['trimEnd', 'Aparar o fim até o cursor (ripple)', ['W'], 'Edição'], ['nudgeL', 'Empurrar o clipe 1 quadro para trás', ['Alt+←'], 'Edição'], ['nudgeR', 'Empurrar o clipe 1 quadro para a frente', ['Alt+→'], 'Edição'], ['nudgeL5', 'Empurrar o clipe 5 quadros para trás', ['Alt+Shift+←'], 'Edição'], ['nudgeR5', 'Empurrar o clipe 5 quadros para a frente', ['Alt+Shift+→'], 'Edição'], ['del', 'Excluir', ['Delete'], 'Edição'], ['ripple', 'Excluir e fechar o buraco', ['Shift+Delete', 'Shift+Backspace'], 'Edição'],
    ['dup', 'Duplicar', ['Ctrl+D'], 'Edição'], ['undo', 'Desfazer', ['Ctrl+Z'], 'Edição'], ['redo', 'Refazer', ['Ctrl+Shift+Z', 'Ctrl+Y'], 'Edição'], ['deselect', 'Tirar a seleção', ['Ctrl+Shift+A'], 'Edição'],
    ['sel', 'Ferramenta seleção', ['V'], 'Ferramentas'], ['blade', 'Ferramenta lâmina', ['B'], 'Ferramentas'], ['unlink', 'Desvincular áudio e vídeo', ['U'], 'Ferramentas'], ['snap', 'Ímã', ['N'], 'Ferramentas'], ['zin', 'Aproximar a linha do tempo', ['+'], 'Ferramentas'], ['zout', 'Afastar a linha do tempo', ['-'], 'Ferramentas'],
    ['marker', 'Marcador no cursor', ['M'], 'Marcas'], ['prevMark', 'Marcador anterior', ['Shift+↑'], 'Marcas'], ['nextMark', 'Próximo marcador', ['Shift+↓'], 'Marcas'],
    ['stopBack', 'Parar e voltar ao começo', ['Ctrl+Space'], 'Reprodução'], ['markIn', 'Marcar entrada', ['I'], 'Marcas'], ['markOut', 'Marcar saída', ['O'], 'Marcas'], ['clearRange', 'Limpar entrada e saída', ['Alt+X'], 'Marcas'], ['loop', 'Tocar em laço', ['Ctrl+L'], 'Reprodução'],
    ['prevKey', 'Quadro-chave anterior', ['['], 'Edição'], ['nextKey', 'Próximo quadro-chave', [']'], 'Edição'], ['title', 'Título no cursor', ['Ctrl+T'], 'Edição'], ['copy', 'Copiar', ['Ctrl+C'], 'Edição'], ['cut', 'Recortar', ['Ctrl+X'], 'Edição'], ['paste', 'Colar no cursor', ['Ctrl+V'], 'Edição'], ['selectAll', 'Escolher todos os clipes', ['Ctrl+A'], 'Edição'], ['toggleClip', 'Ativar / desativar o clipe', ['D'], 'Edição'], ['textTool', 'Ferramenta texto na tela', ['T'], 'Ferramentas'], ['linked', 'Seleção ligada', ['Ctrl+Shift+L'], 'Edição'],
    ['import', 'Importar mídia', ['Ctrl+I'], 'Projeto'], ['export', 'Exportar vídeo', ['Ctrl+E'], 'Projeto'], ['save', 'Salvar', ['Ctrl+S'], 'Projeto'], ['projects', 'Projetos', ['Ctrl+O'], 'Projeto'], ['mixer', 'Mixer de áudio', ['Ctrl+M'], 'Projeto'],
  ],
  imagem: [
    ['undo', 'Desfazer', ['Ctrl+Z'], 'Edição'], ['redo', 'Refazer', ['Ctrl+Shift+Z', 'Ctrl+Y'], 'Edição'], ['open', 'Abrir arquivo', ['Ctrl+O'], 'Arquivo'], ['save', 'Salvar o projeto', ['Ctrl+S'], 'Arquivo'], ['export', 'Exportar', ['Ctrl+E'], 'Arquivo'],
    ['play', 'Tocar / pausar (motion)', ['Space'], 'Reprodução'], ['panel', 'Mostrar / esconder os ajustes', ['\\'], 'Tela'],
    ['move', 'Ferramenta mover', ['V'], 'Ferramentas'], ['brush', 'Pincel de desmanchar', ['P'], 'Ferramentas'], ['pick', 'Conta-gotas', ['I'], 'Ferramentas'], ['text', 'Texto', ['T'], 'Ferramentas'],
    ['help', 'Lista de atalhos', ['?'], 'Tela'],
  ],
};
/* imagem e motion são o mesmo editor */
const appKey = (app) => (app === 'motion' ? 'imagem' : app);
export function keymap(app) {
  const a = appKey(app), over = cfg.keys[a] || {};
  return Object.fromEntries((ACTIONS[a] || []).map(([id, , def]) => [id, over[id] || def]));
}
/* a ação de um evento (ou null) */
export function actionOf(app, e) {
  const c = comboOf(e); if (!c) return null;
  for (const [id, combos] of Object.entries(keymap(app))) if (combos.includes(c)) return id;
  return null;
}
export function setKey(app, id, combos) {
  const a = appKey(app);
  cfg.keys[a] = { ...(cfg.keys[a] || {}), [id]: combos };
  persist();
}
export function resetKeys(app) { delete cfg.keys[appKey(app)]; persist(); }
/* quem mais usa esta combinação (para avisar conflito) */
export function whoUses(app, combo, except) {
  return Object.entries(keymap(app)).filter(([id, cs]) => id !== except && cs.includes(combo)).map(([id]) => id);
}
