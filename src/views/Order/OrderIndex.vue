<template>
    <div id="Order">
        <n-card title="Pedidos" :segmented="{ content: 'hard' }">
            <n-space justify="space-between">
                <n-button type="info" text @click="
                    showFilters === false ? (showFilters = true) : (showFilters = false)
                    ">
                    <v-icon name="md-filteralt-round" />
                    {{ showFilters ? "Ocultar Filtros" : "Mostrar filtros" }}
                </n-button>
                <div class="d-flex">
                    <n-button type="info" text @click="refreshTable">
                        <v-icon name="hi-solid-refresh" />
                        Recargar
                    </n-button>
                </div>
            </n-space>
            <n-alert v-if="pendingFromOtherDays && !showingAllPending" class="mt-2" type="warning" :show-icon="false">
                <n-space align="center" justify="space-between">
                    <span>
                        {{ pendingFromOtherDays === 1 ? "Hay 1 pedido" : `Hay ${pendingFromOtherDays} pedidos` }}
                        sin cobrar de otros días.
                    </span>
                    <n-button type="warning" size="small" secondary @click="showAllPending">Ver pendientes</n-button>
                </n-space>
            </n-alert>
            <n-collapse-transition class="mt-2" :show="showFilters">
                <n-form>
                    <n-grid responsive="screen" cols="6 s:6 m:12 l:12 xl:24 2xl:24" :x-gap="12">
                        <n-form-item-gi label="Fecha" :span="6">
                            <date-range-picker v-model:formatted-value="filterParams.created" clearable />
                        </n-form-item-gi>
                        <n-form-item-gi label="Tipo" :span="4">
                            <n-space>
                                <n-tag v-model:checked="filterParams.tables" size="small" checkable>EN MESA
                                </n-tag>
                                <n-tag v-model:checked="filterParams.take_aways" size="small" checkable>PARA LLEVAR
                                </n-tag>
                                <n-tag v-model:checked="filterParams.deliverys" size="small" checkable>DELIVERY
                                </n-tag>
                            </n-space>
                        </n-form-item-gi>
                        <n-form-item-gi label="Estado" :span="4">
                            <n-select v-model:value="filterParams.status" :options="statusOptions" placeholder=""
                                clearable />
                        </n-form-item-gi>
                        <n-form-item-gi :span="5">
                            <n-button type="info" secondary @click="performFilter">Buscar
                            </n-button>
                        </n-form-item-gi>
                    </n-grid>
                </n-form>
            </n-collapse-transition>
            <n-data-table class="mt-2" :scroll-x="900" :columns="tableColumns" :data="orders" :loading="isTableLoading"
                :pagination="pagination" remote />
        </n-card>
        <ticket-preview v-model:show="showPreview" :data="ticketData" />
        <!-- Anular pedido: motivo/destino por ítem y credencial personal (FLZ-MER-08, FLZ-SEC-03). -->
        <CancelOrderModal v-model:show="cancelOrder.show" :table-id="cancelOrder.tableId" :order-id="cancelOrder.orderId"
            @cancelled="reloadPage" />
        <!-- Details Modal -->
        <details-modal v-model:show="showDetailsModal" :id-order="idOrder" @update:show="onCloseModal" />
        <!-- Details Modal -->
        <delivery-modal v-model:show="showDeliveryModal" :delivery="delivery" @update:show="onCloseModal" />
        <charge-order-modal v-model:show="showPayments" :order="orderToCharge"
            @settled="reloadPage" />
    </div>
</template>

<script setup>
import { computed, ref, onMounted } from "vue";
import { format } from "date-fns";
import DetailsModal from "./components/DetailsModal";
import DeliveryModal from "./components/DeliveryModal";
import ChargeOrderModal from "./components/ChargeOrderModal.vue";
import TicketPreview from "./components/TicketPreview";
import { usePendingFromOtherDays } from "./usePendingFromOtherDays";
import { ORDER_STATUS_PENDING } from "@/utils/orderCharge";
import { detailsForReprint } from "@/utils/orderReprint";
import { createOrderColumns } from "@/utils/constants";
import { useBusinessStore } from "@/store/modules/business";
import { useSettingsStore } from "@/store/modules/settings";
import {
    listOrders,
    listOrdersByPage,
    searchOrders,
    retrieveOrder
} from "@/api/modules/orders";
import CancelOrderModal from "@/components/Cancellation/CancelOrderModal.vue";

