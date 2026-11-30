// traduzir.js — a tradução das legendas: um Worker que roda o NLLB-200 da Meta (motor.js) no próprio computador.
// O texto nunca sai da máquina; só o modelo é baixado, uma vez (MT_MODEL, legendas.js).
// Recebe { texts: [string], src: 'por_Latn'|…, tgt: 'eng_Latn'|… } e responde { type: 'baixando', file, loaded, total } ·
// { type: 'traduzindo', k } · { type: 'pronto', texts } · { type: 'erro', msg }.
import { load } from './motor.js';
import { MT_MODEL } from './legendas.js';

let mt = null;

self.onmessage = async ({ data: { texts, src, tgt } }) => {
  try {
    mt ??= await load('translation', MT_MODEL);
    const out = [];
    /* uma frase por vez: em lote, as frases curtas ganham repetições inventadas ("- Sim. - Sim.") e não fica mais rápido */
    for (const t of texts) {
      out.push(t ? (await mt(t, { src_lang: src, tgt_lang: tgt, max_new_tokens: 200 }))[0].translation_text : '');
      self.postMessage({ type: 'traduzindo', k: out.length / texts.length });
    }
    self.postMessage({ type: 'pronto', texts: out });
  } catch (err) {
    self.postMessage({ type: 'erro', msg: String(err?.message || err) });
  }
};
