<template>
    <div id="Sale">
        <n-card title="Ventas" :segmented="{ content: 'hard' }">
            <template #header-extra>
                <n-space>
                    <n-select v-if="!userStore.user.branchoffice" class="ps-2" v-model:value="filterParams.branch"
                        :options="businessStore.branchSelectOptions" @update:value="refreshTable" />
                    <n-button
                        v-if="settingsStore.businessSettings.sale?.enable_invoices && settingsStore.businessSettings?.sale?.free_sale"
                        type="info" tertiary @click="() => $router.push({ name: 'FreeSale' })">
                        Venta Libre
                    </n-button>
                    <n-button v-if="userStore.hasPermission('make_excel_report')" type="info" tertiary
                        @click="showReport = true">
                        Reporte
                    </n-button>
                    <n-button v-if="userStore.hasPermission('import_historical_sale')" type="info" tertiary
                        @click="showHistoricalMigration = true">
                        <v-icon name="md-uploadfile" class="me-1" />
                        Históricos
                    </n-button>
                    <n-button v-if="settingsStore.businessSettings.sale?.enable_invoices" type="warning" tertiary
                        :loading="resendingVouchers" @click="handleResendPendingVouchers">
                        <v-icon name="md-send-round" class="me-1" />
                        Reenviar Pendientes
                    </n-button>
                </n-space>
            </template>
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
            <n-collapse-transition class="mt-2" :show="showFilters">
                <n-form>
                    <n-grid responsive="screen" cols="6 s:6 m:12 l:12 xl:24 2xl:24" :x-gap="12">
                        <n-form-item-gi label="Cliente" :span="4">
                            <n-input v-model:value="filterParams.customer" placeholder=""
                                @keypress="isLetter($event)" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Serie" :span="2">
                            <n-select v-model:value="filterParams.serie" :options="saleStore.getSeriesOptions"
                                placeholder="" clearable />
                        </n-form-item-gi>
                        <n-form-item-gi label="Número" :span="2">
                            <n-input v-model:value="filterParams.number" placeholder="" @keypress="isNumber($event)" />
                        </n-form-item-gi>
                        <n-form-item-gi label="Método Pago" :span="3">
                            <n-select v-model:value="filterParams.payment_method"
                                :options="saleStore.getPaymentMethodsOptions" placeholder="" clearable />
                        </n-form-item-gi>
                        <n-form-item-gi label="Estado" :span="2">
                            <n-select v-model:value="filterParams.status" :options="statusOptions" placeholder=""
                                clearable />
                        </n-form-item-gi>
                        <n-form-item-gi label="Fecha" :span="6">
                            <date-range-picker type="daterange" v-model:formatted-value="filterParams.date_sale"
                                format="dd/MM/yyyy" clearable />
                        </n-form-item-gi>
                        <n-form-item-gi :span="5">
                            <n-button type="info" secondary @click="performFilter">Buscar
                            </n-button>
                        </n-form-item-gi>
                    </n-grid>
                </n-form>
            </n-collapse-transition>
            <n-data-table class="mt-2 sales-table" scroll-x="1555" :columns="tableColumns" :data="sales" :loading="isTableLoading"
                :pagination="pagination" remote />
        </n-card>
        <SaleUpdate v-model:sale="saleId" @update:sale="onCloseUpdate" @on-success="updateSuccess" />
        <sale-report-modal v-model:show="showReport" />
        <sale-historical-migration-modal v-model:show="showHistoricalMigration" @on-success="refreshTable" />
        <preview-drawer v-model:show="showPdf" :data="saleData" />
        <modal-anulate-sale :data-modal="showConfirm" />
    </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useBreakpoint } from "vooks";
import { useDialog, useMessage } from "naive-ui";
import { createSaleColumns } from "@/utils/constants";
import {
    listSales,
    listSalesByPage,
    searchSales,
    retrieveSale,
    sendSale,
    nullSale,
    changeSaleStatus,
    resendPendingVouchers,
    verifySaleCpe
} from "@/api/modules/sales";
import { cpeVerificationLines } from "@/utils/cpeVerification";
import { useSaleStore } from "@/store/modules/sale";
import { useSettingsStore } from "@/store/modules/settings";
import { useBusinessStore } from "@/store/modules/business";
import { useUserStore } from "@/store/modules/user";
import { isNumber, isLetter } from "@/utils";
import SaleUpdate from "./components/SaleUpdate";
import SaleReportModal from "./components/SaleReportModal";
import SaleHistoricalMigrationModal from "./components/SaleHistoricalMigrationModal.vue";
import PreviewDrawer from "./components/PreviewDrawer";
import VoucherPrint from "@/hooks/PrintsTemplates/Voucher/Voucher.js";
import ModalAnulateSale from "@/views/Sale/modalAnulateSale.vue";


