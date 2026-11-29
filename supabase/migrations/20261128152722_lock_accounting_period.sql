alter table public.accounting_periods
  add column locked_by uuid references auth.users (id) on delete set null,
  add column locked_at timestamptz;

create function public.lock_accounting_period(
  target_organization_id uuid,
  target_period_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  lock_time timestamptz := clock_timestamp();
begin
  perform 1 from public.organization_members
  where organization_id = target_organization_id
    and user_id = actor_id
    and role = 'owner'
  for share;

  if not found then
    raise exception 'Only the company owner can lock an accounting period' using errcode = '42501';
  end if;

  -- Posting takes FOR UPDATE on this same row and requires status = 'open'.
  update public.accounting_periods
  set status = 'locked', locked_by = actor_id, locked_at = lock_time, updated_at = lock_time
  where organization_id = target_organization_id
    and id = target_period_id
    and status = 'open';

  if not found then
    raise exception 'Accounting period is not open or does not belong to the company';
  end if;
end;
$$;

revoke all on function public.lock_accounting_period(uuid, uuid) from public, anon, authenticated;
grant execute on function public.lock_accounting_period(uuid, uuid) to authenticated;
