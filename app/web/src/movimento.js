// movimento.js — as micro-interações que o CSS sozinho não faz (os três softwares e o início usam).
// · Segmentos (.seg): o fundo do item escolhido desliza até o novo, em vez de trocar seco (como nos apps da Apple,
//   no Linear e no Figma). Vale para todo segmento com um item só escolhido (aria-pressed); com vários escolhidos
//   (botões de liga/desliga), cada um volta a ter o próprio fundo.
// · Respeita "Animações reduzidas" (configurações) e o "reduzir movimento" do sistema: aí o fundo só pula.
const calm = () => document.documentElement.classList.contains('is-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const pending = new Map();   /* segmento → com animação? (um ajuste por quadro) */
let frame = 0;

function place(seg, animate) {
  const items = [...seg.children].filter((x) => x.hasAttribute('aria-pressed') && !x.hidden);
  const on = items.filter((x) => x.getAttribute('aria-pressed') === 'true');
  let pill = seg.querySelector(':scope > .seg__pill');
  if (on.length !== 1 || items.length < 2 || !on[0].offsetWidth) {   /* nada, mais de um escolhido ou escondido: sem fundo deslizante */
    seg.classList.remove('has-pill'); if (pill) pill.style.opacity = '0';
    return;
  }
  if (!pill) { pill = Object.assign(document.createElement('span'), { className: 'seg__pill' }); pill.setAttribute('aria-hidden', 'true'); seg.prepend(pill); animate = false; }
  const el = on[0], first = !seg.classList.contains('has-pill');
  pill.style.transition = animate && !first && !calm() ? '' : 'none';
  Object.assign(pill.style, { opacity: '1', width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px`, transform: `translate(${el.offsetLeft}px, ${el.offsetTop}px)` });
  seg.classList.add('has-pill');
  if (pill.style.transition === 'none') { void pill.offsetWidth; pill.style.transition = ''; }
}
function queue(seg, animate) {
  if (!seg || seg.matches('.seg--nopill, .strip__btns')) return;   /* botões do mixer têm cores próprias (mudo, solo, EQ) */
  pending.set(seg, (pending.get(seg) ?? false) || animate);
  frame ||= requestAnimationFrame(() => { frame = 0; for (const [s, a] of pending) place(s, a); pending.clear(); });
}

const sizes = new ResizeObserver((es) => { for (const e of es) queue(e.target, false); });   /* painel mudou de tamanho, aba apareceu */
function watch(seg) { if (seg.dataset.pill) return; seg.dataset.pill = '1'; sizes.observe(seg); queue(seg, false); }

export function initMotion() {
  document.querySelectorAll('.seg').forEach(watch);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') { const seg = m.target.parentElement; if (seg?.classList.contains('seg')) queue(seg, m.attributeName === 'aria-pressed'); continue; }
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.classList.contains('seg')) watch(n);
        n.querySelectorAll?.('.seg').forEach(watch);
        if (n.parentElement?.classList.contains('seg')) queue(n.parentElement, false);   /* itens trocados (ex.: layouts de texto) */
      }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
}
