// janela.js: o layout do Safelayer Cut, montado por quem usa (como nos editores profissionais).
// Três colunas em cima (esquerda, meio, direita) e a linha do tempo sempre embaixo, como no Premiere e no DaVinci:
// - Biblioteca (lib), visualizador (view) e inspetor/mixer (insp) vão para qualquer coluna (dois ou três na mesma
//   coluna ficam empilhados, com divisória), viram janela solta ou, menos o visualizador, ficam escondidos.
//   A coluna com o visualizador estica; as outras têm a largura do painel (divisórias arrastáveis).
// - A linha do tempo não sai do lugar: só muda de altura (a posição das faixas é a mesma em todo layout).
// - Arrastar pelo pegador (os pontinhos) desgruda o painel: ele vira uma janela solta que segue o mouse, e as
//   áreas de encaixe aparecem; soltar numa delas encaixa ali, soltar fora deixa como janela. Clicar no pegador
//   abre o menu com as mesmas opções. A janela solta se move pela barra, muda de tamanho pelo canto e tem Encaixar.
// - Tudo fica guardado (localStorage). As janelas soltas são desenhadas pelo app (nada nativo do Windows).
import { popupMenu } from '../menubar.js';

const KEY = 'safelayer:janela-video3', OLD = 'safelayer:janela-video2';
const NAMES = { lib: 'Biblioteca', view: 'Visualizador', insp: 'Inspetor e mixer' };
const COLS = ['esquerda', 'meio', 'direita'], COL_NAME = { esquerda: 'à esquerda', meio: 'no meio', direita: 'à direita' };
const L0 = { lib: 300, view: 520, insp: 330, tl: 300, stack: {}, slots: { lib: 'esquerda', view: 'meio', insp: 'direita' }, last: { lib: 'esquerda', view: 'meio', insp: 'direita' }, win: {} };
const GRIP = '<svg viewBox="0 0 10 16" aria-hidden="true"><circle cx="3" cy="3" r="1.3"/><circle cx="7" cy="3" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="7" cy="8" r="1.3"/><circle cx="3" cy="13" r="1.3"/><circle cx="7" cy="13" r="1.3"/></svg>';

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v) return { ...L0, ...v, slots: { ...L0.slots, ...v.slots }, last: { ...L0.last, ...v.last }, stack: { ...v.stack }, win: { ...v.win } };
    const o = JSON.parse(localStorage.getItem(OLD) || 'null');   /* o layout da versão anterior: lados e janelas da biblioteca e do inspetor */
    if (o) {
      const l = structuredClone(L0);
      for (const k of ['lib', 'insp']) { l[k] = o[k] || l[k]; if (o.slots?.[k]) l.slots[k] = o.slots[k]; if (o.last?.[k]) l.last[k] = o.last[k]; if (o.win?.[k]) l.win[k] = o.win[k]; }
      l.tl = o.tl || l.tl;
      return l;
    }
  } catch (e) { /* padrão */ }
  return structuredClone(L0);
}

/* opts: { grid, panels: { lib, view, insp }, tl, onChange(), minInsp() (largura mínima do inspetor, o mixer pede
   mais), announce(texto) } */
