import test from "node:test";
import assert from "node:assert/strict";
import { sumLines } from "./money.js";

const pending = (credit) => credit.pending_amount;
const debts = (...amounts) => amounts.map((pending_amount) => ({ pending_amount }));

test("pagar varias deudas juntas envía un monto de dos decimales en cualquier orden", () => {
  // En JS, 3.8 + 6.8 + 11.7 da 22.299999999999997 y el servidor lo rechazaba.
  assert.equal(sumLines(debts(3.8, 6.8, 11.7), pending), 22.3);
  assert.equal(sumLines(debts(11.7, 6.8, 3.8), pending), 22.3);
});

test("sin deudas marcadas el monto es cero", () => {
  assert.equal(sumLines([], pending), 0);
});
