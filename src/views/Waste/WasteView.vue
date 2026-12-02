<template>
    <!-- Vista "Mermas" (FLZ-REP-03/04), embebida en el módulo "Anulaciones y mermas". -->
    <div class="waste-view" :style="cssVars">
        <!-- Sin permiso (view_waste_report) -->
        <n-result v-if="state === 'forbidden'" status="403" size="small" title="Sin permiso"
            description="Tu rol no tiene acceso al reporte de mermas. Pídeselo al administrador." />

        <template v-else>
            <!-- Barra superior: vista + filtros a la izquierda, acciones a la derecha (mismo patrón que Ventas). -->
            <div class="waste-toolbar">
                <div class="waste-toolbar__left">
                    <n-radio-group :value="mode" size="small" @update:value="changeMode">
                        <n-radio-button value="list">
                            <v-icon name="md-listalt-round" scale="0.9" class="me-1" />Lista
                        </n-radio-button>
                        <n-radio-button value="summary">
                            <v-icon name="md-insertchart-outlined" scale="0.9" class="me-1" />Resumen
                        </n-radio-button>
                    </n-radio-group>
                    <n-button type="info" text @click="showFilters = !showFilters">
                        <v-icon name="md-filteralt-round" />
                        {{ showFilters ? "Ocultar filtros" : "Mostrar filtros" }}
                    </n-button>
                </div>
                <n-space :size="8" justify="end" align="center" class="waste-toolbar__actions">
                    <n-popover v-if="canRegister" v-model:show="showViaMenu" trigger="click" placement="bottom-end"
                        :show-arrow="false" style="padding: 6px">
                        <template #trigger>
                            <n-button type="primary">
                                <v-icon name="md-add-round" class="me-1" />
                                Registrar merma
                                <v-icon name="md-arrowdropdown-round" class="ms-1" />
                            </n-button>
                        </template>
                        <div class="via-menu" role="menu" :style="cssVars">
                            <button v-for="option in REGISTER_VIAS" :key="option.key" type="button"
                                class="via-menu__item" role="menuitem" @click="onSelectVia(option.key)">
                                <span class="via-menu__badge">{{ option.key }}</span>
                                <span class="via-menu__text">
                                    <span class="via-menu__title">{{ option.title }}</span>
                                    <span class="via-menu__sub">{{ option.sub }}</span>
                                </span>
                            </button>
                        </div>
                    </n-popover>
                    <n-button v-if="canManageReasons" type="info" tertiary @click="showReasons = true">
                        <v-icon name="md-list-round" class="me-1" /> Motivos
                    </n-button>
                    <n-button type="success" tertiary :loading="exporting === 'excel'" :disabled="!!exporting"
                        @click="exportReport('excel')">
                        <v-icon name="vi-file-type-excel" class="me-1" /> Excel
                    </n-button>
                    <n-button type="error" tertiary :loading="exporting === 'pdf'" :disabled="!!exporting"
                        @click="exportReport('pdf')">
                        <v-icon name="vi-file-type-pdf2" class="me-1" /> PDF
                    </n-button>
                    <n-button type="info" text :disabled="state === 'loading'" @click="reload">
                        <v-icon name="hi-solid-refresh" /> Recargar
                    </n-button>
                </n-space>
            </div>

            <!-- Filtros -->
            <n-collapse-transition :show="showFilters">
                <n-form size="small" label-placement="top" :show-feedback="false" class="waste-filters">
                    <n-grid responsive="screen" cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="10">
                        <n-form-item-gi label="Desde">
                            <n-date-picker v-model:formatted-value="filters.start_date" type="date"
                                value-format="yyyy-MM-dd" format="dd/MM/yyyy" class="w-100"
                                @update:formatted-value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Hasta">
                            <n-date-picker v-model:formatted-value="filters.end_date" type="date"
                                value-format="yyyy-MM-dd" format="dd/MM/yyyy" class="w-100"
                                @update:formatted-value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Caja / turno">
                            <n-select v-model:value="filters.till" :options="tillOptions" placeholder="Todas"
                                @update:value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Producto">
                            <n-input v-model:value="filters.search" placeholder="Buscar producto…" clearable
                                @keyup.enter="applyFilters" @clear="applyFilters" @blur="applyFilters">
                                <template #prefix><v-icon name="md-search-round" scale="0.9" /></template>
                            </n-input>
                        </n-form-item-gi>
                        <n-form-item-gi label="Motivo">
                            <n-select v-model:value="filters.reason" :options="reasonOptions" placeholder="Todos"
                                @update:value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Tipo">
                            <n-select v-model:value="filters.item_type" :options="typeOptions" placeholder="Todos"
                                @update:value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Vía">
                            <n-select v-model:value="filters.via" :options="viaOptions" placeholder="Todas"
                                @update:value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Solicitó">
                            <n-select v-model:value="filters.requested_by" :options="userOptions('requested_by')"
                                placeholder="Todos" @update:value="applyFilters" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Autorizó">
                            <n-select v-model:value="filters.authorized_by" :options="userOptions('authorized_by')"
                                placeholder="Todos" @update:value="applyFilters" />
                        </n-form-item-gi>
                    </n-grid>
                </n-form>
            </n-collapse-transition>

            <!-- Error con reintento -->
            <n-alert v-if="state === 'error'" type="error" title="Error al cargar" class="mt-3">
                No se pudo obtener el reporte.
                <n-button text type="error" class="ms-1" @click="reload"><b>Reintentar</b></n-button>
            </n-alert>

            <!-- LISTA -->
            <template v-else-if="mode === 'list'">
                <div class="waste-kpis">
                    <n-card v-for="kpi in kpis" :key="kpi.key" size="small" embedded :bordered="false"
                        class="waste-kpi" :class="{ 'waste-kpi--alert': kpi.alert }">
                        <div class="waste-kpi__head">
                            <n-icon size="18" :color="kpi.color"><v-icon :name="kpi.icon" /></n-icon>
                            <n-text depth="3">{{ kpi.label }}</n-text>
                        </div>
                        <div class="waste-kpi__value" :class="kpi.valueClass">
                            <n-skeleton v-if="state === 'loading'" text style="width: 60%" />
                            <template v-else>{{ kpi.value }}</template>
                        </div>
                        <n-text depth="3" class="waste-kpi__sub">{{ kpi.sub }}</n-text>
                    </n-card>
                </div>

                <n-data-table class="mt-3 waste-table" size="small" striped remote :columns="columns"
                    :data="records" :loading="state === 'loading'" :pagination="pagination"
                    :row-key="(row) => row.id" :scroll-x="1150" table-layout="fixed">
                    <template #empty>
                        <n-empty description="Sin mermas en el periodo">
                            <template #extra>
                                <n-text depth="3">No hay mermas entre las fechas elegidas. Cambia el rango o los filtros.</n-text>
                            </template>
                        </n-empty>
                    </template>
                </n-data-table>
            </template>

            <!-- RESUMEN -->
            <template v-else>
                <div class="waste-summary-bar">
                    <n-text depth="3">Agrupar por</n-text>
                    <n-select v-model:value="groupBy" :options="GROUP_BY_OPTIONS" size="small" style="width: 180px"
                        @update:value="loadSummary" />
                </div>
                <n-data-table class="waste-table" size="small" striped :columns="summaryColumns"
                    :data="grouped?.rows || []"
                    :loading="state === 'loading'" :summary="grouped?.rows?.length ? summaryTotals : undefined"
                    :row-key="(row) => row.key ?? row.label" :scroll-x="640">
                    <template #empty>
                        <n-empty description="Sin mermas en el periodo">
                            <template #extra>
                                <n-text depth="3">No hay mermas entre las fechas elegidas. Cambia el rango o los filtros.</n-text>
                            </template>
                        </n-empty>
                    </template>
                </n-data-table>
            </template>
        </template>

        <!-- DETALLE (panel lateral) -->
        <n-drawer v-model:show="showDetail" :width="drawerWidth" placement="right">
            <n-drawer-content :title="detail ? `Merma #${detail.id}` : 'Merma'" closable :native-scrollbar="false"
                :style="cssVars">
                <n-spin :show="loadingDetail">
                    <template v-if="detail">
                        <div class="waste-detail__hero">
                            <div>
                                <n-text depth="3" class="waste-detail__caption">Costo total</n-text>
                                <div class="waste-detail__amount">{{ money(detail.total_cost) }}</div>
                            </div>
                            <n-tag round :bordered="false" v-bind="reasonTag(detail.reason_code)">
                                {{ detail.reason_description || "—" }}
                            </n-tag>
                        </div>

                        <n-descriptions label-placement="top" :column="2" size="small" class="mt-3">
                            <n-descriptions-item label="Producto" :span="2">
                                {{ detail.item_name }}
                                <n-tag size="tiny" :bordered="false" class="ms-1">{{ ITEM_TYPE_LABELS[detail.item_type] }}</n-tag>
                            </n-descriptions-item>
                            <n-descriptions-item label="Fecha">{{ formatDate(detail.created) }}</n-descriptions-item>
                            <n-descriptions-item label="Cantidad">{{ quantityText(detail) }}</n-descriptions-item>
                            <n-descriptions-item label="Origen">{{ originText(detail.origin) }}</n-descriptions-item>
                            <n-descriptions-item label="Vía">{{ viaText(detail.via) }}</n-descriptions-item>
                            <n-descriptions-item label="Solicitó">{{ detail.requested_by?.username || "—" }}</n-descriptions-item>
                            <n-descriptions-item label="Autorizó (supervisor)">{{ detail.authorized_by?.username || "—" }}</n-descriptions-item>
                        </n-descriptions>

                        <n-divider title-placement="left" class="waste-detail__divider">Observación</n-divider>
                        <n-card size="small" embedded :bordered="false">{{ detail.note || "—" }}</n-card>

                        <n-divider title-placement="left" class="waste-detail__divider">Movimientos de kardex</n-divider>
                        <n-data-table size="small" :columns="movementColumns" :data="detail.movements || []"
                            :row-key="(move) => `${move.kind}-${move.id}`">
                            <template #empty>
                                <n-empty size="small" description="Sin movimientos de kardex (los menús no descuentan stock)." />
                            </template>
                        </n-data-table>
                        <n-text v-if="detail.via === 'ORDER'" depth="3" class="waste-detail__note">
                            El saldo de stock no cambia: la "VENTA" de la comanda se revierte y se registra como "MERMA".
                        </n-text>
                    </template>
                </n-spin>

                <template #footer>
                    <n-space justify="end">
                        <n-button v-if="detail?.origin?.order_id" type="info" tertiary @click="viewOrder">
                            <v-icon name="bi-eye" class="me-1" /> Ver pedido
                        </n-button>
                        <n-button type="info" tertiary :disabled="!kardexTarget" @click="viewKardex">
                            <v-icon name="md-tablechart" class="me-1" /> Ver en kardex
                        </n-button>
                    </n-space>
                </template>
            </n-drawer-content>
        </n-drawer>

        <!-- REGISTRAR MERMA (panel lateral, ancho según la vía) -->
        <n-drawer v-model:show="showRegister" :width="registerDrawerWidth" placement="right"
            @after-leave="registerVia = null">
            <n-drawer-content :title="registerTitle" closable :native-scrollbar="false" :style="cssVars">
                <RegisterWaste v-if="registerVia" :key="registerVia" :via="registerVia" @registered="onRegistered" />
            </n-drawer-content>
        </n-drawer>

        <!-- MOTIVOS (modal mediano) -->
        <WasteReasons v-model:show="showReasons" />

        <details-modal v-model:show="showOrder" :id-order="orderId" />
    </div>
