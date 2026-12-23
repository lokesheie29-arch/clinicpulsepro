import { useMemo, useState } from 'react';
import { Stethoscope, Download } from 'lucide-react';
import { useBilling } from '../../context/BillingContext';
import { buildDoctorReport, doctorReportToCsv } from '../../lib/doctorReport';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const DoctorReport = () => {
  const { invoices } = useBilling();
  const now = new Date();
  const [from, setFrom] = useState(ymd(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [to, setTo] = useState(ymd(now));
  const rows = useMemo(() => buildDoctorReport(invoices, from, to), [invoices, from, to]);
  const sum = (k: 'bills' | 'consultation' | 'medicines' | 'lab' | 'other' | 'total' | 'paid' | 'due') => rows.reduce((a, r) => a + r[k], 0);

  const download = () => {
    const blob = new Blob([doctorReportToCsv(rows)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Doctor_wise_report_${from}_to_${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Stethoscope className="w-5 h-5 text-indigo-600" />Doctor-wise Report</h2>
          <p className="text-xs text-slate-500">Bills, consultation fees, medicines and lab billed under each doctor. Cancelled bills are left out.</p>
        </div>
        <div className="flex items-end gap-2 text-xs">
          <label className="font-semibold text-slate-600">From<input type="date" value={from} onChange={e => setFrom(e.target.value)} className="block mt-1 p-1.5 border border-slate-200 rounded-lg" /></label>
          <label className="font-semibold text-slate-600">To<input type="date" value={to} onChange={e => setTo(e.target.value)} className="block mt-1 p-1.5 border border-slate-200 rounded-lg" /></label>
          <button onClick={download} disabled={rows.length === 0} className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-40"><Download className="w-3.5 h-3.5" />CSV</button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>{['Doctor', 'Bills', 'Consultation', 'Medicines', 'Lab', 'Other', 'Total', 'Paid', 'Due'].map((h, i) => <th key={h} className={`px-3 py-2 font-semibold ${i > 0 ? 'text-right' : ''}`}>{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-400">No bills in this period.</td></tr>
            ) : rows.map(r => (
              <tr key={r.key}>
                <td className="px-3 py-2 font-semibold text-slate-900">{r.name}</td>
                <td className="px-3 py-2 text-right">{r.bills}</td>
                <td className="px-3 py-2 text-right">{inr(r.consultation)}</td>
                <td className="px-3 py-2 text-right">{inr(r.medicines)}</td>
                <td className="px-3 py-2 text-right">{inr(r.lab)}</td>
                <td className="px-3 py-2 text-right">{inr(r.other)}</td>
                <td className="px-3 py-2 text-right font-bold">{inr(r.total)}</td>
                <td className="px-3 py-2 text-right text-emerald-700">{inr(r.paid)}</td>
                <td className="px-3 py-2 text-right text-rose-600">{inr(r.due)}</td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="bg-slate-50 font-bold">
              <tr>
                <td className="px-3 py-2">All doctors</td>
                <td className="px-3 py-2 text-right">{sum('bills')}</td>
                <td className="px-3 py-2 text-right">{inr(sum('consultation'))}</td>
                <td className="px-3 py-2 text-right">{inr(sum('medicines'))}</td>
                <td className="px-3 py-2 text-right">{inr(sum('lab'))}</td>
                <td className="px-3 py-2 text-right">{inr(sum('other'))}</td>
                <td className="px-3 py-2 text-right">{inr(sum('total'))}</td>
                <td className="px-3 py-2 text-right">{inr(sum('paid'))}</td>
                <td className="px-3 py-2 text-right">{inr(sum('due'))}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
