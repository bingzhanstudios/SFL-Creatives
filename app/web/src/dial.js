// dial.js — disco de luz: um controle só para direção e força. O ponto marca de onde a luz vem;
// a distância ao centro é a força (no centro, apagada). Arrastar move; teclado: setas (Shift = passo
// maior), 0 apaga. Valor em coordenadas de tela, x e y de -1 a 1, dentro do círculo.

export class Dial {
  constructor(canvas, { onChange, color = '#c6ff00' } = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.onChange = onChange || (() => {});
    this.color = color; this.value = { x: 0, y: 0 }; this.drag = false;
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); this.drag = true; this.at(e); });
    canvas.addEventListener('pointermove', (e) => { if (this.drag) this.at(e); });
    canvas.addEventListener('pointerup', () => { this.drag = false; });
    canvas.addEventListener('pointercancel', () => { this.drag = false; });
    canvas.addEventListener('keydown', (e) => this.key(e));
    this.draw();
  }
  set(v) { this.value = limit(v.x, v.y); this.draw(); }
  at(e) {
    const r = this.cv.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (Math.hypot(x, y) < 0.12) x = y = 0;   /* perto do centro: encaixa no zero */
    this.value = limit(x / 0.86, y / 0.86); this.changed();
  }
  key(e) {
    const s = e.shiftKey ? 0.2 : 0.05, v = { ...this.value };
    if (e.key === 'ArrowLeft') v.x -= s; else if (e.key === 'ArrowRight') v.x += s;
    else if (e.key === 'ArrowUp') v.y -= s; else if (e.key === 'ArrowDown') v.y += s;
    else if (e.key === '0') v.x = v.y = 0;
    else return;
    e.preventDefault(); this.value = limit(v.x, v.y); this.changed();
  }
  changed() { this.draw(); this.onChange({ ...this.value }); }
  /* ângulo em graus (0 = direita, 90 = baixo, como na tela) e força de 0 a 100 */
  describe() {
    const { x, y } = this.value, k = Math.round(Math.hypot(x, y) * 100);
    return k ? `${Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360)}° · ${k}%` : 'apagada';
  }
  draw() {
    const { ctx, cv } = this, W = cv.width, c = W / 2, R = c * 0.86, { x, y } = this.value;
    ctx.clearRect(0, 0, W, W);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(255,255,255,.07)';
    ctx.beginPath(); ctx.arc(c, c, R / 2, 0, Math.PI * 2); ctx.moveTo(c - R, c); ctx.lineTo(c + R, c); ctx.moveTo(c, c - R); ctx.lineTo(c, c + R); ctx.stroke();
    ctx.setLineDash([]);
    const px = c + x * R, py = c + y * R;
    ctx.strokeStyle = this.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#111113'; ctx.beginPath(); ctx.arc(c, c, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
    this.cv.setAttribute('aria-label', `luz da borda: ${this.describe()}. setas movem, 0 apaga`);
  }
}
const limit = (x, y) => { const r = Math.hypot(x, y); return r > 1 ? { x: x / r, y: y / r } : { x, y }; };
