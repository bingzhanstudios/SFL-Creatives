// main.js: liga a interface aos efeitos (editor do app: app/web; o site da raiz ficou congelado).
// Modos de edição (imagem, vídeo, motion), como nos editores: cada um mostra só os seus efeitos e blocos.
// Imagem (threshold, bitmap): prévia em até 1400 px, exportação PNG na resolução original;
// dividem níveis, curva, suavizar e cores. A origem é uma imagem ou um texto com degradê (text.js).
// Efeitos de GPU (neon, tubo, vhs): servem a foto e a vídeo, com acabamento opcional por cima; desenhados em WebGL2 (gl.js) no canvas #tv.
// Vídeo: inteiro, sem limite de duração, desenhado por quadro, exportado gravando o canvas.
// Os ajustes ficam guardados no navegador (localStorage) entre uma visita e outra.
import { CurveEditor, DEFAULT_POINTS } from './curve.js';
import { checkFile } from './arquivos.js';
import * as C from './config.js';
import { initMenu, openMenu as openEscMenu } from './menu.js';
import { initMenubar } from './menubar.js';
import { initExit } from './sair.js';
import { initMotion } from './movimento.js';
import { luminance, histogram, levelsLUT, toneLUT, render } from './threshold.js';
import { dither, paint, METHODS } from './bitmap.js';
import { textCanvas, FONTS, DIRS } from './text.js';
import { Gpu, PASS, postOn } from './gl.js';
import { TUBO, MASKS, PRESETS } from './tubo.js';
import { NEON, PALETTES, PATTERNS, STOPS, neonThumb } from './neon.js';
import { VHS, VHS_PRESETS } from './vhs.js';
import { GLIFOS, GLYPH_SETS, cleanGlyphs, glyphAtlas, resetAtlas } from './glifos.js';
import { TERMICO, THERMAL, THERMAL_NAMES, thermalRamp } from './termico.js';
import { WARP, newField, brush, clearField } from './warp.js';
import { RastroGizmo, SpinGizmo } from './rastro.js';
import { PATCHES, newer } from './patches.js';
import { CRT, CRT_PATTERNS, CRT_COLORS, CRT_COLOR_NAMES, CRT_PRESETS } from './crt.js';
import { TonesEditor, autoRange, otsu } from './tons.js';
import { Dial } from './dial.js';
import { keyMask } from './fundo.js';
import { UNITS, toUnit, fromUnit, formatUnit, drawRuler } from './regua.js';
import { withPPI } from './png.js';
import { ridgePaths, drawRidges, ridgeSVG } from './relevo.js';
import { halftoneDots, halftoneCMYK, drawHalftone, halftoneSVG, SHAPES, HT_PRESETS } from './halftone.js';
import { HALFTONE_GPU } from './halftone-gpu.js';
import { openProgress } from './progresso.js';
import { initWindowControls } from './controles.js';
import { saveBlob, showExported, durText } from './exportado.js';
import { initFolds, initValueEdit } from './paineis.js';
import { startTour } from './tour.js';
import { initProjects } from './projetos.js';

/* VIDEO_LIMIT: o projeto inicial cortava o vídeo num trecho de 20 s; hoje ele vai inteiro (o seletor de trecho
   do index.html fica escondido) */
const FILE_MAX = 12000, PREVIEW_MAX = 1400, VIDEO_MIN = 1280, VIDEO_MAX = 1920, VIDEO_LIMIT = Infinity, STORE = 'effects-dae:ajustes', OLD_STORE = 'effects-dae:threshold';
const HINTS = {
  difusao: 'floyd–steinberg: o erro de cada ponto passa aos vizinhos, grão orgânico',
  atkinson: 'Como no Mac antigo: espalha só parte do erro, mais contraste',
  ordenado: 'bayer 8×8: padrão de grade regular, cara de tela antiga',
};
const MASK_HINTS = {
  grade: 'Grade de abertura (Trinitron): listras RGB verticais',
  sombra: 'Máscara de sombra: tríades de pontos, a TV comum',
  fenda: 'Máscara de fenda: listras com cortes, TV dos anos 90',
  linhas: 'Só as linhas de varredura, sem fósforo colorido',
};
/* menu de efeitos, em grupos (imagem, foto e vídeo, dados); os "em breve" aparecem desativados.
   takes: o que o efeito recebe; gpu: o efeito em WebGL (gl.js), que serve a foto e a vídeo */
const EFFECTS = [
  { id: 'threshold', takes: ['imagem'], desc: 'Duas cores, corte seco' },
  { id: 'bitmap', takes: ['imagem'], desc: '1 bit, meios-tons em pontos' },
  { id: 'halftone', takes: ['imagem'], desc: 'Retícula de pontos, como impressão' },
  { id: 'duotone', takes: ['imagem'], desc: 'Duas cores em degradê', soon: true },
  { id: 'posterizar', takes: ['imagem'], desc: '3 a 8 tons chapados', soon: true },
  { id: 'neon', takes: ['imagem', 'video'], group: 'video', gpu: NEON, desc: 'Pontilhado em cores, luz na borda' },
  { id: 'tubo', takes: ['imagem', 'video'], group: 'video', gpu: TUBO, desc: 'TV de tubo que reage à imagem' },
  { id: 'crt', name: 'CRT', takes: ['imagem', 'video'], group: 'video', gpu: CRT, desc: 'Monitor com os pixels à mostra' },
  { id: 'vhs', name: 'VHS', takes: ['imagem', 'video'], group: 'video', gpu: VHS, desc: 'Fita gasta, cor vazando' },
  { id: 'glifos', takes: ['imagem', 'video'], group: 'video', gpu: GLIFOS, desc: 'Quadrados com números e símbolos' },
  { id: 'termico', name: 'Térmico', takes: ['imagem', 'video'], group: 'video', gpu: TERMICO, desc: 'Mapa de calor, câmera térmica' },
  { id: 'relevo', takes: ['imagem'], group: 'dados', desc: 'Linhas que sobem com a imagem' },
  { id: 'ascii', takes: ['imagem'], group: 'dados', desc: 'Letras e 0/1 no lugar dos pontos', soon: true },
  { id: 'barcode', takes: ['video'], group: 'dados', desc: 'A cor de cada quadro em listras', soon: true },
];
const fxInfo = (id) => EFFECTS.find((f) => f.id === id);
const CLEARABLE = ['threshold', 'bitmap', 'relevo', 'halftone', 'neon', 'glifos'];   /* efeitos com fundo transparente */
const fxLabel = (id) => fxInfo(id).name || id.charAt(0).toUpperCase() + id.slice(1);   /* nome para mostrar (com acento e maiúscula); o id fica sem */
const takes = (id, media) => fxInfo(id).takes.includes(media);
const isVideo = () => state.media === 'video';
/* modos: imagem = efeitos de foto e texto; vídeo = os que rodam em vídeo; motion = os de GPU (animam no tempo) */
const MODES = ['imagem', 'video', 'motion'];
/* o software aberto pelo launcher (index.html?app=…): o editor fica travado nesse modo, sem as abas */
const APP_NAMES = { imagem: 'Safelayer Stroke', video: 'Safelayer Cut', motion: 'Safelayer Motion' };
const APP_LOCK = MODES.includes(new URLSearchParams(location.search).get('app')) ? new URLSearchParams(location.search).get('app') : null;
const inMode = (id, mode = state.mode) => { const f = fxInfo(id); return !!f && !f.soon && (mode === 'video' ? f.takes.includes('video') : mode === 'motion' ? !!f.gpu : f.takes.includes('imagem')); };
const PAL_NAMES = { rosa: 'Rosa', acido: 'Ácido', gelo: 'Gelo', fogo: 'Fogo' };
/* réguas medem impressão (mm, ppi): no vídeo, que é um pack de efeitos, ficam de fora */
const rulersOn = () => state.rulers && state.mode !== 'video';
const $ = (id) => document.getElementById(id);
let projects = null;   /* projetos.js (criado no fim, com o editor pronto) */
const ui = {
  app: $('app'), stage: $('stage'), drop: $('drop'), dropTitle: $('dropTitle'), dropSub: $('dropSub'), view: $('view'), bar: $('stageBar'), size: $('sizeInfo'), before: $('beforeBtn'),
  open: $('openBtn'), file: $('fileInput'), exp: $('exportBtn'),
  tonesVal: $('tonesVal'), tonesHint: $('tonesHint'), nnExpo: $('nnExpo'), nnPals: $('nnPals'), nnStops: $('nnStops'),
  blur: $('blur'), blurVal: $('blurVal'), ink: $('inkColor'), paper: $('paperColor'),
  pick: $('pickBtn'), keyColor: $('keyColor'), keyTol: $('keyTol'), keyTolVal: $('keyTolVal'),
  px: $('pxSize'), pxVal: $('pxVal'), methodHint: $('methodHint'), panel: $('panel'),
  txt: $('txt'), txtSize: $('txtSize'), txtSizeVal: $('txtSizeVal'), opFrom: $('opFrom'), opTo: $('opTo'), opFromVal: $('opFromVal'), opToVal: $('opToVal'),
  fxBtn: $('fxBtn'), fxName: $('fxName'), fxList: $('fxList'),
  tv: $('tv'), video: $('video'), play: $('playBtn'), sound: $('soundBtn'), tint: $('tvTint'), invert: $('tvInvert'), maskHint: $('maskHint'),
  trimSec: $('trimSec'), trim: $('trim'), trimVal: $('trimVal'), svg: $('svgBtn'),
  frameVal: $('frameVal'), frameBtn: $('frameBtn'),
  rlLines: $('rlLines'), rlAmp: $('rlAmp'), rlStroke: $('rlStroke'),
  rulerX: $('rulerX'), rulerY: $('rulerY'), unitBtn: $('unitBtn'), rulerBtn: $('rulerBtn'), posInfo: $('posInfo'),
  fileW: $('fileW'), fileH: $('fileH'), ppi: $('filePPI'), lock: $('lockBtn'),
};
/* sliders do tubo: id do input → campo nos ajustes */
const TV_RANGES = { lines: $('tvLines'), curve: $('tvCurve'), glow: $('tvGlow'), react: $('tvReact'), noise: $('tvNoise') };
/* sliders da fita (vhs) e do acabamento dos efeitos de GPU */
const VHS_RANGES = { warp: $('vhsWarp'), noise: $('vhsNoise'), bleed: $('vhsBleed'), track: $('vhsTrack') };
const HT_RANGES = { cell: $('htCell'), angle: $('htAngle'), jitter: $('htJitter'), merge: $('htMerge') };   /* grão: o do acabamento */
const GL_RANGES = { cell: $('glCell'), squares: $('glSquares'), loose: $('glLoose'), round: $('glRound'), rate: $('glRate') };
const TH_RANGES = { blur: $('thBlur'), bands: $('thBands'), noise: $('thNoise'), expo: $('thExpo') };
const WARP_RANGES = { size: $('warpSize'), force: $('warpForce'), melt: $('warpMelt') };
const TR_RANGES = { len: $('trLen'), angle: $('trAngle'), bend: $('trBend'), fade: $('trFade'), spread: $('trSpread') };
const CRT_RANGES = { rows: $('crtRows'), glow: $('crtGlow'), shift: $('crtShift'), wave: $('crtWave'), glitch: $('crtGlitch'), bend: $('crtBend') };
const SP_RANGES = { amount: $('spAmount'), zoom: $('spZoom'), focus: $('spFocus') };
const POST_RANGES = { bloom: $('postBloom'), grain: $('postGrain'), chroma: $('postChroma'), lines: $('postLines'), vig: $('postVig') };
const values = (ranges) => Object.fromEntries(Object.entries(ranges).map(([k, el]) => [k, +el.value]));
const setValues = (ranges, v) => { for (const [k, el] of Object.entries(ranges)) if (v?.[k] != null) el.value = v[k]; };

const state = {
  bitmap: null, photo: null, scale: 1, lum: null, lumKey: '', textKey: '', sizeText: '', showBefore: false,
  media: 'imagem', mode: 'imagem', fx: 'threshold', lastFx: { imagem: 'threshold', video: 'tubo', motion: 'neon' }, method: 'difusao',
  anim: { start: null, end: null, playing: false, rec: false, t0: 0, t: 0, ease: 'suave', loop: 'volta', fps: 30, onEnd: null },
  tone: { black: 0, white: 255, gamma: 1, threshold: 128 }, autoPending: false,
  nn: { pal: [...PALETTES.rosa], palName: 'rosa' }, nnUp: 'claro', nnPattern: 'bayer', range: { src: null, lo: 0, hi: 255, at: 0 }, source: 'imagem', font: 'grotesk', dir: 'baixo',
  tvColor: 'original', mask: 'grade', invert: false, bg: 'manter', keep: null, picking: false,
  rlUp: 'claro', rlFill: 'esconder', htShape: 'circulo', inkMode: 'cor', warpMode: 'puxar', trailOn: false, trailEdit: true, crtPattern: 'pontos', crtColor: 'ciano', crtInvert: false, htCmyk: false,
  spin: { on: false, edit: true, center: { x: 0.5, y: 0.5 } },
  warp: { field: newField(1), on: false, gpu: null, cv: null, key: '' }, glUp: 'escuro', glPick: 'sorteio', thUp: 'escuro', thPal: 'classico', unit: 'mm', rulers: true, file: { sx: 1, sy: 1, lock: true }, pointer: null,
  vid: { ready: false, url: '', start: 0, playing: true, sound: false, speed: 1, recording: false, onEnd: null },
  gpu: null, audio: null,
};
const tvSettings = () => ({
  color: state.tvColor, tint: ui.tint.value, mask: state.mask, invert: state.invert,
  ...Object.fromEntries(Object.entries(TV_RANGES).map(([k, el]) => [k, +el.value])),
});
const nnSettings = () => ({ pal: [...state.nn.pal], palName: state.nn.palName, px: +ui.px.value, light: dial.value, pattern: state.nnPattern, up: state.nnUp, expo: +ui.nnExpo.value });
/* rastro do térmico: valores dos sliders (a seta na prévia escreve neles) */
const trailSettings = () => { const v = values(TR_RANGES); return { on: state.trailOn, len: v.len / 100, angle: v.angle, bend: v.bend / 100, fade: v.fade, spread: v.spread }; };
/* giro (sub-efeito de camadas): sliders + centro arrastado na prévia */
const spinSettings = () => ({ on: state.spin.on, ...values(SP_RANGES), center: { ...state.spin.center } });
const glSettings = () => ({ ...values(GL_RANGES), chars: $('glChars').value, cols: [$('glBg').value, $('glInk').value, $('glSym').value], up: state.glUp, pick: state.glPick });
const settings = () => ({
  mode: state.mode, fx: state.fx, method: state.method, px: +ui.px.value, ...state.tone, inkFromImage: state.inkMode === 'imagem',
  blur: +ui.blur.value, ink: ui.ink.value, paper: ui.paper.value, clear: state.bg === 'transparente', points: editor.points,
  keyColor: ui.keyColor.value, keyTol: +ui.keyTol.value,
  rl: { lines: +ui.rlLines.value, amp: +ui.rlAmp.value, stroke: +ui.rlStroke.value, up: state.rlUp, fill: state.rlFill === 'esconder' },
  unit: state.unit, ppi: ppi(), rulers: state.rulers, lock: state.file.lock,
  source: state.source, text: ui.txt.value, font: state.font, size: +ui.txtSize.value, dir: state.dir, from: +ui.opFrom.value / 100, to: +ui.opTo.value / 100,
  tv: tvSettings(), nn: nnSettings(), vhs: values(VHS_RANGES), post: values(POST_RANGES), ht: { ...values(HT_RANGES), shape: state.htShape, cmyk: state.htCmyk }, spin: spinSettings(),
  warp: values(WARP_RANGES), crt: { ...values(CRT_RANGES), pattern: state.crtPattern, color: state.crtColor, invert: state.crtInvert }, gl: glSettings(), th: { ...values(TH_RANGES), up: state.thUp, pal: state.thPal, trail: trailSettings() },
});

const editor = new CurveEditor($('curve'), { onChange: () => schedule() });
/* tons: níveis e corte num gráfico só (tons.js) */
const tones = new TonesEditor($('tones'), {
  onChange: (v) => { Object.assign(state.tone, { black: v.black, white: v.white, gamma: v.gamma }); if (v.cut != null) state.tone.threshold = v.cut; schedule(); },
});
/* neon: disco de luz da borda; padrão vindo de baixo à esquerda, como na referência */
const dial = new Dial($('nnDial'), { onChange: () => schedule() });
dial.set({ x: -0.6, y: 0.6 });

/* ---------- micro interações: animações curtas (Web Animations); com "menos movimento" no sistema, nenhuma ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function motion(el, frames, opts) {
  if (!el || calm.matches) return null;
  try { return el.animate(frames, { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)', ...opts }); } catch (e) { return null; }
}
/* trilho do slider verde até o marcador */
const fill = (r) => r.style.setProperty('--p', `${(r.value - r.min) / (r.max - r.min || 1) * 100}%`);
/* botão de exportar: confirma "Salvo" e depois volta ao rótulo */
function done(btn, label) {
  btn.classList.remove('is-busy'); btn.classList.add('is-done'); btn.textContent = 'Salvo'; btn.setAttribute('aria-label', 'Salvo');
  announce('Arquivo salvo');
  clearTimeout(btn.doneTimer);
  btn.doneTimer = setTimeout(() => { btn.classList.remove('is-done'); setLabel(btn, label()); }, 1400);
}
/* rótulo de botão em duas partes: a 1ª palavra sempre; o resto some no celular (o nome completo fica no aria-label) */
function setLabel(btn, text) {
  const [first, ...rest] = text.split(' ');
  btn.innerHTML = rest.length ? `${first}<span class="more"> ${rest.join(' ')}</span>` : first;
  btn.setAttribute('aria-label', text);
}
/* avisos para leitor de tela (imagem aberta, arquivo salvo) */
const announce = (msg) => { $('status').textContent = ''; requestAnimationFrame(() => { $('status').textContent = msg; }); };
const labelFree = () => !state.vid.recording && !ui.exp.matches('.is-busy, .is-done');

