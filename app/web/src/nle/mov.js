// mov.js: vídeos de câmera em QuickTime antigo (MOV com Motion JPEG, como as compactas da Kodak, Canon e Nikon).
// O Chromium não toca Motion JPEG nem o áudio µ-law/A-law dessas câmeras. Aqui lemos o índice do MOV (moov), pegamos
// cada quadro JPEG e o áudio direto do arquivo e convertemos uma vez para MP4 (H.264 + AAC, pelo mesmo codificador da
// exportação, mp4.js). A partir daí o vídeo é como qualquer outro: prévia, cortes, câmera lenta e exportação.
// Os JPEGs são decodificados pelo próprio Chromium (createImageBitmap), no processo isolado dele.
import { encodeMp4, canEncodeMp4 } from '../mp4.js';

const JPEG = new Set(['jpeg', 'mjpa', 'mjpb', 'AVDJ', 'dmb1']);
const PCM = new Set(['ulaw', 'alaw', 'sowt', 'twos', 'raw ', 'NONE']);
const CONT = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf']);

const u32 = (d, o) => (d[o] << 24 | d[o + 1] << 16 | d[o + 2] << 8 | d[o + 3]) >>> 0;
const u16 = (d, o) => d[o] << 8 | d[o + 1];
const tag = (d, o) => String.fromCharCode(d[o], d[o + 1], d[o + 2], d[o + 3]);
const read = async (file, a, n) => new Uint8Array(await file.slice(a, a + n).arrayBuffer());

/* os blocos do topo do arquivo (sem ler o conteúdo): o índice (moov) costuma ficar no fim, depois dos dados */
async function topAtoms(file) {
  const out = [];
  for (let o = 0; o + 8 <= file.size && out.length < 64;) {
    const h = await read(file, o, 16); let n = u32(h, 0); const t = tag(h, 4);
    if (n === 1) n = Number((BigInt(u32(h, 8)) << 32n) | BigInt(u32(h, 12))); else if (n === 0) n = file.size - o;
    if (n < 8) break;
    out.push({ t, o, n }); o += n;
  }
  return out;
}

/* as faixas do índice: formato, tamanho e, de cada amostra, onde está e quanto mede */
function tracks(moov) {
  const out = [];
  const walk = (o, end, tr) => {
    while (o + 8 <= end) {
      const n = u32(moov, o), t = tag(moov, o + 4), b = o + 8;
      if (n < 8) break;
      if (t === 'trak') { const x = {}; walk(b, o + n, x); out.push(x); }
      else if (CONT.has(t)) walk(b, o + n, tr);
      else if (tr && t === 'mdhd') { const v = moov[b]; tr.scale = v ? u32(moov, b + 20) : u32(moov, b + 12); }
      else if (tr && t === 'hdlr') tr.kind ??= tag(moov, b + 8);   /* o 1º diz o tipo da faixa (vide, soun); o do minf é o dos dados (alis) */
      else if (tr && t === 'stsd') {
        const e = b + 8; tr.fmt = tag(moov, e + 4); const s = e + 16;   /* a entrada: tamanho, formato, 6 reservados, índice */
        if (tr.kind === 'vide') { tr.w = u16(moov, s + 16); tr.h = u16(moov, s + 18); }
        if (tr.kind === 'soun') { tr.ver = u16(moov, s); tr.ch = u16(moov, s + 8); tr.bits = u16(moov, s + 10); tr.rate = u32(moov, s + 16) >>> 16; }
      }
      else if (tr && t === 'stts') { const c = u32(moov, b + 4); tr.stts = []; for (let i = 0; i < c; i++) tr.stts.push([u32(moov, b + 8 + i * 8), u32(moov, b + 12 + i * 8)]); }
      else if (tr && t === 'stsc') { const c = u32(moov, b + 4); tr.stsc = []; for (let i = 0; i < c; i++) tr.stsc.push([u32(moov, b + 8 + i * 12), u32(moov, b + 12 + i * 12)]); }
      else if (tr && t === 'stsz') { const fix = u32(moov, b + 4), c = u32(moov, b + 8); tr.count = c; tr.sizes = fix ? null : Array.from({ length: c }, (_, i) => u32(moov, b + 12 + i * 4)); tr.fix = fix; }
      else if (tr && t === 'stco') { const c = u32(moov, b + 4); tr.chunks = Array.from({ length: c }, (_, i) => u32(moov, b + 8 + i * 4)); }
      else if (tr && t === 'co64') { const c = u32(moov, b + 4); tr.chunks = Array.from({ length: c }, (_, i) => u32(moov, b + 8 + i * 8) * 2 ** 32 + u32(moov, b + 12 + i * 8)); }
      o += n;
    }
  };
  walk(0, moov.length, null);
  return out;
}

/* onde começa cada amostra de vídeo (um quadro JPEG por amostra) */
function videoSamples(tr) {
  const out = []; let s = 0;
  for (let ci = 0; ci < tr.chunks.length; ci++) {
    let per = 1; for (const [first, n] of tr.stsc) if (ci + 1 >= first) per = n;
    let o = tr.chunks[ci];
    for (let k = 0; k < per && s < tr.count; k++, s++) { const size = tr.sizes ? tr.sizes[s] : tr.fix; out.push([o, size]); o += size; }
  }
  return out;
}

