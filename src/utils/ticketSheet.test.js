import assert from "node:assert/strict";
import test from "node:test";
import { sheetHeight, trimSheet } from "./ticketSheet.js";

const MM = 72 / 25.4;
const fakeDoc = (pages, heightMm) => {
  const mediaBox = { bottomLeftX: 0, bottomLeftY: 0, topRightX: 80 * MM, topRightY: heightMm * MM };
  return {
    mediaBox,
    getNumberOfPages: () => pages,
    getPageInfo: () => ({ pageContext: { mediaBox } }),
    internal: { scaleFactor: MM },
  };
};

test("la hoja mide lo que ocupa el ticket más el margen de corte", () => {
  assert.equal(sheetHeight(412.3), 423);
  assert.equal(sheetHeight(20), 100);
});

test("recorta la hoja sin mover el borde superior", () => {
  const doc = fakeDoc(1, 1000);
  trimSheet(doc, 190);
  assert.equal(doc.mediaBox.topRightY, 1000 * MM);
  assert.ok(Math.abs((doc.mediaBox.topRightY - doc.mediaBox.bottomLeftY) / MM - 200) < 0.001);
});

test("no recorta un ticket de varias hojas ni alarga la hoja", () => {
  const several = fakeDoc(2, 1000);
  trimSheet(several, 50);
  assert.equal(several.mediaBox.bottomLeftY, 0);
  const full = fakeDoc(1, 1000);
  trimSheet(full, 995);
  assert.equal(full.mediaBox.bottomLeftY, 0);
});