/* ---------- abrir arquivo: imagem ou vídeo, troca o efeito se precisar ---------- */
async function load(file) {
  if (!file) return;
  /* confere o conteúdo, o tamanho e a dimensão antes de abrir (arquivos.js) */
  const chk = await checkFile(file, ['image', 'video']);
  if (!chk.ok) { notice({ id: 'arquivo', title: `Não abrimos ${file.name || 'o arquivo'}`, text: chk.reason, timeout: 7000 }); return; }
  /* vídeo leva ao modo vídeo; imagem fica no modo imagem ou motion (do vídeo, volta para imagem) */
  if (chk.kind === 'video') { if (wrongApp('video')) return; setMode('video', true); loadVideo(file); }
  else { if (wrongApp('imagem')) return; if (state.mode === 'video') setMode('imagem', true); state.src = { id: crypto.randomUUID(), blob: file, name: file.name }; loadImage(file); }
}
/* arquivo do outro software (vídeo no Safelayer Stroke, imagem no Safelayer Cut): avisa e oferece abrir lá */
function wrongApp(kind) {
  if (!APP_LOCK || (kind === 'video') === (APP_LOCK === 'video')) return false;
  const target = kind === 'video' ? 'video' : 'imagem';
  notice({ id: 'app', title: kind === 'video' ? 'Isto é um vídeo' : 'Isto é uma imagem', text: `Este é o ${APP_NAMES[APP_LOCK]}: abra no ${APP_NAMES[target]}`,
    actions: [{ label: `Abrir o ${APP_NAMES[target]}`, primary: true, run: () => window.effectsApp?.openApp(target) }, { label: 'OK' }], timeout: 9000 });
  return true;
}
async function loadImage(file) {
  state.photo = await createImageBitmap(file);
  state.imgName = file.name || 'exemplo';
  state.warp.field = newField(state.photo.width / state.photo.height);   /* imagem nova começa sem desmanchar */
  state.file.sx = state.file.sy = 1;   /* imagem nova começa no tamanho original */
  state.source = 'imagem';
  state.reveal = state.autoPending = true;
  announce(`Imagem aberta, ${state.photo.width} por ${state.photo.height} pixels`);   /* imagem nova: tons ajustados sozinhos */
  sync();
}

/* troca a origem do desenho e ajusta a prévia ao tamanho dela */
function useSource(src) {
  state.bitmap = src; state.lumKey = ''; lumCache.clear();   /* fonte nova: nada do cache vale mais */
  if (!src) return;
  const { width: w, height: h } = src;
  state.scale = Math.min(1, PREVIEW_MAX / Math.max(w, h));
  ui.view.width = Math.round(w * state.scale); ui.view.height = Math.round(h * state.scale);
  state.sizeText = `${w} × ${h} px${state.source === 'texto' ? ', texto' : ''}`;
  fitField(w, h);
}

/* refaz o texto só quando algo dele muda */
function updateSource(s) {
  if (s.source === 'texto') {
    const key = JSON.stringify([s.text, s.font, s.size, s.dir, s.from, s.to]);
    if (key !== state.textKey) { state.textKey = key; useSource(textCanvas(s)); }
  } else {
    state.textKey = '';
    if (state.bitmap !== state.photo) useSource(state.photo);
  }
}

/* ---------- desmanchar: a fonte passa pelo campo de deslocamento antes do efeito ---------- */
/* devolve a fonte entortada (num canvas de até 2048 px) ou a própria fonte, se nada foi desmanchado.
   Foto: refeita só quando o campo ou o derreter mudam; vídeo: a cada quadro */
function warped(src, w, h) {
  const W = state.warp, melt = +WARP_RANGES.melt.value, f = W.field, spin = spinSettings();
  if (!f.used && !melt && !spin.on) return src;
  if (!W.gpu) { try { W.cv = new OffscreenCanvas(1, 1); W.gpu = new Gpu(W.cv); } catch (e) { return src; } }
  const live = src instanceof HTMLVideoElement, key = `${f.ver}:${melt}:${w}x${h}:${JSON.stringify(spin)}`;
  if (!live && W.src === src && W.key === key) return W.cv;
  const k = Math.min(1, 2048 / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
  if (W.cv.width !== cw || W.cv.height !== ch) { W.cv.width = cw; W.cv.height = ch; }
  W.gpu.render(WARP, src, { field: f, melt, spin }, { srcW: w, srcH: h });
  W.src = src; W.key = key;
  return W.cv;
}
const fitField = (w, h) => { if (Math.abs(state.warp.field.aspect - w / h) > 0.01) state.warp.field = newField(w / h); };

/* curva do painel como tira de 256 px, para os efeitos de GPU (guardada enquanto a curva não muda) */
let curveTex = { key: '', c: null };
function curveCanvas() {
  const lut = editor.lut(), key = lut.join(',');
  if (curveTex.key === key) return curveTex.c;
  const c = new OffscreenCanvas(256, 1), x = c.getContext('2d'), img = x.createImageData(256, 1);
  lut.forEach((v, i) => img.data.set([v, v, v, 255], i * 4));
  x.putImageData(img, 0, 0);
  return (curveTex = { key, c }).c;
}

/* luminância da grade, refeita só quando a grade, o desfoque ou a cor retirada mudam.
   Devolve também a máscara da cor retirada (só para foto; no texto não se aplica) */
function lumAt(w, h, blurPx, s) {
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
  const src = warped(state.bitmap, state.bitmap.width, state.bitmap.height);   /* desmanchada, se for o caso */
  x.drawImage(src, 0, 0, w, h);   /* base nítida: as bordas do desfoque não escurecem */
  const keep = s.source === 'imagem' && s.keyTol > 0 ? keyMask(x.getImageData(0, 0, w, h), s.keyColor, s.keyTol) : null;
  if (blurPx > 0) { x.filter = `blur(${blurPx}px)`; x.drawImage(src, 0, 0, w, h); x.filter = 'none'; }
  const img = x.getImageData(0, 0, w, h), lum = luminance(img);
  if (keep) for (let i = 0; i < lum.length; i++) if (!keep[i]) lum[i] = 255;   /* o que sai conta como fundo: sem pontos em volta */
  return { lum, keep, rgb: img.data };   /* rgb: para a tinta na cor da imagem */
}

/* grade do efeito: no threshold é a própria imagem; no bitmap, um ponto a cada `px` pixels.
   cap limita a grade ao tamanho da prévia */
function grid(s, capW, capH) {
  const { width: W, height: H } = state.bitmap;
  if (s.fx !== 'bitmap') return [capW, capH];
  const gw = Math.max(1, Math.round(W / s.px)), gh = Math.max(1, Math.round(H / s.px));
  return gw > capW ? [capW, capH] : [gw, gh];
}

/* relevo: linhas a partir da luminância da grade, desenhadas em W×H (vetor: qualquer tamanho).
   k = px de saída por px do arquivo, para o traço manter a espessura real */
function relevoPaths({ lum, keep }, gw, gh, s) { return ridgePaths(lum, toneLUT(levelsLUT(s), editor.lut()), gw, gh, s.rl, keep); }
function drawRelevo(ctx, data, gw, gh, W, H, s, k) {
  drawRidges(ctx, relevoPaths(data, gw, gh, s), W, H, { ink: s.ink, paper: s.clear ? null : s.paper, stroke: Math.max(0.5, s.rl.stroke * k), fill: s.rl.fill });
}

/* halftone: pontos a partir da luminância da grade (a célula vem em px da imagem e vira px da grade),
   desenhados em W×H (vetor: qualquer tamanho) */
function htDots({ lum, rgb }, gw, gh, s) {
  if (s.ht.cmyk) return halftoneCMYK(rgb, toneLUT(levelsLUT(s), editor.lut()), gw, gh, { ...s.ht, cell: s.ht.cell * gw / state.bitmap.width });
  return halftoneDots(lum, toneLUT(levelsLUT(s), editor.lut()), gw, gh, { ...s.ht, cell: s.ht.cell * gw / state.bitmap.width }, s.inkFromImage ? rgb : null);
}
function drawHt(ctx, data, gw, gh, W, H, s) {
  drawHalftone(ctx, htDots(data, gw, gh, s), gw, gh, W, H, { ink: s.ink, paper: s.clear ? null : s.paper, merge: s.ht.merge, grain: s.ht.grain });
}

/* halftone na GPU (prévia e PNG): a entrada são os mesmos pixels que a CPU usaria (grade da prévia, já com
   desmanchar, giro, suavizar e cor retirada), então tons automáticos e histograma seguem iguais. O custo
   depende dos pixels da tela, não da quantidade de pontos: como nos editores do tipo Affinity */
const htInput = { data: null, c: null };
function htSource(data, gw, gh) {   /* canvas com os pixels da grade; o que a cor retirada tirou vira branco */
  if (htInput.data === data) return htInput.c;
  const c = new OffscreenCanvas(gw, gh), img = new ImageData(new Uint8ClampedArray(data.rgb), gw, gh);
  if (data.keep) for (let i = 0; i < data.keep.length; i++) if (!data.keep[i]) img.data.set([255, 255, 255, 255], i * 4);
  c.getContext('2d').putImageData(img, 0, 0);
  return Object.assign(htInput, { data, c }).c;
}
let toneTex = { key: '', c: null };
function toneCanvas(s) {   /* níveis + curva numa tira de 256 px */
  const lut = toneLUT(levelsLUT(s), editor.lut()), key = lut.join(',');
  if (toneTex.key === key) return toneTex.c;
  const c = new OffscreenCanvas(256, 1), x = c.getContext('2d'), img = x.createImageData(256, 1);
  lut.forEach((v, i) => img.data.set([v, v, v, 255], i * 4));
  x.putImageData(img, 0, 0);
  return (toneTex = { key, c }).c;
}
const htGpuSettings = (s) => ({ ...s.ht, grain: 0, imgW: state.bitmap.width, fromImage: s.inkFromImage, ink: s.ink, paper: s.paper, clear: s.clear, tone: toneCanvas(s) });
/* desenha o halftone da GPU em W×H no contexto (devolve false se não houver WebGL2: aí vale o vetor) */
const htView = { gpu: null, cv: null };
function drawHtGpu(ctx, data, gw, gh, W, H, s) {
  try {
    if (!htView.gpu) { htView.cv = new OffscreenCanvas(W, H); htView.gpu = new Gpu(htView.cv); }
  } catch (e) { return false; }
  if (htView.cv.width !== W || htView.cv.height !== H) { htView.cv.width = W; htView.cv.height = H; }
  const src = htSource(data, gw, gh);
  htView.gpu.render(HALFTONE_GPU, src, htGpuSettings(s), { srcW: src.width, srcH: src.height, post: s.post });
  ctx.clearRect(0, 0, W, H); ctx.drawImage(htView.cv, 0, 0);
  return true;
}

/* acabamento nos efeitos de CPU: o resultado passa por uma GPU à parte, só com a passada de cópia + POST */
const postGpu = { gpu: null, cv: null };
function postPass(canvas, s, t = 0) {
  if (!postOn(s.post)) return;
  try { if (!postGpu.gpu) { postGpu.cv = new OffscreenCanvas(1, 1); postGpu.gpu = new Gpu(postGpu.cv); } } catch (e) { return; }
  const { width: w, height: h } = canvas;
  if (postGpu.cv.width !== w || postGpu.cv.height !== h) { postGpu.cv.width = w; postGpu.cv.height = h; }
  postGpu.gpu.render(PASS, canvas, {}, { srcW: w, srcH: h, post: s.post, t });
  const x = canvas.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(postGpu.cv, 0, 0);
}

/* pinta o efeito numa tela do tamanho da grade */
function paintEffect({ lum, keep, rgb }, gw, gh, s) {
  const c = new OffscreenCanvas(gw, gh), x = c.getContext('2d'), tone = toneLUT(levelsLUT(s), editor.lut()), img = x.createImageData(gw, gh);
  const colors = s.inkFromImage ? rgb : null;
  x.putImageData(s.fx === 'bitmap' ? paint(dither(lum, tone, gw, gh, s.method), s.ink, s.paper, img, s.clear, keep, colors) : render(lum, tone, s.threshold, s.ink, s.paper, img, s.clear, keep, colors), 0, 0);
  return c;
}

/* ---------- desenho ---------- */
let raf = 0, lastSchedule = 0, editGap = 1e9, fullTimer = 0;
/* pedidos seguidos (menos de 140 ms) = alguém arrastando: o desenho pode sair em rascunho */
function schedule() { const now = performance.now(); editGap = now - lastSchedule; lastSchedule = now; if (!raf) raf = requestAnimationFrame(draw); }
/* depois do arrasto, um desenho caprichado */
function finishDraft() { clearTimeout(fullTimer); fullTimer = setTimeout(() => { editGap = 1e9; if (!raf) raf = requestAnimationFrame(draw); }, 160); }
/* luminâncias recentes (a do rascunho e a cheia), para alternar entre elas sem refazer */
const lumCache = new Map();
function draw() {
  raf = 0;
  const s = settings(), video = isVideo(), gpu = fxInfo(s.fx).gpu;
  ui.blurVal.textContent = `${s.blur} px`; ui.pxVal.textContent = `${s.px} px`;
  $('nnExpoVal').textContent = s.nn.expo; $('nnLightVal').textContent = dial.describe();
  tones.set({ black: s.black, white: s.white, gamma: s.gamma, cut: s.fx === 'threshold' ? s.threshold : null });
  ui.tonesVal.innerHTML = `Preto <b>${s.black}</b>, meio <b>${s.gamma.toFixed(2)}</b>, branco <b>${s.white}</b>${s.fx === 'threshold' ? `, corte <b>${s.threshold}</b>` : ''}`;
  ui.tonesHint.textContent = s.fx === 'threshold' ? 'À esquerda do corte vira tinta, clique no gráfico para levar o corte até ali' : 'Ajustados sozinhos ao abrir a imagem, arraste os marcadores';
  ui.txtSizeVal.textContent = s.size; ui.opFromVal.textContent = `${ui.opFrom.value}%`; ui.opToVal.textContent = `${ui.opTo.value}%`;
  for (const el of [...Object.values(TV_RANGES), ...Object.values(VHS_RANGES), ...Object.values(POST_RANGES), ...Object.values(HT_RANGES), ...Object.values(GL_RANGES), ...Object.values(TH_RANGES), ...Object.values(WARP_RANGES), ...Object.values(TR_RANGES), ...Object.values(CRT_RANGES), ...Object.values(SP_RANGES)]) $(`${el.id}Val`).textContent = el.value;
  $('trLenVal').textContent = `${TR_RANGES.len.value}%`; $('trAngleVal').textContent = `${TR_RANGES.angle.value}°`;
  $('glCellVal').textContent = `${s.gl.cell} px`; if (!s.th.bands) $('thBandsVal').textContent = 'Suave';
  const glyphs = cleanGlyphs(s.gl.chars); $('glCount').textContent = `${glyphs.length} ${glyphs.length === 1 ? 'símbolo' : 'símbolos'}`;
  $('htCellVal').textContent = `${s.ht.cell} px`; $('htAngleVal').textContent = `${s.ht.angle}°`;
  $('rlLinesVal').textContent = s.rl.lines; $('rlAmpVal').textContent = s.rl.amp; $('rlStrokeVal').textContent = `${s.rl.stroke} px`;
  ui.keyTolVal.textContent = s.keyTol;
  if (labelFree()) setLabel(ui.exp, expLabel());
  document.querySelectorAll('.range').forEach(fill);
  ui.trimVal.textContent = `${state.vid.start.toFixed(1).replace('.', ',')} s`;
  editor.setThreshold(s.fx === 'threshold' ? s.threshold : null);
  drawThumbs(s);
  if (!state.anim.playing) { save(s); noteHistory(s); projects?.changed(); }   /* tocando a animação: nem guarda nem entra no histórico */
  if (!video) updateSource(s);

  /* o que aparece no palco */
  const ready = video ? state.vid.ready : !!state.bitmap;
  noteOpened(ready);
  ui.drop.hidden = ready; ui.bar.hidden = !ready; $('idleNote').hidden = ready;
  $('transport').hidden = !ready || state.mode === 'imagem';
  if (state.mode === 'motion' && !anim.playing) { $('tLen').textContent = clock(+moDur.value); }
  ui.view.hidden = !ready || !!gpu; ui.tv.hidden = !ready || !gpu;
  ui.exp.disabled = !ready || state.vid.recording; ui.svg.disabled = !ready;
  ui.size.textContent = video ? state.vid.sizeText || '' : describeFile();
  /* imagem nova ou efeito novo: a prévia entra varrendo de cima para baixo, como um tubo ligando */
  if (state.reveal && ready) {
    state.reveal = false;
    motion(gpu ? ui.tv : ui.view, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 380 });
  }
  renderDims();
  $('outVal').textContent = ui.tv.width ? `${ui.tv.width} × ${ui.tv.height} px` : '';
  scheduleRulers();
  if (video) ui.tv.classList.remove('is-clear');
  if (video || !ready) return;   /* o vídeo é desenhado no laço próprio (tvLoop) */
  if (gpu) { drawGpu(s); return; }

  const w = ui.view.width, h = ui.view.height, ctx = ui.view.getContext('2d');
  ctx.clearRect(0, 0, w, h);   /* com fundo transparente, o quadro anterior não pode vazar */
  ui.view.classList.toggle('is-clear', (s.clear || (s.source === 'imagem' && s.keyTol > 0)) && !state.showBefore);
  ui.view.classList.toggle('is-picking', state.picking);
  if (state.showBefore) { ctx.drawImage(state.bitmap, 0, 0, w, h); return; }
  let [gw, gh] = grid(s, w, h);
  /* rascunho: em arrasto, threshold, bitmap e relevo de grade grande desenham com metade da grade */
  const draft = editGap < 140 && ['threshold', 'bitmap', 'relevo'].includes(s.fx) && gw * gh > 400000;
  if (draft) { gw = Math.ceil(gw / 2); gh = Math.ceil(gh / 2); finishDraft(); }
  const key = `${gw}x${gh}:${s.blur}:${s.source === 'imagem' && s.keyTol ? s.keyColor + s.keyTol : ''}:${state.warp.field.ver}:${s.warp.melt}:${JSON.stringify(s.spin)}`;
  if (state.lumKey !== key) {
    state.lum = lumCache.get(key) || lumAt(gw, gh, s.blur * gw / state.bitmap.width, s); state.lumKey = key;
    lumCache.set(key, state.lum); if (lumCache.size > 3) lumCache.delete(lumCache.keys().next().value);
  }
  if (state.autoPending) { autoTones(); schedule(); return; }
  const lv = levelsLUT(s);
  tones.setHistogram(histogram(state.lum.lum)); tones.setTone(toneLUT(lv, editor.lut()));
  editor.setHistogram(histogram(state.lum.lum, lv));
  if (s.fx === 'relevo') { drawRelevo(ctx, state.lum, gw, gh, w, h, s, w / fileSize()[0]); postPass(ui.view, s); return; }
  if (s.fx === 'halftone') { if (!drawHtGpu(ctx, state.lum, gw, gh, w, h, s)) { drawHt(ctx, state.lum, gw, gh, w, h, s); postPass(ui.view, s); } return; }
  ctx.imageSmoothingEnabled = false;   /* pontos do bitmap ficam quadrados */
  ctx.drawImage(paintEffect(state.lum, gw, gh, s), 0, 0, w, h);
  postPass(ui.view, s);
}

