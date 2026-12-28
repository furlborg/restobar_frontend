import { http } from "@/api";
import { useSettingsStore } from "@/store/modules/settings";
import { useBusinessStore } from "@/store/modules/business";
import { useTillStore } from "@/store/modules/till";
import { useUserStore } from "@/store/modules/user";
import { normalizeExpirationSale } from "@/api/modules/sales";


export async function listOrders(filterParams) {
  return await http.get("orders/", {
    params: {
      till: filterParams?.till || undefined,
      created__range:
        filterParams?.created !== null && filterParams?.created !== undefined
          ? `${filterParams.created[0]} 00:00:00, ${filterParams.created[1]} 23:59:59`
          : null,
      take_aways: filterParams?.take_aways,
      tables: filterParams?.tables,
      deliverys: filterParams?.deliverys,
      status: filterParams?.status,
    },
  });
}

export async function retrieveOrder(id) {
  return await http.get(`orders/${id}`);
}

export async function listOrdersByPage(filterParams, page, pageSize) {
  if (filterParams) {
    return await http.get("orders/", {
      params: {
        till: filterParams?.till || undefined,
        created__range:
          filterParams?.created !== null && filterParams?.created !== undefined
            ? `${filterParams.created[0]} 00:00:00, ${filterParams.created[1]} 23:59:59`
            : null,
        take_aways: filterParams?.take_aways,
        tables: filterParams?.tables,
        deliverys: filterParams?.deliverys,
        status: filterParams?.status,
        page: page,
        page_size: pageSize,
      },
    });
  } else {
    return await http.get("orders/", {
      params: {
        page: page,
        page_size: pageSize,
      },
    });
  }
}

export async function updateOrderStatus(order, payments) {
  return await http.patch(`orders/${order}/`, {
    status: "2",
    payments: payments,
    update_status: true,
  });
}

export async function searchOrders(filterParams, page, pageSize) {
  return await http.get("orders/", {
    params: {
      till: filterParams?.till || undefined,
      created__range:
        filterParams?.created !== null && filterParams?.created !== undefined
          ? `${filterParams.created[0]} 00:00:00, ${filterParams.created[1]} 23:59:59`
          : null,
      take_aways: filterParams?.take_aways,
      tables: filterParams?.tables,
      deliverys: filterParams?.deliverys,
      status: filterParams?.status,
      page: page,
      page_size: pageSize,
    },
  });
}

export async function searchOrdersAnulate(filterParams, page, pageSize) {
  return await http.get("orders/canceled_list/", {
    params: {
      ...filterParams,
      page: page,
      page_size: pageSize,
    },
  });
}

export async function nullOrder(order, dataAnulate) {
  return await http.post(`orders/${order}/secure_delete/`, {
    ...dataAnulate
  }, { skipGlobalError: true });
}

export async function listOrderDetails(order) {
  return await http.get(`orders/${order}/details/`);
}

