// legendas.js — a parte pura da legenda automática (sem DOM): onde cortar o áudio para o Whisper ouvir e como
// transformar o que ele ouviu em legendas curtas, com tempo.

/* os modelos (Whisper em ONNX, versão quantizada q8): baixados uma vez, na primeira legenda */
export const MODELS = { base: 'onnx-community/whisper-base_timestamped', small: 'onnx-community/whisper-small_timestamped' };   /* as versões "timestamped" dão o tempo de cada palavra (edição pelo texto) e também o das frases */
export const MODEL_MB = { base: 77, small: 249 };
/* a tradução: NLLB-200 da Meta (200 idiomas), versão quantizada q8; baixa uma vez, na primeira tradução */
export const MT_MODEL = 'Xenova/nllb-200-distilled-600M', MT_MB = 912;

/* os idiomas da legenda e da tradução: o código do Whisper (o que ele ouve) e o do NLLB (o que ele traduz) */
export const LANGS = [
  ['pt', 'por_Latn', 'Português'], ['en', 'eng_Latn', 'Inglês'], ['es', 'spa_Latn', 'Espanhol'], ['fr', 'fra_Latn', 'Francês'],
  ['de', 'deu_Latn', 'Alemão'], ['it', 'ita_Latn', 'Italiano'], ['nl', 'nld_Latn', 'Holandês'], ['pl', 'pol_Latn', 'Polonês'],
  ['ru', 'rus_Cyrl', 'Russo'], ['uk', 'ukr_Cyrl', 'Ucraniano'], ['tr', 'tur_Latn', 'Turco'], ['ar', 'arb_Arab', 'Árabe'],
  ['he', 'heb_Hebr', 'Hebraico'], ['fa', 'pes_Arab', 'Persa'], ['hi', 'hin_Deva', 'Hindi'], ['bn', 'ben_Beng', 'Bengali'],
  ['ur', 'urd_Arab', 'Urdu'], ['ta', 'tam_Taml', 'Tâmil'], ['id', 'ind_Latn', 'Indonésio'], ['ms', 'zsm_Latn', 'Malaio'],
  ['tl', 'tgl_Latn', 'Filipino'], ['vi', 'vie_Latn', 'Vietnamita'], ['th', 'tha_Thai', 'Tailandês'], ['zh', 'zho_Hans', 'Chinês'],
  ['ja', 'jpn_Jpan', 'Japonês'], ['ko', 'kor_Hang', 'Coreano'], ['sv', 'swe_Latn', 'Sueco'], ['no', 'nob_Latn', 'Norueguês'],
  ['da', 'dan_Latn', 'Dinamarquês'], ['fi', 'fin_Latn', 'Finlandês'], ['cs', 'ces_Latn', 'Tcheco'], ['sk', 'slk_Latn', 'Eslovaco'],
  ['hu', 'hun_Latn', 'Húngaro'], ['ro', 'ron_Latn', 'Romeno'], ['el', 'ell_Grek', 'Grego'], ['bg', 'bul_Cyrl', 'Búlgaro'],
  ['hr', 'hrv_Latn', 'Croata'], ['ca', 'cat_Latn', 'Catalão'], ['sw', 'swh_Latn', 'Suaíli'],
].map(([id, nllb, name]) => ({ id, nllb, name }));
export const langOf = (id) => LANGS.find((l) => l.id === id);

/* a legenda traduzida volta a caber em até duas linhas */
export const rewrap = (s, line = 24) => twoLines(s.replace(/\s+/g, ' ').trim(), line);

/* trechos de no máximo 30 s (o tamanho que o Whisper ouve de uma vez), cortados no ponto mais quieto entre 22 e
   29 s, para não partir palavras. Trechos em silêncio ficam de fora: o Whisper costuma inventar frases neles. */
export function windowsOf(audio, sr, { max = 29, min = 22, quiet = 0.004 } = {}) {
  const hop = Math.round(sr * 0.02), n = Math.floor(audio.length / hop), rms = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * hop, e = j + hop; j < e; j++) s += audio[j] * audio[j];
    rms[i] = Math.sqrt(s / hop);
  }
  const out = [], total = audio.length / sr;
  let a = 0;
  while (a < total - 0.05) {
    let b = Math.min(total, a + max);
    if (b < total) {
      let best = b, low = Infinity;
      for (let i = Math.floor((a + min) / 0.02); i < Math.floor(b / 0.02) && i < n; i++) if (rms[i] < low) { low = rms[i]; best = i * 0.02; }
      b = best;
    }
    let peak = 0;
    for (let i = Math.floor(a / 0.02); i < Math.floor(b / 0.02) && i < n; i++) peak = Math.max(peak, rms[i]);
    if (peak > quiet) out.push([a, b]);
    a = b;
  }
  return out;
}

/* o que não é fala: [Música], (risos), ♪, e os vazios */
const noise = (t) => !t || /^[\s.…,!?-]*$/.test(t) || /^[\s]*[[(♪*].*[\])♪*][\s.]*$/.test(t);

/* uma frase do Whisper vira uma ou mais legendas de até `chars` letras (em até duas linhas), com o tempo
   dividido pelo tamanho de cada pedaço; nenhuma legenda encosta na próxima nem dura menos de `minDur` */
