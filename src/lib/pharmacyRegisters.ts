import { EnhancedInvoice } from '../types/billing';
import { Medicine, DrugSchedule } from '../types';

export interface ScheduleRegisterRow {
  date: string;
  invoiceId: string;
  schedule: DrugSchedule;
  drug: string;
  batchNo: string;
  expiryDate: string;
  quantity: number;
  patientName: string;
  patientAddress: string;
  prescriber: string;
  prescriberAddress: string;
}

/** Schedule H / H1 / X sales, derived from issued invoices (no separate data entry). */
export const buildScheduleRegister = (
  invoices: EnhancedInvoice[],
  medicines: Medicine[],
  only: DrugSchedule[] = ['H', 'H1', 'X']
): ScheduleRegisterRow[] => {
  const byId = new Map(medicines.map(m => [m.id, m]));
  const rows: ScheduleRegisterRow[] = [];
  for (const inv of invoices) {
    if (inv.invoiceStatus === 'cancelled' || inv.invoiceStatus === 'draft') continue;
    for (const it of inv.items) {
      const med = it.medicineId ? byId.get(it.medicineId) : undefined;
      const schedule = med?.schedule || 'none';
      if (!only.includes(schedule)) continue;
      rows.push({
        date: inv.invoiceDate,
        invoiceId: inv.id,
        schedule,
        drug: it.name,
        batchNo: it.batchNo || med?.batchNo || '',
        expiryDate: it.expiryDate || med?.expiryDate || '',
        quantity: it.quantity,
        patientName: inv.customerDetails.name,
        patientAddress: inv.customerDetails.address || '',
        prescriber: inv.customerDetails.doctorName || '',
        prescriberAddress: inv.customerDetails.doctorAddress || ''
      });
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
};

export interface CustomerDue {
  key: string;
  name: string;
  phone: string;
  totalDue: number;
  invoices: EnhancedInvoice[];
}

/** Unpaid / part-paid invoices grouped by customer (phone, else name). */
export const buildCustomerDues = (invoices: EnhancedInvoice[]): CustomerDue[] => {
  const map = new Map<string, CustomerDue>();
  for (const inv of invoices) {
    if (inv.invoiceStatus !== 'issued' || inv.balanceDue <= 0.009) continue;
    const phone = (inv.customerDetails.phone || '').replace(/\D/g, '');
    const key = phone || inv.customerDetails.name.trim().toLowerCase();
    const cur = map.get(key) || { key, name: inv.customerDetails.name, phone, totalDue: 0, invoices: [] };
    cur.totalDue = Math.round((cur.totalDue + inv.balanceDue) * 100) / 100;
    cur.invoices.push(inv);
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.totalDue - a.totalDue);
};

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export const scheduleRegisterToCsv = (rows: ScheduleRegisterRow[]): string => {
  const head = ['Date', 'Bill No', 'Schedule', 'Drug', 'Batch', 'Expiry', 'Qty', 'Patient', 'Patient Address', 'Prescriber', 'Prescriber Address'];
  const lines = rows.map(r => [
    new Date(r.date).toLocaleDateString('en-IN'), r.invoiceId, r.schedule, r.drug, r.batchNo,
    r.expiryDate, r.quantity, r.patientName, r.patientAddress, r.prescriber, r.prescriberAddress
  ].map(csvCell).join(','));
  return [head.map(csvCell).join(','), ...lines].join('\n');
};
