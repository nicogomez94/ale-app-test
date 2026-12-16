import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Offer,
  Verification,
  cellOffer,
  rowMinimum,
  money,
  COMPANIES,
} from "./model";
export type Producer = {
  nombre?: string;
  email?: string;
  telefono?: string;
  avatar?: string;
  matriculaPas?: string;
};
export function makeComparisonPdf(
  v: Verification,
  offers: Offer[],
  companies: string[],
  coverages: string[],
  producer: Producer,
  quoteId: string,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const width = 297,
    margin = 12;
  const sandbox = offers.some((o) => o.environment === "sandbox");
  const ref = quoteId.replace(/-/g, "").slice(0, 8).toUpperCase();
  doc.setTextColor(32, 40, 139);
  doc.setFillColor(32, 40, 139);
  doc.roundedRect(margin, 12, 14, 14, 3, 3, "F");
  if (producer.avatar?.startsWith("data:image/")) {
    try {
      doc.addImage(producer.avatar, 12, 12, 14, 14);
    } catch {
      /* Keep brand tile if image is invalid. */
    }
  } else {
    doc.setTextColor(255);
    doc.setFontSize(13);
    doc.text("PAS", 19, 21, { align: "center" });
  }
  doc.setTextColor(32, 40, 139);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("PAS ALERT", 30, 17);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text("Asesores de Seguros", 30, 23);
  doc.setTextColor(20);
  doc.setFontSize(9);
  doc.text(
    `Productor: ${producer.nombre || "Productor de seguros"}${producer.matriculaPas ? ` (Mat. ${producer.matriculaPas})` : ""}`,
    30,
    29,
  );
  doc.text(producer.telefono || "", width - margin, 16, { align: "right" });
  doc.text(producer.email || "", width - margin, 22, { align: "right" });
  doc.setTextColor(90);
  doc.setFontSize(8);
  doc.text(
    `Fecha: ${new Date().toLocaleDateString("es-AR")} | Cotización N° ${ref}`,
    width - margin,
    29,
    { align: "right" },
  );
  doc.setDrawColor(32, 40, 139);
  doc.setLineWidth(0.6);
  doc.line(margin, 35, width - margin, 35);
  doc.setFillColor(247, 248, 251);
  doc.setDrawColor(218);
  doc.roundedRect(margin, 42, width - margin * 2, 31, 5, 5, "FD");
  doc.setTextColor(32, 40, 139);
  doc.setFontSize(8);
  doc.text("ASEGURADO", 18, 49);
  doc.text("VEHÍCULO", 155, 49);
  doc.setTextColor(30);
  doc.setFontSize(11);
  doc.text(v.fullName.toUpperCase(), 18, 56);
  doc.text(`${v.marca} ${v.modelo}`.toUpperCase(), 155, 56);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`DNI/CUIT: ${v.cuitCuil}`, 18, 62);
  doc.text(`${v.localidad}, ${v.provincia} (C.P.: ${v.cp})`, 18, 68);
  doc.text(`Año: ${v.anio} | Patente: ${v.patente || "-"}`, 155, 62);
  if (v.version) doc.text(doc.splitTextToSize(v.version, 120)[0], 155, 68);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Análisis Comparativo de Coberturas", margin, 84);
  if (sandbox) {
    doc.setTextColor(170, 70, 20);
    doc.setFontSize(8);
    doc.text("TARIFAS DE PRUEBA — SIN VALIDEZ COMERCIAL", width - margin, 84, {
      align: "right",
    });
  }
  const firstCol = 48,
    colWidth = (width - 2 * margin - firstCol) / companies.length;
  autoTable(doc, {
    startY: 90,
    margin: { left: margin, right: margin, top: 15, bottom: 18 },
    tableWidth: width - margin * 2,
    head: [["Cobertura", ...companies]],
    body: coverages.map((coverage) => [
      coverage,
      ...companies.map((company) => {
        const offer = cellOffer(offers, coverage, company);
        if (!offer)
          return offers.some((o) => o.insurer === company)
            ? "- No cotiza -"
            : "Sin cotización";
        const best = offer.price === rowMinimum(offers, coverage, companies);
        return `${best ? "MEJOR PRECIO\n" : ""}${money(offer.price)} / mes\nSA: ${offer.insuredSum ? money(offer.insuredSum) : "No informada"}${offer.deductible && Number(offer.deductible) !== 0 ? "\nFcia: " + offer.deductible : ""}`;
      }),
    ]),
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: companies.length > 8 ? 6.5 : 8,
      cellPadding: 3,
      lineColor: [220, 220, 220],
      lineWidth: 0.15,
      minCellHeight: 21,
      overflow: "linebreak",
      halign: "center",
      valign: "middle",
    },
    headStyles: {
      fillColor: [243, 245, 248],
      textColor: [30, 30, 30],
      fontStyle: "bold",
      minCellHeight: 15,
    },
    columnStyles: {
      0: { cellWidth: firstCol, halign: "left", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index > 0) {
        data.cell.text = [];
      }
      if (data.section === "body" && data.column.index > 0) {
        data.cell.styles.cellWidth = colWidth;
        const coverage = coverages[data.row.index],
          offer = cellOffer(offers, coverage, companies[data.column.index - 1]);
        if (offer && offer.price === rowMinimum(offers, coverage, companies)) {
          data.cell.styles.fillColor = [222, 250, 233];
          data.cell.styles.textColor = [37, 104, 70];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section === "head" && data.column.index > 0) {
        const company = companies[data.column.index - 1];
        const color =
          COMPANIES.find(([key]) => key === company)?.[1] || "#20288b";
        doc.setFillColor(
          parseInt(color.slice(1, 3), 16),
          parseInt(color.slice(3, 5), 16),
          parseInt(color.slice(5, 7), 16),
        );
        doc.roundedRect(
          data.cell.x + 1.5,
          data.cell.y + 3,
          data.cell.width - 3,
          data.cell.height - 6,
          2,
          2,
          "F",
        );
        doc.setTextColor(255);
        doc.setFontSize(companies.length > 8 ? 6 : 8);
        doc.setFont("helvetica", "bold");
        const lines = doc.splitTextToSize(company, data.cell.width - 5);
        doc.text(
          lines,
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2 + (lines.length === 1 ? 1 : -0.5),
          { align: "center" },
        );
      }
      if (data.section === "body" && data.column.index > 0) {
        const offer = cellOffer(
          offers,
          coverages[data.row.index],
          companies[data.column.index - 1],
        );
        if (
          offer &&
          offer.price ===
            rowMinimum(offers, coverages[data.row.index], companies)
        ) {
          const cx = data.cell.x + data.cell.width / 2,
            cy = data.cell.y + 2.2;
          const points = Array.from({ length: 10 }, (_, i) => {
            const angle = -Math.PI / 2 + (i * Math.PI) / 5;
            const radius = i % 2 ? 0.65 : 1.5;
            return [
              cx + Math.cos(angle) * radius,
              cy + Math.sin(angle) * radius,
            ];
          });
          const deltas = points
            .slice(1)
            .map((point, i) => [
              point[0] - points[i][0],
              point[1] - points[i][1],
            ]);
          doc.setFillColor(233, 186, 56);
          doc.lines(deltas, points[0][0], points[0][1], [1, 1], "F", true);
        }
      }
    },
    didDrawPage: () => {
      doc.setTextColor(100);
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      const disclaimer =
        "Este documento es un resumen comparativo y no implica aceptación del riesgo por parte de las aseguradoras. Las condiciones finales están sujetas a la inspección del vehículo y a la emisión definitiva de la póliza.";
      doc.text(
        doc.splitTextToSize(disclaimer, width - 2 * margin),
        width / 2,
        198,
        { align: "center" },
      );
    },
  });
  return doc;
}
