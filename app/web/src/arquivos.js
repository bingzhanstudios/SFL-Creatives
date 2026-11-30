// arquivos.js — confere cada arquivo antes de abrir (os três softwares usam).
// O tipo vem do conteúdo (os primeiros bytes), não da extensão nem do que o Windows diz: um arquivo renomeado
// ou montado de propósito não chega aos decodificadores. Também há limite de tamanho e, nas imagens, de
// dimensão (uma imagem gigante esgotaria a memória e travaria o computador).
// Quem decodifica de fato é o Chromium, em processos isolados (sandbox); isto é a primeira barreira.
export const LIMITS = {
  image: 300e6,        /* bytes */
  video: 16e9,
  audio: 4e9,
  side: 16384,         /* px no maior lado da imagem */
  pixels: 150e6,       /* px no total */
};
const mb = (n) => `${Math.round(n / 1e6).toLocaleString('pt-BR')} MB`;

/* tipo pelo conteúdo: 'image' | 'video' | 'audio' | 'av' (contêiner que pode ser vídeo ou áudio) | null */
function sniff(b) {
  const s = (i, txt) => [...txt].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (b[0] === 0x89 && s(1, 'PNG')) return 'image';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image';
  if (s(0, 'GIF8') || s(0, 'BM')) return 'image';
  if (s(0, 'RIFF') && s(8, 'WEBP')) return 'image';
  if (s(0, 'RIFF') && s(8, 'WAVE')) return 'audio';
  if (s(0, 'RIFF') && s(8, 'AVI ')) return 'video';
  if (s(4, 'ftyp')) {
    const brand = String.fromCharCode(...b.slice(8, 12));
    if (/^(avif|avis|heic|heix|mif1|msf1)$/.test(brand)) return 'image';
    if (/^(M4A |M4B |M4P )$/.test(brand)) return 'audio';
    return 'av';   /* mp4, mov, m4v, 3gp… */
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'av';   /* webm, mkv */
  if (s(0, 'OggS')) return 'av';
  if (s(0, 'ID3') || s(0, 'fLaC')) return 'audio';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'audio';   /* mp3, aac */
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return 'image';   /* ico */
  return null;
}
/* contêiner que pode ser vídeo ou áudio (mp4, m4a, webm, ogg): tem imagem? O tipo que o sistema informa não basta:
   no Linux, ao arrastar do gerenciador de arquivos, ele vem vazio, e um .m4a com a marca genérica (mp42, isom)
   virava vídeo. O Chromium lê só o cabeçalho; sem imagem (largura 0), é áudio. null: não deu para ler */
function hasPicture(file) {
  return new Promise((ok) => {
    const u = URL.createObjectURL(file), v = document.createElement('video');
    const end = (r) => { clearTimeout(t); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); ok(r); };
    const t = setTimeout(() => end(null), 5000);
    v.preload = 'metadata'; v.muted = true;
    v.onloadedmetadata = () => end(v.videoWidth > 0 && v.videoHeight > 0);
    v.onerror = () => end(null);
    v.src = u;
  });
}
const AUDIO_EXT = /\.(m4a|m4b|aac|mp3|oga|ogg|opus|weba|wav|flac)$/i;
/* dimensões da imagem sem decodificar tudo */
function imageSize(file) {
  return new Promise((ok) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { ok({ w: im.naturalWidth, h: im.naturalHeight }); URL.revokeObjectURL(u); };
    im.onerror = () => { ok(null); URL.revokeObjectURL(u); };
    im.src = u;
  });
}
/* { ok: true, kind } ou { ok: false, reason } — `want` limita aos tipos aceitos por quem chama */
export async function checkFile(file, want = ['image', 'video', 'audio']) {
  if (!file || !file.size) return { ok: false, reason: 'O arquivo está vazio.' };
  const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  let kind = sniff(head);
  const mime = (file.type || '').split('/')[0];
  if (kind === 'av') {
    const pic = typeof document !== 'undefined' ? await hasPicture(file) : null;
    kind = pic === null ? (mime === 'audio' || AUDIO_EXT.test(file.name || '') ? 'audio' : 'video') : pic ? 'video' : 'audio';
  }
  if (!kind) return { ok: false, reason: 'O conteúdo não é de uma imagem, vídeo ou áudio que a gente reconheça.' };
  if (!want.includes(kind)) return { ok: false, kind, reason: `Este arquivo é ${{ image: 'uma imagem', video: 'um vídeo', audio: 'um áudio' }[kind]}, e aqui ele não entra.` };
  if (file.size > LIMITS[kind]) return { ok: false, kind, reason: `O arquivo tem ${mb(file.size)}; aceitamos até ${mb(LIMITS[kind])} para não travar o computador.` };
  if (kind === 'image') {
    const d = await imageSize(file);
    if (!d || !d.w || !d.h) return { ok: false, kind, reason: 'Não conseguimos ler esta imagem: ela parece estar corrompida.' };
    if (Math.max(d.w, d.h) > LIMITS.side || d.w * d.h > LIMITS.pixels) return { ok: false, kind, reason: `A imagem tem ${d.w} × ${d.h} px; aceitamos até ${LIMITS.side} px no maior lado.` };
  }
  return { ok: true, kind };
}