/* tons automáticos: preto e branco nas pontas do histograma, gama neutro e, no threshold, o corte de Otsu */
function autoTones() {
  state.autoPending = false;
  const h = histogram(state.lum.lum), [black, white] = autoRange(h);
  Object.assign(state.tone, { black, white, gamma: 1 });
  state.tone.threshold = otsu(histogram(state.lum.lum, toneLUT(levelsLUT(state.tone), editor.lut())));
}

/* ---------- efeitos de GPU (neon, tubo): o mesmo canvas #tv serve a foto e a vídeo ---------- */
function gpu() {
  if (!state.gpu) {
    try { state.gpu = new Gpu(ui.tv); } catch (e) { ui.dropSub.textContent = 'Este navegador não tem WebGL2: neon e tubo não rodam aqui'; return null; }
  }
  return state.gpu;
}
/* tamanho do canvas: o tubo fica entre 1280 e 1920 px no lado maior (abaixo disso linhas e fósforo somem);
   o neon segue a fonte, até `max` */
function gpuSize(fx, w, h, max) {
  const long = Math.max(w, h), k = fx === 'tubo' || fx === 'crt' ? Math.min(VIDEO_MAX, Math.max(VIDEO_MIN, long)) / long : Math.min(1, max / long);
  return [Math.round(w * k), Math.round(h * k)];
}
/* níveis automáticos do neon: mede a fonte numa miniatura de 64 px; no vídeo, a cada 0,4 s e suavizado */
const probe = new OffscreenCanvas(64, 64).getContext('2d', { willReadFrequently: true });
function measure(src, w, h) {
  const k = 64 / Math.max(w, h), pw = Math.max(1, Math.round(w * k)), ph = Math.max(1, Math.round(h * k));
  probe.clearRect(0, 0, 64, 64); probe.drawImage(src, 0, 0, pw, ph);
  const hist = histogram(luminance(probe.getImageData(0, 0, pw, ph))), [lo, hi] = autoRange(hist, 0.01);
  return { lo, hi, hist };   /* hist: fundo da curva nos efeitos de GPU */
}
function levelsOf(src) {
  const r = state.range, now = performance.now();
  if (src instanceof HTMLVideoElement) {
    if (now - r.at > 400 && src.readyState >= 2) {
      const m = measure(src, src.videoWidth, src.videoHeight), k = r.src === src ? 0.35 : 1;
      r.lo += (m.lo - r.lo) * k; r.hi += (m.hi - r.hi) * k; r.at = now; r.src = src; r.hist = m.hist;
      if (fxInfo(state.fx).gpu) editor.setHistogram(m.hist);
    }
  } else if (r.src !== src) Object.assign(r, measure(src, src.width, src.height), { src, at: now });
  return r;
}
function gpuSettings(fx, src) {
  if (fx === 'tubo') return tvSettings();
  if (fx === 'vhs') return values(VHS_RANGES);
  if (fx === 'crt') return { ...values(CRT_RANGES), pattern: state.crtPattern, color: state.crtColor, invert: state.crtInvert, lut: curveCanvas() };
  if (fx === 'termico') { const r = levelsOf(src); return { ...values(TH_RANGES), up: state.thUp, lo: r.lo, hi: r.hi, ramp: thermalRamp(state.thPal), curve: curveCanvas(), trail: trailSettings() }; }
  if (fx === 'glifos') {
    const r = levelsOf(src), g = glSettings(), glyphs = cleanGlyphs(g.chars);
    return { ...g, glyphs, atlas: glyphAtlas(glyphs), curve: curveCanvas(), orig: state.inkMode === 'imagem', lo: r.lo, hi: r.hi, clear: state.bg === 'transparente' && !isVideo() };
  }
  const r = levelsOf(src);
  return { ...nnSettings(), curve: curveCanvas(), orig: state.inkMode === 'imagem', clear: state.bg === 'transparente' && !isVideo(), lo: r.lo, hi: r.hi };
}
/* foto ou texto num efeito de GPU: desenhado uma vez a cada mudança */
function drawGpu(s) {
  const g = gpu(), src = state.bitmap;
  if (!g) return;
  const [w, h] = gpuSize(s.fx, src.width, src.height, PREVIEW_MAX);
  if (ui.tv.width !== w || ui.tv.height !== h) { ui.tv.width = w; ui.tv.height = h; scheduleRulers(); }
  ui.tv.classList.toggle('is-clear', (s.fx === 'neon' || s.fx === 'glifos') && s.clear && !state.showBefore);
  const shown = state.showBefore ? src : warped(src, src.width, src.height);   /* antes: a fonte sem nada, nem desmanchar */
  g.render(fxInfo(s.fx).gpu, shown, gpuSettings(s.fx, src), { srcW: shown.width, srcH: shown.height, bypass: state.showBefore, post: s.post, t: state.mode === 'motion' ? state.anim.t : 0 });
  if (state.range.hist) editor.setHistogram(state.range.hist);
}

/* ---------- vídeo: inteiro, efeito por quadro ---------- */
async function loadVideo(file) {
  const v = ui.video, vid = state.vid;
  state.vidName = file.name || 'vídeo';
  if (!gpu()) return;
  if (vid.url) URL.revokeObjectURL(vid.url);
  vid.ready = false; vid.url = v.src = URL.createObjectURL(file);
  try { await new Promise((ok, fail) => { v.onloadeddata = ok; v.onerror = fail; }); }
  catch (e) {   /* em geral é codec: o formato é aceito, mas o navegador não decodifica (ex.: h.264 no chromium livre) */
    ui.dropSub.textContent = 'Este navegador não decodifica esse vídeo; no Chrome, Edge ou Firefox ele deve abrir'; return;
  }
  if (!Number.isFinite(v.duration)) {   /* webm gravado em navegador vem sem duração: um salto ao fim revela */
    v.currentTime = 1e101;
    await Promise.race([new Promise((r) => { v.ondurationchange = r; }), new Promise((r) => setTimeout(r, 1500))]);
    v.ondurationchange = null; v.currentTime = 0;
  }
  setupAudio();
  [ui.tv.width, ui.tv.height] = gpuSize(state.fx, v.videoWidth, v.videoHeight, VIDEO_MAX);
  state.warp.field = newField(v.videoWidth / v.videoHeight);   /* vídeo novo começa sem desmanchar */
  const dur = Number.isFinite(v.duration) ? v.duration : 0;
  vid.start = 0; ui.trim.max = '0'; ui.trim.value = 0;
  vid.long = false;
  vid.sizeText = `${v.videoWidth} × ${v.videoHeight} px${dur ? `, ${dur.toFixed(1).replace('.', ',')} s` : ''}`;
  vid.ready = true; vid.playing = true; state.reveal = true;
  announce('Vídeo aberto');
  v.play().catch(() => { vid.playing = false; syncPlayback(); });
  sync();
}

/* o som passa pelo WebAudio: um ramo vai para a gravação (sempre), outro para a caixa (botão de som) */
function setupAudio() {
  if (state.audio) { state.audio.ctx.resume(); return; }
  try {
    const ctx = new AudioContext(), src = ctx.createMediaElementSource(ui.video), gain = ctx.createGain(), dest = ctx.createMediaStreamDestination();
    src.connect(gain).connect(ctx.destination); src.connect(dest);
    state.audio = { ctx, gain, dest };
    syncPlayback();
  } catch (e) { /* sem WebAudio: o vídeo sai mudo */ }
}

function vidEnd() {
  const v = ui.video, dur = Number.isFinite(v.duration) ? v.duration : Infinity;
  return Math.min(dur, state.vid.start + VIDEO_LIMIT);
}

/* laço contínuo: desenha o quadro atual e volta ao começo quando o vídeo acaba */
function tvLoop(now) {
  requestAnimationFrame(tvLoop);
  const v = ui.video, vid = state.vid;
  if (!vid.ready || !isVideo()) return;
  const end = vidEnd();
  if (v.ended || v.currentTime >= end - 0.02 || v.currentTime < vid.start - 0.1) {
    if (vid.recording) { vid.onEnd?.(); }
    else { v.currentTime = vid.start; if (vid.playing) v.play().catch(() => {}); }
  }
  if (v.readyState >= 2) {
    const [w, h] = gpuSize(state.fx, v.videoWidth, v.videoHeight, VIDEO_MAX);   /* trocar de efeito pode mudar o tamanho */
    if (!vid.recording && (ui.tv.width !== w || ui.tv.height !== h)) { ui.tv.width = w; ui.tv.height = h; scheduleRulers(); }
    const raw = state.showBefore && !vid.recording, frame = raw ? v : warped(v, v.videoWidth, v.videoHeight);
    state.gpu.render(fxInfo(state.fx).gpu, frame, gpuSettings(state.fx, v), { srcW: frame.width || v.videoWidth, srcH: frame.height || v.videoHeight, t: now / 1000, bypass: raw, post: values(POST_RANGES) });
  }
  /* transporte: relógio e cursor da linha do tempo acompanham o vídeo */
  const len = Math.max(0.04, end - vid.start), cur = Math.max(0, Math.min(len, v.currentTime - vid.start));
  headAt(cur / len); $('tTime').textContent = clock(cur); $('tLen').textContent = clock(len);
  ui.frameVal.textContent = `${cur.toFixed(1).replace('.', ',')} / ${len.toFixed(1).replace('.', ',')} s`;
  if (vid.recording) {
    const done = Math.max(0, v.currentTime - vid.start), all = Math.max(0.04, end - vid.start);
    ui.exp.textContent = `Gravando ${done.toFixed(0)} / ${all.toFixed(0)} s`;
    vid.prog?.set(done / all, `${clock(done)} de ${clock(all)}, tempo real${state.audio ? ', com som' : ''}`, 'Gravando');
  }
}
requestAnimationFrame(tvLoop);

function syncPlayback() {
  const vid = state.vid;
  ui.play.textContent = vid.playing ? 'Pausar' : 'Tocar'; ui.play.setAttribute('aria-pressed', String(vid.playing));
  ui.sound.textContent = vid.sound ? 'Som ligado' : 'Som desligado'; ui.sound.setAttribute('aria-pressed', String(vid.sound));
  ui.video.defaultPlaybackRate = ui.video.playbackRate = vid.speed;   /* trocar o arquivo volta ao padrão: os dois ficam iguais */
  document.querySelectorAll('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.speed === vid.speed)));
  if (state.audio) state.audio.gain.gain.value = vid.sound ? 1 : 0;
}

/* grava o trecho em tempo real: canvas + som. Tenta mp4 e cai para webm: há navegadores que
   dizem aceitar mp4 mas não têm o codificador, e aí o gravador falha logo no começo */
const MIMES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
async function exportVideo() {
  const vid = state.vid;
  vid.recording = true; vid.cancel = false; ui.exp.disabled = true; ui.exp.classList.add('is-busy');
  vid.prog = openProgress({ title: 'Exportando o vídeo…', onCancel: () => { vid.cancel = true; vid.onEnd?.(); } });
  let blob = null, mime = '';
  for (mime of MIMES.filter((t) => MediaRecorder.isTypeSupported(t))) {
    blob = await recordOnce(mime).catch(() => null);
    if (blob || vid.cancel) break;
  }
  vid.prog.close(); vid.prog = null;
  if (vid.cancel) { blob = null; announce('Exportação cancelada'); }
  vid.recording = false;
  if (vid.playing) ui.video.play().catch(() => {}); else ui.video.pause();
  if (blob) {
    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm', name = `safelayer-${state.fx}-${Date.now()}.${ext}`, v = ui.video;
    saveBlob(blob, name).then((saved) => markSaved() || showExported({ title: 'Vídeo exportado', saved, fallback: name, meta: [Number.isFinite(v.duration) ? durText(v.duration) : null, `${ui.tv.width} × ${ui.tv.height}`, ext.toUpperCase()] }));
  }
  ui.exp.classList.remove('is-busy');
  if (blob) done(ui.exp, expLabel); else if (vid.cancel) setLabel(ui.exp, expLabel()); else ui.exp.textContent = 'Não deu para gravar';
  schedule();
}
async function recordOnce(mime) {
  const v = ui.video, vid = state.vid;
  const tracks = [...ui.tv.captureStream(30).getVideoTracks(), ...(state.audio ? state.audio.dest.stream.getAudioTracks() : [])];
  const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: 12e6 }), chunks = [];
  let failed = false;
  const stopped = new Promise((r) => { rec.onstop = r; });
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  v.pause(); v.currentTime = vid.start;
  await Promise.race([new Promise((r) => { v.onseeked = r; }), new Promise((r) => setTimeout(r, 800))]);
  v.onseeked = null;
  const ended = new Promise((r) => { vid.onEnd = r; });
  rec.onerror = () => { failed = true; vid.onEnd?.(); };
  rec.start(250);
  await v.play().catch(() => {});
  await ended;
  vid.onEnd = null;
  if (rec.state !== 'inactive') rec.stop();
  await stopped;
  tracks.forEach((t) => t.kind === 'video' && t.stop());
  if (failed || !chunks.length) throw new Error(`gravação falhou: ${mime}`);
  return new Blob(chunks, { type: mime });
}

/* ---------- menu de efeitos ---------- */
/* amostra das miniaturas: esfera iluminada sobre um degradê horizontal */
const THUMB_W = 60, THUMB_H = 40, SAMPLE = (() => {
  const lum = new Uint8Array(THUMB_W * THUMB_H);
  for (let y = 0; y < THUMB_H; y++) for (let x = 0; x < THUMB_W; x++) {
    const dx = (x - 38) / 15, dy = (y - 20) / 15, r = dx * dx + dy * dy;
    const v = r < 1 ? 1 - Math.hypot(dx + 0.4, dy + 0.4) * 0.75 : x / THUMB_W * 0.8;
    lum[y * THUMB_W + x] = Math.max(0, Math.min(255, v * 255));
  }
  return lum;
})();
const IDENTITY = Uint8Array.from({ length: 256 }, (_, i) => i);

/* menu: cartões só dos efeitos prontos, por grupo; os "em breve" vão juntos numa linha no fim,
   para o menu caber na tela */
function buildMenu() {
  const card = (f) => `
    <button class="fxcard" type="button" role="menuitemradio" data-fx="${f.id}" aria-checked="false">
      <canvas class="fxcard__thumb" width="${THUMB_W}" height="${THUMB_H}" aria-hidden="true"></canvas>
      <span class="fxcard__name">${fxLabel(f.id)}</span>
      <span class="fxcard__desc">${f.desc}</span>
    </button>`;
  const groups = [['imagem', 'Imagem'], ['video', state.mode === 'video' ? 'Vídeo' : 'Foto e vídeo'], ['dados', 'Dados']];
  const ready = EFFECTS.filter((f) => inMode(f.id)), soon = EFFECTS.filter((f) => f.soon && (state.mode === 'video' ? f.takes.includes('video') : state.mode === 'imagem'));
  ui.fxList.innerHTML = groups.map(([k, title]) => {
    const cards = ready.filter((f) => (f.group || 'imagem') === k).map(card).join('');
    return cards ? `<p class="fxmenu__group" role="presentation">${title}</p>${cards}` : '';   /* grupo sem efeito neste modo: some */
  }).join('') + (soon.length ? `<p class="fxmenu__soon" role="presentation"><span>Em breve</span>${soon.map((f) => `<span class="tag" title="${f.desc}">${fxLabel(f.id)}</span>`).join('')}</p>` : '');
  thumbColors = '';   /* miniaturas novas: desenha de novo */
  [...ui.fxList.children].forEach((el, i) => el.style.setProperty('--i', i));   /* entrada em cascata */
}

/* miniaturas feitas pelos próprios efeitos, nas cores escolhidas; a do tubo é um tubo em miniatura */
let thumbColors = '', thumbRamp = null;
function drawThumbs(s) {
  const key = s.ink + s.paper + s.tv.tint + s.nn.pal.join('');
  if (thumbColors === key) return;
  thumbColors = key;
  ui.fxList.querySelectorAll('canvas.fxcard__thumb').forEach((c) => {
    const x = c.getContext('2d'), img = x.createImageData(THUMB_W, THUMB_H), fx = c.parentElement.dataset.fx;
    if (fx === 'halftone') {
      drawHalftone(x, halftoneDots(SAMPLE, IDENTITY, THUMB_W, THUMB_H, { cell: 4, angle: 45 }), THUMB_W, THUMB_H, THUMB_W, THUMB_H, { ink: s.ink, paper: s.paper });
      return;
    }
    if (fx === 'relevo') {
      drawRidges(x, ridgePaths(SAMPLE, IDENTITY, THUMB_W, THUMB_H, { lines: 12, amp: 70 }), THUMB_W, THUMB_H, { ink: s.ink, paper: s.paper, stroke: 1, fill: true });
      return;
    }
    if (fx === 'tubo') {
      const tint = [1, 3, 5].map((i) => parseInt(s.tv.tint.slice(i, i + 2), 16));
      for (let y = 0, i = 0; y < THUMB_H; y++) for (let px = 0; px < THUMB_W; px++, i++) {
        const nx = px / THUMB_W * 2 - 1, ny = y / THUMB_H * 2 - 1, vig = Math.max(0, 1 - 0.5 * (nx ** 4 + ny ** 4) * 2);
        const k = SAMPLE[i] / 255 * (y % 2 ? 0.35 : 1) * vig;
        img.data.set([tint[0] * k, tint[1] * k, tint[2] * k, 255], i * 4);
      }
    } else if (fx === 'vhs') {   /* fita: cor deslocada para a direita, linhas e tom quente */
      for (let y = 0, i = 0; y < THUMB_H; y++) for (let px = 0; px < THUMB_W; px++, i++) {
        const l = SAMPLE[i], c = SAMPLE[y * THUMB_W + Math.max(0, px - 3)], k = y % 3 ? 1 : 0.7;
        img.data.set([(c * 0.9 + 20) * k, (l * 0.8 + 14) * k, (l * 0.6 + 26) * k, 255], i * 4);
      }
    } else if (fx === 'crt') {   /* pontinhos ciano, como matriz de tela */
      for (let y = 0, i = 0; y < THUMB_H; y++) for (let px = 0; px < THUMB_W; px++, i++) {
        const cx = Math.floor(px / 3) * 3 + 1, cy = Math.floor(y / 3) * 3 + 1, l = SAMPLE[Math.min(THUMB_H - 1, cy) * THUMB_W + Math.min(THUMB_W - 1, cx)] / 255;
        const on = Math.hypot(px - cx, y - cy) < 1.2 ? 1 : 0.12;
        img.data.set([(15 + 220 * l * l) * on, (40 + 215 * l) * on, (45 + 210 * l) * on, 255], i * 4);
      }
    } else if (fx === 'termico') {   /* escala térmica clássica sobre a amostra, quente no escuro */
      const r = (thumbRamp ||= thermalRamp('classico').getContext('2d').getImageData(0, 0, 256, 1).data);   /* lida uma vez só */
      for (let i = 0; i < SAMPLE.length; i++) { const k = (255 - SAMPLE[i]) * 4; img.data.set([r[k], r[k + 1], r[k + 2], 255], i * 4); }
    } else if (fx === 'glifos') {   /* quadradinhos onde a amostra é escura */
      for (let y = 0, i = 0; y < THUMB_H; y++) for (let px = 0; px < THUMB_W; px++, i++) {
        const cx = Math.floor(px / 5) * 5 + 2, cy = Math.floor(y / 5) * 5 + 2, on = SAMPLE[Math.min(THUMB_H - 1, cy) * THUMB_W + Math.min(THUMB_W - 1, cx)] < 110;
        const inside = px % 5 < 4 && y % 5 < 4, c = on && inside ? (px % 5 === 1 && y % 5 === 1 ? 240 : 17) : 236;
        img.data.set([c, c, c, 255], i * 4);
      }
    } else if (fx === 'neon') neonThumb(SAMPLE, THUMB_W, THUMB_H, s.nn.pal, img);
    else if (fx === 'bitmap') paint(dither(SAMPLE, IDENTITY, THUMB_W, THUMB_H, 'atkinson'), s.ink, s.paper, img);
    else render(SAMPLE, IDENTITY, 128, s.ink, s.paper, img);
    x.putImageData(img, 0, 0);
  });
}

