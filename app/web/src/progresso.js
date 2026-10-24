// progresso.js — a caixa de progresso do app (desenho da equipe): título, barra verde sobre um trilho listrado,
// embaixo o que está acontecendo com o percentual ("Gravando 42%") e os números à direita, e Cancelar.
// Sem percentual (k = null), a barra fica só com as listras andando. O CSS fica em styles.css (.busy, .pbar).
// O safelayer vídeo tem a mesma caixa no video.html; o editor de imagem e motion cria a sua por aqui.
let box = null;

function build() {
  const el = document.createElement('div');
  el.className = 'busy'; el.hidden = true;
  el.innerHTML = '<div class="busy__box" role="status" aria-live="polite"><b class="busy__title"></b>'
    + '<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>'
    + '<div class="pbar__info"><span class="pbar__lbl"><span class="pbar__verb"></span> <b class="pbar__pct"></b></span><span class="busy__text"></span></div>'
    + '<button class="btn" type="button">Cancelar</button></div>';
  document.body.append(el);
  return el;
}

/* abre a caixa; devolve { set(k, text, verb), close() }. onCancel ausente: sem botão Cancelar */
export function openProgress({ title, onCancel = null }) {
  box ??= build();
  const $ = (s) => box.querySelector(s), bar = $('.pbar'), btn = $('.btn');
  $('.busy__title').textContent = title;
  bar.setAttribute('aria-label', title);
  btn.hidden = !onCancel; btn.onclick = () => onCancel?.();
  box.hidden = false;
  const api = {
    set(k, text = '', verb = '') {
      const on = k !== null && k !== undefined, pct = on ? Math.round(Math.max(0, Math.min(1, k)) * 100) : 0;
      bar.classList.toggle('is-wait', !on);
      bar.style.setProperty('--k', `${pct}%`);
      if (on) bar.setAttribute('aria-valuenow', String(pct)); else bar.removeAttribute('aria-valuenow');
      $('.pbar__verb').textContent = verb; $('.pbar__pct').textContent = on ? `${pct}%` : '';
      $('.busy__text').textContent = text;
    },
    title(t) { $('.busy__title').textContent = t; },
    close() { box.hidden = true; btn.onclick = null; },
  };
  api.set(null);
  return api;
}
