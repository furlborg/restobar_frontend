import test from "node:test";
import assert from "node:assert/strict";
import { afterPaymentRoute, amountToCharge, canConfirmPayments, missingAmount, paidAmount, pendingSummary } from "./orderCharge.js";

const delivery = { order_type: "D", amount: "45.50", delivery_info: { amount: "5.00" } };

test("el envío se descuenta solo si el delivery no entra a caja", () => {
  assert.equal(amountToCharge(delivery, true), 45.5);
  assert.equal(amountToCharge(delivery, false), 40.5);
  assert.equal(amountToCharge({ order_type: "D", amount: "20.00", delivery_info: null }, false), 20);
});

test("para llevar nunca descuenta envío", () => {
  assert.equal(amountToCharge({ order_type: "P", amount: "18.90" }, false), 18.9);
});

test("suma los pagos en céntimos", () => {
  const payments = [{ payment_method: 1, amount: "0.10" }, { payment_method: 2, amount: "0.20" }];
  assert.equal(paidAmount(payments), 0.3);
  assert.equal(missingAmount(payments, 0.3), 0);
  assert.equal(canConfirmPayments(payments, 0.3), true);
});

test("no confirma si falta, sobra, no hay método o un pago es cero", () => {
  assert.equal(canConfirmPayments(null, 10), false);
  assert.equal(canConfirmPayments([], 0), false);
  assert.equal(canConfirmPayments([{ payment_method: 1, amount: "9.99" }], 10), false);
  assert.equal(canConfirmPayments([{ payment_method: 1, amount: "10.01" }], 10), false);
  assert.equal(canConfirmPayments([{ payment_method: null, amount: "10" }], 10), false);
  assert.equal(canConfirmPayments([{ payment_method: 1, amount: "10" }, { payment_method: 2, amount: "0" }], 10), false);
  assert.equal(canConfirmPayments([{ payment_method: 1, amount: "" }], 10), false);
});

test("resume los pendientes por tipo", () => {
  const of = (...types) => types.map((order_type) => ({ order_type }));
  assert.equal(pendingSummary([]), "");
  assert.equal(pendingSummary(of("P")), "1 para llevar");
  assert.equal(pendingSummary(of("M", "D", "D")), "2 delivery y 1 en mesa");
  assert.equal(pendingSummary(of("M", "D", "P", "D")), "2 delivery, 1 para llevar y 1 en mesa");
});

test("tras cobrar una mesa se vuelve a los pendientes solo si se vino del cierre de caja", () => {
  assert.deepEqual(afterPaymentRoute({ till: "7" }), { name: "TillList", query: { pending: "7" } });
  assert.deepEqual(afterPaymentRoute({}), { name: "TableHome" });
  assert.deepEqual(afterPaymentRoute(undefined, "WHome"), { name: "WHome" });
});
