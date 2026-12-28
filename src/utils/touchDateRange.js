// Calendarios de rango en celular y tablet: los campos van en solo lectura para que al tocarlos no se
// abra el teclado, que tapaba el botón "Confirmar". La fecha se elige en el calendario.

export const isTouchScreen = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);

const isTouchRange = (props) => /range$/.test(props.type ?? "") && isTouchScreen();

/** Cambia los valores por defecto de NDatePicker solo para los tipos de rango; lo que pase cada pantalla manda. */
export function useReadonlyRangesOnTouch(datePicker) {
  const { props } = datePicker;
  props.inputReadonly = { type: Boolean, default: isTouchRange };
  props.timePickerProps = {
    type: [Object, Array],
    default: (rawProps) => (isTouchRange(rawProps) ? { inputReadonly: true } : undefined),
  };
}
