import jsPDF from 'jspdf';
import { EnhancedInvoice } from '../types/billing';
import { GEO, COLUMN_TITLES, buildPharmacyBillModel, sheetGeo, BillRow, BillSize } from './pharmacyBillLayout';

type Align = 'left' | 'right' | 'center';
const cellKeys: (keyof BillRow)[] = ['sl', 'mfr', 'item', 'qty', 'hsn', 'exp', 'batch', 'rate', 'gst', 'amount'];
const colAlign: Align[] = ['center', 'left', 'left', 'right', 'left', 'left', 'left', 'right', 'center', 'right'];

/** The pharmacy GST tax bill as a PDF: A5 landscape (default) or A4 portrait, same layout as the print view. */
export const buildPharmacyBillPdf = (inv: EnhancedInvoice, size: BillSize = 'a5'): jsPDF => {
  const m = buildPharmacyBillModel(inv, size);
  const g = sheetGeo(size);
  const orientation = size === 'a4' ? 'portrait' : 'landscape';
  const pdf = new jsPDF({ unit: 'mm', format: size, orientation });
  const X0 = GEO.margin, Y0 = GEO.margin;
  pdf.setDrawColor(0);
  pdf.setTextColor(0);

  const text = (t: string, x: number, y: number, o: { size?: number; bold?: boolean; align?: Align; maxW?: number } = {}) => {
    pdf.setFont('helvetica', o.bold ? 'bold' : 'normal');
    pdf.setFontSize(o.size ?? 8);
    let s = t;
    if (o.maxW) {
      while (s.length > 1 && pdf.getTextWidth(s) > o.maxW) s = s.slice(0, -1);
      if (s !== t && s.length > 2) s = s.slice(0, -2) + '..';
    }
    pdf.text(s, x, y, { align: o.align ?? 'left', baseline: 'middle' });
  };
  const line = (x1: number, y1: number, x2: number, y2: number, w = 0.25) => { pdf.setLineWidth(w); pdf.line(x1, y1, x2, y2); };
  const underline = (t: string, x: number, y: number, size: number, bold = false, how: 'left' | 'center' | 'right' = 'left') => {
    text(t, x, y, { size, bold, align: how });
    pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(size);
    const w = pdf.getTextWidth(t);
    const x1 = how === 'center' ? x - w / 2 : how === 'right' ? x - w : x;
    line(x1, y + size * 0.16, x1 + w, y + size * 0.16, 0.2);
  };

  const footerH = g.footerH;
  const colX = GEO.cols.reduce<number[]>((acc, w) => [...acc, (acc[acc.length - 1] || 0) + w], [0]); // 0 + cumulative

  m.pages.forEach((rows, p) => {
    if (p > 0) pdf.addPage(size, orientation);
    const last = p === m.pages.length - 1;
    const total = m.pages.length;

    // Outer box
    pdf.setLineWidth(0.25);
    pdf.rect(X0, Y0, GEO.boxW, g.boxH);

    // --- Header
    const hy = Y0 + GEO.headerH;
    line(X0, hy, X0 + GEO.boxW, hy);
    underline(`GST TAX BILL${total > 1 ? ` (${p + 1}/${total})` : ''}`, X0 + GEO.titleCenterX, Y0 + 3.2, 10, true, 'center');
    text(m.shopName, X0 + 2, Y0 + 8, { size: 11, bold: true, maxW: GEO.headerRightX - 4 });
    let ay = Y0 + 12;
    m.addressLines.forEach(l => { text(l, X0 + 2, ay, { size: 7, maxW: GEO.headerRightX - 4 }); ay += 3.3; });
    if (m.email) text(`Email: ${m.email}`, X0 + 2, ay, { size: 7, maxW: GEO.headerRightX - 4 });
    let ly = Y0 + 3.6;
    m.licenceLines.forEach(([k, v]) => {
      const label = k ? `${k}:` : '';
      text(label, X0 + GEO.headerRightX + 2, ly, { size: 7 });
      const lw = label ? pdf.getTextWidth(label) + 1.5 : 0;
      text(v, X0 + GEO.headerRightX + 2 + lw, ly, { size: 7, bold: true, maxW: GEO.boxW - GEO.headerRightX - 4 - lw });
      ly += 3.3;
    });

    // --- Patient / doctor / bill details
    const py = hy + GEO.partyH;
    line(X0, py, X0 + GEO.boxW, py);
    line(X0 + GEO.patientW, hy, X0 + GEO.patientW, py);
    line(X0 + GEO.patientW + GEO.doctorW, hy, X0 + GEO.patientW + GEO.doctorW, py);
    underline('Patient Name:', X0 + 2, hy + 2.6, 6.5);
    text(m.patientName, X0 + 2, hy + 6.8, { size: 8.5, bold: true, maxW: GEO.patientW - 4 });
    text(m.patientPlace, X0 + 2, hy + 10.4, { size: 7, maxW: GEO.patientW - 4 });
    text('Doctor Name :', X0 + GEO.patientW + 2, hy + 2.6, { size: 7 });
    const docLines = (pdf.splitTextToSize(m.doctor, GEO.doctorW - 4) as string[]).slice(0, 3);
    docLines.forEach((l, i) => text(l, X0 + GEO.patientW + 2, hy + 7 + i * 3.4, { size: 8, bold: true }));
    const bx = X0 + GEO.patientW + GEO.doctorW + 2;
    const bw = GEO.boxW - GEO.patientW - GEO.doctorW - 4;
    const details: [string, string, boolean][] = [['Bill No', m.billNo, true], ['Date', m.date, false], ['Payment Mode', m.payMode, true]];
    if (m.user) details.push(['User', m.user, false]);
    details.forEach(([k, v, b], i) => {
      const y = hy + 2.8 + i * 3.6;
      text(k, bx, y, { size: 7.5 });
      text(':', bx + 18, y, { size: 7.5 });
      text(v, bx + 20.5, y, { size: 7.5, bold: b, maxW: bw - 20.5 });
    });

    // --- Item table: head
    const ty = py + GEO.tableHeadH;
    line(X0, ty, X0 + GEO.boxW, ty);
    const bodyBottom = ty + g.rowsPerPage * GEO.rowH;
    // vertical lines for head and body
    for (let i = 1; i < GEO.cols.length; i++) line(X0 + colX[i], py, X0 + colX[i], bodyBottom);
    GEO.cols.forEach((w, i) => {
      const x = X0 + colX[i];
      const pos = colAlign[i] === 'left' ? x + 1 : colAlign[i] === 'right' ? x + w - 1 : x + w / 2;
      text(COLUMN_TITLES[i], pos, py + GEO.tableHeadH / 2, { size: 7.5, bold: true, align: colAlign[i] });
    });
    // rows
    rows.forEach((r, ri) => {
      const cy = ty + ri * GEO.rowH + GEO.rowH / 2;
      cellKeys.forEach((k, i) => {
        const w = GEO.cols[i];
        const x = X0 + colX[i];
        const pos = colAlign[i] === 'left' ? x + 1 : colAlign[i] === 'right' ? x + w - 1 : x + w / 2;
        text(String(r[k]), pos, cy, { size: 7.5, align: colAlign[i], maxW: w - 2 });
      });
    });
    line(X0, bodyBottom, X0 + GEO.boxW, bodyBottom);

    // --- Footer
    if (!last) {
      text(`Continued on the next sheet (${p + 1} of ${total})`, X0 + GEO.boxW / 2, bodyBottom + footerH / 2, { size: 8, align: 'center' });
      return;
    }
    const fy = bodyBottom;
    line(X0 + GEO.footLeftW, fy, X0 + GEO.footLeftW, Y0 + g.boxH);
    // words
    line(X0, fy + 9, X0 + GEO.footLeftW, fy + 9);
    underline('Amount in Words:', X0 + 2, fy + 2.4, 6.5);
    const wl = (pdf.splitTextToSize(m.words, GEO.footLeftW - 4) as string[]).slice(0, 2);
    wl.forEach((l, i) => text(l, X0 + 2, fy + 5.4 + i * 3, { size: 7.5, bold: true }));
    // GST table
    line(X0 + GEO.gstTableW, fy + 9, X0 + GEO.gstTableW, Y0 + g.boxH);
    const gx = X0 + 2, gw = GEO.gstTableW - 4;
    underline('GST%', gx, fy + 11.8, 7, true);
    if (m.interState) underline('IGST', gx + gw, fy + 11.8, 7, true, 'right');
    else { underline('CGST', gx + gw * 0.55 + 8, fy + 11.8, 7, true, 'right'); underline('SGST', gx + gw, fy + 11.8, 7, true, 'right'); }
    m.gstSummary.slice(0, 6).forEach((g, i) => {
      const y = fy + 15.6 + i * 3.4;
      text(g.rate, gx, y, { size: 7 });
      if (m.interState) text(g.igst, gx + gw, y, { size: 7, align: 'right' });
      else { text(g.cgst, gx + gw * 0.55 + 8, y, { size: 7, align: 'right' }); text(g.sgst, gx + gw, y, { size: 7, align: 'right' }); }
    });
    // goods value + terms
    const rx = X0 + GEO.gstTableW + 2;
    text(`Goods Value :`, rx, fy + 12, { size: 7.5 });
    text(m.goodsValue, rx + 20, fy + 12, { size: 7.5, bold: true });
    text(`Total GST Amt:`, rx + 36, fy + 12, { size: 7.5 });
    text(m.totalGst, rx + 56, fy + 12, { size: 7.5, bold: true });
    text('GOODS ONCE SOLD CANNOT BE TAKEN BACK', rx, Y0 + g.boxH - 3, { size: 7, bold: true });
    // right: bill value, net amount, signature
    const sx = X0 + GEO.footLeftW + 2;
    const sw = GEO.boxW - GEO.footLeftW - 4;
    const billLines: [string, string][] = [['Bill Value', m.billValue], ...m.adjustments];
    billLines.forEach(([k, v], i) => {
      const y = fy + 3 + i * 3.6;
      text(k, sx, y, { size: 7.5 });
      text(':', sx + 18, y, { size: 7.5 });
      text(v, sx + sw, y, { size: 7.5, align: 'right' });
    });
    const netTop = fy + 11.5;
    line(X0 + GEO.footLeftW, netTop, X0 + GEO.boxW, netTop);
    line(X0 + GEO.footLeftW, netTop + 8.5, X0 + GEO.boxW, netTop + 8.5);
    text('Net Amount :', sx, netTop + 4.5, { size: 10 });
    text(m.netAmount, sx + sw, netTop + 4.5, { size: 12, bold: true, align: 'right' });
    text(`For ${m.footerShop}`, sx, netTop + 12.5, { size: 7.5, maxW: sw });
    text('Authorised Signatory', sx + sw, Y0 + g.boxH - 3, { size: 6.5, align: 'right' });

    if (m.cancelled) {
      pdf.setTextColor(220, 38, 38);
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(46);
      pdf.text('CANCELLED', X0 + GEO.boxW / 2, Y0 + g.boxH / 2, { align: 'center', angle: 20, baseline: 'middle' });
      pdf.setTextColor(0);
    }
  });

  return pdf;
};
