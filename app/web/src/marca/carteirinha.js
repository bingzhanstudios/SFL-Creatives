// carteirinha.js — mockup do protetor de plástico de carteirinha (crachá, passe de ônibus, documento), em Three.js.
// O modelo do plástico é fixo: o cartão tem sempre o tamanho de cartão de identidade (85,6 × 54 mm, o mesmo do
// crachá e do cartão de banco) e a imagem de quem usa entra inteira nele, sem cortar. O plástico é transparente
// e reflete a luz do lugar escolhido (estúdio, janela, céu), com as ondinhas de um protetor de verdade.
// O 3D é desenhado num canvas próprio e copiado para o desenho 2D do mockup: a prévia, o PNG e o vídeo usam o
// mesmo quadro. Medidas em centímetros.
import * as THREE from '../../vendor/three/three.module.js';

export const CARD = { w: 8.56, h: 5.4, t: 0.076, r: 0.318 };   /* ISO/IEC 7810 ID-1 */
export const CARD_PX = [1013, 638];                           /* a imagem recomendada: o cartão em 300 ppi, reduzido */
const SLEEVE = {
  capa: { w: 9.2, h: 6.04, r: 0.42, cardY: 0 },
  cracha: { w: 9.5, h: 7.55, r: 0.5, cardY: -0.62, hole: { w: 1.55, h: 0.44, y: 3.05 }, zip: 2.38 },
};

let logoImg = null;
export function setCardLogo(img) { logoImg = img; faces.clear(); }

/* ---------- formas ---------- */
function rounded(w, h, r, x0 = 0, y0 = 0) {
  const s = new THREE.Shape(), x = x0 - w / 2, y = y0 - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const asPath = (s) => { const p = new THREE.Path(); p.setFromPoints(s.getPoints(12)); return p; };

/* ---------- a superfície do plástico: ondinhas largas e marcas finas, desenhadas na hora ---------- */
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function plasticMaps() {
  const S = 512, rnd = mulberry(11), hgt = new Float32Array(S * S);
  /* ondas largas (o plástico nunca é perfeitamente liso) */
  const waves = Array.from({ length: 7 }, () => ({ kx: Math.round(1 + rnd() * 3) * (rnd() > 0.5 ? 1 : -1), ky: Math.round(1 + rnd() * 3), p: rnd() * 6.28, a: 0.4 + rnd() * 0.6 }));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0; for (const w of waves) v += w.a * Math.sin((w.kx * x + w.ky * y) / S * 6.283 + w.p);
    hgt[y * S + x] = v * 0.6;
  }
  /* amassados suaves e riscos finos */
  for (let i = 0; i < 40; i++) {
    const cx = rnd() * S, cy = rnd() * S, r = 20 + rnd() * 90, a = (rnd() - 0.5) * 2.2;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = (x * x + y * y) / (r * r); if (d > 1) continue;
      const k = ((Math.round(cy + y) % S) + S) % S * S + ((Math.round(cx + x) % S) + S) % S; hgt[k] += a * (1 - d) * (1 - d);
    }
  }
  for (let i = 0; i < 90; i++) {   /* riscos de uso, bem de leve: só aparecem quando o reflexo passa por cima */
    let x = rnd() * S, y = rnd() * S; const ang = rnd() * 6.28, l = 8 + rnd() * 50, a = 0.05 + rnd() * 0.08;
    for (let j = 0; j < l; j++) { x += Math.cos(ang); y += Math.sin(ang); hgt[((Math.round(y) % S) + S) % S * S + ((Math.round(x) % S) + S) % S] -= a; }
  }
  const nc = document.createElement('canvas'), rc = document.createElement('canvas'); nc.width = nc.height = rc.width = rc.height = S;
  const ng = nc.getContext('2d'), rg = rc.getContext('2d'), ni = ng.createImageData(S, S), ri = rg.createImageData(S, S);
  const H = (x, y) => hgt[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * 0.9, dy = (H(x, y + 1) - H(x, y - 1)) * 0.9, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    ni.data[i] = (-dx / l * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
    const rough = Math.max(0, Math.min(255, 150 + H(x, y) * 26 + (rnd() - 0.5) * 30)); ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rough; ri.data[i + 3] = 255;
  }
  ng.putImageData(ni, 0, 0); rg.putImageData(ri, 0, 0);
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.09, 0.09); return t; };
  return { normal: tex(nc), rough: tex(rc) };
}

