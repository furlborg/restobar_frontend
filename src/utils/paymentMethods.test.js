import test from "node:test";
import assert from "node:assert/strict";
import { paymentRows } from "./paymentMethods.js";

const describe = (id) => ({ 1: "EFECTIVO", 2: "YAPE" })[id] ?? null;
const nameOf = (payment) => paymentRows([{ amount: "4.00", ...payment }], describe)[0].name;

test("resuelve el nombre en cada formato de pago", () => {
  assert.equal(nameOf({ description: "EFECTIVO" }), "EFECTIVO");
  assert.equal(nameOf({ payment_method_name: "YAPE" }), "YAPE");
  assert.equal(nameOf({ method: "PLIN" }), "PLIN");
  assert.equal(nameOf({ payment_method: "TARJETA" }), "TARJETA");
  assert.equal(nameOf({ payment_method: 2 }), "YAPE");
  assert.equal(nameOf({ payment_method: "1" }), "EFECTIVO");
});

test("método desconocido queda vacío, no como un id suelto", () => {
  assert.equal(nameOf({ payment_method: 99 }), "");
  assert.equal(nameOf({}), "");
});

test("descarta pagos sin monto y listas ausentes", () => {
  assert.deepEqual(paymentRows([{ description: "EFECTIVO", amount: 0 }, null], describe), []);
  assert.deepEqual(paymentRows(null, describe), []);
});
