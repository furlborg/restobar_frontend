<template>
    <n-card class="anulate-view" title="Anulaciones y mermas" :segmented="{ content: 'hard' }">
        <!-- Módulo unificado "Anulaciones y mermas" (absorbe la antigua pantalla Mermas).
             El comentario va dentro del n-card: en la raíz del template, en desarrollo, la página tiene
             dos nodos raíz y el <transition mode="out-in"> del layout se queda colgado al salir (pantalla en blanco). -->
        <n-tabs :value="activeView" type="line" :tabs-padding="4" @update:value="selectView">
            <n-tab-pane v-for="view in availableViews" :key="view.key" :name="view.key" :tab="view.label"
                display-directive="if">
                <WasteView v-if="view.key === 'waste'" />
                <SalesAnulate v-else-if="view.key === 'sales'" />
                <OrdersAnulate v-else />
            </n-tab-pane>
        </n-tabs>
    </n-card>
</template>

<script setup>
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useSettingsStore } from "@/store/modules/settings";
import { useUserStore } from "@/store/modules/user";
import { resolveAnulate } from "@/utils/wasteReport";
import WasteView from "@/views/Waste/WasteView.vue";
import SalesAnulate from "./salesAnulate.vue";
import OrdersAnulate from "./ordersAnulate.vue";

const route = useRoute();
const router = useRouter();
const settingsStore = useSettingsStore();
const userStore = useUserStore();

const VIEW_LABELS = {
    waste: "Mermas",
    sales: "Ventas anuladas",
    orders: "Órdenes anuladas",
};

const resolved = computed(() =>
    resolveAnulate({
        showWaste: settingsStore.business_settings?.modules?.show_waste,
        viewWasteReport: userStore.hasPermission("view_waste_report"),
        showAnulates: settingsStore.business_settings?.modules?.show_anulates,
        requested: route.query.view,
    })
);

const availableViews = computed(() => resolved.value.views.map((key) => ({ key, label: VIEW_LABELS[key] })));

// Derivada de la URL y de los permisos/módulos: respeta ?view= y reacciona a cambios.
const activeView = computed(() => {
    const requested = route.query.view;
    return resolved.value.views.includes(requested) ? requested : resolved.value.initial;
});

const selectView = (key) => {
    router.replace({ query: { ...route.query, view: key } });
};
</script>

<style scoped>
/* Mismo contenedor que Ventas: n-card con cabecera y pestañas del sistema. */
.anulate-view {
    min-width: 0;
}

.anulate-view :deep(.n-tab-pane) {
    padding-top: 16px;
}
</style>
