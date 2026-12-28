<template>
  <n-modal :class="{
    'w-100': genericsStore.device === 'mobile',
    'w-75': genericsStore.device === 'tablet',
    'w-50': genericsStore.device === 'desktop',
  }" preset="card" :title="modalTitle" :mask-closable="false" :show="show" :on-close="() => $emit('update:show')">
    <n-spin :show="isLoadingData">
      <n-form :rules="formRules" :model="customer" ref="customerRef">
        <n-tabs type="line">
          <n-tab-pane name="info" tab="Información General">
            <n-grid responsive="screen" cols="6 s:6 m:24 l:24 xl:24 2xl:24" :x-gap="12">
              <n-form-item-gi label="Nombres" path="names" :span="12" @keypress="isLetterOrNumber($event)"
                ref="customer_name">
                <n-input v-model:value="customer.names" placeholder="" />
              </n-form-item-gi>
              <n-form-item-gi label="Tipo Documento" path="doc_type" :span="5">
                <n-select v-model:value="customer.doc_type" :options="documentOptions" :disabled="!!doc_type"
                  placeholder="" @update:value="(v) => (changeDocMax(v), resetValidation())" />
              </n-form-item-gi>
              <n-form-item-gi label="Nº Documento" :required="formRules.doc_num.required" path="doc_num" :span="7">
                <n-input-group>
                  <n-input v-model:value="customer.doc_num" :maxlength="docMaxLength" placeholder="" show-count
                    :allow-input="allowDocInput" @keypress="isNumber($event)" />
                  <n-popover placement="top-end" trigger="hover" :delay="750" :duration="500">
                    <template #trigger>
                      <n-button type="info" :disabled="!(
                        (customer?.doc_num?.length === 8 &&
                          customer.doc_type === '1') ||
                        (customer?.doc_num?.length === 11 &&
                          customer.doc_type === '6')
                      ) || isSearchingDoc
                        " :loading="isSearchingDoc" secondary @click="performSearchByDoc">
                        <n-icon>
                          <v-icon name="md-personsearch-round" />
                        </n-icon>
                      </n-button>
                    </template>
                    <span>Consultar DNI/RUC</span>
                  </n-popover>
                </n-input-group>
              </n-form-item-gi>
              <n-form-item-gi label="Correo" :span="12">
                <n-input v-model:value="customer.email" placeholder="" />
              </n-form-item-gi>
              <n-form-item-gi label="Fecha de Nacimiento" path="birthdate" :span="4">
                <date-picker v-model:formatted-value="customer.birthdate" title="Fecha de nacimiento" placeholder=""
                  year-select look-back :disabled="customer.doc_type === '6'" clearable />
              </n-form-item-gi>
              <n-form-item-gi label="Teléfono" :span="4">
                <n-input v-model:value="customer.phone" :maxlength="12" placeholder="" @keypress="isNumber($event)" />
              </n-form-item-gi>
              <n-form-item-gi label="Género" path="gender" :span="4">
                <n-radio-group v-model:value="customer.gender" name="genderGroup" :disabled="customer.doc_type === '6'">
                  <n-radio-button key="gender" value="F">F</n-radio-button>
                  <n-radio-button key="gender" value="M">M</n-radio-button>
                </n-radio-group>
              </n-form-item-gi>
            </n-grid>
          </n-tab-pane>
          <n-tab-pane name="addresses" tab="Direcciones">
            <n-h3>Registro de direcciones</n-h3>
            <n-grid responsive="screen" cols="6 s:6 m:12 l:24 xl:24 2xl:24" :x-gap="12">
              <template v-for="(address, index) in customer.addresses?.filter(dt => dt.is_disabled === false)"
                :key="index">
                <n-form-item-gi label="Dirección" :span="24">
                  <n-input-group>
                    <n-select style="width: 200px" :options="countriesOptions" default-value="PE" disabled></n-select>
                    <n-cascader separator=" ⏵ " :options="ubigeeOptions" v-model:value="address.ubigeo"
                      check-strategy="child" />
                    <n-input v-model:value="address.description" placeholder="" />
                    <n-popconfirm v-if="index > 0">
                      <template #trigger>
                        <n-button type="error" secondary>
                          <v-icon name="md-deletesweep-round" />
                        </n-button>
                      </template>
                      ¿Está seguro?
                      <template #action>
                        <n-button type="error" size="small" @click="popAddress(address, index)"> Sí</n-button>
                      </template>
                    </n-popconfirm>
                  </n-input-group>
                </n-form-item-gi>
              </template>
            </n-grid>
            <n-button class="w-100" type="info" dashed @click="addAddress">Agregar dirección</n-button>
          </n-tab-pane>
        </n-tabs>
      </n-form>
    </n-spin>
    <template #action>
      <n-space justify="end">
        <n-button v-if="!idCustomer" type="primary" :loading="isLoadingData" :disabled="isLoadingData"
          @click="performCreate" secondary>Registrar</n-button>
        <n-button v-else type="warning" :loading="isLoadingData" :disabled="isLoadingData" @click="performUpdate"
          secondary>Modificar</n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup>
