import assert from "node:assert/strict";
import test from "node:test";
import { format } from "date-fns";
import { buildRangeShortcuts, pickDay, readRange, withTimeOf } from "./dateRange.js";

const show = (range) => range.map((time) => format(time, "dd/MM/yyyy HH:mm:ss"));
const at = (now) => buildRangeShortcuts(() => now);

test("botones rápidos: ninguno termina en el futuro", () => {
  const now = new Date(2026, 11, 28, 9, 30);
  const s = at(now);
  assert.deepEqual(show(s.Hoy()), ["28/12/2026 00:00:00", "28/12/2026 00:00:00"]);
  assert.deepEqual(show(s.Ayer()), ["27/12/2026 00:00:00", "27/12/2026 00:00:00"]);
  assert.deepEqual(show(s["Últimos 7 días"]()), ["22/12/2026 00:00:00", "28/12/2026 00:00:00"]);
  assert.deepEqual(show(s["Este mes"]()), ["01/12/2026 00:00:00", "28/12/2026 00:00:00"]);
  assert.deepEqual(show(s["Mes pasado"]()), ["01/11/2026 00:00:00", "30/11/2026 00:00:00"]);
  for (const pick of Object.values(s)) assert.ok(pick()[1] <= now.getTime());
});

test("cambio de año y meses cortos", () => {
  const enero = at(new Date(2027, 0, 1, 0, 5));
  assert.deepEqual(show(enero.Ayer()), ["31/12/2026 00:00:00", "31/12/2026 00:00:00"]);
  assert.deepEqual(show(enero["Mes pasado"]()), ["01/12/2026 00:00:00", "31/12/2026 00:00:00"]);
  const marzo = at(new Date(2027, 2, 31, 12));
  assert.deepEqual(show(marzo["Mes pasado"]()), ["01/02/2027 00:00:00", "28/02/2027 00:00:00"]);
});

test("primer toque inicio, segundo fin en cualquier orden, tercero empieza de nuevo", () => {
  const [a, b, c] = [3, 9, 20].map((day) => new Date(2026, 11, day));
  assert.deepEqual(pickDay({ start: null, end: null }, b), [b, null]);
  assert.deepEqual(pickDay({ start: b, end: null }, c), [b, c]);
  assert.deepEqual(pickDay({ start: b, end: null }, a), [a, b]);
  assert.deepEqual(pickDay({ start: b, end: null }, b), [b, b]);
  assert.deepEqual(pickDay({ start: a, end: b }, c), [c, null]);
});

test("pone la hora elegida sobre el día elegido", () => {
  const result = withTimeOf(new Date(2026, 11, 3), new Date(2026, 10, 1, 23, 59, 59).getTime());
  assert.deepEqual(show([result]), ["03/12/2026 23:59:59"]);
});

test("lee el rango elegido como timestamp o como texto", () => {
  const expected = [new Date(2026, 10, 1), new Date(2026, 10, 4)];
  assert.deepEqual(readRange(expected.map(Number), undefined, undefined), expected);
  assert.deepEqual(readRange(undefined, ["01/11/2026", "04/11/2026"], "dd/MM/yyyy"), expected);
  for (const empty of [readRange(null), readRange(undefined, null, "dd/MM/yyyy"), readRange(undefined, ["x", "y"], "dd/MM/yyyy"), readRange([null, null]), readRange(undefined, [null, "04/11/2026"], "dd/MM/yyyy")]) {
    assert.equal(empty, null);
  }
});
