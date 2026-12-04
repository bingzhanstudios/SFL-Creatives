// render.js: o compositor do Safelayer Cut: desenha um quadro da montagem no tempo t, num canvas do
// tamanho do projeto. Faixas de vídeo de baixo para cima (V1, depois V2 por cima); em cada uma, o clipe do
// tempo t: look do pack (GPU, gl.js) → cor (filtros do canvas) → transformação e opacidade (com fades e
// transições). Dissolver: o clipe anterior continua (com a sobra da mídia) enquanto o novo aparece por cima.
// Quadros-chave: o clipe é desenhado com os valores do tempo t (at). Títulos e geradores viram uma imagem do
// tamanho do quadro (gen), guardada enquanto nada muda; a animação do título entra por cima.
import { Gpu, PASS, gradeOn } from '../gl.js';
import { clipAt, clipEnd, prevTouching, at, smoothPath, TRANS_IN, TRANS_DIRS } from './projeto.js';

/* contorno das formas da íris, centrado em (cx, cy), do tamanho r */
function shapePath(g, shape, cx, cy, r) {
  const poly = (pts) => { pts.forEach(([a, b], i) => (i ? g.lineTo(cx + a * r, cy + b * r) : g.moveTo(cx + a * r, cy + b * r))); g.closePath(); };
  if (shape === 'quadrado') g.rect(cx - r, cy - r, r * 2, r * 2);
  else if (shape === 'losango') poly([[0, -1.4], [1.4, 0], [0, 1.4], [-1.4, 0]]);
  else if (shape === 'triangulo') poly([[0, -1.6], [1.5, 1.05], [-1.5, 1.05]]);
  else if (shape === 'cruz') { const a = 0.42; poly([[-a, -1.3], [a, -1.3], [a, -a], [1.3, -a], [1.3, a], [a, a], [a, 1.3], [-a, 1.3], [-a, a], [-1.3, a], [-1.3, -a], [-a, -a]]); }
  else if (shape === 'hexagono') poly([...Array(6)].map((_, i) => [Math.cos(i * Math.PI / 3) * 1.15, Math.sin(i * Math.PI / 3) * 1.15]));
  else if (shape === 'estrela') poly([...Array(10)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? 0.62 : 1.5; return [Math.cos(a) * k, Math.sin(a) * k]; }));
  else if (shape === 'coracao') { g.moveTo(cx, cy + 1.25 * r); g.bezierCurveTo(cx - 1.9 * r, cy + 0.1 * r, cx - 1.1 * r, cy - 1.45 * r, cx, cy - 0.55 * r); g.bezierCurveTo(cx + 1.1 * r, cy - 1.45 * r, cx + 1.9 * r, cy + 0.1 * r, cx, cy + 1.25 * r); g.closePath(); }
  else g.arc(cx, cy, r, 0, Math.PI * 2);
}
/* número pseudoaleatório estável (tremor e glitch repetem igual a cada vez que tocam) */
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
import { EFFECTS, settings } from './efeitos.js';
import { Keyer } from './chave.js';
import { Tremor } from './tremor.js';
/* modos de mesclagem do clipe com as faixas de baixo (os nomes do Photoshop e do Premiere) */
export const BLEND = { normal: 'source-over', multiplicar: 'multiply', tela: 'screen', sobrepor: 'overlay', luzsuave: 'soft-light', luzforte: 'hard-light', clarear: 'lighten', escurecer: 'darken', somar: 'lighter', diferenca: 'difference', cor: 'color', luminosidade: 'luminosity' };

export class Compositor {
  /* alpha: o fundo fica transparente onde não há nada nas faixas (a sequência PNG com transparência) */
  constructor(canvas, { alpha = false } = {}) {
    this.alpha = alpha; this.cv = canvas; this.x = canvas.getContext('2d', { alpha });
    this.fxCv = new OffscreenCanvas(16, 16);
    try { this.gpu = new Gpu(this.fxCv); } catch (e) { this.gpu = null; }   /* sem WebGL2: só cor e transformação */
  }

