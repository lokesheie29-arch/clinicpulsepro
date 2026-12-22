import jsPDF from 'jspdf';
import { EnhancedInvoice } from '../types/billing';

const inr = (n: number) => `Rs ${n.toFixed(2)}`;

/** Plain, text-based GST tax invoice PDF (A4). */
export const buildInvoicePdf = (inv: EnhancedInvoice): jsPDF => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const b = inv.businessDetails;
  let y = 14;
  const line = (text: string, x = 14, size = 10, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.text(text, x, y);
  };

  line(b.tradeName || b.businessName, 14, 16, true); y += 6;
  line(`${b.address}, ${b.city} ${b.pincode}`, 14, 9); y += 4.5;
  line(`Phone: ${b.phone}${b.gstin ? `   GSTIN: ${b.gstin}` : ''}${b.drugLicenseNo ? `   DL No: ${b.drugLicenseNo}` : ''}`, 14, 9); y += 8;
  line('TAX INVOICE', 14, 12, true);
  line(`Bill No: ${inv.id}`, 120, 10, true); y += 5.5;
  line(`Date: ${new Date(inv.invoiceDate).toLocaleDateString('en-IN')}`, 120, 10); 
  line(`Customer: ${inv.customerDetails.name}`, 14, 10); y += 5;
  if (inv.customerDetails.phone) { line(`Phone: ${inv.customerDetails.phone}`, 14, 10); }
  if (inv.customerDetails.doctorName) { line(`Prescribed by: ${inv.customerDetails.doctorName}`, 120, 10); }
  y += 7;

  pdf.setDrawColor(150); pdf.line(14, y - 4, 196, y - 4);
  line('Item', 14, 9, true); line('Batch', 90, 9, true); line('Qty', 118, 9, true);
  line('Rate', 132, 9, true); line('GST%', 154, 9, true); line('Amount', 196 - 18, 9, true);
  y += 2; pdf.line(14, y, 196, y); y += 5;

  for (const it of inv.items) {
    if (y > 265) { pdf.addPage(); y = 16; }
    line(it.name.slice(0, 38), 14, 9);
    line(it.batchNo || '-', 90, 9);
    line(String(it.quantity), 118, 9);
    line(it.unitPrice.toFixed(2), 132, 9);
    line(String(it.gstRate), 154, 9);
    line(it.totalAmount.toFixed(2), 196 - 18, 9);
    y += 5;
  }
  pdf.line(14, y - 2, 196, y - 2); y += 4;

  const total = (label: string, v: string, bold = false) => { line(label, 130, 10, bold); line(v, 196 - 22, 10, bold); y += 5.5; };
  total('Taxable value', inr(inv.totalTaxable));
  if (inv.totalCgst) total('CGST', inr(inv.totalCgst));
  if (inv.totalSgst) total('SGST', inr(inv.totalSgst));
  if (inv.totalIgst) total('IGST', inr(inv.totalIgst));
  if (inv.roundOff) total('Round off', inr(inv.roundOff));
  total('Grand Total', inr(inv.grandTotal), true);
  total('Paid', inr(inv.amountPaid));
  if (inv.balanceDue > 0) total('Balance Due', inr(inv.balanceDue), true);
  y += 4;
  line('Thank you. Medicines once sold are returnable only with original bill and batch verification.', 14, 8);
  return pdf;
};

export const invoicePdfFileName = (inv: EnhancedInvoice) => `${inv.id.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;

export const downloadInvoicePdf = (inv: EnhancedInvoice) => {
  buildInvoicePdf(inv).save(invoicePdfFileName(inv));
};

export const whatsappMessage = (inv: EnhancedInvoice) =>
  `Hello ${inv.customerDetails.name}, thank you for visiting ${inv.businessDetails.tradeName || inv.businessDetails.businessName}. ` +
  `Your bill ${inv.id} for Rs ${inv.grandTotal.toFixed(2)} is attached as PDF.` +
  (inv.balanceDue > 0 ? ` Balance due: Rs ${inv.balanceDue.toFixed(2)}.` : '');

export type PdfShareResult = 'shared' | 'downloaded_chat_opened' | 'downloaded' | 'cancelled';

/**
 * Send the PDF bill to the customer's WhatsApp.
 * Mobile: share sheet with the PDF attached. Desktop: PDF downloads and the chat opens to attach it.
 */
export const sharePdfBillOnWhatsApp = async (inv: EnhancedInvoice): Promise<PdfShareResult> => {
  const pdf = buildInvoicePdf(inv);
  const name = invoicePdfFileName(inv);
  const blob = pdf.output('blob');
  const file = new File([blob], name, { type: 'application/pdf' });
  const text = whatsappMessage(inv);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };

  if (nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: `Bill ${inv.id}`, text });
      return 'shared';
    } catch (e: any) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }

  pdf.save(name);
  const phone = (inv.customerDetails.phone || '').replace(/\D/g, '');
  if (phone.length >= 10) {
    window.open(`https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(text)}`, '_blank');
    return 'downloaded_chat_opened';
  }
  return 'downloaded';
};
