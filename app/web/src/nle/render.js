// render.js — o compositor do safelayer vídeo: desenha um quadro da montagem no tempo t, num canvas do
// tamanho do projeto. Faixas de vídeo de baixo para cima (V1, depois V2 por cima); em cada uma, o clipe do
// tempo t: look do pack (GPU, gl.js) → cor (filtros do canvas) → transformação e opacidade (com fades e
// transições). Dissolver: o clipe anterior continua (com a sobra da mídia) enquanto o novo aparece por cima.
// Quadros-chave: o clipe é desenhado com os valores do tempo t (at). Títulos e geradores viram uma imagem do
// tamanho do quadro (gen), guardada enquanto nada muda; a animação do título entra por cima.
import { Gpu, PASS } from '../gl.js';
import { clipAt, clipEnd, prevTouching, at, TRANS_IN, TRANS_DIRS } from './projeto.js';
import { EFFECTS, settings } from './efeitos.js';

export class Compositor {
  constructor(canvas) {
    this.cv = canvas; this.x = canvas.getContext('2d', { alpha: false });
    this.fxCv = new OffscreenCanvas(16, 16);
    try { this.gpu = new Gpu(this.fxCv); } catch (e) { this.gpu = null; }   /* sem WebGL2: só cor e transformação */
  }