  /* p: projeto; t: segundos; src(clip): vídeo, imagem ou null se não estiver pronto; now: tempo do relógio (animações) */
  draw(p, t, src, now = 0) {
    const { x, cv } = this;
    if (cv.width !== p.w || cv.height !== p.h) { cv.width = p.w; cv.height = p.h; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none';
    if (this.alpha) x.clearRect(0, 0, p.w, p.h); else { x.fillStyle = '#000'; x.fillRect(0, 0, p.w, p.h); }
    const video = p.tracks.filter((tr) => tr.kind === 'video' && !tr.hidden).reverse();   /* a de baixo primeiro, as de cima por cima */
    for (const tr of video) {
      const c = clipAt(p, tr.id, t);
      if (!c || c.off) continue;   /* clipe desativado não aparece */
      const k = t - c.start, d = clipEnd(c) - c.start;
      const e = { ...at(c, t) };
      if (c.jit > 0 && c.kind !== 'title') {   /* tremido do clipe (o do texto é outro, no Texto): o quadro pula de lugar a cada passo */
        const j = c.jit / 100, n = Math.floor(k * (c.jitFps || 12)) + c.start * 13.7;
        e.x += (hash(n * 7.3 + 1) - 0.5) * 3 * j; e.y += (hash(n * 3.1 + 2) - 0.5) * 3 * j;
        e.rot += (hash(n * 5.7 + 3) - 0.5) * 5 * j; e.scale *= 1 + 0.05 * j;
      }
      let a = e.opacity;
      if (c.kind === 'title') a *= this.anim(e, k, d);
      let off = null, white = 0, post = null;
      if (c.trans.in !== 'nenhuma' && k < c.trans.inDur) {
        const q = k / c.trans.inDur, sq = q * q * (3 - 2 * q), kind = c.trans.in, def = TRANS_IN[kind] || {};
        const mid = 1 - Math.abs(2 * q - 1);   /* 0 nas pontas, 1 no meio da transição */
        const [vx, vy] = TRANS_DIRS[c.trans.dir] || TRANS_DIRS.esquerda;
        const prev = def.two ? prevTouching(p, c) : null;
        if (prev) {   /* o clipe anterior continua por baixo (com a sobra da mídia) */
          const pe = at(prev, t); let po = null, pa = pe.opacity;
          if (kind === 'empurrar') po = { dx: -vx * sq, dy: -vy * sq };   /* sai empurrado para o outro lado */
          else if (kind === 'zoom') { po = { s: 1 + sq * 0.6 }; pa *= 1 - q; }
          else if (kind === 'zoomrapido') { po = { s: 1 + sq * 1.4, blur: mid * 18 }; pa *= 1 - sq; }
          else if (kind === 'desfoque') po = { blur: sq * 24 };
          else if (kind === 'giro') { po = { s: 1 + sq * 0.5, blur: sq * 12 }; pa *= 1 - sq * 0.6; }   /* afasta desfocado (girar deixava o fundo preto) */
          else if (kind === 'chicote') po = { dx: -vx * sq, dy: -vy * sq, blur: mid * 30 };
          else if (kind === 'zoomgiro') { po = { s: 1 + sq * 0.8, rot: sq * 30, blur: mid * 10 }; pa *= 1 - sq; }
          else if (kind === 'tremor') { const amp = mid * 0.05; po = { dx: (hash(k * 61) - 0.5) * amp, dy: (hash(k * 97) - 0.5) * amp }; }
          else if (kind === 'clarao' && q >= 0.5) pa = 0;
          this.clip(pe, this.srcOf(prev, p, t, src), p, pa, now, t, po);
        }
        if (kind === 'dissolver' || kind === 'preto' || kind === 'mosaico' || (def.two && !prev)) a *= q;
        else if (kind === 'branco') white = 1 - q;
        else if (kind === 'clarao') { white = mid; if (q < 0.5) a = 0; }   /* troca no meio, escondida pelo flash */
        else if (kind === 'desfoque') { off = { blur: (1 - sq) * 24 }; a *= sq; }
        else if (kind === 'empurrar' || kind === 'deslizar') off = { dx: vx * (1 - sq), dy: vy * (1 - sq) };
        else if (kind === 'zoom') { off = { s: 1.35 - 0.35 * sq }; a *= q; }
        else if (kind === 'zoomrapido') { off = { s: 0.4 + 0.6 * sq, blur: mid * 18 }; a *= sq; }
        else if (kind === 'giro') { off = { rot: (sq - 1) * 180, s: 0.3 + 0.7 * sq }; a *= Math.min(1, sq * 2); }
        else if (kind === 'chicote') off = { dx: vx * (1 - sq), dy: vy * (1 - sq), blur: mid * 30 };
        else if (kind === 'zoomgiro') { off = { s: 1 + (1 - sq) * 0.9, rot: (sq - 1) * 30, blur: mid * 10 }; a *= sq; }   /* grande o bastante para cobrir o quadro girado (sem canto preto) */
        else if (kind === 'vazamento') a *= q;
        else if (kind === 'barras') off = { mask: (g) => { const n = 10, w = p.w / n; for (let i = 0; i < n; i++) g.rect(i * w, 0, w * sq + 0.5, p.h); } };
        else if (kind === 'onda') off = { mask: (g) => {   /* a borda: uma senoide que atravessa da esquerda para a direita */
          const e = sq * p.w * 1.24 - p.w * 0.12, amp = p.w * 0.05;
          g.moveTo(0, 0); for (let y = 0; y <= p.h; y += p.h / 24) g.lineTo(e + Math.sin(y / p.h * Math.PI * 4 + q * 6) * amp, y); g.lineTo(0, p.h); g.closePath();
        } };
        else if (kind === 'cantos') off = { mask: (g) => { const w = p.w / 2 * sq, h = p.h / 2 * sq; g.rect(0, 0, w, h); g.rect(p.w - w, 0, w, h); g.rect(0, p.h - h, w, h); g.rect(p.w - w, p.h - h, w, h); } };
        else if (kind === 'quadrados' || kind === 'pontos') off = { mask: (g) => {   /* cada célula vira quando o sorteio dela passa */
          const nx = kind === 'pontos' ? 96 : 16, ny = kind === 'pontos' ? 54 : 9, w = p.w / nx, h = p.h / ny;
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (hash(i * 7.13 + j * 91.7 + 3.1) < sq) g.rect(i * w, j * h, w + 0.5, h + 0.5);
        } };
        else if (kind === 'tremor') { const amp = mid * 0.05; off = { dx: (hash(k * 71) - 0.5) * amp, dy: (hash(k * 83) - 0.5) * amp }; a *= sq; }
        else if (kind === 'cortina') off = { mask: (g) => {   /* a imagem nova cresce a partir do lado de onde vem */
          const w = p.w * (vx ? sq : 1), h = p.h * (vy ? sq : 1);
          g.rect(vx > 0 ? p.w - w : 0, vy > 0 ? p.h - h : 0, w, h);
        } };
        else if (kind === 'diagonal') off = { mask: (g) => { const s = sq * (p.w + p.h) * 1.02; g.moveTo(0, 0); g.lineTo(s, 0); g.lineTo(0, s); g.closePath(); } };
        else if (kind === 'porta') off = { mask: (g) => { const w = p.w * sq; g.rect((p.w - w) / 2, 0, w, p.h); } };
        else if (kind === 'faixas') off = { mask: (g) => { const n = 8, h = p.h / n, w = p.w * sq; for (let i = 0; i < n; i++) g.rect(i % 2 ? p.w - w : 0, i * h, w, h + 0.5); } };
        else if (kind === 'persiana') off = { mask: (g) => { const n = 10, h = p.h / n; for (let i = 0; i < n; i++) g.rect(0, i * h, p.w, h * sq + 0.5); } };
        else if (kind === 'relogio') off = { mask: (g) => { const cx = p.w / 2, cy = p.h / 2, r = Math.hypot(p.w, p.h); g.moveTo(cx, cy); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + sq * Math.PI * 2); g.closePath(); } };
        else if (kind === 'iris') off = { mask: (g) => shapePath(g, c.trans.shape || 'circulo', p.w / 2, p.h / 2, Math.hypot(p.w, p.h) / 2 * sq) };
        if (kind === 'mosaico') post = { pixel: 1 + Math.round(mid * 46) };
        if (kind === 'glitch') { post = { glitch: mid, seed: Math.floor(k * 24) }; if (q < 0.5) a = 0; }   /* troca no meio, escondida pela falha */
      }
      if (c.trans.fadeOut > 0 && d - k < c.trans.fadeOut) a *= Math.max(0, (d - k) / c.trans.fadeOut);
      this.clip(e, this.srcOf(c, p, t, src), p, a, now, t, off);
      if (white > 0) { x.save(); x.globalAlpha = white; x.fillStyle = '#fff'; x.fillRect(0, 0, p.w, p.h); x.restore(); }   /* do branco / clarão */
      if (c.trans.in === 'vazamento' && k < c.trans.inDur) {   /* vazamento de luz: um clarão quente que atravessa o quadro */
        const q = k / c.trans.inDur, m = 1 - Math.abs(2 * q - 1), cx = p.w * (0.1 + 0.8 * q), cy = p.h * (0.3 + 0.2 * Math.sin(q * 3));
        const gr = x.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(p.w, p.h) * 0.6);
        gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.35, 'rgba(255,150,60,0.75)'); gr.addColorStop(1, 'rgba(255,60,20,0)');
        x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = m * 0.9; x.fillStyle = gr; x.fillRect(0, 0, p.w, p.h); x.restore();
      }
      if (post) this.post(p, post);
    }
  }

  /* efeitos de transição que mexem no quadro já montado: mosaico (quadradinhos) e glitch (faixas deslocadas,
     cor separada) */
  post(p, o) {
    const { x, cv } = this;
    this.tmp ??= new OffscreenCanvas(1, 1);
    const tmp = this.tmp;
    if (o.pixel > 1) {
      const w = Math.max(1, Math.round(p.w / o.pixel)), h = Math.max(1, Math.round(p.h / o.pixel));
      tmp.width = w; tmp.height = h;
      const tx = tmp.getContext('2d'); tx.imageSmoothingEnabled = true; tx.drawImage(cv, 0, 0, w, h);
      x.save(); x.imageSmoothingEnabled = false; x.drawImage(tmp, 0, 0, p.w, p.h); x.restore();
    }
    if (o.glitch > 0.02) {
      /* canvas próprio, do mesmo tipo do quadro (os dois na placa de vídeo): misturar um canvas na CPU com o quadro na
         placa obriga a imagem a ir e voltar a cada faixa e trava a reprodução (medido: 12 ms, picos de 44 ms, contra 0,1 ms).
         Só muda de tamanho quando o quadro muda: realocar um canvas 4K a cada quadro também pesava */
      this.gl1 ??= new OffscreenCanvas(1, 1);
      const g1 = this.gl1;
      if (g1.width !== p.w || g1.height !== p.h) { g1.width = p.w; g1.height = p.h; }
      const c1 = g1.getContext('2d'); c1.globalCompositeOperation = 'copy'; c1.drawImage(cv, 0, 0);
      const n = 14, amp = o.glitch * p.w * 0.12, bands = [];
      x.save();
      for (let i = 0; i < n; i++) {   /* deslocamento inteiro: fracionado obriga a suavizar e custa o dobro */
        const y = Math.floor(hash(o.seed * 31 + i) * p.h), h = Math.ceil((0.02 + hash(o.seed * 17 + i * 3) * 0.08) * p.h), dx = Math.round((hash(o.seed * 7 + i * 13) - 0.5) * 2 * amp);
        x.drawImage(g1, 0, y, p.w, h, dx, y, p.w, h); bands.push([y, h, dx]);
      }
      /* cor separada: a faixa repetida mais adiante, clareando, e um véu vermelho por cima (sem filter, que é caro) */
      const off = Math.round(amp * 0.25);
      x.globalCompositeOperation = 'lighter';
      for (const [y, h, dx] of bands) {
        x.globalAlpha = 0.18 * o.glitch; x.drawImage(g1, 0, y, p.w, h, dx + off, y, p.w, h);
        x.globalAlpha = 0.22 * o.glitch; x.fillStyle = '#ff2a3c'; x.fillRect(dx + off, y, p.w, h);
      }
      x.restore();
    }
  }

  srcOf(c, p, t, src) {
    if (c.kind === 'title' || c.kind === 'solid') return this.gen(c, p, t);
    const s = src(c, t);
    if (!(c.jit > 0) || !s || c.kind !== 'video') return s;
    /* tremido: o vídeo segura o quadro no mesmo ritmo do pulo, o jeito quadro a quadro do desenho animado */
    const step = Math.floor((t - c.start) * (c.jitFps || 12)), sw = s.videoWidth || s.width, sh = s.videoHeight || s.height;
    if (!sw || !sh) return s;
    this.holdCache ??= new Map();
    let h = this.holdCache.get(c.id);
    if (!h) { h = { step: -1, cv: document.createElement('canvas') }; this.holdCache.set(c.id, h); }
    if (h.step !== step || h.cv.width !== sw || h.cv.height !== sh) {
      if (h.cv.width !== sw || h.cv.height !== sh) { h.cv.width = sw; h.cv.height = sh; }
      h.cv.getContext('2d').drawImage(s, 0, 0, sw, sh); h.step = step;
    }
    return h.cv;
  }

  /* animação de entrada e saída do título: devolve a opacidade e mexe em posição/escala da cópia */
  anim(e, k, d) {
    const an = e.title.anim, inn = Math.min(0.6, d / 3), u = Math.min(1, k / inn), o = Math.min(1, (d - k) / inn);
    const s = (x) => x * x * (3 - 2 * x);
    if (an === 'nenhuma' || an === 'digitar' || an === 'karaoke') return 1;
    if (an === 'subir') e.y += (1 - s(u)) * 6;
    if (an === 'zoom') e.scale *= 0.85 + 0.15 * s(u);
    return s(Math.min(u, o));
  }
  /* título (texto) e gerador (cor, degradê) desenhados num canvas do tamanho do quadro; o texto com tremor passa pelo
     wiggle, que distorce o contorno com um ruído que muda no ritmo escolhido */
  gen(c, p, t) {
    /* a hierarquia dos efeitos do texto (tremor.js): o texto, o efeito principal (forma) e os extras por cima */
    let base = this.genBase(c, p, t);
    if (c.kind !== 'title') return base;
    if (c.title.shape === 'olho' && (c.title.shapeAmt ?? 60) > 0) base = this.shapeOf(c, base);
    return c.title.wig > 0 ? this.wiggle(c, base, p, t) : base;
  }
  /* efeito principal: olho de peixe no bloco do texto, centrado na caixa dele. Guardado até o texto mudar */
  shapeOf(c, base) {
    const amt = c.title.shapeAmt ?? 60, key = `${base.key}|olho|${amt}`;
    this.shapeCache ??= new Map();
    let out = this.shapeCache.get(c.id);
    if (out && out.key === key) return out;
    if (this.tremor === false) return base;   /* sem WebGL2: o texto sai sem a forma */
    try {
      this.tremor ??= new Tremor();
      const b = base.box || { x: 0, y: 0, w: base.width, h: base.height };
      const gl = this.tremor.lens(base, b.x + b.w / 2, b.y + b.h / 2, Math.hypot(b.w, b.h) / 2 * 1.02, amt / 100 * 0.65);
      if (!out || out.width !== base.width || out.height !== base.height) { out = new OffscreenCanvas(base.width, base.height); this.shapeCache.set(c.id, out); }
      const g = out.getContext('2d'); g.clearRect(0, 0, out.width, out.height); g.drawImage(gl, 0, 0);
      out.key = key; out.box = base.box;
      return out;
    } catch (e) { this.tremor = false; return base; }
  }
  /* tremor (wiggle/jitter): como o Turbulent Displace com posterizeTime do After Effects. Um campo de ruído suave
     (grade de pontos com deslocamento aleatório, interpolada) empurra cada pixel do texto; o campo é sorteado de novo
     wigFps vezes por segundo, então o contorno "ferve" em passos, como desenho feito à mão. Só a área do texto é
     refeita, e cada passo fica guardado até o próximo */
  wiggle(c, base, p, t) {
    const tt = c.title, fps = tt.wigFps || 12, step = Math.floor(Math.max(0, t - c.start) * fps);
    const key = `${base.key}|${tt.wig}|${fps}|${step}`;
    this.wigCache ??= new Map();
    let out = this.wigCache.get(c.id);
    if (out && out.key === key) return out;
    const W = base.width, H = base.height, size = tt.size / 100 * p.h, amp = tt.wig / 100 * size * 0.07;
    const b = base.box || { x: 0, y: 0, w: W, h: H }, m = Math.ceil(amp * 2 + size * 0.15);
    const x0 = Math.max(0, Math.floor(b.x - m)), y0 = Math.max(0, Math.floor(b.y - m)), x1 = Math.min(W, Math.ceil(b.x + b.w + m)), y1 = Math.min(H, Math.ceil(b.y + b.h + m));
    if (!out || out.width !== W || out.height !== H) { out = new OffscreenCanvas(W, H); this.wigCache.set(c.id, out); }
    out.key = key; out.box = base.box;
    /* na placa de vídeo (tremor.js); sem WebGL2, cai no cálculo abaixo, na CPU */
    if (this.tremor !== false) try {
      this.tremor ??= new Tremor();
      const id = c.id.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7);
      const gl = this.tremor.render(base, W, H, Math.max(6, size * 0.22), amp, (id + step * 1.618) % 1000);
      const g2 = out.getContext('2d'); g2.clearRect(0, 0, W, H); g2.drawImage(gl, 0, 0);
      return out;
    } catch (e) { this.tremor = false; }
    const g = out.getContext('2d'); g.clearRect(0, 0, W, H);
    const bw = x1 - x0, bh = y1 - y0; if (bw <= 0 || bh <= 0) return out;
    const src = base.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, bw, bh).data, img = g.createImageData(bw, bh), dst = img.data;
    /* o ruído: uma grade com células do tamanho de um pedaço de letra; cada ponto ganha um deslocamento sorteado pelo passo */
    const cell = Math.max(6, size * 0.22), gw = Math.ceil(bw / cell) + 2, gh = Math.ceil(bh / cell) + 2, gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
    let seed = (step * 2654435761 + c.id.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
    for (let i = 0; i < gx.length; i++) { gx[i] = rnd() * amp; gy[i] = rnd() * amp; }
    for (let y = 0; y < bh; y++) {
      const fy = y / cell, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < bw; x++) {
        const fx = x / cell, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx), k = iy * gw + ix;
        const dx = (gx[k] * (1 - sx) + gx[k + 1] * sx) * (1 - sy) + (gx[k + gw] * (1 - sx) + gx[k + gw + 1] * sx) * sy;
        const dy = (gy[k] * (1 - sx) + gy[k + 1] * sx) * (1 - sy) + (gy[k + gw] * (1 - sx) + gy[k + gw + 1] * sx) * sy;
        /* a mistura dos 4 pixels vizinhos (bilinear): a borda sai lisa, sem serrilhado */
        const px = x + dx, py = y + dy, ax = Math.floor(px), ay = Math.floor(py);
        if (ax < 0 || ay < 0 || ax + 1 >= bw || ay + 1 >= bh) continue;
        const fx2 = px - ax, fy2 = py - ay, i00 = (ay * bw + ax) * 4, i10 = i00 + 4, i01 = i00 + bw * 4, i11 = i01 + 4, di = (y * bw + x) * 4;
        const w00 = (1 - fx2) * (1 - fy2), w10 = fx2 * (1 - fy2), w01 = (1 - fx2) * fy2, w11 = fx2 * fy2;
        for (let ch = 0; ch < 4; ch++) dst[di + ch] = src[i00 + ch] * w00 + src[i10 + ch] * w10 + src[i01 + ch] * w01 + src[i11 + ch] * w11;
      }
    }
    g.putImageData(img, x0, y0);
    return out;
  }
  genBase(c, p, t) {
    let chars = Infinity;
    if (c.kind === 'title' && c.title.anim === 'digitar') {   /* máquina de escrever: as letras chegam na primeira parte do clipe */
      const k = t - c.start, span = Math.min(2.5, (clipEnd(c) - c.start) * 0.6);
      chars = Math.floor(c.title.text.length * Math.min(1, k / span));
    }
    /* karaokê: as palavras acendem em ordem ao longo do clipe (o tempo de cada uma pelo tamanho dela, como a fala) */
    let lit = -1;
    if (c.kind === 'title' && c.title.anim === 'karaoke') {
      const words = c.title.text.split(/\s+/).filter(Boolean), tot = words.reduce((a, w) => a + w.length + 1, 0), k = (t - c.start) / Math.max(0.2, (clipEnd(c) - c.start) * 0.92);
      let acc = 0; lit = 0; for (const w of words) { acc += w.length + 1; if (acc / tot <= k + 1e-6) lit++; else break; }
      if (k > 0) lit = Math.max(lit, 1);
    }
    const key = JSON.stringify([c.kind, c.title || c.solid, p.w, p.h, chars, lit]);
    this.genCache ??= new Map();
    let cv = this.genCache.get(c.id);
    if (cv && cv.key === key) return cv;
    cv = new OffscreenCanvas(p.w, p.h); cv.key = key; this.genCache.set(c.id, cv);
    const x = cv.getContext('2d');
    if (c.kind === 'solid') {
      const s = c.solid;
      if (s.grad) {
        const a = (s.angle - 90) * Math.PI / 180, r = Math.hypot(p.w, p.h) / 2, cx = p.w / 2, cy = p.h / 2;
        const g = x.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        g.addColorStop(0, s.color); g.addColorStop(1, s.color2); x.fillStyle = g;
      } else x.fillStyle = s.color;
      x.fillRect(0, 0, p.w, p.h);
      return cv;
    }
    const tt = c.title, size = tt.size / 100 * p.h;
    const text = tt.upper ? tt.text.toLocaleUpperCase('pt-BR') : tt.text;
    x.font = `${tt.italic ? 'italic ' : ''}${tt.weight} ${size}px "${tt.font}", Inter, sans-serif`; x.textBaseline = 'middle';
    x.letterSpacing = `${(tt.spacing || 0) / 100 * size}px`;
    x.textAlign = tt.align === 'esquerda' ? 'left' : tt.align === 'direita' ? 'right' : 'center';
    /* largura fixa, como no Figma: o texto quebra dentro da largura escolhida (wrap, % do quadro) e a altura acompanha.
       Quebra nos espaços; palavra maior que a largura (ou texto sem espaços, como chinês e japonês) quebra por letra.
       Nunca passa do quadro: o título é desenhado num canvas do tamanho dele, e o que passava da borda sumia */
    const maxW = Math.min(p.w, Math.max(size, (tt.wrap ?? 86) / 100 * p.w)), all = [], gap = [];
    const fits = (s) => x.measureText(s).width <= maxW;
    for (const para of text.split('\n')) {
      let cur = '';
      for (const word of para.split(' ')) {
        const t = cur ? `${cur} ${word}` : word;
        if (fits(t)) { cur = t; continue; }
        if (cur) { all.push(cur); gap.push(1); cur = ''; }
        if (fits(word)) { cur = word; continue; }
        for (const ch of word) {   /* por letra (os pares de UTF-16, como emoji, ficam juntos) */
          if (cur && !fits(cur + ch)) { all.push(cur); gap.push(0); cur = ch; } else cur += ch;
        }
      }
      all.push(cur); gap.push(1);
    }
    /* digitando: as letras aparecem em ordem pelas linhas já quebradas (o texto não pula de linha no meio) */
    const lines = []; let left = chars;
    all.forEach((l, i) => { if (left <= 0) return; lines.push(l.slice(0, left)); left -= l.length + gap[i]; });
    const lh = size * (tt.line || 1.18), total = lh * all.length;
    /* texto mais alto que o quadro (caixa estreita, letra grande): o canvas cresce na altura, para nada ser cortado em cima
       e embaixo. Redimensionar zera o contexto, então a fonte é posta de novo */
    const H2 = Math.max(p.h, 2 * Math.ceil((total + size * 1.6 + (tt.glow || 0) / 100 * size * 1.8 + (tt.stroke || 0) / 100 * size) / 2));
    if (cv.height !== H2) {
      cv.height = H2;
      x.font = `${tt.italic ? 'italic ' : ''}${tt.weight} ${size}px "${tt.font}", Inter, sans-serif`; x.textBaseline = 'middle';
      x.letterSpacing = `${(tt.spacing || 0) / 100 * size}px`;
      x.textAlign = tt.align === 'esquerda' ? 'left' : tt.align === 'direita' ? 'right' : 'center';
    }
    const cy = H2 / 2, ax = tt.align === 'esquerda' ? p.w / 2 - maxW / 2 : tt.align === 'direita' ? p.w / 2 + maxW / 2 : p.w / 2;
    /* área do texto inteiro (a caixa de manipulação na tela usa), mesmo durante a animação de digitar */
    const wmax = Math.max(1, ...all.map((l) => x.measureText(l).width)), pad = (tt.box ? (tt.boxPad ?? 45) / 100 : 0.08) * size;
    const bx = tt.align === 'esquerda' ? ax - pad : tt.align === 'direita' ? ax - wmax - pad : ax - wmax / 2 - pad, by = cy - total / 2 - pad * 0.6;
    /* a caixa de manipulação na tela tem a largura escolhida (as alças dos lados mudam ela); o fundo colorido abraça o texto */
    cv.box = { x: p.w / 2 - maxW / 2 - pad, y: by, w: maxW + pad * 2, h: total + pad * 1.2 };
    if (tt.box && text.trim()) {   /* caixa atrás do texto */
      x.fillStyle = tt.boxColor; x.beginPath(); x.roundRect(bx, by, wmax + pad * 2, total + pad * 1.2, (tt.boxRad ?? 18) / 100 * size); x.fill();
    }
    let wi = 0;   /* karaokê: o número da palavra, contando pelas linhas */
    lines.forEach((l, i) => {
      const y = cy - total / 2 + lh * (i + 0.5);
      if (tt.shadow) { x.shadowColor = tt.shadowColor; x.shadowBlur = (tt.shadowBlur ?? 30) / 100 * size; x.shadowOffsetY = size * 0.06; }
      if (lit < 0) {
        if (tt.glow > 0) {   /* brilho: a própria letra, borrada em volta, duas vezes (o halo e o miolo) */
          x.save(); x.shadowOffsetX = 0; x.shadowOffsetY = 0; x.shadowColor = tt.color; x.fillStyle = tt.color;
          x.shadowBlur = tt.glow / 100 * size * 0.9; x.globalAlpha = 0.85; x.fillText(l, ax, y);
          x.shadowBlur = tt.glow / 100 * size * 0.3; x.globalAlpha = 0.9; x.fillText(l, ax, y); x.restore();
        }
        if (tt.stroke > 0) { x.lineJoin = 'round'; x.lineWidth = tt.stroke / 100 * size; x.strokeStyle = tt.strokeColor; x.strokeText(l, ax, y); }
        x.fillStyle = tt.color; x.fillText(l, ax, y);
      } else {   /* cada palavra na sua cor: as já faladas na cor do destaque */
        const ws = l.split(' '), sp = x.measureText(' ').width, lw = x.measureText(l).width;
        let px = tt.align === 'esquerda' ? ax : tt.align === 'direita' ? ax - lw : ax - lw / 2; const al = x.textAlign; x.textAlign = 'left';
        for (const w of ws) {
          if (w) {
            if (tt.stroke > 0) { x.lineJoin = 'round'; x.lineWidth = tt.stroke / 100 * size; x.strokeStyle = tt.strokeColor; x.strokeText(w, px, y); }
            x.fillStyle = wi < lit ? (tt.kColor || '#c6ff00') : tt.color; x.fillText(w, px, y); wi++;
          }
          px += x.measureText(w).width + sp;
        }
        x.textAlign = al;
      }
      x.shadowColor = 'transparent';
    });
    return cv;
  }

  /* um clipe: look, cor, encaixe (encaixar: cabe inteiro; preencher: cobre o quadro; esticar), movimento de foto,
     escala/posição/rotação e opacidade. off (transições): dx/dy em quadros inteiros, s = escala a mais, mask =
     recorte em coordenadas do quadro */
  clip(c, s, p, alpha, now, t, off = null) {
    if (!s || alpha <= 0.001) return;
    const sw = s.videoWidth || s.width, sh = s.videoHeight || s.height;
    if (!sw || !sh) return;
    if (c.cut?.on && this.cutOf) {   /* Remover fundo (IA): a máscara analisada daquele instante da mídia */
      const m = this.cutOf(c, t);
      if (m) try { this.keyer ??= new Keyer(); s = this.keyer.matte(s, sw, sh, m, c.cut); } catch (e) { /* sem WebGL2 */ }
    } else if (c.key?.on && c.kind !== 'title') {   /* fundo verde: tira o fundo da fonte antes do efeito e da cor (chave.js) */
      try { this.keyer ??= new Keyer(); s = this.keyer.render(s, sw, sh, c.key); } catch (e) { /* sem WebGL2: segue sem tirar o fundo */ }
    }
    const frame = this.look(c, s, sw, sh, now);
    const { x } = this, mode = c.kind === 'title' ? 'preencher' : c.fit || 'encaixar';   /* o título tem a largura do quadro (e às vezes mais altura): preencher dá escala 1 */
    /* movimento (ken burns): u vai de 0 a 1 ao longo do clipe */
    const u = Math.max(0, Math.min(1, (t - c.start) / Math.max(1e-3, clipEnd(c) - c.start)));
    const kb = { aproximar: [1 + 0.18 * u, 0], afastar: [1.18 - 0.18 * u, 0], panoramica: [1.15, (u - 0.5) * 0.12] }[c.move] || [1, 0];
    const os = off?.s ?? 1;   /* transições: escala, giro e desfoque a mais */
    let fx = (mode === 'preencher' ? Math.max(p.w / sw, p.h / sh) : Math.min(p.w / sw, p.h / sh)) * c.scale * kb[0] * os, fy = fx;
    if (mode === 'esticar') { fx = p.w / sw * c.scale * kb[0] * os; fy = p.h / sh * c.scale * kb[0] * os; }
    x.save();
    if (off?.mask) { x.beginPath(); off.mask(x); x.clip(); }
    x.globalAlpha = Math.min(1, alpha);
    if (c.blend && BLEND[c.blend]) x.globalCompositeOperation = BLEND[c.blend];   /* modo de mesclagem com o que está embaixo */
    const { b, c: ct, s: sat, h } = c.kind === 'title' ? { b: 0, c: 0, s: 0, h: 0 } : c.color;
    const f = (b || ct || sat || h ? `brightness(${1 + b / 100}) contrast(${1 + ct / 100}) saturate(${1 + sat / 100}) hue-rotate(${h}deg)` : '') + (off?.blur > 0.3 ? ` blur(${off.blur * p.h / 1080}px)` : '');
    if (f) x.filter = f.trim();
    x.translate(p.w / 2 + (c.x / 100 + kb[1] + (off?.dx || 0)) * p.w, p.h / 2 + (c.y / 100 + (off?.dy || 0)) * p.h);
    if (c.rot || off?.rot) x.rotate((c.rot + (off?.rot || 0)) * Math.PI / 180);
    /* recorte (como no Figma): só a parte escolhida aparece, no mesmo lugar; a imagem não se mexe. Cortando, aparece inteira */
    const cr = c.crop && this.cropEdit !== c.id && ((c.crop.shape && c.crop.shape !== 'ret') || c.crop.l || c.crop.t || c.crop.r || c.crop.b) ? c.crop : null;
    if (cr) {
      const fw = frame.videoWidth || frame.width, fh = frame.videoHeight || frame.height, kw = 1 - cr.l - cr.r, kh = 1 - cr.t - cr.b;
      const X = (u) => -sw * fx / 2 + u * sw * fx, Y = (v) => -sh * fy / 2 + v * sh * fy;   /* fração da imagem → quadro */
      /* elipse e laço: só o que fica dentro do contorno aparece (o resto some, como um recorte de colagem) */
      if (cr.shape === 'elipse') { x.beginPath(); x.ellipse(X(cr.l + kw / 2), Y(cr.t + kh / 2), kw * sw * fx / 2, kh * sh * fy / 2, 0, 0, Math.PI * 2); x.clip(); }
      else if (cr.shape === 'laco' && cr.path?.length > 2) { x.beginPath(); x.moveTo(X(cr.path[0][0]), Y(cr.path[0][1])); for (const [a, b, q] of smoothPath(cr.path)) x.bezierCurveTo(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), X(q[0]), Y(q[1])); x.closePath(); x.clip(); }
      if (cr.shape === 'laco') x.drawImage(frame, X(0), Y(0), sw * fx, sh * fy);   /* o contorno (curva) recorta: pode passar um pouco das bordas */
      else x.drawImage(frame, cr.l * fw, cr.t * fh, kw * fw, kh * fh, X(cr.l), Y(cr.t), kw * sw * fx, kh * sh * fy);
    } else x.drawImage(frame, -sw * fx / 2, -sh * fy / 2, sw * fx, sh * fy);
    x.restore();
  }

  /* prepara os shaders dos efeitos usados no projeto (ver Gpu.warm) */
  warm(clips) { if (this.gpu) this.gpu.warm([...new Set(clips.map((c) => c.fx && EFFECTS[c.fx.id]?.frag).filter(Boolean))]); }

  /* efeito do clipe: o shader desenha o quadro num canvas à parte (o tubo e o crt pedem pelo menos 1280 px) */
  look(c, s, sw, sh, now) {
    if (c.kind === 'title') return s;   /* texto não passa pelos efeitos de vídeo */
    const ef = c.fx && EFFECTS[c.fx.id], post = c.post, hasGrade = gradeOn(c.grade), lutData = post?.lut?.id && post.lut.mix > 0 ? this.lutOf?.(post.lut.id) : null;
    const hasPost = (post && (post.bloom || post.grain || post.chroma || post.vig)) || hasGrade || !!lutData;
    if ((!ef && !hasPost) || !this.gpu) return s;
    const long = Math.max(sw, sh), k = ef?.big ? Math.min(1920, Math.max(1280, long)) / long : Math.min(1, 1920 / long);
    const w = Math.round(sw * k), h = Math.round(sh * k);
    if (this.fxCv.width !== w || this.fxCv.height !== h) { this.fxCv.width = w; this.fxCv.height = h; }
    let set = {};
    if (ef) { set = settings(c.fx); set.imgW = sw; }   /* a retícula mede a célula em px da fonte */
    this.gpu.render(ef ? ef.fx : PASS, s, set, {   /* sem efeito, só acabamento: PASS copia a fonte */
      srcW: sw, srcH: sh, t: now, post: hasPost ? { ...post, lines: 0, grade: hasGrade ? c.grade : null, lutData } : null });
    return this.fxCv;
  }
}
