import { EnhancedInvoice } from '../types/billing';

export interface DoctorRow {
  key: string; name: string; bills: number;
  consultation: number; medicines: number; lab: number; other: number;
  total: number; paid: number; due: number;
}

/** "Dr. A, MD (TMC-1)" -> "Dr. A, MD" so the same doctor groups together on older bills. */
const cleanName = (n: string) => n.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** Doctor-wise totals from the issued bills in a date range (YYYY-MM-DD, inclusive). Cancelled and draft bills are left out. */
export const buildDoctorReport = (invoices: EnhancedInvoice[], from: string, to: string): DoctorRow[] => {
  const rows = new Map<string, DoctorRow>();
  for (const inv of invoices) {
    if (inv.invoiceStatus === 'cancelled' || inv.invoiceStatus === 'draft') continue;
    const day = (inv.invoiceDate || '').slice(0, 10);
    if (day < from || day > to) continue;
    const rawName = inv.customerDetails.doctorName || '';
    const name = rawName ? cleanName(rawName) : 'No doctor recorded';
    const key = inv.customerDetails.doctorId && inv.customerDetails.doctorId !== 'doc-other' ? inv.customerDetails.doctorId : `n:${name.toLowerCase()}`;
    const r = rows.get(key) || { key, name, bills: 0, consultation: 0, medicines: 0, lab: 0, other: 0, total: 0, paid: 0, due: 0 };
    r.bills += 1;
    for (const it of inv.items) {
      const amt = it.totalAmount || 0;
      if (it.category === 'opd_consultation') r.consultation += amt;
      else if (it.category === 'pharmacy') r.medicines += amt;
      else if (it.category === 'lab_test') r.lab += amt;
      else r.other += amt;
    }
    r.total += inv.grandTotal;
    r.paid += inv.amountPaid;
    r.due += inv.balanceDue;
    rows.set(key, r);
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
};

const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
export const doctorReportToCsv = (rows: DoctorRow[]): string => {
  const head = ['Doctor', 'Bills', 'Consultation', 'Medicines', 'Lab', 'Other', 'Total', 'Paid', 'Due'];
  return [head.map(cell).join(','), ...rows.map(r => [r.name, r.bills, r.consultation, r.medicines, r.lab, r.other, r.total, r.paid, r.due].map(v => typeof v === 'number' ? cell(Math.round(v * 100) / 100) : cell(v)).join(','))].join('\n');
};

/** Doctors a hospital may list: 1 on the paid Single Doctor plan, otherwise unlimited (trial, multi plan, admin). */
export const doctorLimit = (o: { planId?: string; hasPaidAccess: boolean; isAdmin: boolean; orgType: string }): number =>
  o.orgType === 'hospital' && !o.isAdmin && o.hasPaidAccess && o.planId === 'hospital_single' ? 1 : Infinity;

/** The doctor-wise report is part of the Multiple Doctors plan; it is open during the trial and for admins. */
export const canUseDoctorReport = (o: { planId?: string; hasPaidAccess: boolean; isAdmin: boolean; isTrialActive: boolean }): boolean =>
  o.isAdmin || o.isTrialActive && !o.hasPaidAccess || (o.hasPaidAccess && o.planId === 'hospital_multi');
