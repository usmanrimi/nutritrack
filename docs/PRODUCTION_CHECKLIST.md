# Production Readiness Checklist

Do **not** open Nutri-Track to real mothers, children, or clinics until every item below is complete and signed off:

## Clinical & Content
- [ ] Qualified paediatrician / nutritionist approves and signs off on `screening_rule_versions` (WHO 2006 child growth standards + dietary-risk rules).
- [ ] Activate approved rule version via an account with `is_clinical_reviewer = true`.
- [ ] Professionally review all English and Hausa nutrition articles and upload studio voice recordings to `nutrition-audio`.
- [ ] Verify exact NAFDAC registration number, pack weight, and label ingredient list for Goldfield Multi-Nutrient Cereal Mix.

## Security & NDPA Compliance
- [ ] Complete independent legal review under the Nigeria Data Protection Act (NDPA), including child-data consent text and retention/deletion policy.
- [ ] Create a **clean** production Supabase project (zero staging/demo accounts).
- [ ] Enable MFA for all Super Administrators and Clinical Reviewers.
- [ ] Configure custom SMTP, password complexity, and Supabase Auth rate limits.
- [ ] Enable automated daily database backups / Point-in-Time Recovery (PITR).
- [ ] Run a penetration / RLS audit before public launch.

## External Integrations (Optional / Phased)
- [ ] Connect licensed USSD aggregator and configure `USSD_WEBHOOK_SECRET` before advertising USSD.
- [ ] Connect SMS provider before enabling Phone OTP or SMS reminders.
- [ ] Connect payment provider (e.g. Paystack/Flutterwave) before enabling online checkout.
