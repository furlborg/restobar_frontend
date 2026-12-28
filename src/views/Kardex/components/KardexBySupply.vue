<template>
  <n-grid class="kardex-grid" responsive="screen" cols="10 s:10 m:10 l:10 xl:10 2xl:10" :x-gap="12">
    <n-gi :span="3">
      <n-card :bordered="false" embedded>
        <n-space class="mb-2">
          <n-radio key="1" value="product" :checked="checkedValue == 'product'" @change="
            () => {
              checkedValue = 'product';
            }
          " @update:checked="listProducts()">Productos</n-radio>
          <n-radio key="2" value="supplie" :checked="checkedValue == 'supplie'" @change="
            () => {
              checkedValue = 'supplie';
            }
          " @update:checked="listSupplies()">Insumos</n-radio>
        </n-space>
        <n-form>
          <n-input-group>
            <n-input placeholder="Buscar..." v-model:value="textSearch" @keyup.enter="debouncedSearchItem(textSearch)">
              <template #prefix>
                <n-icon style="margin-top: -4px">
                  <v-icon name="md-search-round" /></n-icon>
              </template>
            </n-input>
            <!-- <n-button type="info">
              <v-icon name="md-search-round" @click="searchItem(textSearch)" />
            </n-button> -->
          </n-input-group>
        </n-form>
        <n-spin size="small" :show="loadingList">
          <n-scrollbar class="mt-2 pe-3 listItems" style="height: 625px">
            <n-list class="mt-0">
              <n-list-item v-for="(item, index) in dataList" :key="index" @click="selectKardex(item.id, item.name)">
                <template #prefix>
                  <n-text>{{ index + 1 }}</n-text>
                </template>
                <n-text>{{ item.name }} </n-text>
              </n-list-item>
            </n-list>
          </n-scrollbar>
        </n-spin>
      </n-card>
    </n-gi>
    <n-gi :span="7">
      <n-card class="kardex-detail-card" :title="ProductInstance.product">
        <template #header-extra>
          <!-- FLZ-REP-07: filtro por concepto (sin selección, el kardex se ve igual que antes). -->
          <n-select v-model:value="conceptFilter" multiple clearable size="small" placeholder="Concepto"
            :options="conceptOptions" max-tag-count="responsive" class="me-2" style="min-width: 180px; max-width: 260px" />
          <n-date-picker type="datetimerange" size="small" value-format="yyyy-MM-dd HH:mm:ss"
            v-model:formatted-value="dateSearch" :default-time="['00:00:00', '23:59:59']" clearable />
          <n-button :disabled="ProductInstance.id ? false : true" class="ms-2" type="info" size="small" @click="
            selectKardex(
              ProductInstance.id,
              ProductInstance.product,
              dateSearch
            )
            ">
            <v-icon name="md-search-round" />
            Buscar
          </n-button>

          <n-button :disabled="ProductInstance.id ? false : true" class="ms-2" size="small" @click="generateReport">
            <v-icon name="vi-file-type-excel" />
          </n-button>
          <!-- <n-dropdown trigger="click" :options="options" placement="bottom-end" :show-arrow="true">
            <n-button class="ms-2" type="info" size="small">
              <v-icon name="md-download-round" />
            </n-button>
          </n-dropdown> -->
        </template>
        <n-grid responsive="screen" cols="3" :x-gap="6" :style="{ opacity: isStockControlDisabled ? 0.5 : 1 }">
          <n-gi>
            <div class="px-2" style="background-color: HoneyDew">
              <n-space justify="space-around" align="center">
                <n-text>Entradas</n-text>
                <div class="fs-4">{{ isStockControlDisabled ? 0 : total.ingress }}</div>
              </n-space>
            </div>
          </n-gi>
          <n-gi>
            <div class="px-2" style="background-color: LavenderBlush">
              <n-space justify="space-around" align="center">
                <n-text>Salidas</n-text>
                <div class="fs-4">{{ isStockControlDisabled ? 0 : total.egress }}</div>
              </n-space>
            </div>
          </n-gi>
          <n-gi>
            <div class="px-2" style="background-color: LightCyan">
              <n-space justify="space-around" align="center">
                <n-text>Stock</n-text>
                <div class="fs-4">{{ isStockControlDisabled ? 0 : total.total.toFixed(3) }}</div>
              </n-space>
            </div>
          </n-gi>
        </n-grid>
        <n-data-table class="mt-2" style="height: 618px" size="tiny" :columns="columns" :data="dataKardex"
          :loading="loadingData" flex-height />
      </n-card>
    </n-gi>
  </n-grid>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { useDebounce } from "@/composables/useDebounce";
