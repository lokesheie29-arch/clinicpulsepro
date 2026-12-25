import { EnhancedInvoice } from '../types/billing';
import { numberToIndianWords } from './gstEngine';

/**
 * The pharmacy "GST TAX BILL": one boxed A5 landscape sheet (210 x 148 mm), laid out like the
 * counter bills Indian chemists already use. The print view and the PDF both draw from this model
 * and these measurements, so they always look the same.
 */

/** Sizes in millimetres. */
export const GEO = {
  pageW: 210,
  pageH: 148,
  margin: 5,
  boxW: 200,
  boxH: 138,
  headerH: 22,
  partyH: 16,
  tableHeadH: 6,
  rowH: 4.6,
  /** Item rows per sheet. A longer bill continues on the next sheet. */
  rowsPerPage: 12,
  /** SL, MFR, Items, Qty, HSN, Exp, Batch, Rate, GST%, Amount (sum = 200). */
  cols: [8, 12, 62, 9, 20, 12, 24, 18, 12, 23] as number[],
  /** Header: left block width, centre of the title, right block starts here. */
  headerRightX: 139,
  titleCenterX: 92,
  /** Party row: patient cell width, doctor cell width (rest is bill details). */
  patientW: 70,
  doctorW: 65,
  /** Footer: left part width (words + GST table), GST table width. */
  footLeftW: 137,
  gstTableW: 60
};

/** Sheet height and rows per sheet for each paper. A5 landscape is 200 x 138 mm; A4 portrait is 200 x 287 mm (same columns, taller table). */
export type BillSize = 'a5' | 'a4';
export const sheetGeo = (size: BillSize) => {
  const boxH = size === 'a4' ? 287 : GEO.boxH;
  const rowsPerPage = size === 'a4' ? 44 : GEO.rowsPerPage;
  const footerH = boxH - GEO.headerH - GEO.partyH - GEO.tableHeadH - rowsPerPage * GEO.rowH;
  return { boxH, rowsPerPage, footerH };
};

/** Paper chosen for pharmacy bills on this computer (set on the bill screen). A5 unless A4 was chosen. */
export const pharmacyBillSize = (): BillSize => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem('clinicpulse_print_layout') === 'a4' ? 'a4' : 'a5';
  } catch { return 'a5'; }
};

export const COLUMN_TITLES = ['SL', 'MFR', 'Items', 'Qty', 'HSN', 'Exp', 'Batch No', 'Rate', 'GST%', 'Amount'] as const;

export interface BillRow {
  sl: number;
  mfr: string;
  item: string;
  qty: string;
  hsn: string;
  exp: string;
  batch: string;
  rate: string;
  gst: string;
  amount: string;
}

export interface GstSummaryRow { rate: string; cgst: string; sgst: string; igst: string }

export interface PharmacyBillModel {
  shopName: string;
  addressLines: string[];
  email: string;
  /** Right-hand header lines as [label, value], only the ones the shop has filled in. */
  licenceLines: [string, string][];
  patientName: string;
  patientPlace: string;
  doctor: string;
  billNo: string;
  date: string;
  payMode: string;
  user: string;
  pages: BillRow[][];
  interState: boolean;
  gstSummary: GstSummaryRow[];
  goodsValue: string;
  totalGst: string;
  billValue: string;
  /** Extra lines between Bill Value and Net Amount (discount, round off). Empty when there are none. */
  adjustments: [string, string][];
  netAmount: string;
  words: string;
  footerShop: string;
  cancelled: boolean;
}

const money = (n: number) => (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);

/** Medicine counter bills (every line is a medicine) use this format. Hospital and lab bills keep theirs. */
export const isPharmacyBill = (inv: EnhancedInvoice): boolean =>
  inv.items.length > 0 && inv.items.every(i => i.category === 'pharmacy');

/** 2027-08-31 or 2027-08 -> 08/27 */
export const shortExpiry = (v?: string): string => {
  if (!v) return '';
  const m = /^(\d{4})-(\d{2})/.exec(v);
  return m ? `${m[2]}/${m[1].slice(2)}` : v;
};

