/** Fecha yyyy-MM-dd de una fecha del backend ("dd/mm/yyyy hh:mm:ss"), o la de hoy si no viene. */
function reportDate(created, today) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(created ?? "");
  const [day, month, year] = match
    ? match.slice(1)
    : [today.getDate(), today.getMonth() + 1, today.getFullYear()].map(String);
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** Nombre del Excel de una caja: "Reporte Ventas Caja #12 2026-12-22.xlsx". */
export function tillExcelName(report, till, today = new Date()) {
  return `Reporte ${report} Caja #${till.id} ${reportDate(till.created, today)}.xlsx`;
}
