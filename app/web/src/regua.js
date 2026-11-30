// regua.js — unidades de medida e desenho das réguas.
// Tudo parte de pixels do arquivo final + resolução (ppi): 1 pol = 25,4 mm.
// drawRuler só recebe um contexto 2D e números; quem chama decide onde fica a régua.

export const UNITS = ['px', 'mm', 'cm', 'pol'];
const PER_INCH = { px: null, mm: 25.4, cm: 2.54, pol: 1 };

/* px do arquivo → unidade, e de volta */
export const toUnit = (px, unit, ppi) => (unit === 'px' ? px : px / ppi * PER_INCH[unit]);
export const fromUnit = (v, unit, ppi) => (unit === 'px' ? v : v / PER_INCH[unit] * ppi);

/* casas decimais que fazem sentido em cada unidade */
const DECIMALS = { px: 0, mm: 1, cm: 2, pol: 2 };
export function formatUnit(v, unit) {
  return (+v.toFixed(DECIMALS[unit])).toLocaleString('pt-BR', { maximumFractionDigits: DECIMALS[unit] });
}

/* passo "redondo" (1, 2 ou 5 × 10ⁿ) maior ou igual a v */
function nice(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

/* desenha uma régua. origin: posição (px de tela) onde fica o zero; perPx: unidades por px de tela;
   marker: posição do cursor (px de tela) ou null. Sem perPx, desenha só o trilho. */
export function drawRuler(ctx, { length, thickness, dpr, vertical, origin, perPx, marker, colors }) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vertical ? thickness : length, vertical ? length : thickness);
  ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, vertical ? thickness : length, vertical ? length : thickness);
  ctx.fillStyle = colors.line;   /* divisa com o palco */
  vertical ? ctx.fillRect(thickness - 1, 0, 1, length) : ctx.fillRect(0, thickness - 1, length, 1);
  if (perPx > 0) {
    const major = nice(70 * perPx), minor = major / ([10, 5, 2].find((d) => major / d / perPx >= 5) || 1);
    const first = Math.ceil(-origin * perPx / minor) * minor, last = (length - origin) * perPx;
    ctx.font = '9px "Space Mono", ui-monospace, monospace'; ctx.textBaseline = 'top';
    for (let v = first; v <= last; v += minor) {
      const pos = Math.round(origin + v / perPx) + 0.5, isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      const len = isMajor ? thickness * 0.6 : Math.abs(v / (major / 2) - Math.round(v / (major / 2))) < 1e-6 ? thickness * 0.4 : thickness * 0.22;
      ctx.fillStyle = isMajor ? colors.major : colors.minor;
      vertical ? ctx.fillRect(thickness - 1 - len, pos - 0.5, len, 1) : ctx.fillRect(pos - 0.5, thickness - 1 - len, 1, len);
      if (isMajor) {
        const label = (+v.toFixed(6)).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
        ctx.fillStyle = colors.text;
        if (vertical) { ctx.save(); ctx.translate(2, pos + 3); ctx.rotate(Math.PI / 2); ctx.fillText(label, 0, -thickness + 4); ctx.restore(); }
        else ctx.fillText(label, pos + 3, 2);
      }
    }
  }
  if (marker != null) {   /* posição do cursor */
    ctx.fillStyle = colors.marker;
    vertical ? ctx.fillRect(0, Math.round(marker) - 0.5, thickness - 1, 1.5) : ctx.fillRect(Math.round(marker) - 0.5, 0, 1.5, thickness - 1);
  }
}