import { createKardexBySupplyColumns } from "@/utils/constants";
import { renderIcon } from "@/utils";
import { getSupplies } from "@/api/modules/supplies";
import { getSuplieKardex, getProductKardex } from "@/api/modules/kardex";
import { getProducts, searchProduct, getInventoryConcepts } from "@/api/modules/products";
import { useRoute } from "vue-router";
import { useMessage } from "naive-ui";
import { getExcelReport } from "@/api/modules/tills";
import format from "date-fns/format";

const checkedValue = ref("product");
const message = useMessage();
const dataList = ref([]);
const dataKardex = ref([]);
const textSearch = ref("");
const dateSearch = ref(null);
const loadingList = ref(false);
const loadingData = ref(false);
const ProductInstance = ref({
  product: "PRODUCTO",
  id: null,
});
const total = ref({
  ingress: 0,
  egress: 0,
  total: 0,
});

// Variable para detectar si el control de stock está desactivado
const isStockControlDisabled = ref(false);

// FLZ-REP-07: conceptos seleccionados (por nombre: estables entre instalaciones).
const route = useRoute();
const conceptFilter = ref([]);
const conceptOptions = ref([]);
const conceptQuery = () =>
  conceptFilter.value.length ? `&concept=${encodeURIComponent(conceptFilter.value.join(","))}` : "";
const lastBalanceOf = (rows) => {
  const val = rows.length ? rows[rows.length - 1]?.balance : 0;
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
};

const loadConcepts = () => {
  getInventoryConcepts()
    .then((response) => {
      const rows = response.data?.results || response.data || [];
      conceptOptions.value = rows.map((row) => ({ label: row.concept, value: row.concept }));
    })
    .catch((error) => console.error(error));
};

onMounted(() => {
  listProducts();
  loadConcepts();
  // "Ver en kardex" desde Mermas: /kardex?product=ID&name=NOMBRE&concept=MERMA
  const { product, name, concept } = route.query;
  if (product) {
    conceptFilter.value = concept ? String(concept).split(",") : [];
    selectKardex(Number(product), name || "PRODUCTO");
  }
});

const listProducts = () => {
  loadingList.value = true;
  getProducts()
    .then((response) => {
      dataList.value = response.data.results;
    })
    .finally(() => {
      loadingList.value = false;
    });
};

const listSupplies = (search) => {
  loadingList.value = true;
  let filter = "supplies/";
  if (search) {
    filter = "supplies/" + search;
  }
  getSupplies(filter)
    .then((response) => {
      dataList.value = response.data.results;
    })
    .finally(() => {
      loadingList.value = false;
    });
};

