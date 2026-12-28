import { isValid, parse, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";

/** Botones rápidos, en días completos: [primer día, último día] a las 00:00. */
export function buildRangeShortcuts(getNow = () => new Date()) {
  const range = (pick) => () => pick(getNow()).map((date) => startOfDay(date).getTime());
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
    ? value.map((item) => new Date(item ?? NaN))
    : Array.isArray(formattedValue) && format
      ? formattedValue.map((item) => parse(item ?? "", format, new Date()))
      : [];
  return dates.length === 2 && dates.every(isValid) ? dates : null;
}

/** Toque en el calendario: el primero marca el inicio, el segundo el fin (en cualquier orden) y el tercero empieza otro. */
export function pickDay({ start, end }, day) {
  if (!start || end) return [day, null];
  return day < start ? [day, start] : [start, day];
}

/** El día de `day` con la hora de `time`. */
export function withTimeOf(day, time) {
  const source = new Date(time);
  const result = new Date(day);
  result.setHours(source.getHours(), source.getMinutes(), source.getSeconds(), 0);
  return result;
}
