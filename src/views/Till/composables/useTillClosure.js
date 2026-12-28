import { ref } from "vue";
import { useMessage } from "naive-ui";
import { listOrdersByPage } from "@/api/modules/orders";
import { useTillStore } from "@/store/modules/till";

const ORDER_STATUS_PENDING = "1";
const PAGE_SIZE = 100;

/**
 * Pasos previos al cierre de caja: consulta los pedidos pendientes de esa caja, sin límite de
 * fecha, y muestra el aviso; si no hay ninguno, pasa directo al cierre.
 */
export function useTillClosure() {
  const message = useMessage();
  const tillStore = useTillStore();
  const idTill = ref(0);
  const pendingOrders = ref([]);
  const pendingTotal = ref(0);
  const isLoadingPending = ref(false);
  const showPendingModal = ref(false);
  const showClosureModal = ref(false);

  const loadPending = async () => {
    isLoadingPending.value = true;
    try {
      const { data } = await listOrdersByPage({ till: idTill.value, status: ORDER_STATUS_PENDING }, 1, PAGE_SIZE);
      pendingOrders.value = data.results;
      pendingTotal.value = data.count;
      if (idTill.value === tillStore.currentTillID) tillStore.currentTillOrders = data.count;
      return true;
    } catch (error) {
      console.error(error);
      message.error("No se pudieron consultar los pedidos pendientes. Inténtalo de nuevo.");
      return false;
    } finally {
      isLoadingPending.value = false;
    }
  };

  const continueClosure = () => {
    showPendingModal.value = false;
    showClosureModal.value = true;
  };

  const startClosure = async (till) => {
    if (isLoadingPending.value) return;
    idTill.value = till.id;
    if (!(await loadPending())) return;
    if (pendingTotal.value) showPendingModal.value = true;
    else continueClosure();
  };

  return {
    idTill,
    pendingOrders,
    pendingTotal,
    isLoadingPending,
    showPendingModal,
    showClosureModal,
    loadPending,
    startClosure,
    continueClosure,
  };
}
