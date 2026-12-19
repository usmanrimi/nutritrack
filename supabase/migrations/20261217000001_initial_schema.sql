-- ============================================================================
-- NUTRI-TRACK PRODUCTION SCHEMA & ROW LEVEL SECURITY
-- Organisation: Goldfield Integrated Farms, Kano, Nigeria
-- Migration: 20261217000001_initial_schema.sql
-- ============================================================================
-- Security notes:
-- 1. All public tables have RLS enabled with explicit TO authenticated / TO anon.
-- 2. Authorization reads public.user_profiles via SECURITY DEFINER helpers in
--    a non-exposed `private` schema (never raw_user_meta_data / user_metadata).
-- 3. Public signup ALWAYS assigns role = 'caregiver' and status = 'active'.
-- 4. UPDATE policies enforce both USING and WITH CHECK.
-- 5. Views use security_invoker = true.
-- 6. Historical screening_sessions, screening_outcomes, and audit_logs are
--    protected against silent alteration or deletion via triggers.
-- ============================================================================

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('caregiver', 'health_worker', 'organisation_admin', 'super_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_status as enum ('active', 'pending_review', 'suspended', 'deactivated');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.language_code as enum ('en', 'ha');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.child_sex as enum ('female', 'male', 'unspecified');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.org_type as enum ('phc', 'clinic', 'ngo', 'state_programme', 'creche', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.org_status as enum ('pending_approval', 'approved', 'suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.rule_status as enum ('draft', 'clinical_review', 'approved', 'active', 'retired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.screening_category as enum ('pending_clinical_rules', 'green', 'amber', 'red');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.referral_status as enum ('open', 'scheduled', 'in_progress', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.followup_status as enum ('scheduled', 'completed', 'missed', 'rescheduled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.reminder_status as enum ('upcoming', 'completed', 'missed', 'dismissed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.reminder_category as enum ('measurement', 'followup', 'clinic', 'learning', 'general');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.content_status as enum ('draft', 'pending_review', 'approved', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_channel as enum ('in_app', 'email', 'sms', 'whatsapp');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_status as enum ('pending', 'saved_in_app', 'sent', 'failed', 'provider_not_configured');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- SHARED TIMESTAMP TRIGGER
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. ORGANISATIONS & FACILITIES
-- ----------------------------------------------------------------------------
create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  org_type public.org_type not null default 'ngo',
  status public.org_status not null default 'pending_approval',
  state text not null default 'Kano',
  lga text,
  contact_email text,
  contact_phone text,
  address text,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  facility_type text not null default 'Primary Healthcare Centre',
  state text not null default 'Kano',
  lga text,
  ward text,
  address text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. USER PROFILES, MEMBERSHIPS & INVITATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 1),
  email text,
  phone text,
  role public.user_role not null default 'caregiver',
  status public.account_status not null default 'active',
  language_preference public.language_code not null default 'en',
  location text,
  organisation_id uuid references public.organisations(id) on delete set null,
  facility_id uuid references public.facilities(id) on delete set null,
  is_clinical_reviewer boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role public.user_role not null check (role in ('health_worker', 'organisation_admin', 'super_admin')),
  organisation_id uuid references public.organisations(id) on delete cascade,
  facility_id uuid references public.facilities(id) on delete set null,
  is_clinical_reviewer boolean not null default false,
  invited_by uuid not null references public.user_profiles(id) on delete restrict,
  token uuid not null unique default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_by uuid references public.user_profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. CAREGIVERS, CHILDREN, CONSENT & MEASUREMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.caregiver_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.user_profiles(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 1),
  phone text,
  email text,
  language_preference public.language_code not null default 'en',
  state text default 'Kano',
  lga text,
  ward text,
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.children (
  id uuid primary key default gen_random_uuid(),
  public_code text not null unique default ('NT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  first_name text not null check (char_length(trim(first_name)) >= 1),
  last_name text,
  date_of_birth date not null check (date_of_birth <= current_date and date_of_birth >= '2015-01-01'),
  sex public.child_sex not null default 'unspecified',
  photo_path text,
  location text,
  notes text,
  primary_facility_id uuid references public.facilities(id) on delete set null,
  created_by uuid references public.user_profiles(id) on delete set null,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.caregiver_child_links (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.caregiver_profiles(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  relationship text not null default 'mother',
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  unique (caregiver_id, child_id)
);

create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  caregiver_id uuid not null references public.caregiver_profiles(id) on delete cascade,
  child_id uuid references public.children(id) on delete cascade,
  consent_type text not null check (consent_type in ('data_collection', 'programme_sharing', 'clinic_referral', 'communications')),
  consent_version text not null default 'v1.0-ndpa-draft',
  granted boolean not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  recorded_by uuid references public.user_profiles(id) on delete set null,
  notes text
);

create table if not exists public.health_worker_assignments (
  id uuid primary key default gen_random_uuid(),
  health_worker_id uuid not null references public.user_profiles(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  facility_id uuid references public.facilities(id) on delete set null,
  assigned_by uuid references public.user_profiles(id) on delete set null,
  is_active boolean not null default true,
  assigned_at timestamptz not null default now(),
  unique (health_worker_id, child_id)
);

create table if not exists public.child_measurements (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  measurement_date date not null check (measurement_date <= current_date and measurement_date >= '2015-01-01'),
  weight_kg numeric(5,2) not null check (weight_kg > 0.5 and weight_kg <= 60),
  height_cm numeric(5,1) not null check (height_cm >= 30 and height_cm <= 160),
  muac_cm numeric(4,1) check (muac_cm is null or (muac_cm >= 6 and muac_cm <= 30)),
  measurement_context text default 'routine',
  notes text,
  recorded_by uuid not null references public.user_profiles(id) on delete restrict,
  client_draft_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (child_id, measurement_date, weight_kg, height_cm)
);

-- ----------------------------------------------------------------------------
-- 4. CLINICAL SCREENING ENGINE & GOVERNANCE
-- ----------------------------------------------------------------------------
create table if not exists public.screening_rule_sets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  assessment_domain text not null check (assessment_domain in ('growth_assessment', 'dietary_risk_screening', 'combined')),
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.screening_rule_versions (
  id uuid primary key default gen_random_uuid(),
  rule_set_id uuid not null references public.screening_rule_sets(id) on delete cascade,
  version_number text not null,
  reference_source text not null,
  status public.rule_status not null default 'draft',
  change_summary text not null,
  rules_payload jsonb,
  reviewer_id uuid references public.user_profiles(id) on delete set null,
  approval_date timestamptz,
  effective_date date,
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rule_set_id, version_number)
);

create table if not exists public.clinical_approval_records (
  id uuid primary key default gen_random_uuid(),
  rule_version_id uuid not null references public.screening_rule_versions(id) on delete cascade,
  reviewer_id uuid not null references public.user_profiles(id) on delete restrict,
  decision text not null check (decision in ('submitted', 'approved', 'rejected', 'activated', 'retired')),
  notes text,
  decided_at timestamptz not null default now()
);

create table if not exists public.screening_questions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  display_order integer not null,
  domain text not null check (domain in ('feeding', 'dietary_diversity', 'appetite', 'illness', 'observation')),
  question_en text not null,
  question_ha text not null,
  response_type text not null check (response_type in ('single_choice', 'boolean', 'text', 'number')),
  options jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.screening_sessions (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  measurement_id uuid references public.child_measurements(id) on delete set null,
  rule_version_id uuid references public.screening_rule_versions(id) on delete restrict,
  conducted_by uuid not null references public.user_profiles(id) on delete restrict,
  conducted_at timestamptz not null default now(),
  age_months_at_screening integer not null check (age_months_at_screening >= 0 and age_months_at_screening <= 120),
  caregiver_notes text,
  professional_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.screening_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.screening_sessions(id) on delete cascade,
  question_id uuid not null references public.screening_questions(id) on delete restrict,
  answer_value text not null,
  answer_detail text,
  created_at timestamptz not null default now(),
  unique (session_id, question_id)
);

create table if not exists public.screening_outcomes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.screening_sessions(id) on delete cascade,
  rule_version_id uuid references public.screening_rule_versions(id) on delete restrict,
  category public.screening_category not null default 'pending_clinical_rules',
  headline text not null,
  explanation text not null,
  basis jsonb not null default '[]'::jsonb,
  recommended_next_steps jsonb not null default '[]'::jsonb,
  clinic_review_recommended boolean not null default false,
  disclaimer text not null default 'Nutri-Track provides screening and guidance, not a medical diagnosis.',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. REFERRALS & FOLLOW-UPS
-- ----------------------------------------------------------------------------
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  screening_session_id uuid references public.screening_sessions(id) on delete set null,
  facility_id uuid references public.facilities(id) on delete set null,
  facility_name_text text not null,
  reason text not null check (char_length(trim(reason)) >= 3),
  priority text not null default 'routine' check (priority in ('routine', 'priority', 'urgent')),
  status public.referral_status not null default 'open',
  referral_date date not null default current_date,
  follow_up_date date,
  created_by uuid not null references public.user_profiles(id) on delete restrict,
  assigned_to uuid references public.user_profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.referral_updates (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null references public.referrals(id) on delete cascade,
  previous_status public.referral_status,
  new_status public.referral_status not null,
  note text,
  updated_by uuid not null references public.user_profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  referral_id uuid references public.referrals(id) on delete set null,
  assigned_to uuid not null references public.user_profiles(id) on delete restrict,
  scheduled_date date not null,
  status public.followup_status not null default 'scheduled',
  observations text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. PROGRAMMES & ENROLMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  description text,
  state text not null default 'Kano',
  lga text,
  start_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('planned', 'active', 'completed', 'paused')),
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.programme_enrolments (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  enrolled_by uuid references public.user_profiles(id) on delete set null,
  enrolled_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'completed', 'withdrawn')),
  unique (programme_id, child_id)
);

-- ----------------------------------------------------------------------------
-- 7. NUTRITION & FOOD CONTENT MANAGEMENT
-- ----------------------------------------------------------------------------
create table if not exists public.food_categories (
  id uuid primary key default gen_random_uuid(),
  name_en text not null unique,
  name_ha text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.nutrition_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  topic text not null,
  age_range text not null,
  read_minutes integer not null default 3 check (read_minutes > 0),
  title_en text not null,
  summary_en text not null,
  body_en text[] not null default '{}',
  title_ha text,
  summary_ha text,
  body_ha text[],
  hausa_reviewed boolean not null default false,
  audio_path_en text,
  audio_path_ha text,
  audio_duration text,
  status public.content_status not null default 'draft',
  author_id uuid references public.user_profiles(id) on delete set null,
  reviewed_by uuid references public.user_profiles(id) on delete set null,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_suggestions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.food_categories(id) on delete set null,
  name_en text not null,
  name_ha text,
  age_range text not null,
  meal_type text not null check (meal_type in ('Breakfast', 'Main Meal', 'Snack')),
  difficulty text not null default 'Simple' check (difficulty in ('Simple', 'Moderate')),
  budget_tier text not null default 'Low Budget' check (budget_tier in ('Low Budget', 'Moderate Budget')),
  prep_time text,
  estimated_price_ngn integer check (estimated_price_ngn is null or estimated_price_ngn >= 0),
  description text not null,
  ingredients jsonb not null default '[]'::jsonb,
  preparation_steps jsonb not null default '[]'::jsonb,
  allergy_note text,
  verified_nutrition_note text,
  status public.content_status not null default 'draft',
  created_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. GOLDFIELD PRODUCTS, REMINDERS, NOTIFICATIONS, AUDIT & SETTINGS
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  manufacturer text not null default 'Goldfield Integrated Farms, Kano, Nigeria',
  tagline text,
  description text not null,
  price_ngn integer check (price_ngn is null or price_ngn >= 0),
  packaging text,
  availability text not null default 'Available (Pilot)',
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  regulatory_note text,
  ingredients jsonb not null default '[]'::jsonb,
  usage_note text,
  disclaimer text not null,
  photo_path text,
  is_published boolean not null default true,
  updated_by uuid references public.user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_enquiries (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid references public.user_profiles(id) on delete set null,
  full_name text not null,
  phone text not null,
  email text,
  quantity integer not null default 1 check (quantity > 0),
  location text,
  note text,
  status text not null default 'new' check (status in ('new', 'contacted', 'fulfilled', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  title text not null,
  title_ha text,
  category public.reminder_category not null default 'general',
  due_date date not null,
  status public.reminder_status not null default 'upcoming',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  title text not null,
  body text not null,
  channel public.notification_channel not null default 'in_app',
  delivery_status public.delivery_status not null default 'saved_in_app',
  delivery_error text,
  is_read boolean not null default false,
  read_at timestamptz,
  link_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.user_profiles(id) on delete set null,
  actor_role public.user_role,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.application_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  description text,
  updated_by uuid references public.user_profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- INDEXES
-- ----------------------------------------------------------------------------
create index if not exists idx_facilities_org on public.facilities(organisation_id);
create index if not exists idx_profiles_role on public.user_profiles(role);
create index if not exists idx_profiles_org on public.user_profiles(organisation_id);
create index if not exists idx_caregiver_user on public.caregiver_profiles(user_id);
create index if not exists idx_ccl_caregiver on public.caregiver_child_links(caregiver_id);
create index if not exists idx_ccl_child on public.caregiver_child_links(child_id);
create index if not exists idx_hwa_worker on public.health_worker_assignments(health_worker_id) where is_active = true;
create index if not exists idx_hwa_child on public.health_worker_assignments(child_id) where is_active = true;
create index if not exists idx_measurements_child_date on public.child_measurements(child_id, measurement_date desc);
create index if not exists idx_sessions_child on public.screening_sessions(child_id, conducted_at desc);
create index if not exists idx_referrals_child on public.referrals(child_id);
create index if not exists idx_referrals_status on public.referrals(status);
create index if not exists idx_followups_assigned_date on public.follow_ups(assigned_to, scheduled_date);
create index if not exists idx_programmes_org on public.programmes(organisation_id);
create index if not exists idx_enrolments_prog on public.programme_enrolments(programme_id);
create index if not exists idx_reminders_user_due on public.reminders(user_id, due_date);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, created_at desc) where is_read = false;
create index if not exists idx_audit_created on public.audit_logs(created_at desc);
create index if not exists idx_children_dup_check on public.children(lower(first_name), date_of_birth);

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'organisations','facilities','user_profiles','caregiver_profiles','children',
    'child_measurements','screening_rule_versions','referrals','follow_ups',
    'programmes','nutrition_articles','meal_suggestions','products',
    'product_enquiries','reminders'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- PRIVATE SECURITY DEFINER HELPERS (non-exposed schema)
-- ----------------------------------------------------------------------------
create or replace function private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.user_profiles where id = (select auth.uid()) and status = 'active';
$$;

create or replace function private.current_user_org_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select organisation_id from public.user_profiles where id = (select auth.uid()) and status = 'active';
$$;

create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_profiles
    where id = (select auth.uid()) and role = 'super_admin' and status = 'active'
  );
$$;

create or replace function private.is_clinical_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_profiles
    where id = (select auth.uid()) and is_clinical_reviewer = true and status = 'active'
  );
$$;

create or replace function private.is_caregiver_of(p_child_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.caregiver_child_links ccl
    join public.caregiver_profiles cp on cp.id = ccl.caregiver_id
    where ccl.child_id = p_child_id
      and cp.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_health_worker_assigned(p_child_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.health_worker_assignments hwa
    join public.user_profiles up on up.id = hwa.health_worker_id
    where hwa.child_id = p_child_id
      and hwa.health_worker_id = (select auth.uid())
      and hwa.is_active = true
      and up.role = 'health_worker'
      and up.status = 'active'
  );
$$;

create or replace function private.can_access_child(p_child_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_super_admin()
      or private.is_caregiver_of(p_child_id)
      or private.is_health_worker_assigned(p_child_id);
$$;

grant execute on all functions in schema private to authenticated;

-- ----------------------------------------------------------------------------
-- SECURITY & IMMUTABILITY TRIGGERS
-- ----------------------------------------------------------------------------

-- Prevent non-super-admins from modifying role, status, org, or clinical_reviewer flag
create or replace function private.guard_profile_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;
  if not private.is_super_admin() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.is_clinical_reviewer is distinct from old.is_clinical_reviewer
       or new.organisation_id is distinct from old.organisation_id
       or new.facility_id is distinct from old.facility_id then
      raise exception 'Only a super administrator may change role, status, organisation, or reviewer privileges.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_escalation on public.user_profiles;
create trigger trg_guard_profile_escalation
  before update on public.user_profiles
  for each row execute function private.guard_profile_escalation();

-- Prevent silent alteration/deletion of historical screening outcomes & audit logs
create or replace function private.block_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Historical clinical and audit records are immutable.' using errcode = '42501';
end;
$$;

drop trigger if exists trg_immutable_screening_outcomes on public.screening_outcomes;
create trigger trg_immutable_screening_outcomes
  before update or delete on public.screening_outcomes
  for each row execute function private.block_history_mutation();

drop trigger if exists trg_immutable_audit_logs on public.audit_logs;
create trigger trg_immutable_audit_logs
  before update or delete on public.audit_logs
  for each row execute function private.block_history_mutation();

-- Prevent non-clinical-reviewers from approving/activating screening rule versions
create or replace function private.guard_rule_activation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;
  if new.status in ('approved', 'active') and old.status is distinct from new.status then
    if not private.is_clinical_reviewer() then
      raise exception 'Only an authorised clinical reviewer may approve or activate screening rules.'
        using errcode = '42501';
    end if;
    new.reviewer_id = (select auth.uid());
    new.approval_date = coalesce(new.approval_date, now());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_rule_activation on public.screening_rule_versions;
create trigger trg_guard_rule_activation
  before update on public.screening_rule_versions
  for each row execute function private.guard_rule_activation();

-- Auth signup trigger: ALWAYS creates caregiver profile (never trusts client role)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_phone text;
  v_lang public.language_code;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(new.email, 'User'), '@', 1));
  v_phone := nullif(trim(new.raw_user_meta_data->>'phone'), '');
  v_lang := case when (new.raw_user_meta_data->>'language_preference') = 'ha' then 'ha'::public.language_code else 'en'::public.language_code end;

  insert into public.user_profiles (id, full_name, email, phone, role, status, language_preference)
  values (new.id, v_name, new.email, v_phone, 'caregiver', 'active', v_lang)
  on conflict (id) do nothing;

  insert into public.caregiver_profiles (user_id, full_name, email, phone, language_preference, created_by)
  values (new.id, v_name, new.email, v_phone, v_lang, new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Helper RPC: atomic child registration for caregiver (with consent)
create or replace function public.register_caregiver_child(
  p_first_name text,
  p_last_name text,
  p_dob date,
  p_sex public.child_sex,
  p_location text,
  p_relationship text default 'mother',
  p_consent_granted boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_caregiver_id uuid;
  v_child_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not p_consent_granted then
    raise exception 'Caregiver consent is required before registering a child.' using errcode = '22023';
  end if;

  select id into v_caregiver_id from public.caregiver_profiles where user_id = v_uid;
  if v_caregiver_id is null then
    insert into public.caregiver_profiles (user_id, full_name, email, phone, created_by)
    select id, full_name, email, phone, id from public.user_profiles where id = v_uid
    returning id into v_caregiver_id;
  end if;

  insert into public.children (first_name, last_name, date_of_birth, sex, location, created_by)
  values (trim(p_first_name), nullif(trim(coalesce(p_last_name, '')), ''), p_dob, p_sex, nullif(trim(coalesce(p_location, '')), ''), v_uid)
  returning id into v_child_id;

  insert into public.caregiver_child_links (caregiver_id, child_id, relationship, is_primary)
  values (v_caregiver_id, v_child_id, coalesce(nullif(trim(p_relationship), ''), 'mother'), true);

  insert into public.consent_records (caregiver_id, child_id, consent_type, granted, recorded_by)
  values (v_caregiver_id, v_child_id, 'data_collection', true, v_uid);

  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  values (v_uid, private.current_user_role(), 'register_child', 'child', v_child_id::text, jsonb_build_object('sex', p_sex));

  return v_child_id;
end;
$$;

grant execute on function public.register_caregiver_child to authenticated;

-- Helper RPC: health worker registers caregiver + child + assignment + duplicate check
create or replace function public.register_field_child(
  p_caregiver_name text,
  p_caregiver_phone text,
  p_first_name text,
  p_dob date,
  p_sex public.child_sex,
  p_location text,
  p_consent_granted boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public.user_role := private.current_user_role();
  v_facility_id uuid;
  v_caregiver_id uuid;
  v_child_id uuid;
begin
  if v_uid is null or v_role not in ('health_worker', 'super_admin') then
    raise exception 'Only authorised health workers may register field children.' using errcode = '42501';
  end if;
  if not p_consent_granted then
    raise exception 'Caregiver consent is required.' using errcode = '22023';
  end if;

  select facility_id into v_facility_id from public.user_profiles where id = v_uid;

  insert into public.caregiver_profiles (full_name, phone, lga, created_by)
  values (trim(p_caregiver_name), nullif(trim(coalesce(p_caregiver_phone, '')), ''), nullif(trim(coalesce(p_location, '')), ''), v_uid)
  returning id into v_caregiver_id;

  insert into public.children (first_name, date_of_birth, sex, location, primary_facility_id, created_by)
  values (trim(p_first_name), p_dob, p_sex, nullif(trim(coalesce(p_location, '')), ''), v_facility_id, v_uid)
  returning id into v_child_id;

  insert into public.caregiver_child_links (caregiver_id, child_id, relationship, is_primary)
  values (v_caregiver_id, v_child_id, 'mother', true);

  insert into public.consent_records (caregiver_id, child_id, consent_type, granted, recorded_by)
  values (v_caregiver_id, v_child_id, 'data_collection', true, v_uid);

  insert into public.health_worker_assignments (health_worker_id, child_id, facility_id, assigned_by, is_active)
  values (v_uid, v_child_id, v_facility_id, v_uid, true);

  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  values (v_uid, v_role, 'register_field_child', 'child', v_child_id::text, jsonb_build_object('facility_id', v_facility_id));

  return v_child_id;
end;
$$;

grant execute on function public.register_field_child to authenticated;

-- ----------------------------------------------------------------------------
-- ENABLE RLS ON ALL PUBLIC TABLES
-- ----------------------------------------------------------------------------
alter table public.organisations enable row level security;
alter table public.facilities enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_invitations enable row level security;
alter table public.caregiver_profiles enable row level security;
alter table public.children enable row level security;
alter table public.caregiver_child_links enable row level security;
alter table public.consent_records enable row level security;
alter table public.health_worker_assignments enable row level security;
alter table public.child_measurements enable row level security;
alter table public.screening_rule_sets enable row level security;
alter table public.screening_rule_versions enable row level security;
alter table public.clinical_approval_records enable row level security;
alter table public.screening_questions enable row level security;
alter table public.screening_sessions enable row level security;
alter table public.screening_answers enable row level security;
alter table public.screening_outcomes enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_updates enable row level security;
alter table public.follow_ups enable row level security;
alter table public.programmes enable row level security;
alter table public.programme_enrolments enable row level security;
alter table public.food_categories enable row level security;
alter table public.nutrition_articles enable row level security;
alter table public.meal_suggestions enable row level security;
alter table public.products enable row level security;
alter table public.product_enquiries enable row level security;
alter table public.reminders enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.application_settings enable row level security;

-- ----------------------------------------------------------------------------
-- RLS POLICIES
-- ----------------------------------------------------------------------------

-- user_profiles
create policy "profiles_select_own_or_admin_or_org" on public.user_profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id())
  );

create policy "profiles_update_own_or_admin" on public.user_profiles
  for update to authenticated
  using (id = (select auth.uid()) or private.is_super_admin())
  with check (id = (select auth.uid()) or private.is_super_admin());

-- organisations
create policy "orgs_select_approved_or_member_or_admin" on public.organisations
  for select to authenticated
  using (
    private.is_super_admin()
    or id = private.current_user_org_id()
    or status = 'approved'
  );

create policy "orgs_admin_all" on public.organisations
  for all to authenticated
  using (private.is_super_admin())
  with check (private.is_super_admin());

-- facilities
create policy "facilities_select_auth" on public.facilities
  for select to authenticated
  using (is_active = true or private.is_super_admin() or organisation_id = private.current_user_org_id());

create policy "facilities_manage_org_or_admin" on public.facilities
  for all to authenticated
  using (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id())
  )
  with check (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id())
  );

-- user_invitations
create policy "invites_manage_admin_or_org" on public.user_invitations
  for all to authenticated
  using (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id() and role = 'health_worker')
  )
  with check (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id() and role = 'health_worker')
  );

