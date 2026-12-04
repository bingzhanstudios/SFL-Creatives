// objeto.js: o recorte de objeto com IA do Safelayer Cut (o Objeto da ferramenta Cortar). Um Worker que roda o
// EdgeTAM (a versão do SAM 2 da Meta feita para rodar no aparelho, licença Apache 2.0) no próprio computador, pelo
// transformers.js. Baixa do Hugging Face uma vez (cerca de 40 MB) e fica no IndexedDB do app (modelos.js); o vídeo
// nunca sai da máquina.
// Dois pedidos:
//   segmentar: cliques num quadro (1 = é isso, 0 = isso não) → a máscara e o contorno. A parte pesada (a análise da
//     imagem) fica guardada por quadro, então um clique a mais no mesmo quadro sai na hora.
//   seguir: o quadro seguinte de um acompanhamento. A dica é o objeto do quadro anterior: uma caixa em volta dele e
//     um ponto no meio, deslocados pelo movimento estimado entre os dois quadros (comparando as imagens pequenas).
//     Das três máscaras que a IA devolve, fica a que mais combina com o objeto anterior.
// Mensagens: { type: 'carregar' } → { type: 'pronto' }; { type: 'segmentar', id, bitmap, points: [[x, y, rótulo]] }
// e { type: 'seguir', bitmap, from: 'ancora' | null } → { type: 'objeto', path, score, present, area };
// download → { type: 'baixando', file, loaded, total }; erros → { type: 'erro', msg }
import { EdgeTamModel, AutoProcessor, RawImage, env } from '../../vendor/transformers/transformers.min.js';
import { modelCache } from './modelos.js';
import { maskContour, biggest, opening } from './contorno.js';

export const OBJ_MODEL = 'onnx-community/EdgeTAM-ONNX';
env.allowLocalModels = false;
env.useBrowserCache = false;
env.useCustomCache = true;
env.customCache = modelCache;
env.backends.onnx.wasm.wasmPaths = new URL('../../vendor/transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;

let model = null, proc = null;
const progress = (e) => { if (e.status === 'progress') self.postMessage({ type: 'baixando', file: e.file, loaded: e.loaded, total: e.total }); };
let device = 'wasm';
async function load(dev) {
  if (model) return;
  if (dev) device = dev;
  model = await EdgeTamModel.from_pretrained(OBJ_MODEL, { device: device === 'webgpu' ? { vision_encoder: 'webgpu', prompt_encoder_mask_decoder: 'wasm' } : 'wasm', dtype: 'fp32', progress_callback: progress });
  proc = await AutoProcessor.from_pretrained(OBJ_MODEL, { progress_callback: progress });
}

/* ---------- a imagem do quadro: para a IA (RawImage) e pequena em cinza (para estimar o movimento) ---------- */
const SMALL = 160;
function readFrame(bitmap) {
  const w = bitmap.width, h = bitmap.height, c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0);
  const rgba = g.getImageData(0, 0, w, h).data;
  const sw = SMALL, sh = Math.max(1, Math.round(h * SMALL / w)), s = new OffscreenCanvas(sw, sh), sg = s.getContext('2d', { willReadFrequently: true });
  sg.drawImage(bitmap, 0, 0, sw, sh); bitmap.close();
  const sd = sg.getImageData(0, 0, sw, sh).data, gray = new Float32Array(sw * sh);
  for (let i = 0; i < gray.length; i++) gray[i] = sd[i * 4] * 0.299 + sd[i * 4 + 1] * 0.587 + sd[i * 4 + 2] * 0.114;
  const lum = new Float32Array(w * h);   /* a luz de cada pixel (0 a 1): guia a borda da máscara */
  for (let i = 0; i < lum.length; i++) lum[i] = (rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) / 255;
  return { image: new RawImage(rgba, w, h, 4), w, h, gray, sw, sh, lum };
}

