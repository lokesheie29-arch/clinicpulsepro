import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Receipt, 
  PlusCircle, 
  FileSpreadsheet, 
  RotateCcw, 
  Settings, 
  ShieldCheck,
  Building2,
  HelpCircle,
  Sparkles
} from 'lucide-react';
import { useBilling } from '../../context/BillingContext';
import { BillingDashboard } from './BillingDashboard';
import { InvoiceList } from './InvoiceList';
import { InvoiceDetailView } from './InvoiceDetailView';
import { GstReportsHub } from './GstReportsHub';
import { CreditNotesManager } from './CreditNotesManager';
import { TaxSettingsView } from './TaxSettingsView';
import { CustomerDues } from './CustomerDues';
import { WhatsAppSetup } from './WhatsAppSetup';
import { ScheduleRegister } from './ScheduleRegister';
import { DoctorReport } from './DoctorReport';
import { canUseDoctorReport } from '../../lib/doctorReport';
import { useSubscription } from '../../context/SubscriptionContext';
import { useAppState } from '../../context/AppStateContext';
import { EnhancedInvoice } from '../../types/billing';

export type BillingTab = 
  | 'dashboard' 
  | 'invoices' 
  | 'invoice_detail' 
  | 'reports' 
  | 'credit_notes' 
  | 'dues'
  | 'whatsapp'
  | 'schedule' 
  | 'doctors'
  | 'settings';

export const BillingHub: React.FC<{ onNewBill: () => void; showInvoiceId?: string | null }> = ({ onNewBill, showInvoiceId }) => {
  const { selectedInvoice, setSelectedInvoice, taxProfile, invoices } = useBilling();
  const { orgType } = useAppState();
  const { subscription, hasPaidAccess, isAdmin, isTrialActive } = useSubscription();
  const doctorReportOpen = canUseDoctorReport({ planId: subscription?.planId, hasPaidAccess, isAdmin, isTrialActive });
  const showPharmacyTabs = orgType === 'pharmacy' || orgType === 'hospital';
  const [activeTab, setActiveTab] = useState<BillingTab>(showInvoiceId ? 'invoice_detail' : 'dashboard');

  React.useEffect(() => {
    const inv = showInvoiceId ? invoices.find(i => i.id === showInvoiceId) : null;
    if (inv) { setSelectedInvoice(inv); setActiveTab('invoice_detail'); }
  }, [showInvoiceId]);
  const [creditNoteTargetInvoice, setCreditNoteTargetInvoice] = useState<EnhancedInvoice | null>(null);

  // Switch to invoice details view
  const handleSelectInvoice = (invoice: EnhancedInvoice) => {
    setSelectedInvoice(invoice);
    setActiveTab('invoice_detail');
  };

  // Switch to credit note creation
  const handleInitiateCreditNote = (invoice: EnhancedInvoice) => {
    setCreditNoteTargetInvoice(invoice);
    setActiveTab('credit_notes');
  };

  return (
    <div className="min-h-screen bg-slate-50/50 pb-16">
      {/* Top Navigation Bar */}
      <div className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand / Module Title */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold text-slate-900 tracking-tight">
                    Billing & Indian GST
                  </h1>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                    GST Ready
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-mono">
                  {taxProfile.gstin ? `GSTIN: ${taxProfile.gstin}` : 'Setup GSTIN'} • {taxProfile.tradeName || taxProfile.businessName}
                </p>
              </div>
            </div>

            {/* Quick Action Button */}
            {(
              <button
                onClick={onNewBill}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New Bill</span>
              </button>
            )}
          </div>

          {/* Navigation Tabs */}
          <div className="flex space-x-1 overflow-x-auto scrollbar-none py-1 border-t border-slate-100 text-xs font-medium">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('invoices')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'invoices' || activeTab === 'invoice_detail'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>Invoices & Sales</span>
            </button>

            {showPharmacyTabs && (
              <>
                <button
                  onClick={() => setActiveTab('dues')}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${activeTab === 'dues' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
                >
                  <span>Customer Dues</span>
                </button>
                <button
                  onClick={() => setActiveTab('schedule')}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${activeTab === 'schedule' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
                >
                  <span>Schedule H/H1 Register</span>
                </button>
              </>
            )}

            {orgType === 'hospital' && (
              <button
                onClick={() => setActiveTab('doctors')}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${activeTab === 'doctors' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
              >
                <span>Doctor-wise Report</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('whatsapp')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${activeTab === 'whatsapp' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
            >
              <span>WhatsApp Auto-Send</span>
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'reports'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>GST Reports & Filings</span>
            </button>

            <button
              onClick={() => {
                setCreditNoteTargetInvoice(null);
                setActiveTab('credit_notes');
              }}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'credit_notes'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Sales Returns / Credit Notes</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'settings'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Tax Profile & Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {activeTab === 'dashboard' && (
          <BillingDashboard
            onNewInvoice={onNewBill}
            onViewReports={() => setActiveTab('reports')}
            onViewCreditNotes={() => setActiveTab('credit_notes')}
          />
        )}

        {activeTab === 'invoices' && (
          <InvoiceList
            onSelectInvoice={handleSelectInvoice}
            onNewInvoice={onNewBill}
            onIssueCreditNote={handleInitiateCreditNote}
          />
        )}

        {activeTab === 'invoice_detail' && (
          selectedInvoice ? (
            <InvoiceDetailView
              invoice={selectedInvoice}
              onBack={() => setActiveTab('invoices')}
              onIssueCreditNote={handleInitiateCreditNote}
            />
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <p className="text-slate-500">No invoice selected.</p>
              <button
                onClick={() => setActiveTab('invoices')}
                className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold"
              >
                Go to Invoices
              </button>
            </div>
          )
        )}

        {activeTab === 'dues' && <CustomerDues onOpen={handleSelectInvoice} />}
        {activeTab === 'schedule' && <ScheduleRegister />}
        {activeTab === 'doctors' && (doctorReportOpen ? <DoctorReport /> : (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-6 text-sm text-indigo-900">
            <strong>Doctor-wise Report is part of the Hospital (Multiple Doctors) plan.</strong> It shows each doctor's bills, consultation fees, medicines, lab and dues for any date range. Upgrade from Subscription &amp; Billing to use it.
          </div>
        ))}
        {activeTab === 'whatsapp' && <WhatsAppSetup />}

        {activeTab === 'reports' && (
          <GstReportsHub />
        )}

        {activeTab === 'credit_notes' && (
          <CreditNotesManager
            preselectedInvoice={creditNoteTargetInvoice}
            onClearPreselected={() => setCreditNoteTargetInvoice(null)}
            onViewInvoice={handleSelectInvoice}
          />
        )}

        {activeTab === 'settings' && (
          <TaxSettingsView />
        )}
      </main>
    </div>
  );
};
