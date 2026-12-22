import { jsPDF } from "jspdf";
import { createDiscreteApi } from "naive-ui";
import { sheetHeight } from "./ticketSheet";

const { message, dialog } = createDiscreteApi(["message", "dialog"]);

const FRAME_CLASS = "pdf-print-frame";
// Los iframes de impresiones anteriores se quitan después de un rato (no al instante:
// quitar uno mientras su diálogo de impresión sigue abierto podría cancelarlo).
const FRAME_TTL_MS = 60_000;
// "load" avisa cuando abre el visor de PDF, no cuando ya tiene el documento. Imprimir en ese instante
// fallaba desde la segunda impresión en Chrome/Brave: el diálogo se cerraba solo o salía
// "Error al imprimir vista previa".
const VIEWER_READY_MS = 1000;
// Los tickets HTML miden 310 px de ancho: a esta escala entran en los 80 mm del papel.
const MM_PER_PX = 0.25;

/**
 * Pide al usuario abrir el PDF desde un botón: el clic permite abrir la pestaña
 * (abrirla sola, después de generar el PDF, la bloquea Safari).
 */
function offerPdf(url) {
  dialog.warning({
    title: "No se pudo abrir la impresión",
    content: "Abre el documento en una pestaña nueva e imprímelo desde ahí.",
    positiveText: "Abrir PDF",
    negativeText: "Cerrar",
    onPositiveClick: () => {
      window.open(url, "_blank");
    },
  });
}

function removeOldFrames() {
  const now = Date.now();
  document.querySelectorAll(`iframe.${FRAME_CLASS}`).forEach((frame) => {
    if (now - Number(frame.dataset.created) > FRAME_TTL_MS) {
      URL.revokeObjectURL(frame.src);
      frame.remove();
    }
  });
}

export function showReportError(error) {
  console.error(error);
  message.error("No se pudo generar el reporte. Inténtalo de nuevo.");
}

function printFrame(frame, url) {
  try {
    frame.contentWindow.focus();
    frame.contentWindow.print();
  } catch (error) {
    console.error(error);
    offerPdf(url);
  }
}

/**
 * Manda a imprimir un PDF de jsPDF desde un iframe oculto, en cualquier navegador.
 *
 * Antes se usaba doc.autoPrint(): la orden de imprimir iba dentro del PDF y Safari la ignora,
 * así que no salía nada y sin ningún aviso (probado en Safari 27 de macOS; Chrome sí imprimía).
 * Ahora se llama a print() del iframe cuando el visor ya tiene el PDF, que funciona en ambos.
 * Si el navegador no lo permite, se ofrece abrir el PDF.
 */
export function printPdfDocument(doc) {
  removeOldFrames();
  const url = doc.output("bloburl");
  const frame = document.createElement("iframe");
  frame.className = FRAME_CLASS;
  frame.dataset.created = String(Date.now());
  frame.style.position = "fixed";
  frame.style.width = "1px";
  frame.style.height = "1px";
  frame.style.opacity = "0.01";
  frame.onload = () => setTimeout(() => printFrame(frame, url), VIEWER_READY_MS);
  frame.src = url;
  document.body.appendChild(frame);
  return frame;
}

/** Alto que ocupa el ticket, en píxeles. Se mide aparte (shadow DOM) para que sus estilos no toquen la página. */
function measureHtml(html) {
  const host = document.createElement("div");
  host.style.cssText = "position:absolute;left:-10000px;top:0";
  host.attachShadow({ mode: "open" }).innerHTML = html;
  document.body.appendChild(host);
  const height = host.getBoundingClientRect().height;
  host.remove();
  return height;
}

/**
 * Imprime un reporte HTML del backend como ticket de 80 mm, en una sola hoja del largo del contenido.
 * Con hojas de 297 mm, las filas que caían en el salto salían cortadas.
 */
export function printTicketReport(html) {
  const doc = new jsPDF({ format: [80, sheetHeight(measureHtml(html) * MM_PER_PX)] });
  return Promise.resolve(
    doc.html(html, {
      html2canvas: { scale: MM_PER_PX },
      margin: [0, 2, 0, 2],
      callback: (pdf) => printPdfDocument(pdf),
    })
  ).catch(showReportError);
}
