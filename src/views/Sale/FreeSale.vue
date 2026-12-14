<template>
  <div id="TablePayment">
    <n-page-header class="mb-2" @back="handleBack">
      <template #title>
        <n-space justify="space-between">
          <n-text class="fs-2">Venta Libre</n-text>
        </n-space>
      </template>
      <template #extra>
        <n-button type="info" text @click="() => (showProductModal = true)">
          <template #icon>
            <v-icon name="md-add-round" />
          </template>
          Agregar Producto
        </n-button>
      </template>
    </n-page-header>
    <n-card>
      <n-space class="mb-2" align="center" justify="space-between">
        <div class="d-flex align-items-center">
          <n-text class="fs-4">{{
            `${saleStore.getSerieDescription(sale.serie)}-${sale.number}`
            }}</n-text>
        </div>
        <n-radio-group v-model:value="sale.invoice_type" name="docType" size="small" @update:value="changeSerie">
          <n-radio-button :value="1" :key="1">FACTURA</n-radio-button>
          <n-radio-button :value="3" :key="3">BOLETA</n-radio-button>
        </n-radio-group>
        <n-radio-group v-model:value="sale.payment_condition" name="saleType" size="small"
          @update:value="changeCondition">
          <n-radio-button :value="1" :key="1">CONTADO</n-radio-button>
          <n-radio-button :value="2" :key="2">CRÉDITO</n-radio-button>
        </n-radio-group>
      </n-space>

      <n-form class="mb-2" ref="saleForm" :model="sale" :rules="formRules">
        <n-grid responsive="screen" cols="8 xs:1 s:8 m:8 l:12 xl:12 2xl:12" :x-gap="12">
          <n-form-item-gi :span="4" label="Cliente" :show-require-mark="formRules?.customer?.required" path="customer">
            <n-input-group>
              <n-auto-complete blur-after-select :input-props="{
                autocomplete: 'disabled',
              }" v-model:value="sale.customer_name" :options="customerOptions" :get-show="showOptions" :loading="searching"
                @keypress.enter="autoCreateCustomer" @update:value="(v) => {
                  !v
                    ? ((sale.customer = 0),
                      (sale.address = null),
                      (whatsappNumber = ''),
                      (addressesOptions = []))
                    : null;
                }
                " @select="(value) => {
        sale.customer = value;
        sale.address = null;
        whatsappNumber = '';
        createAddressesOptions();
      }
      " placeholder="" clearable />
              <n-button v-if="!sale.customer" type="info" @click="(sale.customer = 0), (showModal = true)">
                <v-icon name="md-add-round" />
              </n-button>
              <n-button v-else type="warning" @click="showModal = true">
                <v-icon name="ri-edit-fill" />
              </n-button>
            </n-input-group>
          </n-form-item-gi>
          <n-form-item-gi :span="3" label="Dirección">
            <n-select v-model:value="sale.address" :options="addressesOptions" :disabled="!sale.customer"
              placeholder="" />
          </n-form-item-gi>
          <n-form-item-gi :span="2" label="Fecha" path="date_sale">
            <n-date-picker class="w-100" type="datetime" format="dd/MM/yyyy HH:mm:ss" value-format="dd/MM/yyyy HH:mm:ss"
              :is-date-disabled="dateDisabled" v-model:formatted-value="sale.date_sale" />
          </n-form-item-gi>
          <n-form-item-gi v-if="sale.payment_condition === 2" :span="2" label="Fecha vencimiento" path="due_date">
            <n-date-picker class="w-100" type="datetime" format="dd/MM/yyyy HH:mm:ss" value-format="dd/MM/yyyy HH:mm:ss"
              v-model:formatted-value="sale.due_date" :is-date-disabled="dueDateDisabled" />
          </n-form-item-gi>
          <n-form-item-gi v-if="sale.payment_condition === 1" label="Método Pago">
            <n-select v-model:value="sale.payment_method" :options="saleStore.getPaymentMethodsOptions" filterable />
          </n-form-item-gi>
          <n-form-item-gi>
            <n-checkbox v-model:checked="sale.by_consumption" :disabled="sale.payment_condition === 2">Por
              consumo</n-checkbox>
          </n-form-item-gi>
          <n-form-item-gi>
            <n-button type="info" text @click="showObservations = !showObservations">{{
              !showObservations ? "Ver" : "Ocultar"
              }}
              Observaciones</n-button>
          </n-form-item-gi>
          <n-gi :span="12">
            <n-collapse-transition :show="showObservations">
              <n-form-item label="Observaciones">
                <n-input type="textarea" v-model:value="sale.observations" />
              </n-form-item>
            </n-collapse-transition>
          </n-gi>
        </n-grid>
      </n-form>
      <n-scrollbar>
        <n-table class="fs-6 m-auto text-center" :bordered="false">
          <thead>
            <tr>
              <th>Producto</th>
              <th>
                <n-checkbox
                  :checked="stockMasterChecked"
                  :indeterminate="stockMasterIndeterminate"
                  @update:checked="toggleAllStock"
                >
                  Stock
                </n-checkbox>
              </th>
              <th>Cantidad</th>
              <th>Precio Unitario</th>
              <th>Precio Total</th>
              <th v-if="settingsStore.businessSettings?.sale?.manage_affectations">
                #
              </th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(detail, index) in freeSaleDetails">
              <tr v-if="detail.quantity > 0" :key="index">
                <td>
                  <n-auto-complete
                    v-model:value="detail.product_name"
                    :options="detail._product_options || []"
                    :loading="!!detail._searching_products"
                    :filter="() => true"
                    placeholder="Buscar producto o escribir ítem manual"
                    clearable
                    @update:value="(value) => handleDetailProductInput(detail, value)"
                    @select="(value, option) => handleDetailProductSelect(detail, value, option)"
                  />
                </td>
                <td align="center">
                  <n-checkbox
                    v-if="detail.product"
                    v-model:checked="detail.deduct_stock"
                  />
                  <n-checkbox v-else disabled :checked="false" />
                </td>
                <td align="center">
                  <n-input-number
                    v-model:value="detail.quantity"
                    style="width: 100px"
                    :min="1"
                    @update:value="() => updateDetailValues(detail)"
                  />
                </td>
                <td>
                  S/.
                  <input class="custom-input" type="number" min="0" step=".5" v-model="detail.price_sale" @input="() => (
                    updateDetailValues(detail),
                    (detail.discount = parseFloat(0).toFixed(2))
                  )" v-autowidth @click="$event.target.select()" />
                </td>
                <td>
                  {{ detailLineTotal(detail) }}
                </td>
                <td v-if="settingsStore.businessSettings?.sale?.manage_affectations">
                  <n-tag size="small" :color="getAfcColor(detail.product_affectation)" style="cursor: pointer"
                    @click="userStore.hasPermission('change_product_affectation') && openFreeModal(detail)">
                    {{ getAfcShort(detail.product_affectation) }}
                  </n-tag>
                </td>
                <td>
                  <n-button type="error" text @click="saleStore.sale_details.splice(index, 1)">
                    <v-icon name="md-disabledbydefault-round" />
                  </n-button>
                </td>
              </tr>
            </template>
          </tbody>
        </n-table>
      </n-scrollbar>

      <PaymentTotals :items="paymentTotalsItems" :total-amount="sale.amount" :payment-amount="sale.given_amount"
        :payment-max="sale.payment_condition === 2 ? sale.amount - 0.1 : null" :change-amount="changing"
        @value-changed="handleValueChange" @payment-changed="handlePaymentChange" />

      <n-space v-if="sale.payment_condition === 1" justify="space-between">
        <n-checkbox v-model:checked="isMultiple">Pago multiple</n-checkbox>
      </n-space>
      <n-divider />
      <n-grid responsive="screen" cols="8 xs:1 s:8 m:8 l:12 xl:12 2xl:12" :x-gap="12">
        <!-- <n-gi :span="4">
          <n-input-group>
            <n-button
              type="success"
              :disabled="!(whatsappNumber.length >= 9)"
              secondary
            >
              <v-icon name="bi-whatsapp" />
            </n-button>
            <n-input placeholder="" v-model:value="whatsappNumber" />
          </n-input-group>
        </n-gi> -->
        <n-gi class="d-flex align-items-center" :span="3">
          <n-checkbox v-model:checked="ticketPreview">Previsualizar ticket</n-checkbox>
        </n-gi>
      </n-grid>
      <n-button class="fs-1 py-5 mt-2" type="success" :disabled="!freeSaleDetails.filter((detail) => !!detail.quantity).length ||
        (sale.payment_condition === 1 && sale.given_amount < sale.amount)
        " secondary block @click.prevent="isMultiple ? doMultiplePayment() : performCreateSale()">
        <v-icon class="me-2" name="fa-coins" scale="2" />Cobrar
      </n-button>
    </n-card>
    <n-modal :class="{
      'w-100': (genericsStore?.device || 'desktop') === 'mobile',
      'w-50': (genericsStore?.device || 'desktop') === 'tablet',
      'w-25': (genericsStore?.device || 'desktop') === 'desktop',
    }" preset="card" v-model:show="showPayments" title="Realizar venta" :mask-closable="false" closable
      @close="sale.payments = null">
      <n-space justify="space-between">
        <n-tag type="info">Total: S/. {{ showPayments ? total : null }}</n-tag>
        <n-tag :type="evalPayments ? 'error' : 'success'">Monto: S/. {{ showPayments ? currentPaymentsAmount : null }}
        </n-tag>
        <n-tag :type="evalPayments ? 'error' : 'warning'">Faltante: S/.
          {{
            showPayments
              ? parseFloat(total - currentPaymentsAmount).toFixed(2)
              : null
          }}</n-tag>
      </n-space>
      <n-form-item class="mt-2" label="Pagos">
        <n-dynamic-input v-model:value="sale.payments" :min="1" @create="createPayment">
          <template #default="{ value }">
            <div style="display: flex; align-items: center; width: 100%">
              <n-select v-model:value="value.payment_method" :options="filteredMethods" :disabled="loading" />
              <n-input class="ms-2" v-model:value="value.amount" placeholder="" :disabled="loading" v-numeric-only />
            </div>
          </template>
        </n-dynamic-input>
      </n-form-item>
      <n-space justify="end">
        <n-button type="success" :disabled="evalPayments ||
          sale.payments.some((pay) => pay.payment_method === null) ||
          sale.payments.some((pay) => Number(pay.amount) <= 0) ||
          loading
          " secondary :loading="loading" @click="performCreateSale">Confirmar</n-button>
      </n-space>
    </n-modal>
    <!-- Customer Modal -->
    <customer-modal v-model:show="showModal" :id-customer="sale.customer"
      :doc_type="sale.invoice_type === 1 ? '6' : null" :document="customerDocument" @update:show="onCloseModal"
      @on-success="onSuccess" />
    <preview-drawer ref="previewDrawer" v-model:show="showPdf" :data="pdfData" :previewOnly="!ticketPreview"
      @printed="onTicketFinished"
      @canceled="onTicketFinished" />
    <ItemFreeModal v-model:show="showFreeModal" :detail="activeDetail" @apply="onApplyFree" />
    <FreeAuthModal v-model:show="showFreeAuthModal" :loading="loading" @authorized="onFreeAuthorized"
      @update:show="onFreeAuthVisibility" />
    <FreeSaleProductModal
      v-model:show="showProductModal"
      :initial-deduct-stock="Boolean(settingsStore.businessSettings?.sale?.free_sale_deduct_stock_default)"
      @success="addProduct"
    />
  </div>
