import { http } from "@/api";
import { useBusinessStore } from "@/store/modules/business";
import { useUserStore } from "@/store/modules/user";

export async function getTills(branch) {
  return await http.get("tills/", {
    params: {
      branch: branch,
    },
  });
}

export async function getTillsByPageNumber(page, filterParams) {
  if (filterParams) {
    return await http.get("tills/", {
      params: {
        branch: filterParams.branch,
        opening_responsable__icontains: filterParams.opening_responsable,
        closing_responsable__icontains: filterParams.closing_responsable,
        opening_amount__icontains: filterParams.opening_amount,
        closing_amount__icontains: filterParams.closing_amount,
        created__range:
          filterParams.created !== null
            ? `${filterParams.created[0]} 00:00:00, ${filterParams.created[1]} 23:59:59`
            : null,
        modified__range:
          filterParams.modified !== null
            ? `${filterParams.modified[0]} 00:00:00, ${filterParams.modified[1]} 23:59:59`
            : null,
        page: page,
      },
    });
  } else {
    return await http.get("tills/", {
      params: {
        page: page,
      },
    });
  }
}

export async function filterTills(page, filterParams) {
  return await http.get("tills/", {
    params: {
      branch: filterParams.branch,
      opening_responsable__icontains: filterParams.opening_responsable,
      closing_responsable__icontains: filterParams.closing_responsable,
      opening_amount__icontains: filterParams.opening_amount,
      closing_amount__icontains: filterParams.closing_amount,
      created__range:
        filterParams.created !== null
          ? `${filterParams.created[0]} 00:00:00, ${filterParams.created[1]} 23:59:59`
          : null,
      modified__range:
        filterParams.modified !== null
          ? `${filterParams.modified[0]} 00:00:00, ${filterParams.modified[1]} 23:59:59`
          : null,
      page: page,
    },
  });
}

export async function retrieveCurrentTill() {
  const businessStore = useBusinessStore();
  const userStore = useUserStore();
  if (userStore.user.branchoffice) {
    return await http.get("tills/current/");
  } else {
    return await http.post("tills/current/", {
      branch: businessStore.currentBranch,
    });
  }
}

export async function getCurrentTillDetails(id) {
  return await http.get(`tills/${id}/details/`);
}

export async function retrieveTill(id) {
  return await http.get(`tills/${id}/`);
}

export async function createTill(till) {
  const businessStore = useBusinessStore();
  const userStore = useUserStore();
  return await http.post("tills/", {
    opening_responsable: till.opening_responsable,
    closing_responsable: "",
    opening_amount: till.opening_amount,
    closing_amount: "",
    opening_observations: till.opening_observations,
    closing_observations: "",
    branch: !userStore.user.branchoffice ? businessStore.currentBranch : null,
    status: true,
  });
}

export async function updateTill(idTill, till) {
  return await http.patch(`tills/${idTill}/`, {
    closure_cash_total: till.closure_cash_total,
    closing_responsable: till.closing_responsable,
    closing_amount: till.closing_amount,
    closing_observations: till.closing_observations,
    status: false,
  });
}

export async function getTillDetails() {
  return await http.get("till_details/");
}

/** Totales de la caja (JSON), con las mismas cifras que los reportes impresos. */
export async function getTillTotals(id) {
  return await http.get("till-payment-totals", { params: { till: id } });
}

export async function getTillReport(id) {
  return await http.get(`tills/${id}/till_report/`);
}

export async function getTillReportDetail(id) {
  return await http.get(`tills/${id}/till_report_second/`);
}

export async function getSimpleTillReport(id) {
  return await http.get(`tills/${id}/simple_till_report/`);
}

export async function getTillSaleReport(id) {
  return await http.get(`tills/${id}/sale_report/`);
}

export async function getTillMethodsReport(id) {
  return await http.get(`tills/${id}/methods_report/`);
}

export async function getAreaKardexReport(id) {
  return await http.get(`tills/${id}/areas_product_kardex/`);
}

export async function filterTillDetails(id, filterParams) {
  return await http.get(`tills/${id}/details/`, {
    params: {
      document__icontains: filterParams.document,
      description__icontains: filterParams.description,
      amount__icontains: filterParams.amount,
      concept: filterParams.concept,
      concept__concept_type: filterParams.concept_type,
      payment_method: filterParams.payment_method,
    },
  });
}

export async function retrieveTillDetail(id) {
  return await http.get(`till_details/${id}/`);
}

export async function createTillDetails(detail) {
  return await http.post("till_details/", {
    till: detail.till,
    document: detail.document,
    description: detail.description,
    payment_method: detail.payment_method,
    amount: detail.amount,
    concept: detail.concept,
    operation: detail.operation,
  });
}

export async function updateTillDetails(idTillDetail, detail) {
  return await http.put(`till_details/${idTillDetail}/`, {
    till: detail.till,
    document: detail.document,
    description: detail.description,
    payment_method: detail.payment_method,
    amount: detail.amount,
    concept: detail.concept,
    operation: detail.operation,
  });
}

export async function nullifyDetail(idTill) {
  return await http.delete(`till_details/${idTill}`);
}

export async function secureNullifyDetail(id, pass) {
  return await http.post(`till_details/${id}/secure_delete/`, {
    pass: pass,
  });
}

export async function getConcepts() {
  return await http.get("concepts/");
}

export async function createConcept(concept) {
  return await http.post("concepts/", {
    description: concept.description,
    concept_type: concept.concept_type,
  });
}

export async function updateConcept(idConcept, concept) {
  const payload = {
    description: concept.description,
    concept_type: concept.concept_type,
  };
  if (concept.is_disabled !== undefined) {
    payload.is_disabled = concept.is_disabled;
  }
  return await http.put(`concepts/${idConcept}/`, payload);
}

export async function deleteConcept(id) {
  return await http.delete(`concepts/${id}/`);
}

export async function getExcelReport(id, report, queryParams = null) {
  let baseRoute = "reports/";
  if (id) {
    baseRoute += `${id}/`;
  }
  if (report) {
    baseRoute += `${report}/`;
  }
  return await http.get(baseRoute, {
    responseType: "arraybuffer",
    params: !!queryParams && {
      date_range: !queryParams.date_range
        ? null
        : `${queryParams.date_range[0]},${queryParams.date_range[1]}`,
      has_stock: queryParams.has_stock,
      invoice_types: !queryParams.invoice_types
        ? null
        : transformInvoices(queryParams.invoice_types),
    },
  });
}

export async function sendTillReport(till) {
  return await http.get(`send_report/${till}/`);
}

export async function getTicketReport(id, report, queryParams = null) {
  let baseRoute = "reports/";
  if (id) {
    baseRoute += `${id}/`;
  }
  if (report) {
    baseRoute += `${report}/`;
  }
  return await http.get(baseRoute, {
    params: !!queryParams && {
      date_range: !queryParams.date_range
        ? null
        : `${queryParams.date_range[0]},${queryParams.date_range[1]}`,
      has_stock: queryParams.has_stock,
    },
  });
}

function transformInvoices(list) {
  let val = "";
  list.forEach((item) => (val += `${item},`));
  return val;
}
