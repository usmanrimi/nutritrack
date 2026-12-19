export type UserRole = 'caregiver' | 'health_worker' | 'organisation_admin' | 'super_admin'
export type AccountStatus = 'active' | 'pending_review' | 'suspended' | 'deactivated'
export type Language = 'en' | 'ha'
export type ChildSex = 'female' | 'male' | 'unspecified'
export type RuleStatus = 'draft' | 'clinical_review' | 'approved' | 'active' | 'retired'
export type ScreeningCategory = 'pending_clinical_rules' | 'green' | 'amber' | 'red'
export type ReferralStatus = 'open' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
export type FollowUpStatus = 'scheduled' | 'completed' | 'missed' | 'rescheduled'
export type ReminderStatus = 'upcoming' | 'completed' | 'missed' | 'dismissed'
export type ReminderCategory = 'measurement' | 'followup' | 'clinic' | 'learning' | 'general'
export type ContentStatus = 'draft' | 'pending_review' | 'approved' | 'published' | 'archived'

export interface UserProfile {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  role: UserRole
  status: AccountStatus
  language_preference: Language
  location: string | null
  organisation_id: string | null
  facility_id: string | null
  is_clinical_reviewer: boolean
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface Organisation {
  id: string
  name: string
  org_type: 'phc' | 'clinic' | 'ngo' | 'state_programme' | 'creche' | 'other'
  status: 'pending_approval' | 'approved' | 'suspended'
  state: string
  lga: string | null
  contact_email: string | null
  contact_phone: string | null
  created_at: string
}

export interface Facility {
  id: string
  organisation_id: string
  name: string
  facility_type: string
  state: string
  lga: string | null
  ward: string | null
  is_active: boolean
}

export interface ChildRecord {
  id: string
  public_code: string
  first_name: string
  last_name: string | null
  date_of_birth: string
  sex: ChildSex
  photo_path: string | null
  location: string | null
  notes: string | null
  primary_facility_id: string | null
  is_archived: boolean
  created_at: string
  updated_at: string
}

export interface MeasurementRecord {
  id: string
  child_id: string
  measurement_date: string
  weight_kg: number
  height_cm: number
  muac_cm: number | null
  measurement_context: string | null
  notes: string | null
  recorded_by: string
  created_at: string
}

export interface ScreeningQuestion {
  id: string
  code: string
  display_order: number
  domain: string
  question_en: string
  question_ha: string
  response_type: 'single_choice' | 'boolean' | 'text' | 'number'
  options: { value: string; label: string }[] | null
  is_active: boolean
}

export interface ScreeningOutcome {
  id: string
  session_id: string
  rule_version_id: string | null
  category: ScreeningCategory
  headline: string
  explanation: string
  basis: string[]
  recommended_next_steps: string[]
  clinic_review_recommended: boolean
  disclaimer: string
  created_at: string
}

export interface ScreeningSession {
  id: string
  child_id: string
  measurement_id: string | null
  rule_version_id: string | null
  conducted_by: string
  conducted_at: string
  age_months_at_screening: number
  caregiver_notes: string | null
  professional_notes: string | null
  outcome?: ScreeningOutcome | null
}

export interface ScreeningRuleVersion {
  id: string
  rule_set_id: string
  version_number: string
  reference_source: string
  status: RuleStatus
  change_summary: string
  rules_payload: Record<string, unknown> | null
  reviewer_id: string | null
  approval_date: string | null
  effective_date: string | null
  created_at: string
  rule_set?: { code: string; name: string; assessment_domain: string }
}

export interface ReferralRecord {
  id: string
  child_id: string
  screening_session_id: string | null
  facility_id: string | null
  facility_name_text: string
  reason: string
  priority: 'routine' | 'priority' | 'urgent'
  status: ReferralStatus
  referral_date: string
  follow_up_date: string | null
  created_by: string
  assigned_to: string | null
  notes: string | null
  created_at: string
  child?: { first_name: string; public_code: string }
}

export interface FollowUpRecord {
  id: string
  child_id: string
  referral_id: string | null
  assigned_to: string
  scheduled_date: string
  status: FollowUpStatus
  observations: string | null
  completed_at: string | null
  child?: { first_name: string; public_code: string }
}

export interface ReminderRecord {
  id: string
  child_id: string
  user_id: string
  title: string
  title_ha: string | null
  category: ReminderCategory
  due_date: string
  status: ReminderStatus
  notes: string | null
  child?: { first_name: string }
}

export interface NotificationRecord {
  id: string
  user_id: string
  title: string
  body: string
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp'
  delivery_status: 'pending' | 'saved_in_app' | 'sent' | 'failed' | 'provider_not_configured'
  delivery_error: string | null
  is_read: boolean
  link_path: string | null
  created_at: string
}

export interface NutritionArticle {
  id: string
  slug: string
  topic: string
  age_range: string
  read_minutes: number
  title_en: string
  summary_en: string
  body_en: string[]
  title_ha: string | null
  summary_ha: string | null
  body_ha: string[] | null
  hausa_reviewed: boolean
  audio_path_en: string | null
  audio_path_ha: string | null
  audio_duration: string | null
  status: ContentStatus
  published_at: string | null
  updated_at: string
}

export interface MealSuggestion {
  id: string
  name_en: string
  name_ha: string | null
  age_range: string
  meal_type: 'Breakfast' | 'Main Meal' | 'Snack'
  difficulty: 'Simple' | 'Moderate'
  budget_tier: 'Low Budget' | 'Moderate Budget'
  prep_time: string | null
  estimated_price_ngn: number | null
  description: string
  ingredients: string[]
  preparation_steps: string[]
  allergy_note: string | null
  verified_nutrition_note: string | null
  status: ContentStatus
}

export interface ProductRecord {
  id: string
  slug: string
  name: string
  manufacturer: string
  tagline: string | null
  description: string
  price_ngn: number | null
  packaging: string | null
  availability: string
  stock_quantity: number | null
  regulatory_note: string | null
  ingredients: string[]
  usage_note: string | null
  disclaimer: string
  photo_path: string | null
  is_published: boolean
  updated_at: string
}

export interface ProductEnquiry {
  id: string
  product_id: string
  full_name: string
  phone: string
  email: string | null
  quantity: number
  location: string | null
  note: string | null
  status: 'new' | 'contacted' | 'fulfilled' | 'closed'
  created_at: string
}

export interface ProgrammeRecord {
  id: string
  organisation_id: string
  name: string
  description: string | null
  state: string
  lga: string | null
  start_date: string
  status: 'planned' | 'active' | 'completed' | 'paused'
  created_at: string
}

export interface UserInvitation {
  id: string
  email: string
  role: 'health_worker' | 'organisation_admin' | 'super_admin'
  organisation_id: string | null
  status: 'pending' | 'accepted' | 'revoked' | 'expired'
  expires_at: string
  created_at: string
}

export interface AuditLogRecord {
  id: string
  actor_id: string | null
  actor_role: UserRole | null
  action: string
  entity_type: string
  entity_id: string | null
  details: Record<string, unknown>
  created_at: string
}

export interface AnonymisedReportRow {
  public_code: string
  programme_name: string
  sex: ChildSex
  age_band: string
  lga: string
  enrolled_at: string
  latest_category: ScreeningCategory | null
}
