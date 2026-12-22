import { Fragment, useMemo, useState } from 'react';
import { Wallet } from 'lucide-react';
import { usePurchases } from '../../context/PurchasesContext';
import { supplierBalances } from '../../lib/purchases';

const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const SupplierPayments = () => {
  const { bills, returns, addPayment } = usePurchases();
  const rows = useMemo(() => supplierBalances(bills, returns), [bills, returns]);
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState('cash');
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const total = rows.reduce((a, r) => a + r.outstanding, 0);
  const today = new Date().toISOString().slice(0, 10);

  const pay = async (billId: string, due: number) => {
    setBusy(billId);
    try { await addPayment(billId, amounts[billId] ?? due, mode); setAmounts(a => ({ ...a, [billId]: 0 })); }
    catch (e: any) { alert(e?.message || 'Could not record the payment.'); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Wallet className="w-5 h-5 text-indigo-600" />Supplier Payments</h2>
          <p className="text-xs text-slate-500">What you still owe each distributor, after payments and goods returned.</p>
        </div>
        <div className="text-right"><div className="text-xs text-slate-500">Total to pay</div><div className="text-xl font-extrabold text-rose-600">{money(total)}</div></div>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
            <tr><th className="text-left p-3">Supplier</th><th className="text-right p-3">Billed</th><th className="text-right p-3">Paid</th><th className="text-right p-3">Returned</th><th className="text-right p-3">You owe</th><th className="p-3">Overdue</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-400">No purchase bills yet.</td></tr>}
            {rows.map(r => (
              <Fragment key={r.supplier}>
                <tr onClick={() => setOpen(open === r.supplier ? null : r.supplier)} className="cursor-pointer hover:bg-slate-50">
                  <td className="p-3 font-semibold text-slate-800">{r.supplier}</td>
                  <td className="p-3 text-right">{money(r.billed)}</td><td className="p-3 text-right">{money(r.paid)}</td><td className="p-3 text-right">{money(r.returns)}</td>
                  <td className="p-3 text-right font-bold text-rose-600">{money(r.outstanding)}</td>
                  <td className="p-3 text-center">{r.overdueBills > 0 ? <span className="text-rose-600 font-bold">{r.overdueBills} bill{r.overdueBills > 1 ? 's' : ''}</span> : <span className="text-slate-300">–</span>}</td>
                </tr>
                {open === r.supplier && (
                  <tr><td colSpan={6} className="bg-slate-50 p-3">
                    <div className="flex items-center gap-2 mb-2 text-[11px] text-slate-600">Pay by
                      <select className="border border-slate-200 rounded-lg px-2 py-1 bg-white" value={mode} onChange={e => setMode(e.target.value)}>{['cash', 'upi', 'bank transfer', 'cheque'].map(m => <option key={m}>{m}</option>)}</select>
                    </div>
                    {bills.filter(b => b.supplierName === r.supplier && b.status !== 'paid').length === 0 && <div className="text-xs text-slate-400">All bills paid.</div>}
                    {bills.filter(b => b.supplierName === r.supplier && b.status !== 'paid').map(b => {
                      const due = Math.round((b.grandTotal - b.paidAmount) * 100) / 100;
                      return (
                        <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-t border-slate-200 first:border-0">
                          <div className="text-xs"><span className="font-semibold">Bill {b.billNo}</span> · {b.billDate}{b.dueDate && <span className={b.dueDate < today ? 'text-rose-600 font-bold' : 'text-slate-500'}> · due {b.dueDate}</span>}</div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">Balance {money(due)}</span>
                            <input type="number" min={0} max={due} step="0.01" className="w-24 border border-slate-200 rounded-lg px-2 py-1 text-xs" defaultValue={due} onChange={e => setAmounts(a => ({ ...a, [b.id]: Number(e.target.value) }))} />
                            <button disabled={busy === b.id} onClick={() => pay(b.id, due)} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Mark paid</button>
                          </div>
                        </div>
                      );
                    })}
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
