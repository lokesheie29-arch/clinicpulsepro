import { InvoiceLineItem, GstRate } from '../types/billing';
import { PrescriptionItem } from '../types';
import { calculateLineGst } from './gstEngine';

const VALID_RATES = [0, 5, 12, 18, 28];

/** Medicine prices are MRP (GST included); GST is carved out of the price. Turn counter-bill medicines (and an optional consultation fee) into GST invoice lines. */
export const buildCounterBillItems = (
  prescriptions: PrescriptionItem[],
  consultationFee: number,
  isInterState = false
): InvoiceLineItem[] => {
  const items: InvoiceLineItem[] = [];
  const stamp = Date.now();

  if (consultationFee > 0) {
    const c = calculateLineGst({
      unitPrice: consultationFee, quantity: 1, discountAmount: 0,
      gstRate: 0, isInterState, priceType: 'inclusive', treatment: 'exempt'
    });
    items.push({
      id: `item-cons-${stamp}`,
      name: 'Doctor OPD Consultation',
      category: 'opd_consultation',
      hsnSacCode: '999312',
      quantity: 1,
      unit: 'Consultation',
      unitPrice: consultationFee,
      isExempt: true,
      taxTreatment: 'exempt',
      ...c
    });
  }

  prescriptions.forEach((p, idx) => {
    const rate = (VALID_RATES.includes(p.gstRate) ? p.gstRate : 5) as GstRate;
    const c = calculateLineGst({
      unitPrice: p.pricePerUnit,
      quantity: p.quantity,
      discountAmount: p.discountAmount || 0,
      gstRate: rate,
      isInterState,
      priceType: 'inclusive',
      treatment: 'taxable'
    });
    items.push({
      id: `item-rx-${stamp}-${idx}`,
      name: p.medicineName,
      category: 'pharmacy',
      hsnSacCode: p.hsn || '3004',
      quantity: p.quantity,
      unit: 'Units',
      unitPrice: p.pricePerUnit,
      isExempt: false,
      taxTreatment: 'taxable',
      batchNo: p.batchNo,
      expiryDate: p.expiryDate,
      medicineId: p.medicineId,
      manufacturer: p.manufacturer,
      ...c
    });
  });

  return items;
};
