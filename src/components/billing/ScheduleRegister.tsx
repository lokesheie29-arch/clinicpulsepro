import { useMemo, useState } from 'react';
import { ClipboardList, Download } from 'lucide-react';
import { useBilling } from '../../context/BillingContext';
import { useAppState } from '../../context/AppStateContext';
import { buildScheduleRegister, scheduleRegisterToCsv } from '../../lib/pharmacyRegisters';

export const ScheduleRegister = () => {
  const { invoices } = useBilling();
  const { medicines } = useAppState();
  const [filter, setFilter] = useState<'all' | 'H' | 'H1' | 'X'>('all');

  const rows = useMemo(
    () => buildScheduleRegister(invoices, medicines, filter === 'all' ? ['H', 'H1', 'X'] : [filter]),
    [invoices, medicines, filter]
  );
  const missingAddress = rows.filter(r => r.schedule === 'H1' && !r.patientAddress).length;

  const download = () => {
    const blob = new Blob([scheduleRegisterToCsv(rows)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `schedule-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><ClipboardList className="w-5 h-5 text-indigo-600" />Schedule H / H1 Register</h2>
          <p className="text-xs text-slate-500">Filled automatically from your bills. Mark a medicine’s schedule in Pharmacy Inventory. H1 records need the patient’s name and address and the prescriber’s name and address. Keep them for 3 years.</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={filter} onChange={e => setFilter(e.target.value as any)} className="border border-slate-200 rounded-lg p-2 text-xs bg-white">
            <option value="all">All scheduled drugs</option><option value="H">Schedule H</option><option value="H1">Schedule H1</option><option value="X">Schedule X</option>
          </select>
          <button onClick={download} disabled={!rows.length} className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-indigo-600 text-white disabled:opacity-40"><Download className="w-3.5 h-3.5" />Download CSV</button>
        </div>
      </div>
      {missingAddress > 0 && (
        <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3">
          {missingAddress} H1 sale(s) have no customer address. H1 records need the patient’s name and address.
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-600 text-left">
            <tr>{['Date', 'Bill', 'Sch.', 'Drug', 'Batch', 'Expiry', 'Qty', 'Patient', 'Address', 'Prescriber', 'Prescriber address'].map(h => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="px-3 py-2">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                <td className="px-3 py-2 font-mono">{r.invoiceId}</td>
                <td className="px-3 py-2 font-bold">{r.schedule}</td>
                <td className="px-3 py-2">{r.drug}</td>
                <td className="px-3 py-2 font-mono">{r.batchNo}</td>
                <td className="px-3 py-2">{r.expiryDate}</td>
                <td className="px-3 py-2">{r.quantity}</td>
                <td className="px-3 py-2">{r.patientName}</td>
                <td className="px-3 py-2">{r.patientAddress || '—'}</td>
                <td className="px-3 py-2">{r.prescriber || '—'}</td>
                <td className="px-3 py-2">{r.prescriberAddress || '—'}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={11} className="px-4 py-10 text-center text-slate-400">No scheduled-drug sales yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
};