/* ---------- a luz do lugar: o que o plástico reflete ---------- */
export const PLACES = { estudio: 'Estúdio', janela: 'Janela', ceu: 'Ao ar livre' };
function place(renderer, kind) {
  const s = new THREE.Scene(), geo = new THREE.PlaneGeometry(1, 1);
  const box = (w, h, x, y, z, c, k = 1, rot = 0) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotateZ(rot); s.add(m);
  };
  /* as faixas na diagonal atrás de quem olha: é o que o plástico reflete quando está de frente, o brilho que corre
     pela capa quando ela gira */
  const glare = (k) => {
    for (const [deg, w, kk] of [[-100, 1.2, 0.7], [-75, 2.2, 1], [-58, 0.5, 0.8], [-30, 1.4, 0.9], [-8, 0.4, 0.7], [15, 2, 1], [34, 0.6, 0.8], [60, 1.6, 0.9], [85, 0.5, 0.7], [115, 1.8, 0.8], [150, 0.8, 0.6], [180, 2, 0.7], [-145, 1, 0.6]]) {
      const r = THREE.MathUtils.degToRad(deg); box(w, 24, Math.sin(r) * 10, 0, Math.cos(r) * 10, '#ffffff', k * kk, 0.5);
    }
  };
  if (kind === 'janela') {   /* sala clara com uma janela grande dividida em quatro: o reflexo em xadrez do plástico */
    s.background = new THREE.Color('#1c1a17');
    for (const [x, y] of [[-1.55, 1.55], [1.55, 1.55], [-1.55, -1.55], [1.55, -1.55]]) box(2.9, 2.9, -3 + x, 1.5 + y, 7, '#ffffff', 7);
    box(14, 3, 0, -5, 0, '#8a7a66', 0.5);   /* o chão, quente */
    box(6, 8, 7, 0, -2, '#d9d2c4', 0.5); glare(1.1);    /* a parede oposta, que rebate a luz */
  } else if (kind === 'ceu') {   /* céu aberto: cima claro e azulado, chão escuro, o sol */
    s.background = new THREE.Color('#556070');
    box(30, 30, 0, 9, 0, '#cfe3ff', 1.6); box(30, 30, 0, -9, 0, '#2c2a26', 0.8);
    box(1.4, 1.4, 4, 6, 4, '#fff6e0', 30);
    box(20, 4, 0, 1, -9, '#9fb6cf', 1); glare(0.9);
  } else {   /* estúdio: sala escura com softboxes, as listras fortes de reflexo */
    s.background = new THREE.Color('#050506');   /* sala bem escura: o plástico só acende onde bate a faixa de luz */
    box(9, 0.9, 0, 4.2, 4, '#ffffff', 9); box(1.1, 8, -5, 0, 4.5, '#ffffff', 7); box(0.5, 8, 5.5, 0.5, 3, '#ffffff', 6);
    box(9, 0.5, 0, -4.5, 3, '#ffffff', 2); glare(1.4);
  }
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, 0.02).texture; pm.dispose();
  return env;
}

/* ---------- as faces do cartão: a imagem inteira, sem cortar ---------- */
const faces = new Map();   /* imagem (ou "exemplo:frente") → textura */
function sampleFace(back) {   /* sem imagem: um cartão de exemplo da safelayer */
  const W = 1712, H = 1080, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  g.fillStyle = '#0b0b0c'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 20;
  for (let x = -H; x < W; x += 48) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); }
  g.fillStyle = '#c6ff00'; g.fillRect(0, H - 60, W, 60);
  g.fillStyle = '#ffffff'; g.textBaseline = 'alphabetic';
  if (!back) {
    if (logoImg) { const s = 220; g.drawImage(logoImg, 110, 110, s, s * (logoImg.naturalHeight || 1) / (logoImg.naturalWidth || 1)); }
    g.font = '700 120px "Space Grotesk", Inter, sans-serif'; g.fillText('safelayer', 370, 270);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '500 54px Inter, sans-serif'; g.fillText('Cartão de exemplo · troque pela sua imagem', 110, 560);
    g.fillStyle = '#ffffff'; g.font = '600 76px Inter, sans-serif'; g.fillText('1013 × 638 px', 110, 680);
    g.fillStyle = '#16161a'; g.fillRect(1250, 380, 350, 440); g.fillStyle = 'rgba(255,255,255,.18)'; g.font = '500 44px Inter, sans-serif'; g.fillText('Foto', 1370, 615);
  } else {
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '500 54px Inter, sans-serif'; g.fillText('Verso do cartão', 110, 200);
    g.fillStyle = '#16161a'; g.fillRect(110, 300, W - 220, 150);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.font = '500 46px Inter, sans-serif'; g.fillText('safelayer.com', 110, 900);
  }
  return c;
}
function faceTexture(img, back, renderer) {
  const key = img || (back ? 'exemplo:verso' : 'exemplo:frente');
  if (faces.has(key)) return faces.get(key);
  let src;
  if (img) {
    const W = 1712, H = 1080, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(W / iw, H / ih);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);   /* imagem de outra proporção: sobra branco, nunca corta */
    g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    src = c;
  } else src = sampleFace(back);
  const t = new THREE.CanvasTexture(src);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (faces.size > 12) { for (const [k, v] of faces) { v.dispose(); faces.delete(k); break; } }
  faces.set(key, t);
  return t;
}

