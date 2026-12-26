// Texto del pie del comprobante para consultar su validez. El enlace solo se imprime si el negocio
// tiene sitio web configurado (Configuración > Empresa): sin él salía "/buscar" suelto.
export function voucherLookupUrl(website) {
  const site = String(website || "").trim().replace(/\/+$/, "");
  return site ? `${site}/buscar` : "";
}
