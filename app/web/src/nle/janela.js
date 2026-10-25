// janela.js — o layout do safelayer vídeo, montado por quem usa (como nos editores profissionais).
// Painéis: biblioteca (lib), inspetor/mixer (insp) e linha do tempo (tl); o visualizador fica no meio.
// · Biblioteca e inspetor encaixam à esquerda ou à direita (os dois no mesmo lado ficam empilhados, com divisória),
//   viram janela solta ou ficam escondidos. A linha do tempo encaixa embaixo ou em cima, ou vira janela solta.
// · Arrastar pelo pegador (os pontinhos) desgruda o painel: ele vira uma janela solta que segue o mouse, e as
//   áreas de encaixe aparecem; soltar numa delas encaixa ali, soltar fora deixa como janela. Clicar no pegador
//   abre o menu com as mesmas opções. A janela solta se move pela barra, muda de tamanho pelo canto e tem Encaixar.
// · Tudo fica guardado (localStorage). As janelas soltas são desenhadas pelo app (nada nativo do Windows).
import { popupMenu } from '../menubar.js';

const KEY = 'safelayer:janela-video2', OLD = 'safelayer:janela-video';
const NAMES = { lib: 'Biblioteca', insp: 'Inspetor e mixer', tl: 'Linha do tempo' };
const SIDE = { esquerda: 'esquerda', direita: 'direita' };
const L0 = { lib: 300, insp: 330, tl: 300, stack: 0.5, slots: { lib: 'esquerda', insp: 'direita', tl: 'baixo' }, last: { lib: 'esquerda', insp: 'direita', tl: 'baixo' }, win: {} };
const GRIP = '<svg viewBox="0 0 10 16" aria-hidden="true"><circle cx="3" cy="3" r="1.3"/><circle cx="7" cy="3" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="7" cy="8" r="1.3"/><circle cx="3" cy="13" r="1.3"/><circle cx="7" cy="13" r="1.3"/></svg>';

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v) return { ...L0, ...v, slots: { ...L0.slots, ...v.slots }, last: { ...L0.last, ...v.last }, win: { ...v.win } };
    const o = JSON.parse(localStorage.getItem(OLD) || 'null');   /* o layout da versão anterior (lados, em cima, escondidos) */
    if (o) {
      const l = { ...L0, lib: o.lib || 300, insp: o.insp || 330, tl: o.tl || 300, slots: { ...L0.slots }, last: { ...L0.last }, win: {} };
      if (o.lados) { l.slots.lib = l.last.lib = 'direita'; l.slots.insp = l.last.insp = 'esquerda'; }
      if (o.tlCima) l.slots.tl = l.last.tl = 'cima';
      if (o.semLib) l.slots.lib = 'oculto';
      if (o.semInsp) l.slots.insp = 'oculto';
      return l;
    }
  } catch (e) { /* padrão */ }
  return structuredClone(L0);
}

/* opts: { grid, panels: { lib, insp, tl }, onChange(), minInsp() (largura mínima do inspetor, o mixer pede mais),
   announce(texto) } */