  /* p: projeto; t: segundos; src(clip): vídeo, imagem ou null se não estiver pronto; now: tempo do relógio (animações) */
  draw(p, t, src, now = 0) {
    const { x, cv } = this;
    if (cv.width !== p.w || cv.height !== p.h) { cv.width = p.w; cv.height = p.h; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none';
    x.fillStyle = '#000'; x.fillRect(0, 0, p.w, p.h);
    const video = p.tracks.filter((tr) => tr.kind === 'video' && !tr.hidden).reverse();   /* a de baixo primeiro, as de cima por cima */
    for (const tr of video) {
      const c = clipAt(p, tr.id, t);
      if (!c || c.off) continue;   /* clipe desativado não aparece */
      const k = t - c.start, d = clipEnd(c) - c.start;
      const e = { ...at(c, t) };
      let a = e.opacity;
      if (c.kind === 'title') a *= this.anim(e, k, d);
      let off = null, white = 0;
      if (c.trans.in !== 'nenhuma' && k < c.trans.inDur) {
        const q = k / c.trans.inDur, sq = q * q * (3 - 2 * q), kind = c.trans.in, def = TRANS_IN[kind] || {};
        const [vx, vy] = TRANS_DIRS[c.trans.dir] || TRANS_DIRS.esquerda;
        const prev = def.two ? prevTouching(p, c) : null;
        if (prev) {   /* o clipe anterior continua por baixo (com a sobra da mídia) */
          const pe = at(prev, t); let po = null, pa = pe.opacity;
          if (kind === 'empurrar') po = { dx: -vx * sq, dy: -vy * sq };   /* sai empurrado para o outro lado */
          if (kind === 'zoom') { po = { s: 1 + sq * 0.6 }; pa *= 1 - q; }
          this.clip(pe, this.srcOf(prev, p, t, src), p, pa, now, t, po);
        }
        if (kind === 'dissolver' || kind === 'preto' || (def.two && !prev)) a *= q;
        else if (kind === 'branco') white = 1 - q;
        else if (kind === 'empurrar' || kind === 'deslizar') off = { dx: vx * (1 - sq), dy: vy * (1 - sq) };
        else if (kind === 'zoom') { off = { s: 1.35 - 0.35 * sq }; a *= q; }
        else if (kind === 'cortina') off = { mask: (g) => {   /* a imagem nova cresce a partir do lado de onde vem */
          const w = p.w * (vx ? sq : 1), h = p.h * (vy ? sq : 1);
          g.rect(vx > 0 ? p.w - w : 0, vy > 0 ? p.h - h : 0, w, h);
        } };
        else if (kind === 'iris') off = { mask: (g) => { g.arc(p.w / 2, p.h / 2, Math.hypot(p.w, p.h) / 2 * sq, 0, Math.PI * 2); } };
      }
      if (c.trans.fadeOut > 0 && d - k < c.trans.fadeOut) a *= Math.max(0, (d - k) / c.trans.fadeOut);
      this.clip(e, this.srcOf(c, p, t, src), p, a, now, t, off);
      if (white > 0) { x.save(); x.globalAlpha = white; x.fillStyle = '#fff'; x.fillRect(0, 0, p.w, p.h); x.restore(); }   /* do branco: o quadro clareia até a imagem */
    }
  }

  srcOf(c, p, t, src) { return c.kind === 'title' || c.kind === 'solid' ? this.gen(c, p, t) : src(c, t); }

  /* animação de entrada e saída do título: devolve a opacidade e mexe em posição/escala da cópia */
  anim(e, k, d) {
    const an = e.title.anim, inn = Math.min(0.6, d / 3), u = Math.min(1, k / inn), o = Math.min(1, (d - k) / inn);
    const s = (x) => x * x * (3 - 2 * x);
    if (an === 'nenhuma' || an === 'digitar') return 1;
    if (an === 'subir') e.y += (1 - s(u)) * 6;
    if (an === 'zoom') e.scale *= 0.85 + 0.15 * s(u);
    return s(Math.min(u, o));
  }
  /* título (texto) e gerador (cor, degradê) desenhados num canvas do tamanho do quadro */
  gen(c, p, t) {
    let chars = Infinity;
    if (c.kind === 'title' && c.title.anim === 'digitar') {   /* máquina de escrever: as letras chegam na primeira parte do clipe */
      const k = t - c.start, span = Math.min(2.5, (clipEnd(c) - c.start) * 0.6);
      chars = Math.floor(c.title.text.length * Math.min(1, k / span));
    }
    const key = JSON.stringify([c.kind, c.title || c.solid, p.w, p.h, chars]);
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
    /* frase longa: quebra por palavras na largura escolhida (wrap, % do quadro); palavra maior que a largura fica inteira */
    const maxW = Math.max(size * 2, (tt.wrap ?? 86) / 100 * p.w), all = [];
    for (const para of text.split('\n')) {
      let cur = '';
      for (const word of para.split(' ')) {
        const t = cur ? `${cur} ${word}` : word;
        if (cur && x.measureText(t).width > maxW) { all.push(cur); cur = word; } else cur = t;
      }
      all.push(cur);
    }
    /* digitando: as letras aparecem em ordem pelas linhas já quebradas (o texto não pula de linha no meio) */
    const lines = []; let left = chars;
    for (const l of all) { if (left <= 0) break; lines.push(l.slice(0, left)); left -= l.length + 1; }
    const lh = size * (tt.line || 1.18), total = lh * all.length, ax = tt.align === 'esquerda' ? p.w / 2 - maxW / 2 : tt.align === 'direita' ? p.w / 2 + maxW / 2 : p.w / 2;
    /* área do texto inteiro (a caixa de manipulação na tela usa), mesmo durante a animação de digitar */
    const wmax = Math.max(1, ...all.map((l) => x.measureText(l).width)), pad = (tt.box ? (tt.boxPad ?? 45) / 100 : 0.08) * size;
    const bx = tt.align === 'esquerda' ? ax - pad : tt.align === 'direita' ? ax - wmax - pad : ax - wmax / 2 - pad, by = p.h / 2 - total / 2 - pad * 0.6;
    cv.box = { x: bx, y: by, w: wmax + pad * 2, h: total + pad * 1.2 };
    if (tt.box && text.trim()) {   /* caixa atrás do texto */
      x.fillStyle = tt.boxColor; x.beginPath(); x.roundRect(bx, by, wmax + pad * 2, total + pad * 1.2, (tt.boxRad ?? 18) / 100 * size); x.fill();
    }
    lines.forEach((l, i) => {
      const y = p.h / 2 - total / 2 + lh * (i + 0.5);
      if (tt.shadow) { x.shadowColor = tt.shadowColor; x.shadowBlur = (tt.shadowBlur ?? 30) / 100 * size; x.shadowOffsetY = size * 0.06; }
      if (tt.stroke > 0) { x.lineJoin = 'round'; x.lineWidth = tt.stroke / 100 * size; x.strokeStyle = tt.strokeColor; x.strokeText(l, ax, y); }
      x.fillStyle = tt.color; x.fillText(l, ax, y);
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
    const frame = this.look(c, s, sw, sh, now);
    const { x } = this, mode = c.fit || 'encaixar';
    /* movimento (ken burns): u vai de 0 a 1 ao longo do clipe */
    const u = Math.max(0, Math.min(1, (t - c.start) / Math.max(1e-3, clipEnd(c) - c.start)));
    const kb = { aproximar: [1 + 0.18 * u, 0], afastar: [1.18 - 0.18 * u, 0], panoramica: [1.15, (u - 0.5) * 0.12] }[c.move] || [1, 0];
    const os = off?.s ?? 1;
    let fx = (mode === 'preencher' ? Math.max(p.w / sw, p.h / sh) : Math.min(p.w / sw, p.h / sh)) * c.scale * kb[0] * os, fy = fx;
    if (mode === 'esticar') { fx = p.w / sw * c.scale * kb[0] * os; fy = p.h / sh * c.scale * kb[0] * os; }
    x.save();
    if (off?.mask) { x.beginPath(); off.mask(x); x.clip(); }
    x.globalAlpha = Math.min(1, alpha);
    const { b, c: ct, s: sat, h } = c.kind === 'title' ? { b: 0, c: 0, s: 0, h: 0 } : c.color;
    if (b || ct || sat || h) x.filter = `brightness(${1 + b / 100}) contrast(${1 + ct / 100}) saturate(${1 + sat / 100}) hue-rotate(${h}deg)`;
    x.translate(p.w / 2 + (c.x / 100 + kb[1] + (off?.dx || 0)) * p.w, p.h / 2 + (c.y / 100 + (off?.dy || 0)) * p.h);
    if (c.rot) x.rotate(c.rot * Math.PI / 180);
    x.drawImage(frame, -sw * fx / 2, -sh * fy / 2, sw * fx, sh * fy);
    x.restore();
  }

  /* efeito do clipe: o shader desenha o quadro num canvas à parte (o tubo e o crt pedem pelo menos 1280 px) */
  look(c, s, sw, sh, now) {
    if (c.kind === 'title') return s;   /* texto não passa pelos efeitos de vídeo */
    const ef = c.fx && EFFECTS[c.fx.id], post = c.post, hasPost = post && (post.bloom || post.grain || post.chroma || post.vig);
    if ((!ef && !hasPost) || !this.gpu) return s;
    const long = Math.max(sw, sh), k = ef?.big ? Math.min(1920, Math.max(1280, long)) / long : Math.min(1, 1920 / long);
    const w = Math.round(sw * k), h = Math.round(sh * k);
    if (this.fxCv.width !== w || this.fxCv.height !== h) { this.fxCv.width = w; this.fxCv.height = h; }
    let set = {};
    if (ef) { set = settings(c.fx); set.imgW = sw; }   /* a retícula mede a célula em px da fonte */
    this.gpu.render(ef ? ef.fx : PASS, s, set, {   /* sem efeito, só acabamento: PASS copia a fonte */
      srcW: sw, srcH: sh, t: now, post: hasPost ? { ...post, lines: 0 } : null });
    return this.fxCv;
  }
}
