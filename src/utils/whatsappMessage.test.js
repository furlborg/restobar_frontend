import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WHATSAPP_MESSAGE, renderWhatsappMessage, whatsappMessageExample } from "./whatsappMessage.js";

const VALUES = { cliente: "JUAN", comprobante: "B001-15", usuario: "caja1" };

test("vacío usa el mensaje predeterminado", () => {
  assert.equal(renderWhatsappMessage("  ", VALUES), renderWhatsappMessage(DEFAULT_WHATSAPP_MESSAGE, VALUES));
  assert.ok(renderWhatsappMessage(null, VALUES).startsWith("Hola! *JUAN*"));
});

test("reemplaza datos conocidos, repetidos, y deja las llaves desconocidas", () => {
  assert.equal(
    renderWhatsappMessage("{cliente} / {cliente} - {comprobante} {otro}", VALUES),
    "JUAN / JUAN - B001-15 {otro}",
  );
});

test("vista previa con datos de ejemplo", () => {
  assert.equal(whatsappMessageExample("Hola {cliente}, total {total}"), "Hola JUAN PÉREZ, total S/ 62.00");
});
