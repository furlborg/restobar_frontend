// Tasa de IGV del negocio: única fuente para el frontend (refleja apps/business/tax.py del backend).
// Se configura en Configuración avanzada (business_settings.sale.igv_tax) como fracción
// (0.15 = 15 %; se acepta 15 por compatibilidad) y se aplica de inmediato al guardar.
// El backend recalcula base e IGV de cada línea al guardar la venta: esto es para mostrar montos.

export const FALLBACK_IGV_RATE = 0.18;

// 15 -> 0.15, "10.5" -> 0.105, 0.18 -> 0.18. Devuelve null si no es una tasa válida.
export function normalizeIgvRate(raw) {
  if (raw === null || raw === undefined || raw === "" || typeof raw === "boolean") return null;
  let rate = Number(raw);
  if (!Number.isFinite(rate) || rate < 0) return null;
  if (rate >= 1) rate = rate / 100;
  if (rate >= 1) return null;
  return Math.round(rate * 10000) / 10000;
}

// 10.5 -> "10.5", 18 -> "18", 10.25 -> "10.25" (hasta 2 decimales, sin ceros de más).
export function formatIgvPercentage(percentage) {
  return String(Math.round(Number(percentage) * 100) / 100);
}

// Tasa configurada en el bloque `sale` de la configuración (18 % si no hay una válida).
export function resolveIgvRate(saleSettings) {
  const rate = normalizeIgvRate((saleSettings || {}).igv_tax);
  return rate === null ? FALLBACK_IGV_RATE : rate;
}

const isTaxedLine = (line) => Number(line.product_affectation) === 10;
const lineTotalCents = (line) => Math.round((Number(line.price_sale) || 0) * (Number(line.quantity) || 0) * 100);

// Base e IGV cobrados del comprobante, igual que sum_taxed_lines del backend: se reparte el total gravado de
// una vez. Redondear línea por línea y sumar acumula céntimos.
export function chargedTaxTotals(lines, rate) {
  const total = (lines || [])
    .filter(isTaxedLine)
    .reduce((sum, line) => sum + lineTotalCents(line), 0);
  const base = Math.round(total / (1 + rate));
  return { base: base / 100, igv: (total - base) / 100 };
}

// Base e IGV referencial de las líneas que cumplan `matches` (cortesías gravadas), igual que split_taxed_total
// del backend: se reparte el total de cada línea (precio x cantidad), no el precio unitario. Redondear por
// unidad y multiplicar desvía los montos con la cantidad (0.10 x 300 al 15 % daba 27.00 / 3.00, no 26.09 / 3.91).
export function sumTaxedLines(lines, rate, matches) {
  let base = 0;
  let igv = 0;
  for (const line of lines || []) {
    if (!matches(line)) continue;
    const totalCents = lineTotalCents(line);
    const baseCents = Math.round(totalCents / (1 + rate));
    base += baseCents;
    igv += totalCents - baseCents;
  }
  return { base: base / 100, igv: igv / 100 };
}
