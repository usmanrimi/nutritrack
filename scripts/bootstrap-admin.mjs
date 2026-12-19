/**
 * One-time Production Super Administrator Bootstrap Script
 *
 * Promotes an existing registered user account to super_admin in a clean
 * production deployment. Requires SUPABASE_SERVICE_ROLE_KEY.
 *
 * Usage:
 *   ADMIN_EMAIL=owner@yourdomain.org SUPABASE_SERVICE_ROLE_KEY=... node scripts/bootstrap-admin.mjs
 */
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const adminEmail = process.env.ADMIN_EMAIL

if (!url || !serviceKey || !adminEmail) {
  console.error('Missing VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or ADMIN_EMAIL.')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function main() {
  const { data: list, error } = await supabase.auth.admin.listUsers()
  if (error) throw error
  const user = list.users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase())
  if (!user) {
    console.error(`No user found with email ${adminEmail}. Register the account first.`)
    process.exit(1)
  }
  const { error: upErr } = await supabase
    .from('user_profiles')
    .update({ role: 'super_admin', status: 'active' })
    .eq('id', user.id)
  if (upErr) throw upErr
  console.log(`Promoted ${adminEmail} (${user.id}) to super_admin.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
