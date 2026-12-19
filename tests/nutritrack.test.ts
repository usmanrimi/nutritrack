/**
 * Nutri-Track Automated Unit, Integration & RLS Security Tests
 * Runs against the real connected staging Supabase project.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { evaluateScreening, MANDATORY_DISCLAIMER, NO_ACTIVE_RULES_MESSAGE } from '../src/services/screeningEngine'

dotenv.config({ path: '.env.local' })

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!

function freshClient() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

describe('1. Clinical Screening Engine (Unit)', () => {
  it('returns pending_clinical_rules and exact required message when no active rule version exists', () => {
    const res = evaluateScreening({
      ageMonths: 14,
      sex: 'female',
      weightKg: 8.0,
      heightCm: 72.8,
      answers: { appetite: 'reduced' },
      activeRuleVersion: null,
    })
    expect(res.category).toBe('pending_clinical_rules')
    expect(res.explanation).toBe(NO_ACTIVE_RULES_MESSAGE)
    expect(res.disclaimer).toBe(MANDATORY_DISCLAIMER)
    expect(res.ruleVersionId).toBeNull()
  })

  it('never executes draft or clinical_review rules', () => {
    const res = evaluateScreening({
      ageMonths: 14,
      sex: 'female',
      weightKg: 8.0,
      heightCm: 72.8,
      answers: {},
      activeRuleVersion: {
        id: 'test',
        rule_set_id: 'rs',
        version_number: '1.0',
        reference_source: 'WHO',
        status: 'clinical_review',
        change_summary: 'draft',
        rules_payload: { red_flags: [] },
        reviewer_id: null,
        approval_date: null,
        effective_date: null,
        created_at: new Date().toISOString(),
      },
    })
    expect(res.category).toBe('pending_clinical_rules')
  })
})

describe('2. Anonymous & RLS Security (Live Supabase)', () => {
  it('blocks anonymous users from reading children and child_measurements', async () => {
    const anon = freshClient()
    const { data: kids } = await anon.from('children').select('*')
    expect(kids ?? []).toHaveLength(0)

    const { data: meas } = await anon.from('child_measurements').select('*')
    expect(meas ?? []).toHaveLength(0)
  })

  it('rejects anonymous calls to register_caregiver_child RPC', async () => {
    const anon = freshClient()
    const { error } = await anon.rpc('register_caregiver_child', {
      p_first_name: 'AnonTest',
      p_last_name: '',
      p_dob: '2025-01-01',
      p_sex: 'female',
      p_location: 'Kano',
      p_relationship: 'mother',
      p_consent_granted: true,
    })
    expect(error).toBeTruthy()
  })

  it('rejects invalid login credentials', async () => {
    const client = freshClient()
    const { error } = await client.auth.signInWithPassword({
      email: 'caregiver.demo@nutritrack.test',
      password: 'WrongPassword123!',
    })
    expect(error).toBeTruthy()
  })
})

describe('3. Caregiver Auth, Persistence & Isolation (Live Supabase)', () => {
  const cg = freshClient()
  let userId = ''
  let createdChildId: string | null = null

  beforeAll(async () => {
    const { data, error } = await cg.auth.signInWithPassword({
      email: 'caregiver.demo@nutritrack.test',
      password: process.env.DEMO_CAREGIVER_PASSWORD || 'NtCare!2027Demo',
    })
    expect(error).toBeNull()
    userId = data.user!.id
  })

  afterAll(async () => {
    if (createdChildId) {
      await cg.from('children').update({ is_archived: true }).eq('id', createdChildId)
    }
    await cg.auth.signOut()
  })

  it('reads own profile with role caregiver and cannot read another caregiver child (Halima)', async () => {
    const { data: prof } = await cg.from('user_profiles').select('role, status').eq('id', userId).single()
    expect(prof?.role).toBe('caregiver')

    const { data: kids } = await cg.from('children').select('first_name, public_code')
    const names = (kids ?? []).map((k) => k.first_name)
    expect(names).toContain('Amina')
    expect(names).not.toContain('Halima')
  })

  it('blocks privilege escalation attempt on user_profiles', async () => {
    const { error } = await cg.from('user_profiles').update({ role: 'super_admin' }).eq('id', userId)
    expect(error).toBeTruthy()
  })

  it('blocks caregiver from calling institutional anonymised report RPC', async () => {
    const { error } = await cg.rpc('get_org_anonymised_report')
    expect(error).toBeTruthy()
  })

  it('creates a child via RPC and persists measurement across re-login', async () => {
    const uniqueName = `TestChild_${Date.now().toString().slice(-4)}`
    const { data: cid, error } = await cg.rpc('register_caregiver_child', {
      p_first_name: uniqueName,
      p_last_name: '',
      p_dob: '2025-06-01',
      p_sex: 'male',
      p_location: 'Kano',
      p_relationship: 'mother',
      p_consent_granted: true,
    })
    expect(error).toBeNull()
    createdChildId = cid as string

    const { error: mErr } = await cg.from('child_measurements').insert({
      child_id: createdChildId,
      measurement_date: '2026-12-16',
      weight_kg: 9.2,
      height_cm: 76.5,
      recorded_by: userId,
    })
    expect(mErr).toBeNull()

    // Re-authenticate with a fresh client to prove true DB persistence
    const cg2 = freshClient()
    await cg2.auth.signInWithPassword({
      email: 'caregiver.demo@nutritrack.test',
      password: process.env.DEMO_CAREGIVER_PASSWORD || 'NtCare!2027Demo',
    })
    const { data: fetched } = await cg2.from('child_measurements').select('weight_kg').eq('child_id', createdChildId)
    expect(fetched?.length).toBe(1)
    expect(Number(fetched?.[0].weight_kg)).toBe(9.2)
    await cg2.auth.signOut()
  })
})

describe('4. Health Worker, Org Admin & Super Admin Roles (Live Supabase)', () => {
  it('health worker sees only assigned caseload (Amina & Halima, NOT Yusuf)', async () => {
    const hw = freshClient()
    const { error } = await hw.auth.signInWithPassword({
      email: 'healthworker.demo@nutritrack.test',
      password: process.env.DEMO_HW_PASSWORD || 'NtHealth!2027Demo',
    })
    expect(error).toBeNull()
    const { data: kids } = await hw.from('children').select('first_name')
    const names = (kids ?? []).map((k) => k.first_name)
    expect(names).toContain('Amina')
    expect(names).toContain('Halima')
    expect(names).not.toContain('Yusuf')
    await hw.auth.signOut()
  })

  it('org admin receives anonymised report with NO child first_name column', async () => {
    const org = freshClient()
    const { error } = await org.auth.signInWithPassword({
      email: 'clinic.admin@nutritrack.test',
      password: process.env.DEMO_CLINIC_PASSWORD || 'NtClinic!2027Demo',
    })
    expect(error).toBeNull()
    const { data: directKids } = await org.from('children').select('*')
    expect(directKids ?? []).toHaveLength(0)

    const { data: report, error: rErr } = await org.rpc('get_org_anonymised_report')
    expect(rErr).toBeNull()
    expect((report ?? []).length).toBeGreaterThanOrEqual(2)
    expect((report as Record<string, unknown>[])[0]).not.toHaveProperty('first_name')
    await org.auth.signOut()
  })

  it('super admin cannot approve clinical rule without is_clinical_reviewer flag', async () => {
    const admin = freshClient()
    const { error } = await admin.auth.signInWithPassword({
      email: 'superadmin.demo@nutritrack.test',
      password: process.env.DEMO_ADMIN_PASSWORD || 'NtAdmin!2027Demo',
    })
    expect(error).toBeNull()
    const { data: rules } = await admin.from('screening_rule_versions').select('id').limit(1)
    expect(rules?.length).toBeGreaterThan(0)
    const { error: uErr } = await admin
      .from('screening_rule_versions')
      .update({ status: 'approved' })
      .eq('id', rules![0].id)
    expect(uErr).toBeTruthy()
    await admin.auth.signOut()
  })
})
