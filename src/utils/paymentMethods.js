/**
 * Nombre del método de un pago, venga como venga: con descripción (ventas guardadas), con el
 * nombre en `method` o `payment_method` (al cobrar) o solo con su id (formulario de cobro).
 *
 * `describe(id)` busca la descripción en el catálogo de métodos de pago.
 */
export function paymentMethodName(payment, describe) {
  const named = payment.description || payment.payment_method_name || payment.method;
  if (named) return named;
  const method = payment.payment_method;
  if (method === null || method === undefined || method === "") return "";
  return Number.isNaN(Number(method)) ? method : describe(Number(method)) || "";
}

/** Pagos con monto, listos para imprimir: `[{ name, amount }]`. */
export function paymentRows(payments, describe) {
  if (!Array.isArray(payments)) return [];
  return payments
    .filter((payment) => Number(payment?.amount) > 0)
    .map((payment) => ({ name: paymentMethodName(payment, describe), amount: Number(payment.amount) }));
}