export async function takeAwayOrder(order_details, sale_data, user, salePayload = null) {
  const businessStore = useBusinessStore();
  const settingsStore = useSettingsStore();
  const tillStore = useTillStore();
  const userStore = useUserStore();
  let details = order_details
    .filter(order => order.product)
    .map((order) => ({
      product: order.product,
      quantity: order.quantity,
      initial_quantity: order.quantity,
      indication: order.indication || [],
      quick_indications: order.quick_indications || [],
    }));
  let order = {
    till: tillStore.currentTillID,
    order_details: details,
    product_sets: salePayload ? salePayload.sale_product_sets : [],
    order_type: sale_data.delivery_info ? "D" : "P",
    delivery_info: sale_data.delivery_info,
    ask_for: sale_data.ask_for,
    user: !user ? null : user,
    status:
      sale_data.delivery_info || userStore.user.role === "MOZO"
        ? "1"
        : settingsStore.business_settings.order.pending_takeaway
        ? "1"
        : "2",
  };
  // Verificar y formatear el total_igv para asegurar que es un string con dos decimales
  const safeIgvValue = parseFloat(sale_data.total_igv || sale_data.igv_amount || 0).toFixed(2);
  
  console.log("API - total_igv recibido:", sale_data.total_igv, 
              "- igv_amount recibido:", sale_data.igv_amount,
              "- valor formateado:", safeIgvValue);
  
  let sale = {
    order: sale_data.order,
    serie: sale_data.serie,
    number: sale_data.number,
    date_sale: sale_data.date_sale,
    count: sale_data.count,
    amount: sale_data.amount,
    given_amount: sale_data.given_amount,
    invoice_type: sale_data.invoice_type,
    payment_method: sale_data.payment_method,
    payment_condition: sale_data.payment_condition,
    expiration_sale: normalizeExpirationSale(sale_data.expiration_sale, sale_data.payment_condition),
    customer: sale_data.customer === 0 ? null : sale_data.customer,
    address: sale_data.address,
    branch_office: !userStore.user.branchoffice
      ? businessStore.currentBranch
      : null,
    discount: sale_data.discount,
    icbper: parseFloat(sale_data.icbper || 0).toFixed(2),
    other_charges: parseFloat(sale_data.other_charges || 0).toFixed(2),
    observations: sale_data.observations,
    sale_details: sale_data.sale_details,
    product_sets: salePayload ? salePayload.sale_product_sets : [],
    till: tillStore.currentTillID,
    payments: sale_data.payments,
    do_update: sale_data.do_update,
    is_change: sale_data.is_change,
    taxed_amount: Number(sale_data.taxed_amount || 0).toFixed(2),
    exempt_amount: Number(sale_data.exempt_amount || 0).toFixed(2),
    free_amount: Number(sale_data.free_amount || 0).toFixed(2),
    igv_amount: Number(sale_data.igv_amount || 0).toFixed(2),
    total_igv: safeIgvValue,
    free_authorization: sale_data.free_authorization || null,
  };
  // Asegurar que total_igv esté presente y formateado correctamente
  const total_igv = typeof sale.total_igv === 'number' ? sale.total_igv.toFixed(2) : sale.total_igv || "0.00";
  
  // Format monetary values consistently
  const formattedSale = {
    ...sale,
    total_igv: total_igv
  };
  
  // Log completo de la estructura que se está enviando
  console.log("Enviando orden al backend:", {
    order: order,
    sale: formattedSale,
    total_igv: total_igv
  });
  
  // Enviar tanto en el objeto sale como en el nivel principal para asegurar que el backend lo reciba
  const payload = {
    order,
    sale: formattedSale,
    total_igv: formattedSale.total_igv,
    // D1: el backend lee la autorización del nivel superior (SaleSerializer.create).
    free_authorization: sale_data.free_authorization || null,
  };
  
  console.log("Payload final enviado a API:", payload);
  
  return await http.post("orders/take_away/", payload);
}

export async function retrieveOrderTicket(id) {
  return await http.get(`orders/${id}/order_ticket/`);
}

export async function listProductPreparation(params = {}) {
  return await http.get("product-preparation/", { params });
}

export async function updateProductPreparation(id, status) {
  return await http.patch(`product-preparation/${id}/`, {
    status: status,
  });
}

export async function dispatchOrderPreparations(orderId) {
  return await http.post("product-preparation/dispatch_order/", {
    order_id: orderId,
  });
}

export async function reopenOrderPreparations(orderId) {
  return await http.post("product-preparation/reopen_order/", {
    order_id: orderId,
  });
}

export async function startOrderPreparations(orderId) {
  return await http.post("product-preparation/start_order/", {
    order_id: orderId,
  });
}

// Catálogo de motivos de anulación (FLZ-MER-01). Cada motivo fija su destino (STOCK/WASTE/CHOICE).
export async function listCancellationReasons() {
  return await http.get("cancellation-reasons/");
}

// Gestión de motivos de merma (permiso manage_waste_reasons): todos los motivos
// WASTE/CHOICE, activos e inactivos, con `uses` y `protected`.
export async function listManageReasons() {
  return await http.get("cancellation-reasons/", { params: { manage: 1 } });
}

export async function createReason(data) {
  return await http.post("cancellation-reasons/", data, { skipGlobalError: true });
}

export async function updateReason(id, data) {
  return await http.patch(`cancellation-reasons/${id}/`, data, { skipGlobalError: true });
}
