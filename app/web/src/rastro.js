// rastro.js — controles desenhados por cima da prévia: a seta do rastro (sub-efeito do térmico) e o
// centro do giro (sub-efeito de camadas, SpinGizmo no fim).
// O rastro é uma curva (Bézier quadrática) que sai da forma: cada pixel puxa o calor de quem está
// para trás nessa curva, e esse calor some com a distância. Aqui fica só o controle:
//   · ponta: direção e comprimento;  · ponto do meio: entorta a curva;  · base: muda a seta de lugar
//     (só visual: o rastro vale para a imagem toda).
// Valor: { len (0–1 da altura), angle (graus, 0 = direita, 90 = baixo), bend (-1–1) }.
// Também converte o valor para o shader (rastroVectors), em unidades de textura.

const NS = 'http://www.w3.org/2000/svg';

/* ponta (E) e ponto do meio (M) em unidades da altura, y para baixo, a partir da base */
export function rastroPoints({ len, angle, bend }) {
  const a = angle * Math.PI / 180, ex = Math.cos(a) * len, ey = Math.sin(a) * len;
  const nx = -Math.sin(a), ny = Math.cos(a);
  return { ex, ey, mx: ex / 2 + nx * bend * len * 0.5, my: ey / 2 + ny * bend * len * 0.5 };
}
/* vetores do shader: ponta e controle da Bézier em uv (x pela largura, y para cima) */
export function rastroVectors(v, aspect) {
  const { ex, ey, mx, my } = rastroPoints(v), qx = 2 * mx - ex / 2, qy = 2 * my - ey / 2;
  return { end: [ex / aspect, -ey], ctl: [qx / aspect, -qy] };
}