const items = () => [...ui.fxList.querySelectorAll('.fxcard:not([aria-disabled])')];
function openMenu(open) {
  ui.fxList.hidden = !open; ui.fxBtn.setAttribute('aria-expanded', String(open));
  if (open) (ui.fxList.querySelector('[aria-checked="true"]') || items()[0]).focus();
}
ui.fxBtn.addEventListener('click', () => openMenu(ui.fxList.hidden));
ui.fxList.addEventListener('click', (e) => {
  const b = e.target.closest('.fxcard');
  if (!b || b.hasAttribute('aria-disabled')) return;
  if (b.dataset.fx !== state.fx) state.reveal = true;
  state.fx = b.dataset.fx;
  openMenu(false); ui.fxBtn.focus(); sync();
  motion(ui.fxName, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }]);
});
ui.fxList.addEventListener('keydown', (e) => {
  const list = items(), i = list.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); openMenu(false); ui.fxBtn.focus(); }
  else if (/^Arrow(Down|Right)$/.test(e.key)) list[(i + 1) % list.length].focus();
  else if (/^Arrow(Up|Left)$/.test(e.key)) list[(i - 1 + list.length) % list.length].focus();
  else if (e.key === 'Tab') openMenu(false);
  else return;
  e.preventDefault();
});
ui.fxBtn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); openMenu(true); } });
addEventListener('pointerdown', (e) => { if (!ui.fxList.hidden && !e.target.closest('#fxMenu')) openMenu(false); });

/* ---------- exportar ---------- */
/* o botão diz quando o png sai sem fundo (transparente ou com cor retirada) */
function expLabel() {
  if (isVideo() || state.mode === 'motion') return 'Exportar vídeo';
  const s = settings(), gpu = fxInfo(s.fx).gpu;
  return (s.clear && CLEARABLE.includes(s.fx)) || (!gpu && s.source === 'imagem' && s.keyTol > 0) ? 'Exportar PNG sem fundo' : 'Exportar PNG';
}


/* imagem: PNG no tamanho do arquivo (original, se ninguém mexeu), com o ppi gravado */
async function exportPNG() {
  if (!state.bitmap) return;
  ui.exp.disabled = true; ui.exp.classList.add('is-busy'); ui.exp.textContent = 'Exportando…';
  const [fw, fh] = fileSize(), prog = openProgress({ title: 'Exportando a imagem…' });
  prog.set(null, `${fw} × ${fh} px, PNG`);
  await new Promise((r) => setTimeout(r, 30));   /* deixa a caixa aparecer antes do trabalho pesado */
  try { await pngWork(); } finally { prog.close(); }
  ui.exp.disabled = false; done(ui.exp, expLabel);
}
async function pngWork() {
  const s = settings(), [w, h] = fileSize(), c = new OffscreenCanvas(w, h), fx = fxInfo(s.fx);   /* tamanho escolhido em "tamanho do arquivo" */
  let htGpu = null;
  if (s.fx === 'halftone') try { htGpu = new Gpu(c); } catch (e) { /* sem WebGL2: vetor */ }
  const [gw, gh] = grid(s, w, h), x = fx.gpu || htGpu ? null : c.getContext('2d');
  if (htGpu) {   /* halftone: o mesmo shader da prévia, no tamanho do arquivo */
    const [pw, ph] = [ui.view.width, ui.view.height], src = htSource(lumAt(pw, ph, s.blur * pw / state.bitmap.width, s), pw, ph);
    htGpu.render(HALFTONE_GPU, src, htGpuSettings(s), { srcW: src.width, srcH: src.height, post: s.post });
  } else if (fx.gpu) {   /* GPU: um contexto WebGL só para a exportação, já no tamanho final */
    const src = warped(state.bitmap, state.bitmap.width, state.bitmap.height);
    new Gpu(c).render(fx.gpu, src, gpuSettings(s.fx, state.bitmap), { srcW: src.width, srcH: src.height, post: s.post });
  } else if (s.fx === 'relevo' || s.fx === 'halftone') {   /* vetor: linhas ou pontos vêm da grade da prévia e são desenhados direto no tamanho final */
    const [pw, ph] = [ui.view.width, ui.view.height], lum = lumAt(pw, ph, s.blur * pw / state.bitmap.width, s);
    if (s.fx === 'relevo') drawRelevo(x, lum, pw, ph, w, h, s, 1); else drawHt(x, lum, pw, ph, w, h, s);
  } else {
    x.imageSmoothingEnabled = false;
    x.drawImage(paintEffect(lumAt(gw, gh, s.blur * gw / state.bitmap.width, s), gw, gh, s), 0, 0, w, h);
  }
  if (x) postPass(c, s);   /* acabamento: threshold, bitmap, relevo (e halftone sem WebGL2) */
  const png = withPPI(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer(), s.ppi);
  const name = `safelayer-${s.fx}${s.source === 'texto' ? '-texto' : ''}${expLabel().endsWith('sem fundo') ? '-sem-fundo' : ''}-${Date.now()}.png`;
  saveBlob(new Blob([png], { type: 'image/png' }), name).then((saved) => markSaved() || showExported({ title: 'Imagem exportada', saved, fallback: name, meta: [`${w} × ${h}`, `${s.ppi} ppi`, 'PNG'] }));
}

/* relevo e halftone: SVG com largura e altura na unidade escolhida (abre no tamanho real em Illustrator, Figma, plotter) */
function exportSVG() {
  if (!state.bitmap) return;
  const s = settings(), [w, h] = fileSize(), [pw, ph] = [ui.view.width, ui.view.height], lum = lumAt(pw, ph, s.blur * pw / state.bitmap.width, s);
  const unit = { px: '', mm: 'mm', cm: 'cm', pol: 'in' }[s.unit], size = (v) => (unit ? `${+toUnit(v, s.unit, s.ppi).toFixed(3)}${unit}` : `${v}`);
  const opts = { ink: s.ink, paper: s.paper, clear: s.clear, width: size(w), height: size(h) };
  const svg = s.fx === 'halftone' ? halftoneSVG(htDots(lum, pw, ph, s), pw, ph, w, h, opts)
    : ridgeSVG(relevoPaths(lum, pw, ph, s), w, h, { ...opts, stroke: s.rl.stroke, fill: s.rl.fill });
  const name = `safelayer-${s.fx}${s.source === 'texto' ? '-texto' : ''}-${Date.now()}.svg`;
  saveBlob(new Blob([svg], { type: 'image/svg+xml' }), name).then((saved) => markSaved() || showExported({ title: 'SVG exportado', saved, fallback: name, meta: ['Vetor', 'SVG'] }));
  done(ui.svg, () => 'svg');
}

/* ---------- ajustes guardados ---------- */
function save(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* sem armazenamento: tudo bem */ } }
function restore() {
  if (!C.get().image.remember) return;   /* configurações: começar sempre do padrão */
  let s; try { s = JSON.parse(localStorage.getItem(STORE) || localStorage.getItem(OLD_STORE)); } catch (e) { return; }
  if (!s) return;
  if (MODES.includes(s.mode)) state.mode = s.mode;
  state.media = state.mode === 'video' ? 'video' : 'imagem';
  applySettings(s);
  if (!inMode(state.fx)) state.fx = state.lastFx[state.mode];
}
/* aplica um conjunto de ajustes (salvo, do histórico ou misturado entre dois quadros-chave). As escolhas de
   dois lados são aplicadas nos dois sentidos: antes, "escuro" voltava mas "claro" não, e o desfazer falhava */
function applySettings(s, { keepFx = false } = {}) {
  if (!keepFx && EFFECTS.some((f) => f.id === s.fx && !f.soon)) state.fx = s.fx;
  if (UNITS.includes(s.unit)) state.unit = s.unit;
  if (s.rl) {
    if (s.rl.lines) ui.rlLines.value = s.rl.lines;
    if (s.rl.amp != null) ui.rlAmp.value = s.rl.amp;
    if (s.rl.stroke) ui.rlStroke.value = s.rl.stroke;
    state.rlUp = s.rl.up === 'escuro' ? 'escuro' : 'claro';
    state.rlFill = s.rl.fill === false ? 'mostrar' : 'esconder';
  }
  if (s.ppi > 0) ui.ppi.value = s.ppi;
  if (typeof s.rulers === 'boolean') state.rulers = s.rulers;
  if (typeof s.lock === 'boolean') state.file.lock = s.lock;
  if (METHODS.includes(s.method)) state.method = s.method;
  if (s.px) ui.px.value = s.px;
  if (s.threshold != null) Object.assign(state.tone, { threshold: s.threshold, black: s.black ?? 0, white: s.white ?? 255, gamma: s.gamma ?? 1 });
  ui.blur.value = s.blur; ui.ink.value = s.ink; ui.paper.value = s.paper; state.bg = s.clear ? 'transparente' : 'manter';
  if (/^#[0-9a-f]{6}$/i.test(s.keyColor || '')) ui.keyColor.value = s.keyColor;
  if (s.keyTol != null) ui.keyTol.value = s.keyTol;
  if (Array.isArray(s.points) && s.points.length >= 2) editor.set(s.points);
  /* a imagem e o vídeo não ficam guardados; o texto sim */
  state.source = s.source === 'texto' ? 'texto' : 'imagem';
  if (typeof s.text === 'string') ui.txt.value = s.text;
  if (s.font in FONTS) state.font = s.font;
  if (DIRS.includes(s.dir)) state.dir = s.dir;
  if (s.size) ui.txtSize.value = s.size;
  if (s.from != null) ui.opFrom.value = Math.round(s.from * 100);
  if (s.to != null) ui.opTo.value = Math.round(s.to * 100);
  if (s.tv) applyTv(s.tv);
  setValues(VHS_RANGES, s.vhs); setValues(POST_RANGES, s.post); setValues(HT_RANGES, s.ht); setValues(GL_RANGES, s.gl); setValues(TH_RANGES, s.th); setValues(WARP_RANGES, s.warp);
  if (s.gl) {
    if (typeof s.gl.chars === 'string' && s.gl.chars.trim()) $('glChars').value = s.gl.chars;
    if (Array.isArray(s.gl.cols)) ['glBg', 'glInk', 'glSym'].forEach((id, i) => { if (/^#[0-9a-f]{6}$/i.test(s.gl.cols[i] || '')) $(id).value = s.gl.cols[i]; });
    state.glUp = s.gl.up === 'claro' ? 'claro' : 'escuro';
    state.glPick = s.gl.pick === 'tom' ? 'tom' : 'sorteio';
  }
  state.inkMode = s.inkFromImage ? 'imagem' : 'cor';
  state.htCmyk = !!s.ht?.cmyk;
  if (s.spin) { setValues(SP_RANGES, s.spin); state.spin.on = !!s.spin.on; if (s.spin.center) state.spin.center = s.spin.center; }
  if (s.crt) {
    setValues(CRT_RANGES, s.crt);
    if (CRT_PATTERNS.includes(s.crt.pattern)) state.crtPattern = s.crt.pattern;
    if (s.crt.color in CRT_COLORS) state.crtColor = s.crt.color;
    state.crtInvert = !!s.crt.invert;
  }
  if (s.th) { state.thUp = s.th.up === 'claro' ? 'claro' : 'escuro'; if (s.th.pal in THERMAL) state.thPal = s.th.pal; }
  const tr = s.th?.trail;
  if (tr) { setValues(TR_RANGES, { len: Math.round(tr.len * 100), angle: tr.angle, bend: Math.round(tr.bend * 100), fade: tr.fade, spread: tr.spread }); state.trailOn = !!tr.on; }
  if (SHAPES.includes(s.ht?.shape)) state.htShape = s.ht.shape;
  if (s.nn) {
    const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
    if (Array.isArray(s.nn.pal) && s.nn.pal.length === 5 && s.nn.pal.every(isHex)) state.nn.pal = s.nn.pal;
    state.nn.palName = s.nn.palName in PALETTES ? s.nn.palName : null;
    if (s.nn.light) dial.set(s.nn.light);
    if (PATTERNS.includes(s.nn.pattern)) state.nnPattern = s.nn.pattern;
    state.nnUp = s.nn.up === 'escuro' ? 'escuro' : 'claro';
    if (s.nn.expo != null) ui.nnExpo.value = s.nn.expo;
  }
}

/* aplica ajustes do tubo (vindos do armazenamento ou de uma predefinição) */
function applyTv(t) {
  if (t.color === 'original' || t.color === 'fosforo') state.tvColor = t.color;
  if (MASKS.includes(t.mask)) state.mask = t.mask;
  if (typeof t.invert === 'boolean') state.invert = t.invert;
  if (/^#[0-9a-f]{6}$/i.test(t.tint || '')) ui.tint.value = t.tint;
  for (const [k, el] of Object.entries(TV_RANGES)) if (t[k] != null) el.value = t[k];
}

/* ---------- efeito, origem e botões de escolha ---------- */
const PICKS = { method: 'method', font: 'font', dir: 'dir', src: 'source', tvcolor: 'tvColor', mask: 'mask', bg: 'bg', unit: 'unit', rlup: 'rlUp', rlfill: 'rlFill', htshape: 'htShape', inkmode: 'inkMode', warpmode: 'warpMode', crtpat: 'crtPattern', glup: 'glUp', glpick: 'glPick', thup: 'thUp', nnup: 'nnUp', nnpat: 'nnPattern' };   /* data-… → campo do state */
function sync() {
  const video = isVideo(), mode = state.mode;
  state.lastFx[mode] = state.fx;
  document.querySelectorAll('[data-pickmode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.pickmode === mode)));
  if (mode !== 'motion') state.anim.playing = false;
  ui.fxList.querySelectorAll('[data-fx]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.fx === state.fx)));
  ui.fxName.textContent = fxLabel(state.fx);
  for (const [attr, key] of Object.entries(PICKS)) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === state[key])));
  }
  ui.invert.setAttribute('aria-pressed', String(state.invert));
  ui.invert.textContent = state.invert ? 'invertido' : 'inverter';
  /* cada bloco do painel aparece só nos efeitos (data-only, lista), na mídia e na origem certos */
  document.querySelectorAll('[data-only], [data-media], [data-source], [data-mode]').forEach((el) => {
    const d = el.dataset;
    el.hidden = (d.only && !d.only.split(' ').includes(state.fx)) || (d.media && d.media !== state.media) || (d.mode && !d.mode.split(' ').includes(mode))
      || (d.source && (video || d.source !== state.source));
  });
  if (!state.vid.long) ui.trimSec.hidden = true;
  /* grupos: o rótulo some quando o grupo fica vazio; o primeiro bloco visível de cada grupo vem sem linha em cima */
  syncDocks();
  $('panelFx').textContent = fxLabel(state.fx);
  $('fileName').textContent = (video ? state.vidName : state.source === 'texto' ? 'Texto' : state.imgName) || 'Sem arquivo';
  $('moTimeline').classList.toggle('is-video', video);
  syncRail(); syncLooks();
  /* neon: paleta escolhida e as cinco cores (sem atropelar quem está no seletor) */
  ui.nnPals.querySelectorAll('[data-pal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pal === state.nn.palName)));
  /* tinta da imagem: o seletor da cor que deixou de valer fica apagado */
  const orig = state.inkMode === 'imagem';
  const cmyk = state.fx === 'halftone' && state.htCmyk;   /* cmyk: as tintas são as quatro da impressão */
  ui.ink.closest('.swatch').classList.toggle('is-off', cmyk || (orig && state.fx !== 'relevo'));
  document.querySelector('[data-inkmode]').parentElement.classList.toggle('is-off', cmyk);
  $('htCmyk').setAttribute('aria-pressed', String(state.htCmyk));
  $('glInk').closest('.stop').classList.toggle('is-off', orig);
  ui.nnStops.querySelectorAll('.stop').forEach((el, i) => el.classList.toggle('is-off', orig && i > 0 && i < 4));
  $('crtCols').querySelectorAll('[data-crtcol]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.crtcol === state.crtColor)));
  $('crtInvert').setAttribute('aria-pressed', String(state.crtInvert)); $('crtInvert').textContent = state.crtInvert ? 'invertido' : 'inverter';
  $('thPals').querySelectorAll('[data-thpal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.thpal === state.thPal)));
  ui.nnStops.querySelectorAll('[data-stop]').forEach((el) => { if (document.activeElement !== el) el.value = state.nn.pal[+el.dataset.stop]; });
  ui.methodHint.textContent = HINTS[state.method];
  ui.maskHint.textContent = MASK_HINTS[state.mask];
  setLabel(ui.open, video ? 'Abrir vídeo' : 'Abrir imagem');
  ui.file.accept = video ? 'video/*' : 'image/*';
  syncAnim();
  if (labelFree()) setLabel(ui.exp, expLabel());
  ui.pick.setAttribute('aria-pressed', String(state.picking));
  ui.dropTitle.textContent = video ? 'Solte um vídeo aqui' : mode === 'motion' ? 'Solte uma imagem para animar' : 'Solte uma imagem aqui';
  ui.dropSub.textContent = video ? 'Ou clique para escolher' : mode === 'motion' ? 'Ou anime um texto: origem → texto, ou clique para escolher' : 'Ou clique para escolher, também dá para colar (Ctrl+V)';
  document.title = `${APP_LOCK ? APP_NAMES[APP_LOCK] : 'Safelayer Creatives©'}: ${fxLabel(state.fx)}`;
  ui.panel.setAttribute('aria-label', `Ajustes do ${fxLabel(state.fx)}`);
  ui.view.setAttribute('aria-label', `${state.source === 'texto' ? 'Texto' : 'Imagem'} com o efeito ${fxLabel(state.fx)}`);
  /* fora do vídeo, ele para de tocar */
  if (state.vid.ready) { if (video && state.vid.playing) ui.video.play().catch(() => {}); else ui.video.pause(); }
  schedule();
}
for (const [attr, key] of Object.entries(PICKS)) {
  document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => { state[key] = b.dataset[attr]; sync(); }));
}
document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { applyTv(PRESETS[b.dataset.preset]); sync(); }));
document.querySelectorAll('[data-htpreset]').forEach((b) => b.addEventListener('click', () => { const p = HT_PRESETS[b.dataset.htpreset]; setValues(HT_RANGES, p); setValues(POST_RANGES, { grain: p.grain }); state.htShape = p.shape; sync(); }));
document.querySelectorAll('[data-vhspreset]').forEach((b) => b.addEventListener('click', () => { setValues(VHS_RANGES, VHS_PRESETS[b.dataset.vhspreset]); schedule(); }));
$('postReset').addEventListener('click', () => { setValues(POST_RANGES, { bloom: 0, grain: 0, chroma: 0, lines: 0, vig: 0 }); schedule(); });
ui.invert.addEventListener('click', () => { state.invert = !state.invert; sync(); });
/* texto quase sempre vai sem fundo e, no relevo, com a letra subindo: ajusta os dois ao escolher texto
   (dá para trocar depois) */
document.querySelector('[data-src="texto"]').addEventListener('click', () => { state.bg = 'transparente'; state.rlUp = state.nnUp = 'escuro'; state.crtInvert = true; sync(); });

/* neon: paletas prontas (pílulas com as cinco cores) e as cinco cores editáveis */
ui.nnPals.innerHTML = Object.entries(PALETTES).map(([name, cols]) =>
  `<button class="chip pal" type="button" data-pal="${name}" aria-pressed="false"><span class="pal__dots" aria-hidden="true">${cols.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${PAL_NAMES[name]}</button>`).join('');
ui.nnStops.innerHTML = STOPS.map((n, i) => `<label class="stop"><input type="color" data-stop="${i}" aria-label="cor: ${n}"><span>${n}</span></label>`).join('');
/* térmico: paletas em pílula com a própria escala; glifos: conjuntos prontos de símbolos */
$('thPals').innerHTML = Object.entries(THERMAL).map(([name, cols]) =>
  `<button class="chip pal" type="button" data-thpal="${name}" aria-pressed="false"><span class="pal__ramp" aria-hidden="true" style="background:linear-gradient(90deg, ${cols.join(', ')})"></span>${THERMAL_NAMES[name]}</button>`).join('');
/* crt: cores em pílula com o próprio degradê; predefinições; inverter */
$('crtCols').innerHTML = Object.entries(CRT_COLORS).map(([name, cols]) =>
  `<button class="chip pal" type="button" data-crtcol="${name}" aria-pressed="false"><span class="pal__ramp" aria-hidden="true" style="background:${cols ? `linear-gradient(90deg, ${cols.join(', ')})` : 'linear-gradient(90deg, #ff3b6b, #ffe14d, #3fd17a, #2a9bd8)'}"></span>${CRT_COLOR_NAMES[name]}</button>`).join('');
$('crtCols').addEventListener('click', (e) => { const b = e.target.closest('[data-crtcol]'); if (b) { state.crtColor = b.dataset.crtcol; sync(); } });
document.querySelectorAll('[data-crtpreset]').forEach((b) => b.addEventListener('click', () => {
  const p = CRT_PRESETS[b.dataset.crtpreset]; setValues(CRT_RANGES, p); state.crtPattern = p.pattern; state.crtColor = p.color; sync();
}));
$('crtInvert').addEventListener('click', () => { state.crtInvert = !state.crtInvert; sync(); });
$('thPals').addEventListener('click', (e) => { const b = e.target.closest('[data-thpal]'); if (b) { state.thPal = b.dataset.thpal; sync(); } });
document.querySelectorAll('[data-glset]').forEach((b) => b.addEventListener('click', () => { $('glChars').value = GLYPH_SETS[b.dataset.glset]; schedule(); }));
ui.nnPals.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pal]');
  if (b) { state.nn.pal = [...PALETTES[b.dataset.pal]]; state.nn.palName = b.dataset.pal; sync(); }
});
ui.nnStops.addEventListener('input', (e) => {
  const i = e.target.dataset.stop;
  if (i != null) { state.nn.pal[+i] = e.target.value; state.nn.palName = null; sync(); }
});

