<template>
  <div class="pos-billing-wrapper">
    <!-- Solo celular: la lista de productos va en su propia pestaña (en PC no se muestra) -->
    <div class="mobile-panel-switch">
      <button type="button" :class="{ active: mobilePanel === 'pay' }" @click="mobilePanel = 'pay'">Cobro</button>
      <button type="button" :class="{ active: mobilePanel === 'items' }" @click="mobilePanel = 'items'">
        Productos <span class="mps-count">{{ totalProductCount }}</span>
      </button>
    </div>
    <n-spin :show="loading">
      <div 
        class="pos-billing-grid"
        :class="{
          'layout-checkout-left': billingLayoutPosition === 'checkout_left',
          'layout-checkout-right': billingLayoutPosition === 'checkout_right',
          'panel-size-medium': billingPanelSize === 'medium',
          'panel-size-large': billingPanelSize === 'large'
        }"
      >
        
        <!-- ============================================== -->
        <!-- COLUMNA IZQUIERDA: DETALLE DE CUENTA & PEDIDOS -->
        <!-- ============================================== -->
        <section class="pos-panel pos-account-panel" :class="{ 'mps-hidden': mobilePanel !== 'items' }">
          <header class="panel-header">
            <div class="panel-header-left">
              <span class="table-badge">Resumen de Pedidos</span>
              <n-tag round type="info" size="small" class="item-count-tag">
                {{ totalProductCount }} {{ totalProductCount === 1 ? 'ítem' : 'ítems' }} en cuenta
              </n-tag>
            </div>
            <div class="panel-header-right">
              <n-button size="small" secondary class="flizzy-add-order-btn" @click="navigateBackToTakeOrder">
                <template #icon>
                  <v-icon name="md-add-round" />
                </template>
                Añadir pedidos
              </n-button>
            </div>
          </header>

          <div class="products-scroll-viewport">
            <ProductTable 
              :sale="sale" 
              :sale-details="saleStore.toSale" 
              :sale-menu-sets="saleStore.salePayload?.sale_product_sets" 
              @update-detail="saleStore.updateDetail" 
            />
          </div>

          <footer class="panel-footer">
            <div class="account-summary-row">
              <span class="text-muted">Total productos: <b>{{ totalProductCount }}</b></span>
              <span class="account-subtotal-label">Subtotal ítems: <b>S/. {{ formatNumber(subTotal) }}</b></span>
            </div>
          </footer>
        </section>

        <!-- ============================================== -->
        <!-- COLUMNA DERECHA: LIQUIDACIÓN Y COMMAND CENTER  -->
        <!-- ============================================== -->
        <section class="pos-panel pos-checkout-panel" :class="{ 'mps-hidden': mobilePanel !== 'pay' }">
          <!-- ÁREA CON SCROLL: el botón Cobrar queda fijo debajo, sin tapar el contenido -->
          <div class="checkout-scroll">
            <!-- CABECERA: COMPROBANTE & CONDICIÓN -->
            <div class="checkout-header-bar">
              <div class="checkout-header-top">
                <div class="d-flex align-items-center gap-2">
                  <span class="checkout-title">Comprobante</span>
                  <SaleSerieSelector 
                    :sale="sale" 
                    :invoice-type="sale.invoice_type" 
                    @update:serie="handleSerieUpdate"
                    @serie-changed="handleSerieChanged" 
                  />
                </div>
                <div class="payment-condition-toggle">
                  <n-radio-group
                    v-model:value="sale.payment_condition"
                    name="saleType"
                    size="small"
                    :disabled="!settingsStore.businessSettings?.sale?.enable_credits"
                    @update:value="changeCondition"
                  >
                    <n-radio-button :value="1">Contado</n-radio-button>
                    <n-radio-button :value="2">Crédito</n-radio-button>
                  </n-radio-group>
                </div>
              </div>

              <!-- SELECTORES TIPO DOCUMENTO -->
              <div class="doc-selectors-row">
                <n-radio-group v-model:value="sale.invoice_type" name="docType" size="small" class="w-100 doc-type-group" @update:value="changeSerie">
                  <n-radio-button :disabled="!settingsStore.businessSettings.sale?.enable_invoices" :value="1" class="doc-type-rb">
                    FACTURA
                  </n-radio-button>
                  <n-radio-button :disabled="!settingsStore.businessSettings.sale?.enable_invoices" :value="3" class="doc-type-rb">
                    BOLETA
                  </n-radio-button>
                  <n-radio-button :value="80" class="doc-type-rb">
                    NOTA VENTA
                  </n-radio-button>
                </n-radio-group>
              </div>
            </div>

            <!-- DATOS DEL CLIENTE Y FECHA -->
            <div class="checkout-client-box">
              <div class="client-header-title">
                <span class="client-label">Cliente / Receptor:</span>
                <span class="client-type-hint">
                  {{ customerHint }}
                </span>
              </div>
              <n-form ref="saleForm" :model="sale" :rules="formRules" size="small" :show-label="false">
                <div class="client-input-wrapper">
                  <n-form-item path="customer" class="mb-0 w-100">
                    <ClientSelectInput 
                      v-model:customer-name="sale.customer_name" 
                      v-model:customer-id="sale.customer"
                      :invoice-type="sale.invoice_type" 
                      placeholder="Buscar o registrar cliente (RUC, DNI, Nombre)..."
                      @customer-selected="handleCustomerSelected"
                      @customer-cleared="handleCustomerCleared" 
                    />
                  </n-form-item>
                </div>

                <!-- Dirección desplegable si el cliente tiene direcciones registradas -->
                <div v-if="addressesOptions.length > 0" class="mt-2">
                  <n-select 
                    v-model:value="sale.address" 
                    :options="addressesOptions" 
                    :disabled="!sale.customer"
                    placeholder="Seleccionar dirección..." 
                    size="small"
                  />
                </div>

                <!-- Fecha de vencimiento si es crédito -->
                <div v-if="isCredit" class="mt-2">
                  <n-form-item label="Fecha de vencimiento" path="expiration_sale" class="mb-0">
                    <n-date-picker 
                      class="w-100" 
                      type="date" 
                      format="dd/MM/yyyy" 
                      value-format="dd/MM/yyyy"
                      :is-date-disabled="isExpirationDateDisabled" 
                      v-model:formatted-value="sale.expiration_sale" 
                      size="small"
                    />
                  </n-form-item>
                  <div class="due-chips">
                    <button
                      v-for="days in DUE_DAY_SHORTCUTS"
                      :key="days"
                      type="button"
                      class="due-chip"
                      :class="{ active: sale.expiration_sale === dueDateInDays(days) }"
                      @click="sale.expiration_sale = dueDateInDays(days)"
                    >
                      {{ days }} días
                    </button>
                  </div>
                </div>

                <!-- Observaciones secundarias de la venta -->
                <div class="client-observations-row">
                  <n-button class="flizzy-text-btn" text size="tiny" @click="showObservations = !showObservations">
                    <v-icon name="md-notes-round" class="me-1" scale="0.9" />
                    {{ showObservations ? "Ocultar observaciones" : "+ Añadir observaciones" }}
                  </n-button>
                </div>

                <n-collapse-transition :show="showObservations">
                  <div class="mt-2">
                    <n-input 
                      type="textarea" 
                      v-model:value="sale.observations" 
                      placeholder="Notas o indicaciones de la venta..." 
                      :rows="2" 
                      size="small" 
                    />
                  </div>
                </n-collapse-transition>
              </n-form>
            </div>

            <!-- DESGLOSE TRIBUTARIO COMPACTO -->
            <div class="financial-breakdown">
              <div class="financial-row">
                <span class="fin-label">Subtotal</span>
                <span class="fin-val">S/. {{ formatNumber(subTotal) }}</span>
              </div>
              <div v-if="Number(totalEXN) > 0" class="financial-row">
                <span class="fin-label">Op. Exoneradas</span>
                <span class="fin-val">S/. {{ formatNumber(totalEXN) }}</span>
              </div>
              <div v-if="Number(totalGRV) > 0" class="financial-row">
                <span class="fin-label">Op. Gravadas</span>
                <span class="fin-val">S/. {{ formatNumber(totalGRV) }}</span>
              </div>
              <div v-if="Number(totalIGV) > 0" class="financial-row">
                <span class="fin-label">IGV</span>
                <span class="fin-val">S/. {{ formatNumber(totalIGV) }}</span>
              </div>
              <div v-if="Number(icbper) > 0" class="financial-row">
                <span class="fin-label">ICBPER</span>
                <span class="fin-val">S/. {{ formatNumber(icbper) }}</span>
              </div>

              <!-- Modificadores de Descuento y Otros Cargos -->
              <div class="financial-modifiers-grid">
                <div class="mod-item">
                  <span class="mod-label">Descuento</span>
                  <n-input-number 
                    size="small" 
                    :value="Number(totalDSCT)" 
                    :min="0" 
                    :max="discountInputMax" 
                    :step="0.5" 
                    :precision="2" 
                    :disabled="hasItemDiscount || Number(sale.other_charges) > 0 || !canEditDiscount"
                    @update:value="handleDiscountChange"
                  >
                    <template #prefix>S/.</template>
                  </n-input-number>
                </div>

                <div class="mod-item">
                  <span class="mod-label">Otros Cargos</span>
                  <n-input-number 
                    size="small" 
                    :value="Number(sale.other_charges || 0)" 
                    :min="0" 
                    :step="0.5" 
                    :precision="2" 
                    :disabled="Number(totalDSCT) > 0"
                    @update:value="handleChargesChange"
                  >
                    <template #prefix>S/.</template>
                  </n-input-number>
                </div>
              </div>
            </div>

            <!-- MÉTODO DE PAGO -->
            <div v-if="!isCredit" class="payment-methods-card">
              <span class="payment-field-label">Método de Pago:</span>
              <div class="payment-methods-grid">
                <button
                  v-for="pm in saleStore.getPaymentMethodsOptions"
                  :key="pm.value"
                  type="button"
                  class="pm-tile"
                  :class="{ 'pm-tile-active': sale.payment_method === pm.value, [getMethodClass(pm.label)]: true }"
                  @click="sale.payment_method = pm.value"
                >
                  <payment-brand-icon :method="pm.label" :size="24" class="pm-brand-icon" />
                  <span class="pm-name">{{ pm.label }}</span>
                </button>
              </div>
            </div>

            <!-- BANNER DEL TOTAL A COBRAR (FLIZZY SIGNATURE CARD) -->
            <div class="flizzy-total-card">
              <div class="flizzy-total-info">
                <span class="flizzy-total-badge">TOTAL A COBRAR</span>
                <span class="flizzy-total-sub">{{ isCredit ? 'Venta registrada a crédito' : 'Monto total de la comanda' }}</span>
              </div>
              <div class="flizzy-total-price">
                <span class="flizzy-currency">S/.</span>
                <span class="flizzy-digits">{{ total }}</span>
              </div>
            </div>

            <!-- LIQUIDACIÓN: PAGO RECIBIDO, ATAJOS Y VUELTO -->
            <div v-if="isCredit" class="settlement-control-card">
              <div class="vuelto-state-banner status-credit">
                <div class="vuelto-label-group">
                  <span class="vuelto-title">A CRÉDITO</span>
                  <span class="vuelto-hint">
                    {{ sale.expiration_sale ? `Vence el ${sale.expiration_sale}` : "Indica la fecha de vencimiento" }}
                  </span>
                </div>
                <div class="vuelto-value">Saldo S/. {{ formatNumber(total) }}</div>
              </div>
            </div>
            <div v-else class="settlement-control-card">
              <div class="settlement-row">
                <div class="settlement-field-wrapper">
                  <span class="settlement-label">Pago Recibido:</span>
                  <n-input-number 
                    class="payment-given-input" 
                    size="small"
                    :input-props="{ inputmode: 'decimal' }"
                    v-model:value="paymentInputModel" 
                    :min="0" 
                    :precision="2" 
                    :step="1"
                    :disabled="sale.payment_condition === 2"
                    @update:value="handlePaymentGivenInput"
                    @click="$event.target?.select?.()"
                  >
                    <template #prefix>S/.</template>
                  </n-input-number>
                </div>

                <!-- ATAJOS DE BILLETES RÁPIDOS -->
                <div v-if="sale.payment_condition === 1" class="quick-cash-chips-group">
                  <button 
                    type="button" 
                    class="quick-cash-chip exact-chip"
                    @click="setQuickCash(Number(total))"
                  >
                    Exacto
                  </button>
                  <button 
                    v-for="opt in quickCashOptions" 
                    :key="opt.value" 
                    type="button" 
                    class="quick-cash-chip"
                    @click="setQuickCash(opt.value)"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </div>

              <!-- VUELTO / FALTANTE STATE BANNER -->
              <div class="vuelto-state-banner" :class="changeStatusClass">
                <div class="vuelto-label-group">
                  <span class="vuelto-title">{{ changeStatusLabel }}</span>
                  <span class="vuelto-hint" v-if="changeStatusClass === 'status-success'">A entregar al cliente</span>
                  <span class="vuelto-hint" v-else-if="changeStatusClass === 'status-neutral'">Monto completo sin vuelto</span>
                  <span class="vuelto-hint" v-else-if="changeStatusClass === 'status-warning'">Monto insuficiente</span>
                  <span class="vuelto-hint" v-else>Operación al crédito</span>
                </div>
                <div class="vuelto-value">
                  S/. {{ formatNumber(changeStatusValue) }}
                </div>
              </div>
            </div>

            <!-- OPCIONES SECUNDARIAS -->
            <div class="checkout-footer-options">
              <n-checkbox v-model:checked="sale.by_consumption" :disabled="sale.payment_condition === 2" size="small">
                <span class="consumption-label">Por consumo</span>
                <n-tooltip trigger="hover">
                  <template #trigger>
                    <v-icon name="md-infooutline-round" class="ms-1 text-muted" style="cursor: help; vertical-align: -2px;" />
                  </template>
                  Emite el comprobante electrónico con un único ítem "Por consumo" en lugar de desglosar cada plato.
                </n-tooltip>
              </n-checkbox>

              <n-checkbox v-model:checked="ticketPreview" size="small">
                Previsualizar ticket
              </n-checkbox>

              <div v-if="sale.payment_condition === 1" class="d-flex align-items-center gap-2">
                <n-checkbox v-model:checked="isMultiple" size="small">
                  Pago múltiple
                </n-checkbox>
                <n-button class="flizzy-text-btn" text size="small" @click="openSeparatePaymentsModal">
                  Dividir cuenta
                </n-button>
              </div>
            </div>

          </div>

          <!-- BOTÓN PRINCIPAL COBRAR -->
          <div class="checkout-submit-wrapper">
            <n-button 
              class="pos-cobrar-btn" 
              type="primary" 
              :disabled="!canCharge({ hasItems, isCredit, given: sale.given_amount, amount: sale.amount })" 
              :loading="loading"
              block 
              @click.prevent="isMultiple ? doMultiplePayment() : performCreateSale()"
            >
              <template #icon>
                <v-icon name="md-check-round" scale="1.2" />
              </template>
              Cobrar S/. {{ total }}
            </n-button>
            <p v-if="chargeHintText" class="charge-hint">{{ chargeHintText }}</p>
          </div>
        </section>

      </div>
    </n-spin>

    <n-modal 
      class="flizzy-payment-modal"
      :style="{ width: genericsStore.device === 'mobile' ? '95%' : '480px' }"
      preset="card" 
      v-model:show="showPayments" 
      title="Liquidación con Pago Múltiple" 
      :mask-closable="false" 
      closable
      @close="sale.payments = null"
    >
      <!-- HEADER METRICS (3 CARDS) -->
      <div class="multi-pay-summary-grid">
        <div class="multi-pay-metric total-metric">
          <span class="metric-label">Total a Pagar</span>
          <span class="metric-value">S/. {{ showPayments ? Number(sale.amount).toFixed(2) : '0.00' }}</span>
        </div>
        <div class="multi-pay-metric assigned-metric">
          <span class="metric-label">Asignado</span>
          <span class="metric-value">S/. {{ showPayments ? Number(currentPaymentsAmount).toFixed(2) : '0.00' }}</span>
        </div>
        <div class="multi-pay-metric" :class="evalPayments ? 'lacking-metric' : 'exact-metric'">
          <span class="metric-label">{{ evalPayments ? 'Faltante' : 'Cuadrado' }}</span>
          <span class="metric-value">S/. {{ showPayments ? Math.abs(parseFloat(sale.amount - currentPaymentsAmount)).toFixed(2) : '0.00' }}</span>
        </div>
      </div>

      <div class="multi-pay-inputs-section">
        <span class="multi-pay-section-title">Desglose de Métodos:</span>
        <n-dynamic-input v-model:value="sale.payments" :min="1" @create="createPayment">
          <template #default="{ value }">
            <div class="multi-pay-row">
              <n-select 
                class="multi-pay-select"
                v-model:value="value.payment_method" 
                :options="filteredMethods" 
                :disabled="loading" 
                placeholder="Seleccionar medio..."
                size="small"
              />
              <n-input-number 
                class="multi-pay-amount"
                size="small"
                v-model:value="value.amount" 
                placeholder="0.00" 
                :min="0"
                :precision="2"
                :step="1"
                :disabled="loading"
              >
                <template #prefix>S/.</template>
              </n-input-number>
            </div>
          </template>
        </n-dynamic-input>
      </div>

      <template #action>
        <div class="multi-pay-actions">
          <n-button 
            class="multi-pay-cancel-btn" 
            size="medium"
            @click="showPayments = false; sale.payments = null"
          >
            Cancelar
          </n-button>
          <n-button 
            class="pos-cobrar-btn multi-pay-confirm-btn" 
            type="primary" 
            size="medium"
            :disabled="evalPayments || sale.payments.some(p => p.payment_method === null) ||
              sale.payments.some(p => Number(p.amount) <= 0) || loading" 
            :loading="loading"
            @click="performCreateSale"
          >
            <template #icon>
              <v-icon name="md-check-round" scale="1.1" />
            </template>
            Confirmar Pago
          </n-button>
        </div>
      </template>
    </n-modal>
    <separate-payments-modal v-model:show="showSeparateModal" :data="separatePayments"
      @success="obtainSaleNumber" />
    <FreeAuthModal v-model:show="showFreeAuthModal" :loading="loading" @authorized="onFreeAuthorized"
      @update:show="onFreeAuthVisibility" />
    <PreviewDrawer ref="previewDrawer" v-model:show="showPdf" :data="pdfData" :previewOnly="!ticketPreview"
      @printed="handlePaymentDone" @canceled="handlePaymentDone" />
  </div>
