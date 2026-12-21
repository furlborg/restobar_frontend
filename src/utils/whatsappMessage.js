// Mensaje que acompaña al comprobante enviado por WhatsApp (Configuración avanzada, sale.whatsapp_message).
// Copia del predeterminado de apps/business/whatsapp_message.py del backend: si cambia allá, cámbialo aquí.
// El backend arma el mensaje real en cada envío; esto es para editar y mostrar la vista previa.

export const DEFAULT_WHATSAPP_MESSAGE =
  "Hola! *{cliente}*👋 \n \nAdjuntamos el comprobante *{comprobante}*, emitido por \n*{usuario}* \n \n" +
  "_Este es un mensaje automatizado por *FLIZZY*, Software de gestión de Restaurantes + Facturacion Electronica._";

// Datos disponibles en la plantilla (mismas claves que el backend).
export const WHATSAPP_MESSAGE_FIELDS = [
  { key: "cliente", label: "Cliente", example: "JUAN PÉREZ" },
  { key: "comprobante", label: "Comprobante", example: "B001-125" },
  { key: "usuario", label: "Usuario", example: "caja1" },
  { key: "empresa", label: "Empresa", example: "Mi Restaurante" },
  { key: "total", label: "Total", example: "S/ 62.00" },
  { key: "fecha", label: "Fecha", example: "21/12/2026" },
];

// Reemplaza {dato} por su valor; las llaves desconocidas quedan como están. Vacío = predeterminado.
export function renderWhatsappMessage(template, values) {
  let text = typeof template === "string" && template.trim() ? template : DEFAULT_WHATSAPP_MESSAGE;
  for (const [key, value] of Object.entries(values || {})) {
    text = text.split(`{${key}}`).join(value);
  }
  return text;
}

export function whatsappMessageExample(template) {
  const values = Object.fromEntries(WHATSAPP_MESSAGE_FIELDS.map((field) => [field.key, field.example]));
  return renderWhatsappMessage(template, values);
}