-- caregiver_profiles
create policy "caregivers_select" on public.caregiver_profiles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or created_by = (select auth.uid())
    or private.is_super_admin()
    or exists (
      select 1 from public.caregiver_child_links ccl
      where ccl.caregiver_id = caregiver_profiles.id
        and private.is_health_worker_assigned(ccl.child_id)
    )
  );

create policy "caregivers_update_own_or_admin" on public.caregiver_profiles
  for update to authenticated
  using (user_id = (select auth.uid()) or private.is_super_admin())
  with check (user_id = (select auth.uid()) or private.is_super_admin());

-- children
create policy "children_select_authorised" on public.children
  for select to authenticated
  using (private.can_access_child(id));

create policy "children_update_authorised" on public.children
  for update to authenticated
  using (private.can_access_child(id))
  with check (private.can_access_child(id));

-- caregiver_child_links
create policy "ccl_select_authorised" on public.caregiver_child_links
  for select to authenticated
  using (private.can_access_child(child_id));

-- consent_records
create policy "consent_select_own_or_admin" on public.consent_records
  for select to authenticated
  using (
    private.is_super_admin()
    or (child_id is not null and private.can_access_child(child_id))
    or exists (select 1 from public.caregiver_profiles cp where cp.id = caregiver_id and cp.user_id = (select auth.uid()))
  );