import { ref, toRefs, watch, computed } from "vue";
import format from "date-fns/format";
import { isNumber, isLetterOrNumber } from "@/utils";
import { documentOptions, customerRules } from "@/utils/constants";
import {
  retrieveCustomer,
  createCustomer,
  updateCustomer,
  requestCustomerData,
} from "@/api/modules/customer";
import { useMessage } from "naive-ui";
import { useCustomerStore } from "@/store/modules/customer";
import { useBusinessStore } from "@/store/modules/business";
import { useGenericsStore } from "@/store/modules/generics";
import { http } from "@/api";

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
  idCustomer: {
    type: Number,
    default: 0,
  },
  doc_type: {
    type: String,
    default: null,
  },
  document: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["update:show", "on-success"]);

const message = useMessage();
const requestMessage = ref(null);
const customerStore = useCustomerStore();
const businessStore = useBusinessStore();
const genericsStore = useGenericsStore();
const { idCustomer, show, doc_type, document } = toRefs(props);

const modalTitle = ref("Registrar Cliente");
const isLoadingData = ref(false);
const isSearchingDoc = ref(false);
const customerRef = ref(null);
const customer_name = ref(null);

const customer = ref({
  names: null,
  doc_type: !doc_type.value ? "0" : doc_type.value,
  doc_num: "",
  email: null,
  phone: null,
  birthdate: null,
  gender: null,
  addresses: [
    {
      description: "",
      ubigeo: null,
      is_disabled: false,
    },
  ],
});

const docMaxLength = ref(20);
const countriesOptions = computed(() => customerStore.countries);
const ubigeeOptions = computed(() => customerStore.ubigee);

const allowDocInput = (value) => {
  if (customer.value.doc_type === "1" || customer.value.doc_type === "6") {
    return !value || /^\d+$/.test(value);
  }
  return true;
};

const formRules = computed(() => {
  let rules = { ...customerRules };
  rules.doc_num = {
    required: customer.value.doc_type !== "0",
    trigger: ["blur", "input"],
    validator(rule, value) {
      if (customer.value.doc_type !== "0" && (!value || !value.trim())) {
        return new Error("Número documento requerido");
      }
      if (customer.value.doc_type === "1" && value) {
        if (!/^\d+$/.test(value)) {
          return new Error("El DNI solo debe contener números");
        }
        if (value.length !== 8) {
          return new Error("El DNI debe tener 8 dígitos");
        }
      }
      if (customer.value.doc_type === "6" && value) {
        if (!/^\d+$/.test(value)) {
          return new Error("El RUC solo debe contener números");
        }
        if (value.length !== 11) {
          return new Error("El RUC debe tener 11 dígitos");
        }
      }
      return true;
    },
  };
  return rules;
});

