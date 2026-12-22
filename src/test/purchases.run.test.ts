import { describe, it, expect } from 'vitest';
import { computeLine, computeBillTotals, statusFor, expiryFromMonthYear, supplierBalances, expiringStock, returnValue } from '../lib/purchases';

const line = { name: 'Paracetamol 500', hsn: '3004', batchNo: 'B1', expiryDate: '2027-12-31', qty: 100, freeQty: 10, mrp: 30, rate: 20, discountPct: 10, gstRate: 12 };

describe('purchase bill maths', () => {
  it('applies discount then GST, and spreads cost over free units', () => {
    const t = computeLine(line);
    expect(t.taxable).toBe(1800); // 100 x 20 x 0.9
    expect(t.gst).toBe(216);
    expect(t.total).toBe(2016);
    expect(t.costPerUnit).toBe(16.36); // 1800 / 110
  });
  it('rounds the bill to a whole rupee and keeps the round-off', () => {
    const b = computeBillTotals([{ ...line, qty: 3, freeQty: 0, rate: 33.33, discountPct: 0 }]);
    expect(b.grandTotal).toBe(112);
    expect(Math.abs(b.subTotal + b.gstTotal + b.roundOff - b.grandTotal)).toBeLessThan(0.005);
  });
  it('derives payment status', () => {
    expect(statusFor(0, 500)).toBe('unpaid');
    expect(statusFor(200, 500)).toBe('partial');
    expect(statusFor(500, 500)).toBe('paid');
  });
  it('reads the MM/YY printed on a strip as the last day of the month', () => {
    expect(expiryFromMonthYear('02/28')).toBe('2028-02-29');
    expect(expiryFromMonthYear('12-26')).toBe('2026-12-31');
    expect(expiryFromMonthYear('13/26')).toBeNull();
  });
});

describe('supplier balances and expiry', () => {
  const bill = (o: any) => ({ id: 'x', billNo: '1', billDate: '2026-01-01', items: [], subTotal: 0, gstTotal: 0, roundOff: 0, createdAt: '', ...o });
  it('subtracts payments and returned goods per supplier', () => {
    const rows = supplierBalances(
      [bill({ supplierName: 'A', grandTotal: 1000, paidAmount: 300, status: 'partial', dueDate: '2026-01-10' }), bill({ supplierName: 'B', grandTotal: 500, paidAmount: 500, status: 'paid' })] as any,
      [{ supplierName: 'A', totalValue: 200 }] as any,
      '2026-02-01'
    );
    expect(rows[0]).toMatchObject({ supplier: 'A', outstanding: 500, overdueBills: 1 });
    expect(rows[1]).toMatchObject({ supplier: 'B', outstanding: 0 });
  });
  it('lists expired and soon-to-expire batches, soonest first, skipping empty ones', () => {
    const today = new Date(2026, 5, 1);
    const rows = expiringStock([
      { stock: 5, expiryDate: '2026-08-01' }, { stock: 5, expiryDate: '2026-05-01' }, { stock: 0, expiryDate: '2026-05-02' }, { stock: 5, expiryDate: '2028-01-01' }
    ], 90, today);
    expect(rows.map(r => r.item.expiryDate)).toEqual(['2026-05-01', '2026-08-01']);
    expect(rows[0].daysLeft).toBeLessThan(0);
  });
  it('values a return at cost plus GST', () => {
    expect(returnValue([{ medicineId: 'm', name: 'x', batchNo: 'b', expiryDate: '', qty: 10, unitCost: 16, gstRate: 12 }])).toBe(179.2);
  });
});