</template>

<script>
import { useUpdateBlocker, useSensitiveScreen } from "@/version/updateBarrier";
import { defineComponent, ref, toRefs, computed, watch, onMounted } from "vue";
import { http } from "@/api";
import CustomerModal from "@/views/Customer/components/CustomerModal";
import { useSettingsStore } from "@/store/modules/settings";
import { useRouter } from "vue-router";
import { useOrderStore } from "@/store/modules/order";
import { useProductStore } from "@/store/modules/product";
import { useSaleStore } from "@/store/modules/sale";
import { useUserStore } from "@/store/modules/user";
import { useGenericsStore } from "@/store/modules/generics";
import { saleRules } from "@/utils/constants";
import {
  searchCustomerByName,
  searchRucCustomer,
} from "@/api/modules/customer";
import { searchProductByName } from "@/api/modules/products";
import { createSale, getSaleNumber, retrieveSale, sendSale } from "@/api/modules/sales";
import { useDialog, useMessage } from "naive-ui";
import { directive as VueInputAutowidth } from "vue-input-autowidth";
import format from "date-fns/format";
import addMonths from "date-fns/addMonths";
import parse from "date-fns/parse";
import isValid from "date-fns/isValid";
import addDays from "date-fns/addDays";
import startOfDay from "date-fns/startOfDay";
import { lighten } from "@/utils";
import PreviewDrawer from "@/views/Sale/components/PreviewDrawer";
import { useBusinessStore } from "@/store/modules/business";
import VoucherPrint from "@/hooks/PrintsTemplates/Voucher/Voucher.js";
import FreeSaleProductModal from "./components/FreeSaleProductModal.vue";
import ItemFreeModal from "@/components/FreeOperation/ItemFreeModal.vue";
import FreeAuthModal from "@/components/FreeOperation/FreeAuthModal.vue";
import { useFreeSaleAuthorization } from "@/composables/useFreeSaleAuthorization";
import { getAffectationTag, isFreeAffectation, isTaxedFreeAffectation, calculateTaxedFreeAmounts, chargedLineTotal } from "@/utils/freeOperations";
import { resolveIgvRate } from "@/utils/igv";
import PaymentTotals from "@/views/Order/components/PaymentTotals.vue";