const changeDocMax = () => {
  switch (customer.value.doc_type) {
    case "0":
      docMaxLength.value = 20;
      break;
    case "1":
      docMaxLength.value = 8;
      break;
    case "4":
      docMaxLength.value = 12;
      break;
    case "6":
      customer.value.birthdate = null;
      customer.value.gender = null;
      docMaxLength.value = 11;
      break;
    case "7":
      docMaxLength.value = 12;
      break;
    default:
      console.error("Error: Tipo de Documento inválido");
      break;
  }
};

const resetCustomer = () => {
  customer.value = {
    names: null,
    doc_type: customer.value.doc_type,
    doc_num: "",
    email: null,
    phone: null,
    birthdate: null,
    gender: null,
    addresses: [
      {
        description: "",
        ubigeo: null,
        is_disabled: false,
      },
    ],
  };
};

const resetValidation = () => {
  resetCustomer();
  if (customerRef.value) customerRef.value.restoreValidation();
};

// Convierte "YYYY-MM-DD" o "DD/MM/YYYY" a "dd/MM/yyyy"; si no hay fecha válida devuelve null
const parseBirthdate = (value) => {
  if (!value || typeof value !== "string") return null;
  let date = null;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const pe = value.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (iso) date = new Date(+iso[1], +iso[2] - 1, +iso[3]);
  else if (pe) date = new Date(+pe[3], +pe[2] - 1, +pe[1]);
  return date && !isNaN(date) ? format(date, "dd/MM/yyyy") : null;
};

const performSearchByDoc = async () => {
  if (customer.value.doc_num) {
    if (
      customer.value.doc_num.length === 8 ||
      customer.value.doc_num.length === 11
    ) {
      requestMessage.value = message.loading("Consultando documento...", {
        duration: 0,
      });
      isSearchingDoc.value = true;
      await requestCustomerData(customer.value.doc_num)
        .then((response) => {
          if (response.status === 200) {
            message.success("Éxito");
            if (customer.value.doc_num.length === 8) {
              const d = response.data || {};
              // La API no siempre trae todos los campos: armar el nombre con lo que haya
              customer.value.names =
                d.nombre_completo ||
                [d.nombres, d.apellido_paterno, d.apellido_materno].filter(Boolean).join(" ") ||
                customer.value.names;
              customer.value.birthdate = parseBirthdate(d.fecha_nacimiento);
              if (response.data.sexo === "FEMENINO") {
                customer.value.gender = "F";
              } else if (response.data.sexo === "MASCULINO") {
                customer.value.gender = "M";
              }
              customer.value.addresses = [
                {
                  description: response.data.direccion,
                  ubigeo: response.data.ubigeo_sunat,
                  is_disabled: false,
                },
              ];
            } else if (customer.value.doc_num.length === 11) {
              customer.value.names = response.data.nombre_o_razon_social;
              customer.value.addresses = [
                {
                  description: response.data.direccion,
                  ubigeo: response.data.ubigeo_sunat,
                  is_disabled: false,
                },
              ];
            }
          } else {
            message.error("Algo salió mal...");
          }
        })
        .catch((error) => {
          // Mostrar el motivo real que devuelve el backend (token rechazado, sin conexión, etc.)
          const data = error.response?.data;
          const detail = typeof data === "string" ? data : data?.detail;
          if (error.response && error.response.status === 404) {
            message.error(detail || "Documento no encontrado");
          } else {
            console.error(error);
            const status = error.response?.status;
            const fallback = status
              ? `Error ${status} al consultar el documento`
              : error.request && !error.response
                ? `Sin respuesta del servidor: ${error.message}`
                : `Error al procesar los datos del documento: ${error.message}`;
            message.error(detail || fallback, { duration: 8000, closable: true });
          }
        })
        .finally(() => {
          if (requestMessage.value) requestMessage.value.destroy();
          isSearchingDoc.value = false;
        });
    } else {
      message.error("Documento inválido");
    }
  } else {
    message.error("Documento inválido");
  }
};

