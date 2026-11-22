// audio.js — o som do safelayer vídeo: mixer e forma de onda.
// Caminho do som (WebAudio):
//   clipe (elemento de vídeo/áudio) → ganho do clipe (volume, fades) → canal da faixa (fader, EQ de 3 bandas,
//   compressor, pan, mudo/solo, medidor) → master (fader, medidor L/R) → caixa de som e gravação da exportação.
// Limpar voz (por faixa): passa-alta 85 Hz, passa-baixa 13 kHz, presença +3 dB em 3,2 kHz e portão de ruído (portao.js).
// Sala e Eco (por faixa, em paralelo, depois do compressor): reverb de sala (resposta gerada) e eco (atraso com
// retorno), como os efeitos de áudio do OpenReel.
// Fader em dB (−60 a +12; −60 = desligado). O vídeo das faixas V também tem som: cada faixa tem o seu canal.
export const DB_MIN = -60, DB_MAX = 12;
export const dbToGain = (db) => (db <= DB_MIN ? 0 : Math.pow(10, db / 20));
const toDb = (v) => (v > 1e-5 ? 20 * Math.log10(v) : -Infinity);

export class Mixer {
  constructor(actx) {
    this.actx = actx; this.strips = new Map();
    this.master = actx.createGain();
    this.split = actx.createChannelSplitter(2);
    this.mL = actx.createAnalyser(); this.mR = actx.createAnalyser();
    for (const a of [this.mL, this.mR]) a.fftSize = 1024;
    this.master.connect(this.split); this.split.connect(this.mL, 0); this.split.connect(this.mR, 1);
    /* na exportação o mixer roda fora do tempo real (OfflineAudioContext), sem a saída para a gravação */
    this.dest = actx.createMediaStreamDestination ? actx.createMediaStreamDestination() : null;
    this.master.connect(actx.destination); if (this.dest) this.master.connect(this.dest);
    this.buf = new Float32Array(1024);
    /* o portão de ruído roda num AudioWorklet; enquanto não carrega, o Limpar voz usa só os filtros */
    this.voiceReady = actx.audioWorklet?.addModule(new URL('./portao.js', import.meta.url)).then(() => { this.hasGate = true; for (const s of this.strips.values()) this.addGate(s); }).catch(() => {});
  }
  addGate(s) {
    if (s.gate || !this.hasGate) return;
    try {
      s.gate = new AudioWorkletNode(this.actx, 'portao', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      s.pres.disconnect(); s.pres.connect(s.gate).connect(s.lo);
      if (s.voz) s.gate.parameters.get('on').value = 1;
    } catch (e) { s.gate = null; }
  }
  /* a resposta de uma sala média (1,6 s), gerada uma vez: ruído que cai, mais escuro no fim */
  room() {
    if (this._room) return this._room;
    const a = this.actx, sr = a.sampleRate, n = Math.floor(sr * 1.6), b = a.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, x = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6); lp += (x - lp) * (0.55 - 0.4 * t); d[i] = lp; } }
    return (this._room = b);
  }
  /* canal da faixa (criado na primeira vez) */
  strip(id) {
    let s = this.strips.get(id);
    if (!s) {
      const a = this.actx, input = a.createGain(), fader = a.createGain(), pan = a.createStereoPanner(), meter = a.createAnalyser();
      /* EQ: graves (200 Hz), médios (1 kHz), agudos (5 kHz); compressor deixa a voz por igual */
      const lo = a.createBiquadFilter(), mid = a.createBiquadFilter(), hi = a.createBiquadFilter(), comp = a.createDynamicsCompressor();
      lo.type = 'lowshelf'; lo.frequency.value = 200; mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.9; hi.type = 'highshelf'; hi.frequency.value = 5000;
      meter.fftSize = 1024;
      /* Limpar voz: filtros neutros quando desligado (passa-alta em 10 Hz, passa-baixa em 22 kHz, presença 0 dB) */
      const hp = a.createBiquadFilter(), lp = a.createBiquadFilter(), pres = a.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 10; hp.Q.value = 0.7; lp.type = 'lowpass'; lp.frequency.value = 22000; lp.Q.value = 0.7; pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 1; pres.gain.value = 0;
      input.connect(fader).connect(hp).connect(lp).connect(pres).connect(lo).connect(mid).connect(hi).connect(comp).connect(pan).connect(meter); pan.connect(this.master);
      /* Sala (reverb) e Eco (delay): ramos em paralelo, mudos até a faixa ligar */
      const rev = a.createConvolver(), revWet = a.createGain(), dly = a.createDelay(2), fb = a.createGain(), dlyWet = a.createGain();
      rev.buffer = this.room(); revWet.gain.value = 0; dlyWet.gain.value = 0; dly.delayTime.value = 0.32; fb.gain.value = 0.32;
      comp.connect(rev).connect(revWet).connect(pan);
      comp.connect(dly); dly.connect(fb).connect(dly); dly.connect(dlyWet).connect(pan);
      s = { input, fader, hp, lp, pres, gate: null, voz: false, lo, mid, hi, comp, pan, meter, revWet, dlyWet, hold: -Infinity, holdAt: 0 };
      this.strips.set(id, s);
      this.addGate(s);
    }
    return s;
  }
  /* aplica faders, pan, mudo e solo do projeto (instant: sem a rampa curta, para a mistura da exportação) */
  apply(p, instant = false) {
    const solo = p.tracks.some((t) => t.solo), now = this.actx.currentTime;
    const set = (prm, v, tc) => { if (instant) prm.value = v; else prm.setTargetAtTime(v, now, tc); };
    for (const t of p.tracks) {
      const s = this.strip(t.id), on = !t.muted && (!solo || t.solo);
      set(s.fader.gain, on ? dbToGain(t.gain ?? 0) : 0, 0.015);
      set(s.pan.pan, (t.pan ?? 0) / 100, 0.015);
      const eq = t.eq || {};
      set(s.lo.gain, eq.lo || 0, 0.02); set(s.mid.gain, eq.mid || 0, 0.02); set(s.hi.gain, eq.hi || 0, 0.02);
      /* compressor desligado = razão 1 (passa reto) */
      s.comp.threshold.value = t.comp ? -24 : 0; s.comp.ratio.value = t.comp ? 4 : 1; s.comp.knee.value = t.comp ? 12 : 0;
      s.voz = !!t.voz;
      set(s.hp.frequency, t.voz ? 85 : 10, 0.02); set(s.lp.frequency, t.voz ? 13000 : 22000, 0.02); set(s.pres.gain, t.voz ? 3 : 0, 0.02);
      if (s.gate) s.gate.parameters.get('on').value = t.voz ? 1 : 0;
      set(s.revWet.gain, t.sala ? 0.32 : 0, 0.03); set(s.dlyWet.gain, t.eco ? 0.22 : 0, 0.03);
    }
    set(this.master.gain, dbToGain(p.master?.gain ?? 0), 0.015);
  }
  /* pico em dB de um analisador (para os medidores) */
  peak(an) {
    an.getFloatTimeDomainData(this.buf);
    let m = 0; for (let i = 0; i < this.buf.length; i++) { const v = Math.abs(this.buf[i]); if (v > m) m = v; }
    return toDb(m);
  }
  levels() {
    const out = {};
    for (const [id, s] of this.strips) out[id] = this.peak(s.meter);
    out.L = this.peak(this.mL); out.R = this.peak(this.mR);
    return out;
  }
}