</template>

<script setup>
import { useUpdateBlocker, useSensitiveScreen } from "@/version/updateBarrier";
import { ref, computed, watch, onMounted } from "vue";
import SeparatePaymentsModal from "./SeparatePaymentsModal";
import PreviewDrawer from "@/views/Sale/components/PreviewDrawer";
import ClientSelectInput from "@/views/Customer/components/ClientSelectInput.vue";
import PaymentBrandIcon from "./PaymentBrandIcon.vue";
import SaleSerieSelector from "@/views/Order/components/SaleSerieSelector.vue";
import PaymentTotals from "@/views/Order/components/PaymentTotals.vue";
import ProductTable from "@/views/Order/components/ProductTable.vue";
import { useSettingsStore } from "@/store/modules/settings";
import { useRouter, useRoute } from "vue-router";
import { useUserStore } from "@/store/modules/user";
import { useOrderStore } from "@/store/modules/order";
import { useSaleStore } from "@/store/modules/sale";
import { useTableStore } from "@/store/modules/table";
import { useGenericsStore } from "@/store/modules/generics";
import { saleRules } from "@/utils/constants";
import { firstFormError, chargeHint, dueDateInDays, DNI_THRESHOLD, DUE_DAY_SHORTCUTS } from "@/utils/creditCustomer";
import {
  buildCustomerRule,
  canCharge,
  changeStatus,
  conditionPatch,
  expirationRule,
  quickCashOptions as buildQuickCashOptions,
} from "@/utils/checkout";
import "@/style/billing-panel-size.css";
import { cloneDeep, isDecimal } from "@/utils";
import { useDialog, useMessage } from "naive-ui";
import format from "date-fns/format";
import parse from "date-fns/parse";
import startOfDay from "date-fns/startOfDay";
import { useBusinessStore } from "@/store/modules/business";
import VoucherPrint from "@/hooks/PrintsTemplates/Voucher/Voucher.js";
import { createSale, getSaleNumber, retrieveSale, sendSale } from "@/api/modules/sales";
import { useSaleTotals } from "@/composables/useSaleTotals";
import { useFreeSaleAuthorization } from "@/composables/useFreeSaleAuthorization";
import { round2 } from "@/utils/money";
import FreeAuthModal from "@/components/FreeOperation/FreeAuthModal.vue";
import { isFreeAffectation, isTaxedFreeAffectation, calculateTaxedFreeAmounts } from "@/utils/freeOperations";
import { resolveIgvRate } from "@/utils/igv";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const handlePaymentDone = () => {
  const isWaiter = userStore.user?.role === 'MOZO' || route.matched.some(r => r.name === 'WaiterMode');
  router.push({ name: isWaiter ? 'WHome' : 'TableHome' });
};
const tableStore = useTableStore();
const orderStore = useOrderStore();
const saleStore = useSaleStore();

