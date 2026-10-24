// exportado.js — salvar o que foi exportado e avisar, igual nos dois editores.
// saveBlob(blob, nome): baixa o arquivo; no app, ele vai direto para a pasta Downloads (main.js, sem a caixa
// "Salvar como" do Windows) e a promessa devolve onde ficou ({ base, folder, file, size }) ou null (no navegador,
// ou se o app não respondeu a tempo). showExported(...): o aviso de "exportado" — ícone de concluído, nome do
// arquivo e a pasta, os dados em etiquetas (duração, tamanho, formato, peso) e "Mostrar na pasta".
const fx = window.effectsApp;
const waiting = new Map();   /* nome pedido → resolve */
fx?.onDownload?.((d) => { const r = waiting.get(d.name); if (r) { waiting.delete(d.name); r(d.ok ? d : null); } });

export function saveBlob(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  const done = fx?.onDownload ? new Promise((r) => { waiting.set(name, r); setTimeout(() => { if (waiting.get(name) === r) { waiting.delete(name); r(null); } }, 6000); }) : Promise.resolve(null);
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  return done;
}

export const sizeText = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`).replace('.', ',');
/* duração para gente: 8 s, 1:05 min, 1:02:10 h */
export function durText(s) {
  s = Math.round(s);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss} h` : `${m}:${ss} min`;
}

const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
/* title: "Vídeo exportado"; saved: o que saveBlob devolveu; fallback: nome do arquivo se não souber onde ficou */
export function showExported({ title, saved, fallback = '', meta = [], timeout = 9000 }) {
  let box = document.querySelector('.notices');
  if (!box) { box = Object.assign(document.createElement('div'), { className: 'notices' }); document.body.append(box); }
  const el = Object.assign(document.createElement('div'), { className: 'notice notice--ok' });
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="notice__ico">${ICON}</span><div class="notice__body"><p class="notice__title"></p><p class="notice__file"></p><p class="notice__meta"></p><div class="notice__actions"></div></div><button class="iconbtn notice__close" type="button" aria-label="Fechar aviso">×</button>`;
  el.querySelector('.notice__title').textContent = title;
  const file = el.querySelector('.notice__file');
  if (saved) { file.textContent = saved.base; file.append(Object.assign(document.createElement('span'), { textContent: ` · em ${saved.folder}` })); }
  else file.textContent = fallback;
  const chips = [...meta, saved?.size ? sizeText(saved.size) : null].filter(Boolean);
  el.querySelector('.notice__meta').append(...chips.map((t) => Object.assign(document.createElement('span'), { textContent: t })));
  let timer = 0;
  const close = () => { clearTimeout(timer); el.remove(); };
  if (saved && fx?.showFile) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: 'Mostrar na pasta' });
    b.addEventListener('click', () => { fx.showFile(saved.file); close(); });
    el.querySelector('.notice__actions').append(b);
  } else el.querySelector('.notice__actions').remove();
  el.querySelector('.notice__close').addEventListener('click', close);
  /* com o mouse em cima, o aviso espera */
  const arm = () => { clearTimeout(timer); if (timeout) timer = setTimeout(close, timeout); };
  el.addEventListener('pointerenter', () => clearTimeout(timer)); el.addEventListener('pointerleave', arm);
  box.append(el); arm();
  return close;
}
