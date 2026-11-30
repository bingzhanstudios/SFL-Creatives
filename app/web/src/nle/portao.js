// portao.js — o portão de ruído do "Limpar voz" (AudioWorklet: roda na linha de áudio, sem pesar a tela).
// Mede o volume do som (envelope com ataque rápido e soltura lenta) e aprende sozinho o nível do fundo (ar-condicionado,
// chiado, rua): o "piso" é o menor nível dos últimos 3 s (blocos de 50 ms). Quando o som está perto do piso
// (só o fundo), o ganho desce até `floor` dB — não corta a zero, para a voz não "picotar"; quando passa `margin` dB
// acima do piso (alguém falando), abre. Assim funciona com microfone baixo ou alto, sem regular nada.
// Parâmetros: on (0/1), margin (dB acima do fundo para abrir), floor (dB no fundo).
class Portao extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'on', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'margin', defaultValue: 10, minValue: 3, maxValue: 30, automationRate: 'k-rate' },
      { name: 'floor', defaultValue: -18, minValue: -60, maxValue: 0, automationRate: 'k-rate' },
    ];
  }
  constructor() {
    super(); this.env = 0; this.gain = 1;
    this.ring = new Float32Array(60); this.ri = 0; this.bmin = Infinity; this.bn = 0;   /* 60 blocos de 50 ms (3 s); começa em 0 (aberto) até aprender */
  }
  process(inputs, outputs, params) {
    const inp = inputs[0], out = outputs[0];
    if (!inp.length) return true;
    const on = params.on[0] > 0.5, k = Math.pow(10, params.margin[0] / 20), low = Math.pow(10, params.floor[0] / 20);
    const att = Math.exp(-1 / (0.004 * sampleRate)), rel = Math.exp(-1 / (0.12 * sampleRate));       /* envelope: 4 ms sobe, 120 ms desce */
    const open = Math.exp(-1 / (0.006 * sampleRate)), close = Math.exp(-1 / (0.18 * sampleRate));   /* ganho: abre rápido, fecha devagar */
    const block = Math.round(0.05 * sampleRate);
    const n = inp[0].length;
    for (let i = 0; i < n; i++) {
      let peak = 0;
      for (let ch = 0; ch < inp.length; ch++) { const v = Math.abs(inp[ch][i]); if (v > peak) peak = v; }
      this.env = peak > this.env ? att * this.env + (1 - att) * peak : rel * this.env + (1 - rel) * peak;
      if (this.env < this.bmin) this.bmin = this.env;
      if (++this.bn >= block) { this.ring[this.ri] = this.bmin; this.ri = (this.ri + 1) % this.ring.length; this.bmin = Infinity; this.bn = 0; let m = Infinity; for (const v of this.ring) if (v < m) m = v; this.noise = m; }
      const want = !on || this.env > Math.max((this.noise || 0) * k, 0.0005) ? 1 : low;
      this.gain = want > this.gain ? open * this.gain + (1 - open) * want : close * this.gain + (1 - close) * want;
      for (let ch = 0; ch < out.length; ch++) out[ch][i] = (inp[ch] || inp[0])[i] * this.gain;
    }
    return true;
  }
}
registerProcessor('portao', Portao);
