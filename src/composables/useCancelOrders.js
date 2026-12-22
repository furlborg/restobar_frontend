// Indica si el usuario de la sesión puede ver los botones de anular (el backend lo vuelve a validar).
import { computed } from "vue";
import { useSettingsStore } from "@/store/modules/settings";
import { useUserStore } from "@/store/modules/user";
import { canUserCancelOrders } from "@/utils/cancellation";

export function useCancelOrders() {
  const settingsStore = useSettingsStore();
  const userStore = useUserStore();

  const canCancelOrders = computed(() => canUserCancelOrders(userStore.user, settingsStore.businessSettings?.order));
  // Un plato que aún no se envía a cocina siempre se puede quitar: no es una anulación.
  const canRemoveLine = (line) => !line?.id || canCancelOrders.value;

  return { canCancelOrders, canRemoveLine };
}
