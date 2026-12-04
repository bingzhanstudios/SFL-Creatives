// vendor.js: copia para web/vendor/ os arquivos de terceiros que o editor carrega (roda antes do npm start e
// do npm run dist). Hoje é só a legenda automática: o transformers.js (Whisper rodando no próprio computador)
// e o motor WebAssembly do ONNX Runtime que vem com ele. O pacote fica em devDependencies para as dependências
// dele (onnxruntime-node, sharp…) não irem para o instalador; só estes arquivos vão, dentro de web/.
// web/vendor/ não entra no Git: é gerado daqui.
const fs = require('node:fs');
const path = require('node:path');

const NM = path.join(__dirname, '..', 'node_modules');
const OUT = path.join(__dirname, '..', 'web', 'vendor', 'transformers');
const FILES = [
  ['@huggingface/transformers/dist/transformers.min.js', 'transformers.min.js'],
  /* o motor que o transformers.js pede no modo wasm (CPU) */
  ['onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.mjs'],
  ['onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm', 'ort-wasm-simd-threaded.asyncify.wasm'],
  ['@huggingface/transformers/LICENSE', 'LICENSE-transformers.txt'],
];

fs.mkdirSync(OUT, { recursive: true });
for (const [from, to] of FILES) {
  const src = path.join(NM, from);
  if (!fs.existsSync(src)) { console.error(`vendor: falta ${from} (rode npm install em app/)`); process.exit(1); }
  const dst = path.join(OUT, to);
  const a = fs.statSync(src), b = fs.existsSync(dst) ? fs.statSync(dst) : null;
  if (!b || b.size !== a.size || b.mtimeMs < a.mtimeMs) fs.copyFileSync(src, dst);
}
/* o onnxruntime-web não traz o arquivo de licença no pacote: é MIT, da Microsoft */
fs.writeFileSync(path.join(OUT, 'LICENSE-onnxruntime.txt'), `onnxruntime-web (https://github.com/microsoft/onnxruntime)

MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of
the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`);
/* o motor WebAssembly tem que ser da mesma versão que o transformers.js traz embutida */
const ort = require(path.join(NM, 'onnxruntime-web', 'package.json')).version;
const js = fs.readFileSync(path.join(OUT, 'transformers.min.js'), 'utf8');
if (!js.includes(`"${ort}"`)) { console.error(`vendor: o onnxruntime-web ${ort} não é o que o transformers.js espera`); process.exit(1); }

/* ---------- o pacote de IA ----------
   Os três arquivos acima (27,5 MB) não vão no instalador: baixam na primeira vez que alguém usa legenda, tradução ou
   Remover fundo, da release "pacote-ia-<versão>" do repositório de atualizações (npm run publicar sobe se faltar).
   ia.json (dentro do app, no asar, que tem a integridade conferida) guarda a versão e o sha256 de cada arquivo: o app
   só usa o que bater. */
{
  const crypto = require('node:crypto');
  const tv = require(path.join(NM, '@huggingface', 'transformers', 'package.json')).version;
  const files = ['transformers.min.js', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm'].map((name) => {
    const b = fs.readFileSync(path.join(OUT, name));
    return { name, size: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') };
  });
  const ia = { version: tv, tag: `pacote-ia-${tv}`, files };
  const iaFile = path.join(__dirname, '..', 'ia.json'), txt = `${JSON.stringify(ia, null, 2)}\n`;
  if (!fs.existsSync(iaFile) || fs.readFileSync(iaFile, 'utf8') !== txt) fs.writeFileSync(iaFile, txt);
}

/* ---------- Three.js (MIT), o 3D do Safelayer Mark ----------
   O núcleo vai como está; os complementos (ler SVG, girar com o mouse, luz de estúdio) importam "three" pelo
   nome do pacote, o que só funciona com um empacotador: aqui trocamos pelo arquivo local, e o app segue sem build */
const T_OUT = path.join(__dirname, '..', 'web', 'vendor', 'three');
fs.mkdirSync(T_OUT, { recursive: true });
const T_FILES = [
  ['three/build/three.module.js', 'three.module.js'],
  ['three/build/three.core.js', 'three.core.js'],
  ['three/examples/jsm/loaders/SVGLoader.js', 'SVGLoader.js'],
  ['three/examples/jsm/controls/OrbitControls.js', 'OrbitControls.js'],
  ['three/examples/jsm/environments/RoomEnvironment.js', 'RoomEnvironment.js'],
  ['three/LICENSE', 'LICENSE-three.txt'],
];
for (const [from, to] of T_FILES) {
  const src = path.join(NM, from);
  if (!fs.existsSync(src)) { console.error(`vendor: falta ${from} (rode npm install em app/)`); process.exit(1); }
  const txt = fs.readFileSync(src, 'utf8').replace(/from\s+['"]three['"]/g, "from './three.module.js'");
  const dst = path.join(T_OUT, to);
  if (!fs.existsSync(dst) || fs.readFileSync(dst, 'utf8') !== txt) fs.writeFileSync(dst, txt);
}

/* Motion (motion.dev, licença MIT): as animações do início (o billboard do Cut). Vai o arquivo pronto, que cria window.Motion */
const MOTION = path.join(__dirname, '..', 'web', 'vendor', 'motion');
fs.mkdirSync(MOTION, { recursive: true });
for (const [from, to] of [['motion/dist/motion.js', 'motion.js'], ['motion/LICENSE.md', 'LICENSE-motion.md']]) {
  const src = path.join(NM, from);
  if (!fs.existsSync(src)) { console.error(`vendor: falta ${from} (rode npm install em app/)`); process.exit(1); }
  fs.copyFileSync(src, path.join(MOTION, to));
}
