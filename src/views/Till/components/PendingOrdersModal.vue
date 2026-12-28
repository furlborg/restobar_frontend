<template>
  <!-- Aviso al cerrar caja con pedidos sin cobrar: se cierra igual, o se cobran o anulan desde aquí. -->
  <n-modal
    class="pending-orders"
    preset="card"
    title="Pedidos pendientes"
    :show="show"
    :mask-closable="false"
    @update:show="(value) => !value && $emit('update:show', false)"
  >
    <n-text v-if="!orders.length">Ya no quedan pedidos pendientes. Puedes cerrar la caja.</n-text>
    <template v-else>
      <n-text>
        Esta caja tiene <strong>{{ total }} {{ total === 1 ? "pedido" : "pedidos" }} sin cobrar</strong
        ><template v-if="allLoaded">: {{ pendingSummary(orders) }}</template>.
      </n-text>
      <n-text v-if="!showList" class="d-block mt-2" depth="3">
        Si cierras ahora, pasarán a la siguiente caja que se abra.
      </n-text>
      <n-spin v-else :show="isLoading">
        <ul class="pending-orders__list">
          <li v-for="order in orders" :key="order.id" class="pending-orders__item">
            <div class="pending-orders__info">
              <strong>{{ orderTitle(order) }}</strong>
              <n-text>{{ order.sale_customer || "Sin cliente" }}</n-text>
              <n-text depth="3">N.° {{ order.id }} · {{ order.created }}</n-text>
            </div>
            <strong class="pending-orders__amount">S/ {{ Number(order.amount).toFixed(2) }}</strong>
            <div class="pending-orders__buttons">
              <n-button v-if="canCharge" type="success" size="small" secondary @click="chargeOrder(order)">
                Cobrar
              </n-button>
              <n-button v-if="canCancel" type="error" size="small" secondary @click="openCancel(order)">
                Anular
              </n-button>
            </div>
          </li>
        </ul>
        <n-text v-if="!allLoaded" depth="3">
          Se muestran {{ orders.length }}; al resolverlos aparecerán los demás.
        </n-text>
        <n-text v-if="!canCharge" depth="3">Tu usuario no tiene permiso para cobrar pedidos.</n-text>
      </n-spin>
    </template>
    <template #action>
      <div class="pending-orders__actions">
        <n-button type="error" secondary :disabled="isLoading" @click="$emit('close-till')">Cerrar caja</n-button>
        <n-button v-if="orders.length && !showList" type="info" @click="showList = true">Ver pendientes</n-button>
      </div>
    </template>
  </n-modal>
  <charge-order-modal v-model:show="showCharge" :order="selectedOrder" @settled="$emit('refresh')" />
  <!-- Una mesa se anula por la mesa y el resto por el pedido, igual que en Pedidos. -->
  <cancel-order-modal
    v-model:show="showCancel"
    :table-id="selectedOrder?.table"
    :order-id="selectedOrder?.table ? null : selectedOrder?.id"
    @cancelled="$emit('refresh')"
  />
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useTableStore } from "@/store/modules/table";
import { useUserStore } from "@/store/modules/user";
import { pendingSummary } from "@/utils/orderCharge";
import { useCancelOrders } from "@/composables/useCancelOrders";
import CancelOrderModal from "@/components/Cancellation/CancelOrderModal.vue";
import ChargeOrderModal from "@/views/Order/components/ChargeOrderModal.vue";

const props = defineProps({
  show: { type: Boolean, default: false },
  orders: { type: Array, default: () => [] },
  // Total en el servidor: puede superar a `orders`, que trae solo la primera página.
  total: { type: Number, default: 0 },
  isLoading: { type: Boolean, default: false },
  idTill: { type: Number, default: 0 },
  // Abre directo en la lista (al volver de cobrar una mesa).
  expanded: { type: Boolean, default: false },
});
defineEmits(["update:show", "close-till", "refresh"]);

const router = useRouter();
const tableStore = useTableStore();
const userStore = useUserStore();
const showList = ref(false);
const showCharge = ref(false);
const showCancel = ref(false);
const selectedOrder = ref(null);

const allLoaded = computed(() => props.orders.length >= props.total);
const { canCancelOrders } = useCancelOrders();
const canCharge = computed(() => userStore.hasPermission("charge_order"));
// El mismo permiso que exige el servidor para anular.
const canCancel = computed(() => canCancelOrders.value && userStore.hasPermission("null_orders"));

watch(
  () => props.show,
  (visible) => {
    if (visible) showList.value = props.expanded;
  }
);

const orderTitle = (order) => {
  if (order.order_type === "D") return "Delivery";
  if (order.order_type === "P") return "Para llevar";
  return tableStore.getTableByID(order.table)?.description || "Mesa";
};

const chargeOrder = (order) => {
  if (order.table) {
    // La cuenta de una mesa aún no tiene comprobante: se genera en su pantalla de cobro, que al
    // terminar vuelve a esta lista (`till`).
    router.push({ name: "TablePayment", params: { table: order.table }, query: { till: props.idTill } });
    return;
  }
  selectedOrder.value = order;
  showCharge.value = true;
};

const openCancel = (order) => {
  selectedOrder.value = order;
  showCancel.value = true;
};
</script>

<style>
.pending-orders {
  width: min(560px, calc(100vw - 24px));
}

.pending-orders__list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  max-height: 50vh;
  overflow-y: auto;
}

.pending-orders__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-top: 1px solid rgba(128, 128, 128, 0.25);
}

.pending-orders__info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}

.pending-orders__amount {
  white-space: nowrap;
}

.pending-orders__buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.pending-orders__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
