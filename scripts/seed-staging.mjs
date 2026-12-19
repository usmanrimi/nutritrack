/**
 * Nutri-Track Staging Account Seeding Script
 *
 * SECURITY GUARD:
 * - Refuses to run unless ALLOW_DEMO_SEED=true
 * - Refuses to run if VITE_APP_ENV === 'production' or NODE_ENV === 'production'
 * - Uses SUPABASE_SERVICE_ROLE_KEY strictly on the server/CLI (never in browser)
 *
 * Usage:
 *   ALLOW_DEMO_SEED=true SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-staging.mjs
 */
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const allowSeed = process.env.ALLOW_DEMO_SEED === 'true'
const appEnv = (process.env.VITE_APP_ENV || process.env.NODE_ENV || 'development').toLowerCase()

if (!allowSeed) {
  console.error('Refusing to seed: set ALLOW_DEMO_SEED=true explicitly for development/staging.')
  process.exit(1)
}
if (appEnv === 'production') {
  console.error('Refusing to seed staging demo accounts into a production environment.')
  process.exit(1)
}
if (!url || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const ACCOUNTS = [
  {
    email: 'caregiver.demo@nutritrack.test',
    password: process.env.DEMO_CAREGIVER_PASSWORD || 'NtCare!2027Demo',
    fullName: 'Zainab Abdullahi',
    phone: '08030001101',
    role: 'caregiver',
  },
  {
    email: 'healthworker.demo@nutritrack.test',
    password: process.env.DEMO_HW_PASSWORD || 'NtHealth!2027Demo',
    fullName: 'Hauwa Sani',
    phone: '08030002201',
    role: 'health_worker',
  },
  {
    email: 'clinic.admin@nutritrack.test',
    password: process.env.DEMO_CLINIC_PASSWORD || 'NtClinic!2027Demo',
    fullName: 'Ibrahim Bello',
    phone: '08030003301',
    role: 'organisation_admin',
  },
  {
    email: 'superadmin.demo@nutritrack.test',
    password: process.env.DEMO_ADMIN_PASSWORD || 'NtAdmin!2027Demo',
    fullName: 'Bilkisu Mustapha',
    phone: '08164734497',
    role: 'super_admin',
  },
]

async function main() {
  const { data: existingList } = await supabase.auth.admin.listUsers()
  for (const acct of ACCOUNTS) {
    let user = existingList?.users?.find((u) => u.email === acct.email)
    if (!user) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: acct.email,
        password: acct.password,
        email_confirm: true,
        user_metadata: { full_name: acct.fullName, phone: acct.phone, language_preference: 'en' },
      })
      if (error) throw error
      user = data.user
      console.log(`Created auth user: ${acct.email}`)
    } else {
      console.log(`Auth user already exists: ${acct.email}`)
    }
    const { error: upErr } = await supabase
      .from('user_profiles')
      .update({ role: acct.role, is_demo: true, full_name: acct.fullName, phone: acct.phone })
      .eq('id', user.id)
    if (upErr) throw upErr
    console.log(`Assigned role ${acct.role} to ${acct.email}`)
  }
  console.log('Staging account seeding complete.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
