import { BusinessTaxProfile } from '../types/billing';
import { OrgType } from '../types';

/** What a brand-new shop starts with: nothing. (The old demo GSTIN, bank account and address are gone.) */
export const EMPTY_BUSINESS_PROFILE = (financialYear: string): BusinessTaxProfile => ({
  businessName: '', tradeName: '', gstin: '', pan: '', drugLicenseNo: '',
  address: '', city: '', pincode: '', state: '', stateCode: '',
  phone: '', email: '', invoicePrefix: 'INV', financialYear,
  defaultPriceType: 'inclusive', enableRoundOff: true
});

/** The sample profile that older versions pre-filled for everybody. Never treat it as a real shop's data. */
const DEMO_GSTIN = '33ABCDE1234F1Z5';
export const isDemoProfile = (p?: Partial<BusinessTaxProfile> | null) =>
  !!p && (p.gstin === DEMO_GSTIN || p.drugLicenseNo === 'TN-KPM-20B-102948' || p.bankDetails?.accountNumber === '50200088992211');

/** Names of the details still missing before bills can carry the shop's real identity. */
export const missingProfileFields = (p: BusinessTaxProfile, orgType: OrgType): string[] => {
  const miss: string[] = [];
  if (!p.businessName?.trim()) miss.push('business name');
  if (!p.address?.trim()) miss.push('address');
  if (!p.phone?.trim()) miss.push('phone number');
  if (!p.stateCode) miss.push('state');
  if (orgType === 'pharmacy' && !p.drugLicenseNo?.trim()) miss.push('drug licence number');
  return miss;
};

/** First two digits of a GSTIN are the state code, e.g. 33 = Tamil Nadu. */
export const stateCodeFromGstin = (gstin: string): string | null => {
  const m = /^(\d{2})[A-Z0-9]{13}$/i.exec(gstin.trim());
  return m ? m[1] : null;
};

export interface StaffMember { id: string; name: string; role: string; email: string; phone: string; staffId?: string; regNo?: string; specialty?: string; consultationFee?: number }

/** Roles that appear in the doctor list on the billing screen (prescribing / consulting / referring doctors). */
export const DOCTOR_ROLES = ['Doctor', 'Consulting Doctor', 'Prescribing Doctor', 'Referring Doctor', 'Pathologist'];
export const isDoctorRole = (role: string) => DOCTOR_ROLES.includes(role);

/** The shop's own doctor list, built from its staff directory. No demo doctors. */
export const doctorsFromStaff = (staff: StaffMember[]) =>
  staff.filter(s => isDoctorRole(s.role)).map(s => ({
    id: s.id, name: s.name, specialty: s.specialty || s.role, regNo: s.regNo || '', phone: s.phone, consultationFee: s.consultationFee
  }));

export const loadBusinessProfile = async (): Promise<{ profile: Partial<BusinessTaxProfile>; staff: StaffMember[] } | null> => {
  const { supabase } = await import('./supabase');
  const { data, error } = await supabase.from('business_profiles').select('profile, staff').maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { profile: (data.profile || {}) as Partial<BusinessTaxProfile>, staff: (data.staff || []) as StaffMember[] };
};

export const saveBusinessProfile = async (ownerId: string, patch: { profile?: BusinessTaxProfile; staff?: StaffMember[] }) => {
  const { supabase } = await import('./supabase');
  const row: Record<string, unknown> = { owner_id: ownerId, updated_at: new Date().toISOString() };
  if (patch.profile) row.profile = patch.profile;
  if (patch.staff) row.staff = patch.staff;
  const { error } = await supabase.from('business_profiles').upsert(row, { onConflict: 'owner_id' });
  if (error) throw new Error(error.message);
};

/** A few older screens (purchase orders, lab reports, pharmacy header) still read these browser keys. */
export const syncLegacyKeys = (p: BusinessTaxProfile) => {
  try {
    localStorage.setItem('clinicpulse_clinic_name', p.tradeName || p.businessName);
    localStorage.setItem('clinicpulse_clinic_gst', p.gstin);
    localStorage.setItem('clinicpulse_clinic_address', [p.address, p.city, p.pincode].filter(Boolean).join(', '));
    localStorage.setItem('clinicpulse_clinic_phone', p.phone);
    localStorage.setItem('clinicpulse_clinic_email', p.email);
    localStorage.setItem('clinicpulse_lab_facility', p.tradeName || p.businessName);
  } catch { /* storage unavailable */ }
};