export default defineComponent({
  name: "FreeSale",
  directives: { autowidth: VueInputAutowidth },
  components: {
    CustomerModal,
    PreviewDrawer,
    FreeSaleProductModal,
    PaymentTotals,
    ItemFreeModal,
    FreeAuthModal,
  },
  setup() {
    const dateNow = ref(null);
    const router = useRouter();
    const productStore = useProductStore();
    const orderStore = useOrderStore();
    const saleStore = useSaleStore();

    // No actualizar Flizzy con productos cargados en la venta; el recordatorio no interrumpe el cobro (HU-FLZ-ACT-006).
    useUpdateBlocker(() => saleStore.sale_details.length > 0);
    useSensitiveScreen();
    const userStore = useUserStore();
    const settingsStore = useSettingsStore();
    const genericsStore = useGenericsStore();
    const message = useMessage();
    const loading = ref(false);
    const dialog = useDialog();
    const showModal = ref(false);
    const saleForm = ref();
    const ticketPreview = ref(settingsStore.businessSettings?.sale?.show_preview ?? true);
    watch(
      () => settingsStore.businessSettings?.sale?.show_preview,
      (val) => {
        if (val !== undefined && val !== null) {
          ticketPreview.value = Boolean(val);
        }
      },
      { immediate: true }
    );
    const changing = computed(() => {
      return sale.value.given_amount > total.value
        ? total.value - sale.value.given_amount
        : 0.0;
    });
    const freeSaleDetails = computed(() => saleStore.sale_details);
    const showFreeModal = ref(false);
    const activeDetail = ref(null);

    const openFreeModal = (detail) => {
      activeDetail.value = detail;
      showFreeModal.value = true;
    };

    const onApplyFree = ({ product_affectation, free_reason, original_affectation }) => {
      if (!activeDetail.value) return;
      activeDetail.value.product_affectation = product_affectation;
      activeDetail.value.free_reason = free_reason || null;
      activeDetail.value.original_affectation = original_affectation;
      updateDetailValues(activeDetail.value);
    };
    const stockToggleDetails = computed(() => freeSaleDetails.value.filter((detail) => !!detail.product));
    const stockMasterChecked = computed(() => {
      return stockToggleDetails.value.length > 0 && stockToggleDetails.value.every((detail) => !!detail.deduct_stock);
    });
    const stockMasterIndeterminate = computed(() => {
      return stockToggleDetails.value.some((detail) => !!detail.deduct_stock) && !stockMasterChecked.value;
    });

    const detailIcbperAmount = (detail) => {
      const icbperUnit = Number(detail.icbper_unit || 0);
      return icbperUnit * Number(detail.quantity || 0);
    };

    const updateDetailIcbper = (detail) => {
      detail.icbper = detailIcbperAmount(detail);
    };

    const updateDetailValues = (detail) => {
      updateDetailIcbper(detail);
      saleStore.updateDetail(detail);
    };

    const productOptionLabel = (item) => `${item.code || item.id} - ${item.name}`;

    const findDetailProductOption = (detail, value, option = null) => {
      if (option?.product) return option;
      const text = String(value || "");
      return (detail._product_options || []).find((item) => {
        return String(item.value) === text
          || item.label === text
          || item.product?.name === text
          || productOptionLabel(item.product) === text;
      });
    };

    const isDetailProductText = (detail, value) => {
      if (!detail._selected_product) return false;
      const text = String(value || "");
      return text === detail._selected_product.name
        || text === productOptionLabel(detail._selected_product);
    };

    const resetDetailProduct = (detail) => {
      detail._selected_product = null;
      detail.product = null;
      detail.deduct_stock = false;
      detail.product_igv = 0;
      detail.icbper_unit = 0;
      detail.applies_icbper = false;
      detail._product_options = [];
      updateDetailValues(detail);
    };

    const handleDetailProductInput = async (detail, value) => {
      if (!value) {
        resetDetailProduct(detail);
        return;
      }

      if (detail.product && !detail._selected_product) {
        detail._selected_product = {
          id: detail.product,
          name: detail.product_name,
          code: detail.product_code || detail.product,
        };
      }

      if (detail._selected_product) {
        if (isDetailProductText(detail, value)) {
          detail._product_options = [];
          detail.product_name = detail._selected_product.name;
          return;
        }
        resetDetailProduct(detail);
      }

      if (!value || value.trim().length < 1) {
        detail._product_options = [];
        return;
      }

      if (productStore.catalog?.length) {
        const localMatches = productStore.searchLocal(value);
        if (localMatches.length) {
          detail._product_options = localMatches.map((item) => ({
            label: productOptionLabel(item),
            value: item.name,
            product: item,
          }));
          return;
        }
      }

      detail._searching_products = true;
      try {
        const response = await searchProductByName(value);
        detail._product_options = (response.data || []).filter((item) => item.product_type !== "COMBO").map((item) => ({
          label: productOptionLabel(item),
          value: item.name,
          product: item,
        }));
      } catch (error) {
        console.error(error);
        detail._product_options = [];
      } finally {
        detail._searching_products = false;
      }
    };

    const handleDetailProductSelect = (detail, value, option) => {
      const selectedOption = findDetailProductOption(detail, value, option);
      if (!selectedOption?.product) return;

      const item = selectedOption.product;
      const icbperUnit = item.icbper ? Number(settingsStore.businessSettings?.sale?.icbper_tax || 0) : 0;
      detail._selected_product = item;
      detail.product = item.id;
      detail.product_name = item.name;
      detail.price_sale = Number(item.prices || 0);
      detail.product_affectation = Number(item.affectation || settingsStore.businessSettings?.sale?.default_affectation || 20);
      detail.product_igv = Number(item.igv_tax || 0);
      detail.icbper_unit = icbperUnit;
      detail.applies_icbper = !!item.icbper;
      detail.deduct_stock = Boolean(settingsStore.businessSettings?.sale?.free_sale_deduct_stock_default);
      detail._product_options = [];
      updateDetailValues(detail);
    };

    const detailLineTotal = (detail) => {
      if (isFreeAffectation(detail.product_affectation)) return "0.00";
      return parseFloat(detail.quantity * detail.price_sale - detail.discount).toFixed(2);
    };

    const toggleAllStock = (checked) => {
      stockToggleDetails.value.forEach((detail) => {
        detail.deduct_stock = checked;
      });
    };

    const icbper = computed(() => {
      return freeSaleDetails.value.reduce((acc, curVal) => {
        return (acc += detailIcbperAmount(curVal));
      }, 0);
    });

    const totalGRV = computed(() => {
      return freeSaleDetails.value.reduce((acc, curVal) => {
        return Number(curVal.product_affectation) === 10
          ? (acc += parseFloat(curVal.price_base) * curVal.quantity)
          : acc;
      }, 0);
    });

    const totalEXN = computed(() => {
      return freeSaleDetails.value.reduce((acc, curVal) => {
        return Number(curVal.product_affectation) === 20
          ? (acc += parseFloat(curVal.price_sale) * curVal.quantity)
          : acc;
      }, 0);
    });

    const totalGRT = computed(() => {
      return freeSaleDetails.value.reduce((acc, curVal) => {
        if (!isFreeAffectation(curVal.product_affectation)) return acc;
        const quantity = Number(curVal.quantity || 0);
        if (isTaxedFreeAffectation(curVal.product_affectation)) {
          const base = curVal.price_base != null
            ? Number(curVal.price_base)
            : calculateTaxedFreeAmounts(curVal.price_sale, resolveIgvRate(settingsStore.businessSettings?.sale)).priceBase;
          return acc + base * quantity;
        }
        return acc + Number(curVal.price_sale || 0) * quantity;
      }, 0);
    });

    const totalIGV = computed(() => {
      // Solo IGV cobrado (productos gravados 10); el de retiros 11-16 es referencial.
      return freeSaleDetails.value.reduce((acc, curVal) => {
        return Number(curVal.product_affectation) === 10
          ? acc + Number(curVal.igv_tax || 0) * curVal.quantity
          : acc;
      }, 0);
    });

    const totalDSCT = computed({
      get: () => {
        if (freeSaleDetails.value.some((detail) => Number(detail.discount) > 0)) {
          return freeSaleDetails.value.reduce((acc, curVal) => {
            return (acc += Number(curVal.discount));
          }, 0);
        }
        return sale.value.discount;
      },
      set: (v) => {
        if (!freeSaleDetails.value.some((detail) => Number(detail.discount) > 0)) {
          sale.value.discount = v;
        } else {
          sale.value.discount = freeSaleDetails.value.reduce((acc, curVal) => {
            return (acc += Number(curVal.discount));
          }, 0);
        }
      },
    });

    const showObservations = ref(false);

    const subTotal = computed(() => {
      // Las gratuitas (cortesía/consumo interno 11-16 y 21) no se cobran.
      return freeSaleDetails.value.reduce((acc, curVal) => acc + chargedLineTotal(curVal), 0);
    });

    const products_count = computed(() => {
      return freeSaleDetails.value.reduce((acc, curVal) => {
        return (acc += curVal.quantity);
      }, 0);
    });

    const total = computed(() => {
      let cal = parseFloat(subTotal.value - parseFloat(totalDSCT.value) + icbper.value + parseFloat(sale.value.other_charges));
      if (sale.value.delivery_info) cal += parseFloat(sale.value.delivery_info.amount);
      return cal.toFixed(2);
    });

    const otherCharges = computed(() => {
      const parsed = parseFloat(sale.value.other_charges);
      return Number.isFinite(parsed) ? parsed : 0;
    });

    const discountValidationThreshold = computed(() => {
      const baseAmount = subTotal.value + icbper.value + otherCharges.value;
      return Math.round(baseAmount * 100) / 100;
    });

    const discountBaseAmount = computed(() => {
      return subTotal.value + icbper.value + otherCharges.value;
    });

    const discountInputMax = computed(() => {
      if (discountBaseAmount.value <= 0) {
        return 0;
      }
      const capped = discountBaseAmount.value - 0.01;
      return Math.max(Math.round(capped * 100) / 100, 0);
    });

    const sale = ref({
      order: null,
      serie: saleStore.getFreeSaleSerieByType("3")?.id,
      number: "",
      date_sale: format(new Date(Date.now()), "dd/MM/yyyy HH:mm:ss"),
      due_date: null,
      count: 0,
      amount: "0.00",
      given_amount: parseFloat(0).toFixed(2),
      invoice_type: 3,
      payment_method: 1,
      payment_condition: 1,
      customer_name: "",
      customer: null,
      address: null,
      discount: "0.00",
      icbper: 0,
      other_charges: "0.00",
      observations: "",
      by_consumption: false,
      sale_details: [],
      payments: null,
      do_update: true,
      is_change: true,
      is_free_sale: true,
      taxed_amount: 0,
      exempt_amount: 0,
      free_amount: 0,
      igv_amount: 0,
      free_authorization: null,
    });
    // Debe ir después de `const sale`: leerlo antes lanza ReferenceError (TDZ) y la vista queda en blanco.
    const {
      show: showFreeAuthModal,
      ensure: ensureFreeAuthorization,
      onAuthorized: onFreeAuthorized,
      onVisibility: onFreeAuthVisibility,
    } = useFreeSaleAuthorization({ sale, details: () => saleStore.sale_details });

    // date_sale/due_date van como "dd/MM/yyyy HH:mm:ss"; new Date() los leería como MM/dd.
    const parseSaleDate = (str) => {
      if (!str) return null;
      const parsed = parse(str, "dd/MM/yyyy HH:mm:ss", new Date());
      return isValid(parsed) ? parsed : null;
    };

    // Vencimiento: desde el día siguiente a la emisión.
    const dueDateDisabled = (ts) => {
      const saleDate = parseSaleDate(sale.value.date_sale) || new Date();
      return ts < startOfDay(addDays(saleDate, 1)).getTime();
    };

    const computeDefaultDueDate = () => {
      const baseDateString = sale.value.date_sale;
      if (baseDateString) {
        const parsed = parse(baseDateString, "dd/MM/yyyy HH:mm:ss", new Date());
        if (isValid(parsed)) {
          return format(addMonths(parsed, 1), "dd/MM/yyyy HH:mm:ss");
        }
      }
      return format(addMonths(new Date(), 1), "dd/MM/yyyy HH:mm:ss");
    };

    // Si cambian la emisión y el vencimiento queda igual o antes, se recalcula.
    watch(
      () => sale.value.date_sale,
      () => {
        if (sale.value.payment_condition !== 2) return;
        const saleDate = parseSaleDate(sale.value.date_sale);
        const due = parseSaleDate(sale.value.due_date);
        if (saleDate && (!due || due <= saleDate)) {
          sale.value.due_date = computeDefaultDueDate();
        }
      }
    );

    watch(
      () => sale.value.payment_condition,
      (condition) => {
        if (condition === 2) {
          sale.value.due_date = sale.value.due_date || computeDefaultDueDate();
        } else {
          sale.value.due_date = null;
        }
      },
      { immediate: true }
    );

    watch(
      [
        total,
        icbper,
        totalGRV,
        totalEXN,
        totalGRT,
        totalIGV,
        totalDSCT,
        freeSaleDetails,
      ],
      () => {
        const productCount = freeSaleDetails.value.reduce(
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
        });

        if (sale.value.payment_condition === 1) {
          const newGivenAmount = total.value > 0 ? total.value : parseFloat(0).toFixed(2);
          if (sale.value.given_amount !== newGivenAmount) {
            sale.value.given_amount = newGivenAmount;
          }
        }
      },
      { immediate: true, deep: true }
    );

    const formRules = computed(() => {
      const isInvoice = Number(sale.value.invoice_type) === 1;
      let rules = {
        ...saleRules,
        customer: {
          ...saleRules.customer,
          required: isInvoice || !(sale.value.invoice_type !== 1 && sale.value.payment_condition === 1 && sale.value.given_amount <= 699),
          validator: (_, value) => {
            if (isInvoice) {
              const customerId = typeof value === 'object' ? value?.id : value;
              if (!customerId || customerId === 1) {
                return new Error("Para emitir Factura es obligatorio seleccionar un cliente con RUC (11 dígitos)");
              }
              const customerObj = customerResults.value.find((c) => c.id === customerId);
              if (customerObj) {
                const docType = String(customerObj.doc_type || "");
                const docNum = String(customerObj.doc_num || "").trim();
                if (docType !== "6" || docNum.length !== 11 || !/^\d{11}$/.test(docNum)) {
                  return new Error("El cliente debe tener un RUC válido de 11 dígitos");
                }
              }
            }
            return true;
          },
          trigger: ["blur", "change"],
        },
      };
      rules.date_sale = {
        required: true,
        validator: (_, value) => {
          if (!value) return new Error("Debes seleccionar fecha de emisión");
          const toDate = (str) => {
            if (!str) return null;
            if (typeof str === 'number') return new Date(str);
            const [datePart, timePart] = str.split(" ");
            if (!datePart) return null;
            const [d, m, y] = datePart.split("/").map(Number);
            const [hh, mm, ss] = timePart ? timePart.split(":").map(Number) : [0, 0, 0];
            return new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0);
          };
          try {
            const dateObj = toDate(value);
            if (!dateObj || isNaN(dateObj.getTime())) {
              return new Error("Fecha de emisión inválida");
            }
            const now = new Date();
            const minDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2, 0, 0, 0, 0);
            if (dateObj.getTime() < minDate.getTime()) {
              return new Error("La fecha no puede ser anterior a 2 días atrás (máximo 3 días contando hoy)");
            }
            return true;
          } catch (e) {
            return new Error("Fecha de emisión inválida");
          }
        },
        trigger: ["blur", "change"],
      };
      rules.due_date = sale.value.payment_condition === 2
        ? {
          required: true,
          validator: (_, value) => {
            if (!value) return new Error("Debes seleccionar fecha de vencimiento");
            const toDate = (str) => {
              const [datePart, timePart] = str.split(" ");
              const [d, m, y] = datePart.split("/").map(Number);
              const [hh, mm, ss] = timePart.split(":").map(Number);
              return new Date(y, m - 1, d, hh, mm, ss);
            };
            try {
              const due = toDate(value);
              const saleDate = toDate(sale.value.date_sale);
              if (!(due > saleDate)) {
                return new Error("La fecha de vencimiento debe ser mayor a la de emisión");
              }
              return true;
            } catch (e) {
              return new Error("Fecha de vencimiento inválida");
            }
          }
        }
        : { required: false };
      return rules;
    });

    // Crear los items para PaymentTotals
    const paymentTotalsItems = computed(() => {
      const hasItemDiscount = freeSaleDetails.value.some(d => Number(d.discount) > 0);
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
          value: sale.value.other_charges,
          editable: true,
          field: "other_charges",
          step: 0.5,
          disabled: currentDiscount > 0
        }
      ];
    });

    // Manejar cambios en los valores editables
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

    // Manejar cambios en el monto de pago
    const handlePaymentChange = (value) => {
      sale.value.given_amount = parseFloat(value) || 0;
    };

    const selectSerie = (v) => {
      sale.value.serie = v;
    };

    const changeCondition = (v) => {
      switch (v) {
        case 1: // CONTADO
          sale.value.given_amount = total.value;
          sale.value.due_date = null;
          break;
        case 2: // CREDITO
          sale.value.given_amount = parseFloat(0).toFixed(2);
          sale.value.due_date = sale.value.due_date || computeDefaultDueDate();
          break;
        default:
          console.error(`${v} invalido`);
          break;
      }
    };

    const changeSerie = (v) => {
      switch (v) {
        case 1:
          sale.value.customer_name = "";
          sale.value.customer = null;
          sale.value.address = null;
          sale.value.serie = saleStore.getFreeSaleSerieByType(String(v))?.id;
          break;
        case 3:
          sale.value.serie = saleStore.getFreeSaleSerieByType(String(v))?.id;
          break;
        case 80:
          sale.value.serie = saleStore.getFreeSaleSerieByType(String(v))?.id;
          break;
        default:
          break;
      }
    };

    const businessStore = useBusinessStore();

    const normalizeSaleDetailForPayload = (detail) => ({
      product: detail.product || null,
      product_name: detail.product_name,
      product_affectation: detail.product_affectation,
      product_igv: detail.product_igv,
      igv_tax: Number(detail.igv_tax || 0).toFixed(2),
      price_sale: detail.price_sale,
      discount: detail.discount,
      price_base: Number(detail.price_base || 0).toFixed(2),
      quantity: detail.quantity,
      icbper: Number(detailIcbperAmount(detail)).toFixed(2),
      deduct_stock: !!detail.product && !!detail.deduct_stock,
      free_reason: detail.free_reason || null,
    });

    const onTicketFinished = () => {
      showPdf.value = false;
      saleStore.sale_details = [];
      router.push({ name: "TableHome" });
    };

    const performCreateSale = async () => {
      saleForm.value.validate(async (errors) => {
        if (!errors) {
          if (sale.value.invoice_type === 1) {
            const customerId = typeof sale.value.customer === 'object' ? sale.value.customer?.id : sale.value.customer;
            if (!customerId || customerId === 1) {
              message.warning("Para emitir Factura Electrónica es obligatorio seleccionar un cliente con RUC (11 dígitos).");
              return;
            }
            const customerObj = customerResults.value.find((c) => c.id === customerId);
            if (customerObj) {
              const docType = String(customerObj.doc_type || "");
              const docNum = String(customerObj.doc_num || "").trim();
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
              if (sale.value.payment_condition === 2) {
                sale.value.due_date = sale.value.due_date || computeDefaultDueDate();
              } else {
                sale.value.due_date = null;
              }
              sale.value.order = orderStore.orderId;
              sale.value.sale_details = freeSaleDetails.value.map(normalizeSaleDetailForPayload);
              sale.value.discount = totalDSCT.value;
              await createSale(sale.value)
                .then(async (response) => {
                  if (response.status === 201) {
                    const dataPrint = async () => {
                      const res = await retrieveSale(response.data?.id);
                      pdfData.value = res.data;
                      return res.data;
                    };
                    await dataPrint();

                    if (ticketPreview.value) {
                      showPdf.value = true;
                    }

                    if (settingsStore.business_settings.printer.print_html) {
                      if (!ticketPreview.value) {
                        try {
                          await http.post(`sales/${response.data.id}/print/`);
                        } catch (e) {
                          console.error("Error al imprimir ticket:", e);
                        } finally {
                          onTicketFinished();
                        }
                      }
                    } else {
                      await VoucherPrint({
                        data: await dataPrint(),
                        businessStore,
                        saleStore,
                        changing: changing.value,
                        show: true,
                      });
                      if (!ticketPreview.value) {
                        onTicketFinished();
                      }
                    }

                    if (
                    Boolean(settingsStore.businessSettings?.sale?.free_sale_send_doc) &&
                    Boolean(settingsStore.businessSettings?.sale?.auto_send) &&
                      String(sale.value.invoice_type) !== "80"
                    ) {
                      sendSale(response.data.id)
                        .then((response) => {
                          if (response.status === 200) {
                            if (response.data?.warning_message) {
                              message.warning(response.data.warning_message, { duration: 10000 });
                            } else {
                              message.success("Enviado!");
                            }
                            // if (whatsappNumber.value.length >= 9) {
                            //   sendWhatsapp(
                            //     sale.id,
                            //     [sale.serie, sale.number],
                            //     whatsappNumber.value
                            //   )
                            //     .then((response) => {
                            //       if (response.status === 200)
                            //         window.open(
                            //           response.data.data.url,
                            //           "_blank"
                            //         );
                            //     })
                            //     .catch((error) => {
                            //       console.error(error);
                            //     });
                            // }
                          }
                        }).catch((error) => {
                          console.error(error);
                        });
                    }
                    // else {
                    //   if (whatsappNumber.value.length >= 9) {
                    //     sendWhatsapp(
                    //       response.data.id,
                    //       [response.data.serie, response.data.number],
                    //       whatsappNumber.value
                    //     )
                    //       .then((response) => {
                    //         if (response.status === 200)
                    //           window.open(response.data.data.url, "_blank");
                    //       })
                    //       .catch((error) => {
                    //         console.error(error);
                    //       });
                    //   }
                    // }
                    message.success("Venta realizada correctamente!");
                    // router.push({ name: "TableHome" });
                  }
                }).catch((error) => {
                  console.error(error);
                  // El interceptor global ya muestra el error del backend; no se duplica el aviso.
                  sale.value.free_authorization = null;
                })
                .finally(() => {
                  loading.value = false;
                });
            },
          });
        } else {
          if (formRules.value?.customer?.required) {
            if (sale.value.invoice_type === 1) {
              message.warning("Debes agregar un cliente cuando la venta es con factura");
            } else {
              message.error("Debes agregar un cliente porque la venta es mayor a S/ 699");
            }
          }
          console.error(errors);
          message.error("Datos Incorrectos");
        }
      });
    };

    const obtainSaleNumber = async () => {
      if (!sale.value?.serie) return;
      loading.value = true;
      await getSaleNumber(sale.value.serie)
        .then((response) => {
          if (response.status === 200) {
            sale.value.number = Number(response.data.number) + 1;
          }
        })
        .catch((error) => {
          console.error(error);

        })
        .finally(() => {
          loading.value = false;
        });
    };

    const searching = ref(false);

    const customerResults = ref([]);

    const customerOptions = computed(() => {
      return customerResults.value.map((customer) => ({
        value: customer.id,
        label: `${customer.doc_num} - ${customer.names}`,
        disabled: customer.is_disabled,
      }));
    });

    const addressesOptions = ref([]);

    const createAddressesOptions = () => {
      const customer = customerResults.value.find(
        (customer) => customer.id === sale.value.customer
      );
      whatsappNumber.value = !customer.phone ? "" : customer.phone;
      if (typeof customer !== "undefined") {
        addressesOptions.value = customer.addresses.map((address) => ({
          value: address.id,
          label: `${address.ubigeo} - ${address.description}`,
        }));
      }
      if (addressesOptions.value.length) {
        sale.value.address = addressesOptions.value[0].value;
      }
    };

    const showOptions = async (value) => {
      if (value.length >= 3 && value.length <= 11) {
        searching.value = true;
        if (sale.value.invoice_type === 1) {
          await searchRucCustomer(value)
            .then((response) => {
              if (response.status === 200) {
                customerResults.value = response.data;
              }
            })
            .catch((error) => {
              console.error(error);

            })
            .finally(() => {
              searching.value = false;
            });
          return true;
        } else {
          await searchCustomerByName(value)
            .then((response) => {
              if (response.status === 200) {
                customerResults.value = response.data;
              }
            })
            .catch((error) => {
              console.error(error);

            })
            .finally(() => {
              searching.value = false;
            });
          return true;
        }
      } else {
        customerResults.value = [];
        return false;
      }
    };

    const { serie } = toRefs(sale.value);

    watch(serie, async (newVal) => {
      if (newVal) {
        await obtainSaleNumber();
      }
    });

    watch(
      () => saleStore.series,
      (newSeries) => {
        if (newSeries?.length && !sale.value.serie) {
          const defaultSerie = saleStore.getFreeSaleSerieByType(String(sale.value.invoice_type || 3));
          if (defaultSerie?.id) {
            sale.value.serie = defaultSerie.id;
          }
        }
      },
      { immediate: true }
    );

    onMounted(async () => {
      sale.value.given_amount = total.value;
      if (!sale.value.serie) {
        const defaultSerie = saleStore.getFreeSaleSerieByType(String(sale.value.invoice_type || 3));
        if (defaultSerie?.id) {
          sale.value.serie = defaultSerie.id;
        }
      }
      if (sale.value.serie) {
        await obtainSaleNumber();
      }

      const fetch = new Date();
      const dd = fetch.getDate();
      const mm = fetch.getMonth();
      const yy = fetch.getFullYear();
      const hh = fetch.getHours();
      const msms = fetch.getMinutes();

      dateNow.value = `${dd}/${mm}/${yy} ${hh}:${msms}`;
    });

    const onCloseModal = () => { };

    const onSuccess = (customer) => {
      if (sale.value.invoice_type === 1 && customer.doc_type === "6") {
        customerResults.value.push(customer);
        sale.value.customer_name = `${customer.doc_num} - ${customer.names}`;
        sale.value.customer = customer.id;
        whatsappNumber.value = !customer.phone ? "" : customer.phone;
        createAddressesOptions();
      } else if (sale.value.invoice_type !== 1) {
        customerResults.value.push(customer);
        sale.value.customer_name = `${customer.doc_num} - ${customer.names}`;
        sale.value.customer = customer.id;
        createAddressesOptions();
      }
      showModal.value = false;
      onCloseModal();
    };

    const isMultiple = ref(false);

    const showPayments = ref(false);

    const createPayment = () => {
      const currentTotal = sale.value.payments ? sale.value.payments.reduce((acc, val) => acc + (parseFloat(val.amount) || 0), 0) : 0;
      const remaining = Math.max(0, parseFloat(sale.value.amount) - currentTotal);
      return { payment_method: null, amount: remaining > 0 ? remaining.toFixed(2) : "0" };
    };

    const doMultiplePayment = () => {
      sale.value.payments = [
        {
          payment_method: sale.value.payment_method,
          amount: String(total.value),
        },
      ];
      showPayments.value = true;
    };

    const filteredMethods = computed(() => {
      return saleStore.getPaymentMethodsOptions.map((option) => ({
        value: option.value,
        label: option.label,
        disabled: sale.value.payments.some(
          (pay) => pay.payment_method === option.value
        ),
      }));
    });

    const normalizePaymentAmount = (value) => {
      const amount = parseFloat(value);
      return Number.isFinite(amount) ? amount : 0;
    };

    const evalPayments = computed(() => {
      if (sale.value.payments) {
        const normalizedSum = sale.value.payments.reduce((acc, val) => {
          return acc + normalizePaymentAmount(val.amount);
        }, 0);
        return normalizedSum !== Number(sale.value.amount);
      }
      return true;
    });

    const currentPaymentsAmount = computed(() => {
      if (sale.value.payments) {
        const sum = sale.value.payments.reduce((acc, val) => {
          return acc + normalizePaymentAmount(val.amount);
        }, 0);
        return Number.isFinite(sum) ? sum.toFixed(2) : "0.00";
      } else {
        return "0.00";
      }
    });

    const dateDisabled = (ts) => {
      const now = new Date();
      const minDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2, 0, 0, 0, 0);
      return ts < minDate.getTime();
    };

    const customerDocument = ref("");

    const autoCreateCustomer = () => {
      if (!searching.value && !customerResults.value.length) {
        if (
          !isNaN(sale.value.customer_name) &&
          ((sale.value.customer_name.length === 8 &&
            sale.value.invoice_type !== 1) ||
            sale.value.customer_name.length === 11)
        ) {
          customerDocument.value = sale.value.customer_name;
          showModal.value = true;
        }
      }
    };

    function getAfcColor(afc) {
      const data = getAffectationTag(afc);
      return { color: data.bg, textColor: data.color, borderColor: data.border };
    }

    function getAfcShort(afc) {
      return getAffectationTag(afc).short;
    }

    const whatsappNumber = ref("");

    const showPdf = ref(false);

    const previewDrawer = ref(null);

    const pdfData = ref(null);

    const handleBack = () => {
      router.push({ name: "Sales" });
    };

    const showProductModal = ref(false);

    const addProduct = (v) => {
      saleStore.sale_details.push(v);
      showProductModal.value = false;
    };

    saleStore.sale_details = [];
    orderStore.orderId = null;
    orderStore.orders = [];

    return {
      showModal,
      userStore,
      saleStore,
      orderStore,
      productStore,
      settingsStore,
      handleBack,
      sale,
      loading,
      saleForm,
      formRules,
      showOptions,
      customerOptions,
      autoCreateCustomer,
      customerDocument,
      searching,
      changing,
      freeSaleDetails,
      stockToggleDetails,
      stockMasterChecked,
      stockMasterIndeterminate,
      toggleAllStock,
      handleDetailProductInput,
      handleDetailProductSelect,
      updateDetailValues,
      detailLineTotal,
      subTotal,
      selectSerie,
      changeCondition,
      changeSerie,
      showObservations,
      performCreateSale,
      addressesOptions,
      createAddressesOptions,
      onCloseModal,
      onSuccess,
      genericsStore,
      icbper,
      isMultiple,
      showPayments,
      createPayment,
      doMultiplePayment,
      filteredMethods,
      evalPayments,
      currentPaymentsAmount,
      dateDisabled,
      dueDateDisabled,
      getAfcShort,
      getAfcColor,
      showFreeModal,
      activeDetail,
      openFreeModal,
      onApplyFree,
      showFreeAuthModal,
      onFreeAuthorized,
      onFreeAuthVisibility,
      totalIGV,
      totalGRV,
      totalEXN,
      totalGRT,
      totalDSCT,
      whatsappNumber,
      ticketPreview,
      previewDrawer,
      showPdf,
      pdfData,
      showProductModal,
      addProduct,
      paymentTotalsItems,
      handleValueChange,
      handlePaymentChange,
      onTicketFinished,
    };
  },
});
</script>

<style lang="scss" scoped>
.custom-input {
  border: none;
  outline: none;
}

.custom-input:hover {
  border-radius: 5px;
  outline: LightBlue solid 2px;
}

input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button {
  /* display: none; <- Crashes Chrome on hover */
  -webkit-appearance: none;
  margin: 0;
  /* <-- Apparently some margin are still there even though it's hidden */
}

input[type="number"] {
  appearance: textfield;
  -moz-appearance: textfield;
  /* Firefox */
}
</style>