/* forma de onda: 100 picos por segundo (0–255), lidos do áudio decodificado. Arquivo grande demais: sem onda */
export const PEAKS_PER_SEC = 100;
export async function peaksOf(blob, actx) {
  if (blob.size > 300e6) return null;
  try {
    const buf = await actx.decodeAudioData(await blob.arrayBuffer());
    const n = Math.max(1, Math.ceil(buf.duration * PEAKS_PER_SEC)), step = buf.sampleRate / PEAKS_PER_SEC, out = new Uint8Array(n);
    const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
    for (let i = 0; i < n; i++) {
      let m = 0; const a = Math.floor(i * step), b = Math.min(chans[0].length, Math.floor((i + 1) * step));
      for (const ch of chans) for (let k = a; k < b; k += 4) { const v = Math.abs(ch[k]); if (v > m) m = v; }
      out[i] = Math.min(255, Math.round(Math.sqrt(m) * 255));   /* raiz: o baixo fica visível */
    }
    return out;
  } catch (e) { return null; }   /* vídeo sem som, ou formato que o decodificador não lê */
}
/* desenha a onda do trecho [from, to] da mídia num canvas de w × h */
/* gain: o volume do clipe (1 = 100%); a onda cresce e encolhe com ele */
export function drawWave(cv, peaks, from, to, color, gain = 1) {
  const x = cv.getContext('2d'), w = cv.width, h = cv.height;
  x.clearRect(0, 0, w, h); x.fillStyle = color;
  const per = (to - from) * PEAKS_PER_SEC / w;
  for (let px = 0; px < w; px++) {
    const a = Math.floor(from * PEAKS_PER_SEC + px * per), b = Math.max(a + 1, Math.floor(from * PEAKS_PER_SEC + (px + 1) * per));
    let m = 0; for (let i = a; i < b && i < peaks.length; i++) if (peaks[i] > m) m = peaks[i];
    const bh = Math.max(1, Math.min(h, m / 255 * h * 0.92 * gain));
    x.fillRect(px, (h - bh) / 2, 1, bh);
  }
}