export function toCaptions(chunks, { chars = 42, line = 24, minDur = 0.6, gap = 0.04 } = {}) {
  const caps = [];
  for (const ch of chunks) {
    const text = ch.text.replace(/\s+/g, ' ').trim();
    if (noise(text) || !(ch.e > ch.s)) continue;
    const words = text.split(' '), parts = [];
    let cur = '';
    for (const w of words) {
      if (cur && (cur + ' ' + w).length > chars) { parts.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
    }
    if (cur) parts.push(cur);
    /* a última legenda curta demais junta com a anterior */
    if (parts.length > 1 && parts.at(-1).length < 10) parts.splice(-2, 2, `${parts.at(-2)} ${parts.at(-1)}`);
    const len = parts.reduce((s, x) => s + x.length, 0);
    let t = ch.s;
    for (const x of parts) {
      const d = (ch.e - ch.s) * (x.length / len);
      caps.push({ text: twoLines(x, line), s: t, e: t + d });
      t += d;
    }
  }
  caps.sort((a, b) => a.s - b.s);
  for (let i = 0; i < caps.length; i++) {
    const c = caps[i], next = caps[i + 1];
    c.e = Math.max(c.e, c.s + minDur);
    if (next && c.e > next.s - gap) c.e = Math.max(c.s + 0.1, next.s - gap);
  }
  return caps.filter((c) => c.e - c.s >= 0.1);
}

/* quebra no espaço mais perto do meio, se passar de uma linha */
function twoLines(s, line) {
  if (s.length <= line) return s;
  const mid = s.length / 2;
  let best = -1;
  for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best < 0 ? s : `${s.slice(0, best)}\n${s.slice(best + 1)}`;
}

/* ---------- SRT e WebVTT: ler e escrever ----------
   Portado da leitura tolerante do FilmCraft (crates/captions, srt.rs e vtt.rs; MIT ou Apache-2.0,
   github.com/storytold/filmcraft): aceita vírgula ou ponto nos milésimos, relógio sem a hora (mm:ss), número de
   índice faltando, configurações depois do tempo (X1:… ou position:…), e pula legenda com fim antes do começo. */
export function parseClock(s) {
  const m = /^(?:(\d{1,4}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,9}))?$/.exec(s.trim());
  if (!m || +m[2] >= 60 || +m[3] >= 60) return null;
  return (+(m[1] || 0) * 60 + +m[2]) * 60 + +m[3] + (m[4] ? +m[4] / 10 ** m[4].length : 0);
}
function timing(line) {
  const i = line.indexOf('-->'); if (i < 0) return null;
  const a = parseClock(line.slice(0, i)), rest = line.slice(i + 3).trim(), b = parseClock(rest.split(/\s/)[0] || '');
  return a === null || b === null ? null : [a, b];
}
const isIndex = (l) => /^\d{1,10}$/.test(l.trim());
/* tira o que é marcação (<i>, <b>, <font>, {\an8}, <v Nome>) e deixa só o texto */
export const plain = (t) => t.replace(/<[^>]*>/g, '').replace(/\{\[^}]*\}/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();

export function parseSrt(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/), caps = [];
  for (let i = 0; i < lines.length;) {
    const tm = timing(lines[i]);
    if (!tm) { i++; continue; }
    i++;
    const body = [];
    while (i < lines.length && lines[i].trim() && !timing(lines[i]) && !(isIndex(lines[i]) && timing(lines[i + 1] || ''))) body.push(lines[i++].trimEnd());
    if (tm[1] > tm[0]) caps.push({ s: tm[0], e: tm[1], text: plain(body.join('\n')) });
  }
  return caps;
}
export function parseVtt(text) {
  const blocks = text.replace(/^\uFEFF/, '').split(/\r?\n[ \t]*\r?\n/).map((b) => b.split(/\r?\n/).filter((l) => l.trim()));
  const caps = [];
  for (const b of blocks) {
    if (!b.length || /^(WEBVTT|NOTE|STYLE|REGION)\b/.test(b[0].trim()) && !b.some((l) => l.includes('-->'))) continue;
    const at = b.findIndex((l) => l.includes('-->')); if (at < 0) continue;
    const tm = timing(b[at]);
    if (tm && tm[1] > tm[0]) caps.push({ s: tm[0], e: tm[1], text: plain(b.slice(at + 1).join('\n')) });
  }
  return caps;
}
/* qual dos dois, pelo conteúdo (o nome do arquivo pode mentir) */
export const parseCaptions = (text) => (/^\uFEFF?WEBVTT/.test(text) ? parseVtt(text) : parseSrt(text)).filter((c) => c.text);

const clock = (t, sep) => {
  const ms = Math.round(Math.max(0, t) * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms % 1000).padStart(3, '0')}`;
};
export const writeSrt = (caps) => caps.map((c, i) => `${i + 1}\n${clock(c.s, ',')} --> ${clock(c.e, ',')}\n${c.text}\n`).join('\n');
export const writeVtt = (caps) => `WEBVTT\n\n${caps.map((c) => `${clock(c.s, '.')} --> ${clock(c.e, '.')}\n${c.text}\n`).join('\n')}`;
