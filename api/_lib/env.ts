/**
 * Environment helpers for serverless functions.
 * Secrets are never given defaults: a missing secret must fail loudly.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Server misconfiguration: environment variable ${name} is not set.`);
  }
  return value;
}

/** True only on a real production deployment (Vercel sets VERCEL_ENV). */
export function isProduction(): boolean {
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
}

/**
 * Sandbox/mock payments are only allowed outside production AND when
 * Razorpay keys are not configured. They can never be enabled in production.
 */
export function isSandboxPaymentsAllowed(): boolean {
  if (isProduction()) return false;
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return !keyId || !keySecret || keyId.includes('your_') || keySecret.includes('your_');
}

/** Comma-separated list of admin emails, e.g. ADMIN_EMAILS=a@x.com,b@y.com */
export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}
