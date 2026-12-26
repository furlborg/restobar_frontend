<template>
  <div id="DefaultPreset">
    <div class="ticket">
      <div class="ticket-header">
        <div class="ticket-header-logo">
          <img
            :src="businessStore.business.logo_url"
            alt="business-logo"
            width="128"
          />
        </div>
        <div class="ticket-header-info">
          {{ businessStore.business.ruc }}
        </div>
        <div
          v-if="settingsStore.business_settings.printer.show_both_names"
          class="ticket-header-info"
        >
          {{ businessStore.business.name }}
        </div>
        <div class="ticket-header-info">
          {{ businessStore.business.commercial_name }}
        </div>
        <div class="ticket-header-info">
          {{ businessStore.business.fiscal_address }}
        </div>
        <div class="ticket-header-info">{{ businessStore.business.phone }}</div>
        <div class="ticket-header-info">
          {{ businessStore.business.website }}
        </div>
        <div class="ticket-header-title">{{ title() }}</div>
        <div class="ticket-header-title">
          {{ sale.serie_documento }}-{{ sale.numero_documento }}
        </div>
      </div>
      <div class="ticket-body">
        <div class="ticket-body-info">
          <table>
            <thead>
              <tr>
                <th></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>F. EMISIÓN</td>
                <td>
                  : {{ sale.fecha_de_emision }} {{ sale.hora_de_emision }}
                </td>
              </tr>
              <tr>
                <td>F. VENCIMIENTO</td>
                <td>: {{ sale.fecha_de_vencimiento }}</td>
              </tr>
              <tr>
                <td>DNI/RUC</td>
                <td>
                  : {{ sale.datos_del_cliente_o_receptor.numero_documento }}
                </td>
              </tr>
              <tr>
                <td>CLIENTE</td>
                <td>
                  :
                  {{
                    sale.datos_del_cliente_o_receptor
                      .apellidos_y_nombres_o_razon_social
                  }}
                </td>
              </tr>
              <tr>
                <td>DIRECCIÓN</td>
                <td>: {{ sale.datos_del_cliente_o_receptor.direccion }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="ticket-body-details">
          <table :width="isPrintMode ? '272px' : '100%'">
            <template v-if="data.by_consumption">
              <thead>
                <tr>
                  <th :width="!!hasDiscounts ? '60%' : '80%'" align="center">
                    DESCRIPCIÓN
                  </th>
                  <th width="0"></th>
                  <th width="0"></th>
                  <th v-if="hasDiscounts" width="20%">DESCT</th>
                  <th width="20%">TOTAL</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td align="center">Por consumo de alimentos</td>
                  <td></td>
                  <td></td>
                  <td v-if="hasDiscounts" align="right">
                    {{ sale.totales?.total_descuentos?.toFixed(2) || '0' }}
                  </td>
                  <td align="right">
                    {{ sale.totales?.total_venta.toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </template>
            <template v-else>
              <thead>
                <tr>
                  <th :width="hasDiscounts ? '12%' : '15%'" align="center">CANT</th>
                  <th :width="hasDiscounts ? '38%' : '45%'" align="left">DESCRIPCIÓN</th>
                  <th :width="hasDiscounts ? '16%' : '20%'" align="right">{{ hasDiscounts ? 'P.U.' : 'PRECIO' }}</th>
                  <th v-if="hasDiscounts" width="16%" align="right">DTO</th>
                  <th :width="hasDiscounts ? '18%' : '20%'" align="right">TOTAL</th>
                </tr>
              </thead>
              <tbody v-if="!isCustomerMode">
                <tr v-for="(item, index) in sale.items" :key="index" 
                    :class="{ 'menu-header': item.isMenuHeader, 'menu-product': item.isMenuProduct }">
                  <td>{{ item.cantidad }}</td>
                  <td align="left" :style="item.isMenuProduct ? 'font-size: 11px; color: #666;' : ''">
                    {{ item.descripcion }}<span v-if="freeAffectationLabel(item.codigo_tipo_afectacion_igv)" class="free-afc"> · {{ freeAffectationLabel(item.codigo_tipo_afectacion_igv) }}</span>
                  </td>
                  <td align="right">
                    {{ item.isMenuProduct ? '' : item.precio_unitario.toFixed(2) }}
                  </td>
                  <td v-if="hasDiscounts" align="right">
                    {{ item.isMenuProduct ? '' : getItemDiscount(item) }}
                  </td>
                  <td align="right">
                    {{ item.isMenuProduct ? '' : item.total_item.toFixed(2) }}
                  </td>
                </tr>
              </tbody>
              <tbody v-else v-for="customer in groupedByCustomer" :key="customer.customerName">
                <!-- Encabezado del cliente -->
                <tr style="background-color: #f0f0f0; font-weight: bold;">
                  <td colspan="6" align="center" style="padding: 4px; border-top: 1px solid #000; border-bottom: 1px solid #000;">
                    {{ customer.customerName.toUpperCase() }}
                  </td>
                </tr>
                <!-- Items del cliente -->
                <tr v-for="(item, index) in customer.items" :key="`${customer.customerName}-${index}`"
                    :class="{ 'menu-header': item.isMenuHeader, 'menu-product': item.isMenuProduct }">
                  <td>{{ item.isMenuProduct ? '' : item.cantidad }}</td>
                  <td align="left" :style="item.isMenuProduct ? 'font-size: 11px; color: #666;' : ''">
                    {{ item.descripcion }}<span v-if="freeAffectationLabel(item.codigo_tipo_afectacion_igv)" class="free-afc"> · {{ freeAffectationLabel(item.codigo_tipo_afectacion_igv) }}</span>
                  </td>
                  <td align="right">
                    {{ item.isMenuProduct ? '' : item.precio_unitario.toFixed(2) }}
                  </td>
                  <td v-if="hasDiscounts" align="right">
                    {{ item.isMenuProduct ? '' : getItemDiscount(item) }}
                  </td>
                  <td align="right">
                    {{ item.isMenuProduct ? '' : item.total_item.toFixed(2) }}
                  </td>
                </tr>
                <!-- Subtotal del cliente -->
                <tr style="font-weight: bold; font-style: italic;">
                  <td colspan="3" align="right">SUBTOTAL CLIENTE:</td>
                  <td v-if="hasDiscounts"></td>
                  <td align="right">{{ customer.total.toFixed(2) }}</td>
                </tr>
                <!-- Separador -->
                <tr>
                  <td colspan="6" style="border-bottom: 1px dashed #ccc; height: 8px;"></td>
                </tr>
              </tbody>
            </template>
            <tfoot>
              <tr v-if="Number(sale.totales?.total_operaciones_gravadas)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  OP. GRAVADAS:
                </td>
                <td align="right">
                  {{ sale.totales.total_operaciones_gravadas.toFixed(2) }}
                </td>
              </tr>
              <tr v-if="Number(sale.totales?.total_operaciones_exoneradas)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  OP. EXONERADAS:
                </td>
                <td align="right">
                  {{ sale.totales.total_operaciones_exoneradas.toFixed(2) }}
                </td>
              </tr>
              <tr v-if="Number(sale.totales.total_operaciones_gratuitas)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  OP. GRATUITAS:
                </td>
                <td align="right">
                  {{ sale.totales.total_operaciones_gratuitas.toFixed(2) }}
                </td>
              </tr>
              <tr v-if="Number(sale.totales.total_igv_operaciones_gratuitas)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  IGV OP. GRATUITAS (ref.):
                </td>
                <td align="right">
                  {{ Number(sale.totales.total_igv_operaciones_gratuitas).toFixed(2) }}
                </td>
              </tr>
              <tr v-if="Number(sale.totales.total_descuentos)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  DESCUENTO TOTAL:
                </td>
                <td align="right">
                  {{ sale.totales.total_descuentos.toFixed(2) }}
                </td>
              </tr>
              <tr v-if="Number(sale.totales.total_impuestos_bolsa_plastica)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">ICBPER:</td>
                <td align="right">
                  {{ sale.totales.total_impuestos_bolsa_plastica.toFixed(2) }}
                </td>
              </tr>
              <tr v-if="Number(sale.totales.total_igv)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">IGV:</td>
                <td align="right">
                  {{ sale.totales.total_igv.toFixed(2) }}
                </td>
              </tr>
              <tr>
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  IMPORTE TOTAL:
                </td>
                <td align="right">
                  {{ sale.totales.total_venta.toFixed(2) }}
                </td>
              </tr>
              <template v-if="isCredit">
                <tr v-if="creditDownPayment > 0">
                  <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                    ANTICIPO{{ paymentMethods ? ` (${paymentMethods})` : "" }} :
                  </td>
                  <td align="right">{{ creditDownPayment.toFixed(2) }}</td>
                </tr>
                <tr>
                  <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                    SALDO PENDIENTE :
                  </td>
                  <td align="right">{{ creditBalance.toFixed(2) }}</td>
                </tr>
              </template>
              <template v-else-if="hasMultiplePayments">
                <tr v-for="payment in multiplePayments" :key="payment.method">
                  <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                    {{ payment.method }} :
                  </td>
                  <td align="right">
                    {{ payment.amount.toFixed(2) }}
                  </td>
                </tr>
              </template>
              <tr v-else>
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  {{ singlePaymentMethodLabel }} :
                </td>
                <td align="right">
                  {{
                    data.payment_condition === 1
                      ? parseFloat(data.given_amount).toFixed(2)
                      : sale.totales.total_venta.toFixed(2)
                  }}
                </td>
              </tr>
              <tr v-if="Number(data.other_charges)">
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  OTROS CARGOS :
                </td>
                <td align="right">
                    {{ data.other_charges }}
                </td>
              </tr>
              <tr
                v-if="
                  !hasMultiplePayments &&
                  data.payment_condition === 1 &&
                  parseFloat(data.given_amount - data.amount)
                "
              >
                <td align="right" :colspan="!!hasDiscounts ? 4 : 3">
                  VUELTO :
                </td>
                <td align="right">
                  {{ parseFloat(data.given_amount - data.amount).toFixed(2) }}
                </td>
              </tr>
            </tfoot>
          </table>
          <div class="amount-text">SON {{ amountText }}</div>
          <div v-if="Number(sale.totales?.total_operaciones_gratuitas)" class="free-legal">
            TRANSFERENCIA GRATUITA DE UN BIEN Y/O SERVICIO PRESTADO GRATUITAMENTE
          </div>
        </div>
<!--<pre>-->
<!--          {{ data }}-->
<!--</pre>-->
          
        <div v-if="sale.codigo_tipo_documento !== '80'" class="ticket-footer">
          <div class="ticket-footer-extra">
            <div class="qr-code">
              <img :src="generateQR()" alt="qr" width="108" />
            </div>
            <div class="extra-info">
              <template v-if="showPaymentMethod">
                <div class="extra-info-label">MÉTODO DE PAGO:</div>
                <div class="extra-info-value">{{ paymentMethods }}</div>
              </template>
              <div class="extra-info-label">CONDICIÓN DE PAGO:</div>
              <div class="extra-info-value">{{ info[1] }}</div>
              <div class="extra-info-label">USUARIO:</div>
              <div class="extra-info-value">{{ info[0] }}</div>
              <div v-if="data.order_id" class="extra-info-label">PEDIDO:</div>
              <div v-if="data.order_id" class="extra-info-value">
                ORDEN N°{{ data.order_id }}
              </div>
              <div v-if="data.order_data" class="extra-info-value">
                {{
                  !data.order_data.table
                    ? !data.order_data.delivery_info
                      ? "PARA LLEVAR"
                      : "DELIVERY"
                    : tableStore.getTableByID(data.order_data.table).description
                }}
              </div>
            </div>
          </div>
          <div v-if="data.observations" style="text-align: left; font-weight: bold">
              <p>
                  OBSERVACIONES: {{ data.observations }}
              </p>
          </div>
          <div>
            Representación impresa del comprobante electrónico. Puede verificar
            utilizando su clave SOL{{ lookupUrl ? " o ingresando a:" : "." }}
          </div>
          <div v-if="lookupUrl" class="ticket-footer-url">
            {{ lookupUrl }}
          </div>
            <div v-if="settingsStore.business_settings?.sale?.show_amazon_legend">
              BIENES CONSUMIDOS/SERVICIOS PRESTADOS EN LA AMAZONIA PARA SER
              CONSUMIDAS EN LA MISMA
            </div>
        </div>
        <div v-else class="ticket-footer">
          <table>
            <thead>
              <tr>
                <th></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="showPaymentMethod">
                <td>MÉTODO DE PAGO:</td>
                <td>{{ paymentMethods }}</td>
              </tr>
              <tr>
                <td>CONDICIÓN DE PAGO:</td>
                <td>
                  {{ info[1] }}
                </td>
              </tr>
              <tr>
                <td>USUARIO:</td>
                <td>
                  {{ info[0] }}
                </td>
              </tr>
              <tr>
                <td>PEDIDO:</td>
                <td>ORDEN N°{{ data.order_id }}</td>
              </tr>
              <tr>
                <td></td>
                <td>
                  {{
                    !data.order_data.table
                      ? !data.order_data.delivery_info
                        ? settingsStore.business_settings.order?.fast_sale_format ? "VENTA RÁPIDA" : "PARA LLEVAR"  
                        : "DELIVERY"
                      : tableStore.getTableByID(data.order_data.table)
                          .description
                  }}
                </td>
              </tr>
              <tr>
                <td>OBSERVACIONES</td>
                <td>
                  {{
                    data.observations
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent, computed } from "vue";
import { useBusinessStore } from "@/store/modules/business";
import { useSettingsStore } from "@/store/modules/settings";
import { useTableStore } from "@/store/modules/table";
import { useSaleStore } from "@/store/modules/sale";
import { numeroALetras } from "@/hooks/numberText.js";
import { voucherLookupUrl } from "@/utils/voucherLookup";
import { freeAffectationLabel } from "@/utils/freeOperations";

import qr from "qrcode";
export default defineComponent({
  name: "DefaultPreset",
  props: {
    data: {
      type: Object,
    },
    isPrintMode: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const settingsStore = useSettingsStore();
    const businessStore = useBusinessStore();
    const tableStore = useTableStore();
    const saleStore = useSaleStore();

    const hasDiscounts = computed(() => {
      const detailsHave = props.data?.sale_details?.some(
        (detail) => !!Number(detail?.discount)
      );
      if (detailsHave) return true;
      try {
        const saleData = JSON.parse(props.data?.json_sale || "{}");
        const itemsHave = saleData?.items?.some(
          (item) => (item?.descuentos && item?.descuentos?.length > 0) || !!Number(item?.discount)
        );
        return !!itemsHave || !!Number(saleData?.totales?.total_descuentos);
      } catch (e) {
        return false;
      }
    });

    // Detectar si es modo clientes
    // Modificado por petición: El Boucher (Ticket final) NO debe separar por clientes.
    // Solo la pre-cuenta (PreviewPreset) debe hacerlo.
    const isCustomerMode = computed(() => false);

    // Agrupar items por cliente para modo clientes
    const groupedByCustomer = computed(() => {
      if (!isCustomerMode.value) return null;

      const groups = {};
      const saleDetails = props.data.original_sale_details || props.data.sale_details;
      const saleData = parseSale(); // Obtener los datos de venta aquí

      saleDetails.forEach((detail, index) => {
        const customerId = detail.customer.id || 'sin_cliente';
        const customerName = detail.customer.name || 'Sin cliente';

        if (!groups[customerId]) {
          groups[customerId] = {
            customerName,
            items: [],
            total: 0
          };
        }
        
        // Obtener el item correspondiente de saleData.items
        const saleItem = saleData.items[index];
        if (saleItem) {
          groups[customerId].items.push({
            ...saleItem,
            customerName
          });
          groups[customerId].total += saleItem.total_item;
        }
      });
      
      return Object.values(groups);
    });

    const parseSale = () => {
      let saleData = JSON.parse(props.data.json_sale);
      // Expandir menús para mostrar productos individuales
      if (settingsStore.business_settings.printer.detail_items) {
        const orderDetails = props.data?.order_data?.order_details || props.data?.order_details || [];
        
        // Crear items expandidos manualmente ya que el JSON de venta no los incluye
        const expandedItems = [];
        
        saleData.items?.forEach((saleItem) => {
          // Buscar si existe un menú correspondiente
          const menuDetail = orderDetails.find(orderDetail => 
            orderDetail.product_set && 
            parseFloat(orderDetail.product_set.price) === saleItem.total_item
          );
          
          if (menuDetail && menuDetail.product_set && menuDetail.product_set.items?.length > 0) {
            // Es un menú, expandir
            const menuName = menuDetail.product_set.menu_name || menuDetail.product_set.name || saleItem.descripcion;
            
            // Agregar encabezado del menú
            expandedItems.push({
              ...saleItem,
              descripcion: `${menuName} (Menú)`,
              isMenuHeader: true
            });
            
            // Agregar productos del menú
            menuDetail.product_set.items.forEach(menuItem => {
              if (menuItem.product && menuItem.quantity > 0) {
                expandedItems.push({
                  cantidad: menuItem.quantity,
                  descripcion: `  ↳ ${menuItem.product.name}`,
                  precio_unitario: parseFloat(menuItem.product.prices) || 0,
                  total_item: 0, // No mostrar total individual para productos de menú
                  isMenuProduct: true,
                  parentMenu: menuName
                });
              }
            });
          } else {
            // Producto regular
            expandedItems.push(saleItem);
          }
        });
        
        saleData.items = expandedItems;
      }
      
      return saleData;
    };

    const sale = parseSale();

    const title = () => {
      switch (String(sale.codigo_tipo_documento)) {
        case "01":
          return "FACTURA ELECTRÓNICA";
        case "03":
          return "BOLETA  DE VENTA ELECTRÓNICA";
        case "80":
        case "080":
          return "NOTA DE VENTA";
        default:
          console.error("tipo de documento inválido", sale.codigo_tipo_documento);
          return "";
      }
    };

    const info = sale.informacion_adicional.split("|");

    // Comprobantes de "Para llevar" anteriores guardaban la fecha de vencimiento en esta posición
    const infoMethod = /^\d{4}-\d{2}-\d{2}$/.test((info[2] || "").trim()) ? "" : (info[2] || "").trim();

    // Un crédito aún no se pagó: solo se muestra el anticipo (si lo hubo) y el saldo pendiente
    const isCredit = computed(() => Number(props.data?.payment_condition) === 2);
    const creditDownPayment = computed(() =>
      Math.min(Math.max(Number(props.data?.given_amount) || 0, 0), Number(sale.totales.total_venta) || 0)
    );
    const creditBalance = computed(() =>
      Math.max((Number(sale.totales.total_venta) || 0) - creditDownPayment.value, 0)
    );
    const showPaymentMethod = computed(() => !isCredit.value || creditDownPayment.value > 0);

    const normalizePayments = (payments = []) =>
      payments
        .filter((payment) => payment && Number(payment.amount) > 0)
        .map((payment) => ({
          method:
            payment.payment_method ||
            payment.method ||
            payment.description ||
            payment.payment_method_name ||
            "N/A",
          amount: Number(payment.amount),
        }));

    const multiplePayments = computed(() => {
      const jsonPayments = normalizePayments(sale.payments);
      if (jsonPayments.length) return jsonPayments;
      return normalizePayments(props.data.payments);
    });

    const hasMultiplePayments = computed(() => multiplePayments.value.length > 1);

    const paymentMethods = computed(() => {
      if (hasMultiplePayments.value) {
        return multiplePayments.value
          .map((payment) => `${payment.method} S/. ${payment.amount.toFixed(2)}`)
          .join(" | ");
      }
      return infoMethod || (showPaymentMethod.value ? singlePaymentMethodLabel.value : "");
    });

    const singlePaymentMethodLabel = computed(() => {
      if (multiplePayments.value.length === 1 && multiplePayments.value[0]?.method) {
        return String(multiplePayments.value[0].method).toUpperCase();
      }
      if (infoMethod !== "") {
        return infoMethod.toUpperCase();
      }
      const pmId = props.data?.payment_method;
      if (pmId) {
        const found = saleStore.getPaymentMethodsOptions?.find((p) => p.value === pmId);
        if (found?.label) return found.label.toUpperCase();
      }
      return "EFECTIVO";
    });

    const lookupUrl = computed(() => voucherLookupUrl(businessStore.business.website));

    const amountText = numeroALetras(
      sale.totales.total_venta.toFixed("2"),
      "SOLES"
    );

    const generateQR = () => {
      let code_qr;
      qr.toDataURL(
        `${businessStore.business.ruc}|${sale.serie_documento}|${sale.totales.total_igv}|${sale.hora_de_EMISIÓN}|${sale.datos_del_cliente_o_receptor.numero_documento}|${sale.numero_documento}|${sale.totales.total_venta}|${sale.datos_del_cliente_o_receptor.codigo_tipo_documento_identidad}|`,
        (err, code) => {
          if (err) return console.error("error occurred");
          code_qr = code;
        }
      );
      return code_qr;
    };

    const getItemDiscount = (item) => {
      if (!item || item.isMenuProduct) return '';
      if (item.descuentos && Array.isArray(item.descuentos) && item.descuentos.length > 0) {
        const monto = item.descuentos[0]?.monto;
        if (monto != null && Number(monto) > 0) {
          return Number(monto).toFixed(2);
        }
      }
      if (item.discount != null && Number(item.discount) > 0) {
        return Number(item.discount).toFixed(2);
      }
      const saleDetails = props.data?.original_sale_details || props.data?.sale_details;
      if (saleDetails && Array.isArray(saleDetails)) {
        const itemCode = (item.codigo_interno || item.code || '').trim().toUpperCase();
        const itemDesc = (item.descripcion || item.product_name || '').trim().toUpperCase();

        const matched = saleDetails.find((d) => {
          const code = (
            d.product_info?.code ||
            d.product?.code ||
            d.code ||
            d.product_code ||
            (d.product_set_id ? `MENU-${d.product_set_id}` : (d.product_set?.id ? `MENU-${d.product_set.id}` : ''))
          ).trim().toUpperCase();

          if (code && itemCode && code === itemCode) return true;

          const name = (
            d.product_name ||
            d.product_info?.name ||
            d.product?.name ||
            d.name ||
            ''
          ).trim().toUpperCase();

          if (name && itemDesc) {
            if (name === itemDesc) return true;
            if (
              itemDesc.startsWith(name + ' (') ||
              itemDesc.startsWith(name + ' [') ||
              itemDesc.startsWith(name + ' - ')
            ) {
              return true;
            }
          }
          return false;
        });
        if (matched && matched.discount != null && Number(matched.discount) > 0) {
          return Number(matched.discount).toFixed(2);
        }
      }
      return '0.00';
    };

    return {
      settingsStore,
      businessStore,
      tableStore,
      sale,
      title,
      info,
      paymentMethods,
      isCredit,
      creditDownPayment,
      creditBalance,
      showPaymentMethod,
      singlePaymentMethodLabel,
      multiplePayments,
      hasMultiplePayments,
      generateQR,
      amountText,
      lookupUrl,
      hasDiscounts,
      isCustomerMode,
      groupedByCustomer,
      getItemDiscount,
      freeAffectationLabel,
    };
  },
});
</script>

<style lang="scss" scoped>
.ticket {
  font-family: Arial, Helvetica, sans-serif;
  background-color: White;
  text-align: center;
  line-height: normal;

  .free-afc {
    font-size: 10px;
    color: #9a3412;
    font-weight: 700;
  }

  .free-legal {
    margin-top: 6px;
    font-size: 10px;
    font-weight: 700;
    text-align: center;
  }

  &-header {
    font-weight: bold;
    margin-bottom: 4px;
    &-logo {
      img {
        margin: 4px auto;
        max-width: 135px;
        height: auto;
      }
    }
    &-info {
      font-size: 11px;
    }
    &-title {
      font-size: 13px;
      margin-top: 4px;
    }
  }
  &-body {
    font-size: 11px;
    table td,
    th {
      vertical-align: top;
    }
    &-info {
      font-weight: bold;
      table {
        td {
          &:first-child {
            width: 37%;
            text-align: left;
          }
          &:last-child {
            width: 63%;
            text-align: left;
          }
        }
      }
    }
    &-details {
      table {
        table-layout: fixed;
        width: 100%;
        font-size: 9px;
        th {
          font-size: 9px;
          white-space: nowrap;
          padding: 1px 2px;
          letter-spacing: -0.2px;
        }
        td {
          padding: 1px 2px;
        }
        tfoot {
          font-weight: bold;
          td:last-child {
            white-space: nowrap;
          }
        }
        
        .menu-header {
          font-weight: bold;
          border-top: 1px solid #ddd;
        }
        
        .menu-product {
          font-style: italic;
        }
      }
    }

    .amount-text {
      font-weight: bold;
      font-size: 10px;
    }
  }
  &-footer {
    font-size: 9.5px;
    text-align: center;
    &-extra {
      display: flex;
    }
    .extra-info {
      text-align: left;
      margin-top: 8px;
      &-label {
        font-weight: bold;
      }
    }
    &-url {
      margin: 4px;
      font-weight: bold;
    }
    table {
      td {
        &:first-child {
          width: 50%;
          text-align: left;
        }
        &:last-child {
          width: 50%;
          font-weight: bold;
          text-align: right;
        }
      }
    }
  }
}
</style>
