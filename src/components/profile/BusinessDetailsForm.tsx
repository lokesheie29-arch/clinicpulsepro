import { BusinessTaxProfile } from '../../types/billing';
import { OrgType } from '../../types';
import { INDIAN_STATES } from '../../lib/gstEngine';
import { stateCodeFromGstin } from '../../lib/businessProfile';

const field = 'w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white';
const lab = 'block text-xs font-semibold text-slate-700 mb-1.5';
const hint = 'text-[11px] text-slate-400 mt-1 block';

const TITLES: Record<OrgType, { name: string; heading: string }> = {
  pharmacy: { name: 'Pharmacy / medical store name', heading: 'Medical store details' },
  laboratory: { name: 'Laboratory / diagnostic centre name', heading: 'Laboratory details' },
  hospital: { name: 'Hospital / clinic name', heading: 'Hospital / clinic details' }
};

/** One form for the shop's identity. What is asked depends on the registered business type. */
export const BusinessDetailsForm = ({ orgType, value, onChange }: { orgType: OrgType; value: BusinessTaxProfile; onChange: (p: BusinessTaxProfile) => void }) => {
  const set = (patch: Partial<BusinessTaxProfile>) => onChange({ ...value, ...patch });
  const setState = (code: string) => {
    const st = INDIAN_STATES.find(s => s.code === code);
    set({ stateCode: code, state: st?.name || '' });
  };
  const onGstin = (raw: string) => {
    const gstin = raw.toUpperCase().replace(/\s/g, '');
    const code = stateCodeFromGstin(gstin);
    const st = code ? INDIAN_STATES.find(s => s.code === code) : undefined;
    set(st ? { gstin, stateCode: st.code, state: st.name } : { gstin });
  };
  const t = TITLES[orgType];

  return (
    <div className="space-y-5">
      <div className="bg-teal-50/60 border border-teal-200/60 p-4 rounded-2xl text-xs text-teal-900 leading-relaxed">
        <strong>{t.heading}.</strong> These details are printed on every bill, PDF invoice and report. Enter your own: nothing here is pre-filled.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className={lab}>{t.name} *</label>
          <input className={field} value={value.businessName} onChange={e => set({ businessName: e.target.value })} placeholder="As it should appear on bills" />
        </div>
        <div>
          <label className={lab}>GSTIN (leave empty if not GST registered)</label>
          <input className={`${field} uppercase font-mono tracking-wider`} value={value.gstin} maxLength={15} onChange={e => onGstin(e.target.value)} placeholder="15-character GSTIN" />
          <span className={hint}>The state is filled in from the first two digits.</span>
        </div>
        <div>
          <label className={lab}>PAN (optional)</label>
          <input className={`${field} uppercase font-mono`} value={value.pan || ''} maxLength={10} onChange={e => set({ pan: e.target.value.toUpperCase() })} />
        </div>

        {orgType === 'pharmacy' && (<>
          <div>
            <label className={lab}>Drug licence no. (Form 20 / 20B) *</label>
            <input className={`${field} font-mono`} value={value.drugLicenseNo || ''} onChange={e => set({ drugLicenseNo: e.target.value })} />
            <span className={hint}>Printed on every pharmacy bill, as the Drugs Rules require.</span>
          </div>
          <div>
            <label className={lab}>Second drug licence no. (Form 21 / 21B)</label>
            <input className={`${field} font-mono`} value={value.drugLicenseNo2 || ''} onChange={e => set({ drugLicenseNo2: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Registered pharmacist name</label>
            <input className={field} value={value.pharmacistName || ''} onChange={e => set({ pharmacistName: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Pharmacist registration no.</label>
            <input className={`${field} font-mono`} value={value.pharmacistRegNo || ''} onChange={e => set({ pharmacistRegNo: e.target.value })} placeholder="State Pharmacy Council" />
          </div>
          <div>
            <label className={lab}>FSSAI licence no. (optional)</label>
            <input className={`${field} font-mono`} value={value.fssaiNo || ''} onChange={e => set({ fssaiNo: e.target.value })} />
            <span className={hint}>Printed in the bill header if you sell food or health products.</span>
          </div>
          <div>
            <label className={lab}>WhatsApp number (optional)</label>
            <input className={field} value={value.whatsappNo || ''} onChange={e => set({ whatsappNo: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Doctor appointments phone (optional)</label>
            <input className={field} value={value.appointmentPhone || ''} onChange={e => set({ appointmentPhone: e.target.value })} />
            <span className={hint}>Printed as "Dr. Appointments" in the bill header, if your shop has a doctor.</span>
          </div>
        </>)}

        {orgType === 'laboratory' && (<>
          <div>
            <label className={lab}>NABL / accreditation no.</label>
            <input className={`${field} font-mono`} value={value.nablNo || ''} onChange={e => set({ nablNo: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Sample collection hours</label>
            <input className={field} value={value.labWorkingHours || ''} onChange={e => set({ labWorkingHours: e.target.value })} placeholder="e.g. 7:00 AM - 8:00 PM" />
          </div>
          <div>
            <label className={lab}>Pathologist / lab in-charge</label>
            <input className={field} value={value.labInCharge || ''} onChange={e => set({ labInCharge: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Pathologist registration no.</label>
            <input className={`${field} font-mono`} value={value.doctorRegNo || ''} onChange={e => set({ doctorRegNo: e.target.value })} placeholder="Medical Council" />
          </div>
        </>)}

        {orgType === 'hospital' && (<>
          <div>
            <label className={lab}>Clinic / hospital registration no.</label>
            <input className={`${field} font-mono`} value={value.clinicRegNo || ''} onChange={e => set({ clinicRegNo: e.target.value })} placeholder="Clinical Establishments Act" />
          </div>
          <div>
            <label className={lab}>Drug licence no. (if you run a pharmacy)</label>
            <input className={`${field} font-mono`} value={value.drugLicenseNo || ''} onChange={e => set({ drugLicenseNo: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Chief doctor name</label>
            <input className={field} value={value.doctorName || ''} onChange={e => set({ doctorName: e.target.value })} />
          </div>
          <div>
            <label className={lab}>Medical Council registration no.</label>
            <input className={`${field} font-mono`} value={value.doctorRegNo || ''} onChange={e => set({ doctorRegNo: e.target.value })} />
          </div>
        </>)}

        <div className="md:col-span-2">
          <label className={lab}>Full address *</label>
          <textarea rows={2} className={field} value={value.address} onChange={e => set({ address: e.target.value })} placeholder="Building, street, area" />
        </div>
        <div>
          <label className={lab}>City</label>
          <input className={field} value={value.city} onChange={e => set({ city: e.target.value })} />
        </div>
        <div>
          <label className={lab}>PIN code</label>
          <input className={field} value={value.pincode} maxLength={6} onChange={e => set({ pincode: e.target.value.replace(/\D/g, '') })} />
        </div>
        <div>
          <label className={lab}>State *</label>
          <select className={field} value={value.stateCode} onChange={e => setState(e.target.value)}>
            <option value="">Select state</option>
            {INDIAN_STATES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
          <span className={hint}>Decides CGST/SGST or IGST on your bills.</span>
        </div>
        <div>
          <label className={lab}>Phone *</label>
          <input type="tel" className={field} value={value.phone} onChange={e => set({ phone: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className={lab}>Email</label>
          <input type="email" className={field} value={value.email} onChange={e => set({ email: e.target.value })} />
        </div>
      </div>
      <p className="text-[11px] text-slate-500">Bank account, UPI ID and invoice number prefix are in <strong>Bills, GST &amp; Dues → Tax Profile &amp; Settings</strong>.</p>
    </div>
  );
};