const dateNow = ref(null);
const message = useMessage();
const dialog = useDialog();
const settingsStore = useSettingsStore();
const businessStore = useBusinessStore();
const userStore = useUserStore();
const saleStore = useSaleStore();
const isTableLoading = ref(false);
const sales = ref([]);
const showFilters = ref(false);
const resendingVouchers = ref(false);
const filterParams = ref({
    branch: !userStore.user.branchoffice
        ? businessStore.currentBranch
        : userStore.user.branchoffice,
    customer: "",
    serie: null,
    number: "",
    payment_method: null,
    date_sale: null,
    status: null
});

const pagination = ref({
    pageSearchParams: null,
    total: 0,
    page: 1,
    pageCount: 1,
    pageSize: 20,
    showSizePicker: true,
    pageSizes: [20, 50, 100],
    onChange: async (page) => {
        isTableLoading.value = true;
        pagination.value.page = page;
        await listSalesByPage(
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
            sales.value = response.data.results;
        }).catch((error) => {
            console.error(error);

        }).finally(() => {
            isTableLoading.value = false;
        });
    },
    onPageSizeChange: async (pageSize) => {
        isTableLoading.value = true;
        pagination.value.pageSize = pageSize;
        await listSalesByPage(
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
            sales.value = response.data.results;
        }).catch((error) => {
            console.error(error);

        }).finally(() => {
            isTableLoading.value = false;
        });
    }
});

