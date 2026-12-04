// mp4.js: grava vídeo quadro a quadro, sem tempo real: cada quadro é desenhado, codificado em H.264 pelo
// WebCodecs (VideoEncoder) com o tempo exato dele e guardado num MP4 montado aqui. Nenhum quadro se perde, não
// importa se a janela está visível, minimizada ou atrás de outra, e sai mais rápido que o tempo real.
// (O MediaRecorder grava no tempo do relógio e descarta quadros quando o codificador engasga: o vídeo travava.)
// Com som: a mistura (já pronta, em amostras) é codificada em AAC (AudioEncoder) e vai numa segunda faixa do MP4.
// Três codecs de vídeo: H.264 (abre em tudo), H.265 (arquivo menor, pela placa de vídeo) e AV1 (o menor, pelo processador).

/* H.264 High; o nível sai do tamanho e dos quadros por segundo (4.0 cobre 1080p a 30, 4.2 a 60, 5.1 o 4K a 30…) */
function codecFor(w, h, fps) {
  const mbs = Math.ceil(w / 16) * Math.ceil(h / 16), rate = mbs * fps;
  const lv = [[8192, 245760, 0x28], [8704, 522240, 0x2a], [22080, 589824, 0x32], [36864, 983040, 0x33], [36864, 2073600, 0x34], [139264, 4177920, 0x3c]];
  const l = lv.find(([f, r]) => mbs <= f && rate <= r) || lv.at(-1);
  return `avc1.6400${l[2].toString(16)}`;
}

/* H.265 Main: nível 4.1 até 1080p a 60, 5.1 até 4K a 60, 6.1 acima */
const hevcFor = (w, h, fps) => { const r = w * h * fps; return `hvc1.1.6.L${r <= 133693440 && w * h <= 2228224 ? 123 : r <= 534773760 && w * h <= 8912896 ? 153 : 183}.B0`; };
/* AV1 Main 8 bits: nível 4.0, 4.1, 5.0 ou 5.1 pelo tamanho e quadros por segundo */
function av1Level(w, h, fps) { const a = w * h, r = a * fps; return a <= 2359296 ? (r <= 66846720 ? 8 : 9) : r <= 267386880 ? 12 : 13; }
const av1For = (w, h, fps) => `av01.0.${String(av1Level(w, h, fps)).padStart(2, '0')}M.08`;
/* entry: o tipo do quadro no MP4; cfg: a caixa com a configuração; rate: o bitrate perto do H.264 com a mesma qualidade */
const KINDS = {
  h264: { codec: codecFor, entry: 'avc1', cfg: 'avcC', extra: { avc: { format: 'avc' } }, rate: 1 },
  h265: { codec: hevcFor, entry: 'hvc1', cfg: 'hvcC', extra: { hevc: { format: 'hevc' } }, rate: 0.6 },
  av1: { codec: av1For, entry: 'av01', cfg: 'av1C', extra: {}, rate: 0.5 },
};
export async function canEncodeMp4(w, h, fps = 30, kind = 'h264') {
  const k = KINDS[kind];
  if (typeof VideoEncoder === 'undefined' || !k) return false;
  try { return !!(await VideoEncoder.isConfigSupported({ codec: k.codec(w, h, fps), width: w, height: h, framerate: fps, bitrate: 16e6, ...k.extra })).supported; } catch (e) { return false; }
}
const AAC = 'mp4a.40.2';
export async function canEncodeAac(sampleRate = 48000, channels = 2) {
  if (typeof AudioEncoder === 'undefined') return false;
  try { return !!(await AudioEncoder.isConfigSupported({ codec: AAC, sampleRate, numberOfChannels: channels, bitrate: 192000 })).supported; } catch (e) { return false; }
}

/* frames: quantos quadros; draw(i) desenha o quadro i e devolve o canvas com ele (pode ser assíncrono: espera
   os vídeos saltarem para o quadro certo). audio: { sampleRate, data: [Float32Array por canal] } ou nada */