</template>

<script setup>
import { computed, h, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { NButton, NProgress, NTag, NText, useMessage } from "naive-ui";
import { OhVueIcon } from "@/plugins/icon";
import { format, startOfMonth } from "date-fns";
import DetailsModal from "@/views/Order/components/DetailsModal.vue";
import RegisterWaste from "./components/RegisterWaste.vue";
import WasteReasons from "./components/WasteReasons.vue";
import { getWasteFilterOptions, getWasteSummary, listWaste, retrieveWaste } from "@/api/modules/wasteReport";
import { useBusinessStore } from "@/store/modules/business";
import { useGenericsStore } from "@/store/modules/generics";
import { useTillStore } from "@/store/modules/till";
import { useUserStore } from "@/store/modules/user";
import {
    GROUP_BY_OPTIONS,
    ITEM_TYPE_LABELS,
    buildParams,
    footerText,
    formatDate,
    money,
    originText,
    quantityText,
    reasonPill,
    variationText,
    viaText,
} from "@/utils/wasteReport";
import { exportWasteExcel, exportWastePdf } from "./exportWaste";
import { useWasteTheme } from "./useWasteTheme";

const router = useRouter();
const message = useMessage();
const businessStore = useBusinessStore();
const genericsStore = useGenericsStore();
const tillStore = useTillStore();
const userStore = useUserStore();
const { themeVars, cssVars } = useWasteTheme();

const today = new Date();
const mode = ref("list"); // list | summary
const showFilters = ref(true);
const state = ref("loading"); // loading | ready | error | forbidden
const exporting = ref(false); // false | 'excel' | 'pdf'
const showRegister = ref(false);
const showReasons = ref(false);
const filters = ref({
    start_date: format(startOfMonth(today), "yyyy-MM-dd"),
    end_date: format(today, "yyyy-MM-dd"),
    till: null,
    item_type: null,
    via: null,
    reason: null,
    search: "",
    requested_by: null,
    authorized_by: null,
});
const options = ref({ tills: [], requested_by: [], authorized_by: [], reasons: [] });

const records = ref([]);
const summary = ref({});
const count = ref(0);
const page = ref(1);
const pageSize = ref(20);
const groupBy = ref("reason");
const grouped = ref(null);

const showDetail = ref(false);
const loadingDetail = ref(false);
const detail = ref(null);
const showOrder = ref(false);
const orderId = ref(0);

const registerVia = ref(null); // 'A' | 'B' | null
const registerDrawerWidth = computed(() =>
    registerVia.value === "A" ? "min(900px, 95vw)" : "min(640px, 95vw)"
);
const registerTitle = computed(() =>
    registerVia.value === "A"
        ? "Registrar merma · Vía A — Desde mesa / orden"
        : "Registrar merma · Vía B — Merma directa"
);
// Menú "Registrar merma ▾": cada vía abre su propio formulario.
const REGISTER_VIAS = [
    { key: "A", title: "Desde mesa / orden", sub: "Un plato o toda la orden de una mesa abierta" },
    { key: "B", title: "Merma directa", sub: "Sin mesa: cocina, barra o almacén" },
];
const showViaMenu = ref(false);
const drawerWidth = computed(() => (genericsStore.device === "mobile" ? "100%" : 520));
const groupLabel = computed(() => GROUP_BY_OPTIONS.find((option) => option.value === groupBy.value)?.label || "Motivo");
const pageCount = computed(() => Math.max(Math.ceil(count.value / pageSize.value), 1));

// Colores de motivo (FLZ-REP-03) sobre etiquetas de Naive UI.
const REASON_TAGS = {
    "p-red": { type: "error" },
    "p-amber": { type: "warning" },
    "p-violet": { color: { color: "rgba(124, 58, 237, 0.1)", textColor: "#7c3aed" } },
    "p-gray": { type: "default" },
};
const reasonTag = (code) => REASON_TAGS[reasonPill(code)] || REASON_TAGS["p-gray"];
const icon = (name, scale = 0.9) => h(OhVueIcon, { name, scale });

const kpis = computed(() => {
    const data = summary.value || {};
    const noCost = Number(data.no_cost ?? 0);
    return [
        { key: "cost", label: "Merma valorizada (costo)", icon: "md-trendingdown-round", color: themeVars.value.errorColor,
            value: money(data.total_cost), sub: variationText(data), valueClass: "is-error", alert: true },
        { key: "records", label: "Registros", icon: "md-listalt-round", color: themeVars.value.infoColor,
            value: data.records ?? 0, sub: `${data.units ?? 0} unidades` },
        { key: "lost", label: "Valor de venta perdido", icon: "bi-tag", color: themeVars.value.warningColor,
            value: money(data.lost_sale), sub: "Referencial (precio de carta)" },
        { key: "reason", label: "Motivo principal", icon: "md-insertchart-outlined", color: "#7c3aed",
            value: data.top_reason?.description || "—", valueClass: "is-text",
            sub: data.top_reason ? `${data.top_reason.records} registros · ${money(data.top_reason.total_cost)}` : "Sin registros" },
        { key: "nocost", label: "Sin costo cargado", icon: "md-warningamber-round", color: themeVars.value.warningColor,
            value: noCost, sub: "Productos con costo S/ 0.00", valueClass: noCost > 0 ? "is-warning" : "" },
    ];
});

const columns = computed(() => [
    { title: "#", key: "id", width: 56 },
    {
        title: "Fecha",
        key: "created",
        width: 100,
        render: (row) => {
            const [date, time] = formatDate(row.created).split(" ");
            return h("div", { class: "waste-stack" }, [h("span", date), time ? h(NText, { depth: 3 }, () => time) : null]);
        },
    },
    {
        title: "Producto / combo / menú",
        key: "item_name",
        minWidth: 200,
        render: (row) =>
            h("div", { class: "waste-item" }, [
                h(NText, { strong: true }, () => row.item_name),
                h(NTag, { size: "tiny", bordered: false }, () => ITEM_TYPE_LABELS[row.item_type] || row.item_type),
            ]),
    },
    { title: "Cant.", key: "quantity", width: 70, align: "center", render: (row) => quantityText(row) },
    {
        title: "Costo unit.",
        key: "unit_cost",
        width: 92,
        align: "right",
        render: (row) => (row.no_cost ? h(NText, { type: "warning" }, () => "Sin costo") : money(row.unit_cost)),
    },
    {
        title: "Costo total",
        key: "total_cost",
        width: 96,
        align: "right",
        render: (row) => h(NText, { strong: true }, () => money(row.total_cost)),
    },
    {
        title: "Motivo",
        key: "reason_description",
        width: 180,
        render: (row) =>
            h(
                NTag,
                {
                    size: "small",
                    round: true,
                    bordered: false,
                    class: "waste-reason",
                    title: row.reason_description || "",
                    ...reasonTag(row.reason_code),
                },
                () => row.reason_description || "—"
            ),
    },
    { title: "Origen", key: "origin", width: 110, render: (row) => originText(row.origin) },
    {
        title: "Vía",
        key: "via",
        width: 110,
        render: (row) =>
            h("div", { class: "waste-item" }, [
                h("span", viaText(row.via)),
                row.replacement ? h(NTag, { size: "tiny", type: "warning", bordered: false }, () => "Regresó a cocina") : null,
            ]),
    },
    {
        title: "Solicitó / Autorizó",
        key: "people",
        width: 130,
        render: (row) =>
            h("div", { class: "waste-stack" }, [
                h("span", row.requested_by?.username || "—"),
                h(NText, { depth: 3 }, () => `Aut.: ${row.authorized_by?.username || "—"}`),
            ]),
    },
    {
        title: "",
        key: "actions",
        width: 56,
        align: "center",
        fixed: "right",
        render: (row) =>
            h(
                NButton,
                { size: "small", type: "info", tertiary: true, title: "Ver detalle", onClick: () => openDetail(row) },
                { icon: () => icon("bi-eye") }
            ),
    },
]);

const pagination = computed(() => ({
    page: page.value,
    pageSize: pageSize.value,
    itemCount: count.value,
    pageSizes: [20, 50, 100],
    showSizePicker: true,
    prefix: () => footerText({ page: page.value, pageSize: pageSize.value, count: count.value, shown: records.value.length, summary: summary.value }),
    onUpdatePage: goTo,
    onUpdatePageSize: (size) => {
        pageSize.value = size;
        goTo(1);
    },
}));

const summaryColumns = computed(() => [
    { title: groupLabel.value, key: "label", minWidth: 200, render: (row) => h(NText, { strong: true }, () => row.label) },
    { title: "Registros", key: "records", width: 100, align: "center" },
    { title: "Unidades", key: "units", width: 100, align: "center" },
    { title: "Costo total", key: "total_cost", width: 120, align: "right", render: (row) => money(row.total_cost) },
    {
        title: "% del total",
        key: "pct",
        width: 220,
        render: (row) =>
            h("div", { class: "waste-pct" }, [
                h(NProgress, {
                    type: "line",
                    percentage: Math.min(Number(row.pct) || 0, 100),
                    showIndicator: false,
                    height: 6,
                    color: themeVars.value.primaryColor,
                    railColor: cssVars.value["--w-primary-soft"],
                }),
                h("span", `${row.pct} %`),
            ]),
    },
]);

const summaryTotals = () => {
    const totals = grouped.value?.totals || {};
    const bold = (text, style = "") => ({ value: h(NText, { style: `font-weight:700;${style}` }, () => text) });
    return {
        label: bold("Total"),
        records: bold(totals.records ?? 0),
        units: bold(totals.units ?? 0),
        total_cost: bold(money(totals.total_cost)),
        pct: bold("100 %", "display:block;text-align:right"),
    };
};

const movementColumns = [
    { title: "Concepto", key: "concept", width: 96 },
    { title: "Producto", key: "name", minWidth: 140 },
    { title: "Ingreso", key: "ingress", width: 76, align: "center", render: (move) => (isQty(move.ingress) ? move.ingress : "—") },
    { title: "Salida", key: "egress", width: 68, align: "center", render: (move) => (isQty(move.egress) ? move.egress : "—") },
    { title: "Doc.", key: "document", width: 76 },
];

const ALL = { label: "Todos", value: null };
const typeOptions = [ALL, { label: "Producto", value: "PRODUCT" }, { label: "Combo", value: "COMBO" }, { label: "Menú", value: "MENU" }, { label: "Insumo", value: "SUPPLY" }];
const viaOptions = [ALL, { label: "A · Mesa/Orden", value: "ORDER" }, { label: "B · Directa", value: "DIRECT" }];
// FE-01: "Crear merma" solo para quien puede autorizar mermas.
const canRegister = computed(() => userStore.hasPermission("authorize_waste"));
const canManageReasons = computed(() => userStore.hasPermission("manage_waste_reasons"));
const tillOptions = computed(() => [
    { label: "Todas", value: null },
    ...options.value.tills.map((till) => ({
        label: till.id === tillStore.currentTillID ? `${till.label} (actual)` : till.label,
        value: till.id,
    })),
]);
const reasonOptions = computed(() => [ALL, ...options.value.reasons.map((reason) => ({ label: reason.description, value: reason.code }))]);
const userOptions = (field) => [ALL, ...(options.value[field] || []).map((user) => ({ label: user.username, value: user.id }))];

const params = () => buildParams(filters.value);
const isQty = (value) => value !== null && value !== undefined && value !== "-" && String(value).trim() !== "";

const handleError = (error) => {
    console.error(error);
    state.value = error?.response?.status === 403 ? "forbidden" : "error";
};

const loadList = async () => {
    state.value = "loading";
    try {
        const response = await listWaste({ ...params(), page: page.value, page_size: pageSize.value });
        records.value = response.data.results || [];
        summary.value = response.data.summary || {};
        count.value = response.data.count || 0;
        state.value = "ready";
    } catch (error) {
        handleError(error);
    }
};

const loadSummary = async () => {
    state.value = "loading";
    try {
        const response = await getWasteSummary({ ...params(), group_by: groupBy.value });
        grouped.value = response.data;
        state.value = "ready";
    } catch (error) {
        handleError(error);
    }
};

const loadOptions = async () => {
    try {
        options.value = (await getWasteFilterOptions()).data;
    } catch (error) {
        if (error?.response?.status === 403) state.value = "forbidden";
        else console.error(error);
    }
};

const reload = () => (mode.value === "list" ? loadList() : loadSummary());
const applyFilters = () => {
    page.value = 1;
    reload();
};
const goTo = (target) => {
    page.value = Math.min(Math.max(target, 1), pageCount.value);
    loadList();
};
const openList = () => {
    mode.value = "list";
    loadList();
};

const openSummary = () => {
    mode.value = "summary";
    loadSummary();
};

const changeMode = (value) => (value === "list" ? openList() : openSummary());

const openDetail = async (row) => {
    detail.value = { ...row };
    showDetail.value = true;
    loadingDetail.value = true;
    try {
        detail.value = (await retrieveWaste(row.id)).data;
    } catch (error) {
        console.error(error);
        message.error("No se pudo cargar el detalle de la merma.");
    } finally {
        loadingDetail.value = false;
    }
};

const viewOrder = () => {
    orderId.value = detail.value?.origin?.order_id || 0;
    showOrder.value = true;
};

// Producto del ítem; en combos, el primer componente con movimiento.
const kardexTarget = computed(() => {
    if (!detail.value) return null;
    if (detail.value.product_id) return { id: detail.value.product_id, name: detail.value.item_name };
    const move = (detail.value.movements || []).find((item) => item.kind === "PRODUCT" && item.item_id);
    return move ? { id: move.item_id, name: move.name } : null;
});

const viewKardex = () => {
    if (!kardexTarget.value) return;
    router.push({
        name: "KardexHome",
        query: { product: kardexTarget.value.id, name: kardexTarget.value.name, concept: "MERMA,DEVOLUCIÓN POR ANULACIÓN" },
    });
};

const onSelectVia = (key) => {
    showViaMenu.value = false;
    registerVia.value = key;
    showRegister.value = true;
};

const onRegistered = () => reload();

const exportReport = async (kind) => {
    exporting.value = kind;
    try {
        // Mismos filtros, todos los registros: el archivo cuadra con los totales de pantalla.
        const [list, groupedResponse] = await Promise.all([
            listWaste({ ...params(), all: 1 }),
            getWasteSummary({ ...params(), group_by: groupBy.value }),
        ]);
        const branch = businessStore.business?.branchs?.find((item) => item.id === businessStore.currentBranch);
        const header = {
            businessName: businessStore.business?.commercial_name || businessStore.business?.name || "Flizzy",
            branchName: branch?.description,
            range: { start: formatRange(filters.value.start_date), end: formatRange(filters.value.end_date) },
            groupLabel: groupLabel.value,
        };
        const payload = {
            records: list.data.results || [],
            summary: list.data.summary || {},
            grouped: groupedResponse.data,
            header,
        };
        if (kind === "excel") await exportWasteExcel(payload);
        else exportWastePdf(payload);
    } catch (error) {
        console.error(error);
        message.error(error?.response?.status === 403 ? "Sin permiso para exportar el reporte." : "No se pudo exportar.");
    } finally {
        exporting.value = false;
    }
};

const formatRange = (value) => (value ? value.split("-").reverse().join("/") : "");

onMounted(async () => {
    await loadOptions();
    if (state.value === "forbidden") return;
    loadList();
});
</script>

<style scoped>
/* Diseño Flizzy: componentes de Naive UI + colores del tema activo (useWasteTheme → --w-*). */
.waste-view {
    min-width: 0;
}

/* Barra superior */
.waste-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
}