// export default defineComponent({
//     name: "Order",
//     components: {
//         DetailsModal,
//         DeliveryModal,
//         TicketPreview
//     },
//     setup() {
const businessStore = useBusinessStore();
const settingsStore = useSettingsStore();
const isTableLoading = ref(false);
const showDetailsModal = ref(false);
const showDeliveryModal = ref(false);
const orders = ref([]);
const idOrder = ref(0);
const delivery = ref({});
const showFilters = ref(false);
const today = new Date();


const filterParams = ref({
    created: [format(today, "dd/MM/yyyy"), format(today, "dd/MM/yyyy")],
    take_aways:
        settingsStore.business_settings?.order?.default_filters?.some(
            (filter) => filter === "P"
        ) ?? true,
    tables:
        settingsStore.business_settings?.order?.default_filters?.some(
            (filter) => filter === "M"
        ) ?? true,
    deliverys:
        settingsStore.business_settings?.order?.default_filters?.some(
            (filter) => filter === "D"
        ) ?? true,
    status: null
});
const pagination = ref({
    pageSearchParams: {
        created: [format(today, "dd/MM/yyyy"), format(today, "dd/MM/yyyy")],
        take_aways: true,
        tables: true,
        deliverys: true,
        status: null
    },
    total: 0,
    page: 1,
    pageCount: 1,
    pageSize: 20,
    showSizePicker: true,
    pageSizes: [20, 50, 100],
    onChange: async (page) => {
        isTableLoading.value = true;
        pagination.value.page = page;
        await listOrdersByPage(
            pagination.value.pageSearchParams,
            pagination.value.page,
            pagination.value.pageSize
        ).then((response) => {
            pagination.value.total = response.data.count;
            pagination.value.pageCount = Math.trunc(
                Number(response.data.count) / pagination.value.pageSize
            );
            if (
                Number(response.data.count) % pagination.value.pageSize !== 0 ||
                pagination.value.pageCount === 0
            ) {
                ++pagination.value.pageCount;
            }
            orders.value = response.data.results;
        }).catch((error) => {
            console.error(error);

        }).finally(() => {
            isTableLoading.value = false;
        });
    },
    onPageSizeChange: async (pageSize) => {
        isTableLoading.value = true;
        pagination.value.pageSize = pageSize;
        await listOrdersByPage(
            pagination.value.pageSearchParams,
            pagination.value.page,
            pagination.value.pageSize
        ).then((response) => {
            pagination.value.total = response.data.count;
            pagination.value.pageCount = Math.trunc(
                Number(response.data.count) / pagination.value.pageSize
            );
            if (
                Number(response.data.count) % pagination.value.pageSize !== 0 ||
                pagination.value.pageCount === 0
            ) {
                ++pagination.value.pageCount;
            }
            orders.value = response.data.results;
        }).catch((error) => {
            console.error(error);

        }).finally(() => {
            isTableLoading.value = false;
        });
    }
});

const loadOrders = async () => {
    isTableLoading.value = true;
    // pagination.value.pageSize = 20;
    await listOrders(filterParams.value).then((response) => {
        pagination.value.total = response.data.count;
        pagination.value.pageCount = Math.trunc(
            Number(response.data.count) / pagination.value.pageSize
        );
        if (
            Number(response.data.count) % pagination.value.pageSize !== 0 ||
            pagination.value.pageCount === 0
        ) {
            ++pagination.value.pageCount;
        }
        orders.value = response.data.results;
    }).catch((error) => {
        console.error(error);

    }).finally(() => {
        isTableLoading.value = false;
    });
};

const performFilter = async () => {
    isTableLoading.value = true;
    pagination.value.pageSearchParams = filterParams.value;
    pagination.value.page = 1;
    await searchOrders(
        pagination.value.pageSearchParams,
        pagination.value.page,
        pagination.value.pageSize
    ).then((response) => {
        pagination.value.total = response.data.count;
        pagination.value.pageCount = Math.trunc(
            Number(response.data.count) / pagination.value.pageSize
        );
        if (
            Number(response.data.count) % pagination.value.pageSize !== 0 ||
            pagination.value.pageCount === 0
        ) {
            ++pagination.value.pageCount;
        }
        orders.value = response.data.results;
    }).catch((error) => {
        console.error(error);

    }).finally(() => {
        isTableLoading.value = false;
    });
};

const refreshTable = async () => {
    filterParams.value.created = [format(today, "dd/MM/yyyy"), format(today, "dd/MM/yyyy")];
    filterParams.value.take_aways = true;
    filterParams.value.tables = true;
    filterParams.value.deliverys = true;
    filterParams.value.status = null;
    pagination.value.pageSearchParams = {
        created: [format(today, "dd/MM/yyyy"), format(today, "dd/MM/yyyy")],
        take_aways: true,
        tables: true,
        deliverys: true,
        status: null
    };
    pagination.value.page = 1;
    refreshPendingCount();
    await loadOrders();
};

