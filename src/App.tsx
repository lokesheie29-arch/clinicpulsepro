import { useState, useEffect, useRef } from 'react';
import { useUser } from '@clerk/react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './components/LandingPage';
import { Simulator } from './components/simulator/Simulator';
import { ProfileModal } from './components/ProfileModal';
import { DataImportWizard } from './components/DataImportWizard';
import { OrgTypeSelectionModal } from './components/OrgTypeSelectionModal';
import { LegalModal, LegalTab } from './components/LegalModal';
import { CheckoutPage, PlanId, BillingCycle } from './components/CheckoutPage';
import { AdminPanel } from './components/AdminPanel';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { UpdateBar } from './components/pwa/UpdateBar';
import { TrialBanner } from './components/subscription/TrialBanner';
import { TrialExpiredLock } from './components/subscription/TrialExpiredLock';
import { SubscriptionDashboard } from './components/subscription/SubscriptionDashboard';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { ProcurementProvider } from './context/ProcurementContext';
import { SubscriptionProvider, useSubscription } from './context/SubscriptionContext';
import { BillingProvider, useBilling } from './context/BillingContext';
import { missingProfileFields } from './lib/businessProfile';
import { PurchasesProvider } from './context/PurchasesContext';
import {
  Building2,
  UserCircle2,
  Calendar,
  ShieldCheck,
  FileSpreadsheet,
  Microscope,
  Pill,
  Sparkles
} from 'lucide-react';

