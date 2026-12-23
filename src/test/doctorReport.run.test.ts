import { describe, it, expect } from 'vitest';
import { buildDoctorReport, doctorLimit, canUseDoctorReport } from '../lib/doctorReport';

const inv = (over: any) => ({
  invoiceStatus: 'issued', invoiceDate: '2026-12-10T10:00:00Z', grandTotal: 600, amountPaid: 600, balanceDue: 0,
  customerDetails: { doctorName: 'Dr. A, MD (TMC-1)', doctorId: 'a' },
  items: [{ category: 'opd_consultation', totalAmount: 500 }, { category: 'pharmacy', totalAmount: 100 }], ...over
}) as any;

describe('doctor report', () => {
  it('groups by doctor, splits fee/medicine/lab and skips cancelled and out-of-range bills', () => {
    const rows = buildDoctorReport([
      inv({}), inv({}),
      inv({ invoiceStatus: 'cancelled' }),
      inv({ invoiceDate: '2026-11-01T00:00:00Z' }),
      inv({ customerDetails: { doctorName: 'Dr. B' }, items: [{ category: 'lab_test', totalAmount: 300 }], grandTotal: 300, amountPaid: 100, balanceDue: 200 })
    ], '2026-12-01', '2026-12-31');
    expect(rows.map(r => r.name)).toEqual(['Dr. A, MD', 'Dr. B']);
    expect(rows[0]).toMatchObject({ bills: 2, consultation: 1000, medicines: 200, total: 1200 });
    expect(rows[1]).toMatchObject({ lab: 300, due: 200 });
  });

  it('limits the single-doctor plan and keeps the report for the multi plan', () => {
    expect(doctorLimit({ orgType: 'hospital', planId: 'hospital_single', hasPaidAccess: true, isAdmin: false })).toBe(1);
    expect(doctorLimit({ orgType: 'hospital', planId: 'hospital_multi', hasPaidAccess: true, isAdmin: false })).toBe(Infinity);
    expect(doctorLimit({ orgType: 'hospital', planId: 'hospital_single', hasPaidAccess: false, isAdmin: false })).toBe(Infinity);
    expect(doctorLimit({ orgType: 'pharmacy', planId: 'pharmacy', hasPaidAccess: true, isAdmin: false })).toBe(Infinity);
    expect(canUseDoctorReport({ planId: 'hospital_single', hasPaidAccess: true, isAdmin: false, isTrialActive: false })).toBe(false);
    expect(canUseDoctorReport({ planId: 'hospital_multi', hasPaidAccess: true, isAdmin: false, isTrialActive: false })).toBe(true);
    expect(canUseDoctorReport({ hasPaidAccess: false, isAdmin: false, isTrialActive: true })).toBe(true);
  });
});
