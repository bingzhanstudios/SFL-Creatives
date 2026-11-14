// recorte.js — o "Remover fundo (IA)" do safelayer vídeo: um Worker que roda o MODNet (recorte de retrato, licença
// Apache 2.0) no próprio computador, pelo transformers.js. Recebe quadros e devolve a máscara de cada um (0 = fundo,
// 255 = pessoa). O modelo baixa do Hugging Face uma vez e fica no IndexedDB do app (modelos.js); o vídeo nunca sai
// da máquina. Roda no processador (WebAssembly, fp32): na placa de vídeo (WebGPU) e na versão q8 a máscara saía
// quebrada. Para ir mais rápido, o app abre vários destes Workers ao mesmo tempo, um quadro para cada.
// Mensagens: { type: 'carregar' } → { type: 'pronto', device } · { type: 'quadro', id, bitmap } → { type: 'mascara',
// id, w, h, data: Uint8Array } · erros → { type: 'erro', msg } · download → { type: 'baixando', file, loaded, total }
import { AutoModel, AutoProcessor, RawImage, env } from '../../vendor/transformers/transformers.min.js';
import { modelCache } from './modelos.js';

export const CUT_MODEL = 'Xenova/modnet';
env.allowLocalModels = false;
env.useBrowserCache = false;
env.useCustomCache = true;
env.customCache = modelCache;
env.backends.onnx.wasm.wasmPaths = new URL('../../vendor/transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;

let model = null, proc = null, device = null;
const progress = (e) => { if (e.status === 'progress') self.postMessage({ type: 'baixando', file: e.file, loaded: e.loaded, total: e.total }); };
async function load() {
  if (model) return;
  model = await AutoModel.from_pretrained(CUT_MODEL, { device: 'wasm', dtype: 'fp32', progress_callback: progress }); device = 'wasm';
  proc = await AutoProcessor.from_pretrained(CUT_MODEL, { progress_callback: progress });
}
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'carregar') { await load(); self.postMessage({ type: 'pronto', device }); return; }
    if (data.type === 'quadro') {
      await load();
      const { bitmap, id } = data, c = new OffscreenCanvas(bitmap.width, bitmap.height), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bitmap, 0, 0); bitmap.close();
      const im = new RawImage(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, 4);
      const { pixel_values } = await proc(im);
      const { output } = await model({ input: pixel_values });
      const [, , h, w] = output.dims, src = output.data, out = new Uint8Array(w * h);
      for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(src[i] * 255)));
      self.postMessage({ type: 'mascara', id, w, h, data: out }, [out.buffer]);
    }
  } catch (e) { self.postMessage({ type: 'erro', msg: String(e?.message || e) }); }
};
