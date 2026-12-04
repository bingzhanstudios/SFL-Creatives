// projeto.js: o modelo do editor de vídeo (Safelayer Cut): faixas, clipes e as operações de montagem.
// Funções puras (sem DOM), no estilo dos editores não lineares (DaVinci, Premiere):
//   - faixas de vídeo (V2 em cima de V1; dá para criar mais) e de áudio (A1, A2…); a de cima cobre a de baixo.
//     Cada faixa tem o seu canal no mixer: fader (dB), pan, mudo, solo; as de vídeo também escondem a imagem;
//   - clipe = um pedaço de uma mídia: começa em `start` na linha do tempo e toca de `in` a `out` da mídia,
//     em `speed`; duração na linha do tempo = (out − in) / speed;
//   - numa faixa, os clipes não se sobrepõem: ao soltar em cima de outro, o clipe vai para o primeiro vão livre;
//   - ímã: soltar perto (8 px) de uma borda de clipe, do cursor ou do zero gruda nela.
//   - clipes sem mídia: título (texto) e gerador (cor sólida ou degradê): kind 'title' e 'solid';
//   - quadros-chave: c.kf[prop] = [{ t (segundos dentro do clipe), v }], com curva suave entre eles;
//   - marcadores (p.markers) e entrada/saída (p.range) na régua, como no DaVinci.
// Tempo sempre em segundos; a grade de quadros vem de `fps`.

export const FORMATS = {
  '16:9': { w: 1920, h: 1080, name: '16:9, 1920 × 1080', use: 'YouTube' },
  '9:16': { w: 1080, h: 1920, name: '9:16, vertical (reels, tiktok)', use: 'Reels, TikTok' },
  '1:1': { w: 1080, h: 1080, name: '1:1, quadrado', use: 'Post' },
  '4:5': { w: 1080, h: 1350, name: '4:5, feed', use: 'Feed' },
};
export const IMAGE_SECONDS = 5;   /* foto entra com 5 s */

const track = (id, kind) => ({ id, kind, name: '', muted: false, solo: false, hidden: false, locked: false, gain: 0, pan: 0, eq: { lo: 0, mid: 0, hi: 0 }, comp: false });
export function newProject({ id = crypto.randomUUID(), name = 'projeto sem nome', format = '16:9' } = {}) {
  const f = FORMATS[format] || FORMATS['16:9'];
  return {
    id, name, format, w: f.w, h: f.h, fps: 30, nextId: 1,
    tracks: [track('V2', 'video'), track('V1', 'video'), track('A1', 'audio'), track('A2', 'audio')],
    master: { gain: 0 }, pool: [], clips: [], markers: [], range: null, transcripts: {},
  };
}
/* projeto salvo numa versão anterior: completa o que falta */
export function migrate(p) {
  p.transcripts ??= {};   /* edição pelo texto: palavras de cada mídia, no tempo do arquivo { w, s, e } */
  p.tracks = p.tracks.map((t) => ({ ...track(t.id, t.kind), ...t }));
  p.master ??= { gain: 0 }; p.pool ??= []; p.markers ??= []; p.range ??= null;
  for (const t of p.tracks) { t.eq = { lo: 0, mid: 0, hi: 0, ...t.eq }; }
  for (const c of p.clips) { c.fit ??= 'encaixar'; c.move ??= 'nenhum'; c.fx ??= null; c.kf ??= {}; c.trans.dir ??= 'esquerda'; c.grade ??= newGrade(); if (c.name === 'cor sólida' || c.name === 'degradê') c.name = c.name[0].toUpperCase() + c.name.slice(1); if (c.title) { c.title = { ...TITLE, ...c.title }; c.fx = null; c.post = { bloom: 0, grain: 0, chroma: 0, vig: 0 }; c.color = { b: 0, c: 0, s: 0, h: 0 }; c.grade = newGrade(); } }   /* título não leva efeito de vídeo (projetos antigos podiam ter) */
  return p;
}
/* faixa nova: vídeo vai para o topo (V3, V4…), áudio para o fim (A3…) */
export function addTrack(p, kind) {
  const pre = kind === 'video' ? 'V' : 'A';
  const n = Math.max(0, ...p.tracks.filter((t) => t.kind === kind).map((t) => +t.id.slice(1))) + 1, t = track(`${pre}${n}`, kind);
  if (kind === 'video') p.tracks.unshift(t); else p.tracks.push(t);
  return t;
}
/* faixa nova numa ponta do grupo do mesmo tipo: 'cima' (acima de todas as faixas desse tipo) ou 'baixo' */
export function addTrackAt(p, kind, where) {
  const t = addTrack(p, kind);
  p.tracks = p.tracks.filter((x) => x !== t);
  const same = p.tracks.map((x, i) => (x.kind === kind ? i : -1)).filter((i) => i >= 0);
  const at = !same.length ? (kind === 'video' ? 0 : p.tracks.length) : where === 'cima' ? same[0] : same[same.length - 1] + 1;
  p.tracks.splice(at, 0, t);
  return t;
}
/* só sai faixa vazia, e sempre fica pelo menos uma de cada tipo */
export const canRemoveTrack = (p, id) => { const t = trackOf(p, id); return !!t && !p.clips.some((c) => c.track === id) && p.tracks.filter((o) => o.kind === t.kind).length > 1; };
export function removeTrack(p, id) { if (canRemoveTrack(p, id)) p.tracks = p.tracks.filter((t) => t.id !== id); }
/* faixa de texto: criada para textos (t.text) ou só com títulos. Fica fina na linha do tempo, sem mudo nem solo */
export const isTextTrack = (p, t) => {
  if (t.kind !== 'video') return false;
  const cs = p.clips.filter((c) => c.track === t.id);
  return cs.length ? cs.every((c) => c.kind === 'title') : !!t.text;
};
/* tira as faixas vazias (fica pelo menos uma de cada tipo); devolve quantas saíram */
export function removeEmptyTracks(p) {
  const n = p.tracks.length;
  for (const t of [...p.tracks]) removeTrack(p, t.id);
  return n - p.tracks.length;
}