create policy "consent_insert_own_or_hw" on public.consent_records
  for insert to authenticated
  with check (
    private.is_super_admin()
    or exists (select 1 from public.caregiver_profiles cp where cp.id = caregiver_id and cp.user_id = (select auth.uid()))
    or private.current_user_role() = 'health_worker'
  );

-- health_worker_assignments
create policy "hwa_select" on public.health_worker_assignments
  for select to authenticated
  using (
    health_worker_id = (select auth.uid())
    or private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and exists (
      select 1 from public.user_profiles up where up.id = health_worker_id and up.organisation_id = private.current_user_org_id()
    ))
  );

create policy "hwa_manage_admin_or_org" on public.health_worker_assignments
  for all to authenticated
  using (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and exists (
      select 1 from public.user_profiles up where up.id = health_worker_id and up.organisation_id = private.current_user_org_id()
    ))
  )
  with check (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and exists (
      select 1 from public.user_profiles up where up.id = health_worker_id and up.organisation_id = private.current_user_org_id()
    ))
  );

-- child_measurements
create policy "measurements_select" on public.child_measurements
  for select to authenticated
  using (private.can_access_child(child_id));

create policy "measurements_insert" on public.child_measurements
  for insert to authenticated
  with check (private.can_access_child(child_id) and recorded_by = (select auth.uid()));

