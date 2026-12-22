import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useUser } from '@clerk/react';
import { supabase } from '../lib/supabase';
import { PurchaseBill, PurchasePayment, SupplierReturn, statusFor } from '../lib/purchases';

/** Purchase records live in the database only (no browser copy), so they survive a cleared browser or a new computer. */
interface Ctx {
  bills: PurchaseBill[];
  payments: PurchasePayment[];
  returns: SupplierReturn[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  addBill: (b: Omit<PurchaseBill, 'id' | 'createdAt' | 'status' | 'paidAmount'> & { paidAmount?: number; payMode?: string }) => Promise<PurchaseBill>;
  addPayment: (billId: string, amount: number, mode: string, notes?: string) => Promise<void>;
  addReturn: (r: Omit<SupplierReturn, 'id' | 'createdAt'>) => Promise<void>;
}

const PurchasesContext = createContext<Ctx | undefined>(undefined);
const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const rowToBill = (r: any): PurchaseBill => ({
  id: r.id, supplierName: r.supplier_name, supplierGstin: r.supplier_gstin || undefined, supplierDlNo: r.supplier_dl_no || undefined,
  billNo: r.bill_no, billDate: r.bill_date, dueDate: r.due_date || undefined, items: r.items || [],
  subTotal: Number(r.sub_total), gstTotal: Number(r.gst_total), roundOff: Number(r.round_off), grandTotal: Number(r.grand_total),
  paidAmount: Number(r.paid_amount), status: r.status, attachmentPath: r.attachment_path || undefined, notes: r.notes || undefined, createdAt: r.created_at
});
const rowToPayment = (r: any): PurchasePayment => ({ id: r.id, billId: r.bill_id, amount: Number(r.amount), mode: r.mode, paidOn: r.paid_on, notes: r.notes || undefined });
const rowToReturn = (r: any): SupplierReturn => ({
  id: r.id, supplierName: r.supplier_name, returnDate: r.return_date, reason: r.reason, items: r.items || [], totalValue: Number(r.total_value),
  creditNoteNo: r.credit_note_no || undefined, notes: r.notes || undefined, createdAt: r.created_at
});

export const PurchasesProvider = ({ children }: { children: ReactNode }) => {
  const { isSignedIn } = useUser();
  const [bills, setBills] = useState<PurchaseBill[]>([]);
  const [payments, setPayments] = useState<PurchasePayment[]>([]);
  const [returns, setReturns] = useState<SupplierReturn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError(null);
    try {
      const [b, p, r] = await Promise.all([
        supabase.from('purchase_bills').select('*').order('bill_date', { ascending: false }).limit(1000),
        supabase.from('purchase_payments').select('*').order('paid_on', { ascending: false }).limit(2000),
        supabase.from('supplier_returns').select('*').order('return_date', { ascending: false }).limit(1000)
      ]);
      const failed = b.error || p.error || r.error;
      if (failed) throw new Error(failed.message);
      setBills((b.data || []).map(rowToBill));
      setPayments((p.data || []).map(rowToPayment));
      setReturns((r.data || []).map(rowToReturn));
    } catch (e: any) {
      setError(e?.message || 'Could not load purchase records.');
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  useEffect(() => { reload(); }, [reload]);

  const addBill: Ctx['addBill'] = async (b) => {
    const id = uid('pb');
    const paid = Math.min(b.paidAmount || 0, b.grandTotal);
    const { error: e } = await supabase.from('purchase_bills').insert({
      id, supplier_name: b.supplierName.trim(), supplier_gstin: b.supplierGstin || null, supplier_dl_no: b.supplierDlNo || null,
      bill_no: b.billNo.trim(), bill_date: b.billDate, due_date: b.dueDate || null, items: b.items,
      sub_total: b.subTotal, gst_total: b.gstTotal, round_off: b.roundOff, grand_total: b.grandTotal,
      paid_amount: paid, status: statusFor(paid, b.grandTotal), attachment_path: b.attachmentPath || null, notes: b.notes || null
    });
    if (e) throw new Error(e.code === '23505' ? `Bill ${b.billNo} from ${b.supplierName} is already entered.` : e.message);
    if (paid > 0) {
      const { error: pe } = await supabase.from('purchase_payments').insert({ id: uid('pp'), bill_id: id, amount: paid, mode: b.payMode || 'cash', paid_on: b.billDate, notes: 'Paid at purchase' });
      if (pe) throw new Error(pe.message);
    }
    await reload();
    return { ...b, id, paidAmount: paid, status: statusFor(paid, b.grandTotal), createdAt: new Date().toISOString() };
  };

  const addPayment: Ctx['addPayment'] = async (billId, amount, mode, notes) => {
    const bill = bills.find(x => x.id === billId);
    if (!bill) throw new Error('Bill not found.');
    const due = bill.grandTotal - bill.paidAmount;
    if (amount <= 0 || amount > due + 0.005) throw new Error(`Enter an amount up to ₹${due.toFixed(2)}.`);
    const newPaid = Math.round((bill.paidAmount + amount) * 100) / 100;
    const { error: pe } = await supabase.from('purchase_payments').insert({ id: uid('pp'), bill_id: billId, amount, mode, notes: notes || null });
    if (pe) throw new Error(pe.message);
    const { error: ue } = await supabase.from('purchase_bills').update({ paid_amount: newPaid, status: statusFor(newPaid, bill.grandTotal) }).eq('id', billId);
    if (ue) throw new Error(ue.message);
    await reload();
  };

  const addReturn: Ctx['addReturn'] = async (r) => {
    const { error: e } = await supabase.from('supplier_returns').insert({
      id: uid('sr'), supplier_name: r.supplierName, return_date: r.returnDate, reason: r.reason, items: r.items,
      total_value: r.totalValue, credit_note_no: r.creditNoteNo || null, notes: r.notes || null
    });
    if (e) throw new Error(e.message);
    await reload();
  };

  return (
    <PurchasesContext.Provider value={{ bills, payments, returns, loading, error, reload, addBill, addPayment, addReturn }}>
      {children}
    </PurchasesContext.Provider>
  );
};

export const usePurchases = () => {
  const c = useContext(PurchasesContext);
  if (!c) throw new Error('usePurchases must be used inside PurchasesProvider');
  return c;
};
