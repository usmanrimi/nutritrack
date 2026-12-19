# Deployment & Maintenance Guide

## 1. Environments

Maintain three separate environments with **separate Supabase projects**:

1. **Development** — local `.env.local` connected to dev Supabase project.
2. **Staging** — connected to `nutri-track` staging project (`nxnytgemlwhltioiqbfp`, `eu-west-1`) with fictional test records only.
3. **Production** — brand-new clean Supabase project. **Never** run `scripts/seed-staging.mjs` against production.

## 2. Supabase Setup

1. Apply all migrations in `supabase/migrations/` in chronological order.
2. Verify Row Level Security (RLS) advisors in Supabase Dashboard (`Database → Advisors`).
3. Configure custom SMTP under `Authentication → SMTP Settings` for reliable password reset and verification emails.
4. Enable MFA (TOTP) enforcement for Super Administrator and Clinical Reviewer accounts.
5. Configure Point-in-Time Recovery / automated daily backups (Supabase Pro recommended before live patient data).
6. Do not expose `SUPABASE_SERVICE_ROLE_KEY` to the browser or any `VITE_` variable.

## 3. Vercel Deployment

Set the following environment variables in Vercel:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_APP_ENV` (`staging` or `production`)

`vercel.json` configures SPA rewrites, `/api/health`, and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

## 4. Health Check & Monitoring

- Endpoint: `GET /api/health` returns `{ "status": "ok", "service": "nutri-track-web", "timestamp": "..." }`.
- Enable Vercel Web Analytics / Log Drains and connect an error tracker (e.g. Sentry) prior to live launch.

## 5. Temporary Email Confirmation Toggle (Staging / Onboarding)

During early testing/onboarding, if you want newly registered caregivers to enter `/app` immediately without clicking an email confirmation link:

1. Open [Supabase Auth Providers](https://supabase.com/dashboard/project/nxnytgemlwhltioiqbfp/auth/providers).
2. Expand **Email**.
3. Toggle **Confirm email** to **OFF** and click **Save**.

The frontend (`AuthContext.tsx`) automatically detects the returned authenticated session, loads the user profile, and routes directly into `/app`. Password strength, password reset, RLS, and server-side role assignment remain fully active.

> **Security note:** Re-enable **Confirm email** before opening the production system to the general public so newly registered email addresses are verified.

## 6. Rollback

- **Frontend:** Use Vercel Dashboard → Deployments → Promote Previous Deployment to Production.
- **Database:** Keep migrations forward-only where possible; for breaking changes, restore from the latest scheduled Supabase backup or apply a tested compensating migration.
