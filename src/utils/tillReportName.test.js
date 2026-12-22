import test from "node:test";
import assert from "node:assert/strict";
import { tillExcelName } from "./tillReportName.js";

test("usa la fecha de apertura de la caja", () => {
  const till = { id: 12, created: "5/12/2026 08:43:11" };
  assert.equal(tillExcelName("Ventas", till), "Reporte Ventas Caja #12 2026-12-05.xlsx");
});

test("sin fecha de caja usa la de hoy", () => {
  assert.equal(tillExcelName("Pedidos", { id: 7 }, new Date(2026, 0, 3)), "Reporte Pedidos Caja #7 2026-01-03.xlsx");
});