// Pantalla de cobro: no se actualiza Flizzy hasta terminarlo o salir, y el recordatorio no aparece encima (HU-FLZ-ACT-006).
useUpdateBlocker(() => true);
useSensitiveScreen();
const settingsStore = useSettingsStore();
const genericsStore = useGenericsStore();
const businessStore = useBusinessStore();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const saleForm = ref();
const ticketPreview = ref(settingsStore.businessSettings?.sale?.show_preview ?? true);
const showObservations = ref(false);
const addressesOptions = ref([]);
const isMultiple = ref(false);
const showPayments = ref(false);
const separatePayments = ref({});
const showSeparateModal = ref(false);
const whatsappNumber = ref("");
const showPdf = ref(false);
const previewDrawer = ref(null);
const pdfData = ref(null);
const selectedCustomer = ref(null);
const isManualGivenAmount = ref(false);
const previousTotalAmount = ref(0);

const defaultInvoiceType = settingsStore.businessSettings.sale?.enable_invoices
  ? settingsStore.businessSettings.sale.default_invoice : 80;

const defaultSerieId = saleStore.getFirstOption(defaultInvoiceType);

const billingLayoutPosition = computed(() => {
  return settingsStore.businessSettings?.sale?.billing_layout_position || 'checkout_left';
});

// Tamaño del panel de cobranza: small (predeterminado) | medium | large
const billingPanelSize = computed(() => {
  const size = settingsStore.businessSettings?.sale?.billing_panel_size;
  return ['medium', 'large'].includes(size) ? size : 'small';
});

const sale = ref({
  serie: defaultSerieId,
  number: "",
  date_sale: format(new Date(Date.now()), "dd/MM/yyyy HH:mm:ss"),
  count: 0,
  amount: "0.00",
  given_amount: Number(0).toFixed(2),
  invoice_type: defaultInvoiceType,
  payment_method: 1,
  payment_condition: 1,
  expiration_sale: null,
  customer_name: "",
  customer: null,
  address: null,
  discount: "0.00",
  icbper: 0,
  other_charges: "0.00",
  observations: "",
  by_consumption: false,
  sale_details: [],
  ask_for: "",
  payments: null,
  do_update: true,
  is_change: true,
  taxed_amount: 0,
  exempt_amount: 0,
  free_amount: 0,
  igv_amount: 0,
  total_igv: "0.00",
});

const { taxBreakdown, hasItems } = useSaleTotals();

// FLZ-GRA-05 / D1: si la venta incluye cortesías o consumo interno, se pide una
// autorización (propia o de supervisor) antes de emitir. El backend la vuelve a validar.
const {
  show: showFreeAuthModal,
  ensure: ensureFreeAuthorization,
  onAuthorized: onFreeAuthorized,
  onVisibility: onFreeAuthVisibility,
} = useFreeSaleAuthorization({ sale, details: () => saleStore.toSale });

// Asegurar que si el usuario editó las afectaciones en toSale, los totales reactivos reflejen exactamente toSale
const totalsFromToSale = computed(() => {
  const toSale = saleStore.toSale || [];
  const menuSets = saleStore.salePayload?.sale_product_sets || [];

  const taxed = toSale
    .filter((d) => Number(d.product_affectation) === 10)
    .reduce((acc, d) => acc + (Number(d.price_sale || 0) - Number(d.igv_tax || 0)) * Number(d.quantity || 0), 0);

  const exemptProducts = toSale
    .filter((d) => Number(d.product_affectation) === 20)
    .reduce((acc, d) => acc + Number(d.price_sale || 0) * Number(d.quantity || 0), 0);

  const menuSum = menuSets.reduce(
    (acc, m) => acc + Number(m.price || 0) * Number(m.quantity || 0),
    0
  );

  const free = toSale
    .filter((d) => isFreeAffectation(d.product_affectation))
    .reduce((acc, d) => {
      const qty = Number(d.quantity || 0);
      if (isTaxedFreeAffectation(d.product_affectation)) {
        const base = d.price_base != null ? Number(d.price_base) : calculateTaxedFreeAmounts(d.price_sale, resolveIgvRate(settingsStore.businessSettings?.sale)).priceBase;
        return acc + base * qty;
      }
      return acc + Number(d.price_sale || 0) * qty;
    }, 0);

  const free_igv = toSale
    .filter((d) => isTaxedFreeAffectation(d.product_affectation))
    .reduce((acc, d) => {
      const qty = Number(d.quantity || 0);
      const igv = d.igv_tax != null ? Number(d.igv_tax) : calculateTaxedFreeAmounts(d.price_sale, resolveIgvRate(settingsStore.businessSettings?.sale)).igvTax;
      return acc + igv * qty;
    }, 0);

  // Solo IGV cobrado de productos gravados (10)
  const igv = toSale
    .filter((d) => Number(d.product_affectation) === 10)
    .reduce((acc, d) => acc + Number(d.igv_tax || 0) * Number(d.quantity || 0), 0);

  return {
    taxed: round2(taxed),
    exempt: round2(exemptProducts + menuSum),
    free: round2(free),
    free_igv: round2(free_igv),
    igv: round2(igv),
  };
});

const totalGRV = computed(() => totalsFromToSale.value.taxed);
const totalEXN = computed(() => totalsFromToSale.value.exempt);
const totalGRT = computed(() => totalsFromToSale.value.free);
const totalIGV = computed(() => totalsFromToSale.value.igv);
const totalDSCT = computed(() => saleStore.toSale.some((d) => Number(d.discount) > 0)
  ? saleStore.toSale.reduce((acc, cur) => acc + Number(cur.discount), 0)
  : parseFloat(sale.value.discount || 0)
);

const subTotal = computed(() => round2(totalGRV.value + totalEXN.value + totalIGV.value));

