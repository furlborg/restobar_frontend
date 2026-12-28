import { addMonths, endOfDay, isSameMonth, isValid, parse, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";

// Misma condición que el calendario de un solo mes en style/mobile-responsive.css
export const SINGLE_MONTH_QUERY = "(max-width: 768px), (pointer: coarse)";

/** Botones rápidos. Con hora, el último día va completo; sin hora termina a las 00:00 para no contar como fecha futura. */
export function buildRangeShortcuts(withTime, getNow = () => new Date()) {
  const range = (pick) => () => {
    const [start, end] = pick(getNow());
    return [startOfDay(start).getTime(), (withTime ? endOfDay(end) : startOfDay(end)).getTime()];
  };
  return {
    Hoy: range((now) => [now, now]),
    Ayer: range((now) => [subDays(now, 1), subDays(now, 1)]),
    "Últimos 7 días": range((now) => [subDays(now, 6), now]),
    "Este mes": range((now) => [startOfMonth(now), now]),
    "Mes pasado": range((now) => [startOfMonth(subMonths(now, 1)), subDays(startOfMonth(now), 1)]),
  };
}

/** Fechas elegidas, vengan como timestamp o como texto con formato. Devuelve null si no hay un rango válido. */
export function readRange(value, formattedValue, format) {
  const dates = Array.isArray(value)
    ? value.map((item) => new Date(item))
    : Array.isArray(formattedValue) && format
      ? formattedValue.map((item) => parse(item, format, new Date()))
      : [];
  return dates.length === 2 && dates.every(isValid) ? dates : null;
}

/**
 * Meses con los que abre el calendario doble: el anterior y el actual, porque se consulta hacia atrás.
 * Si el rango elegido cruza meses devuelve null y se muestran los meses de ese rango.
 */
export function initialMonths(range, now = new Date()) {
  const [start, end] = range ?? [now, now];
  if (!isSameMonth(start, end)) return null;
  const last = startOfMonth(end);
  return [addMonths(last, -1).getTime(), last.getTime()];
}
