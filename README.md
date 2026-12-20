# Nutri-Track — Production Application

**Organisation:** Goldfield Integrated Farms, Kano, Nigeria  
**Tagline:** Know Early. Nourish Better.  
**Stack:** React 19 · TypeScript · Tailwind CSS v4 · Vite · Recharts · Supabase (PostgreSQL, Auth, Storage, RLS) · Vercel · Installable PWA

---

## Architecture Overview

Nutri-Track is a **single unified web application**. Users visit one address (`/`), sign in with real Supabase Authentication, and are routed to the workspace matching their database-assigned role:

| Role | Route | Navigation |
| --- | --- | --- |
| Mother / Caregiver | `/app` | Home, My Children, Growth, Nutrition, More |
| Health Worker | `/health-worker` | Overview, Children, Screening, Follow-ups, Referrals |
| Clinic / NGO Administrator | `/organisation` | Overview, Programmes, Team, Enrolled Children, Reports |
| Super Administrator | `/admin` | Overview, Users, Organisations, Clinical Rules, Content, Product, Audit & System |

### Clinical & Safety Guarantees

- **No invented clinical logic:** `src/services/screeningEngine.ts` does not fabricate WHO z-score thresholds or diagnose iron, vitamin A, or zinc deficiencies.
- **No active rules yet:** Because no clinical rule version has been approved and activated yet, submitted screenings save all measurements and answers and display:
  > *"Your information has been recorded. Clinical screening is not yet available for this assessment. Please consult a qualified health professional."*
- **Immutable history:** Database triggers block `UPDATE` and `DELETE` on `screening_sessions`, `screening_answers`, `screening_outcomes`, and `audit_logs`.
- **Rule approval lock:** A database trigger ensures only accounts with `is_clinical_reviewer = true` can transition a `screening_rule_versions` row to `approved` or `active`.
- **No `localStorage` for child health data:** Offline field measurement drafting uses IndexedDB (`src/services/offlineDrafts.ts`), marks drafts clearly as unsynchronised, detects duplicate conflicts on sync, and clears all drafts on logout.

---

## Quick Start (Local Development)

1. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run automated unit, database, auth, and RLS security tests:
   ```bash
   npx vitest run
   ```
5. Build for production:
   ```bash
   npm run build
   ```

---

## Staging / Development Login Accounts

> **SECURITY WARNING:** These accounts are for **development and staging environments only**. Never create or enable them in production, and never reuse these temporary passwords for real users.

| Role | Email | Temporary Staging Password |
| --- | --- | --- |
| Caregiver | `caregiver.demo@nutritrack.test` | `NtCare!2027Demo` |
| Health Worker | `healthworker.demo@nutritrack.test` | `NtHealth!2027Demo` |
| Clinic / NGO Administrator | `clinic.admin@nutritrack.test` | `NtClinic!2027Demo` |
| Super Administrator | `superadmin.demo@nutritrack.test` | `NtAdmin!2027Demo` |

To seed these accounts in a fresh staging Supabase project:
```bash
ALLOW_DEMO_SEED=true VITE_APP_ENV=staging SUPABASE_SERVICE_ROLE_KEY=your_key node scripts/seed-staging.mjs
```

To bootstrap the **first real Super Administrator** in a clean production deployment:
```bash
ADMIN_EMAIL=owner@yourdomain.org SUPABASE_SERVICE_ROLE_KEY=your_key node scripts/bootstrap-admin.mjs
```

---

## AI FAQ Chatbot (`/api/chat`)

Nutri-Track includes a bilingual (English & Hausa) FAQ chatbot widget (`src/components/FaqChatWidget.tsx`) backed by a server-only Vercel function (`api/chat.ts`) using the official **`@google/genai`** SDK and **`gemini-3.8-flash`** (with automatic fallback across current Gemini Flash text models).

### Key Safety & Security Design
- **Server-only API key:** `api/chat.ts` reads `process.env.GEMINI_API_KEY` exclusively on the server. Never prefix it with `VITE_` or `NEXT_PUBLIC_`, and never commit it to Git.
- **Grounded system instruction:** Answers only verified Nutri-Track and Goldfield Integrated Farms FAQs, refuses to invent prices, opening hours, or policies, and reminds users that Nutri-Track is not a medical diagnosis tool.
- **Request validation & rate limiting:** Enforces `POST` only, non-empty messages up to `600` characters, bounded history (up to `8` turns), per-IP rate limiting, and safe provider error responses.

### Local Setup
1. Generate a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Add it to your gitignored `.env.local`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. Run `npm run dev` — Vite's dev middleware serves `POST /api/chat` locally using `api/chat.ts`.

### Vercel Deployment Setup
1. In your Vercel Project (**Settings → Environment Variables**), add:
   - **Key:** `GEMINI_API_KEY`
   - **Value:** your Gemini API key (mark as **Sensitive** / **Encrypted**)
   - **Environments:** Production, Preview, Development
   *(Or via CLI: `npx vercel env add GEMINI_API_KEY production`)*
2. Redeploy (`npx vercel deploy --prod` or push to `main` on GitHub).

---

## Documentation

- [Deployment & Environment Guide](docs/DEPLOYMENT.md)
- [Production Readiness Checklist](docs/PRODUCTION_CHECKLIST.md)
- [Database Migration](supabase/migrations/20261217000001_initial_schema.sql)
- [USSD Edge Function Scaffold](supabase/functions/ussd-webhook/index.ts)
