import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchPlanPrices, withLivePrices } from '../lib/planPrices';
import { useUser } from '@clerk/react';
import {
  UserSubscription,
  SubscriptionPlan,
  SubscriptionStatus,
  BillingFrequency
} from '../types/subscription';
import {
  DEFAULT_PLANS,
  fetchSubscriptionStatus,
  cacheSubscriptionStatus,
  readCachedSubscriptionStatus,
  verifyPaymentOnServer,
  cancelSubscriptionOnServer,
  extendTrialOnServer,
  registerBusinessTypeOnServer,
  evaluateSubscriptionStatus,
  calculateRemainingDays,
  getTrialWarningLevel
} from '../lib/subscriptionService';

interface SubscriptionContextType {
  subscription: UserSubscription | null;
  loading: boolean;
  plans: SubscriptionPlan[];
  remainingDays: number;
  warningLevel: 'none' | 'info' | 'warning' | 'critical' | 'expired';
  canAccessApp: boolean;
  isTrialActive: boolean;
  isTrialExpired: boolean;
  hasPaidAccess: boolean;
  isAdmin: boolean;
  refreshSubscription: () => Promise<void>;
  /** Confirms a payment with the server, which verifies it and activates the plan. */
  confirmPayment: (payment: { orderId: string; paymentId: string; signature?: string }) => Promise<UserSubscription>;
  extendTrial: (userId: string, days: number, reason: string) => Promise<UserSubscription>;
  cancelSubscription: (reason?: string) => Promise<UserSubscription>;
  /** Registers the business type once; the server refuses any later change. */
  registerBusinessType: (orgType: string) => Promise<UserSubscription>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isSignedIn, isLoaded } = useUser();
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [serverAllowsAccess, setServerAllowsAccess] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_PLANS);
  useEffect(() => {
    fetchPlanPrices().then(prices => setPlans(withLivePrices(DEFAULT_PLANS, prices)));
  }, []);

  // The server decides access (trial creation, expiry, admin). The browser only displays it.
  const loadUserSub = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn || !user) {
      setSubscription(null);
      setIsAdmin(false);
      setServerAllowsAccess(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result = await fetchSubscriptionStatus();
      cacheSubscriptionStatus(user.id, result);
      setSubscription(result.subscription);
      setIsAdmin(result.isAdmin);
      setServerAllowsAccess(result.canAccessApp);
    } catch (err) {
      console.error('Error loading subscription state:', err);
      // Internet down: keep working on the last confirmed plan for a few days. Admin rights are never kept offline.
      const cached = user ? readCachedSubscriptionStatus(user.id) : null;
      setSubscription(cached ? cached.subscription : null);
      setIsAdmin(false);
      setServerAllowsAccess(cached ? cached.canAccessApp : false);
    } finally {
      setLoading(false);
    }
  }, [user, isSignedIn, isLoaded]);

  useEffect(() => {
    loadUserSub();
  }, [loadUserSub]);

  // Periodic status refresh (every 10 minutes)
  useEffect(() => {
    const timer = setInterval(() => {
      if (subscription) {
        const evaluated = evaluateSubscriptionStatus(subscription);
        if (evaluated !== subscription.status) {
          setSubscription(prev => prev ? { ...prev, status: evaluated } : null);
        }
      }
    }, 10 * 60 * 1000);

    return () => clearInterval(timer);
  }, [subscription]);

  const remainingDays = subscription ? calculateRemainingDays(subscription.trialExpiryDate) : 0;
  const rawWarning = subscription ? getTrialWarningLevel(remainingDays, subscription.status) : null;
  const warningLevel: 'none' | 'info' | 'warning' | 'critical' | 'expired' =
    rawWarning === 'expired'
      ? 'expired'
      : rawWarning === '1day'
      ? 'critical'
      : rawWarning === '3days'
      ? 'warning'
      : rawWarning === '7days'
      ? 'info'
      : 'none';

  const isPaidActive = subscription?.status === 'active';
  const isTrialValid = subscription?.status === 'trialing' && remainingDays > 0;
  const isExpired = subscription?.status === 'trial_expired' || (subscription?.status === 'trialing' && remainingDays === 0);

  // Access is granted by the server response; the client clock can only revoke it
  // (so an expiry shows immediately), never extend it.
  const canAccessApp = serverAllowsAccess && (isAdmin || isPaidActive || isTrialValid);

  const confirmPayment: SubscriptionContextType['confirmPayment'] = async (payment) => {
    const updated = await verifyPaymentOnServer(payment);
    setSubscription(updated);
    setServerAllowsAccess(true);
    return updated;
  };

  const handleExtendTrial = async (userId: string, days: number, reason: string): Promise<UserSubscription> => {
    const updated = await extendTrialOnServer(userId, days, reason);
    if (subscription && updated.userId === subscription.userId) setSubscription(updated);
    return updated;
  };

  const handleCancelSubscription = async (reason?: string): Promise<UserSubscription> => {
    const updated = await cancelSubscriptionOnServer(reason);
    setSubscription(updated);
    return updated;
  };

  const handleRegisterBusinessType = async (orgType: string): Promise<UserSubscription> => {
    const updated = await registerBusinessTypeOnServer(orgType);
    setSubscription(updated);
    return updated;
  };

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        loading,
        plans,
        remainingDays,
        warningLevel,
        canAccessApp,
        isTrialActive: isTrialValid,
        isTrialExpired: isExpired && !isPaidActive,
        hasPaidAccess: isPaidActive,
        isAdmin,
        refreshSubscription: loadUserSub,
        confirmPayment,
        extendTrial: handleExtendTrial,
        cancelSubscription: handleCancelSubscription,
        registerBusinessType: handleRegisterBusinessType
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = (): SubscriptionContextType => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};
