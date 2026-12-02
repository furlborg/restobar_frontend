// Colores del tema activo de Flizzy (color principal configurable y modo oscuro) como variables CSS,
// para las piezas de Mermas que no son componentes de Naive UI. Los paneles laterales se teleportan
// fuera de la vista: cada raíz debe enlazar estas variables con :style.
import { computed } from "vue";
import { useThemeVars } from "naive-ui";

/** "#0099ff" + 0.12 → "rgba(0, 153, 255, 0.12)". Si no es hex, devuelve el color tal cual. */
export function withAlpha(color, alpha) {
  const hex = String(color || "").trim().replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return color;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function useWasteTheme() {
  const vars = useThemeVars();
  const cssVars = computed(() => ({
    "--w-primary": vars.value.primaryColor,
    "--w-primary-soft": withAlpha(vars.value.primaryColor, 0.1),
    "--w-text": vars.value.textColor1,
    "--w-text-2": vars.value.textColor2,
    "--w-muted": vars.value.textColor3,
    "--w-border": vars.value.dividerColor,
    "--w-hover": vars.value.hoverColor,
    "--w-card": vars.value.cardColor,
    "--w-soft": vars.value.actionColor,
    "--w-error": vars.value.errorColor,
    "--w-error-soft": withAlpha(vars.value.errorColor, 0.08),
    "--w-warning": vars.value.warningColor,
    "--w-success": vars.value.successColor,
  }));
  return { themeVars: vars, cssVars };
}