const total = computed(() => {
  let cal = parseFloat(
    subTotal.value - parseFloat(totalDSCT.value) + icbper.value + parseFloat(sale.value.other_charges || 0)
  );
  if (sale.value.delivery_info) {
    cal += parseFloat(sale.value.delivery_info.amount || 0);
  }
  return Math.max(0, cal).toFixed(2);
});

const icbper = computed(() => taxBreakdown.value.icbper);

const otherCharges = computed(() => {
  const parsed = parseFloat(sale.value.other_charges);
  return Number.isFinite(parsed) ? parsed : 0;
});

const discountBaseAmount = computed(
  () => subTotal.value + icbper.value + otherCharges.value
);

const discountInputMax = computed(() => {
  if (discountBaseAmount.value <= 0) {
    return 0;
  }
  const capped = discountBaseAmount.value - 0.01;
  return Math.max(Math.round(capped * 100) / 100, 0);
});

const discountValidationThreshold = computed(
  () => Math.round(discountBaseAmount.value * 100) / 100
);

const changing = computed(() => {
  const given = Number(sale.value.given_amount) || 0;
  const tot = Number(total.value) || 0;
  return given > tot ? (given - tot).toFixed(2) : "0.00";
});

const paymentTotalsItems = computed(() => {
  const hasItemDiscount = saleStore.toSale.some(d => Number(d.discount) > 0);
  const currentOtherCharges = Number(sale.value.other_charges) || 0;
  const currentDiscount = Number(totalDSCT.value) || 0;

  return [
    { label: "SUBTOTAL", value: subTotal.value, editable: false },
    { label: "OP. GRAVADAS", value: totalGRV.value, editable: false },
    { label: "OP. EXONERADAS", value: totalEXN.value, editable: false, alwaysShow: false },
    { label: "OP. GRATUITAS", value: totalGRT.value, editable: false, alwaysShow: false },
    { label: "IGV", value: totalIGV.value, editable: false },
    { label: "ICBPER", value: icbper.value, editable: false, alwaysShow: false },
    {
      label: "DSCT",
      value: totalDSCT.value,
      editable: Boolean(settingsStore.businessSettings?.sale?.show_discount_label ?? settingsStore.business_settings?.sale?.show_discount_label ?? true),
      field: "discount",
      step: 0.5,
      disabled: hasItemDiscount || currentOtherCharges > 0,
      max: discountInputMax.value
    },
    {
      label: "OTROS CARGOS",
      value: sale.value.other_charges || 0,
      editable: true,
      field: "other_charges",
      step: 0.5,
      disabled: currentDiscount > 0
    }
  ];
});