export async function encodeMp4({ w, h, fps = 30, frames, draw, bitrate = 16e6, kind = 'h264', audio = null, onProgress, cancelled = () => false, gop = fps * 2 }) {   /* gop: quadros entre quadros-chave */
  const K = KINDS[kind] || KINDS.h264;
  const snd = audio ? await encodeAac(audio, cancelled) : null;
  if (cancelled()) return null;
  const chunks = []; let desc = null, fail = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description; if (d && !desc) desc = bytes(d);
      let data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
      if (K.entry === 'av01') { if (!desc) desc = av1C(data, av1Level(w, h, fps)); data = noTd(data); }
      chunks.push({ data, key: chunk.type === 'key' });
    },
    error: (e) => { fail = e; },
  });
  enc.configure({ codec: K.codec(w, h, fps), width: w, height: h, framerate: fps, bitrate: Math.round(bitrate * K.rate), latencyMode: 'quality', ...K.extra });
  const us = 1e6 / fps;
  for (let i = 0; i < frames; i++) {
    if (cancelled() || fail) break;
    const src = await draw(i);
    if (cancelled()) break;
    const vf = new VideoFrame(src, { timestamp: Math.round(i * us), duration: Math.round(us) });
    enc.encode(vf, { keyFrame: i % gop === 0 }); vf.close();
    onProgress?.((i + 1) / frames);
    /* não deixa a fila do codificador crescer e devolve a vez para a tela (barra de progresso, Cancelar) */
    while (enc.encodeQueueSize > 3 && !fail) await new Promise((r) => setTimeout(r, 1));
    await new Promise((r) => setTimeout(r, 0));
  }
  if (!fail) await enc.flush().catch((e) => { fail = e; });
  enc.close();
  if (fail) throw fail;
  if (cancelled() || !chunks.length) return null;
  return new Blob([mux({ chunks, desc, w, h, fps, entry: K.entry, cfg: K.cfg }, snd)], { type: 'video/mp4' });
}
/* AV1 no MP4: os pedaços (OBUs) de cada quadro; o delimitador de tempo sai (o MP4 já marca os quadros) e a
   configuração (av1C) leva o cabeçalho da sequência do primeiro quadro */
function obus(d) {
  const out = [];
  for (let o = 0; o < d.length;) {
    const h = d[o], type = (h >> 3) & 15, ext = (h >> 2) & 1, has = (h >> 1) & 1;
    let p = o + 1 + ext, size = 0, sh = 0;
    if (has) { for (;;) { const b = d[p++]; size |= (b & 127) << sh; sh += 7; if (!(b & 128)) break; } } else size = d.length - p;
    out.push({ type, start: o, end: p + size }); o = p + size;
  }
  return out;
}
function noTd(d) { const keep = obus(d).filter((x) => x.type !== 2); if (keep.length === obus(d).length) return d; const parts = keep.map((x) => d.subarray(x.start, x.end)), out = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; } return out; }
function av1C(d, level) {
  const seq = obus(d).find((x) => x.type === 1);
  /* perfil Main, 8 bits, 4:2:0 (o que pedimos ao codificador) */
  return Uint8Array.from([0x81, level & 31, 0x0c, 0, ...(seq ? d.subarray(seq.start, seq.end) : [])]);
}
const bytes = (d) => (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice());

/* AAC: a mistura em pedaços de 0,1 s; cada pacote que sai tem 1024 amostras */
async function encodeAac({ sampleRate: sr, data }, cancelled) {
  const ch = data.length, out = []; let asc = null, fail = null;
  const enc = new AudioEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description; if (d && !asc) asc = bytes(d);
      const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b);
      out.push({ data: b, n: Math.max(1, Math.round((chunk.duration || 0) * sr / 1e6)) || 1024 });
    },
    error: (e) => { fail = e; },
  });
  enc.configure({ codec: AAC, sampleRate: sr, numberOfChannels: ch, bitrate: 192000 });
  const N = data[0].length, step = Math.round(sr / 10);
  for (let o = 0; o < N; o += step) {
    if (cancelled() || fail) break;
    const n = Math.min(step, N - o), buf = new Float32Array(n * ch);
    data.forEach((c, i) => buf.set(c.subarray(o, o + n), i * n));
    const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round((o / sr) * 1e6), data: buf });
    enc.encode(ad); ad.close();
    if (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
  }
  if (!fail) await enc.flush().catch((e) => { fail = e; });
  enc.close();
  if (fail) throw fail;
  /* o AAC-LC sem a configuração do codificador: tipo 2, frequência e canais (ISO 14496-3) */
  const FREQ = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000], fi = Math.max(0, FREQ.indexOf(sr));
  return { chunks: out, asc: asc || Uint8Array.from([(2 << 3) | (fi >> 1), ((fi & 1) << 7) | (ch << 3)]), sr, ch };
}

/* ---------- o MP4: ftyp, os dados (mdat: o vídeo, depois o som) e o índice (moov) no fim ---------- */
const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const u16 = (v) => [(v >>> 8) & 255, v & 255];
const str = (s) => [...s].map((c) => c.charCodeAt(0));
function box(type, ...parts) {
  const body = parts.map((p) => (p instanceof Uint8Array ? p : Uint8Array.from(p)));
  const len = 8 + body.reduce((a, p) => a + p.length, 0), out = new Uint8Array(len);
  out.set([...u32(len), ...str(type)]); let o = 8; for (const p of body) { out.set(p, o); o += p.length; }
  return out;
}
const full = (type, version, flags, ...parts) => box(type, [version, ...u32(flags).slice(1)], ...parts);
const MATRIX = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)];
const dinf = () => box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
/* descritor MPEG-4 (tag + tamanho + corpo) */
const desc = (tag, ...parts) => { const body = parts.flatMap((p) => [...p]); return [tag, 0x80, 0x80, 0x80, body.length, ...body]; };
/* tempos em sequência compactados (stts): [[quantos, duração]…] */
function runs(ds) { const r = []; for (const d of ds) { const l = r.at(-1); if (l && l[1] === d) l[0]++; else r.push([1, d]); } return r; }

