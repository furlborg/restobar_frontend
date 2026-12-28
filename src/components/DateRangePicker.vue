<template>
  <n-date-picker v-bind="{ ...defaults, ...$attrs }" :type="type" :value="value" :formatted-value="formattedValue"
    :format="format" :value-format="valueFormat" />
</template>

<script setup>
// Filtro por rango de fechas: n-date-picker con botones rápidos, meses útiles y uso cómodo en celular y tablet.
// Acepta las mismas propiedades y eventos que n-date-picker; lo que pase cada pantalla manda sobre estos valores.
import { computed, ref } from "vue";
import { SINGLE_MONTH_QUERY, buildRangeShortcuts, initialMonths, readRange } from "@/utils/dateRange";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  type: { type: String, default: "daterange" },
  value: { type: Array, default: undefined },
  formattedValue: { type: Array, default: undefined },
  format: { type: String, default: undefined },
  valueFormat: { type: String, default: undefined },
});

const withTime = computed(() => props.type === "datetimerange");
const isTouch = window.matchMedia("(pointer: coarse)").matches;
const readScreen = () => ({ now: new Date(), singleMonth: window.matchMedia(SINGLE_MONTH_QUERY).matches });
const screen = ref(readScreen());

const defaults = computed(() => {
  const range = readRange(props.value, props.formattedValue, props.valueFormat ?? props.format);
  const months = screen.value.singleMonth ? null : initialMonths(range, screen.value.now);
  return {
    shortcuts: buildRangeShortcuts(withTime.value),
    defaultTime: withTime.value ? ["00:00:00", "23:59:59"] : undefined,
    defaultCalendarStartTime: months?.[0],
    defaultCalendarEndTime: months?.[1],
    // En pantalla táctil el teclado tapaba el botón "Confirmar"
    inputReadonly: isTouch,
    timePickerProps: isTouch ? { inputReadonly: true } : undefined,
    "onUpdate:show": () => {
      screen.value = readScreen();
    },
  };
});
</script>
