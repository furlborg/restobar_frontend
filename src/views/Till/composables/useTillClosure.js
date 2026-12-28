import { ref } from "vue";
import { useMessage } from "naive-ui";
import { listOrdersByPage } from "@/api/modules/orders";
import { useTillStore } from "@/store/modules/till";
import { ORDER_STATUS_PENDING } from "@/utils/orderCharge";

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
  const pendingExpanded = ref(false);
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
    pendingExpanded.value = false;
    if (pendingTotal.value) showPendingModal.value = true;
    else continueClosure();
  };

  /** Vuelve a la lista de pendientes tras cobrar una mesa; si ya no quedan, desde ahí se cierra la caja. */
  const resumePending = async (tillId) => {
    idTill.value = tillId;
    if (!(await loadPending())) return;
    pendingExpanded.value = true;
    showPendingModal.value = true;
  };

  return {
    idTill,
    pendingOrders,
    pendingTotal,
    isLoadingPending,
    showPendingModal,
    pendingExpanded,
    showClosureModal,
    loadPending,
    startClosure,
    resumePending,
    continueClosure,
  };
}