const AppContent = () => {
  const { isSignedIn, user, isLoaded } = useUser();
  const { orgType, setOrgType } = useAppState();
  const { canAccessApp, isTrialExpired, hasPaidAccess, subscription, loading: subLoading, registerBusinessType, isAdmin: isAdminUser } = useSubscription();
  const orgTypeLocked = !!subscription?.orgTypeLocked;
  const { taxProfile, profileLoaded } = useBilling();
  const missingDetails = profileLoaded && isSignedIn ? missingProfileFields(taxProfile, orgType) : [];

  const [showAdmin, setShowAdmin] = useState(false);
  const [showSubscriptionDashboard, setShowSubscriptionDashboard] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [showOrgTypeModal, setShowOrgTypeModal] = useState(false);
  const [showLandingPage, setShowLandingPage] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);
  const [checkoutParams, setCheckoutParams] = useState<{ plan?: PlanId; billing?: BillingCycle } | null>(null);

  // Listen to URL hash for direct links (#privacy, #terms, #gst, #drug-license, #checkout, #subscription)
  useEffect(() => {
    const handleHashChange = () => {
      const fullHash = window.location.hash.replace(/^#/, '');

      // Check for subscription dashboard route
      if (
        fullHash.startsWith('subscription') || 
        fullHash.startsWith('plans') || 
        fullHash === 'billing' || 
        fullHash === 'subscription-billing'
      ) {
        setShowSubscriptionDashboard(true);
        setCheckoutParams(null);
        return;
      } else {
        setShowSubscriptionDashboard(false);
      }

      // Check for subscription checkout route: #checkout or #checkout?plan=professional&billing=annual
      if (fullHash.startsWith('checkout')) {
        const qIndex = fullHash.indexOf('?');
        if (qIndex !== -1) {
          const params = new URLSearchParams(fullHash.slice(qIndex + 1));
          setCheckoutParams({
            plan: (params.get('plan') as PlanId) || 'hospital_single',
            billing: (params.get('billing') as BillingCycle) || 'annual'
          });
        } else {
          setCheckoutParams({ plan: 'hospital_single', billing: 'annual' });
        }
        return;
      } else {
        setCheckoutParams(null);
      }

      const hash = fullHash.toLowerCase();
      if (hash === 'privacy' || hash === 'terms' || hash === 'gst' || hash === 'drug-license') {
        setLegalModalTab(hash as LegalTab);
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Check if organization type selection is needed on initial registration/login
  // The business type is registered once and then locked on the server. Until it is locked,
  // the user must choose it; accounts that picked one before this rule existed are registered
  // automatically with their earlier choice.
  const metaOrgType = user?.unsafeMetadata?.orgType as string | undefined;
  const hasSelectedOrgType = orgTypeLocked;
  const autoRegisterTried = useRef(false);

  useEffect(() => {
    if (!isSignedIn || subLoading || !subscription || orgTypeLocked) return;
    if (metaOrgType && ['hospital', 'laboratory', 'pharmacy'].includes(metaOrgType)) {
      if (autoRegisterTried.current) return;
      autoRegisterTried.current = true;
      registerBusinessType(metaOrgType).catch(() => setShowOrgTypeModal(true));
    } else {
      setShowOrgTypeModal(true);
    }
  }, [isSignedIn, subLoading, subscription?.userId, orgTypeLocked, metaOrgType]);

  // The registered type always wins over anything stored in the browser, except for the
  // admin, who can preview every business type (this never changes the saved record).
  useEffect(() => {
    if (!isAdminUser && orgTypeLocked && subscription && subscription.orgType !== orgType) {
      setOrgType(subscription.orgType);
    }
  }, [isAdminUser, orgTypeLocked, subscription?.orgType, orgType]);

  // Fallback while Clerk auth state is initializing
  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 font-medium text-sm">Loading ClinicPulse Pro...</p>
        </div>
      </div>
    );
  }

  // Access Control Gate:
  // If user is signed in, not in checkout, and trial has expired without paid subscription
  if (isSignedIn && !canAccessApp && !checkoutParams) {
    return (
      <TrialExpiredLock
        onSelectPlan={(planId, frequency) => {
          setCheckoutParams({
            plan: planId as PlanId,
            billing: frequency
          });
        }}
      />
    );
  }

  const staffName = user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : user?.primaryEmailAddress?.emailAddress?.split('@')[0] || 'Staff Member';

  const roleTitle = (user?.unsafeMetadata?.roleTitle as string) || 'Consultant / Staff';
  const clinicName = (user?.unsafeMetadata?.clinicName as string) || 'ClinicPulse Pro Center';

  return (
    <div className="min-h-screen flex flex-col font-sans bg-slate-50 overflow-x-hidden">
      <Navbar
        onAdminClick={() => setShowAdmin(!showAdmin)}
        onProfileClick={() => setShowProfileModal(true)}
        onSubscriptionClick={() => setShowSubscriptionDashboard(true)}
        showLandingPage={showLandingPage}
        onToggleLandingPage={() => setShowLandingPage(!showLandingPage)}
      />

      <OfflineBanner />
      <UpdateBar />

      {/* Trial Countdown & Warning Notification Banner */}
      <TrialBanner
        onUpgradeClick={() => setCheckoutParams({ plan: 'hospital_single', billing: 'annual' })}
      />

      {missingDetails.length > 0 && !showAdmin && !checkoutParams && !showSubscriptionDashboard && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>
            <strong>Complete your business details</strong> so your bills show the right name and licence numbers. Missing: {missingDetails.join(', ')}.
          </span>
          <button onClick={() => setShowProfileModal(true)} className="font-semibold underline underline-offset-2 hover:text-amber-700">Open Profile</button>
        </div>
      )}

      <main className="flex-grow">
        {/* If Admin Panel is open */}
        {showAdmin ? (
          <AdminPanel onClose={() => setShowAdmin(false)} />
        ) : checkoutParams ? (
          /* If user is checking out a subscription, show CheckoutPage */
          <CheckoutPage
            initialPlan={checkoutParams.plan}
            initialBilling={checkoutParams.billing}
            onBack={() => {
              setCheckoutParams(null);
              window.location.hash = '';
            }}
            onSuccess={() => {
              setCheckoutParams(null);
              window.location.hash = '';
            }}
          />
        ) : showSubscriptionDashboard ? (
          /* Subscription & Billing Dashboard */
          <SubscriptionDashboard
            onBack={() => {
              setShowSubscriptionDashboard(false);
              window.location.hash = '';
            }}
            onNavigateCheckout={(planId, freq) => {
              setShowSubscriptionDashboard(false);
              setCheckoutParams({ plan: planId as PlanId, billing: freq });
            }}
          />
        ) : isSignedIn && !showLandingPage ? (
          <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
            {/* Staff Welcome & Clinic Info Header */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg mb-8 relative overflow-hidden">
              <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-teal-500/10 skew-x-12 pointer-events-none" />
              
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold mb-3 border border-teal-500/30">
                    <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
                    <span>
                      {hasPaidAccess ? 'Commercial ERP License Active' : '30-Day Free Trial Evaluation'}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Welcome back, {staffName}
                  </h1>
                  <p className="text-slate-300 text-sm mt-1.5 flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1.5">
                      <UserCircle2 className="h-4 w-4 text-teal-400" />
                      {roleTitle}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-teal-400" />
                      {clinicName}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5 font-medium">
                      {orgType === 'laboratory' ? (
                        <>
                          <Microscope className="h-4 w-4 text-purple-400" />
                          <span className="text-purple-300">Testing Laboratory Mode</span>
                        </>
                      ) : orgType === 'pharmacy' ? (
                        <>
                          <Pill className="h-4 w-4 text-amber-400" />
                          <span className="text-amber-300">Medical Store / Pharmacy Mode</span>
                        </>
                      ) : (
                        <>
                          <Building2 className="h-4 w-4 text-teal-400" />
                          <span className="text-teal-300">Multispecialty Hospital Mode</span>
                        </>
                      )}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Calendar className="h-4 w-4" />
                      {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setShowSubscriptionDashboard(true)}
                    className="bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 border border-teal-500/40 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all backdrop-blur-sm flex items-center gap-2 shadow-sm"
                  >
                    <Sparkles className="h-4 w-4 text-teal-300" />
                    <span>Subscription & Billing</span>
                  </button>

                  {isAdminUser ? (
                    <label
                      className="bg-purple-500/20 text-purple-200 border border-purple-500/40 px-4 py-2.5 rounded-xl text-xs font-semibold backdrop-blur-sm flex items-center gap-2 shadow-sm"
                      title="Admin preview: switch the whole app between business types. Your saved account type does not change."
                    >
                      <Sparkles className="h-4 w-4 text-purple-300" />
                      <span>Admin view:</span>
                      <select
                        value={orgType}
                        onChange={e => setOrgType(e.target.value as 'hospital' | 'laboratory' | 'pharmacy')}
                        className="bg-transparent text-purple-100 font-bold focus:outline-none cursor-pointer"
                      >
                        <option className="text-slate-900" value="pharmacy">Pharmacy</option>
                        <option className="text-slate-900" value="laboratory">Laboratory</option>
                        <option className="text-slate-900" value="hospital">Hospital</option>
                      </select>
                    </label>
                  ) : (
                  <div
                    className="bg-purple-500/20 text-purple-200 border border-purple-500/40 px-4 py-2.5 rounded-xl text-xs font-semibold backdrop-blur-sm flex items-center gap-2 shadow-sm"
                    title="Your business type was set at registration. Contact support to change it."
                  >
                    <Sparkles className="h-4 w-4 text-purple-300" />
                    <span>Facility Type: {orgType === 'laboratory' ? 'Lab' : orgType === 'pharmacy' ? 'Pharmacy' : 'Hospital'}</span>
                  </div>
                  )}

                  <button
                    onClick={() => setShowImportWizard(true)}
                    className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all backdrop-blur-sm flex items-center gap-2 shadow-sm"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                    <span>Import Excel / CSV Data</span>
                  </button>

                  <button
                    onClick={() => setShowProfileModal(true)}
                    className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all backdrop-blur-sm flex items-center gap-2"
                  >
                    <UserCircle2 className="h-4 w-4 text-teal-400" />
                    <span>Edit Profile Details</span>
                  </button>
                </div>
              </div>
            </div>

            {/* DIRECT ACCESS TO MODULES */}
            <Simulator />
          </div>
        ) : (
          /* When signed out or explicitly previewing public website: Show Landing Page */
          <>
            <LandingPage />
            <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
              <Simulator />
            </div>
          </>
        )}
      </main>

      <Footer onOpenLegal={(tab) => setLegalModalTab(tab)} />

      {/* Profile Modal */}
      <ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />

      {/* Excel / CSV Onboarding Wizard */}
      <DataImportWizard
        isOpen={showImportWizard}
        onClose={() => setShowImportWizard(false)}
      />

      {/* Organization Type Selection / Onboarding Modal */}
      <OrgTypeSelectionModal
        isOpen={showOrgTypeModal}
        onClose={() => setShowOrgTypeModal(false)}
        isOnboarding={isSignedIn && !hasSelectedOrgType}
      />

      {/* Legal & Compliance Modal */}
      <LegalModal
        isOpen={legalModalTab !== null}
        initialTab={legalModalTab || 'privacy'}
        onClose={() => {
          setLegalModalTab(null);
          if (window.location.hash) {
            history.replaceState(null, '', window.location.pathname);
          }
        }}
      />

    </div>
  );
};

function App() {
  return (
    <AppStateProvider>
        <ProcurementProvider>
          <SubscriptionProvider>
            <BillingProvider>
              <PurchasesProvider>
              <AppContent />
              </PurchasesProvider>
            </BillingProvider>
          </SubscriptionProvider>
        </ProcurementProvider>
    </AppStateProvider>
  );
}

export default App;