/* conta-gotas: clique na prévia pega a cor da foto original naquele ponto */
const picking = (on) => { state.picking = on; sync(); };
ui.pick.addEventListener('click', () => picking(!state.picking));
$('keyReset').addEventListener('click', () => { ui.keyTol.value = 0; picking(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.picking) { e.preventDefault(); picking(false); } });
ui.view.addEventListener('click', (e) => {
  if (!state.picking || !state.photo) return;
  const r = ui.view.getBoundingClientRect(), { width: W, height: H } = state.photo;
  const px = Math.min(W - 1, Math.floor((e.clientX - r.left) / r.width * W)), py = Math.min(H - 1, Math.floor((e.clientY - r.top) / r.height * H));
  const x = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  x.drawImage(state.photo, px, py, 1, 1, 0, 0, 1, 1);
  ui.keyColor.value = '#' + [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('');
  if (+ui.keyTol.value === 0) ui.keyTol.value = 18;
  picking(false);
});

/* ---------- eventos ---------- */
[ui.nnExpo, ...Object.values(SP_RANGES), ...Object.values(CRT_RANGES), ...Object.values(TR_RANGES), ...Object.values(WARP_RANGES), $('glChars'), $('glBg'), $('glInk'), $('glSym'), ...Object.values(GL_RANGES), ...Object.values(TH_RANGES), ...Object.values(HT_RANGES), ...Object.values(VHS_RANGES), ...Object.values(POST_RANGES), ui.ink, ui.paper, ui.blur, ui.px, ui.keyColor, ui.keyTol, ui.txt, ui.txtSize, ui.opFrom, ui.opTo, ui.tint, ui.rlLines, ui.rlAmp, ui.rlStroke, ...Object.values(TV_RANGES)]
  .forEach((el) => el.addEventListener('input', schedule));
$('tonesAuto').addEventListener('click', () => { state.autoPending = true; schedule(); });
$('tonesReset').addEventListener('click', () => { Object.assign(state.tone, { black: 0, white: 255, gamma: 1, threshold: 128 }); schedule(); });
$('curveReset').addEventListener('click', () => { editor.set(DEFAULT_POINTS()); schedule(); });
$('swapBtn').addEventListener('click', () => {
  [ui.ink.value, ui.paper.value] = [ui.paper.value, ui.ink.value]; schedule();
  /* as duas cores trocam de lugar à vista */
  const a = ui.ink.closest('.swatch'), b = ui.paper.closest('.swatch'), dx = b.offsetLeft - a.offsetLeft;
  motion(a, [{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 300 });
  motion(b, [{ transform: `translateX(${-dx}px)` }, { transform: 'none' }], { duration: 300 });
});
$('gradSwap').addEventListener('click', () => { [ui.opFrom.value, ui.opTo.value] = [ui.opTo.value, ui.opFrom.value]; schedule(); });
ui.trim.addEventListener('input', () => { state.vid.start = +ui.trim.value; ui.video.currentTime = state.vid.start; schedule(); });
ui.play.addEventListener('click', () => {
  state.vid.playing = !state.vid.playing;
  state.vid.playing ? ui.video.play().catch(() => {}) : ui.video.pause();
  syncPlayback();
});
ui.sound.addEventListener('click', () => { state.vid.sound = !state.vid.sound; state.audio?.ctx.resume(); syncPlayback(); });
document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => { state.vid.speed = +b.dataset.speed; syncPlayback(); }));
/* png do quadro: sai do canvas, com efeito e acabamento (o quadro se escolhe na linha do tempo) */
ui.frameBtn.addEventListener('click', () => {
  const at = (ui.video.currentTime - state.vid.start).toFixed(2).replace('.', '-');
  ui.tv.toBlob(async (b) => {
    if (!b) return;
    const name = `safelayer-${state.fx}-quadro-${at}s-${Date.now()}.png`;
    saveBlob(new Blob([withPPI(await b.arrayBuffer(), ppi())], { type: 'image/png' }), name).then((saved) => markSaved() || showExported({ title: 'Quadro exportado', saved, fallback: name, meta: [`${at} s`, 'PNG'] }));
    done(ui.frameBtn, () => 'PNG deste quadro');
  }, 'image/png');
});
ui.open.addEventListener('click', () => ui.file.click());
ui.drop.addEventListener('click', () => ui.file.click());
$('dropPick').addEventListener('click', (e) => { e.stopPropagation(); ui.file.click(); });
/* exemplo: uma cena desenhada aqui mesmo (céu, sol, morros e uma pessoa), para experimentar sem arquivo */
$('sampleBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const c = new OffscreenCanvas(1200, 900), x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, 640); sky.addColorStop(0, '#16233f'); sky.addColorStop(0.65, '#c8654a'); sky.addColorStop(1, '#f6c27a');
  x.fillStyle = sky; x.fillRect(0, 0, 1200, 900);
  const sun = x.createRadialGradient(820, 470, 10, 820, 470, 260); sun.addColorStop(0, '#fff6d8'); sun.addColorStop(0.3, '#ffd98a'); sun.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = sun; x.fillRect(0, 0, 1200, 900);
  [['#5b3a4a', 560, 0.0022], ['#2e2236', 650, 0.0035], ['#141019', 760, 0.005]].forEach(([col, base, f]) => {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, 900);
    for (let px = 0; px <= 1200; px += 10) x.lineTo(px, base + Math.sin(px * f * 3) * 40 + Math.sin(px * f * 7 + 1) * 18);
    x.lineTo(1200, 900); x.fill();
  });
  x.fillStyle = '#0b0910';   /* pessoa de pé no morro, olhando o sol */
  x.beginPath(); x.ellipse(430, 548, 22, 27, 0, 0, 7); x.fill();
  x.beginPath(); x.roundRect(398, 578, 64, 120, 22); x.fill(); x.fillRect(404, 680, 22, 110); x.fillRect(434, 680, 22, 110);
  if (state.mode === 'video') setMode('imagem', true);
  state.src = { sample: true, name: 'exemplo' };
  loadImage(c);
});
ui.file.addEventListener('change', () => { load(ui.file.files[0]); ui.file.value = ''; });
ui.exp.addEventListener('click', () => (state.mode === 'motion' ? exportAnim() : isVideo() ? exportVideo() : exportPNG()));
ui.svg.addEventListener('click', exportSVG);

/* valor que muda dá um pulinho */
document.addEventListener('input', (e) => {
  if (!e.target.matches('.range')) return;
  const out = e.target.closest('.row')?.querySelector('.val') || e.target.closest('.sec')?.querySelector('.sec__head .val');
  out?.tick?.cancel();
  if (out) out.tick = motion(out, [{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 180 });
});
document.addEventListener('click', (e) => {
  const h2 = e.target.closest('.sec__head .link')?.closest('.sec__head').querySelector('h2');
  motion(h2, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 480, composite: 'add', pseudoElement: '::before' });
});

/* arrastar e soltar em qualquer lugar do palco */
const media = (f) => /^(image|video)\//.test(f.type) || !f.type;   /* sem tipo (o Linux às vezes não diz): a conferência pelo conteúdo decide */
ui.stage.addEventListener('dragover', (e) => { e.preventDefault(); ui.stage.classList.add('is-over'); });
ui.stage.addEventListener('dragleave', (e) => { if (!ui.stage.contains(e.relatedTarget)) ui.stage.classList.remove('is-over'); });
ui.stage.addEventListener('drop', (e) => { e.preventDefault(); ui.stage.classList.remove('is-over'); load([...e.dataTransfer.files].find(media)); });
/* colar (ctrl+v) */
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find(media); if (f) load(f); });

/* antes: segurar o botão ou a tecla B (fora dos campos de texto) */
const typing = (el) => el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|number|search|email|password)$/.test(el.type));
const before = (on) => { state.showBefore = on; ui.before.setAttribute('aria-pressed', String(on)); schedule(); };
ui.before.addEventListener('pointerdown', () => before(true));
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => ui.before.addEventListener(ev, () => before(false)));
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'b' && !e.repeat && !typing(e.target)) before(true); });
addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'b' && state.showBefore) before(false); });

/* ---------- desmanchar: pincel na prévia ---------- */
const brushEl = $('brush');
function warpOn(on) {
  state.warp.on = on; ui.stage.classList.toggle('is-brushing', on); $('warpBtn').setAttribute('aria-pressed', String(on));
  if (on && state.picking) picking(false);
  if (!on) brushEl.hidden = true;
  syncRail();
}
$('warpBtn').addEventListener('click', () => warpOn(!state.warp.on));
$('warpReset').addEventListener('click', () => { clearField(state.warp.field); schedule(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.warp.on) { e.preventDefault(); warpOn(false); } });
/* ponto do evento na imagem (0–1) e o círculo do pincel no tamanho certo */
function brushAt(e) {
  const c = shownCanvas(); if (!c) return null;
  const r = c.getBoundingClientRect(), st = ui.stage.getBoundingClientRect(), d = +WARP_RANGES.size.value / 100 * 2 * r.height;
  Object.assign(brushEl.style, { left: `${e.clientX - st.left}px`, top: `${e.clientY - st.top}px`, width: `${d}px`, height: `${d}px` });
  brushEl.hidden = !state.warp.on;
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
}
let stroke = null;
for (const c of [ui.view, ui.tv]) {
  c.addEventListener('pointerdown', (e) => { if (!state.warp.on) return; c.setPointerCapture(e.pointerId); stroke = brushAt(e); e.preventDefault(); });
  c.addEventListener('pointermove', (e) => {
    const p = brushAt(e);
    if (!stroke || !state.warp.on || !p) return;
    /* arrasto rápido: em passos de ¼ do pincel, senão o rastro sai em pedaços */
    const R = +WARP_RANGES.size.value / 100, F = +WARP_RANGES.force.value / 100, n = Math.max(1, Math.ceil(Math.hypot(p.x - stroke.x, p.y - stroke.y) / (R * 0.25)));
    for (let i = 1; i <= n; i++) {
      const a = { x: stroke.x + (p.x - stroke.x) * (i - 1) / n, y: stroke.y + (p.y - stroke.y) * (i - 1) / n };
      brush(state.warp.field, state.warpMode, a.x, a.y, stroke.x + (p.x - stroke.x) * i / n, stroke.y + (p.y - stroke.y) * i / n, R, F);
    }
    stroke = p; schedule();
  });
  ['pointerup', 'pointercancel'].forEach((ev) => c.addEventListener(ev, () => { stroke = null; }));
  c.addEventListener('pointerleave', () => { if (!stroke) brushEl.hidden = true; });
}

/* ---------- rastro do térmico: seta na prévia ↔ sliders ---------- */
const gizmo = new RastroGizmo($('gizmo'), {
  onChange: (v) => { setValues(TR_RANGES, { len: Math.round(v.len * 100), angle: v.angle, bend: Math.round(v.bend * 100) }); schedule(); },
});
const syncGizmo = () => { const t = trailSettings(); gizmo.set({ len: t.len, angle: t.angle, bend: t.bend }); };
Object.values(TR_RANGES).forEach((el) => el.addEventListener('input', syncGizmo));
$('trailBtn').addEventListener('click', () => { state.trailOn = !state.trailOn; if (state.trailOn) state.trailEdit = true; schedule(); });
$('trailEdit').addEventListener('click', () => { state.trailEdit = !state.trailEdit; schedule(); });
$('trailReset').addEventListener('click', () => { setValues(TR_RANGES, { len: 40, angle: 90, bend: 0, fade: 50, spread: 30 }); gizmo.base = { x: 0.5, y: 0.25 }; syncGizmo(); schedule(); });
/* giro: centro e anel do foco na prévia ↔ slider do foco */
const spinGizmo = new SpinGizmo($('spinGizmo'), {
  onChange: ({ center, focus }) => { state.spin.center = center; SP_RANGES.focus.value = focus; schedule(); },
});
const syncSpin = () => spinGizmo.set({ center: { ...state.spin.center }, focus: +SP_RANGES.focus.value });
SP_RANGES.focus.addEventListener('input', syncSpin);
$('spinBtn').addEventListener('click', () => { state.spin.on = !state.spin.on; if (state.spin.on) state.spin.edit = true; schedule(); });
$('spinEdit').addEventListener('click', () => { state.spin.edit = !state.spin.edit; schedule(); });
$('spinReset').addEventListener('click', () => { setValues(SP_RANGES, { amount: 45, zoom: 15, focus: 30 }); state.spin.center = { x: 0.5, y: 0.5 }; syncSpin(); schedule(); });
$('htCmyk').addEventListener('click', () => { state.htCmyk = !state.htCmyk; sync(); });
/* giro + halftone: liga o giro e abre o halftone como ele está (forma, ponto, cmyk e grão ficam com a pessoa) */
$('spinPreset').addEventListener('click', () => {
  if (state.fx !== 'halftone') { state.fx = 'halftone'; state.reveal = true; }
  if (state.media === 'video') state.media = 'imagem';
  state.spin.on = true; syncSpin(); sync();
});

