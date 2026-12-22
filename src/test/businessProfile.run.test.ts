import { describe, it, expect } from 'vitest';
import { EMPTY_BUSINESS_PROFILE, isDemoProfile, missingProfileFields, stateCodeFromGstin } from '../lib/businessProfile';

describe('business profile', () => {
  it('a new shop starts blank, never with the old demo GSTIN, bank account or licence', () => {
    const p = EMPTY_BUSINESS_PROFILE('2026-2027');
    expect(JSON.stringify(p)).not.toMatch(/33ABCDE1234F1Z5|50200088992211|TN-KPM-20B-102948|clinicpulse@hdfcbank/);
    expect(p.bankDetails).toBeUndefined();
  });
  it('recognises the old demo profile so it is never saved as a real shop', () => {
    expect(isDemoProfile({ gstin: '33ABCDE1234F1Z5' })).toBe(true);
    expect(isDemoProfile({ drugLicenseNo: 'TN-KPM-20B-102948' })).toBe(true);
    expect(isDemoProfile({ gstin: '29ABCDE1234F1Z5' })).toBe(false);
  });
  it('lists what is missing, with the drug licence required only for pharmacies', () => {
    const p = EMPTY_BUSINESS_PROFILE('2026-2027');
    expect(missingProfileFields(p, 'hospital')).toEqual(['business name', 'address', 'phone number', 'state']);
    expect(missingProfileFields(p, 'pharmacy')).toContain('drug licence number');
    const done = { ...p, businessName: 'A', address: 'B', phone: '1', stateCode: '29', state: 'Karnataka', drugLicenseNo: 'KA-1' };
    expect(missingProfileFields(done, 'pharmacy')).toEqual([]);
  });
  it('reads the state code from a GSTIN', () => {
    expect(stateCodeFromGstin('29ABCDE1234F1Z5')).toBe('29');
    expect(stateCodeFromGstin('bad')).toBeNull();
  });
});

import { doctorsFromStaff, isDoctorRole } from '../lib/businessProfile';
describe('doctor list from staff', () => {
  it('lists only doctor roles, with their registration numbers', () => {
    const list = doctorsFromStaff([
      { id: 'a', name: 'Dr. A', role: 'Doctor', email: '', phone: '', regNo: 'TMC-1', specialty: 'ENT' },
      { id: 'b', name: 'B', role: 'Pharmacist', email: '', phone: '' },
      { id: 'c', name: 'Dr. C', role: 'Pathologist', email: '', phone: '' }
    ]);
    expect(list.map(d => d.id)).toEqual(['a', 'c']);
    expect(list[0]).toMatchObject({ regNo: 'TMC-1', specialty: 'ENT' });
    expect(isDoctorRole('Staff Nurse')).toBe(false);
  });
});
