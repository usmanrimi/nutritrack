import { supabase } from '../lib/supabase'
import type {
  AnonymisedReportRow,
  AuditLogRecord,
  ChildRecord,
  ChildSex,
  ContentStatus,
  Facility,
  FollowUpRecord,
  FollowUpStatus,
  MealSuggestion,
  MeasurementRecord,
  NotificationRecord,
  NutritionArticle,
  Organisation,
  ProductEnquiry,
  ProductRecord,
  ProgrammeRecord,
  ReferralRecord,
  ReferralStatus,
  ReminderCategory,
  ReminderRecord,
  ReminderStatus,
  RuleStatus,
  ScreeningOutcome,
  ScreeningQuestion,
  ScreeningRuleVersion,
  ScreeningSession,
  UserInvitation,
  UserProfile,
  UserRole,
} from '../types/db'
import { evaluateScreening } from './screeningEngine'
import { ageInMonths } from '../lib/validation'

function friendlyError(err: { message?: string; code?: string } | null, fallback: string): Error {
  if (!err) return new Error(fallback)
  if (err.code === '23505') return new Error('A duplicate record already exists.')
  if (err.code === '42501') return new Error(err.message || 'You do not have permission to perform this action.')
  if (err.code === '23514') return new Error('One or more values are outside the allowed range.')
  return new Error(err.message || fallback)
}

export async function writeAuditLog(
  actorId: string,
  actorRole: UserRole,
  action: string,
  entityType: string,
  entityId?: string | null,
  details: Record<string, unknown> = {}
) {
  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    actor_role: actorRole,
    action,
    entity_type: entityType,
    entity_id: entityId ?? null,
    details,
  })
}

// ---------------- CHILDREN ----------------
export async function fetchChildren(): Promise<ChildRecord[]> {
  const { data, error } = await supabase
    .from('children')
    .select('*')
    .eq('is_archived', false)
    .order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load children.')
  return (data ?? []) as ChildRecord[]
}

export async function checkDuplicateChild(firstName: string, dob: string): Promise<ChildRecord[]> {
  const { data, error } = await supabase
    .from('children')
    .select('*')
    .ilike('first_name', firstName.trim())
    .eq('date_of_birth', dob)
  if (error) throw friendlyError(error, 'Duplicate check failed.')
  return (data ?? []) as ChildRecord[]
}

export async function registerCaregiverChild(input: {
  firstName: string
  lastName?: string
  dateOfBirth: string
  sex: ChildSex
  location?: string
  relationship?: string
  consentGranted: boolean
}): Promise<string> {
  const { data, error } = await supabase.rpc('register_caregiver_child', {
    p_first_name: input.firstName,
    p_last_name: input.lastName ?? '',
    p_dob: input.dateOfBirth,
    p_sex: input.sex,
    p_location: input.location ?? '',
    p_relationship: input.relationship ?? 'mother',
    p_consent_granted: input.consentGranted,
  })
  if (error) throw friendlyError(error, 'Could not register child.')
  return data as string
}

export async function registerFieldChild(input: {
  caregiverName: string
  caregiverPhone?: string
  firstName: string
  dateOfBirth: string
  sex: ChildSex
  location?: string
  consentGranted: boolean
}): Promise<string> {
  const { data, error } = await supabase.rpc('register_field_child', {
    p_caregiver_name: input.caregiverName,
    p_caregiver_phone: input.caregiverPhone ?? '',
    p_first_name: input.firstName,
    p_dob: input.dateOfBirth,
    p_sex: input.sex,
    p_location: input.location ?? '',
    p_consent_granted: input.consentGranted,
  })
  if (error) throw friendlyError(error, 'Could not register child in field.')
  return data as string
}

export async function updateChild(
  id: string,
  patch: Partial<Pick<ChildRecord, 'first_name' | 'last_name' | 'location' | 'notes' | 'sex' | 'photo_path'>>
) {
  const { error } = await supabase.from('children').update(patch).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update child profile.')
}