function mux(v, a) {
  const { chunks, desc: cfgData, w, h, fps, entry = 'avc1', cfg = 'avcC' } = v;
  const n = chunks.length, ts = fps * 1000, delta = 1000, dur = n * delta, durMs = Math.round((n / fps) * 1000);
  const ftyp = box('ftyp', str('isom'), u32(0x200), str('isom'), str('iso2'), str('avc1'), str('mp41'));
  const vLen = chunks.reduce((s, c) => s + c.data.length, 0), aLen = a ? a.chunks.reduce((s, c) => s + c.data.length, 0) : 0;
  const base = ftyp.length + 8;
  /* faixa de vídeo */
  const avc1 = box(entry, [0, 0, 0, 0, 0, 0], u16(1), u16(0), u16(0), u32(0), u32(0), u32(0), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1),
    new Uint8Array(32), u16(0x18), u16(0xffff), box(cfg, cfgData || new Uint8Array()));
  const keys = chunks.map((c, i) => (c.key ? i + 1 : 0)).filter(Boolean);
  const vstbl = box('stbl',
    full('stsd', 0, 0, u32(1), avc1),
    full('stts', 0, 0, u32(1), u32(n), u32(delta)),
    full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)),
    full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
    full('stsz', 0, 0, u32(0), u32(n), chunks.flatMap((c) => u32(c.data.length))),
    full('stco', 0, 0, u32(1), u32(base)));
  const vmdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0)),
    full('hdlr', 0, 0, u32(0), str('vide'), u32(0), u32(0), u32(0), str('VideoHandler'), [0]),
    box('minf', full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)), dinf(), vstbl));
  const vtrak = box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w << 16), u32(h << 16)), vmdia);
  /* faixa de som (AAC) */
  let atrak = null, aMs = 0;
  if (a && a.chunks.length) {
    const an = a.chunks.length, total = a.chunks.reduce((s, c) => s + c.n, 0), tt = runs(a.chunks.map((c) => c.n));
    aMs = Math.round((total / a.sr) * 1000);
    const esds = full('esds', 0, 0, desc(0x03, u16(2), [0],
      desc(0x04, [0x40, 0x15, 0, 0, 0], u32(192000), u32(192000), desc(0x05, a.asc)),
      desc(0x06, [0x02])));
    const mp4a = box('mp4a', [0, 0, 0, 0, 0, 0], u16(1), u32(0), u32(0), u16(a.ch), u16(16), u16(0), u16(0), u32(a.sr << 16 >>> 0), esds);
    const astbl = box('stbl',
      full('stsd', 0, 0, u32(1), mp4a),
      full('stts', 0, 0, u32(tt.length), tt.flatMap(([k, d]) => [...u32(k), ...u32(d)])),
      full('stsc', 0, 0, u32(1), u32(1), u32(an), u32(1)),
      full('stsz', 0, 0, u32(0), u32(an), a.chunks.flatMap((c) => u32(c.data.length))),
      full('stco', 0, 0, u32(1), u32(base + vLen)));
    const amdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(a.sr), u32(total), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), str('soun'), u32(0), u32(0), u32(0), str('SoundHandler'), [0]),
      box('minf', full('smhd', 0, 0, u16(0), u16(0)), dinf(), astbl));
    atrak = box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(2), u32(0), u32(aMs), u32(0), u32(0), u16(0), u16(0), u16(0x0100), u16(0), MATRIX, u32(0), u32(0)), amdia);
  }
  const movMs = Math.max(durMs, aMs);
  const moov = box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movMs), u32(0x10000), u16(0x100), u16(0), u32(0), u32(0), MATRIX, new Uint8Array(24), u32(atrak ? 3 : 2)), vtrak, ...(atrak ? [atrak] : []));
  const out = new Uint8Array(base + vLen + aLen + moov.length);
  out.set(ftyp); out.set([...u32(8 + vLen + aLen), ...str('mdat')], ftyp.length);
  let o = base; for (const c of chunks) { out.set(c.data, o); o += c.data.length; }
  if (atrak) for (const c of a.chunks) { out.set(c.data, o); o += c.data.length; }
  out.set(moov, o);
  return out;
}

/* WAV de 16 bits (só o áudio): toca em qualquer programa */
export function encodeWav({ sampleRate: sr, data }) {
  const ch = data.length, n = data[0].length, len = 44 + n * ch * 2, b = new DataView(new ArrayBuffer(len));
  const s = (o, t) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); b.setUint32(4, len - 8, true); s(8, 'WAVE'); s(12, 'fmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, ch, true);
  b.setUint32(24, sr, true); b.setUint32(28, sr * ch * 2, true); b.setUint16(32, ch * 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * ch * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); b.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([b.buffer], { type: 'audio/wav' });
}