/* ---------- a cena ---------- */
let R = null;
function build() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;   /* neutro: as cores do cartão saem fiéis */
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.5, 200);
  const key = new THREE.DirectionalLight('#ffffff', 1.4); scene.add(key);
  const pivot = new THREE.Group(); scene.add(pivot);
  const maps = plasticMaps();

  /* o cartão: borda branca e as duas faces com a imagem */
  const cardShape = rounded(CARD.w, CARD.h, CARD.r);
  const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(cardShape, { depth: CARD.t, bevelEnabled: false, curveSegments: 10 }), new THREE.MeshStandardMaterial({ color: '#f1f1ef', roughness: 0.55 }));
  edge.geometry.translate(0, 0, -CARD.t / 2);
  const faceGeo = new THREE.ShapeGeometry(cardShape, 10), uv = faceGeo.attributes.uv, pos = faceGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / CARD.w + 0.5, pos.getY(i) / CARD.h + 0.5);
  const front = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ roughness: 0.42 })); front.position.z = CARD.t / 2 + 0.0008;
  const backGeo = faceGeo.clone(); backGeo.rotateY(Math.PI);
  const back = new THREE.Mesh(backGeo, new THREE.MeshStandardMaterial({ roughness: 0.42 })); back.position.z = -CARD.t / 2 - 0.0008;
  const card = new THREE.Group(); card.add(edge, front, back);

  /* o plástico: duas folhas transparentes, a solda branca em volta e, no crachá, o furo e o fecho */
  /* o plástico em duas camadas sobre a mesma folha: o REFLEXO (só o brilho do lugar, somado por cima, então a
     imagem atrás continua nítida) e o VÉU (o leitoso do plástico, quase nada no cristal, mais no fosco) */
  const sheetMat = new THREE.MeshPhysicalMaterial({ color: '#000000', metalness: 0, roughness: 0.05, ior: 1.46, specularIntensity: 1,
    clearcoat: 1, clearcoatRoughness: 0.03, normalMap: maps.normal, normalScale: new THREE.Vector2(0.12, 0.12), roughnessMap: maps.rough,
    envMapIntensity: 1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });   /* só a face virada para a câmera: somar os dois lados estoura o brilho */
  const hazeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.035, depthWrite: false });
  const weldMat = new THREE.MeshPhysicalMaterial({ color: '#f4f6f8', metalness: 0, roughness: 0.22, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, depthWrite: false });
  const sleeves = {};
  for (const [id, S] of Object.entries(SLEEVE)) {
    const grp = new THREE.Group(), gap = CARD.t / 2 + 0.035, sheet = 0.022;
    const outer = () => { const s = rounded(S.w, S.h, S.r); if (S.hole) s.holes.push(asPath(rounded(S.hole.w, S.hole.h, S.hole.h / 2, 0, S.hole.y))); return s; };
    for (const side of [1, -1]) {
      const g = new THREE.ExtrudeGeometry(outer(), { depth: sheet, bevelEnabled: false, curveSegments: 10 });
      for (const mat of [hazeMat, sheetMat]) { const m = new THREE.Mesh(g, mat); m.position.z = side > 0 ? gap : -gap - sheet; m.renderOrder = mat === sheetMat ? 2 : 1; grp.add(m); }
    }
    /* a solda: um aro em volta, um pouco mais grosso e leitoso, como nos protetores de verdade */
    const rim = rounded(S.w, S.h, S.r), rw = 0.2; rim.holes.push(asPath(rounded(S.w - rw * 2, S.h - rw * 2, Math.max(0.05, S.r - rw))));
    const rg = new THREE.ExtrudeGeometry(rim, { depth: gap * 2 + sheet * 2, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 10 });
    rg.translate(0, 0, -gap - sheet); grp.add(new THREE.Mesh(rg, weldMat));
    if (S.hole) {   /* o furo do cordão, com a borda soldada */
      const ring = rounded(S.hole.w + 0.24, S.hole.h + 0.24, (S.hole.h + 0.24) / 2, 0, S.hole.y); ring.holes.push(asPath(rounded(S.hole.w, S.hole.h, S.hole.h / 2, 0, S.hole.y)));
      const hg = new THREE.ExtrudeGeometry(ring, { depth: gap * 2 + sheet * 2, bevelEnabled: false, curveSegments: 12 }); hg.translate(0, 0, -gap - sheet); grp.add(new THREE.Mesh(hg, weldMat));
    }
    if (S.zip) {   /* o fecho: dois frisos de lado a lado, na frente e atrás */
      for (const side of [1, -1]) for (const dy of [0, 0.13]) {
        const z = new THREE.Mesh(new THREE.BoxGeometry(S.w - 0.4, 0.06, 0.018), weldMat); z.position.set(0, S.zip + dy, side * (gap + sheet + 0.009)); grp.add(z);
      }
    }
    sleeves[id] = grp; pivot.add(grp);
  }
  pivot.add(card);
  R = { canvas, renderer, scene, cam, key, pivot, card, front, back, sleeves, sheetMat, hazeMat, envs: {}, w: 0, h: 0 };
}