const { pendingFromOtherDays, loadPendingCount } = usePendingFromOtherDays();
const refreshPendingCount = () => loadPendingCount([format(today, "dd/MM/yyyy"), format(today, "dd/MM/yyyy")]);
const showingAllPending = computed(() => {
    const applied = pagination.value.pageSearchParams;
    return !applied.created && applied.status === ORDER_STATUS_PENDING;
});

const showAllPending = async () => {
    filterParams.value = {
        created: null, take_aways: true, tables: true, deliverys: true, status: ORDER_STATUS_PENDING
    };
    showFilters.value = true;
    await performFilter();
};

const reloadPage = () => {
    refreshPendingCount();
    return pagination.value.onChange(pagination.value.page);
};

const statusOptions = [
    {
        value: "1",
        label: "PENDIENTE"
    },
    {
        value: "2",
        label: "COBRADO"
    },
    {
        value: "3",
        label: "ANULADO"
    }
];

const onCloseModal = () => {
    idOrder.value = 0;
    delivery.value = null;
};

const cancelOrder = ref({ show: false, tableId: null, orderId: null });

onMounted(async () => {
    refreshPendingCount();
    await loadOrders();
});

const orderToCharge = ref(null);

const showPayments = ref(false);

const showPreview = ref(false);

const ticketData = ref(null);

const tableColumns = createOrderColumns({
    showDetails(row) {
        idOrder.value = row.id;
        showDetailsModal.value = true;
    },
    showDeliveryInfo(row) {
        delivery.value = row.delivery_info;
        showDeliveryModal.value = true;
    },
    payDeliver(row) {
        orderToCharge.value = row;
        showPayments.value = true;
    },
    async printOrder(row) {
        await retrieveOrder(row.id).then((response) => {
            const order = response.data || {};
            ticketData.value = { ...order, order_details: detailsForReprint(order) };
            showPreview.value = true;
        }).catch((error) => {
            console.error(error);

        });
    },
    nullifyOrder(row) {
        // Pedido de mesa: se anula por la mesa (cancel_order); el resto por el pedido (secure_delete).
        cancelOrder.value = row.table
            ? { show: true, tableId: row.table, orderId: null }
            : { show: true, tableId: null, orderId: row.id };
    }
})
// return {
//     settingsStore,
//     isLetter,
//     isNumber,
//     isTableLoading,
//     statusOptions,
//     pagination,
//     showFilters,
//     filterParams,
//     refreshTable,
//     performFilter,
//     businessStore,
//     userStore,
//     idOrder,
//     orders,
//     showDetailsModal,
//     delivery,
//     showDeliveryModal,
//     onCloseModal,
//     isLoading,
//     showConfirm,
//     addReason,
//     nullReason,
//     formRef,
//     closeNullModal,
//     passConfirm,
//     genericsStore,
//     performNullifyTableOrder,
//     currentOrder,
//     payments,
//     dataAnulate,
//     paymentsTotal,
//     showPayments,
//     createPayment,
//     filteredMethods,
//     evalPayments,
//     rules,
//     performUpdateOrderStatus,
//     currentPaymentsAmount,
//     showPreview,
//     ticketData,
//     tableColumns: createOrderColumns({
//         showDetails(row) {
//             idOrder.value = row.id;
//             showDetailsModal.value = true;
//         },
//         showDeliveryInfo(row) {
//             delivery.value = row.delivery_info;
//             showDeliveryModal.value = true;
//         },
//         payDeliver(row) {
//             paymentsTotal.value = parseFloat(row.amount);
//             if (
//                 !settingsStore.business_settings.till.delivery_affects_till &&
//                 row.order_type === "D"
//             ) {
//                 paymentsTotal.value -= parseFloat(row.delivery_info.amount);
//             }
//             currentOrder.value.order_id = row.id;
//             currentOrder.value.sale_id = row.sale_id;
//             payments.value = [
//                 {
//                     payment_method: Number(row.payment_method),
//                     amount: String(paymentsTotal.value.toFixed(2))
//                 }
//             ];
//             showPayments.value = true;
//         },
//         async printOrder(row) {
//             await retrieveOrder(row.id).then((response) => {
//                 ticketData.value = response.data;
//                 showPreview.value = true;
//             }).catch((error) => {
//                 console.error(error);

//             });
//         },
//         nullifyOrder(row) {
//             showConfirm.value = true;
//             if (row.table) {
//                 deleteTable.value = row.table;
//             } else {
//                 deleteId.value = row.id;
//             }
//         }
//     })
// };
//     }
// });
</script>

<style></style>
