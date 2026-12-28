<template>
  <n-input :value="text" :placeholder="placeholder" :aria-label="placeholder" :readonly="isTouch"
    :status="text && invalid ? 'error' : undefined" @update:value="onTyped">
    <template #prefix><v-icon name="md-calendartoday-round" scale="0.9" /></template>
  </n-input>
</template>

<script setup>
// Día escrito a mano (dd/mm/aaaa) dentro de DatePickerModal. En pantalla táctil se elige en el calendario.
import { ref, watch } from "vue";
import { format, isSameDay } from "date-fns";
import { DATE_FORMAT, parseDay } from "@/utils/calendarMonth";

const props = defineProps({
  day: { type: Date, default: null },
  invalid: { type: Boolean, default: false },
  placeholder: { type: String, default: "Fecha" },
  isDateDisabled: { type: Function, default: () => false },
});
const emit = defineEmits(["update:day", "update:invalid"]);

const isTouch = window.matchMedia("(pointer: coarse)").matches;
const text = ref("");

watch(
  () => props.day,
  (day) => {
    const typed = parseDay(text.value);
    if (!day || !typed || !isSameDay(day, typed)) text.value = day ? format(day, DATE_FORMAT) : "";
    emit("update:invalid", false);
  },
  { immediate: true }
);

const onTyped = (value) => {
  text.value = value;
  const day = parseDay(value);
  const isInvalid = !day || props.isDateDisabled(day.getTime());
  emit("update:invalid", isInvalid);
  if (!isInvalid) emit("update:day", day);
};
</script>
