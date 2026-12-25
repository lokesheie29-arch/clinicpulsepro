import jsPDF from 'jspdf';
import { EnhancedInvoice } from '../types/billing';
import { numberToIndianWords } from './gstEngine';
import { getWhatsAppStatus, sendBillAutomatically } from './whatsappAuto';
import { uploadShopFile, openShopFileUrl, invoiceFilePath } from './shopFiles';
import { isPharmacyBill, pharmacyBillSize } from './pharmacyBillLayout';
import { buildPharmacyBillPdf } from './pharmacyBillPdf';

const inr = (n: number) => `Rs ${n.toFixed(2)}`;

const BRAND: [number, number, number] = [15, 118, 110];   // teal
const INK: [number, number, number] = [30, 41, 59];
const MUTED: [number, number, number] = [100, 116, 139];
const ZEBRA: [number, number, number] = [241, 245, 249];

/** Styled A4 GST tax invoice (text-based PDF, small file, works offline). */
export const buildInvoicePdf = (inv: EnhancedInvoice): jsPDF => {
  // Medicine counter bills use the landscape GST tax bill format (A5, or A4 if chosen on the bill screen).
  if (isPharmacyBill(inv)) return buildPharmacyBillPdf(inv, pharmacyBillSize());
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const b = inv.businessDetails;
  const W = 210, L = 12, R = W - 12;
  const text = (t: string, x: number, y: number, o: { size?: number; bold?: boolean; color?: [number, number, number]; align?: 'left' | 'right' | 'center' } = {}) => {
    pdf.setFont('helvetica', o.bold ? 'bold' : 'normal');
    pdf.setFontSize(o.size ?? 9);
    pdf.setTextColor(...(o.color ?? INK));
    pdf.text(t, x, y, { align: o.align ?? 'left' });
  };

  // Header band
  pdf.setFillColor(...BRAND);
  pdf.rect(0, 0, W, 30, 'F');
  text(b.tradeName || b.businessName, L, 12, { size: 17, bold: true, color: [255, 255, 255] });
  text(`${b.address}, ${b.city} ${b.pincode}`, L, 18, { size: 8.5, color: [226, 245, 242] });
  text([`Ph: ${b.phone}`, b.gstin ? `GSTIN: ${b.gstin}` : '', b.drugLicenseNo ? `DL No: ${b.drugLicenseNo}` : ''].filter(Boolean).join('   |   '), L, 23.5, { size: 8.5, color: [226, 245, 242] });
  text('TAX INVOICE', R, 13, { size: 14, bold: true, color: [255, 255, 255], align: 'right' });

  // Bill + customer boxes
  let y = 38;
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(L, y - 4, 92, 25, 2, 2);
  pdf.roundedRect(L + 96, y - 4, R - L - 96, 25, 2, 2);
  text('BILLED TO', L + 3, y, { size: 7.5, bold: true, color: MUTED });
  text(inv.customerDetails.name, L + 3, y + 5.5, { size: 11, bold: true });
  if (inv.customerDetails.phone) text(`Phone: ${inv.customerDetails.phone}`, L + 3, y + 10.5);
  if (inv.customerDetails.address) text(inv.customerDetails.address.slice(0, 48), L + 3, y + 15);
  text('BILL DETAILS', L + 99, y, { size: 7.5, bold: true, color: MUTED });
  text(`Bill No: ${inv.id}`, L + 99, y + 5.5, { bold: true });
  text(`Date: ${new Date(inv.invoiceDate).toLocaleDateString('en-IN')}`, L + 99, y + 10.5);
  if (inv.customerDetails.doctorName) {
    const doc = pdf.splitTextToSize(`Prescribed by: ${inv.customerDetails.doctorName}`, 84) as string[];
    text(doc[0], L + 99, y + 15);
    if (doc[1]) text(doc[1].slice(0, 52), L + 99, y + 19);
  }

  // Items table
  y += 29;
  const cols = { item: L + 2, batch: 88, exp: 114, qty: 134, rate: 150, gst: 160, amt: R - 2 };
  const header = () => {
    pdf.setFillColor(...BRAND);
    pdf.rect(L, y - 4.5, R - L, 7, 'F');
    const h = { size: 8, bold: true, color: [255, 255, 255] as [number, number, number] };
    text('Item', cols.item, y, h); text('Batch', cols.batch, y, h); text('Expiry', cols.exp, y, h);
    text('Qty', cols.qty, y, { ...h, align: 'right' }); text('MRP', cols.rate, y, { ...h, align: 'right' });
    text('GST%', cols.gst + 6, y, { ...h, align: 'right' }); text('Amount', cols.amt, y, { ...h, align: 'right' });
    y += 7;
  };
  header();
  inv.items.forEach((it, i) => {
    if (y > 255) { pdf.addPage(); y = 20; header(); }
    if (i % 2 === 0) { pdf.setFillColor(...ZEBRA); pdf.rect(L, y - 4, R - L, 6.2, 'F'); }
    text(it.name.slice(0, 40), cols.item, y);
    text(it.batchNo || '-', cols.batch, y);
    text(it.expiryDate ? it.expiryDate.slice(0, 7) : '-', cols.exp, y);
    text(String(it.quantity), cols.qty, y, { align: 'right' });
    text(it.unitPrice.toFixed(2), cols.rate, y, { align: 'right' });
    text(String(it.gstRate), cols.gst + 6, y, { align: 'right' });
    text(it.totalAmount.toFixed(2), cols.amt, y, { align: 'right', bold: true });
    y += 6.2;
  });
  pdf.setDrawColor(203, 213, 225); pdf.line(L, y - 2, R, y - 2);

  // GST summary (left) + totals (right)
  if (y > 225) { pdf.addPage(); y = 20; }
  y += 5;
  const top = y;
  text('GST SUMMARY', L, y, { size: 7.5, bold: true, color: MUTED }); y += 4.5;
  text('Rate', L, y, { size: 8, bold: true }); text('Taxable', L + 28, y, { size: 8, bold: true, align: 'right' });
  text('CGST', L + 46, y, { size: 8, bold: true, align: 'right' }); text('SGST', L + 64, y, { size: 8, bold: true, align: 'right' });
  if (inv.totalIgst) text('IGST', L + 82, y, { size: 8, bold: true, align: 'right' });
  y += 4.5;
  (inv.taxBreakdowns || []).forEach(t => {
    text(`${t.rate}%`, L, y, { size: 8 }); text(t.taxableValue.toFixed(2), L + 28, y, { size: 8, align: 'right' });
    text(t.cgstAmount.toFixed(2), L + 46, y, { size: 8, align: 'right' }); text(t.sgstAmount.toFixed(2), L + 64, y, { size: 8, align: 'right' });
    if (inv.totalIgst) text(t.igstAmount.toFixed(2), L + 82, y, { size: 8, align: 'right' });
    y += 4.5;
  });

  let ty = top;
  const row = (label: string, value: string, bold = false) => {
    text(label, 120, ty, { bold, size: bold ? 10 : 9 });
    text(value, R, ty, { bold, size: bold ? 10 : 9, align: 'right' });
    ty += 5.5;
  };
  row('Taxable value', inr(inv.totalTaxable));
  if (inv.totalCgst) row('CGST', inr(inv.totalCgst));
  if (inv.totalSgst) row('SGST', inr(inv.totalSgst));
  if (inv.totalIgst) row('IGST', inr(inv.totalIgst));
  if (inv.roundOff) row('Round off', inr(inv.roundOff));
  pdf.setFillColor(...BRAND); pdf.roundedRect(118, ty - 4, R - 118, 8, 1.5, 1.5, 'F');
  text('GRAND TOTAL', 121, ty + 1.2, { bold: true, size: 10, color: [255, 255, 255] });
  text(inr(inv.grandTotal), R - 3, ty + 1.2, { bold: true, size: 10, color: [255, 255, 255], align: 'right' });
  ty += 10;
  row('Paid', inr(inv.amountPaid));
  if (inv.balanceDue > 0) row('Balance due', inr(inv.balanceDue), true);

  y = Math.max(y, ty) + 4;
  text(`Amount in words: ${numberToIndianWords(inv.grandTotal)}`, L, y, { size: 8.5, bold: true });
  y += 5;
  text(`Status: ${inv.paymentStatus.toUpperCase()}`, L, y, { size: 8.5, color: inv.paymentStatus === 'paid' ? [4, 120, 87] : [190, 18, 60], bold: true });

  // Footer
  text('Medicines once sold are returnable only with this bill and batch verification. Prices are inclusive of GST.', L, 280, { size: 7.5, color: MUTED });
  text('Get well soon!', L, 285, { size: 8.5, bold: true, color: BRAND });
  text(`For ${b.tradeName || b.businessName}`, R, 276, { size: 8.5, align: 'right' });
  text('Authorised Signatory', R, 285, { size: 8, color: MUTED, align: 'right' });
  return pdf;
};

