// curve.js — curva de tons: pontos (0–255) → tabela de 256 valores.
// Spline cúbica monotônica (Fritsch–Carlson): passa pelos pontos sem "ondas"
// que invertam o tom entre eles. O editor desenha o histograma por trás.

export const DEFAULT_POINTS = () => [{ x: 0, y: 0 }, { x: 255, y: 255 }];

export function curveLUT(points) {
  const p = [...points].sort((a, b) => a.x - b.x);
  const n = p.length, lut = new Uint8Array(256);
  if (n < 2) { for (let i = 0; i < 256; i++) lut[i] = i; return lut; }
  const dx = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1].x - p[i].x || 1e-6; m[i] = (p[i + 1].y - p[i].y) / dx[i]; }
  const t = new Array(n);   // inclinação em cada ponto
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {   // limita para manter monotônico
    if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let seg = 0;
  for (let x = 0; x < 256; x++) {
    if (x <= p[0].x) { lut[x] = clamp(p[0].y); continue; }
    if (x >= p[n - 1].x) { lut[x] = clamp(p[n - 1].y); continue; }
    while (seg < n - 2 && x > p[seg + 1].x) seg++;
    const h = dx[seg], u = (x - p[seg].x) / h, u2 = u * u, u3 = u2 * u;
    const y = (2 * u3 - 3 * u2 + 1) * p[seg].y + (u3 - 2 * u2 + u) * h * t[seg] + (-2 * u3 + 3 * u2) * p[seg + 1].y + (u3 - u2) * h * t[seg + 1];
    lut[x] = clamp(y);
  }
  return lut;
}
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

/* editor: clique cria ponto, arrasta move, duplo clique apaga (as pontas só sobem e descem);
   setas movem o ponto selecionado pelo teclado, Delete apaga */
export class CurveEditor {
  constructor(canvas, { onChange, color = '#c6ff00' } = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.onChange = onChange || (() => {});
    this.color = color; this.points = DEFAULT_POINTS(); this.hist = null; this.threshold = 128;
    this.drag = -1; this.sel = -1;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', () => { this.drag = -1; });
    canvas.addEventListener('pointercancel', () => { this.drag = -1; });
    canvas.addEventListener('dblclick', (e) => this.remove(this.hit(e)));
    canvas.addEventListener('keydown', (e) => this.key(e));
    this.draw();
  }
  set(points) { this.points = points.map((q) => ({ ...q })); this.sel = -1; this.draw(); }
  setHistogram(h) { this.hist = h; this.draw(); }
  setThreshold(t) { this.threshold = t; this.draw(); }
  lut() { return curveLUT(this.points); }
  pos(e) {   /* coordenadas do evento → 0–255 */
    const r = this.cv.getBoundingClientRect();
    return { x: Math.max(0, Math.min(255, (e.clientX - r.left) / r.width * 255)), y: Math.max(0, Math.min(255, 255 - (e.clientY - r.top) / r.height * 255)) };
  }
  hit(e) {
    const q = this.pos(e), r = this.cv.getBoundingClientRect(), tol = 10 / r.width * 255;
    let best = -1, bd = tol;
    this.points.forEach((p, i) => { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  down(e) {
    this.cv.setPointerCapture(e.pointerId);
    let i = this.hit(e);
    if (i < 0) {   /* novo ponto, entre as pontas */
      const q = this.pos(e);
      if (q.x <= 1 || q.x >= 254) return;
      this.points.push({ x: q.x, y: q.y }); this.points.sort((a, b) => a.x - b.x);
      i = this.points.findIndex((p) => p.x === q.x && p.y === q.y);
    }
    this.drag = this.sel = i; this.changed();
  }
  move(e) {
    if (this.drag < 0) return;
    const q = this.pos(e), i = this.drag, p = this.points[i], last = this.points.length - 1;
    if (i === 0 || i === last) p.y = q.y;   /* pontas: só altura */
    else p.x = Math.max(this.points[i - 1].x + 1, Math.min(this.points[i + 1].x - 1, q.x)), p.y = q.y;
    this.changed();
  }
  remove(i) {
    if (i <= 0 || i >= this.points.length - 1) return;
    this.points.splice(i, 1); this.sel = -1; this.changed();
  }
  key(e) {
    if (this.sel < 0) { if (e.key === 'Tab') return; this.sel = 0; }
    const p = this.points[this.sel], last = this.points.length - 1, step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowUp') p.y = Math.min(255, p.y + step);
    else if (e.key === 'ArrowDown') p.y = Math.max(0, p.y - step);
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && this.sel > 0 && this.sel < last) {
      const nx = p.x + (e.key === 'ArrowRight' ? step : -step);
      p.x = Math.max(this.points[this.sel - 1].x + 1, Math.min(this.points[this.sel + 1].x - 1, nx));
    } else if (e.key === 'n') this.sel = (this.sel + 1) % this.points.length;
    else if (e.key === 'Delete' || e.key === 'Backspace') { this.remove(this.sel); e.preventDefault(); return; }
    else return;
    e.preventDefault(); this.changed();
  }
  changed() { this.draw(); this.onChange(this.lut()); }
  draw() {
    const { ctx, cv } = this, W = cv.width, H = cv.height, sx = W / 255, sy = H / 255;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;   /* grade em quartos */
    for (let k = 1; k < 4; k++) { const gx = Math.round(k * W / 4) + .5, gy = Math.round(k * H / 4) + .5; ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    if (this.hist) {   /* histograma da imagem (já com os níveis) */
      const max = Math.max(...this.hist) || 1; ctx.fillStyle = 'rgba(198,255,0,.16)';
      for (let i = 0; i < 256; i++) { const h = Math.sqrt(this.hist[i] / max) * H; ctx.fillRect(i * sx, H - h, Math.ceil(sx), h); }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W, 0); ctx.stroke(); ctx.setLineDash([]);
    if (this.threshold != null) {   /* onde a curva cruza o corte (null = efeito sem corte) */
      const ty = H - this.threshold * sy;
      ctx.strokeStyle = 'rgba(242,242,242,.35)'; ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(W, ty); ctx.stroke();
    }
    const lut = this.lut(); ctx.strokeStyle = this.color; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 0; x < 256; x++) { const px = x * sx, py = H - lut[x] * sy; x ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    this.points.forEach((p, i) => {
      const px = p.x * sx, py = H - p.y * sy; ctx.beginPath(); ctx.arc(px, py, i === this.sel ? 10 : 8, 0, Math.PI * 2);
      ctx.fillStyle = i === this.sel ? this.color : '#111113'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = this.color; ctx.stroke();
    });
  }
}
