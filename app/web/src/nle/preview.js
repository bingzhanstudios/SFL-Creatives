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
/* proporção: o editor deixa em window.aspect; a janela segue (a barra de 37 px fica de fora da conta) */
let last = 0;
setInterval(() => {
  if (!ed || ed.closed) { window.close(); return; }
  if (window.aspect && Math.abs(window.aspect - last) > 1e-3) { last = window.aspect; window.effectsApp?.win?.aspect?.(last, 37); }
  if (window.title) document.getElementById('pvName').textContent = window.title;
}, 300);