export function initLayout(opts) {
  const { grid, panels } = opts;
  let lay = load();
  const docks = Object.fromEntries(COLS.map((c) => [c, grid.querySelector(`[data-dock="${c}"]`)]));
  const wins = {};

  /* pegador em cada painel */
  for (const [k, el] of Object.entries(panels)) {
    const g = Object.assign(document.createElement('button'), { type: 'button', className: 'dockgrip', innerHTML: GRIP });
    g.setAttribute('aria-label', `Mover ${NAMES[k].toLowerCase()}`); g.dataset.title = 'Arraste para mover ou soltar em janela, clique para as opções';
    (el.querySelector('[data-grip]') || el).prepend(g);
    g.addEventListener('pointerdown', (e) => drag(e, k, g));
  }

  const clampW = (k, v) => (k === 'tl' ? Math.max(150, Math.min(Math.round((innerHeight - 90) * 0.55), innerHeight - 56 - 240, v)) :   /* a linha do tempo fica com no máximo 55% da altura: o visualizador não some em tela baixa */ Math.max(220, Math.min(k === 'lib' ? 560 : k === 'view' ? 1400 : 680, v)));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(lay)); } catch (e) { /* tudo bem */ } };
  const inCol = (c) => ['lib', 'view', 'insp'].filter((k) => lay.slots[k] === c);
  const widthOf = (k) => (k === 'insp' ? Math.max(lay.insp, opts.minInsp()) : lay[k]);

  /* ---------- janela solta ---------- */
  function winOf(k) {
    if (wins[k]) return wins[k];
    const w = document.createElement('div');
    w.className = `fwin fwin--${k}`;
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', NAMES[k]);
    w.innerHTML = `<div class="fwin__head"><span class="fwin__title">${NAMES[k]}</span><button class="chip fwin__dock" type="button">Encaixar</button>${k === 'view' ? '' : '<button class="iconbtn fwin__hide" type="button" aria-label="Esconder">×</button>'}</div><div class="fwin__body"></div><span class="fwin__size" aria-hidden="true"></span>`;
    document.body.append(w);
    w.querySelector('.fwin__head').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) drag(e, k, null, true); });
    w.querySelector('.fwin__dock').addEventListener('click', () => set(k, lay.last[k]));
    w.querySelector('.fwin__hide')?.addEventListener('click', () => set(k, 'oculto'));
    w.querySelector('.fwin__size').addEventListener('pointerdown', (e) => resizeWin(e, k));
    w.addEventListener('pointerdown', () => front(k), true);
    return (wins[k] = w);
  }
  let z = 30;
  const front = (k) => { if (wins[k]) wins[k].style.zIndex = String(++z); };
  function defWin(k) {
    const W = innerWidth, H = innerHeight;
    if (k === 'view') return { x: Math.round(W * 0.3), y: 90, w: Math.round(W * 0.42), h: Math.round(H * 0.46) };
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
    const mv = (ev) => { r.w = w0 + ev.clientX - x0; r.h = h0 + ev.clientY - y0; placeWin(k); changed(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('is-resizing'); save(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }

  /* ---------- montar ---------- */
  function apply(store = true) {
    const s = lay.slots;
    if (!COLS.includes(s.view) && s.view !== 'janela') s.view = 'meio';   /* o visualizador nunca some */
    /* cada painel no seu lugar (mover o elemento não perde nada: os ouvintes vão junto) */
    for (const k of Object.keys(panels)) {
      const el = panels[k];
      el.classList.toggle('is-gone', s[k] === 'oculto');
      if (s[k] === 'janela') { const w = winOf(k); w.querySelector('.fwin__body').append(el); w.hidden = false; placeWin(k); }
      else if (wins[k]) wins[k].hidden = true;
    }
    /* cada coluna: os painéis empilhados na ordem biblioteca, visualizador, inspetor, com divisórias */
    for (const c of COLS) {
      const d = docks[c], here = inCol(c);
      d.querySelectorAll('.split--v').forEach((x) => x.remove());
      here.forEach((k, i) => {
        d.append(panels[k]);
        if (i < here.length - 1) {
          const sp = Object.assign(document.createElement('div'), { className: 'split split--v' });
          sp.setAttribute('role', 'separator'); sp.setAttribute('aria-orientation', 'horizontal'); sp.dataset.title = 'Arraste para dividir a altura';
          d.append(sp); sp.addEventListener('pointerdown', (e) => stackDrag(e, d, c, here, i));
        }
      });
      const fr = stackOf(c, here.length);
      here.forEach((k, i) => { panels[k].style.flex = `${fr[i]} 1 0`; });
      d.dataset.n = String(here.length);
    }
    sizes();
    if (store) save();
    opts.onChange();
  }
  /* só as medidas da grade (larguras das colunas e altura da linha do tempo), sem mexer nos painéis: é o que roda
     enquanto se arrasta uma divisória. Antes o arrasto remontava a tela inteira a cada movimento do mouse, e os
     painéis piscavam vazios (30/11/2026) */
  function sizes() {
    /* tela pequena (notebook): as larguras salvas vêm de uma tela maior e não cabiam (o Inspetor saía cortado e o
       visualizador sumia). As laterais encolhem na mesma proporção até um mínimo e o visualizador fica com o resto;
       o que foi salvo não muda: numa tela grande, tudo volta ao tamanho escolhido */
    const W = grid.clientWidth || innerWidth, MIN = { lib: 200, insp: 260, view: 220 };
    const want = COLS.map((c) => { const here = inCol(c); return !here.length || here.includes('view') ? 0 : Math.max(...here.map(widthOf)); });
    const mins = COLS.map((c, i) => (want[i] ? Math.max(...inCol(c).map((k) => MIN[k] || 200)) : 0));
    const fixed = want.reduce((a, b) => a + b, 0), hasView = COLS.some((c) => inCol(c).includes('view'));
    let viewMin = hasView ? 360 : 240;
    const room = W - 10 - viewMin;
    let px = want;
    if (fixed > room) {
      const k = Math.max(0, room) / fixed;
      px = want.map((v, i) => (v ? Math.max(mins[i], Math.round(v * k)) : 0));
      const left = W - 10 - px.reduce((a, b) => a + b, 0); if (left < viewMin) viewMin = Math.max(240, left);
    }
    const cols = COLS.map((c, i) => { const here = inCol(c); return !here.length ? '0px' : here.includes('view') ? `minmax(${viewMin}px, 1fr)` : `${px[i]}px`; });
    /* sem o visualizador encaixado, o meio estica (ou a coluna mais à direita que tiver painel) */
    if (!cols.some((x) => x.includes('fr'))) { const i = cols[1] !== '0px' ? 1 : cols.findLastIndex((x) => x !== '0px'); if (i >= 0) cols[i] = 'minmax(240px, 1fr)'; }
    const on = cols.map((x) => x !== '0px');
    grid.style.gridTemplateColumns = `${cols[0]} ${on[0] && (on[1] || on[2]) ? '5px' : '0px'} ${cols[1]} ${on[2] && on[1] ? '5px' : '0px'} ${cols[2]}`;
    grid.classList.toggle('no-l', !(on[0] && (on[1] || on[2]))); grid.classList.toggle('no-r', !(on[2] && on[1]));
    grid.style.setProperty('--tl-h', `${clampW('tl', lay.tl)}px`);
  }
  /* o resto do app (prévia, linha do tempo) redesenha no máximo uma vez por quadro da tela durante o arrasto */
  let raf = 0;
  const changed = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; opts.onChange(); }); };
  /* as alturas de uma coluna empilhada (frações que somam 1) */
  function stackOf(c, n) {
    const v = lay.stack[c];
    return Array.isArray(v) && v.length === n ? v : Array(n).fill(1 / Math.max(1, n));
  }

  /* divisória entre dois painéis da mesma coluna */
  function stackDrag(e, d, c, here, i) {
    e.preventDefault();
    const r = d.getBoundingClientRect(), fr = [...stackOf(c, here.length)], pair = fr[i] + fr[i + 1], before = fr.slice(0, i).reduce((a, b) => a + b, 0);
    document.body.classList.add('is-resizing', 'is-resizing-row');
    const mv = (ev) => {
      const k = Math.max(0.1, Math.min(pair - 0.1, (ev.clientY - r.top) / r.height - before));
      fr[i] = k; fr[i + 1] = pair - k; lay.stack[c] = fr;
      here.forEach((p, j) => { panels[p].style.flex = `${fr[j]} 1 0`; }); changed();
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('is-resizing', 'is-resizing-row'); save(); opts.onChange(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  }

  /* divisórias: a da esquerda e a da direita mudam a largura da coluna que não estica; a de baixo, a altura da
     linha do tempo */
  grid.querySelectorAll('[data-split]').forEach((sp) => {
    sp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const which = sp.dataset.split, x0 = e.clientX, y0 = e.clientY;
      let keys, sign;
      if (which === 'tl') { keys = ['tl']; sign = -1; }
      else {
        const [a, b] = which === 'l' ? ['esquerda', 'meio'] : ['meio', 'direita'];
        const flexA = inCol(a).includes('view') || (!inCol(b).includes('view') && a === 'meio');
        const col = flexA ? b : a; keys = inCol(col).filter((k) => k !== 'view').concat(inCol(col).includes('view') ? ['view'] : []);
        sign = col === a ? 1 : -1;
      }
      if (!keys.length) return;
      const v0 = which === 'tl' ? lay.tl : Math.max(...keys.map(widthOf));
      sp.setPointerCapture(e.pointerId); sp.classList.add('is-drag'); document.body.classList.add('is-resizing'); if (which === 'tl') document.body.classList.add('is-resizing-row');
      const mv = (ev) => { const v = v0 + sign * (which === 'tl' ? ev.clientY - y0 : ev.clientX - x0); for (const k of keys) lay[k] = clampW(k, v); sizes(); changed(); };
      const up = () => { sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); sp.classList.remove('is-drag'); document.body.classList.remove('is-resizing', 'is-resizing-row'); sizes(); save(); opts.onChange(); };   /* soltar só guarda: nada se remonta */
      sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up);
    });
    sp.addEventListener('dblclick', () => { if (sp.dataset.split === 'tl') lay.tl = L0.tl; else for (const k of ['lib', 'view', 'insp']) lay[k] = L0[k]; apply(); });
  });

  /* ---------- arrastar: desgruda, mostra onde encaixa ---------- */
  const zones = document.createElement('div');
  zones.className = 'dockzones'; zones.hidden = true; document.body.append(zones);
  function showZones() {
    const r = docks.esquerda.parentElement.getBoundingClientRect(), top = r.top, h = Math.max(160, (opts.tl?.getBoundingClientRect().top || r.bottom) - r.top);
    const w = Math.min(160, r.width / 5);
    const list = [['esquerda', 'Encaixar à esquerda', r.left, top, w, h], ['meio', 'Encaixar no meio', r.left + r.width / 2 - w / 2, top, w, h], ['direita', 'Encaixar à direita', r.right - w, top, w, h]];
    zones.innerHTML = list.map(([id, label, x, y, ww, hh]) => `<div class="dockzone" data-zone="${id}" style="left:${x}px;top:${y}px;width:${ww}px;height:${hh}px"><span>${label}</span></div>`).join('');
    zones.hidden = false;
  }
  const zoneAt = (x, y) => [...zones.children].find((z) => { const r = z.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })?.dataset.zone || null;

  function drag(e, k, grip) {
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
        front(k); showZones(); document.body.classList.add('is-docking');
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
    if (COLS.includes(slot)) lay.last[k] = slot;
    lay.slots[k] = slot; apply();
    opts.announce(slot === 'janela' ? `${NAMES[k]} em janela solta` : slot === 'oculto' ? `${NAMES[k]} escondido` : `${NAMES[k]} ${COL_NAME[slot]}`);
  }
  function menu(k, el) {
    const r = el.getBoundingClientRect(), s = lay.slots[k];
    const items = [
      ...COLS.map((c) => ({ label: `Encaixar ${COL_NAME[c]}`, checked: () => s === c, run: () => set(k, c) })),
      { label: 'Soltar em janela', checked: () => s === 'janela', run: () => set(k, 'janela') },
      k !== 'view' && { sep: true }, k !== 'view' && { label: 'Esconder', run: () => set(k, 'oculto') },
    ];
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
      const flip = (x) => (x === 'esquerda' ? 'direita' : x === 'direita' ? 'esquerda' : x);
      for (const k of ['lib', 'view', 'insp']) { lay.slots[k] = flip(lay.slots[k]); lay.last[k] = flip(lay.last[k]); }
      apply();
    },
  };
}
