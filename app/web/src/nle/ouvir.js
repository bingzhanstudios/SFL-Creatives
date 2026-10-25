// ouvir.js — o "ouvido" da legenda automática: um Worker que roda o Whisper (transformers.js + ONNX Runtime em
// WebAssembly) no próprio computador. O áudio nunca sai da máquina; da internet vem só o modelo, baixado do
// Hugging Face na primeira vez e guardado no IndexedDB do app (as próximas vezes funcionam sem internet).
// Recebe { audio: Float32Array 16 kHz mono, model: 'base'|'small', lang: 'portuguese'|…|null, windows: [[a, b] s] }
// e responde { type: 'baixando', file, loaded, total } · { type: 'ouvindo', k, chunks } · { type: 'pronto' } ·
// { type: 'erro', msg }. words: true pede o tempo de cada palavra (edição pelo texto). Cada trecho é ouvido sozinho (até 30 s, cortado num silêncio: legendas.js).
import { pipeline, env } from '../../vendor/transformers/transformers.min.js';
import { MODELS } from './legendas.js';
import { modelCache } from './modelos.js';

env.allowLocalModels = false;
env.useBrowserCache = false;   /* o Cache API não funciona em app://: o modelo fica no IndexedDB (modelos.js) */
env.useCustomCache = true;
env.customCache = modelCache;
env.backends.onnx.wasm.wasmPaths = new URL('../../vendor/transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;

const SR = 16000;
let asr = null, loaded = null, wordsOk = true;

self.onmessage = async ({ data }) => {
  const { audio, model, lang, windows, words } = data;
  try {
    if (loaded !== model) {
      asr = await pipeline('automatic-speech-recognition', MODELS[model], {
        dtype: 'q8', device: 'wasm',
        progress_callback: (e) => { if (e.status === 'progress') self.postMessage({ type: 'baixando', file: e.file, loaded: e.loaded, total: e.total }); },
      });
      loaded = model;
    }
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