/* controles sobre a prévia (seta do rastro, centro do giro): mesma caixa do canvas, em px do palco */
function placeGizmo() {
  const c = shownCanvas(), st = ui.stage.getBoundingClientRect();
  const box = c && { left: c.getBoundingClientRect().left - st.left + c.clientLeft, top: c.getBoundingClientRect().top - st.top + c.clientTop, width: c.clientWidth, height: c.clientHeight };
  const trail = state.fx === 'termico' && state.trailOn && state.trailEdit && !ui.tv.hidden;
  $('gizmo').toggleAttribute('hidden', !trail);   /* svg não tem a propriedade .hidden do html */
  $('trailBtn').setAttribute('aria-pressed', String(state.trailOn)); $('trailEdit').setAttribute('aria-pressed', String(state.trailEdit));
  if (trail) gizmo.setBox(box);
  const spin = state.spin.on && state.spin.edit && !!c;
  $('spinGizmo').toggleAttribute('hidden', !spin);
  $('spinBtn').setAttribute('aria-pressed', String(state.spin.on)); $('spinEdit').setAttribute('aria-pressed', String(state.spin.edit));
  $('spinPreset').hidden = state.fx === 'halftone' || state.mode !== 'imagem';   /* halftone só existe no modo imagem */
  if (spin) spinGizmo.setBox(box);
}
syncGizmo();
syncSpin();

/* ---------- recolher: o título de cada bloco abre e fecha (paineis.js, o mesmo do Safelayer Cut) ---------- */
initFolds({ key: 'effects-dae:recolhidos', all: $('foldAll'), none: $('unfoldAll') });

/* ---------- modos de edição ---------- */
function setMode(m, quiet = false) {
  if (!MODES.includes(m) || (APP_LOCK && m !== APP_LOCK)) return;   /* software travado: só o seu modo */
  const changed = state.mode !== m;
  state.mode = m; state.media = m === 'video' ? 'video' : 'imagem';
  if (!inMode(state.fx)) { state.fx = inMode(state.lastFx[m]) ? state.lastFx[m] : EFFECTS.find((f) => inMode(f.id)).id; state.reveal = true; }
  if (changed) { buildMenu(); announce(`Modo ${m === 'video' ? 'vídeo' : m}`); }
  if (!quiet) sync();
}
document.querySelectorAll('[data-pickmode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.pickmode)));

/* ---------- histórico: desfazer e refazer os ajustes (ctrl+z, ctrl+shift+z) ---------- */
const hist = { list: [], i: -1, timer: 0, adopt: false };
/* cada pausa de 350 ms nos ajustes vira um passo; depois de desfazer, o primeiro desenho só confirma o estado */
function noteHistory(s) {
  const snap = JSON.stringify({ ...s, mode: undefined });
  if (hist.adopt) { hist.list[hist.i] = snap; hist.adopt = false; return; }
  if (snap === hist.list[hist.i]) return;
  clearTimeout(hist.timer);
  const push = () => { hist.list = hist.list.slice(0, hist.i + 1); hist.list.push(snap); if (hist.list.length > 120) hist.list.shift(); hist.i = hist.list.length - 1; histButtons(); };
  if (hist.i < 0) push(); else hist.timer = setTimeout(push, 350);
}
function travel(d) {
  clearTimeout(hist.timer);
  const j = hist.i + d; if (j < 0 || j >= hist.list.length) return;
  hist.i = j; hist.adopt = true;
  applySettings(JSON.parse(hist.list[j]));
  if (!inMode(state.fx)) setMode(MODES.find((m) => inMode(state.fx, m)), true);
  syncGizmo(); syncSpin(); sync(); histButtons();
  announce(d < 0 ? 'desfeito' : 'refeito');
}
function histButtons() { $('undoBtn').disabled = hist.i <= 0; $('redoBtn').disabled = hist.i >= hist.list.length - 1; }
$('undoBtn').addEventListener('click', () => travel(-1));
$('redoBtn').addEventListener('click', () => travel(1));

/* ---------- motion: anima entre dois quadros-chave e grava o vídeo ---------- */
const anim = state.anim, moDur = $('moDur');
/* mistura dois conjuntos de ajustes: números no meio do caminho (listas também, se do mesmo tamanho); o resto troca no meio */
function mix(a, b, k) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length ? a.map((v, i) => mix(v, b[i], k)) : (k < 0.5 ? a : b);
  if (a && b && typeof a === 'object' && typeof b === 'object') return Object.fromEntries(Object.keys(a).map((key) => [key, key in b ? mix(a[key], b[key], k) : a[key]]));
  return k < 0.5 ? a : b;
}
function animFrame(now) {
  requestAnimationFrame(animFrame);
  if (!anim.playing) return;
  const dur = +moDur.value, el = (now - anim.t0) / 1000;
  const p = anim.rec ? Math.min(1, el / dur) : (el % dur) / dur;
  const q = anim.loop === 'volta' ? (p < 0.5 ? p * 2 : 2 - p * 2) : p, k = anim.ease === 'suave' ? q * q * (3 - 2 * q) : q;
  anim.t = el;
  if (anim.start && anim.end) applySettings(mix(anim.start, anim.end, k), { keepFx: true });
  headAt(q);
  const shown = anim.rec ? Math.min(el, dur) : el % dur;
  $('moTime').textContent = `${shown.toFixed(1).replace('.', ',')} / ${dur.toFixed(1).replace('.', ',')} s`;
  $('tTime').textContent = clock(shown); $('tLen').textContent = clock(dur);
  schedule();
  if (anim.rec && el >= dur) anim.onEnd?.();
}
requestAnimationFrame(animFrame);
function playAnim(on) {
  anim.playing = on; anim.t0 = performance.now() - anim.t * 1000;
  if (!on && anim.end) { applySettings(anim.end, { keepFx: true }); }   /* parou: fica no quadro final (dá para seguir ajustando) */
  sync();
}
/* relógio do transporte: mm:ss:mmm */
function clock(s) {
  const t = Math.max(0, s), p = (n, k) => String(Math.floor(n)).padStart(k, '0');
  return `${p(t / 60, 2)}:${p(t % 60, 2)}:${p((t % 1) * 1000, 3)}`;
}
/* linha do tempo: cursor na posição q (0–1) do movimento */
const headAt = (q) => { $('moHead').style.left = `calc(12px + (100% - 24px) * ${Math.max(0, Math.min(1, q))})`; };
/* arrastar na linha do tempo mostra aquele ponto da animação (e pausa) */
$('moTimeline').addEventListener('pointerdown', (e) => {
  const tl = $('moTimeline'); tl.setPointerCapture(e.pointerId);
  const seek = (ev) => {
    const r = tl.getBoundingClientRect(), q = Math.max(0, Math.min(1, (ev.clientX - r.left - 12) / (r.width - 24))), dur = +moDur.value;
    if (state.mode === 'video') {   /* vídeo: pausa e vai até o ponto */
      const vid = state.vid;
      if (vid.playing) { vid.playing = false; ui.video.pause(); syncPlayback(); }
      ui.video.currentTime = vid.start + q * Math.max(0.04, vidEnd() - vid.start); headAt(q);
      return;
    }
    anim.playing = false; anim.t = q * dur * (anim.loop === 'volta' ? 0.5 : 1);   /* no vai e volta, a ida é a 1ª metade */
    if (anim.start && anim.end) applySettings(mix(anim.start, anim.end, anim.ease === 'suave' ? q * q * (3 - 2 * q) : q), { keepFx: true });
    headAt(q); $('moTime').textContent = `${anim.t.toFixed(1).replace('.', ',')} / ${dur.toFixed(1).replace('.', ',')} s`;
    $('tTime').textContent = clock(anim.t);
    syncAnim(); schedule();
  };
  seek(e);
  tl.addEventListener('pointermove', seek);
  tl.addEventListener('pointerup', () => tl.removeEventListener('pointermove', seek), { once: true });
});
function syncAnim() {
  $('moTimeline').style.setProperty('--n', Math.max(1, Math.round(+moDur.value)));   /* uma marca por segundo */
  document.querySelectorAll('.timeline__key').forEach((k) => k.classList.toggle('is-set', !!anim[k.dataset.k]));
  $('moTimeline').classList.toggle('has-keys', !!(anim.start && anim.end));
  $('moPlay').textContent = anim.playing ? 'Pausar' : 'Tocar'; $('moPlay').setAttribute('aria-pressed', String(anim.playing));
  for (const [id, key] of [['moStart', 'start'], ['moEnd', 'end']]) { $(id).classList.toggle('is-set', !!anim[key]); $(`${id}St`).textContent = anim[key] ? 'Marcado, clique para refazer' : 'Clique para marcar'; }
  document.querySelectorAll('[data-mofps]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.mofps === anim.fps)));
  document.querySelectorAll('[data-moease]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.moease === anim.ease)));
  document.querySelectorAll('[data-moloop]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.moloop === anim.loop)));
  $('moDurVal').textContent = `${moDur.value} s`;
}
$('moPlay').addEventListener('click', () => playAnim(!anim.playing));
$('moStart').addEventListener('click', () => { anim.start = settings(); syncAnim(); announce('Início marcado'); });
$('moEnd').addEventListener('click', () => { anim.end = settings(); syncAnim(); announce('Fim marcado'); });
$('moClear').addEventListener('click', () => { anim.start = anim.end = null; syncAnim(); });
moDur.addEventListener('input', syncAnim);
document.querySelectorAll('[data-mofps]').forEach((b) => b.addEventListener('click', () => { anim.fps = +b.dataset.mofps; syncAnim(); }));
document.querySelectorAll('[data-moease]').forEach((b) => b.addEventListener('click', () => { anim.ease = b.dataset.moease; syncAnim(); }));
document.querySelectorAll('[data-moloop]').forEach((b) => b.addEventListener('click', () => { anim.loop = b.dataset.moloop; syncAnim(); }));
/* grava uma volta da animação, em tempo real, do canvas do efeito (sem som) */
const ANIM_MIMES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
async function exportAnim() {
  if (!state.bitmap || anim.rec) return;
  const was = anim.playing, mime = ANIM_MIMES.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) { ui.exp.textContent = 'Sem gravador de vídeo'; return; }
  ui.exp.disabled = true; ui.exp.classList.add('is-busy'); ui.exp.textContent = 'Gravando…';
  let cancel = false;
  const prog = openProgress({ title: 'Exportando a animação…', onCancel: () => { cancel = true; anim.onEnd?.(); } });
  const total = +moDur.value, tick = setInterval(() => prog.set(Math.min(1, anim.t / total), `${clock(Math.min(anim.t, total))} de ${clock(total)}, ${anim.fps} q/s`, 'Gravando'), 200);
  const stream = ui.tv.captureStream(anim.fps), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6 }), chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise((r) => { rec.onstop = r; }), ended = new Promise((r) => { anim.onEnd = r; });
  anim.t = 0; anim.rec = true; anim.playing = true; anim.t0 = performance.now();
  rec.start(250);
  await ended;
  anim.onEnd = null; rec.stop(); await stopped;
  stream.getTracks().forEach((t) => t.stop());
  anim.rec = false; anim.playing = was; clearInterval(tick); prog.close();
  if (cancel) { ui.exp.disabled = false; ui.exp.classList.remove('is-busy'); setLabel(ui.exp, expLabel()); announce('Exportação cancelada'); sync(); return; }
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm', name = `safelayer-motion-${state.fx}-${Date.now()}.${ext}`;
  saveBlob(new Blob(chunks, { type: mime }), name).then((saved) => markSaved() || showExported({ title: 'Animação exportada', saved, fallback: name, meta: [durText(total), `${ui.tv.width} × ${ui.tv.height}`, `${anim.fps} q/s`, ext.toUpperCase()] }));
  ui.exp.disabled = false; done(ui.exp, expLabel);
  sync();
}

/* ---------- janelas: cada grupo do painel pode virar janela solta; o painel muda de lado ou some ---------- */
const LAYOUT = 'effects-dae:janelas';
const docks = [];   /* { id, title, box (no painel), win (janela solta ou null) } */
let layout = { arrange: 'direita', panel: true, wins: {} };
try { layout = { ...layout, ...JSON.parse(localStorage.getItem(LAYOUT) || '{}') }; } catch (e) { /* padrão */ }
const saveLayout = () => { try { localStorage.setItem(LAYOUT, JSON.stringify(layout)); } catch (e) { /* tudo bem */ } };
/* agrupa os blocos do painel: cada rótulo de grupo vira uma caixa com os blocos dele e o botão de soltar */
function buildDocks() {
  let cur = null;
  for (const el of [...ui.panel.children]) {
    if (el.matches('[data-group]')) {
      const title = el.textContent.trim(), id = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-');   /* vídeo → video */
      const box = Object.assign(document.createElement('div'), { className: 'dock' }); box.dataset.dock = id;
      el.replaceWith(box); box.append(el);
      const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'group__float', textContent: '⧉', title: 'Soltar em janela' });
      btn.setAttribute('aria-label', `soltar ${title} em janela`);
      btn.addEventListener('click', () => (cur2(id).win ? dock(cur2(id)) : unDock(cur2(id))));
      el.append(btn);
      cur = { id, title, box, win: null }; docks.push(cur);
    } else if (cur && el.matches('.sec')) cur.box.append(el);
  }
}
const cur2 = (id) => docks.find((d) => d.id === id);
const secsOf = (d) => [...(d.win ? d.win.querySelector('.float__body') : d.box).querySelectorAll(':scope > .sec')];
let zTop = 30;
function unDock(d, rect) {
  if (d.win) return;
  const win = document.createElement('section');
  win.className = 'float'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', `janela: ${d.title}`);
  win.innerHTML = `<header class="float__bar"><span class="float__title">${d.title}</span><button class="iconbtn" type="button" data-act="dock" title="Voltar ao painel" aria-label="voltar ${d.title} ao painel">⤓</button></header><div class="float__body"></div>`;
  document.body.append(win);
  const body = win.querySelector('.float__body');
  secsOf(d).forEach((sec) => body.append(sec));
  d.win = win; d.box.classList.add('is-out');
  const i = docks.indexOf(d), r = rect || layout.wins[d.id] || { x: innerWidth - 360 - (i % 4) * 28, y: 70 + i * 34, w: 336, h: 420 };
  place(win, r);
  win.querySelector('[data-act="dock"]').addEventListener('click', () => dock(d));
  win.addEventListener('pointerdown', () => front(win));
  drag(win, d);
  new ResizeObserver(() => { if (d.win) { layout.wins[d.id] = rectOf(win); saveLayout(); } }).observe(win);
  front(win); layout.wins[d.id] = rectOf(win); saveLayout();
  sync();
}
function dock(d) {
  if (!d.win) return;
  secsOf(d).forEach((sec) => d.box.append(sec));
  d.win.remove(); d.win = null; d.box.classList.remove('is-out');
  delete layout.wins[d.id]; saveLayout();
  sync();
}
const rectOf = (w) => ({ x: w.offsetLeft, y: w.offsetTop, w: w.offsetWidth, h: w.offsetHeight });
function place(win, r) {   /* sempre dentro da tela */
  const w = Math.min(r.w, innerWidth - 16), h = Math.min(r.h, innerHeight - 16);
  Object.assign(win.style, { width: `${w}px`, height: `${h}px`, left: `${Math.max(8, Math.min(innerWidth - w - 8, r.x))}px`, top: `${Math.max(8, Math.min(innerHeight - h - 8, r.y))}px` });
}
function front(win) { document.querySelectorAll('.float').forEach((f) => f.classList.toggle('is-front', f === win)); win.style.zIndex = ++zTop; }
function drag(win, d) {
  const bar = win.querySelector('.float__bar');
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const sx = e.clientX - win.offsetLeft, sy = e.clientY - win.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move = (ev) => place(win, { ...rectOf(win), x: ev.clientX - sx, y: ev.clientY - sy });
    const up = () => { bar.removeEventListener('pointermove', move); layout.wins[d.id] = rectOf(win); saveLayout(); };
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up, { once: true });
  });
}
addEventListener('resize', () => docks.forEach((d) => d.win && place(d.win, rectOf(d.win))));
/* grupo sem bloco visível (no modo ou efeito atual) some, no painel e na janela */
function syncDocks() {
  /* no motion, o grupo motion vem primeiro no painel; nos outros modos, volta para depois do vídeo */
  const mo = cur2('motion'), ef = cur2('efeito'), vd = cur2('video');
  if (mo && ef && vd) { if (state.mode === 'motion') ef.box.before(mo.box); else vd.box.after(mo.box); }
  for (const d of docks) {
    const vis = secsOf(d).filter((sec) => !sec.hidden);
    vis.forEach((sec, i) => sec.classList.toggle('is-first', i === 0));
    d.box.hidden = !vis.length;
    if (d.win) d.win.hidden = !vis.length;
  }
}
/* arranjos: painel à direita, à esquerda, ou janelas soltas (cada grupo numa janela, sem painel) */
function arrange(kind) {
  layout.arrange = kind;
  ui.app.classList.toggle('is-left', kind === 'esquerda');
  layout.panel = kind !== 'solto';
  if (kind === 'solto') { docks.forEach((d) => unDock(d)); tile(); }
  else docks.forEach((d) => d.win && dock(d));
  arrangeUi(kind); showPanel(layout.panel);
}
/* janelas soltas em colunas, da direita para a esquerda, cada uma da altura do próprio conteúdo */
function tile() {
  const top = 70, gap = 10, colW = 330, bottom = innerHeight - 12;
  let x = innerWidth - colW - 12, y = top;
  for (const d of docks.filter((dk) => dk.win && !dk.win.hidden)) {
    d.win.style.height = 'auto';   /* altura natural do conteúdo (scrollHeight nunca é menor que a janela) */
    const want = Math.min(bottom - top, d.win.offsetHeight);
    if (y + want > bottom && y > top) { x -= colW + gap; y = top; }
    const h = Math.min(want, bottom - y);
    place(d.win, { x, y, w: colW, h }); y += h + gap;
    layout.wins[d.id] = rectOf(d.win);
  }
  saveLayout();
}
function showPanel(on) {
  layout.panel = on; saveLayout();
  ui.app.classList.toggle('no-panel', !on); $('panelBtn').setAttribute('aria-pressed', String(on));
  scheduleRulers();
}
/* ---------- salvo e não salvo (o aviso ao sair, sair.js) ----------
   Aqui não há projeto: o trabalho está salvo quando foi exportado. Abrir um arquivo (ou o exemplo) começa salvo;
   mexer nos ajustes depois disso deixa "não salvo" até a próxima exportação. Salvar e sair exporta e espera. */