const loadSales = async () => {
    isTableLoading.value = true;
    // pagination.value.pageSize = 20;
    await listSales(filterParams.value.branch).then((response) => {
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
        sales.value = response.data.results;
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
    await searchSales(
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
        sales.value = response.data.results;
    }).catch((error) => {
        console.error(error);

    }).finally(() => {
        isTableLoading.value = false;
    });
};

const refreshTable = async () => {
    filterParams.value.customer = "";
    filterParams.value.serie = null;
    filterParams.value.number = "";
    filterParams.value.payment_method = null;
    filterParams.value.date_sale = null;
    filterParams.value.status = null;
    pagination.value.pageSearchParams = null;
    pagination.value.page = 1;
    await loadSales();
};

const handleResendPendingVouchers = async () => {
    resendingVouchers.value = true;
    try {
        const { data } = await resendPendingVouchers();

        // Mostrar mensaje detallado
        if (data.sent_successfully > 0 || data.failed > 0) {
            message.success(
                `Proceso completado: ${data.sent_successfully} enviados, ` +
                `${data.failed} fallidos, ${data.skipped} omitidos`
            );
        } else {
            message.info(data.message || 'No hay comprobantes pendientes');
        }

        // Refrescar tabla para mostrar estados actualizados
        await refreshTable();
    } catch (error) {
        console.error('Error resending vouchers:', error);
        message.error(error.response?.data?.error || 'Error al reenviar comprobantes');
    } finally {
        resendingVouchers.value = false;
    }
};

const statusOptions = [
    {
        value: "N",
        label: "NUEVO"
    },
    {
        value: "E",
        label: "ENVIADO"
    },
    {
        value: "X",
        label: "ERROR"
    },
    {
        value: "A",
        label: "ANULADO"
    },
    {
        value: "B",
        label: "HISTÓRICO"
    }
];

onMounted(async () => {
    await loadSales();

    const fetch = new Date();
    const dd = fetch.getDate();
    const mm = fetch.getMonth();
    const yy = fetch.getFullYear();
    const hh = fetch.getHours();
    const msms = fetch.getMinutes();

    dateNow.value = `${dd}/${mm + 1}/${yy} ${hh}:${msms}`;
});

const showModal = ref(false);

const saleId = ref(null);

const onCloseUpdate = async () => {
    saleId.value = null;
    await performFilter();
};

const updateSuccess = () => {
    onCloseUpdate();
};

const showReport = ref(false);
const showHistoricalMigration = ref(false);

const isLoading = ref(false);

const showConfirm = ref({ show: false, saleId: null });

const performNullifySale = async (id, info) => {
    isLoading.value = true;
    await nullSale(id, info).then((response) => {
        if (response.status === 202) {
            message.success("Anulado");
            showConfirm.value = { show: false, saleId: null };
            isLoading.value = false;
        }
    }).catch((error) => {
        console.error(error);
        message.error(error.response?.data?.error || "No se pudo anular la venta. Intenta de nuevo.");
    }).finally(() => {
        pagination.value.onChange(pagination.value.page);
    });
};

const showPdf = ref(false);

const saleData = ref(null);

// Variables para cambio de estado
const isChangingStatus = ref(false);

const changeStatus = (row) => {
    // Transición 1: ERROR → NUEVO (cambio de estado simple)
    if (row.status === 'X') {
        performStatusChange(row, 'N', 'ERROR', 'NUEVO');
    }
    // Transición 2: NUEVO → ENVIADO (intenta enviar)
    else if (row.status === 'N') {
        performStatusChange(row, 'E', 'NUEVO', 'ENVIADO');
    }
    else {
        message.warning("No se puede cambiar el estado de esta venta.");
    }
};

const performStatusChange = async (row, newStatus, fromLabel, toLabel) => {
    if (isChangingStatus.value) {
        message.warning("Hay un cambio de estado en progreso...");
        return;
    }

    isChangingStatus.value = true;
    isTableLoading.value = true;

    try {
        const response = await changeSaleStatus(row.id, newStatus);
        if (response.status === 200) {
            message.success(response.data.message || `Estado cambiado de ${fromLabel} a ${toLabel}`);
            await pagination.value.onChange(pagination.value.page);
        }
    } catch (error) {
        console.error(error);

        // Extraer SOLO el mensaje de error principal, ignorando otros campos
        let errorMessage = "Error al cambiar el estado";

        if (error.response?.data) {
            // Si hay un campo 'error' específico, usarlo
            if (typeof error.response.data.error === 'string') {
                errorMessage = error.response.data.error;
            }
            // Si no hay campo 'error', pero hay status 400, mensaje genérico
            else if (error.response.status === 400) {
                errorMessage = "Error al enviar la venta. El documento ha sido marcado como ERROR.";
            }
        } else if (error.response?.status === 500) {
            errorMessage = "Error interno del servidor. Intente nuevamente.";
        } else if (error.message) {
            errorMessage = error.message;
        }

        // Mostrar SOLO un mensaje
        message.error(errorMessage, {
            duration: 5000,
            closable: true
        });

        // Refrescar tabla para mostrar el estado actualizado
        await pagination.value.onChange(pagination.value.page);
    } finally {
        isChangingStatus.value = false;
        isTableLoading.value = false;
    }
};
// Los links los arma el backend según el PSE que recibió el comprobante (legacy o Faqture).
// Se abren directo, sin fetch/HEAD previo: la API de Faqture rechaza esas peticiones por CORS.
const openCpeLink = (url, label) => {
    if (url) {
        window.open(url, '_blank');
    } else {
        message.warning(`El ${label} no está disponible para este comprobante.`);
    }
};
const downloadXML = (row) => openCpeLink(row.xml, "XML");
const downloadCDR = (row) => openCpeLink(row.cdr, "CDR");

const verifyingCpe = ref(false);
const verifyCpe = async (row) => {
    if (verifyingCpe.value) return;
    verifyingCpe.value = true;
    isTableLoading.value = true;
    try {
        const response = await verifySaleCpe(row.id);
        const result = response.data;
        dialog[result.success ? "success" : "warning"]({
            title: `Verificación ${row.serie}-${row.number}`,
            content: cpeVerificationLines(result).join("\n") || "Sin respuesta del PSE",
            positiveText: "Aceptar",
            style: { whiteSpace: "pre-line" },
        });
    } catch (error) {
        const errorMessage = error.response?.data?.error || "No se pudo verificar el comprobante";
        message.warning(errorMessage, { duration: 5000, closable: true });
    } finally {
        verifyingCpe.value = false;
        isTableLoading.value = false;
        await pagination.value.onChange(pagination.value.page);
    }
};

const breakpoint = useBreakpoint();
// Solo en teléfono (xs < 640px) se suelta la columna de acciones para poder hacer scroll
const fixedActions = computed(() => breakpoint.value !== "xs");

const saleColumnHandlers = {
    updateSale(row) {
        showModal.value = true;
        saleId.value = row.id;
    },
    printSale(row) {
        retrieveSale(row.id).then((response) => {
            if (response.status === 200) {
                if (settingsStore.business_settings.printer.print_html) {
                    saleData.value = response.data;
                    showPdf.value = true;
                } else {
                    VoucherPrint({
                        data: response.data,
                        businessStore,
                        saleStore,
                        show: true
                    });
                }
            }
        }).catch((error) => {
            console.error(error);

        });
    },
    async sendSale(row) {
        isTableLoading.value = true;
        await sendSale(row.id).then((response) => {
            if (response.status === 200) {
                message.success("Enviado");
            }
        }).catch((error) => {
            if (error.response.status === 400) {
                message.error(error.response.data.error);
            } else {
                console.error(error);

            }
        }).finally(() => {
            pagination.value.onChange(pagination.value.page);
        });
    },
    nullifySale(row) {
        showConfirm.value = { show: true, saleId: row.id, permission: "cancel_sale", loadSales, performNullifySale };
    },
    changeStatus,
    downloadXML,
    downloadCDR,
    verifyCpe
};

const tableColumns = computed(() =>
    createSaleColumns({ ...saleColumnHandlers, fixedActions: fixedActions.value })
);
</script>

<style>
/* Listado de ventas: solo la columna Cliente puede partir el texto en varias líneas */
.sales-table .n-data-table-th,
.sales-table .n-data-table-td {
    white-space: nowrap;
}

.sales-table .n-data-table-th.sale-col-wrap,
.sales-table .n-data-table-td.sale-col-wrap {
    white-space: normal;
    word-break: break-word;
}
</style>
