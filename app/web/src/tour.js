// tour.js — o tour guiado (imagem, motion, vídeo, marca).
// Cada passo é um cartão ao lado da parte da tela que ele explica: a parte fica acesa, com um contorno limão, e o
// resto escurece (uma máscara em SVG, sem sombra). O primeiro passo, de boas-vindas, fica no canto. Pular, Voltar e
// Próximo; Esc pula, ← e → andam. Passo cuja parte não está na tela (painel fechado, modo sem ela) fica de fora.
// Quando aparece: uma vez só no computador, sozinho, na primeira vez que alguém abre um projeto (em qualquer
// software); no fim (ou pulando), o Modo guia se desliga. Para ver de novo: Configurações → Geral → Modo guia.
// Nunca começa sobre a lista de Projetos: só com o editor na tela.
import * as C from './config.js';
/* quem já tinha visto um tour (versões de antes do Modo guia) não vê de novo */
try {
  const raw = JSON.parse(localStorage.getItem('effects-dae:config') || '{}');
  if (!('guia' in raw) && Object.keys(localStorage).some((k) => k.startsWith('effects:tour:'))) C.set('guia', false);
} catch (e) { /* sem armazenamento */ }
const seen = () => !C.get().guia;
const markSeen = () => { C.set('guia', false); };

/* ícones de linha, 24 × 24 */
const ICONS = {
  ola: '<path d="M4 12h3l2-6 4 12 2-6h5"/>',
  midia: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="m7 15 3.5-3.5 2.5 2.5 2-2 2.5 3"/><circle cx="9" cy="9" r="1.3"/>',
  tempo: '<path d="M3.5 7h17M3.5 12h11M3.5 17h14"/><path d="M15 4v16" stroke-dasharray="2 2"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  ajuste: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  exportar: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14"/>',
  efeito: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15" /><path d="M12 7.5h4M12 11h6.5M12 14.5h6M12 18h3"/>',
  ferramenta: '<path d="M5 4l5 14 2-6 6-2z"/>',
  kit: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="3.5"/><rect x="4" y="13" width="7" height="7" rx="2"/><path d="M13 16.5h7M16.5 13v7"/>',
  modelo: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  dica: '<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5v.5h5v-.5c0-.6.3-1.1.7-1.5A5.5 5.5 0 0 0 12 3.5z"/>',
};
const icon = (k, cls) => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.ola}</svg>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let cur = null;   /* o tour aberto */

const targetOf = (s) => { if (!s.target) return null; const el = typeof s.target === 'function' ? s.target() : document.querySelector(s.target); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !el.closest('[hidden]') ? el : null; };

