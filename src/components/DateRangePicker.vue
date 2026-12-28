<template>
  <picker-input v-bind="$attrs" class="date-range-picker" pair separator="→" :value="shownValue"
    :placeholder="['Desde', 'Hasta']" :clearable="clearable && Boolean(range)" @open="open" @clear="apply(null)" />
  <date-picker-modal v-model:show="show" title="Elegir fechas" :hint="HINT" :anchor="anchor" :selected="marked"
    :is-date-disabled="isDateDisabled" :shortcuts="shortcutButtons" look-back year-nav :clearable="clearable"
    :confirm-disabled="!start || isStartInvalid || isEndInvalid" @select="selectDay" @hover="(day) => (hovered = day)"
    @shortcut="({ days }) => apply(days)" @confirm="confirm" @clear="apply(null)">
    <template #fields>
      <div class="date-range-picker__field">
        <day-input :day="start" v-model:invalid="isStartInvalid" placeholder="Desde"
          :is-date-disabled="isDateDisabled" @update:day="typeStart" />
        <n-time-picker v-if="withTime" v-model:value="startTime" v-bind="timeProps" />
      </div>
      <div class="date-range-picker__field">
        <day-input :day="end" v-model:invalid="isEndInvalid" placeholder="Hasta"
          :is-date-disabled="isDateDisabled" @update:day="typeEnd" />
        <n-time-picker v-if="withTime" v-model:value="endTime" v-bind="timeProps" />
      </div>
    </template>
  </date-picker-modal>
</template>

<script setup>
// Filtro por rango de fechas (daterange) o de fechas con hora (datetimerange), elegido en una ventana.
// Mantiene los nombres de n-date-picker: `value` en timestamps o `formatted-value` en texto con `value-format`.
import { computed, ref } from "vue";
import { NTimePicker } from "naive-ui";
import { endOfDay, format as formatDate, isSameDay, startOfDay } from "date-fns";
import { DATE_FORMAT, DATE_TIME_FORMAT } from "@/utils/calendarMonth";
import { useFormItemChange } from "@/composables/useFormItemChange";
import { buildRangeShortcuts, pickDay, readRange, withTimeOf } from "@/utils/dateRange";
import DatePickerModal from "./DatePickerModal.vue";
import DayInput from "./DayInput.vue";
import PickerInput from "./PickerInput.vue";

defineOptions({ inheritAttrs: false });

const HINT = "Toca el primer y el último día. Para un solo día, tócalo y confirma.";

const props = defineProps({
  type: { type: String, default: "daterange" },
  value: { type: Array, default: undefined },
  formattedValue: { type: Array, default: undefined },
  format: { type: String, default: undefined },
  valueFormat: { type: String, default: undefined },
  isDateDisabled: { type: Function, default: () => false },
  // { "Hoy": () => [inicio, fin] }
  shortcuts: { type: Object, default: undefined },
  clearable: { type: Boolean, default: false },
});
const emit = defineEmits(["update:value", "update:formattedValue"]);

const notifyFormItem = useFormItemChange();
const isTouch = window.matchMedia("(pointer: coarse)").matches;
const timeProps = { format: "HH:mm", actions: ["confirm"], inputReadonly: isTouch };

const withTime = computed(() => props.type === "datetimerange");
const textFormat = computed(
  () => props.valueFormat ?? props.format ?? (withTime.value ? DATE_TIME_FORMAT : DATE_FORMAT)
);

// Valor propio para las pantallas que solo escuchan el cambio y no lo pasan de vuelta
const ownRange = ref(null);
const isControlled = computed(() => props.value !== undefined || props.formattedValue !== undefined);
const range = computed(() =>
  isControlled.value ? readRange(props.value, props.formattedValue, textFormat.value) : ownRange.value
);
const shownValue = computed(() => {
  const shownFormat = withTime.value ? "dd/MM/yyyy HH:mm" : DATE_FORMAT;
  return range.value ? range.value.map((date) => formatDate(date, shownFormat)) : ["", ""];
});

const show = ref(false);
const start = ref(null);
const end = ref(null);
const startTime = ref(0);
const endTime = ref(0);
const hovered = ref(null);
const anchor = ref(new Date());
const isStartInvalid = ref(false);
const isEndInvalid = ref(false);

/** Lo que se pinta: con un solo día elegido, el tramo hasta el día bajo el cursor. */
const marked = computed(() => {
  if (!start.value || end.value || !hovered.value) return [start.value, end.value];
  return pickDay({ start: start.value, end: null }, hovered.value);
});

const shortcutButtons = computed(() =>
  Object.entries(props.shortcuts ?? buildRangeShortcuts()).map(([label, getRange]) => {
    const days = getRange().map((time) => startOfDay(time));
    const active = Boolean(start.value && end.value) && isSameDay(days[0], start.value) && isSameDay(days[1], end.value);
    return { label, days, active };
  })
);

const setDays = ([from, to]) => {
  start.value = from;
  end.value = to;
  hovered.value = null;
  anchor.value = to ?? from ?? anchor.value;
};
const selectDay = (day) => setDays(pickDay({ start: start.value, end: end.value }, day));
const typeStart = (day) => setDays([day, end.value && end.value >= day ? end.value : null]);
const typeEnd = (day) => setDays([start.value && start.value <= day ? start.value : day, day]);

const open = () => {
  const now = new Date();
  const [from, to] = range.value ?? [null, null];
  startTime.value = (from ?? startOfDay(now)).getTime();
  endTime.value = (to ?? endOfDay(now)).getTime();
  anchor.value = now;
  setDays([from && startOfDay(from), to && startOfDay(to)]);
  show.value = true;
};

/** Entrega el rango. Sin horas indicadas va el día completo (con hora) o las 00:00 (solo fecha). */
const apply = (days, times) => {
  let dates = null;
  if (days) {
    const [from, to] = days;
    if (!withTime.value) dates = [startOfDay(from), startOfDay(to)];
    else dates = times ? [withTimeOf(from, times[0]), withTimeOf(to, times[1])] : [startOfDay(from), endOfDay(to)];
  }
  const texts = dates && dates.map((date) => formatDate(date, textFormat.value));
  ownRange.value = dates;
  emit("update:formattedValue", texts);
  emit("update:value", dates && dates.map((date) => date.getTime()));
  notifyFormItem();
  show.value = false;
};
const confirm = () => apply([start.value, end.value ?? start.value], [startTime.value, endTime.value]);
</script>

<style>
.date-range-picker__field {
  display: grid;
  gap: 8px;
}
</style>
