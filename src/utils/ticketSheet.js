// Largo de la hoja de los tickets de 80 mm. Sin DOM ni jsPDF.

// jsPDF gira la hoja si es más ancha que alta, así que nunca puede medir menos de 80 mm.
const MIN_HEIGHT_MM = 100;
// Espacio para cortar el papel sin tocar la última línea.
const TAIL_MM = 10;

/** Largo de la hoja, en mm, para un contenido de `contentMm`. */
export function sheetHeight(contentMm) {
  return Math.max(MIN_HEIGHT_MM, Math.ceil(contentMm) + TAIL_MM);
}

/**
 * Recorta la hoja de un documento de jsPDF ya dibujado hasta `contentMm`. Se dibuja en una hoja larga porque
 * el alto no se conoce antes; el recorte sube el borde inferior y no mueve lo dibujado.
 */
export function trimSheet(doc, contentMm) {
  if (doc.getNumberOfPages() > 1) return;
  const { mediaBox } = doc.getPageInfo(1).pageContext;
  const height = sheetHeight(contentMm) * doc.internal.scaleFactor;
  mediaBox.bottomLeftY = Math.max(mediaBox.bottomLeftY, mediaBox.topRightY - height);
}