const errorLabel = (field) => {
  switch (field) {
    case "names": return "Nombres";
    case "doc_type": return "Tipo Documento";
    case "doc_num": return "N° Documento";
    case "birthdate": return "Fecha de Nacimiento";
    case "email": return "Correo";
    case "phone": return "Teléfono";
    case "gender": return "Género";
    default: return null;
  }
};

const performCreate = (e) => {
  e.preventDefault();
  customerRef.value.validate(async (errors) => {
    if (!errors) {
      isLoadingData.value = true;
      customer.value.addresses.forEach((address) =>
        address.description = address.description.toUpperCase()
      );
      await createCustomer(customer.value).then((response) => {
        if (response.status === 201) {
          message.success("Cliente registrado!");
          emit("on-success", response.data);
        }
      }).catch((error) => {
        if (error.response && error.response.status === 400) {
          for (const value in error.response.data) {
            message.error(`${errorLabel(value)}: ${error.response.data[value][0]}`);
          }
        } else {
          console.error(error);
          message.error("Algo salió mal...");
        }
      }).finally(() => {
        isLoadingData.value = false;
      });
    } else {
      message.error("Datos incorrectos");
    }
  });
};

const performUpdate = (e) => {
  e.preventDefault();
  customerRef.value.validate(async (errors) => {
    if (!errors) {
      isLoadingData.value = true;
      customer.value.addresses.forEach((address) =>
        address.description = address.description.toUpperCase()
      );
      await updateCustomer(idCustomer.value, customer.value)
        .then((response) => {
          if (response.status === 202) {
            message.success("Cliente actualizado!");
            emit("on-success", response.data);
          }
        })
        .catch((error) => {
          if (error.response && error.response.status === 400) {
            for (const value in error.response.data) {
              message.error(`${errorLabel(value)}: ${error.response.data[value][0]}`);
            }
          } else {
            console.error(error);
            message.error("Algo salió mal...");
          }
        })
        .finally(() => {
          isLoadingData.value = false;
        });
    } else {
      message.error("Datos incorrectos");
    }
  });
};

const addAddress = () => {
  customer.value.addresses.push({
    description: "",
    ubigeo: null,
    is_disabled: false,
  });
};

const popAddress = async (address, idx) => {
  if (address.id) {
    const response = await http.delete(`/address/${address.id}/`);
    if (response.status === 202) {
      customer.value.addresses.splice(idx, 1);
      message.success("Direccion eliminada");
    }
  } else {
    customer.value.addresses.splice(idx, 1);
  }
};

watch(show, async () => {
  if (show.value === true && !!idCustomer.value) {
    modalTitle.value = "Modificar Cliente";
    isLoadingData.value = true;
    await retrieveCustomer(idCustomer.value).then((response) => {
      customer.value = response.data;
    }).catch((error) => {
      console.error(error);
      message.error("Algo salió mal...");
    }).finally(() => {
      isLoadingData.value = false;
    });
  } else if (show.value === true && (idCustomer.value === null || idCustomer.value === 0)) {
    modalTitle.value = "Registrar Cliente";
    customer.value = {
      names: null,
      doc_type: !doc_type.value ? "0" : doc_type.value,
      doc_num: "",
      email: null,
      phone: null,
      birthdate: null,
      gender: null,
      addresses: [
        {
          description: "",
          ubigeo: businessStore.business?.branchs?.[0]?.ubigeo || null,
          is_disabled: false,
        },
      ],
    };
    if (document.value) {
      if (document.value.length === 8) customer.value.doc_type = "1";
      else if (document.value.length === 11) customer.value.doc_type = "6";

      changeDocMax();
      customer.value.doc_num = document.value;
      await performSearchByDoc();
    } else {
      changeDocMax();
    }
  }
  if (doc_type.value !== null) {
    customer.value.doc_type = "6";
    changeDocMax();
  }
});
</script>

<style lang="scss" scoped></style>
