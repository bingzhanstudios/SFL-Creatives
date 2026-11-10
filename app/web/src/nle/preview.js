// preview.js — a janela solta do preview (preview.html). Quem desenha é o editor (app.js): a cada quadro ele copia a
// montagem para o canvas desta janela (as duas páginas ficam no mesmo processo, aberta por window.open). Aqui só:
// a barra com os botões da janela, as teclas (vão para o editor: espaço toca, J K L, setas…) e a proporção, que
// acompanha o formato do projeto.
import { initWindowControls } from '../controles.js';
import { initTips } from '../dicas.js';

const ed = window.opener;
initWindowControls(document.getElementById('bar'));
initTips();
document.getElementById('pvBack').addEventListener('click', () => window.close());
/* teclas: o editor faz tudo (tocar, pausar, quadro a quadro, desfazer) */
addEventListener('keydown', (e) => {
  if (!ed || ed.closed) return;
  const k = new ed.KeyboardEvent('keydown', { key: e.key, code: e.code, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, repeat: e.repeat, bubbles: true, cancelable: true });
  ed.dispatchEvent(k);
  if (k.defaultPrevented) e.preventDefault();
});
addEventListener('keyup', (e) => { if (e.key === ' ') e.preventDefault(); });
/* o canvas no tamanho da janela, em pixels da tela */
const cv = document.getElementById('pv');
const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); window.dirty = true; };
new ResizeObserver(fit).observe(cv); fit();
/* zoom e arrasto: rolar aproxima no ponto do cursor, arrastar move, dois cliques (ou Caber) voltam a imagem inteira */
window.view = { z: 1, x: 0, y: 0 };
const zoomOut = document.getElementById('pvZoom');
const setView = (z, x, y) => {
  const v = window.view; v.z = Math.max(1, Math.min(8, z));
  if (v.z === 1) { v.x = 0; v.y = 0; } else { const lim = (n) => (n * (v.z - 1)) / 2 + n * 0.1; v.x = Math.max(-lim(cv.width), Math.min(lim(cv.width), x)); v.y = Math.max(-lim(cv.height), Math.min(lim(cv.height), y)); }
  zoomOut.textContent = `${Math.round(v.z * 100)}%`; document.getElementById('pvFit').hidden = v.z === 1; window.dirty = true;
};
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  const v = window.view, d = Math.min(2, devicePixelRatio), r = cv.getBoundingClientRect();
  const z = Math.max(1, Math.min(8, v.z * Math.pow(1.0015, -e.deltaY))), f = z / v.z;
  const px = (e.clientX - r.left) * d - cv.width / 2, py = (e.clientY - r.top) * d - cv.height / 2;   /* o ponto sob o cursor fica parado */
  setView(z, px - (px - v.x) * f, py - (py - v.y) * f);
}, { passive: false });
cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || window.view.z === 1) return;
  cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
  const d = Math.min(2, devicePixelRatio), x0 = e.clientX, y0 = e.clientY, vx = window.view.x, vy = window.view.y;
  const mv = (ev) => setView(window.view.z, vx + (ev.clientX - x0) * d, vy + (ev.clientY - y0) * d);
  const up = () => { cv.removeEventListener('pointermove', mv); cv.style.cursor = ''; };
  cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up, { once: true });
});
cv.addEventListener('dblclick', () => setView(1, 0, 0));
document.getElementById('pvFit').addEventListener('click', () => setView(1, 0, 0));
setView(1, 0, 0);
/* proporção: o editor deixa em window.aspect; a janela segue (a barra de 37 px fica de fora da conta) */
let last = 0;
setInterval(() => {
  if (!ed || ed.closed) { window.close(); return; }
  if (window.aspect && Math.abs(window.aspect - last) > 1e-3) { last = window.aspect; window.effectsApp?.win?.aspect?.(last, 37); }
  if (window.title) document.getElementById('pvName').textContent = window.title;
}, 300);
