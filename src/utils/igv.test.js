import test from "node:test";
import assert from "node:assert/strict";
import { normalizeIgvRate, resolveIgvRate, FALLBACK_IGV_RATE } from "./igv.js";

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
