// mp4.js — grava vídeo quadro a quadro, sem tempo real: cada quadro é desenhado, codificado em H.264 pelo
// WebCodecs (VideoEncoder) com o tempo exato dele e guardado num MP4 montado aqui. Nenhum quadro se perde, não
// importa se a janela está visível, minimizada ou atrás de outra, e sai mais rápido que o tempo real.
// (O MediaRecorder grava no tempo do relógio e descarta quadros quando o codificador engasga: o vídeo travava.)

/* H.264 High, nível 4.0: cobre 1920 × 1080 e 1080 × 1920 a 30 quadros */
const CODEC = 'avc1.640028';

export async function canEncodeMp4(w, h, fps = 30) {
  if (typeof VideoEncoder === 'undefined') return false;
  try { return !!(await VideoEncoder.isConfigSupported({ codec: CODEC, width: w, height: h, framerate: fps, bitrate: 16e6, avc: { format: 'avc' } })).supported; } catch (e) { return false; }
}

/* frames: quantos quadros; draw(i) desenha o quadro i e devolve o canvas com ele */
export async function encodeMp4({ w, h, fps = 30, frames, draw, bitrate = 16e6, onProgress, cancelled = () => false }) {
  const chunks = []; let desc = null, fail = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description; if (d && !desc) desc = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
      chunks.push({ data, key: chunk.type === 'key' });
    },
    error: (e) => { fail = e; },
  });
  enc.configure({ codec: CODEC, width: w, height: h, framerate: fps, bitrate, latencyMode: 'quality', avc: { format: 'avc' } });
  const us = 1e6 / fps;
  for (let i = 0; i < frames; i++) {
    if (cancelled() || fail) break;
    const src = draw(i);
    const vf = new VideoFrame(src, { timestamp: Math.round(i * us), duration: Math.round(us) });
    enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
    onProgress?.((i + 1) / frames);
    /* não deixa a fila do codificador crescer e devolve a vez para a tela (barra de progresso, Cancelar) */
    while (enc.encodeQueueSize > 3 && !fail) await new Promise((r) => setTimeout(r, 1));
    await new Promise((r) => setTimeout(r, 0));
  }
  if (!fail) await enc.flush().catch((e) => { fail = e; });
  enc.close();
  if (fail) throw fail;
  if (cancelled() || !chunks.length) return null;
  return new Blob([mux(chunks, desc, w, h, fps)], { type: 'video/mp4' });
}

/* ---------- o MP4: ftyp, os dados (mdat) e o índice (moov) no fim ---------- */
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

function mux(chunks, desc, w, h, fps) {
  const n = chunks.length, ts = fps * 1000, delta = 1000, dur = n * delta, durMs = Math.round((n / fps) * 1000);
  const ftyp = box('ftyp', str('isom'), u32(0x200), str('isom'), str('iso2'), str('avc1'), str('mp41'));
  const dataLen = chunks.reduce((a, c) => a + c.data.length, 0);
  const avc1 = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), u16(0), u16(0), u32(0), u32(0), u32(0), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1),
    new Uint8Array(32), u16(0x18), u16(0xffff), box('avcC', desc || new Uint8Array()));
  const keys = chunks.map((c, i) => (c.key ? i + 1 : 0)).filter(Boolean);
  const stbl = box('stbl',
    full('stsd', 0, 0, u32(1), avc1),
    full('stts', 0, 0, u32(1), u32(n), u32(delta)),
    full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)),
    full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
    full('stsz', 0, 0, u32(0), u32(n), chunks.flatMap((c) => u32(c.data.length))),
    full('stco', 0, 0, u32(1), u32(ftyp.length + 8)));
  const minf = box('minf', full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl);
  const mdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0)),
    full('hdlr', 0, 0, u32(0), str('vide'), u32(0), u32(0), u32(0), str('VideoHandler'), [0]), minf);
  const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w << 16), u32(h << 16));
  const moov = box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), u16(0), u32(0), u32(0), MATRIX, new Uint8Array(24), u32(2)), box('trak', tkhd, mdia));
  const out = new Uint8Array(ftyp.length + 8 + dataLen + moov.length);
  out.set(ftyp); out.set([...u32(8 + dataLen), ...str('mdat')], ftyp.length);
  let o = ftyp.length + 8; for (const c of chunks) { out.set(c.data, o); o += c.data.length; }
  out.set(moov, o);
  return out;
}