watch(
  [
    total,
    icbper,
    totalGRV,
    totalEXN,
    totalGRT,
    totalIGV,
    totalDSCT,
    () => saleStore.toSale,
    () => orderStore.orderList.length,
  ],
  () => {
    const productCount = saleStore.toSale.reduce(
      (acc, curVal) => acc + curVal.quantity,
      0
    );
    Object.assign(sale.value, {
      count: productCount,
      amount: total.value,
      icbper: icbper.value,
      taxed_amount: totalGRV.value,
      exempt_amount: totalEXN.value,
      free_amount: totalGRT.value,
      igv_amount: totalIGV.value,
      total_igv: parseFloat(totalIGV.value || 0).toFixed(2),
    });

    if (sale.value.payment_condition === 1) {
      const currentGiven = Number(sale.value.given_amount) || 0;
      const currentTotal = Number(total.value) || 0;
      const prevTotal = Number(previousTotalAmount.value) || 0;

      // Sincronizar automáticamente si no se ha digitado manualmente un billete mayor,
      // si el monto anterior era exacto (ej. al cambiar un producto a gratuito), o si el recibido es menor al total
      if (
        !isManualGivenAmount.value ||
        Math.abs(currentGiven - prevTotal) < 0.01 ||
        currentGiven < currentTotal ||
        currentGiven === 0
      ) {
        sale.value.given_amount = currentTotal > 0 ? total.value : parseFloat(0).toFixed(2);
        if (currentGiven < currentTotal) {
          isManualGivenAmount.value = false;
        }
      }
      previousTotalAmount.value = currentTotal;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => sale.value.payment_condition,
  (condition) => {
    if (Number(condition) !== 2) {
      sale.value.expiration_sale = null;
    }
  }
);

watch(
  () => sale.value.payment_method,
  (newMethod) => {
    // En crédito el pago recibido es 0 (o lo entregado a cuenta): igualarlo al total bloquearía el cobro
    if (Number(sale.value.payment_condition) === 1 && Number(newMethod) !== 1) {
      isManualGivenAmount.value = false;
      sale.value.given_amount = total.value;
    }
  }
);

const expirationMinDate = computed(() => {
  const saleDate = sale.value.date_sale;
  if (!saleDate) {
    return null;
  }
  try {
    const parsedDate = parse(saleDate, "dd/MM/yyyy HH:mm:ss", new Date());
    return startOfDay(parsedDate).getTime();
  } catch {
    return null;
  }
});

const isExpirationDateDisabled = (ts) => {
  const limit = expirationMinDate.value;
  if (limit === null) {
    return false;
  }
  return ts <= limit;
};

const isCredit = computed(() => Number(sale.value.payment_condition) === 2);

const formRules = computed(() => {
  const rules = {
    customer: {
      ...saleRules.customer,
      ...buildCustomerRule({
        invoiceType: sale.value.invoice_type,
        isCredit: isCredit.value,
        amount: total.value,
        customer: selectedCustomer.value,
      }),
      trigger: ["blur", "change"],
    },
  };
  const expiration = expirationRule(isCredit.value);
  if (expiration) {
    rules.expiration_sale = expiration;
  }
  return rules;
});

const changeCondition = (v) => {
  isManualGivenAmount.value = false;
  const patch = conditionPatch({ condition: v, total: total.value, expiration: sale.value.expiration_sale });
  sale.value.given_amount = patch.given_amount;
  sale.value.expiration_sale = patch.expiration_sale;
  if (patch.clearMultiple) {
    // El pago múltiple solo existe en contado; si queda activo el botón abriría el modal en crédito
    isMultiple.value = false;
    sale.value.payments = null;
  }
};

// Motivo por el que aún no se puede cobrar, para mostrarlo bajo el botón
const chargeHintText = computed(() =>
  chargeHint({
    hasItems: hasItems.value,
    isCredit: isCredit.value,
    given: sale.value.given_amount,
    amount: sale.value.amount,
    invoiceType: sale.value.invoice_type,
    customerId: sale.value.customer,
    customer: selectedCustomer.value,
    expiration: sale.value.expiration_sale,
  })
);

const customerHint = computed(() => {
  const type = Number(sale.value.invoice_type);
  if (isCredit.value) {
    return type === 1 ? "RUC obligatorio (Factura a crédito)" : "DNI o RUC obligatorio (Crédito)";
  }
  if (type === 1) return "RUC obligatorio (Factura)";
  if (type === 3) {
    return Number(total.value) >= DNI_THRESHOLD ? "DNI o RUC obligatorio (Boleta desde S/ 700)" : "DNI o Varios (Boleta)";
  }
  return "Opcional (Nota Venta)";
});

const changeSerie = (v) => {
  if (v === 1) {
    sale.value.customer_name = "";
    sale.value.customer = null;
    sale.value.address = null;
    selectedCustomer.value = null;
  }
  const newSerie = saleStore.getFirstOption(v);
  sale.value.serie = newSerie;
};

const handleSerieUpdate = (newSerie) => {
  if (!newSerie) {
    return;
  }
  sale.value.serie = newSerie;
};

const handleSerieChanged = () => {
  obtainSaleNumber();
};

// Handlers para PaymentTotals
const handleValueChange = ({ field, value }) => {
  if (field === 'discount') {
    const dVal = parseFloat(value) || 0;
    sale.value.discount = dVal;
    if (dVal > 0) {
      sale.value.other_charges = "0.00";
    }
  } else if (field === 'other_charges') {
    const cVal = parseFloat(value) || 0;
    sale.value.other_charges = cVal;
    if (cVal > 0) {
      sale.value.discount = 0;
    }
  }
};

const handlePaymentChange = (value) => {
  sale.value.given_amount = parseFloat(value) || 0;
};

const currentTableName = computed(() => tableStore.getTableByID(route.params.table)?.description || 'Mesa');

// Pestaña activa en celular: 'pay' (cobro) o 'items' (lista de productos)
const mobilePanel = ref('pay');

const totalProductCount = computed(() => {
  const detailsCount = (saleStore.toSale || []).reduce((acc, d) => acc + Number(d.quantity || 0), 0);
  const menuSetsCount = (saleStore.salePayload?.sale_product_sets || []).reduce((acc, m) => acc + Number(m.quantity || 0), 0);
  return detailsCount + menuSetsCount;
});

const navigateBackToTakeOrder = () => {
  const dest = route.matched.some(r => r.name === 'WaiterMode') ? 'WProductCategories' : 'ProductCategories';
  router.push({ name: dest, params: { table: route.params.table } });
};

const hasItemDiscount = computed(() => saleStore.toSale.some(d => Number(d.discount) > 0));

const canEditDiscount = computed(() => Boolean(settingsStore.businessSettings?.sale?.show_discount_label ?? settingsStore.business_settings?.sale?.show_discount_label ?? true));

const handleDiscountChange = (val) => {
  handleValueChange({ field: 'discount', value: val });
};

const handleChargesChange = (val) => {
  handleValueChange({ field: 'other_charges', value: val });
};

const formatNumber = (val) => {
  const num = parseFloat(val);
  return Number.isFinite(num) ? num.toFixed(2) : "0.00";
};

const handlePaymentGivenInput = (val) => {
  const num = parseFloat(val || 0);
  const tot = Number(total.value) || 0;
  if (Math.abs(num - tot) < 0.01) {
    isManualGivenAmount.value = false;
  } else {
    isManualGivenAmount.value = true;
  }
  sale.value.given_amount = num.toFixed(2);
};

const paymentInputModel = computed({
  get: () => {
    const val = parseFloat(sale.value.given_amount);
    return Number.isFinite(val) ? val : 0;
  },
  set: (val) => {
    handlePaymentGivenInput(val);
  }
});

const paymentStatus = computed(() =>
  changeStatus({ isCredit: isCredit.value, given: sale.value.given_amount, total: total.value })
);
const changeStatusLabel = computed(() => paymentStatus.value.label);
const changeStatusClass = computed(() => paymentStatus.value.cls);
const changeStatusValue = computed(() => paymentStatus.value.value.toFixed(2));

const quickCashOptions = computed(() => buildQuickCashOptions(total.value));

const setQuickCash = (val) => {
  const numVal = Number(val);
  const tot = Number(total.value) || 0;
  if (Math.abs(numVal - tot) < 0.01) {
    isManualGivenAmount.value = false;
  } else {
    isManualGivenAmount.value = true;
  }
  sale.value.given_amount = numVal.toFixed(2);
};

const getMethodIcon = (label = "") => {
  const up = String(label).toUpperCase();
  if (up.includes("EFECTIVO")) return "bi-cash-coin";
  if (up.includes("YAPE") || up.includes("PLIN")) return "ri-send-plane-fill";
  if (up.includes("TARJETA") || up.includes("POS") || up.includes("VISA") || up.includes("MASTERCARD")) return "bi-credit-card-2-front";
  if (up.includes("TRANSFERENCIA") || up.includes("BANCO") || up.includes("BANCAR") || up.includes("DEPOSIT")) return "bi-bank";
  return "md-pointofsale-twotone";
};

const getMethodClass = (label = "") => {
  const up = String(label).toUpperCase();
  if (up.includes("EFECTIVO")) return "pm-efectivo";
  if (up.includes("YAPE")) return "pm-yape";
  if (up.includes("PLIN")) return "pm-plin";
  if (up.includes("TUNKI")) return "pm-tunki";
  if (up.includes("TARJETA") || up.includes("POS") || up.includes("VISA") || up.includes("MASTERCARD")) return "pm-tarjeta";
  if (up.includes("TRANSFERENCIA") || up.includes("BANCO") || up.includes("BANCAR") || up.includes("DEPOSIT")) return "pm-transfer";
  return "pm-default";
};

const performCreateSale = async () => {
  saleForm.value.validate(async (errors) => {
    if (errors) {
      message.warning(firstFormError(errors));
      return;
    }

    if (sale.value.invoice_type === 1) {
      const customerId = typeof sale.value.customer === 'object' ? sale.value.customer?.id : sale.value.customer;
      if (!customerId || customerId === 1) {
        message.warning("Para emitir Factura Electrónica es obligatorio seleccionar un cliente con RUC (11 dígitos).");
        return;
      }
      if (selectedCustomer.value) {
        const docType = String(selectedCustomer.value.doc_type || "");
        const docNum = String(selectedCustomer.value.doc_num || "").trim();
        if (docType !== "6" || docNum.length !== 11 || !/^\d{11}$/.test(docNum)) {
          message.warning("El cliente seleccionado no cuenta con un RUC válido (11 dígitos numéricos).");
          return;
        }
      }
    }

    const currentDiscount = Math.round((parseFloat(totalDSCT.value) || 0) * 100) / 100;
    const maxAllowedDiscount = discountValidationThreshold.value;
    if (maxAllowedDiscount > 0 && currentDiscount >= maxAllowedDiscount) {
      message.warning("El descuento no puede ser 100%. Debe cambiar a operacion gratuita.");
      return;
    }

    if (!(await ensureFreeAuthorization())) return;

    dialog.success({
      closable: false,
      title: "Venta",
      content: "Realizar venta?",
      positiveText: "Sí",
      onPositiveClick: async () => {
        loading.value = true;
        sale.value.taxed_amount = totalGRV.value;
        sale.value.exempt_amount = totalEXN.value;
        sale.value.free_amount = totalGRT.value;
        sale.value.igv_amount = totalIGV.value;
        sale.value.amount = total.value;
        sale.value.order = orderStore.orderId;
        sale.value.sale_details = saleStore.toSale.map(detail => ({
          ...detail,
          igv_tax: Number(detail.igv_tax || 0).toFixed(2),
          price_base: Number(detail.price_base || 0).toFixed(2)
        }));
        // Use buildSalePayload to get both arrays
        const payload = saleStore.buildSalePayload();
        sale.value.sale_product_sets = payload.sale_product_sets;
        sale.value.discount = totalDSCT.value;

        // Asegurar que si no es pago múltiple o payments está vacío, se envíe el payment_method seleccionado
        if (!isMultiple.value || !sale.value.payments || !sale.value.payments.length) {
          sale.value.payments = [
            { payment_method: sale.value.payment_method, amount: String(sale.value.amount) }
          ];
        }

        try {
          const response = await createSale(sale.value);
          if (response.status === 201) {
            const res = await retrieveSale(response.data?.id);
            pdfData.value = res.data;
            pdfData.value.original_sale_details = [
              ...sale.value.sale_details, 
              ...(sale.value.sale_product_sets || [])
            ];
            // En crédito los pagos del formulario son solo el total por defecto, no dinero cobrado:
            // se usan los pagos reales que devuelve el backend
            if (!isCredit.value && sale.value.payments?.length) {
              pdfData.value.payments = normalizePaymentsForTicket(sale.value.payments);
            }

            showPdf.value = true;
            if (settingsStore.business_settings.printer.print_html) {
              if (!ticketPreview.value) {
                setTimeout(() => previewDrawer.value.generate(), 250);
              }
            } else {
              await VoucherPrint({
                data: res.data,
                businessStore,
                saleStore,
                changing: changing.value,
                show: true
              });
            }

            if (settingsStore.businessSettings.sale.auto_send && String(sale.value.invoice_type) !== "80") {
              try {
                const sendResponse = await sendSale(response.data.id);
                if (sendResponse.status === 200) {
                  if (sendResponse.data?.warning_message) {
                    message.warning(sendResponse.data.warning_message, { duration: 10000 });
                  } else {
                    message.success("Enviado!");
                  }
                }
              } catch (error) {
                console.error(error);
              }
            }
            message.success("Venta realizada correctamente!");
          }
        } catch (error) {
          console.error(error);
          // Si falló la venta (p. ej. credencial de gratuita inválida), se limpia la
          // autorización para poder reintentar con otra credencial.
          // El mensaje lo muestra el interceptor global (createSale no usa skipGlobalError);
          // repetirlo aquí duplicaba el aviso.
          sale.value.free_authorization = null;
        } finally {
          loading.value = false;
        }
      }
    });
  }).catch(() => {});
};

const obtainSaleNumber = async () => {
  if (!sale.value.serie) {
    return;
  }
  loading.value = true;
  try {
    const response = await getSaleNumber(sale.value.serie);
    if (response.status === 200) {
      const newNumber = Number(response.data.number) + 1;
      sale.value.number = newNumber;
    }
  } catch (error) {
    console.log(error);
  } finally {
    loading.value = false;
  }
};

const createAddressesOptions = (customer) => {
  whatsappNumber.value = customer?.phone || "";
  if (customer) {
    addressesOptions.value = customer.addresses.map(address => ({
      value: address.id,
      label: `${address.ubigeo} - ${address.description}`,
    }));
    if (addressesOptions.value.length) {
      sale.value.address = addressesOptions.value[0].value;
    }
  }
};

const handleCustomerSelected = (customer) => {
  selectedCustomer.value = customer;
  createAddressesOptions(customer);
};

const handleCustomerCleared = () => {
  selectedCustomer.value = null;
  sale.value.address = null;
  whatsappNumber.value = '';
  addressesOptions.value = [];
};

const createPayment = () => {
  const currentTotal = sale.value.payments ? sale.value.payments.reduce((acc, val) => acc + (parseFloat(val.amount) || 0), 0) : 0;
  const remaining = Math.max(0, Math.round((parseFloat(sale.value.amount) - currentTotal) * 100) / 100);
  // n-input-number requiere number (no string) para mostrar el valor
  return { payment_method: null, amount: remaining };
};

const doMultiplePayment = () => {
  sale.value.payments = [{ payment_method: sale.value.payment_method, amount: Number(sale.value.amount) || 0 }];
  showPayments.value = true;
};

const filteredMethods = computed(() => saleStore.getPaymentMethodsOptions.map(option => ({
  ...option,
  disabled: sale.value.payments?.some(pay => pay.payment_method === option.value) || false,
})));

const normalizePaymentAmount = (value) => {
  const amount = parseFloat(value);
  return Number.isFinite(amount) ? amount : 0;
};

const evalPayments = computed(() => {
  if (!sale.value.payments?.length) return true;
  const totalAmount = Number(sale.value.amount);
  const totalPayments = sale.value.payments.reduce((acc, payment) => {
    const amount = normalizePaymentAmount(payment.amount);
    return Math.round((acc + amount) * 100) / 100;
  }, 0);
  return totalPayments !== totalAmount;
});

const currentPaymentsAmount = computed(() => {
  if (!sale.value.payments) return "0.00";
  const sum = sale.value.payments.reduce((acc, val) => acc + normalizePaymentAmount(val.amount), 0);
  return Number.isFinite(sum) ? sum.toFixed(2) : "0.00";
});

const normalizePaymentsForTicket = (payments = []) =>
  payments.map(payment => ({
    payment_method: saleStore.getPaymentMethodDescription(payment.payment_method) || payment.payment_method,
    description: saleStore.getPaymentMethodDescription(payment.payment_method) || payment.payment_method,
    amount: normalizePaymentAmount(payment.amount),
  }));

const openSeparatePaymentsModal = async () => {
  if (!(await ensureFreeAuthorization())) return;
  separatePayments.value = cloneDeep(sale.value);
  separatePayments.value.order = cloneDeep(orderStore.orderId);
  separatePayments.value.sale_details = cloneDeep(saleStore.toSale);
  const payload = saleStore.buildSalePayload();
  separatePayments.value.product_sets = cloneDeep(payload.sale_product_sets);
  separatePayments.value.sale_details.forEach(detail => detail.max = detail.quantity);
  if (separatePayments.value.product_sets) {
    separatePayments.value.product_sets.forEach(set => set.max = set.quantity);
  }
  showSeparateModal.value = true;
};

watch(() => sale.value.serie, (newSerie, oldSerie) => {
  if (newSerie && newSerie !== oldSerie) {
    obtainSaleNumber();
  }
});

// Watcher para cuando el store se hidrate y tengamos series disponibles
watch(() => saleStore.series, (newSeries) => {
  if (newSeries.length > 0 && !sale.value.serie) {
    const defaultInvoiceType = settingsStore.businessSettings.sale?.enable_invoices
      ? settingsStore.businessSettings.sale.default_invoice : 80;
    const newSerie = saleStore.getFirstOption(defaultInvoiceType);
    if (newSerie) {
      sale.value.serie = newSerie;
    }
  }
}, { immediate: true });

onMounted(async () => {
  if (sale.value.serie) {
    await obtainSaleNumber();
  }
});

//     return {
//       userStore, saleStore, orderStore, settingsStore, sale,
//       loading, saleForm, formRules, handleCustomerSelected, handleCustomerCleared,
//       changing, subTotal, changeCondition, changeSerie, handleSerieUpdate, handleSerieChanged,
//       showObservations, performCreateSale,
//       addressesOptions, createAddressesOptions, genericsStore,
//       icbper, isMultiple, showPayments, createPayment, doMultiplePayment, filteredMethods,
//       evalPayments, currentPaymentsAmount, openSeparatePaymentsModal,
//       closeSeparatePaymentsModal: () => { }, successSeparatePaymentsModal: obtainSaleNumber,
//       separatePayments, showSeparateModal, totalIGV, totalGRV,
//       totalEXN, totalGRT, totalDSCT, whatsappNumber, ticketPreview, previewDrawer, showPdf,
//       pdfData, paymentTotalsItems, handleValueChange, handlePaymentChange, isCredit, isExpirationDateDisabled,
//     };
//   },
// });
</script>

<style scoped>
.pos-billing-wrapper {
  height: 100%;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

:deep(.n-spin-container),
:deep(.n-spin-content) {
  height: 100% !important;
  display: flex;
  flex-direction: column;
}

.pos-billing-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(380px, 1fr);
  gap: 14px;
  height: 100%;
  min-height: 0;
  align-items: stretch;
}

@media (min-width: 1440px) {
  .pos-billing-grid {
    grid-template-columns: minmax(0, 1.65fr) minmax(400px, 1fr);
  }
}

/* Modo Predeterminado: Lista a la derecha y Panel de cobro a la izquierda */
.pos-billing-grid.layout-checkout-left {
  grid-template-columns: minmax(380px, 1fr) minmax(0, 1.55fr);
}

@media (min-width: 1440px) {
  .pos-billing-grid.layout-checkout-left {
    grid-template-columns: minmax(400px, 1fr) minmax(0, 1.65fr);
  }
}

.pos-billing-grid.layout-checkout-left .pos-checkout-panel {
  order: 1;
}

.pos-billing-grid.layout-checkout-left .pos-account-panel {
  order: 2;
}

/* Modo Alternativo: Panel a la derecha y Lista a la izquierda */
.pos-billing-grid.layout-checkout-right {
  grid-template-columns: minmax(0, 1.55fr) minmax(380px, 1fr);
}

@media (min-width: 1440px) {
  .pos-billing-grid.layout-checkout-right {
    grid-template-columns: minmax(0, 1.65fr) minmax(400px, 1fr);
  }
}

.pos-billing-grid.layout-checkout-right .pos-account-panel {
  order: 1;
}

.pos-billing-grid.layout-checkout-right .pos-checkout-panel {
  order: 2;
}

.pos-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.05), 0 2px 6px -1px rgba(15, 23, 42, 0.02);
  overflow: hidden;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
}