const selectKardex = (id, prod, date) => {
  loadingData.value = true;
  total.value.ingress = 0;
  total.value.egress = 0;
  total.value.total = 0;
  isStockControlDisabled.value = false; // Reset del estado
  ProductInstance.value.id = id;
  ProductInstance.value.product = prod;

  if (checkedValue.value == "product") {
    let filter = `?product=${id}`;
    if (date) {
      filter += `&dfrom=${date[0]}&dto=${date[1]}`;
    }
    getProductKardex(filter + conceptQuery())
      .then((response) => {
        const rows = Array.isArray(response.data) ? response.data : [];
        dataKardex.value = [...rows].reverse();
        const toNumber = (val) => {
          if (val === null || val === undefined) return 0;
          if (typeof val === "string" && val.trim() === "") return 0;
          const num = Number(val);
          return Number.isFinite(num) ? num : 0;
        };
        const hasNumericMovement = rows.some((v) => {
          if (v?.ingress === null || v?.ingress === undefined) {
            return (
              v?.egress !== null &&
              v?.egress !== undefined &&
              Number.isFinite(Number(v.egress))
            );
          }
          if (typeof v.ingress === "string" && v.ingress.trim() === "") return false;
          return Number.isFinite(Number(v.ingress)) || Number.isFinite(Number(v.egress));
        });
        const lastBalance = rows.length ? toNumber(rows[rows.length - 1]?.balance) : 0;

        rows.map(function (v) {
          total.value.ingress =
            v.type == "0" ? total.value.ingress + 1 : total.value.ingress;
          total.value.egress =
            v.type == "1" ? total.value.egress + 1 : total.value.egress;
        });
        total.value.total = lastBalance;
        // Con filtro de concepto, la última fila no es el stock actual: se toma del kardex completo.
        if (conceptQuery()) {
          (checkedValue.value == "product" ? getProductKardex(filter) : getSuplieKardex(filter))
            .then((all) => {
              total.value.total = lastBalanceOf(Array.isArray(all.data) ? all.data : []);
            })
            .catch((error) => console.error(error));
        }

        if (!hasNumericMovement && !Number.isFinite(lastBalance)) {
          isStockControlDisabled.value = true;
        }
      })
      .catch((error) => {
        console.error(error);
        message.error("Algo salió mal...");
      });
  } else {
    let filter = `?supplie=${id}`;
    if (date) {
      filter += `&dfrom=${date[0]}&dto=${date[1]}`;
    }
    getSuplieKardex(filter + conceptQuery())
      .then((response) => {
        const rows = Array.isArray(response.data) ? response.data : [];
        dataKardex.value = [...rows].reverse();
        const toNumber = (val) => {
          if (val === null || val === undefined) return 0;
          if (typeof val === "string" && val.trim() === "") return 0;
          const num = Number(val);
          return Number.isFinite(num) ? num : 0;
        };
        const hasNumericMovement = rows.some((v) => {
          if (v?.ingress === null || v?.ingress === undefined) {
            return (
              v?.egress !== null &&
              v?.egress !== undefined &&
              Number.isFinite(Number(v.egress))
            );
          }
          if (typeof v.ingress === "string" && v.ingress.trim() === "") return false;
          return Number.isFinite(Number(v.ingress)) || Number.isFinite(Number(v.egress));
        });
        const lastBalance = rows.length ? toNumber(rows[rows.length - 1]?.balance) : 0;

        rows.map(function (v) {
          total.value.ingress =
            v.type == "0" ? total.value.ingress + 1 : total.value.ingress;
          total.value.egress =
            v.type == "1" ? total.value.egress + 1 : total.value.egress;
        });
        total.value.total = lastBalance;
        // Con filtro de concepto, la última fila no es el stock actual: se toma del kardex completo.
        if (conceptQuery()) {
          (checkedValue.value == "product" ? getProductKardex(filter) : getSuplieKardex(filter))
            .then((all) => {
              total.value.total = lastBalanceOf(Array.isArray(all.data) ? all.data : []);
            })
            .catch((error) => console.error(error));
        }

        if (!hasNumericMovement && !Number.isFinite(lastBalance)) {
          isStockControlDisabled.value = true;
        }
      })
      .catch((error) => {
        console.log(error);
        message.error("Algo salió mal...");
      });
  }
  setTimeout(() => (loadingData.value = false), 250);
};

const searchItem = (filter) => {
  if (checkedValue.value == "product") {
    loadingList.value = true;
    searchProduct(filter)
      .then((response) => {
        dataList.value = response.data.results;
      })
      .catch((error) => {
        console.error(error);
        message.error("Algo salió mal...");
      })
      .finally(() => {
        loadingList.value = false;
      });
  } else {
    let search = `?search=${filter}`;
    listSupplies(search);
  }
};

const { debounced: debouncedSearchItem } = useDebounce(searchItem, 300);

// const options = ref([
//   {
//     label: "PDF",
//     key: "PDF",
//     icon: renderIcon("vi-file-type-pdf2"),
//   },
//   {
//     label: "Excel",
//     key: "Excel",
//     icon: renderIcon("vi-file-type-excel"),
//   },
// ]);

const generateReport = async () => {
  await getExcelReport(ProductInstance.value.id, "product_movements", {
    date_range: dateSearch.value,
  })
    .then((response) => {
      if (response.status === 200) {
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute(
          "download",
          `Reporte Kardex Producto ${format(
            new Date(Date.now()),
            "yyyy-MM-dd"
          )}.xlsx`
        );
        document.body.appendChild(link);
        link.click();
      }
    })
    .catch((error) => {
      console.error(error);
      message.error("Algo salió mal");
    });
};

const columns = createKardexBySupplyColumns();
</script>

<style>
.listItems:hover {
  cursor: pointer;
  -webkit-user-select: none;
  -moz-user-select: none;
  -khtml-user-select: none;
  -ms-user-select: none;
}

/* Solo celular: lista arriba y detalle abajo (en PC se mantienen las 2 columnas) */
@media (max-width: 768px) {
  .kardex-grid {
    grid-template-columns: minmax(0, 1fr) !important;
    row-gap: 12px;
  }

  .kardex-grid > * {
    grid-column: 1 / -1 !important;
  }

  .kardex-grid .listItems {
    height: 240px !important;
  }

  .kardex-grid .kardex-detail-card .n-data-table {
    height: 420px !important;
  }

  .kardex-grid .kardex-detail-card .n-card-header__extra {
    flex-basis: 100%;
  }

  .kardex-grid .kardex-detail-card .n-card-header__extra .n-date-picker {
    flex: 1 1 100%;
    min-width: 0;
    margin-bottom: 6px;
  }
}
</style>
