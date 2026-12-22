import { useEffect, useState } from 'react';
import { BadgeIndianRupee } from 'lucide-react';
import { authedJson } from '../../lib/api';
import { DEFAULT_PLANS } from '../../lib/subscriptionService';
import { PlanPricing } from '../../types/subscription';

type Draft = Record<string, { monthly: string; quarterly: string; half_yearly: string; annual: string }>;

const toDraft = (prices: Record<string, PlanPricing>): Draft =>
  Object.fromEntries(DEFAULT_PLANS.map(p => {
    const v = prices[p.id] || p.prices;
    return [p.id, { monthly: String(v.monthly), quarterly: String(v.quarterly), half_yearly: String(v.half_yearly), annual: String(v.annual) }];
  }));

export const PlanPriceManager = () => {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    authedJson<{ prices: Record<string, PlanPricing> }>('/api/admin/plan-prices')
      .then(d => setDraft(toDraft(d.prices)))
      .catch(e => setMsg({ _: { ok: false, text: e.message } }));
  }, []);

  const set = (id: string, k: 'monthly' | 'quarterly' | 'half_yearly' | 'annual', v: string) =>
    setDraft(d => (d ? { ...d, [id]: { ...d[id], [k]: v.replace(/\D/g, '') } } : d));

  // One click to fill the 10% / 20% discounted prices from the monthly price.
  const autoFill = (id: string) => {
    const m = parseInt(draft?.[id].monthly || '0', 10);
    if (!m) return;
    setDraft(d => (d ? { ...d, [id]: { monthly: String(m), quarterly: String(Math.round(m * 0.9) * 3), half_yearly: String(Math.round(m * 0.85) * 6), annual: String(Math.round(m * 0.8) * 12) } } : d));
  };

  const save = async (id: string) => {
    if (!draft) return;
    const v = draft[id];
    setBusy(id);
    try {
      await authedJson('/api/admin/plan-prices', {
        method: 'PUT',
        body: JSON.stringify({ planId: id, monthly: Number(v.monthly), quarterly: Number(v.quarterly), half_yearly: Number(v.half_yearly), annual: Number(v.annual) })
      });
      setMsg(m => ({ ...m, [id]: { ok: true, text: 'Saved. New customers see this price within about a minute.' } }));
    } catch (e: any) {
      setMsg(m => ({ ...m, [id]: { ok: false, text: e.message } }));
    } finally { setBusy(null); }
  };

  const input = 'w-full p-2 border border-slate-200 rounded-lg text-sm outline-none bg-white';

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2"><BadgeIndianRupee className="w-5 h-5 text-teal-600" />Plan Prices</h3>
        <p className="text-xs text-slate-500">Prices are in rupees <b>before</b> 18% GST; GST is added at checkout. The server charges exactly what is saved here. Existing paid plans are not changed.</p>
      </div>
      {msg._ && <p className="text-xs text-rose-700">{msg._.text}</p>}
      {!draft && !msg._ && <p className="text-sm text-slate-500">Loading…</p>}
      {draft && DEFAULT_PLANS.map(p => {
        const v = draft[p.id];
        const m = Number(v.monthly) || 0;
        return (
          <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-900">{p.name}</div>
              <div className="text-xs text-slate-500">Customer pays ₹{Math.round(m * 1.18).toLocaleString('en-IN')} per month with GST</div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['monthly', 'quarterly', 'half_yearly', 'annual'] as const).map(k => (
                <div key={k}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1 capitalize">{k === 'monthly' ? 'Monthly' : k === 'quarterly' ? '3 months (total)' : k === 'half_yearly' ? '6 months (total)' : '12 months (total)'}</label>
                  <input className={input} inputMode="numeric" value={v[k]} onChange={e => set(p.id, k, e.target.value)} />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => save(p.id)} disabled={busy === p.id} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-50">{busy === p.id ? 'Saving…' : 'Save price'}</button>
              <button onClick={() => autoFill(p.id)} className="text-xs font-semibold text-teal-700">Fill 3, 6 and 12-month prices from monthly (10% / 15% / 20% off)</button>
              {msg[p.id] && <span className={`text-xs ${msg[p.id].ok ? 'text-emerald-700' : 'text-rose-700'}`}>{msg[p.id].text}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
};