/* ---------- a IA: análise da imagem (pesada, uma vez por quadro) e as máscaras para uma dica (leve) ---------- */
let cache = { id: null, inputs: null, emb: null };
async function embed(f, id) {
  if (id != null && cache.id === id) return cache;
  const inputs = await proc(f.image), emb = await model.get_image_embeddings(inputs);
  cache = { id, inputs, emb };
  return cache;
}
async function masks(f, e, { points = [], box = null }) {
  const opt = {};
  if (points.length) { opt.input_points = [[points.map(([x, y]) => [x, y])]]; opt.input_labels = [[points.map((q) => q[2])]]; }
  if (box) opt.input_boxes = [[box]];
  const q = await proc(f.image, opt);
  const out = await model({ ...e.emb, ...(q.input_points ? { input_points: q.input_points, input_labels: q.input_labels } : {}), ...(q.input_boxes ? { input_boxes: q.input_boxes } : {}) });
  /* a máscara "macia" (a certeza da IA em cada pixel): a binária serve para escolher, a macia para a borda fina */
  const [mk] = await proc.post_process_masks(out.pred_masks, e.inputs.original_sizes, e.inputs.reshaped_input_sizes, { binarize: false });
  const n = mk.dims[1], size = f.w * f.h, list = [];
  for (let k = 0; k < n; k++) {
    const logit = mk.data.subarray(k * size, (k + 1) * size), mask = new Uint8Array(size);
    for (let i = 0; i < size; i++) mask[i] = logit[i] > 0 ? 1 : 0;
    list.push({ mask, logit, score: out.iou_scores.data[k] });
  }
  const present = out.object_score_logits ? out.object_score_logits.data[0] > 0 : true;
  return { list, present };
}

/* ---------- o objeto guardado (o último e o do clique, para seguir nos dois sentidos) ---------- */
let prev = null, anchor = null;   /* { mask (Uint8Array no tamanho do quadro), w, h, gray, sw, sh, box: [x0, y0, x1, y1], c: [x, y] } */
function stats(mask, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return n ? { box: [x0, y0, x1, y1], c: [sx / n, sy / n], area: n } : null;
}
/* um ponto dentro do objeto: o centro, ou o pixel do objeto mais perto dele (objeto em forma de C) */
function inside(mask, w, h, [cx, cy]) {
  const x = Math.round(cx), y = Math.round(cy);
  if (mask[y * w + x]) return [x, y];
  let best = null, bd = Infinity;
  for (let i = 0; i < mask.length; i += 7) if (mask[i]) { const px = i % w, py = (i / w) | 0, d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = [px, py]; } }
  return best || [x, y];
}
/* quanto o objeto andou entre dois quadros: procura, na imagem pequena, o deslocamento em que os pixels do objeto
   (só os dele, sem o fundo, que pode se repetir) mais combinam. Busca larga (até 30% da imagem) e depois fina */
function motion(a, b) {
  const k = a.sw / a.w, pts = [];
  for (let y = 0; y < a.sh; y++) for (let x = 0; x < a.sw; x++) if (a.mask[Math.min(a.h - 1, Math.round(y / k)) * a.w + Math.min(a.w - 1, Math.round(x / k))]) pts.push(x, y);
  if (pts.length < 8) return [0, 0];
  const stride = Math.max(1, Math.round(pts.length / 2 / 1200)) * 2;
  const cost = (dx, dy) => {
    let d = 0, n = 0;
    for (let i = 0; i < pts.length; i += stride) {
      const nx = pts[i] + dx, ny = pts[i + 1] + dy; if (nx < 0 || ny < 0 || nx >= b.sw || ny >= b.sh) continue;
      d += Math.abs(a.gray[pts[i + 1] * a.sw + pts[i]] - b.gray[ny * b.sw + nx]); n++;
    }
    return n > pts.length / stride / 3 ? d / n + 0.04 * Math.hypot(dx, dy) : Infinity;   /* metade fora da imagem não vale; empate: o menor movimento */
  };
  const R = Math.round(a.sw * 0.3);
  let best = [0, 0], bd = cost(0, 0);
  for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) { const d = cost(dx, dy); if (d < bd) { bd = d; best = [dx, dy]; } }
  const [cx, cy] = best;
  for (let dy = cy - 2; dy <= cy + 2; dy++) for (let dx = cx - 2; dx <= cx + 2; dx++) { const d = cost(dx, dy); if (d < bd) { bd = d; best = [dx, dy]; } }
  return [best[0] / k, best[1] / k];
}
/* quanto duas máscaras se sobrepõem (numa grade, para ser rápido) */
function iou(a, b, w, h, dx = 0, dy = 0) {
  let i = 0, u = 0; const st = 3;
  for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) {
    const sx = Math.round(x - dx), sy = Math.round(y - dy), pa = sx >= 0 && sy >= 0 && sx < w && sy < h && a[sy * w + sx], pb = b[y * w + x];
    if (pa && pb) i++; if (pa || pb) u++;
  }
  return u ? i / u : 0;
}
/* filtro guiado (He, Sun e Tang): a borda da máscara macia gruda nas bordas de verdade da imagem. A IA vê a imagem
   numa grade de 256 x 256; sem isto, a borda sai em degraus de uns 4 a 5 pixels e pega pedacinhos do fundo */
