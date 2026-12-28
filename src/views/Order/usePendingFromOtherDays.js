import { ref } from "vue";
import { listOrdersByPage } from "@/api/modules/orders";
import { ORDER_STATUS_PENDING } from "@/utils/orderCharge";

/**
 * Pedidos abre filtrado por hoy: cuenta los que siguen sin cobrar de otros días para avisar que existen.
 */
export function usePendingFromOtherDays() {
  const pendingFromOtherDays = ref(0);

  const countPending = async (created) => {
    const { data } = await listOrdersByPage({ status: ORDER_STATUS_PENDING, created }, 1, 1);
    return data.count;
  };

  const loadPendingCount = async (todayRange) => {
    try {
      const [total, today] = await Promise.all([countPending(null), countPending(todayRange)]);
      pendingFromOtherDays.value = Math.max(0, total - today);
    } catch (error) {
      // Es solo un aviso: si falla, la lista de pedidos sigue funcionando.
      console.error(error);
    }
  };

  return { pendingFromOtherDays, loadPendingCount };
}
