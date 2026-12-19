/**
 * External Integration Interfaces & Configuration Status
 *
 * Nutri-Track NEVER pretends an external integration is live until real
 * provider credentials are configured and tested on the server.
 */

export interface IntegrationDescriptor {
  id: 'database' | 'auth' | 'storage' | 'ussd' | 'sms' | 'email' | 'whatsapp' | 'payments'
  name: string
  status: 'Connected' | 'Not Configured' | 'Default Auth Only'
  detail: string
}

export const INTEGRATION_STATUS_LIST: IntegrationDescriptor[] = [
  {
    id: 'database',
    name: 'Supabase PostgreSQL',
    status: 'Connected',
    detail: 'Live relational schema with Row Level Security in eu-west-1.',
  },
  {
    id: 'auth',
    name: 'Supabase Authentication',
    status: 'Connected',
    detail: 'Email/password registration, login, session persistence and password reset.',
  },
  {
    id: 'storage',
    name: 'Supabase Storage',
    status: 'Connected',
    detail: 'Private bucket for child photos; public-read buckets for approved audio and product media.',
  },
  {
    id: 'email',
    name: 'Transactional Email (Custom SMTP)',
    status: 'Default Auth Only',
    detail: 'Supabase Auth emails are active. Configure a custom SMTP provider (e.g. Resend/Postmark) for production volume and notifications.',
  },
  {
    id: 'ussd',
    name: 'USSD Gateway (Feature Phones)',
    status: 'Not Configured',
    detail: 'Requires a licensed Nigerian aggregator (e.g. Africa’s Talking / Termii), shortcode and server webhook secret. Edge Function scaffold is ready at supabase/functions/ussd-webhook.',
  },
  {
    id: 'sms',
    name: 'SMS & Phone OTP',
    status: 'Not Configured',
    detail: 'Phone OTP and SMS reminders remain disabled until an SMS provider is configured and tested.',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Business API',
    status: 'Not Configured',
    detail: 'Requires Meta-approved WhatsApp Business API credentials.',
  },
  {
    id: 'payments',
    name: 'Online Payment Provider',
    status: 'Not Configured',
    detail: 'Online payments are disabled. Connect Paystack or Flutterwave once pricing and legal terms are finalised.',
  },
]
