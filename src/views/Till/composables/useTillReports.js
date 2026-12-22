import { computed } from "vue";
import { useMessage } from "naive-ui";
import {
  getAreaKardexReport,
  getExcelReport,
  getSimpleTillReport,
  getTillMethodsReport,
  getTillReport,
  getTillReportDetail,
  getTillSaleReport,
  getTillTotals,
  sendTillReport,
} from "@/api/modules/tills";
import { generateDynamicCajaReport } from "@/hooks/PrintsTemplates/Ticket/newTillReport";
import { useUserStore } from "@/store/modules/user";
import { printTicketReport, showReportError } from "@/utils/printPdfDocument";
import { tillExcelName } from "@/utils/tillReportName";
import { buildTillReportOptions, EMAIL_KEY, EXCEL_PREFIX, findExcelReport } from "../tillReportMenu";

const DETAILED_HEIGHT_MM = 1500;

const printHtml = (request, options) => async (id) => {
  const { data } = await request(id);
  await printTicketReport(data, options);
};

const TICKET_PRINTERS = {
  till: printHtml(getTillReport),
  simple: printHtml(getSimpleTillReport),
  detailed: printHtml(getTillReportDetail, { height: DETAILED_HEIGHT_MM }),
  sales: printHtml(getTillSaleReport),
  methods: printHtml(getTillMethodsReport),
  areas: printHtml(getAreaKardexReport),
  totals: async (id) => {
    const { data } = await getTillTotals(id);
    await generateDynamicCajaReport(data);
  },
};

function downloadFile(data, filename) {
  const url = window.URL.createObjectURL(new Blob([data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

/** Reportes de una caja: menú, impresión, Excel y envío por correo. */
export function useTillReports() {
  const message = useMessage();
  const userStore = useUserStore();

  const reportOptions = computed(() =>
    buildTillReportOptions({
      canPrint: userStore.hasPermission("make_ticket_report"),
      canExport: userStore.hasPermission("make_excel_report"),
    })
  );

  const downloadExcel = async (key, till) => {
    const { report, filename } = findExcelReport(key);
    message.loading("Generando reporte Excel...", { duration: 2000 });
    try {
      const { data } = await getExcelReport(till.id, report);
      downloadFile(data, tillExcelName(filename, till));
      message.success("Descarga completada");
    } catch (error) {
      console.error(error);
      message.error("Error al descargar el reporte Excel");
    }
  };

  const sendByEmail = async (till) => {
    try {
      await sendTillReport(till.id);
      message.success("Envío exitoso!");
    } catch (error) {
      console.error(error);
      message.error("No se pudo enviar el reporte por correo");
    }
  };

  /** `till`: la caja, con `id` y, si se conoce, `created`. */
  const selectReport = async (key, till) => {
    if (key === EMAIL_KEY) return sendByEmail(till);
    if (key.startsWith(EXCEL_PREFIX)) return downloadExcel(key, till);
    return TICKET_PRINTERS[key](till.id).catch(showReportError);
  };

  return { reportOptions, selectReport };
}