/* vai e volta (boom): o trecho toca indo e voltando boom vezes (2 = ida e volta). O tempo da linha do tempo anda
   boom vezes mais devagar que o trecho, então todas as contas de aparar e cortar usam rate em vez de speed */
export const rate = (c) => c.speed / (c.boom || 1);
export const clipDur = (c) => (c.out - c.in) / rate(c);
export const clipEnd = (c) => c.start + clipDur(c);
export const projectDur = (p) => p.clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0);
export const trackOf = (p, id) => p.tracks.find((t) => t.id === id);
export const onTrack = (p, track, ignore) => p.clips.filter((c) => c.track === track && c.id !== ignore).sort((a, b) => a.start - b.start);
/* clipe que está tocando na faixa no tempo t */
export const clipAt = (p, track, t) => onTrack(p, track).find((c) => t >= c.start && t < clipEnd(c));
/* o clipe logo antes de c na mesma faixa, colado nele (para a transição) */
export const prevTouching = (p, c) => onTrack(p, c.track, c.id).find((o) => Math.abs(clipEnd(o) - c.start) < 1e-3);
export const snapFrame = (p, t) => Math.max(0, Math.round(t * p.fps) / p.fps);

/* faixa que aceita a mídia: vídeo e foto em faixa de vídeo, áudio em faixa de áudio */
export const fits = (p, track, media) => trackOf(p, track)?.kind === (media.kind === 'audio' ? 'audio' : 'video');

/* primeiro início livre a partir de `start` para um clipe de duração `dur` na faixa */
export function freeStart(p, track, start, dur, ignore) {
  let s = Math.max(0, start);
  for (let guard = 0; guard < 200; guard++) {
    const hit = onTrack(p, track, ignore).find((c) => s < clipEnd(c) - 1e-4 && s + dur > c.start + 1e-4);
    if (!hit) return s;
    s = clipEnd(hit);
  }
  return s;
}

/* novo clipe de uma mídia (duração inteira; foto: 5 s) */
export function addClip(p, media, track, start) {
  const dur = media.kind === 'image' ? IMAGE_SECONDS : media.duration;
  const c = {
    id: `c${p.nextId++}`, media: media.id, kind: media.kind, name: media.name, track,
    start: 0, in: 0, out: dur, speed: 1,
    vol: 1, opacity: 1, scale: 1, x: 0, y: 0, rot: 0, jit: 0, jitFps: 12,
    color: { b: 0, c: 0, s: 0, h: 0 },
    fit: 'encaixar', move: 'nenhum', kf: {},   /* encaixe no quadro, movimento de foto (render.js), quadros-chave */
    fx: null, post: { bloom: 0, grain: 0, chroma: 0, vig: 0 }, grade: newGrade(),
    trans: { in: 'nenhuma', inDur: 0.5, fadeOut: 0, dir: 'esquerda' },
  };
  c.start = freeStart(p, track, snapFrame(p, start), clipDur(c));
  p.clips.push(c);
  return c;
}

