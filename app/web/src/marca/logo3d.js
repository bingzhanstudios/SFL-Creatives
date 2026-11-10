// logo3d.js — o logo em 3D do safelayer marca: um SVG vira uma peça extrudada (Three.js), com perfil de chanfro,
// material (cromo, ouro, vidro…), textura de superfície, luz de estúdio, brilhos e movimento. Exporta PNG (com ou
// sem fundo) e vídeo (um giro completo que fecha em laço).
// Sem DOM além do canvas que recebe: a interface fica em app.js.
import * as THREE from '../../vendor/three/three.module.js';
import { SVGLoader } from '../../vendor/three/SVGLoader.js';
import { OrbitControls } from '../../vendor/three/OrbitControls.js';
import { canEncodeMp4, encodeMp4 } from '../mp4.js';

/* perfis da borda: arredondado (curva), chanfro (corte reto), almofada (face estufada) e degrau (uma camada menor
   por cima da base) */
export const PROFILES = { arredondado: 'Arredondado', chanfro: 'Chanfro', almofada: 'Almofada', degrau: 'Degrau' };
export const MATERIALS = {
  cromo: { name: 'Cromo', color: '#f2f3f5', metalness: 1, roughness: 0.06 },
  ouro: { name: 'Ouro', color: '#f1c75b', metalness: 1, roughness: 0.14 },
  escovado: { name: 'Escovado', color: '#c9ccd1', metalness: 1, roughness: 0.38 },
  vidro: { name: 'Vidro', color: '#ffffff', metalness: 0, roughness: 0.04, transmission: 1, thickness: 1.2, ior: 1.5 },
  plastico: { name: 'Plástico', color: '#c6ff00', metalness: 0, roughness: 0.32, clearcoat: 0.6 },
  neon: { name: 'Néon', color: '#8b5cf6', metalness: 0, roughness: 0.4, emissive: 1.6 },
};
export const TEXTURES = { liso: 'Liso', riscos: 'Riscos', granulado: 'Granulado', martelado: 'Martelado' };
export const MOTIONS = { parado: 'Parado', girar: 'Girar', balancar: 'Balançar', flutuar: 'Flutuar' };
export const DEFAULTS = {
  profile: 'chanfro', depth: 100, bevel: 100, wall: 30, swell: 100, layer: 100,
  material: 'cromo', color: '', texture: 'riscos', texAmount: 60,
  env: 100, light: 135, sparkles: 4, bg: '#0b0b0c', transparent: false,
  motion: 'balancar', speed: 50,
};