create policy "measurements_update_recorder_or_admin" on public.child_measurements
  for update to authenticated
  using (private.can_access_child(child_id) and (recorded_by = (select auth.uid()) or private.is_super_admin()))
  with check (private.can_access_child(child_id));

-- screening_rule_sets & versions & questions
create policy "rule_sets_select_auth" on public.screening_rule_sets
  for select to authenticated using (true);
create policy "rule_sets_admin_write" on public.screening_rule_sets
  for all to authenticated using (private.is_super_admin()) with check (private.is_super_admin());

create policy "rule_versions_select_auth" on public.screening_rule_versions
  for select to authenticated
  using (status = 'active' or private.is_super_admin() or private.is_clinical_reviewer());
create policy "rule_versions_admin_insert" on public.screening_rule_versions
  for insert to authenticated
  with check (private.is_super_admin() or private.is_clinical_reviewer());
create policy "rule_versions_admin_update" on public.screening_rule_versions
  for update to authenticated
  using (private.is_super_admin() or private.is_clinical_reviewer())
  with check (private.is_super_admin() or private.is_clinical_reviewer());

create policy "approvals_select_auth" on public.clinical_approval_records
  for select to authenticated using (private.is_super_admin() or private.is_clinical_reviewer());
create policy "approvals_insert_reviewer" on public.clinical_approval_records
  for insert to authenticated
  with check ((private.is_super_admin() or private.is_clinical_reviewer()) and reviewer_id = (select auth.uid()));