/* id: o software (guarda que já viu); steps: [{ target, title, text, tip, icon, start, done }]; force: abre mesmo já visto */
export function startTour(id, steps, { force = false } = {}) {
  if (cur || (!force && seen(id))) return;
  if (document.body.classList.contains('pm-on')) return;   /* a lista de Projetos na tela: começa quando abrir um projeto */
  /* espera as janelas do app (notas da versão, avisos de projeto) fecharem antes de começar */
  const busy = () => [...document.querySelectorAll('#patchDlg, .dlg, [role="dialog"]')].some((d) => !d.hidden && d.getBoundingClientRect().width > 0 && !d.closest('.tour'));
  if (busy()) { setTimeout(() => startTour(id, steps, { force }), 600); return; }
  const list = steps.filter((s) => !s.target || targetOf(s));
  if (!list.length) return;
  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<svg class="tour__dim" aria-hidden="true"><defs><mask id="tourMask"><rect width="100%" height="100%" fill="#fff"/><rect class="tour__hole" rx="12" fill="#000"/></mask></defs><rect class="tour__veil" width="100%" height="100%" mask="url(#tourMask)"/><rect class="tour__ring" rx="12"/></svg>
    <div class="tour__card" role="dialog" aria-modal="true" aria-labelledby="tourTitle"><div class="tour__bar"><i></i></div><div class="tour__arrow"></div><div class="tour__body"></div></div>`;
  document.body.append(root);
  cur = { id, list, i: 0, root, card: root.querySelector('.tour__card') };
  const keys = (e) => {
    if (!cur) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(); }
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest?.('button'))) { e.preventDefault(); e.stopImmediatePropagation(); go(cur.i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); go(cur.i - 1); }
    else if (!e.target.closest?.('.tour')) { e.stopImmediatePropagation(); }   /* os atalhos do editor esperam o tour */
  };
  const place = () => cur && layout();
  addEventListener('keydown', keys, true); addEventListener('resize', place);
  cur.off = () => { removeEventListener('keydown', keys, true); removeEventListener('resize', place); };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'next') go(cur.i + 1); else if (b.dataset.t === 'back') go(cur.i - 1); else finish();
  });
  go(0);
}
export function stopTour() { if (cur) finish(); }

function go(i) {
  if (!cur) return;
  if (i >= cur.list.length) { finish(); return; }
  cur.i = Math.max(0, i);
  const s = cur.list[cur.i], n = cur.list.length, first = cur.i === 0, last = cur.i === n - 1;
  s.start?.();
  cur.card.querySelector('.tour__body').innerHTML = `
    <div class="tour__head">${icon(s.icon, 'tour__ic')}<h2 class="tour__title" id="tourTitle">${esc(s.title)}</h2><span class="tour__n">${cur.i + 1}/${n}</span></div>
    <p class="tour__text">${esc(s.text)}</p>
    ${s.tip ? `<p class="tour__tip">${icon('dica', 'tour__tipic')}<span>${esc(s.tip)}</span></p>` : ''}
    <div class="tour__acts"><button class="tour__skip" type="button" data-t="skip">${last ? '' : 'Pular o tour'}</button>${first ? '' : '<button class="btn" type="button" data-t="back">Voltar</button>'}<button class="btn btn--lime" type="button" data-t="next">${first ? 'Começar o tour →' : last ? 'Entendi' : 'Próximo →'}</button></div>`;
  cur.card.querySelector('.tour__bar i').style.width = `${((cur.i + 1) / n) * 100}%`;
  cur.card.classList.remove('is-in'); void cur.card.offsetWidth; cur.card.classList.add('is-in');
  layout();
  cur.card.querySelector('[data-t=next]').focus({ preventScroll: true, focusVisible: false });
}

/* a parte acesa e o cartão do lado que couber (direita, esquerda, embaixo, em cima; senão dentro, no canto) */
function layout() {
  const s = cur.list[cur.i], el = targetOf(s), vw = innerWidth, vh = innerHeight, pad = 6, gap = 14, M = 12;
  const hole = cur.root.querySelector('.tour__hole'), ring = cur.root.querySelector('.tour__ring'), card = cur.card, arrow = card.querySelector('.tour__arrow');
  cur.root.classList.toggle('is-open', !el);
  const cw = card.offsetWidth, ch = card.offsetHeight;
  if (!el) {   /* boas-vindas: no canto de baixo, à direita, sem parte acesa */
    for (const r of [hole, ring]) Object.assign(r.style, { x: `${vw - M}px`, y: `${vh - M}px`, width: '0px', height: '0px' });
    Object.assign(card.style, { left: `${vw - cw - 24}px`, top: `${vh - ch - 24}px` }); arrow.hidden = true; return;
  }
  const b = el.getBoundingClientRect(), r = { l: Math.max(2, b.left - pad), t: Math.max(2, b.top - pad), r: Math.min(vw - 2, b.right + pad), b: Math.min(vh - 2, b.bottom + pad) };
  for (const x of [hole, ring]) Object.assign(x.style, { x: `${r.l}px`, y: `${r.t}px`, width: `${r.r - r.l}px`, height: `${r.b - r.t}px` });
  const clamp = (v, a, z) => Math.max(a, Math.min(z, v)), cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2;
  const opts = {
    right: r.r + gap + cw <= vw - M && { left: r.r + gap, top: clamp(cy - ch / 2, M, vh - ch - M) },
    left: r.l - gap - cw >= M && { left: r.l - gap - cw, top: clamp(cy - ch / 2, M, vh - ch - M) },
    bottom: r.b + gap + ch <= vh - M && { left: clamp(cx - cw / 2, M, vw - cw - M), top: r.b + gap },
    top: r.t - gap - ch >= M && { left: clamp(cx - cw / 2, M, vw - cw - M), top: r.t - gap - ch },
  };
  const order = s.side ? [s.side, 'right', 'left', 'bottom', 'top'] : ['right', 'left', 'bottom', 'top'];
  const side = order.find((k) => opts[k]);
  const pos = side ? opts[side] : { left: clamp(r.r - cw - 16, M, vw - cw - M), top: clamp(r.t + 16, M, vh - ch - M) };
  Object.assign(card.style, { left: `${pos.left}px`, top: `${pos.top}px` });
  arrow.hidden = !side; arrow.dataset.side = side || '';
  if (side === 'right' || side === 'left') arrow.style.top = `${clamp(cy - pos.top, 18, ch - 18)}px`, arrow.style.left = '';
  else if (side) arrow.style.left = `${clamp(cx - pos.left, 18, cw - 18)}px`, arrow.style.top = '';
}

function finish() {
  const c = cur; if (!c) return;
  cur = null; c.off(); markSeen(c.id);
  c.root.classList.add('is-out');
  setTimeout(() => c.root.remove(), 180);
}
