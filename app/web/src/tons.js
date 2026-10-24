// tons.js — editor gráfico de tons: níveis (preto, meio-tom, branco) e o corte, todos sobre o histograma.
// Troca os quatro sliders antigos por um gráfico só. O meio-tom é o gama visto como posição:
// m = 0,5^gama entre o preto e o branco (como no Photoshop). O corte vale no tom final (depois de
// níveis e curva), mas aparece no histograma de entrada: fica no primeiro valor cujo tom passa do corte.
// Arrastar move o marcador mais perto (no threshold, clicar no vazio leva o corte até ali);
// teclado: setas movem (Shift = 10), n troca de marcador.

const GAMMA_MIN = 0.1, GAMMA_MAX = 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class TonesEditor {
  constructor(canvas, { onChange, color = '#c6ff00' } = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.onChange = onChange || (() => {});
    this.color = color; this.v = { black: 0, white: 255, gamma: 1, cut: null }; this.hist = null; this.tone = null;
    this.drag = null; this.sel = 'black';
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => { if (this.drag) this.moveTo(this.drag, this.x(e)); });
    canvas.addEventListener('pointerup', () => { this.drag = null; });
    canvas.addEventListener('pointercancel', () => { this.drag = null; });
    canvas.addEventListener('keydown', (e) => this.key(e));
    this.draw();
  }
  /* valores: { black, white, gamma, cut } (cut null = efeito sem corte) */
  set(v) { Object.assign(this.v, v); if (this.v.cut == null && this.sel === 'cut') this.sel = 'black'; this.draw(); }
  setHistogram(h) { this.hist = h; this.draw(); }
  setTone(lut) { this.tone = lut; this.draw(); }

  /* posição de cada marcador em 0–255 (entrada) */
  mid() { const { black, white, gamma } = this.v; return black + (white - black) * Math.pow(0.5, gamma); }
  cutX() { const t = this.tone, c = this.v.cut; if (!t) return c; for (let i = 0; i < 256; i++) if (t[i] >= c) return i; return 255; }
  marks() {
    const m = [['black', this.v.black], ['mid', this.mid()], ['white', this.v.white]];
    if (this.v.cut != null) m.push(['cut', this.cutX()]);
    return m;
  }
  x(e) { const r = this.cv.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width * 255, 0, 255); }

  down(e) {
    this.cv.setPointerCapture(e.pointerId);
    const q = this.x(e), tol = 14 / this.cv.getBoundingClientRect().width * 255;
    let best = null, bd = tol;
    for (const [k, p] of this.marks()) { const d = Math.abs(p - q); if (d < bd) { bd = d; best = k; } }
    if (!best) best = this.v.cut != null ? 'cut' : (q < this.mid() ? 'black' : 'white');
    this.drag = this.sel = best;
    this.moveTo(best, q);
  }
  moveTo(k, q) {
    const v = this.v;
    if (k === 'black') v.black = Math.round(clamp(q, 0, v.white - 2));
    else if (k === 'white') v.white = Math.round(clamp(q, v.black + 2, 255));
    else if (k === 'mid') {
      const m = clamp((q - v.black) / Math.max(1, v.white - v.black), Math.pow(0.5, GAMMA_MAX), Math.pow(0.5, GAMMA_MIN));
      v.gamma = Math.round(Math.log(m) / Math.log(0.5) * 100) / 100;
    } else if (k === 'cut') v.cut = this.tone ? this.tone[Math.round(q)] : Math.round(q);
    this.changed();
  }
  key(e) {
    const order = this.marks().map(([k]) => k), step = e.shiftKey ? 10 : 1;
    if (e.key === 'n') { this.sel = order[(order.indexOf(this.sel) + 1) % order.length]; this.draw(); e.preventDefault(); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const dir = e.key === 'ArrowRight' ? 1 : -1, v = this.v;
    if (this.sel === 'cut') { v.cut = clamp(v.cut + dir * step, 0, 255); this.changed(); }
    else this.moveTo(this.sel, (this.marks().find(([k]) => k === this.sel)[1]) + dir * step);
    e.preventDefault();
  }
  changed() { this.draw(); this.onChange({ ...this.v }); }

  draw() {
    const { ctx, cv } = this, W = cv.width, H = cv.height, track = 30, hh = H - track, sx = W / 255;
    const { black, white } = this.v, cut = this.v.cut != null ? this.cutX() : null;
    ctx.clearRect(0, 0, W, H);
    if (this.hist) {   /* barras: dentro dos níveis em verde; no threshold, à esquerda do corte vira "tinta" */
      const max = Math.max(...this.hist) || 1, bw = W / 256;
      for (let i = 0; i < 256; i++) {
        const v = Math.sqrt(this.hist[i] / max) * (hh - 6), inside = i >= black && i <= white;
        ctx.fillStyle = !inside ? 'rgba(242,242,242,.14)' : cut != null && i < cut ? 'rgba(242,242,242,.45)' : 'rgba(198,255,0,.6)';
        ctx.fillRect(i * bw, hh - v, Math.ceil(bw), v);
      }
    }
    ctx.fillStyle = '#2e2e34'; ctx.fillRect(0, hh, W, 2);   /* trilho dos marcadores */
    if (cut != null) {   /* corte: linha inteira, pílula em cima */
      const x = cut * sx;
      ctx.fillStyle = this.color; ctx.fillRect(x - 1.5, 0, 3, hh);
      this.pill(x, 8, this.color, this.color, this.sel === 'cut');
    }
    const y = hh + track / 2 + 1;
    this.pill(black * sx, y, '#0b0b0c', this.color, this.sel === 'black');
    this.pill(this.mid() * sx, y, '#8e8e93', this.color, this.sel === 'mid');
    this.pill(white * sx, y, '#f5f5f7', this.color, this.sel === 'white');
    const g = this.v.gamma.toFixed(2);
    this.cv.setAttribute('aria-label', `tons: preto ${black}, meio-tom ${g}, branco ${white}${this.v.cut != null ? `, corte ${this.v.cut}` : ''}. n troca de marcador, setas movem`);
  }
  /* marcador em pílula vertical; o selecionado fica maior */
  pill(x, y, fill, stroke, on) {
    const { ctx, cv } = this, w = on ? 16 : 12, h = on ? 26 : 22, r = w / 2;
    x = clamp(x, w / 2 + 1, cv.width - w / 2 - 1);
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, r);
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = stroke; ctx.stroke();
  }
}

/* níveis automáticos: preto e branco onde o histograma acumula `cut` de cada lado (ignora pontas soltas) */
export function autoRange(hist, cut = 0.005) {
  const n = hist.reduce((a, b) => a + b, 0), lim = n * cut;
  let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > lim) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > lim) { hi = i; break; } }
  return hi - lo < 8 ? [0, 255] : [lo, hi];
}

/* corte automático (Otsu): o valor que melhor separa o histograma em dois grupos */
export function otsu(hist) {
  let n = 0, sum = 0;
  for (let i = 0; i < 256; i++) { n += hist[i]; sum += i * hist[i]; }
  let wB = 0, sB = 0, best = 128, max = -1;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = n - wB; if (!wF) break;
    sB += t * hist[t];
    const d = sB / wB - (sum - sB) / wF, between = wB * wF * d * d;
    if (between > max) { max = between; best = t + 1; }
  }
  return Math.min(255, best);
}