export function initLayout(opts) {
  const { grid, panels } = opts;
  let lay = load();
  const docks = { esquerda: grid.querySelector('[data-dock="esquerda"]'), direita: grid.querySelector('[data-dock="direita"]') };
  const wins = {};

  /* pegador em cada painel */
  for (const [k, el] of Object.entries(panels)) {
    const g = Object.assign(document.createElement('button'), { type: 'button', className: 'dockgrip', innerHTML: GRIP });
    g.setAttribute('aria-label', `Mover ${NAMES[k].toLowerCase()}`); g.dataset.title = 'Arraste para mover ou soltar em janela · clique para as opções';
    (el.querySelector('[data-grip]') || el).prepend(g);
    g.addEventListener('pointerdown', (e) => drag(e, k, g));
  }

  const clampW = (k, v) => (k === 'tl' ? Math.max(150, Math.min(innerHeight - 56 - 240, v)) : Math.max(220, Math.min(k === 'lib' ? 560 : 680, v)));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(lay)); } catch (e) { /* tudo bem */ } };

  /* ---------- janela solta ---------- */
  function winOf(k) {
    if (wins[k]) return wins[k];
    const w = document.createElement('div');
    w.className = `fwin fwin--${k}`;
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', NAMES[k]);
    w.innerHTML = `<div class="fwin__head"><span class="fwin__title">${NAMES[k]}</span><button class="chip fwin__dock" type="button">Encaixar</button><button class="iconbtn fwin__hide" type="button" aria-label="Esconder">×</button></div><div class="fwin__body"></div><span class="fwin__size" aria-hidden="true"></span>`;
    document.body.append(w);
    w.querySelector('.fwin__head').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) drag(e, k, null, true); });
    w.querySelector('.fwin__dock').addEventListener('click', () => set(k, lay.last[k]));
    w.querySelector('.fwin__hide').addEventListener('click', () => set(k, k === 'tl' ? lay.last.tl : 'oculto'));
    w.querySelector('.fwin__size').addEventListener('pointerdown', (e) => resizeWin(e, k));
    w.addEventListener('pointerdown', () => front(k), true);
    return (wins[k] = w);
  }
  let z = 30;
  const front = (k) => { if (wins[k]) wins[k].style.zIndex = String(++z); };
  function defWin(k) {
    const W = innerWidth, H = innerHeight;
    if (k === 'tl') return { x: Math.round(W * 0.12), y: Math.round(H * 0.5), w: Math.round(W * 0.76), h: Math.round(H * 0.38) };
    return { x: k === 'lib' ? 40 : W - 420, y: 90, w: k === 'lib' ? 330 : 380, h: Math.min(620, H - 140) };
  }
  function placeWin(k) {
    const r = lay.win[k] ||= defWin(k), w = wins[k];
    r.w = Math.max(260, Math.min(innerWidth - 16, r.w)); r.h = Math.max(180, Math.min(innerHeight - 16, r.h));
    r.x = Math.max(8 - r.w + 120, Math.min(innerWidth - 120, r.x)); r.y = Math.max(8, Math.min(innerHeight - 40, r.y));   /* sempre sobra um pedaço para pegar */
    Object.assign(w.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  }
  function resizeWin(e, k) {
    e.preventDefault(); e.stopPropagation();
    const r = lay.win[k], x0 = e.clientX, y0 = e.clientY, w0 = r.w, h0 = r.h;
    document.body.classList.add('is-resizing');
    const mv = (ev) => { r.w = w0 + ev.clientX - x0; r.h = h0 + ev.clientY - y0; placeWin(k); opts.onChange(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('is-resizing'); save(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }

  /* ---------- montar ---------- */
  function apply(store = true) {
    const s = lay.slots;
    /* cada painel no seu lugar (mover o elemento não perde nada: os ouvintes vão junto) */
    for (const k of ['lib', 'insp']) {
      const el = panels[k];
      el.classList.toggle('is-gone', s[k] === 'oculto');
      if (s[k] === 'janela') { const w = winOf(k); w.querySelector('.fwin__body').append(el); w.hidden = false; placeWin(k); }
      else { if (SIDE[s[k]]) docks[s[k]].append(el); if (wins[k]) wins[k].hidden = true; }
    }
    /* ordem no lado: biblioteca em cima, inspetor embaixo, com a divisória no meio */
    for (const [side, d] of Object.entries(docks)) {
      const here = ['lib', 'insp'].filter((k) => s[k] === side);
      d.querySelector('.split--v')?.remove();
      here.forEach((k) => d.append(panels[k]));
      if (here.length === 2) {
        const sp = Object.assign(document.createElement('div'), { className: 'split split--v' });
        sp.setAttribute('role', 'separator'); sp.setAttribute('aria-orientation', 'horizontal'); sp.dataset.title = 'Arraste para dividir a altura';
        panels.lib.after(sp); sp.addEventListener('pointerdown', (e) => stackDrag(e, d));
        panels.lib.style.flex = `${lay.stack} 1 0`; panels.insp.style.flex = `${1 - lay.stack} 1 0`;
      } else here.forEach((k) => { panels[k].style.flex = '1 1 0'; });
      d.dataset.n = String(here.length);
      const wide = here.map((k) => (k === 'insp' ? Math.max(lay.insp, opts.minInsp()) : lay.lib));
      grid.style.setProperty(side === 'esquerda' ? '--l-w' : '--r-w', here.length ? `${Math.max(...wide)}px` : '0px');
      grid.classList.toggle(side === 'esquerda' ? 'no-l' : 'no-r', !here.length);
    }
    /* linha do tempo */
    const tl = panels.tl;
    if (s.tl === 'janela') { const w = winOf('tl'); w.querySelector('.fwin__body').append(tl); w.hidden = false; placeWin('tl'); }
    else { grid.append(tl); if (wins.tl) wins.tl.hidden = true; }
    grid.dataset.tl = s.tl;
    grid.style.setProperty('--tl-h', `${clampW('tl', lay.tl)}px`);
    if (store) save();
    opts.onChange();
  }

  /* divisória entre os dois painéis do mesmo lado */
  function stackDrag(e, d) {
    e.preventDefault();
    const r = d.getBoundingClientRect();
    document.body.classList.add('is-resizing', 'row');
    const mv = (ev) => { lay.stack = Math.max(0.15, Math.min(0.85, (ev.clientY - r.top) / r.height)); panels.lib.style.flex = `${lay.stack} 1 0`; panels.insp.style.flex = `${1 - lay.stack} 1 0`; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('is-resizing', 'row'); save(); opts.onChange(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }

  /* divisórias das bordas: largura de cada lado e altura da linha do tempo */
  grid.querySelectorAll('[data-split]').forEach((sp) => {
    sp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const which = sp.dataset.split, x0 = e.clientX, y0 = e.clientY;
      const keys = which === 'tl' ? ['tl'] : ['lib', 'insp'].filter((k) => lay.slots[k] === (which === 'l' ? 'esquerda' : 'direita'));
      if (!keys.length) return;
      const v0 = which === 'tl' ? lay.tl : parseFloat(getComputedStyle(grid).getPropertyValue(which === 'l' ? '--l-w' : '--r-w')) || 300;
      const sign = which === 'l' ? 1 : which === 'r' ? -1 : lay.slots.tl === 'cima' ? 1 : -1;
      sp.setPointerCapture(e.pointerId); sp.classList.add('is-drag'); document.body.classList.add('is-resizing'); if (which === 'tl') document.body.classList.add('row');
      const mv = (ev) => { const v = v0 + sign * (which === 'tl' ? ev.clientY - y0 : ev.clientX - x0); for (const k of keys) lay[k] = clampW(k, v); apply(false); };
      const up = () => { sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); sp.classList.remove('is-drag'); document.body.classList.remove('is-resizing', 'row'); apply(); };
      sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up);
    });
    sp.addEventListener('dblclick', () => { const w = sp.dataset.split; if (w === 'tl') lay.tl = L0.tl; else for (const k of ['lib', 'insp']) if (lay.slots[k] === (w === 'l' ? 'esquerda' : 'direita')) lay[k] = L0[k]; apply(); });
  });

  /* ---------- arrastar: desgruda, mostra onde encaixa ---------- */
  const zones = document.createElement('div');
  zones.className = 'dockzones'; zones.hidden = true; document.body.append(zones);
  function showZones(k) {
    const r = grid.getBoundingClientRect(), list = k === 'tl'
      ? [['cima', 'Encaixar em cima', r.left, r.top, r.width, 110], ['baixo', 'Encaixar embaixo', r.left, r.bottom - 110, r.width, 110]]
      : [['esquerda', 'Encaixar à esquerda', r.left, r.top, 130, r.height], ['direita', 'Encaixar à direita', r.right - 130, r.top, 130, r.height]];
    zones.innerHTML = list.map(([id, label, x, y, w, h]) => `<div class="dockzone" data-zone="${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><span>${label}</span></div>`).join('');
    zones.hidden = false;
  }
  const zoneAt = (x, y) => [...zones.children].find((z) => { const r = z.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.dataset.zone || null;

  function drag(e, k, grip, fromWin = false) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX, sy = e.clientY;
    let moving = false, off = null;
    const mv = (ev) => {
      if (!moving) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        moving = true;
        if (lay.slots[k] !== 'janela') {   /* desgruda: vira janela sob o mouse */
          const d = defWin(k); lay.win[k] = { ...(lay.win[k] || d), x: ev.clientX - 60, y: ev.clientY - 16 };
          lay.slots[k] = 'janela'; apply(false);
        }
        const r = lay.win[k]; off = { x: ev.clientX - r.x, y: ev.clientY - r.y };
        front(k); showZones(k); document.body.classList.add('is-docking');
      }
      const r = lay.win[k]; r.x = ev.clientX - off.x; r.y = ev.clientY - off.y; placeWin(k);
      const zn = zoneAt(ev.clientX, ev.clientY);
      zones.querySelectorAll('.dockzone').forEach((z) => z.classList.toggle('is-on', z.dataset.zone === zn));
    };
    const up = (ev) => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
      if (!moving) { if (grip) menu(k, grip); return; }
      const zn = zoneAt(ev.clientX, ev.clientY);
      zones.hidden = true; document.body.classList.remove('is-docking');
      if (zn) set(k, zn);
      else {   /* solta: cabe inteira na tela (sobe se passar da borda de baixo, encolhe se for maior que a tela) */
        const r = lay.win[k]; r.h = Math.min(r.h, innerHeight - 16); r.y = Math.min(r.y, innerHeight - 8 - r.h); placeWin(k);
        save(); opts.onChange(); opts.announce(`${NAMES[k]} em janela solta`);
      }
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }

  function set(k, slot) {
    if (slot !== 'janela' && slot !== 'oculto') lay.last[k] = slot;
    lay.slots[k] = slot; apply();
    opts.announce(slot === 'janela' ? `${NAMES[k]} em janela solta` : slot === 'oculto' ? `${NAMES[k]} escondido` : `${NAMES[k]}: ${slot}`);
  }
  function menu(k, el) {
    const r = el.getBoundingClientRect(), s = lay.slots[k];
    const items = k === 'tl'
      ? [{ label: 'Encaixar embaixo', checked: () => s === 'baixo', run: () => set(k, 'baixo') }, { label: 'Encaixar em cima', checked: () => s === 'cima', run: () => set(k, 'cima') }, { label: 'Soltar em janela', checked: () => s === 'janela', run: () => set(k, 'janela') }]
      : [{ label: 'Encaixar à esquerda', checked: () => s === 'esquerda', run: () => set(k, 'esquerda') }, { label: 'Encaixar à direita', checked: () => s === 'direita', run: () => set(k, 'direita') }, { label: 'Soltar em janela', checked: () => s === 'janela', run: () => set(k, 'janela') }, { sep: true }, { label: 'Esconder', run: () => set(k, 'oculto') }];
    popupMenu(r.left, r.bottom + 4, [...items, { sep: true }, { label: 'Restaurar o layout', run: reset }]);
  }
  function reset() { for (const w of Object.values(wins)) w.hidden = true; lay = structuredClone(L0); apply(); opts.announce('Layout restaurado'); }

  addEventListener('resize', () => { for (const k of Object.keys(wins)) if (lay.slots[k] === 'janela') placeWin(k); apply(false); });
  apply(false);

  return {
    apply, reset, set, menu,
    slot: (k) => lay.slots[k],
    /* mostrar/esconder pelo menu Janela: volta para onde estava */
    toggle(k) { set(k, lay.slots[k] === 'oculto' ? lay.last[k] : 'oculto'); },
    float(k) { set(k, lay.slots[k] === 'janela' ? lay.last[k] : 'janela'); },
    swap() {
      const a = lay.slots.lib, b = lay.slots.insp, flip = (x) => (x === 'esquerda' ? 'direita' : x === 'direita' ? 'esquerda' : x);
      lay.slots.lib = flip(a); lay.slots.insp = flip(b); lay.last.lib = flip(lay.last.lib); lay.last.insp = flip(lay.last.insp); apply();
    },
  };
}
