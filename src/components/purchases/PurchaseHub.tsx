import { useState } from 'react';
import { ShoppingCart, Wallet, RotateCcw } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { PurchaseEntry } from './PurchaseEntry';
import { SupplierPayments } from './SupplierPayments';
import { ReturnsExpiry } from './ReturnsExpiry';

/** The simple purchase flow for pharmacies and labs: enter bill, pay supplier, return expired stock. */
export const PurchaseHub = () => {
  const { orgType } = useAppState();
  const isPharmacy = orgType === 'pharmacy';
  const tabs = [
    { id: 'bills', label: 'Purchase Bills', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'pay', label: 'Supplier Payments', icon: <Wallet className="w-4 h-4" /> },
    ...(isPharmacy ? [{ id: 'returns', label: 'Returns & Expiry', icon: <RotateCcw className="w-4 h-4" /> }] : [])
  ];
  const [tab, setTab] = useState('bills');
  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-slate-200">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 -mb-px transition-colors ${tab === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{t.icon}{t.label}</button>
        ))}
      </div>
      {tab === 'bills' && <PurchaseEntry postsStock={isPharmacy} />}
      {tab === 'pay' && <SupplierPayments />}
      {tab === 'returns' && isPharmacy && <ReturnsExpiry />}
    </div>
  );
};