export const invoicePdfFileName = (inv: EnhancedInvoice) => `${inv.id.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;

/** Stores a PDF copy of the invoice in the shop's private storage (overwrites the earlier copy). */
export const saveInvoicePdfCopy = (inv: EnhancedInvoice) =>
  uploadShopFile('invoices', inv.id, buildInvoicePdf(inv).output('blob'), 'pdf', 'application/pdf');

/** Brings the stored copy up to date (payments may have changed) and opens it in a new tab. */
export const openSavedInvoiceCopy = async (inv: EnhancedInvoice) => {
  await saveInvoicePdfCopy(inv);
  const url = await openShopFileUrl(invoiceFilePath(inv.id));
  if (!url) throw new Error('Could not open the saved copy.');
  window.open(url, '_blank');
};

export const downloadInvoicePdf = (inv: EnhancedInvoice) => {
  buildInvoicePdf(inv).save(invoicePdfFileName(inv));
};

export const whatsappMessage = (inv: EnhancedInvoice) =>
  `Hello ${inv.customerDetails.name}, thank you for visiting ${inv.businessDetails.tradeName || inv.businessDetails.businessName}. ` +
  `Your bill ${inv.id} for Rs ${inv.grandTotal.toFixed(2)} PDF is attached below.` +
  (inv.balanceDue > 0 ? ` Balance due: Rs ${inv.balanceDue.toFixed(2)}.` : '');

export let lastAutoSendError = '';

export type PdfShareResult = 'sent_automatically' | 'shared' | 'downloaded_chat_opened' | 'downloaded' | 'cancelled';

/**
 * Send the PDF bill to the customer's WhatsApp.
 * WhatsApp Web / app cannot be pre-filled with a file, so we save the PDF and open the
 * customer's own chat (their number, with a short message). Staff attach the saved PDF
 * with the paperclip. Fully automatic sending needs the WhatsApp Business API.
 * If there is no valid phone number, fall back to the device share sheet.
 */
export const sharePdfBillOnWhatsApp = async (inv: EnhancedInvoice): Promise<PdfShareResult> => {
  const pdf = buildInvoicePdf(inv);
  const name = invoicePdfFileName(inv);
  const text = whatsappMessage(inv);
  const phone = (inv.customerDetails.phone || '').replace(/\D/g, '');

  // Automatic sending when the facility has connected the WhatsApp Business API.
  if (phone.length >= 10 && (await getWhatsAppStatus()).connected) {
    try {
      const dataUri = pdf.output('datauristring');
      await sendBillAutomatically({
        phone,
        customerName: inv.customerDetails.name,
        billNo: inv.id,
        amount: inv.grandTotal.toFixed(2),
        filename: name,
        pdfBase64: dataUri.slice(dataUri.indexOf('base64,') + 7)
      });
      return 'sent_automatically';
    } catch (e: any) {
      console.error('Automatic WhatsApp send failed, using manual flow:', e);
      lastAutoSendError = e?.message || 'Automatic send failed';
    }
  }

  if (phone.length >= 10) {
    pdf.save(name);
    window.open(`https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(text)}`, '_blank');
    return 'downloaded_chat_opened';
  }

  const file = new File([pdf.output('blob')], name, { type: 'application/pdf' });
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
  return 'downloaded';
};
