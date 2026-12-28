import test from "node:test";
import assert from "node:assert/strict";
import { format } from "date-fns";
import { monthCells, parseDay, visibleMonths, withDay } from "./calendarMonth.js";

const labels = (months) => months.map((month) => format(month, "MM/yyyy"));

test("la grilla empieza en el día correcto y trae todo el mes", () => {
  const december = monthCells(new Date(2026, 11, 28)); // 1/12/2026 es martes
  assert.equal(december.findIndex(Boolean), 2);
  assert.equal(december.filter(Boolean).length, 31);
  assert.equal(monthCells(new Date(2028, 1, 10)).filter(Boolean).length, 29);
});

test("meses a la vista: hacia atrás, hacia adelante y uno solo en celular", () => {
  const date = new Date(2026, 11, 28);
  assert.deepEqual(labels(visibleMonths(date, { lookBack: true })), ["11/2026", "12/2026"]);
  assert.deepEqual(labels(visibleMonths(date)), ["12/2026", "01/2027"]);
  assert.deepEqual(labels(visibleMonths(date, { count: 1, lookBack: true })), ["12/2026"]);
  assert.deepEqual(labels(visibleMonths(new Date(2026, 0, 31), { lookBack: true })), ["12/2025", "01/2026"]);
});

test("cambiar el día conserva la hora", () => {
  const result = withDay(new Date(2026, 0, 31, 11, 24, 13), new Date(2026, 1, 28));
  assert.equal(format(result, "dd/MM/yyyy HH:mm:ss"), "28/02/2026 11:24:13");
});

test("la fecha escrita a mano solo vale si existe y está completa", () => {
  assert.equal(format(parseDay("27/12/2026"), "dd/MM/yyyy"), "27/12/2026");
  for (const text of ["31/02/2026", "27/12/20", "27-12-2026", "", null]) assert.equal(parseDay(text), null);
});