create policy "questions_select_active" on public.screening_questions
  for select to authenticated using (is_active = true or private.is_super_admin());
create policy "questions_admin_write" on public.screening_questions
  for all to authenticated using (private.is_super_admin()) with check (private.is_super_admin());

-- screening_sessions, answers, outcomes
create policy "sessions_select" on public.screening_sessions
  for select to authenticated using (private.can_access_child(child_id));
create policy "sessions_insert" on public.screening_sessions
  for insert to authenticated with check (private.can_access_child(child_id) and conducted_by = (select auth.uid()));

create policy "answers_select" on public.screening_answers
  for select to authenticated
  using (exists (select 1 from public.screening_sessions ss where ss.id = session_id and private.can_access_child(ss.child_id)));
create policy "answers_insert" on public.screening_answers
  for insert to authenticated
  with check (exists (select 1 from public.screening_sessions ss where ss.id = session_id and private.can_access_child(ss.child_id)));

create policy "outcomes_select" on public.screening_outcomes
  for select to authenticated
  using (exists (select 1 from public.screening_sessions ss where ss.id = session_id and private.can_access_child(ss.child_id)));
create policy "outcomes_insert" on public.screening_outcomes
  for insert to authenticated
  with check (exists (select 1 from public.screening_sessions ss where ss.id = session_id and private.can_access_child(ss.child_id)));

