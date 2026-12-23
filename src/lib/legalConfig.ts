/**
 * Business details shown in the Privacy Policy, Terms, Refund Policy and Contact tabs.
 * Fill these in once (the values in [square brackets] are placeholders) and every legal
 * page updates. Have a lawyer read the final text before you take paid customers.
 */
export const LEGAL = {
  /** Registered name of the business, as on the GST / MCA / Udyam certificate. */
  entityName: '[Registered business name - to be added]',
  tradeName: 'ClinicPulse Pro',
  address: 'No.29, Kamarajar Street, Pallavan Nagar, TNHB, Kancheepuram, Tamil Nadu - 631501, India',
  supportEmail: 'lokesheie29@gmail.com',
  supportPhone: '+91 7200124136',
  supportHours: '[Mon-Sat, 10 AM - 6 PM IST - to be confirmed]',
  grievanceOfficerName: '[Grievance Officer name - to be added]',
  grievanceOfficerEmail: 'lokesheie29@gmail.com',
  /** Courts that handle disputes. */
  jurisdictionCity: '[City - to be added]',
  /** Days we keep a cancelled client's data so they can export it, before deleting it. */
  dataRetentionDaysAfterCancel: 30,
  /** Days within which a first-time paid purchase can be cancelled for a refund. */
  refundWindowDays: 7,
  /** Working days to return a refund to the original payment method. */
  refundProcessingDays: 10,
  lastUpdated: '24 December 2026',
  /** Where the database (patient and billing data) is hosted. */
  dataRegion: 'Tokyo, Japan (Supabase, ap-northeast-1)'
} as const;

/** True while a value is still a [placeholder]. */
export const isPlaceholder = (v: string) => /\[.*\]/.test(v);

/** The placeholders still left to fill in, so the owner can see what is pending. */
export const pendingLegalFields = (): string[] =>
  Object.entries(LEGAL)
    .filter(([, v]) => typeof v === 'string' && isPlaceholder(v))
    .map(([k]) => k);
