import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'fs';
import { buildInvoicePdf } from '../lib/invoicePdf';
import { buildCounterBillItems } from '../lib/counterBill';
import { calculateInvoiceSummary } from '../lib/gstEngine';

describe('styled invoice pdf', () => {
  it('renders a valid multi-line bill', () => {
    const items = buildCounterBillItems([
      { id: '1', medicineId: 'm', medicineName: 'Dolo 650', batchNo: 'B1', expiryDate: '2027-05-31', hsn: '3004', dosage: '', durationDays: 1, quantity: 10, pricePerUnit: 30, totalPrice: 300, gstRate: 12 } as any,
      { id: '2', medicineId: 'n', medicineName: 'Azithral 500', batchNo: 'B2', expiryDate: '2027-01-31', hsn: '3004', dosage: '', durationDays: 1, quantity: 3, pricePerUnit: 118.5, totalPrice: 355.5, gstRate: 5 } as any
    ], 0);
    const s = calculateInvoiceSummary(items, true);
    const inv: any = { id: 'INV/2026-27/0001', invoiceDate: '2026-12-22T05:00:00Z', items, ...s, amountPaid: s.grandTotal, balanceDue: 0, paymentStatus: 'paid',
      customerDetails: { name: 'Suresh Babu', phone: '9876543210', doctorName: 'Dr A (123)' },
      businessDetails: { businessName: 'Demo Pharmacy', address: '1 Main Rd', city: 'Chennai', pincode: '600001', phone: '99999', gstin: '33ABCDE1234F1Z5', drugLicenseNo: 'DL-1' } };
    const pdf = buildInvoicePdf(inv);
    const buf = Buffer.from(pdf.output('arraybuffer'));
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, buf);
  });
});