export class RastroGizmo {
  constructor(svg, { onChange } = {}) {
    this.svg = svg; this.onChange = onChange || (() => {});
    this.value = { len: 0.4, angle: 90, bend: 0 }; this.base = { x: 0.5, y: 0.25 }; this.box = null; this.drag = null;
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
    /* linha escura por baixo da verde: a seta aparece sobre imagem clara ou escura (sem sombra) */
    this.under = el('path', { class: 'gizmo__under' }); this.underHead = el('path', { class: 'gizmo__under' });
    this.path = el('path', { class: 'gizmo__path' });
    this.head = el('path', { class: 'gizmo__head' });
    this.dots = Object.fromEntries(['base', 'mid', 'end'].map((k) => [k, el('circle', { class: `gizmo__dot gizmo__dot--${k}`, r: k === 'mid' ? 6 : 8, 'data-k': k })]));
    svg.addEventListener('pointerdown', (e) => {
      const k = e.target.dataset?.k; if (!k) return;
      this.drag = k; svg.setPointerCapture(e.pointerId); e.preventDefault();
    });
    svg.addEventListener('pointermove', (e) => { if (this.drag) this.move(e); });
    ['pointerup', 'pointercancel'].forEach((ev) => svg.addEventListener(ev, () => { this.drag = null; }));
  }
  set(v) { Object.assign(this.value, v); this.draw(); }
  /* caixa da prévia em px, relativa ao palco: { left, top, width, height } */
  setBox(box) { this.box = box; this.draw(); }
  move(e) {
    const b = this.box, r = this.svg.getBoundingClientRect(); if (!b) return;
    const x = (e.clientX - r.left - b.left) / b.height, y = (e.clientY - r.top - b.top) / b.height;   /* em alturas */
    const bx = this.base.x * b.width / b.height, by = this.base.y;
    if (this.drag === 'base') { this.base = { x: Math.max(0, Math.min(1, x * b.height / b.width)), y: Math.max(0, Math.min(1, y)) }; this.draw(); return; }
    if (this.drag === 'end') {
      const dx = x - bx, dy = y - by;
      this.value.len = Math.min(1.2, Math.hypot(dx, dy));
      this.value.angle = Math.round((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360);
    } else {   /* meio: quanto o ponto se afasta da reta, para o lado da normal */
      const { ex, ey } = rastroPoints(this.value), a = this.value.angle * Math.PI / 180;
      const d = (x - bx - ex / 2) * -Math.sin(a) + (y - by - ey / 2) * Math.cos(a);
      this.value.bend = Math.max(-1, Math.min(1, d / Math.max(0.01, this.value.len * 0.5)));
    }
    this.draw(); this.onChange({ ...this.value });
  }
  draw() {
    const b = this.box; if (!b) return;
    const { ex, ey, mx, my } = rastroPoints(this.value), H = b.height;
    const S = [b.left + this.base.x * b.width, b.top + this.base.y * H], E = [S[0] + ex * H, S[1] + ey * H], M = [S[0] + mx * H, S[1] + my * H];
    const Q = [2 * M[0] - (S[0] + E[0]) / 2, 2 * M[1] - (S[1] + E[1]) / 2];
    this.path.setAttribute('d', `M${S} Q${Q} ${E}`); this.under.setAttribute('d', `M${S} Q${Q} ${E}`);
    /* ponta de seta na direção da curva no fim (de Q para E) */
    const ang = Math.atan2(E[1] - Q[1], E[0] - Q[0]), p = (d, s) => [E[0] - Math.cos(ang + s) * d, E[1] - Math.sin(ang + s) * d];
    this.head.setAttribute('d', `M${p(16, 0.45)} L${E} L${p(16, -0.45)}`); this.underHead.setAttribute('d', this.head.getAttribute('d'));
    [['base', S], ['mid', M], ['end', E]].forEach(([k, [x, y]]) => { this.dots[k].setAttribute('cx', x); this.dots[k].setAttribute('cy', y); });
  }
}

/* centro do giro: bolinha no centro e anel tracejado do foco (o que fica nítido). Arrastar a bolinha muda
   o centro; arrastar o anel muda o foco. Valor: { center: { x, y } (fração da imagem), focus (0–100) };
   o raio do anel é focus/100 × 0,8 da altura, a mesma conta do shader (warp.js) */
export class SpinGizmo {
  constructor(svg, { onChange } = {}) {
    this.svg = svg; this.onChange = onChange || (() => {});
    this.value = { center: { x: 0.5, y: 0.5 }, focus: 25 }; this.box = null; this.drag = null;
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
    this.under = el('circle', { class: 'gizmo__under' });
    this.ring = el('circle', { class: 'gizmo__ring', 'data-k': 'ring' });
    this.dot = el('circle', { class: 'gizmo__dot gizmo__dot--end', r: 8, 'data-k': 'center' });
    svg.addEventListener('pointerdown', (e) => { const k = e.target.dataset?.k; if (!k) return; this.drag = k; svg.setPointerCapture(e.pointerId); e.preventDefault(); });
    svg.addEventListener('pointermove', (e) => { if (this.drag) this.move(e); });
    ['pointerup', 'pointercancel'].forEach((ev) => svg.addEventListener(ev, () => { this.drag = null; }));
  }
  set(v) { Object.assign(this.value, v); this.draw(); }
  setBox(box) { this.box = box; this.draw(); }
  move(e) {
    const b = this.box, r = this.svg.getBoundingClientRect(); if (!b) return;
    const x = (e.clientX - r.left - b.left) / b.width, y = (e.clientY - r.top - b.top) / b.height;
    if (this.drag === 'center') this.value.center = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
    else {
      const d = Math.hypot((x - this.value.center.x) * b.width / b.height, y - this.value.center.y);   /* em alturas */
      this.value.focus = Math.round(Math.max(0, Math.min(100, d / 0.8 * 100)));
    }
    this.draw(); this.onChange({ center: { ...this.value.center }, focus: this.value.focus });
  }
  draw() {
    const b = this.box; if (!b) return;
    const cx = b.left + this.value.center.x * b.width, cy = b.top + this.value.center.y * b.height, R = Math.max(10, this.value.focus / 100 * 0.8 * b.height);
    for (const c of [this.under, this.ring]) { c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', R); }
    this.dot.setAttribute('cx', cx); this.dot.setAttribute('cy', cy);
  }
}
