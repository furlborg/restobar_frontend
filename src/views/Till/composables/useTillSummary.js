import { computed, ref, toValue } from "vue";
import { getTillTotals } from "@/api/modules/tills";
import { useTillStore } from "@/store/modules/till";

const SALE_CONCEPT_ID = 3;

const sumAmounts = (rows) => rows.reduce((total, row) => total + Number(row.amount), 0);

/**
 * Tarjetas de ingresos, egresos, ventas y total de una caja.
 *
 * `tillId` puede ser el id o una función que lo devuelva (la caja actual cambia al abrir y cerrar).
 * Sin filtros usa las cifras del backend, las mismas de los reportes. Con filtros suma las filas visibles.
 */
export function useTillSummary(tillId, movements, isFiltered) {
  const tillStore = useTillStore();
  const totals = ref(null);

  const loadTotals = async () => {
    try {
      totals.value = (await getTillTotals(toValue(tillId))).data;
    } catch (error) {
      console.error(error);
      totals.value = null;
    }
  };

  const summary = computed(() => {
    if (totals.value && !isFiltered.value) {
      const { resumen_caja: till, resumen_ingresos: incomes } = totals.value;
      return { income: Number(till.ingresos), outcome: Number(till.egresos), sells: Number(incomes.ventas) };
    }
    const active = movements.value.filter((row) => !row.status);
    const ofType = (type) => active.filter((row) => tillStore.getConceptType(row.concept) === type);
    return {
      income: sumAmounts(ofType("0")),
      outcome: sumAmounts(ofType("1")),
      sells: sumAmounts(active.filter((row) => row.concept === SALE_CONCEPT_ID)),
    };
  });

  return {
    loadTotals,
    income: computed(() => summary.value.income),
    outcome: computed(() => summary.value.outcome),
    sells: computed(() => summary.value.sells),
    total: computed(() => summary.value.income - summary.value.outcome),
  };
}
