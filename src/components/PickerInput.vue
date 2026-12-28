<template>
  <n-input class="picker-input" :class="{ 'picker-input--disabled': disabled }" readonly :disabled="disabled"
    @click="open" @keydown.enter.prevent="open">
    <template #suffix>
      <button v-if="clearable && !disabled" type="button" class="picker-input__clear" aria-label="Limpiar"
        @click.stop="$emit('clear')">
        <v-icon name="md-close-round" scale="0.8" />
      </button>
      <v-icon v-else name="md-calendartoday-round" scale="0.9" />
    </template>
  </n-input>
</template>

<script setup>
// Campo que se ve en el formulario y abre DatePickerModal. Lo usan DatePicker y DateRangePicker.
const props = defineProps({
  // Muestra la X en lugar del calendario: solo cuando hay algo que limpiar
  clearable: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(["open", "clear"]);

const open = () => {
  if (!props.disabled) emit("open");
};
</script>

<style>
.picker-input:not(.picker-input--disabled),
.picker-input:not(.picker-input--disabled) input {
  cursor: pointer;
}

.picker-input__clear {
  display: flex;
  padding: 4px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
</style>
