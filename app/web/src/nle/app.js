// app.js: o Safelayer Cut: editor não linear (como a página Edit do DaVinci), do nosso jeito.
// Projetos (gerenciador na abertura; salvos sozinhos no banco do app, banco.js) →
// biblioteca de mídia (vídeo, foto, áudio) → linha do tempo com faixas (V…, A…; dá para criar mais): arrastar, mover, aparar,
// cortar com a lâmina, excluir (com ou sem fechar o buraco), ímã e zoom → visualizador que toca a montagem
// com o áudio mixado (mixer por faixa, audio.js) → inspetor do clipe (velocidade, volume, transformar, cor, efeito com todos os ajustes e looks, acabamento,
// transições) → exportar quadro a quadro (H.264 + AAC num MP4, ou só o som num WAV; WebM ainda em tempo real).
// O modelo e as operações ficam em projeto.js (puro); o desenho do quadro em render.js.
import * as P from './projeto.js';
import { simplify, maskContour, biggest } from './contorno.js';
import { Compositor } from './render.js';
import { Fluxo } from './fluxo.js';
import { mjpegMov, convertMov } from './mov.js';
import { EFFECTS, LOOKS, lookById, makeFx, fxLabel } from './efeitos.js';
import * as B from './banco.js';
import { checkFile } from '../arquivos.js';
import { initTips } from '../dicas.js';
import { initFolds, initValueEdit } from '../paineis.js';
import { KEY_DEFAULT, CUT_DEFAULT, guessKey } from './chave.js';
import { BLEND } from './render.js';
import { parseCube } from './lut.js';
import { findBeats } from './batidas.js';
import { Mixer, DB_MIN, DB_MAX, peaksOf, drawWave, PEAKS_PER_SEC } from './audio.js';
import * as C from '../config.js';
import { initMenu, openMenu } from '../menu.js';
import { setLang, LANGS } from '../i18n.js';
import { initMenubar, popupMenu } from '../menubar.js';
import { MODELS, MODEL_MB, MT_MODEL, MT_MB, LANGS as SPEECH, langOf, rewrap, windowsOf, toCaptions, parseCaptions, writeSrt, writeVtt } from './legendas.js';
import { BUILTIN, isBuiltin, layoutOf, slotNamed, slotFromClip, titleOf } from './layouts.js';
import { hasModel } from './modelos.js';
import { initLayout } from './janela.js';
import { initWindowControls } from '../controles.js';
import { saveBlob, showExported, durText } from '../exportado.js';
import { canEncodeMp4, canEncodeAac, encodeMp4, encodeWav } from '../mp4.js';
import { FrameReader } from './quadros.js';
import { Zip } from '../zip.js';
import { startTour } from '../tour.js';
import { OWN, SYSTEM, CATS, catalogFonts, ensureFont, isLoaded, isGoogle, onFont, loadHaveFonts } from '../fontes.js';
import { initExit } from '../sair.js';
import { initMotion } from '../movimento.js';

const $ = (id) => document.getElementById(id);
const app = window.effectsApp;
let p = P.newProject();
const hist = new P.History();
const media = new Map();     /* id → { id, name, kind, url, duration, w, h, thumb, bmp, peaks } (do projeto aberto) */
const els = new Map();       /* clipe → elemento de vídeo/áudio próprio (cada clipe toca a sua parte) */
const st = { t: 0, playing: false, rate: 1, last: 0, sel: null, tool: 'sel', snap: true, pps: 40, dirty: true, rec: null, open: false, allMedia: new Set(), created: 0, side: 'insp',
  loop: false, linked: true, insert: false, filter: '', q: '', list: false, out: null /* tamanho da exportação */,
  multi: new Set() /* outros clipes escolhidos (ctrl/shift + clique), além de st.sel */, clip: null /* área de transferência */ };
const comp = new Compositor($('comp'));

/* ---------- áudio: clipe → ganho do clipe → canal da faixa (mixer) → master → caixa e gravação ---------- */
const actx = new AudioContext(), mix = new Mixer(actx), recDest = mix.dest;

/* ---------- avisos e dicas (do app, nunca nativos) ---------- */
function notice({ title, text = '', actions = [], timeout = 0 }) {
  const el = Object.assign(document.createElement('div'), { className: 'notice' });
  el.innerHTML = '<p class="notice__title"></p><p class="notice__text"></p><div class="notice__actions"></div><button class="iconbtn notice__close" type="button" aria-label="Fechar aviso">×</button>';
  el.querySelector('.notice__title').textContent = title; el.querySelector('.notice__text').textContent = text;
  const close = () => el.remove();
  el.querySelector('.notice__close').addEventListener('click', close);
  for (const a of actions) { const b = Object.assign(document.createElement('button'), { type: 'button', className: `btn${a.primary ? ' btn--lime' : ''}`, textContent: a.label }); b.addEventListener('click', () => { a.run?.(); close(); }); el.querySelector('.notice__actions').append(b); }
  $('notices').append(el); if (timeout) setTimeout(close, timeout);
}
const announce = (m) => { $('status').textContent = ''; requestAnimationFrame(() => { $('status').textContent = m; }); };
const hideTip = initTips();   /* dicas e o "?" das funções difíceis (dicas.js) */
/* o inspetor como o painel do Safelayer Stroke (paineis.js): setinha para recolher cada bloco e número que se digita */
initFolds({ key: 'safelayer:video:recolhidos', root: $('inspBody'), all: $('foldAll'), none: $('unfoldAll') });
initValueEdit();

/* ---------- histórico ---------- */
function commit() { queueMicrotask(() => { if (st.side === 'texto') renderText(); }); hist.push(p); $('undoBtn').disabled = !hist.canUndo; $('redoBtn').disabled = !hist.canRedo; st.dirty = true; mix.apply(p); renderAll(); scheduleSave(); }
function travel(d) {
  const back = d < 0 ? hist.undo() : hist.redo(); if (!back) return;
  p = back; if (st.sel && !p.clips.some((c) => c.id === st.sel)) st.sel = null;
  $('undoBtn').disabled = !hist.canUndo; $('redoBtn').disabled = !hist.canRedo; st.dirty = true; mix.apply(p); renderAll(); scheduleSave();
  announce(d < 0 ? 'Desfeito' : 'Refeito');
}
$('undoBtn').addEventListener('click', () => travel(-1));
$('redoBtn').addEventListener('click', () => travel(1));

/* ---------- importar mídia ---------- */
const kindOf = (f) => (f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : f.type.startsWith('image/') ? 'image' : null);
const fmtDur = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${s.toFixed(1).replace('.', ',')} s`);
async function importFiles(files) {
  if (!st.open) return [];
  const list = [...files].filter((f) => kindOf(f) || !f.type);   /* sem tipo (o Linux às vezes não diz): a conferência pelo conteúdo decide */
  if (!list.length) return [];
  const added = [];   /* as mídias que entraram, na ordem: quem soltou o arquivo na linha do tempo põe elas lá */
  for (const f of list) {
    const got = await mediaFrom(f); if (!got) continue;
    const { m, rec } = got; added.push(m);
    media.set(m.id, m);
    p.pool.push(m.id); st.allMedia.add(m.id);
    await B.putMedia(rec).catch(() => notice({ title: 'Não deu para guardar', text: `${f.name} fica só nesta sessão (falta espaço?)`, timeout: 6000 }));
    proxyAsk(m);   /* vídeo 4K: a versão leve para a prévia, em segundo plano */
    /* forma de onda (som de áudio e de vídeo), sem travar a importação */
    if (m.kind !== 'image') peaksOf(f, actx).then((pk) => {
      if (!pk) { m.noAudio = rec.noAudio = true; B.putMedia(rec).catch(() => {}); }
      else { m.peaks = pk; rec.peaks = pk; B.putMedia(rec).catch(() => {}); }
      let split = 0;   /* clipes deste vídeo que entraram antes de saber se ele tem som */
      for (const c of p.clips.filter((o) => o.media === m.id && o.wantAudio)) { delete c.wantAudio; if (pk && P.detachAudio(p, c)) split++; }
      if (split) commit(); else renderTimeline();
    });
  }
  commit(); announce(`${list.length} ${list.length > 1 ? 'arquivos importados' : 'arquivo importado'}`);
  return added;
}
/* um arquivo vira mídia do app (id novo, ou o de uma mídia que sumiu e foi reencontrada); null se não abrir */
/* vídeo de câmera em MOV com Motion JPEG (Kodak, Canon, Nikon antigas): o Chromium não toca. Converte uma vez para
   MP4 (mov.js), com a caixa de progresso; o convertido é o que fica guardado no projeto. null: cancelou ou falhou */
async function fromCamera(f, info) {
  st.conv = { cancel: false };
  $('busy').hidden = false; $('busyTitle').textContent = 'Preparando o vídeo da câmera…';
  setBusy(0, `${f.name}: uma vez só, para o editor tocar`);
  try {
    return await convertMov(f, info, { onProgress: (k) => setBusy(k, `${f.name}: uma vez só, para o editor tocar`), cancelled: () => st.conv.cancel });
  } catch (e) { notice({ title: 'Não deu para preparar o vídeo', text: `${f.name}: ${e.message}`, timeout: 7000 }); return null; }
  finally { st.conv = null; $('busy').hidden = true; }
}
async function mediaFrom(f, id = crypto.randomUUID(), want = null) {
  {
    const cam = await mjpegMov(f).catch(() => null);
    if (cam) { f = await fromCamera(f, cam); if (!f) return null; }
    /* confere o conteúdo, o tamanho e a dimensão antes de abrir (arquivos.js) */
    const chk = await checkFile(f);
    if (!chk.ok) { notice({ title: `Não abrimos ${f.name}`, text: chk.reason, timeout: 7000 }); return null; }
    if (want && chk.kind !== want) { notice({ title: 'Esse arquivo é de outro tipo', text: `O clipe espera ${{ video: 'um vídeo', image: 'uma foto', audio: 'um áudio' }[want]}`, timeout: 6000 }); return null; }
    const m = { id, name: f.name, kind: chk.kind, url: URL.createObjectURL(f), duration: 0, w: 0, h: 0, thumb: '' };
    try {
      if (m.kind === 'image') {
        m.bmp = await createImageBitmap(f); m.w = m.bmp.width; m.h = m.bmp.height; m.duration = P.IMAGE_SECONDS; m.thumb = thumbOf(m.bmp, m.w, m.h);
      } else {
        const el = document.createElement(m.kind);
        el.preload = 'auto'; el.muted = true; el.src = m.url;
        await new Promise((ok, fail) => { el.onloadedmetadata = ok; el.onerror = fail; });
        m.duration = Number.isFinite(el.duration) ? el.duration : await realDuration(el);
        if (m.kind === 'video') {
          m.w = el.videoWidth; m.h = el.videoHeight;
          el.currentTime = Math.min(m.duration * 0.1, 1);
          await new Promise((ok) => { el.onseeked = ok; setTimeout(ok, 1500); });
          m.thumb = thumbOf(el, m.w, m.h);
        }
        el.removeAttribute('src'); el.load();
      }
    } catch (e) { notice({ title: 'Não deu para abrir', text: `${f.name}: este formato não abre aqui`, timeout: 6000 }); return null; }
    return { m, rec: { id: m.id, blob: f, name: m.name, kind: m.kind, duration: m.duration, w: m.w, h: m.h, thumb: m.thumb, peaks: null } };
  }
}
/* mídia que sumiu (o arquivo saiu do app): escolher o arquivo de novo devolve a mídia a todos os clipes dela */
function relink(mid, kind) {
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: `${kind}/*` });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    const got = await mediaFrom(f, mid, kind); if (!got) return;
    const { m, rec } = got;
    media.set(mid, m); st.allMedia.add(mid); if (!p.pool.includes(mid)) p.pool.push(mid);
    await B.putMedia(rec).catch(() => {});
    if (m.kind !== 'image') peaksOf(f, actx).then((pk) => { if (!pk) return; m.peaks = pk; rec.peaks = pk; B.putMedia(rec).catch(() => {}); renderTimeline(); });
    const n = p.clips.filter((c) => c.media === mid).length;
    commit(); notice({ title: 'Arquivo encontrado', text: `${f.name} voltou para ${n} clipe(s)`, timeout: 4000 });
  });
  inp.click();
}
/* webm gravado em navegador vem sem duração: um salto ao fim revela */
async function realDuration(el) {
  el.currentTime = 1e101;
  await new Promise((ok) => { el.ondurationchange = ok; setTimeout(ok, 2000); });
  const d = Number.isFinite(el.duration) ? el.duration : 10; el.currentTime = 0; return d;
}
function thumbOf(src, w, h) {
  const k = 160 / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}
$('importBtn').addEventListener('click', () => $('fileInput').click());
$('poolAdd').addEventListener('click', () => $('fileInput').click());
$('emptyImport').addEventListener('click', () => $('fileInput').click());
/* Importar mostra todos os arquivos: o Linux esconde do seletor o que não tem extensão (como um áudio baixado do
   YouTube), e quem decide o tipo é o conteúdo (arquivos.js). Só + Vídeo, + Foto e + Áudio filtram; o filtro volta
   a "todos" quando o seletor fecha, escolhendo ou cancelando */
$('fileInput').addEventListener('change', () => { importFiles($('fileInput').files); $('fileInput').value = ''; $('fileInput').accept = ''; });
addEventListener('focus', () => { $('fileInput').accept = ''; });
/* importar só um tipo (o seletor de arquivos já filtra) */
document.querySelectorAll('[data-import]').forEach((b) => b.addEventListener('click', () => { $('fileInput').accept = b.dataset.import; $('fileInput').click(); }));
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('is-over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('is-over'); });
addEventListener('drop', (e) => {
  e.preventDefault(); document.body.classList.remove('is-over');
  if (!st.open) return;
  /* foto solta no visualizador: entra por cima, no cursor (sobreposição, logo, figurinha) */
  const onScreen = !!e.target.closest?.('#screen'), files = [...e.dataTransfer.files];
  /* arquivo solto na linha do tempo (do Explorador): entra na faixa onde caiu, no ponto do mouse; se a faixa não
     aceita o tipo (música numa faixa de vídeo), vai para a faixa certa mais perto. Antes ele só ia para a biblioteca */
  const row = rowAt(e.clientX, e.clientY), onTl = !!(row || e.target.closest?.('#tlScroll')), x = e.clientX;
  importFiles(files).then((added) => {
    if (onTl && added.length) {
      let t = timeAtX(x); if (st.snap) t = P.snap(p, t, 8 / st.pps, { playhead: st.t });
      for (const m of added) {
        const tid = trackFor(row?.dataset.track, m); if (!tid) continue;
        if (P.trackOf(p, tid).locked) { locked(tid); continue; }
        const c = P.addClip(p, m, tid, t); photoDur(c); withAudio(c); st.sel = c.id; t = P.clipEnd(c);
      }
      commit(); return;
    }
    if (!onScreen) return;
    for (const f of files.filter((x) => kindOf(x) === 'image' || !x.type)) {
      const m = [...media.values()].reverse().find((x) => x.name === f.name && x.kind === 'image'); if (!m) continue;
      let tr = p.tracks.find((t) => t.kind === 'video' && P.freeStart(p, t.id, st.t, P.IMAGE_SECONDS) === st.t);
      if (!tr) tr = P.addTrack(p, 'video');
      const c = P.addClip(p, m, tr.id, st.t); c.fit = 'encaixar'; c.scale = 0.5; st.sel = c.id;
    }
    commit();
  });
});
addEventListener('paste', (e) => { if (e.clipboardData?.files.length) importFiles(e.clipboardData.files); });

/* ---------- biblioteca ---------- */
function renderPool() {
  const q = st.q.trim().toLowerCase();
  $('pool').classList.toggle('is-list', st.list);
  $('pool').replaceChildren(...p.pool.map((id) => media.get(id)).filter((m) => m && (!st.filter || m.kind === st.filter) && (!q || m.name.toLowerCase().includes(q))).map((m) => {
    const el = Object.assign(document.createElement('div'), { className: 'media', tabIndex: 0 });
    el.dataset.media = m.id; el.dataset.title = 'Arraste para a linha do tempo, duplo clique põe no fim';
    el.innerHTML = `${/^data:image\//.test(m.thumb || '') ? `<img alt="" src="${esc(m.thumb)}">` : '<span class="media__wave" aria-hidden="true">♫</span>'}<span class="media__kind media__kind--${m.kind}">${{ video: 'Vídeo', image: 'Foto', audio: 'Áudio' }[m.kind]}</span><span class="media__name"></span><span class="media__meta"><span>${m.w ? `${m.w}×${m.h}` : ''}</span><span>${m.kind === 'image' ? 'Foto' : fmtDur(m.duration)}</span></span>`;
    el.querySelector('.media__name').textContent = m.name;
    el.setAttribute('aria-label', `${m.name}: arraste para a linha do tempo, ou enter para pôr no fim`);
    el.addEventListener('dblclick', () => appendMedia(m));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') appendMedia(m); });
    el.addEventListener('pointerdown', (e) => dragFromPool(e, { media: m }));
    el.addEventListener('dragstart', (e) => e.preventDefault());   /* o arrasto é nosso, não o nativo da imagem */
    return el;
  }));
  $('empty').hidden = !!p.clips.length;
}
$('poolSearch').addEventListener('input', () => { st.q = $('poolSearch').value; renderPool(); });
$('poolView').addEventListener('click', () => { st.list = !st.list; $('poolView').setAttribute('aria-pressed', String(st.list)); renderPool(); });
document.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
  st.filter = b.dataset.filter; document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderPool();
}));
/* foto entra com a duração das configurações */
function photoDur(c) { if (c.kind === 'image') P.setImageDur(p, c, C.get().video.photo); }
/* duplo clique: no fim da primeira faixa que aceita */
function appendMedia(m) {
  const tr = p.tracks.slice().reverse().find((t) => P.fits(p, t.id, m));   /* V1 antes de V2 */
  const c = P.addClip(p, m, tr.id, P.onTrack(p, tr.id).reduce((e, o) => Math.max(e, P.clipEnd(o)), 0));
  photoDur(c); withAudio(c); st.sel = c.id; commit();
}
/* vídeo com som entra como no Premiere e no DaVinci: a imagem na faixa de vídeo e o som na faixa de áudio logo
   abaixo, vinculados (movem, cortam e saem juntos; U desvincula). Se ainda não sabemos se o vídeo tem som (a forma
   de onda está sendo lida), o clipe espera e separa quando ela chegar. Desliga em Linha do tempo */
function withAudio(c) {
  if (c.kind !== 'video' || c.detached || !C.get().video.splitAudio) return;
  const m = media.get(c.media); if (!m || m.noAudio) return;
  if (m.peaks) P.detachAudio(p, c); else c.wantAudio = true;
}

/* ---------- arrastar da biblioteca (mídia, efeito ou look) até a linha do tempo ---------- */
function rowAt(x, y) { return document.elementsFromPoint(x, y).find((e) => e.classList?.contains('tl__row')); }
/* arrastando para cima de todas as faixas ou para baixo delas: onde nasce uma faixa nova ('cima' ou 'baixo'), ou null */
function beyondRows(y) {
  const rows = [...document.querySelectorAll('#rows .tl__row')]; if (!rows.length) return null;
  const top = rows[0].getBoundingClientRect().top, bot = rows[rows.length - 1].getBoundingClientRect().bottom;
  return y < top ? 'cima' : y > bot ? 'baixo' : null;
}
/* a faixa nova segue o arquivo: vídeo, foto, título e gerador ganham faixa de vídeo; áudio ganha faixa de áudio */
const kindFor = (k) => (k === 'audio' ? 'audio' : 'video');
/* a faixa onde a mídia entra: a que recebeu o soltar, se aceita o tipo; senão a mais perto dela que aceita (áudio
   solto numa faixa de vídeo vai para a faixa de áudio); sem nenhuma que aceite, nasce uma faixa nova */
function trackFor(tid, m) {
  if (tid && P.fits(p, tid, m)) return tid;
  const i = Math.max(0, p.tracks.findIndex((t) => t.id === tid));
  const ok = p.tracks.map((t, j) => [t, Math.abs(j - i)]).filter(([t]) => P.fits(p, t.id, m)).sort((a, b) => a[1] - b[1]);
  return ok.length ? ok[0][0].id : P.addTrack(p, kindFor(m.kind)).id;
}
const timeAtX = (x) => Math.max(0, (x - $('rows').getBoundingClientRect().left) / st.pps);
function dragFromPool(e, item) {
  if (e.button !== 0) return;
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY; let on = false;
  const move = (ev) => {
    if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
    if (!on && !$('visDlg').hidden && e.target.closest?.('#visDlg')) $('visDlg').classList.add('is-dragging');
    on = true; const g = $('ghost'); g.hidden = false; g.textContent = item.media ? item.media.name : item.gen ? item.gen.label : item.trans ? item.label : item.fx.label;
    g.style.left = `${ev.clientX}px`; g.style.top = `${ev.clientY}px`;
    document.querySelectorAll('.tl__row.is-target').forEach((r) => r.classList.remove('is-target'));
    const kind = item.media ? item.media : item.gen ? { kind: 'image' } : null;
    if (kind) { const r = rowAt(ev.clientX, ev.clientY); if (r && P.fits(p, r.dataset.track, kind)) r.classList.add('is-target'); }
  };
  const up = (ev) => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    if ($('visDlg').classList.contains('is-dragging')) { $('visDlg').classList.remove('is-dragging'); closeVis(); }
    if (!on && !$('visDlg').hidden) setTimeout(visFor, 0);
    $('ghost').hidden = true; document.querySelectorAll('.tl__row.is-target').forEach((r) => r.classList.remove('is-target'));
    if (!on) { if (item.fx) applyFx(item.fx.make()); else if (item.gen) addGenAtPlayhead(item.gen); else if (item.trans) { if (selClip()) applyTrans(selClip(), item.trans); else notice({ title: 'Escolha um clipe', text: 'A transição vale para o clipe escolhido, ou arraste até um clipe', timeout: 4000 }); } return; }
    if (item.trans) {   /* transição solta num clipe: a de entrada vai no começo dele, o fade de saída no fim */
      const ce = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.classList?.contains('clip'));
      const c = ce && p.clips.find((o) => o.id === ce.dataset.clip);
      if (c) { st.sel = c.id; st.multi.clear(); applyTrans(c, item.trans); }
      return;
    }
    if (item.fx) {   /* efeito ou look solto em cima de um clipe */
      const c = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.classList?.contains('clip'));
      if (c) { st.sel = c.dataset.clip; applyFx(item.fx.make()); }
      return;
    }
    let r = rowAt(ev.clientX, ev.clientY);
    const out = !r && ev.target.closest?.('#tlScroll') ? beyondRows(ev.clientY) : null;
    if (out && (item.media || item.gen)) { const nt = P.addTrackAt(p, kindFor(item.media ? item.media.kind : 'image'), out); renderTimeline(); r = document.querySelector(`.tl__row[data-track="${nt.id}"]`); }
    /* áudio solto numa faixa de vídeo (ou vídeo numa de áudio): vai para a faixa certa mais perto, no mesmo ponto */
    if (r && item.media && !P.fits(p, r.dataset.track, item.media)) { const tid = trackFor(r.dataset.track, item.media); renderTimeline(); r = document.querySelector(`.tl__row[data-track="${tid}"]`); }
    if (r && P.fits(p, r.dataset.track, item.media || { kind: 'image' })) {
      let t = timeAtX(ev.clientX); if (st.snap) t = P.snap(p, t, 8 / st.pps, { playhead: st.t });
      if (P.trackOf(p, r.dataset.track).locked) { locked(r.dataset.track); return; }
      if (st.insert) { const dur = item.gen ? C.get().video.photo : item.media.kind === 'image' ? C.get().video.photo : item.media.duration; P.pushFrom(p, r.dataset.track, splitAt(r.dataset.track, t), dur); }
      const c = item.gen ? addGen(item.gen, r.dataset.track, t) : P.addClip(p, item.media, r.dataset.track, t);
      if (!item.gen) { photoDur(c); withAudio(c); } st.sel = c.id; commit(); if (item.gen) showNew(c);
    } else if (ev.target.closest('#screen')) { if (item.gen) addGenAtPlayhead(item.gen); else appendMedia(item.media); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
}

/* ---------- títulos e geradores ---------- */
const TITLES = [
  { id: 'titulo', label: 'Título', desc: 'No centro, surgindo', o: { anim: 'fade' } },
  { id: 'grande', label: 'Título grande', desc: 'Forte, com zoom', o: { size: 16, weight: 800, anim: 'zoom' } },
  { id: 'legenda', label: 'Legenda', desc: 'Embaixo, com caixa', o: { size: 5, weight: 600, box: true, anim: 'fade' }, y: 36 },
  { id: 'letreiro', label: 'Letreiro', desc: 'Nome no canto, subindo', o: { size: 5, weight: 700, box: true, align: 'esquerda', boxColor: '#c6ff00', color: '#0b0b0c', anim: 'subir' }, y: 30 },
  { id: 'digitado', label: 'Digitado', desc: 'Máquina de escrever', o: { font: 'Space Mono', size: 6, weight: 400, anim: 'digitar' } },
  { id: 'brilho', label: 'Brilho', desc: 'Letra grossa e colada, com brilho suave', o: { size: 13, weight: 800, spacing: -6, line: 0.9, color: '#fff1b0', glow: 55, anim: 'fade' } },
  { id: 'tremido', label: 'Tremido', desc: 'Contorno fervendo, como desenho à mão', o: { size: 12, weight: 800, anim: 'fade', wig: 45, wigFps: 12 } },
  { id: 'contorno', label: 'Contorno', desc: 'Letra vazada em limão', o: { size: 12, weight: 800, color: '#c6ff00', stroke: 14, strokeColor: '#0b0b0c', anim: 'subir' } },
];
const GENS = [
  { id: 'cor', label: 'Cor sólida', desc: 'Fundo de uma cor', kind: 'solid', o: { grad: false } },
  { id: 'degrade', label: 'Degradê', desc: 'Duas cores, com ângulo', kind: 'solid', o: { grad: true } },
];
const genOf = (id) => [...TITLES.map((x) => ({ ...x, kind: 'title' })), ...GENS].find((x) => x.id === id);
$('titleList').innerHTML = TITLES.map((x) => `<button class="titlecard" type="button" data-gen="${x.id}"><i style="${x.o.box ? `background:${x.o.boxColor || '#0b0b0c'};color:${x.o.color || '#fff'}` : `color:${x.o.color || '#fff'}`};font-family:'${x.o.font || 'Inter'}'">Aa</i><b>${x.label}</b><span>${x.desc}</span></button>`).join('');
$('genList').innerHTML = GENS.map((x) => `<button class="titlecard" type="button" data-gen="${x.id}"><i style="background:${x.o.grad ? 'linear-gradient(90deg,#8b5cf6,#c6ff00)' : '#8b5cf6'}"></i><b>${x.label}</b><span>${x.desc}</span></button>`).join('');
document.querySelectorAll('[data-gen]').forEach((b) => b.addEventListener('pointerdown', (e) => { const g = genOf(b.dataset.gen); dragFromPool(e, { gen: g }); }));
function addGen(g, track, t) {
  const c = P.addGenerated(p, g.kind, track, t, g.o);
  if (g.y) c.y = g.y;
  if (g.x) c.x = g.x;
  if (g.scale) c.scale = g.scale;
  P.setImageDur(p, c, C.get().video.photo);
  return c;
}

function removeEmpty() { const n = P.removeEmptyTracks(p); if (n) { commit(); announce(`${n} faixa(s) vazia(s) removida(s)`); } }

/* ---------- layouts de texto (layouts.js): o lugar e o estilo de cada texto que se repete ----------
   O layout escolhido vale para todo projeto: o texto novo (Ctrl+T, ferramenta texto, clique na faixa) cai no 1º
   lugar dele; a legenda automática e a tradução, nos lugares "Legenda" e "Tradução". Salvar um layout: arrumar os
   textos no quadro, escolher (Ctrl+clique) e Salvar. */
const myLayouts = () => C.get().layouts || [];
const curLayout = () => layoutOf(C.get().video.layout, myLayouts());
/* um lugar do layout como item da biblioteca (clicar põe no cursor, arrastar põe na faixa) */
const slotGen = (s) => ({ id: 'slot', kind: 'title', label: s.name, o: titleOf(s, s.name === 'Texto' ? 'Seu texto' : s.name), x: s.x, y: s.y, scale: s.scale });
const textGen = () => slotGen(curLayout().slots[0]);
function renderLayouts() {
  const l = curLayout();
  const all = [...BUILTIN, ...myLayouts()];
  $('layoutSeg').innerHTML = all.map((x) => `<button class="chip${isBuiltin(x.id) ? '' : ' chip--mine'}" type="button" data-layout="${x.id}" aria-pressed="${x.id === l.id}"${isBuiltin(x.id) ? '' : ' data-title="Seu layout, botão direito: renomear, atualizar ou excluir, Delete exclui"'}><span></span>${isBuiltin(x.id) ? '' : '<i class="chip__x" data-del aria-hidden="true">×</i>'}</button>`).join('');
  $('layoutSeg').querySelectorAll('[data-layout]').forEach((b, i) => { b.firstChild.textContent = all[i].name; if (!isBuiltin(all[i].id)) b.setAttribute('aria-label', `${all[i].name} (seu layout; Delete exclui)`); });
  $('layoutDel').hidden = isBuiltin(l.id);
  $('slotList').innerHTML = l.slots.map((s, i) => `<button class="titlecard" type="button" data-slot="${i}"><i style="${s.o.box ? `background:${s.o.boxColor || '#0b0b0c'};color:${s.o.color || '#fff'}` : `color:${s.o.color || '#fff'}`};font-family:'${s.o.font || 'Inter'}'">Aa</i><b></b><span>${i === 0 ? 'Texto novo cai aqui' : ''}</span></button>`).join('');
  $('slotList').querySelectorAll('[data-slot]').forEach((b) => {
    const s = l.slots[b.dataset.slot]; b.querySelector('b').textContent = s.name;
    b.addEventListener('pointerdown', (e) => dragFromPool(e, { gen: slotGen(s) }));
  });
}
const layoutById = (id) => myLayouts().find((x) => x.id === id);
$('layoutSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-layout]'); if (!b) return;
  if (e.target.closest('[data-del]')) { delLayout(layoutById(b.dataset.layout)); return; }
  C.set('video.layout', b.dataset.layout); renderLayouts();
});
$('layoutSeg').addEventListener('keydown', (e) => {
  const l = layoutById(e.target.closest('[data-layout]')?.dataset.layout);
  if (l && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); e.stopPropagation(); delLayout(l); }
});
$('layoutSeg').addEventListener('contextmenu', (e) => {
  const l = layoutById(e.target.closest('[data-layout]')?.dataset.layout); if (!l) return;
  e.preventDefault();
  popupMenu(e.clientX, e.clientY, [
    { label: 'Renomear…', run: async () => { const n = (await ask('Nome do layout', l.name))?.trim(); if (n) { C.set('layouts', myLayouts().map((x) => (x.id === l.id ? { ...x, name: n.slice(0, 40) } : x))); renderLayouts(); } } },
    { label: 'Atualizar com os textos escolhidos', enabled: () => pickedTitles().length > 0, run: () => { const slots = slotsOf(pickedTitles()); C.set('layouts', myLayouts().map((x) => (x.id === l.id ? { ...x, slots } : x))); renderLayouts(); notice({ title: `Layout "${l.name}" atualizado`, text: slots.map((x) => x.name).join(', '), timeout: 4000 }); } },
    { sep: true },
    { label: 'Excluir', run: () => delLayout(l) },
  ]);
});
/* excluir um layout salvo (os prontos não saem), com confirmação */
function delLayout(l) {
  if (!l) return;
  notice({ title: `Excluir o layout "${l.name}"?`, text: 'Os textos que já estão nos vídeos continuam como estão', actions: [{ label: 'Excluir', primary: true, run: () => {
    C.set('layouts', myLayouts().filter((x) => x.id !== l.id));
    if (C.get().video.layout === l.id) C.set('video.layout', 'padrao');
    renderLayouts(); announce(`Layout ${l.name} excluído`);
  } }, { label: 'Cancelar' }] });
}
const pickedTitles = () => [st.sel, ...st.multi].map((id) => p.clips.find((c) => c.id === id)).filter((c) => c?.kind === 'title');
const slotsOf = (cs) => cs.sort((a, b) => a.start - b.start || a.y - b.y).map(slotFromClip);
$('layoutSave').addEventListener('click', async () => {
  const picked = pickedTitles();
  if (!picked.length) { notice({ title: 'Escolha os textos do layout', text: 'Arrume os textos no quadro, escolha todos com Ctrl+clique e salve. O nome de cada lugar vem do texto (Nome, Legenda, Tradução…)', timeout: 7000 }); return; }
  const name = (await ask('Nome do layout', 'Meu layout'))?.trim(); if (!name) return;
  const slots = slotsOf(picked);
  const id = `l${Date.now().toString(36)}`;
  C.set('layouts', [...myLayouts(), { id, name: name.slice(0, 40), slots }]); C.set('video.layout', id);
  renderLayouts(); notice({ title: `Layout "${name}" salvo`, text: `${slots.length} lugar(es): ${slots.map((s) => s.name).join(', ')}`, timeout: 5000 });
});
$('layoutDel').addEventListener('click', () => delLayout(layoutById(curLayout().id)));
C.onChange(() => { if (!$('layoutSeg').querySelector(`[data-layout="${C.get().video.layout}"][aria-pressed="true"]`)) renderLayouts(); });
renderLayouts();
/* ferramenta texto ou botão direito numa faixa: o texto do layout entra naquela faixa, naquele tempo */
function textOnTrack(track, t) {
  if (!st.open) return;
  const tr = P.trackOf(p, track); if (!tr || tr.kind !== 'video') return;
  if (tr.locked) { locked(track); return; }
  const d = C.get().video.photo; t = P.snapFrame(p, Math.max(0, t));
  if (P.freeStart(p, track, t, d) !== t) { notice({ title: 'Esse ponto da faixa já está ocupado', text: 'Clique num espaço vazio da faixa, ou use outra faixa', timeout: 4000 }); return; }
  const c = addGen(textGen(), track, t); st.sel = c.id; st.multi.clear(); commit(); setVTool('mover'); seek(t);
  requestAnimationFrame(() => requestAnimationFrame(() => startEdit(c, true)));   /* espera o texto ser desenhado */
}
/* no cursor, na faixa de vídeo mais de cima que tiver espaço (ou numa nova) */
function addGenAtPlayhead(g) {
  if (!st.open) return;
  const d = C.get().video.photo;
  let tr = g.kind === 'title' ? textTrackFor(g.label, st.t, d) : p.tracks.find((t) => t.kind === 'video' && !t.locked && P.freeStart(p, t.id, st.t, d) === st.t);
  if (!tr) tr = P.addTrack(p, 'video');
  const c = addGen(g, tr.id, st.t); st.sel = c.id; commit(); announce(`${g.label} em ${tr.id}`);
  showNew(c);
}
/* um título novo com entrada (surgir, subir, zoom) é invisível no primeiro quadro: o cursor vai para o fim da entrada,
   para a pessoa ver o texto e a caixa dele na hora, como nos editores profissionais */
function showNew(c) {
  if (c.kind !== 'title' || !c.title || ['nenhuma', 'digitar'].includes(c.title.anim)) return;
  seek(c.start + Math.min(0.6, P.clipDur(c) / 3) + 1 / p.fps);
}
/* a faixa de um texto novo, como nos editores profissionais (uma faixa por camada de texto, reaproveitada):
   a faixa com o nome do lugar do layout (Nome, Cargo…), senão uma faixa de texto livre ali, senão uma nova, fina,
   com esse nome. Assim cada lugar do layout fica sempre na mesma faixa, e não nasce uma faixa a cada texto */
function textTrackFor(name, t, d) {
  const free = (x) => x.kind === 'video' && !x.locked && P.freeStart(p, x.id, t, d) === t;
  const tr = p.tracks.find((x) => free(x) && x.name === name) || p.tracks.find((x) => free(x) && P.isTextTrack(p, x) && !x.name);
  if (tr) return tr;
  const n = P.addTrack(p, 'video'); n.text = true;
  if (name && !['Texto', 'Título'].includes(name)) n.name = name.slice(0, 16);
  return n;
}
/* modo inserir: soltar no meio de um clipe corta ele ali e empurra o resto */
function splitAt(track, t) {
  const c = P.clipAt(p, track, t);
  if (c && t > c.start + 1 / p.fps) { P.split(p, c, P.snapFrame(p, t)); return P.snapFrame(p, t); }
  return c ? c.start : t;
}
const locked = (id) => notice({ title: `A faixa ${id} está travada`, text: 'Destrave no cadeado do cabeçalho da faixa', timeout: 4000 });

/* ---------- efeitos, looks e transições na biblioteca ---------- */
const swatch = (sw) => `linear-gradient(90deg, ${sw.join(', ')})`;
const lookFx = (l) => makeFx(l.fx, l.p, l.id);
$('fxList').innerHTML = Object.entries(EFFECTS).map(([id, e]) => `<button class="fxcard" type="button" data-fx="${id}" aria-pressed="false"><i style="background:${swatch(e.sw)}" aria-hidden="true"></i><b>${e.name}</b><span>${e.desc}</span></button>`).join('');
$('fxList').querySelectorAll('[data-fx]').forEach((b) => b.addEventListener('pointerdown', (e) => dragFromPool(e, { fx: { label: `Efeito: ${EFFECTS[b.dataset.fx].name}`, make: () => makeFx(b.dataset.fx) } })));
$('looks').innerHTML = LOOKS.map((l) => `<button class="look" type="button" data-look="${l.id}" aria-pressed="false"><span class="look__swatch" style="background:${swatch(l.sw)}" aria-hidden="true"></span><b>${l.name}</b></button>`).join('');
$('looks').querySelectorAll('[data-look]').forEach((b) => b.addEventListener('pointerdown', (e) => { const l = lookById(b.dataset.look); dragFromPool(e, { fx: { label: `Look: ${l.name}`, make: () => lookFx(l) } }); }));
$('inspLooks').innerHTML = LOOKS.map((l) => `<button type="button" data-ilook="${l.id}" aria-pressed="false"><i style="background:${swatch(l.sw)}" aria-hidden="true"></i>${l.name}</button>`).join('');
$('inspLooks').addEventListener('click', (e) => { const b = e.target.closest('[data-ilook]'); if (b) applyFx(lookFx(lookById(b.dataset.ilook))); });
function applyFx(fx) {
  const c = selClip();
  if (!c || c.kind === 'audio') { notice({ title: 'Escolha um clipe de vídeo ou foto', text: 'Clique num clipe da linha do tempo e depois no efeito', timeout: 4000 }); return; }
  /* efeito de vídeo é para imagem (vídeo, foto, gerador); o texto tem as opções dele: cor, contorno, sombra, caixa e animação */
  if (!P.takesFx(c)) { notice({ title: 'Efeitos de vídeo não valem para texto', text: 'No título, use as opções de texto do inspetor: cor, contorno, sombra, caixa e animação', timeout: 5000 }); return; }
  c.fx = fx; commit(); announce(fx ? `efeito ${fxLabel(fx)}` : 'sem efeito');
}

/* efeito no inspetor: escolher o efeito, as predefinições dele e todos os ajustes (gerados de efeitos.js) */
$('fxPick').innerHTML = `<button class="chip" type="button" data-pick="" aria-pressed="true">Nenhum</button>${Object.entries(EFFECTS).map(([id, e]) => `<button class="chip" type="button" data-pick="${id}" aria-pressed="false">${e.name}</button>`).join('')}`;
$('fxPick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick]'), c = selClip(); if (!b || !c) return;
  if ((c.fx?.id || '') === b.dataset.pick) return;
  applyFx(b.dataset.pick ? makeFx(b.dataset.pick) : null);
});
const fmtCtl = (ctl, v) => `${Math.round(v * 10) / 10}${ctl.unit}`;
function renderFxControls(c) {
  const box = $('fxCtl'), fx = c?.fx;
  if (!fx) { box.replaceChildren(); return; }
  const ef = EFFECTS[fx.id];
  const presets = `<div class="fxpresets" role="group" aria-label="Predefinições">${Object.entries(ef.presets).map(([k, [name]]) => `<button class="chip" type="button" data-preset="${k}" aria-pressed="${fx.look === `${fx.id}-${k}`}">${name}</button>`).join('')}<button class="chip" type="button" data-preset="" aria-pressed="false">Padrão</button></div>`;
  box.innerHTML = presets + ef.controls.map((ctl) => {
    const v = fx.p[ctl.k];
    if (ctl.type === 'range') return `<label class="row"><span>${ctl.label}</span><output class="val">${fmtCtl(ctl, v)}</output><input class="range" type="range" data-k="${ctl.k}" min="${ctl.min}" max="${ctl.max}" step="${ctl.step}" value="${v}" aria-label="${ctl.label}"></label>`;
    if (ctl.type === 'toggle') return `<div class="fxrow"><span>${ctl.label}</span><div><button class="chip" type="button" data-k="${ctl.k}" data-toggle aria-pressed="${!!v}">${v ? 'Ligado' : 'Desligado'}</button></div></div>`;
    return `<div class="fxrow"><span>${ctl.label}</span><div class="seg" role="group" aria-label="${ctl.label}">${ctl.opts.map(([o, n]) => `<button class="chip" type="button" data-k="${ctl.k}" data-v="${o}" aria-pressed="${v === o}">${n}</button>`).join('')}</div></div>`;
  }).join('');
  box.querySelectorAll('input[data-k]').forEach(fill);
}
let fxTimer = 0;
$('fxCtl').addEventListener('input', (e) => {
  const inp = e.target.closest('input[data-k]'), c = selClip(); if (!inp || !c?.fx) return;
  const ctl = EFFECTS[c.fx.id].controls.find((x) => x.k === inp.dataset.k);
  c.fx.p[ctl.k] = +inp.value; c.fx.look = null; fill(inp);
  inp.parentElement.querySelector('output').textContent = fmtCtl(ctl, +inp.value);
  $('lookVal').textContent = fxLabel(c.fx);
  st.dirty = true; clearTimeout(fxTimer); fxTimer = setTimeout(commit, 300);   /* uma pausa no arrasto vira um passo do histórico */
});
$('fxCtl').addEventListener('click', (e) => {
  const b = e.target.closest('button'), c = selClip(); if (!b || !c?.fx) return;
  if (b.dataset.preset !== undefined) { const pr = EFFECTS[c.fx.id].presets[b.dataset.preset]; c.fx = makeFx(c.fx.id, pr ? pr[1] : {}, pr ? `${c.fx.id}-${b.dataset.preset}` : null); }
  else if (b.dataset.toggle !== undefined) { c.fx.p[b.dataset.k] = !c.fx.p[b.dataset.k]; c.fx.look = null; }
  else if (b.dataset.v !== undefined) { c.fx.p[b.dataset.k] = b.dataset.v; c.fx.look = null; }
  else return;
  commit();
});
/* ---------- Visuais: a biblioteca de efeitos, looks e transições (como a Effects Library do DaVinci e o Effects &
   Presets do After Effects), aberta pelo menu Visuais. Clique aplica no clipe escolhido (a janela fica aberta para
   seguir explorando); arrastar leva até um clipe da linha do tempo (a janela some durante o arrasto) */
function openVis(cat = 'efeitos') {
  $('visDlg').hidden = false;
  document.querySelectorAll('[data-vis]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vis === cat)));
  document.querySelectorAll('[data-vispane]').forEach((pn) => { pn.hidden = pn.dataset.vispane !== cat; });
  visFor(); filterVis(); setTimeout(() => $('visSearch').focus(), 0);
}
const closeVis = () => { $('visDlg').hidden = true; };
/* para quem vai o clique: o clipe escolhido, dito no topo (sem clipe, o arrasto ainda funciona) */
function visFor() { const c = selClip(); $('visFor').textContent = c ? `Aplicar em: ${c.name}` : 'Escolha um clipe, ou arraste até um'; }
function filterVis() {
  const q = $('visSearch').value.trim().toLocaleLowerCase('pt-BR');
  const pane = document.querySelector('[data-vispane]:not([hidden])'); if (!pane) return;
  pane.querySelectorAll('.fxcard, .look, .transbtn').forEach((x) => { x.hidden = !!q && !x.textContent.toLocaleLowerCase('pt-BR').includes(q); });
  pane.querySelectorAll('.transgroup').forEach((g) => { g.hidden = ![...g.querySelectorAll('.transbtn')].some((x) => !x.hidden); });   /* pasta sem nada achado some */
}
document.querySelectorAll('[data-vis]').forEach((b) => b.addEventListener('click', () => openVis(b.dataset.vis)));
$('visSearch').addEventListener('input', filterVis);
$('visSearch').addEventListener('keydown', (e) => e.stopPropagation());
$('visClose').addEventListener('click', closeVis);
$('visDlg').addEventListener('pointerdown', (e) => { if (e.target === $('visDlg')) closeVis(); });
$('visDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeVis(); } });
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  document.querySelectorAll('.nle__pool [data-pane]').forEach((pn) => { pn.hidden = pn.dataset.pane !== b.dataset.tab; });
}));
/* ---------- transições: a biblioteca em pastas, com miniaturas desenhadas pelo próprio compositor ----------
   Cada miniatura é a transição pela metade, entre duas imagens de exemplo, então o que se vê é o que acontece. */
const thumbComp = new Compositor(new OffscreenCanvas(176, 100));
let alphaComp = null;   /* exportação com fundo transparente (criado na primeira vez) */
function sampleSrc(bg, fg, kind) {
  const cv = new OffscreenCanvas(176, 100), x = cv.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 176, 100); x.fillStyle = fg;
  if (kind === 'a') { x.beginPath(); x.arc(60, 52, 26, 0, Math.PI * 2); x.fill(); } else { x.beginPath(); x.moveTo(120, 22); x.lineTo(150, 78); x.lineTo(90, 78); x.closePath(); x.fill(); }
  return cv;
}
const SAMPLE = { ta: sampleSrc('#8b5cf6', '#ede9fe', 'a'), tb: sampleSrc('#c6ff00', '#0b0b0c', 'b') };
function transThumb(kind, shape, dir, q = 0.5) {
  const tp = P.newProject({ format: '16:9' }); Object.assign(tp, { w: 176, h: 100 });
  const a = P.addClip(tp, { id: 'ta', kind: 'image', name: '', duration: 2 }, 'V1', 0), b = P.addClip(tp, { id: 'tb', kind: 'image', name: '', duration: 2 }, 'V1', 2);
  a.fit = b.fit = 'preencher'; a.out = 2; b.start = 2; b.in = 0; b.out = 2;   /* foto entra com 5 s: aqui, dois clipes de 2 s encostados */
  if (kind === 'saida') { b.start = 9; a.trans.fadeOut = 1; thumbComp.draw(tp, 2 - 0.5, (c) => SAMPLE[c.media]); }
  else { Object.assign(b.trans, { in: kind, inDur: 1, shape: shape || 'circulo', dir: dir || 'esquerda' }); thumbComp.draw(tp, 2 + (kind === 'nenhuma' ? 0.5 : q), (c) => SAMPLE[c.media]); }
  return thumbComp.cv;
}
function paintThumb(cv, kind, shape, dir) { cv.getContext('2d').drawImage(transThumb(kind, shape, dir), 0, 0, cv.width, cv.height); }
function renderTransList() {
  const groups = {};
  for (const [k, d] of Object.entries(P.TRANS_IN)) {
    if (d.shape) for (const [sk, sn] of Object.entries(P.TRANS_SHAPES)) (groups[d.group] ||= []).push({ k, shape: sk, label: `Íris ${sn.toLowerCase()}`, desc: `A imagem nova abre em ${sn.toLowerCase()}` });
    else (groups[d.group] ||= []).push({ k, label: d.label, desc: d.desc });
  }
  groups['Básico'].push({ k: 'saida', label: 'Fade de saída', desc: 'Termina indo para o preto' });
  $('transList').innerHTML = Object.entries(groups).map(([g, items]) => `<div class="transgroup"><h3>${g}</h3>${items.map((it) => `<button class="transbtn" type="button" data-trans="${it.k}${it.shape ? `:${it.shape}` : ''}"><canvas width="128" height="72" aria-hidden="true"></canvas><b>${it.label}</b><span>${it.desc}</span></button>`).join('')}</div>`).join('');
  $('transList').querySelectorAll('[data-trans]').forEach((b) => {
    const [k, shape] = b.dataset.trans.split(':'); paintThumb(b.querySelector('canvas'), k, shape);
    b.addEventListener('pointerdown', (e) => dragFromPool(e, { trans: b.dataset.trans, label: b.querySelector('b').textContent }));
  });
}
renderTransList();
function applyTrans(c, kk) {
  const [k, shape] = kk.split(':');
  if (shape) c.trans.shape = shape;
  if (k === 'saida') c.trans.fadeOut = c.trans.fadeOut || 0.6;
  else if (k === 'nenhuma') { c.trans.in = 'nenhuma'; c.trans.fadeOut = 0; }
  else { c.trans.in = k; warnTwo(c); }
  commit();
}
/* transição de dois lados sem clipe antes: entra com fade, e avisamos */
function warnTwo(c) {
  const def = P.TRANS_IN[c.trans.in];
  if (def?.two && !P.prevTouching(p, c)) notice({ title: `${def.label} precisa de um clipe antes`, text: 'Cole este clipe no fim de outro, na mesma faixa. Até lá, ele entra com fade', timeout: 6000 });
}
/* no inspetor: o seletor abre a lista em pastas; a íris mostra as formas */
$('tinBtn').addEventListener('click', () => {
  const c = selClip(); if (!c) return;
  const r = $('tinBtn').getBoundingClientRect(), items = []; let g0 = null;
  for (const [k, d] of Object.entries(P.TRANS_IN)) {
    if (g0 && d.group !== g0) items.push({ sep: true });
    g0 = d.group;
    items.push({ label: d.label, checked: () => c.trans.in === k, run: () => { c.trans.in = k; warnTwo(c); commit(); } });
  }
  popupMenu(r.left, r.bottom + 4, items);
});
$('tshapeSeg').innerHTML = Object.entries(P.TRANS_SHAPES).map(([k, n]) => `<button class="chip" type="button" data-tshape="${k}">${n}</button>`).join('');
$('tshapeSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-tshape]'), c = selClip(); if (b && c) { c.trans.shape = b.dataset.tshape; commit(); } });


/* ---------- formato do projeto ---------- */
$('fmtList').innerHTML = Object.entries(P.FORMATS).map(([k, f]) => `<button class="dd__opt" type="button" role="option" data-fmt="${k}">${f.name}</button>`).join('');
function setFormat(k, save = true) { const f = P.FORMATS[k]; Object.assign(p, { format: k, w: f.w, h: f.h }); $('fmtLabel').textContent = k; if (save) commit(); else renderAll(); }
const fmtOpen = (on) => { $('fmtList').hidden = !on; $('fmtBtn').setAttribute('aria-expanded', String(on)); };
$('fmtBtn').addEventListener('click', () => fmtOpen($('fmtList').hidden));
$('fmtList').addEventListener('click', (e) => { const b = e.target.closest('[data-fmt]'); if (b) { fmtOpen(false); setFormat(b.dataset.fmt); } });
addEventListener('pointerdown', (e) => { if (!$('fmtList').hidden && !e.target.closest('#fmt')) fmtOpen(false); });

/* ---------- elementos de mídia dos clipes ---------- */
function elOf(c) {
  if (c.kind !== 'video' && c.kind !== 'audio') return null;   /* foto, título e gerador não têm som */
  const key = `${c.id}:${c.media}`;   /* depois de desfazer, um id pode voltar com outra mídia */
  let el = els.get(key);
  /* exportando, o vídeo é o original (4K); na prévia, a versão leve quando existe: troca o elemento se precisar */
  if (el) { const quer = !st.rec && !!media.get(c.media)?.proxy; if (!!el.usaProxy !== quer) { dropEl(key, el); el = null; } }
  if (!el) {
    const m = media.get(c.media); if (!m) return null;
    el = document.createElement(c.kind); el.preload = 'auto'; el.playsInline = true; el.usaProxy = !st.rec && !!m.proxy; el.src = el.usaProxy ? m.proxy : m.url; el.crossOrigin = 'anonymous';   /* a prévia toca a versão leve (proxy) do 4K; a exportação, o original */
    el.addEventListener('seeked', () => { st.dirty = true; el.waiting = false; }); el.addEventListener('loadeddata', () => { st.dirty = true; });
    /* "parei esperando dados": o aviso oficial do vídeo de que travou (o readyState sozinho oscila no meio da
       reprodução normal num computador ocupado, e o relógio parava e voltava: a reprodução engasgava) */
    el.addEventListener('waiting', () => { el.waiting = true; });
    for (const ev of ['playing', 'canplay', 'pause']) el.addEventListener(ev, () => { el.waiting = false; });
    const node = actx.createMediaElementSource(el), gain = actx.createGain();
    node.connect(gain); el.gainNode = gain;
    els.set(key, el);
  }
  if (el.trackId !== c.track) {   /* o clipe mudou de faixa: o som vai para o canal dela */
    if (el.trackId) el.gainNode.disconnect();
    el.gainNode.connect(mix.strip(c.track).input); el.trackId = c.track;
  }
  return el;
}
const srcOf = (c) => {
  if (c.kind === 'image') return media.get(c.media)?.bmp || null;
  const el = elOf(c); if (!el || el.readyState < 2) return null;
  if (c.kind === 'video' && c.boom) { const f = boomSrc(c); if (f) return f; }   /* vai e volta: dos quadros guardados */
  return c.kind === 'video' && c.smooth && c.speed < 1 && !c.boom ? smoothSrc(el, c) : el;
};
/* ---------- câmera lenta suave (mistura de quadros, como o Frame Blending dos editores profissionais) ----------
   Em velocidade baixa, o mesmo quadro do vídeo fica parado vários quadros da montagem e o movimento anda aos
   trancos. Guardamos os dois últimos quadros que o vídeo mostrou (requestVideoFrameCallback, em até 1280 px) e,
   tocando, desenhamos o anterior com o atual por cima, numa mistura que vai de 0 a 1 até chegar o próximo: o
   movimento passa de um quadro ao outro sem pulo (com um quadro de atraso, imperceptível). Parado, mostra o quadro
   exato. Vale também na exportação, que toca a montagem. */
function smoothSrc(el, c) {
  let sm = el.smooth;
  if (!sm) {
    sm = el.smooth = { a: null, b: null, tb: 0, fd: 1 / 30, at: 0, out: null };
    const onFrame = (_now, meta) => {
      const k = Math.min(1, 1280 / Math.max(el.videoWidth || 1, el.videoHeight || 1)), w = Math.max(1, Math.round(el.videoWidth * k)), h = Math.max(1, Math.round(el.videoHeight * k));
      const cv = sm.a && sm.a.width === w && sm.a.height === h ? sm.a : new OffscreenCanvas(w, h);   /* reaproveita o mais velho */
      cv.getContext('2d').drawImage(el, 0, 0, w, h);
      if (sm.b) { const d = meta.mediaTime - sm.tb; if (d > 0.004 && d < 0.2) sm.fd = sm.fd * 0.8 + d * 0.2; }   /* duração de um quadro do arquivo */
      sm.a = sm.b; sm.b = cv; sm.tb = meta.mediaTime; sm.at = performance.now();
      el.requestVideoFrameCallback(onFrame);
    };
    el.requestVideoFrameCallback(onFrame);
  }
  if (!st.playing || !sm.a || !sm.b || sm.a.width !== sm.b.width) return el;
  /* o relógio da montagem anda a cada quadro (o currentTime do vídeo atualiza aos saltos) */
  const k = Math.max(0, Math.min(1, (mediaTime(c, st.t) - sm.tb) / sm.fd));
  const fl = flowOf(); if (fl) try { return fl.interp(sm.a, sm.b, k, `${c.id}:${sm.tb}`); } catch (e) { fluxo = false; }   /* fluxo óptico: o quadro do meio, de verdade */
  const out = sm.out && sm.out.width === sm.b.width && sm.out.height === sm.b.height ? sm.out : (sm.out = new OffscreenCanvas(sm.b.width, sm.b.height));
  const x = out.getContext('2d');
  x.globalAlpha = 1; x.drawImage(sm.a, 0, 0);
  x.globalAlpha = k; x.drawImage(sm.b, 0, 0); x.globalAlpha = 1;
  return out;
}
/* o fluxo óptico (fluxo.js), criado na primeira câmera lenta; sem WebGL2 com float, fica a mistura de quadros */
let fluxo;
function flowOf() { if (fluxo === undefined) { try { fluxo = new Fluxo(); } catch (e) { fluxo = false; } } return fluxo || null; }
/* prepara o fluxo antes de tocar (compilar os shaders na placa de vídeo dava uma travadinha na 1ª câmera lenta) */
function warmFlow() {
  if (fluxo !== undefined || !p.clips.some((c) => c.kind === 'video' && c.smooth && c.speed < 1)) return;
  setTimeout(() => { const f = flowOf(); if (!f) return; try { const a = new OffscreenCanvas(64, 36); a.getContext('2d').fillRect(0, 0, 8, 8); f.interp(a, a, 0.5, 'aquecer'); f.key = null; } catch (e) { /* segue sem */ } }, 300);
}
const mediaTime = (c, t) => {
  let u = (t - c.start) * c.speed;   /* segundos do arquivo andados desde o começo do clipe */
  if (c.boom) { const seg = Math.max(1e-3, c.out - c.in), ph = ((u % (2 * seg)) + 2 * seg) % (2 * seg); u = ph < seg ? ph : 2 * seg - ph; }   /* vai e volta */
  return Math.max(0, Math.min((media.get(c.media)?.duration || 0) - 0.04, c.in + u));
};
/* ---------- vai e volta (como o Boomerang): o trecho toca indo e voltando, liso nos dois sentidos ----------
   O player do Chromium não toca de trás para frente; então os quadros do trecho ficam guardados (até 640 px e 150
   quadros, decodificados uma vez pelo FrameReader) e a prévia desenha deles. A exportação usa o quadro exato do
   arquivo. Sem som: áudio de trás para frente não faz sentido (como no Boomerang) */
const boomCache = new Map();
const boomKey = (c) => `${c.media}|${c.in.toFixed(3)}|${c.out.toFixed(3)}`;
function boomSrc(c) {
  const key = boomKey(c); let e = boomCache.get(key);
  if (!e) { e = { times: [], frames: [], ready: false }; boomCache.set(key, e); buildBoom(c, key, e); }
  if (!e.ready || !e.frames.length) return null;
  const mt = mediaTime(c, st.t), ts = e.times;
  let lo = 0, hi = ts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ts[m] <= mt + 1e-4) lo = m; else hi = m - 1; }
  return e.frames[lo];
}
async function buildBoom(c, key, e) {
  const m = media.get(c.media); if (!m) return;
  for (const [k, x] of boomCache) if (k !== key && !p.clips.some((o) => o.boom && boomKey(o) === k)) { boomCache.delete(k); x.dead = true; }   /* trechos que ninguém usa saem da memória */
  const rd = await FrameReader.open(m.url).catch(() => null);
  let times = [];
  if (rd) { const ix = rd.ix; for (let i = 0; i < ix.n; i++) { const tt = ix.pts[ix.order[i]] / ix.scale; if (tt >= c.in - 1e-3 && tt <= c.out + 1e-3) times.push(tt); } }
  else for (let tt = c.in; tt <= c.out + 1e-6; tt += 1 / 30) times.push(tt);
  if (times.length > 150) { const k = times.length / 150; times = Array.from({ length: 150 }, (_, i) => times[Math.floor(i * k)]); }
  const k = Math.min(1, 640 / Math.max(m.w || 640, m.h || 360)), w = Math.max(2, Math.round((m.w || 640) * k)), h = Math.max(2, Math.round((m.h || 360) * k));
  let vid = null;
  if (!rd) { vid = document.createElement('video'); vid.muted = true; vid.src = m.url; await new Promise((ok) => { vid.onloadeddata = ok; vid.onerror = ok; }); }
  for (const tt of times) {
    if (e.dead) break;
    let src;
    if (rd) src = await rd.at(tt).catch(() => null);
    else { vid.currentTime = tt; await new Promise((ok) => { vid.onseeked = ok; setTimeout(ok, 1500); }); src = vid; }
    if (!src) continue;
    const cv = new OffscreenCanvas(w, h); cv.getContext('2d').drawImage(src, 0, 0, w, h);
    e.times.push(tt); e.frames.push(cv);
  }
  rd?.close(); if (vid) { vid.removeAttribute('src'); vid.load(); }
  e.ready = true; st.dirty = true;
}
/* o clipe está "vivo" no tempo t (tocando, ou servindo de fundo para o dissolver do próximo) */
function live(c, t) {
  if (t >= c.start && t < P.clipEnd(c)) return true;
  const next = P.onTrack(p, c.track).find((o) => Math.abs(o.start - P.clipEnd(c)) < 1e-3);
  return !!next && !!P.TRANS_IN[next.trans.in]?.two && t >= next.start && t < next.start + next.trans.inDur;
}
/* até quando o clipe toca (passa do fim quando o próximo entra dissolvendo por cima dele) */
function liveEnd(c) {
  const e = P.clipEnd(c), next = P.onTrack(p, c.track).find((o) => Math.abs(o.start - e) < 1e-3);
  return next && P.TRANS_IN[next.trans.in]?.two ? next.start + next.trans.inDur : e;
}
/* o volume do clipe k segundos depois do começo: quadros-chave, entrada e saída (o mesmo no preview e na exportação) */
function clipGain(c, k) {
  const d = P.clipDur(c);
  let g = P.valAt(c, 'vol', k);
  if (c.trans.in !== 'nenhuma' && k >= 0 && k < c.trans.inDur) g *= k / c.trans.inDur;
  if (c.trans.fadeOut > 0 && d - k < c.trans.fadeOut) g *= Math.max(0, (d - k) / c.trans.fadeOut);
  return Math.max(0, g);
}

/* ---------- proxies: a versão leve dos vídeos grandes (como no Premiere e no DaVinci) ----------
   Vídeo acima de 1920 px (4K, 2,7K…) ganha uma cópia em 1280 px, 30 quadros por segundo, com o som, feita no próprio
   computador (FrameReader decodifica, encodeMp4 grava em H.264). A prévia toca a cópia, que pula e decodifica leve:
   nada de travar ao clicar na régua. A exportação continua usando o arquivo original, em 4K. As cópias ficam no
   IndexedDB "safelayer-proxies" (por mídia), uma vez só; uma de cada vez, em segundo plano */
/* PROXY_V: versão do formato da versão leve (mudou: as antigas são refeitas). 2: quadro-chave a cada 1/3 s, para o
   pulo do clique sair em poucos quadros (com um a cada 2 s, cada pulo decodificava até 60 quadros) */
const PROXY_MIN = 1920, PROXY_W = 1280, PROXY_V = 2, proxyKey = (m) => `${m.id}:${PROXY_V}`;
const proxyDb = new Promise((ok) => { const r = indexedDB.open('safelayer-proxies', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
/* todo vídeo ganha a versão leve: o 4K fica com 1280 px, o menor mantém o tamanho; os quadros-chave próximos deixam
   todo pulo rápido (vídeo de celular e do WhatsApp costuma ter um quadro-chave a cada vários segundos) */
const precisaProxy = (m) => m?.kind === 'video' && m.w > 0 && m.h > 0;
async function proxyLoad(m) {
  if (!precisaProxy(m) || m.proxy) return !!m?.proxy;
  const d = await proxyDb; if (!d) return false;
  const b = await new Promise((ok) => { const q = d.transaction('p').objectStore('p').get(proxyKey(m)); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); });
  if (b) { m.proxy = URL.createObjectURL(b); return true; }
  return false;
}
const proxyFila = []; let proxyRodando = false, proxyAvisou = false;
function proxyAsk(m) { if (precisaProxy(m) && !m.proxy && !proxyFila.includes(m)) { proxyFila.push(m); proxyRun(); } }
async function proxyRun() {
  if (proxyRodando) return; proxyRodando = true;
  try {
    while (proxyFila.length) {
      const m = proxyFila.shift(); if (m.proxy || !media.has(m.id)) continue;
      if (!proxyAvisou && Math.max(m.w, m.h) > PROXY_MIN) { proxyAvisou = true; notice({ title: 'Preparando a versão leve dos vídeos 4K', text: 'Em segundo plano: a prévia vai tocar e pular sem travar. A exportação continua em 4K', timeout: 6000 }); }
      const blob = await makeProxy(m).catch((e) => { console.warn('proxy:', e); return null; });
      if (!blob) continue;
      const d = await proxyDb; if (d) { const os = d.transaction('p', 'readwrite').objectStore('p'); os.put(blob, proxyKey(m)); os.delete(m.id); }   /* a antiga (sem versão) sai */
      m.proxy = URL.createObjectURL(blob);
      for (const [k, el] of [...els]) if (k.endsWith(`:${m.id}`)) dropEl(k, el);   /* os vídeos abertos voltam já com a versão leve */
      st.dirty = true;
    }
  } finally { proxyRodando = false; }
}
async function makeProxy(m) {
  const rd = await FrameReader.open(m.url); if (!rd) return null;   /* formato que o decodificador não lê: fica sem proxy */
  try {
    const k = Math.min(1, PROXY_W / Math.max(m.w, m.h)), w = Math.round(m.w * k / 2) * 2, h = Math.round(m.h * k / 2) * 2;
    const fps = rd.ix?.n / (m.duration || 1) > 40 ? 60 : 30;   /* vídeo de 60 quadros continua liso na prévia */
    const frames = Math.max(1, Math.floor((m.duration || 0) * fps));
    if (!(await canEncodeMp4(w, h, fps))) return null;
    let audio = null;
    if (!m.noAudio) {   /* o som vai junto: a prévia toca o som do próprio vídeo */
      const buf = await fetch(m.url).then((r) => r.arrayBuffer()).then((ab) => actx.decodeAudioData(ab)).catch(() => null);
      if (buf && (await canEncodeAac(buf.sampleRate, Math.min(2, buf.numberOfChannels)))) audio = { sampleRate: buf.sampleRate, data: Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, i) => buf.getChannelData(i)) };
      else if (buf) return null;   /* sem como gravar o som: melhor ficar com o original */
    }
    const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d');
    return await encodeMp4({ w, h, fps, frames, audio, bitrate: Math.max(1.5e6, 5e6 * (w * h) / (1280 * 720)) * fps / 30, gop: fps / 3, cancelled: () => !media.has(m.id), draw: async (i) => { g.drawImage(await rd.at(i / fps), 0, 0, w, h); return cv; } });
  } finally { rd.close(); }
}
/* sincroniza cada mídia com o tempo da montagem: toca, pausa, salta, volume (com fades) */
/* libera o vídeo (ou áudio) de um clipe: o decodificador e o buffer voltam para o sistema */
function dropEl(k, el) { el.pause(); el.removeAttribute('src'); el.load(); el.gainNode.disconnect(); els.delete(k); }
/* só os clipes perto do cursor têm vídeo aberto: cada <video> 4K segura um decodificador da placa de vídeo, e abrir
   um por clipe do projeto inteiro esgotava os decodificadores (os vídeos paravam de aparecer e tudo travava, até a
   música). Abre 3 s antes de o clipe entrar (a troca sai sem pulo) e solta quando o cursor está a mais de 10 s dele */
const NEAR = 3, FAR = 10;
/* manda o vídeo para mt e guarda o motivo: um clique novo da pessoa pode interromper o pulo antigo */
function goTo(el, mt) { el.currentTime = mt; el.alvo = mt; el.jumpSeq = st.jumpSeq || 0; }
/* o vídeo ainda está pulando para um lugar velho, e a pessoa já pediu outro: vale interromper */
const staleSeek = (el, mt) => el.seeking && el.jumpSeq !== (st.jumpSeq || 0) && Math.abs((el.alvo ?? el.currentTime) - mt) > 0.5;
function syncMedia(t) {
  const byKey = new Map(p.clips.map((c) => [`${c.id}:${c.media}`, c]));
  for (const [k, el] of els) {
    const c = byKey.get(k);
    if (!c || t < c.start - FAR || t > liveEnd(c) + FAR) dropEl(k, el);   /* excluído ou longe do cursor */
  }
  for (const c of p.clips) {
    if (c.kind !== 'video' && c.kind !== 'audio') continue;
    if (!els.has(`${c.id}:${c.media}`) && (t < c.start - NEAR || t > liveEnd(c))) continue;   /* longe: nem abre */
    const el = elOf(c); if (!el) continue;
    if (!live(c, t) || c.off) {   /* mudo e solo ficam no mixer; clipe desativado fica quieto */
      if (!el.paused) el.pause(); el.gainNode.gain.value = 0;
      /* o próximo clipe já espera no quadro de entrada: na troca ele só começa a tocar. Pular na hora em que entrava
         fazia o relógio esperar o vídeo (a prévia congelava e a música dava um tranco, uma vez por clipe) */
      if (!c.off && t < c.start && !el.seeking && performance.now() - (st.jump || 0) > 800) { const m0 = mediaTime(c, c.start); if (Math.abs(el.currentTime - m0) > 0.5 / p.fps) goTo(el, m0); }   /* logo depois de um clique, o decodificador fica para o pulo pedido */
      continue;
    }
    const mt = mediaTime(c, t);
    if (c.boom) {   /* vai e volta: sem som; o player só mostra o quadro enquanto os quadros guardados não ficam prontos */
      el.gainNode.gain.value = 0; if (!el.paused) el.pause();
      if (c.kind === 'video' && !boomCache.get(boomKey(c))?.ready && !el.seeking && Math.abs(el.currentTime - mt) > 0.5 / p.fps) el.currentTime = mt;
      continue;
    }
    el.gainNode.gain.value = clipGain(c, t - c.start);
    el.playbackRate = c.speed * Math.min(4, Math.abs(st.rate || 1));
    /* sem trecho: a transição pede o clipe além do fim do arquivo. Segura o último quadro, parado (como os editores
       profissionais). Tocar ali fazia o vídeo terminar, parar, pular de volta e tocar de novo a cada quadro, e o
       decodificador engasgava: a prévia e a música travavam durante a transição */
    const dur = media.get(c.media)?.duration || 0, beyond = dur > 0 && c.in + (t - c.start) * c.speed >= dur - 0.05;
    if (beyond) { el.waiting = false; if (!el.paused) el.pause(); if (!el.seeking && Math.abs(el.currentTime - mt) > 0.5 / p.fps) el.currentTime = mt; continue; }
    if (st.playing && !(st.rate < 0)) {   /* para trás o vídeo não toca: só salta de quadro em quadro */
      /* nunca pula em cima de um pulo que ainda não terminou: com vídeo que demora para pular (quadros-chave
         espaçados, máquina lenta), cada pulo atrasava e pedia outro, sem fim, e o preview ficava preto e mudo */
      if (el.paused) { if ((!el.seeking && Math.abs(el.currentTime - mt) > (st.t - st.playFrom > 0.2 ? 0.12 : 0.5 / p.fps)) || staleSeek(el, mt)) goTo(el, mt); el.play().catch(() => {}); }   /* entrando no meio do play: perto o bastante, só toca (sem pulo) */
      else if ((!el.seeking && Math.abs(el.currentTime - mt) > 0.25) || staleSeek(el, mt)) goTo(el, mt);
    } else {
      if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - mt) > 0.5 / p.fps) el.currentTime = mt;
    }
  }
}

/* ---------- reprodução ---------- */
/* trecho que toca: entrada → saída (no laço ou na exportação do trecho), senão tudo */
const playEnd = () => (st.rec?.range ? st.rec.range.out : st.loop && p.range ? p.range.out : P.projectDur(p));
const playStart = () => (st.rec?.range ? st.rec.range.in : st.loop && p.range ? p.range.in : 0);
function play(on) {
  if (on && !p.clips.length) return;
  if (on && (st.t >= playEnd() - 1 / p.fps || (st.loop && p.range && st.t < p.range.in))) st.t = playStart();
  if (on && !st.playing) st.playFrom = st.t;   /* Tocar de novo e Parar e voltar */
  st.playing = on; st.last = performance.now(); actx.resume();
  if (!on) st.rate = 1;
  if (!on) {   /* pausou: o cursor para no quadro que o vídeo está mostrando, sem saltar (o salto apagava a imagem por um instante: a piscada) */
    const c = p.clips.find((x) => x.kind === 'video' && !x.off && st.t >= x.start && st.t < P.clipEnd(x) && els.get(`${x.id}:${x.media}`) && !els.get(`${x.id}:${x.media}`).paused);
    const el = c && els.get(`${c.id}:${c.media}`);
    if (el) { const t = c.start + (el.currentTime - c.in) / c.speed; if (Math.abs(t - st.t) < 0.3) st.t = t; }
  }
  $('playBtn').setAttribute('aria-pressed', String(on)); $('playBtn').textContent = on ? 'Pausar' : 'Tocar';
  if (!on) syncMedia(st.t);
  st.dirty = true;
}
/* o cursor anda livre, também depois do último clipe (como nos editores profissionais): a linha do tempo cresce junto e
   rola até ele quando sai da tela. follow: rolar até o cursor (as setas e os botões); o arrasto rola pela borda */
const NAV_MAX = 24 * 3600;
function seek(t, follow = true) {
  st.jump = performance.now(); st.jumpSeq = (st.jumpSeq || 0) + 1;   /* um pulo pedido pela pessoa (clique na régua, atalhos) */
  st.t = Math.max(0, Math.min(NAV_MAX, t)); syncMedia(st.t); st.dirty = true; if (selClip()) kfRefresh();
  tlRoom(); if (follow && !st.playing) showPlayhead();
}
/* largura da linha do tempo: o que estiver mais longe (fim do projeto ou cursor) e mais 60 s de folga */
function tlRoom(render = false) {
  const sc = $('tlScroll'), w = Math.max(sc.clientWidth, (Math.max(P.projectDur(p), st.t, st.viewEnd || 0) + 60) * st.pps);
  if (!(Math.abs(parseFloat($('tlInner').style.width) - w) <= 1)) {   /* sem largura ainda (NaN) também conta como mudou */ $('tlInner').style.width = `${w}px`; if (!render) drawRuler(w); }   /* cresceu fora do redesenho: a régua acompanha */
  return w;
}
/* rolar até perto do fim: a linha do tempo cresce mais um pouco (o fundo e a régua nunca acabam) */
$('tlScroll').addEventListener('scroll', () => {
  const sc = $('tlScroll');
  if (sc.scrollLeft + sc.clientWidth > sc.scrollWidth - 120) { st.viewEnd = (sc.scrollLeft + sc.clientWidth) / st.pps; tlRoom(); }
}, { passive: true });
function showPlayhead() {
  const sc = $('tlScroll'), x = st.t * st.pps, m = 40;
  if (x > sc.scrollLeft + sc.clientWidth - m) sc.scrollLeft = x - sc.clientWidth + m * 3;
  else if (x < sc.scrollLeft + m) sc.scrollLeft = Math.max(0, x - m * 3);
}
$('playBtn').addEventListener('click', () => play(!st.playing));
$('toStart').addEventListener('click', () => seek(0));
$('toEnd').addEventListener('click', () => seek(P.projectDur(p)));
$('stepBack').addEventListener('click', () => { play(false); seek(st.t - 1 / p.fps); });
$('stepFwd').addEventListener('click', () => { play(false); seek(st.t + 1 / p.fps); });

/* ---------- preview solto: a montagem numa janela própria do sistema (preview.html) ----------
   A janela abre no tamanho do formato do projeto (deitada no 16:9, em pé no 9:16) e segue a proporção dele. Ela fica
   no mesmo processo (window.open): a cada quadro novo, o editor copia o canvas da montagem para o dela. No lugar do
   preview fica um aviso; fechar a janela (ou Trazer de volta) devolve o preview */
const pop = { win: null, cv: null, drawn: -1 };
function popOpen() {
  if (pop.win && !pop.win.closed) { pop.win.focus(); return; }
  const r = p.w / p.h, area = 960 * 540, ch = Math.round(Math.sqrt(area / r)), cw = Math.round(ch * r);   /* a mesma área para qualquer formato */
  const w = window.open(`preview.html?w=${cw}&h=${ch + 37}`, 'safelayer-preview');
  if (!w) return;
  pop.win = w; pop.cv = null; pop.drawn = -1;
  w.aspect = r; w.title = p.name;
  $('popped').hidden = false; $('comp').style.visibility = 'hidden'; $('popBtn').setAttribute('aria-pressed', 'true');
  announce('Preview numa janela solta');
}
function popClose() { if (pop.win && !pop.win.closed) pop.win.close(); popGone(); }
function popGone() {
  pop.win = null; pop.cv = null;
  $('popped').hidden = true; $('comp').style.visibility = ''; $('popBtn').setAttribute('aria-pressed', 'false'); st.dirty = true;
}
/* copia o quadro para a janela solta (só quando mudou ou a janela mudou de tamanho) */
function popDraw() {
  if (!pop.win) return;
  if (pop.win.closed) { popGone(); return; }
  pop.cv ??= pop.win.document?.getElementById('pv'); const cv = pop.cv; if (!cv) return;
  pop.win.aspect = p.w / p.h; pop.win.title = p.name; pop.win.fmt = [p.w, p.h];
  if (pop.drawn === st.frameNo && !pop.win.dirty) return;
  pop.drawn = st.frameNo; pop.win.dirty = false;
  /* a imagem inteira cabe na janela (qualquer tamanho, também encaixada pelo sistema); o zoom e o arrasto vêm de
     lá (window.view: z = zoom, x/y = deslocamento em pixels do canvas) */
  const v = pop.win.view || { z: 1, x: 0, y: 0 };
  const src = $('comp'), g = cv.getContext('2d', { alpha: false }), k = Math.min(cv.width / src.width, cv.height / src.height) * v.z, w = src.width * k, h = src.height * k;
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.imageSmoothingQuality = 'high'; g.drawImage(src, (cv.width - w) / 2 + v.x, (cv.height - h) / 2 + v.y, w, h);
}
$('popBtn').addEventListener('click', () => (pop.win && !pop.win.closed ? popClose() : popOpen()));
$('popBack').addEventListener('click', popClose);
addEventListener('pagehide', () => { if (pop.win && !pop.win.closed) pop.win.close(); });
function stalledMedia() {
  if (st.rate < 0) return false;
  return p.clips.some((c) => {
    if ((c.kind !== 'video' && c.kind !== 'audio') || c.off || !live(c, st.t)) return false;
    const el = els.get(`${c.id}:${c.media}`);
    return !!el && !el.ended && (el.seeking || (!el.paused && el.waiting) || el.readyState < 2);
  });
}
function frame(now) {
  requestAnimationFrame(frame);
  const dur = P.projectDur(p), end = playEnd();
  if (st.playing) {
    /* o relógio espera a mídia: com um vídeo ou áudio da tela pulando ou carregando, o tempo não anda (como no
       Premiere e no DaVinci); assim ele alcança em vez de ficar sempre atrasado. Mais de 3 s parado: segue mesmo assim */
    const stalled = stalledMedia();
    if (stalled) st.stall = (st.stall || 0) + (now - st.last); else st.stall = 0;
    const maxWait = now - (st.jump || 0) < 2000 ? 600 : 3000;   /* logo depois de um clique: espera pouco e segue (o vídeo alcança tocando) */
    if (!stalled || st.stall > maxWait) st.t += (now - st.last) / 1000 * (st.rate || 1);
    st.last = now;
    if (st.rate < 0 && st.t <= playStart()) { st.t = playStart(); play(false); }   /* para trás: para no começo */
    if (st.t >= end) {
      if (st.rec) { st.t = end; finishRecording(); }
      else if (st.loop) { st.t = playStart(); for (const el of els.values()) el.pause(); }   /* laço: volta e continua */
      else { st.t = end; play(false); }
    }
    syncMedia(st.t); st.dirty = true;
    followPlayhead(); textFollow();
  }
  /* um vídeo da tela ainda sem o quadro pronto (logo depois de tocar, pausar ou saltar): segura a imagem que está
     na tela em vez de desenhar sem ele, que deixava o preview preto por um instante (a piscada) */
  const waiting = p.clips.some((c) => c.kind === 'video' && !c.off && live(c, st.t) && (els.get(`${c.id}:${c.media}`)?.readyState ?? 4) < 2);
  if (st.dirty && waiting) st.held = (st.held || 0) + 1; else st.held = 0;
  if (st.rec?.frames) st.dirty = false;   /* a exportação quadro a quadro é quem desenha agora */
  if (st.dirty && (!waiting || st.held > 180)) { queueMicrotask(() => drawScope(false)); comp.draw(VT.editing ? { ...p, ...st.out, clips: p.clips.filter((c) => c.id !== VT.editing) } : st.out ? { ...p, ...st.out } : p, st.t, srcOf, now / 1000); st.frameNo = (st.frameNo || 0) + 1; st.dirty = !st.playing && [...els.values()].some((e) => e.seeking); }
  else if (waiting && !st.playing) st.dirty = true;   /* desenha assim que o quadro chegar */
  popDraw();
  $('tc').textContent = P.timecode(st.t, p.fps); $('dur').textContent = P.timecode(dur, p.fps);
  $('playhead').style.left = `${st.t * st.pps}px`;
  if (st.side === 'mixer' && st.open) drawMeters(now);
  if (st.open) placeStage();
  if (st.playing && selClip()?.kf && Object.keys(selClip().kf).length && (now | 0) % 6 === 0) kfRefresh();   /* valores animados no inspetor */
  if (st.rec && !st.rec.frames) { const a = playStart(), k = end > a ? (st.t - a) / (end - a) : 0; setBusy(k, `${P.timecode(st.t - a, p.fps)} de ${P.timecode(end - a, p.fps)}, tempo real${st.rec.audioOnly ? ', só áudio' : ', com som'}`, 'Gravando'); }
}
requestAnimationFrame(frame);
/* tocando: a linha do tempo acompanha o cursor */
function followPlayhead() {
  const sc = $('tlScroll'), x = st.t * st.pps;
  if (x > sc.scrollLeft + sc.clientWidth - 60 || x < sc.scrollLeft) sc.scrollLeft = Math.max(0, x - 80);
}

/* ---------- linha do tempo ---------- */
const selClip = () => p.clips.find((c) => c.id === st.sel) || null;
function renderTimeline() {
  const width = tlRoom(true);
  $('heads').replaceChildren(...p.tracks.map((tr) => {
    const txt = P.isTextTrack(p, tr), h = Object.assign(document.createElement('div'), { className: `tl__trackhead tl__trackhead--${tr.kind}${txt ? ' tl__trackhead--text' : ''}` });
    const eye = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
    const lock = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    if (tr.color) h.style.setProperty('--tc', tr.color); else h.style.removeProperty('--tc');
    h.innerHTML = `<button class="th__color" type="button" data-color aria-label="cor da faixa ${tr.id}" data-title="Cor da faixa"></button><span class="th__name" data-title="Duplo clique: renomear">${esc(tr.name || tr.id)}${tr.gain ? `<small>${tr.gain > 0 ? '+' : ''}${Math.round(tr.gain)} dB</small>` : tr.name ? `<small>${tr.id}</small>` : ''}</span>`
      + `<button class="iconbtn" type="button" data-l aria-pressed="${!!tr.locked}" aria-label="travar a faixa ${tr.id}" data-title="Travar: nada nesta faixa mexe">${lock}</button>`
      + (tr.kind === 'video' ? `<button class="iconbtn" type="button" data-h aria-pressed="${tr.hidden}" aria-label="esconder a imagem da faixa ${tr.id}" data-title="Esconder a imagem">${eye}</button>` : '')
      + (!trackSound(tr) ? '' : `<button class="iconbtn" type="button" data-m aria-pressed="${tr.muted}" aria-label="silenciar a faixa ${tr.id}" data-title="Mudo">M</button>`
      + `<button class="iconbtn" type="button" data-s aria-pressed="${tr.solo}" aria-label="solo na faixa ${tr.id}" data-title="Solo: só esta faixa toca">S</button>`)
      + (P.canRemoveTrack(p, tr.id) && !['V1', 'A1'].includes(tr.id) ? `<button class="iconbtn" type="button" data-x aria-label="remover a faixa ${tr.id}" data-title="Remover a faixa (vazia)">×</button>` : '');
    h.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-color')) { pickTrackColor(tr, b); return; }
      if (b.hasAttribute('data-h')) tr.hidden = !tr.hidden;
      else if (b.hasAttribute('data-m')) tr.muted = !tr.muted;
      else if (b.hasAttribute('data-s')) tr.solo = !tr.solo;
      else if (b.hasAttribute('data-x')) P.removeTrack(p, tr.id);
      else if (b.hasAttribute('data-l')) tr.locked = !tr.locked;
      commit();
    });
    h.querySelector('.th__name').addEventListener('dblclick', () => {   /* renomear a faixa */
      const inp = Object.assign(document.createElement('input'), { className: 'th__edit', type: 'text', value: tr.name || tr.id, maxLength: 16 });
      inp.setAttribute('aria-label', `nome da faixa ${tr.id}`);
      const done = (ok) => { if (ok) tr.name = inp.value.trim() === tr.id ? '' : inp.value.trim(); commit(); };
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { e.preventDefault(); inp.value = tr.name || tr.id; inp.blur(); } });
      inp.addEventListener('blur', () => done(true));
      h.querySelector('.th__name').replaceWith(inp); inp.focus(); inp.select();
    });
    return h;
  }));
  $('rows').replaceChildren(...p.tracks.map((tr) => {
    const row = Object.assign(document.createElement('div'), { className: `tl__row tl__row--${tr.kind}${P.isTextTrack(p, tr) ? ' tl__row--text' : ''}${tr.hidden ? ' is-hidden' : ''}${tr.muted ? ' is-muted' : ''}${tr.locked ? ' is-locked' : ''}` });
    row.dataset.track = tr.id; row.style.setProperty('--pps', st.pps);
    for (const c of P.onTrack(p, tr.id)) row.append(clipEl(c));
    return row;
  }));
  drawRuler(width);
  $('tlInner').style.setProperty('--tlh', `${$('rows').offsetHeight + 26}px`);   /* a altura das faixas: as linhas dos marcadores param na última */
  /* marcadores (clique vai até ele; duplo clique troca a cor; botão direito apaga) e o trecho de entrada/saída */
  $('tlInner').querySelectorAll('.tl__marker, .tl__range, .tl__rh').forEach((x) => x.remove());
  if (p.range) { const r = Object.assign(document.createElement('div'), { className: 'tl__range' }); r.style.left = `${p.range.in * st.pps}px`; r.style.width = `${(p.range.out - p.range.in) * st.pps}px`; $('tlInner').append(r); }
  if (p.range) for (const side of ['in', 'out']) {   /* alças do trecho na régua: arraste para escolher onde o laço começa e termina */
    const h = Object.assign(document.createElement('div'), { className: `tl__rh tl__rh--${side}${st.loop ? ' is-loop' : ''}` });
    h.style.left = `${p.range[side] * st.pps}px`; h.dataset.title = side === 'in' ? 'Começo do trecho (laço e exportação), arraste' : 'Fim do trecho (laço e exportação), arraste';
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
      const band = $('tlInner').querySelector('.tl__range'), tol = st.snap ? 8 / st.pps : 0;
      const mv = (ev) => {
        let t = P.snapFrame(p, P.snap(p, Math.max(0, timeAtX(ev.clientX)), tol, { playhead: st.t }));
        if (side === 'in') t = Math.min(t, p.range.out - 1 / p.fps); else t = Math.max(t, p.range.in + 1 / p.fps);
        p.range[side] = t; h.style.left = `${t * st.pps}px`;
        if (band) { band.style.left = `${p.range.in * st.pps}px`; band.style.width = `${(p.range.out - p.range.in) * st.pps}px`; }
      };
      const up = () => { h.removeEventListener('pointermove', mv); commit(); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up, { once: true }); h.addEventListener('pointercancel', up, { once: true });
    });
    $('tlInner').append(h);
  }
  for (const m of p.markers) {
    const el = Object.assign(document.createElement('div'), { className: 'tl__marker' });
    el.style.left = `${m.t * st.pps}px`; el.style.background = m.color; el.style.color = m.color;
    el.classList.toggle('has-note', !!m.note);
    if (m.name) el.append(Object.assign(document.createElement('span'), { className: 'tl__mname', textContent: m.name }));
    el.addEventListener('pointerenter', () => showMarkCard(m, el)); el.addEventListener('pointerleave', hideMarkCard);
    /* clicar vai até o marcador; arrastar muda ele de lugar (com ímã nas pontas dos clipes e no cursor; Shift solta) */
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation(); play(false); hideMarkCard();
      const x0 = e.clientX, t0 = m.t; let moved = false;
      el.setPointerCapture(e.pointerId);
      const mv = (ev) => {
        if (!moved && Math.abs(ev.clientX - x0) < 3) return;
        moved = true; el.classList.add('is-drag');
        const tol = st.snap && !ev.shiftKey ? 8 / st.pps : 0;
        m.t = P.snapFrame(p, Math.max(0, P.snap(p, timeAtX(ev.clientX), tol, { playhead: st.t })));
        el.style.left = `${m.t * st.pps}px`;
      };
      const up = () => {
        el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up);
        if (!moved) { seek(m.t); return; }
        p.markers.sort((a, b) => a.t - b.t);
        if (Math.abs(m.t - t0) > 1e-6) { commit(); announce(`Marcador em ${P.timecode(m.t, p.fps)}`); } else renderTimeline();
      };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
    });
    el.addEventListener('dblclick', (e) => { e.stopPropagation(); openMarker(m); });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); markerMenu(m, e.clientX, e.clientY); });
    $('tlInner').append(el);
  }
  $('playhead').style.left = `${st.t * st.pps}px`;
}
/* fade desenhado em vetor: uma curva suave (sobe devagar, acelera no meio e assenta) do silêncio/preto ao cheio, e a
   parte que ainda está abaixando levemente tingida: o traço fica fino em qualquer tamanho (non-scaling-stroke) */
const FADE_SVG = {
  in: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="fd__area" d="M0 0 L0 100 C38 100 62 0 100 0 Z"/><path class="fd__line" d="M0 100 C38 100 62 0 100 0"/></svg>',
  out: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="fd__area" d="M0 0 C38 0 62 100 100 100 L100 0 Z"/><path class="fd__line" d="M0 0 C38 0 62 100 100 100"/></svg>',
};
/* entrada e saída nunca se cruzam: juntas, cabem no clipe e ainda sobra um vão entre os dois puxadores */
const fadeRoom = (c, other) => Math.max(0, P.clipDur(c) - other - 28 / st.pps);   /* 28 px: os dois puxadores (10 px cada) e um vão de 8 px */
function clipEl(c) {
  const m = media.get(c.media), lost = P.hasMedia(c) && !m, el = Object.assign(document.createElement('div'), { className: `clip clip--${c.kind}${isSel(c) ? ' is-sel' : ''}${c.off ? ' is-off' : ''}${lost ? ' is-missing' : ''}${st.tool === 'blade' ? ' is-blade' : ''}${st.tool === 'unlink' ? ' is-unlink' : ''}` });
  if (lost) { el.dataset.title = 'Mídia não encontrada: o arquivo saiu do app, dois cliques para encontrar'; }
  el.dataset.clip = c.id;
  const tcol = P.trackOf(p, c.track)?.color; if (tcol) el.style.backgroundColor = tcol;   /* a cor da faixa, se escolhida */
  el.style.left = `${c.start * st.pps}px`; el.style.width = `${Math.max(6, P.clipDur(c) * st.pps)}px`;
  if (m?.thumb && c.kind !== 'audio') el.style.backgroundImage = `url(${m.thumb})`;
  el.innerHTML = `${c.trans.in !== 'nenhuma' ? `<span class="clip__tin" style="width:${c.trans.inDur * st.pps}px">${FADE_SVG.in}</span>` : ''}${c.trans.fadeOut ? `<span class="clip__tout" style="width:${c.trans.fadeOut * st.pps}px">${FADE_SVG.out}</span>` : ''}${hasFx(c) ? `<button class="clip__fx" type="button" aria-label="Abrir os efeitos" data-title="${c.fx ? fxLabel(c.fx) : 'Abrir os efeitos'}">FX</button>` : ''}<span class="clip__label"></span><span class="clip__h clip__h--l" data-title="Puxe para aparar o começo. Com Ctrl, muda a velocidade"></span><span class="clip__h clip__h--r" data-title="Puxe para aparar o fim. Com Ctrl, muda a velocidade"></span>`
    /* alças de fade: puxar o canto de cima faz a entrada e a saída */
    + `<span class="clip__fade clip__fade--in" style="left:${c.trans.in !== 'nenhuma' ? c.trans.inDur * st.pps : 0}px" data-title="Clique: fade de entrada. Puxe para mudar a duração"></span>`
    + `<span class="clip__fade clip__fade--out" style="right:${(c.trans.fadeOut || 0) * st.pps}px" data-title="Clique: fade de saída. Puxe para mudar a duração"></span>`;
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!isSel(c)) { st.sel = c.id; st.multi.clear(); renderAll(); } clipMenu(e.clientX, e.clientY); });
  el.querySelector('.clip__label').textContent = `${c.name}${c.speed !== 1 ? `, ${Math.round(c.speed * 100)}%` : ''}${c.boom ? ', vai e volta' : ''}${(c.link || c.detached) && !c.unlinked ? ', vinculado' : ''}`;
  clipFlags(c, el, m);
  if (c.kind === 'title' || c.kind === 'solid') {
    el.insertAdjacentHTML('afterbegin', `<span class="clip__kind">${c.kind === 'title' ? 'T' : '■'}</span>`);
    if (c.kind === 'solid') el.style.background = c.solid.grad ? `linear-gradient(90deg, ${c.solid.color}, ${c.solid.color2})` : c.solid.color;
  }
  if (c.id === st.sel) for (const kt of P.keyTimes(c)) {   /* quadros-chave do clipe escolhido */
    const d = Object.assign(document.createElement('span'), { className: 'clip__key' }); d.style.left = `${(kt - c.start) * st.pps}px`; el.append(d);
  }
  if (c.kind === 'audio' && m?.peaks) {   /* forma de onda do trecho do clipe, do tamanho do volume */
    const w = Math.min(6000, Math.max(6, Math.round(P.clipDur(c) * st.pps))), cv = Object.assign(document.createElement('canvas'), { className: 'clip__wave', width: w, height: 40 });
    cv.style.width = `${w}px`; drawWave(cv, m.peaks, c.in, c.out, 'rgba(210,255,225,.75)', c.kf?.vol?.length ? 1 : c.vol);
    el.prepend(cv); el.classList.add('has-wave');
  }
  if (c.kind === 'audio') el.append(volLine(c, el));
  el.addEventListener('pointerdown', (e) => clipDown(e, c, el));
  return el;
}
/* ---------- linha de volume no clipe de áudio (como nos editores profissionais e no FilmCraft) ----------
   0% embaixo, 100% no meio, 200% em cima. Arrastar sobe ou desce o volume (com quadros-chave, a curva inteira
   anda junto); gruda em 100%; Ctrl+clique na linha põe um quadro-chave ali. Um passo do histórico por arrasto. */
const VOL_MAX = 2;
const volY = (g) => (1 - Math.max(0, Math.min(VOL_MAX, g)) / VOL_MAX) * 100;
const volText = (g) => `${Math.round(g * 100)}%, ${g <= 0.001 ? '−∞' : `${(20 * Math.log10(g)).toFixed(1).replace('.', ',').replace('-', '−')}`} dB`;
function volPoints(c, w) {
  const d = P.clipDur(c);
  if (!c.kf?.vol?.length) { const y = volY(c.vol); return `0,${y} ${w},${y}`; }
  const pts = [];
  for (let px = 0; px <= w; px += 4) pts.push(`${px},${volY(P.valAt(c, 'vol', (px / w) * d))}`);
  pts.push(`${w},${volY(P.valAt(c, 'vol', d))}`);
  return pts.join(' ');
}
function volLine(c, el) {
  const w = Math.max(6, P.clipDur(c) * st.pps), NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'clip__vol'); svg.setAttribute('viewBox', `0 0 ${w} 100`); svg.setAttribute('preserveAspectRatio', 'none'); svg.style.width = `${w}px`;
  const draw = () => {
    const pts = volPoints(c, w);
    svg.innerHTML = `<polyline class="vl" points="${pts}"/><polyline class="hit" points="${pts}"/>`
      + (c.kf?.vol || []).map((k) => `<circle cx="${(k.t / P.clipDur(c)) * w}" cy="${volY(k.v)}" r="2.6"/>`).join('');
    svg.querySelector('.hit').addEventListener('pointerdown', down);
  };
  const down = (e) => {
    if (e.button !== 0 || e.altKey || P.trackOf(p, c.track)?.locked) return;   /* Alt: o clique vai para o clipe (deslizar) */
    e.stopPropagation(); e.preventDefault(); play(false);
    const r = svg.getBoundingClientRect(), tc = Math.max(0, Math.min(P.clipDur(c), ((e.clientX - r.left) / r.width) * P.clipDur(c)));
    if (!isSel(c)) { st.sel = c.id; st.multi.clear(); markSel(); renderInspector(); }
    if (e.ctrlKey || e.metaKey) { P.setKey(p, c, 'vol', P.snapFrame(p, tc), P.valAt(c, 'vol', tc)); commit(); return; }   /* quadro-chave na linha */
    const g0 = P.valAt(c, 'vol', tc), keys0 = (c.kf?.vol || []).map((k) => k.v), tip = Object.assign(document.createElement('div'), { className: 'voltip' });
    document.body.append(tip);
    const at = (ev) => { tip.style.left = `${ev.clientX + 14}px`; tip.style.top = `${ev.clientY - 30}px`; };
    let moved = false;
    const move = (ev) => {
      moved = true;
      let g = (1 - (ev.clientY - r.top) / r.height) * VOL_MAX;
      g = Math.max(0, Math.min(VOL_MAX, g)); if (!ev.shiftKey && Math.abs(g - 1) < 0.04) g = 1;   /* gruda em 100% (Shift solta) */
      if (c.kf?.vol?.length) { const k = g0 > 0.001 ? g / g0 : 0; c.kf.vol.forEach((key, i) => { key.v = Math.max(0, Math.min(VOL_MAX, (keys0[i] || g0) * k || g)); }); }
      else c.vol = g;
      draw();
      const cv = el.querySelector('.clip__wave'), m = media.get(c.media);
      if (cv && m?.peaks && !c.kf?.vol?.length) drawWave(cv, m.peaks, c.in, c.out, 'rgba(210,255,225,.75)', c.vol);
      tip.textContent = volText(c.kf?.vol?.length ? P.valAt(c, 'vol', tc) : c.vol); at(ev);
      st.dirty = true; syncMedia(st.t);
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); tip.remove(); if (moved) commit(); };
    tip.textContent = volText(g0); at(e);
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  };
  draw();
  svg.dataset.title = 'Volume: arraste para cima ou para baixo, Ctrl+clique põe um quadro-chave';
  return svg;
}

/* régua: marcas que se espaçam conforme o zoom, com timecode */
function drawRuler(width) {
  const cv = $('ruler'), dpr = devicePixelRatio || 1, h = 26;
  cv.width = Math.round(width * dpr); cv.height = h * dpr; cv.style.width = `${width}px`;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, width, h);
  const step = [1 / p.fps, 0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * st.pps >= 70) || 300;
  x.font = '500 10.5px Inter, system-ui'; x.fillStyle = '#8e8e93'; x.strokeStyle = 'rgba(255,255,255,.18)';
  for (let t = 0; t * st.pps <= width; t += step) {
    const px = Math.round(t * st.pps) + 0.5;
    x.beginPath(); x.moveTo(px, h - 9); x.lineTo(px, h); x.stroke();
    x.fillText(step < 1 ? P.timecode(t, p.fps).slice(3) : P.timecode(t, p.fps).slice(3, 8), px + 4, 12);
    for (let k = 1; k < 4; k++) { const sx = Math.round((t + step * k / 4) * st.pps) + 0.5; x.beginPath(); x.moveTo(sx, h - 4); x.lineTo(sx, h); x.stroke(); }
  }
}
/* clicar/arrastar na régua ou no vazio das faixas: leva o cursor */
/* clique simples no vazio: o cursor vai até ali (com ímã) */
function scrubAt(x) { let t = timeAtX(x); if (st.snap) t = P.snap(p, t, 6 / st.pps); seek(P.snapFrame(p, t)); }
function scrub(e) {
  if (e.button !== 0) return;
  play(false); hideTip();
  let last = e, raf = 0;
  const go = (ev) => { last = ev; let t = timeAtX(ev.clientX); if (st.snap && !ev.shiftKey) t = P.snap(p, t, 6 / st.pps); seek(P.snapFrame(p, t), false); };
  /* perto da borda (ou fora dela), a linha do tempo rola sozinha e o cursor vai junto, mais rápido quanto mais longe */
  const edge = () => {
    const sc = $('tlScroll'), r = sc.getBoundingClientRect(), z = 48, x = last.clientX;
    const v = x > r.right - z ? (x - (r.right - z)) / z : x < r.left + z ? -((r.left + z) - x) / z : 0;
    if (v) { sc.scrollLeft = Math.max(0, sc.scrollLeft + Math.sign(v) * Math.min(3, Math.abs(v)) * 14); go(last); }
    raf = requestAnimationFrame(edge);
  };
  go(e); raf = requestAnimationFrame(edge);
  const up = () => { cancelAnimationFrame(raf); removeEventListener('pointermove', go); removeEventListener('pointerup', up); };
  addEventListener('pointermove', go); addEventListener('pointerup', up);
}
$('ruler').addEventListener('pointerdown', scrub);
/* no vazio das faixas: clique tira a seleção e leva o cursor até ali; arrastar desenha um retângulo e escolhe os
   clipes que ele toca (Ctrl ou Shift: soma à seleção que já existe), como nos editores profissionais */
$('rows').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.clip') || e.button !== 0) return;
  if (VT.tool === 'texto') {   /* ferramenta texto: o clique na faixa cria o texto do layout ali */
    const r = rowAt(e.clientX, e.clientY); if (!r) return;
    e.preventDefault(); let t = timeAtX(e.clientX); if (st.snap && !e.shiftKey) t = P.snap(p, t, 8 / st.pps, { playhead: st.t });
    textOnTrack(r.dataset.track, t); return;
  }
  document.querySelectorAll('.tl__marquee, .voltip').forEach((x) => x.remove());   /* restos de um arrasto que se perdeu */
  const add = e.ctrlKey || e.metaKey || e.shiftKey, x0 = e.clientX, y0 = e.clientY, inner = $('tlInner');
  const keep = add ? new Set([...(st.sel ? [st.sel] : []), ...st.multi]) : new Set();
  let box = null;
  /* o ponto de partida fica preso na linha do tempo (não na tela): rolando pela borda, a caixa cresce junto */
  const r0 = inner.getBoundingClientRect(), ax = x0 - r0.left, ay = y0 - r0.top;
  const mv = (ev) => {
    if (!box && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
    if (!box) { box = Object.assign(document.createElement('div'), { className: 'tl__marquee' }); inner.append(box); play(false); }
    const r = inner.getBoundingClientRect(), cx = ev.clientX - r.left, cy = ev.clientY - r.top;
    const lc = Math.min(ax, cx), tc = Math.min(ay, cy), W = Math.abs(cx - ax), H = Math.abs(cy - ay), L = r.left + lc, T = r.top + tc;
    Object.assign(box.style, { left: `${lc}px`, top: `${tc}px`, width: `${W}px`, height: `${H}px` });
    const hit = new Set(keep);
    for (const ce of document.querySelectorAll('.clip')) {
      const b = ce.getBoundingClientRect();
      if (b.right > L && b.left < L + W && b.bottom > T && b.top < T + H && !P.trackOf(p, ce.closest('[data-track]')?.dataset.track)?.locked) hit.add(ce.dataset.clip);
    }
    const ids = [...hit]; st.sel = ids[0] || null; st.multi = new Set(ids.slice(1)); markSel();
  };
  const edge = edgeScroll((ev) => { if (box) mv(ev); }), mvF = (ev) => { edge.feed(ev); mv(ev); };   /* na borda, a linha do tempo corre junto */
  const up = () => {
    edge.stop(); removeEventListener('pointermove', mvF); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (box) { box.remove(); renderInspector(); const n = (st.sel ? 1 : 0) + st.multi.size; announce(n ? `${n} clipe(s) escolhido(s)` : 'Nada escolhido'); return; }
    if (!add) { st.sel = null; st.multi.clear(); renderAll(); }
    scrubAt(x0);
  };
  addEventListener('pointermove', mvF); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

/* clipe: lâmina corta; seleção move (inclusive para outra faixa do mesmo tipo) ou apara pelas pontas */
/* o clipe tem algum efeito: efeito, acabamento ou tremido (o selo FX aparece) */
const hasFx = (c) => c.kind !== 'audio' && c.kind !== 'title' && (!!c.fx || !!c.jit || Object.values(c.post || {}).some((v) => v > 0));
/* abre os efeitos do clipe: escolhe o clipe, abre o bloco Efeito no Inspetor e a aba Efeitos da biblioteca */
function openFx(c) { openSec(c, 'fxSec'); }   /* os ajustes do efeito, no Inspetor (a biblioteca de efeitos fica em Visuais) */
/* escolhe o clipe e abre um bloco do Inspetor (Efeito, Transição), rolando até ele com um realce rápido */
function openSec(c, id) {
  if (st.side !== 'insp') setSide('insp');
  st.sel = c.id; renderAll();
  const sec = $(id); if (sec.classList.contains('is-folded')) sec.querySelector('.sec__fold')?.click();
  requestAnimationFrame(() => {
    const top = $('foldAll').closest('.insp__titlerow').getBoundingClientRect().bottom;   /* abaixo do cabeçalho do Inspetor, que fica preso no topo */
    $('insp').scrollBy({ top: sec.getBoundingClientRect().top - top - 8, behavior: 'smooth' }); sec.classList.remove('is-flash'); void sec.offsetWidth; sec.classList.add('is-flash'); });
}
/* Ctrl + puxar a ponta do clipe: muda a velocidade em vez de aparar (o Rate Stretch dos editores profissionais).
   O trecho do arquivo continua o mesmo; puxar para fora deixa mais lento (câmera lenta), para dentro, mais rápido.
   O outro lado fica parado e o áudio vinculado vai junto. Abaixo de 100%, o Suave (fluxo óptico) liga sozinho */
function rateStretch(e, c, left) {
  e.preventDefault(); e.stopPropagation(); play(false);
  st.sel = c.id; st.multi.clear();
  const pr = partner(c), span = c.out - c.in, start0 = c.start, end0 = P.clipEnd(c), smooth0 = !!c.smooth, prOff = pr ? pr.start - c.start : 0;
  const others = P.onTrack(p, c.track, c.id);
  const prevEnd = Math.max(0, ...others.filter((o) => P.clipEnd(o) <= start0 + 1e-4).map((o) => P.clipEnd(o)));
  const nextStart = Math.min(NAV_MAX, ...others.filter((o) => o.start >= end0 - 1e-4).map((o) => o.start));
  const snap0 = JSON.stringify(p.clips), tip = Object.assign(document.createElement('div'), { className: 'voltip' }); document.body.append(tip);
  const mv = (ev) => {
    let t = P.snapFrame(p, timeAtX(ev.clientX));
    const dur0 = left ? end0 - Math.max(t, prevEnd) : Math.min(t, nextStart) - start0;
    const B = c.boom || 1, speed = Math.max(0.1, Math.min(4, span * B / Math.max(1 / p.fps, dur0))), dur = span * B / speed;   /* o vai e volta toca o trecho B vezes */
    c.speed = speed; c.start = left ? end0 - dur : start0;
    if (c.kind === 'video') c.smooth = speed < 1 ? true : smooth0;   /* câmera lenta já sai suave */
    if (pr) { pr.speed = speed; pr.start = c.start + prOff; }
    tip.textContent = `Velocidade ${Math.round(speed * 100)}%, ${P.timecode(dur, p.fps)}`;
    tip.style.left = `${ev.clientX + 14}px`; tip.style.top = `${ev.clientY - 30}px`;
    renderTimeline(); st.dirty = true; syncMedia(st.t);
  };
  const edgeS = edgeScroll(mv), mvF = (ev) => { edgeS.feed(ev); mv(ev); };
  const esc = (ev) => { if (ev.key !== 'Escape') return; ev.preventDefault(); ev.stopPropagation(); p.clips = JSON.parse(snap0); end(); renderAll(); };
  const end = () => { edgeS.stop(); tip.remove(); removeEventListener('pointermove', mvF); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); };
  const up = () => { end(); commit(); warmFlow(); announce(`Velocidade ${Math.round(c.speed * 100)}%`); };
  addEventListener('pointermove', mvF); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
}
/* arrastando perto da borda (ou fora dela), a linha do tempo rola sozinha, mais rápido quanto mais longe, e o arrasto
   continua no lugar novo (onStep recebe o último evento do mouse). Devolve feed (cada movimento) e stop */
function edgeScroll(onStep) {
  let last = null, raf = 0;
  const tick = () => {
    if (last) {
      const sc = $('tlScroll'), r = sc.getBoundingClientRect(), z = 48, x = last.clientX;
      const v = x > r.right - z ? (x - (r.right - z)) / z : x < r.left + z ? -((r.left + z) - x) / z : 0;
      if (v && !(v < 0 && sc.scrollLeft <= 0)) { sc.scrollLeft = Math.max(0, sc.scrollLeft + Math.sign(v) * Math.min(3, Math.abs(v)) * 14); onStep(last); }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { feed: (ev) => { last = ev; }, stop: () => cancelAnimationFrame(raf) };
}
function clipDown(e, c, el0) {
  let el = el0;
  if (e.button !== 0) return;
  if (e.target.closest('.clip__fx')) { e.stopPropagation(); play(false); openFx(c); return; }   /* o selo FX abre os efeitos do clipe */
  e.stopPropagation(); play(false);
  /* mídia sumida: dois cliques no clipe abrem a escolha do arquivo (no pointerdown o detail vem 0: contamos à mão) */
  const now = performance.now(), dbl = st.lastDown?.id === c.id && now - st.lastDown.t < 400; st.lastDown = { id: c.id, t: now };
  if (dbl && P.hasMedia(c) && !media.get(c.media)) { st.lastDown = null; relink(c.media, c.kind); return; }
  if (P.trackOf(p, c.track)?.locked) { st.sel = c.id; renderAll(); return; }   /* faixa travada: só escolhe */
  if (st.tool === 'blade') {
    const t = P.snapFrame(p, timeAtX(e.clientX)), pr = partner(c), b = P.split(p, c, t), pb = b && pr ? P.split(p, pr, t) : null;
    if (b && pb) { const [v, a] = c.kind === 'video' ? [b, pb] : [pb, b]; v.detached = a.id; a.link = v.id; }   /* as segundas metades também ficam vinculadas */
    if (b) { st.sel = b.id; commit(); } return;
  }
  if (st.tool === 'unlink') { unlinkClip(c); return; }
  const side = e.target.classList.contains('clip__h--l') ? 'l' : e.target.classList.contains('clip__h--r') ? 'r' : null;
  if ((e.ctrlKey || e.metaKey) && side && (c.kind === 'video' || c.kind === 'audio')) { rateStretch(e, c, side === 'l'); return; }   /* ctrl + ponta: velocidade */
  if (e.ctrlKey || e.metaKey || e.shiftKey) { toggleSel(c); return; }   /* ctrl/shift + clique: põe ou tira da seleção */
  if (!isSel(c)) st.multi.clear(); else if (st.sel !== c.id) { st.multi.add(st.sel); st.multi.delete(c.id); }
  st.sel = c.id; renderInspector(); markSel();
  const cl = e.target.classList;
  let mode = cl.contains('clip__fade--in') ? 'fadein' : cl.contains('clip__fade--out') ? 'fadeout' : cl.contains('clip__h--l') ? 'left' : cl.contains('clip__h--r') ? 'right' : 'move';
  /* aparo como no Premiere e no DaVinci: puxar a ponta só apara este clipe (para no vizinho, deixa vão). Alt na ponta
     encostada em outro clipe rola o corte (os dois mudam juntos, sem buraco); Alt no meio desliza o trecho da mídia */
  document.querySelectorAll('.voltip, .tl__marquee').forEach((x) => x.remove());   /* restos de um arrasto que se perdeu */
  let pair = null;
  if ((mode === 'left' || mode === 'right') && e.altKey) {
    const nb = mode === 'right' ? P.onTrack(p, c.track, c.id).find((o) => Math.abs(o.start - P.clipEnd(c)) < 1e-3) : P.prevTouching(p, c);
    if (nb && !P.trackOf(p, nb.track)?.locked) { pair = mode === 'right' ? [c, nb] : [nb, c]; mode = 'roll'; }
  }
  if (mode === 'move' && e.altKey && P.hasMedia(c) && !P.free(c)) mode = 'slip';
  const edge0 = mode === 'left' ? c.start : P.clipEnd(c);   /* a ponta anda o quanto o mouse andou (sem pular para baixo do cursor) */
  let newTrack = null;   /* faixa criada neste arrasto (sai se o clipe voltar para outra) */
  const tip = mode !== 'fadein' && mode !== 'fadeout' ? Object.assign(document.createElement('div'), { className: 'voltip' }) : null;
  let snap = null;   /* o estado antes do arrasto: Esc volta tudo (como no Premiere e no DaVinci) */
  const in0 = c.in;
  /* os outros escolhidos andam junto (os de faixa travada ficam) */
  const group = mode === 'move' ? selected().filter((o) => o.id !== c.id && !P.trackOf(p, o.track)?.locked).map((o) => ({ o, s0: o.start })) : [];
  const m = media.get(c.media), sx = e.clientX, o = { start: c.start, track: c.track, in: c.in, out: c.out };
  const grab = timeAtX(e.clientX) - c.start;
  /* aparar um vídeo vinculado: o áudio dele apara junto, se a ponta dos dois estava no mesmo lugar */
  const tpr = mode === 'left' || mode === 'right' ? partner(c) : null;
  const trimPair = tpr && Math.abs(mode === 'left' ? tpr.start - c.start : P.clipEnd(tpr) - P.clipEnd(c)) < 1.5 / p.fps ? tpr : null;
  let moved = false;
  const move = (ev) => {
    if (!moved && Math.abs(ev.clientX - sx) < 3 && mode !== 'move') return;
    if (!moved && Math.abs(ev.clientX - sx) < 4 && Math.abs(ev.clientY - e.clientY) < 4) return;
    if (!moved) { snap = JSON.stringify(p.clips); addEventListener('keydown', esc, true); }
    moved = true; el.classList.add('is-drag');
    const tol = st.snap && !ev.shiftKey ? 8 / st.pps : 0;
    if (mode === 'fadein' || mode === 'fadeout') {
      /* entrada: do começo até o ponto; saída: do ponto até o fim: as duas nunca passam uma da outra */
      const other = mode === 'fadein' ? (c.trans.fadeOut || 0) : (c.trans.in !== 'nenhuma' ? c.trans.inDur : 0);
      const t = Math.max(0, Math.min(fadeRoom(c, other), mode === 'fadein' ? timeAtX(ev.clientX) - c.start : P.clipEnd(c) - timeAtX(ev.clientX)));
      const v = Math.round(t * p.fps) / p.fps;
      if (mode === 'fadein') { if (v < 1 / p.fps) c.trans.in = 'nenhuma'; else { if (c.trans.in === 'nenhuma') c.trans.in = 'preto'; c.trans.inDur = v; } }
      else c.trans.fadeOut = v < 1 / p.fps ? 0 : v;
      /* só as marcas deste clipe (redesenhar a linha do tempo cortaria o arrasto) */
      const mark = (cls, wpx, side) => { let m = el.querySelector(`.${cls}`); if (!m) { m = Object.assign(document.createElement('span'), { className: cls, innerHTML: cls === 'clip__tin' ? FADE_SVG.in : FADE_SVG.out }); el.prepend(m); } m.style.width = `${wpx}px`; m.style[side] = '0'; m.hidden = wpx < 1; };
      const inW = c.trans.in !== 'nenhuma' ? c.trans.inDur * st.pps : 0, outW = (c.trans.fadeOut || 0) * st.pps;
      mark('clip__tin', inW, 'left'); mark('clip__tout', outW, 'right');
      el.querySelector('.clip__fade--in').style.left = `${inW}px`; el.querySelector('.clip__fade--out').style.right = `${outW}px`;
      st.dirty = true; syncMedia(st.t); return;
    }
    if (mode === 'roll' || mode === 'slip') {
      if (!tip.isConnected) document.body.append(tip);
      tip.style.left = `${ev.clientX + 14}px`; tip.style.top = `${ev.clientY - 30}px`;
      if (mode === 'roll') {
        const [a, b] = pair, t = P.snapFrame(p, P.snap(p, timeAtX(ev.clientX), tol, { playhead: st.t, ignore: a.id }));
        P.roll(p, a, b, t, media.get(a.media)?.duration, media.get(b.media)?.duration);
        tip.textContent = `Rolar o corte, ${P.timecode(b.start, p.fps)}`;
        for (const x of [a, b]) { const xe = document.querySelector(`.clip[data-clip="${x.id}"]`); if (xe) { xe.style.left = `${x.start * st.pps}px`; xe.style.width = `${Math.max(6, P.clipDur(x) * st.pps)}px`; } }
      } else {
        P.slip(c, Math.round((timeAtX(ev.clientX) - timeAtX(sx)) * p.fps) / p.fps - (c.in - in0) / P.rate(c), m?.duration);
        const d = (c.in - in0) / P.rate(c);
        tip.textContent = `Deslizar, ${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2).replace('.', ',')} s, começa em ${P.timecode(c.in, p.fps)} do arquivo`;
      }
      st.dirty = true; syncMedia(st.t); return;
    }
    if (mode === 'left' || mode === 'right') {   /* aparar: só a ponta muda; o clipe não sai do lugar */
      const t = P.snapFrame(p, P.snap(p, edge0 + timeAtX(ev.clientX) - timeAtX(sx), tol, { playhead: st.t, ignore: c.id }));
      if (mode === 'left') P.trimLeft(p, c, t, m?.duration); else P.trimRight(p, c, t, m?.duration);
      if (trimPair) {
        const pm = media.get(trimPair.media)?.duration;
        if (mode === 'left') P.trimLeft(p, trimPair, c.start, pm); else P.trimRight(p, trimPair, P.clipEnd(c), pm);
        const pe = document.querySelector(`.clip[data-clip="${trimPair.id}"]`); if (pe) { pe.style.left = `${trimPair.start * st.pps}px`; pe.style.width = `${Math.max(6, P.clipDur(trimPair) * st.pps)}px`; }
      }
    } else {
      let r = rowAt(ev.clientX, ev.clientY);
      /* passou de todas as faixas (para cima ou para baixo): nasce uma faixa nova do tipo do clipe */
      const out = !r && !group.length ? beyondRows(ev.clientY) : null;
      if (out && !newTrack && !(P.trackOf(p, c.track) && P.onTrack(p, c.track).length === 1 && p.tracks[out === 'cima' ? 0 : p.tracks.length - 1]?.id === c.track)) {
        newTrack = P.addTrackAt(p, kindFor(c.kind), out); c.track = newTrack.id; renderTimeline();
        el = document.querySelector(`.clip[data-clip="${c.id}"]`) || el; el.classList.add('is-drag');
      }
      if (r && P.fits(p, r.dataset.track, { kind: c.kind })) c.track = r.dataset.track;
      let s = timeAtX(ev.clientX) - grab;
      if (tol) { const a = P.snap(p, s, tol, { playhead: st.t, ignore: c.id }), b = P.snap(p, s + P.clipDur(c), tol, { playhead: st.t, ignore: c.id }) - P.clipDur(c); s = Math.abs(a - s) <= Math.abs(b - s) ? a : b; }
      c.start = P.snapFrame(p, Math.max(0, s));
      for (const g of group) {   /* seleção múltipla: o mesmo deslocamento para todos */
        g.o.start = Math.max(0, P.snapFrame(p, g.s0 + (c.start - o.start)));
        const ge = document.querySelector(`.clip[data-clip="${g.o.id}"]`); if (ge) ge.style.left = `${g.o.start * st.pps}px`;
      }
      const pr = group.length ? null : partner(c);   /* seleção ligada: o par (vídeo ↔ áudio separado) anda junto */
      if (pr) { pr.start = Math.max(0, pr.start + (c.start - (pr.lastStart ?? o.start))); pr.lastStart = c.start; const pe = document.querySelector(`.clip[data-clip="${pr.id}"]`); if (pe) pe.style.left = `${pr.start * st.pps}px`; }
    }
    el.style.left = `${c.start * st.pps}px`; el.style.width = `${Math.max(6, P.clipDur(c) * st.pps)}px`;
    if (el.parentElement.dataset.track !== c.track) document.querySelector(`.tl__row[data-track="${c.track}"]`)?.append(el);
    /* a dica ao lado do mouse: onde o clipe começa (mover) ou a ponta e a duração (aparar) */
    if (!tip.isConnected) document.body.append(tip);
    tip.style.left = `${ev.clientX + 14}px`; tip.style.top = `${ev.clientY - 30}px`;
    const tn = P.trackOf(p, c.track), dur = `${P.clipDur(c).toFixed(2).replace('.', ',')} s`;
    tip.textContent = mode === 'move' ? `${tn?.name || c.track}, ${P.timecode(c.start, p.fps)}${group.length ? `, ${group.length + 1} clipes` : ''}`
      : `${mode === 'left' ? 'Começo' : 'Fim'} ${P.timecode(mode === 'left' ? c.start : P.clipEnd(c), p.fps)}, ${dur}`;
    st.dirty = true; syncMedia(st.t);
  };
  const end = () => { edge.stop(); removeEventListener('pointermove', moveF); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', esc, true); tip?.remove(); };
  function esc(ev) {
    if (ev.key !== 'Escape') return;
    ev.preventDefault(); ev.stopPropagation();
    end(); if (snap) p.clips = JSON.parse(snap);
    for (const x of p.clips) delete x.lastStart;
    if (newTrack) P.removeTrack(p, newTrack.id);
    renderAll(); syncMedia(st.t); announce('Arrasto cancelado');
  }
  const up = () => {
    end();
    if (!moved && (mode === 'fadein' || mode === 'fadeout')) {   /* clique na bolinha do canto: um fade simples de 0,5 s, e a Transição abre para trocar o efeito */
      if (mode === 'fadein' && c.trans.in === 'nenhuma') { const v = Math.min(0.5, fadeRoom(c, c.trans.fadeOut || 0)); if (v >= 1 / p.fps) { c.trans.in = 'preto'; c.trans.inDur = Math.round(v * p.fps) / p.fps; } }
      if (mode === 'fadeout' && !(c.trans.fadeOut > 0)) { const v = Math.min(0.5, fadeRoom(c, c.trans.in !== 'nenhuma' ? c.trans.inDur : 0)); if (v >= 1 / p.fps) c.trans.fadeOut = Math.round(v * p.fps) / p.fps; }
      st.multi.clear(); commit(); openSec(c, 'transSec'); return;
    }
    if (!moved) { st.sel = c.id; st.multi.clear(); renderAll(); return; }   /* clique sem arrastar num grupo: fica só este (arrastando, o grupo vai junto) */
    if (mode === 'fadein' || mode === 'fadeout' || mode === 'roll' || mode === 'slip') { commit(); return; }
    if (mode === 'move') {
      for (const g of group) g.o.start = P.freeStart(p, g.o.track, g.o.start, P.clipDur(g.o), g.o.id);
      const before = c.start;
      c.start = P.freeStart(p, c.track, c.start, P.clipDur(c), c.id);   /* soltou em cima de outro: vai para o vão livre */
      const pr = partner(c); if (pr) { pr.start += c.start - before; delete pr.lastStart; pr.start = P.freeStart(p, pr.track, pr.start, P.clipDur(pr), pr.id); }
      if (newTrack && c.track !== newTrack.id) P.removeTrack(p, newTrack.id);   /* criou e voltou para outra faixa: a nova sai */
    }
    commit();
  };
  const edge = edgeScroll((ev) => { if (moved) move(ev); }), moveF = (ev) => { edge.feed(ev); move(ev); };   /* na borda, a linha do tempo corre junto */
  addEventListener('pointermove', moveF); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
/* ---------- sinais no clipe: o que está desligando a imagem ou o som dele ----------
   Ícones pequenos no canto de cima, à direita: vermelhos quando algo tira o som ou a imagem (faixa muda, volume
   zerado, fora do solo, imagem da faixa escondida, clipe desativado); cinza para o que é só aviso (faixa travada,
   vídeo sem som no arquivo, vídeo e áudio desvinculados). O leitor de tela lê a mesma lista */
const FLAG = {
  mudo: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  solo: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M3 3l18 18"/>',
  oculto: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.6M6.4 7.7A16 16 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 4-.9"/>',
  desligado: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  travado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  semsom: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 12h5" />',
  solto: '<path d="M9.5 14.5 7 17a3 3 0 0 1-4.2-4.2l2.5-2.5M14.5 9.5 17 7a3 3 0 0 1 4.2 4.2l-2.5 2.5M5 5l2 2M17 17l2 2"/>',
};
function clipFlags(c, el, m) {
  const tr = P.trackOf(p, c.track), sound = clipSound(c), solo = p.tracks.some((t) => t.solo);
  const f = [];
  if (c.off) f.push(['desligado', 'Clipe desativado', true]);
  if (sound && tr?.muted) f.push(['mudo', 'Faixa muda', true]);
  else if (sound && !(c.vol > 0)) f.push(['mudo', 'Volume do clipe em 0%', true]);
  if (sound && solo && !tr?.solo) f.push(['solo', 'Fora do solo: não toca', true]);
  if (c.kind !== 'audio' && tr?.hidden) f.push(['oculto', 'Imagem da faixa escondida', true]);
  if (c.unlinked) f.push(['solto', 'Vídeo e áudio desvinculados', false]);
  if (tr?.locked) f.push(['travado', 'Faixa travada', false]);
  if (!f.length) return;
  const box = Object.assign(document.createElement('span'), { className: 'clip__flags' });
  box.innerHTML = f.map(([k, t, red]) => `<svg class="clip__flag${red ? ' is-red' : ''}" viewBox="0 0 24 24" role="img" aria-label="${t}"><title>${t}</title>${FLAG[k]}</svg>`).join('');
  el.append(box);
  el.setAttribute('aria-description', f.map((x) => x[1]).join(', '));
}
/* o par ligado de um clipe (com a seleção ligada e a faixa dele destravada) */
function partner(c) {
  if (!st.linked) return null;
  const pr = P.pairOf(p, c);
  return pr && !c.unlinked && !pr.unlinked && !P.trackOf(p, pr.track)?.locked ? pr : null;
}
const markSel = () => document.querySelectorAll('.clip').forEach((x) => x.classList.toggle('is-sel', x.dataset.clip === st.sel || st.multi.has(x.dataset.clip)));
/* seleção: o clipe principal (st.sel, que o inspetor mostra) e os outros (st.multi) */
const isSel = (c) => c.id === st.sel || st.multi.has(c.id);
const selected = () => p.clips.filter(isSel);
/* aplica em todos os clipes escolhidos (ou só no do inspetor) */
const eachSel = (fn) => { const list = selected(); (list.length ? list : [selClip()].filter(Boolean)).forEach(fn); };
function toggleSel(c) {
  if (isSel(c)) { if (st.sel === c.id) { const [n] = st.multi; st.sel = n || null; if (n) st.multi.delete(n); } else st.multi.delete(c.id); }
  else if (st.sel) st.multi.add(c.id); else st.sel = c.id;
  renderAll();
}
function selectAll() { if (!p.clips.length) return; st.sel = p.clips[0].id; st.multi = new Set(p.clips.slice(1).map((c) => c.id)); renderAll(); announce(`${p.clips.length} clipes escolhidos`); }

/* ligado, inserir, marcador, entrada/saída, laço, altura das faixas */
function setLinked(on) { st.linked = on; $('linkBtn').setAttribute('aria-pressed', String(on)); }
$('linkBtn').addEventListener('click', () => setLinked(!st.linked));
$('insertBtn').addEventListener('click', () => { st.insert = !st.insert; $('insertBtn').setAttribute('aria-pressed', String(st.insert)); });
function marker() { P.toggleMarker(p, st.t); commit(); }
function markIn() { P.setIn(p, st.t); commit(); announce(`Entrada em ${P.timecode(p.range.in, p.fps)}`); }
function markOut() { P.setOut(p, st.t); commit(); announce(`Saída em ${P.timecode(p.range.out, p.fps)}`); }
function clearRange() { p.range = null; commit(); }
/* laço ligado sem trecho: marca do começo ao fim do que tem na linha do tempo, para tocar só onde tem vídeo (e as
   alças na régua mostram o trecho, para ajustar) */
function setLoop(on) {
  st.loop = on; $('loopBtn').setAttribute('aria-pressed', String(on));   /* o laço fica só no transporte do preview */
  if (on && !p.range && p.clips.length) { const ends = p.clips.filter((c) => c.kind !== 'audio'), a = Math.min(...(ends.length ? ends : p.clips).map((c) => c.start)); p.range = { in: P.snapFrame(p, a), out: P.snapFrame(p, P.projectDur(p)) }; commit(); }
  else renderTimeline();
  announce(on ? 'Laço ligado: arraste as alças na régua para escolher o trecho' : 'Laço desligado');
}
/* parar: pausa e volta ao começo (do trecho do laço, se estiver ligado) */
function stopBack() { play(false); seek(st.loop && p.range ? p.range.in : 0); }
function jumpMarker(dir) { const m = P.nextMarker(p, st.t, dir); if (m) { play(false); seek(m.t); } }
$('markBtn').addEventListener('click', marker); $('inBtn').addEventListener('click', markIn); $('outBtn').addEventListener('click', markOut);
$('loopBtn').addEventListener('click', () => setLoop(!st.loop));
$('stopBtn').addEventListener('click', stopBack);
document.querySelectorAll('[data-th]').forEach((b) => b.addEventListener('click', () => {
  document.body.classList.remove('th-p', 'th-g'); if (b.dataset.th !== 'm') document.body.classList.add(`th-${b.dataset.th}`);
  document.querySelectorAll('[data-th]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderTimeline();
}));
/* o editor sempre abre com as faixas altas (G): miniaturas e ondas do som bem visíveis */
document.body.classList.add('th-g'); document.querySelectorAll('[data-th]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.th === 'g')));

/* ferramentas, ímã, zoom */
/* U: desvincular. O próximo clique num clipe separa vídeo e áudio (se o som ainda estiver dentro do vídeo, separa
   primeiro); depois cada um se move sozinho. Esc ou U de novo cancela */
const canUnlink = (c) => !!c && (((c.kind === 'video' || c.kind === 'audio') && !!P.pairOf(p, c) && !c.unlinked) || (c.kind === 'video' && !c.detached && !media.get(c.media)?.noAudio));
function unlinkClip(c) {
  setTool('sel');
  if (P.trackOf(p, c.track)?.locked) { locked(c.track); return; }
  if (!canUnlink(c)) { notice({ title: c.unlinked ? 'Já está desvinculado' : 'Nada para desvincular', text: c.unlinked ? 'Botão direito → Vincular de novo junta os dois outra vez' : 'Este clipe não tem um áudio ou vídeo ligado a ele', timeout: 4000 }); return; }
  const o = P.unlink(p, c, !media.get(c.media)?.noAudio);
  if (!o) return;
  st.sel = c.id; st.multi.clear(); commit(); announce('Vídeo e áudio desvinculados: cada um se move sozinho');
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.tool === 'unlink') { e.preventDefault(); e.stopImmediatePropagation(); setTool('sel'); } }, true);
function setTool(t) { st.tool = t; document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === t))); renderTimeline(); }
document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
function setSnap(on) { st.snap = on; $('snapBtn').setAttribute('aria-pressed', String(on)); }
$('snapBtn').addEventListener('click', () => setSnap(!st.snap));
const ppsFromZoom = (z) => 6 * Math.pow(400 / 6, z / 100);   /* 6 a 400 px por segundo */
function setZoom(z, anchorT = st.t) {
  const sc = $('tlScroll'), before = anchorT * st.pps - sc.scrollLeft;
  $('zoom').value = z; st.pps = ppsFromZoom(+z); fill($('zoom')); renderTimeline();
  sc.scrollLeft = Math.max(0, anchorT * st.pps - before);
}
$('zoom').addEventListener('input', () => setZoom(+$('zoom').value));
$('tlScroll').addEventListener('scroll', () => { $('heads').style.transform = `translateY(${-$('tlScroll').scrollTop}px)`; });
/* faixa nova: pelo botão direito (cabeçalho das faixas, vazio da linha do tempo) e pelo menu Linha do tempo */
function addTrackOf(kind) { const t = P.addTrack(p, kind); commit(); announce(`Faixa ${t.id} criada`); }
/* tem som? A faixa de áudio sempre; a de vídeo só se algum vídeo dela ainda tem o som dentro (projeto antigo ou
   com a separação desligada). Sem som, a faixa de vídeo não mostra mudo, solo nem canal no mixer */
const clipSound = (c) => c.kind === 'audio' || (c.kind === 'video' && !c.detached && !media.get(c.media)?.noAudio);
const trackSound = (tr) => tr.kind === 'audio' || p.clips.some((c) => c.track === tr.id && clipSound(c));
/* a linha que segue o mouse nas faixas, com o tempo na régua: mostra onde vai cair um corte, um texto ou um clipe */
const hover = Object.assign(document.createElement('div'), { className: 'tl__hover', hidden: true });
hover.append(Object.assign(document.createElement('span'), { className: 'tl__hovertc' }));
$('tlInner').append(hover);
$('tlScroll').addEventListener('pointermove', (e) => {
  if (e.buttons || !st.open || e.target.closest('.clip__h, .tl__marker')) { hover.hidden = true; return; }
  let t = timeAtX(e.clientX); if (st.snap && !e.shiftKey) t = P.snap(p, t, 6 / st.pps, { playhead: st.t });
  t = P.snapFrame(p, t);
  if (!hover.isConnected) $('tlInner').append(hover);   /* a linha do tempo redesenhada tira os filhos extras */
  hover.hidden = false; hover.style.left = `${t * st.pps}px`; hover.firstChild.textContent = P.timecode(t, p.fps);
});
$('tlScroll').addEventListener('pointerleave', () => { hover.hidden = true; });
$('tlScroll').addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault(); setZoom(Math.max(0, Math.min(100, +$('zoom').value - Math.sign(e.deltaY) * 6)), timeAtX(e.clientX));
}, { passive: false });

/* ---------- inspetor ---------- */
const fill = (r) => r.style.setProperty('--p', `${(r.value - r.min) / (r.max - r.min || 1) * 100}%`);
/* id do slider → como ler e gravar no clipe, e como mostrar */
const BIND = {
  /* a velocidade vale para o par vinculado (vídeo ↔ o áudio dele): os dois seguem juntos, sem perder a sincronia */
  speed: { get: (c) => c.speed * 100, set: (c, v) => { P.setSpeed(p, c, v / 100); const pr = partner(c); if (pr) P.setSpeed(p, pr, v / 100); }, show: (v) => `${Math.round(v)}%` },
  vol: { get: (c) => kv(c, 'vol') * 100, set: (c, v) => kset(c, 'vol', v / 100), show: (v) => `${Math.round(v)}%` },
  scale: { get: (c) => kv(c, 'scale') * 100, set: (c, v) => kset(c, 'scale', v / 100), show: (v) => `${Math.round(v)}%` },
  px: { get: (c) => kv(c, 'x'), set: (c, v) => kset(c, 'x', v), show: (v) => `${Math.round(v)}`, out: 'xVal' },
  py: { get: (c) => kv(c, 'y'), set: (c, v) => kset(c, 'y', v), show: (v) => `${Math.round(v)}`, out: 'yVal' },
  rot: { get: (c) => kv(c, 'rot'), set: (c, v) => kset(c, 'rot', v), show: (v) => `${Math.round(v)}°` },
  op: { get: (c) => kv(c, 'opacity') * 100, set: (c, v) => kset(c, 'opacity', v / 100), show: (v) => `${Math.round(v)}%` },
  jit: { get: (c) => c.jit || 0, set: (c, v) => { c.jit = v; $('jitRow').hidden = !(v > 0); }, show: (v) => `${Math.round(v)}` },
  cb: { get: (c) => c.color.b, set: (c, v) => { c.color.b = v; }, show: (v) => `${Math.round(v)}` },
  cc: { get: (c) => c.color.c, set: (c, v) => { c.color.c = v; }, show: (v) => `${Math.round(v)}` },
  cs: { get: (c) => c.color.s, set: (c, v) => { c.color.s = v; }, show: (v) => `${Math.round(v)}` },
  ch: { get: (c) => c.color.h, set: (c, v) => { c.color.h = v; }, show: (v) => `${Math.round(v)}°` },
  gt: { get: (c) => c.grade?.temp || 0, set: (c, v) => { c.grade.temp = v; }, show: (v) => `${Math.round(v)}` },
  gn: { get: (c) => c.grade?.tint || 0, set: (c, v) => { c.grade.tint = v; }, show: (v) => `${Math.round(v)}` },
  ge: { get: (c) => c.grade?.expo || 0, set: (c, v) => { c.grade.expo = v; }, show: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2).replace('.', ',')}` },
  gh: { get: (c) => c.grade?.high || 0, set: (c, v) => { c.grade.high = v; }, show: (v) => `${Math.round(v)}` },
  gs: { get: (c) => c.grade?.shad || 0, set: (c, v) => { c.grade.shad = v; }, show: (v) => `${Math.round(v)}` },
  gv: { get: (c) => c.grade?.vib || 0, set: (c, v) => { c.grade.vib = v; }, show: (v) => `${Math.round(v)}` },
  pb: { get: (c) => c.post.bloom, set: (c, v) => { c.post.bloom = v; }, show: (v) => `${Math.round(v)}` },
  pg: { get: (c) => c.post.grain, set: (c, v) => { c.post.grain = v; }, show: (v) => `${Math.round(v)}` },
  pc: { get: (c) => c.post.chroma, set: (c, v) => { c.post.chroma = v; }, show: (v) => `${Math.round(v)}` },
  pv: { get: (c) => c.post.vig, set: (c, v) => { c.post.vig = v; }, show: (v) => `${Math.round(v)}` },
  tin: { get: (c) => c.trans.inDur, set: (c, v) => { c.trans.inDur = Math.max(1 / p.fps, Math.min(v, P.clipDur(c) - (c.trans.fadeOut || 0) - 1 / p.fps)); }, show: (v) => `${v.toFixed(1).replace('.', ',')} s` },
  tout: { get: (c) => c.trans.fadeOut, set: (c, v) => { c.trans.fadeOut = Math.max(0, Math.min(v, P.clipDur(c) - (c.trans.in !== 'nenhuma' ? c.trans.inDur : 0) - 1 / p.fps)); }, show: (v) => `${v.toFixed(1).replace('.', ',')} s` },
};
const outOf = (id) => $(BIND[id].out || `${id}Val`);
/* quadros-chave: com chaves, o slider mostra e grava o valor no cursor; sem chaves, o valor do clipe */
const tcOf = (c) => Math.max(0, Math.min(P.clipDur(c), st.t - c.start));
const kv = (c, k) => P.valAt(c, k, tcOf(c));
function kset(c, k, v) { if (c.kf?.[k]?.length) P.setKey(p, c, k, tcOf(c), v); else c[k] = v; }
document.querySelectorAll('[data-kf]').forEach((b) => b.addEventListener('click', (e) => {
  e.preventDefault(); e.stopPropagation();
  const c = selClip(); if (!c) return; const k = b.dataset.kf, tc = tcOf(c);
  if (P.keyAt(p, c, k, tc)) P.delKey(p, c, k, tc); else { const v = kv(c, k); P.setKey(p, c, k, tc, v && typeof v === 'object' ? structuredClone(v) : v); }
  commit();
}));
/* losangos: vazio (sem chave), violeta (tem chaves), limão (chave no cursor) */
function kfRefresh() {
  const c = selClip(); if (!c) return;
  for (const b of document.querySelectorAll('[data-kf]')) {
    const k = b.dataset.kf, has = !!c.kf?.[k]?.length;
    b.classList.toggle('has-keys', has); b.classList.toggle('on-key', has && !!P.keyAt(p, c, k, tcOf(c)));
  }
  for (const id of ['vol', 'scale', 'px', 'py', 'rot', 'op']) { const v = BIND[id].get(c); $(id).value = v; outOf(id).textContent = BIND[id].show(+$(id).value); fill($(id)); }
}
function jumpKey(dir) {
  const c = selClip(); if (!c) return;
  const ts = P.keyTimes(c).sort((a, b) => a - b), t = dir > 0 ? ts.find((x) => x > st.t + 1e-4) : ts.reverse().find((x) => x < st.t - 1e-4);
  if (t != null) { play(false); seek(t); kfRefresh(); }
}

/* ---------- texto (título) e gerador ---------- */
/* textos escolhidos juntos (Ctrl/Shift+clique ou retângulo na linha do tempo): a aparência mudada no inspetor vale
   para todos de uma vez (fonte, tamanho, cor, caixa, contorno, sombra, alinhamento, animação…). O que está escrito
   em cada um não muda. Por enquanto só nos textos; vídeo e foto continuam um por um */
const selTitles = () => { const c = selClip(); return c?.title ? [c, ...[...st.multi].map((id) => p.clips.find((o) => o.id === id)).filter((o) => o?.title)] : []; };
const eachTitle = (fn) => { for (const c of selTitles()) fn(c.title); };
const PALETTE = ['#ffffff', '#0b0b0c', '#c6ff00', '#8b5cf6', '#ff3d9a', '#4fd8ff', '#ffb000', '#ff6b5e', '#3fd17a', '#e8c547'];
for (const box of document.querySelectorAll('.swatches')) {   /* inclui a sombra do texto (data-off="shadow") */
  box.innerHTML = (box.dataset.off ? '<button type="button" class="sw--off" data-sw="" aria-label="Sem caixa">∅</button>' : '') + PALETTE.map((c) => `<button type="button" data-sw="${c}" style="background:${c}" aria-label="cor ${c}"></button>`).join('');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sw]'), c = selClip(); if (!b || !c) return;
    const k = box.dataset.k;
    for (const obj of c.title ? selTitles().map((o) => o.title) : [c.solid]) {
      if (box.dataset.off) { obj[box.dataset.off] = !!b.dataset.sw; if (b.dataset.sw) obj[k] = b.dataset.sw; } else obj[k] = b.dataset.sw;
    }
    commit();
  });
}
const segPick = (id, k, num) => $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'), c = selClip(); if (!b || !c?.title) return; eachTitle((t) => { t[k] = num ? +b.dataset.v : b.dataset.v; }); commit(); });
$('jitFps').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'), c = selClip(); if (!b || !c) return; c.jitFps = +b.dataset.v; $('jitFps').querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); commit(); });
segPick('tFont', 'font'); segPick('tWeight', 'weight', true); segPick('tAlign', 'align'); segPick('tAnim', 'anim'); segPick('tWigFps', 'wigFps', true); segPick('tShape', 'shape');
let textTimer = 0;
$('tText').addEventListener('input', () => { const c = selClip(); if (!c?.title) return; c.title.text = $('tText').value; c.name = c.title.text.split('\n')[0] || 'título'; st.dirty = true; clearTimeout(textTimer); textTimer = setTimeout(commit, 400); });
$('tText').addEventListener('keydown', (e) => e.stopPropagation());
for (const [id, k] of [['tSize', 'size'], ['tStroke', 'stroke']]) $(id).addEventListener('input', () => {
  const c = selClip(); if (!c?.title) return; eachTitle((t) => { t[k] = +$(id).value; }); $(`${id}Val`).textContent = $(id).value; fill($(id)); st.dirty = true; clearTimeout(textTimer); textTimer = setTimeout(commit, 300);
});
$('gGrad').addEventListener('click', () => { const c = selClip(); if (!c?.solid) return; c.solid.grad = !c.solid.grad; c.name = c.solid.grad ? 'Degradê' : 'Cor sólida'; commit(); });
$('gAngle').addEventListener('input', () => { const c = selClip(); if (!c?.solid) return; c.solid.angle = +$('gAngle').value; $('gAngleVal').textContent = `${$('gAngle').value}°`; fill($('gAngle')); st.dirty = true; clearTimeout(textTimer); textTimer = setTimeout(commit, 300); });
function renderGenControls(c) {
  if (c.title) {
    const t = c.title;
    if (document.activeElement !== $('tText')) $('tText').value = t.text;
    $('tWigRow').hidden = !(t.wig > 0); $('tShapeRow').hidden = !t.shape;
    for (const [id, v] of [['tFont', t.font], ['tWeight', t.weight], ['tAlign', t.align], ['tAnim', t.anim], ['tWigFps', t.wigFps ?? 12], ['tShape', t.shape || '']]) $(id).querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
    $('tSize').value = t.size; $('tSizeVal').textContent = t.size; fill($('tSize'));
    $('tStroke').value = t.stroke; $('tStrokeVal').textContent = t.stroke; fill($('tStroke'));
    $('tKRow').hidden = t.anim !== 'karaoke';
    for (const box of ['tColor', 'tBox', 'tStrokeC', 'tKColor']) $(box).querySelectorAll('[data-sw]').forEach((b) => {
      const k = $(box).dataset.k, off = $(box).dataset.off;
      b.setAttribute('aria-pressed', String(off && !t[off] ? b.dataset.sw === '' : b.dataset.sw === (t[k] ?? (k === 'kColor' ? '#c6ff00' : t[k])) && (!off || t[off])));
    });
  }
  if (c.solid) {
    const s = c.solid;
    $('gGrad').setAttribute('aria-pressed', String(s.grad)); $('gGrad').textContent = s.grad ? 'Ligado' : 'Desligado';
    document.querySelectorAll('[data-grad]').forEach((x) => { x.hidden = !s.grad; });
    $('gAngle').value = s.angle; $('gAngleVal').textContent = `${s.angle}°`; fill($('gAngle'));
    for (const box of ['gColor', 'gColor2']) $(box).querySelectorAll('[data-sw]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sw === s[$(box).dataset.k])));
  }
}
let editTimer = 0;
for (const [id, b] of Object.entries(BIND)) {
  $(id).addEventListener('input', () => {
    const c = selClip(); if (!c) return;
    b.set(c, +$(id).value); outOf(id).textContent = b.show(+$(id).value); fill($(id));
    st.dirty = true; syncMedia(st.t);
    clearTimeout(editTimer); editTimer = setTimeout(commit, 300);   /* uma pausa no arrasto vira um passo do histórico */
  });
}
document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => {
  const c = selClip(); if (!c) return;
  if (b.dataset.reset === 'xform') Object.assign(c, { scale: 1, x: 0, y: 0, rot: 0, opacity: 1, jit: 0 });
  if (b.dataset.reset === 'color') c.color = { b: 0, c: 0, s: 0, h: 0 };
  if (b.dataset.reset === 'grade') c.grade = P.newGrade();
  if (b.dataset.reset === 'post') c.post = { bloom: 0, grain: 0, chroma: 0, vig: 0 };
  commit();
}));
document.querySelectorAll('[data-tdir]').forEach((b) => b.addEventListener('click', () => { const c = selClip(); if (c) { c.trans.dir = b.dataset.tdir; commit(); } }));
document.querySelectorAll('[data-fit]').forEach((b) => b.addEventListener('click', () => { const c = selClip(); if (c) { c.fit = b.dataset.fit; commit(); } }));
document.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => { const c = selClip(); if (c) { c.move = b.dataset.move; commit(); } }));
let durTimer = 0;
$('idur').addEventListener('input', () => {
  const c = selClip(); if (!c || !P.free(c)) return;
  P.setImageDur(p, c, +$('idur').value); fill($('idur')); $('idurVal').textContent = fmtDur(P.clipDur(c));
  st.dirty = true; renderTimeline(); clearTimeout(durTimer); durTimer = setTimeout(commit, 300);
});
/* as ações do clipe (aparar, cortar, duplicar, excluir, separar o áudio) ficam nos atalhos, no menu Clipe e no botão direito: o Inspetor fica limpo */
function detachSel() { const c = selClip(); const a = c && P.detachAudio(p, c); if (a) { st.sel = a.id; commit(); announce(`Áudio separado em ${a.track}`); } }
function renderInspector() {
  const c = selClip();
  const nt = selTitles().length;
  $('inspIdle').hidden = !!c; $('inspBody').hidden = !c; $('inspFold').hidden = !c; $('inspName').textContent = !c ? 'Nenhum clipe' : nt > 1 ? `${nt} textos escolhidos` : c.name;
  $('inspMulti').hidden = nt < 2;
  $('tText').disabled = nt > 1;   /* com vários textos, o que está escrito não muda: só a aparência */
  if (!c) return;
  for (const [id, b] of Object.entries(BIND)) { const v = b.get(c); $(id).value = v; outOf(id).textContent = b.show(+$(id).value); fill($(id)); }
  $('clipLen').textContent = fmtDur(P.clipDur(c));
  document.querySelectorAll('[data-visual]').forEach((s) => { s.hidden = c.kind === 'audio'; });
  document.querySelectorAll('[data-audio]').forEach((s) => { s.hidden = !clipSound(c); });   /* vídeo com o som separado: o volume fica no clipe de áudio */
  document.querySelectorAll('[data-image]').forEach((s) => { s.hidden = c.kind !== 'image'; });
  document.querySelectorAll('[data-free]').forEach((s) => { s.hidden = !P.free(c); });
  document.querySelectorAll('[data-media]').forEach((s) => { s.hidden = !P.hasMedia(c); });
  document.querySelectorAll('[data-titleonly]').forEach((s) => { s.hidden = c.kind !== 'title'; });
  document.querySelectorAll('[data-notitle]').forEach((s) => { if (c.kind === 'title') s.hidden = true; });   /* cor, efeito e acabamento são de vídeo e foto */
  document.querySelectorAll('[data-solidonly]').forEach((s) => { s.hidden = c.kind !== 'solid'; });
  $('cropRow').hidden = !c.crop || c.kind === 'title'; if (c.crop) $('cropVal').textContent = CROP_NAME[c.crop.ai ? 'objeto' : c.crop.shape || 'ret'];   /* o recorte se faz no visualizador (Cortar); aqui só o resultado */
  $('jitLine').hidden = c.kind === 'title';   /* o texto tem o tremido dele, no Texto */
  $('jitRow').hidden = c.kind === 'title' || !(c.jit > 0); $('jitFps').querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === (c.jitFps || 12))));
  renderGenControls(c); renderTextExtras(c); kfRefresh(); paintWheels(c); renderKey(c); renderCut(c); renderLook(c);
  document.querySelectorAll('[data-videoonly]').forEach((s) => { s.hidden = c.kind !== 'video'; });   /* câmera lenta e vai e volta valem também com o áudio separado */
  if (c.kind === 'video') $('boomSeg').querySelectorAll('[data-boom]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.boom === (c.boom || 0))));
  if (c.kind === 'video') { $('smoothBtn').setAttribute('aria-pressed', String(!!c.smooth)); $('smoothBtn').textContent = c.smooth ? 'Suave, ligado' : 'Suave'; }
  document.querySelectorAll('[data-fit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fit === (c.fit || 'encaixar'))));
  document.querySelectorAll('[data-move]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.move === (c.move || 'nenhum'))));
  if (P.free(c)) { $('idur').value = Math.min(60, P.clipDur(c)); fill($('idur')); $('idurVal').textContent = fmtDur(P.clipDur(c)); }
  $('tinLabel').textContent = P.TRANS_IN[c.trans.in]?.label || 'Corte';
  paintThumb($('tinBtn').querySelector('canvas'), c.trans.in, c.trans.shape, c.trans.dir);
  $('tshapeSeg').hidden = !P.TRANS_IN[c.trans.in]?.shape;
  document.querySelectorAll('[data-tshape]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tshape === (c.trans.shape || 'circulo'))));
  $('tdirSeg').hidden = !P.TRANS_IN[c.trans.in]?.dir;
  document.querySelectorAll('[data-tdir]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tdir === (c.trans.dir || 'esquerda'))));
  const look = c.fx?.look || null;
  document.querySelectorAll('[data-ilook]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ilook === look)));
  document.querySelectorAll('[data-look]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === look)));
  document.querySelectorAll('[data-fx]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fx === c.fx?.id)));
  document.querySelectorAll('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pick === (c.fx?.id || ''))));
  $('lookVal').textContent = fxLabel(c.fx);
  renderFxControls(c);
}
/* cortar no cursor: o clipe escolhido, ou o que está sob o cursor na faixa mais de cima */
function shuttle(dir) {
  const r = st.playing && Math.sign(st.rate || 1) === dir ? Math.min(4, Math.abs(st.rate || 1) * 2) : 1;
  if (!st.playing) play(true);
  st.rate = dir * r; st.last = performance.now();
  announce(`${dir > 0 ? 'Tocando' : 'Para trás'} ${r}×`);
}
/* Ctrl+K: corta no cursor todos os clipes de todas as faixas destravadas */
function splitAll() {
  const t = P.snapFrame(p, st.t); let n = 0;
  for (const tr of p.tracks) {
    if (tr.locked) continue;
    const c = P.clipAt(p, tr.id, t); if (c && P.split(p, c, t)) n++;
  }
  if (n) { commit(); announce(`${n} cortes no cursor`); }
}
/* Q e W: o clipe escolhido (ou o de cima no cursor) perde o começo ou o fim até o cursor, e a faixa fecha o buraco */
function rippleTrim(start) {
  let c = selClip();
  if (!c || !(st.t > c.start && st.t < P.clipEnd(c))) c = p.tracks.filter((tr) => !tr.locked).map((tr) => P.clipAt(p, tr.id, st.t)).find(Boolean);
  if (!c) return;
  if (P.trackOf(p, c.track)?.locked) { locked(c.track); return; }
  const t = P.snapFrame(p, st.t), pr = partner(c), s0 = c.start;
  const d = start ? P.rippleTrimStart(p, c, t) : P.rippleTrimEnd(p, c, t);
  if (!d) return;
  if (pr) start ? P.rippleTrimStart(p, pr, t) : P.rippleTrimEnd(p, pr, t);
  if (start) seek(s0);   /* o cursor fica no novo começo, como nos editores profissionais */
  st.sel = c.id; commit(); announce(start ? 'Começo aparado até o cursor' : 'Fim aparado até o cursor');
}
function nudgeSel(frames) {
  const list = selected().filter((c) => !P.trackOf(p, c.track)?.locked);
  if (!list.length) return;
  /* andando para a frente, mexe primeiro no de trás da fila (e vice-versa) para eles não se trombarem */
  list.sort((a, b) => (frames > 0 ? b.start - a.start : a.start - b.start));
  let ok = 0; for (const c of list) if (P.nudge(p, c, frames)) ok++;
  if (ok) commit();
}
function splitAtPlayhead() {
  let c = selClip();
  if (!c || !(st.t > c.start && st.t < P.clipEnd(c))) c = p.tracks.map((tr) => P.clipAt(p, tr.id, st.t)).find(Boolean);
  if (!c) return;
  if (P.trackOf(p, c.track)?.locked) { locked(c.track); return; }
  const pr = partner(c), t = P.snapFrame(p, st.t);
  const b = P.split(p, c, t); if (pr) P.split(p, pr, t);
  if (b) { st.sel = b.id; commit(); announce('cortado'); }
}
function removeSel(ripple) {
  if (st.multi.size) {   /* vários escolhidos: sai todo mundo (menos o que está em faixa travada) */
    const list = selected().filter((o) => !P.trackOf(p, o.track)?.locked);
    for (const o of list.sort((a, b) => b.start - a.start)) P.remove(p, o, ripple);
    st.sel = null; st.multi.clear(); commit(); announce(`${list.length} clipes excluídos`); return;
  }
  const c = selClip(); if (!c) return;
  if (P.trackOf(p, c.track)?.locked) { locked(c.track); return; }
  const pr = partner(c);
  P.remove(p, c, ripple); if (pr) P.remove(p, pr, ripple);
  for (const o of p.clips) if (o.detached === c.id) delete o.detached;   /* sem o áudio separado, o vídeo pode separar de novo */
  st.sel = null; commit(); announce(ripple ? 'Excluído, buraco fechado' : 'Excluído');
}
function duplicateSel() {
  const c = selClip(); if (!c) return;
  const d = structuredClone(c); d.id = `c${p.nextId++}`; d.start = P.freeStart(p, c.track, P.clipEnd(c), P.clipDur(c));
  p.clips.push(d); st.sel = d.id; commit();
}

function renderAll() { renderTimeline(); renderInspector(); renderPool(); if (st.side === 'mixer') renderMixer(); $('exportBtn').disabled = !p.clips.length || !!st.rec; st.dirty = true; }

/* ---------- exportar ----------
   Quadro a quadro (como o OpenReel e os editores profissionais): cada quadro da montagem é desenhado no tempo exato
   dele, com cada vídeo saltado para o quadro certo, e codificado em H.264 (WebCodecs); o som é misturado fora do tempo
   real (OfflineAudioContext a 48 kHz estéreo, com o mixer inteiro: volume e fades dos clipes, faders, EQ, compressor,
   Limpar voz, Sala e Eco) e codificado em AAC; os dois vão juntos no MP4 (mp4.js). Nenhum quadro se perde, o som
   não escorrega e a janela pode ficar minimizada. Só o áudio: a mistura sai num WAV. WebM (ou um computador sem
   o codificador): grava em tempo real, como antes */
const OUT_SR = 48000;
function exportVideo(o = xopts) {
  if (!p.clips.length || st.rec) return;
  if (o.what === 'a' || o.container === 'png') { exportFrames(o); return; }
  if (o.container === 'webm') { exportRealtime(o); return; }
  const { w, h } = outSize(o), codec = o.codec || 'h264';
  Promise.all([canEncodeMp4(w, h, p.fps, codec), canEncodeAac(OUT_SR, 2)]).then(([v, a]) => {
    if (st.rec) return;
    if (v && a) exportFrames(o);
    else if (codec === 'h264') exportRealtime(o);
    else notice({ title: 'Este computador não grava nesse codec', text: 'Escolha H.264 na exportação', timeout: 6000 });
  });
}
/* resolução: o lado menor vira o escolhido (720, 1080…), mantendo a proporção do projeto */
function outSize(o) {
  const k = +o.res ? +o.res / Math.min(p.w, p.h) : 1;
  return k !== 1 ? { w: Math.round(p.w * k / 2) * 2, h: Math.round(p.h * k / 2) * 2 } : { w: p.w, h: p.h };
}
async function exportFrames(o) {
  const audioOnly = o.what === 'a', range = o.range === 'io' && p.range ? { ...p.range } : null;
  const a0 = range ? range.in : 0, b0 = range ? range.out : P.projectDur(p), fps = p.fps;
  const frames = Math.max(1, Math.round((b0 - a0) * fps)), len = frames / fps, { w: W, h: H } = outSize(o);
  const r = st.rec = { frames: true, cancel: false, range, audioOnly };
  play(false); for (const el of els.values()) if (!el.paused) el.pause();
  $('busyTitle').textContent = 'Misturando o som…'; setBusy(null, audioOnly ? 'Só áudio, fora do tempo real' : 'O som sai junto com cada quadro');
  $('busy').hidden = false; $('exportBtn').disabled = true;
  const t0 = st.t, name0 = (o.name || p.name).replace(/[\\/:*?"<>|]+/g, '').trim() || 'video';
  try {
    const mixed = await renderMix(a0, len);
    if (r.cancel) return;
    const audio = mixed ? { sampleRate: mixed.sampleRate, data: [0, 1].map((i) => mixed.getChannelData(Math.min(i, mixed.numberOfChannels - 1))) } : null;
    let blob, ext;
    const at = { started: performance.now() };
    const progress = (k, what) => {
      const i = Math.round(k * frames), el = (performance.now() - at.started) / 1000, left = k > 0.02 ? el / k - el : 0;
      setBusy(k, [`${P.timecode(i / fps, fps)} de ${P.timecode(len, fps)}`, what, left > 2 && `faltam ${left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`}`].filter(Boolean).join(', '), 'Gravando');
    };
    if (audioOnly) {
      blob = encodeWav(audio || { sampleRate: OUT_SR, data: [new Float32Array(Math.ceil(len * OUT_SR)), new Float32Array(Math.ceil(len * OUT_SR))] }); ext = 'wav';
    } else if (o.container === 'png') {
      /* sequência de imagens: um PNG por quadro (nome_00001.png…), numa pasta dentro do ZIP, com o som em WAV */
      st.out = W !== p.w || H !== p.h ? { w: W, h: H } : null;
      $('busyTitle').textContent = 'Gravando as imagens…';
      const zip = new Zip(), digits = Math.max(5, String(frames).length);
      /* um só compositor transparente, reaproveitado: criar um por exportação deixava um contexto WebGL a mais a cada vez,
         e passando de uns 16 o navegador derruba os mais velhos (os efeitos da prévia paravam) */
      const tc = o.bg === 'transparente' ? (alphaComp ??= new Compositor(new OffscreenCanvas(W, H), { alpha: true })) : null;
      if (tc) { tc.cutOf = comp.cutOf; tc.lutOf = comp.lutOf; }
      for (let i = 0; i < frames && !r.cancel; i++) {
        const t = a0 + i / fps; st.t = t;
        await exactMedia(t);
        (tc || comp).draw({ ...p, w: W, h: H }, t, exportSrc, t); st.frameNo = (st.frameNo || 0) + 1;
        const png = tc ? await tc.cv.convertToBlob({ type: 'image/png' }) : await new Promise((ok) => $('comp').toBlob(ok, 'image/png'));
        await zip.add(`${name0}/${name0}_${String(i + 1).padStart(digits, '0')}.png`, png);
        progress((i + 1) / frames, `imagem ${i + 1} de ${frames}`);
      }
      if (r.cancel) return;
      if (audio) await zip.add(`${name0}/${name0}.wav`, encodeWav(audio));
      blob = zip.blob(); ext = 'zip';
    } else {
      st.out = W !== p.w || H !== p.h ? { w: W, h: H } : null;
      $('busyTitle').textContent = 'Gravando o vídeo…';
      blob = await encodeMp4({
        w: W, h: H, fps, frames, audio, kind: o.codec || 'h264', cancelled: () => r.cancel,
        bitrate: videoRate(W, H, fps, o.quality),
        draw: async (i) => {
          const t = a0 + i / fps; st.t = t;
          await exactMedia(t);
          comp.draw({ ...p, w: W, h: H }, t, exportSrc, t); st.frameNo = (st.frameNo || 0) + 1;
          return $('comp');
        },
        onProgress: (k) => progress(k, 'quadro a quadro, com som'),
      });
      ext = 'mp4';
    }
    if (!blob || r.cancel) return;
    const name = `${name0}.${ext}`;
    saveBlob(blob, name).then((saved) => showExported({
      title: audioOnly ? 'Áudio exportado' : ext === 'zip' ? 'Imagens exportadas' : 'Vídeo exportado', saved, fallback: name,
      meta: [durText(len), audioOnly ? null : `${W} × ${H}`, ext === 'zip' ? `${frames} PNG` : ext === 'mp4' ? `MP4 ${CODEC_NAME[o.codec] || 'H.264'}` : ext.toUpperCase()],
    }));
  } catch (e) {
    console.error(e);
    notice({ title: 'A exportação falhou', text: String(e?.message || e), timeout: 8000 });
  } finally {
    for (const el of els.values()) delete el.xb;
    exportBlend.clear();
    for (const rd of exportReaders.values()) rd.then((x) => x?.close());
    exportReaders.clear(); exportBoom.clear();
    st.rec = null; st.out = null; $('busy').hidden = true; $('exportBtn').disabled = !p.clips.length;
    seek(t0);
  }
}
/* cada vídeo do quadro t no quadro exato dele: lido em sequência do arquivo (quadros.js) ou, quando o arquivo não
   dá, pelo salto do elemento de vídeo (espera o salto terminar) */
const exportBlend = new Map(), exportReaders = new Map();
const exportSrc = (c) => exportBlend.get(c.id) || srcOf(c);
function seekTo(el, mt) {
  if (Math.abs(el.currentTime - mt) < 1e-4 && !el.seeking && el.readyState >= 2) return null;
  return new Promise((res) => {
    const done = () => { clearTimeout(to); el.removeEventListener('seeked', done); res(); };
    const to = setTimeout(done, 8000); el.addEventListener('seeked', done); el.currentTime = mt;
  });
}
function exactMedia(t) {
  const jobs = [];
  for (const c of p.clips) {
    if (c.kind !== 'video' || c.off || !live(c, t) || P.trackOf(p, c.track)?.hidden) continue;
    const el = elOf(c); if (!el) continue;
    if (!el.paused) el.pause();
    const mt = mediaTime(c, t);
    if (c.smooth && c.speed < 1 && !c.boom) { jobs.push(blendAt(c, el, mt)); continue; }
    if (c.boom) { jobs.push(boomAt(c, mt)); continue; }
    if (!exportReaders.has(c.id)) exportReaders.set(c.id, FrameReader.open(media.get(c.media).url));
    jobs.push(exportReaders.get(c.id).then(async (rd) => {
      if (rd) { try { exportBlend.set(c.id, await rd.at(mt)); return; } catch (e) { rd.close(); exportReaders.set(c.id, Promise.resolve(null)); exportBlend.delete(c.id); } }
      await seekTo(el, mt);
    }));
  }
  return Promise.all(jobs);
}
/* vai e volta na exportação: os quadros do trecho em resolução cheia, decodificados uma vez para a frente e guardados
   em JPEG de alta qualidade (voltar no leitor custaria decodificar desde o quadro-chave a cada quadro) */
const exportBoom = new Map();
async function boomAt(c, mt) {
  const key = boomKey(c); let e = exportBoom.get(key);
  if (!e) {
    e = (async () => {
      const m = media.get(c.media), rd = await FrameReader.open(m.url).catch(() => null), out = { times: [], blobs: [] };
      if (!rd) return null;
      const ix = rd.ix;
      for (let i = 0; i < ix.n; i++) {
        const tt = ix.pts[ix.order[i]] / ix.scale; if (tt < c.in - 1e-3 || tt > c.out + 1e-3) continue;
        const cv = await rd.at(tt); out.times.push(tt); out.blobs.push(await cv.convertToBlob({ type: 'image/jpeg', quality: 0.95 }));
      }
      rd.close(); return out;
    })();
    exportBoom.set(key, e);
  }
  const f = await e;
  if (!f || !f.times.length) { const el = elOf(c); if (el) await seekTo(el, mt); return; }   /* sem o leitor: o elemento */
  let lo = 0, hi = f.times.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (f.times[m] <= mt + 1e-4) lo = m; else hi = m - 1; }
  exportBlend.get(c.id)?.close?.();   /* o quadro anterior deste clipe (um ImageBitmap nosso) sai da memória */
  exportBlend.set(c.id, await createImageBitmap(f.blobs[lo]));
}
/* câmera lenta suave na exportação: os dois quadros do arquivo em volta do tempo, misturados (como no preview) */
async function blendAt(c, el, mt) {
  const fd = el.smooth?.fd || 1 / 30, ia = Math.floor(mt / fd + 1e-6), k = mt / fd - ia, end = (media.get(c.media)?.duration || 0) - 0.04;
  const bl = (el.xb ??= { i: -9, a: null, b: null, out: null });
  const grab = async (i, into) => {
    await seekTo(el, Math.max(0, Math.min(end, (i + 0.5) * fd)));
    const w = el.videoWidth || 2, h = el.videoHeight || 2, cv = into && into.width === w && into.height === h ? into : new OffscreenCanvas(w, h);
    cv.getContext('2d').drawImage(el, 0, 0, w, h); return cv;
  };
  if (bl.i !== ia) {
    if (bl.i === ia - 1 && bl.b) { const old = bl.a; bl.a = bl.b; bl.b = await grab(ia + 1, old); }
    else { bl.a = await grab(ia, bl.a); bl.b = await grab(ia + 1, bl.b); }
    bl.i = ia;
  }
  if (k < 0.01) { exportBlend.set(c.id, bl.a); return; }
  const out = bl.out && bl.out.width === bl.a.width && bl.out.height === bl.a.height ? bl.out : (bl.out = new OffscreenCanvas(bl.a.width, bl.a.height));
  const x = out.getContext('2d'), fl = flowOf();
  let done = false;
  if (fl) try { x.globalAlpha = 1; x.drawImage(fl.interp(bl.a, bl.b, k, `x${c.id}:${ia}`), 0, 0); done = true; } catch (e) { fluxo = false; }   /* copiado: o canvas do fluxo é um só */
  if (!done) { x.globalAlpha = 1; x.drawImage(bl.a, 0, 0); x.globalAlpha = k; x.drawImage(bl.b, 0, 0); x.globalAlpha = 1; }
  exportBlend.set(c.id, out);
}
/* a mistura do trecho [a0, a0 + len] a 48 kHz estéreo, pelo mesmo mixer do preview (null: nada com som) */
async function renderMix(a0, len) {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(len * OUT_SR)), OUT_SR), m = new Mixer(ctx), bufs = new Map(), b0 = a0 + len;
  await m.voiceReady;
  let any = false;
  for (const c of p.clips) {
    if ((c.kind !== 'video' && c.kind !== 'audio') || c.off || c.boom) continue;   /* vai e volta: sem som */
    const end = Math.min(liveEnd(c), b0); if (end <= a0 || c.start >= b0) continue;
    const md = media.get(c.media); if (!md) continue;
    if (!bufs.has(md.id)) bufs.set(md.id, await fetch(md.url).then((x) => x.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).catch(() => null));   /* vídeo sem som: fica de fora */
    const buf = bufs.get(md.id); if (!buf) continue;
    const skip = Math.max(0, a0 - c.start), from = c.in + skip * c.speed, dur = end - c.start - skip, when = Math.max(0, c.start - a0);
    if (dur <= 0 || from >= buf.duration) continue;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    if (Math.abs(c.speed - 1) < 1e-3) { src.buffer = buf; src.start(when, from, dur); }
    else { src.buffer = stretch(ctx, buf, from, dur, c.speed); src.start(when); }   /* outra velocidade com o tom da voz igual (como no preview) */
    const n = Math.max(2, Math.ceil(dur * 200) + 1), curve = new Float32Array(n);
    for (let i = 0; i < n; i++) curve[i] = clipGain(c, skip + (i / (n - 1)) * dur);
    g.gain.setValueCurveAtTime(curve, when, dur);
    src.connect(g).connect(m.strip(c.track).input); any = true;
    await new Promise((x) => setTimeout(x, 0));
  }
  if (!any) return null;
  m.apply(p, true);
  return ctx.startRendering();
}
/* muda a velocidade sem mudar o tom (WSOLA): janelas de 40 ms somadas meio a meio, cada uma deslizada até ±12 ms
   para casar com a anterior (sem o eco de fase) */
function stretch(ctx, buf, from, dur, rate) {
  const sr = buf.sampleRate, C = buf.numberOfChannels, s0 = Math.floor(from * sr), L = Math.max(1, Math.round(dur * sr));
  const inp = Array.from({ length: C }, (_, i) => buf.getChannelData(i)), N = inp[0].length;
  const out = ctx.createBuffer(C, L, sr), o = Array.from({ length: C }, (_, i) => out.getChannelData(i));
  const Wn = Math.round(sr * 0.04) & ~1, Hs = Wn / 2, tol = Math.round(sr * 0.012), win = new Float32Array(Wn);
  for (let j = 0; j < Wn; j++) win[j] = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / Wn);
  const mono = new Float32Array(N); for (let c = 0; c < C; c++) for (let i = 0; i < N; i++) mono[i] += inp[c][i];
  let prev = s0;
  for (let m = 0, op = 0; op < L; m++, op += Hs) {
    const nom = s0 + Math.round(m * Hs * rate);
    if (nom >= N) break;
    let best = nom;
    if (m > 0) {
      const nat = prev + Hs; let bc = -Infinity;
      for (let d = -tol; d <= tol; d += 2) {
        const cand = nom + d; if (cand < 0 || cand + Wn >= N || nat + Wn >= N) continue;
        let s = 0; for (let j = 0; j < Wn; j += 4) s += mono[nat + j] * mono[cand + j];
        if (s > bc) { bc = s; best = cand; }
      }
    }
    for (let c = 0; c < C; c++) { const a = inp[c], b = o[c]; for (let j = 0; j < Wn && op + j < L; j++) b[op + j] += (a[best + j] || 0) * win[j]; }
    prev = best;
  }
  return out;
}
/* ---------- exportar em tempo real (WebM, ou sem o codificador do WebCodecs): grava a montagem tocando ---------- */
/* h.264 high (o baseline 3.0 não grava 1080p), depois webm */
const MP4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2'], WEBM = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
let MIMES = [...MP4, ...WEBM];
/* quantos dados por segundo o vídeo leva (bitrate). A "Alta" é a base por tamanho do quadro; 60 q/s pedem uns 40% a
   mais. Grão, ruído e retícula são o pior caso da compressão (cada grão muda a cada quadro): com 9 Mbps em 1080p eles
   viravam lama (30/11/2026), daí a "Máxima" (40 Mbps em 1080p, 80 em 4K) e a "Alta" que subiu de 16 para 24 */
const QUALITY = { maxima: 1.67, alta: 1, media: 0.5, leve: 0.25 };
const RATE_OF = { h264: 1, h265: 0.6, av1: 0.5 };   /* o mesmo do mp4.js: codecs novos guardam o mesmo com menos */
function videoRate(W, H, fps, q) {
  const px = W * H, base = px > 4.2e6 ? 48e6 : px > 2.2e6 ? 32e6 : px > 1.2e6 ? 24e6 : 16e6;
  return base * Math.sqrt(Math.max(1, fps / 30)) * (QUALITY[q] || 1);
}
/* o projeto tem efeito, look ou grão: o que mais sofre na compressão */
const hasDetail = () => p.clips.some((c) => c.fx || c.post?.grain > 0);
function exportRealtime(o = xopts, skip = 0) {
  if (!p.clips.length || st.rec) return;
  const audioOnly = o.what === 'a', range = o.range === 'io' && p.range ? { ...p.range } : null;
  if (!skip) MIMES = audioOnly ? ['audio/webm;codecs=opus', 'audio/webm'] : o.container === 'webm' ? [...WEBM, ...MP4] : [...MP4, ...WEBM];
  const mime = MIMES.slice(skip).find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) { notice({ title: 'Sem gravador de vídeo', text: 'Este computador não grava vídeo pelo app', timeout: 6000 }); return; }
  /* resolução: o lado menor vira o escolhido (720, 1080…), mantendo a proporção do projeto */
  const short = Math.min(p.w, p.h), k = +o.res ? +o.res / short : 1;
  st.out = k !== 1 ? { w: Math.round(p.w * k / 2) * 2, h: Math.round(p.h * k / 2) * 2 } : null;
  play(false); seek(range ? range.in : 0); actx.resume();
  const W = st.out?.w || p.w, H = st.out?.h || p.h;
  const tracks = audioOnly ? recDest.stream.getAudioTracks() : [...$('comp').captureStream(p.fps).getVideoTracks(), ...recDest.stream.getAudioTracks()];
  const stream = new MediaStream(tracks);
  const rec = new MediaRecorder(stream, audioOnly ? { mimeType: mime, audioBitsPerSecond: 192000 } : { mimeType: mime, videoBitsPerSecond: videoRate(W, H, p.fps, o.quality) });
  const r = st.rec = { rec, chunks: [], mime, stream, cancel: false, err: null, range, audioOnly };
  rec.ondataavailable = (e) => { if (e.data.size) r.chunks.push(e.data); };
  rec.onerror = (e) => { r.err = e.error || true; play(false); };
  rec.onstop = () => {
    stream.getVideoTracks().forEach((t) => t.stop());
    st.rec = null; st.out = null; st.dirty = true; $('busy').hidden = true; $('exportBtn').disabled = !p.clips.length;
    if (r.err) {   /* o codificador deste formato falhou: tenta o próximo da lista */
      const next = MIMES.indexOf(mime) + 1;
      if (next < MIMES.length) { exportRealtime(o, next); return; }
      notice({ title: 'A exportação falhou', text: String(r.err.message || r.err), timeout: 8000 }); return;
    }
    if (r.cancel) return;
    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    const name = `${(o.name || p.name).replace(/[\\/:*?"<>|]+/g, '').trim() || 'video'}.${ext}`, len = range ? range.out - range.in : P.projectDur(p);
    saveBlob(new Blob(r.chunks, { type: mime }), name).then((saved) => showExported({
      title: audioOnly ? 'Áudio exportado' : 'Vídeo exportado', saved, fallback: name,
      meta: [durText(len), audioOnly ? null : `${W} × ${H}`, ext.toUpperCase()],
    }));
  };
  $('busyTitle').textContent = audioOnly ? 'Gravando o áudio…' : 'Gravando o vídeo…';
  $('busy').hidden = false; $('exportBtn').disabled = true;
  rec.start(250);
  setTimeout(() => { if (st.rec === r && !r.err) play(true); }, 150);   /* deixa as mídias saltarem para o começo */
}
/* janela de exportação (como o Quick Export / Deliver): nome, trecho, conteúdo, resolução, qualidade, formato */
let xopts = { name: '', range: 'tudo', what: 'av', res: '0', quality: 'alta', container: 'mp4', codec: 'h264', bg: 'preto' };
const CODEC_NAME = { h264: 'H.264', h265: 'H.265', av1: 'AV1' };
/* que codecs este computador grava (H.265 pede a placa de vídeo; o AV1 é pelo processador) */
let xsup = { h264: true, h265: false, av1: false };
function openExport() {
  if (!st.open || !p.clips.length || st.rec) return;
  const v = C.get().video;
  xopts = { ...xopts, name: p.name, quality: v.quality, container: v.container, range: p.range ? xopts.range : 'tudo' };
  $('xName').value = xopts.name; renderExport(); $('exportDlg').hidden = false; $('xName').focus(); $('xName').select();
  const { w, h } = outSize(xopts);
  Promise.all(['h265', 'av1'].map((k) => canEncodeMp4(w, h, p.fps, k))).then(([a, b]) => {
    xsup = { h264: true, h265: a, av1: b };
    if (!xsup[xopts.codec]) xopts.codec = 'h264';
    renderExport();
  });
}
/* resoluções de saída, pelo lado menor do quadro (vale também para vídeo em pé). As baixas dão o visual de vídeo antigo */
const XRES = [['0', 'Do projeto'], ['240', '240p'], ['360', '360p'], ['480', '480p'], ['720', '720p HD'], ['1080', '1080p Full HD'], ['1440', '1440p 2K'], ['2160', '2160p 4K']];
const xResName = (v) => (v === '0' ? `Do projeto, ${Math.min(p.w, p.h)}p` : XRES.find(([k]) => k === v)?.[1] || `${v}p`);
$('xResBtn').addEventListener('click', () => {
  const r = $('xResBtn').getBoundingClientRect();
  popupMenu(r.left, r.bottom + 4, XRES.map(([v]) => ({ label: xResName(v), checked: () => xopts.res === v, run: () => { xopts.res = v; renderExport(); } })), { anchor: $('xResBtn'), maxHeight: 320 });
});
function renderExport() {
  $('xResLabel').textContent = xResName(xopts.res);
  for (const g of $('exportDlg').querySelectorAll('[data-x]')) g.querySelectorAll('[data-v]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.v === xopts[g.dataset.x]));
    if (g.dataset.x === 'range' && b.dataset.v === 'io') b.disabled = !p.range;
    if (g.dataset.x === 'codec') b.disabled = !xsup[b.dataset.v];
  });
  const av = xopts.what !== 'a', dlg = $('exportDlg');
  dlg.querySelectorAll('[data-xvideo]').forEach((x) => { x.hidden = !av; });
  dlg.querySelectorAll('[data-xcodec]').forEach((x) => { x.hidden = !av || xopts.container !== 'mp4'; });
  dlg.querySelectorAll('[data-xpng]').forEach((x) => { x.hidden = !av || xopts.container !== 'png'; });
  dlg.querySelectorAll('[data-xenc]').forEach((x) => { x.hidden = !av || xopts.container === 'png'; });
  const d = xopts.range === 'io' && p.range ? p.range.out - p.range.in : P.projectDur(p), k = +xopts.res ? +xopts.res / Math.min(p.w, p.h) : 1;
  /* o tamanho do arquivo antes de exportar (vídeo pelo bitrate escolhido + o som em 192 kbps), e o aviso de qualidade
     quando o projeto tem efeito ou grão e a qualidade não é a Máxima */
  const enc = av && xopts.container !== 'png', { w: ow, h: oh } = outSize(xopts);
  const bps = !av ? 1536e3 : (videoRate(ow, oh, p.fps, xopts.quality) * (xopts.container === 'mp4' ? RATE_OF[xopts.codec] || 1 : 1) + 192e3);
  $('xSizeRow').hidden = !(enc || !av); $('xSize').textContent = `≈ ${Math.max(1, Math.round(bps * d / 8 / 1e6)).toLocaleString('pt-BR')} MB`;
  $('xHint').hidden = !enc || xopts.quality === 'maxima' || !hasDetail();
  $('xSum').textContent = `${P.timecode(d, p.fps)}, ${xopts.what === 'a' ? 'WAV, 48 kHz estéreo' : `${Math.round(p.w * k / 2) * 2} × ${Math.round(p.h * k / 2) * 2}, ${p.fps} q/s, ${xopts.container === 'mp4' ? `MP4 ${CODEC_NAME[xopts.codec]}` : xopts.container === 'png' ? `${Math.max(1, Math.round(d * p.fps))} PNG num ZIP${xopts.bg === 'transparente' ? ', fundo transparente' : ''}` : 'WebM'}`}${xopts.what === 'a' ? '' : xopts.container === 'webm' ? ', grava em tempo real' : xopts.container === 'png' ? ', som em WAV junto' : ', quadro a quadro, com som'}`;
}
$('exportDlg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'), g = b?.closest('[data-x]');
  if (b && g && !b.disabled) { xopts[g.dataset.x] = b.dataset.v; renderExport(); }
  if (e.target.closest('#xUseMax')) { xopts.quality = 'maxima'; renderExport(); }
  if (e.target === $('exportDlg')) $('exportDlg').hidden = true;
});
$('exportDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); $('exportDlg').hidden = true; } });
$('xName').addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });   /* Esc sobe e fecha a janela */
$('xClose').addEventListener('click', () => { $('exportDlg').hidden = true; });
$('xCancel').addEventListener('click', () => { $('exportDlg').hidden = true; });
$('exportForm').addEventListener('submit', (e) => { e.preventDefault(); xopts.name = $('xName').value.trim(); $('exportDlg').hidden = true; exportVideo(xopts); });
function finishRecording() {
  const r = st.rec; if (!r) return;
  play(false);
  if (r.rec.state !== 'inactive') r.rec.stop();
}
$('exportBtn').addEventListener('click', openExport);
$('busyCancel').addEventListener('click', () => { if (st.conv) { st.conv.cancel = true; return; } if (st.rec) { st.rec.cancel = true; if (!st.rec.frames) finishRecording(); } else if (cap.worker) stopCaptions(true); });

/* ---------- legenda automática: o Whisper ouve a mistura do áudio (no computador) e vira títulos de legenda ----------
   A mistura sai de um OfflineAudioContext a 16 kHz mono (o que o Whisper ouve), com cada clipe no lugar, velocidade
   e volume; faixas mudas e clipes desativados ficam de fora (solo vale). O modelo vem do Hugging Face só na
   primeira vez (fica no IndexedDB do app: modelos.js). As legendas entram numa faixa de vídeo nova, "Legendas", num passo só do
   histórico. */
const cap = { worker: null, stop: null, opts: { lang: '', model: 'base', range: 'tudo', style: 'layout', to: '', keep: 'sim' }, tr: { track: null, from: 'pt', to: 'pt' } };
const CAP_STYLE = {
  caixa: { size: 5, weight: 600, box: true, boxColor: '#0b0b0c', color: '#ffffff' },
  contorno: { size: 5.5, weight: 800, box: false, color: '#ffffff', stroke: 12, strokeColor: '#0b0b0c' },
  limao: { size: 5, weight: 700, box: true, boxColor: '#c6ff00', color: '#0b0b0c' },
  karaoke: { size: 5.5, weight: 800, box: false, color: '#ffffff', stroke: 10, strokeColor: '#0b0b0c', anim: 'karaoke', kColor: '#c6ff00' },
};
const modelCached = (model) => hasModel(MODELS[model]);
const langName = (id) => langOf(id)?.name || id.toUpperCase();
function openCaptions() {
  if (!st.open || st.rec || cap.worker) return;
  if (!p.clips.some((c) => (c.kind === 'video' || c.kind === 'audio') && !c.off)) { notice({ title: 'Sem fala para ouvir', text: 'Ponha um vídeo ou um áudio na linha do tempo antes', timeout: 4000 }); return; }
  if (!p.range) cap.opts.range = 'tudo';
  renderCaptions(); $('capDlg').hidden = false; $('capDlg').querySelector('[type=submit]').focus();
}
/* os botões de escolha das caixas: o escolhido aceso; "Outro ▾" mostra o idioma escolhido na lista */
function paintChoices(dlg, opts) {
  for (const g of dlg.querySelectorAll('[data-c]')) {
    const more = g.querySelector('[data-more]'), fixed = [...g.querySelectorAll('[data-v]')].some((b) => b.dataset.v === opts[g.dataset.c]);
    g.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === opts[g.dataset.c])));
    if (more) { more.setAttribute('aria-pressed', String(!fixed)); more.textContent = fixed ? 'Outro ▾' : `${langName(opts[g.dataset.c])} ▾`; }
  }
}
/* a lista dos 39 idiomas, no menu do app */
function pickLang(btn, opts, key, after) {
  const r = btn.getBoundingClientRect();
  popupMenu(r.left, r.bottom + 4, SPEECH.map((l) => ({ label: l.name, checked: () => opts[key] === l.id, run: () => { opts[key] = l.id; after(); } })), { anchor: btn, maxHeight: 320 });
}
async function renderCaptions() {
  paintChoices($('capDlg'), cap.opts);
  $('capDlg').querySelector('[data-c="range"] [data-v="io"]').disabled = !p.range;
  $('capKeep').hidden = !cap.opts.to;
  const [a, b] = capRange(), m = cap.opts.model, o = cap.opts;
  const ready = await modelCached(m), mtReady = o.to ? await hasModel(MT_MODEL) : true;
  /* uma linha só: quanto áudio e, se falta algo, quanto baixa na primeira vez (o resto está no "?" do título) */
  const dl = (ready ? 0 : MODEL_MB[m]) + (mtReady ? 0 : MT_MB), len = b - a;
  $('capSum').textContent = `${Math.floor(len / 60)}:${String(Math.round(len % 60)).padStart(2, '0')} de áudio${dl ? `, baixa ${dl >= 1000 ? `${(dl / 1000).toFixed(1).replace('.', ',')} GB` : `${dl} MB`} na primeira vez` : ''}`;
}
const capRange = () => (cap.opts.range === 'io' && p.range ? [p.range.in, p.range.out] : [0, P.projectDur(p)]);
$('capDlg').addEventListener('click', (e) => {
  const more = e.target.closest('[data-more]');
  if (more) { const k = more.closest('[data-c]').dataset.c; pickLang(more, cap.opts, k, renderCaptions); return; }
  const b = e.target.closest('[data-v]'), g = b?.closest('[data-c]');
  if (b && g && !b.disabled) { cap.opts[g.dataset.c] = b.dataset.v; renderCaptions(); }
  if (e.target === $('capDlg')) $('capDlg').hidden = true;
});
$('capDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); $('capDlg').hidden = true; } });
$('capClose').addEventListener('click', () => { $('capDlg').hidden = true; });
$('capCancel').addEventListener('click', () => { $('capDlg').hidden = true; });
$('capOpen').addEventListener('click', openCaptions);
$('capForm').addEventListener('submit', (e) => { e.preventDefault(); $('capDlg').hidden = true; runCaptions(); });

/* a mistura do trecho [a, b], mono a 16 kHz */
async function mixdown(a, b) {
  const SR = 16000, ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil((b - a) * SR)), SR);
  const solo = p.tracks.some((t) => t.solo), bufs = new Map();
  for (const c of p.clips) {
    if ((c.kind !== 'video' && c.kind !== 'audio') || c.off || c.boom || !(c.vol > 0)) continue;
    const t = P.trackOf(p, c.track); if (!t || t.muted || (solo && !t.solo)) continue;
    if (P.clipEnd(c) <= a || c.start >= b) continue;
    const m = media.get(c.media); if (!m) continue;
    if (!bufs.has(m.id)) bufs.set(m.id, await fetch(m.url).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).catch(() => null));   /* vídeo sem som: fica de fora */
    const buf = bufs.get(m.id); if (!buf) continue;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = c.speed; g.gain.value = c.vol;
    src.connect(g).connect(ctx.destination);
    const skip = Math.max(0, a - c.start);   /* o clipe começa antes do trecho: pula o pedaço de fora */
    src.start(Math.max(0, c.start - a), c.in + skip * c.speed, Math.max(0, c.out - c.in - skip * c.speed));
  }
  return (await ctx.startRendering()).getChannelData(0);
}
/* ---------- o pacote de IA ----------
   A IA (legenda, tradução, Remover fundo) roda num pacote de 27 MB que não vem no instalador: na primeira vez,
   baixamos aqui, com a barra de progresso; o app confere cada arquivo antes de usar. true: pronto para usar */
let iaWait = false;
async function ensureIa() {
  const ia = window.effectsApp?.ia; if (!ia) return true;   /* fora do app (navegador): os arquivos estão junto */
  const s = await ia.status().catch(() => ({ ready: false, size: 0 }));
  if (s.ready) return true;
  const total = s.size || 27.5e6;
  iaWait = true; $('busy').hidden = false; $('busyTitle').textContent = 'Baixando o pacote de IA…';
  setBusy(0, `0 de ${mb(total)} MB, só na primeira vez`, 'Baixando');
  const off = ia.onProgresso(({ loaded, total: t }) => setBusy(loaded / t, `${mb(loaded)} de ${mb(t)} MB, só na primeira vez`, 'Baixando'));
  try {
    const r = await ia.baixar();
    if (!r.ok && !r.cancelled) notice({ title: 'Não deu para baixar o pacote de IA', text: /fetch|net::|HTTP|ENOTFOUND|network/i.test(r.error || '') ? 'Sem internet. Conecte e tente de novo' : r.error, timeout: 7000 });
    return !!r.ok;
  } finally { off(); iaWait = false; $('busy').hidden = true; }
}
$('busyCancel').addEventListener('click', () => { if (iaWait) window.effectsApp?.ia?.cancelar(); });
/* a caixa de progresso (gravar, baixar, ouvir): k de 0 a 1, ou null quando ainda não dá para medir (listras) */
/* verb: o que está acontecendo, ao lado do percentual ("Baixando 12%") */
function setBusy(k, text, verb = '') {
  const bar = $('busyBar'), on = k !== null && k !== undefined, pct = on ? Math.round(Math.max(0, Math.min(1, k)) * 100) : 0;
  bar.classList.toggle('is-wait', !on);
  bar.style.setProperty('--k', `${pct}%`);
  if (on) bar.setAttribute('aria-valuenow', String(pct)); else bar.removeAttribute('aria-valuenow');
  $('busyVerb').textContent = verb; $('busyPct').textContent = on ? `${pct}%` : '';
  $('busyText').textContent = text;
}
const mb = (b) => (b / 1e6).toFixed(b < 1e7 ? 1 : 0).replace('.', ',');
/* o download de um modelo na caixa de progresso: soma os arquivos, usa o tamanho conhecido (o total cresce
   conforme cada arquivo começa, e o número pularia) e mostra quanto falta. Já baixado: só a leitura do disco */
function showDownload(dl, d, ready, totalMb, what) {
  dl.files ??= new Map(); dl.files.set(d.file, [d.loaded || 0, d.total || 0]);
  let l = 0, t = 0; for (const [x, y] of dl.files.values()) { l += x; t += y; }
  if (ready) { $('busyTitle').textContent = `Carregando o ${what}…`; setBusy(null, ''); return; }
  t = Math.max(t, totalMb * 1e6);
  const now = performance.now(); dl.t0 ??= now; dl.l0 ??= l;
  const rate = now - dl.t0 > 800 ? (l - dl.l0) / ((now - dl.t0) / 1000) : 0, left = rate > 0 ? (t - l) / rate : 0;
  $('busyTitle').textContent = `Baixando o ${what}…`;
  setBusy(l / t, [`${mb(l)} de ${mb(t)} MB`, left > 1 && `faltam ${left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`}`].filter(Boolean).join(', '), 'Baixando');
}
function stopCaptions(cancel) {
  cap.worker?.terminate(); cap.worker = null;
  const f = cap.stop; cap.stop = null; f?.();   /* a tradução esperando: termina sem resultado */
  $('busy').hidden = true; $('exportBtn').disabled = !p.clips.length;
  if (cancel) announce('Cancelado');
}
async function runCaptions() {
  const [a, b] = capRange(); if (b - a < 0.3) return;
  if (!(await ensureIa())) return;
  const o = { ...cap.opts }, chunks = [];
  const ready = await modelCached(o.model), dl = {};
  let lang = o.lang;
  $('busyTitle').textContent = 'Preparando o áudio…'; setBusy(null, '');
  $('busy').hidden = false; $('exportBtn').disabled = true; play(false);
  cap.worker = new Worker(new URL('./ouvir.js', import.meta.url), { type: 'module' });
  const w = cap.worker;
  let audio;
  try { audio = await mixdown(a, b); } catch { stopCaptions(); notice({ title: 'Não deu para ler o áudio', text: 'Confira se as mídias ainda abrem', timeout: 5000 }); return; }
  if (cap.worker !== w) return;   /* cancelou enquanto misturava */
  const windows = windowsOf(audio, 16000);
  if (!windows.length) { stopCaptions(); notice({ title: 'Não ouvimos fala neste trecho', text: 'O áudio está em silêncio ou muito baixo', timeout: 5000 }); return; }
  w.onmessage = async ({ data: d }) => {
    if (cap.worker !== w) return;
    if (d.type === 'baixando') showDownload(dl, d, ready, MODEL_MB[o.model], 'modelo de voz');
    else if (d.type === 'idioma') { lang = d.lang; announce(`Fala em ${langName(lang)}`); }
    else if (d.type === 'ouvindo') {
      chunks.push(...d.chunks);
      $('busyTitle').textContent = lang && !o.lang ? `Ouvindo a fala (${langName(lang).toLowerCase()})…` : 'Ouvindo a fala…';
      setBusy(d.k, 'No seu computador', 'Ouvindo');
    } else if (d.type === 'pronto') {
      stopCaptions();
      const said = chunks.map((c) => ({ ...c, s: c.s + a, e: Math.min(c.e, b - a) + a })), caps = toCaptions(said);
      if (!caps.length || !o.to || o.to === lang) {
        if (o.to && o.to === lang) notice({ title: `A fala já está em ${langName(lang).toLowerCase()}`, text: 'As legendas saíram sem tradução', timeout: 5000 });
        placeCaptions(caps, o, '', lang); return;
      }
      if (!langOf(lang)) { placeCaptions(caps, o, '', lang); notice({ title: `Não traduzimos do idioma "${lang}"`, text: 'As legendas saíram no idioma da fala', timeout: 6000 }); return; }
      /* traduz a frase inteira que o Whisper ouviu (com contexto) e só depois corta em legendas, no mesmo tempo */
      const texts = await translate(said.map((c) => c.text), lang, o.to); if (!texts) return;
      const out = toCaptions(said.map((c, i) => ({ ...c, text: texts[i] })));
      if (o.keep === 'sim') putCaptionTrack(caps, o, 'Legenda', lang, lang);
      putCaptionTrack(out, o, 'Tradução', o.to, lang);
      st.sel = null; st.multi.clear(); commit();
      notice({ title: `${out.length} legendas traduzidas`, text: `De ${langName(lang).toLowerCase()} para ${langName(o.to).toLowerCase()}${o.keep === 'sim' ? ', com a original em outra faixa' : ''}`, timeout: 6000 });
    } else if (d.type === 'erro') {
      console.error('legenda automática:', d.msg); stopCaptions();
      notice({ title: 'Não deu para criar as legendas', text: /fetch|network|Failed to/i.test(d.msg) ? 'Sem internet para baixar o modelo de voz na primeira vez. Conecte e tente de novo' : d.msg, timeout: 7000 });
    }
  };
  w.onerror = (e) => { if (cap.worker !== w) return; stopCaptions(); notice({ title: 'Não deu para criar as legendas', text: e.message || 'O motor de voz não abriu', timeout: 7000 }); };
  $('busyTitle').textContent = 'Carregando o modelo de voz…'; setBusy(null, '');
  w.postMessage({ audio, model: o.model, lang: o.lang || null, windows }, [audio.buffer]);
}
/* traduz as frases no computador (traduzir.js); devolve null se cancelar ou der erro */
async function translate(texts, from, to) {
  if (!(await ensureIa())) return null;
  return new Promise((done) => {
    const w = new Worker(new URL('./traduzir.js', import.meta.url), { type: 'module' }), dl = {};
    cap.worker = w; cap.stop = () => done(null);
    $('busy').hidden = false; $('exportBtn').disabled = true; play(false);
    $('busyTitle').textContent = 'Carregando o tradutor…'; setBusy(null, '');
    let ready = false; hasModel(MT_MODEL).then((r) => { ready = r; });
    const fail = (msg) => { console.error('tradução:', msg); cap.stop = null; stopCaptions(); done(null); notice({ title: 'Não deu para traduzir', text: /fetch|network|Failed to/i.test(msg) ? 'Sem internet para baixar o tradutor na primeira vez. Conecte e tente de novo' : msg, timeout: 7000 }); };
    w.onmessage = ({ data: d }) => {
      if (cap.worker !== w) return;
      if (d.type === 'baixando') showDownload(dl, d, ready, MT_MB, 'tradutor');
      else if (d.type === 'traduzindo') { $('busyTitle').textContent = `Traduzindo para ${langName(to).toLowerCase()}…`; setBusy(d.k, 'No seu computador', 'Traduzindo'); }
      else if (d.type === 'pronto') { cap.stop = null; stopCaptions(); done(d.texts); }
      else if (d.type === 'erro') fail(d.msg);
    };
    w.onerror = (e) => { if (cap.worker === w) fail(e.message || 'O tradutor não abriu'); };
    w.postMessage({ texts: texts.map((t) => t.replace(/\s+/g, ' ').trim()), src: langOf(from).nllb, tgt: langOf(to).nllb });
  });
}
/* uma faixa nova de legendas: no lugar "Legenda" ou "Tradução" do layout (estilo "Do layout"), ou no estilo escolhido */
function putCaptionTrack(caps, o, as, lang, orig) {
  const slot = o.style === 'layout' ? slotNamed(curLayout(), as) : null, trans = as === 'Tradução';
  const tr = P.addTrack(p, 'video'); tr.name = trans ? `Legendas, ${langName(lang)}` : 'Legendas'; tr.text = true;
  if (lang) tr.lang = lang;
  if (orig) tr.orig = orig;
  const style = slot ? { ...slot.o, anim: 'nenhuma' } : { anim: 'nenhuma', ...CAP_STYLE[o.style] || CAP_STYLE.caixa, align: 'center' };
  for (const k of caps) {
    const c = P.addGenerated(p, 'title', tr.id, k.s, { ...style, text: k.text });
    c.start = P.snapFrame(p, k.s); c.x = slot?.x || 0; c.y = slot ? slot.y : trans ? 27 : 36; if (slot?.scale) c.scale = slot.scale;
    c.name = k.text.replace('\n', ' ');
    P.setImageDur(p, c, Math.max(1 / p.fps, P.snapFrame(p, k.e) - c.start));
  }
  return tr;
}
function placeCaptions(caps, o, fromFile = '', lang = '') {
  if (!caps.length) { notice({ title: fromFile ? 'Nenhuma legenda no arquivo' : 'Não ouvimos fala neste trecho', text: fromFile ? 'Confira se é um SRT ou WebVTT' : 'Tente outro idioma ou a precisão alta', timeout: 5000 }); return; }
  putCaptionTrack(caps, o, 'Legenda', lang, lang);
  st.sel = null; st.multi.clear(); commit();
  notice({ title: `${caps.length} legendas ${fromFile ? 'importadas' : 'criadas'}`, text: fromFile ? `De ${fromFile}, na faixa Legendas` : 'Na faixa Legendas: clique numa para corrigir o texto', timeout: 5000 });
}

/* ---------- traduzir legendas que já estão numa faixa (também de volta ao idioma original) ---------- */
function openTranslate() {
  if (!st.open || st.rec || cap.worker) return;
  const id = captionTrack();
  if (!id) { notice({ title: 'Nenhuma legenda para traduzir', text: 'Crie com a legenda automática, importe um arquivo ou escolha um título da faixa', timeout: 5000 }); return; }
  const tr = P.trackOf(p, id), from = tr.lang && langOf(tr.lang) ? tr.lang : 'pt';
  cap.tr = { track: id, from, to: tr.orig && tr.orig !== from ? 'orig' : from === 'pt' ? 'en' : 'pt' };
  renderTranslate(); $('trDlg').hidden = false; $('trDlg').querySelector('[type=submit]').focus();
}
async function renderTranslate() {
  const t = cap.tr, tr = P.trackOf(p, t.track), orig = $('trDlg').querySelector('[data-v="orig"]');
  orig.hidden = !tr?.orig || tr.orig === t.from; if (orig.hidden && t.to === 'orig') t.to = t.from === 'pt' ? 'en' : 'pt';
  if (tr?.orig) orig.textContent = `Original (${langName(tr.orig).toLowerCase()})`;
  paintChoices($('trDlg'), t);
  const n = P.onTrack(p, t.track).filter((c) => c.kind === 'title' && c.title.text.trim()).length, ready = await hasModel(MT_MODEL);
  $('trSum').textContent = `${n} legendas da faixa ${tr?.name || t.track}, tradutor: ${ready ? 'já está no computador' : `baixa uma vez, cerca de ${MT_MB} MB`}`;
}
$('trDlg').addEventListener('click', (e) => {
  const more = e.target.closest('[data-more]');
  if (more) { pickLang(more, cap.tr, more.closest('[data-c]').dataset.c, renderTranslate); return; }
  const b = e.target.closest('[data-v]'), g = b?.closest('[data-c]');
  if (b && g) { cap.tr[g.dataset.c] = b.dataset.v; renderTranslate(); }
  if (e.target === $('trDlg')) $('trDlg').hidden = true;
});
$('trDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); $('trDlg').hidden = true; } });
$('trClose').addEventListener('click', () => { $('trDlg').hidden = true; });
$('trCancel').addEventListener('click', () => { $('trDlg').hidden = true; });
$('trOpen').addEventListener('click', openTranslate);
$('trForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('trDlg').hidden = true;
  const t = { ...cap.tr }, tr = P.trackOf(p, t.track), to = t.to === 'orig' ? tr.orig : t.to;
  if (to === t.from) { notice({ title: `As legendas já estão em ${langName(to).toLowerCase()}`, timeout: 4000 }); return; }
  const caps = P.onTrack(p, t.track).filter((c) => c.kind === 'title' && c.title.text.trim()).map((c) => ({ s: c.start, e: P.clipEnd(c), text: c.title.text }));
  if (!caps.length) return;
  const texts = await translate(caps.map((c) => c.text), t.from, to); if (!texts) return;
  putCaptionTrack(caps.map((c, i) => ({ ...c, text: rewrap(texts[i]) })), { style: 'layout' }, 'Tradução', to, tr.orig || t.from);
  st.sel = null; st.multi.clear(); commit();
  notice({ title: `${caps.length} legendas traduzidas`, text: `De ${langName(t.from).toLowerCase()} para ${langName(to).toLowerCase()}, numa faixa nova`, timeout: 6000 });
});

/* ---------- legendas em arquivo: importar e exportar SRT e WebVTT (legendas.js) ---------- */
$('capFile').addEventListener('change', async () => {
  const f = $('capFile').files[0]; $('capFile').value = '';
  if (!f || !st.open) return;
  if (f.size > 8e6) { notice({ title: 'Arquivo grande demais', text: 'Legendas em SRT ou WebVTT passam pouco de alguns KB; este tem mais de 8 MB', timeout: 5000 }); return; }
  const caps = parseCaptions(await f.text()).map((c) => ({ ...c, text: c.text.slice(0, 400) })).slice(0, 20000);
  placeCaptions(caps, cap.opts, f.name);
});
/* a faixa de legendas: a do clipe escolhido, se for título; senão a chamada "Legendas"; senão a que tem mais títulos */
function captionTrack() {
  const c = selClip(); if (c?.kind === 'title') return c.track;
  const named = p.tracks.find((t) => t.name === 'Legendas' && p.clips.some((o) => o.track === t.id && o.kind === 'title'));
  if (named) return named.id;
  const n = (t) => p.clips.filter((o) => o.track === t.id && o.kind === 'title').length;
  return [...p.tracks].sort((a, b) => n(b) - n(a)).find((t) => n(t) > 0)?.id || null;
}
function exportCaptions(kind) {
  const tr = captionTrack();
  if (!tr) { notice({ title: 'Nenhuma legenda para exportar', text: 'Crie com a legenda automática, importe um arquivo ou ponha títulos numa faixa', timeout: 5000 }); return; }
  const caps = P.onTrack(p, tr).filter((c) => c.kind === 'title' && !c.off && c.title.text.trim()).map((c) => ({ s: c.start, e: P.clipEnd(c), text: c.title.text.trim() }));
  const body = kind === 'vtt' ? writeVtt(caps) : writeSrt(caps);
  download(new Blob([body], { type: 'text/plain;charset=utf-8' }), `${fileName(p.name)} - legendas.${kind}`, 'Legendas exportadas', [`${caps.length} legendas`, kind === 'vtt' ? 'WebVTT' : 'SRT']);
  announce(`${caps.length} legendas exportadas em ${kind.toUpperCase()}`);
}
const fileName = (s) => s.replace(/[\\/:*?"<>|]+/g, '').trim() || 'projeto';
function download(blob, name, title, meta = []) {
  saveBlob(blob, name).then((saved) => showExported({ title, saved, fallback: name, meta }));
}

/* ---------- marcadores: nome, cor e relatório em CSV ---------- */
const MARK_NAMES = { '#4fa3ff': 'Azul', '#c6ff00': 'Limão', '#ff6b5e': 'Vermelho', '#e8c547': 'Amarelo', '#8b5cf6': 'Violeta', '#3fd17a': 'Verde' };
function markerMenu(m, x, y) {
  popupMenu(x, y, [
    { label: 'Anotação…', run: () => openMarker(m) },
    { sep: true },
    ...P.MARK_COLORS.map((col) => ({ label: MARK_NAMES[col] || col, checked: () => m.color === col, run: () => { m.color = col; commit(); } })),
    { sep: true },
    { label: 'Excluir o marcador', run: () => { p.markers = p.markers.filter((o) => o !== m); commit(); } },
  ]);
}
/* relatório dos marcadores (como o Export Markers as CSV do FilmCraft): abre no Excel ou Planilhas.
   Texto que começa com = + - @ ganha um apóstrofo, para a planilha não rodar como fórmula */
function exportMarkers() {
  const cell = (v, text) => { let s = String(v); if (text && /^\s*[=+\-@]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['Projeto', 'Nº', 'Nome', 'Anotação', 'Cor', 'Timecode', 'Segundos'].map((h) => cell(h)).join(',')];
  [...p.markers].sort((a, b) => a.t - b.t).forEach((m, i) => rows.push([cell(p.name, true), cell(i + 1), cell(m.name || '', true), cell(m.note || '', true), cell(MARK_NAMES[m.color] || m.color, true), cell(P.timecode(m.t, p.fps)), cell(m.t.toFixed(3))].join(',')));
  download(new Blob(['\uFEFF' + rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }), `${fileName(p.name)} - marcadores.csv`, 'Marcadores exportados', [`${p.markers.length} marcadores`, 'CSV']);
  announce(`${p.markers.length} marcadores exportados`);
}
/* cartão do marcador (como no DaVinci): timecode, nome e a anotação inteira, em linhas */
function showMarkCard(m, el) {
  let card = $('markCard');
  if (!card) { card = Object.assign(document.createElement('div'), { id: 'markCard', className: 'mcard' }); card.setAttribute('role', 'tooltip'); document.body.append(card); }
  card.innerHTML = '<span class="mcard__tc"></span><b class="mcard__name"></b><p class="mcard__note"></p><span class="mcard__hint">Dois cliques para editar</span>';
  card.style.setProperty('--mc', m.color);
  card.querySelector('.mcard__tc').textContent = P.timecode(m.t, p.fps);
  card.querySelector('.mcard__name').textContent = m.name || 'Marcador';
  const note = card.querySelector('.mcard__note'); note.textContent = m.note || ''; note.hidden = !m.note;
  card.hidden = false;
  const r = el.getBoundingClientRect(), w = card.offsetWidth;
  card.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left - 6))}px`; card.style.top = `${r.bottom + 6}px`;
}
const hideMarkCard = () => { const c = $('markCard'); if (c) c.hidden = true; };
addEventListener('pointerdown', hideMarkCard, true);

/* ---------- marcador com anotação (como o Add and Modify Marker do DaVinci): nome, texto livre e cor ---------- */
let markEdit = null;
$('markColors').innerHTML = P.MARK_COLORS.map((c) => `<button type="button" data-mc="${c}" style="background:${c}" aria-label="${MARK_NAMES[c] || c}" data-title="${MARK_NAMES[c] || c}"></button>`).join('');
$('markColors').addEventListener('click', (e) => { const b = e.target.closest('[data-mc]'); if (b && markEdit) { markEdit.color = b.dataset.mc; paintMarkColors(); } });
const paintMarkColors = () => $('markColors').querySelectorAll('[data-mc]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mc === markEdit?.color)));
function openMarker(m) {
  play(false);
  markEdit = { m, color: m.color };
  $('markTc').textContent = P.timecode(m.t, p.fps); $('markName').value = m.name || ''; $('markNote').value = m.note || '';
  paintMarkColors(); $('markDlg').hidden = false; (m.name ? $('markNote') : $('markName')).focus();
}
const closeMarker = () => { $('markDlg').hidden = true; markEdit = null; };
$('markForm').addEventListener('submit', (e) => {
  e.preventDefault(); if (!markEdit) return;
  const { m, color } = markEdit; m.name = $('markName').value.trim(); m.note = $('markNote').value.trim(); m.color = color;
  closeMarker(); commit(); announce('Marcador salvo');
});
$('markDel').addEventListener('click', () => { if (!markEdit) return; p.markers = p.markers.filter((o) => o !== markEdit.m); closeMarker(); commit(); });
$('markCancel').addEventListener('click', closeMarker); $('markClose').addEventListener('click', closeMarker);
$('markDlg').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeMarker(); } if (e.key === 'Enter' && e.ctrlKey) $('markForm').requestSubmit(); });
$('markDlg').addEventListener('pointerdown', (e) => { if (e.target === $('markDlg')) closeMarker(); });
/* o marcador perto do cursor (até meio segundo), ou um novo ali */
const markerNear = () => p.markers.find((m) => Math.abs(m.t - st.t) <= Math.max(0.5, 6 / st.pps));
function markerEdit() { if (!st.open) return; let m = markerNear(); if (!m) { P.toggleMarker(p, st.t); m = markerNear(); commit(); } if (m) openMarker(m); }
function markerDel() { const m = markerNear(); if (m) { p.markers = p.markers.filter((o) => o !== m); commit(); announce('Marcador excluído'); } }

/* ---------- comandos trazidos do DaVinci (menu de cima) ---------- */
/* o clipe de trabalho: o escolhido, ou o de cima que estiver no cursor */
const workClip = () => { const c = selClip(); if (c && st.t >= c.start && st.t <= P.clipEnd(c)) return c; return p.tracks.filter((t) => !t.locked && !t.hidden).map((t) => P.clipAt(p, t.id, st.t)).find(Boolean) || c; };
async function saveAs() {
  const name = await ask('Salvar como', `${p.name} (cópia)`); if (!name?.trim()) return;
  await saveNow(); const id = await B.duplicateProject(p.id, name.trim()); if (id) { await openProject(id); announce(`Salvo como ${name.trim()}`); }
}
function rippleCut() { if (!selected().length) return; copySel(false); removeSel(true); announce('Recortado, e o buraco fechou'); }
/* colar os ajustes (como o Paste Attributes): cor, efeito, acabamento, transformar, encaixe e volume do clipe copiado */
/* ---------- suporte (Ajuda → Suporte) ----------
   Dois caminhos: falar com a equipe por e-mail, ou o GitHub para quem relata bug, ideia ou falha de segurança (esta
   em particular, só a equipe vê). Os dados do computador vão só se a pessoa marcar, e ela vê o texto antes; nada sai
   sozinho: o app abre o e-mail ou o formulário já preenchidos e a pessoa revisa e envia */
const GH = 'https://github.com/sfl-creatives/atualizacoes/issues/new';
const SEC = 'https://github.com/sfl-creatives/SFL-Creatives/security/advisories/new';
let sup = { kind: 'Problema', info: null };
/* o nome do sistema pela versão (o Windows 11 ainda diz 10.0, com a compilação 22000 ou mais) */
function osName(i) {
  if (i.platform === 'win32') { const b = +String(i.system).split('.')[2] || 0; return `Windows ${b >= 22000 ? 11 : 10} (${i.system})`; }
  if (i.platform === 'darwin') return `macOS ${i.system}`;
  return `Linux ${i.system}`;
}
/* a placa de vídeo pelo WebGL (o nome que o Chromium mostra) e o que o computador suporta */
async function machine() {
  const i = (await app?.sysInfo?.().catch(() => null)) || { app: '?', platform: navigator.platform, system: '', cpu: '', cores: navigator.hardwareConcurrency, ram: navigator.deviceMemory || '?' };
  let gpu = '', gl2 = false, flt = false;
  try {
    const g = new OffscreenCanvas(1, 1).getContext('webgl2'); gl2 = !!g;
    if (g) { const x = g.getExtension('WEBGL_debug_renderer_info'); gpu = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); flt = !!g.getExtension('EXT_color_buffer_float'); }
  } catch (e) { /* sem WebGL */ }
  let h264 = false; try { h264 = !!(await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1920, height: 1080, bitrate: 8e6 })).supported; } catch (e) { /* sem WebCodecs */ }
  return [
    `Safelayer Creatives© ${i.app} (${i.portable ? 'portátil' : 'instalador'}), Safelayer Cut`,
    `Sistema: ${osName(i)}, ${i.arch || ''}`,
    `Processador: ${i.cpu || '?'} (${i.cores} núcleos)`,
    `Memória: ${i.ram} GB`,
    `Placa de vídeo: ${gpu || '?'}${i.gpuIds ? ` [${i.gpuIds}]` : ''}`,
    `Tela: ${screen.width} × ${screen.height}, escala ${devicePixelRatio}`,
    `Suporte: WebGL2 ${gl2 ? 'sim' : 'não'}, fluxo óptico ${flt ? 'sim' : 'não'}, H.264 ${h264 ? 'sim' : 'não'}`,
    `Electron ${i.electron || '?'}, Chromium ${i.chrome || '?'}, idioma ${navigator.language}`,
  ].join('\n');
}
async function openSupport() {
  $('supDlg').hidden = false;
  $('supMail').hidden = !(await app?.sysInfo?.().catch(() => null))?.support && !!app;
  if (!sup.info) { $('supInfo').textContent = 'Lendo o computador…'; sup.info = await machine(); }
  $('supInfo').textContent = sup.info;
  setTimeout(() => $('supMsg').focus(), 0);
}
const supWith = () => $('supSend').getAttribute('aria-checked') === 'true';
const closeSup = () => { $('supDlg').hidden = true; };
$('supKind').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; sup.kind = b.dataset.v; $('supKind').querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
$('supSend').addEventListener('click', () => $('supSend').setAttribute('aria-checked', String(!supWith())));
$('supShow').addEventListener('click', () => { const on = $('supInfo').hidden; $('supInfo').hidden = !on; $('supShow').textContent = on ? 'Esconder' : 'Ver o que vai'; });
$('supMsg').addEventListener('keydown', (e) => e.stopPropagation());
$('supMailBtn').addEventListener('click', () => {
  const msg = $('supMsg').value.trim();
  if (!msg) { $('supMsg').focus(); return; }
  const body = `${msg}\n\n${supWith() ? `--- Computador ---\n${sup.info}\n` : ''}`;
  app?.mail({ subject: `${sup.kind}: ${msg.split('\n')[0].slice(0, 70)}`, body }); closeSup(); announce('Abrindo o seu e-mail');
});
/* GitHub: o formulário do repositório dos instaladores, já preenchido (versão, software, distribuição, computador) */
function openGh(tpl) {
  const i = sup.info || '', ver = (i.match(/Creatives© ([\d.]+)/) || [])[1] || '', q = new URLSearchParams({ template: tpl, software: 'Safelayer Cut' });
  if (tpl === 'bug.yml') {
    q.set('versao', ver); q.set('distribuicao', /portátil/.test(i) ? 'Portátil' : 'Instalador');
    q.set('sistema', (i.match(/Sistema: ([^\n]+)/) || [])[1] || '');
    if (supWith()) q.set('computador', i);
    if ($('supMsg').value.trim()) q.set('esperado', $('supMsg').value.trim());
  }
  app?.open(`${GH}?${q}`); closeSup();
}
$('supBug').addEventListener('click', () => openGh('bug.yml'));
$('supIdea').addEventListener('click', () => openGh('sugestao.yml'));
$('supSec').addEventListener('click', () => { app?.open(SEC); closeSup(); });
$('supClose').addEventListener('click', closeSup);
$('supDlg').addEventListener('pointerdown', (e) => { if (e.target === $('supDlg')) closeSup(); });
$('supDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSup(); } });
/* ---------- copiar e colar os ajustes (o "Colar atributos" dos editores profissionais) ----------
   Copiar os ajustes guarda tudo o que foi feito num clipe; Colar os ajustes… abre uma janela para escolher o que vai
   para os clipes escolhidos. Vêm marcadas as partes que o clipe de origem usa de fato; as que não servem para o clipe
   de destino (ex.: efeito num áudio) ficam apagadas. Sem "Copiar os ajustes", vale o clipe copiado com Ctrl+C */
const visual = (c) => c.kind !== 'audio';
const ATTRS = [
  { id: 'fx', name: 'Efeito', ok: P.takesFx, used: (s) => !!s.fx, put: (d, s) => { d.fx = s.fx ? structuredClone(s.fx) : null; } },
  { id: 'cor', name: 'Cor e correção', ok: P.takesFx, used: (s) => !!(s.color && (s.color.b || s.color.c || s.color.s || s.color.h)) || (!!s.grade && JSON.stringify(s.grade) !== JSON.stringify(P.newGrade())) || !!s.post?.lut,
    put: (d, s) => { d.color = { ...s.color }; d.grade = structuredClone(s.grade || P.newGrade()); d.post = { ...d.post }; if (s.post?.lut) d.post.lut = structuredClone(s.post.lut); else delete d.post.lut; } },
  { id: 'acab', name: 'Acabamento', ok: P.takesFx, used: (s) => !!(s.post && (s.post.bloom || s.post.grain || s.post.chroma || s.post.vig)),
    put: (d, s) => { d.post = { ...d.post, bloom: s.post?.bloom || 0, grain: s.post?.grain || 0, chroma: s.post?.chroma || 0, vig: s.post?.vig || 0 }; } },
  { id: 'xform', name: 'Transformar', ok: visual, used: (s) => s.scale !== 1 || !!s.x || !!s.y || !!s.rot || s.opacity !== 1 || (s.fit || 'encaixar') !== 'encaixar' || (s.move || 'nenhum') !== 'nenhum' || !!s.blend || !!s.jit,
    put: (d, s) => { Object.assign(d, { scale: s.scale, x: s.x, y: s.y, rot: s.rot, opacity: s.opacity, fit: s.fit, move: s.move, blend: s.blend, jit: s.jit || 0, jitFps: s.jitFps || 12 }); } },
  { id: 'crop', name: 'Recorte', ok: (c) => c.kind === 'video' || c.kind === 'image', used: (s) => !!s.crop, put: (d, s) => { if (s.crop) d.crop = structuredClone(s.crop); else delete d.crop; d.kf ??= {}; if (s.kf?.crop) d.kf.crop = structuredClone(s.kf.crop); else delete d.kf.crop; } },   /* o recorte animado vai com as chaves */
  { id: 'vel', name: 'Velocidade e câmera lenta', ok: (c) => c.kind === 'video' || c.kind === 'audio', used: (s) => s.speed !== 1 || !!s.smooth,
    put: (d, s) => { P.setSpeed(p, d, s.speed); if (d.kind === 'video') d.smooth = !!s.smooth; const pr = partner(d); if (pr) P.setSpeed(p, pr, s.speed); } },
  { id: 'trans', name: 'Transições e fades', ok: () => true, used: (s) => s.trans?.in !== 'nenhuma' || !!s.trans?.fadeOut, put: (d, s) => { d.trans = structuredClone(s.trans); } },
  { id: 'key', name: 'Fundo verde', ok: (c) => c.kind === 'video' || c.kind === 'image', used: (s) => !!s.key?.on, put: (d, s) => { d.key = s.key ? structuredClone(s.key) : d.key; } },
  { id: 'vol', name: 'Volume', ok: P.hasMedia, used: (s) => s.vol !== 1, put: (d, s) => { d.vol = s.vol; } },
];
function copyAttrs() {
  const c = selClip(); if (!c) return;
  st.attrs = structuredClone(c);
  announce(`Ajustes de ${c.name} copiados`);
}
const attrSrc = () => st.attrs || st.clip?.[0] || null;
function pasteAttrs() {
  const src = attrSrc(), dst = selected(); if (!src || !dst.length) return;
  const list = $('attrList'), sum = ATTRS.filter((g) => g.ok(src) && dst.some((d) => g.ok(d)));
  $('attrFrom').textContent = `De ${src.name} para ${dst.length > 1 ? `${dst.length} clipes` : dst[0].name}`;
  list.innerHTML = sum.map((g) => `<button class="pick" type="button" role="checkbox" aria-checked="${g.used(src)}" data-attr="${g.id}"><span class="pick__box" aria-hidden="true"></span><span>${g.name}</span>${g.used(src) ? '' : '<span class="pick__hint">sem ajuste</span>'}</button>`).join('')
    || '<p class="attrdlg__none">Nada para colar nesse tipo de clipe</p>';
  $('attrDlg').hidden = false; list.querySelector('.pick')?.focus();
}
$('attrList').addEventListener('click', (e) => { const b = e.target.closest('.pick'); if (b) b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); });
$('attrAll').addEventListener('click', () => { const all = [...$('attrList').querySelectorAll('.pick')], on = !all.every((b) => b.getAttribute('aria-checked') === 'true'); all.forEach((b) => b.setAttribute('aria-checked', String(on))); });
const closeAttr = () => { $('attrDlg').hidden = true; };
$('attrCancel').addEventListener('click', closeAttr); $('attrClose').addEventListener('click', closeAttr);
$('attrDlg').addEventListener('pointerdown', (e) => { if (e.target === $('attrDlg')) closeAttr(); });
$('attrDlg').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAttr(); } });
$('attrForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const src = attrSrc(), on = new Set([...$('attrList').querySelectorAll('.pick[aria-checked="true"]')].map((b) => b.dataset.attr));
  let n = 0;
  if (src && on.size) for (const d of selected()) {
    if (d.id === src.id) continue;
    let any = false;
    for (const g of ATTRS) if (on.has(g.id) && g.ok(d) && g.ok(src)) { g.put(d, src); any = true; }
    if (any) n++;
  }
  closeAttr();
  if (n) { commit(); announce(`Ajustes colados em ${n} clipe(s)`); }
});
function fadeHere(start) {
  const c = workClip(); if (!c || !(st.t > c.start && st.t < P.clipEnd(c))) { notice({ title: 'Ponha o cursor dentro do clipe', text: 'O fade vai da ponta do clipe até o cursor', timeout: 4000 }); return; }
  if (start) { if (c.trans.in === 'nenhuma') c.trans.in = 'preto'; c.trans.inDur = Math.max(1 / p.fps, Math.min(P.snapFrame(p, st.t) - c.start, P.clipDur(c) - (c.trans.fadeOut || 0) - 1 / p.fps)); }
  else c.trans.fadeOut = Math.max(1 / p.fps, Math.min(P.clipEnd(c) - P.snapFrame(p, st.t), P.clipDur(c) - (c.trans.in !== 'nenhuma' ? c.trans.inDur : 0) - 1 / p.fps));
  st.sel = c.id; commit(); announce(start ? 'Fade de entrada até o cursor' : 'Fade de saída até o cursor');
}
/* estender a ponta mais perto até o cursor (como o Extend Edit): estica ou encurta sem invadir o vizinho */
function extendEdit() {
  const c = selClip(); if (!c || P.trackOf(p, c.track)?.locked) return;
  const t = P.snapFrame(p, st.t), m = media.get(c.media);
  if (Math.abs(t - c.start) < Math.abs(t - P.clipEnd(c))) P.trimLeft(p, c, t, m?.duration); else P.trimRight(p, c, t, m?.duration);
  commit();
}
function markClip() { const c = workClip(); if (!c) return; p.range = { in: c.start, out: P.clipEnd(c) }; commit(); announce('Entrada e saída no clipe'); }
function clearEnd(isIn) {
  if (!p.range) return;
  const r = isIn ? { in: 0, out: p.range.out } : { in: p.range.in, out: P.projectDur(p) };
  p.range = r.in <= 0.001 && r.out >= P.projectDur(p) - 0.001 ? null : r; commit();
}
function playAgain() { if (!st.open) return; const from = st.playFrom ?? 0; play(false); seek(from); play(true); st.playFrom = from; }
/* cor automática: mede o quadro (brilho médio, contraste e cor) e acerta brilho, contraste e saturação */
function autoColor() {
  const c = workClip(); if (!c || !P.takesFx(c)) return;
  if (!(st.t >= c.start && st.t < P.clipEnd(c))) { notice({ title: 'Ponha o cursor em cima do clipe', text: 'A cor automática mede o quadro que está na tela', timeout: 4000 }); return; }
  const s = srcOf(c) || (c.kind === 'solid' ? null : null); if (!s) return;
  const cv = new OffscreenCanvas(64, 36), x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(s, 0, 0, 64, 36);
  const d = x.getImageData(0, 0, 64, 36).data; let sum = 0, sum2 = 0, sat = 0; const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += l; sum2 += l * l; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sat += mx ? (mx - mn) / mx : 0;
  }
  const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean)), ms = sat / n;
  const cl = (v, a, b) => Math.round(Math.max(a, Math.min(b, v)));
  c.color = { ...c.color, b: cl((0.46 - mean) * 90, -35, 35), c: cl((0.21 / Math.max(0.04, sd) - 1) * 35, -25, 40), s: cl((0.32 - ms) * 70, -20, 30) };
  st.sel = c.id; commit(); announce('Cor automática aplicada');
}

/* ---------- buscar comando (como a busca do menu Ajuda do DaVinci): todos os itens dos menus numa lista ---------- */
function openPalette() {
  const all = [];
  for (const m of MENUS) for (const it of m.items) if (it && !it.sep && it.run && (!it.enabled || it.enabled())) all.push({ label: it.label, menu: m.label, key: typeof it.key === 'function' ? it.key() : it.key || '', run: it.run });
  let dlg = $('palDlg');
  if (!dlg) {
    dlg = Object.assign(document.createElement('div'), { id: 'palDlg', className: 'xdlg emenu-block' });
    dlg.innerHTML = '<div class="xdlg__box pal"><input class="text xdlg__name pal__q" type="text" placeholder="Buscar comando…" aria-label="Buscar comando"><div class="pal__list" role="listbox"></div></div>';
    document.body.append(dlg);
    dlg.addEventListener('pointerdown', (e) => { if (e.target === dlg) dlg.hidden = true; });
  }
  const q = dlg.querySelector('.pal__q'), list = dlg.querySelector('.pal__list');
  let hits = all, cur = 0;
  const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const draw = () => {
    const words = norm(q.value).split(/\s+/).filter(Boolean);   /* todas as palavras, em qualquer ordem */
    hits = all.filter((it) => { const t = norm(`${it.label} ${it.menu}`); return words.every((x) => t.includes(x)); }).slice(0, 60); cur = Math.min(cur, Math.max(0, hits.length - 1));
    list.innerHTML = hits.length ? hits.map((it, i) => `<button type="button" class="pal__item${i === cur ? ' is-on' : ''}" data-i="${i}"><span></span><small></small><kbd></kbd></button>`).join('') : '<p class="pal__none">Nenhum comando com esse nome</p>';
    list.querySelectorAll('.pal__item').forEach((b, i) => { b.children[0].textContent = hits[i].label; b.children[1].textContent = hits[i].menu; b.children[2].textContent = hits[i].key; });
  };
  const go = (i) => { const it = hits[i]; if (!it) return; dlg.hidden = true; it.run(); };
  q.value = ''; cur = 0; draw(); dlg.hidden = false; q.focus();
  q.oninput = () => { cur = 0; draw(); };
  q.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); dlg.hidden = true; }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(1, hits.length); draw(); list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); go(cur); }
  };
  list.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); };
}

/* ---------- edição pelo texto (como a do DaVinci): a fala vira texto; apagar palavras corta o vídeo ali ----------
   As palavras ficam por mídia, no tempo do arquivo (p.transcripts[id] = [{ w, s, e }]); a lista mostra as palavras
   que caem dentro de cada clipe, já no tempo da linha do tempo. Cortar tira o trecho de todas as faixas e fecha o
   buraco (P.rippleRange), então vídeo, áudio e títulos seguem juntos. */
const tx = { list: [], sel: null, anchor: null, busy: false };
/* clipes que falam, na ordem da linha do tempo (o vídeo com o áudio separado fica de fora: o áudio dele fala) */
const speakingClips = () => p.clips.filter((c) => (c.kind === 'video' || c.kind === 'audio') && !c.off && !c.detached && !P.trackOf(p, c.track)?.muted).sort((a, b) => a.start - b.start || (a.kind === 'audio') - (b.kind === 'audio'));
function renderText() {
  if (!st.open || $('textPane').hidden) return;
  const box = $('txWords'), clips = speakingClips(), seen = new Set(), parts = [];
  tx.list = [];
  for (const c of clips) {
    const words = p.transcripts[c.media]; if (!words?.length) continue;
    const key = `${c.media}:${Math.round(c.start * 10)}`; if (seen.has(key)) continue; seen.add(key);   /* o mesmo trecho em duas faixas aparece uma vez */
    const toT = (ms) => c.start + (ms - c.in) / c.speed, inside = words.filter((w) => w.e > c.in + 0.02 && w.s < c.out - 0.02);
    if (!inside.length) continue;
    let html = `<p class="tclip">${P.timecode(c.start, p.fps)}, ${esc(c.name)}</p><p class="tpara">`, last = null;
    for (const w of inside) {
      const a = Math.max(c.start, toT(w.s)), b = Math.min(P.clipEnd(c), toT(w.e));
      if (last !== null && a - last > 0.8) html += `<span class="tw is-gap" data-i="${tx.list.length}" data-title="Pausa de ${(a - last).toFixed(1).replace('.', ',')} s"></span>`, tx.list.push({ a: last, b: a, gap: true });
      html += `<span class="tw" data-i="${tx.list.length}">${esc(w.w.trim())}</span> `; tx.list.push({ a, b, w: w.w.trim() }); last = b;
    }
    parts.push(html + '</p>');
  }
  const has = parts.length, need = clips.some((c) => !p.transcripts[c.media]);
  box.innerHTML = has ? parts.join('') : `<p class="tpane__empty">${clips.length ? 'Toque em Transcrever: a fala dos clipes vira texto aqui. Depois é só selecionar palavras e apagar para cortar o vídeo.' : 'Ponha na linha do tempo um vídeo ou um áudio com fala.'}</p>`;
  $('txGo').hidden = has && !need; $('txHint').hidden = has && !need;
  $('txTools').hidden = !has;
  $('txGo').textContent = has ? 'Transcrever o que falta' : 'Transcrever';
  tx.sel = null; paintSel();
}
function paintSel() {
  const [i0, i1] = tx.sel || [-1, -2];
  $('txWords').querySelectorAll('.tw').forEach((el) => { const i = +el.dataset.i; el.classList.toggle('is-sel', i >= i0 && i <= i1); });
  $('txActs').hidden = !tx.sel;
  if (tx.sel) { const [a, b] = selRange(); $('txSel').textContent = `${(b - a).toFixed(1).replace('.', ',')} s`; }
}
/* o trecho do tempo da seleção: do começo da 1ª palavra ao começo da próxima (sem deixar meia palavra) */
function selRange() {
  const [i0, i1] = tx.sel, A = tx.list[i0], B = tx.list[i1], next = tx.list[i1 + 1];
  const a = Math.max((tx.list[i0 - 1]?.b ?? A.a - 0.05), A.a - 0.05), b = next && !next.gap ? Math.min(next.a, B.b + 0.2) : B.b + 0.12;
  return [Math.max(0, a), b];
}
$('txWords').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.tw'); if (!el || e.button !== 0) return;
  e.preventDefault(); $('txWords').focus();
  const i = +el.dataset.i;
  if (e.shiftKey && tx.anchor !== null) tx.sel = [Math.min(tx.anchor, i), Math.max(tx.anchor, i)];
  else { tx.anchor = i; tx.sel = null; }
  let dragged = false;
  const mv = (ev) => { const o = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.tw'); if (!o) return; const j = +o.dataset.i; if (j !== tx.anchor || dragged) { dragged = true; tx.sel = [Math.min(tx.anchor, j), Math.max(tx.anchor, j)]; paintSel(); } };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (!dragged && !e.shiftKey) { play(false); seek(tx.list[i].a); tx.sel = [i, i]; } paintSel(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
});
$('txWords').addEventListener('keydown', (e) => {
  if ((e.key === 'Delete' || e.key === 'Backspace') && tx.sel) { e.preventDefault(); e.stopPropagation(); txCut(); }
  else if (e.key === 'Escape') { tx.sel = null; paintSel(); }
});
function txCut() {
  if (!tx.sel) return;
  const [a, b] = selRange(), d = P.rippleRange(p, a, b);
  if (!d) return;
  seek(a); commit(); renderText(); announce(`Cortado: ${d.toFixed(1).replace('.', ',')} s`);
}
$('txCut').addEventListener('click', txCut);
$('txRange').addEventListener('click', () => { if (!tx.sel) return; const [a, b] = selRange(); p.range = { in: P.snapFrame(p, a), out: P.snapFrame(p, b) }; commit(); });
/* virar legenda: as palavras se juntam em frases (pontuação ou pausa), e as frases viram legendas */
function wordsToCaptions(items) {
  const phrases = []; let cur = null;
  for (const it of items) {
    if (it.gap) { cur = null; continue; }
    if (!cur || it.a - cur.e > 0.6) { cur = { text: it.w, s: it.a, e: it.b }; phrases.push(cur); }
    else { cur.text += ` ${it.w}`; cur.e = it.b; }
    if (/[.!?…]$/.test(it.w)) cur = null;
  }
  return toCaptions(phrases);
}
$('txCaps').addEventListener('click', () => { if (tx.sel) placeCaptions(wordsToCaptions(tx.list.slice(tx.sel[0], tx.sel[1] + 1)), cap.opts); });
$('txAllCaps').addEventListener('click', () => placeCaptions(wordsToCaptions(tx.list), cap.opts));
/* tirar as pausas longas: cada pausa de mais de 0,8 s vira um respiro de 0,25 s (do fim para o começo, para os tempos não mudarem) */
$('txPauses').addEventListener('click', () => {
  const gaps = tx.list.filter((it) => it.gap && it.b - it.a > 0.8).sort((x, y) => y.a - x.a);
  let total = 0; for (const g of gaps) total += P.rippleRange(p, g.a + 0.12, g.b - 0.12);
  if (!total) { announce('Não há pausas longas'); return; }
  commit(); renderText(); notice({ title: `${gaps.length} pausas tiradas`, text: `O vídeo ficou ${total.toFixed(1).replace('.', ',')} s mais curto. Ctrl+Z desfaz`, timeout: 5000 });
});
/* a palavra que está tocando acende */
let txLast = -1;
function textFollow() {
  if ($('textPane').hidden || !tx.list.length) return;
  let i = -1; for (let k = 0; k < tx.list.length; k++) if (!tx.list[k].gap && st.t >= tx.list[k].a && st.t < tx.list[k].b) { i = k; break; }
  if (i === txLast) return;
  $('txWords').querySelector('.tw.is-now')?.classList.remove('is-now');
  const el = i >= 0 ? $('txWords').querySelector(`.tw[data-i="${i}"]`) : null;
  if (el) { el.classList.add('is-now'); if (st.playing) el.scrollIntoView({ block: 'nearest' }); }
  txLast = i;
}
/* transcrever: cada mídia que fala, uma vez (fica guardado no projeto) */
async function transcribe(force = false) {
  if (tx.busy || st.rec || cap.worker) return;
  if (!(await ensureIa())) return;
  const ids = [...new Set(speakingClips().map((c) => c.media))].filter((id) => force || !p.transcripts[id]);
  if (!ids.length) { renderText(); return; }
  tx.busy = true; play(false);
  const o = { ...cap.opts }, ready = await modelCached(o.model), w = new Worker(new URL('./ouvir.js', import.meta.url), { type: 'module' });
  cap.worker = w;
  $('busyTitle').textContent = 'Preparando o áudio…'; setBusy(null, ''); $('busy').hidden = false;
  let done = 0;
  try {
    for (const id of ids) {
      const m = media.get(id); if (!m) { done++; continue; }
      const dur = Math.max(0.5, m.duration || 1), ctx = new OfflineAudioContext(1, Math.ceil(dur * 16000), 16000);
      const buf = await fetch(m.url).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).catch(() => null);
      if (!buf) { p.transcripts[id] = []; done++; continue; }   /* vídeo sem som */
      const audio = buf.getChannelData(0).slice(), windows = windowsOf(audio, 16000);
      if (!windows.length) { p.transcripts[id] = []; done++; continue; }
      const words = await new Promise((ok, no) => {
        const got = [];
        w.onmessage = ({ data: d }) => {
          if (d.type === 'baixando') { let l = 0, t = 0; (w.files ||= new Map()).set(d.file, [d.loaded || 0, d.total || 0]); for (const [x, y] of w.files.values()) { l += x; t += y; } t = Math.max(t, MODEL_MB[o.model] * 1e6); $('busyTitle').textContent = ready ? 'Carregando o modelo de voz…' : 'Baixando o modelo de voz…'; setBusy(ready ? null : l / t, ready ? '' : `${mb(l)} de ${mb(t)} MB, só na primeira vez`, ready ? '' : 'Baixando'); }
          else if (d.type === 'ouvindo') { got.push(...d.chunks); $('busyTitle').textContent = `Transcrevendo ${m.name}…`; setBusy((done + d.k) / ids.length, `${done + 1} de ${ids.length}, no seu computador`, 'Ouvindo'); }
          else if (d.type === 'pronto') ok(got);
          else if (d.type === 'erro') no(new Error(d.msg));
        };
        w.postMessage({ audio, model: o.model, lang: o.lang || null, windows, words: true }, [audio.buffer]);
      });
      p.transcripts[id] = words.filter((x) => x.text.trim() && x.e > x.s).map((x) => ({ w: x.text.trim(), s: +x.s.toFixed(3), e: +x.e.toFixed(3) }));
      done++;
    }
    commit();
  } catch (err) {
    notice({ title: 'Não deu para transcrever', text: /fetch|network|Failed to/i.test(err.message) ? 'Sem internet para baixar o modelo de voz na primeira vez' : err.message, timeout: 7000 });
  } finally {
    w.terminate(); if (cap.worker === w) cap.worker = null; tx.busy = false;
    $('busy').hidden = true; renderText();
  }
}
$('txGo').addEventListener('click', () => transcribe(false));
$('txRedo').addEventListener('click', () => transcribe(true));

/* ---------- rodas de cor (sombras, meios-tons, realces) e forma de onda ---------- */
const WHEELS = [['lift', 'Sombras'], ['gamma', 'Meios-tons'], ['gain', 'Realces']];
$('wheels').innerHTML = WHEELS.map(([k, n]) => `<div class="wheel"><div class="wheel__c" data-wheel="${k}" role="slider" aria-label="Roda de cor: ${n}" tabindex="0"><span class="wheel__dot"></span></div><span>${n}</span></div>`).join('');
function paintWheels(c) {
  for (const [k] of WHEELS) {
    const [x, y] = c?.grade?.wheels?.[k] || [0, 0], dot = $('wheels').querySelector(`[data-wheel="${k}"] .wheel__dot`);
    dot.style.left = `${50 + x * 50}%`; dot.style.top = `${50 + y * 50}%`;
  }
}
$('wheels').addEventListener('pointerdown', (e) => {
  const wh = e.target.closest('[data-wheel]'), c = selClip(); if (!wh || !c?.grade || e.button !== 0) return;
  e.preventDefault(); wh.setPointerCapture(e.pointerId);
  const k = wh.dataset.wheel, r = wh.getBoundingClientRect();
  const at = (ev) => { let x = ((ev.clientX - r.left) / r.width - 0.5) * 2, y = ((ev.clientY - r.top) / r.height - 0.5) * 2; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } if (ev.shiftKey) { x *= 0.3; y *= 0.3; } c.grade.wheels[k] = [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]; paintWheels(c); st.dirty = true; };
  at(e);
  const up = () => { wh.removeEventListener('pointermove', at); wh.removeEventListener('pointerup', up); commit(); };
  wh.addEventListener('pointermove', at); wh.addEventListener('pointerup', up);
});
$('wheels').addEventListener('dblclick', (e) => { const wh = e.target.closest('[data-wheel]'), c = selClip(); if (wh && c?.grade) { c.grade.wheels[wh.dataset.wheel] = [0, 0]; commit(); } });
/* forma de onda: cada coluna do quadro vira uma coluna de pontos na altura do brilho (como os scopes do DaVinci);
   só calcula com o painel aberto, no máximo 6 vezes por segundo, num quadro reduzido */
let scopeOn = false, scopeAt = 0;
$('scopeBtn').addEventListener('click', () => { scopeOn = !scopeOn; $('scope').hidden = !scopeOn; $('scopeBtn').setAttribute('aria-pressed', String(scopeOn)); $('scopeBtn').textContent = scopeOn ? 'Esconder' : 'Mostrar'; drawScope(true); });
function drawScope(force) {
  if (!scopeOn || $('scope').offsetParent === null) return;
  const now = performance.now(); if (!force && now - scopeAt < 160) return; scopeAt = now;
  const src = $('comp'), W = 200, H = Math.max(1, Math.round(W * src.height / src.width));
  const tmp = drawScope.tmp ||= new OffscreenCanvas(W, H); tmp.width = W; tmp.height = H;
  const tx = tmp.getContext('2d', { willReadFrequently: true }); tx.drawImage(src, 0, 0, W, H);
  const d = tx.getImageData(0, 0, W, H).data, cv = $('scope'), x = cv.getContext('2d'), sw = cv.width, sh = cv.height;
  const img = x.createImageData(sw, sh), o = img.data;
  for (let i = 0; i < o.length; i += 4) { o[i] = 5; o[i + 1] = 5; o[i + 2] = 6; o[i + 3] = 255; }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const j = (py * W + px) * 4, l = (0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2]) / 255;
    const X = Math.floor(px / W * sw), Y = Math.round((1 - l) * (sh - 1)), k = (Y * sw + X) * 4;
    o[k] = Math.min(255, o[k] + 30); o[k + 1] = Math.min(255, o[k + 1] + 60); o[k + 2] = Math.min(255, o[k + 2] + 20);
  }
  x.putImageData(img, 0, 0);
  x.fillStyle = 'rgba(255,255,255,.18)'; for (const v of [0.25, 0.5, 0.75]) x.fillRect(0, Math.round(v * sh), sw, 1);   /* linhas de 25, 50 e 75% */
}

/* pergunta de uma linha, desenhada pelo app (nada de prompt do Windows); devolve null se cancelar */
function ask(title, value) {
  return new Promise((done) => {
    const dlg = $('askDlg'), inp = $('askInput');
    $('askTitle').textContent = title; inp.value = value; dlg.hidden = false; inp.focus(); inp.select();
    const end = (v) => { dlg.hidden = true; $('askForm').onsubmit = null; $('askCancel').onclick = null; $('askClose').onclick = null; dlg.onkeydown = null; done(v); };
    $('askForm').onsubmit = (e) => { e.preventDefault(); end(inp.value); };
    $('askCancel').onclick = () => end(null); $('askClose').onclick = () => end(null);
    dlg.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); end(null); } };
  });
}

/* ---------- mixer: um canal por faixa (fader, pan, mudo, solo, medidor) e o master ---------- */
const fmtDb = (db) => (db <= DB_MIN ? '−∞' : `${db > 0 ? '+' : ''}${(Math.round(db * 10) / 10).toString().replace('.', ',')}`);
const dbToPos = (db) => (Math.max(DB_MIN, Math.min(DB_MAX, db)) - DB_MIN) / (DB_MAX - DB_MIN);
const sideOn = (side) => layout.slot('insp') !== 'oculto' && st.side === side;
function showSide(side) {
  if (sideOn(side)) { layout.toggle('insp'); return; }   /* já à vista nesse modo: esconde */
  if (layout.slot('insp') === 'oculto') layout.toggle('insp');
  setSide(side);
}
function setSide(side) {
  st.side = side;
  document.querySelectorAll('[data-side]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.side === side)));
  $('mixer').hidden = side !== 'mixer'; $('textPane').hidden = side !== 'texto'; $('inspPane').hidden = side !== 'insp';
  document.body.classList.toggle('mixer-on', side === 'mixer'); document.body.classList.toggle('texto-on', side === 'texto'); applyLayout(false);
  if (side === 'mixer') renderMixer();
  if (side === 'texto') renderText();
}
document.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => setSide(b.dataset.side)));
/* fader desenhado pelo app: arrastar na vertical, setas (shift: 0,1 dB), duplo clique volta a 0 dB */
function fader(get, set, done, label) {
  const f = Object.assign(document.createElement('div'), { className: 'fader', tabIndex: 0 });
  f.setAttribute('role', 'slider'); f.setAttribute('aria-label', label); f.setAttribute('aria-valuemin', DB_MIN); f.setAttribute('aria-valuemax', DB_MAX);
  f.innerHTML = `<span class="fader__zero" style="bottom:${dbToPos(0) * 100}%"></span><span class="fader__knob"></span>`;
  const show = () => { const v = get(); f.querySelector('.fader__knob').style.top = `${(1 - dbToPos(v)) * 100}%`; f.setAttribute('aria-valuenow', v); f.setAttribute('aria-valuetext', `${fmtDb(v)} dB`); f.dispatchEvent(new CustomEvent('fader')); };
  const at = (y) => { const r = f.getBoundingClientRect(); return Math.round((DB_MIN + (1 - Math.max(0, Math.min(1, (y - r.top) / r.height))) * (DB_MAX - DB_MIN)) * 2) / 2; };
  f.addEventListener('pointerdown', (e) => {
    f.setPointerCapture(e.pointerId); set(at(e.clientY)); show();
    const mv = (ev) => { set(at(ev.clientY)); show(); };
    const up = () => { f.removeEventListener('pointermove', mv); f.removeEventListener('pointerup', up); done(); };
    f.addEventListener('pointermove', mv); f.addEventListener('pointerup', up);
  });
  f.addEventListener('dblclick', () => { set(0); show(); done(); });
  f.addEventListener('keydown', (e) => {
    const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 6, PageDown: -6 }[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation(); set(Math.max(DB_MIN, Math.min(DB_MAX, get() + d * (e.shiftKey ? 0.1 : 1)))); show(); done();
  });
  requestAnimationFrame(show);
  return f;
}
function stripEl(id, name, sub, obj, isMaster) {
  const s = Object.assign(document.createElement('div'), { className: `strip${isMaster ? ' strip--master' : ''}` });
  s.dataset.strip = id;
  s.innerHTML = `<div class="strip__name"><b></b><small>${sub}</small></div>`
    + (isMaster ? '<span class="strip__ph strip__ph--pan"></span>' : `<input class="range strip__pan" type="range" min="-100" max="100" step="1" value="${obj.pan || 0}" aria-label="pan da faixa ${name}" data-title="Pan: esquerda ↔ direita, duplo clique centraliza">`)
    + (!st.eqOpen ? '' : isMaster ? '<span class="strip__ph strip__ph--eq"></span>' : `<div class="strip__eq">${[['lo', 'G', 'Graves'], ['mid', 'M', 'Médios'], ['hi', 'A', 'Agudos']].map(([k, l, n]) => `<label data-title="${n} (±12 dB), duplo clique zera"><span>${l}</span><input class="range" type="range" min="-12" max="12" step="0.5" value="${obj.eq?.[k] || 0}" data-eqk="${k}" aria-label="${n} da faixa ${name}"></label>`).join('')}</div>`)
    + `<div class="strip__body">${isMaster ? '<span class="meter" data-meter="L"><i></i><b></b></span><span class="meter" data-meter="R"><i></i><b></b></span>' : `<span class="meter" data-meter="${id}"><i></i><b></b></span>`}</div>`
    + `<output class="val strip__db">${fmtDb(obj.gain || 0)}</output>`
    + (isMaster ? '<span class="strip__ph strip__ph--btns"></span><span class="strip__ph strip__ph--btns"></span><span class="strip__ph strip__ph--btns"></span><span class="strip__ph strip__ph--btns"></span>' : `<div class="strip__btns"><button class="chip" type="button" data-m aria-pressed="${!!obj.muted}" aria-label="mudo ${name}">M</button><button class="chip" type="button" data-s aria-pressed="${!!obj.solo}" aria-label="solo ${name}">S</button></div><div class="strip__btns"><button class="chip" type="button" data-eq aria-pressed="${!!st.eqOpen}" aria-label="Equalizador" data-title="EQ: graves, médios e agudos">EQ</button><button class="chip" type="button" data-dy aria-pressed="${!!obj.comp}" aria-label="compressor ${name}" data-title="Compressor: deixa o volume por igual (voz)">DY</button></div><div class="strip__btns"><button class="chip" type="button" data-sala aria-pressed="${!!obj.sala}" aria-label="Sala na faixa ${name}" data-title="Sala: reverb de um ambiente médio, para a voz não soar seca">Sala</button><button class="chip" type="button" data-eco aria-pressed="${!!obj.eco}" aria-label="Eco na faixa ${name}" data-title="Eco: o som se repete baixinho, um terço de segundo depois">Eco</button></div><button class="chip strip__voz" type="button" data-voz aria-pressed="${!!obj.voz}" aria-label="Limpar a voz da faixa ${name}" data-title="Limpar voz: tira ronco, chiado e o fundo nas pausas, e deixa a voz mais clara">Voz</button>`);
  s.querySelector('.strip__name b').textContent = name; s.querySelector('.strip__name').dataset.title = name;
  const f = fader(() => obj.gain || 0, (v) => { obj.gain = v; mix.apply(p); }, () => commit(), `volume ${name}`);
  f.addEventListener('fader', () => { s.querySelector('.strip__db').textContent = fmtDb(obj.gain || 0); });
  s.querySelector('.strip__body').append(f);
  /* régua de dB ao lado do fader (como nos mixers profissionais): o 0 em destaque */
  s.querySelector('.strip__body').insertAdjacentHTML('beforeend', `<span class="dbscale" aria-hidden="true">${[12, 6, 0, -6, -12, -24, -36, -48, -60].map((db) => `<i style="bottom:${dbToPos(db) * 100}%"${db === 0 ? ' class="is-zero"' : ''}>${db === -60 ? '−∞' : db > 0 ? `+${db}` : String(db).replace('-', '−')}</i>`).join('')}</span>`);
  const pan = s.querySelector('.strip__pan');
  if (pan) {
    fill(pan);
    pan.addEventListener('input', () => { obj.pan = +pan.value; fill(pan); mix.apply(p); });
    pan.addEventListener('change', () => commit());
    pan.addEventListener('dblclick', () => { obj.pan = 0; commit(); });
  }
  s.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-m')) obj.muted = !obj.muted; else if (b.hasAttribute('data-s')) obj.solo = !obj.solo;
    else if (b.hasAttribute('data-dy')) obj.comp = !obj.comp; else if (b.hasAttribute('data-voz')) obj.voz = !obj.voz; else if (b.hasAttribute('data-sala')) obj.sala = !obj.sala; else if (b.hasAttribute('data-eco')) obj.eco = !obj.eco; else if (b.hasAttribute('data-eq')) { st.eqOpen = !st.eqOpen; renderMixer(); return; } else return;
    commit();
  });
  s.querySelectorAll('[data-eqk]').forEach((r) => {
    fill(r);
    r.addEventListener('input', () => { obj.eq = { lo: 0, mid: 0, hi: 0, ...obj.eq, [r.dataset.eqk]: +r.value }; fill(r); mix.apply(p); });
    r.addEventListener('change', () => commit());
    r.addEventListener('dblclick', () => { obj.eq[r.dataset.eqk] = 0; commit(); });
  });
  return s;
}
function renderMixer() {
  const box = $('mixer');
  box.replaceChildren(...p.tracks.slice().reverse().filter((t) => t.kind === 'video' && trackSound(t)).concat(p.tracks.filter((t) => t.kind === 'audio'))
    .map((t) => stripEl(t.id, t.name || t.id, t.kind === 'video' ? 'Vídeo' : 'Áudio', t, false)), stripEl('master', 'Master', 'Saída', p.master, true));
}
/* medidores: pico com queda suave e marca do maior pico (some depois de 1,5 s) */
const meters = new Map();
function drawMeters(now) {
  const lv = mix.levels();
  for (const el of $('mixer').querySelectorAll('[data-meter]')) {
    const id = el.dataset.meter, db = lv[id] ?? -Infinity, m = meters.get(id) || { v: 0, hold: 0, at: 0 };
    const pos = Number.isFinite(db) ? dbToPos(db) : 0;
    m.v = pos > m.v ? pos : Math.max(pos, m.v - 0.02);
    if (pos >= m.hold || now - m.at > 1500) { m.hold = pos; m.at = now; }
    meters.set(id, m);
    el.style.setProperty('--mh', `${el.clientHeight}px`);
    el.querySelector('i').style.height = `${m.v * 100}%`; el.querySelector('b').style.bottom = `${m.hold * 100}%`;
  }
}

/* ---------- projetos: gerenciador, abrir, criar, renomear, duplicar, excluir, salvar sozinho ---------- */
const fmtWhen = (t) => { const d = (Date.now() - t) / 1000; return d < 60 ? 'Agora' : d < 3600 ? `Há ${Math.floor(d / 60)} min` : d < 86400 ? `Há ${Math.floor(d / 3600)} h` : new Date(t).toLocaleDateString('pt-BR'); };
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
let newFmt = C.get().video.format;
/* cada formato com a forma do quadro, a proporção e onde se usa (como os presets de sequência dos editores grandes) */
const fmtShape = (k) => { const f = P.FORMATS[k], s = 18 / Math.max(f.w, f.h); return `<i class="fmtshape" style="width:${Math.round(f.w * s)}px;height:${Math.round(f.h * s)}px"></i>`; };
$('pmFmt').innerHTML = Object.keys(P.FORMATS).map((k) => `<button class="chip pmfmt" type="button" data-nf="${k}" aria-pressed="${k === newFmt}" data-title="${P.FORMATS[k].w} × ${P.FORMATS[k].h}">${fmtShape(k)}<b>${k}</b><small>${P.FORMATS[k].use.split(", ")[0]}</small></button>`).join('');
$('pmFmt').addEventListener('click', (e) => { const b = e.target.closest('[data-nf]'); if (!b) return; newFmt = b.dataset.nf; $('pmFmt').querySelectorAll('[data-nf]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
const pm = { q: '', sort: 'recentes', list: false };
async function renderProjects() {
  const all = await B.listProjects().catch(() => []), q = pm.q.trim().toLowerCase();
  const list = all.filter((pr) => !q || pr.name.toLowerCase().includes(q));
  if (pm.sort === 'nome') list.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  $('pmGrid').classList.toggle('is-list', pm.list);
  const cards = list.map((pr) => {
    const el = Object.assign(document.createElement('div'), { className: 'pmcard', tabIndex: 0 });
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', `abrir ${pr.name}`);
    el.innerHTML = `<span class="pmcard__thumb" ${/^data:image\//.test(pr.thumb || '') ? `style="background-image:url(${esc(pr.thumb)})"` : ''}>${pr.thumb ? '' : '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M10.5 9.5v5l4-2.5z"/></svg>'}</span><span class="pmcard__name">${esc(pr.name)}</span><span class="pmcard__meta"><span>${esc(pr.format)}, ${P.timecode(+pr.dur || 0, 30).slice(3, 8)}</span><span>${fmtWhen(pr.updated)}</span></span>`
      + `<span class="pmcard__acts"><button class="chip" type="button" data-act="exp" data-title="Salvar o projeto num arquivo .effvideo (com as mídias), para levar a outro computador">Exportar</button><button class="chip" type="button" data-act="dup">Duplicar</button><button class="chip chip--danger" type="button" data-act="del">Excluir</button></span>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) { openProject(pr.id); return; }
      e.stopPropagation();
      if (b.dataset.act === 'dup') B.duplicateProject(pr.id, `${pr.name} (cópia)`).then(renderProjects);
      else if (b.dataset.act === 'exp') exportProject(pr.id);
      else notice({ title: `Excluir "${pr.name}"?`, text: 'O projeto e as mídias que só ele usa saem do app; não dá para desfazer', actions: [{ label: 'Excluir', primary: true, run: () => B.deleteProject(pr.id).then(renderProjects) }, { label: 'Cancelar' }] });
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === el) openProject(pr.id); });
    return el;
  });
  const grid = $('pmGrid');
  grid.replaceChildren($('pmNew'), ...cards);
  if (!list.length) grid.append(Object.assign(document.createElement('p'), { className: 'pm__empty', textContent: all.length ? 'Nenhum projeto com esse nome' : 'Nenhum projeto ainda: dê um nome e crie o primeiro' }));
}
$('pmSearch').addEventListener('input', () => { pm.q = $('pmSearch').value; renderProjects(); });
$('pmSize').addEventListener('input', () => { $('pmGrid').style.setProperty('--card-w', `${$('pmSize').value}px`); fill($('pmSize')); });
document.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => { pm.sort = b.dataset.sort; document.querySelectorAll('[data-sort]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderProjects(); }));
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { pm.list = b.dataset.view === 'lista'; document.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderProjects(); }));
/* exportar projeto: um arquivo só, .effvideo = 1ª linha JSON (projeto e lista de mídias) + os arquivos das mídias em sequência */
async function exportProject(id) {
  const pr = await B.getProject(id); if (!pr) return;
  const data = JSON.parse(pr.data), ids = [...new Set([...data.pool, ...data.clips.map((c) => c.media).filter(Boolean)])];
  const recs = (await Promise.all(ids.map((m) => B.getMedia(m).catch(() => null)))).filter(Boolean);
  const head = { app: 'safelayer vídeo', v: 1, project: { ...pr }, media: recs.map((r) => ({ id: r.id, name: r.name, kind: r.kind, duration: r.duration, w: r.w, h: r.h, thumb: r.thumb, peaks: r.peaks ? Array.from(r.peaks) : null, size: r.blob.size, type: r.blob.type })) };
  const blob = new Blob([JSON.stringify(head), '\n', ...recs.map((r) => r.blob)], { type: 'application/octet-stream' });
  const name = `${pr.name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'projeto'}.effvideo`;
  saveBlob(blob, name).then((saved) => showExported({ title: 'Projeto exportado', saved, fallback: name, meta: [`${recs.length} mídia(s)`, 'Abre em outro computador'] }));
}
$('pmImport').addEventListener('click', () => $('pmImportFile').click());
$('pmImportFile').addEventListener('change', async () => {
  const f = $('pmImportFile').files[0]; $('pmImportFile').value = ''; if (!f) return;
  if (f.size > 40e9) { notice({ title: 'Projeto grande demais', text: 'Aceitamos projetos de até 40 GB.', timeout: 6000 }); return; }
  try {
    const firstMB = new Uint8Array(await f.slice(0, Math.min(f.size, 64e6)).arrayBuffer()), nl = firstMB.indexOf(10);
    if (nl < 0) throw new Error('formato');
    const head = JSON.parse(new TextDecoder().decode(firstMB.subarray(0, nl)));
    /* arquivo pode vir de qualquer lugar: miniaturas só como imagem base64, tipos e números conferidos */
    const thumbOk = (t) => (typeof t === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : '');
    const num = (n) => (Number.isFinite(+n) ? +n : 0);
    head.project.thumb = thumbOk(head.project.thumb); head.project.format = String(head.project.format || '16:9').slice(0, 8);
    head.media = head.media.filter((m) => ['video', 'image', 'audio'].includes(m.kind)).map((m) => ({ ...m, id: String(m.id), name: String(m.name).slice(0, 200), thumb: thumbOk(m.thumb), duration: num(m.duration), w: num(m.w), h: num(m.h), size: num(m.size), type: String(m.type || '') }));
    if (!['safelayer vídeo', 'Safelayer Cut', 'effects vídeo'].includes(head.app)) throw new Error('formato');   /* o identificador do formato continua 'safelayer vídeo' (não aparece na tela), para o projeto abrir também em quem ainda não atualizou; os nomes antigos e o novo também abrem */
    let off = nl + 1;
    for (const m of head.media) {
      const blob = f.slice(off, off + m.size, m.type); off += m.size;
      const chk = await checkFile(blob);
      if (!chk.ok || chk.kind !== m.kind) throw new Error('mídia inválida');
      if (!(await B.getMedia(m.id).catch(() => null))) await B.putMedia({ ...m, blob, peaks: m.peaks ? Uint8Array.from(m.peaks) : null });
    }
    const pr = head.project, exists = await B.getProject(pr.id);
    if (exists) { const data = JSON.parse(pr.data); pr.id = data.id = crypto.randomUUID(); pr.name = data.name = `${pr.name} (importado)`; pr.data = JSON.stringify(data); }
    pr.updated = Date.now(); await B.putProject(pr);
    notice({ title: 'Projeto importado', text: pr.name, timeout: 4000 }); renderProjects();
  } catch (e) { notice({ title: 'Não deu para importar', text: 'O arquivo não é um projeto do Safelayer Cut (.effvideo)', timeout: 6000 }); }
});
function showProjects() {
  if (st.open) { play(false); saveNow(); closeProject(); }
  newFmt = C.get().video.format; $('pmFmt').querySelectorAll('[data-nf]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.nf === newFmt)));
  document.body.classList.add('pm-on'); $('projName').textContent = 'Projetos'; $('saveState').textContent = '';
  renderProjects(); setTimeout(() => $('pmName').focus(), 50);
}
$('projectsBtn').addEventListener('click', showProjects);
function createProject(name, format) {
  const np = P.newProject({ name: name || `projeto ${new Date().toLocaleDateString('pt-BR')}`, format }); np.fps = C.get().video.fps;
  st.created = Date.now(); st.allMedia = new Set();
  enterProject(np); saveNow();
}
$('pmNew').addEventListener('submit', async (e) => {
  e.preventDefault();
  createProject($('pmName').value.trim(), newFmt); $('pmName').value = '';
});
async function openProject(id) {
  const pr = await B.getProject(id); if (!pr) return;
  const np = P.migrate(JSON.parse(pr.data));
  for (const c of np.clips) if (c.fx && !EFFECTS[c.fx.id]) c.fx = null;
  st.created = pr.created; st.allMedia = new Set(pr.media || []);
  /* mídias do projeto: arquivo guardado → endereço, imagem decodificada */
  const ids = new Set([...np.pool, ...np.clips.map((c) => c.media)].filter(Boolean)); let missing = 0;   /* título e gerador não têm arquivo */
  for (const mid of ids) {
    const r = await B.getMedia(mid).catch(() => null);
    if (!r) { missing++; continue; }
    const m = { id: r.id, name: r.name, kind: r.kind, url: URL.createObjectURL(r.blob), duration: r.duration, w: r.w, h: r.h, thumb: r.thumb, peaks: r.peaks, noAudio: !!r.noAudio };
    if (m.kind === 'image') m.bmp = await createImageBitmap(r.blob).catch(() => null);
    else await proxyLoad(m);   /* 4K: a versão leve já feita */
    media.set(m.id, m);
    if (m.kind === 'video' && !m.proxy) proxyAsk(m);   /* ainda sem ela: faz agora, em segundo plano */
  }
  enterProject(np);
  if (missing) notice({ title: 'Faltam mídias', text: `${missing} arquivo(s) deste projeto não estão mais no app. Os clipes deles ficam vermelhos: dois cliques num deles para escolher o arquivo de novo`, timeout: 9000 });
}
function enterProject(np) {
  p = np; st.open = true; st.sel = null; st.t = 0; st.viewEnd = 0;
  setTimeout(() => comp.warm?.(p.clips), 50);   /* os efeitos do projeto já compilados: nada de travada quando o clipe entra */
  setTimeout(() => videoTour(), 700);   /* o tour da primeira vez, com o editor já na tela */
  hist.list = []; hist.i = -1;
  document.body.classList.remove('pm-on');
  $('projName').textContent = p.name; $('fmtLabel').textContent = p.format;
  commit(); setZoom(40, 0);
  for (const f of new Set(p.clips.filter((c) => c.title).map((c) => c.title.font))) ensureFont(f);   /* fontes do Google que o projeto usa */
  warmFlow(); mark();   /* o projeto aberto é o ponto salvo (Não salvar, ao sair, volta para cá) */
}
function closeProject() {
  for (const el of els.values()) { el.pause(); el.removeAttribute('src'); el.load(); el.gainNode.disconnect(); }
  els.clear();
  for (const m of media.values()) { URL.revokeObjectURL(m.url); m.bmp?.close?.(); }
  media.clear(); st.open = false; st.sel = null;
}
/* salvar sozinho: meio segundo depois da última mudança */
let saveTimer = 0;
function scheduleSave() { if (!st.open) return; $('saveState').textContent = 'Salvando…'; $('saveState').className = 'savestate is-saving'; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); }
function saveNow() {
  if (!st.open || st.discard) return Promise.resolve(false);
  clearTimeout(saveTimer);
  let thumb = '';
  try {
    const cv = $('comp'), k = 320 / Math.max(cv.width, cv.height), t = document.createElement('canvas');
    t.width = Math.round(cv.width * k); t.height = Math.round(cv.height * k); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height);
    thumb = p.clips.length ? t.toDataURL('image/jpeg', 0.7) : '';
  } catch (e) { /* sem miniatura */ }
  const rec = { id: p.id, name: p.name, created: st.created || Date.now(), updated: Date.now(), format: p.format, dur: P.projectDur(p), thumb, data: JSON.stringify(p), media: [...st.allMedia] };
  return B.putProject(rec).then(() => { showSaved(); return true; })
    .catch(() => { $('saveState').textContent = 'Não salvou'; notice({ title: 'Não deu para salvar o projeto', text: 'Falta espaço no disco?', timeout: 6000 }); return false; });
}
/* ---------- salvo e não salvo ----------
   O projeto se grava sozinho meio segundo depois de cada mudança (proteção contra queda e falta de luz), mas o
   ponto salvo é o que vale ao sair: o projeto aberto ou o último Ctrl+S. "Não salvo" no topo quer dizer que mudou
   desde esse ponto; ao sair, Não salvar volta o projeto para ele (sair.js). */
function mark() { st.checkpoint = { data: JSON.stringify(p), name: p.name }; showSaved(); }
function unsaved() { return st.open && !!st.checkpoint && JSON.stringify(p) !== st.checkpoint.data; }
function showSaved() { if (!st.open) return; const u = unsaved(); $('saveState').textContent = u ? 'Não salvo (Ctrl+S)' : 'Salvo'; $('saveState').className = `savestate${u ? ' is-unsaved' : ''}`; }
const saveAll = () => saveNow().then((ok) => { if (ok) mark(); return ok; });
initExit({
  app: 'Safelayer Cut',
  state: () => ({ dirty: unsaved(), what: st.open ? `O projeto "${p.name}"` : '' }),
  save: saveAll,
  async discard() {   /* volta o projeto gravado ao ponto salvo e não grava mais nada até a janela fechar */
    clearTimeout(saveTimer); st.discard = true;
    const pr = await B.getProject(p.id); if (!pr || !st.checkpoint) return;
    await B.putProject({ ...pr, name: st.checkpoint.name, data: st.checkpoint.data, dur: P.projectDur(JSON.parse(st.checkpoint.data)), updated: Date.now() });
  },
});
addEventListener('pagehide', () => saveNow());
addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
/* renomear: clique no nome do projeto */
$('projName').addEventListener('click', () => {
  if (!st.open) return;
  const inp = $('projNameEdit'); inp.value = p.name; inp.hidden = false; $('projName').hidden = true; inp.focus(); inp.select();
});
function endRename(save) {
  const inp = $('projNameEdit'); if (inp.hidden) return;
  inp.hidden = true; $('projName').hidden = false;
  if (save && inp.value.trim() && inp.value.trim() !== p.name) { p.name = inp.value.trim(); $('projName').textContent = p.name; commit(); }
}
$('projNameEdit').addEventListener('keydown', (e) => { if (e.key === 'Enter') endRename(true); if (e.key === 'Escape') endRename(false); e.stopPropagation(); });
$('projNameEdit').addEventListener('blur', () => endRename(true));

/* ---------- janela: painéis que se movem, desgrudam e encaixam (janela.js) ---------- */
const layout = initLayout({
  grid: document.querySelector('.nle__grid'),
  panels: { lib: document.querySelector('.nle__pool'), view: document.querySelector('.nle__viewer'), insp: $('insp') },
  tl: document.querySelector('.nle__tl'),
  minInsp: () => (st.side === 'mixer' ? 460 : 0),   /* o mixer pede mais largura */
  onChange: () => requestAnimationFrame(() => { renderTimeline(); placeStage(); }),
  announce,
});
function applyLayout(save = true) { layout?.apply(save); }

/* ---------- na tela: caixa de transformar (mover, tamanho, girar) e texto escrito no lugar ---------- */
const VT = { tool: 'mover', editing: null, before: '' };
function compRect() {
  const r = $('comp').getBoundingClientRect(), s = $('screen').getBoundingClientRect();
  return { x: r.left - s.left, y: r.top - s.top, left: r.left, top: r.top, k: r.width / p.w };
}
/* onde o clipe está desenhado no quadro (px do projeto): centro, tamanho e giro, no tempo do cursor */
function clipBox(c, full = false) {   /* full: a imagem inteira, sem o recorte (o modo Cortar) */
  const e = P.at(c, st.t);
  let sw, sh, bx = 0, by = 0, bw, bh;
  if (c.kind === 'title') { const g = comp.genCache?.get(c.id); if (!g?.box) return null; sw = g.width; sh = g.height; ({ x: bx, y: by, w: bw, h: bh } = g.box); }
  else if (c.kind === 'solid') { sw = p.w; sh = p.h; bw = sw; bh = sh; }
  else { const m = media.get(c.media); if (!m?.w) return null; sw = m.w; sh = m.h; bw = sw; bh = sh; }
  const cr = e.crop; if (cr && !full && c.kind !== 'title') { bx = cr.l * sw; by = cr.t * sh; bw = sw * (1 - cr.l - cr.r); bh = sh * (1 - cr.t - cr.b); }
  const mode = c.kind === 'title' ? 'preencher' : e.fit || 'encaixar';
  let fx = (mode === 'preencher' ? Math.max(p.w / sw, p.h / sh) : Math.min(p.w / sw, p.h / sh)) * e.scale, fy = fx;
  if (mode === 'esticar') { fx = p.w / sw * e.scale; fy = p.h / sh * e.scale; }
  const ox = p.w / 2 + e.x / 100 * p.w, oy = p.h / 2 + e.y / 100 * p.h;
  const lx = (bx + bw / 2 - sw / 2) * fx, ly = (by + bh / 2 - sh / 2) * fy, r = e.rot * Math.PI / 180;
  return { cx: ox + lx * Math.cos(r) - ly * Math.sin(r), cy: oy + lx * Math.sin(r) + ly * Math.cos(r), w: bw * fx, h: bh * fy, rot: e.rot };
}
const onScreenNow = (c) => c && c.kind !== 'audio' && st.t >= c.start && st.t < P.clipEnd(c) && !P.trackOf(p, c.track)?.hidden;
/* ---------- recorte: a ferramenta Cortar do visualizador ----------
   Isola uma área do vídeo ou da foto, como um recorte de colagem. Três formatos: retângulo e elipse (alças nas bordas,
   arrastar por dentro move) e laço (contorne a área segurando o mouse). A imagem inteira aparece, com o que fica de
   fora escurecido; Concluir, Enter ou Esc terminam. c.crop: bordas cortadas (l, t, r, b, em fração da imagem), o
   formato (shape) e, no laço, o contorno (path, pontos em fração da imagem). As bordas abraçam o contorno: a caixa de
   seleção e o recorte seguem só a área escolhida */
const CROP_MIN = 0.05;
const CROP_NAME = { ret: 'Retângulo', elipse: 'Elipse', laco: 'Laço', objeto: 'Objeto' };
let objWk = null, objReady = null, objJob = null, objMark = null, objPts = [];   /* objMark: { clip, tc } do último clique */

function setCrop(on) {
  const c = selClip(), ok = on && c && (c.kind === 'video' || c.kind === 'image');
  if (on && !ok) notice({ title: 'Escolha um vídeo ou uma foto', text: 'O Cortar isola uma área de um clipe de vídeo ou de foto', timeout: 4000 });
  const was = st.crop;
  st.crop = ok ? c.id : null;
  comp.cropEdit = st.crop;
  if (!st.crop && VT.tool === 'cortar') { VT.tool = 'mover'; document.querySelectorAll('[data-vtool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vtool === 'mover'))); }
  if (was && !st.crop) {   /* laço sem contorno fechado não vale: sai sem recorte */
    const cc = p.clips.find((x) => x.id === was);
    if (cc?.crop?.shape === 'laco' && !(cc.crop.path?.length > 2)) delete cc.crop;
    commit();
  }
  st.dirty = true;
}
const cropOf = (c) => ({ l: 0, t: 0, r: 0, b: 0, shape: 'ret', ...P.valAt(c, 'crop', tcOf(c)) });
/* muda o recorte: com quadros-chave, grava (ou cria) a chave no cursor, como o resto do inspetor */
function putCrop(c, v) {
  c.crop = v;
  if (c.kf?.crop?.length) P.setKey(p, c, 'crop', tcOf(c), structuredClone(v));
  st.dirty = true;
}
const inPath = (path, [x, y]) => { let n = false; for (let i = 0, j = path.length - 1; i < path.length; j = i++) { const [xi, yi] = path[i], [xj, yj] = path[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n = !n; } return n; };
function placeCrop() {
  const c = selClip(), f = $('cropFrame');
  if (!st.crop || !c || c.id !== st.crop || !onScreenNow(c)) { f.hidden = true; $('cropBar').hidden = true; if (st.crop && (!c || c.id !== st.crop)) setCrop(false); return; }
  const b = clipBox(c, true); if (!b) { f.hidden = true; return; }
  const r = compRect(), cr = cropOf(c);
  f.hidden = false; $('cropBar').hidden = false;
  f.className = `cropf is-${cr.shape}`;
  Object.assign(f.style, { left: `${r.x + (b.cx - b.w / 2) * r.k}px`, top: `${r.y + (b.cy - b.h / 2) * r.k}px`, width: `${b.w * r.k}px`, height: `${b.h * r.k}px`, transform: `rotate(${b.rot}deg)` });
  Object.assign($('cropWin').style, { left: `${cr.l * 100}%`, top: `${cr.t * 100}%`, right: `${cr.r * 100}%`, bottom: `${cr.b * 100}%` });
  /* o contorno da elipse e do laço, em SVG (0 a 100 na imagem): o de fora escurecido e a linha */
  let d = '';
  if (cr.shape === 'elipse') { const cx = (cr.l + (1 - cr.l - cr.r) / 2) * 100, cy = (cr.t + (1 - cr.t - cr.b) / 2) * 100, rx = (1 - cr.l - cr.r) * 50, ry = (1 - cr.t - cr.b) * 50; d = `M${cx - rx},${cy}A${rx},${ry} 0 1 0 ${cx + rx},${cy}A${rx},${ry} 0 1 0 ${cx - rx},${cy}Z`; }
  else if (cr.shape === 'laco' && cr.done && cr.path?.length > 2) { const f = ([u, v]) => `${(u * 100).toFixed(2)},${(v * 100).toFixed(2)}`; d = `M${f(cr.path[0])}${P.smoothPath(cr.path).map(([a, b, q]) => `C${f(a)} ${f(b)} ${f(q)}`).join('')}Z`; }
  else if (cr.shape === 'laco' && cr.path?.length > 1) d = `M${cr.path.map(([u, v]) => `${(u * 100).toFixed(2)},${(v * 100).toFixed(2)}`).join('L')}`;   /* desenhando: a linha segue o mouse */
  if (f.dataset.d !== d) { f.dataset.d = d; $('cropDim').setAttribute('d', cr.shape === 'laco' && !cr.done ? '' : `M-2000,-2000H2100V2100H-2000Z${d}`); $('cropLine').setAttribute('d', d || 'M0,0'); }
  const shapeNow = c.crop?.ai ? 'objeto' : cr.shape;
  $('cropShape').querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === shapeNow)));
  f.classList.toggle('is-ai', !!c.crop?.ai);
  $('cropTrack').hidden = !(c.crop?.ai && objMark?.clip === c.id);
  const pts = $('cropPts'), path = cr.shape === 'laco' && cr.done && cr.path?.length > 2 ? cr.path : [];
  if (pts.children.length !== path.length) pts.replaceChildren(...path.map((_, i) => { const d = document.createElement('i'); d.className = 'cropf__pt'; d.dataset.pt = i; return d; }));
  path.forEach(([u, v], i) => { const s = pts.children[i].style; s.left = `${u * 100}%`; s.top = `${v * 100}%`; });
}
$('cropShape').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'), c = selClip(); if (!b || !c) return;
  const cr = cropOf(c);
  /* trocar de formato: o laço começa vazio (contorne a área); retângulo e elipse herdam as bordas */
  const want = b.dataset.v, now = c.crop?.ai ? 'objeto' : cr.shape;
  if (want === now) return;
  if (c.kf?.crop) delete c.kf.crop;   /* as chaves eram de outro formato: o recorte volta a ser um só */
  objMark = null;
  if (want === 'objeto') { putCrop(c, { l: 0, t: 0, r: 0, b: 0, shape: 'laco', path: null, ai: true }); objWarm(); return; }   /* clique no que quer recortar */
  putCrop(c, want === 'laco' ? { l: 0, t: 0, r: 0, b: 0, shape: 'laco', path: null } : { l: cr.l, t: cr.t, r: cr.r, b: cr.b, shape: want });
});
$('cropDone').addEventListener('click', () => setCrop(false));
$('cropReset').addEventListener('click', () => { const c = selClip(); if (!c) return; delete c.crop; if (c.kf?.crop) delete c.kf.crop; objMark = null; commit(); });
/* um ponto da tela → fração da imagem (girada) */
function cropPoint(c, ev) {
  const b = clipBox(c, true), r = compRect(), a = -b.rot * Math.PI / 180;
  const dx = ev.clientX - (r.left + b.cx * r.k), dy = ev.clientY - (r.top + b.cy * r.k);
  const u = (dx * Math.cos(a) - dy * Math.sin(a)) / (b.w * r.k) + 0.5, v = (dx * Math.sin(a) + dy * Math.cos(a)) / (b.h * r.k) + 0.5;
  return [Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v))];
}
$('cropFrame').addEventListener('pointerdown', (e) => {
  const c = selClip(); if (!c || e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  const cr0 = cropOf(c);
  $('cropFrame').setPointerCapture(e.pointerId);
  if (cr0.shape === 'laco') {
    const q0 = cropPoint(c, e), done = cr0.done && cr0.path?.length > 2;
    /* contorno pronto: arrastar um ponto ajusta só ele; arrastar por dentro leva o contorno inteiro. Com quadros-chave,
       cada ajuste vira a chave do quadro atual (é assim que o recorte acompanha o que se mexe no vídeo) */
    const pi = e.target.dataset.pt != null ? +e.target.dataset.pt : -1;
    if (c.crop?.ai && pi < 0) {   /* Objeto: arrastar desenha uma caixa em volta; clique rápido marca um ponto (Alt: isso não) */
      const bx = $('cropBox'), alt = e.altKey; let q1 = q0;
      const mv = (ev) => {
        q1 = cropPoint(c, ev);
        const [l, r] = [Math.min(q0[0], q1[0]), Math.max(q0[0], q1[0])], [t, b2] = [Math.min(q0[1], q1[1]), Math.max(q0[1], q1[1])];
        bx.hidden = false; Object.assign(bx.style, { left: `${l * 100}%`, top: `${t * 100}%`, width: `${(r - l) * 100}%`, height: `${(b2 - t) * 100}%` });
      };
      const up = () => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up); bx.hidden = true;
        if (Math.abs(q1[0] - q0[0]) > 0.015 && Math.abs(q1[1] - q0[1]) > 0.015) objAsk(c, { box: [Math.min(q0[0], q1[0]), Math.min(q0[1], q1[1]), Math.max(q0[0], q1[0]), Math.max(q0[1], q1[1])] });
        else objAsk(c, { point: [q0[0], q0[1], alt ? 0 : 1] });
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
      return;
    }
    if (done && (pi >= 0 || inPath(cr0.path, q0))) {
      const path0 = cr0.path.map((q) => q.slice());
      const mv = (ev) => {
        const q = cropPoint(c, ev), du = q[0] - q0[0], dv = q[1] - q0[1];
        const path = pi >= 0 ? path0.map((x, i) => (i === pi ? q : x)) : path0.map(([u, v]) => [Math.max(0, Math.min(1, u + du)), Math.max(0, Math.min(1, v + dv))]);
        putCrop(c, { shape: 'laco', done: true, path, ...P.cropBounds(path) });
      };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); commit(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
      return;
    }
    const pts = [q0];   /* fora do contorno (ou sem contorno): desenha um novo seguindo o mouse; ao soltar, fecha */
    const mv = (ev) => {
      const q = cropPoint(c, ev), l = pts.at(-1);
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 0.004) return;
      pts.push(q); putCrop(c, { l: 0, t: 0, r: 0, b: 0, shape: 'laco', path: pts.slice() });
    };
    const up = () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (pts.length < 3) { putCrop(c, cr0); return; }
      const path = simplify(pts);
      putCrop(c, { shape: 'laco', done: true, path, ...P.cropBounds(path) });   /* as bordas abraçam o contorno */
      commit();
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
    return;
  }
  const h = e.target.dataset.c || (e.target.closest('#cropWin') ? 'move' : null); if (!h) return;
  const b = clipBox(c, true), r = compRect(), W = b.w * r.k, H = b.h * r.k, a = -b.rot * Math.PI / 180;
  const x0 = e.clientX, y0 = e.clientY;
  const mv = (ev) => {
    const dx0 = ev.clientX - x0, dy0 = ev.clientY - y0;   /* no eixo da imagem (girada), em fração dela */
    const u = (dx0 * Math.cos(a) - dy0 * Math.sin(a)) / W, v = (dx0 * Math.sin(a) + dy0 * Math.cos(a)) / H;
    const n = { ...cr0 };
    if (h === 'move') { const du = Math.max(-cr0.l, Math.min(cr0.r, u)), dv = Math.max(-cr0.t, Math.min(cr0.b, v)); n.l = cr0.l + du; n.r = cr0.r - du; n.t = cr0.t + dv; n.b = cr0.b - dv; }
    else {
      if (h.includes('l')) n.l = Math.max(0, Math.min(1 - cr0.r - CROP_MIN, cr0.l + u));
      if (h.includes('r')) n.r = Math.max(0, Math.min(1 - cr0.l - CROP_MIN, cr0.r - u));
      if (h.includes('t')) n.t = Math.max(0, Math.min(1 - cr0.b - CROP_MIN, cr0.t + v));
      if (h.includes('b')) n.b = Math.max(0, Math.min(1 - cr0.t - CROP_MIN, cr0.b - v));
    }
    putCrop(c, n);
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); commit(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
});
/* ---------- Objeto (IA): clique no que quer recortar e a IA contorna; Acompanhar segue o objeto pelo clipe ----------
   objeto.js (EdgeTAM, no computador) devolve o contorno, que vira um laço normal: as alças ajustam à mão. Acompanhar
   grava chaves do recorte (umas 10 por segundo) indo para a frente e para trás a partir do quadro clicado, até o fim
   do clipe, até perder o objeto ou até chegar numa chave que já existe (assim dá para continuar de onde parou). */
const OBJ_KEYS_PER_S = 10;
let objVid = null;
function objCall(msg, tr) {
  return new Promise((ok) => {
    objWk.onmessage = ({ data }) => {
      if (data.type === 'baixando') { $('busy').hidden = false; $('busyTitle').textContent = 'Preparando a IA…'; setBusy(data.total ? data.loaded / data.total : null, 'Baixando o modelo de recorte de objetos, uma vez só', 'Baixando'); return; }
      ok(data);
    };
    objWk.postMessage(msg, tr || []);
  });
}
/* abre o Worker (na placa de vídeo; sem ela, no processador) e baixa o modelo na primeira vez */
function objWarm() {
  if (objReady) return objReady;
  objReady = (async () => {
    if (!(await ensureIa())) return false;
    for (const device of ['webgpu', 'wasm']) {
      if (device === 'webgpu' && !navigator.gpu) continue;
      objWk = new Worker(new URL('./objeto.js', import.meta.url), { type: 'module' });
      const r = await objCall({ type: 'carregar', device });
      $('busy').hidden = true;
      if (r.type === 'pronto') return true;
      console.warn('objeto:', device, r.msg); objWk.terminate(); objWk = null;
      if (device === 'wasm') { notice({ title: 'Não deu para preparar a IA', text: /fetch|network|Failed to/i.test(r.msg) ? 'Sem internet para baixar o modelo na primeira vez. Conecte e tente de novo' : r.msg, timeout: 7000 }); return false; }
    }
    return false;
  })();
  objReady.then((ok) => { if (!ok) objReady = null; });
  return objReady;
}
/* o quadro do clipe no tempo tc (segundos dentro do clipe), com no máximo 1024 px no lado maior (o tamanho que a IA usa) */
async function objFrame(c, tc) {
  const m = media.get(c.media); if (!m) return null;
  const k = Math.min(1, 1024 / Math.max(m.w, m.h)), w = Math.round(m.w * k), h = Math.round(m.h * k);
  if (c.kind === 'image') return createImageBitmap(m.bmp, { resizeWidth: w, resizeHeight: h });
  if (objVid?.dataset.src !== m.url) { objVid = document.createElement('video'); objVid.muted = true; objVid.dataset.src = m.url; objVid.src = m.url; await new Promise((ok, no) => { objVid.onloadeddata = ok; objVid.onerror = no; }); }
  objVid.currentTime = mediaTime(c, c.start + tc); await new Promise((ok) => { objVid.onseeked = ok; });
  for (let i = 0; i < 100 && objVid.readyState < 2; i++) await new Promise((ok) => setTimeout(ok, 20));
  return createImageBitmap(objVid, { resizeWidth: w, resizeHeight: h });
}
const objFrameId = (c, tc) => `${c.media}@${mediaTime(c, c.start + tc).toFixed(3)}`;
/* um clique: soma o ponto (Alt: "isso não") aos do mesmo quadro e pede o contorno */
let objBusy = false, objBoxNow = null;
async function objAsk(c, { point = null, box = null }) {
  if (objBusy) return;
  const tc = P.snapFrame(p, tcOf(c));
  if (!objMark || objMark.clip !== c.id || Math.abs(objMark.tc - tc) > 1e-4) { objPts = []; objBoxNow = null; }
  if (box) { objBoxNow = box; objPts = []; }   /* caixa nova: começa do zero; os cliques depois refinam dentro dela */
  if (point) objPts.push(point);
  objBusy = true; $('cropFrame').classList.add('is-thinking');
  try {
    if (!(await objWarm())) { if (point) objPts.pop(); return; }
    const bm = await objFrame(c, tc); if (!bm) return;
    const r = await objCall({ type: 'segmentar', id: objFrameId(c, tc), bitmap: bm, points: objPts.map(([u, v, l]) => [u * bm.width, v * bm.height, l]), box: objBoxNow && [objBoxNow[0] * bm.width, objBoxNow[1] * bm.height, objBoxNow[2] * bm.width, objBoxNow[3] * bm.height] }, [bm]);
    if (r.type === 'erro') throw new Error(r.msg);
    if (!r.path) { if (point) objPts.pop(); notice({ title: 'Não achamos um objeto aí', text: 'Clique bem em cima do que quer recortar', timeout: 4000 }); return; }
    objMark = { clip: c.id, tc };
    putCrop(c, { shape: 'laco', done: true, ai: true, path: r.path, ...P.cropBounds(r.path) });
    commit();
  } catch (e) { console.error('objeto:', e); notice({ title: 'Não deu para recortar o objeto', text: String(e.message || e), timeout: 6000 }); }
  finally { objBusy = false; $('cropFrame').classList.remove('is-thinking'); }
}
/* Acompanhar: segue o objeto pelo clipe e grava as chaves do recorte */
async function objTrack() {
  const c = selClip(); if (!c || !objMark || objMark.clip !== c.id || objJob) return;
  if (!(await objWarm())) return;
  const dur = P.clipDur(c), step = Math.max(1, Math.round(p.fps / OBJ_KEYS_PER_S)) / p.fps, t0 = objMark.tc;
  const job = objJob = { cancel: false };
  const had = (c.kf?.crop || []).map((k) => k.t), hasKey = (t) => had.some((x) => Math.abs(x - t) < 0.5 / p.fps);
  const total = Math.max(1, Math.round(dur / step)); let done = 0, lost = null;
  c.kf ??= {}; c.kf.crop = (c.kf.crop || []).filter((k) => Math.abs(k.t - t0) > 0.5 / p.fps);
  P.setKey(p, c, 'crop', t0, structuredClone(c.crop));
  $('busy').hidden = false; $('busyTitle').textContent = 'Acompanhando o objeto…';
  try {
    for (const dir of [1, -1]) {
      let first = true;
      for (let t = t0 + dir * step; dir > 0 ? t <= dur - 0.5 / p.fps : t >= -1e-6; t += dir * step) {
        if (job.cancel) break;
        const tt = Math.max(0, P.snapFrame(p, t));
        if (hasKey(tt)) break;   /* já tem chave aqui (de antes): segue de lá */
        const bm = await objFrame(c, tt); if (!bm) break;
        const r = await objCall({ type: 'seguir', bitmap: bm, from: first ? 'ancora' : null }, [bm]); first = false;
        if (r.type === 'erro') throw new Error(r.msg);
        if (!r.present) { if (lost == null || (dir > 0 ? tt < lost : tt > lost)) lost = tt; break; }
        P.setKey(p, c, 'crop', tt, { shape: 'laco', done: true, ai: true, path: r.path, ...P.cropBounds(r.path) });
        done++; setBusy(Math.min(1, done / total), `${done} de ${total} quadros, no seu computador`, 'Acompanhando');
        st.dirty = true;
      }
    }
    commit();
    if (lost != null) notice({ title: `Perdemos o objeto em ${(c.start + lost).toFixed(1).replace('.', ',')} s`, text: 'Vá até esse ponto, clique no objeto de novo e aperte Acompanhar: continuamos de lá', timeout: 9000 });
  } catch (e) { console.error('acompanhar:', e); notice({ title: 'Não deu para acompanhar o objeto', text: String(e.message || e), timeout: 6000 }); commit(); }
  finally { if (objJob === job) objJob = null; $('busy').hidden = true; }
}
$('cropTrack').addEventListener('click', objTrack);
$('busyCancel').addEventListener('click', () => { if (objJob) objJob.cancel = true; });
addEventListener('keydown', (e) => { if (st.crop && (e.key === 'Enter' || e.key === 'Escape') && !typing(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); setCrop(false); } }, true);
function placeStage() {
  placeCrop();
  const tb = $('tbox'), c = selClip();
  if (st.crop) { tb.hidden = true; return; }   /* cortando: as alças são as do recorte */
  if (!st.open || VT.editing || VT.tool === 'texto' || !onScreenNow(c) || P.trackOf(p, c.track)?.locked) { tb.hidden = true; return; }   /* com a ferramenta Texto, o clique vai para o quadro */
  const b = clipBox(c); if (!b) { tb.hidden = true; return; }
  const r = compRect();
  tb.hidden = false; tb.classList.toggle('is-title', c.kind === 'title');
  tb.style.left = `${r.x + (b.cx - b.w / 2) * r.k}px`; tb.style.top = `${r.y + (b.cy - b.h / 2) * r.k}px`;
  tb.style.width = `${b.w * r.k}px`; tb.style.height = `${b.h * r.k}px`; tb.style.transform = `rotate(${b.rot}deg)`;
}
/* o clipe visível de cima sob um ponto do quadro */
function visualAt(fx, fy) {
  for (const tr of p.tracks) {
    if (tr.kind !== 'video' || tr.hidden) continue;
    const c = P.clipAt(p, tr.id, st.t); if (!c) continue;
    const b = clipBox(c); if (!b) continue;
    const r = -b.rot * Math.PI / 180, dx = fx - b.cx, dy = fy - b.cy;
    const lx = dx * Math.cos(r) - dy * Math.sin(r), ly = dx * Math.sin(r) + dy * Math.cos(r);
    if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return c;
  }
  return null;
}
$('tbox').addEventListener('pointerdown', (e) => xformDown(e, e.target.dataset.h || 'move'));
/* linhas do centro do quadro, enquanto um elemento arrastado está encaixado nele */
function guides(v, h) {
  const r = compRect(), w = p.w * r.k, hh = p.h * r.k;
  /* um pixel da tela, encaixado na grade dela: com escala de tela fracionada, 1 px de CSS cai entre pixels e a linha some */
  const d = devicePixelRatio || 1, R = (v) => Math.round(v * d) / d, t = `${1 / d}px`;
  Object.assign($('guideV').style, { left: `${R(r.x + w / 2)}px`, top: `${R(r.y)}px`, height: `${R(hh)}px`, width: t });
  Object.assign($('guideH').style, { left: `${R(r.x)}px`, top: `${R(r.y + hh / 2)}px`, width: `${R(w)}px`, height: t });
  $('guideV').hidden = !v; $('guideH').hidden = !h;
}
function xformDown(e, mode) {
  const c = selClip(); if (!c || e.button !== 0) return;
  e.preventDefault(); e.stopPropagation(); play(false);
  const r = compRect(), b = clipBox(c); if (!b) return;
  const cxs = r.left + b.cx * r.k, cys = r.top + b.cy * r.k;
  const x0 = kv(c, 'x'), y0 = kv(c, 'y'), s0 = kv(c, 'scale'), rot0 = kv(c, 'rot');
  const d0 = Math.hypot(e.clientX - cxs, e.clientY - cys) || 1, a0 = Math.atan2(e.clientY - cys, e.clientX - cxs), px0 = e.clientX, py0 = e.clientY;
  /* largura: o eixo do texto (girado), o lado puxado (dir) e a borda oposta, que fica parada (ax, ay); padPct: a folga
     da caixa em volta do texto, em % do quadro (a caixa é a largura do texto mais essa folga) */
  const ux = Math.cos(rot0 * Math.PI / 180), uy = Math.sin(rot0 * Math.PI / 180), dir = e.target.classList?.contains('tbox__h--l') ? -1 : 1;
  const ax = cxs - ux * dir * b.w * r.k / 2, ay = cys - uy * dir * b.w * r.k / 2, padPct = c.kind === 'title' ? Math.max(0, b.w / s0 / p.w * 100 - (c.title.wrap ?? 86)) : 0;
  $('tbox').setPointerCapture(e.pointerId);
  const mv = (ev) => {
    if (mode === 'move') {
      let nx = x0 + (ev.clientX - px0) / r.k / p.w * 100, ny = y0 + (ev.clientY - py0) / r.k / p.h * 100;
      if (!ev.shiftKey) { if (Math.abs(nx) < 1.2) nx = 0; if (Math.abs(ny) < 1.2) ny = 0; }   /* gruda no centro (shift solta) */
      kset(c, 'x', nx); kset(c, 'y', ny);
      guides(nx === 0, ny === 0);   /* as linhas do centro aparecem quando encaixa */
    } else if (mode === 'scale') kset(c, 'scale', Math.max(0.05, Math.min(5, s0 * Math.hypot(ev.clientX - cxs, ev.clientY - cys) / d0)));
    else if (mode === 'wrap') {   /* largura do texto, como no Figma: o lado oposto fica parado e o texto quebra para baixo */
      const k = r.k * s0 * p.w / 100;   /* pixels da tela por 1% de largura */
      const wpct = Math.max(10, Math.min(100, ((ev.clientX - ax) * ux + (ev.clientY - ay) * uy) * dir / k - padPct));
      c.title.wrap = Math.round(wpct * 10) / 10;
      const half = (wpct + padPct) * k / 2, ncx = ax + ux * dir * half, ncy = ay + uy * dir * half;   /* o centro novo da caixa */
      kset(c, 'x', x0 + (ncx - cxs) / r.k / p.w * 100); kset(c, 'y', y0 + (ncy - cys) / r.k / p.h * 100);
      $('tWrap').value = c.title.wrap; $('tWrapVal').textContent = `${Math.round(c.title.wrap)}%`; fill($('tWrap'));
    }
    else {
      let a = rot0 + (Math.atan2(ev.clientY - cys, ev.clientX - cxs) - a0) * 180 / Math.PI;
      if (ev.shiftKey) a = Math.round(a / 15) * 15;   /* shift: de 15 em 15 graus */
      kset(c, 'rot', ((a + 540) % 360) - 180);
    }
    st.dirty = true; kfRefresh();
  };
  let moved = false;
  const mv2 = (ev) => { if (!moved && Math.hypot(ev.clientX - px0, ev.clientY - py0) < 3) return; moved = true; mv(ev); };
  const up = () => { guides(false, false); removeEventListener('pointermove', mv2); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (moved) commit(); };
  addEventListener('pointermove', mv2); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
$('tbox').addEventListener('dblclick', () => { const c = selClip(); if (c?.kind === 'title') startEdit(c); });
$('screen').addEventListener('dblclick', (e) => { if (e.target.closest('.tbox, .vstage__edit, .cropbar, .cropf')) return; const c = selClip(); if (c?.kind === 'title') startEdit(c); });
/* clicar no quadro: ferramenta Texto escreve ali; ferramenta Mover escolhe o que está por cima */
$('screen').addEventListener('pointerdown', (e) => {
  if (!st.open || e.button !== 0 || e.target.closest('.tbox, .vstage__edit, .cropbar, .cropf') || (e.target.closest('.nle__empty') && (VT.tool !== 'texto' || e.target.closest('button')))) return;
  const r = compRect(), fx = (e.clientX - r.left) / r.k, fy = (e.clientY - r.top) / r.k;
  if (fx < 0 || fy < 0 || fx > p.w || fy > p.h) return;
  if (VT.tool === 'texto') {
    e.preventDefault();
    const d = C.get().video.photo;
    const tr = textTrackFor(textGen().label, st.t, d);
    const c = addGen({ ...textGen(), o: { ...textGen().o, text: 'Seu texto', anim: 'nenhuma' } }, tr.id, st.t);
    c.x = (fx - p.w / 2) / p.w * 100; c.y = (fy - p.h / 2) / p.h * 100; st.sel = c.id;
    commit(); setVTool('mover');
    requestAnimationFrame(() => requestAnimationFrame(() => { keepInside(c); requestAnimationFrame(() => requestAnimationFrame(() => startEdit(c, true))); }));   /* espera o texto ser desenhado */
    return;
  }
  const hit = visualAt(fx, fy);
  if (hit && hit.id !== st.sel) { st.sel = hit.id; st.multi.clear(); renderAll(); placeStage(); xformDown(e, 'move'); }   /* escolhe e já arrasta */
  else if (!hit && st.sel) { st.sel = null; renderAll(); }
});
function setVTool(t) {
  if (t === 'cortar' && !st.crop) { setCrop(true); if (!st.crop) return; }   /* sem vídeo ou foto escolhido, não entra */
  VT.tool = t;
  if (t !== 'cortar' && st.crop) setCrop(false);
  document.querySelectorAll('[data-vtool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vtool === t)));
  $('stage').classList.toggle('is-text', t === 'texto');
  $('rows').classList.toggle('is-text', t === 'texto');
}
document.querySelectorAll('[data-vtool]').forEach((b) => b.addEventListener('click', () => setVTool(b.dataset.vtool)));
/* escrever direto no texto, na tela */
function startEdit(c, fresh) {
  if (c?.kind !== 'title') return;
  play(false);
  const ta = $('stageEdit'), r = compRect(), b = clipBox(c); if (!b) return;
  VT.editing = c.id; VT.before = c.title.text;
  const t = c.title, fs = t.size / 100 * p.h * kv(c, 'scale') * r.k;
  ta.value = t.text; ta.hidden = false; $('tbox').hidden = true;
  Object.assign(ta.style, {
    left: `${r.x + (b.cx - b.w / 2) * r.k}px`, top: `${r.y + (b.cy - b.h / 2) * r.k}px`, width: `${Math.max(120, b.w * r.k)}px`, height: `${Math.max(fs * 1.5, b.h * r.k)}px`,
    fontSize: `${fs}px`, fontFamily: `"${t.font}", Inter, sans-serif`, fontWeight: t.weight, fontStyle: t.italic ? 'italic' : 'normal', lineHeight: t.line,
    letterSpacing: `${(t.spacing || 0) / 100 * fs}px`, textAlign: { esquerda: 'left', direita: 'right' }[t.align] || 'center', textTransform: t.upper ? 'uppercase' : 'none',
    transform: `rotate(${b.rot}deg)`, color: t.color || '#fff',
  });
  VT.cx = r.x + b.cx * r.k; VT.cy = r.y + b.cy * r.k; fitEdit();
  ta.focus(); if (fresh) ta.select(); else ta.setSelectionRange(ta.value.length, ta.value.length);
}
/* a caixa de escrever cresce com o texto e fica centrada no lugar do texto (antes cortava o começo da palavra) */
function fitEdit() {
  const ta = $('stageEdit'), c = p.clips.find((x) => x.id === VT.editing), r = compRect();
  /* quebra as linhas na mesma largura do texto no vídeo (a largura do título), como o desenho final */
  const maxW = c?.title ? Math.max(80, (c.title.wrap ?? 86) / 100 * p.w * kv(c, 'scale') * r.k + 8) : 9999;
  ta.style.whiteSpace = 'pre'; ta.style.width = '0px'; ta.style.height = '0px';
  const w = Math.min(maxW, Math.max(80, ta.scrollWidth + 8));
  ta.style.whiteSpace = 'pre-wrap'; ta.style.width = `${w}px`;
  const h = ta.scrollHeight + 2;
  /* centrada no lugar do texto, sem sair do quadro */
  const fl = r.x, fr = r.x + p.w * r.k, left = Math.max(fl, Math.min(fr - w, VT.cx - w / 2));
  Object.assign(ta.style, { height: `${h}px`, left: `${left}px`, top: `${VT.cy - h / 2}px` });
}
/* o texto inteiro dentro do quadro: se a caixa passa de uma borda, ele anda para dentro (a ferramenta Texto perto da
   borda deixava metade do texto fora do vídeo) */
function keepInside(c) {
  const b = clipBox(c); if (!b) return;
  const half = b.w / 2, hh = b.h / 2, m = p.w * 0.03;
  const cx = Math.max(half + m, Math.min(p.w - half - m, b.cx)), cy = Math.max(hh + m, Math.min(p.h - hh - m, b.cy));
  if (cx !== b.cx) kset(c, 'x', kv(c, 'x') + (cx - b.cx) / p.w * 100);
  if (cy !== b.cy) kset(c, 'y', kv(c, 'y') + (cy - b.cy) / p.h * 100);
  st.dirty = true;
}
function endEdit(keep) {
  const ta = $('stageEdit'); if (!VT.editing) return;
  const c = p.clips.find((x) => x.id === VT.editing);
  VT.editing = null; ta.hidden = true;
  if (c && !keep) { c.title.text = VT.before; c.name = VT.before.split('\n')[0]; }
  commit();
  if (c) requestAnimationFrame(() => requestAnimationFrame(() => { keepInside(c); placeStage(); }));
}
$('stageEdit').addEventListener('input', () => {
  const c = p.clips.find((x) => x.id === VT.editing); if (!c) return;
  c.title.text = $('stageEdit').value; c.name = c.title.text.split('\n')[0] || 'Título'; st.dirty = true; fitEdit();
});
$('stageEdit').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); endEdit(false); }
  else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); endEdit(true); }
});
$('stageEdit').addEventListener('blur', () => endEdit(true));

/* ---------- opções de texto novas: fonte em lista, estilo, espaçamento, entrelinha, caixa, sombra ---------- */
/* a lista de fontes: busca e tipo no topo; Safelayer, Do Windows e o catálogo do Google Fonts (fontes.js). As do
   Google que já estão no computador aparecem escritas nelas mesmas; as outras baixam ao escolher (a seta) */
const fontUI = { q: '', cat: '', shown: 80 };
$('tFont').innerHTML = `<div class="fpick__top"><input class="pm__search fpick__q" type="search" placeholder="Buscar fonte" aria-label="Buscar fonte"><button class="chip fpick__type" type="button" data-ftype aria-haspopup="menu" aria-label="Tipo de fonte">Todas ▾</button></div><div class="fpick__list"></div>`;
const fontOpt = (f) => `<button class="dd__opt fpick__opt" type="button" role="option" data-v="${esc(f)}"${isLoaded(f) ? ` style="font-family:'${esc(f)}'"` : ''}>${esc(f)}${isLoaded(f) ? '' : '<span class="fpick__dl" aria-hidden="true">↓</span>'}</button>`;
async function renderFonts() {
  const q = fontUI.q.trim().toLowerCase(), hit = (f) => !q || f.toLowerCase().includes(q);
  const cat = await catalogFonts(), google = cat.filter((f) => (!fontUI.cat || f.cat === fontUI.cat) && hit(f.family));
  const groups = [];
  if (!fontUI.cat) {
    const own = OWN.filter(hit), sys = SYSTEM.filter(hit);
    if (own.length) groups.push(`<p class="fpick__group">Safelayer</p>${own.map(fontOpt).join('')}`);
    if (sys.length) groups.push(`<p class="fpick__group">Do Windows</p>${sys.map(fontOpt).join('')}`);
  }
  if (google.length) groups.push(`<p class="fpick__group">Google Fonts <span>${google.length.toLocaleString('pt-BR')}</span></p>${google.slice(0, fontUI.shown).map((f) => fontOpt(f.family)).join('')}${google.length > fontUI.shown ? '<button class="link fpick__more" type="button" data-fmore>Mostrar mais</button>' : ''}`);
  $('tFont').querySelector('.fpick__list').innerHTML = groups.join('') || '<p class="fpick__none">Nenhuma fonte com esse nome</p>';
}
const fontOpen = (on) => {
  $('tFont').hidden = !on; $('tFontBtn').setAttribute('aria-expanded', String(on));
  if (on) {
    /* presa ao botão e fixa na tela: o Inspetor rola e cortava a lista */
    const r = $('tFontBtn').getBoundingClientRect(), l = $('tFont'), w = 300;
    const below = innerHeight - r.bottom - 12, above = r.top - 12, down = below >= 260 || below >= above;
    l.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
    l.style.top = down ? `${r.bottom + 6}px` : 'auto';
    l.style.bottom = down ? 'auto' : `${innerHeight - r.top + 6}px`;
    l.style.maxHeight = `${Math.min(420, down ? below : above)}px`;
    renderFonts(); setTimeout(() => $('tFont').querySelector('.fpick__q').focus({ preventScroll: true }), 0);
  }
};
$('tFontBtn').addEventListener('click', () => fontOpen($('tFont').hidden));
$('tFont').querySelector('.fpick__q').addEventListener('input', (e) => { fontUI.q = e.target.value; fontUI.shown = 80; renderFonts(); });
$('tFont').querySelector('.fpick__q').addEventListener('keydown', (e) => e.stopPropagation());   /* digitar não aciona os atalhos */
$('tFont').addEventListener('click', (e) => {
  const ty = e.target.closest('[data-ftype]');
  if (ty) {   /* o tipo (Sem serifa, Com serifa…) numa lista presa ao botão */
    popupMenu(0, 0, CATS.map(([v, l]) => ({ label: l, checked: () => fontUI.cat === v, run: () => { fontUI.cat = v; fontUI.shown = 80; ty.textContent = `${l} ▾`; ty.setAttribute('aria-pressed', String(!!v)); renderFonts(); } })), { anchor: ty });
    return;
  }
  if (e.target.closest('[data-fmore]')) { fontUI.shown += 120; renderFonts(); return; }
  const o = e.target.closest('[data-v]'); if (!o) return;
  fontOpen(false);
  const f = o.dataset.v;
  if (isGoogle(f) && !isLoaded(f)) {   /* baixa (uma vez) e o texto redesenha quando ela chega */
    $('tFontLabel').textContent = `${f}…`;
    ensureFont(f).then((ok) => { if (!ok) notice({ title: 'Não deu para baixar a fonte', text: 'Ela baixa uma vez, pela internet. Confira a conexão e escolha de novo', timeout: 6000 }); renderTextExtras(selClip()); });
  }
});
/* fonte que chega (escolhida agora ou aberta com o projeto): a prévia redesenha os textos com ela */
onFont(() => { comp.genCache?.clear(); comp.wigCache?.clear(); st.dirty = true; });
loadHaveFonts();
addEventListener('pointerdown', (e) => { if (!$('tFont').hidden && !e.target.closest('#tFontDd, .menubar__list')) fontOpen(false); });   /* a lista do tipo é parte da escolha */
addEventListener('resize', () => { if (!$('tFont').hidden) fontOpen(false); });
$('insp').addEventListener('scroll', (e) => { if (!$('tFont').hidden && !$('tFont').contains(e.target)) fontOpen(false); }, true);   /* fixa na tela: rolar o Inspetor fecha */
for (const [id, k] of [['tItalic', 'italic'], ['tUpper', 'upper']]) $(id).addEventListener('click', () => { const c = selClip(); if (!c?.title) return; const v = !c.title[k]; eachTitle((t) => { t[k] = v; }); commit(); });
const TXT_RANGES = [['tShapeAmt', 'shapeAmt', (v) => `${v}`], ['tGlow', 'glow', (v) => `${v}`], ['tWig', 'wig', (v) => `${v}`], ['tWrap', 'wrap', (v) => `${v}%`], ['tSpacing', 'spacing', (v) => `${v}`], ['tLine', 'line', (v) => v.toFixed(2).replace('.', ',')], ['tBoxPad', 'boxPad', (v) => `${v}`], ['tBoxRad', 'boxRad', (v) => `${v}`], ['tShadowBlur', 'shadowBlur', (v) => `${v}`]];
for (const [id, k, show] of TXT_RANGES) $(id).addEventListener('input', () => {
  const c = selClip(); if (!c?.title) return;
  eachTitle((t) => { t[k] = +$(id).value; }); $(`${id}Val`).textContent = show(+$(id).value); fill($(id)); st.dirty = true;
  if (id === 'tWig') $('tWigRow').hidden = !(+$(id).value > 0);
  clearTimeout(textTimer); textTimer = setTimeout(commit, 300);
});
$('boomSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-boom]'), c = selClip(); if (!b || c?.kind !== 'video') return;
  const n = +b.dataset.boom; P.setBoom(p, c, n); const pr = partner(c); if (pr) P.setBoom(p, pr, n);   /* o áudio vinculado acompanha a duração (mudo) */
  commit(); announce(n ? 'Vai e volta ligado' : 'Vai e volta desligado');
});
$('smoothBtn').addEventListener('click', () => {
  const c = selClip(); if (c?.kind !== 'video') return;
  c.smooth = !c.smooth;
  if (c.smooth && c.speed >= 1) notice({ title: 'Suave liga na câmera lenta', text: 'Baixe a velocidade do clipe (abaixo de 100%) para ver a diferença', timeout: 5000 });
  commit(); warmFlow();
});
function renderTextExtras(c) {
  if (!c?.title) return;
  const t = c.title;
  $('tFontLabel').textContent = t.font; $('tFontLabel').style.fontFamily = `'${t.font}'`;
  $('tItalic').setAttribute('aria-pressed', String(!!t.italic)); $('tUpper').setAttribute('aria-pressed', String(!!t.upper));
  for (const [id, k, show] of TXT_RANGES) { const v = t[k] ?? +$(id).getAttribute('value'); $(id).value = v; $(`${id}Val`).textContent = show(+v); fill($(id)); }   /* título antigo sem o campo: o padrão do controle */
  $('tShadow').querySelectorAll('[data-sw]').forEach((b) => b.setAttribute('aria-pressed', String(!t.shadow ? b.dataset.sw === '' : b.dataset.sw === t.shadowColor)));
}

/* ---------- fundo verde (chave.js): ligar, cor (automática, verde, azul, conta-gotas), ajustes e a máscara ---------- */
const KEY_RANGES = [['keySim', 'sim'], ['keySmooth', 'smooth'], ['keySpill', 'spill'], ['keyChoke', 'choke']];
const keyOf2 = (c) => (c.key ??= { ...KEY_DEFAULT });
const keyable = (c) => !!c && (c.kind === 'video' || c.kind === 'image');
function renderKey(c) {
  document.querySelectorAll('[data-keyable]').forEach((s) => { s.hidden = !keyable(c); });
  if (!keyable(c)) return;
  const k = c.key || KEY_DEFAULT;
  $('keyOn').setAttribute('aria-pressed', String(!!k.on)); $('keyOn').textContent = k.on ? 'Ligado' : 'Desligado';
  $('keyCtl').hidden = !k.on; $('keySw').style.background = k.color;
  document.querySelectorAll('[data-keyc]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.keyc === k.color)));
  for (const [id, f] of KEY_RANGES) { $(id).value = k[f] ?? KEY_DEFAULT[f]; $(`${id}Val`).textContent = String($(id).value); fill($(id)); }
  $('keyView').setAttribute('aria-pressed', String(!!k.view));
}
$('keyOn').addEventListener('click', () => {
  const c = selClip(); if (!keyable(c)) return;
  const k = keyOf2(c); k.on = !k.on;
  if (k.on && c.cut) c.cut.on = false;   /* um recorte de cada vez */
  if (k.on && !k.picked) {   /* ligou pela primeira vez: acha a cor do fundo pela borda do quadro */
    const src = srcOf(c, st.t); const m = media.get(c.media);
    const g = src && m ? guessKey(src, m.w, m.h) : null;
    if (g) { k.color = g; announce('Cor do fundo encontrada pela borda do quadro'); }
  }
  commit();
});
document.querySelectorAll('[data-keyc]').forEach((b) => b.addEventListener('click', () => { const c = selClip(); if (!keyable(c)) return; const k = keyOf2(c); k.color = b.dataset.keyc; k.picked = true; commit(); }));
for (const [id, f] of KEY_RANGES) $(id).addEventListener('input', () => {
  const c = selClip(); if (!keyable(c)) return;
  keyOf2(c)[f] = +$(id).value; $(`${id}Val`).textContent = $(id).value; fill($(id)); st.dirty = true;
  clearTimeout(textTimer); textTimer = setTimeout(commit, 300);
});
$('keyView').addEventListener('click', () => { const c = selClip(); if (!keyable(c)) return; const k = keyOf2(c); k.view = !k.view; commit(); });
$('keyReset').addEventListener('click', () => { const c = selClip(); if (!keyable(c) || !c.key) return; Object.assign(c.key, { sim: 30, smooth: 30, spill: 70, choke: 20, view: false }); commit(); });
/* conta-gotas: o próximo clique na tela lê a cor da imagem original (com o fundo de volta, por um instante) */
$('keyPick').addEventListener('click', () => {
  const on = $('keyPick').getAttribute('aria-pressed') !== 'true';
  $('keyPick').setAttribute('aria-pressed', String(on)); $('screen').classList.toggle('is-picking', on);
  if (on) announce('Clique no fundo, na tela, para pegar a cor');
});
$('screen').addEventListener('pointerdown', (e) => {
  if ($('keyPick').getAttribute('aria-pressed') !== 'true') return;
  e.preventDefault(); e.stopImmediatePropagation();
  $('keyPick').setAttribute('aria-pressed', 'false'); $('screen').classList.remove('is-picking');
  const c = selClip(); if (!keyable(c)) return;
  const k = keyOf2(c), was = k.on; k.on = false;
  comp.draw(p, st.t, srcOf, performance.now() / 1000);   /* um quadro sem tirar o fundo, para ler a cor de verdade */
  const r = $('comp').getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * $('comp').width), y = Math.round((e.clientY - r.top) / r.height * $('comp').height);
  /* lê os pixels numa cópia pequena: ler direto do quadro faz o navegador tirá-lo da placa de vídeo e tudo fica lento */
  const pk = new OffscreenCanvas(5, 5), pg = pk.getContext('2d', { willReadFrequently: true });
  pg.drawImage($('comp'), Math.max(0, x - 2), Math.max(0, y - 2), 5, 5, 0, 0, 5, 5);
  const d = pg.getImageData(0, 0, 5, 5).data;
  const avg = [0, 1, 2].map((j) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i + j]; return Math.round(s / (d.length / 4)); });
  k.color = '#' + avg.map((v) => v.toString(16).padStart(2, '0')).join(''); k.picked = true; k.on = was || true;
  commit(); announce('Cor do fundo escolhida');
}, true);

/* ---------- Remover fundo (IA): recorte.js analisa a mídia (vários Workers em paralelo) e guarda as máscaras ----------
   Uma máscara a cada 1/10 s do trecho usado do clipe; no meio, a do instante é a mistura das duas vizinhas. Ficam no
   IndexedDB "safelayer-recortes" (por mídia), para não analisar de novo ao reabrir o projeto */
const CUT_FPS = 10;
const cuts = new Map();   /* mídia → { fps, t0, w, h, frames: Uint8Array[] } */
const cutDb = new Promise((ok) => { const r = indexedDB.open('safelayer-recortes', 1); r.onupgradeneeded = () => r.result.createObjectStore('mascaras'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
async function cutLoad(id) {
  if (cuts.has(id)) return cuts.get(id);
  const d = await cutDb; if (!d) return null;
  const v = await new Promise((ok) => { const q = d.transaction('mascaras').objectStore('mascaras').get(id); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); });
  if (v) { cuts.set(id, v); st.dirty = true; }
  return v;
}
async function cutSave(id, v) { cuts.set(id, v); const d = await cutDb; if (d) d.transaction('mascaras', 'readwrite').objectStore('mascaras').put(v, id); }
const cutMix = { buf: null };
comp.cutOf = (c, t) => {
  const v = cuts.get(c.media); if (!v) { if (c.cut?.on) cutLoad(c.media); return null; }
  const mt = c.kind === 'image' ? 0 : mediaTime(c, t), x = Math.max(0, Math.min(v.frames.length - 1, (mt - v.t0) * v.fps));
  const i0 = Math.floor(x), i1 = Math.min(v.frames.length - 1, i0 + 1), f = x - i0, a = v.frames[i0], b = v.frames[i1];
  if (!a) return null;
  if (!b || f < 0.02 || a === b) return { w: v.w, h: v.h, data: a };
  if (cutMix.buf?.length !== a.length) cutMix.buf = new Uint8Array(a.length);
  const o = cutMix.buf; for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * f;
  return { w: v.w, h: v.h, data: o };
};
let cutJob = null;
async function analyzeCut(c) {
  const m = media.get(c.media); if (!m) return false;
  if (!(await ensureIa())) return false;
  const isImg = c.kind === 'image', t0 = isImg ? 0 : Math.max(0, c.in - 0.2), t1 = isImg ? 0 : Math.min(m.duration, c.out + 0.2);
  const n = isImg ? 1 : Math.max(1, Math.ceil((t1 - t0) * CUT_FPS) + 1);
  const job = cutJob = { cancel: false, workers: [] };
  $('busy').hidden = false; $('busyTitle').textContent = 'Preparando a IA…'; setBusy(null, 'No seu computador, baixa uma vez, cerca de 25 MB', '');
  /* vários Workers ao mesmo tempo (cada um num núcleo do processador) */
  const N = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
  const mk = () => new Worker(new URL('./recorte.js', import.meta.url), { type: 'module' });
  const call = (wk, msg, tr) => new Promise((ok) => { wk.onmessage = ({ data }) => { if (data.type === 'baixando') { const pct = data.total ? data.loaded / data.total : null; setBusy(pct, 'Baixando o modelo de recorte, uma vez só', 'Baixando'); return; } ok(data); }; wk.postMessage(msg, tr || []); });
  try {
    const first = mk(); job.workers.push(first);
    const r0 = await call(first, { type: 'carregar' }); if (r0.type === 'erro') throw new Error(r0.msg);
    for (let i = 1; i < N; i++) job.workers.push(mk());
    await Promise.all(job.workers.slice(1).map((wk) => call(wk, { type: 'carregar' })));
    /* os quadros: um vídeo à parte, pulando de 1/10 em 1/10 s */
    let el = null;
    if (!isImg) { el = document.createElement('video'); el.muted = true; el.src = m.url; await new Promise((ok, no) => { el.onloadeddata = ok; el.onerror = no; }); }
    const sc = Math.min(1, 512 / Math.min(m.w, m.h)), bw = Math.round(m.w * sc), bh = Math.round(m.h * sc);
    const grab = async (i) => {
      if (isImg) return createImageBitmap(m.bmp, { resizeWidth: bw, resizeHeight: bh });
      el.currentTime = Math.min(t1, t0 + i / CUT_FPS); await new Promise((ok) => { el.onseeked = ok; });
      return createImageBitmap(el, { resizeWidth: bw, resizeHeight: bh });
    };
    const frames = new Array(n); let done = 0, next = 0, w = 0, h = 0;
    $('busyTitle').textContent = 'Removendo o fundo…';
    const run = async (wk) => {
      while (next < n && !job.cancel) {
        const i = next++, bm = await grab(i);
        const r = await call(wk, { type: 'quadro', id: i, bitmap: bm }, [bm]);
        if (r.type === 'erro') throw new Error(r.msg);
        frames[i] = r.data; w = r.w; h = r.h; done++;
        setBusy(done / n, `${done} de ${n} quadros, no seu computador`, 'Analisando');
      }
    };
    /* a leitura dos quadros do vídeo é uma só (um elemento de vídeo): o pulo é em fila, a IA em paralelo */
    let lock = Promise.resolve(); const grab0 = grab;
    const grabSeq = (i) => { const p2 = lock.then(() => grab0(i)); lock = p2.catch(() => {}); return p2; };
    const runSeq = async (wk) => {
      while (next < n && !job.cancel) {
        const i = next++, bm = await grabSeq(i);
        const r = await call(wk, { type: 'quadro', id: i, bitmap: bm }, [bm]);
        if (r.type === 'erro') throw new Error(r.msg);
        frames[i] = r.data; w = r.w; h = r.h; done++;
        setBusy(done / n, `${done} de ${n} quadros, no seu computador`, 'Analisando');
      }
    };
    await Promise.all(job.workers.map(isImg ? run : runSeq));
    if (job.cancel) return false;
    await cutSave(c.media, { fps: CUT_FPS, t0, w, h, frames });
    return true;
  } catch (e) {
    console.error('remover fundo:', e);
    notice({ title: 'Não deu para remover o fundo', text: /fetch|network|Failed to/i.test(String(e)) ? 'Sem internet para baixar o modelo na primeira vez. Conecte e tente de novo' : String(e.message || e), timeout: 7000 });
    return false;
  } finally {
    for (const wk of job.workers) wk.terminate();
    if (cutJob === job) cutJob = null;
    $('busy').hidden = true;
  }
}
$('busyCancel').addEventListener('click', () => { if (cutJob) cutJob.cancel = true; });
function renderCut(c) {
  if (!keyable(c)) return;
  const k = c.cut || CUT_DEFAULT;
  $('cutOn').setAttribute('aria-pressed', String(!!k.on)); $('cutOn').textContent = k.on ? 'Ligado' : 'Desligado';
  $('cutCtl').hidden = !k.on;
  for (const [id, f] of [['cutChoke', 'choke'], ['cutSoft', 'soft']]) { $(id).value = k[f] ?? CUT_DEFAULT[f]; $(`${id}Val`).textContent = String($(id).value); fill($(id)); }
  $('cutView').setAttribute('aria-pressed', String(!!k.view));
}
const cutOf2 = (c) => (c.cut ??= { ...CUT_DEFAULT });
/* a máscara cobre o trecho do clipe? (aparou para mais longe depois de analisar: analisa de novo) */
const cutCovers = (c, v) => !!v && (c.kind === 'image' || (v.t0 <= c.in + 0.05 && v.t0 + (v.frames.length - 1) / v.fps >= c.out - 0.15));
$('cutOn').addEventListener('click', async () => {
  const c = selClip(); if (!keyable(c) || cutJob) return;
  const k = cutOf2(c);
  if (k.on) { k.on = false; commit(); return; }
  if (!cutCovers(c, await cutLoad(c.media)) && !(await analyzeCut(c))) return;
  if (c.key) c.key.on = false;   /* um recorte de cada vez */
  k.on = true; commit(); announce('Fundo removido');
});
$('cutRedo').addEventListener('click', async () => { const c = selClip(); if (!keyable(c) || cutJob) return; cuts.delete(c.media); if (await analyzeCut(c)) { cutOf2(c).on = true; commit(); } });
for (const [id, f] of [['cutChoke', 'choke'], ['cutSoft', 'soft']]) $(id).addEventListener('input', () => {
  const c = selClip(); if (!keyable(c)) return;
  cutOf2(c)[f] = +$(id).value; $(`${id}Val`).textContent = $(id).value; fill($(id)); st.dirty = true;
  clearTimeout(textTimer); textTimer = setTimeout(commit, 300);
});
$('cutView').addEventListener('click', () => { const c = selClip(); if (!keyable(c)) return; const k = cutOf2(c); k.view = !k.view; commit(); });

/* ---------- modo de mesclagem e LUT .cube ---------- */
const BLEND_NAMES = { normal: 'Normal', multiplicar: 'Multiplicar', tela: 'Tela', sobrepor: 'Sobrepor', luzsuave: 'Luz suave', luzforte: 'Luz forte', clarear: 'Clarear', escurecer: 'Escurecer', somar: 'Somar', diferenca: 'Diferença', cor: 'Cor', luminosidade: 'Luminosidade' };
/* as LUTs ficam no IndexedDB "safelayer-luts" (os dados são grandes: o projeto guarda só o nome e a força) */
const luts = new Map();
const lutDb = new Promise((ok) => { const r = indexedDB.open('safelayer-luts', 1); r.onupgradeneeded = () => r.result.createObjectStore('luts'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
const lutLoading = new Set();
comp.lutOf = thumbComp.lutOf = (id) => {
  if (luts.has(id)) return luts.get(id);
  if (!lutLoading.has(id)) { lutLoading.add(id); lutDb.then((d) => d && new Promise((ok) => { const q = d.transaction('luts').objectStore('luts').get(id); q.onsuccess = () => { if (q.result) { luts.set(id, q.result); st.dirty = true; } ok(); }; q.onerror = ok; })); }
  return null;
};
function renderLook(c) {
  if (!P.takesFx(c)) return;
  $('blendLabel').textContent = BLEND_NAMES[c.blend || 'normal'];
  const l = c.post?.lut;
  $('lutBtn').textContent = l?.id ? l.name : 'Carregar .cube…'; $('lutDel').hidden = !l?.id; $('lutMixRow').hidden = !l?.id;
  if (l?.id) { $('lutMix').value = l.mix ?? 100; $('lutMixVal').textContent = `${$('lutMix').value}%`; fill($('lutMix')); }
}
$('blendBtn').addEventListener('click', () => {
  const c = selClip(); if (!P.takesFx(c)) return;
  const r = $('blendBtn').getBoundingClientRect();
  popupMenu(r.left, r.bottom + 4, Object.entries(BLEND_NAMES).map(([k, n]) => ({ label: n, checked: () => (c.blend || 'normal') === k, run: () => { eachSel((x) => { if (P.takesFx(x)) x.blend = k === 'normal' ? undefined : k; }); commit(); } })));
});
$('lutBtn').addEventListener('click', () => {
  const c = selClip(); if (!P.takesFx(c)) return;
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: '.cube' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 40e6) { notice({ title: 'LUT grande demais', text: 'Um arquivo .cube costuma ter poucos MB', timeout: 5000 }); return; }
    try {
      const L = parseCube(await f.text()), id = `lut-${crypto.randomUUID()}`, name = (L.title || f.name.replace(/\.cube$/i, '')).slice(0, 40);
      luts.set(id, L); const d = await lutDb; if (d) d.transaction('luts', 'readwrite').objectStore('luts').put(L, id);
      eachSel((x) => { if (P.takesFx(x)) { x.post ??= { bloom: 0, grain: 0, chroma: 0, vig: 0 }; x.post.lut = { id, name, mix: 100 }; } });
      commit(); announce(`LUT ${name} aplicada`);
    } catch (e) { notice({ title: 'Não deu para ler essa LUT', text: e.message, timeout: 7000 }); }
  });
  inp.click();
});
$('lutDel').addEventListener('click', () => { eachSel((x) => { if (x.post?.lut) delete x.post.lut; }); commit(); });
$('lutMix').addEventListener('input', () => {
  const v = +$('lutMix').value; eachSel((x) => { if (x.post?.lut) x.post.lut.mix = v; }); $('lutMixVal').textContent = `${v}%`; fill($('lutMix')); st.dirty = true;
  clearTimeout(textTimer); textTimer = setTimeout(commit, 300);
});

/* ---------- marcadores nas batidas da música (batidas.js) ---------- */
async function beatMarkers() {
  if (!st.open) return;
  let c = selClip(); if (!c || !(c.kind === 'audio' || c.kind === 'video')) c = p.clips.find((x) => x.kind === 'audio') || p.clips.find((x) => x.kind === 'video');
  const m = c && media.get(c.media);
  if (!m) { notice({ title: 'Escolha a música', text: 'Escolha o clipe de áudio (ou de vídeo) com a música na linha do tempo', timeout: 5000 }); return; }
  $('busy').hidden = false; $('busyTitle').textContent = 'Ouvindo as batidas…'; setBusy(null, 'No seu computador', '');
  try {
    const buf = await (await fetch(m.url)).arrayBuffer();
    const ctx = new OfflineAudioContext(1, 44100, 44100), ab = await ctx.decodeAudioData(buf);
    const ch = ab.getChannelData(0), mono = ab.numberOfChannels > 1 ? Float32Array.from(ch, (v, i) => (v + ab.getChannelData(1)[i]) / 2) : ch;
    const { bpm, beats } = findBeats(mono, ab.sampleRate);
    let n = 0;
    for (const b of beats) {
      if (b.time < c.in || b.time > c.out) continue;
      const t = P.snapFrame(p, c.start + (b.time - c.in) / c.speed);
      if (p.markers.some((x) => Math.abs(x.t - t) < 0.5 / p.fps)) continue;
      p.markers.push({ t, color: b.down ? '#c6ff00' : '#8b5cf6', name: b.down ? 'Tempo forte' : '', beat: true }); n++;
    }
    p.markers.sort((a, b) => a.t - b.t); commit();
    notice({ title: `${n} batidas marcadas, ${bpm} BPM`, text: 'Limão: o tempo forte de cada compasso. Os cortes grudam nos marcadores com o ímã ligado', timeout: 6000 });
  } catch (e) { console.error('batidas:', e); notice({ title: 'Não deu para ouvir a música', text: 'Confira se o arquivo ainda abre', timeout: 5000 }); }
  finally { $('busy').hidden = true; }
}
function clearBeatMarkers() { const n0 = p.markers.length; p.markers = p.markers.filter((m) => !m.beat); if (p.markers.length !== n0) { commit(); announce('Marcadores de batida tirados'); } }

/* ---------- abaixar a música quando alguém fala (ducking, como o live-ducking do OpenReel) ----------
   A música são os clipes de áudio escolhidos (ou, sem escolha, os da faixa de áudio com mais música); a voz é o som
   de todos os outros clipes. A fala sai da forma de onda (100 picos por segundo, sem decodificar de novo): acima do
   limiar é fala, com 0,35 s de folga e pausas menores que 0,6 s emendadas. Em cada fala, quadros-chave de volume
   na música: desce em 0,25 s até 30% e volta em 0,5 s depois. Ctrl+Z desfaz */
function duckMusic() {
  if (!st.open) return;
  let music = selected().filter((c) => c.kind === 'audio');
  if (!music.length) { const sc = selClip(); if (sc?.kind === 'audio') music = [sc]; }
  if (!music.length) { notice({ title: 'Escolha a música', text: 'Escolha o clipe de áudio da música na linha do tempo e tente de novo', timeout: 5000 }); return; }
  const ids = new Set(music.map((c) => c.id)), R = PEAKS_PER_SEC, dur = P.projectDur(p), act = new Uint8Array(Math.ceil(dur * R) + 1);
  for (const c of p.clips) {
    if (ids.has(c.id) || c.off || !(c.kind === 'audio' || c.kind === 'video') || !clipSound(c)) continue;
    const pk = media.get(c.media)?.peaks; if (!pk) continue;
    const a = Math.floor(c.start * R), b = Math.floor(P.clipEnd(c) * R);
    for (let i = a; i < b && i < act.length; i++) { const v = pk[Math.floor((c.in + (i / R - c.start) * c.speed) * R)] || 0; if (v > 62) act[i] = 1; }
  }
  /* folga e emenda */
  const regs = []; let s0 = -1;
  for (let i = 0; i <= act.length; i++) { const on = act[i]; if (on && s0 < 0) s0 = i; if (!on && s0 >= 0) { regs.push([s0 / R, i / R]); s0 = -1; } }
  const merged = [];
  for (const [a, b] of regs) { if (b - a < 0.12) continue; const l = merged.at(-1); if (l && a - l[1] < 0.6) l[1] = b; else merged.push([a, b]); }
  if (!merged.length) { notice({ title: 'Não achamos fala', text: 'Nenhum outro clipe com voz toca junto com a música', timeout: 5000 }); return; }
  /* só mexe se alguma fala cair no trecho da música */
  if (!music.some((c) => merged.some(([a, b]) => b > c.start && a < P.clipEnd(c)))) { notice({ title: 'Não achamos fala junto da música', text: 'Nenhuma fala toca no mesmo trecho que a música escolhida', timeout: 5000 }); return; }
  let n = 0;
  for (const c of music) {
    const base = P.valAt(c, 'vol', 0) ?? 1, low = base * 0.3, d = P.clipDur(c);
    c.kf ??= {}; c.kf.vol = [];
    const key = (t, v) => { if (t >= 0 && t <= d) P.setKey(p, c, 'vol', t, v); };
    for (const [a, b] of merged) {
      const ta = a - c.start, tb = b - c.start; if (tb < 0 || ta > d) continue;
      key(Math.max(0, ta - 0.25), base); key(Math.max(0, ta), low); key(Math.min(d, tb + 0.35), low); key(Math.min(d, tb + 0.85), base); n++;
    }
    if (!c.kf.vol.length) delete c.kf.vol;
  }
  commit();
  notice({ title: `A música abaixa em ${n} fala${n === 1 ? '' : 's'}`, text: 'Para 30% enquanto alguém fala, e volta logo depois. Ctrl+Z desfaz', timeout: 6000 });
}

/* ---------- o tour guiado da primeira vez (tour.js) ---------- */
function videoTour(force = false) {
  startTour('video', [
    { icon: 'ola', title: 'Boas-vindas ao Safelayer Cut', text: 'Um tour rápido pelo editor, uns 30 segundos. Dá para pular quando quiser.' },
    { target: '.nle__pool', icon: 'midia', title: 'Comece pela sua mídia', text: 'Importe vídeos, fotos e músicas pelo botão ou arrastando os arquivos para cá. Efeitos, looks e transições ficam nas outras abas.', tip: 'Dois cliques num cartão põem a mídia no fim da linha do tempo.' },
    { target: '.nle__tl', icon: 'tempo', title: 'Monte na linha do tempo', text: 'Arraste os clipes para as faixas, apare puxando as pontas e mude a ordem arrastando.', tip: 'S corta no cursor. Segure Shift ao arrastar para soltar o ímã.' },
    { target: '.nle__viewer', icon: 'play', title: 'Veja na hora', text: 'A montagem toca aqui enquanto você edita. Cada mudança aparece na prévia, sem renderizar.', tip: 'Espaço toca e pausa.' },
    { target: '#insp', icon: 'ajuste', title: 'Ajuste cada clipe', text: 'Escolha um clipe e mude volume, cor, efeito, transição e quadros-chave por aqui.' },
    { target: '#menubar', icon: 'menu', title: 'O resto fica nos menus', text: 'Legenda automática, fundo verde, marcadores nas batidas, abaixar a música na fala e muito mais.', tip: 'Ctrl+Shift+P busca qualquer comando pelo nome.' },
    { target: '#exportBtn', icon: 'exportar', title: 'Exporte quando ficar pronto', text: 'Escolha o formato e o codec. O vídeo sai quadro a quadro, com som, mais rápido que o tempo real.' },
  ], { force });
}

/* ---------- barra de menus (Arquivo, Editar…) ---------- */
const keyOf = (id) => () => C.keymap('video')[id]?.[0] || '';
const has = () => st.open;
const sel = () => st.open && !!selClip();
const vis = () => sel() && selClip().kind !== 'audio';
const MENUS = [
  { label: 'Arquivo', items: [
    { label: 'Novo projeto', run: () => { showProjects(); setTimeout(() => $('pmName').focus(), 80); } },
    { label: 'Projetos…', key: keyOf('projects'), run: showProjects },
    { label: 'Salvar', key: keyOf('save'), enabled: has, run: () => KEYS.save() },
    { label: 'Salvar como…', key: keyOf('saveAs'), enabled: has, run: saveAs },
    { label: 'Fechar o projeto', enabled: has, run: () => saveNow().then(showProjects) },
    { sep: true },
    { label: 'Importar projeto (.effvideo)…', run: () => $('pmImportFile').click() },
    { label: 'Importar mídia…', key: keyOf('import'), enabled: has, run: () => $('fileInput').click() },
    { label: 'Exportar vídeo…', key: keyOf('export'), enabled: () => has() && p.clips.length > 0, run: openExport },
    { label: 'Exportar projeto (.effvideo)', enabled: has, run: () => saveNow().then(() => exportProject(p.id)) },
    { sep: true },
    { label: 'Importar legendas (SRT, VTT)…', enabled: has, run: () => $('capFile').click() },
    { label: 'Exportar legendas em SRT', enabled: () => has() && !!captionTrack(), run: () => exportCaptions('srt') },
    { label: 'Exportar legendas em WebVTT', enabled: () => has() && !!captionTrack(), run: () => exportCaptions('vtt') },
    { sep: true },
    { label: 'Voltar ao início', enabled: () => !!app, run: () => saveNow().then(() => app.home()) },
    { label: 'Sair da Safelayer Creatives©', enabled: () => !!app, run: () => saveNow().then(() => app.quit()) },
  ] },
  { label: 'Editar', items: [
    { label: 'Desfazer', key: keyOf('undo'), enabled: () => has() && hist.canUndo, run: () => travel(-1) },
    { label: 'Refazer', key: keyOf('redo'), enabled: () => has() && hist.canRedo, run: () => travel(1) },
    { sep: true },
    { label: 'Cortar no cursor', key: keyOf('split'), enabled: has, run: splitAtPlayhead },
    { label: 'Duplicar', key: keyOf('dup'), enabled: sel, run: duplicateSel },
    { sep: true },
    { label: 'Copiar', key: keyOf('copy'), enabled: sel, run: () => copySel(false) },
    { label: 'Recortar', key: keyOf('cut'), enabled: sel, run: () => copySel(true) },
    { label: 'Recortar e fechar o buraco', key: keyOf('rippleCut'), enabled: sel, run: rippleCut },
    { label: 'Colar no cursor', key: keyOf('paste'), enabled: () => has() && !!st.clip?.length, run: paste },
    { label: 'Copiar os ajustes', key: keyOf('copyAttrs'), enabled: sel, run: copyAttrs },
    { label: 'Colar os ajustes…', key: keyOf('pasteAttrs'), enabled: () => sel() && !!attrSrc(), run: pasteAttrs },
    { sep: true },
    { label: 'Excluir', key: keyOf('del'), enabled: sel, run: () => removeSel(false) },
    { label: 'Excluir e fechar o buraco', key: keyOf('ripple'), enabled: sel, run: () => removeSel(true) },
    { label: 'Tirar a seleção', key: keyOf('deselect'), enabled: sel, run: () => KEYS.deselect() },
    { sep: true },
    /* as ferramentas da tela (as mesmas da barra do visualizador) */
    { label: 'Ferramenta mover', checked: () => VT.tool === 'mover', run: () => setVTool('mover') },
    { label: 'Ferramenta texto', key: keyOf('textTool'), checked: () => VT.tool === 'texto', run: () => setVTool('texto') },
    { label: 'Ferramenta cortar', checked: () => VT.tool === 'cortar', run: () => setVTool('cortar') },
  ] },
  { label: 'Clipe', items: [
    { label: 'Título no cursor', key: keyOf('title'), enabled: has, run: () => KEYS.title() },
    { label: 'Escrever no texto', enabled: () => sel() && selClip().kind === 'title' && onScreenNow(selClip()), run: () => startEdit(selClip()) },
    { label: 'Separar o áudio', enabled: () => sel() && selClip().kind === 'video' && !selClip().detached, run: detachSel },
    { label: 'Abaixar a música quando alguém fala', enabled: () => sel() && selClip().kind === 'audio', run: duckMusic },
    { label: 'Desvincular áudio e vídeo', key: keyOf('unlink'), enabled: () => sel() && canUnlink(selClip()), run: () => unlinkClip(selClip()) },
    { label: 'Áudio do vídeo em faixa separada', checked: () => C.get().video.splitAudio !== false, run: () => C.set('video.splitAudio', C.get().video.splitAudio === false) },
    { sep: true },
    ...['encaixar', 'preencher', 'esticar'].map((f) => ({ label: { encaixar: 'Encaixar no quadro', preencher: 'Preencher o quadro', esticar: 'Esticar até as bordas' }[f], enabled: vis, checked: () => (selClip()?.fit || 'encaixar') === f, run: () => { selClip().fit = f; commit(); } })),
    { sep: true },
    { label: 'Zerar transformar', enabled: vis, run: () => document.querySelector('[data-reset="xform"]').click() },
    { label: 'Zerar cor', enabled: vis, run: () => document.querySelector('[data-reset="color"]').click() },
    { label: 'Tirar o efeito', enabled: () => vis() && !!selClip().fx, run: () => applyFx(null) },
    { label: 'Cor automática', key: keyOf('autoColor'), enabled: () => sel() && P.takesFx(selClip()), run: autoColor },
  ] },
  /* a biblioteca de visuais: cada um abre na sua categoria */
  { label: 'Visuais', items: [
    { label: 'Efeitos…', run: () => openVis('efeitos') },
    { label: 'Looks…', run: () => openVis('looks') },
    { label: 'Transições…', run: () => openVis('trans') },
  ] },
  { label: 'Linha do tempo', items: [
    { label: 'Nova faixa de vídeo', enabled: has, run: () => addTrackOf('video') },
    { label: 'Nova faixa de áudio', enabled: has, run: () => addTrackOf('audio') },
    { sep: true },
    { label: 'Ímã', key: keyOf('snap'), checked: () => st.snap, run: () => setSnap(!st.snap) },
    { label: 'Seleção ligada (vínculo)', key: keyOf('linked'), checked: () => st.linked, run: () => setLinked(!st.linked) },
    { label: 'Modo inserir', checked: () => st.insert, run: () => $('insertBtn').click() },
    { sep: true },
    { label: 'Fade de entrada até o cursor', key: keyOf('fadeInHere'), enabled: has, run: () => fadeHere(true) },
    { label: 'Fade de saída até o cursor', key: keyOf('fadeOutHere'), enabled: has, run: () => fadeHere(false) },
    { label: 'Estender a ponta até o cursor', key: keyOf('extendEdit'), enabled: sel, run: extendEdit },
    { sep: true },
    { label: 'Legenda automática…', enabled: has, run: openCaptions },
    { label: 'Traduzir legendas…', enabled: has, run: openTranslate },
    { sep: true },
    { label: 'Remover faixas vazias', enabled: () => has() && p.tracks.some((t) => P.canRemoveTrack(p, t.id)), run: removeEmpty },
    { sep: true },
    { label: 'Aproximar', key: keyOf('zin'), run: () => KEYS.zin() },
    { label: 'Afastar', key: keyOf('zout'), run: () => KEYS.zout() },
    ...[['p', 'Faixas baixas'], ['m', 'Faixas médias'], ['g', 'Faixas altas']].map(([k, l]) => ({ label: l, checked: () => document.querySelector(`[data-th="${k}"]`).getAttribute('aria-pressed') === 'true', run: () => document.querySelector(`[data-th="${k}"]`).click() })),
  ] },
  { label: 'Marcar', items: [
    { label: 'Marcador no cursor', key: keyOf('marker'), enabled: has, run: marker },
    { label: 'Marcadores nas batidas da música', enabled: () => has() && p.clips.some((c) => c.kind === 'audio' || c.kind === 'video'), run: beatMarkers },
    { label: 'Tirar os marcadores de batida', enabled: () => has() && p.markers.some((m) => m.beat), run: clearBeatMarkers },
    { label: 'Marcador anterior', key: keyOf('prevMark'), enabled: () => has() && p.markers.length > 0, run: () => jumpMarker(-1) },
    { label: 'Próximo marcador', key: keyOf('nextMark'), enabled: () => has() && p.markers.length > 0, run: () => jumpMarker(1) },
    { label: 'Marcador com anotação…', key: keyOf('markerEdit'), enabled: has, run: markerEdit },
    { label: 'Excluir o marcador no cursor', key: keyOf('markerDel'), enabled: () => has() && !!markerNear(), run: markerDel },
    { label: 'Excluir todos os marcadores', enabled: () => has() && p.markers.length > 0, run: () => { p.markers = []; commit(); } },
    { label: 'Exportar marcadores (CSV)', enabled: () => has() && p.markers.length > 0, run: exportMarkers },
    { sep: true },
    { label: 'Marcar entrada', key: keyOf('markIn'), enabled: has, run: markIn },
    { label: 'Marcar saída', key: keyOf('markOut'), enabled: has, run: markOut },
    { label: 'Marcar o clipe', key: keyOf('markClip'), enabled: has, run: markClip },
    { label: 'Limpar a entrada', key: keyOf('clearIn'), enabled: () => has() && !!p.range, run: () => clearEnd(true) },
    { label: 'Limpar a saída', key: keyOf('clearOut'), enabled: () => has() && !!p.range, run: () => clearEnd(false) },
    { label: 'Limpar entrada e saída', key: keyOf('clearRange'), enabled: () => has() && !!p.range, run: clearRange },
  ] },
  { label: 'Reprodução', items: [
    { label: 'Tocar / pausar', key: keyOf('play'), enabled: has, run: () => play(!st.playing) },
    { label: 'Parar', key: keyOf('pause'), enabled: has, run: () => play(false) },
    { label: 'Tocar para trás', key: keyOf('back'), enabled: has, run: () => KEYS.back() },
    { label: 'Tocar para a frente', key: keyOf('fwd'), enabled: has, run: () => KEYS.fwd() },
    { label: 'Tocar de novo', key: keyOf('playAgain'), enabled: has, run: playAgain },
    { label: 'Parar e voltar', enabled: has, run: () => { play(false); seek(st.playFrom ?? 0); } },
    { sep: true },
    { label: 'Ir para o início', key: keyOf('start'), enabled: has, run: () => seek(0) },
    { label: 'Ir para o fim', key: keyOf('end'), enabled: has, run: () => seek(P.projectDur(p)) },
    { label: 'Quadro anterior', key: keyOf('prev'), enabled: has, run: () => KEYS.prev() },
    { label: 'Próximo quadro', key: keyOf('next'), enabled: has, run: () => KEYS.next() },
    { sep: true },
    { label: 'Tocar em laço', key: keyOf('loop'), checked: () => st.loop, run: () => setLoop(!st.loop) },
  ] },
  /* Ver: o que aparece e o que some (um lugar só). O painel da direita mostra o Inspetor, o Mixer ou o Texto: o item
     mostra o painel naquele modo e, se ele já está à vista assim, esconde */
  { label: 'Ver', items: [
    { label: 'Biblioteca', checked: () => layout.slot('lib') !== 'oculto', run: () => layout.toggle('lib') },
    { label: 'Inspetor', checked: () => sideOn('insp'), run: () => showSide('insp') },
    { label: 'Mixer de áudio', key: keyOf('mixer'), checked: () => sideOn('mixer'), run: () => showSide('mixer') },
    { label: 'Texto da fala', checked: () => sideOn('texto'), run: () => showSide('texto') },
  ] },
  /* Janela: onde as coisas ficam (lados, monitores, janelas soltas) */
  { label: 'Janela', items: [
    { label: 'Trocar os lados', run: () => layout.swap() },
    { label: 'Linha do tempo no segundo monitor', checked: () => !!st.dual, run: () => setDual(!st.dual) },
    { sep: true },
    { label: 'Biblioteca em janela solta', checked: () => layout.slot('lib') === 'janela', run: () => layout.float('lib') },
    { label: 'Inspetor em janela solta', checked: () => layout.slot('insp') === 'janela', run: () => layout.float('insp') },
    { label: 'Visualizador em janela solta', checked: () => layout.slot('view') === 'janela', run: () => layout.float('view') },
    { sep: true },
    { label: 'Restaurar o layout', run: () => layout.reset() },
  ] },
  /* configurações: cada seção abre a sua página (idioma, pasta e formato ficam lá dentro, num lugar só) */
  { label: 'Configurações', items: [
    { label: 'Geral…', run: () => openMenu('geral') },
    { label: 'Atualizações…', run: () => openMenu('atualizacoes') },
    { label: 'Exportações…', run: () => openMenu('exportar') },
    { label: 'Armazenamento…', run: () => openMenu('armazenamento') },
    { label: 'Padrões do vídeo…', run: () => openMenu('video') },
    { label: 'Atalhos…', run: () => openMenu('atalhos') },
  ] },
  { label: 'Ajuda', items: [
    { label: 'Buscar comando…', key: keyOf('palette'), run: openPalette },
    { sep: true },
    { label: 'Mapa de teclas', key: 'F1', run: () => openMenu('mapa') },
    { label: 'Procurar atualização', enabled: () => !!app, run: () => app.check() },
    { sep: true },
    { label: 'Suporte…', run: openSupport },
    { label: 'Sobre e privacidade', run: () => openMenu('sobre') },
  ] },
];
initMenubar($('menubar'), MENUS);

/* ---------- copiar, recortar, colar, desativar clipe e menus do botão direito ---------- */
function copySel(cut) {
  const list = selected(); if (!list.length) return;
  const t0 = Math.min(...list.map((c) => c.start));
  st.clip = list.map((c) => ({ ...structuredClone(c), _off: c.start - t0 }));
  if (cut) removeSel(false);
  announce(cut ? 'Recortado' : `${list.length > 1 ? `${list.length} clipes copiados` : 'Copiado'}`);
}
function paste() {
  if (!st.clip?.length || !st.open) return;
  st.multi.clear(); let first = null;
  for (const src of st.clip) {
    const c = structuredClone(src); delete c._off; delete c.detached; delete c.link;
    c.id = `c${p.nextId++}`;
    if (!P.trackOf(p, c.track) || P.trackOf(p, c.track).locked) c.track = p.tracks.find((t) => t.kind === (c.kind === 'audio' ? 'audio' : 'video') && !t.locked)?.id;
    if (!c.track) continue;
    c.start = P.freeStart(p, c.track, P.snapFrame(p, st.t + src._off), P.clipDur(c));
    p.clips.push(c);
    if (!first) first = c; else st.multi.add(c.id);
  }
  if (first) { st.sel = first.id; commit(); announce('Colado no cursor'); }
}
function toggleOff() {
  const list = selected(); if (!list.length) return;
  const off = !list[0].off;
  for (const c of list) c.off = off;
  commit(); announce(off ? 'Clipe desativado' : 'Clipe ativado');
}
const keyOfV = (id) => C.keymap('video')[id]?.[0] || '';
function clipMenu(x, y) {
  const c = selClip(); if (!c) return;
  const many = st.multi.size > 0, vis = c.kind !== 'audio';
  popupMenu(x, y, [
    { label: 'Cortar no cursor', key: keyOfV('split'), enabled: () => !many, run: splitAtPlayhead },
    { label: 'Copiar', key: keyOfV('copy'), run: () => copySel(false) },
    { label: 'Recortar', key: keyOfV('cut'), run: () => copySel(true) },
    { label: 'Colar no cursor', key: keyOfV('paste'), enabled: () => !!st.clip?.length, run: paste },
    { label: 'Duplicar', key: keyOfV('dup'), enabled: () => !many, run: duplicateSel },
    { sep: true },
    { label: 'Copiar os ajustes', key: keyOfV('copyAttrs'), enabled: () => !many, run: copyAttrs },
    { label: 'Colar os ajustes…', key: keyOfV('pasteAttrs'), enabled: () => !!attrSrc(), run: pasteAttrs },
    { sep: true },
    { label: c.off ? 'Ativar o clipe' : 'Desativar o clipe', key: keyOfV('toggleClip'), run: toggleOff },
    { label: 'Separar o áudio', enabled: () => !many && c.kind === 'video' && !c.detached, run: detachSel },
    { label: 'Desvincular áudio e vídeo', key: keyOf('unlink'), enabled: () => !many && canUnlink(c), run: () => unlinkClip(c) },
    { label: 'Vincular de novo', enabled: () => !many && !!c.unlinked, run: () => { P.relink(p, c); commit(); announce('Vídeo e áudio vinculados de novo'); } },
    { label: 'Escrever no texto', enabled: () => !many && c.kind === 'title' && onScreenNow(c), run: () => startEdit(c) },
    { label: 'Traduzir legendas…', enabled: () => !many && c.kind === 'title', run: () => { st.sel = c.id; openTranslate(); } },
    vis && !many ? { sep: true } : null,
    vis && !many ? { label: 'Entrada com fade', checked: () => c.trans.in !== 'nenhuma', run: () => { c.trans.in = c.trans.in === 'nenhuma' ? 'preto' : 'nenhuma'; commit(); } } : null,
    vis && !many ? { label: 'Saída com fade', checked: () => c.trans.fadeOut > 0, run: () => { c.trans.fadeOut = c.trans.fadeOut > 0 ? 0 : 0.6; commit(); } } : null,
    vis && !many ? { label: 'Tirar o efeito', enabled: () => !!c.fx, run: () => applyFx(null) } : null,
    !many && P.hasMedia(c) && !media.get(c.media) ? { label: 'Encontrar o arquivo…', run: () => relink(c.media, c.kind) } : null,
    { sep: true },
    { label: many ? `Excluir ${st.multi.size + 1} clipes` : 'Excluir', key: keyOfV('del'), run: () => removeSel(false) },
    { label: 'Excluir e fechar o buraco', key: keyOfV('ripple'), run: () => removeSel(true) },
  ]);
}
/* modo dois monitores: a janela cobre os dois e a linha do tempo fica sozinha, inteira, no segundo (main.js) */
async function setDual(on) {
  const api = window.effectsApp?.win?.dual; if (!api) return;
  const r = await api(on);
  if (on && !r?.ok) { notice({ title: 'Só um monitor ligado', text: 'Ligue o segundo monitor e escolha de novo', timeout: 5000 }); return; }
  st.dual = on;
  document.body.classList.toggle('is-dual', on); document.body.classList.toggle('dual-left', on && r.side === 'esquerda');
  if (on) document.body.style.setProperty('--dual-w', `${r.width}px`); else document.body.style.removeProperty('--dual-w');
  if (on && r.scale) notice({ title: 'Escalas diferentes', text: 'Os dois monitores têm escalas diferentes no Windows: deixe as duas iguais para tudo ficar alinhado', timeout: 7000 });
  st.dirty = true; renderTimeline();
}
/* a cor de cada faixa: organiza o projeto (voz, efeitos sonoros, música, textura…); os clipes da faixa ficam nela.
   Automática = a cor do tipo do clipe (vídeo, foto, áudio, título) */
const TRACK_COLORS = [['', 'Automática'], ['#c2334d', 'Vermelho'], ['#c9651e', 'Laranja'], ['#b3951c', 'Amarelo'], ['#2f8f4e', 'Verde'], ['#1f8a8a', 'Turquesa'], ['#2a6fc9', 'Azul'], ['#6a3fc9', 'Roxo'], ['#c23f8e', 'Rosa'], ['#5a5a63', 'Cinza']];
function pickTrackColor(tr, anchor, x, y) {
  popupMenu(x, y, TRACK_COLORS.map(([v, l]) => ({ label: l, swatch: v || null, checked: () => (tr.color || '') === v, run: () => { if (v) tr.color = v; else delete tr.color; commit(); } })), anchor ? { anchor } : {});
}
/* botão direito no cabeçalho da faixa */
$('heads').addEventListener('contextmenu', (e) => {
  const h = e.target.closest('.tl__trackhead'); if (!h) return;
  e.preventDefault();
  const tr = p.tracks[[...$('heads').children].indexOf(h)]; if (!tr) return;
  popupMenu(e.clientX, e.clientY, [
    { label: 'Renomear a faixa', run: () => h.querySelector('.th__name')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })) },
    { label: 'Cor da faixa…', run: () => pickTrackColor(tr, null, e.clientX, e.clientY) },
    { label: 'Travar', checked: () => !!tr.locked, run: () => { tr.locked = !tr.locked; commit(); } },
    tr.kind === 'video' ? { label: 'Esconder a imagem', checked: () => !!tr.hidden, run: () => { tr.hidden = !tr.hidden; commit(); } } : null,
    trackSound(tr) ? { label: 'Mudo', checked: () => !!tr.muted, run: () => { tr.muted = !tr.muted; commit(); } } : null,
    trackSound(tr) ? { label: 'Solo', checked: () => !!tr.solo, run: () => { tr.solo = !tr.solo; commit(); } } : null,
    { sep: true },
    { label: 'Escolher todos os clipes da faixa', enabled: () => P.onTrack(p, tr.id).length > 0, run: () => { const l = P.onTrack(p, tr.id); st.sel = l[0].id; st.multi = new Set(l.slice(1).map((c) => c.id)); renderAll(); } },
    { label: 'Nova faixa de vídeo', run: () => addTrackOf('video') },
    { label: 'Nova faixa de áudio', run: () => addTrackOf('audio') },
    { label: 'Remover a faixa', enabled: () => P.canRemoveTrack(p, tr.id), run: () => { P.removeTrack(p, tr.id); commit(); } },
  ]);
});
/* botão direito no vazio da linha do tempo: colar, marcar */
$('rows').addEventListener('contextmenu', (e) => {
  if (e.target.closest('.clip')) return;
  e.preventDefault();
  const r = rowAt(e.clientX, e.clientY), rt = r && P.trackOf(p, r.dataset.track), at = timeAtX(e.clientX);
  popupMenu(e.clientX, e.clientY, [
    { label: 'Inserir texto aqui', enabled: () => rt?.kind === 'video', run: () => textOnTrack(rt.id, at) },
    { label: 'Nova faixa de vídeo', run: () => addTrackOf('video') },
    { label: 'Nova faixa de áudio', run: () => addTrackOf('audio') },
    { sep: true },
    { label: 'Colar no cursor', key: keyOfV('paste'), enabled: () => !!st.clip?.length, run: paste },
    { label: 'Escolher todos os clipes', key: keyOfV('selectAll'), enabled: () => p.clips.length > 0, run: selectAll },
    { sep: true },
    { label: 'Marcador no cursor', key: keyOfV('marker'), run: marker },
    { label: 'Título no cursor', key: keyOfV('title'), run: () => KEYS.title() },
  ]);
});

/* ---------- atalhos de editor ---------- */
const typing = (el) => el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|number|search)$/.test(el.type));
const KEYS = {
  play: () => { st.rate = 1; play(!st.playing); }, pause: () => play(false), stopBack,
  /* J K L: L toca e, de novo, acelera (2×, 4×); J faz o mesmo para trás; K para */
  fwd: () => shuttle(1), back: () => shuttle(-1),
  splitAll, trimStart: () => rippleTrim(true), trimEnd: () => rippleTrim(false),
  nudgeL: () => nudgeSel(-1), nudgeR: () => nudgeSel(1), nudgeL5: () => nudgeSel(-5), nudgeR5: () => nudgeSel(5),
  prev: () => { play(false); seek(st.t - 1 / p.fps); }, next: () => { play(false); seek(st.t + 1 / p.fps); },
  prevSec: () => { play(false); seek(st.t - 1); }, nextSec: () => { play(false); seek(st.t + 1); },
  start: () => seek(0), end: () => seek(P.projectDur(p)),
  split: splitAtPlayhead, del: () => removeSel(false), ripple: () => removeSel(true), dup: duplicateSel,
  undo: () => travel(-1), redo: () => travel(1), deselect: () => { st.sel = null; renderAll(); },
  sel: () => setTool('sel'), blade: () => setTool('blade'), unlink: () => setTool(st.tool === 'unlink' ? 'sel' : 'unlink'), snap: () => setSnap(!st.snap),
  zin: () => setZoom(Math.min(100, +$('zoom').value + 8)), zout: () => setZoom(Math.max(0, +$('zoom').value - 8)),
  import: () => $('fileInput').click(), export: openExport, save: () => saveAll().then((ok) => ok && announce('Projeto salvo')),
  projects: showProjects, mixer: () => setSide(st.side === 'mixer' ? 'insp' : 'mixer'),
  saveAs, rippleCut, pasteAttrs, copyAttrs, autoColor, playAgain, palette: openPalette, extendEdit, markClip,
  fadeInHere: () => fadeHere(true), fadeOutHere: () => fadeHere(false), clearIn: () => clearEnd(true), clearOut: () => clearEnd(false),
  marker, markerEdit, markerDel, prevMark: () => jumpMarker(-1), nextMark: () => jumpMarker(1), markIn, markOut, clearRange, loop: () => setLoop(!st.loop),
  prevKey: () => jumpKey(-1), nextKey: () => jumpKey(1), title: () => addGenAtPlayhead(textGen()), linked: () => setLinked(!st.linked),
  textTool: () => setVTool(VT.tool === 'texto' ? 'mover' : 'texto'),
  copy: () => copySel(false), cut: () => copySel(true), paste, selectAll, toggleClip: toggleOff,
};
addEventListener('keydown', (e) => {
  if (st.rec || typing(e.target)) return;
  const id = C.actionOf('video', e); if (!id) return;
  /* segurar a tecla repete o evento: tocar, pausar e J/L ligavam e desligavam em sequência (a travadinha, como um
     remix rápido). Essas só valem na primeira descida; o resto (setas, quadros) continua repetindo */
  if (e.repeat && ['play', 'pause', 'fwd', 'back', 'stopBack', 'replay'].includes(id)) { e.preventDefault(); return; }
  if (!st.open && id !== 'projects') return;   /* no gerenciador de projetos, só o atalho de projetos */
  if (!$('exportDlg').hidden || !$('capDlg').hidden || !$('askDlg').hidden || !$('markDlg').hidden || !$('attrDlg').hidden || !$('supDlg').hidden || $('palDlg')?.hidden === false) return;
  e.preventDefault(); KEYS[id]();
});

addEventListener('keyup', (e) => { if (e.key === ' ' && !typing(e.target)) e.preventDefault(); });

/* ---------- app: início, atualizações e o menu ---------- */
$('brandHome').addEventListener('click', (e) => { if (app) { e.preventDefault(); saveNow().then(() => app.home()); } });
app?.onUpdate((d) => { if (d.type === 'ready' && !d.quiet) notice({ title: `Patch ${d.version} pronto`, text: 'Só falta reiniciar: o app atualiza sozinho e abre de novo', actions: [{ label: 'Reiniciar e atualizar', primary: true, run: () => app.install() }, { label: 'Depois' }] }); });
window.effects = { undo: () => travel(-1), redo: () => travel(1), keys: () => openMenu('atalhos'), patches: () => app?.home(), arrange: () => {} };
/* menu do Esc com as configurações; o ímã segue o padrão escolhido */
initMenu({ app: 'video', escOpens: false, extra: [{ label: 'Projetos', run: showProjects }] });
addEventListener('keydown', (e) => { if (e.key === 'F1') { e.preventDefault(); openMenu('mapa'); } });   /* F1: o mapa de teclas */
/* Esc num editor tira a seleção (clipes, texto em edição já tratam o Esc antes); o menu do app abre pelo botão */
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !st.open || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  setTimeout(() => { if (e.defaultPrevented || document.querySelector('.emenu-block:not([hidden]), .emenu:not([hidden])')) return; if (st.sel || st.multi.size) { st.sel = null; st.multi.clear(); renderAll(); } }, 0);
});
initWindowControls(document.querySelector('.top'));   /* minimizar, maximizar e fechar desenhados pelo app */
setSnap(C.get().video.snap);
addEventListener('resize', () => renderTimeline());

setZoom(40, 0);
applyLayout(false);
showProjects();   /* abre no gerenciador de projetos */
/* projeto escolhido nos recentes do início (launcher.js): abre direto nele, ao abrir o editor ou com ele já aberto */
function openFromHome() {
  let req = null;
  try { req = JSON.parse(localStorage.getItem('safelayer:abrir-projeto') || 'null'); localStorage.removeItem('safelayer:abrir-projeto'); } catch (e) { return; }
  if (!req || Date.now() - req.at > 30000) return;
  if (req.novo && P.FORMATS[req.novo]) {   /* "Novo vídeo" no início, já no formato: entra direto no projeto vazio */
    if (st.open) { play(false); saveNow(); closeProject(); }
    createProject(`${P.FORMATS[req.novo].use}, ${new Date().toLocaleDateString('pt-BR')}`, req.novo); return;
  }
  if (!req.id) return;
  if (st.open && p.id === req.id) return;
  if (st.open) { play(false); saveNow(); closeProject(); }
  openProject(req.id);
}
openFromHome();
addEventListener('storage', (e) => { if (e.key === 'safelayer:abrir-projeto' && e.newValue) openFromHome(); });
initMotion();   /* fundo deslizante nos segmentos (movimento.js) */
