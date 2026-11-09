// sair.js — o aviso ao sair, igual nos três softwares (proteção contra perder trabalho, como nos editores
// profissionais). O app (main.js) não fecha a janela na hora: pede aqui (onAskClose) e espera a resposta.
// O aviso pergunta "Sair do …?", diz se há alterações não salvas, deixa escolher para onde ir (voltar ao início
// do app ou sair para a área de trabalho) e tem Cancelar, Não salvar e Salvar e sair (só Sair, se está tudo salvo).
// Cada software diz o que é "salvo" para ele:
//   initExit({ app: 'safelayer vídeo', state(): { dirty, what }, save(): Promise<boolean>, discard(): Promise })
//   · state: há alterações? e o que é (nome do projeto ou do arquivo);
//   · save: salva (no vídeo, o projeto; no imagem e no motion, exporta) e diz se deu certo;
//   · discard: o que fazer ao sair sem salvar (no vídeo, voltar o projeto ao último salvo).
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initExit({ app, state, save, discard = async () => {} }) {
  const fx = window.effectsApp;
  if (!fx?.onAskClose) return;
  let dlg = null, to = 'inicio', busy = false, back = null;

  function close(go) {
    if (!dlg) return;
    dlg.remove(); dlg = null; busy = false;
    removeEventListener('keydown', keys, true);
    fx.closeReply(go);
    if (!go) back?.focus?.();
  }
  function keys(e) {
    if (!dlg) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!busy) close(null); return; }
    if (e.key === 'Tab') {   /* o foco fica dentro do aviso */
      const f = [...dlg.querySelectorAll('button:not([disabled])')], i = f.indexOf(document.activeElement);
      e.preventDefault(); (f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length] || f[0]).focus();
    }
    e.stopImmediatePropagation();   /* com o aviso aberto, os atalhos da página param */
  }
  function paint() {
    dlg.querySelectorAll('[data-to]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.to === to)));
  }

  fx.onAskClose(async (d) => {
    if (dlg) return;
    to = d?.to === 'desktop' ? 'desktop' : 'inicio';
    back = document.activeElement;
    const s = await Promise.resolve(state()).catch(() => ({ dirty: false }));
    dlg = document.createElement('div');
    dlg.className = 'sair emenu-block';
    dlg.setAttribute('role', 'alertdialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'sairTitle'); dlg.setAttribute('aria-describedby', 'sairText');
    dlg.innerHTML = `<div class="sair__box">
      <h2 class="sair__title" id="sairTitle">Sair do ${esc(app)}?</h2>
      <p class="sair__text" id="sairText">${s.dirty ? `${esc(s.what || 'O trabalho')} tem alterações que ainda não foram salvas.` : 'Está tudo salvo.'}</p>
      <div class="sair__row"><span>Para onde</span><div class="seg" role="group" aria-label="Para onde ir">
        <button class="chip" type="button" data-to="inicio">Voltar ao início</button>
        <button class="chip" type="button" data-to="desktop">Sair para a área de trabalho</button>
      </div></div>
      <p class="sair__busy" hidden></p>
      <div class="sair__acts">
        <button class="btn" type="button" data-act="cancel">Cancelar</button>
        ${s.dirty ? '<span class="sair__gap"></span><button class="btn" type="button" data-act="discard">Não salvar</button><button class="btn btn--lime" type="button" data-act="save">Salvar e sair</button>'
          : '<button class="btn btn--lime" type="button" data-act="go">Sair</button>'}
      </div></div>`;
    document.body.append(dlg);
    paint();
    addEventListener('keydown', keys, true);
    dlg.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-to]'); if (t && !busy) { to = t.dataset.to; paint(); return; }
      const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
      if (a === 'cancel') return close(null);   /* Cancelar vale até no meio do salvar: fica no app */
      if (busy) return;
      if (a === 'go') return close(to);
      busy = true;
      dlg.querySelectorAll('button').forEach((b) => { b.disabled = b.dataset.act !== 'cancel' || a === 'discard'; });
      const msg = dlg.querySelector('.sair__busy'); msg.hidden = false;
      if (a === 'discard') { msg.textContent = 'Saindo sem salvar…'; await Promise.resolve(discard()).catch(() => {}); return close(to); }
      msg.textContent = 'Salvando…';
      const ok = await Promise.resolve(save()).catch(() => false);
      if (!dlg) return;   /* cancelou enquanto salvava: fica no app */
      if (ok) return close(to);
      busy = false; msg.textContent = 'Não deu para salvar. Tente de novo, ou saia sem salvar.';
      dlg.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    });
    dlg.querySelector(s.dirty ? '[data-act="save"]' : '[data-act="go"]').focus();
  });
}
