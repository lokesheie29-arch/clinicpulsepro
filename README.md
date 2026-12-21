# ClinicPulse Pro

Multi-tenant ERP for clinics, hospitals, laboratories and pharmacies: OPD, lab, pharmacy inventory, GST billing, procurement and subscriptions.

**Stack:** React 18 + Vite + TypeScript + Tailwind · Clerk (auth) · Supabase (Postgres + RLS) · Razorpay (payments) · Vercel (hosting + serverless `api/`).

## Local development

```bash
npm install
cp .env.example .env     # fill in values
npm run dev              # frontend
npm test                 # unit tests (signatures, pricing, webhooks, GST)
npm run build            # typecheck + production build
```

## Security model

- **Identity:** Clerk. The browser sends its session token to `/api/*` (verified server-side with `CLERK_SECRET_KEY`) and to Supabase (third-party auth).
- **Data isolation:** Row Level Security on every table; each row belongs to a Clerk user (`user_id` / `owner_id` = JWT `sub`). See `supabase/migrations/20261221_security_rls.sql`.
- **Subscriptions:** the trial, expiry, payment activation and admin extensions are decided on the server. The browser cannot write to `subscriptions`.
- **Payments:** prices are set server-side; orders are recorded in `subscription_orders`; activation requires a valid Razorpay signature (checkout) or webhook signature. No default secrets, no unsigned path, and sandbox mode is impossible in production.
- **Gateway secrets:** write-only. Saved through `/api/payments/config`, encrypted with `CONFIG_ENCRYPTION_KEY`, stored in `organization_payment_secrets` (no client access), never returned to the browser.
- **Admin:** `ADMIN_EMAILS` (server env), matched against the verified primary email.

## One-time setup

1. Clerk Dashboard → Integrations → **Supabase** → activate.
2. Supabase → Authentication → Third-Party Auth → add **Clerk**.
3. Run `supabase/migrations/*.sql` in filename order (core tables, then RLS, then payment secrets).
4. Set all variables from `.env.example` in Vercel (Production + Preview).
5. In Razorpay, point webhooks to `/api/subscription/webhook` and `/api/payment-webhook`, using the same secret as `RAZORPAY_WEBHOOK_SECRET`.