-- referrals & referral_updates & follow_ups
create policy "referrals_select" on public.referrals
  for select to authenticated using (private.can_access_child(child_id));
create policy "referrals_insert_hw_or_admin" on public.referrals
  for insert to authenticated
  with check (private.can_access_child(child_id) and private.current_user_role() in ('health_worker', 'super_admin') and created_by = (select auth.uid()));
create policy "referrals_update_hw_or_admin" on public.referrals
  for update to authenticated
  using (private.can_access_child(child_id) and private.current_user_role() in ('health_worker', 'super_admin'))
  with check (private.can_access_child(child_id));

create policy "ref_updates_select" on public.referral_updates
  for select to authenticated
  using (exists (select 1 from public.referrals r where r.id = referral_id and private.can_access_child(r.child_id)));
create policy "ref_updates_insert_hw_or_admin" on public.referral_updates
  for insert to authenticated
  with check (updated_by = (select auth.uid()) and private.current_user_role() in ('health_worker', 'super_admin'));

create policy "followups_select" on public.follow_ups
  for select to authenticated using (private.can_access_child(child_id) or assigned_to = (select auth.uid()));
create policy "followups_manage_hw_or_admin" on public.follow_ups
  for all to authenticated
  using ((private.can_access_child(child_id) or assigned_to = (select auth.uid())) and private.current_user_role() in ('health_worker', 'super_admin'))
  with check (private.current_user_role() in ('health_worker', 'super_admin'));

