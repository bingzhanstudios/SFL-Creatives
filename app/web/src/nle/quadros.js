// quadros.js — lê os quadros de um vídeo MP4/MOV em sequência, sem o elemento de vídeo: o índice do arquivo (moov)
// diz onde está cada quadro, o WebCodecs (VideoDecoder) decodifica na ordem e devolve o quadro de cada tempo.
// Para a exportação quadro a quadro: saltar o <video> a cada quadro custava ~50 ms (ele decodifica de novo desde o
// último quadro-chave); aqui cada quadro é decodificado uma vez só. Só H.264 sem rotação; o resto (HEVC, WebM,
// vídeo de celular girado) volta para o salto do elemento, que mostra igual ao preview.

/* ---------- o índice do MP4 ---------- */
async function readBoxes(blob, start, end) {
  const out = [];
  for (let o = start; o + 8 <= end;) {
    const h = new DataView(await blob.slice(o, o + 16).arrayBuffer());
    let size = h.getUint32(0), head = 8;
    const type = String.fromCharCode(h.getUint8(4), h.getUint8(5), h.getUint8(6), h.getUint8(7));
    if (size === 1) { size = Number(h.getBigUint64(8)); head = 16; } else if (size === 0) size = end - o;
    if (size < head) break;
    out.push({ type, start: o, head, size });
    o += size;
  }
  return out;
}
/* filhos de um box já na memória */
function kids(d, start, end) {
  const out = [];
  for (let o = start; o + 8 <= end;) {
    let size = d.getUint32(o), head = 8;
    const type = String.fromCharCode(d.getUint8(o + 4), d.getUint8(o + 5), d.getUint8(o + 6), d.getUint8(o + 7));
    if (size === 1) { size = Number(d.getBigUint64(o + 8)); head = 16; } else if (size === 0) size = end - o;
    if (size < head) break;
    out.push({ type, o, body: o + head, end: o + size });
    o += size;
  }
  return out;
}
const child = (d, b, type) => kids(d, b.body, b.end).find((k) => k.type === type);
const path = (d, b, ...types) => { for (const t of types) { b = b && child(d, b, t); } return b; };

/* lê a faixa de vídeo: codec, tamanho e, de cada quadro, onde está, tamanho, tempo de decodificar e de mostrar */
async function index(blob) {
  const top = await readBoxes(blob, 0, blob.size), mv = top.find((b) => b.type === 'moov');
  if (!mv) return null;
  const d = new DataView(await blob.slice(mv.start, mv.start + mv.size).arrayBuffer()), moov = { body: mv.head, end: mv.size };
  for (const trak of kids(d, moov.body, moov.end).filter((k) => k.type === 'trak')) {
    const hdlr = path(d, trak, 'mdia', 'hdlr'); if (!hdlr) continue;
    const ht = String.fromCharCode(...[0, 1, 2, 3].map((i) => d.getUint8(hdlr.body + 8 + i)));
    if (ht !== 'vide') continue;
    /* vídeo girado (celular): fica com o elemento, que aplica a rotação */
    const tk = child(d, trak, 'tkhd'), tv = d.getUint8(tk.body), mo = tk.body + (tv === 1 ? 52 : 40);
    if (d.getInt32(mo) !== 0x10000 || d.getInt32(mo + 4) !== 0 || d.getInt32(mo + 12) !== 0 || d.getInt32(mo + 16) !== 0x10000) return null;
    const mdhd = path(d, trak, 'mdia', 'mdhd'), mv1 = d.getUint8(mdhd.body) === 1, scale = d.getUint32(mdhd.body + (mv1 ? 20 : 12));
    const stbl = path(d, trak, 'mdia', 'minf', 'stbl'), stsd = child(d, stbl, 'stsd');
    const entry = kids(d, stsd.body + 8, stsd.end)[0];
    if (!entry || (entry.type !== 'avc1' && entry.type !== 'avc3')) return null;
    const w = d.getUint16(entry.body + 24), h = d.getUint16(entry.body + 26);
    const avcC = kids(d, entry.body + 78, entry.end).find((k) => k.type === 'avcC'); if (!avcC) return null;
    const desc = new Uint8Array(d.buffer.slice(avcC.body, avcC.end));
    const hex = (v) => v.toString(16).padStart(2, '0'), codec = `avc1.${hex(desc[1])}${hex(desc[2])}${hex(desc[3])}`;
    /* tabelas */
    const tb = (t) => child(d, stbl, t);
    const stsz = tb('stsz'), fixed = d.getUint32(stsz.body + 4), n = d.getUint32(stsz.body + 8);
    const size = new Uint32Array(n); for (let i = 0; i < n; i++) size[i] = fixed || d.getUint32(stsz.body + 12 + i * 4);
    const stco = tb('stco') || tb('co64'), big = stco.type === 'co64', nc = d.getUint32(stco.body + 4), chunk = [];
    for (let i = 0; i < nc; i++) chunk.push(big ? Number(d.getBigUint64(stco.body + 8 + i * 8)) : d.getUint32(stco.body + 8 + i * 4));
    const stsc = tb('stsc'), ns = d.getUint32(stsc.body + 4), runs = [];
    for (let i = 0; i < ns; i++) runs.push([d.getUint32(stsc.body + 8 + i * 12) - 1, d.getUint32(stsc.body + 12 + i * 12)]);
    const off = new Float64Array(n);
    for (let r = 0, s = 0; r < runs.length; r++) {
      const [c0, per] = runs[r], c1 = r + 1 < runs.length ? runs[r + 1][0] : nc;
      for (let c = c0; c < c1 && s < n; c++) { let o = chunk[c]; for (let k = 0; k < per && s < n; k++) { off[s] = o; o += size[s]; s++; } }
    }
    const dts = new Float64Array(n), stts = tb('stts');
    for (let i = 0, s = 0, t = 0, ne = d.getUint32(stts.body + 4); i < ne; i++) { const c = d.getUint32(stts.body + 8 + i * 8), dl = d.getUint32(stts.body + 12 + i * 8); for (let k = 0; k < c && s < n; k++) { dts[s++] = t; t += dl; } }
    const pts = Float64Array.from(dts), ctts = tb('ctts');
    /* lido sempre com sinal: há arquivos na versão 0 com deslocamento negativo (o ffmpeg grava assim) */
    if (ctts) { for (let i = 0, s = 0, ne = d.getUint32(ctts.body + 4); i < ne; i++) { const c = d.getUint32(ctts.body + 8 + i * 8), o = d.getInt32(ctts.body + 12 + i * 8); for (let k = 0; k < c && s < n; k++) pts[s++] += o; } }
    const key = new Uint8Array(n), stss = tb('stss');
    if (stss) for (let i = 0, ne = d.getUint32(stss.body + 4); i < ne; i++) key[d.getUint32(stss.body + 8 + i * 4) - 1] = 1; else key.fill(1);
    /* a lista de edição desloca o começo (o mesmo que o <video> faz) */
    let shift = 0; const elst = path(d, trak, 'edts', 'elst');
    if (elst) {
      const v1 = d.getUint8(elst.body) === 1, ne = d.getUint32(elst.body + 4);
      for (let i = 0, o = elst.body + 8; i < ne; i++, o += v1 ? 20 : 12) { const mt = v1 ? Number(d.getBigInt64(o + 8)) : d.getInt32(o + 4); if (mt >= 0) { shift = mt; break; } }
    }
    for (let i = 0; i < n; i++) pts[i] -= shift;
    /* a ordem de mostrar */
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => pts[a] - pts[b]);
    return { codec, w, h, desc, scale, n, size, off, dts, pts, key, order };
  }
  return null;
}

