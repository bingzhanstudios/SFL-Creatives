// batidas.js — acha as batidas de uma música (para pôr marcadores e cortar no ritmo). Puro: recebe as amostras.
// Adaptado do BeatDetectionEngine do OpenReel Video (MIT, © 2024-2026 Augustus Otu e colaboradores; ver
// LICENSE-openreel.txt): energia RMS em janelas, suavizada; limiar que se adapta ao trecho (mediana + média
// locais, para a introdução baixa e o refrão alto contarem igual); picos com subida e pelo menos 100 ms entre si
// viram ataques; o BPM é o intervalo mais votado (com o dobro e a metade pesando menos); a grade de batidas sai do
// BPM, presa aos ataques reais quando há um perto; a cada 4 batidas, o tempo forte do compasso.

const WIN = 2048, HOP = 512;

function rms(samples) {
  const n = Math.max(0, Math.floor((samples.length - WIN) / HOP)), out = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let s = 0; const o = f * HOP;
    for (let i = 0; i < WIN; i++) { const v = samples[o + i]; s += v * v; }
    out[f] = Math.sqrt(s / WIN);
  }
  return out;
}
function smooth(a, k = 5) {
  const out = new Float32Array(a.length), h = Math.floor(k / 2);
  for (let i = 0; i < a.length; i++) { let s = 0, n = 0; for (let j = i - h; j <= i + h; j++) if (j >= 0 && j < a.length) { s += a[j]; n++; } out[i] = s / n; }
  return out;
}
function threshold(e, sens) {
  const W = 50, out = new Float32Array(e.length);
  for (let i = 0; i < e.length; i++) {
    const w = Array.from(e.subarray(Math.max(0, i - W), Math.min(e.length, i + W))).sort((a, b) => a - b);
    const med = w[Math.floor(w.length / 2)], mean = w.reduce((a, b) => a + b, 0) / w.length;
    out[i] = (med + (mean - med) * (1 - sens)) * (1.5 - sens * 0.5);
  }
  return out;
}
function onsets(samples, sr, sens) {
  const e = smooth(rms(samples)), th = threshold(e, sens), out = [], gap = Math.floor((sr / HOP) * 0.1);
  let last = -10;
  for (let i = 1; i < e.length - 1; i++) {
    const c = e[i];
    if (c > e[i - 1] && c >= e[i + 1] && c > th[i] && c - e[i - 1] > th[i] * 0.3 && i - last >= gap) { out.push((i * HOP) / sr); last = i; }
  }
  return out;
}
function bpmOf(on, minBpm = 60, maxBpm = 200) {
  if (on.length < 4) return { bpm: 120, confidence: 0 };
  const votes = new Map(), add = (b, w) => { if (b >= minBpm && b <= maxBpm) votes.set(b, (votes.get(b) || 0) + w); };
  for (let i = 1; i < on.length; i++) {
    const iv = on[i] - on[i - 1]; if (iv < 60 / maxBpm || iv > 60 / minBpm) continue;
    add(Math.round(60 / iv), 1); add(Math.round(120 / iv), 0.5); add(Math.round(30 / iv), 0.3);
  }
  let bpm = 120, best = 0; for (const [b, s] of votes) if (s > best) { best = s; bpm = b; }
  return { bpm, confidence: best ? Math.min(1, best / Math.max(1, on.length - 1)) : 0 };
}

/* samples: canal mono; devolve { bpm, confidence, beats: [{ time, strong, down }] } */
export function findBeats(samples, sr, { sensitivity = 0.5 } = {}) {
  const dur = samples.length / sr, on = onsets(samples, sr, sensitivity), { bpm, confidence } = bpmOf(on);
  const step = 60 / bpm, beats = [];
  let t0 = 0;
  if (on.length) { t0 = on[0] - Math.round(on[0] / step) * step; while (t0 < 0) t0 += step; }
  for (let t = t0, i = 0; t < dur; t += step, i++) {
    let near = null, d0 = step * 0.3;
    for (const o of on) { const d = Math.abs(o - t); if (d < d0) { d0 = d; near = o; } if (o > t + step) break; }
    beats.push({ time: near ?? t, strong: near !== null });
  }
  /* tempo forte: a cada 4, a partir da primeira batida com ataque */
  const first = Math.max(0, beats.findIndex((b) => b.strong));
  beats.forEach((b, i) => { b.down = i >= first && (i - first) % 4 === 0; });
  return { bpm, confidence, beats };
}
