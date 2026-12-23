import { describe, it, expect } from 'vitest';
import { buildCounterBillItems } from '../lib/counterBill';
import { buildScheduleRegister, scheduleRegisterToCsv } from '../lib/pharmacyRegisters';
import { LEGAL, isPlaceholder, pendingLegalFields } from '../lib/legalConfig';
import { PrescriptionItem } from '../types';

const rx = (gstRate: number | undefined): PrescriptionItem => ({
  id: 'p1', medicineId: 'm1', medicineName: 'Med', batchNo: 'B1', expiryDate: '2030-01-01', hsn: '3004',
  dosage: '', durationDays: 1, quantity: 1, pricePerUnit: 105, totalPrice: 105, gstRate: gstRate as number
} as PrescriptionItem);

describe('GST defaults', () => {
  it('uses 5% when a medicine has no valid rate', () => {
    const [line] = buildCounterBillItems([rx(undefined)], 0);
    expect(line.gstRate).toBe(5);
  });
  it('keeps nil rate (0%) and 12% when set explicitly', () => {
    expect(buildCounterBillItems([rx(0)], 0)[0].gstRate).toBe(0);
    expect(buildCounterBillItems([rx(12)], 0)[0].gstRate).toBe(12);
  });
});

describe('H1 register prescriber address', () => {
  const inv: any = {
    id: 'INV1', invoiceDate: '2026-12-01', invoiceStatus: 'issued',
    customerDetails: { name: 'Ravi', address: 'Chennai', doctorName: 'Dr A (123)', doctorAddress: 'Clinic Rd, Chennai' },
    items: [{ medicineId: 'm1', name: 'Alprax', batchNo: 'B1', expiryDate: '2030-01-01', quantity: 2 }]
  };
  const meds: any = [{ id: 'm1', schedule: 'H1' }];
  it('carries the prescriber address into the register and CSV', () => {
    const rows = buildScheduleRegister([inv], meds);
    expect(rows[0].prescriberAddress).toBe('Clinic Rd, Chennai');
    expect(scheduleRegisterToCsv(rows)).toContain('Prescriber Address');
    expect(scheduleRegisterToCsv(rows)).toContain('Clinic Rd, Chennai');
  });
});

describe('legal config', () => {
  it('detects placeholders and lists the pending ones', () => {
    expect(isPlaceholder('[to be added]')).toBe(true);
    expect(isPlaceholder('Chennai')).toBe(false);
    expect(pendingLegalFields()).toContain('entityName');
    expect(LEGAL.dataRetentionDaysAfterCancel).toBeGreaterThan(0);
  });
});
