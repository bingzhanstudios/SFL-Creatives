// ouvir.js — o "ouvido" da legenda automática: um Worker que roda o Whisper (transformers.js + ONNX Runtime em
// WebAssembly, motor.js) no próprio computador. O áudio nunca sai da máquina.
// Recebe { audio: Float32Array 16 kHz mono, model: 'base'|'small', lang: 'pt'|'en'|…|null, windows: [[a, b] s] }
// e responde { type: 'baixando', file, loaded, total } · { type: 'idioma', lang } · { type: 'ouvindo', k, chunks } ·
// { type: 'pronto' } · { type: 'erro', msg }. lang null: detecta o idioma antes de ouvir. words: true pede o tempo
// de cada palavra (edição pelo texto). Cada trecho é ouvido sozinho (até 30 s, cortado num silêncio: legendas.js).
import { load, Tensor } from './motor.js';
import { MODELS } from './legendas.js';

const SR = 16000;
let asr = null, loaded = null, wordsOk = true;

/* o idioma da fala: o Whisper começa toda frase dizendo o idioma (<|pt|>, <|en|>…); damos a ele só o primeiro
   token e vemos qual idioma ele acha mais provável. O transformers.js não faz isso sozinho: sem idioma, ouve
   tudo como inglês. Vota nos três primeiros trechos com fala. */
async function detect(audio, windows) {
  const cfg = asr.model.generation_config, ids = Object.entries(cfg.lang_to_id), votes = new Map();
  for (const [a, b] of windows.slice(0, 3)) {
    const { input_features } = await asr.processor(audio.subarray(Math.floor(a * SR), Math.floor(b * SR)));
    const { logits } = await asr.model({ input_features, decoder_input_ids: new Tensor('int64', BigInt64Array.of(BigInt(cfg.decoder_start_token_id)), [1, 1]) });
    const v = logits.data, base = v.length - logits.dims.at(-1);
    let best = null;
    for (const [tok, id] of ids) if (!best || v[base + id] > v[base + best[1]]) best = [tok, id];
    const lang = best[0].slice(2, -2);
    votes.set(lang, (votes.get(lang) || 0) + (b - a));
  }
  return [...votes].sort((x, y) => y[1] - x[1])[0][0];
}

self.onmessage = async ({ data }) => {
  const { audio, model, windows, words } = data;
  let { lang } = data;
  try {
    if (loaded !== model) { asr = await load('automatic-speech-recognition', MODELS[model]); loaded = model; }
    if (!lang) { lang = await detect(audio, windows); self.postMessage({ type: 'idioma', lang }); }
    for (let i = 0; i < windows.length; i++) {
      const [a, b] = windows[i];
      const seg = audio.subarray(Math.floor(a * SR), Math.floor(b * SR));
      let out;
      if (words && wordsOk) {   /* edição pelo texto: o tempo de cada palavra (se o modelo não der, cai para frases) */
        try { out = await asr(seg, { return_timestamps: 'word', language: lang, task: 'transcribe' }); } catch (e) { wordsOk = false; }
      }
      out ??= await asr(seg, { return_timestamps: true, language: lang, task: 'transcribe' });
      const chunks = (out.chunks || []).map((c) => ({ text: c.text, s: a + (c.timestamp[0] ?? 0), e: a + (c.timestamp[1] ?? b - a) }));
      self.postMessage({ type: 'ouvindo', k: (i + 1) / windows.length, chunks, words: !!words && wordsOk });
    }
    self.postMessage({ type: 'pronto' });
  } catch (err) {
    self.postMessage({ type: 'erro', msg: String(err?.message || err) });
  }
};
