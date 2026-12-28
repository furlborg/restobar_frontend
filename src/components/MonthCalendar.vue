<template>
  <section class="month-calendar">
    <header class="month-calendar__header">
      <span class="month-calendar__navs">
        <button v-if="showPrev && yearNav" type="button" class="month-calendar__nav" aria-label="Año anterior"
          @click="$emit('move', -12)">«</button>
        <button v-if="showPrev" type="button" class="month-calendar__nav" aria-label="Mes anterior"
          @click="$emit('move', -1)">
          <v-icon name="md-arrowback-round" />
        </button>
      </span>
      <strong class="month-calendar__title" aria-live="polite">{{ title }}</strong>
      <span class="month-calendar__navs month-calendar__navs--end">
        <button v-if="showNext" type="button" class="month-calendar__nav" aria-label="Mes siguiente"
          @click="$emit('move', 1)">
          <v-icon name="md-arrowforward-round" />
        </button>
        <button v-if="showNext && yearNav" type="button" class="month-calendar__nav" aria-label="Año siguiente"
          @click="$emit('move', 12)">»</button>
      </span>
    </header>
    <div class="month-calendar__grid">
      <span v-for="weekday in WEEKDAYS" :key="weekday" class="month-calendar__weekday">{{ weekday }}</span>
      <template v-for="(day, index) in cells" :key="index">
        <span v-if="!day" />
        <button v-else type="button" class="month-calendar__day" :class="{
          'month-calendar__day--today': isToday(day),
          'month-calendar__day--between': isBetween(day),
          'month-calendar__day--selected': isSelected(day),
        }" :disabled="isDateDisabled(day.getTime())" :aria-pressed="isSelected(day)"
          :aria-label="format(day, `d 'de' MMMM 'de' yyyy`, { locale: es })" @click="$emit('select', day)"
          @mouseenter="$emit('hover', day)">
          {{ day.getDate() }}
        </button>
      </template>
    </div>
  </section>
</template>

<script setup>
// Un mes del calendario de DatePickerModal, que le da los colores en las variables --dtp-*.
import { computed } from "vue";
import { format, isSameDay, isToday } from "date-fns";
import { es } from "date-fns/locale";
import { monthCells } from "@/utils/calendarMonth";

const WEEKDAYS = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];

const props = defineProps({
  month: { type: Date, required: true },
  // [inicio, fin] del rango marcado; para una sola fecha, [día]
  selected: { type: Array, default: () => [] },
  isDateDisabled: { type: Function, default: () => false },
  showPrev: { type: Boolean, default: false },
  showNext: { type: Boolean, default: false },
  yearNav: { type: Boolean, default: false },
});
defineEmits(["select", "hover", "move"]);

const cells = computed(() => monthCells(props.month));
const title = computed(() => {
  const text = format(props.month, "MMMM yyyy", { locale: es });
  return text.charAt(0).toUpperCase() + text.slice(1);
});
const isSelected = (day) => props.selected.some((date) => date && isSameDay(day, date));
const isBetween = (day) => {
  const [start, end] = props.selected;
  return Boolean(start && end) && day > start && day < end;
};
</script>

<style scoped>
.month-calendar {
  flex: 1;
  min-width: 0;
}

.month-calendar__header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  height: 36px;
  margin-bottom: 4px;
}

.month-calendar__navs {
  display: flex;
}

.month-calendar__navs--end {
  justify-content: flex-end;
}

.month-calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  row-gap: 2px;
  text-align: center;
}

.month-calendar__weekday {
  padding: 6px 0;
  font-size: 13px;
  color: var(--dtp-muted);
}

.month-calendar__nav,
.month-calendar__day {
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.month-calendar__nav {
  width: 36px;
  font-size: 18px;
}

.month-calendar__nav:hover,
.month-calendar__day:hover:not(:disabled) {
  background: var(--dtp-hover);
}

.month-calendar__nav:focus-visible,
.month-calendar__day:focus-visible {
  outline: 2px solid var(--dtp-primary);
  outline-offset: 1px;
}

.month-calendar__day--today {
  font-weight: 700;
  color: var(--dtp-primary);
}

.month-calendar__day--between,
.month-calendar__day--between:hover:not(:disabled) {
  border-radius: 0;
  background: var(--dtp-range);
}

.month-calendar__day--selected,
.month-calendar__day--selected:hover:not(:disabled) {
  background: var(--dtp-primary);
  color: #fff;
  font-weight: 700;
}

.month-calendar__day:disabled {
  color: var(--dtp-disabled);
  cursor: not-allowed;
}
</style>
