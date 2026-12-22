import { useMemo, useState } from 'react';
import { Plus, X, Paperclip, FileText, Trash2 } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { usePurchases } from '../../context/PurchasesContext';
import { PurchaseLine, computeBillTotals, expiryFromMonthYear } from '../../lib/purchases';
import { uploadShopFile, openShopFileUrl } from '../../lib/shopFiles';

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso: string, d: number) => new Date(Date.parse(iso) + d * 86400000).toISOString().slice(0, 10);
const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type DraftLine = Omit<PurchaseLine, 'expiryDate'> & { expiry: string };
const blankLine = (): DraftLine => ({ name: '', hsn: '', batchNo: '', expiry: '', qty: 0, freeQty: 0, mrp: 0, rate: 0, discountPct: 0, gstRate: 12 });

const input = 'w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30';
const label = 'block text-[11px] font-semibold text-slate-600 mb-1';

export const PurchaseEntry = ({ postsStock }: { postsStock: boolean }) => {
  const { medicines, addMedicine, restockMedicine } = useAppState();
  const { bills, addBill, loading, error } = usePurchases();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [supplier, setSupplier] = useState('');
  const [gstin, setGstin] = useState('');
  const [dl, setDl] = useState('');
  const [billNo, setBillNo] = useState('');
  const [billDate, setBillDate] = useState(today());
  const [creditDays, setCreditDays] = useState(0);
  const [lines, setLines] = useState<DraftLine[]>([blankLine()]);
  const [file, setFile] = useState<File | null>(null);
  const [paidNow, setPaidNow] = useState(0);
  const [payMode, setPayMode] = useState('cash');
  const [notes, setNotes] = useState('');

  const suppliers = useMemo(() => {
    const m = new Map<string, { gstin?: string; dl?: string }>();
    bills.forEach(b => { if (!m.has(b.supplierName)) m.set(b.supplierName, { gstin: b.supplierGstin, dl: b.supplierDlNo }); });
    return m;
  }, [bills]);

  const valid = lines.filter(l => l.name.trim() && l.qty > 0);
  const toLine = (l: DraftLine): PurchaseLine => ({ ...l, expiryDate: expiryFromMonthYear(l.expiry) || '' });
  const totals = computeBillTotals(valid.map(toLine));

  const reset = () => {
    setSupplier(''); setGstin(''); setDl(''); setBillNo(''); setBillDate(today()); setCreditDays(0);
    setLines([blankLine()]); setFile(null); setPaidNow(0); setPayMode('cash'); setNotes('');
  };

  const setLine = (i: number, patch: Partial<DraftLine>) => setLines(ls => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  const pickMedicine = (i: number, name: string) => {
    const known = medicines.find(m => m.brandName.toLowerCase() === name.toLowerCase());
    setLine(i, known ? { name, hsn: known.hsn, gstRate: known.gstRate, mrp: known.sellingPrice } : { name });
  };

  const save = async () => {
    setMsg(null);
    if (!supplier.trim()) return setMsg('Enter the supplier (distributor) name.');
    if (!billNo.trim()) return setMsg('Enter the supplier bill number.');
    if (valid.length === 0) return setMsg('Add at least one item with a quantity.');
    const bad = valid.find(l => postsStock && (!l.batchNo.trim() || !expiryFromMonthYear(l.expiry)));
    if (bad) return setMsg(`"${bad.name}": enter the batch number and expiry as MM/YY (for example 08/27).`);
    setBusy(true);
    try {
      let attachmentPath: string | undefined;
      if (file) attachmentPath = await uploadShopFile('purchase-bills', `${supplier}-${billNo}-${Date.now()}`, file);
      const items = valid.map((l, i) => ({ ...toLine(l), ...totals.parts[i] }));
      await addBill({
        supplierName: supplier, supplierGstin: gstin || undefined, supplierDlNo: dl || undefined, billNo, billDate,
        dueDate: creditDays > 0 ? addDays(billDate, creditDays) : undefined, items,
        subTotal: totals.subTotal, gstTotal: totals.gstTotal, roundOff: totals.roundOff, grandTotal: totals.grandTotal,
        paidAmount: paidNow, payMode, attachmentPath, notes: notes || undefined
      });
      if (postsStock) {
        items.forEach((it, i) => {
          const units = it.qty + (it.freeQty || 0);
          const same = medicines.find(m => m.brandName.toLowerCase() === it.name.toLowerCase() && m.batchNo.toLowerCase() === it.batchNo.toLowerCase());
          if (same) return restockMedicine(same.id, units);
          const sameBrand = medicines.find(m => m.brandName.toLowerCase() === it.name.toLowerCase());
          addMedicine({
            id: `med_${Date.now().toString(36)}_${i}`, genericName: sameBrand?.genericName || it.name, brandName: it.name,
            batchNo: it.batchNo, hsn: it.hsn || sameBrand?.hsn || '3004', costPrice: it.costPerUnit, sellingPrice: it.mrp,
            gstRate: it.gstRate, stock: units, expiryDate: it.expiryDate, category: sameBrand?.category || 'General',
            schedule: sameBrand?.schedule || 'none'
          });
        });
      }
      setMsg(`Saved bill ${billNo}.${postsStock ? ' Stock added to inventory.' : ''}`);
      reset();
      setOpen(false);
    } catch (e: any) {
      setMsg(e?.message || 'Could not save the bill.');
    } finally {
      setBusy(false);
    }
  };

  const view = async (path?: string) => {
    if (!path) return;
    const url = await openShopFileUrl(path);
    if (url) window.open(url, '_blank'); else alert('Could not open the saved copy.');
  };

  const badge = (s: string) => s === 'paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : s === 'partial' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Purchase Bills</h2>
          <p className="text-xs text-slate-500">Enter each distributor bill when goods arrive{postsStock ? '. Stock is added to inventory automatically.' : '.'} Attach a photo or PDF of the paper bill to keep a safe copy.</p>
        </div>
        <button onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-xl">
          {open ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}{open ? 'Close' : 'New purchase bill'}
        </button>
      </div>

      {msg && <div className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700">{msg}</div>}
      {error && <div className="text-xs font-semibold bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 text-rose-700">Could not load purchase records: {error}</div>}

      {open && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className={label}>Supplier / distributor *</label>
              <input className={input} list="supplier-list" value={supplier} placeholder="e.g. Sri Balaji Distributors"
                onChange={e => { setSupplier(e.target.value); const s = suppliers.get(e.target.value); if (s) { setGstin(s.gstin || ''); setDl(s.dl || ''); } }} />
              <datalist id="supplier-list">{[...suppliers.keys()].map(s => <option key={s} value={s} />)}</datalist>
            </div>
            <div><label className={label}>Supplier bill no. *</label><input className={input} value={billNo} onChange={e => setBillNo(e.target.value)} /></div>
            <div><label className={label}>Bill date</label><input type="date" className={input} value={billDate} onChange={e => setBillDate(e.target.value)} /></div>
            <div><label className={label}>Supplier GSTIN</label><input className={input} value={gstin} onChange={e => setGstin(e.target.value.toUpperCase())} /></div>
            <div><label className={label}>Supplier drug licence no.</label><input className={input} value={dl} onChange={e => setDl(e.target.value)} /></div>
            <div>
              <label className={label}>Credit period</label>
              <select className={input} value={creditDays} onChange={e => setCreditDays(Number(e.target.value))}>
                {[0, 7, 15, 30, 45, 60].map(d => <option key={d} value={d}>{d === 0 ? 'No credit (pay now)' : `${d} days`}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Bill copy (photo or PDF)</label>
              <label className="flex items-center gap-1.5 border border-dashed border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                <Paperclip className="w-3.5 h-3.5" /><span className="truncate">{file ? file.name : 'Choose or take photo'}</span>
                <input type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[900px]">
              <thead className="text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="text-left px-1 pb-1">Item *</th><th className="px-1 pb-1 w-24">Batch{postsStock ? ' *' : ''}</th><th className="px-1 pb-1 w-20">Expiry MM/YY{postsStock ? ' *' : ''}</th>
                  <th className="px-1 pb-1 w-16">Qty *</th><th className="px-1 pb-1 w-16">Free</th><th className="px-1 pb-1 w-20">MRP</th><th className="px-1 pb-1 w-20">Rate</th>
                  <th className="px-1 pb-1 w-16">Disc %</th><th className="px-1 pb-1 w-16">GST %</th><th className="px-1 pb-1 w-24 text-right">Amount</th><th className="w-6" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const t = computeBillTotals([toLine(l)]);
                  return (
                    <tr key={i}>
                      <td className="p-1"><input className={input} list="med-list" value={l.name} onChange={e => pickMedicine(i, e.target.value)} placeholder="Medicine / item" /></td>
                      <td className="p-1"><input className={input} value={l.batchNo} onChange={e => setLine(i, { batchNo: e.target.value })} /></td>
                      <td className="p-1"><input className={input} value={l.expiry} placeholder="08/27" onChange={e => setLine(i, { expiry: e.target.value })} /></td>
                      <td className="p-1"><input type="number" min={0} className={input} value={l.qty || ''} onChange={e => setLine(i, { qty: Number(e.target.value) })} /></td>
                      <td className="p-1"><input type="number" min={0} className={input} value={l.freeQty || ''} onChange={e => setLine(i, { freeQty: Number(e.target.value) })} /></td>
                      <td className="p-1"><input type="number" min={0} step="0.01" className={input} value={l.mrp || ''} onChange={e => setLine(i, { mrp: Number(e.target.value) })} /></td>
                      <td className="p-1"><input type="number" min={0} step="0.01" className={input} value={l.rate || ''} onChange={e => setLine(i, { rate: Number(e.target.value) })} /></td>
                      <td className="p-1"><input type="number" min={0} max={100} step="0.01" className={input} value={l.discountPct || ''} onChange={e => setLine(i, { discountPct: Number(e.target.value) })} /></td>
                      <td className="p-1"><select className={input} value={l.gstRate} onChange={e => setLine(i, { gstRate: Number(e.target.value) })}>{[0, 5, 12, 18].map(g => <option key={g} value={g}>{g}</option>)}</select></td>
                      <td className="p-1 text-right font-semibold text-slate-800">{money(t.parts[0].total)}</td>
                      <td className="p-1">{lines.length > 1 && <button onClick={() => setLines(ls => ls.filter((_, k) => k !== i))} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <datalist id="med-list">{[...new Set(medicines.map(m => m.brandName))].map(n => <option key={n} value={n} />)}</datalist>
            <button onClick={() => setLines(ls => [...ls, blankLine()])} className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800">+ Add another item</button>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-3">
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <div><label className={label}>Paid now (₹)</label><input type="number" min={0} className={input} value={paidNow || ''} onChange={e => setPaidNow(Number(e.target.value))} /></div>
              <div><label className={label}>Paid by</label><select className={input} value={payMode} onChange={e => setPayMode(e.target.value)}>{['cash', 'upi', 'bank transfer', 'cheque'].map(m => <option key={m}>{m}</option>)}</select></div>
              <div className="col-span-2"><label className={label}>Notes</label><input className={input} value={notes} onChange={e => setNotes(e.target.value)} /></div>
            </div>
            <div className="text-right text-xs space-y-0.5">
              <div className="text-slate-500">Taxable {money(totals.subTotal)} + GST {money(totals.gstTotal)} {totals.roundOff !== 0 && `(round-off ${totals.roundOff.toFixed(2)})`}</div>
              <div className="text-lg font-extrabold text-slate-900">Bill total {money(totals.grandTotal)}</div>
              <div className="text-rose-600 font-semibold">Balance to pay {money(Math.max(0, totals.grandTotal - paidNow))}</div>
              <button onClick={save} disabled={busy} className="mt-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold px-5 py-2 rounded-xl">
                {busy ? 'Saving…' : postsStock ? 'Save bill & add stock' : 'Save bill'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
            <tr><th className="text-left p-3">Date</th><th className="text-left p-3">Supplier</th><th className="text-left p-3">Bill no.</th><th className="text-right p-3">Total</th><th className="text-right p-3">Balance</th><th className="p-3">Status</th><th className="p-3">Copy</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bills.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-slate-400">{loading ? 'Loading…' : 'No purchase bills yet. Click “New purchase bill” to enter your first one.'}</td></tr>}
            {bills.map(b => (
              <tr key={b.id}>
                <td className="p-3 whitespace-nowrap">{b.billDate}</td>
                <td className="p-3 font-semibold text-slate-800">{b.supplierName}</td>
                <td className="p-3">{b.billNo}</td>
                <td className="p-3 text-right">{money(b.grandTotal)}</td>
                <td className="p-3 text-right font-semibold">{money(Math.max(0, b.grandTotal - b.paidAmount))}</td>
                <td className="p-3 text-center"><span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge(b.status)}`}>{b.status}</span></td>
                <td className="p-3 text-center">{b.attachmentPath ? <button onClick={() => view(b.attachmentPath)} className="text-indigo-600 hover:text-indigo-800" title="Open saved bill copy"><FileText className="w-4 h-4 inline" /></button> : <span className="text-slate-300">–</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