/* título e gerador: clipes sem mídia, 5 s, numa faixa de vídeo */
/* wrap: largura máxima do texto em % do quadro; a frase longa quebra em linhas dentro dela */
/* correção de cor do clipe (gl.js): sliders de -100 a 100, exposição em EV, rodas como pontos (x, y) no círculo */
export const newGrade = () => ({ temp: 0, tint: 0, expo: 0, high: 0, shad: 0, vib: 0, wheels: { lift: [0, 0], gamma: [0, 0], gain: [0, 0] } });
export const TITLE = { text: 'Seu título aqui', font: 'Inter', weight: 700, italic: false, upper: false, size: 9, spacing: 0, line: 1.18, wrap: 86, color: '#ffffff', align: 'center',
  box: false, boxColor: '#0b0b0c', boxPad: 45, boxRad: 18, stroke: 0, strokeColor: '#000000', shadow: false, shadowColor: '#000000', shadowBlur: 30, anim: 'fade', wig: 0, wigFps: 12, glow: 0, shape: '', shapeAmt: 60 };   /* glow: brilho suave em volta das letras, na cor delas (0 a 100) */   /* wig: tremor do contorno (0 a 100); wigFps: quantas vezes ele muda por segundo */
/* transições de entrada (ideias das pastas de transição do DaVinci e do FilmCraft, MIT/Apache):
   two = precisa do clipe anterior encostado na mesma faixa (ele continua por baixo durante a transição);
   dir = tem direção (de onde a imagem nova chega: trans.dir); shape = tem forma (trans.shape);
   group = pasta na biblioteca (como as pastas de transição do DaVinci e do FilmCraft); desc = a linha de explicação */