.waste-toolbar__left {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
}

/* Filtros */
.waste-filters {
    margin-top: 12px;
    padding: 14px 16px;
    border: 1px solid var(--w-border);
    border-radius: 8px;
    background: var(--w-soft);
}

/* Indicadores (mismo lenguaje que las tarjetas del Dashboard) */
.waste-kpis {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
    margin-top: 16px;
}

.waste-kpi {
    border-radius: 8px;
}

.waste-kpi--alert {
    background: var(--w-error-soft);
}

.waste-kpi__head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
}

.waste-kpi__value {
    margin-top: 6px;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--w-text);
    min-height: 28px;
}

.waste-kpi__value.is-error {
    color: var(--w-error);
}

.waste-kpi__value.is-warning {
    color: var(--w-warning);
}

.waste-kpi__value.is-text {
    font-size: 15px;
    font-weight: 600;
}

.waste-kpi__sub {
    display: block;
    margin-top: 2px;
    font-size: 12px;
}

/* Resumen */
.waste-summary-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 16px 0 12px;
}

/* Celdas generadas por las columnas (render): fuera del scope, se alcanzan con :deep */
.waste-view :deep(.waste-item) {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
}

.waste-view :deep(.waste-stack) {
    display: flex;
    flex-direction: column;
    line-height: 1.35;
}

