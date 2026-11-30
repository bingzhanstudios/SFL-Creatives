// arte.js — artes da abertura e do launcher, desenhadas na hora em Canvas 2D (sem imagens no pacote).
// Cada arte usa a linguagem de um software: imagem = retícula de pontos; vídeo = tela de tubo com linhas;
// motion = curva de animação com quadros-chave. A da abertura junta pontilhado verde e violeta.
const LIME = '#c6ff00', VIOLET = '#8b5cf6', INK = '#f5f5f7';

/* prepara o canvas na densidade da tela e devolve o contexto em px de CSS */
function setup(c) {
  const dpr = devicePixelRatio || 1, w = c.clientWidth || c.width, h = c.clientHeight || c.height;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [x, w, h];
}
/* bayer 4×4 para o pontilhado */
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/* abertura: esfera iluminada em pontilhado, do violeta ao verde, com linhas de tela por cima */
export function drawSplash(c) {
  const [x, w, h] = setup(c), s = 4, cx = w * 0.76, cy = h * 0.5, R = h * 0.58;
  x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, w, h);
  for (let py = 0; py < h; py += s) for (let px = 0; px < w; px += s) {
    const dx = (px - cx) / R, dy = (py - cy) / R, r = Math.hypot(dx, dy);
    let v = r < 1 ? Math.max(0, 1 - Math.hypot(dx + 0.42, dy + 0.38) * 0.9) : 0.05 * (1 - Math.min(1, (r - 1) * 3));
    v += 0.06 * Math.sin(px * 0.02 + py * 0.01);   /* brilho de fundo bem leve */
    const t = B4[((py / s) % 4) * 4 + ((px / s) % 4)];
    if (v > t) { x.fillStyle = v > 0.72 ? INK : v > 0.42 ? LIME : VIOLET; x.fillRect(px, py, s - 1, s - 1); }
  }
  x.fillStyle = 'rgba(11,11,12,.35)'; for (let py = 0; py < h; py += 3) x.fillRect(0, py, w, 1);   /* linhas de tela */
}

/* imagem: retícula (halftone) de uma forma clara, pontos que crescem no escuro */
export function drawImagem(c) {
  const [x, w, h] = setup(c), s = 9;
  x.fillStyle = '#0f0f11'; x.fillRect(0, 0, w, h);
  x.fillStyle = LIME;
  for (let py = s / 2; py < h + s; py += s) for (let px = s / 2; px < w + s; px += s) {
    const dx = (px - w * 0.6) / (h * 0.55), dy = (py - h * 0.55) / (h * 0.55), r = Math.hypot(dx, dy);
    const light = r < 1 ? Math.max(0, 1 - Math.hypot(dx + 0.4, dy + 0.4) * 0.85) : px / w * 0.25;
    const rad = (s / 2) * Math.sqrt(Math.max(0, 1 - light)) * 1.05;
    if (rad > 0.5) { x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill(); }
  }
}

/* vídeo: faixas de cor numa tela de tubo curva, com linhas e brilho */
export function drawVideo(c) {
  const [x, w, h] = setup(c), cols = ['#ff3d6e', '#ff9a1f', '#ffe14d', '#3fd17a', '#2a9bd8', VIOLET];
  x.fillStyle = '#050506'; x.fillRect(0, 0, w, h);
  x.save(); x.beginPath(); x.roundRect(w * 0.08, h * 0.1, w * 0.84, h * 0.8, 22); x.clip();
  cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(w * 0.08 + i * (w * 0.84 / cols.length), 0, w * 0.84 / cols.length + 1, h); });
  const g = x.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, w * 0.55); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,.65)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(0,0,0,.45)'; for (let py = 0; py < h; py += 4) x.fillRect(0, py, w, 2);
  x.restore();
}

/* motion: grade, curva de animação em violeta, quadros-chave em losango e o cursor do tempo */
export function drawMotion(c) {
  const [x, w, h] = setup(c);
  x.fillStyle = '#0f0f11'; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 1;
  for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * w / 8 + 0.5, 0); x.lineTo(i * w / 8 + 0.5, h); x.stroke(); }
  for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, i * h / 5 + 0.5); x.lineTo(w, i * h / 5 + 0.5); x.stroke(); }
  const p0 = [w * 0.12, h * 0.78], p1 = [w * 0.5, h * 0.78], p2 = [w * 0.5, h * 0.22], p3 = [w * 0.88, h * 0.22];
  x.strokeStyle = VIOLET; x.lineWidth = 3; x.beginPath(); x.moveTo(...p0); x.bezierCurveTo(...p1, ...p2, ...p3); x.stroke();
  x.strokeStyle = 'rgba(139,92,246,.45)'; x.lineWidth = 1.5;
  [[p0, p1], [p3, p2]].forEach(([a, b]) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); x.fillStyle = VIOLET; x.beginPath(); x.arc(...b, 4, 0, 7); x.fill(); });
  for (const [kx, ky] of [p0, p3]) { x.save(); x.translate(kx, ky); x.rotate(Math.PI / 4); x.fillStyle = LIME; x.fillRect(-7, -7, 14, 14); x.restore(); }
  x.fillStyle = INK; x.fillRect(w * 0.63, 0, 2, h); x.beginPath(); x.roundRect(w * 0.63 - 5, 6, 12, 10, 3); x.fill();
}
