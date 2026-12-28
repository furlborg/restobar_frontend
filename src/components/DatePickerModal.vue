<template>
  <n-modal :show="show" preset="card" class="date-picker-modal" :title="title" :style="colors"
    @update:show="(value) => $emit('update:show', value)">
    <p v-if="hint" class="date-picker-modal__hint">{{ hint }}</p>
    <div class="date-picker-modal__fields">
      <slot name="fields" />
    </div>
    <div v-if="shortcuts.length" class="date-picker-modal__shortcuts">
      <n-button v-for="shortcut in shortcuts" :key="shortcut.label" size="small" round secondary
        :type="shortcut.active ? 'primary' : 'default'" @click="$emit('shortcut', shortcut)">
        {{ shortcut.label }}
      </n-button>
    </div>
    <div class="date-picker-modal__months">
      <month-calendar v-for="(month, index) in months" :key="month.getTime()" :month="month" :selected="selected"
        :is-date-disabled="isDateDisabled" :year-nav="yearNav" :show-prev="index === 0"
        :show-next="index === months.length - 1" @select="(day) => $emit('select', day)"
        @hover="(day) => $emit('hover', day)" @move="moveMonths" />
    </div>
    <template #action>
      <div class="date-picker-modal__actions">
        <n-button v-if="clearable" quaternary @click="$emit('clear')">Limpiar</n-button>
        <n-button class="date-picker-modal__cancel" @click="$emit('update:show', false)">Cancelar</n-button>
        <n-button type="primary" :disabled="confirmDisabled" @click="$emit('confirm')">Confirmar</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup>
// Plantilla única de los calendarios de Flizzy: la usan DatePicker (una fecha) y DateRangePicker (desde / hasta).
// Campos arriba, botones rápidos, uno o dos meses y las acciones abajo.
import { computed, provide, ref, watch } from "vue";
import { useThemeVars } from "naive-ui";
import { addMonths, isSameMonth } from "date-fns";
import { visibleMonths } from "@/utils/calendarMonth";
import MonthCalendar from "./MonthCalendar.vue";

const ONE_MONTH_QUERY = "(max-width: 640px)";

const props = defineProps({
  show: { type: Boolean, default: false },
  title: { type: String, required: true },
  hint: { type: String, default: "" },
  // Día que debe quedar a la vista
  anchor: { type: Date, required: true },
  selected: { type: Array, default: () => [] },
  isDateDisabled: { type: Function, default: () => false },
  // [{ label, active }]
  shortcuts: { type: Array, default: () => [] },
  // Muestra el mes anterior junto al del día visible, para fechas que se eligen hacia atrás
  lookBack: { type: Boolean, default: false },
  yearNav: { type: Boolean, default: false },
  clearable: { type: Boolean, default: false },
  confirmDisabled: { type: Boolean, default: false },
});
defineEmits(["update:show", "select", "hover", "shortcut", "confirm", "clear"]);

// Lo que se escribe en la ventana no debe disparar las validaciones del formulario que hay detrás
provide("n-form-item", null);

const theme = useThemeVars();
const months = ref([]);

const colors = computed(() => ({
  "--dtp-primary": theme.value.primaryColor,
  "--dtp-range": `color-mix(in srgb, ${theme.value.primaryColor} 14%, transparent)`,
  "--dtp-hover": theme.value.hoverColor,
  "--dtp-muted": theme.value.textColor3,
  "--dtp-disabled": theme.value.textColorDisabled,
}));

const moveMonths = (step) => {
  months.value = months.value.map((month) => addMonths(month, step));
};

watch(
  () => [props.show, props.anchor],
  ([visible], previous) => {
    if (!visible) return;
    const justOpened = !previous?.[0];
    if (!justOpened && months.value.some((month) => isSameMonth(month, props.anchor))) return;
    const count = window.matchMedia(ONE_MONTH_QUERY).matches ? 1 : 2;
    months.value = visibleMonths(props.anchor, { count, lookBack: props.lookBack });
  },
  { immediate: true }
);
</script>

<style>
.date-picker-modal {
  width: min(620px, calc(100vw - 24px));
  max-height: calc(100vh - 16px);
  border-radius: 12px;
  overflow: hidden;
}

/* Si la pantalla es muy baja se desplaza el contenido, no los botones */
.date-picker-modal > .n-card__content {
  min-height: 0;
  overflow-y: auto;
}

.date-picker-modal__hint {
  margin: 0 0 12px;
  color: var(--dtp-muted);
}

.date-picker-modal__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.date-picker-modal__shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.date-picker-modal__months {
  display: flex;
  gap: 24px;
  margin-top: 12px;
}

.date-picker-modal__actions {
  display: flex;
  gap: 8px;
}

.date-picker-modal__cancel {
  margin-left: auto;
}
</style>
