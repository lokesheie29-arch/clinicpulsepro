import { describe, it, expect } from 'vitest';
import { buildCustomerDues, buildScheduleRegister } from '../lib/pharmacyRegisters';
import { buildCounterBillItems } from '../lib/counterBill';

const inv = (over: any = {}): any => ({
  id: 'INV/1', invoiceDate: '2026-12-01T10:00:00Z', invoiceStatus: 'issued', balanceDue: 0,
  customerDetails: { name: 'Ravi', phone: '9876543210', address: 'Chennai', doctorName: 'Dr A (123)' },
  items: [{ name: 'Alprax', quantity: 2, medicineId: 'm1', batchNo: 'B1', expiryDate: '2027-01-01' },
          { name: 'Dolo', quantity: 1, medicineId: 'm2' }],
  ...over
});
const meds: any[] = [{ id: 'm1', schedule: 'H1' }, { id: 'm2', schedule: 'none' }];

describe('schedule register', () => {
  it('lists only scheduled drugs from issued bills', () => {
    const rows = buildScheduleRegister([inv(), inv({ id: 'X', invoiceStatus: 'cancelled' })], meds);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ drug: 'Alprax', schedule: 'H1', patientAddress: 'Chennai', prescriber: 'Dr A (123)', quantity: 2 });
  });
});

describe('customer dues', () => {
  it('groups unpaid balances by phone', () => {
    const d = buildCustomerDues([inv({ id: 'A', balanceDue: 100.5 }), inv({ id: 'B', balanceDue: 50 }), inv({ id: 'C' })]);
    expect(d).toHaveLength(1);
    expect(d[0].totalDue).toBe(150.5);
    expect(d[0].invoices).toHaveLength(2);
  });
});

describe('counter bill items', () => {
  it('treats medicine price as GST-inclusive and exempts consultation', () => {
    const items = buildCounterBillItems([{ id: 'p', medicineId: 'm1', medicineName: 'X', batchNo: 'b', expiryDate: '', hsn: '3004', dosage: '', durationDays: 1, quantity: 2, pricePerUnit: 100, totalPrice: 200, gstRate: 12 } as any], 300);
    expect(items[0].totalTax).toBe(0);
    expect(items[0].totalAmount).toBe(300);
    expect(items[1].totalAmount).toBe(200);
    expect(items[1].totalTax).toBe(21.43);
    expect(items[1].taxableAmount).toBe(178.57);
  });
});
