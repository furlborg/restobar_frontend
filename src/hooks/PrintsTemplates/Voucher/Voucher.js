import { CreatePdfFile } from "@/hooks/CreatePdfFile.js";
import { numeroALetras } from "@/hooks/numberText.js";
import { useSettingsStore } from "@/store/modules/settings";
import { useTableStore } from "@/store/modules/table";
import { freeAffectationLabel } from "@/utils/freeOperations";
import { formatIgvPercentage, resolveIgvRate } from "@/utils/igv";
import { paymentMethodName, paymentRows } from "@/utils/paymentMethods";

import { useSaleStore } from "@/store/modules/sale";

import { format as formatter } from "date-fns";

const saleStore = useSaleStore();

const tableStore = useTableStore();

const settingsStore = useSettingsStore();

/** Pagos de la venta y nombre de su método ("MÚLTIPLE" si se pagó con más de uno). */
const getSalePayments = (data) => {
  const describe = (id) => saleStore.getPaymentMethodDescription(id);
  const payments = paymentRows(data.payments, describe);
  const isMultiple = payments.length > 1;
  const method = isMultiple
    ? "MÚLTIPLE"
    : payments[0]?.name || paymentMethodName({ payment_method: data.payment_method }, describe);
  return { payments, isMultiple, method };
};

const dateNow = formatter(new Date(Date.now()), "dd/MM/yyyy HH:mm:ss");

// FLZ-GRA-08: en el ticket, el ítem gratuito se distingue con su afectación SUNAT.
const itemDescription = (name, code) => {
  const label = freeAffectationLabel(code);
  return label ? `${name} · ${label}` : name;
};