export const TRANS_IN = {
  nenhuma: { label: 'Corte', group: 'Básico', desc: 'Corte seco, sem transição' },
  dissolver: { label: 'Dissolver', two: true, group: 'Dissolver', desc: 'O clipe anterior se mistura com este' },
  preto: { label: 'Do preto', group: 'Dissolver', desc: 'Entra vindo do preto' },
  branco: { label: 'Do branco', group: 'Dissolver', desc: 'Um clarão que vira a imagem' },
  desfoque: { label: 'Desfoque', two: true, group: 'Dissolver', desc: 'Mistura desfocando e voltando ao foco' },
  clarao: { label: 'Clarão', two: true, group: 'Dissolver', desc: 'Um flash branco no meio da troca' },
  mosaico: { label: 'Mosaico', two: true, group: 'Dissolver', desc: 'Vira quadradinhos e se reorganiza' },
  quadrados: { label: 'Quadrados', two: true, group: 'Dissolver', desc: 'Quadrados viram a imagem nova, fora de ordem' },
  pontos: { label: 'Pontos', two: true, group: 'Dissolver', desc: 'Dissolve em pontinhos, como grão' },
  cortina: { label: 'Cortina', two: true, dir: true, group: 'Cortina', desc: 'A nova cobre a anterior, de um lado' },
  diagonal: { label: 'Diagonal', two: true, group: 'Cortina', desc: 'Uma cortina na diagonal' },
  porta: { label: 'Porta', two: true, group: 'Cortina', desc: 'Abre do meio para os lados' },
  faixas: { label: 'Faixas', two: true, group: 'Cortina', desc: 'Faixas que entram dos dois lados' },
  persiana: { label: 'Persiana', two: true, group: 'Cortina', desc: 'Lâminas que se abrem juntas' },
  relogio: { label: 'Relógio', two: true, group: 'Cortina', desc: 'Um ponteiro que dá a volta' },
  barras: { label: 'Barras', two: true, group: 'Cortina', desc: 'Barras em pé que se abrem juntas' },
  onda: { label: 'Onda', two: true, group: 'Cortina', desc: 'Uma cortina de borda ondulada' },
  cantos: { label: 'Cantos', two: true, group: 'Cortina', desc: 'A nova cresce dos quatro cantos' },
  empurrar: { label: 'Empurrar', two: true, dir: true, group: 'Movimento', desc: 'A nova entra e empurra a anterior' },
  deslizar: { label: 'Deslizar', two: true, dir: true, group: 'Movimento', desc: 'A nova desliza por cima' },
  zoom: { label: 'Zoom', two: true, group: 'Movimento', desc: 'A anterior cresce e some' },
  zoomrapido: { label: 'Zoom rápido', two: true, group: 'Movimento', desc: 'Um zoom forte, com desfoque' },
  giro: { label: 'Giro', two: true, group: 'Movimento', desc: 'A anterior gira e sai, a nova gira e entra' },
  tremor: { label: 'Tremor', two: true, group: 'Movimento', desc: 'Câmera tremendo na troca' },
  chicote: { label: 'Chicote', two: true, dir: true, group: 'Movimento', desc: 'A câmera chicoteia para o lado, com rastro' },
  zoomgiro: { label: 'Zoom com giro', two: true, group: 'Movimento', desc: 'Aproxima girando, com desfoque' },
  iris: { label: 'Íris', two: true, shape: true, group: 'Forma', desc: 'Uma forma que abre do centro' },
  glitch: { label: 'Glitch', two: true, group: 'Estilo', desc: 'Falha digital: faixas deslocadas e cor separada' },
  vazamento: { label: 'Vazamento de luz', two: true, group: 'Estilo', desc: 'Um clarão quente de luz de filme' },
};
export const TRANS_DIRS = { esquerda: [-1, 0], direita: [1, 0], cima: [0, -1], baixo: [0, 1] };
/* formas da íris (como as Iris e Shape do DaVinci) */
export const TRANS_SHAPES = { circulo: 'Círculo', quadrado: 'Quadrado', losango: 'Losango', estrela: 'Estrela', coracao: 'Coração', hexagono: 'Hexágono', cruz: 'Cruz', triangulo: 'Triângulo' };
export const SOLID = { color: '#8b5cf6', color2: '#c6ff00', grad: false, angle: 90 };
export function addGenerated(p, kind, track, start, opts = {}) {
  const c = addClip(p, { id: null, kind: 'image', name: '', duration: IMAGE_SECONDS }, track, start);
  c.kind = kind; c.media = null;
  if (kind === 'title') { c.title = { ...TITLE, ...opts }; c.name = c.title.text; }
  else { c.solid = { ...SOLID, ...opts }; c.name = c.solid.grad ? 'Degradê' : 'Cor sólida'; }
  return c;
}
export const isVisual = (c) => c.kind !== 'audio';
/* efeito, look, acabamento e cor de vídeo: só em imagem (vídeo, foto, gerador), nunca em título nem áudio */
export const takesFx = (c) => c.kind === 'video' || c.kind === 'image' || c.kind === 'solid';
export const hasMedia = (c) => c.kind === 'video' || c.kind === 'image' || c.kind === 'audio';
/* foto, título e gerador: duração livre */
export const free = (c) => c.kind === 'image' || c.kind === 'title' || c.kind === 'solid';

/* ---------- quadros-chave ---------- */
export const KF_PROPS = ['scale', 'x', 'y', 'rot', 'opacity', 'vol', 'crop'];
const ease = (u) => u * u * (3 - 2 * u);   /* suave na chegada e na saída */
/* ---------- recorte animado (rotoscopia à mão) ----------
   A chave do recorte guarda o recorte inteiro: bordas (l, t, r, b) e, no laço, o contorno (path, pontos em fração da
   imagem). Entre duas chaves, as bordas andam juntas; no laço, cada ponto vai até o ponto correspondente. Quando os
   contornos têm números de pontos diferentes (laço desenhado de novo), os dois são refeitos com pontos igualmente
   espaçados, começando no ponto mais próximo, para o contorno não girar nem se torcer no caminho */
/* o laço pronto é uma curva suave pelos pontos (Catmull-Rom fechada, em Bézier): poucos pontos e contorno redondo.
   Devolve, para cada trecho, [controle 1, controle 2, ponto final], em fração da imagem */
