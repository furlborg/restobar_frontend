import test from "node:test";
import assert from "node:assert/strict";
import { numeroALetras } from "../hooks/numberText.js";
import { voucherLookupUrl } from "./voucherLookup.js";

test("el importe en letras lleva siempre dos dígitos de céntimos", () => {
  const cases = { "35.50": "50/100", "108.20": "20/100", "35.05": "05/100", "30.00": "00/100", "59.55": "55/100" };
  for (const [amount, cents] of Object.entries(cases)) {
    assert.ok(numeroALetras(amount, "SOLES").endsWith(` ${cents}`), `${amount}: ${numeroALetras(amount, "SOLES")}`);
  }
});

test("un total menor de un sol también se escribe", () => {
  assert.equal(numeroALetras("0.50", "SOLES").replace(/\s+/g, " "), "CERO SOLES 50/100");
});

test("sin sitio web no se imprime un enlace suelto", () => {
  for (const empty of [undefined, null, "", "  "]) assert.equal(voucherLookupUrl(empty), "");
  assert.equal(voucherLookupUrl("https://demo.pe/"), "https://demo.pe/buscar");
});
