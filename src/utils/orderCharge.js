import { cents } from "./checkout.js";

/**
 * Cobro de un pedido que quedó pendiente (delivery o para llevar) y resumen de los pendientes
 * de una caja. Funciones puras, sin Vue: las usan Pedidos y el cierre de caja.
 */

export const ORDER_STATUS_PENDING = "1";

const ORDER_TYPE_LABELS = {
  D: "delivery",
  P: "para llevar",
  M: "en mesa",
};

/** Monto a cobrar: si el delivery no entra a caja (Ajustes), se descuenta su costo de envío. */
export function amountToCharge(order, deliveryAffectsTill) {
  const total = cents(order?.amount);
  const shipping = !deliveryAffectsTill && order?.order_type === "D" ? cents(order.delivery_info?.amount) : 0;
  return (total - shipping) / 100;
}

export function paidAmount(payments) {
  return (payments || []).reduce((sum, payment) => sum + cents(payment.amount), 0) / 100;
}

/** Lo que falta cobrar; negativo si los pagos superan el total. */
export function missingAmount(payments, total) {
  return (cents(total) - cents(paidAmount(payments))) / 100;
}

/** Los pagos deben sumar el total exacto, con método elegido y montos mayores a cero. */
export function canConfirmPayments(payments, total) {
  if (!payments?.length) return false;
  return (
    missingAmount(payments, total) === 0 &&
    payments.every((payment) => payment.payment_method !== null && cents(payment.amount) > 0)
  );
}

/** Al terminar de cobrar una mesa: si se llegó desde el cierre de caja, vuelve a sus pendientes. */
export function afterPaymentRoute(query, fallback = "TableHome") {
  return query?.till ? { name: "TillList", query: { pending: query.till } } : { name: fallback };
}

/** "2 delivery, 1 para llevar y 3 en mesa". */
export function pendingSummary(orders) {
  const parts = Object.keys(ORDER_TYPE_LABELS)
    .map((type) => [type, orders.filter((order) => order.order_type === type).length])
    .filter(([, count]) => count > 0)
    .map(([type, count]) => `${count} ${ORDER_TYPE_LABELS[type]}`);
  if (parts.length < 2) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`;
}
