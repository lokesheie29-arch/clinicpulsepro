/** Pure purchase-bill maths and reports. No UI, no network, so it can be tested directly. */

export interface PurchaseLine {
  name: string;
  hsn: string;
  batchNo: string;
  expiryDate: string; // YYYY-MM-DD (last day of the printed MM/YY)
  qty: number; // paid quantity
  freeQty: number; // scheme / bonus quantity
  mrp: number; // per unit, GST inclusive
  rate: number; // purchase rate per unit before discount and GST
  discountPct: number;
  gstRate: number;
}

export interface PurchaseLineTotals { taxable: number; gst: number; total: number; costPerUnit: number }

export interface PurchaseBill {
  id: string;
  supplierName: string;
  supplierGstin?: string;
  supplierDlNo?: string;
  billNo: string;
  billDate: string;
  dueDate?: string;
  items: (PurchaseLine & PurchaseLineTotals)[];
  subTotal: number;
  gstTotal: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  status: 'unpaid' | 'partial' | 'paid';
  attachmentPath?: string;
  notes?: string;
  createdAt: string;
}

export interface PurchasePayment { id: string; billId: string; amount: number; mode: string; paidOn: string; notes?: string }

export interface SupplierReturnItem { medicineId: string; name: string; batchNo: string; expiryDate: string; qty: number; unitCost: number; gstRate: number }
export interface SupplierReturn {
  id: string;
  supplierName: string;
  returnDate: string;
  reason: 'expired' | 'near_expiry' | 'damaged' | 'other';
  items: SupplierReturnItem[];
  totalValue: number;
  creditNoteNo?: string;
  notes?: string;
  createdAt: string;
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const computeLine = (l: PurchaseLine): PurchaseLineTotals => {
  const taxable = r2(l.qty * l.rate * (1 - (l.discountPct || 0) / 100));
  const gst = r2((taxable * (l.gstRate || 0)) / 100);
  const units = l.qty + (l.freeQty || 0);
  return { taxable, gst, total: r2(taxable + gst), costPerUnit: units > 0 ? r2(taxable / units) : 0 };
};

export const computeBillTotals = (lines: PurchaseLine[]) => {
  const parts = lines.map(computeLine);
  const subTotal = r2(parts.reduce((a, p) => a + p.taxable, 0));
  const gstTotal = r2(parts.reduce((a, p) => a + p.gst, 0));
  const exact = subTotal + gstTotal;
  const grandTotal = Math.round(exact);
  return { parts, subTotal, gstTotal, roundOff: r2(grandTotal - exact), grandTotal };
};

export const statusFor = (paid: number, grand: number): 'unpaid' | 'partial' | 'paid' =>
  paid >= grand - 0.005 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

/** "MM/YY" as printed on the strip -> last day of that month, YYYY-MM-DD. */
export const expiryFromMonthYear = (mmYY: string): string | null => {
  const m = /^(\d{1,2})\s*[/-]\s*(\d{2}|\d{4})$/.exec(mmYY.trim());
  if (!m) return null;
  const month = Number(m[1]);
  const year = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  if (month < 1 || month > 12) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
};

export interface SupplierBalance { supplier: string; billed: number; paid: number; returns: number; outstanding: number; overdueBills: number }

/** What the shop still owes each distributor: billed - paid - value of goods returned. */
export const supplierBalances = (bills: PurchaseBill[], returns: SupplierReturn[], today = new Date().toISOString().slice(0, 10)): SupplierBalance[] => {
  const map = new Map<string, SupplierBalance>();
  const get = (s: string) => {
    if (!map.has(s)) map.set(s, { supplier: s, billed: 0, paid: 0, returns: 0, outstanding: 0, overdueBills: 0 });
    return map.get(s)!;
  };
  for (const b of bills) {
    const s = get(b.supplierName);
    s.billed = r2(s.billed + b.grandTotal);
    s.paid = r2(s.paid + b.paidAmount);
    if (b.status !== 'paid' && b.dueDate && b.dueDate < today) s.overdueBills += 1;
  }
  for (const r of returns) {
    const s = get(r.supplierName);
    s.returns = r2(s.returns + r.totalValue);
  }
  return [...map.values()]
    .map(s => ({ ...s, outstanding: r2(Math.max(0, s.billed - s.paid - s.returns)) }))
    .sort((a, b) => b.outstanding - a.outstanding);
};

export interface ExpiryRow<T> { item: T; daysLeft: number }

/** Batches that are expired or expire within `withinDays`, soonest first. Empty batches are ignored. */
export const expiringStock = <T extends { stock: number; expiryDate: string }>(items: T[], withinDays: number, today = new Date()): ExpiryRow<T>[] => {
  const t0 = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return items
    .filter(i => i.stock > 0 && i.expiryDate)
    .map(i => ({ item: i, daysLeft: Math.round((Date.parse(i.expiryDate + 'T00:00:00Z') - t0) / 86400000) }))
    .filter(r => r.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
};

export const returnValue = (items: SupplierReturnItem[]) =>
  r2(items.reduce((a, i) => a + i.qty * i.unitCost * (1 + (i.gstRate || 0) / 100), 0));
