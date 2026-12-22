// Menú "Reportes" de una caja: única definición para la lista y el detalle de caja.

export const EXCEL_PREFIX = "excel:";
export const EMAIL_KEY = "email";

const TICKETS = [
  { key: "till", label: "Reporte de caja" },
  { key: "totals", label: "Nuevo Reporte de caja" },
  { key: "simple", label: "Reporte simple de caja" },
  { key: "detailed", label: "Reporte detallado de caja" },
  { key: "sales", label: "Reporte de ventas" },
  { key: "methods", label: "Reporte por método de pago" },
  { key: "areas", label: "Productos por Area" },
];

// `report` es la ruta del Excel en el backend (reports/{caja}/{report}/).
const EXCEL_GROUPS = [
  {
    label: "Caja",
    items: [
      { report: "details", label: "Movimientos" },
      { report: "income", label: "Ingresos" },
      { report: "outcome", label: "Egresos" },
    ],
  },
  {
    label: "Pedidos",
    items: [
      { report: "orders", label: "General", filename: "Pedidos" },
      { report: "users_details", label: "Usuarios" },
    ],
  },
  {
    label: "Ventas",
    items: [
      { report: "sales", label: "Ventas" },
      { report: "products", label: "Productos" },
      { report: "categories", label: "Categorías" },
    ],
  },
];

export function findExcelReport(key) {
  const report = key.slice(EXCEL_PREFIX.length);
  const item = EXCEL_GROUPS.flatMap((group) => group.items).find((candidate) => candidate.report === report);
  return { report, filename: item.filename ?? item.label };
}

export function buildTillReportOptions({ canPrint, canExport }) {
  return [
    { label: "Imprimir", key: "print", disabled: !canPrint, children: TICKETS },
    {
      label: "Excel",
      key: "excel",
      disabled: !canExport,
      children: EXCEL_GROUPS.map((group) => ({
        label: group.label,
        key: `group:${group.label}`,
        children: group.items.map((item) => ({ label: item.label, key: `${EXCEL_PREFIX}${item.report}` })),
      })),
    },
    { type: "divider", key: "divider" },
    { label: "Enviar al correo", key: EMAIL_KEY },
  ];
}