.waste-view :deep(.waste-stack .n-text) {
    font-size: 12px;
}

.waste-table {
    font-size: 13px;
}

/* Motivos largos: una línea con "…" (el texto completo va en el title) */
.waste-view :deep(.waste-reason) {
    max-width: 100%;
}

.waste-view :deep(.waste-reason .n-tag__content) {
    overflow: hidden;
    text-overflow: ellipsis;
}

/* Menú "Registrar merma" (el popover se teleporta: recibe --w-* por :style) */
.via-menu {
    display: grid;
    gap: 4px;
    width: 300px;
    max-width: calc(100vw - 32px);
}

.via-menu__item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
}

.via-menu__item:hover,
.via-menu__item:focus-visible {
    background: var(--w-primary-soft);
    outline: none;
}

.via-menu__badge {
    flex: 0 0 32px;
    height: 32px;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: var(--w-primary-soft);
    color: var(--w-primary);
    font-weight: 700;
    transition: background-color 0.15s, color 0.15s;
}

.via-menu__item:hover .via-menu__badge {
    background: var(--w-primary);
    color: #fff;
}

.via-menu__text {
    display: grid;
    gap: 2px;
    min-width: 0;
}

.via-menu__title {
    font-weight: 600;
    color: var(--w-text);
}

.via-menu__sub {
    font-size: 12px;
    color: var(--w-muted);
    line-height: 1.35;
}

.waste-view :deep(.waste-pct) {
    display: flex;
    align-items: center;
    gap: 10px;
}

.waste-view :deep(.waste-pct .n-progress) {
    flex: 1 1 auto;
}

.waste-view :deep(.waste-pct span) {
    flex: 0 0 52px;
    text-align: right;
    font-variant-numeric: tabular-nums;
}

/* Panel de detalle */
.waste-detail__hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 16px;
    border-radius: 8px;
    background: var(--w-error-soft);
}

.waste-detail__caption {
    font-size: 12px;
}

.waste-detail__amount {
    font-size: 24px;
    font-weight: 700;
    color: var(--w-error);
    line-height: 1.2;
}

.waste-detail__divider {
    margin: 20px 0 10px !important;
    font-size: 13px !important;
}

.waste-detail__note {
    display: block;
    margin-top: 8px;
    font-size: 12px;
}

@media (max-width: 760px) {
    .waste-toolbar__actions {
        width: 100%;
    }
}
</style>
