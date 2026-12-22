import { useMemo, useState } from 'react';
import { Wallet, MessageCircle } from 'lucide-react';
import { useBilling } from '../../context/BillingContext';
import { buildCustomerDues } from '../../lib/pharmacyRegisters';
import { EnhancedInvoice } from '../../types/billing';

export const CustomerDues = ({ onOpen }: { onOpen: (inv: EnhancedInvoice) => void }) => {
  const { invoices, recordPayment } = useBilling();
  const dues = useMemo(() => buildCustomerDues(invoices), [invoices]);
  const [method, setMethod] = useState<'cash' | 'upi' | 'card'>('cash');
  const [busy, setBusy] = useState<string | null>(null);

  const total = dues.reduce((a, d) => a + d.totalDue, 0);

  const collect = async (inv: EnhancedInvoice) => {
    setBusy(inv.id);
    try {
      await recordPayment(inv.id, { amount: inv.balanceDue, paymentMethod: method });
    } catch (e: any) {
      alert(e?.message || 'Could not record payment.');
    } finally {
      setBusy(null);
    }
  };

  const remind = (name: string, phone: string, amount: number) => {
    const text = `Hello ${name}, a gentle reminder: Rs ${amount.toFixed(2)} is pending at our store. Thank you.`;
    window.open(`https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Wallet className="w-5 h-5 text-indigo-600" />Customer Dues</h2>
          <p className="text-xs text-slate-500">Bills where the customer chose “Pay later”, or paid only part.</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Total to collect</div>
          <div className="text-xl font-extrabold text-rose-600">₹{total.toFixed(2)}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-slate-600 font-semibold">Collect by:</span>
        <select value={method} onChange={e => setMethod(e.target.value as any)} className="border border-slate-200 rounded-lg p-1.5 bg-white">
          <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option>
        </select>
      </div>
      {dues.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">No pending dues. 🎉</div>
      )}
      {dues.map(d => (
        <div key={d.key} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-slate-900">{d.name}</div>
              <div className="text-xs text-slate-500 font-mono">{d.phone || 'No phone'}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-rose-600">₹{d.totalDue.toFixed(2)}</span>
              {d.phone.length >= 10 && (
                <button onClick={() => remind(d.name, d.phone, d.totalDue)} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                  <MessageCircle className="w-3.5 h-3.5" />Remind
                </button>
              )}
            </div>
          </div>
          <table className="w-full text-xs">
            <tbody>
              {d.invoices.map(inv => (
                <tr key={inv.id} className="border-t border-slate-100">
                  <td className="py-2"><button onClick={() => onOpen(inv)} className="font-mono text-indigo-700 hover:underline">{inv.id}</button></td>
                  <td className="py-2 text-slate-500">{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</td>
                  <td className="py-2 text-right font-semibold">₹{inv.balanceDue.toFixed(2)}</td>
                  <td className="py-2 text-right">
                    <button disabled={busy === inv.id} onClick={() => collect(inv)} className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50">Mark received</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
};
