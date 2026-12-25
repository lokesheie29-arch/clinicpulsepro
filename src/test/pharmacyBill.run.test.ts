import { describe, it, expect } from 'vitest';
import { buildPharmacyBillModel, isPharmacyBill, shortExpiry, GEO } from '../lib/pharmacyBillLayout';
import { buildPharmacyBillPdf } from '../lib/pharmacyBillPdf';
import { buildInvoicePdf } from '../lib/invoicePdf';
import { buildCounterBillItems } from '../lib/counterBill';
import { calculateInvoiceSummary } from '../lib/gstEngine';

const invoice = (n: number, extra: Record<string, unknown> = {}): any => {
  const rx: any[] = Array.from({ length: n }, (_, i) => ({
    id: 'p' + i, medicineId: 'm' + i, medicineName: `MED ${i + 1}`, batchNo: 'B' + i, expiryDate: '2027-08-31', hsn: '3004',
    quantity: 2, pricePerUnit: 105, gstRate: 5, totalPrice: 210, manufacturer: 'cipla-pharma'
  }));
  const items = buildCounterBillItems(rx, 0);
  return {
    id: 'INV/2026-27/0007', invoiceDate: '2026-08-15T10:00:00Z', invoiceStatus: 'issued', isInterState: false,
    businessDetails: { businessName: 'Sample Medicals', address: '12 Main St', city: 'Kanchipuram', pincode: '631501', drugLicenseNo: 'DL-1', gstin: '33ABCDE1234F1Z5', email: 'a@b.c', phone: '99' },
    customerDetails: { name: 'Ravi', address: 'KPM', doctorName: 'Dr A (123)' },
    items, ...calculateInvoiceSummary(items, true), payments: [{ paymentMethod: 'upi' }], balanceDue: 0, createdBy: 'Staff', ...extra
  };
};

describe('pharmacy bill model', () => {
  it('formats expiry as MM/YY and uppercases a 6-letter maker code', () => {
    expect(shortExpiry('2027-08-31')).toBe('08/27');
    expect(shortExpiry('2027-05')).toBe('05/27');
    const m = buildPharmacyBillModel(invoice(1));
    expect(m.pages[0][0].exp).toBe('08/27');
    expect(m.pages[0][0].mfr).toBe('CIPLA-');
  });
  it('splits long bills into sheets of 12 rows, totals match the invoice', () => {
    const inv = invoice(14);
    const m = buildPharmacyBillModel(inv);
    expect(m.pages.map(p => p.length)).toEqual([GEO.rowsPerPage, 2]);
    expect(m.netAmount).toBe(inv.grandTotal.toFixed(2));
    expect(m.payMode).toBe('UPI');
    expect(m.words.endsWith('ONLY')).toBe(true);
  });
  it('only lists licence lines the shop has filled in', () => {
    const labels = buildPharmacyBillModel(invoice(1)).licenceLines.map(l => l[0]);
    expect(labels).toEqual(['DL NO', 'GSTIN', 'Ph']);
  });
  it('is used for medicine-only bills, not for bills with consultation or lab lines', () => {
    expect(isPharmacyBill(invoice(2))).toBe(true);
    const mixed = invoice(1);
    mixed.items.push({ ...mixed.items[0], category: 'opd_consultation' });
    expect(isPharmacyBill(mixed)).toBe(false);
  });
});

describe('pharmacy bill PDF', () => {
  it('is A5 landscape and one page per 12 items', () => {
    const one = buildPharmacyBillPdf(invoice(3));
    expect(one.getNumberOfPages()).toBe(1);
    expect(Math.round(one.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(one.internal.pageSize.getHeight())).toBe(148);
    expect(buildPharmacyBillPdf(invoice(14)).getNumberOfPages()).toBe(2);
  });
  it('can be A4 portrait: same columns, taller table, 44 items a sheet', () => {
    const a4 = buildPharmacyBillPdf(invoice(14), 'a4');
    expect(Math.round(a4.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(a4.internal.pageSize.getHeight())).toBe(297);
    expect(a4.getNumberOfPages()).toBe(1);
    expect(buildPharmacyBillPdf(invoice(50), 'a4').getNumberOfPages()).toBe(2);
    expect(buildPharmacyBillModel(invoice(50), 'a4').pages.map(pg => pg.length)).toEqual([44, 6]);
  });
  it('is what the saved and WhatsApp PDF use for medicine bills', () => {
    const pdf = buildInvoicePdf(invoice(2));
    expect(Math.round(pdf.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(pdf.internal.pageSize.getHeight())).toBe(148);
  });
});
