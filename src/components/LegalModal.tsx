import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  FileText,
  Scale,
  Receipt,
  Pill,
  X,
  CheckCircle2,
  AlertTriangle,
  Lock,
  RotateCcw,
  Mail
} from 'lucide-react';
import { LEGAL, isPlaceholder } from '../lib/legalConfig';

export type LegalTab = 'privacy' | 'terms' | 'gst' | 'drug-license' | 'refund' | 'contact';

export const LEGAL_TABS: LegalTab[] = ['privacy', 'terms', 'gst', 'drug-license', 'refund', 'contact'];

interface LegalModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

const H = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-base font-bold text-navy-900 mb-2">{children}</h3>
);

const Callout = ({ tone, icon, title, children }: {
  tone: 'teal' | 'slate' | 'emerald' | 'amber';
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) => {
  const tones = {
    teal: 'bg-teal-50 border-teal-200/80 text-teal-900',
    slate: 'bg-slate-50 border-slate-200 text-slate-800',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    amber: 'bg-amber-50 border-amber-200 text-amber-900'
  };
  return (
    <div className={`border rounded-2xl p-4 text-xs flex items-start gap-3 ${tones[tone]}`}>
      <div className="shrink-0 mt-0.5">{icon}</div>
      <div>
        <p className="font-bold">{title}</p>
        <div className="mt-1 space-y-1">{children}</div>
      </div>
    </div>
  );
};

/** A value from legalConfig; highlighted while it is still a placeholder. */
const V = ({ v }: { v: string }) =>
  isPlaceholder(v)
    ? <span className="bg-amber-100 text-amber-900 px-1 rounded">{v}</span>
    : <strong>{v}</strong>;

const TAB_LABELS: Record<LegalTab, { label: string; icon: React.ReactNode }> = {
  privacy: { label: 'Privacy Policy', icon: <Lock className="h-3.5 w-3.5" /> },
  terms: { label: 'Terms of Service', icon: <FileText className="h-3.5 w-3.5" /> },
  gst: { label: 'GST Guide', icon: <Receipt className="h-3.5 w-3.5" /> },
  'drug-license': { label: 'Drug License Guide', icon: <Pill className="h-3.5 w-3.5" /> },
  refund: { label: 'Refund & Cancellation', icon: <RotateCcw className="h-3.5 w-3.5" /> },
  contact: { label: 'Contact & Grievance', icon: <Mail className="h-3.5 w-3.5" /> }
};

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-slate-900 text-white p-6 relative shrink-0">
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-xl transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300">
              <Scale className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold mb-1 border border-teal-500/30">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Legal & Compliance Information</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold">
                ClinicPulse Pro Legal Center
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm mt-0.5">
                Our policies, plus plain-language guides on GST and drug licensing. Guides are for information only and are not legal or tax advice.
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex space-x-2 mt-6 border-b border-white/10 pb-0 overflow-x-auto">
            {LEGAL_TABS.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pb-2.5 px-3.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                  activeTab === tab
                    ? 'border-teal-400 text-teal-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                {TAB_LABELS[tab].icon}
                <span>{TAB_LABELS[tab].label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6 text-slate-700 text-sm leading-relaxed">

          {/* 1. PRIVACY POLICY */}
          {activeTab === 'privacy' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <Callout tone="teal" icon={<Lock className="h-5 w-5 text-teal-600" />} title="How we protect health and billing data">
                <p>
                  Patient and billing records you enter belong to your clinic, lab or pharmacy. We store and process them only to run the service for you. We follow the Information Technology Act, 2000 and the SPDI Rules, 2011 that apply today, and we are preparing for the Digital Personal Data Protection Act, 2023 and its Rules, whose main duties start in 2027.
                </p>
              </Callout>

              <div>
                <H>1. Who we are</H>
                <p className="text-xs">
                  This policy covers the ClinicPulse Pro software, run by <V v={LEGAL.entityName} /> (trading as {LEGAL.tradeName}).
                </p>
                <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800">
                  {LEGAL.address}<br />
                  {LEGAL.supportEmail} - {LEGAL.supportPhone}
                </div>
              </div>

              <div>
                <H>2. Your clinic decides; we process</H>
                <p className="text-xs">
                  For patient and customer records, <strong>your clinic, lab or pharmacy decides why and how the data is used</strong> (in DPDP terms, it is the Data Fiduciary). ClinicPulse Pro acts only on your instructions to store and process it for you (a Data Processor). You are responsible for telling your patients what you collect, getting any consent the law needs, and answering their requests. A patient who wants to see, correct or delete their record should ask the clinic first. We help the clinic with such requests.
                </p>
                <p className="text-xs mt-2">
                  For your own account (name, email, phone, business details, subscription and payment status), we decide how it is used, to give you the service, bill you and support you.
                </p>
              </div>

              <div>
                <H>3. What we process</H>
                <ul className="list-disc pl-5 space-y-1.5 text-xs">
                  <li><strong>Business and staff details:</strong> business name, GSTIN, licence numbers, addresses, phone and email, and doctors' names and medical council numbers.</li>
                  <li><strong>Patient and customer records:</strong> name, age, phone, address, bills, prescriptions, and, if you record them, symptoms, vitals and diagnosis notes.</li>
                  <li><strong>Laboratory data:</strong> test orders, results and referring doctor.</li>
                  <li><strong>Pharmacy data:</strong> medicines, batches, stock, purchase bills and Schedule H / H1 / X sale records.</li>
                  <li><strong>Account and usage data:</strong> sign-in details held by our sign-in provider, subscription status and basic technical logs needed to keep the service secure.</li>
                </ul>
              </div>

              <div>
                <H>4. Companies that help us run the service</H>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                    <thead className="bg-slate-100 text-slate-800 font-bold">
                      <tr>
                        <th className="p-2.5 text-left border-b border-slate-200">Provider</th>
                        <th className="p-2.5 text-left border-b border-slate-200">What it does</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr><td className="p-2.5 font-semibold">Supabase</td><td className="p-2.5">Database and private file storage (bills, purchase documents). Hosted in {LEGAL.dataRegion}.</td></tr>
                      <tr><td className="p-2.5 font-semibold">Clerk</td><td className="p-2.5">Sign-in and account security.</td></tr>
                      <tr><td className="p-2.5 font-semibold">Vercel</td><td className="p-2.5">Hosting of the website and the application servers.</td></tr>
                      <tr><td className="p-2.5 font-semibold">Razorpay</td><td className="p-2.5">Payment for your subscription. We do not store your card or bank details.</td></tr>
                      <tr><td className="p-2.5 font-semibold">WhatsApp (Meta)</td><td className="p-2.5">Only when you choose to send a bill by WhatsApp. WhatsApp handles the message under its own terms.</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs mt-2">
                  Because some of these providers run servers outside India, your data may be processed outside India. We choose providers with recognised security practices and share only what each one needs. We do not sell personal or clinical data, and we do not use it for advertising.
                </p>
              </div>

              <div>
                <H>5. Sending bills on WhatsApp</H>
                <p className="text-xs">
                  A bill is sent only when your staff choose to send it, to the number your staff enter. Check the number before sending. Once a message leaves ClinicPulse Pro, it is handled by WhatsApp and the recipient's phone, which we do not control.
                </p>
              </div>

              <div>
                <H>6. Security</H>
                <ul className="list-disc pl-5 space-y-1.5 text-xs">
                  <li>Each clinic can read only its own records (database row-level access rules).</li>
                  <li>Connections use HTTPS, and our database and storage providers encrypt stored data.</li>
                  <li>Bill files are kept in private storage.</li>
                  <li>No online service is completely secure. Keep your password private, give staff only the access they need, and use a screen lock on shared computers.</li>
                  <li><strong>Offline mode:</strong> so you can keep billing without internet, the app keeps a copy of your working data in the browser on that device until it syncs. Protect that device, and sign out on shared computers.</li>
                </ul>
              </div>

              <div>
                <H>7. How long we keep data</H>
                <p className="text-xs">
                  We keep your data while your subscription is active. After you cancel or your subscription ends, we keep it for <strong>{LEGAL.dataRetentionDaysAfterCancel} days</strong> so you can export it, then delete it, except where the law requires us to keep something. You remain responsible for keeping the records the law requires of you, for example GST records and the Schedule H1 register (3 years). Export your records before you cancel.
                </p>
              </div>

              <div>
                <H>8. Your rights</H>
                <p className="text-xs">
                  You can ask us to show, correct or delete your account data, and to withdraw consent for optional uses. Send the request to the Grievance Officer below. We reply within one month. Patients should contact the clinic that treated them.
                </p>
              </div>

              <div>
                <H>9. If something goes wrong</H>
                <p className="text-xs">
                  If we find a security breach that affects your data, we will tell you without undue delay and give you the details you need to meet your own legal duties.
                </p>
              </div>

              <div>
                <H>10. Children</H>
                <p className="text-xs">
                  Clinics may record the health data of children. The clinic must get a parent's or guardian's consent where the law requires it. We do not run ads or profile children.
                </p>
              </div>

              <div>
                <H>11. Cookies and browser storage</H>
                <p className="text-xs">
                  We use cookies and browser storage that are needed to sign you in, remember your settings and make offline use possible. We do not use advertising cookies or sell browsing data.
                </p>
              </div>

              <div>
                <H>12. Grievance Officer and changes</H>
                <p className="text-xs">
                  Grievance Officer: <V v={LEGAL.grievanceOfficerName} />, {LEGAL.grievanceOfficerEmail}. We may update this policy; the date below shows the latest version. Last updated: {LEGAL.lastUpdated}.
                </p>
              </div>
            </div>
          )}

          {/* 2. TERMS OF SERVICE */}
          {activeTab === 'terms' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <Callout tone="slate" icon={<FileText className="h-5 w-5 text-navy-800" />} title="Software-as-a-Service Terms">
                <p>
                  By creating an account or using ClinicPulse Pro, the hospital, clinic, laboratory or pharmacy ("you") agrees to these terms with <V v={LEGAL.entityName} /> ("we"). If you do not agree, do not use the service.
                </p>
              </Callout>

              <div>
                <H>1. What the service is, and what it is not</H>
                <p className="text-xs">
                  ClinicPulse Pro is billing and operations software: billing, inventory, registers, reports and related tools. <strong>It does not give medical advice or replace clinical judgment.</strong> Prescriptions, doses, test interpretation and the decision to dispense any medicine remain the responsibility of the doctor, pharmacist or lab professional concerned.
                </p>
              </div>

              <div>
                <H>2. Your account</H>
                <p className="text-xs">
                  Choose a strong password, keep it private, and give staff only the access they need. You are responsible for what happens under your account. Tell us at once if you think it has been misused. Your business type (hospital, laboratory or pharmacy) is set when you register and cannot be changed afterwards without contacting us.
                </p>
              </div>

              <div>
                <H>3. Your responsibilities</H>
                <ul className="list-disc pl-5 space-y-1.5 text-xs">
                  <li>Hold every licence and registration your business needs (for example drug licence, clinical establishment registration, GST registration) and keep them valid.</li>
                  <li>Check that the GST rates, HSN codes and prices in your account are right for your products. Rates are set by the government and change. The software gives defaults, and the final responsibility is yours and your tax advisor's.</li>
                  <li>Have a registered pharmacist supervise dispensing where the law requires it, and keep the registers and prescriptions the law requires.</li>
                  <li>Tell your patients what you record about them and get any consent required before you store or send their data.</li>
                  <li>Do not use the service for anything unlawful, to harm others, to attack or overload the service, or to copy or resell it.</li>
                </ul>
              </div>

              <div>
                <H>4. Your data</H>
                <p className="text-xs">
                  You own your records. We use them only to provide the service as described in the Privacy Policy. You can download your records using the export tools in the app (for example CSV downloads of registers and reports) and the bill PDFs. If you need something else exported, contact us before you cancel. When you act as the data fiduciary for patient data, we act as your processor under the Privacy Policy.
                </p>
              </div>

              <div>
                <H>5. Plans, price and payment</H>
                <ul className="list-disc pl-5 space-y-1.5 text-xs">
                  <li>Plans depend on your business type. The price shown is before GST; <strong>18% GST is added</strong> at checkout and shown on your invoice.</li>
                  <li>Longer billing periods (quarterly, half-yearly, annual) may carry a discount shown at checkout.</li>
                  <li>Payments are made in advance through Razorpay. A plan lasts for the period you paid for. If it is not renewed before it ends, the subscription expires and paid features stop until you renew.</li>
                  <li>A free trial, if offered, ends on the date shown in the app.</li>
                  <li>We may change prices for future periods. A price change does not affect a period you have already paid for.</li>
                  <li>Cancellation and refunds are described in the Refund & Cancellation tab.</li>
                </ul>
              </div>

              <div>
                <H>6. Availability</H>
                <p className="text-xs">
                  We work to keep the service running, but we cannot promise it will be uninterrupted or error-free. Maintenance and problems at our providers (hosting, database, sign-in, payments, WhatsApp) can cause outages. Offline mode lets you keep creating bills without internet and syncs them when you reconnect. Signing in for the first time, sending on WhatsApp and uploading files need internet. Keep a way to bill (for example a manual bill book) for emergencies.
                </p>
              </div>

              <div>
                <H>7. Suspension and ending the service</H>
                <p className="text-xs">
                  You may stop using the service at any time. We may suspend or end an account for non-payment, breach of these terms or legal reasons, giving notice where we reasonably can. After the account ends, your data is handled as described in the Privacy Policy (kept for {LEGAL.dataRetentionDaysAfterCancel} days for export, then deleted).
                </p>
              </div>

              <div>
                <H>8. Limits of our responsibility</H>
                <p className="text-xs">
                  The service is provided "as is". As far as the law allows, we are not liable for indirect or consequential losses (such as lost profit or lost business), for decisions made by your doctors, pharmacists or staff, for tax or licence penalties caused by wrong information entered or rates not updated by you, or for problems caused by third-party services. Our total liability for any claim is limited to the fees you paid us in the 12 months before the claim. Nothing in these terms removes a liability that cannot be excluded by law.
                </p>
              </div>

              <div>
                <H>9. Changes, law and disputes</H>
                <p className="text-xs">
                  We may update these terms and will show the new date here; using the service after a change means you accept it. These terms are governed by the laws of India. Disputes will first be raised with us at {LEGAL.supportEmail} so we can try to resolve them. Courts at <V v={LEGAL.jurisdictionCity} /> have jurisdiction. Last updated: {LEGAL.lastUpdated}.
                </p>
              </div>
            </div>
          )}

          {/* 3. GST GUIDE */}
          {activeTab === 'gst' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <Callout tone="emerald" icon={<Receipt className="h-5 w-5 text-emerald-600" />} title="GST on healthcare and medicines: a quick guide">
                <p>
                  Doctor and clinical services are generally exempt, while medicines, devices and other goods are taxable. The table shows the position as we understand it after the GST rate changes of 22 September 2025. Rates and notifications change, so always confirm the rate for each product with your supplier's invoice or your CA.
                </p>
              </Callout>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-slate-800 font-bold">
                    <tr>
                      <th className="p-3 text-left border-b border-slate-200">Category</th>
                      <th className="p-3 text-left border-b border-slate-200">Code</th>
                      <th className="p-3 text-left border-b border-slate-200">GST rate</th>
                      <th className="p-3 text-left border-b border-slate-200">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Doctor consultation and OPD</td>
                      <td className="p-3 font-mono">SAC 9993 (health services)</td>
                      <td className="p-3 font-bold text-emerald-600">Exempt</td>
                      <td className="p-3">Healthcare by a clinical establishment or authorised practitioner (Notification 12/2017-Central Tax (Rate), entry 74).</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Pathology and lab tests</td>
                      <td className="p-3 font-mono">SAC 9993</td>
                      <td className="p-3 font-bold text-emerald-600">Exempt</td>
                      <td className="p-3">Generally exempt when provided as healthcare by a clinical establishment. Some hospital charges, such as non-ICU room rent above ₹5,000 a day, are taxable.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Most medicines (tablets, syrups, injections)</td>
                      <td className="p-3 font-mono">HSN 3003 / 3004</td>
                      <td className="p-3 font-bold text-blue-600">5% (2.5% CGST + 2.5% SGST)</td>
                      <td className="p-3">Reduced from 12% on 22 September 2025.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Specified life-saving drugs</td>
                      <td className="p-3 font-mono">HSN 3004</td>
                      <td className="p-3 font-bold text-emerald-600">Nil (0%)</td>
                      <td className="p-3">A government list of about 36 drugs. Check whether your drug is on it.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Vaccines and other biologicals</td>
                      <td className="p-3 font-mono">HSN 3002</td>
                      <td className="p-3 font-bold text-slate-700">As notified</td>
                      <td className="p-3">Confirm the rate for each product with your supplier or CA.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Diagnostic kits, glucometers, thermometers</td>
                      <td className="p-3 font-mono">HSN 3822 / 9018 / 9025</td>
                      <td className="p-3 font-bold text-blue-600">5%</td>
                      <td className="p-3">Moved to 5% on 22 September 2025. Other medical devices and equipment can be 5%, 12% or 18% depending on the item.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <Callout tone="amber" icon={<AlertTriangle className="h-5 w-5 text-amber-600" />} title="Set the rate for each product">
                <p>
                  New medicines start at <strong>5%</strong>. You can choose 0%, 5%, 12% or 18% for each medicine in Pharmacy Inventory and on purchase bills. Review the rate for existing items, especially any that were created earlier at 12%. A wrong rate means wrong tax on your bills.
                </p>
              </Callout>

              <div>
                <H>What ClinicPulse Pro does for GST</H>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="font-bold text-slate-900">CGST + SGST or IGST</p>
                    <p className="text-slate-500 mt-1">Splits tax equally into CGST and SGST for sales inside your state, and uses IGST for sales to another state.</p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="font-bold text-slate-900">HSN, batch and tax on the bill</p>
                    <p className="text-slate-500 mt-1">Printed and PDF bills show the HSN code, batch, taxable value and tax for each line.</p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="font-bold text-slate-900">Reports for your CA</p>
                    <p className="text-slate-500 mt-1">Bill and tax reports help your CA prepare your returns.</p>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="font-bold text-slate-900">What it does not do</p>
                    <p className="text-slate-500 mt-1">It does not file GST returns, and it does not generate e-invoice (IRN) numbers. If your turnover is above the government's e-invoicing limit, you must generate IRNs for B2B invoices separately.</p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500">Information only. It is not tax advice. Last updated: {LEGAL.lastUpdated}.</p>
            </div>
          )}

          {/* 4. DRUG LICENSE GUIDE */}
          {activeTab === 'drug-license' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <Callout tone="amber" icon={<Pill className="h-5 w-5 text-amber-600" />} title="Drugs and Cosmetics Act, 1940: a quick guide for pharmacies">
                <p>
                  A plain-language summary for retail chemists and hospital pharmacies. Licence forms, fees and conditions are decided by the State Drugs Control authority, which can differ from this summary. Always follow your licence and your drug inspector's instructions.
                </p>
              </Callout>

              <div>
                <H>1. Retail licences</H>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="font-bold text-navy-900 block text-sm">Form 20 (retail)</span>
                    <p className="text-slate-600 mt-1">
                      Retail sale of drugs other than those in Schedules C, C(1) and X. This is the usual licence for a retail chemist and covers Schedule H and H1 drugs.
                    </p>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <span className="font-bold text-navy-900 block text-sm">Form 21 (retail)</span>
                    <p className="text-slate-600 mt-1">
                      Retail sale of drugs in Schedules C and C(1): biological products such as vaccines, sera and similar products. Antibiotics are not in this group; they are sold under Form 20 (as Schedule H or H1).
                    </p>
                  </div>
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl sm:col-span-2">
                    <span className="font-bold text-navy-900 block text-sm">Schedule X drugs</span>
                    <p className="text-slate-600 mt-1">
                      Schedule X drugs need their own licence (Form 20F for retail sale) and stricter records, including two copies of the prescription, one of which you keep for 2 years. Wholesale licences are different forms.
                    </p>
                  </div>
                </div>
                <p className="text-xs mt-2">
                  Retail dispensing must be done by, or under the supervision of, a registered pharmacist. Your licence names the competent person. Keep the licence displayed and valid, and complete any renewal or retention formalities your state requires.
                </p>
              </div>

              <div>
                <H>2. Schedule H and H1 records</H>
                <p className="text-xs mb-3">
                  Schedule H drugs are sold only on a registered doctor's prescription. Schedule H1 drugs (certain antibiotics, anti-TB drugs and some others) also need a separate register, filled in when you supply the drug, and kept for <strong>3 years</strong>. The H1 register records:
                </p>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
                  <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" /><span>Date of supply, drug name, batch number and quantity</span></div>
                  <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" /><span>Patient's name and address</span></div>
                  <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" /><span>Prescriber's name and address (and registration number where you enter it)</span></div>
                </div>
                <p className="text-xs mt-3">
                  In ClinicPulse Pro, mark each medicine's schedule in Pharmacy Inventory. The Schedule H / H1 Register is then filled from your bills. For H1 sales, enter the customer address and the prescriber address when billing; the app asks if either is missing. You can download the register as a CSV. Keep the original prescriptions as the law requires.
                </p>
              </div>

              <div>
                <H>3. Expiry and stock</H>
                <p className="text-xs">
                  The app records the expiry date of each batch and flags expired and soon-to-expire stock in Pharmacy Inventory. <strong>It does not automatically stop a sale or remove expired stock.</strong> Check the expiry date before dispensing, pick the earliest-expiring batch first, and keep expired stock separate until it is returned or destroyed as your state's rules require.
                </p>
              </div>

              <p className="text-xs text-slate-500">Information only. It is not legal advice. Last updated: {LEGAL.lastUpdated}.</p>
            </div>
          )}

          {/* 5. REFUND & CANCELLATION */}
          {activeTab === 'refund' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <Callout tone="slate" icon={<RotateCcw className="h-5 w-5 text-navy-800" />} title="Refund and cancellation policy">
                <p>This policy applies to ClinicPulse Pro subscriptions bought from <V v={LEGAL.entityName} />.</p>
              </Callout>

              <div>
                <H>1. Free trial</H>
                <p className="text-xs">If a free trial is offered, no payment is taken during it. Nothing is charged unless you choose a paid plan.</p>
              </div>

              <div>
                <H>2. Cancelling</H>
                <p className="text-xs">
                  You can stop using the service at any time and tell us at {LEGAL.supportEmail}. Your plan then continues until the end of the period you paid for, and we do not charge you again for later periods unless you buy them. Export your records before the plan ends.
                </p>
              </div>

              <div>
                <H>3. Refunds</H>
                <ul className="list-disc pl-5 space-y-1.5 text-xs">
                  <li><strong>First paid purchase:</strong> if you ask within <strong>{LEGAL.refundWindowDays} days</strong> of your first payment, we refund it in full (GST included).</li>
                  <li><strong>Charged in error or twice:</strong> we refund the extra amount in full.</li>
                  <li><strong>Later requests:</strong> fees for a period that has already started are not refunded, except where the law requires it or the service was unavailable for a long time because of a fault on our side. We decide such cases individually.</li>
                </ul>
              </div>

              <div>
                <H>4. How refunds are paid</H>
                <p className="text-xs">
                  Approved refunds go back to the original payment method within <strong>{LEGAL.refundProcessingDays} working days</strong>. Your bank may take extra time to show it. Write to {LEGAL.supportEmail} with your registered email and payment reference to ask for a refund.
                </p>
              </div>

              <p className="text-xs text-slate-500">Last updated: {LEGAL.lastUpdated}.</p>
            </div>
          )}

          {/* 6. CONTACT & GRIEVANCE */}
          {activeTab === 'contact' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div>
                <H>Contact us</H>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                  <p><strong>Business:</strong> <V v={LEGAL.entityName} /> (trading as {LEGAL.tradeName})</p>
                  <p><strong>Address:</strong> {LEGAL.address}</p>
                  <p><strong>Email:</strong> {LEGAL.supportEmail}</p>
                  <p><strong>Phone / WhatsApp:</strong> {LEGAL.supportPhone}</p>
                  <p><strong>Support hours:</strong> <V v={LEGAL.supportHours} /></p>
                </div>
              </div>

              <div>
                <H>Grievance Officer</H>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                  <p><strong>Name:</strong> <V v={LEGAL.grievanceOfficerName} /></p>
                  <p><strong>Email:</strong> {LEGAL.grievanceOfficerEmail}</p>
                </div>
                <p className="text-xs mt-2">
                  Write to the Grievance Officer about privacy, data or service complaints. We acknowledge your complaint and reply within one month.
                </p>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
          <p className="text-xs text-slate-400">
            Last updated {LEGAL.lastUpdated} - ClinicPulse Pro
          </p>

          <button
            onClick={onClose}
            className="px-6 py-2 bg-navy-900 hover:bg-navy-800 text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