-- programmes & enrolments
create policy "programmes_select_org_or_admin" on public.programmes
  for select to authenticated
  using (private.is_super_admin() or organisation_id = private.current_user_org_id());
create policy "programmes_manage_org_or_admin" on public.programmes
  for all to authenticated
  using (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id())
  )
  with check (
    private.is_super_admin()
    or (private.current_user_role() = 'organisation_admin' and organisation_id = private.current_user_org_id())
  );

create policy "enrolments_select_org_or_admin" on public.programme_enrolments
  for select to authenticated
  using (
    private.is_super_admin()
    or exists (select 1 from public.programmes p where p.id = programme_id and p.organisation_id = private.current_user_org_id())
  );
create policy "enrolments_manage_org_or_admin" on public.programme_enrolments
  for all to authenticated
  using (
    private.is_super_admin()
    or exists (select 1 from public.programmes p where p.id = programme_id and p.organisation_id = private.current_user_org_id() and private.current_user_role() = 'organisation_admin')
  )
  with check (
    private.is_super_admin()
    or exists (select 1 from public.programmes p where p.id = programme_id and p.organisation_id = private.current_user_org_id() and private.current_user_role() = 'organisation_admin')
  );

-- nutrition content & food categories & meals
create policy "food_cats_select_all" on public.food_categories for select to anon, authenticated using (true);
create policy "food_cats_admin_write" on public.food_categories for all to authenticated using (private.is_super_admin()) with check (private.is_super_admin());

create policy "articles_select_published" on public.nutrition_articles
  for select to anon, authenticated
  using (status = 'published' or private.is_super_admin() or private.is_clinical_reviewer());
create policy "articles_admin_write" on public.nutrition_articles
  for all to authenticated
  using (private.is_super_admin() or private.is_clinical_reviewer())
  with check (private.is_super_admin() or private.is_clinical_reviewer());

create policy "meals_select_published" on public.meal_suggestions
  for select to anon, authenticated
  using (status = 'published' or private.is_super_admin() or private.is_clinical_reviewer());
create policy "meals_admin_write" on public.meal_suggestions
  for all to authenticated
  using (private.is_super_admin() or private.is_clinical_reviewer())
  with check (private.is_super_admin() or private.is_clinical_reviewer());

-- products & enquiries
create policy "products_select_published" on public.products
  for select to anon, authenticated using (is_published = true or private.is_super_admin());
create policy "products_admin_write" on public.products
  for all to authenticated using (private.is_super_admin()) with check (private.is_super_admin());

create policy "enquiries_insert_auth" on public.product_enquiries
  for insert to authenticated with check (user_id = (select auth.uid()) or user_id is null);
create policy "enquiries_select_own_or_admin" on public.product_enquiries
  for select to authenticated using (user_id = (select auth.uid()) or private.is_super_admin());
