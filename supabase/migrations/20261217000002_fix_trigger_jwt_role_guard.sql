-- Fix SECURITY DEFINER trigger guard: check JWT role & auth.uid() instead of current_user
-- (Inside SECURITY DEFINER, current_user is the function owner 'postgres', not the caller.)
create or replace function private.guard_profile_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if v_jwt_role in ('', 'service_role') and (select auth.uid()) is null then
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

create or replace function private.guard_rule_activation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if v_jwt_role in ('', 'service_role') and (select auth.uid()) is null then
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