/* desenha um instante: yaw/pitch em graus; spin (0 a 1) soma uma volta inteira, para o vídeo de 360° */
export function renderCarteirinha(g, W, H, o, imgs, spin = 0) {
  if (!R) build();
  const { renderer, scene, cam, key, pivot, card, front, back, sleeves, sheetMat, hazeMat } = R;
  if (R.w !== W || R.h !== H) { renderer.setSize(W, H, false); R.w = W; R.h = H; }
  if (!R.envs[o.place]) R.envs[o.place] = place(renderer, o.place);
  scene.environment = R.envs[o.place]; scene.background = new THREE.Color(o.bg); renderer.setClearColor(o.bg);
  const la = THREE.MathUtils.degToRad(o.light);
  scene.environmentRotation.set(0, la, 0);
  key.position.set(Math.sin(la) * 6, 5, Math.cos(la) * 6);
  /* acabamento do plástico: cristal (liso e limpo) ou fosco (leitoso, como as capas de cartão) */
  const fosco = o.finish === 'fosco';
  sheetMat.roughness = fosco ? 0.38 : 0.05; sheetMat.clearcoatRoughness = fosco ? 0.35 : 0.03; hazeMat.opacity = fosco ? 0.26 : 0.035; sheetMat.normalScale.setScalar(fosco ? 0.06 : 0.12);

  front.material.map = faceTexture(imgs.front, false, renderer); front.material.needsUpdate = true;
  back.material.map = faceTexture(imgs.back, true, renderer); back.material.needsUpdate = true;
  const S = SLEEVE[o.sleeve] || SLEEVE.capa;
  for (const [id, grp] of Object.entries(sleeves)) grp.visible = id === (SLEEVE[o.sleeve] ? o.sleeve : 'capa');
  card.position.y = S.cardY;

  /* o conjunto girando em volta do próprio centro; a câmera enquadra a diagonal, então nada sai do quadro no giro */
  const yaw = THREE.MathUtils.degToRad(o.yaw) + spin * Math.PI * 2, pitch = THREE.MathUtils.degToRad(o.pitch) + (spin ? Math.sin(spin * Math.PI * 2) * 0.06 : 0);
  pivot.rotation.set(pitch, yaw, THREE.MathUtils.degToRad(o.roll || 0), 'XYZ');
  pivot.position.y = 0;
  for (const grp of Object.values(sleeves)) grp.position.y = 0;
  /* enquadra pela largura e pela altura do plástico (no giro a largura nunca passa disso), com folga para a perspectiva */
  const a = W / H, tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), need = Math.max(S.w / a, S.h) * (100 / (o.zoom || 100)) / 0.74;
  cam.aspect = a; cam.position.set(0, 0, need / (2 * tan) + 0.6); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  g.drawImage(R.canvas, 0, 0, W, H);
}