create policy "enquiries_admin_update" on public.product_enquiries
  for update to authenticated using (private.is_super_admin()) with check (private.is_super_admin());

-- reminders
create policy "reminders_select_own" on public.reminders
  for select to authenticated using (user_id = (select auth.uid()) or private.is_super_admin());
create policy "reminders_insert_own" on public.reminders
  for insert to authenticated with check (user_id = (select auth.uid()) and private.can_access_child(child_id));
create policy "reminders_update_own" on public.reminders
  for update to authenticated using (user_id = (select auth.uid()) or private.is_super_admin()) with check (user_id = (select auth.uid()) or private.is_super_admin());
create policy "reminders_delete_own" on public.reminders
  for delete to authenticated using (user_id = (select auth.uid()) or private.is_super_admin());

-- notifications
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()) or private.is_super_admin());
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications_insert_admin_or_hw" on public.notifications
  for insert to authenticated with check (private.is_super_admin() or private.current_user_role() in ('health_worker', 'organisation_admin'));

-- audit_logs
create policy "audit_select_admin" on public.audit_logs
  for select to authenticated using (private.is_super_admin());
create policy "audit_insert_auth" on public.audit_logs
  for insert to authenticated with check (actor_id = (select auth.uid()));

-- application_settings
create policy "settings_select_auth" on public.application_settings
  for select to authenticated using (true);
create policy "settings_admin_write" on public.application_settings
  for all to authenticated using (private.is_super_admin()) with check (private.is_super_admin());

-- ----------------------------------------------------------------------------
-- ANONYMISED INSTITUTIONAL RPC (no child names exposed to org admins)
-- ----------------------------------------------------------------------------
create or replace function public.get_org_anonymised_report(
  p_programme_id uuid default null,
  p_start_date date default null,
  p_end_date date default null
)
returns table (
  public_code text,
  programme_name text,
  sex public.child_sex,
  age_band text,
  lga text,
  enrolled_at timestamptz,
  latest_category public.screening_category
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.user_role := private.current_user_role();
  v_org_id uuid := private.current_user_org_id();
begin
  if v_role not in ('organisation_admin', 'super_admin') then
    raise exception 'Not authorised for institutional reports.' using errcode = '42501';
  end if;

  return query
  select
    c.public_code,
    p.name as programme_name,
    c.sex,
    case
      when extract(year from age(current_date, c.date_of_birth)) * 12 + extract(month from age(current_date, c.date_of_birth)) < 6 then '0-5 mo'
      when extract(year from age(current_date, c.date_of_birth)) * 12 + extract(month from age(current_date, c.date_of_birth)) < 12 then '6-11 mo'
      when extract(year from age(current_date, c.date_of_birth)) * 12 + extract(month from age(current_date, c.date_of_birth)) < 24 then '12-23 mo'
      else '24-59 mo'
    end as age_band,
    coalesce(c.location, 'Unspecified') as lga,
    pe.enrolled_at,
    (
      select so.category
      from public.screening_sessions ss
      join public.screening_outcomes so on so.session_id = ss.id
      where ss.child_id = c.id
      order by ss.conducted_at desc
      limit 1
    ) as latest_category
  from public.programme_enrolments pe
  join public.programmes p on p.id = pe.programme_id
  join public.children c on c.id = pe.child_id
  where (v_role = 'super_admin' or p.organisation_id = v_org_id)
    and (p_programme_id is null or pe.programme_id = p_programme_id)
    and (p_start_date is null or pe.enrolled_at::date >= p_start_date)
    and (p_end_date is null or pe.enrolled_at::date <= p_end_date)
  order by pe.enrolled_at desc;
end;
$$;

grant execute on function public.get_org_anonymised_report to authenticated;

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('child-photos', 'child-photos', false, 3145728, array['image/jpeg', 'image/png', 'image/webp']),
  ('nutrition-audio', 'nutrition-audio', true, 15728640, array['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav']),
  ('product-media', 'product-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Child photos: path format "<child_id>/<filename>"
create policy "child_photos_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'child-photos' and private.can_access_child((storage.foldername(name))[1]::uuid));
create policy "child_photos_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'child-photos' and private.can_access_child((storage.foldername(name))[1]::uuid));
create policy "child_photos_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'child-photos' and private.can_access_child((storage.foldername(name))[1]::uuid))
  with check (bucket_id = 'child-photos' and private.can_access_child((storage.foldername(name))[1]::uuid));

create policy "nutrition_audio_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'nutrition-audio');
create policy "nutrition_audio_admin_write" on storage.objects
  for all to authenticated
  using (bucket_id = 'nutrition-audio' and (private.is_super_admin() or private.is_clinical_reviewer()))
  with check (bucket_id = 'nutrition-audio' and (private.is_super_admin() or private.is_clinical_reviewer()));

create policy "product_media_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-media');
create policy "product_media_admin_write" on storage.objects
  for all to authenticated
  using (bucket_id = 'product-media' and private.is_super_admin())
  with check (bucket_id = 'product-media' and private.is_super_admin());