/* o áudio inteiro em amostras (Float32, um por canal) */
async function audioData(file, tr) {
  const ch = Math.max(1, tr.ch || 1), fmt = tr.fmt;
  const bps = fmt === 'ulaw' || fmt === 'alaw' || fmt === 'raw ' ? 1 : (tr.bits || 16) / 8;
  const parts = []; let total = 0;
  for (let ci = 0; ci < tr.chunks.length; ci++) {
    let per = 0; for (const [first, n] of tr.stsc) if (ci + 1 >= first) per = n;   /* amostras (por canal) neste pedaço */
    const bytes = per * ch * bps, d = await read(file, tr.chunks[ci], bytes);
    parts.push(d); total += d.length;
  }
  const n = Math.floor(total / (ch * bps)), data = Array.from({ length: ch }, () => new Float32Array(n));
  const mulaw = (b) => { b = ~b & 255; const s = b & 128, e = (b >> 4) & 7, m = b & 15; let v = ((m << 3) + 0x84) << e; v -= 0x84; return (s ? -v : v) / 32768; };
  const alaw = (b) => { b ^= 0x55; const s = b & 128, e = (b >> 4) & 7, m = b & 15; let v = e ? ((m << 4) + 0x108) << (e - 1) : (m << 4) + 8; return (s ? v : -v) / 32768; };
  let i = 0;
  for (const d of parts) {
    for (let o = 0; o + ch * bps <= d.length; o += ch * bps, i++) {
      if (i >= n) break;
      for (let c = 0; c < ch; c++) {
        const p = o + c * bps; let v;
        if (fmt === 'ulaw') v = mulaw(d[p]);
        else if (fmt === 'alaw') v = alaw(d[p]);
        else if (fmt === 'raw ') v = (d[p] - 128) / 128;
        else if (fmt === 'sowt') v = ((d[p + 1] << 24 | d[p] << 16) >> 16) / 32768;   /* 16 bits, little endian */
        else v = ((d[p] << 24 | d[p + 1] << 16) >> 16) / 32768;   /* twos/NONE: 16 bits, big endian */
        data[c][i] = v;
      }
    }
  }
  return { sampleRate: tr.rate || 44100, data };
}

/* o arquivo é um MOV com Motion JPEG? Devolve o que precisa para converter, ou null (MOV comum segue o caminho normal) */
export async function mjpegMov(file) {
  if (file.size < 64) return null;
  const h = await read(file, 0, 12), t0 = tag(h, 4);
  if (!['wide', 'mdat', 'moov', 'free', 'skip', 'pnot', 'ftyp'].includes(t0)) return null;
  if (t0 === 'ftyp' && tag(h, 8) !== 'qt  ') return null;   /* MP4 e afins: o Chromium já abre */
  const atoms = await topAtoms(file), mv = atoms.find((a) => a.t === 'moov');
  if (!mv || mv.n > 64e6) return null;
  const moov = await read(file, mv.o + 8, mv.n - 8), tr = tracks(moov);
  const v = tr.find((x) => x.kind === 'vide' && JPEG.has(x.fmt) && x.chunks && x.count);
  if (!v) return null;
  const a = tr.find((x) => x.kind === 'soun' && PCM.has(x.fmt) && x.chunks && x.stsc);
  const dur = v.stts ? v.stts.reduce((s, [n, d]) => s + n * d, 0) / v.scale : v.count / 30;
  return { v, a, fps: Math.max(1, Math.round(v.count / dur * 100) / 100), dur };
}

/* converte para MP4. onProgress(0 a 1). Devolve um File .mp4 com o mesmo nome (mais .mp4) */
export async function convertMov(file, info, { onProgress, cancelled = () => false } = {}) {
  const { v, a } = info, fps = Math.round(info.fps);
  const samples = videoSamples(v);
  const first = await createImageBitmap(new Blob([await read(file, ...samples[0])], { type: 'image/jpeg' }));
  const w = first.width - (first.width % 2), h = first.height - (first.height % 2); first.close();
  if (!(await canEncodeMp4(w, h, fps))) throw new Error('sem codificador H.264');
  const audio = a ? await audioData(file, a).catch(() => null) : null;
  let last = null;
  const blob = await encodeMp4({
    w, h, fps, frames: samples.length, bitrate: Math.min(40e6, w * h * fps * 0.25), audio, cancelled,
    onProgress,
    draw: async (i) => {
      const [o, n] = samples[i];
      try { const b = await createImageBitmap(new Blob([await read(file, o, n)], { type: 'image/jpeg' }), { resizeWidth: w, resizeHeight: h }); last?.close(); last = b; }
      catch (e) { /* quadro estragado: repete o último bom */ }
      if (!last) { const c = new OffscreenCanvas(w, h); c.getContext('2d').fillRect(0, 0, w, h); last = await createImageBitmap(c); }
      return last;
    },
  });
  last?.close();
  if (!blob) return null;
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.mp4`, { type: 'video/mp4' });
}
