import assert from "node:assert/strict";
import test from "node:test";
import { useReadonlyRangesOnTouch } from "./touchDateRange.js";

const defaultsFor = (type, coarse) => {
  globalThis.window = { matchMedia: () => ({ matches: coarse }) };
  const picker = { props: { inputReadonly: Boolean, timePickerProps: [Object, Array] } };
  useReadonlyRangesOnTouch(picker);
  const result = {
    readonly: picker.props.inputReadonly.default({ type }),
    time: picker.props.timePickerProps.default({ type }),
  };
  delete globalThis.window;
  return result;
};

test("en pantalla táctil los rangos no abren el teclado", () => {
  for (const type of ["daterange", "datetimerange"]) {
    assert.deepEqual(defaultsFor(type, true), { readonly: true, time: { inputReadonly: true } });
  }
});

test("en PC se puede seguir escribiendo la fecha", () => {
  assert.deepEqual(defaultsFor("daterange", false), { readonly: false, time: undefined });
});

test("las fechas simples (por ejemplo, cumpleaños) no cambian en pantalla táctil", () => {
  for (const type of ["date", "datetime", undefined]) {
    assert.deepEqual(defaultsFor(type, true), { readonly: false, time: undefined });
  }
});
