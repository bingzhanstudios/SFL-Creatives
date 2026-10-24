// png.js — grava a resolução (ppi) dentro do PNG, no bloco pHYs.
// Com isso, programas de impressão e edição abrem o arquivo no tamanho físico certo.
// Função pura: recebe os bytes do PNG e devolve outros bytes.

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* insere (ou troca) o pHYs logo depois do IHDR; o PNG guarda pixels por metro */
export function withPPI(png, ppi) {
  const src = new Uint8Array(png), ppm = Math.round(ppi / 0.0254);
  const chunk = new Uint8Array(21), v = new DataView(chunk.buffer);
  v.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4);   /* "pHYs" */
  v.setUint32(8, ppm); v.setUint32(12, ppm); chunk[16] = 1;      /* 1 = metro */
  v.setUint32(17, crc32(chunk.subarray(4, 17)));
  /* tira um pHYs que já exista */
  const parts = [src.subarray(0, 33)];
  for (let p = 33; p < src.length;) {
    const len = new DataView(src.buffer, src.byteOffset + p).getUint32(0), type = String.fromCharCode(...src.subarray(p + 4, p + 8));
    if (type !== 'pHYs') parts.push(src.subarray(p, p + 12 + len));
    p += 12 + len;
  }
  parts.splice(1, 0, chunk);
  const out = new Uint8Array(parts.reduce((n, a) => n + a.length, 0));
  let o = 0; for (const a of parts) { out.set(a, o); o += a.length; }
  return out;
}
