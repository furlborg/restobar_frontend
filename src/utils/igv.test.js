import test from "node:test";
import assert from "node:assert/strict";
import { chargedTaxTotals, formatIgvPercentage, normalizeIgvRate, resolveIgvRate, FALLBACK_IGV_RATE, sumTaxedLines } from "./igv.js";

test("normalizeIgvRate acepta porcentaje o fracción", () => {
  assert.equal(normalizeIgvRate(15), 0.15);
  assert.equal(normalizeIgvRate("10.5"), 0.105);
  assert.equal(normalizeIgvRate(0.18), 0.18);
  assert.equal(normalizeIgvRate(0), 0);
  for (const invalid of [null, undefined, "", "abc", -1, 150, true]) {
    assert.equal(normalizeIgvRate(invalid), null, String(invalid));
  }
});

test("resolveIgvRate usa la tasa configurada", () => {
  assert.equal(resolveIgvRate({ igv_tax: 0.15 }), 0.15);
  assert.equal(resolveIgvRate({ igv_tax: 10.5 }), 0.105);
});

test("resolveIgvRate sin configuración usa el respaldo histórico", () => {
  assert.equal(resolveIgvRate(undefined), FALLBACK_IGV_RATE);
});

test("formatIgvPercentage no redondea la tasa del comprobante", () => {
  assert.equal(formatIgvPercentage(18), "18");
  assert.equal(formatIgvPercentage(0.105 * 100), "10.5");
  assert.equal(formatIgvPercentage(10.25), "10.25");
});

test("chargedTaxTotals reparte el total gravado, igual que el backend", () => {
  const line = (price_sale, quantity, product_affectation = 10) => ({ price_sale, quantity, product_affectation });
  const cases = [
    [0.15, [line(12.9, 20), line(10, 2, 20)], 224.35, 33.65],
    [0.15, [line("0.10", 300)], 26.09, 3.91],
    [0.18, [line(8.5, 7), line(12.9, 3), line(10, 1, 20)], 83.22, 14.98],
    [0.105, [line(8.5, 20)], 153.85, 16.15],
    [0, [line(8.5, 1)], 8.5, 0],
    [0.15, Array.from({ length: 6 }, () => line(12.9, 2)), 134.61, 20.19], // línea por línea daba 134.58
  ];
  for (const [rate, lines, base, igv] of cases) {
    assert.deepEqual(chargedTaxTotals(lines, rate), { base, igv }, JSON.stringify(lines));
  }
  assert.deepEqual(chargedTaxTotals(undefined, 0.18), { base: 0, igv: 0 });
});

test("sumTaxedLines suma las líneas del criterio (cortesías gravadas)", () => {
  const lines = [{ price_sale: 11.8, quantity: 2, product_affectation: 15 }, { price_sale: 5, quantity: 1, product_affectation: 10 }];
  assert.deepEqual(sumTaxedLines(lines, 0.18, (l) => l.product_affectation === 15), { base: 20, igv: 3.6 });
});
