<template>
    <!-- Cobro de un pedido pendiente (delivery o para llevar). Lo usan Pedidos y el cierre de caja. -->
    <n-modal :class="{
        'w-100': genericsStore.device === 'mobile',
        'w-50': genericsStore.device === 'tablet',
        'w-25': genericsStore.device === 'desktop',
    }" preset="card" :show="show" title="Realizar venta" :mask-closable="false" closable
        @update:show="(value) => !value && close()">
        <n-space justify="space-between">
            <n-tag type="info">Total: S/. {{ total.toFixed(2) }}</n-tag>
            <n-tag :type="canConfirm ? 'success' : 'error'">Monto: S/. {{ paidAmount(payments).toFixed(2) }}</n-tag>
            <n-tag :type="canConfirm ? 'warning' : 'error'">Faltante: S/.
                {{ missingAmount(payments, total).toFixed(2) }}
            </n-tag>
        </n-space>
        <n-form-item class="mt-2" label="Pagos">
            <n-dynamic-input v-model:value="payments" :min="1" @create="createPayment">
                <template #default="{ value }">
                    <div style="display: flex; align-items: center; width: 100%">
                        <n-select v-model:value="value.payment_method" :options="methodOptions" :disabled="isCharging" />
                        <n-input class="ms-2" v-model:value="value.amount" placeholder="" :disabled="isCharging"
                            v-numeric-only />
                    </div>
                </template>
            </n-dynamic-input>
        </n-form-item>
        <n-space justify="end">
            <n-button type="success" :disabled="!canConfirm || isCharging" :loading="isCharging" secondary
                @click="charge">Confirmar
            </n-button>
        </n-space>
    </n-modal>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useMessage } from "naive-ui";
import { useSaleStore } from "@/store/modules/sale";
import { useSettingsStore } from "@/store/modules/settings";
import { useGenericsStore } from "@/store/modules/generics";
import { updateOrderStatus } from "@/api/modules/orders";
import { sendSale } from "@/api/modules/sales";
import { amountToCharge, canConfirmPayments, missingAmount, paidAmount } from "@/utils/orderCharge";

const SALE_NOTE_CODE = "80";

const props = defineProps({
    show: { type: Boolean, default: false },
    // Fila del listado de pedidos (GET orders/).
    order: { type: Object, default: null },
});
// `settled`: terminó el intento (cobrado o rechazado), para refrescar la lista.
const emit = defineEmits(["update:show", "settled"]);

const message = useMessage();
const saleStore = useSaleStore();
const settingsStore = useSettingsStore();
const genericsStore = useGenericsStore();
const isCharging = ref(false);
const payments = ref([]);
const total = ref(0);

const canConfirm = computed(() => canConfirmPayments(payments.value, total.value));

const methodOptions = computed(() =>
    saleStore.getPaymentMethodsOptions.map((option) => ({
        ...option,
        disabled: payments.value.some((payment) => payment.payment_method === option.value),
    }))
);

const createPayment = () => ({
    payment_method: null,
    amount: Math.max(0, missingAmount(payments.value, total.value)).toFixed(2),
});

watch(
    () => props.show,
    (visible) => {
        if (!visible || !props.order) return;
        total.value = amountToCharge(props.order, settingsStore.business_settings?.till?.delivery_affects_till);
        payments.value = [
            { payment_method: Number(props.order.payment_method) || null, amount: total.value.toFixed(2) },
        ];
    }
);

const close = () => {
    if (!isCharging.value) emit("update:show", false);
};

/** Envía el comprobante a SUNAT si Ajustes lo pide; la nota de venta no se envía. */
const autoSendSale = async (saleId, jsonSale) => {
    if (!settingsStore.businessSettings?.sale?.auto_send) return;
    try {
        if (JSON.parse(jsonSale).codigo_tipo_documento === SALE_NOTE_CODE) return;
        const response = await sendSale(saleId);
        if (response.status === 200) message.success("Enviado!");
    } catch (error) {
        console.error(error);
        if (error.response?.status === 400) message.error(error.response.data.error);
    }
};

const charge = async () => {
    const { id, sale_id: saleId } = props.order;
    isCharging.value = true;
    try {
        const response = await updateOrderStatus(id, payments.value);
        message.success("¡Pedido cobrado!");
        emit("update:show", false);
        autoSendSale(saleId, response.data.json_sale);
    } catch (error) {
        console.error(error);
        message.error(error.response?.data?.error || "No se pudo cobrar el pedido. Inténtalo de nuevo.");
    } finally {
        isCharging.value = false;
        emit("settled");
    }
};
</script>