export class FrameReader {
  /* null: este arquivo não dá (formato, codec ou rotação): fica com o elemento de vídeo */
  static async open(url) {
    if (typeof VideoDecoder === 'undefined') return null;
    try {
      const blob = await fetch(url).then((r) => r.blob()), ix = await index(blob);
      if (!ix) return null;
      const cfg = { codec: ix.codec, codedWidth: ix.w, codedHeight: ix.h, description: ix.desc, optimizeForLatency: false };
      if (!(await VideoDecoder.isConfigSupported(cfg)).supported) return null;
      return new FrameReader(blob, ix, cfg);
    } catch (e) { return null; }
  }
  constructor(blob, ix, cfg) {
    this.blob = blob; this.ix = ix; this.cfg = cfg;
    this.ready = []; this.next = 0; this.err = null; this.cur = null; this.wait = null;
    this.cv = new OffscreenCanvas(ix.w, ix.h);
    this.dec = this.make();
  }
  make() {
    const dec = new VideoDecoder({
      output: (f) => { this.ready.push(f); this.wait?.(); },
      error: (e) => { this.err = e; this.wait?.(); },
    });
    dec.configure(this.cfg); return dec;
  }
  /* o quadro mostrado no tempo t (segundos do arquivo), desenhado num canvas */
  async at(t) {
    const ix = this.ix, T = (t + 0.0005) * ix.scale;
    /* o último quadro (na ordem de mostrar) com tempo <= t */
    let lo = 0, hi = ix.n - 1, k = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (ix.pts[ix.order[m]] <= T) { k = m; lo = m + 1; } else hi = m - 1; }
    const s = ix.order[k], want = Math.round((ix.pts[s] / ix.scale) * 1e6);
    if (this.cur === want) return this.cv;
    /* para trás, ou longe à frente (depois de outro quadro-chave): recomeça do quadro-chave dele */
    let kf = s; while (kf > 0 && !ix.key[kf]) kf--;
    const behind = this.cur !== null && want < this.cur, far = kf > this.next;
    if (this.cur === null || behind || far) {
      for (const f of this.ready) f.close(); this.ready = [];
      try { this.dec.close(); } catch (e) { /* já fechado */ }
      this.dec = this.make(); this.next = kf;
    }
    for (;;) {
      if (this.err) throw this.err;
      /* descarta os que já passaram; achou o certo (ou um depois: o certo não existe) */
      while (this.ready.length && this.ready[0].timestamp < want - 500) this.ready.shift().close();
      const f = this.ready.find((x) => Math.abs(x.timestamp - want) <= 500) || (this.ready[0]?.timestamp > want ? this.ready[0] : null);
      if (f) {
        const x = this.cv.getContext('2d'); x.drawImage(f, 0, 0, this.cv.width, this.cv.height);
        this.cur = want; return this.cv;
      }
      if (this.next < ix.n) {
        const i = this.next++, data = new Uint8Array(await this.blob.slice(ix.off[i], ix.off[i] + ix.size[i]).arrayBuffer());
        this.dec.decode(new EncodedVideoChunk({ type: ix.key[i] ? 'key' : 'delta', timestamp: Math.round((ix.pts[i] / ix.scale) * 1e6), data }));
        /* com quadros B o decodificador segura alguns: só espera quando a fila dele já está cheia */
        if (this.dec.decodeQueueSize > 4) await new Promise((r) => { this.wait = r; setTimeout(r, 50); });
      } else {
        await this.dec.flush().catch((e) => { this.err = e; });
        if (!this.ready.length) { this.cur = want; return this.cv; }   /* fim do arquivo: fica o último */
      }
    }
  }
  close() { for (const f of this.ready) f.close(); this.ready = []; try { this.dec.close(); } catch (e) { /* já fechado */ } }
}
