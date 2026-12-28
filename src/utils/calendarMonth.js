import { addDays, addMonths, getDaysInMonth, isValid, parse, startOfDay, startOfMonth } from "date-fns";

export const DATE_FORMAT = "dd/MM/yyyy";
export const DATE_TIME_FORMAT = "dd/MM/yyyy HH:mm:ss";

/** Días del mes para pintar la grilla (domingo primero): los huecos antes del día 1 van como null. */
export function monthCells(month) {
  const first = startOfMonth(month);
  const days = Array.from({ length: getDaysInMonth(first) }, (_, index) => addDays(first, index));
  return [...Array(first.getDay()).fill(null), ...days];
}

/** Meses a la vista. `lookBack` deja el mes elegido a la derecha, para fechas que se eligen hacia atrás. */
export function visibleMonths(date, { count = 2, lookBack = false } = {}) {
  const first = addMonths(startOfMonth(date), lookBack ? 1 - count : 0);
  return Array.from({ length: count }, (_, index) => addMonths(first, index));
}

/** Cambia el día y conserva la hora. */
export function withDay(date, day) {
  const next = new Date(date);
  next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return next;
}

/** Fecha escrita a mano (dd/MM/yyyy); null si no existe o está incompleta. */
export function parseDay(text) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text || "")) return null;
  const day = parse(text, DATE_FORMAT, new Date());
  return isValid(day) ? startOfDay(day) : null;
}