function boxMean(src, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += src[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}
function guided(I, logit, w, h, r = 6, eps = 1e-3) {
  const n = w * h, P = new Float32Array(n), II = new Float32Array(n), IP = new Float32Array(n);
  for (let i = 0; i < n; i++) { P[i] = 1 / (1 + Math.exp(-logit[i])); II[i] = I[i] * I[i]; IP[i] = I[i] * P[i]; }
  const mI = boxMean(I, w, h, r), mP = boxMean(P, w, h, r), mII = boxMean(II, w, h, r), mIP = boxMean(IP, w, h, r);
  const A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = mII[i] - mI[i] * mI[i], c = mIP[i] - mI[i] * mP[i]; A[i] = c / (v + eps); B[i] = mP[i] - A[i] * mI[i]; }
  const mA = boxMean(A, w, h, r), mB = boxMean(B, w, h, r), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = mA[i] * I[i] + mB[i] > 0.5 ? 1 : 0;
  return out;
}
function keep(f, m) {
  const mask = m.logit ? guided(f.lum, m.logit, f.w, f.h, Math.max(2, Math.round(Math.max(f.w, f.h) / 170))) : m.mask;
  const big = biggest(opening(mask, f.w, f.h, Math.max(1, Math.round(Math.max(f.w, f.h) / 256))), f.w, f.h), s = stats(big.mask, f.w, f.h);   /* sem as faixas finas do fundo */
  if (!s) return null;
  return { mask: big.mask, w: f.w, h: f.h, gray: f.gray, sw: f.sw, sh: f.sh, box: s.box, c: s.c, area: s.area };
}
function reply(o, score, present) {
  const path = o ? maskContour(o.mask, o.w, o.h, 64) : null;
  self.postMessage({ type: 'objeto', path, score, present: present && !!path, area: o ? o.area / (o.w * o.h) : 0 });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'carregar') { await load(data.device); self.postMessage({ type: 'pronto', device }); return; }
    await load();
    if (data.type === 'segmentar') {
      const f = readFrame(data.bitmap), e = await embed(f, data.id);
      const { list, present } = await masks(f, e, { points: data.points || [], box: data.box || null });
      const best = list.reduce((a, b) => (b.score > a.score ? b : a));
      const o = keep(f, best); prev = anchor = o;
      reply(o, best.score, present);
      return;
    }
    if (data.type === 'seguir') {
      if (data.from === 'ancora') prev = anchor;
      const f = readFrame(data.bitmap);
      if (!prev) { reply(null, 0, false); return; }
      const [dx, dy] = motion(prev, f), pad = 0.12;
      const [x0, y0, x1, y1] = prev.box, bw = x1 - x0, bh = y1 - y0;
      const box = [Math.max(0, x0 + dx - bw * pad), Math.max(0, y0 + dy - bh * pad), Math.min(f.w - 1, x1 + dx + bw * pad), Math.min(f.h - 1, y1 + dy + bh * pad)];
      const pt = inside(prev.mask, prev.w, prev.h, prev.c);
      const e = await embed(f, null);
      const { list, present } = await masks(f, e, { points: [[pt[0] + dx, pt[1] + dy, 1]], box });
      /* a máscara que mais combina com o objeto anterior (no lugar para onde ele andou) */
      let best = null, bs = -1, bo = 0;
      for (const m of list) {
        let a = 0; for (let i = 0; i < m.mask.length; i += 4) a += m.mask[i]; a *= 4;
        const ov = iou(prev.mask, m.mask, f.w, f.h, dx, dy), same = a ? Math.min(a, prev.area) / Math.max(a, prev.area) : 0;   /* o objeto quase não muda de tamanho de um quadro para o outro */
        const s = m.score * (0.25 + ov) * (0.3 + same);
        if (s > bs) { bs = s; best = m; bo = ov; }
      }
      const o = keep(f, best);
      const lost = !present || !o || bo < 0.2 || o.area < prev.area * 0.5 || o.area > prev.area * 2;   /* melhor parar e pedir outra caixa do que seguir errado */
      if (!lost) prev = o;
      reply(lost ? null : o, best.score, !lost);
    }
  } catch (e) { self.postMessage({ type: 'erro', msg: String(e?.message || e) }); }
};
