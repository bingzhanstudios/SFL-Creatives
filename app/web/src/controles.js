// controles.js — minimizar, maximizar (ou restaurar) e fechar, desenhados pelo app no canto da barra de cima.
// Nada do visual nativo do Windows: três botões com os nossos ícones; fechar fica vermelho ao passar o mouse.
// No navegador (sem o app), não aparecem.
const fx = window.effectsApp;
const ICONS = {
  min: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.5h7"/></svg>',
  max: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2.5" y="2.5" width="7" height="7" rx="1.6"/></svg>',
  restore: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2.5" y="4" width="5.5" height="5.5" rx="1.3"/><path d="M4.5 2.5h3.6a1.4 1.4 0 0 1 1.4 1.4v3.6"/></svg>',
  close: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>',
};
export function initWindowControls(bar, { max = true } = {}) {   /* max: false na janela de tamanho fixo (o início) */
  if (!fx?.win || !bar) return;
  const box = document.createElement('div');
  box.className = 'winctl';
  box.innerHTML = `<button class="winctl__b" type="button" data-w="min" aria-label="Minimizar">${ICONS.min}</button>`
    + (max ? `<button class="winctl__b" type="button" data-w="max" aria-label="Maximizar">${ICONS.max}</button>` : '')
    + `<button class="winctl__b winctl__b--close" type="button" data-w="close" aria-label="Fechar">${ICONS.close}</button>`;
  bar.append(box);
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) fx.win[b.dataset.w](); });
  fx.onWin?.(({ max }) => {
    const b = box.querySelector('[data-w="max"]'); if (!b) return;
    b.innerHTML = max ? ICONS.restore : ICONS.max; b.setAttribute('aria-label', max ? 'Restaurar' : 'Maximizar');
  });
}