const payModeOf = (inv: EnhancedInvoice): string => {
  const names: Record<string, string> = { cash: 'CASH', upi: 'UPI', card: 'CARD', bank_transfer: 'BANK', cheque: 'CHEQUE', gateway: 'ONLINE' };
  const used = [...new Set((inv.payments || []).map(p => names[p.paymentMethod] || String(p.paymentMethod).toUpperCase()))];
  if (used.length) return used.join(' / ');
  return inv.balanceDue > 0.009 ? 'CREDIT' : 'CASH';
};

export const chunk = <T,>(list: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out.length ? out : [[]];
};

export const buildPharmacyBillModel = (inv: EnhancedInvoice, size: BillSize = 'a5'): PharmacyBillModel => {
  const b = inv.businessDetails;
  const rows: BillRow[] = inv.items.map((it, i) => ({
    sl: i + 1,
    mfr: (it.manufacturer || '').trim().toUpperCase().slice(0, 6),
    item: it.name,
    qty: String(it.quantity),
    hsn: it.hsnSacCode || '',
    exp: shortExpiry(it.expiryDate),
    batch: it.batchNo || '',
    rate: money(it.unitPrice),
    gst: `${it.gstRate}%`,
    amount: money(it.totalAmount)
  }));

  const interState = inv.isInterState || inv.totalIgst > 0;
  const gstSummary: GstSummaryRow[] = (inv.taxBreakdowns || []).map(t => ({
    rate: `${t.rate}%`, cgst: money(t.cgstAmount), sgst: money(t.sgstAmount), igst: money(t.igstAmount)
  }));

  const billValue = inv.items.reduce((a, it) => a + it.totalAmount, 0);
  const adjustments: [string, string][] = [];
  if (inv.totalDiscount > 0.009) adjustments.push(['Discount given', money(inv.totalDiscount)]);
  const roundOff = inv.grandTotal - billValue;
  if (Math.abs(roundOff) > 0.004) adjustments.push(['Round off', `${roundOff > 0 ? '+' : '-'}${money(Math.abs(roundOff))}`]);

  const licenceLines: [string, string][] = [];
  if (b.drugLicenseNo) licenceLines.push(['DL NO', b.drugLicenseNo]);
  if (b.drugLicenseNo2) licenceLines.push(['', b.drugLicenseNo2]);
  if (b.fssaiNo) licenceLines.push(['FSSAI', b.fssaiNo]);
  if (b.gstin) licenceLines.push(['GSTIN', b.gstin]);
  if (b.whatsappNo) licenceLines.push(['WhatsApp', b.whatsappNo]);
  else if (b.phone) licenceLines.push(['Ph', b.phone]);
  if (b.appointmentPhone) licenceLines.push(['Dr. Appointments', b.appointmentPhone]);

  const addr1 = b.address || '';
  const addr2 = [b.city, b.pincode].filter(Boolean).join(' - ');

  return {
    shopName: (b.tradeName || b.businessName || '').toUpperCase(),
    addressLines: [addr1, addr2].filter(Boolean),
    email: b.email || '',
    licenceLines,
    patientName: inv.customerDetails.name || '',
    patientPlace: inv.customerDetails.address || '',
    doctor: inv.customerDetails.doctorName || '',
    billNo: inv.id,
    date: new Date(inv.invoiceDate).toLocaleDateString('en-GB'),
    payMode: payModeOf(inv),
    user: inv.createdBy || '',
    pages: chunk(rows, sheetGeo(size).rowsPerPage),
    interState,
    gstSummary,
    goodsValue: money(inv.totalTaxable),
    totalGst: money(inv.totalTax),
    billValue: money(billValue),
    adjustments,
    netAmount: money(inv.grandTotal),
    words: numberToIndianWords(inv.grandTotal).toUpperCase(),
    footerShop: (b.tradeName || b.businessName || '').toUpperCase(),
    cancelled: inv.invoiceStatus === 'cancelled'
  };
};
