// paineis.js — o jeito dos painéis de ajuste, igual em todos os softwares da safelayer (imagem, motion e vídeo):
//   · recolher: o título de cada bloco (.sec > .sec__head h2) vira um botão com setinha que abre e fecha o bloco;
//     "Recolher tudo" e "Abrir tudo" no topo do painel; o que ficou fechado é lembrado no navegador;
//   · valores editáveis: clicar no número de um ajuste (output.val ao lado do slider) abre um campo para digitar.

/* key: onde guardar no localStorage; root: onde procurar os blocos; all/none: botões de recolher e abrir tudo */
export function initFolds({ key, root = document, all, none, keyOf } = {}) {
  let folded = new Set(), fresh = true;   /* fresh: 1ª visita, valem os fechados de fábrica (data-fold-default) */
  try { const saved = localStorage.getItem(key); fresh = saved == null; folded = new Set(JSON.parse(saved || '[]')); } catch (e) { /* sem armazenamento: padrão */ }
  const idOf = keyOf || ((sec) => `${sec.dataset.only || sec.dataset.media || sec.dataset.source || ''}:${sec.querySelector(':scope > .sec__head h2').textContent.trim()}`);
  function fold(sec, closed) {
    sec.classList.toggle('is-folded', closed);
    sec.querySelector('.sec__fold').setAttribute('aria-expanded', String(!closed));
    closed ? folded.add(sec.dataset.fold) : folded.delete(sec.dataset.fold);
    try { localStorage.setItem(key, JSON.stringify([...folded])); } catch (e) { /* tudo bem */ }
  }
  root.querySelectorAll('.sec').forEach((sec) => {
    const h2 = sec.querySelector(':scope > .sec__head h2');
    if (!h2 || h2.querySelector('.sec__fold')) return;
    sec.dataset.fold = idOf(sec);
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'sec__fold', textContent: h2.textContent });
    h2.textContent = ''; h2.append(b);
    b.addEventListener('click', () => fold(sec, !sec.classList.contains('is-folded')));
    fold(sec, fresh ? sec.dataset.foldDefault === 'closed' : folded.has(sec.dataset.fold));
  });
  all?.addEventListener('click', () => root.querySelectorAll('.sec[data-fold]').forEach((sec) => fold(sec, true)));
  none?.addEventListener('click', () => root.querySelectorAll('.sec[data-fold]').forEach((sec) => fold(sec, false)));
}

/* clicar no número de um ajuste abre um campo para digitar; Enter ou sair do campo aplica, Esc desiste */
export function initValueEdit() {
  document.addEventListener('click', (e) => {
    const out = e.target.closest('.row > output.val, .sec__head > output.val');
    if (!out) return;
    const range = out.closest('.row')?.querySelector('input.range') || out.closest('.sec')?.querySelector(':scope > input.range');
    if (!range || range.disabled) return;
    e.preventDefault();   /* o rótulo não leva o foco para o slider */
    const box = Object.assign(document.createElement('input'), { type: 'number', className: 'val val--edit', min: range.min, max: range.max, step: range.step || 1, value: range.value });
    box.setAttribute('aria-label', range.getAttribute('aria-label') || out.closest('.row')?.querySelector('span')?.textContent || 'valor');
    out.hidden = true; out.after(box); box.focus(); box.select();
    let closed = false;
    const close = (keep) => {
      if (closed) return; closed = true;
      if (keep && box.value !== '' && Number.isFinite(+box.value)) {
        range.value = Math.min(+range.max, Math.max(+range.min, +box.value));
        range.dispatchEvent(new Event('input', { bubbles: true }));
        range.dispatchEvent(new Event('change', { bubbles: true }));
      }
      box.remove(); out.hidden = false;
    };
    box.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') close(true); else if (ev.key === 'Escape') { ev.preventDefault(); close(false); } });
    box.addEventListener('blur', () => close(true));
  });
}