const VoucherPrint = (props) => {
  let dataForPrint = "";

  let typeDoc = "";

  let dataSunat = "";

  let NoNoteSale = false;

  let datTotals = [];

  let totalProdSum = 0;

  let newTotal = null;

  if (!!props.prePayment === false) {
    dataForPrint = JSON.parse(props.data.json_sale);

    dataSunat = `${props.businessStore.business.ruc}|${dataForPrint.serie_documento}|${dataForPrint.totales.total_igv}|${dataForPrint.hora_de_EMISIÓN}|${dataForPrint.datos_del_cliente_o_receptor.numero_documento}|${dataForPrint.numero_documento}|${dataForPrint.totales.total_venta}|${dataForPrint.datos_del_cliente_o_receptor.codigo_tipo_documento_identidad}|`;

    typeDoc = dataForPrint.serie_documento.split("");

    NoNoteSale = false;

    if (typeDoc[0] === "F") {
      typeDoc = "FACTURA ELECTRONICA";
      NoNoteSale = true;
    }

    if (typeDoc[0] === "B") {
      typeDoc = "BOLETA ELECTRONICA";
      NoNoteSale = true;
    }

    if (typeDoc[0] === "N") {
      typeDoc = "NOTA DE VENTA";
      NoNoteSale = false;
    }

    const isCredit = Number(props.data.payment_condition) === 2;
    const totalSale = Number(dataForPrint.totales.total_venta) || 0;
    const downPayment = isCredit
      ? Math.min(Math.max(Number(props.data.given_amount) || 0, 0), totalSale)
      : 0;
    const { isMultiple, method } = getSalePayments(props.data);
    // Contado: monto recibido con su método y vuelto (el pago mixto se detalla en "TIPO DE PAGO"). Crédito: anticipo (si lo hubo) y saldo pendiente.
    const paymentTotals = isCredit
      ? {
          ANTICIPO: downPayment.toFixed("2"),
          "SALDO PENDIENTE": (totalSale - downPayment).toFixed("2"),
        }
      : {
          ...(isMultiple ? {} : { [method || "EFECTIVO"]: props.data.given_amount }),
          VUELTO: props.changing
            ? Number(props.changing).toFixed("2")
            : parseFloat(props.data.given_amount - totalSale).toFixed("2"),
        };

    // Porcentaje con el que se emitió el comprobante (línea gravada del json_sale), no el de hoy:
    // al reimprimir una venta de 2026 después del cambio de tasa debe seguir diciendo 10.5 %.
    const taxedItem = (dataForPrint.items || []).find((item) => String(item.codigo_tipo_afectacion_igv) === "10");
    const ratePercentage = taxedItem && Number(taxedItem.porcentaje_igv) > 0
      ? Number(taxedItem.porcentaje_igv)
      : resolveIgvRate(settingsStore.business_settings?.sale) * 100;
    const igvLabel = `IGV (${formatIgvPercentage(ratePercentage)}%)`;

    NoNoteSale
      ? (newTotal = {
          "OP.GRAVADA":
            dataForPrint.totales.total_operaciones_gravadas.toFixed("2"),
          "OP.EXONERADA":
            dataForPrint.totales.total_operaciones_exoneradas.toFixed("2"),
          "OP.GRATUITAS":
            dataForPrint.totales.total_operaciones_gratuitas.toFixed("2"),
          ...(Number(dataForPrint.totales.total_igv_operaciones_gratuitas)
            ? {
                "IGV OP. GRATUITAS (ref.)": Number(
                  dataForPrint.totales.total_igv_operaciones_gratuitas
                ).toFixed("2"),
              }
            : {}),
          [igvLabel]: dataForPrint.totales.total_igv.toFixed("2"),
          ICPER:
            dataForPrint.totales.total_impuestos_bolsa_plastica.toFixed("2"),
          DESCUENTOS: props.data.discount
            ? parseFloat(props.data.discount).toFixed("2")
            : "0.00",
          DELIVERY: dataForPrint.totales.total_delivery
            ? dataForPrint.totales.total_delivery.toFixed("2")
            : "0.00",
          "IMPORTE TOTAL": dataForPrint.totales.total_venta.toFixed("2"),
          ...paymentTotals,
        })
      : (newTotal = {
          ...(Number(dataForPrint.totales.total_operaciones_gratuitas)
            ? {
                "OP.GRATUITAS": Number(
                  dataForPrint.totales.total_operaciones_gratuitas
                ).toFixed("2"),
              }
            : {}),
          ...(Number(dataForPrint.totales.total_igv_operaciones_gratuitas)
            ? {
                "IGV OP. GRATUITAS (ref.)": Number(
                  dataForPrint.totales.total_igv_operaciones_gratuitas
                ).toFixed("2"),
              }
            : {}),
          "IMPORTE TOTAL": dataForPrint.totales.total_venta.toFixed("2"),
          ICPER:
            dataForPrint.totales.total_impuestos_bolsa_plastica.toFixed("2"),
          ...paymentTotals,
        });

    for (let i in newTotal) {
      if (parseFloat(newTotal[i])) {
        datTotals.push({
          tittle: i,
          twoPoints: ":",
          cont: newTotal[i],
        });
      }
    }
  }

  let lengthData = 0;
  let structure = [];

  lengthData += 10;
  structure.push({
    dat: [
      [
        {
          content: props.businessStore.business.commercial_name,
          styles: {
            fontStyle: "bold",
            halign: "center",
            fontSize:
              settingsStore.business_settings.printer
                .pre_account_ticket_font_size,
          },
        },
      ],
    ],
  });

  lengthData += 10;
  structure.push({
    dat: [
      [
        {
          content: props.businessStore.business.name,
          styles: {
            fontStyle: "bold",
            halign: "center",
            fontSize:
              settingsStore.business_settings.printer
                .pre_account_ticket_font_size,
          },
        },
      ],
    ],
  });

  lengthData += 10;
  structure.push({
    dat: [
      [
        {
          content: props.businessStore.business.ruc,
          styles: {
            fontStyle: "bold",
            halign: "center",
            fontSize:
              settingsStore.business_settings.printer
                .pre_account_ticket_font_size,
          },
        },
      ],
    ],
  });

  lengthData += 10;
  structure.push({
    dat: [
      [
        {
          content: props.businessStore.business.fiscal_address,
          styles: {
            fontStyle: "bold",
            halign: "center",
            fontSize:
              settingsStore.business_settings.printer
                .pre_account_ticket_font_size,
          },
        },
      ],
    ],
  });

  lengthData += 10;
  structure.push({
    dat: [
      [
        {
          content: props.businessStore.business.branchs[0].ubigee_description,
          styles: {
            fontStyle: "bold",
            halign: "center",
            fontSize:
              settingsStore.business_settings.printer
                .pre_account_ticket_font_size,
          },
        },
      ],
    ],
  });

  if (!!props.prePayment === false) {
    lengthData += 10;
    structure.push({
      dat: [
        [
          {
            content: props.businessStore.business.phone,
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
      ],
    });

    lengthData += 10;
    !!props.businessStore.business.email &&
      structure.push({
        dat: [
          [
            {
              content: props.businessStore.business.email,
              styles: {
                fontStyle: "bold",
                halign: "center",
                fontSize:
                  settingsStore.business_settings.printer
                    .pre_account_ticket_font_size,
              },
            },
          ],
        ],
      });

    lengthData += 10;
    structure.push({
      dat: [
        [
          {
            content: typeDoc,
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
      ],
    });

    lengthData += 10;
    structure.push({
      dat: [
        [
          {
            content: `${dataForPrint.serie_documento}-${dataForPrint.numero_documento}`,
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
      ],
    });

    lengthData += 40;
    structure.push({
      dat: [
        {
          tittle: "CLIENTE",
          twoPoints: ":",
          cont: dataForPrint.datos_del_cliente_o_receptor
            .apellidos_y_nombres_o_razon_social,
        },

        {
          tittle: typeDoc[0] === "F" ? "RUC" : "DOCUMENTO",
          twoPoints: ":",
          cont: dataForPrint.datos_del_cliente_o_receptor.numero_documento,
        },

        {
          tittle: "DIRECCION",
          twoPoints: ":",
          cont: props.data.customer_address
            ? props.data.customer_address
            : dataForPrint.datos_del_cliente_o_receptor.direccion,
        },

        {
          tittle: "F.EMISIÓN",
          twoPoints: ":",
          cont: `${dataForPrint.fecha_de_emision} ${dataForPrint.hora_de_emision}`,
        },
      ],
      fontSize:
        settingsStore.business_settings.printer.pre_account_ticket_font_size,
      line: true,
    });
  } else {
    lengthData += 20;
    structure.push({
      dat: [
        [
          {
            content: "PRE CUENTA",
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size + 1,
            },
          },
        ],
        [
          {
            content: `N° ${props.data.id}`,
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size + 2,
            },
          },
        ],
      ],
    });
  }

  let datProdsCons = [];
  // En cuentas separadas, lo ya cobrado queda con quantity 0: no debe salir en la precuenta
  const orderDetails = (props.data?.order_details || []).filter(
    (detail) => parseFloat(detail?.quantity) > 0
  );
  const hasCustomers = orderDetails.some((detail) => !!detail?.customer);

  if (props.prePayment) {
    if (hasCustomers) {
      const groups = [];
      const index = new Map();

      orderDetails.forEach((detail) => {
        const customerId = detail.customer?.id ?? "NO_CUSTOMER";
        const customerName =
          detail.customer?.name ||
          detail.customer?.full_name ||
          (customerId === "NO_CUSTOMER" ? "SIN CLIENTE" : `CLIENTE ${customerId}`);

        if (!index.has(customerId)) {
          index.set(customerId, groups.length);
          groups.push({
            key: customerId,
            customerName,
            items: [],
          });
        }

        groups[index.get(customerId)].items.push(detail);
      });

      groups.forEach((group) => {
        datProdsCons.push({
          amount: "",
          description: `CLIENTE: ${group.customerName}`,
          price: "",
          total: "",
        });

        group.items.forEach((val) => {
          totalProdSum += val.quantity * parseFloat(val.price);

          datProdsCons.push({
            amount: val.quantity,
            description: itemDescription(val.product_name, val.codigo_tipo_afectacion_igv ?? val.product_affectation),
            price: parseFloat(val.price).toFixed("2"),
            total: (val.quantity * parseFloat(val.price)).toFixed("2"),
          });
        });
      });
    } else {
      datProdsCons = orderDetails.map((val) => {
        totalProdSum += val.quantity * parseFloat(val.price);

        return {
          amount: val.quantity,
          description: itemDescription(val.product_name, val.codigo_tipo_afectacion_igv ?? val.product_affectation),
          price: parseFloat(val.price).toFixed("2"),
          total: (val.quantity * parseFloat(val.price)).toFixed("2"),
        };
      });
    }
  } else {
    datProdsCons = !props.data.by_consumption
      ? dataForPrint.items.map((val) => {
          return {
            amount: val.cantidad,
            description: itemDescription(val.descripcion, val.codigo_tipo_afectacion_igv),
            price: parseFloat(val.precio_unitario).toFixed("2"),
            total: parseFloat(val.total_item).toFixed("2"),
          };
        })
      : [
          {
            amount: 1,
            description: "POR CONSUMO DE ALIMENTOS",
            total: dataForPrint.totales.total_venta.toFixed("2"),
          },
        ];
  }

  structure.push({
    col: [
      {
        header: "CANT.",
        dataKey: "amount",
      },

      {
        header: "DESCRIPCIÓN",
        dataKey: "description",
      },
      !props.data.by_consumption && {
        header: "P.U",
        dataKey: "price",
      },

      {
        header: "TOTAL",
        dataKey: "total",
      },
    ],
    dat: datProdsCons,
    line: true,
    fontSize:
      settingsStore.business_settings.printer.pre_account_ticket_font_size,
  });
  datTotals.length > 0 &&
    structure.push({
      fontSize:
        settingsStore.business_settings.printer.pre_account_ticket_font_size,
      dat: datTotals,
      line: true,
    });

  // FLZ-GRA-08: leyenda SUNAT de operaciones gratuitas.
  if (Number(dataForPrint.totales?.total_operaciones_gratuitas)) {
    structure.push({
      fontSize:
        settingsStore.business_settings.printer.pre_account_ticket_font_size,
      dat: [
        [
          {
            content:
              "TRANSFERENCIA GRATUITA DE UN BIEN Y/O SERVICIO PRESTADO GRATUITAMENTE",
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
      ],
    });
  }

  lengthData += 10 * datTotals.length;
  lengthData += 10 * datProdsCons.length;

  lengthData += 40;
  !!props.prePayment === false &&
    NoNoteSale &&
    structure.push({
      line: true,
      dat: [
        [
          {
            content:
              "SON:" +
              numeroALetras(
                dataForPrint.totales.total_venta.toFixed("2"),
                "SOLES"
              ),
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
        [
          {
            content: "Representacion impresa del comprobante electronico",
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
        [
          {
            content: props.businessStore.business.website
              ? `Puede verificarla usando su clave sol o ingresando a la pagina web: ${props.businessStore.business.website}`
              : "Puede verificarla usando su clave sol",
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],

        ...(settingsStore.business_settings.sale?.show_amazon_legend ? [[
            {
              content:
                "BIENES TRANSFERIDOS / SERVICIOS PRESTADOS EN LA AMAZONIA PARA SER CONSUMIDOS EN LA MISMA",
              styles: {
                fontStyle: "bold",
                halign: "center",
                fontSize:
                  settingsStore.business_settings.printer
                    .pre_account_ticket_font_size,
              },
            },
          ]] : []),
      ],
    });

  if (props.prePayment) {
    lengthData += 40;
    structure.push(
      !!totalProdSum && {
        line: true,
        fontSize:
          settingsStore.business_settings.printer.pre_account_ticket_font_size,
        dat: [
          [
            {
              content: `TOTAL: ${totalProdSum.toFixed("2")}`,
              styles: {
                fontStyle: "bold",
                halign: "right",
                fontSize:
                  settingsStore.business_settings.printer
                    .pre_account_ticket_font_size,
              },
            },
          ],
        ],
      },
      {
        dat: [
          {
            tittle: "F.EMISIÓN",
            twoPoints: ":",
            cont: dateNow,
          },
          {
            tittle: "MOZO",
            twoPoints: ":",
            cont: props.data.username,
          },
          {
            tittle: "MESA",
            twoPoints: ":",
            cont: `${tableStore.getTableByID(props.data.table).description}`,
          },
        ],
        fontSize:
          settingsStore.business_settings.printer.pre_account_ticket_font_size,
        line: true,
      }
    );
  } else {
    lengthData += 20;
    
    // Preparar información de método de pago
    const paymentInfo = [];
    
    paymentInfo.push({
      tittle: "USUARIO",
      twoPoints: ":",
      cont: props.data.username,
    });
    
    const isCredit = Number(props.data.payment_condition) === 2;
    const creditWithoutDownPayment = isCredit && !(Number(props.data.given_amount) > 0);

    if (isCredit) {
      paymentInfo.push({
        tittle: "CONDICION",
        twoPoints: ":",
        cont: "CREDITO",
      });
    }

    const { payments, isMultiple, method } = getSalePayments(props.data);

    // Un crédito sin anticipo aún no se pagó: no se imprime método de pago
    if (!creditWithoutDownPayment) {
      paymentInfo.push({
        tittle: "TIPO DE PAGO",
        twoPoints: ":",
        cont: method,
      });
      // En un crédito se detalla también el pago único: es el anticipo, no el total.
      if (isMultiple || isCredit) {
        payments.forEach(({ name, amount }) => {
          paymentInfo.push({
            tittle: `  ${name || "OTRO"}`,
            twoPoints: ":",
            cont: `S/. ${amount.toFixed(2)}`,
          });
        });
      }
    }

    structure.push({
      line: true,
      fontSize:
        settingsStore.business_settings.printer.pre_account_ticket_font_size,
      dat: paymentInfo,
    });

    lengthData += 10;
    structure.push({
      dat: [
        [
          {
            content: `ORDEN N° ${props.data.id}`,
            styles: {
              fontStyle: "bold",
              halign: "center",
              fontSize:
                settingsStore.business_settings.printer
                  .pre_account_ticket_font_size,
            },
          },
        ],
      ],
    });
  }

  return !props.auto
    ? CreatePdfFile({
        data: structure,
        objSunat: dataSunat,
        addImages: !!props.prePayment || !NoNoteSale ? false : true,
        lengthOfData: props.auto ? lengthData : undefined,
        show: props.show,
        auto: props.auto,
      })
    : CreatePdfFile(
        {
          data: structure,
          objSunat: dataSunat,
          addImages: !!props.prePayment || !NoNoteSale ? false : true,
          lengthOfData: props.auto ? lengthData : undefined,
          show: props.show,
          auto: props.auto,
        },
        70
      );
};

export default VoucherPrint;