let savedKey = null, lastOpened = null, savedWait = null;
const workKey = () => `${$('fileName').textContent}|${hist.list[hist.i] || ''}`;
function noteOpened(ready) {
  const name = ready ? $('fileName').textContent : null;
  if (name === lastOpened) return;
  lastOpened = name; savedKey = workKey();
  setTimeout(() => { if (lastOpened === name) savedKey = workKey(); }, 900);   /* os tons automáticos da abertura não contam como mudança */
}
function markSaved() { savedKey = workKey(); savedWait?.(true); savedWait = null; }
initExit({
  app: APP_NAMES[APP_LOCK] || 'Safelayer Creatives©',
  state: () => ({ dirty: projects.dirty(), what: `O projeto "${projects.name}"` }),
  save: () => projects.saveMark(),
  discard: () => projects.discard(),
});
/* barra de menus do app, a mesma do Safelayer Cut (menubar.js): cada item aciona o botão que já existe na tela,
   então os menus e os botões fazem sempre a mesma coisa */
function buildMenubar() {
  const el = (id) => document.getElementById(id), on = (id) => !!el(id) && !el(id).disabled && !el(id).hidden;
  const press = (id) => () => el(id)?.click(), pressed = (id) => () => el(id)?.getAttribute('aria-pressed') === 'true';
  const arr = (k) => ({ label: ARR_NAMES[k], checked: () => layout.arrange === k, run: () => { arrange(k); } });
  initMenubar(el('menubar'), [
    { label: 'Arquivo', items: [
      { label: el('openBtn').textContent.trim() + '…', key: 'Ctrl+O', run: press('openBtn') },
      { label: 'Usar um exemplo', enabled: () => !el('sampleBtn').hidden, run: press('sampleBtn') },
      { sep: true },
      { label: () => el('exportBtn').textContent.trim(), enabled: () => on('exportBtn'), run: press('exportBtn') },
      { label: 'Exportar SVG', enabled: () => on('svgBtn'), run: press('svgBtn') },
      { sep: true },
      { label: 'Voltar ao início', key: 'Ctrl+Shift+H', enabled: () => !!window.effectsApp, run: () => window.effectsApp?.home() },
      { label: 'Configurações', key: 'Esc', run: () => openEscMenu() },
    ] },
    { label: 'Editar', items: [
      { label: 'Desfazer', key: 'Ctrl+Z', enabled: () => on('undoBtn'), run: press('undoBtn') },
      { label: 'Refazer', key: 'Ctrl+Shift+Z', enabled: () => on('redoBtn'), run: press('redoBtn') },
    ] },
    { label: 'Efeito', items: [
      { label: 'Escolher o efeito…', run: press('fxBtn') },
    ] },
    { label: 'Ferramentas', items: [
      { label: 'Mover', key: 'V', checked: pressed('toolMove'), run: press('toolMove') },
      { label: 'Desmanchar', key: 'P', checked: pressed('toolBrush'), enabled: () => on('toolBrush'), run: press('toolBrush') },
      { label: 'Conta-gotas', key: 'I', checked: pressed('toolPick'), enabled: () => on('toolPick'), run: press('toolPick') },
      { sep: true },
      { label: 'Texto como origem', key: 'T', checked: pressed('toolText'), run: press('toolText') },
      { label: 'Réguas', checked: pressed('rulerBtn'), run: press('rulerBtn') },
    ] },
    { label: 'Janela', items: [
      { label: 'Ajustes', key: '\\', checked: () => layout.panel, run: () => showPanel(!layout.panel) },
      { sep: true }, arr('direita'), arr('esquerda'), arr('solto'),
      { sep: true },
      { label: 'Recolher todos os blocos', run: press('foldAll') },
      { label: 'Abrir todos os blocos', run: press('unfoldAll') },
    ] },
    { label: 'Ajuda', items: [
      { label: 'Atalhos', key: '?', run: press('toolKeys') },
      { label: 'Atualizações e novidades', run: press('toolNews') },
    ] },
  ]);
}
/* lista suspensa do arranjo (do app, não a nativa) */
const ARR_NAMES = { direita: 'Painel à direita', esquerda: 'Painel à esquerda', solto: 'Janelas soltas' };
function arrangeUi(kind) {
  $('arrangeLabel').textContent = ARR_NAMES[kind];
  document.querySelectorAll('[data-arr]').forEach((o) => o.setAttribute('aria-selected', String(o.dataset.arr === kind)));
}
function arrangeOpen(on) {
  $('arrangeList').hidden = !on; $('arrangeBtn').setAttribute('aria-expanded', String(on));
  if (on) (document.querySelector('[data-arr][aria-selected="true"]') || document.querySelector('[data-arr]')).focus();
}
$('arrangeBtn').addEventListener('click', () => arrangeOpen($('arrangeList').hidden));
document.querySelectorAll('[data-arr]').forEach((o) => o.addEventListener('click', () => { arrangeOpen(false); arrange(o.dataset.arr); $('arrangeBtn').focus(); }));
$('arrangeList').addEventListener('keydown', (e) => {
  const opts = [...document.querySelectorAll('[data-arr]')], i = opts.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') opts[(i + 1) % opts.length].focus();
  else if (e.key === 'ArrowUp') opts[(i - 1 + opts.length) % opts.length].focus();
  else if (e.key === 'Escape') { e.preventDefault(); arrangeOpen(false); $('arrangeBtn').focus(); }
  else return;
  e.preventDefault(); e.stopPropagation();
});
addEventListener('pointerdown', (e) => { if (!$('arrangeList').hidden && !e.target.closest('#arrange')) arrangeOpen(false); });
$('panelBtn').addEventListener('click', () => showPanel(!layout.panel));
function applyLayout() {
  ui.app.classList.toggle('is-left', layout.arrange === 'esquerda');
  arrangeUi(layout.arrange);
  for (const [id, r] of Object.entries(layout.wins)) { const d = cur2(id); if (d) unDock(d, r); }
  showPanel(layout.panel);
}

/* ---------- atalhos de editor ---------- */
const keysHelp = (on) => { $('keysHelp').hidden = !on; if (on) $('keysClose').focus(); };
$('keysClose').addEventListener('click', () => keysHelp(false));
$('keysHelp').addEventListener('click', (e) => { if (e.target === $('keysHelp')) keysHelp(false); });
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (k === 'escape' && !$('keysHelp').hidden) { e.preventDefault(); keysHelp(false); return; }
  if (mod && ['1', '2', '3'].includes(k)) { e.preventDefault(); setMode(MODES[+k - 1]); return; }
  if (typing(e.target)) return;
  /* o resto vem do mapa de teclas (configurações → atalhos) */
  const id = C.actionOf(APP_LOCK || 'imagem', e); if (!id) return;
  const tool = { move: 'toolMove', brush: 'toolBrush', pick: 'toolPick', text: 'toolText' }[id];
  if (id === 'undo') { e.preventDefault(); travel(-1); }
  else if (id === 'redo') { e.preventDefault(); travel(1); }
  else if (id === 'open') { e.preventDefault(); ui.file.click(); }
  else if (id === 'save') { e.preventDefault(); projects.saveMark().then((ok) => ok && notice({ title: 'Projeto salvo', timeout: 2500 })); }
  else if (id === 'export') { e.preventDefault(); if (!ui.exp.disabled) ui.exp.click(); }
  else if (id === 'help') openEscMenu('atalhos');
  else if (tool) { if (!$(tool).disabled) $(tool).click(); }
  else if (id === 'panel') showPanel(!layout.panel);
  else if (id === 'play' && !e.target.closest('button, select, a')) {   /* espaço: tocar/pausar no vídeo e no motion */
    if (state.mode === 'motion') { e.preventDefault(); playAnim(!anim.playing); }
    else if (isVideo() && state.vid.ready) { e.preventDefault(); ui.play.click(); }
  }
});
/* ---------- o tour guiado da primeira vez (tour.js), um para cada software ---------- */
function editorTour(force = false) {
  const app = APP_LOCK || 'imagem', motion = app === 'motion';
  startTour(app, [
    { icon: 'ola', title: `Boas-vindas ao ${APP_NAMES[app] || 'Safelayer Creatives©'}`, text: 'Um tour rápido pela ferramenta, uns 20 segundos. Dá para pular quando quiser.' },
    { target: '#stage', icon: 'midia', title: motion ? 'Abra uma imagem ou um texto' : 'Abra uma imagem', text: 'Arraste o arquivo para o palco ou use o botão Abrir. O efeito aparece na hora, no tamanho real.' },
    { target: '#fxBtn', icon: 'efeito', title: 'Escolha o efeito', text: 'Threshold, retícula, neon, glifos, térmico e os outros: cada um muda a imagem inteira, com os looks do pack prontos.' },
    { target: '#panel', icon: 'ajuste', title: 'Ajuste do seu jeito', text: 'Os controles do efeito escolhido ficam aqui, em blocos que abrem e fecham.', tip: 'Clique num número para digitar o valor exato.' },
    { target: '#rail', icon: 'ferramenta', title: 'Ferramentas', text: 'Mover, conta-gotas, texto e réguas ficam nesta barra.' },
    ...(motion ? [{ target: '#transport', icon: 'tempo', title: 'Anime no tempo', text: 'Marque o começo e o fim e o efeito anima sozinho. Ajuste pelos quadros-chave e pelas curvas.', tip: 'Espaço toca e pausa.' }] : []),
    { target: '#exportBtn', icon: 'exportar', title: 'Exporte quando ficar pronto', text: motion ? 'O movimento sai em vídeo, quadro a quadro.' : 'Em PNG ou SVG, na medida certa para tela ou impressão.' },
  ], { force });
}
/* o tour da primeira vez começa ao entrar num projeto (projetos, lá embaixo) */

/* ---------- patches: notificações de atualização e novidades da versão ---------- */
/* notificação no canto: título, texto, lista, barra de progresso e botões; com id, atualiza a que já existe */
function notice({ id, title, text = '', list = [], progress = null, actions = [], timeout = 0 }) {
  let el = id && document.querySelector(`.notice[data-id="${id}"]`);
  if (!el) {
    el = Object.assign(document.createElement('div'), { className: 'notice' }); if (id) el.dataset.id = id;
    el.setAttribute('role', 'status'); $('notices').append(el);
  }
  el.innerHTML = `<p class="notice__title"></p><p class="notice__text"></p>${list.length ? '<ul></ul>' : ''}${progress != null ? '<div class="notice__bar"><i></i></div>' : ''}<div class="notice__actions"></div>`
    + '<button class="iconbtn notice__close" type="button" aria-label="Fechar aviso">×</button>';
  el.querySelector('.notice__title').textContent = title;
  el.querySelector('.notice__text').textContent = text;
  if (list.length) el.querySelector('ul').append(...list.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  if (progress != null) el.querySelector('.notice__bar i').style.width = `${progress}%`;
  const close = () => el.remove();
  el.querySelector('.notice__close').addEventListener('click', close);
  for (const a of actions) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: `btn${a.primary ? ' btn--lime' : ''}`, textContent: a.label });
    b.addEventListener('click', () => { a.run?.(); if (!a.keep) close(); });
    el.querySelector('.notice__actions').append(b);
  }
  clearTimeout(el.timer); if (timeout) el.timer = setTimeout(close, timeout);
  return el;
}
/* ---------- central de atualizações: o estado do patch, o que vem na versão nova e reiniciar ---------- */
const upd = { state: 'idle', version: '', percent: 0, notes: '', url: '', message: '' };
const installUpd = () => (upd.state === 'manual' ? window.effectsApp?.open(upd.url) : window.effectsApp?.install());
function renderUpd() {
  const cur = state.appVersion || PATCHES[0].version;
  const [title, text] = {
    idle: [`Safelayer Creatives© ${cur}`, 'O app procura patches ao abrir e a cada 6 horas'],
    checking: ['Procurando atualização…', `Você está na versão ${cur}`],
    current: ['Tudo em dia', `Você está na versão mais nova (${cur})`],
    progress: [`Baixando o patch ${upd.version}`, `${upd.percent}%, pode seguir editando`],
    ready: [`Patch ${upd.version} pronto`, 'Só falta reiniciar: o app fecha, atualiza sozinho e abre de novo (ou atualiza quando você fechar)'],
    manual: [`Patch ${upd.version} disponível`, 'Versão portátil: baixe a nova e troque o arquivo'],
    error: ['Não deu para procurar agora', upd.message || 'Tente de novo daqui a pouco'],
    off: ['Busca desligada', 'O endereço das atualizações não está configurado'],
  }[upd.state];
  $('upd').dataset.state = upd.state;
  $('updTitle').textContent = title; $('updText').textContent = text;
  $('updBar').hidden = upd.state !== 'progress'; $('updFill').style.width = `${upd.percent}%`;
  $('updInstall').hidden = upd.state !== 'ready' && upd.state !== 'manual';
  $('updInstall').textContent = upd.state === 'manual' ? 'Baixar' : 'Reiniciar e atualizar';
  $('patchCheck').hidden = !window.effectsApp || ['checking', 'progress', 'ready'].includes(upd.state);
  /* o que vem na versão nova (notas que o servidor manda junto) */
  const lines = upd.notes.split('\n').map((l) => l.replace(/^[-*•]\s*/, '').trim()).filter((l) => l && !/^\*\*/.test(l));
  const show = lines.length && ['progress', 'ready', 'manual'].includes(upd.state);
  $('updNotes').hidden = !show;
  if (show) { $('updNotes').innerHTML = `<b>o que vem na ${upd.version}</b><ul></ul>`; $('updNotes').querySelector('ul').append(...lines.map((t) => Object.assign(document.createElement('li'), { textContent: t }))); }
  $('updPill').hidden = upd.state !== 'ready';
  $('toolNews').classList.toggle('has-dot', ['progress', 'ready', 'manual'].includes(upd.state));
}
$('updInstall').addEventListener('click', installUpd);
$('updPill').addEventListener('click', installUpd);
/* avisos que chegam do app (main.js → preload.js): atualizam a central e mostram a notificação no canto */
function onUpdate(d) {
  const notice = (o) => (d.quiet ? null : say(o));   /* quiet: estado repetido para a janela que abriu depois */
  if (d.type === 'checking') { if (upd.state !== 'ready') upd.state = 'checking'; }
  else if (d.type === 'available') {
    Object.assign(upd, { state: 'progress', version: d.version, percent: 0, notes: d.notes || '' });
    notice({ id: 'upd', title: `Patch ${d.version} encontrado`, text: 'Baixando em segundo plano: você pode seguir editando', progress: 0, actions: [{ label: 'Ver detalhes', run: () => showPatches(true) }] });
  } else if (d.type === 'progress') {
    Object.assign(upd, { state: 'progress', percent: d.percent });
    notice({ id: 'upd', title: `Baixando o patch ${upd.version}`, text: `${d.percent}%`, progress: d.percent });
  } else if (d.type === 'ready') {
    Object.assign(upd, { state: 'ready', version: d.version, percent: 100, notes: d.notes || upd.notes });
    notice({ id: 'upd', title: `Patch ${d.version} pronto`, text: 'Só falta reiniciar: o app atualiza sozinho e abre de novo', actions: [{ label: 'Reiniciar e atualizar', primary: true, run: installUpd }, { label: 'Depois' }] });
  } else if (d.type === 'manual') {
    Object.assign(upd, { state: 'manual', version: d.version, url: d.url, notes: d.notes || '' });
    notice({ id: 'upd', title: `Patch ${d.version} disponível`, text: 'Versão portátil: baixe a nova e troque o arquivo', actions: [{ label: 'Baixar', primary: true, run: installUpd }, { label: 'Depois' }] });
  } else if (d.type === 'current') {
    upd.state = 'current';
    if (!d.quiet) notice({ id: 'upd', title: 'Tudo em dia', text: `Você já está na versão ${d.version}`, timeout: 4000 });
  } else if (d.type === 'off') {
    upd.state = 'off';
    if (!d.quiet) notice({ id: 'upd', title: 'Busca de patch desligada', text: 'O endereço das atualizações não está configurado', timeout: 7000 });
  } else if (d.type === 'error') {
    Object.assign(upd, { state: upd.state === 'ready' ? 'ready' : 'error', message: d.message });
    if (!d.quiet) notice({ id: 'upd', title: 'Atualização', text: d.message, timeout: 7000 });
  }
  renderUpd();
}
const say = (o) => notice(o);
window.effectsApp?.onUpdate(onUpdate);
window.effectsApp?.updateState?.().then((d) => d && onUpdate({ ...d, quiet: true })).catch(() => {});
/* novidades: todas as versões, a atual marcada */
function showPatches(on = true) {
  $('patchDlg').hidden = !on; if (!on) return;
  renderUpd();
  $('patchList').innerHTML = '';
  for (const p of PATCHES) {
    if (!p.notes.length) continue;   /* patch só de correção, sem nota */
    const h = document.createElement('h3'); h.textContent = p.version;
    h.append(Object.assign(document.createElement('span'), { textContent: `${p.date.split('-').reverse().join('/')}${p.version === state.appVersion ? ', instalada' : ''}` }));
    const ul = document.createElement('ul'); ul.append(...p.notes.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    $('patchList').append(h, ul);
  }
  $('patchClose').focus();
}
$('patchClose').addEventListener('click', () => showPatches(false));
$('patchDlg').addEventListener('click', (e) => { if (e.target === $('patchDlg')) showPatches(false); });
$('patchCheck').addEventListener('click', () => { upd.state = 'checking'; renderUpd(); window.effectsApp?.check(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('patchDlg').hidden) { e.preventDefault(); showPatches(false); } });
/* primeira abertura depois de um patch: mostra o que mudou (do que a pessoa viu por último até a versão atual) */
const SEEN = 'effects-dae:versao-vista';
(window.effectsApp ? window.effectsApp.info() : Promise.resolve({ version: PATCHES[0].version })).then((info) => {
  state.appVersion = info.version;
  if (!info.updates && window.effectsApp) upd.state = 'off';
  renderUpd();
  let seen = null; try { seen = localStorage.getItem(SEEN); localStorage.setItem(SEEN, info.version); } catch (e) { /* sem armazenamento */ }
  if (!seen || !newer(info.version, seen)) return;   /* primeira vez no app, ou a mesma versão: nada a contar */
  const news = PATCHES.filter((p) => newer(p.version, seen) && !newer(p.version, info.version));
  if (news.length) notice({ id: 'news', title: `Atualizado para ${info.version}`, text: 'O que mudou:', list: news.flatMap((p) => p.notes).slice(0, 5), actions: [{ label: 'Ver tudo', run: () => showPatches(true) }, { label: 'OK' }] });
}).catch(() => {});

/* ---------- dicas: o title vira uma dica desenhada pelo app (nunca o tooltip nativo) ---------- */
const tipEl = $('tip');
let tipFor = null, tipTimer = 0, tipPinned = false;   /* pinned: aberta pelo clique no "?"; fica até clicar fora */
function hideTip() { clearTimeout(tipTimer); tipFor = null; tipPinned = false; tipEl.hidden = true; }
/* texto da dica: o title, ou (no "?") as explicações do bloco, lidas na hora (algumas mudam com a escolha) */
const tipText = (el) => (el.helpOf ? el.helpOf.map((h) => h.textContent.trim()).filter(Boolean).join('\n\n') : el.dataset.title);
function showTip(el) {
  tipEl.textContent = tipText(el); tipEl.hidden = false;
  const r = el.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
  const below = r.bottom + 8 + t.height < innerHeight;
  tipEl.style.left = `${Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2))}px`;
  tipEl.style.top = `${below ? r.bottom + 8 : r.top - t.height - 8}px`;
}
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest('[title], [data-title], .help');
  if (!el) return;
  if (el.hasAttribute('title')) { el.dataset.title = el.getAttribute('title'); el.removeAttribute('title'); }
  if (tipFor === el || tipPinned) return;
  hideTip(); tipFor = el;
  tipTimer = setTimeout(() => { if (tipFor === el && el.isConnected) showTip(el); }, el.helpOf ? 150 : 450);
});
document.addEventListener('pointerout', (e) => { if (tipFor && !tipPinned && !tipFor.contains(e.relatedTarget)) hideTip(); });
addEventListener('pointerdown', (e) => { if (!e.target.closest('.help')) hideTip(); }, true);
addEventListener('keydown', (e) => { if (e.key !== 'Tab') hideTip(); }, true);

