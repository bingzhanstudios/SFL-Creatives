// menubar.js: a barra de menus do topo (Arquivo, Editar…) e os menus do botão direito, desenhados pelo app
// (nada do menu nativo do Windows).
// initMenubar(el, menus): menus = [{ label, items: [{ label, run, key?, enabled?(), checked?(), sep? }] }].
// popupMenu(x, y, items): o mesmo menu, aberto no ponto do clique (botão direito).
// `key` é a combinação mostrada à direita (vem do mapa de teclas). Setas, Enter e Esc funcionam; Esc fecha sem
// abrir o menu de configurações; com um menu aberto, os atalhos do editor ficam quietos.
let current = null;   /* { list, close } do menu aberto agora (só um por vez) */

function buildList(items, close) {
  const list = document.createElement('div'); list.className = 'menubar__list emenu-block'; list.setAttribute('role', 'menu');
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { list.append(Object.assign(document.createElement('div'), { className: 'menubar__sep' })); continue; }
    const on = it.enabled ? it.enabled() : true, chk = it.checked ? it.checked() : null;
    const row = document.createElement('button');
    row.type = 'button'; row.className = 'menubar__item'; row.setAttribute('role', chk === null ? 'menuitem' : 'menuitemcheckbox');
    if (chk !== null) row.setAttribute('aria-checked', String(chk));
    row.disabled = !on;
    const key = typeof it.key === 'function' ? it.key() : it.key;
    row.innerHTML = `<span class="menubar__check" aria-hidden="true">${chk ? '✓' : ''}</span><span></span>${key ? `<kbd>${key}</kbd>` : '<span></span>'}`;
    row.children[1].textContent = typeof it.label === 'function' ? it.label() : it.label;
    if ('swatch' in it) { const sw = Object.assign(document.createElement('i'), { className: 'menubar__swatch' }); if (it.swatch) sw.style.background = it.swatch; row.children[1].prepend(sw); }   /* item de cor: a bolinha antes do nome (vazia = automática) */
    row.addEventListener('click', () => { close(); it.run?.(); });
    list.append(row);
  }
  return list;
}
function place(list, x, y) {
  document.body.append(list);
  list.style.left = `${Math.max(8, Math.min(x, innerWidth - list.offsetWidth - 8))}px`;
  list.style.top = `${Math.max(8, Math.min(y, innerHeight - list.offsetHeight - 8))}px`;
}
/* teclado e clique fora valem para qualquer menu aberto */
addEventListener('pointerdown', (e) => { if (current && !current.list.contains(e.target) && !current.owner?.contains(e.target)) current.close(); }, true);
addEventListener('keydown', (e) => {
  if (!current) return;
  const { list } = current, items = [...list.querySelectorAll('.menubar__item:not([disabled])')], cur = items.indexOf(document.activeElement);
  if (e.key === 'Escape') { e.preventDefault(); current.close(true); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); (items[cur + 1] || items[0])?.focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); (items[cur - 1] || items.at(-1))?.focus(); }
  else if (e.key === 'ArrowRight' && current.next) { e.preventDefault(); current.next(1); }
  else if (e.key === 'ArrowLeft' && current.next) { e.preventDefault(); current.next(-1); }
  /* Enter e espaço seguem acionando o item em foco; o resto não chega aos atalhos do editor */
  e.stopPropagation();
}, true);
addEventListener('resize', () => current?.close());

/* anchor: o botão que abriu (a lista fica presa a ele: embaixo, ou em cima se não couber); maxHeight: a lista rola
   em vez de ocupar a tela inteira (as de idioma têm mais de 30 itens) */
export function popupMenu(x, y, items, { anchor, maxHeight } = {}) {
  if (anchor && current?.owner === anchor) { current.close(); return; }   /* o mesmo botão de novo: recolhe a lista */
  current?.close();
  const close = () => { list.remove(); if (current?.list === list) current = null; };
  const list = buildList(items, close);
  current = { list, close, owner: anchor };
  if (maxHeight) list.style.maxHeight = `${maxHeight}px`;
  if (anchor) {
    document.body.append(list);
    const r = anchor.getBoundingClientRect(), below = innerHeight - r.bottom - 12, above = r.top - 12;
    const full = list.scrollHeight + (list.offsetHeight - list.clientHeight);   /* o conteúdo mais a borda: senão faltam 2 px e aparece a barra de rolar */
    const h = Math.min(full, maxHeight || Infinity, Math.max(below, above));
    list.style.maxHeight = `${h}px`;
    list.style.left = `${Math.max(8, Math.min(r.left, innerWidth - list.offsetWidth - 8))}px`;
    list.style.top = `${below >= h || below >= above ? r.bottom + 4 : r.top - 4 - h}px`;
    list.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' });
  } else place(list, x, y);
  list.querySelector('.menubar__item:not([disabled])')?.focus({ preventScroll: true });
}

export function initMenubar(el, menus) {
  el.innerHTML = menus.map((m, i) => `<button class="menubar__btn" type="button" data-m="${i}" aria-haspopup="menu" aria-expanded="false">${m.label}</button>`).join('');
  const btns = [...el.querySelectorAll('[data-m]')];
  let open = -1;
  function show(i, focusFirst) {
    current?.close();
    open = i;
    const b = btns[i];
    const close = (refocus) => {
      list.remove(); b.setAttribute('aria-expanded', 'false'); open = -1;
      if (current?.list === list) current = null;
      if (refocus) b.focus();
    };
    const list = buildList(menus[i].items, close);
    current = { list, close, owner: el, next: (d) => show((i + d + menus.length) % menus.length, true) };
    b.setAttribute('aria-expanded', 'true');
    const r = b.getBoundingClientRect();
    place(list, r.left, r.bottom + 6);
    if (focusFirst) list.querySelector('.menubar__item:not([disabled])')?.focus();
  }
  btns.forEach((b, i) => {
    b.addEventListener('click', () => (open === i ? current?.close() : show(i)));
    b.addEventListener('pointerenter', () => { if (open >= 0 && open !== i) show(i); });
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i, true); } });
  });
  return { close: () => current?.close() };
}
