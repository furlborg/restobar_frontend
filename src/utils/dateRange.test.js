import assert from "node:assert/strict";
import test from "node:test";
import { format } from "date-fns";
import { buildRangeShortcuts, initialMonths, readRange } from "./dateRange.js";

const show = (range) => range.map((time) => format(time, "dd/MM/yyyy HH:mm:ss"));
const at = (now, withTime = false) => buildRangeShortcuts(withTime, () => now);
const months = (range, now) => initialMonths(range, now)?.map((time) => format(time, "MM/yyyy")) ?? null;

test("botones rápidos sin hora: ninguno termina en el futuro", () => {
  const now = new Date(2026, 11, 28, 9, 30);
  const s = at(now);
  assert.deepEqual(show(s.Hoy()), ["28/12/2026 00:00:00", "28/12/2026 00:00:00"]);
  assert.deepEqual(show(s.Ayer()), ["27/12/2026 00:00:00", "27/12/2026 00:00:00"]);
  assert.deepEqual(show(s["Últimos 7 días"]()), ["22/12/2026 00:00:00", "28/12/2026 00:00:00"]);
  assert.deepEqual(show(s["Este mes"]()), ["01/12/2026 00:00:00", "28/12/2026 00:00:00"]);
  assert.deepEqual(show(s["Mes pasado"]()), ["01/11/2026 00:00:00", "30/11/2026 00:00:00"]);
  for (const pick of Object.values(s)) assert.ok(pick()[1] <= now.getTime());
});

test("botones rápidos con hora: incluyen el último día completo", () => {
  const s = at(new Date(2026, 11, 28, 9, 30), true);
  assert.deepEqual(show(s.Hoy()), ["28/12/2026 00:00:00", "28/12/2026 23:59:59"]);
  assert.deepEqual(show(s["Mes pasado"]()), ["01/11/2026 00:00:00", "30/11/2026 23:59:59"]);
});

test("cambio de año y meses cortos", () => {
  const enero = at(new Date(2027, 0, 1, 0, 5));
  assert.deepEqual(show(enero.Ayer()), ["31/12/2026 00:00:00", "31/12/2026 00:00:00"]);
  assert.deepEqual(show(enero["Mes pasado"]()), ["01/12/2026 00:00:00", "31/12/2026 00:00:00"]);
  const marzo = at(new Date(2027, 2, 31, 12));
  assert.deepEqual(show(marzo["Mes pasado"]()), ["01/02/2027 00:00:00", "28/02/2027 00:00:00"]);
});

test("el calendario abre en el mes anterior y el actual", () => {
  const now = new Date(2026, 11, 28);
  assert.deepEqual(months(null, now), ["11/2026", "12/2026"]);
  assert.deepEqual(months([new Date(2026, 9, 3), new Date(2026, 9, 9)], now), ["09/2026", "10/2026"]);
  assert.equal(months([new Date(2026, 9, 3), new Date(2026, 10, 9)], now), null);
});

test("lee el rango elegido como timestamp o como texto", () => {
  const expected = [new Date(2026, 10, 1), new Date(2026, 10, 4)];
  assert.deepEqual(readRange(expected.map(Number), undefined, undefined), expected);
  assert.deepEqual(readRange(undefined, ["01/11/2026", "04/11/2026"], "dd/MM/yyyy"), expected);
  for (const empty of [readRange(null), readRange(undefined, null, "dd/MM/yyyy"), readRange(undefined, ["x", "y"], "dd/MM/yyyy")]) {
    assert.equal(empty, null);
  }
});