/* ---------- ajuda: as explicações saem da caixa e viram um "?" no título de cada bloco ---------- */
document.querySelectorAll('.sec').forEach((sec, n) => {
  const hints = [...sec.querySelectorAll('.hint')], head = sec.querySelector(':scope > .sec__head');
  if (!hints.length || !head) return;
  hints.forEach((h, i) => { h.classList.add('is-help'); if (!h.id) h.id = `ajuda-${n}-${i}`; });
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'help', textContent: '?' });
  b.setAttribute('aria-label', 'O que é isso?'); b.setAttribute('aria-describedby', hints.map((h) => h.id).join(' '));
  b.helpOf = hints;
  b.addEventListener('pointerdown', (e) => e.preventDefault());   /* sem foco no clique: o foco rolaria o painel por baixo do cursor */
  b.addEventListener('click', () => { if (tipPinned && tipFor === b) hideTip(); else { hideTip(); tipFor = b; tipPinned = true; showTip(b); } });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { tipFor = b; showTip(b); } });   /* só pelo teclado; o clique cuida de si */
  b.addEventListener('blur', hideTip);
  head.querySelector('h2').after(b);
});

/* ---------- pack de looks (modo vídeo): efeito + predefinição num clique ---------- */
const LOOKS = [
  { id: 'tubo-trinitron', fx: 'tubo', name: 'Trinitron', sw: ['#141820', '#5a7fa8', '#e8eef5'], go: () => applyTv(PRESETS.trinitron) },
  { id: 'tubo-fosforo', fx: 'tubo', name: 'Monitor de fósforo', sw: ['#031203', '#1fa83a', '#c6ff00'], go: () => applyTv(PRESETS.fosforo) },
  { id: 'tubo-quarto', fx: 'tubo', name: 'TV de quarto', sw: ['#1a120c', '#a8602c', '#f0d2a8'], go: () => applyTv(PRESETS.quarto) },
  { id: 'crt-matriz', fx: 'crt', name: 'Matriz de pontos', sw: CRT_COLORS.azul, go: () => crtPreset('matriz') },
  { id: 'crt-tv', fx: 'crt', name: 'TV antiga', sw: CRT_COLORS.ciano, go: () => crtPreset('tv') },
  { id: 'crt-neon', fx: 'crt', name: 'Neon de linhas', sw: ['#020a0b', '#0fb3c4', '#ffffff'], go: () => crtPreset('neon') },
  { id: 'vhs-locadora', fx: 'vhs', name: 'Locadora', sw: ['#2a1a3a', '#c43a6a', '#f0c8a0'], go: () => setValues(VHS_RANGES, VHS_PRESETS.locadora) },
  { id: 'vhs-gravada', fx: 'vhs', name: 'Gravada da TV', sw: ['#1a1428', '#7a3a9a', '#e8a070'], go: () => setValues(VHS_RANGES, VHS_PRESETS.gravada) },
  { id: 'neon-rosa', fx: 'neon', name: 'Neon rosa', sw: PALETTES.rosa, go: () => neonPal('rosa') },
  { id: 'neon-gelo', fx: 'neon', name: 'Neon gelo', sw: PALETTES.gelo, go: () => neonPal('gelo') },
  { id: 'termico-classico', fx: 'termico', name: 'Câmera térmica', sw: THERMAL.classico, go: () => { state.thPal = 'classico'; } },
  { id: 'termico-radioativo', fx: 'termico', name: 'Radioativo', sw: THERMAL.radioativo, go: () => { state.thPal = 'radioativo'; } },
  { id: 'glifos-numeros', fx: 'glifos', name: 'Números', sw: ['#ececec', '#111111', '#f5f5f5'], go: () => { $('glChars').value = GLYPH_SETS.numeros; } },
  { id: 'glifos-binario', fx: 'glifos', name: 'Binário', sw: ['#ececec', '#111111', '#c6ff00'], go: () => { $('glChars').value = GLYPH_SETS.binario; } },
];
function crtPreset(k) { const p = CRT_PRESETS[k]; setValues(CRT_RANGES, p); state.crtPattern = p.pattern; state.crtColor = p.color; }
function neonPal(k) { state.nn.pal = [...PALETTES[k]]; state.nn.palName = k; }
$('looks').innerHTML = LOOKS.map((l) => `<button class="look" type="button" data-look="${l.id}" aria-pressed="false"><span class="look__swatch" style="background:linear-gradient(90deg, ${l.sw.join(', ')})" aria-hidden="true"></span><b>${l.name}</b><span>${fxLabel(l.fx)}</span></button>`).join('');
$('looks').addEventListener('click', (e) => {
  const b = e.target.closest('[data-look]'); if (!b) return;
  const l = LOOKS.find((x) => x.id === b.dataset.look);
  if (state.fx !== l.fx) state.reveal = true;
  state.fx = l.fx; l.go(); state.look = l.id;
  syncGizmo(); sync();
  motion(b, [{ transform: 'scale(.96)' }, { transform: 'none' }]);
});
function syncLooks() {
  const l = LOOKS.find((x) => x.id === state.look && x.fx === state.fx);   /* trocou de efeito pelo menu: nenhum look marcado */
  document.querySelectorAll('[data-look]').forEach((b) => b.setAttribute('aria-pressed', String(!!l && b.dataset.look === l.id)));
  $('lookVal').textContent = l ? l.name : '-';
}

/* ---------- barra de ferramentas (esquerda) ---------- */
/* a ferramenta ativa: pincel (desmanchar), conta-gotas ou mover (nenhuma); texto liga a origem texto */
function syncRail() {
  const tool = state.warp.on ? 'pincel' : state.picking ? 'conta' : 'mover';
  document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
  $('toolPick').disabled = !!ui.pick.closest('[hidden]');   /* só onde retirar cor existe */
  $('rulerBtn').hidden = state.mode === 'video';
  const txt = document.querySelector('[data-src="texto"]');
  $('toolText').disabled = !!txt.closest('[hidden]');
  $('toolText').setAttribute('aria-pressed', String(state.source === 'texto' && !isVideo()));
}
document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => {
  const t = b.dataset.tool;
  if (t === 'pincel') warpOn(!state.warp.on);
  else if (t === 'conta') picking(!state.picking);
  else { if (state.warp.on) warpOn(false); if (state.picking) picking(false); }
  syncRail();
}));
$('toolText').addEventListener('click', () => document.querySelector(`[data-src="${state.source === 'texto' ? 'imagem' : 'texto'}"]`).click());
$('toolKeys').addEventListener('click', () => keysHelp(true));
$('toolNews').addEventListener('click', () => showPatches(true));

/* ---------- valores editáveis: clicar no número de um ajuste abre um campo para digitar (paineis.js) ---------- */
initValueEdit();

/* o menu do app (Electron) chama estas */
initMenu({ app: APP_LOCK || 'imagem' });
initWindowControls(document.querySelector('.top'));   /* minimizar, maximizar e fechar desenhados pelo app */
window.effects = { undo: () => travel(-1), redo: () => travel(1), keys: () => openEscMenu('atalhos'), mode: setMode, arrange, patches: () => showPatches(true), update: onUpdate };

/* ---------- medida: tamanho do arquivo e réguas ---------- */
const ppi = () => Math.max(1, +ui.ppi.value || 300);

/* tamanho final em px: imagem/texto pela escala escolhida; vídeo pelo canvas do tubo */
function fileSize() {
  if (isVideo()) return [ui.tv.width, ui.tv.height];
  if (!state.bitmap) return [0, 0];
  const clamp = (v) => Math.max(1, Math.min(FILE_MAX, Math.round(v)));
  return [clamp(state.bitmap.width * state.file.sx), clamp(state.bitmap.height * state.file.sy)];
}
function describeFile() {
  if (!state.bitmap) return '';
  const [w, h] = fileSize(), u = state.unit, extra = state.source === 'texto' ? ', texto' : '';
  if (u === 'px') return `${w} × ${h} px${extra}`;
  return `${formatUnit(toUnit(w, u, ppi()), u)} × ${formatUnit(toUnit(h, u, ppi()), u)} ${u}, ${w} × ${h} px a ${ppi()} ppi${extra}`;
}

/* campos de largura e altura na unidade atual (sem atropelar quem está digitando) */
const DEC = { px: 0, mm: 1, cm: 2, pol: 2 };
function renderDims() {
  const [w, h] = fileSize(), u = state.unit;
  if (document.activeElement !== ui.fileW) ui.fileW.value = w ? +toUnit(w, u, ppi()).toFixed(DEC[u]) : '';
  if (document.activeElement !== ui.fileH) ui.fileH.value = h ? +toUnit(h, u, ppi()).toFixed(DEC[u]) : '';
  ui.lock.setAttribute('aria-pressed', String(state.file.lock));
  ui.unitBtn.textContent = u;
  ui.rulerBtn.setAttribute('aria-pressed', String(state.rulers));
  ui.stage.classList.toggle('has-rulers', rulersOn());
}
function setDim(axis, value) {
  if (!state.bitmap || !(value > 0)) return;
  const px = fromUnit(value, state.unit, ppi()), f = state.file;
  if (axis === 'w') { f.sx = px / state.bitmap.width; if (f.lock) f.sy = f.sx; }
  else { f.sy = px / state.bitmap.height; if (f.lock) f.sx = f.sy; }
  schedule();
}
ui.fileW.addEventListener('change', () => setDim('w', +ui.fileW.value));
ui.fileH.addEventListener('change', () => setDim('h', +ui.fileH.value));
ui.lock.addEventListener('click', () => { state.file.lock = !state.file.lock; if (state.file.lock) state.file.sy = state.file.sx; schedule(); });
$('sizeReset').addEventListener('click', () => { state.file.sx = state.file.sy = 1; schedule(); });
ui.ppi.addEventListener('input', schedule);
document.querySelectorAll('[data-ppi]').forEach((b) => b.addEventListener('click', () => { ui.ppi.value = b.dataset.ppi; schedule(); }));
ui.unitBtn.addEventListener('click', () => { state.unit = UNITS[(UNITS.indexOf(state.unit) + 1) % UNITS.length]; sync(); });
ui.rulerBtn.addEventListener('click', () => { state.rulers = !state.rulers; schedule(); });

/* réguas: o zero fica no canto da imagem na tela; a escala converte px de tela em unidade do arquivo */
const css = getComputedStyle(document.documentElement), cv = (n) => css.getPropertyValue(n).trim();
const RULER_COLORS = { bg: cv('--panel'), line: cv('--line'), minor: cv('--line-2'), major: cv('--muted'), text: cv('--muted'), marker: cv('--lime') };
let rulerRaf = 0;
function scheduleRulers() { if (!rulerRaf) rulerRaf = requestAnimationFrame(drawRulers); }
function shownCanvas() { return [ui.view, ui.tv].find((c) => !c.hidden) || null; }
function drawRulers() {
  rulerRaf = 0;
  placeGizmo();
  if (!rulersOn()) { ui.posInfo.hidden = true; return; }
  const el = shownCanvas(), dpr = devicePixelRatio || 1, [fw, fh] = fileSize(), p = state.pointer;
  const box = el && el.getBoundingClientRect(), left = box && box.left + el.clientLeft, top = box && box.top + el.clientTop;
  for (const [cvs, vertical] of [[ui.rulerX, false], [ui.rulerY, true]]) {
    const r = cvs.getBoundingClientRect(), length = vertical ? r.height : r.width, thickness = vertical ? r.width : r.height;
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; }
    const size = vertical ? el?.clientHeight : el?.clientWidth, filePx = vertical ? fh : fw;
    drawRuler(cvs.getContext('2d'), {
      length, thickness, dpr, vertical, colors: RULER_COLORS,
      origin: el ? (vertical ? top - r.top : left - r.left) : 0,
      perPx: el && size ? toUnit(filePx / size, state.unit, ppi()) : 0,
      marker: p ? (vertical ? p.y - r.top : p.x - r.left) : null,
    });
  }
  /* posição do cursor em unidade do arquivo */
  const inside = el && p && p.x >= left && p.y >= top && p.x <= left + el.clientWidth && p.y <= top + el.clientHeight;
  ui.posInfo.hidden = !inside;
  if (inside) {
    const fx = (p.x - left) / el.clientWidth * fw, fy = (p.y - top) / el.clientHeight * fh;
    ui.posInfo.textContent = `x ${formatUnit(toUnit(fx, state.unit, ppi()), state.unit)}, y ${formatUnit(toUnit(fy, state.unit, ppi()), state.unit)} ${state.unit}`;
  }
}
ui.stage.addEventListener('pointermove', (e) => { state.pointer = { x: e.clientX, y: e.clientY }; scheduleRulers(); });
ui.stage.addEventListener('pointerleave', () => { state.pointer = null; scheduleRulers(); });
new ResizeObserver(scheduleRulers).observe(ui.stage);

/* as fontes do texto chegam depois: redesenha quando carregarem */
Promise.all(['700 100px "Space Grotesk"', '700 100px "Space Mono"'].map((f) => document.fonts.load(f)))
  .then(() => { state.textKey = ''; resetAtlas(); schedule(); }, () => {});

const FACTORY = JSON.stringify(settings());   /* os ajustes de fábrica (projeto novo começa deles) */
restore();
if (APP_LOCK) {   /* software do launcher: o modo dele, sem abas; o logo volta ao início */
  setMode(APP_LOCK, true);
  document.querySelector('.modes').hidden = true;
  $('sampleBtn').hidden = APP_LOCK === 'video';   /* o exemplo é uma imagem */
  document.querySelector('.brand').addEventListener('click', (e) => { if (window.effectsApp) { e.preventDefault(); window.effectsApp.home(); } });
  document.querySelector('.brand').setAttribute('aria-label', 'Safelayer Creatives©, voltar ao início');
  document.querySelector('.brand').dataset.title = 'Voltar ao início';
}
buildMenu();
buildMenubar();
buildDocks();
applyLayout();
syncPlayback();
sync();
initMotion();   /* fundo deslizante nos segmentos (movimento.js) */

/* ---------- projetos (projetos.js): cada trabalho num projeto, como no Safelayer Cut ----------
   O projeto guarda a imagem aberta (ou o exemplo, ou o texto), todos os ajustes, os quadros-chave do motion e o que
   foi desmanchado com o pincel. Exportar continua sendo só exportar: o "salvo" agora é o do projeto. */
function clearSource() {
  state.photo = null; state.src = null; state.imgName = ''; useSource(null);
  state.warp.field = newField(1); state.file.sx = state.file.sy = 1;
}
projects = initProjects({
  app: APP_LOCK || 'imagem', appName: APP_NAMES[APP_LOCK] || 'Safelayer Stroke', notice: ({ title, text }) => notice({ title, text, timeout: 6000 }),
  top: () => document.querySelector('.top').getBoundingClientRect().bottom,
  bar: { btn: $('projectsBtn'), name: $('projName'), edit: $('projNameEdit'), save: $('saveState') },
  snapshot: () => {
    const f = state.warp.field;
    return {
      data: {
        mode: state.mode, s: settings(), file: { sx: state.file.sx, sy: state.file.sy },
        anim: { start: anim.start, end: anim.end, ease: anim.ease, loop: anim.loop, fps: anim.fps, dur: +moDur.value },
        warp: f.used ? { w: f.w, h: f.h, aspect: f.aspect, data: Array.from(f.data) } : null,
        src: state.src ? { id: state.src.id || null, name: state.src.name, sample: !!state.src.sample } : null,
      },
      files: state.src?.blob ? [{ id: state.src.id, blob: state.src.blob, name: state.src.name }] : [],
    };
  },
  async apply(d, getFile) {
    clearSource();
    if (d.src?.sample) { $('sampleBtn').click(); for (let i = 0; i < 100 && !state.photo; i++) await new Promise((r) => setTimeout(r, 10)); }
    else if (d.src?.id) { const blob = await getFile(d.src.id); if (blob) { state.src = { id: d.src.id, blob, name: d.src.name }; await loadImage(new File([blob], d.src.name || 'imagem', { type: blob.type })); } }
    state.autoPending = false;   /* os tons guardados valem, não os automáticos da abertura */
    applySettings(d.s);
    if (MODES.includes(d.mode) && !APP_LOCK) setMode(d.mode, true);
    Object.assign(state.file, d.file || {});
    Object.assign(anim, { start: d.anim?.start || null, end: d.anim?.end || null, ease: d.anim?.ease || anim.ease, loop: d.anim?.loop || anim.loop, fps: d.anim?.fps || anim.fps });
    if (d.anim?.dur) moDur.value = d.anim.dur;
    if (d.warp) state.warp.field = { w: d.warp.w, h: d.warp.h, aspect: d.warp.aspect, data: Float32Array.from(d.warp.data), ver: Date.now(), used: true };
    hist.list = []; hist.i = -1;
    syncAnim(); syncGizmo(); syncSpin(); sync();
  },
  async blank() {   /* projeto novo: sem arquivo, ajustes de fábrica */
    clearSource(); applySettings(JSON.parse(FACTORY));
    Object.assign(anim, { start: null, end: null });
    hist.list = []; hist.i = -1;
    syncAnim(); syncGizmo(); syncSpin(); sync();
  },
  thumb: () => (ui.tv.hidden ? ui.view : ui.tv),
  onState: (s) => { if (s.open && !s.list) setTimeout(() => editorTour(), 700); },
});
projects.show();
