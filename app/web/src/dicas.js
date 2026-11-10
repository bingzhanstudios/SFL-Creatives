// dicas.js — as dicas desenhadas pelo app (nunca o tooltip nativo do Windows): passar o mouse em qualquer coisa com
// data-title mostra o texto. O "?" (.help) é a explicação de uma função difícil: aparece mais rápido, abre também
// pelo teclado e, clicado, fica aberto até clicar fora. Assim a explicação não fica solta no meio das ferramentas.
export function initTips() {
  let tip = document.getElementById('tip');
  if (!tip) { tip = Object.assign(document.createElement('div'), { className: 'tip', id: 'tip', role: 'tooltip', hidden: true }); document.body.append(tip); }
  let tipFor = null, timer = 0, pinned = false;
  const hide = () => { clearTimeout(timer); tipFor = null; pinned = false; tip.hidden = true; };
  const show = (el) => {
    tip.textContent = el.dataset.title; tip.hidden = false;
    const r = el.getBoundingClientRect(), b = tip.getBoundingClientRect(), below = r.bottom + 8 + b.height < innerHeight;
    tip.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2))}px`;
    tip.style.top = `${below ? r.bottom + 8 : r.top - b.height - 8}px`;
  };
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-title]'); if (!el || el === tipFor || pinned) return;
    hide(); tipFor = el;
    timer = setTimeout(() => { if (tipFor === el && el.isConnected && el.dataset.title) show(el); }, el.classList.contains('help') ? 120 : 450);
  });
  document.addEventListener('pointerout', (e) => { if (tipFor && !pinned && !tipFor.contains(e.relatedTarget)) hide(); });
  addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.help[data-title]');
    if (!h) { hide(); return; }
    e.preventDefault();   /* sem foco no clique: o foco rolaria o painel */
    if (pinned && tipFor === h) hide(); else { hide(); tipFor = h; pinned = true; show(h); }
  }, true);
  document.addEventListener('focusin', (e) => { const h = e.target.closest?.('.help[data-title]'); if (h && h.matches(':focus-visible')) { tipFor = h; show(h); } });
  document.addEventListener('focusout', (e) => { if (e.target === tipFor && !pinned) hide(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tip.hidden) hide(); }, true);
  return hide;
}

/* o "?" como HTML, para os painéis montados em código */
export const helpBtn = (text) => `<button class="help" type="button" aria-label="O que é isso?" data-title="${String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">?</button>`;