/* Columna Izquierda: Cuenta */
.pos-account-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 18px;
  border-bottom: 1px solid #f1f5f9;
  background: #fafbfc;
}

.panel-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-badge {
  font-size: 16px;
  font-weight: 800;
  color: #0f172a;
}

.item-count-tag {
  font-weight: 600;
  font-size: 12.5px;
}

.products-scroll-viewport {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f8fafc;
}

.products-scroll-viewport::-webkit-scrollbar {
  width: 6px;
}

.products-scroll-viewport::-webkit-scrollbar-track {
  background: #f8fafc;
}

.products-scroll-viewport::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

:deep(.product-details-table) {
  font-size: 13.5px;
}

:deep(.product-details-table th) {
  position: sticky;
  top: 0;
  background: #f8fafc !important;
  z-index: 5;
  font-weight: 700;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  border-bottom: 1px solid #e2e8f0 !important;
  padding: 10px 10px !important;
}

:deep(.product-details-table td) {
  padding: 9px 10px !important;
  font-size: 13.5px;
  border-bottom: 1px solid #f1f5f9;
  line-height: 1.35;
}

:deep(.product-details-table tr:hover td) {
  background-color: #fff7ed !important;
}

:deep(.product-details-table .custom-input) {
  font-size: 13.5px !important;
  padding: 3px 6px !important;
  color: #1e293b;
}

:deep(.product-details-table .product-name-input) {
  font-size: 14px !important;
  font-weight: 700 !important;
  color: #0f172a !important;
}

:deep(.product-details-table .col-qty) {
  font-size: 14.5px !important;
  font-weight: 800 !important;
  color: #0f172a !important;
}

:deep(.product-details-table .col-total) {
  font-size: 14px !important;
  font-weight: 800 !important;
  color: #0f172a !important;
}

:deep(.product-details-table .n-tag) {
  height: 22px !important;
  line-height: 20px !important;
  padding: 0 8px !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  border-radius: 6px !important;
}

.panel-footer {
  flex-shrink: 0;
  padding: 10px 16px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

.account-summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13.5px;
}

.account-subtotal-label {
  color: #1e293b;
  font-size: 14px;
}

.account-subtotal-label b {
  font-size: 15px;
  color: #0f172a;
}

.pos-checkout-panel {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 12px 28px 12px;
  gap: 6px;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f8fafc;
}

.pos-checkout-panel::-webkit-scrollbar {
  width: 5px;
}
.pos-checkout-panel::-webkit-scrollbar-track {
  background: #f8fafc;
  border-radius: 4px;
}
.pos-checkout-panel::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}
.pos-checkout-panel::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.checkout-submit-wrapper {
  margin-top: 2px;
  padding-bottom: 12px;
  flex-shrink: 0;
}

.checkout-header-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 6px;
  border-bottom: 1px solid #f1f5f9;
}

.checkout-header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.checkout-title {
  font-size: 13px;
  font-weight: 700;
  color: #334155;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.doc-selectors-row {
  display: flex;
  width: 100%;
  background: #f1f5f9;
  padding: 3px;
  border-radius: 9px;
}

.doc-type-group {
  display: flex;
  width: 100%;
}

.doc-selectors-row :deep(.n-radio-group) {
  display: flex;
  width: 100%;
  background: transparent;
  gap: 3px;
}

