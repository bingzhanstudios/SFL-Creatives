// zip.js — monta um .zip sem compressão (os arquivos entram como estão: PNG e WAV já vêm prontos). Os pedaços
// ficam como Blob, sem juntar tudo na memória. Limite do ZIP comum: 4 GB e 65 535 arquivos.
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(d) { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export class ZipError extends Error {}

export class Zip {
  constructor() { this.parts = []; this.dir = []; this.off = 0; }
  /* name: caminho dentro do zip; blob: o conteúdo */
  async add(name, blob) {
    const data = new Uint8Array(await blob.arrayBuffer()), crc = crc32(data), nm = new TextEncoder().encode(name);
    if (this.off + 30 + nm.length + data.length > 0xffffffff || this.dir.length >= 0xffff) throw new ZipError('grande demais para um ZIP');
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);   /* nome em UTF-8 */
    h.setUint16(8, 0, true); h.setUint16(12, 33, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    this.parts.push(h.buffer, nm, blob);
    this.dir.push({ nm, crc, size: data.length, off: this.off });
    this.off += 30 + nm.length + data.length;
  }
  blob() {
    const cd = [];
    let len = 0;
    for (const f of this.dir) {
      const h = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x02014b50, true); h.setUint16(4, 20, true); h.setUint16(6, 20, true); h.setUint16(8, 0x0800, true);
      h.setUint16(14, 33, true); h.setUint32(16, f.crc, true); h.setUint32(20, f.size, true); h.setUint32(24, f.size, true); h.setUint16(28, f.nm.length, true); h.setUint32(42, f.off, true);
      cd.push(h.buffer, f.nm); len += 46 + f.nm.length;
    }
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.dir.length, true); e.setUint16(10, this.dir.length, true); e.setUint32(12, len, true); e.setUint32(16, this.off, true);
    return new Blob([...this.parts, ...cd, e.buffer], { type: 'application/zip' });
  }
}
