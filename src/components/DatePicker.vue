<template>
  <picker-input v-bind="$attrs" :value="shownValue" :placeholder="placeholder" :disabled="disabled"
    :clearable="clearable && Boolean(shownValue)" @open="open" @clear="apply(null)" />
  <date-picker-modal v-model:show="show" :title="title" :hint="hint" :anchor="anchor" :selected="[draft]"
    :is-date-disabled="isDateDisabled" :shortcuts="shortcutButtons" :look-back="lookBack" :clearable="clearable"
    :confirm-disabled="!draft || isInvalid" @select="selectDay" @shortcut="(shortcut) => selectDay(shortcut.day())"
    @confirm="apply(draft)" @clear="apply(null)">
    <template #fields>
      <day-input :day="draft" v-model:invalid="isInvalid" :is-date-disabled="isDateDisabled" @update:day="selectDay" />
      <n-time-picker v-if="withTime" :value="draft?.getTime()" format="HH:mm" :actions="['confirm']"
        :input-readonly="isTouch" @update:value="changeTime">
        <template #icon><v-icon name="md-accesstime-round" /></template>
      </n-time-picker>
      <n-select v-if="yearSelect" :value="anchor.getFullYear()" :options="YEAR_OPTIONS" aria-label="Año"
        @update:value="goToYear" />
    </template>
  </date-picker-modal>
</template>

<script setup>
// Una fecha (date) o una fecha con hora (datetime), elegida en la ventana de DatePickerModal.
// `formatted-value` entra y sale como texto con `value-format`; en pantalla no se muestran los segundos.
import { computed, ref } from "vue";
import { NTimePicker } from "naive-ui";
import { format, isSameDay, isValid, parse, setYear, startOfDay } from "date-fns";
import { DATE_FORMAT, DATE_TIME_FORMAT, withDay } from "@/utils/calendarMonth";
import { useFormItemChange } from "@/composables/useFormItemChange";
import DatePickerModal from "./DatePickerModal.vue";
import DayInput from "./DayInput.vue";
import PickerInput from "./PickerInput.vue";

defineOptions({ inheritAttrs: false });

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 111 }, (_, index) => ({
  label: String(CURRENT_YEAR - index),
  value: CURRENT_YEAR - index,
}));

const props = defineProps({
  type: { type: String, default: "date" },
  formattedValue: { type: String, default: undefined },
  valueFormat: { type: String, default: undefined },
  title: { type: String, default: "Elegir fecha" },
  hint: { type: String, default: "" },
  placeholder: { type: String, default: "Elegir fecha" },
  isDateDisabled: { type: Function, default: () => false },
  // [{ label, day: () => Date }]
  shortcuts: { type: Array, default: () => [] },
  lookBack: { type: Boolean, default: false },
  // Lista de años, para fechas lejanas como el nacimiento
  yearSelect: { type: Boolean, default: false },
  clearable: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(["update:formattedValue"]);

const notifyFormItem = useFormItemChange();
const isTouch = window.matchMedia("(pointer: coarse)").matches;
const show = ref(false);
const draft = ref(null);
const anchor = ref(new Date());
const isInvalid = ref(false);
// Lo elegido cuando la pantalla no enlaza ningún valor
const ownValue = ref(null);

const withTime = computed(() => props.type === "datetime");
const textFormat = computed(() => props.valueFormat ?? (withTime.value ? DATE_TIME_FORMAT : DATE_FORMAT));
const selectedDate = computed(() => {
  const text = props.formattedValue === undefined ? ownValue.value : props.formattedValue;
  const date = text ? parse(text, textFormat.value, new Date()) : null;
  return date && isValid(date) ? date : null;
});
const shownValue = computed(() =>
  selectedDate.value ? format(selectedDate.value, withTime.value ? "dd/MM/yyyy HH:mm" : DATE_FORMAT) : ""
);
const shortcutButtons = computed(() =>
  props.shortcuts.map((shortcut) => ({
    ...shortcut,
    active: Boolean(draft.value) && isSameDay(shortcut.day(), draft.value),
  }))
);

const selectDay = (day) => {
  draft.value = withTime.value ? withDay(draft.value, day) : startOfDay(day);
  anchor.value = draft.value;
};
const changeTime = (time) => {
  if (time !== null) draft.value = new Date(time);
};
const goToYear = (year) => {
  anchor.value = setYear(anchor.value, year);
};

const open = () => {
  const now = new Date();
  draft.value = selectedDate.value ?? (withTime.value ? now : null);
  anchor.value = draft.value ?? now;
  isInvalid.value = false;
  show.value = true;
};
const apply = (date) => {
  ownValue.value = date && format(date, textFormat.value);
  emit("update:formattedValue", ownValue.value);
  notifyFormItem();
  show.value = false;
};
</script>