/* texturas de superfície desenhadas na hora (canvas): viram mapa de aspereza e de relevo */
function surfaceTexture(kind) {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), rnd = mulberry(7);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  if (kind === 'riscos') {
    for (let i = 0; i < 900; i++) {
      const x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI, l = 8 + rnd() * 60;
      g.strokeStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.05 + rnd() * 0.2})`;
      g.lineWidth = 0.4 + rnd() * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  } else if (kind === 'granulado') {
    const im = g.getImageData(0, 0, S, S);
    for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (rnd() - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; }
    g.putImageData(im, 0, 0);
  } else if (kind === 'martelado') {
    for (let i = 0; i < 260; i++) {
      const x = rnd() * S, y = rnd() * S, r = 6 + rnd() * 22, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.02, 0.02);   /* a peça tem 200 unidades: uns 4 ladrilhos de lado a lado */
  return t;
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* estúdio de fotografia para o reflexo: sala escura com faixas de luz fortes (softboxes). É o que dá ao cromo e ao
   ouro aquelas listras de reflexo; uma sala clara e uniforme deixa o metal cinza e sem contraste */
function studio(renderer) {
  const s = new THREE.Scene(), geo = new THREE.PlaneGeometry(1, 1);
  s.background = new THREE.Color('#141416');
  const box = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(7, 1.1, 0, 5, 1.5, 6);      /* faixa de cima: a listra forte na face */
  box(1.2, 7, -5.5, 0, 1, 4);     /* coluna à esquerda */
  box(0.6, 7, 5.5, 0.5, -1, 3);   /* fresta à direita: o recorte de luz nas bordas */
  box(9, 0.5, 0, -4.5, 3, 1.6);   /* rebatedor de baixo */
  box(3, 3, 2, 2, -6, 1.2);       /* luz de fundo */
  box(9, 2.6, 0, 2.8, 6, 2.4);    /* softbox grande na frente, um pouco acima: a face da peça reflete ela */
  box(12, 7, 0, 1, 10, 0.9);      /* painel grande atrás da câmera: o degradê cinza na face plana, de frente */
  box(2, 2, -3, -2, 5, 0.8);      /* preenchimento pela frente */
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return env;
}

/* brilho em estrela (os pontos de luz que piscam no metal) */
function sparkTexture() {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), c = S / 2;
  const glow = g.createRadialGradient(c, c, 0, c, c, c * 0.5);
  glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.25, 'rgba(255,255,255,.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, S, S);
  for (const [w, h] of [[S, 2], [2, S]]) { const l = g.createLinearGradient(w > h ? 0 : c, w > h ? c : 0, w > h ? S : c, w > h ? c : S); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(c - w / 2, c - h / 2, w, h); }
  return new THREE.CanvasTexture(cv);
}

export class Logo3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.o = { ...DEFAULTS };
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.scene.environment = studio(this.r);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100); this.cam.position.set(0, 0, 7.5);
    this.controls = new OrbitControls(this.cam, canvas);
    this.controls.enableDamping = true; this.controls.enablePan = false; this.controls.minDistance = 3; this.controls.maxDistance = 14;
    this.key = new THREE.DirectionalLight('#ffffff', 2.2); this.scene.add(this.key);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.logo = new THREE.Group(); this.pivot.add(this.logo);
    this.sparkTex = sparkTexture(); this.sparks = [];
    this.tex = {}; this.shapes = []; this.t = 0; this.len = 6; this.paused = false; this.last = performance.now();   /* len: duração do laço (a barra de tempo do app) */
    this.resize(); new ResizeObserver(() => this.resize()).observe(canvas);
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  /* SVG (texto) → formas planas, centradas e do mesmo tamanho; devolve quantas formas achou */
  setSVG(text) {
    const data = new SVGLoader().parse(text), shapes = [];
    for (const path of data.paths) if (path.userData?.style?.fill !== 'none') shapes.push(...SVGLoader.createShapes(path));   /* só o que é preenchido vira peça */
    if (!shapes.length) throw new Error('Não achamos formas preenchidas neste SVG. Se o logo for só contorno, converta o traço em forma no seu programa de vetor');
    const box = new THREE.Box2();
    for (const s of shapes) for (const p of s.getPoints(12)) box.expandByPoint(p);
    const size = box.getSize(new THREE.Vector2()), c = box.getCenter(new THREE.Vector2()), k = 200 / Math.max(size.x, size.y);
    this.shapes = shapes.map((s) => {   /* centra, escala para 200 unidades e vira de cabeça para cima (o SVG cresce para baixo) */
      const m = (v) => new THREE.Vector2((v.x - c.x) * k, -(v.y - c.y) * k);
      const n = new THREE.Shape(s.getPoints(48).map(m));
      n.holes = s.holes.map((h) => new THREE.Path(h.getPoints(48).map(m)));
      return n;
    });
    this.build();
    return shapes.length;
  }

  set(o) { const geo = ['profile', 'depth', 'bevel', 'wall', 'swell', 'layer'].some((k) => k in o && o[k] !== this.o[k]); Object.assign(this.o, o); if (geo) this.build(); else this.style(); }

  /* a peça: extrusão com chanfro; no degrau, uma segunda camada menor por cima */
  build() {
    for (const m of [...this.logo.children]) { m.geometry.dispose(); this.logo.remove(m); }
    if (!this.shapes.length) return;
    const o = this.o, depth = 6 + o.depth * 0.34, bev = o.bevel / 100;
    const seg = { arredondado: 10, chanfro: 1, almofada: 12, degrau: 1 }[o.profile];
    const size = (o.profile === 'almofada' ? 7 : 4.2) * bev, thick = size * (o.profile === 'almofada' ? 1.6 * (o.swell / 100) : 1) * (0.4 + o.wall / 50);
    const base = new THREE.ExtrudeGeometry(this.shapes, { depth, bevelEnabled: bev > 0, bevelSize: size, bevelThickness: thick, bevelSegments: seg, curveSegments: 24 });
    const parts = [base];
    if (o.profile === 'degrau') {
      const top = new THREE.ExtrudeGeometry(this.shapes, { depth: 3 + o.layer * 0.08, bevelEnabled: true, bevelSize: size * 0.8, bevelThickness: size * 0.8, bevelOffset: -size * 2.2, bevelSegments: 1, curveSegments: 24 });
      top.translate(0, 0, depth + thick);
      parts.push(top);
    }
    for (const g of parts) {
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.mat ??= new THREE.MeshPhysicalMaterial());
      m.scale.setScalar(0.01); this.logo.add(m);
    }
    const b = new THREE.Box3().setFromObject(this.logo);
    this.logo.position.z = -(b.min.z + b.max.z) / 2;   /* gira em torno do meio da espessura */
    this.style(); this.placeSparks();
  }

  /* material, textura, luz, fundo e brilhos (sem refazer a peça) */
  style() {
    const o = this.o, M = MATERIALS[o.material], mat = this.mat ??= new THREE.MeshPhysicalMaterial();
    mat.color.set(o.color || M.color); mat.metalness = M.metalness; mat.roughness = M.roughness;
    mat.transmission = M.transmission || 0; mat.thickness = M.thickness || 0; mat.ior = M.ior || 1.5;
    mat.clearcoat = M.clearcoat || 0; mat.clearcoatRoughness = 0.1;
    mat.emissive.set(M.emissive ? o.color || M.color : '#000000'); mat.emissiveIntensity = M.emissive || 0;
    const t = o.texture !== 'liso' ? (this.tex[o.texture] ??= surfaceTexture(o.texture)) : null, a = o.texAmount / 100;
    mat.roughnessMap = t; mat.bumpMap = t; mat.bumpScale = t ? 0.6 * a : 0;
    if (t) mat.roughness = Math.min(1, M.roughness + 0.25 * a);
    mat.envMapIntensity = o.env / 100; this.scene.environmentIntensity = o.env / 100;
    mat.needsUpdate = true;
    const ang = (o.light * Math.PI) / 180; this.key.position.set(Math.cos(ang) * 5, Math.sin(ang) * 5, 4);
    this.scene.background = o.transparent ? null : new THREE.Color(o.bg);
    this.placeSparks();
  }

  /* brilhos em pontos da face da frente, piscando cada um no seu tempo */
  placeSparks() {
    for (const s of this.sparks) this.pivot.remove(s);
    this.sparks = [];
    const mesh = this.logo.children[0]; if (!mesh || !this.o.sparkles) return;
    /* nas coordenadas do pivô (que gira): a peça ainda sem o giro do momento */
    mesh.updateMatrix(); this.logo.updateMatrix();
    const pos = mesh.geometry.attributes.position, rnd = mulberry(this.o.sparkles * 31 + this.shapes.length), pts = [];
    for (let i = 0; i < pos.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix).applyMatrix4(this.logo.matrix));
    const front = Math.max(...pts.map((v) => v.z)), cands = pts.filter((v) => v.z > front - 0.06);
    for (let i = 0; i < this.o.sparkles && cands.length; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      sp.position.copy(cands[Math.floor(rnd() * cands.length)]).add(new THREE.Vector3(0, 0, 0.05));
      sp.userData = { phase: rnd() * Math.PI * 2, size: 0.35 + rnd() * 0.45 };
      this.pivot.add(sp); this.sparks.push(sp);
    }
  }

  /* movimento: t em segundos; o giro fecha uma volta em `loop` segundos (o vídeo exportado emenda sozinho) */
  pose(t, loop = 6) {
    const o = this.o, sp = 0.4 + (o.speed / 100) * 1.6, p = this.pivot;
    p.rotation.set(0, 0, 0); p.position.y = 0;
    if (o.motion === 'girar') p.rotation.y = (t / loop) * Math.PI * 2 * Math.max(1, Math.round(sp));
    else if (o.motion === 'balancar') { p.rotation.y = Math.sin((t / loop) * Math.PI * 2 * Math.round(sp + 0.5)) * 0.55; p.rotation.x = Math.sin((t / loop) * Math.PI * 4) * 0.06; }
    else if (o.motion === 'flutuar') { p.position.y = Math.sin((t / loop) * Math.PI * 2 * Math.round(sp + 0.5)) * 0.12; p.rotation.y = Math.sin((t / loop) * Math.PI * 2) * 0.25; p.rotation.z = Math.sin((t / loop) * Math.PI * 2) * 0.04; }
    for (const s of this.sparks) { const k = Math.max(0, Math.sin(t * 2.2 + s.userData.phase)); s.material.opacity = k; s.scale.setScalar(s.userData.size * (0.4 + k)); s.material.rotation = t * 0.6 + s.userData.phase; }
  }
  loop(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!this.recording) { if (!this.paused) this.t = (this.t + dt) % this.len; this.pose(this.t, this.len); }
    this.controls.update(); this.r.render(this.scene, this.cam);
    requestAnimationFrame(this.loop);
  }

  /* PNG no tamanho pedido (o quadro atual) */
  png(w = 2048, h = 2048) {
    const [ow, oh] = [this.canvas.width, this.canvas.height], pr = this.r.getPixelRatio();
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.r.render(this.scene, this.cam);
    return new Promise((ok) => this.canvas.toBlob((b) => { this.r.setPixelRatio(pr); this.r.setSize(ow / pr, oh / pr, false); this.resize(); ok(b); }, 'image/png'));
  }

  /* vídeo: grava `secs` segundos do movimento, quadro a quadro no tempo certo (sem pular), em MP4 (ou WebM) */
  async video({ secs = 6, fps = 30, w = 1920, h = 1080, onProgress } = {}) {
    const pr = this.r.getPixelRatio();
    this.recording = true; this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (await canEncodeMp4(w, h, fps)) {   /* quadro a quadro, sem tempo real (mp4.js): não perde quadro nem com a janela minimizada */
      let blob = null;
      try { blob = await encodeMp4({ w, h, fps, frames: Math.round(secs * fps), draw: (i) => { this.pose(i / fps, secs); this.controls.update(); this.r.render(this.scene, this.cam); return this.canvas; }, onProgress, cancelled: () => this.cancel }); }
      finally { this.recording = false; this.cancel = false; this.r.setPixelRatio(pr); this.resize(); }
      return { blob, ext: 'mp4' };
    }
    const stream = this.canvas.captureStream(0), track = stream.getVideoTracks()[0];
    const mime = ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16e6 }), chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((ok) => { rec.onstop = ok; });
    rec.start();
    const n = Math.round(secs * fps), t0 = performance.now() + 50;
    for (let i = 0; i < n && !this.cancel; i++) {
      this.pose(i / fps, secs); this.controls.update(); this.r.render(this.scene, this.cam);
      /* o gravador marca o tempo do relógio: cada quadro sai na hora exata dele, contada do começo (esperar 1/fps
         depois de desenhar somava os atrasos e o vídeo saía travado) */
      const wait = t0 + (i * 1000) / fps - performance.now(); if (wait > 1) await new Promise((r) => setTimeout(r, wait));
      track.requestFrame(); onProgress?.((i + 1) / n);
    }
    { const wait = t0 + (n * 1000) / fps - performance.now(); if (wait > 1) await new Promise((r) => setTimeout(r, wait)); }   /* o último quadro também dura 1/fps */
    rec.stop(); await done;
    this.recording = false; this.cancel = false; this.r.setPixelRatio(pr); this.resize();
    return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
  }
}