.doc-selectors-row :deep(.n-radio-button) {
  display: flex !important;
  align-items: center;
  justify-content: center;
  height: auto !important;
  min-height: 32px;
  line-height: 1.2 !important;
  flex: 1;
  text-align: center;
  border: none !important;
  background: transparent !important;
  border-radius: 7px !important;
  font-size: 11px;
  font-weight: 700;
  color: #64748b !important;
  padding: 4px 6px;
  box-shadow: none !important;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.doc-selectors-row :deep(.n-radio-button .n-radio__label),
.payment-condition-toggle :deep(.n-radio-button .n-radio__label) {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 !important;
  line-height: 1.2;
}

.doc-selectors-row :deep(.n-radio-button::before) {
  display: none !important;
}

.doc-selectors-row :deep(.n-radio-button.n-radio-button--checked) {
  background: #ffffff !important;
  color: #0f172a !important;
  font-weight: 800 !important;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04) !important;
}

.payment-condition-toggle :deep(.n-radio-group) {
  background: #f1f5f9;
  padding: 2px;
  border-radius: 8px;
  display: flex;
}

.payment-condition-toggle :deep(.n-radio-button) {
  display: flex !important;
  align-items: center;
  justify-content: center;
  height: auto !important;
  min-height: 26px;
  line-height: 1.2 !important;
  border: none !important;
  background: transparent !important;
  border-radius: 6px !important;
  font-size: 11px;
  font-weight: 700;
  color: #64748b !important;
  padding: 2px 8px;
  box-shadow: none !important;
}

.payment-condition-toggle :deep(.n-radio-button::before) {
  display: none !important;
}

.payment-condition-toggle :deep(.n-radio-button.n-radio-button--checked) {
  background: #ffffff !important;
  color: #ea580c !important;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08) !important;
}

.checkout-client-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 6px 10px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}

.checkout-client-box :deep(.n-input) {
  --n-border-hover: #fdba74 !important;
  --n-border-focus: #ff6b00 !important;
  --n-box-shadow-focus: 0 0 0 2px rgba(255, 107, 0, 0.2) !important;
  border-radius: 7px;
}

.checkout-client-box :deep(.n-button--info-type) {
  background: #ff6b00 !important;
  border-color: #ff6b00 !important;
  color: #ffffff !important;
}

.checkout-client-box :deep(.n-button--info-type:hover) {
  background: #ea580c !important;
  border-color: #ea580c !important;
}

.doc-options-row {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-top: 5px;
  padding: 0 4px;
}

.consumption-label {
  font-size: 11px;
  font-weight: 600;
  color: #475569;
}

.client-observations-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 5px;
}

.financial-breakdown {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 6px 10px;
  font-size: 11.5px;
}

.financial-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5px 0;
  color: #64748b;
}

.fin-val {
  font-weight: 600;
  color: #1e293b;
  font-variant-numeric: tabular-nums;
}

.financial-modifiers-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid #e2e8f0;
}

.mod-item {
  background: #ffffff;
  border: 1.5px solid #cbd5e1;
  border-radius: 8px;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  transition: all 0.15s ease;
}

.mod-item:hover {
  border-color: #ff6b00;
}

.mod-label {
  font-size: 10.5px;
  font-weight: 800;
  color: #334155;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  gap: 4px;
}

.mod-item :deep(.n-input) {
  background: #f8fafc !important;
  font-weight: 700;
  font-size: 12px;
  border-radius: 6px;
}

.mod-item :deep(.n-input__prefix) {
  font-weight: 700;
  color: #64748b;
}

.mod-item :deep(.n-input-number-button) {
  background: #e2e8f0 !important;
  color: #0f172a !important;
  font-weight: 900 !important;
  border-radius: 4px;
}

.mod-item :deep(.n-input-number-button:hover) {
  background: #ff6b00 !important;
  color: #ffffff !important;
}

/* Card de Métodos de Pago */
.payment-methods-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 8px 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

.payment-field-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  margin-bottom: 6px;
  display: block;
}

.payment-methods-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.client-header-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.client-label {
  font-size: 11.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #475569;
}

.client-type-hint {
  font-size: 10.5px;
  font-weight: 600;
  color: #ea580c;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  padding: 1px 7px;
  border-radius: 6px;
}

.pm-tile {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 7px;
  padding: 6px 8px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.18s cubic-bezier(0.4, 0, 0.2, 1);
  min-height: 42px;
  outline: none;
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
}

.pm-tile:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
  transform: translateY(-1px);
}

.pm-tile .pm-brand-icon {
  flex-shrink: 0;
}

.pm-tile .pm-name {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #334155;
}

