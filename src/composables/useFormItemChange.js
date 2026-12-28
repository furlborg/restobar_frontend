import { inject, nextTick } from "vue";

/** Avisa al n-form-item que lo contiene que el valor cambió, para que revalide como con los campos de naive. */
export function useFormItemChange() {
  const formItem = inject("n-form-item", null);
  return () => nextTick(() => formItem?.handleContentChange());
}