export async function uploadChildPhoto(childId: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${childId}/profile.${ext}`
  const { error } = await supabase.storage
    .from('child-photos')
    .upload(path, file, { upsert: true, contentType: file.type })
  if (error) throw friendlyError(error, 'Could not upload photo.')
  await updateChild(childId, { photo_path: path })
  return path
}

export async function getChildPhotoSignedUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('child-photos').createSignedUrl(path, 3600)
  if (error) return null
  return data.signedUrl
}

// ---------------- MEASUREMENTS ----------------
export async function fetchMeasurements(childId?: string): Promise<MeasurementRecord[]> {
  let q = supabase.from('child_measurements').select('*').order('measurement_date', { ascending: true })
  if (childId) q = q.eq('child_id', childId)
  const { data, error } = await q
  if (error) throw friendlyError(error, 'Failed to load measurements.')
  return (data ?? []) as MeasurementRecord[]
}

export async function addMeasurement(input: {
  childId: string
  measurementDate: string
  weightKg: number
  heightCm: number
  muacCm?: number | null
  context?: string
  notes?: string
  recordedBy: string
  clientDraftId?: string
}): Promise<MeasurementRecord> {
  const { data, error } = await supabase
    .from('child_measurements')
    .insert({
      child_id: input.childId,
      measurement_date: input.measurementDate,
      weight_kg: input.weightKg,
      height_cm: input.heightCm,
      muac_cm: input.muacCm ?? null,
      measurement_context: input.context ?? 'routine',
      notes: input.notes ?? null,
      recorded_by: input.recordedBy,
      client_draft_id: input.clientDraftId ?? null,
    })
    .select()
    .single()
  if (error) throw friendlyError(error, 'Could not save measurement.')
  return data as MeasurementRecord
}

export async function updateMeasurement(
  id: string,
  patch: { weight_kg?: number; height_cm?: number; notes?: string | null },
  actorId: string,
  actorRole: UserRole
) {
  const { error } = await supabase.from('child_measurements').update(patch).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update measurement.')
  await writeAuditLog(actorId, actorRole, 'update_measurement', 'child_measurement', id, patch)
}

// ---------------- SCREENING ----------------
export async function fetchScreeningQuestions(): Promise<ScreeningQuestion[]> {
  const { data, error } = await supabase
    .from('screening_questions')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
  if (error) throw friendlyError(error, 'Failed to load screening questions.')
  return (data ?? []) as ScreeningQuestion[]
}

export async function fetchActiveRuleVersion(): Promise<ScreeningRuleVersion | null> {
  const { data, error } = await supabase
    .from('screening_rule_versions')
    .select('*')
    .eq('status', 'active')
    .order('effective_date', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return null
  return (data as ScreeningRuleVersion | null) ?? null
}

export async function fetchScreeningSessions(childId?: string): Promise<ScreeningSession[]> {
  let q = supabase
    .from('screening_sessions')
    .select('*, outcome:screening_outcomes(*)')
    .order('conducted_at', { ascending: false })
  if (childId) q = q.eq('child_id', childId)
  const { data, error } = await q
  if (error) throw friendlyError(error, 'Failed to load screening history.')
  return ((data ?? []) as (ScreeningSession & { outcome?: ScreeningOutcome | ScreeningOutcome[] })[]).map((row) => ({
    ...row,
    outcome: Array.isArray(row.outcome) ? row.outcome[0] ?? null : row.outcome ?? null,
  }))
}

export async function submitScreeningSession(input: {
  child: ChildRecord
  measurementDate: string
  weightKg: number
  heightCm: number
  answers: { questionId: string; code: string; value: string; detail?: string }[]
  caregiverNotes?: string
  professionalNotes?: string
  conductedBy: string
  actorRole: UserRole
}): Promise<{ session: ScreeningSession; outcome: ScreeningOutcome }> {
  // 1. Save measurement
  const measurement = await addMeasurement({
    childId: input.child.id,
    measurementDate: input.measurementDate,
    weightKg: input.weightKg,
    heightCm: input.heightCm,
    context: 'screening',
    recordedBy: input.conductedBy,
  })

  // 2. Check active clinically approved rule version (null by default until clinical sign-off)
  const activeRule = await fetchActiveRuleVersion()
  const ageMo = ageInMonths(input.child.date_of_birth)
  const answerMap: Record<string, string> = {}
  for (const a of input.answers) answerMap[a.code] = a.value

  // 3. Evaluate through independent screening engine (never invents clinical outcomes)
  const evaluation = evaluateScreening({
    ageMonths: ageMo,
    sex: input.child.sex,
    weightKg: input.weightKg,
    heightCm: input.heightCm,
    answers: answerMap,
    activeRuleVersion: activeRule,
  })

  // 4. Persist session
  const { data: session, error: sErr } = await supabase
    .from('screening_sessions')
    .insert({
      child_id: input.child.id,
      measurement_id: measurement.id,
      rule_version_id: evaluation.ruleVersionId,
      conducted_by: input.conductedBy,
      age_months_at_screening: ageMo,
      caregiver_notes: input.caregiverNotes ?? null,
      professional_notes: input.professionalNotes ?? null,
    })
    .select()
    .single()
  if (sErr) throw friendlyError(sErr, 'Could not save screening session.')

  // 5. Persist answers
  if (input.answers.length > 0) {
    const { error: aErr } = await supabase.from('screening_answers').insert(
      input.answers.map((a) => ({
        session_id: (session as ScreeningSession).id,
        question_id: a.questionId,
        answer_value: a.value,
        answer_detail: a.detail ?? null,
      }))
    )
    if (aErr) throw friendlyError(aErr, 'Could not save screening answers.')
  }

  // 6. Persist immutable outcome
  const { data: outcome, error: oErr } = await supabase
    .from('screening_outcomes')
    .insert({
      session_id: (session as ScreeningSession).id,
      rule_version_id: evaluation.ruleVersionId,
      category: evaluation.category,
      headline: evaluation.headline,
      explanation: evaluation.explanation,
      basis: evaluation.basis,
      recommended_next_steps: evaluation.recommendedNextSteps,
      clinic_review_recommended: evaluation.clinicReviewRecommended,
      disclaimer: evaluation.disclaimer,
    })
    .select()
    .single()
  if (oErr) throw friendlyError(oErr, 'Could not save screening outcome.')

  await writeAuditLog(input.conductedBy, input.actorRole, 'submit_screening', 'screening_session', (session as ScreeningSession).id, {
    category: evaluation.category,
    rule_version_id: evaluation.ruleVersionId,
  })

  return { session: session as ScreeningSession, outcome: outcome as ScreeningOutcome }
}

// ---------------- REMINDERS & NOTIFICATIONS ----------------
export async function fetchReminders(): Promise<ReminderRecord[]> {
  const { data, error } = await supabase
    .from('reminders')
    .select('*, child:children(first_name)')
    .order('due_date', { ascending: true })
  if (error) throw friendlyError(error, 'Failed to load reminders.')
  return (data ?? []) as ReminderRecord[]
}

export async function createReminder(input: {
  childId: string
  userId: string
  title: string
  category: ReminderCategory
  dueDate: string
  notes?: string
}) {
  const { error } = await supabase.from('reminders').insert({
    child_id: input.childId,
    user_id: input.userId,
    title: input.title,
    category: input.category,
    due_date: input.dueDate,
    notes: input.notes ?? null,
  })
  if (error) throw friendlyError(error, 'Could not create reminder.')
}

export async function updateReminderStatus(id: string, status: ReminderStatus) {
  const { error } = await supabase.from('reminders').update({ status }).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update reminder.')
}

export async function fetchNotifications(): Promise<NotificationRecord[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw friendlyError(error, 'Failed to load notifications.')
  return (data ?? []) as NotificationRecord[]
}

export async function markNotificationRead(id: string) {
  await supabase.from('notifications').update({ is_read: true, read_at: new Date().toISOString() }).eq('id', id)
}

// ---------------- REFERRALS & FOLLOW-UPS ----------------
export async function fetchReferrals(childId?: string): Promise<ReferralRecord[]> {
  let q = supabase
    .from('referrals')
    .select('*, child:children(first_name, public_code)')
    .order('created_at', { ascending: false })
  if (childId) q = q.eq('child_id', childId)
  const { data, error } = await q
  if (error) throw friendlyError(error, 'Failed to load referrals.')
  return (data ?? []) as ReferralRecord[]
}

export async function createReferral(input: {
  childId: string
  facilityName: string
  reason: string
  priority: 'routine' | 'priority' | 'urgent'
  followUpDate?: string
  createdBy: string
  assignedTo?: string
  notes?: string
}) {
  const { error } = await supabase.from('referrals').insert({
    child_id: input.childId,
    facility_name_text: input.facilityName,
    reason: input.reason,
    priority: input.priority,
    follow_up_date: input.followUpDate || null,
    created_by: input.createdBy,
    assigned_to: input.assignedTo || input.createdBy,
    notes: input.notes || null,
  })
  if (error) throw friendlyError(error, 'Could not create referral.')
}

export async function updateReferralStatus(
  id: string,
  prevStatus: ReferralStatus,
  newStatus: ReferralStatus,
  updatedBy: string,
  note?: string
) {
  const { error } = await supabase.from('referrals').update({ status: newStatus }).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update referral.')
  await supabase.from('referral_updates').insert({
    referral_id: id,
    previous_status: prevStatus,
    new_status: newStatus,
    updated_by: updatedBy,
    note: note ?? null,
  })
}

export async function fetchFollowUps(): Promise<FollowUpRecord[]> {
  const { data, error } = await supabase
    .from('follow_ups')
    .select('*, child:children(first_name, public_code)')
    .order('scheduled_date', { ascending: true })
  if (error) throw friendlyError(error, 'Failed to load follow-ups.')
  return (data ?? []) as FollowUpRecord[]
}

export async function createFollowUp(input: {
  childId: string
  assignedTo: string
  scheduledDate: string
  observations?: string
}) {
  const { error } = await supabase.from('follow_ups').insert({
    child_id: input.childId,
    assigned_to: input.assignedTo,
    scheduled_date: input.scheduledDate,
    observations: input.observations ?? null,
  })
  if (error) throw friendlyError(error, 'Could not create follow-up.')
}

export async function updateFollowUp(id: string, patch: { status?: FollowUpStatus; observations?: string; scheduled_date?: string }) {
  const update: Record<string, unknown> = { ...patch }
  if (patch.status === 'completed') update.completed_at = new Date().toISOString()
  const { error } = await supabase.from('follow_ups').update(update).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update follow-up.')
}

// ---------------- CONTENT & PRODUCTS ----------------
export async function fetchArticles(includeAll = false): Promise<NutritionArticle[]> {
  let q = supabase.from('nutrition_articles').select('*').order('updated_at', { ascending: false })
  if (!includeAll) q = q.eq('status', 'published')
  const { data, error } = await q
  if (error) throw friendlyError(error, 'Failed to load nutrition articles.')
  return (data ?? []) as NutritionArticle[]
}

export async function saveArticle(input: Partial<NutritionArticle> & { title_en: string; summary_en: string; topic: string; age_range: string; slug: string; body_en: string[]; status: ContentStatus }) {
  if (input.id) {
    const { error } = await supabase.from('nutrition_articles').update(input).eq('id', input.id)
    if (error) throw friendlyError(error, 'Could not update article.')
  } else {
    const { error } = await supabase.from('nutrition_articles').insert(input)
    if (error) throw friendlyError(error, 'Could not create article.')
  }
}

export async function fetchMeals(): Promise<MealSuggestion[]> {
  const { data, error } = await supabase
    .from('meal_suggestions')
    .select('*')
    .eq('status', 'published')
    .order('age_range', { ascending: true })
  if (error) throw friendlyError(error, 'Failed to load meal suggestions.')
  return (data ?? []) as MealSuggestion[]
}

export async function fetchProduct(): Promise<ProductRecord | null> {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('slug', 'goldfield-multi-nutrient-cereal-mix')
    .maybeSingle()
  if (error) throw friendlyError(error, 'Failed to load product.')
  return (data as ProductRecord | null) ?? null
}

export async function updateProduct(id: string, patch: Partial<ProductRecord>) {
  const { error } = await supabase.from('products').update(patch).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update product.')
}

export async function submitProductEnquiry(input: {
  productId: string
  userId?: string | null
  fullName: string
  phone: string
  email?: string | null
  quantity: number
  location?: string
  note?: string
}) {
  const { error } = await supabase.from('product_enquiries').insert({
    product_id: input.productId,
    user_id: input.userId ?? null,
    full_name: input.fullName,
    phone: input.phone,
    email: input.email ?? null,
    quantity: input.quantity,
    location: input.location ?? null,
    note: input.note ?? null,
  })
  if (error) throw friendlyError(error, 'Could not submit enquiry.')
}

export async function fetchProductEnquiries(): Promise<ProductEnquiry[]> {
  const { data, error } = await supabase.from('product_enquiries').select('*').order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load enquiries.')
  return (data ?? []) as ProductEnquiry[]
}

// ---------------- ORGANISATIONS, PROGRAMMES & REPORTS ----------------
export async function fetchOrganisations(): Promise<Organisation[]> {
  const { data, error } = await supabase.from('organisations').select('*').order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load organisations.')
  return (data ?? []) as Organisation[]
}

export async function createOrganisation(input: { name: string; org_type: Organisation['org_type']; state: string; lga?: string; contact_email?: string }) {
  const { error } = await supabase.from('organisations').insert({ ...input, status: 'approved' })
  if (error) throw friendlyError(error, 'Could not create organisation.')
}

export async function updateOrganisationStatus(id: string, status: Organisation['status']) {
  const { error } = await supabase.from('organisations').update({ status }).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update organisation.')
}

export async function fetchFacilities(): Promise<Facility[]> {
  const { data, error } = await supabase.from('facilities').select('*').order('name', { ascending: true })
  if (error) throw friendlyError(error, 'Failed to load facilities.')
  return (data ?? []) as Facility[]
}

export async function createFacility(input: { organisation_id: string; name: string; facility_type: string; lga?: string }) {
  const { error } = await supabase.from('facilities').insert(input)
  if (error) throw friendlyError(error, 'Could not create facility.')
}

export async function fetchProgrammes(): Promise<ProgrammeRecord[]> {
  const { data, error } = await supabase.from('programmes').select('*').order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load programmes.')
  return (data ?? []) as ProgrammeRecord[]
}

export async function createProgramme(input: { organisation_id: string; name: string; description?: string; lga?: string; start_date: string; created_by: string }) {
  const { error } = await supabase.from('programmes').insert(input)
  if (error) throw friendlyError(error, 'Could not create programme.')
}

export async function fetchOrgTeam(): Promise<UserProfile[]> {
  const { data, error } = await supabase.from('user_profiles').select('*').order('full_name', { ascending: true })
  if (error) throw friendlyError(error, 'Failed to load team.')
  return (data ?? []) as UserProfile[]
}

export async function fetchOrgAnonymisedReport(programmeId?: string, startDate?: string, endDate?: string): Promise<AnonymisedReportRow[]> {
  const { data, error } = await supabase.rpc('get_org_anonymised_report', {
    p_programme_id: programmeId || null,
    p_start_date: startDate || null,
    p_end_date: endDate || null,
  })
  if (error) throw friendlyError(error, 'Failed to load anonymised report.')
  return (data ?? []) as AnonymisedReportRow[]
}

// ---------------- ADMIN ----------------
export async function fetchAllUsers(): Promise<UserProfile[]> {
  const { data, error } = await supabase.from('user_profiles').select('*').order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load users.')
  return (data ?? []) as UserProfile[]
}

export async function updateUserAdmin(id: string, patch: Partial<Pick<UserProfile, 'role' | 'status' | 'is_clinical_reviewer' | 'organisation_id'>>) {
  const { error } = await supabase.from('user_profiles').update(patch).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update user account.')
}

export async function fetchInvitations(): Promise<UserInvitation[]> {
  const { data, error } = await supabase.from('user_invitations').select('*').order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load invitations.')
  return (data ?? []) as UserInvitation[]
}

export async function createInvitation(input: { email: string; role: UserInvitation['role']; organisation_id?: string | null; invited_by: string }) {
  const { error } = await supabase.from('user_invitations').insert(input)
  if (error) throw friendlyError(error, 'Could not create invitation.')
}

export async function fetchRuleVersions(): Promise<ScreeningRuleVersion[]> {
  const { data, error } = await supabase
    .from('screening_rule_versions')
    .select('*, rule_set:screening_rule_sets(code, name, assessment_domain)')
    .order('created_at', { ascending: false })
  if (error) throw friendlyError(error, 'Failed to load screening rules.')
  return (data ?? []) as ScreeningRuleVersion[]
}

export async function updateRuleStatus(id: string, status: RuleStatus, actorId: string, notes?: string) {
  const { error } = await supabase.from('screening_rule_versions').update({ status }).eq('id', id)
  if (error) throw friendlyError(error, 'Could not update screening rule status.')
  const decisionMap: Record<RuleStatus, string> = {
    draft: 'submitted',
    clinical_review: 'submitted',
    approved: 'approved',
    active: 'activated',
    retired: 'retired',
  }
  await supabase.from('clinical_approval_records').insert({
    rule_version_id: id,
    reviewer_id: actorId,
    decision: decisionMap[status],
    notes: notes ?? null,
  })
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100)
  if (error) throw friendlyError(error, 'Failed to load audit logs.')
  return (data ?? []) as AuditLogRecord[]
}