/* EFECTIVO */
.pm-efectivo.pm-tile-active {
  background: #f0fdf4 !important;
  border: 1.5px solid #16a34a !important;
  box-shadow: 0 2px 6px rgba(22, 163, 74, 0.15) !important;
}
.pm-efectivo.pm-tile-active .pm-name { color: #15803d !important; font-weight: 800; }

/* YAPE */
.pm-yape.pm-tile-active {
  background: #faf5ff !important;
  border: 1.5px solid #9333ea !important;
  box-shadow: 0 2px 6px rgba(147, 51, 234, 0.15) !important;
}
.pm-yape.pm-tile-active .pm-name { color: #7e22ce !important; font-weight: 800; }

/* PLIN */
.pm-plin.pm-tile-active {
  background: #f0fdfa !important;
  border: 1.5px solid #06b6d4 !important;
  box-shadow: 0 2px 6px rgba(6, 182, 212, 0.15) !important;
}
.pm-plin.pm-tile-active .pm-name { color: #0e7490 !important; font-weight: 800; }

/* TARJETA */
.pm-tarjeta.pm-tile-active {
  background: #eff6ff !important;
  border: 1.5px solid #2563eb !important;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.15) !important;
}
.pm-tarjeta.pm-tile-active .pm-name { color: #1d4ed8 !important; font-weight: 800; }

/* TUNKI */
.pm-tunki.pm-tile-active {
  background: #fff7ed !important;
  border: 1.5px solid #ea580c !important;
  box-shadow: 0 2px 6px rgba(234, 88, 12, 0.15) !important;
}
.pm-tunki.pm-tile-active .pm-name { color: #c2410c !important; font-weight: 800; }

/* BANCO / TRANSFERENCIA */
.pm-transfer.pm-tile-active {
  background: #eef2ff !important;
  border: 1.5px solid #4f46e5 !important;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.15) !important;
}
.pm-transfer.pm-tile-active .pm-name { color: #4338ca !important; font-weight: 800; }

/* Banner del TOTAL - Flizzy Signature Card */
.flizzy-total-card {
  background: linear-gradient(135deg, #fff7ed 0%, #ffffff 100%);
  border: 1.5px solid #fed7aa;
  border-left: 5px solid #ff6b00;
  border-radius: 12px;
  padding: 8px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px -2px rgba(255, 107, 0, 0.08);
}

.flizzy-total-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.flizzy-total-badge {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #c2410c;
  text-transform: uppercase;
}

.flizzy-total-sub {
  font-size: 10.5px;
  color: #9a3412;
  font-weight: 500;
  opacity: 0.85;
}

.flizzy-total-price {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.flizzy-currency {
  font-size: 15px;
  font-weight: 700;
  color: #c2410c;
}

.flizzy-digits {
  font-size: 28px;
  font-weight: 900;
  color: #0f172a;
  letter-spacing: -0.5px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

/* Settlement Control Card */
.settlement-control-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

.settlement-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.settlement-field-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 170px;
}

.settlement-label {
  font-size: 11.5px;
  font-weight: 700;
  color: #475569;
  white-space: nowrap;
}

.payment-given-input {
  flex: 1;
}

.payment-given-input :deep(.n-input) {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
  border-radius: 8px;
}

.quick-cash-chips-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.quick-cash-chip {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 700;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s ease;
}

.quick-cash-chip:hover {
  background: #fff7ed;
  border-color: #fdba74;
  color: #c2410c;
}

.exact-chip {
  background: #fff7ed;
  border-color: #fdba74;
  color: #ea580c;
  font-weight: 800;
}

.exact-chip:hover {
  background: #ffedd5;
  border-color: #fb923c;
}

.vuelto-state-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 12px;
  border-radius: 9px;
  border: 1.5px solid transparent;
  transition: all 0.2s ease;
}

.vuelto-label-group {
  display: flex;
  flex-direction: column;
}

.vuelto-title {
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.vuelto-hint {
  font-size: 10px;
  font-weight: 500;
  opacity: 0.85;
}

.vuelto-value {
  font-size: 18px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.status-success {
  background: #f0fdf4;
  border-color: #86efac;
  color: #15803d;
}

.status-neutral {
  background: #f8fafc;
  border-color: #e2e8f0;
  color: #64748b;
}

.status-warning {
  background: #fff7ed;
  border-color: #fed7aa;
  color: #c2410c;
}

.status-credit {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
}

.checkout-footer-options {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  margin-top: auto;
  padding-top: 6px;
}

.checkout-submit-wrapper {
  margin-top: 6px;
}

.checkout-footer-options :deep(.n-checkbox.n-checkbox--checked .n-checkbox-box) {
  background-color: #ff6b00 !important;
  border-color: #ff6b00 !important;
}

.flizzy-text-btn {
  color: #ea580c !important;
  font-weight: 700 !important;
  transition: all 0.15s ease;
  font-size: 11px !important;
}

.flizzy-text-btn:hover {
  color: #c2410c !important;
  text-decoration: underline;
}

.flizzy-add-order-btn {
  background: #fff7ed !important;
  border: 1.5px solid #fdba74 !important;
  color: #ea580c !important;
  font-weight: 800 !important;
  border-radius: 8px !important;
  transition: all 0.15s ease;
}

.flizzy-add-order-btn:hover {
  background: #ffedd5 !important;
  border-color: #fb923c !important;
  color: #c2410c !important;
  transform: translateY(-1px);
}

.checkout-submit-wrapper {
  margin-top: 4px;
  padding-bottom: 6px;
  flex-shrink: 0;
}

.pos-cobrar-btn {
  height: 48px;
  font-size: 15.5px;
  font-weight: 800;
  border-radius: 10px;
  background: linear-gradient(135deg, #ff6b00 0%, #ea580c 100%) !important;
  color: #ffffff !important;
  border: none !important;
  box-shadow: 0 4px 14px rgba(255, 107, 0, 0.35) !important;
  letter-spacing: 0.02em;
  transition: all 0.18s ease;
}

.pos-cobrar-btn:not(:disabled):hover {
  background: linear-gradient(135deg, #ea580c 0%, #c2410c 100%) !important;
  box-shadow: 0 6px 18px rgba(255, 107, 0, 0.45) !important;
  transform: translateY(-1px);
}

/* ==================================================== */
/* MODAL PAGO MÚLTIPLE FLIZZY                           */
/* ==================================================== */
:deep(.flizzy-payment-modal) {
  border-radius: 16px !important;
  box-shadow: 0 10px 30px -5px rgba(15, 23, 42, 0.15), 0 4px 12px rgba(15, 23, 42, 0.08) !important;
}
:deep(.flizzy-payment-modal .n-card-header) {
  padding: 16px 20px 12px !important;
  border-bottom: 1px solid #f1f5f9;
}
:deep(.flizzy-payment-modal .n-card-header__main) {
  font-size: 16px !important;
  font-weight: 800 !important;
  color: #0f172a !important;
}
:deep(.flizzy-payment-modal .n-card__content) {
  padding: 16px 20px !important;
}
:deep(.flizzy-payment-modal .n-card__action) {
  padding: 12px 20px !important;
  background: #f8fafc;
  border-top: 1px solid #f1f5f9;
  border-radius: 0 0 16px 16px;
}
.multi-pay-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 16px;
}
.multi-pay-metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1.5px solid transparent;
}
.multi-pay-metric .metric-label {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 2px;
}
.multi-pay-metric .metric-value {
  font-size: 15px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.total-metric { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.total-metric .metric-label { color: #64748b; }
.assigned-metric { background: #f0fdf4; border-color: #86efac; color: #15803d; }
.assigned-metric .metric-label { color: #16a34a; }
.lacking-metric { background: #fff7ed; border-color: #fed7aa; color: #c2410c; }
.lacking-metric .metric-label { color: #ea580c; }
.exact-metric { background: #ecfdf5; border-color: #a7f3d0; color: #047857; }
.exact-metric .metric-label { color: #059669; }
.multi-pay-section-title {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
  margin-bottom: 8px;
  display: block;
}
.multi-pay-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.multi-pay-select { flex: 1.2; }
.multi-pay-amount { flex: 1; }
.multi-pay-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
}
.multi-pay-cancel-btn {
  font-weight: 700;
  border-radius: 9px;
  color: #64748b;
}
.multi-pay-confirm-btn {
  height: 42px !important;
  font-size: 14px !important;
  padding: 0 20px !important;
}

/* Solo celular: evita que títulos y serie se partan letra por letra */
@media (max-width: 768px) {
  .panel-header {
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
  }

  .panel-header-left {
    flex-wrap: wrap;
  }

  .table-badge {
    font-size: 15px;
    white-space: nowrap;
  }

  .checkout-header-top {
    flex-wrap: wrap;
    gap: 6px;
  }

  .checkout-title {
    white-space: nowrap;
  }

  .checkout-header-top :deep(.n-text) {
    white-space: nowrap;
    font-size: 16px !important;
  }

  /* La lista de productos se colapsaba a 0 de alto (flex: 1 1 0 dentro de un panel de alto automático) */
  .products-scroll-viewport {
    flex: 0 0 auto;
  }

  /* Métodos de pago: 2 por fila y sin salirse de la tarjeta */
  .payment-methods-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .pm-tile {
    min-width: 0;
  }

  .pm-tile .pm-name {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  /* Tabla de productos compacta (se ven precio y total sin deslizar de lado) */
  :deep(.product-details-table th) {
    padding: 8px 4px !important;
    font-size: 10px;
    letter-spacing: 0;
    white-space: normal;
    line-height: 1.15;
  }

  :deep(.product-details-table td) {
    padding: 7px 4px !important;
    font-size: 12.5px;
  }

  :deep(.product-details-table .custom-input) {
    font-size: 12.5px !important;
    padding: 3px 2px !important;
  }

  :deep(.product-details-table .product-name-input) {
    font-size: 12.5px !important;
  }

  :deep(.product-details-table .col-qty) {
    font-size: 13px !important;
  }

  :deep(.product-details-table .col-total) {
    font-size: 12px !important;
    padding-right: 6px !important;
  }

  :deep(.product-details-table .n-tag) {
    padding: 0 4px !important;
    font-size: 10px !important;
  }
}

/* ==================================================== */
/* RESPONSIVE PARA DISPOSITIVOS MÓVILES Y TABLETS       */
/* ==================================================== */
@media (max-width: 992px) {
  .pos-billing-wrapper {
    height: auto !important;
    min-height: 100% !important;
    overflow: visible !important;
  }

  .pos-billing-grid {
    grid-template-columns: 1fr !important;
    height: auto;
    min-height: auto;
  }

  .pos-billing-grid .pos-account-panel {
    order: 1 !important;
  }

  .pos-billing-grid .pos-checkout-panel {
    order: 2 !important;
  }

  .pos-panel {
    height: auto;
  }

  .products-scroll-viewport {
    max-height: 350px;
  }

  .pos-checkout-panel {
    height: auto !important;
    overflow-y: visible !important;
    padding-bottom: 24px !important;
  }
}

.charge-hint {
  margin: 6px 2px 0;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  text-align: center;
  color: #b45309;
}

.due-chips {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}

.due-chip {
  flex: 1;
  padding: 4px 0;
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.due-chip:hover {
  border-color: #fdba74;
  color: #c2410c;
}

.due-chip.active {
  background: #fff7ed;
  border-color: #ea580c;
  color: #c2410c;
}

/* El botón de cobrar queda siempre a la vista aunque el panel tenga scroll */
.pos-checkout-panel .checkout-submit-wrapper {
  position: sticky;
  bottom: 0;
  z-index: 3;
  margin-top: auto;
  padding-top: 8px;
  background: linear-gradient(to top, #ffffff 85%, rgba(255, 255, 255, 0));
}

/* Solo celular: pestañas "Cobro" / "Productos" (la lista puede ser larga, p. ej. 20 platos) */
.mobile-panel-switch {
  display: none;
}

@media (max-width: 768px) {
  .mobile-panel-switch {
    display: flex;
    gap: 6px;
    padding: 4px;
    margin-bottom: 8px;
    background: #f1f5f9;
    border-radius: 10px;
  }

  .mobile-panel-switch button {
    flex: 1;
    border: 0;
    background: transparent;
    padding: 8px 6px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 700;
    color: #475569;
  }

  .mobile-panel-switch button.active {
    background: #ffffff;
    color: #ea580c;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
  }

  .mps-count {
    display: inline-block;
    min-width: 18px;
    margin-left: 4px;
    padding: 0 5px;
    border-radius: 9px;
    background: #fff7ed;
    color: #ea580c;
    font-size: 11px;
    line-height: 18px;
  }

  .mps-hidden {
    display: none !important;
  }

  /* En su propia pestaña la lista se muestra completa y se desliza con la pantalla */
  .products-scroll-viewport {
    max-height: none !important;
  }
}

/* Solo celular: campo "Pago Recibido" cómodo de leer y de escribir */
@media (max-width: 768px) {
  .settlement-field-wrapper {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    width: 100%;
    min-width: 100%;
  }

  .settlement-label {
    font-size: 12px;
  }

  .payment-given-input {
    width: 100%;
  }

  .payment-given-input :deep(.n-input) {
    --n-height: 44px !important;
    font-size: 18px;
  }

  /* Sin los botones − / + para que quepan los dígitos (se escribe con el teclado numérico) */
  .payment-given-input :deep(.n-input__suffix) {
    display: none;
  }

  /* Opciones del pie: que no se partan letra por letra */
  .checkout-footer-options {
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 6px 14px;
  }

  .checkout-footer-options :deep(.n-checkbox) {
    white-space: nowrap;
  }
}
</style>
