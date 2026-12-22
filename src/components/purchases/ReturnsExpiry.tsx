import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { usePurchases } from '../../context/PurchasesContext';
import { expiringStock, returnValue } from '../../lib/purchases';

const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const ReturnsExpiry = () => {
  const { medicines, restockMedicine } = useAppState();
  const { bills, returns, addReturn } = usePurchases();
  const [within, setWithin] = useState(90);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [supplier, setSupplier] = useState('');
  const [creditNo, setCreditNo] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => expiringStock(medicines, within), [medicines, within]);
  const suppliers = useMemo(() => [...new Set(bills.map(b => b.supplierName))], [bills]);
  const chosen = rows.filter(r => (picked[r.item.id] || 0) > 0);

  const submit = async () => {
    if (!supplier.trim()) return alert('Choose the supplier you are returning these to.');
    if (chosen.length === 0) return alert('Tick at least one batch and enter the quantity to return.');
    setBusy(true);
    try {
      const items = chosen.map(r => ({ medicineId: r.item.id, name: r.item.brandName, batchNo: r.item.batchNo, expiryDate: r.item.expiryDate, qty: Math.min(picked[r.item.id], r.item.stock), unitCost: r.item.costPrice, gstRate: r.item.gstRate }));
      const anyExpired = chosen.some(r => r.daysLeft < 0);
      await addReturn({ supplierName: supplier.trim(), returnDate: new Date().toISOString().slice(0, 10), reason: anyExpired ? 'expired' : 'near_expiry', items, totalValue: returnValue(items), creditNoteNo: creditNo || undefined });
      items.forEach(i => restockMedicine(i.medicineId, -i.qty));
      setPicked({}); setCreditNo('');
    } catch (e: any) { alert(e?.message || 'Could not save the return.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><RotateCcw className="w-5 h-5 text-indigo-600" />Returns &amp; Expiry</h2>
          <p className="text-xs text-slate-500">Find expired and soon-to-expire batches and return them to the distributor. Stock is reduced and the value is deducted from what you owe.</p>
        </div>
        <select className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white" value={within} onChange={e => setWithin(Number(e.target.value))}>
          <option value={0}>Already expired</option><option value={30}>Expiring within 30 days</option><option value={60}>Within 60 days</option><option value={90}>Within 90 days</option><option value={180}>Within 180 days</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-3 text-left">Medicine</th><th className="p-3">Batch</th><th className="p-3">Expiry</th><th className="p-3">Days left</th><th className="p-3 text-right">In stock</th><th className="p-3 w-28">Return qty</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-slate-400">Nothing expiring in this period.</td></tr>}
            {rows.map(({ item, daysLeft }) => (
              <tr key={item.id} className={daysLeft < 0 ? 'bg-rose-50/40' : ''}>
                <td className="p-3 font-semibold text-slate-800">{item.brandName}</td><td className="p-3 text-center">{item.batchNo}</td><td className="p-3 text-center">{item.expiryDate}</td>
                <td className={`p-3 text-center font-bold ${daysLeft < 0 ? 'text-rose-600' : daysLeft <= 30 ? 'text-amber-600' : 'text-slate-600'}`}>{daysLeft < 0 ? `expired ${-daysLeft}d ago` : daysLeft}</td>
                <td className="p-3 text-right">{item.stock}</td>
                <td className="p-3"><input type="number" min={0} max={item.stock} className="w-full border border-slate-200 rounded-lg px-2 py-1" value={picked[item.id] || ''} onChange={e => setPicked(p => ({ ...p, [item.id]: Math.min(item.stock, Number(e.target.value)) }))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-end gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <div><label className="block text-[11px] font-semibold text-slate-600 mb-1">Return to supplier</label>
          <input list="ret-suppliers" className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs w-56" value={supplier} onChange={e => setSupplier(e.target.value)} />
          <datalist id="ret-suppliers">{suppliers.map(s => <option key={s} value={s} />)}</datalist></div>
        <div><label className="block text-[11px] font-semibold text-slate-600 mb-1">Credit note no. (optional)</label><input className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs w-40" value={creditNo} onChange={e => setCreditNo(e.target.value)} /></div>
        <div className="text-xs text-slate-600">Return value <strong>{money(returnValue(chosen.map(r => ({ medicineId: '', name: '', batchNo: '', expiryDate: '', qty: Math.min(picked[r.item.id], r.item.stock), unitCost: r.item.costPrice, gstRate: r.item.gstRate }))))}</strong></div>
        <button disabled={busy} onClick={submit} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold px-5 py-2 rounded-xl">{busy ? 'Saving…' : 'Return to supplier'}</button>
      </div>

      {returns.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-50">Returns history</div>
          <table className="w-full text-xs"><tbody className="divide-y divide-slate-100">
            {returns.map(r => (
              <tr key={r.id}><td className="p-3 whitespace-nowrap">{r.returnDate}</td><td className="p-3 font-semibold">{r.supplierName}</td>
                <td className="p-3 text-slate-600">{r.items.map(i => `${i.name} (${i.batchNo}) ×${i.qty}`).join(', ')}</td>
                <td className="p-3 text-right font-semibold">{money(r.totalValue)}</td><td className="p-3 text-slate-400">{r.creditNoteNo || ''}</td></tr>
            ))}
          </tbody></table>
        </div>
      )}
    </div>
  );
};
