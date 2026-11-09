// motor.js — o transformers.js (ONNX Runtime em WebAssembly) já ajustado para o app, usado pelos Workers da voz
// (ouvir.js) e da tradução (traduzir.js). Da internet vem só o modelo, baixado do Hugging Face na primeira vez e
// guardado no IndexedDB do app (modelos.js): as próximas vezes funcionam sem internet.
import { pipeline, env, Tensor } from '../../vendor/transformers/transformers.min.js';
import { modelCache } from './modelos.js';

env.allowLocalModels = false;
env.useBrowserCache = false;   /* o Cache API não funciona em app://: o modelo fica no IndexedDB (modelos.js) */
env.useCustomCache = true;
env.customCache = modelCache;
env.backends.onnx.wasm.wasmPaths = new URL('../../vendor/transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;

/* carrega um modelo avisando o download de cada arquivo ({ type: 'baixando', file, loaded, total }) */
export const load = (task, repo) => pipeline(task, repo, {
  dtype: 'q8', device: 'wasm',
  progress_callback: (e) => { if (e.status === 'progress') self.postMessage({ type: 'baixando', file: e.file, loaded: e.loaded, total: e.total }); },
});
export { Tensor };
