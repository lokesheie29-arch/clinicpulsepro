import React, { useEffect, useState } from 'react';
import { useUser } from '@clerk/react';
import {
  Building2,
  FileText,
  MapPin,
  Users,
  User,
  Phone,
  Award,
  Check,
  X,
  Plus,
  Trash2,
  ShieldCheck,
  Building,
  Mail,
  Microscope,
  Edit2,
  FlaskConical,
  Clock,
  KeyRound,
  Smartphone,
  RefreshCw,
  ArrowLeft,
  Pill
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { useBilling } from '../context/BillingContext';
import { BusinessDetailsForm } from './profile/BusinessDetailsForm';
import { BusinessTaxProfile } from '../types/billing';
import { StaffMember, isDoctorRole } from '../lib/businessProfile';
import { doctorLimit } from '../lib/doctorReport';
import { useSubscription } from '../context/SubscriptionContext';
import { LabTest, LabSubTest, OrgType } from '../types';


interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose }) => {
  const { user } = useUser();
  const { labTests, addLabTest, updateLabTest, deleteLabTest, orgType, setOrgType } = useAppState();

  const [activeTab, setActiveTab] = useState<'hospital' | 'practitioner' | 'staff' | 'lab'>('hospital');

  // Organization Type Selection State
  const { subscription: mySubscription, isAdmin, hasPaidAccess } = useSubscription();
  // The registered business type is read-only here; it cannot be switched from the profile.
  const profileOrgType: OrgType =
    // The admin sees the business type they are currently previewing; everyone else sees the registered type.
    (isAdmin ? orgType : mySubscription?.orgTypeLocked ? mySubscription.orgType : (user?.unsafeMetadata?.orgType as OrgType)) || orgType || 'hospital';

  // Practitioner Info
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [phone, setPhone] = useState((user?.unsafeMetadata?.phone as string) || '');
  const [roleTitle, setRoleTitle] = useState((user?.unsafeMetadata?.roleTitle as string) || 'Owner');
  const [regNumber, setRegNumber] = useState((user?.unsafeMetadata?.regNumber as string) || '');

  // Business details (printed on bills) live in the billing profile and are saved to the database.
  const { taxProfile, updateTaxProfile, staff: staffList, saveStaff } = useBilling();
  const [draft, setDraft] = useState<BusinessTaxProfile>(taxProfile);

  const [staffBusy, setStaffBusy] = useState(false);
  const [newStaffRegNo, setNewStaffRegNo] = useState('');
  const [newStaffSpecialty, setNewStaffSpecialty] = useState('');
  const [newStaffFee, setNewStaffFee] = useState('');

  // New Staff Input Form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffId, setNewStaffId] = useState('');

  // Add / Edit Lab Test in Catalog
  const [isEditingTest, setIsEditingTest] = useState(false);
  const [currentTestId, setCurrentTestId] = useState<string | null>(null);
  const [testFormName, setTestFormName] = useState('');
  const [testFormCategory, setTestFormCategory] = useState('Hematology');
  const [testFormPrice, setTestFormPrice] = useState(350);
  const [testFormSubTests, setTestFormSubTests] = useState<LabSubTest[]>([]);

  // Sub-test adder state
  const [newSubName, setNewSubName] = useState('');
  const [newSubLimit, setNewSubLimit] = useState('');
  const [newSubUnit, setNewSubUnit] = useState('');

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  // Load the saved details each time the screen opens.
  useEffect(() => {
    if (!isOpen) return;
    setDraft(taxProfile);
    setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  // Add staff
  const doctorRoleLabel = profileOrgType === 'pharmacy' ? 'Prescribing Doctor' : profileOrgType === 'laboratory' ? 'Referring Doctor' : 'Doctor';
  const roleOptions =
    profileOrgType === 'pharmacy'
      ? ['Prescribing Doctor', 'Pharmacist', 'Pharmacy Assistant', 'Billing / Counter', 'Delivery']
      : profileOrgType === 'laboratory'
        ? ['Pathologist', 'Referring Doctor', 'Lab Technician', 'Phlebotomist', 'Receptionist / Billing']
        : ['Doctor', 'Pharmacist', 'Lab Technician', 'Staff Nurse', 'Receptionist / Billing', 'Admin Assistant'];
  const activeRole = roleOptions.includes(newStaffRole) ? newStaffRole : roleOptions[0];
  const newIsDoctor = isDoctorRole(activeRole);

  // Add a doctor / staff member. Saved to the database straight away.
  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim()) return;
    if (newIsDoctor && !newStaffRegNo.trim()) {
      setError('Please enter the Medical Council registration number of the doctor.');
      return;
    }
    const limit = doctorLimit({ planId: mySubscription?.planId, hasPaidAccess, isAdmin, orgType: profileOrgType });
    if (newIsDoctor && staffList.filter(s => isDoctorRole(s.role)).length >= limit) {
      setError('Your Single Doctor plan allows 1 doctor. To add more doctors, upgrade to the Hospital (Multiple Doctors) plan from Subscription & Billing.');
      return;
    }
    setError('');
    const member: StaffMember = {
      id: `staff-${Date.now()}`,
      name: newStaffName.trim(),
      role: activeRole,
      email: newStaffEmail.trim(),
      phone: newStaffPhone.trim(),
      staffId: newStaffId.trim() || undefined,
      ...(newIsDoctor ? { regNo: newStaffRegNo.trim(), specialty: newStaffSpecialty.trim() || undefined, ...(profileOrgType === 'hospital' && newStaffFee.trim() ? { consultationFee: Math.max(0, Number(newStaffFee) || 0) } : {}) } : {})
    };
    setStaffBusy(true);
    try {
      await saveStaff([...staffList, member]);
      setNewStaffName(''); setNewStaffEmail(''); setNewStaffPhone(''); setNewStaffId(''); setNewStaffRegNo(''); setNewStaffSpecialty(''); setNewStaffFee('');
    } catch (err: any) {
      setError(err?.message || 'Could not save. Please try again.');
    } finally {
      setStaffBusy(false);
    }
  };

  const handleRemoveStaff = async (id: string) => {
    setStaffBusy(true);
    try {
      await saveStaff(staffList.filter(x => x.id !== id));
    } catch (err: any) {
      setError(err?.message || 'Could not remove. Please try again.');
    } finally {
      setStaffBusy(false);
    }
  };

  // Lab Test handlers
  const handleStartAddTest = () => {
    setCurrentTestId(null);
    setTestFormName('');
    setTestFormCategory('Biochemistry');
    setTestFormPrice(300);
    setTestFormSubTests([]);
    setNewSubName('');
    setNewSubLimit('');
    setNewSubUnit('');
    setIsEditingTest(true);
  };

  const handleStartEditTest = (test: LabTest) => {
    setCurrentTestId(test.id);
    setTestFormName(test.name);
    setTestFormCategory(test.category);
    setTestFormPrice(test.price);
    setTestFormSubTests(test.subTests ? [...test.subTests] : []);
    setNewSubName('');
    setNewSubLimit('');
    setNewSubUnit('');
    setIsEditingTest(true);
  };

  const handleAddSubTestToForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;

    const newSub: LabSubTest = {
      id: `sub-${Date.now()}`,
      name: newSubName.trim(),
      referenceRange: newSubLimit.trim() || 'Normal',
      unit: newSubUnit.trim()
    };

    setTestFormSubTests([...testFormSubTests, newSub]);
    setNewSubName('');
    setNewSubLimit('');
    setNewSubUnit('');
  };

  const handleRemoveSubTestFromForm = (subId: string) => {
    setTestFormSubTests(testFormSubTests.filter(s => s.id !== subId));
  };

  const handleSaveTestToCatalog = () => {
    if (!testFormName.trim()) {
      alert('Please enter a test name.');
      return;
    }

    const testPayload: LabTest = {
      id: currentTestId || `lt-${Date.now()}`,
      name: testFormName.trim(),
      category: testFormCategory,
      price: Number(testFormPrice) || 0,
      referenceRange: testFormSubTests.length > 0 ? 'See parameters' : 'Normal',
      unit: '',
      subTests: testFormSubTests
    };

    if (currentTestId) {
      updateLabTest(currentTestId, testPayload);
    } else {
      addLabTest(testPayload);
    }

    setIsEditingTest(false);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;
    if (!draft.businessName.trim()) {
      setError('Please enter your business name before saving.');
      setActiveTab('hospital');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      await updateTaxProfile(draft); // database + browser copy + older screens
      await user.update({
        firstName,
        lastName,
        unsafeMetadata: {
          ...(user.unsafeMetadata || {}),
          phone,
          roleTitle,
          regNumber,
          // The registered business type never changes from here.
          orgType: mySubscription?.orgTypeLocked ? mySubscription.orgType : profileOrgType
        }
      });
      setOrgType(profileOrgType);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error('Failed to save profile:', err);
      setError(err?.errors?.[0]?.message || err?.message || 'Failed to save details. Please check your network and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-slate-900 text-white p-6 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-xl transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Business Profile</h2>
              <p className="text-teal-300 text-xs mt-0.5 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Bill header • Licences • Staff</span>
              </p>
            </div>
          </div>

          {/* Navigation Tabs (Hidden during OTP step) */}
                      <div className="flex space-x-2 mt-6 border-b border-white/10 pb-0 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('hospital')}
                className={`pb-2.5 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                  activeTab === 'hospital'
                    ? 'border-teal-400 text-teal-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Building className="h-3.5 w-3.5" />
                <span>Business Details</span>
              </button>
              {profileOrgType === 'laboratory' && (
              <button
                type="button"
                onClick={() => setActiveTab('lab')}
                className={`pb-2.5 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                  activeTab === 'lab'
                    ? 'border-purple-400 text-purple-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Microscope className="h-3.5 w-3.5" />
                <span>Lab Test Catalog ({labTests.length})</span>
              </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('staff')}
                className={`pb-2.5 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                  activeTab === 'staff'
                    ? 'border-teal-400 text-teal-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>{profileOrgType === 'pharmacy' ? 'Prescribing Doctors & Staff' : 'Doctors & Staff'} ({staffList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('practitioner')}
                className={`pb-2.5 px-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
                  activeTab === 'practitioner'
                    ? 'border-teal-400 text-teal-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Account Owner</span>
              </button>
            </div>
        </div>

        {/* Modal Content Scrollable Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-xs p-3 rounded-xl flex items-center gap-2">
              <span className="font-bold">Notice:</span> {error}
            </div>
          )}
          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-3 rounded-xl flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-600" />
              <span>Details saved successfully! Auto-synced across modules.</span>
            </div>
          )}

          {/* ── TAB 1: BUSINESS DETAILS (fields depend on the registered business type) ── */}
          {activeTab === 'hospital' && (
            <BusinessDetailsForm orgType={profileOrgType} value={draft} onChange={setDraft} />
          )}

          {/* ── TAB 2: LAB TESTING FACILITIES & SUB-TEST DETAILS ── */}
          {activeTab === 'lab' && (
            <div className="space-y-6">
              {/* Lab Test Editor Form (Add / Edit Test with Sub-tests) */}
              {isEditingTest ? (
                <div className="bg-slate-50 border-2 border-purple-300 p-5 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                      <FlaskConical className="h-4 w-4 text-purple-600" />
                      <span>{currentTestId ? 'Edit Lab Test & Parameters' : 'Add New Lab Test & Parameters'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsEditingTest(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Lab Test Name</label>
                      <input
                        type="text"
                        required
                        value={testFormName}
                        onChange={e => setTestFormName(e.target.value)}
                        placeholder="e.g. Liver Function Test (LFT)"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none bg-white font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Category</label>
                      <select
                        value={testFormCategory}
                        onChange={e => setTestFormCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none bg-white"
                      >
                        <option value="Hematology">Hematology</option>
                        <option value="Biochemistry">Biochemistry</option>
                        <option value="Pathology">Pathology</option>
                        <option value="Endocrinology">Endocrinology</option>
                        <option value="Microbiology">Microbiology</option>
                        <option value="Serology">Serology</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Test Cost (₹)</label>
                      <input
                        type="number"
                        value={testFormPrice}
                        onChange={e => setTestFormPrice(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none bg-white font-bold"
                      />
                    </div>
                  </div>

                  {/* Sub-Tests / Parameters Section */}
                  <div className="mt-4 pt-4 border-t border-slate-200">
                    <h4 className="text-xs font-bold text-navy-900 mb-2 flex items-center justify-between">
                      <span>Sub-Tests / Investigation Parameters ({testFormSubTests.length})</span>
                      <span className="text-[11px] text-slate-400 font-normal">Add each parameter with its reference limit & unit</span>
                    </h4>

                    {/* Sub-test adder form */}
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end mb-3">
                      <div className="md:col-span-5">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">Sub-test Parameter Name</label>
                        <input
                          type="text"
                          value={newSubName}
                          onChange={e => setNewSubName(e.target.value)}
                          placeholder="e.g. Bilirubin (Total)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">Normal Limit / Range</label>
                        <input
                          type="text"
                          value={newSubLimit}
                          onChange={e => setNewSubLimit(e.target.value)}
                          placeholder="e.g. 0.2 - 1.2 or < 200"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">Unit</label>
                        <input
                          type="text"
                          value={newSubUnit}
                          onChange={e => setNewSubUnit(e.target.value)}
                          placeholder="e.g. mg/dL"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg outline-none focus:ring-1 focus:ring-purple-500"
                        />
                      </div>
                      <div className="md:col-span-1">
                        <button
                          type="button"
                          onClick={handleAddSubTestToForm}
                          className="w-full bg-purple-600 hover:bg-purple-700 text-white p-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center"
                          title="Add Parameter"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Sub-tests List */}
                    {testFormSubTests.length > 0 ? (
                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white divide-y divide-slate-100 max-h-48 overflow-y-auto">
                        {testFormSubTests.map((sub, index) => (
                          <div key={sub.id} className="p-2.5 px-3 flex items-center justify-between text-xs hover:bg-slate-50">
                            <div className="flex items-center gap-3">
                              <span className="text-slate-400 font-mono text-[10px]">{index + 1}.</span>
                              <span className="font-semibold text-navy-900">{sub.name}</span>
                              <span className="text-slate-500 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                                Limit: {sub.referenceRange || 'Normal'}
                              </span>
                              {sub.unit && (
                                <span className="text-slate-400 text-[10px]">({sub.unit})</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveSubTestFromForm(sub.id)}
                              className="text-slate-400 hover:text-red-600 p-1 rounded"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic">No parameters added yet. Single-parameter test or add sub-tests above.</p>
                    )}
                  </div>

                  <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setIsEditingTest(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveTestToCatalog}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Save Test to Catalog</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Active Diagnostic Tests ({labTests.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleStartAddTest}
                    className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add New Lab Test</span>
                  </button>
                </div>
              )}

              {/* Lab Test Catalog Display */}
              <div className="space-y-3">
                {labTests.map(test => (
                  <div
                    key={test.id}
                    className="bg-white border border-slate-200 p-4 rounded-2xl hover:border-purple-200 hover:shadow-sm transition-all"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-navy-900">{test.name}</h4>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                            {test.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Price: <strong className="text-purple-700 font-bold">₹{test.price}</strong>
                          {test.subTests && test.subTests.length > 0 && (
                            <span className="ml-2">• {test.subTests.length} Sub-test Parameters configured</span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => handleStartEditTest(test)}
                          className="p-1.5 text-slate-400 hover:text-purple-600 rounded-lg hover:bg-purple-50 transition-colors"
                          title="Edit Test & Sub-tests"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLabTest(test.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                          title="Delete Test"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Sub-tests Pill preview */}
                    {test.subTests && test.subTests.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {test.subTests.map(sub => (
                          <span
                            key={sub.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-700"
                          >
                            <span className="font-medium text-navy-900">{sub.name}:</span>
                            <span className="text-slate-500 font-mono text-[10px]">{sub.referenceRange} {sub.unit}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB 3: STAFF MANAGEMENT ── */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              {/* Add Staff Form */}
              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl">
                <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900 mb-3 flex items-center gap-2">
                  <Plus className="h-4 w-4 text-teal-600" />
                  <span>{profileOrgType === 'pharmacy' ? 'Add Prescribing Doctor or Staff' : profileOrgType === 'laboratory' ? 'Add Doctor, Pathologist or Staff' : 'Add Doctor or Staff'}</span>
                </h3>

                <form onSubmit={handleAddStaff} className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={newStaffName}
                        onChange={e => setNewStaffName(e.target.value)}
                        placeholder={newIsDoctor ? "e.g. Dr. Anand Verma, MBBS, MD" : "Full name"}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Role / Department</label>
                      <select
                        value={activeRole}
                        onChange={e => setNewStaffRole(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                      >
                        {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Employee / Staff ID</label>
                      <input
                        type="text"
                        value={newStaffId}
                        onChange={e => setNewStaffId(e.target.value)}
                        placeholder="e.g. DOC-104"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                      />
                    </div>
                  </div>

                  {newIsDoctor && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Medical Council Reg. No. *</label>
                        <input
                          type="text"
                          value={newStaffRegNo}
                          onChange={e => setNewStaffRegNo(e.target.value)}
                          placeholder="e.g. TMC-84920"
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                        />
                        <span className="text-[10px] text-slate-400 mt-1 block">Printed with the doctor's name on the bill and the Schedule H register.</span>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Speciality (optional)</label>
                        <input
                          type="text"
                          value={newStaffSpecialty}
                          onChange={e => setNewStaffSpecialty(e.target.value)}
                          placeholder="e.g. General Medicine"
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                        />
                      </div>
                      {profileOrgType === 'hospital' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Consultation fee ₹ (optional)</label>
                          <input
                            type="number"
                            min={0}
                            value={newStaffFee}
                            onChange={e => setNewStaffFee(e.target.value)}
                            placeholder="e.g. 500"
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                          />
                          <span className="text-[10px] text-slate-400 mt-1 block">Fills in automatically when this doctor is chosen on a bill.</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={newStaffEmail}
                        onChange={e => setNewStaffEmail(e.target.value)}
                        placeholder="staff@clinic.com"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Phone Number</label>
                      <input
                        type="tel"
                        value={newStaffPhone}
                        onChange={e => setNewStaffPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm flex items-center gap-1.5"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{staffBusy ? 'Saving…' : newIsDoctor ? `Add ${doctorRoleLabel}` : 'Add to Directory'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Staff Directory List */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Doctors & Staff ({staffList.length})
                </h3>

                {staffList.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No doctors or staff added yet. Add your doctors above; they appear in the doctor list when you make a bill.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    {staffList.map((member) => (
                      <div key={member.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-navy-100 text-navy-800 flex items-center justify-center font-bold text-xs shrink-0">
                            {member.name.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-navy-900">{member.name}</span>
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-700">
                                {member.role}
                              </span>
                              {member.consultationFee !== undefined && (
                                <span className="text-[10px] text-slate-500">Fee ₹{member.consultationFee}</span>
                              )}
                              {member.regNo && (
                                <span className="text-[10px] text-teal-700 font-mono">Reg: {member.regNo}</span>
                              )}
                              {member.staffId && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  #{member.staffId}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                              {member.specialty && <span>{member.specialty}</span>}
                              {member.email && <span>{member.email}</span>}
                              {member.phone && <span>• {member.phone}</span>}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveStaff(member.id)}
                          className="text-slate-400 hover:text-red-600 p-2 rounded-lg transition-colors"
                          title="Remove Staff Member"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 4: PRACTITIONER / ADMIN INFO ── */}
          {activeTab === 'practitioner' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">First Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={e => setFirstName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                      placeholder="e.g. Lokesh"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Last Name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="e.g. Kumar"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Designation / Role Title</label>
                <div className="relative">
                  <Award className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={roleTitle}
                    onChange={e => setRoleTitle(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="e.g. Chief Medical Director, Senior Consultant"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {profileOrgType === 'hospital' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Medical Council Reg. No.</label>
                  <input
                    type="text"
                    value={regNumber}
                    onChange={e => setRegNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none font-mono"
                    placeholder="e.g. MCI-58291"
                  />
                </div>
                )}
<div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Your mobile number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {(
          <div className="p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
            <p className="text-xs text-slate-400">
              Your details are saved securely and used on every bill and report.
            </p>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2.5 text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-md transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? 'Saving…' : 'Save Profile'}</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