export function smoothPath(path) {
  const n = path.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = path[(i - 1 + n) % n], p1 = path[i], p2 = path[(i + 1) % n], p3 = path[(i + 2) % n];
    out.push([[p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2]);
  }
  return out;
}
export const cropBounds = (path) => { const us = path.map((q) => q[0]), vs = path.map((q) => q[1]); return { l: Math.min(...us), t: Math.min(...vs), r: 1 - Math.max(...us), b: 1 - Math.max(...vs) }; };
function resample(path, n) {
  const pts = [...path, path[0]], len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len.at(-1) || 1, out = [];
  for (let k = 0, j = 1; k < n; k++) {
    const d = (k / n) * total; while (j < len.length - 1 && len[j] < d) j++;
    const a = pts[j - 1], b = pts[j], u = (d - len[j - 1]) / Math.max(1e-9, len[j] - len[j - 1]);
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return out;
}
const area = (path) => path.reduce((s, q, i) => { const r = path[(i + 1) % path.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0);
function matchPaths(a, b) {
  if (a.length === b.length) return [a, b];
  const n = Math.max(a.length, b.length, 32), A = resample(a, n); let B = resample(b, n);
  if (Math.sign(area(A)) !== Math.sign(area(B))) B = B.reverse();   /* os dois no mesmo sentido */
  let best = 0, bd = Infinity;
  for (let s = 0; s < n; s++) { let d = 0; for (let i = 0; i < n; i += 4) { const p = A[i], q = B[(i + s) % n]; d += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; } if (d < bd) { bd = d; best = s; } }
  return [A, B.map((_, i) => B[(i + best) % n])];
}
export function lerpCrop(a, b, u) {
  if (!a || !b) return u < 0.5 ? a : b;
  if ((a.shape || 'ret') !== (b.shape || 'ret')) return u < 0.5 ? a : b;   /* formatos diferentes: troca no meio */
  if (a.shape === 'laco' && a.path?.length > 2 && b.path?.length > 2) {
    const [A, B] = matchPaths(a.path, b.path), path = A.map((q, i) => [q[0] + (B[i][0] - q[0]) * u, q[1] + (B[i][1] - q[1]) * u]);
    return { shape: 'laco', done: true, path, ...cropBounds(path) };
  }
  const m = (k) => (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * u;
  return { ...a, l: m('l'), t: m('t'), r: m('r'), b: m('b') };
}
/* valor da propriedade no tempo tc (segundos dentro do clipe) */
export function valAt(c, prop, tc) {
  const ks = c.kf?.[prop];
  if (!ks || !ks.length) return c[prop];
  if (tc <= ks[0].t) return ks[0].v;
  for (let i = 1; i < ks.length; i++) if (tc <= ks[i].t) {
    const a = ks[i - 1], b = ks[i], lin = (tc - a.t) / Math.max(1e-6, b.t - a.t);
    const u = prop === 'crop' && a.v?.ai && b.v?.ai ? lin : ease(lin);   /* chaves da IA seguem um movimento contínuo: entre elas, em linha reta */
    return prop === 'crop' ? lerpCrop(a.v, b.v, u) : a.v + (b.v - a.v) * u;
  }
  return ks.at(-1).v;
}
/* cópia do clipe com os valores do tempo t (para desenhar) */
export function at(c, t) {
  if (!c.kf || !Object.keys(c.kf).length) return c;
  const o = { ...c }, tc = t - c.start;
  for (const k of KF_PROPS) if (c.kf[k]?.length) o[k] = valAt(c, k, tc);
  return o;
}
const near = (a, b, fps) => Math.abs(a - b) < 0.5 / fps;
export const keyAt = (p, c, prop, tc) => c.kf?.[prop]?.find((k) => near(k.t, tc, p.fps)) || null;
/* põe (ou atualiza) um quadro-chave no tempo tc */
export function setKey(p, c, prop, tc, v) {
  c.kf ??= {}; const ks = (c.kf[prop] ??= []);
  const k = ks.find((x) => near(x.t, tc, p.fps));
  if (k) k.v = v; else { ks.push({ t: Math.round(tc * p.fps) / p.fps, v }); ks.sort((a, b) => a.t - b.t); }
}
export function delKey(p, c, prop, tc) {
  const ks = c.kf?.[prop]; if (!ks) return;
  c.kf[prop] = ks.filter((x) => !near(x.t, tc, p.fps));
  if (!c.kf[prop].length) delete c.kf[prop];
}
/* todos os tempos com quadro-chave (na linha do tempo, absolutos) */
export const keyTimes = (c) => [...new Set(Object.values(c.kf || {}).flat().map((k) => k.t))].map((t) => c.start + t);

/* ---------- marcadores, entrada e saída ---------- */
export const MARK_COLORS = ['#4fa3ff', '#c6ff00', '#ff6b5e', '#e8c547', '#8b5cf6', '#3fd17a'];
export function toggleMarker(p, t) {
  const m = p.markers.find((x) => near(x.t, t, p.fps));
  if (m) p.markers = p.markers.filter((x) => x !== m);
  else { p.markers.push({ t: snapFrame(p, t), color: MARK_COLORS[0], name: '' }); p.markers.sort((a, b) => a.t - b.t); }
}
export const nextMarker = (p, t, dir) => (dir > 0 ? p.markers.find((m) => m.t > t + 1e-4) : [...p.markers].reverse().find((m) => m.t < t - 1e-4)) || null;
export function setIn(p, t) { const out = p.range?.out ?? projectDur(p); p.range = { in: snapFrame(p, Math.min(t, out - 1 / p.fps)), out: Math.max(out, t + 1 / p.fps) }; }
export function setOut(p, t) { const i = p.range?.in ?? 0; p.range = { in: Math.min(i, t - 1 / p.fps), out: snapFrame(p, Math.max(t, i + 1 / p.fps)) }; }

/* ---------- modo inserir (ripple): abrir espaço empurrando os clipes da faixa ---------- */
export function pushFrom(p, track, t, d, ignore) {
  for (const c of p.clips) if (c.track === track && c.id !== ignore && c.start >= t - 1e-4) c.start += d;
}

/* cortar (lâmina) no tempo t: o clipe vira dois, cada um com a sua parte da mídia */
export function split(p, c, t) {
  if (t <= c.start + 1 / p.fps || t >= clipEnd(c) - 1 / p.fps) return null;
  const mt = c.in + (t - c.start) * rate(c);
  const b = structuredClone(c);
  b.id = `c${p.nextId++}`; b.start = t; b.in = mt; b.trans = { ...c.trans, in: 'nenhuma' };
  const d = t - c.start;   /* os quadros-chave seguem no lugar certo da segunda parte */
  b.kf = Object.fromEntries(Object.entries(c.kf || {}).map(([k, ks]) => [k, ks.map((x) => ({ t: x.t - d, v: structuredClone(x.v) }))]));   /* o recorte é um objeto: cada metade com o seu */
  delete b.detached; delete b.link;
  c.out = mt; c.trans = { ...c.trans, fadeOut: 0 };
  p.clips.push(b);
  return b;
}

/* excluir; ripple: os clipes depois dele na mesma faixa andam para trás e fecham o buraco */
export function remove(p, c, ripple = false) {
  const d = clipDur(c), end = clipEnd(c);
  p.clips = p.clips.filter((o) => o.id !== c.id);
  if (ripple) for (const o of p.clips) if (o.track === c.track && o.start >= end - 1e-4) o.start = Math.max(0, o.start - d);
}

/* aparar: mexe na ponta esquerda (start e in juntos) ou na direita (out), dentro da mídia e sem invadir vizinhos */
export function trimLeft(p, c, t, mediaDur) {
  const minLen = 1 / p.fps, prev = onTrack(p, c.track, c.id).filter((o) => clipEnd(o) <= c.start + 1e-4).pop();
  const lo = Math.max(prev ? clipEnd(prev) : 0, free(c) ? 0 : c.start - c.in / rate(c)), hi = clipEnd(c) - minLen;
  const s = Math.min(hi, Math.max(lo, t)), ds = s - c.start;
  c.in += ds * rate(c); c.start = s;
  for (const ks of Object.values(c.kf || {})) for (const k of ks) k.t -= ds;   /* quadros-chave ficam no mesmo ponto da imagem */
}
export function trimRight(p, c, t, mediaDur) {
  const minLen = 1 / p.fps, next = onTrack(p, c.track, c.id).find((o) => o.start >= clipEnd(c) - 1e-4);
  const maxOut = free(c) ? Infinity : mediaDur;
  const hi = Math.min(next ? next.start : Infinity, c.start + (maxOut - c.in) / rate(c)), lo = c.start + minLen;
  c.out = c.in + (Math.min(hi, Math.max(lo, t)) - c.start) * rate(c);
}

/* aparar com ripple até o cursor (Q e W, como no FilmCraft e nos editores profissionais): o pedaço entre a ponta
   e o cursor sai, e o resto da faixa anda junto para não deixar buraco */
export function rippleTrimStart(p, c, t) {
  if (t <= c.start + 1 / p.fps || t >= clipEnd(c) - 1 / p.fps) return 0;
  const d = t - c.start, end0 = clipEnd(c);
  c.in += d * rate(c);
  for (const ks of Object.values(c.kf || {})) for (const k of ks) k.t -= d;
  for (const o of p.clips) if (o.track === c.track && o.id !== c.id && o.start >= end0 - 1e-4) o.start = Math.max(0, o.start - d);
  return d;
}
export function rippleTrimEnd(p, c, t) {
  if (t <= c.start + 1 / p.fps || t >= clipEnd(c) - 1 / p.fps) return 0;
  const end0 = clipEnd(c), d = end0 - t;
  c.out = c.in + (t - c.start) * rate(c);
  for (const o of p.clips) if (o.track === c.track && o.id !== c.id && o.start >= end0 - 1e-4) o.start = Math.max(0, o.start - d);
  return d;
}
/* tirar um trecho do tempo [a, b] de todas as faixas destravadas (edição pelo texto): corta nas duas pontas, tira o
   meio e puxa o resto para trás, então vídeo, áudio e títulos continuam juntos; marcadores depois do trecho andam junto */
export function rippleRange(p, a, b) {
  a = snapFrame(p, a); b = snapFrame(p, b); const d = b - a;
  if (d <= 0) return 0;
  for (const tr of p.tracks) {
    if (tr.locked) continue;
    for (const c of onTrack(p, tr.id)) if (c.start < a - 1e-6 && clipEnd(c) > a + 1e-6) split(p, c, a);
    for (const c of onTrack(p, tr.id)) if (c.start < b - 1e-6 && clipEnd(c) > b + 1e-6) split(p, c, b);
    p.clips = p.clips.filter((c) => !(c.track === tr.id && c.start >= a - 1e-6 && clipEnd(c) <= b + 1e-6));
    for (const c of p.clips) if (c.track === tr.id && c.start >= b - 1e-6) c.start = Math.max(0, c.start - d);
  }
  p.markers = p.markers.filter((m) => m.t < a || m.t >= b).map((m) => (m.t >= b ? { ...m, t: m.t - d } : m));
  if (p.range) p.range = null;
  return d;
}

/* rolar (roll): o corte entre dois clipes encostados (a termina onde b começa) anda para t; a muda o fim, b muda o
   começo, e a soma das durações não muda: nada abre buraco nem empurra a faixa. Respeita a mídia dos dois */
export function roll(p, a, b, t, durA, durB) {
  const minLen = 1 / p.fps;
  const lo = Math.max(a.start + minLen, free(b) ? -Infinity : b.start - b.in / rate(b));
  const hi = Math.min(clipEnd(b) - minLen, free(a) ? Infinity : a.start + ((durA ?? Infinity) - a.in) / rate(a));
  const c = Math.max(lo, Math.min(hi, t)), d = c - b.start;
  a.out = a.in + (c - a.start) * rate(a);
  b.in += d * rate(b); b.start = c;
  for (const ks of Object.values(b.kf || {})) for (const k of ks) k.t -= d;
  return c;
}
/* deslizar (slip): o clipe fica no mesmo lugar e com a mesma duração, mas mostra outro trecho da mídia */
export function slip(c, dt, mediaDur) {
  if (free(c)) return false;
  const len = c.out - c.in, nin = Math.max(0, Math.min((mediaDur ?? Infinity) - len, c.in + dt * rate(c)));
  c.out = nin + len; c.in = nin;
  return true;
}

/* empurrar o clipe alguns quadros (Alt+setas): só se couber, sem invadir o vizinho */
export function nudge(p, c, frames) {
  const s = snapFrame(p, c.start + frames / p.fps);
  if (s < 0 || freeStart(p, c.track, s, clipDur(c), c.id) !== s) return false;
  c.start = s;
  return true;
}

/* duração de uma foto (a foto não tem fim: vale qualquer duração, sem invadir o vizinho) */
export function setImageDur(p, c, d) {   /* vale para título e gerador também */
  const next = onTrack(p, c.track, c.id).find((o) => o.start >= c.start + 1e-4);
  const max = next ? next.start - c.start : Infinity;
  c.out = c.in + Math.max(1 / p.fps, Math.min(max, d)) * rate(c);
}
/* separar o áudio: o som do vídeo vira um clipe de áudio na faixa de áudio livre, colado embaixo; o vídeo fica mudo */
export function detachAudio(p, c) {
  if (c.kind !== 'video' || c.detached) return null;
  const dur = clipDur(c);
  let tr = p.tracks.find((t) => t.kind === 'audio' && freeStart(p, t.id, c.start, dur) === c.start);
  if (!tr) tr = addTrack(p, 'audio');
  const a = structuredClone(c);
  Object.assign(a, { id: `c${p.nextId++}`, kind: 'audio', track: tr.id, fx: null, link: c.id });
  c.detached = a.id; c.vol = 0;
  p.clips.push(a);
  return a;
}

/* o par vinculado de um clipe (vídeo ↔ o seu áudio separado), mesmo desvinculado; null se não tiver */
export const pairOf = (p, c) => p.clips.find((o) => o !== c && (o.id === c.detached || o.id === c.link || o.link === c.id || o.detached === c.id)) || null;
/* desvincular: vídeo e áudio continuam separados, mas cada um se move, corta e sai sozinho (como o Unlink do Premiere).
   Vídeo que ainda tem o som dentro: primeiro separa o áudio. Devolve o par, ou null se não houver o que separar */
export function unlink(p, c, sound = true) {
  if (c.kind === 'video' && !c.detached && sound) detachAudio(p, c);
  const o = pairOf(p, c); if (!o) return null;
  c.unlinked = o.unlinked = true;
  return o;
}
export function relink(p, c) { const o = pairOf(p, c); if (!o) return null; delete c.unlinked; delete o.unlinked; return o; }

/* velocidade: a duração na linha do tempo muda junto (o início fica) */
/* vai e volta: n passagens (0 desliga); não invade o vizinho (o trecho encurta, como na velocidade) */
export function setBoom(p, c, n) {
  c.boom = n >= 2 ? n : 0;
  const next = onTrack(p, c.track, c.id).find((o) => o.start >= c.start + 1e-4);
  if (next && clipEnd(c) > next.start) c.out = c.in + (next.start - c.start) * rate(c);
}
export function setSpeed(p, c, speed) {
  c.speed = Math.max(0.1, Math.min(4, speed));   /* até 10%: câmera lenta (com a suavização, fica sem tranco) */
  const next = onTrack(p, c.track, c.id).find((o) => o.start >= c.start + 1e-4);
  if (next && clipEnd(c) > next.start) c.out = c.in + (next.start - c.start) * rate(c);   /* não invade o vizinho */
}

/* ímã: devolve t grudado na borda mais perto (até `tol` segundos), ou t */
export function snap(p, t, tol, { playhead = null, ignore = null } = {}) {
  const marks = [0];
  if (playhead != null) marks.push(playhead);
  for (const c of p.clips) if (c.id !== ignore) marks.push(c.start, clipEnd(c));
  for (const m of p.markers || []) marks.push(m.t);   /* os marcadores também puxam (cortar na batida) */
  let best = t, bd = tol;
  for (const m of marks) { const d = Math.abs(m - t); if (d < bd) { bd = d; best = m; } }
  return best;
}

/* histórico de montagem: fotos do projeto (JSON), até 100 passos */
export class History {
  constructor() { this.list = []; this.i = -1; }
  push(p) {
    const snap = JSON.stringify(p);
    if (snap === this.list[this.i]) return;
    this.list = this.list.slice(0, this.i + 1); this.list.push(snap);
    if (this.list.length > 100) this.list.shift();
    this.i = this.list.length - 1;
  }
  undo() { if (this.i <= 0) return null; this.i--; return JSON.parse(this.list[this.i]); }
  redo() { if (this.i >= this.list.length - 1) return null; this.i++; return JSON.parse(this.list[this.i]); }
  get canUndo() { return this.i > 0; }
  get canRedo() { return this.i < this.list.length - 1; }
}

/* timecode HH:MM:SS:QQ (quadros) */
export function timecode(t, fps) {
  const f = Math.max(0, Math.round(t * fps)), p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(f / (fps * 3600)))}:${p(Math.floor(f / (fps * 60)) % 60)}:${p(Math.floor(f / fps) % 60)}:${p(f % fps)}`;
}
